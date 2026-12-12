// Story runtime: turns projects/<slug>/story.json into a World3D film (one spec -> any topic, any location).
//   sets       script-driven locations built in code: village (anime-scenes nature), western town, mine, room.
//              A story can visit several; each lives in its own area of the world (sets[].id, beats[].set).
//   cast       BeanStick characters (bean body, big drawn face, hats, outfits) - see bean.js
//   beats      per narrator line: what each character does (action library incl. props in hand: hold, draw, load,
//              aim, shoot with ricochets, eat, drink, sit, throw...) and how the camera sees it. With no shot given
//              the camera PLANNER cuts to what the line describes: hands for loading, the bullet's flight, the impact.
//   explainer  Lemo-Opuscar Blueprint: a cyanotype sheet in the world that draws the concept
// Every frame is a pure function of t. Timing refs ("at"): seconds | "L3" | "L3+0.4" | "E3" | a spoken word (+off).
import * as THREE from 'three';
import { Terrain, buildSky, buildLights, buildDetail, loadProps, dressMaterials } from './world.js';
import { BeanStick } from './bean.js';
import { AnimeWind, buildAnimeSky, buildAnimeClouds, buildAnimeTrees, buildAnimeGrass, buildAnimePoles, buildAnimeHills } from './animeNature.js';
import { buildWestern, buildMine, buildRoom } from './sets.js';
import { Path, walkingState, sampleTimeline, applyState, standPose, headingTo } from './motion.js';
import { Dust, Motes, Sparks } from './vfx.js';
import { Director, orbit, lerpV } from './camera.js';
import { Blueprint } from './blueprint.js';
import { clamp, lerp, smoothstep, ease, rng } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const H90 = Math.PI / 2;
const KIT_PROPS = ['cottage', 'fence', 'cart', 'well', 'crates', 'lever', 'fulcrum'];
const col = (c, d = 0x5b86b5) => (c == null ? d : typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16));
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
const deg = (d) => d * Math.PI / 180;

export const FACES = {
  neutral: { smile: 0.15, lid: 0.15 }, happy: { smile: 0.75, brow: 0.45, lid: 0.05 }, smug: { smile: 0.5, smirk: 1, brow: -0.25, lid: 0.45 },
  worried: { smile: -0.35, browWorry: 0.8, brow: 0.2, lid: 0, sweat: 0.6 }, sad: { smile: -0.65, browWorry: 1.0, brow: 0.1, lid: 0.35 },
  angry: { brow: -1.0, smile: -0.4, grit: 1, flush: 0.5, lid: 0.3, anger: 1 }, shocked: { open: 0.85, wideEyes: 1, brow: 1.0, smile: -0.2, lid: 0 },
  strain: { brow: -0.9, grit: 1, wide: 0.9, flush: 0.7, sweat: 1, lid: 0.35 }, think: { smile: -0.1, brow: 0.35, lid: 0.35 },
  excited: { smile: 0.9, open: 0.5, brow: 0.7, wideEyes: 0.4, lid: 0 }, laugh: { open: 0.75, smile: 0.95, wide: 0.6, squint: 0.9, brow: 0.6, flush: 0.4 },
  confused: { smile: -0.15, brow: 0.6, browWorry: 0.5, open: 0.1, lid: 0.1 }, proud: { smile: 0.55, brow: 0.3, lid: 0.4, smirk: 0.6 },
  scared: { open: 0.4, wideEyes: 0.8, browWorry: 1, sweat: 1, smile: -0.4, lid: 0 }, cool: { smile: 0.1, brow: -0.2, lid: 0.5 },
  chew: { smile: 0.3, lid: 0.45, brow: -0.1 },
};
const face = (f, extra = {}) => ({ ...(typeof f === 'string' ? FACES[f] || {} : f || {}), ...extra });
const HANDHELD = new Set(['revolver', 'rifle', 'bread', 'bottle', 'mug', 'bullet', 'pickaxe', 'lantern', 'moneybag', 'dynamite', 'book', 'apple', 'letter', 'coin']);
const UPRIGHT = new Set(['bread', 'apple', 'mug', 'bottle', 'book', 'moneybag', 'lantern', 'letter', 'dynamite']);

export class StoryFilm {
  constructor(hooks = {}) { this.hooks = hooks; }

  // ======================= build =======================
  async build(ctx) {
    const { scene, renderer, tex } = ctx;
    const S = this.S = ctx.story || (await (await fetch('story.json')).json());
    this.ctx = ctx; ctx.storyFilm = this; this.lines = ctx.lines.lines; this.END = ctx.lines.duration;
    this.words = Array.isArray(ctx.words) ? ctx.words : ctx.words.words;
    const W = this.W = { solids: [], decals: [], ricochetShakes: [] };
    const specs = (S.sets || [{ id: 'main', ...(S.set || {}) }]).map((s, i) => ({ ...s, id: s.id || 'set' + i, preset: s.preset || 'village' }));
    this.firstSet = specs[0].id;

    // ---- sky, light, wind (shared by every set) ----
    const sp0 = specs[0], anySky = specs.some((s) => ['village', 'western'].includes(s.preset));
    scene.fog = new THREE.FogExp2(0xd4d6d2, 0.0021);
    const { sky, sunDir } = buildSky(scene, renderer, { sunEl: sp0.sunEl ?? (sp0.preset === 'western' ? 30 : 17), sunAz: sp0.sunAz ?? -140 });
    sky.visible = false; W.sunDir = sunDir;
    W.skyDome = anySky ? buildAnimeSky(scene, sunDir) : null;
    W.lights = buildLights(scene, sunDir);
    const gusts = (sp0.gusts || [{ at: 3.0, amp: 0.9, dur: 3.5 }]).map((g) => ({ t0: this.time(g.at), amp: g.amp ?? 1, dur: g.dur ?? 3.5 }));
    if (S.climax != null && !sp0.gusts) gusts.push({ t0: this.time('L' + S.climax) + 0.4, amp: 1.2, dur: 4 });
    W.wind = new AnimeWind(gusts);
    W.clouds = anySky ? buildAnimeClouds(scene, sunDir, sp0.clouds || DEFAULT_CLOUDS, W.wind) : { update() {}, cards: [] };

    // ---- kit props (Sculta GLBs) ----
    const P = W.P = await loadProps('assets/props', [...new Set([...KIT_PROPS, ...(S.extraProps || [])])]);
    for (const k in P) dressMaterials(P[k], tex);

    // ---- locations ----
    W.sets = {}; let slot = 1;
    for (const sp of specs) {
      const origin = sp.origin || (sp.preset === 'village' && !Object.values(W.sets).some((s) => s.origin[0] === 0 && s.origin[1] === 0) ? [0, 0] : [slot++ * 700, 0]);
      let set;
      if (sp.preset === 'village') set = this.buildVillage(sp, origin);
      else if (sp.preset === 'western') set = buildWestern(scene, origin, sp);
      else if (sp.preset === 'mine') set = buildMine(scene, origin, sp);
      else if (sp.preset === 'room') set = buildRoom(scene, origin, sp);
      else throw new Error('story: unknown set preset ' + sp.preset);
      set.id = sp.id; set.spec = sp; W.sets[sp.id] = set; W.solids.push(...set.solids);
    }
    W.setList = Object.values(W.sets);
    W.ground = { height: (x, z) => this.setAt(x, z).height(x, z), normal: () => V(0, 1, 0) };
    const gy = (x, z) => W.ground.height(x, z);

    // ---- story props ----
    W.props = {};
    for (const pr of S.props || []) {
      const o = P[pr.kind] ? P[pr.kind].clone(true) : makeProp(pr);
      o.scale.setScalar(pr.scale ?? 1);
      const [x, z] = this.toW(pr.at || [0, 0], pr.set);
      o.position.set(x, gy(x, z) + (pr.y ?? 0), z);
      if (Array.isArray(pr.rot)) o.rotation.set(...pr.rot.map(deg)); else o.rotation.y = deg(pr.rot ?? 0);
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      scene.add(o); if (pr.solid !== false && !pr.small && !HANDHELD.has(pr.kind)) W.solids.push(o);
      W.props[pr.id] = { o, spec: pr, home: o.position.clone(), rot0: o.rotation.clone(), muzzle: o.userData.muzzle,
        keys: (pr.keys || []).map((k) => ({ ...k, t: this.time(k.at) })).sort((a, b) => a.t - b.t) };
      if (pr.hidden) o.visible = false;
    }
    for (const pr of S.props || []) if (pr.parent && W.props[pr.parent]) {
      const me = W.props[pr.id]; W.props[pr.parent].o.add(me.o); me.o.position.set(...(pr.local || [0, 0, 0])); me.home = me.o.position.clone(); me.local = true;
      const i = W.solids.indexOf(me.o); if (i >= 0) W.solids.splice(i, 1);
    }
    for (const set of W.setList) if (set.nature) set.nature();

    // ---- cast ----
    W.cast = {}; W.castList = [];
    for (const [i, c] of (S.cast || []).entries()) {
      const oc = c.outfit || {}, accent = col(oc.color ?? c.accent, PALETTE[i % PALETTE.length]);
      const ch = new BeanStick({ name: c.id, height: c.height ?? 1.8, bulk: c.bulk ?? 1.0, belly: c.belly ?? 0, seed: 3 + i * 7, shirt: accent,
        outfit: { ...oc, color: accent, color2: oc.color2 != null ? col(oc.color2) : undefined, tie: oc.tie != null ? col(oc.tie) : undefined, bandana: oc.bandana != null ? col(oc.bandana) : undefined, suspColor: oc.suspColor != null ? col(oc.suspColor) : undefined, beltColor: oc.beltColor != null ? col(oc.beltColor) : undefined },
        hat: c.hat ?? 'none', hatColor: col(c.hatColor, 0xd9a52e), hatBand: c.hatBand != null ? col(c.hatBand) : undefined,
        hair: c.hair, hairColor: c.hairColor != null ? col(c.hairColor) : undefined, mustache: !!c.mustache, goatee: !!c.goatee, beard: !!c.beard, stubble: !!c.stubble,
        bow: !!c.bow, bowColor: c.bowColor != null ? col(c.bowColor) : undefined, spurs: !!c.spurs, fringe: c.fringe });
      scene.add(ch.root);
      const setId = c.set || this.firstSet, [x, z] = this.toW(c.at || [i * 1.2 - 1, 0], setId);
      W.cast[c.id] = { ch, spec: c, home: V(x, gy(x, z), z), set: setId };
      W.castList.push(ch);
    }
    ctx.qaWorld = { terrain: W.ground, solids: [...W.solids, ...W.castList.map((c) => c.root)] };

    // ---- explainer sheet ----
    if (S.explainer) {
      const set = W.sets[S.explainer.set || this.firstSet];
      const [bx, bz] = this.toW(S.explainer.sheet || set.sheet || [0.2, 8.5], set.id);
      W.bp = new Blueprint(scene, { center: V(bx, gy(bx, bz) + 0.045, bz), tiltZ: 0 });
      await W.bp.loadFonts(); W.bp.group.updateMatrixWorld(true); W.bp.commit(0);
      this.prepExplainer();
    }

    // ---- fx ----
    W.dust = new Dust(scene); W.sparks = new Sparks(scene);
    const a0 = W.sets[this.firstSet]; W.motes = new Motes(scene, V(a0.origin[0] - 1, 0.2, a0.origin[1]));
    this.timelines(); this.timelines();   // pass 2 sees where everyone moved in pass 1
    this.prebake();
    W.director = this.shots(ctx.camera);
    for (const [t, a] of W.ricochetShakes) W.director.shake(t, a, 0.22, 18);
    for (const sh of W.shotsFired) W.director.shake(sh.tF, 0.03, 0.25, 20);
    for (const f of S.fx || []) {
      const t = this.time(f.at);
      if (f.kind === 'shake') W.director.shake(t, f.amp ?? 0.05, f.dur ?? 0.5);
      if (f.kind === 'dust') { const [x, z] = this.where(f.pos || [0, 0], f.set); W.dust.burst(t, V(x, gy(x, z) + 0.05, z), { n: f.n ?? 120, speed: 1.2, up: 0.8, size: 1.0, life: 2.6 }); }
      if (f.kind === 'sparks') { const [x, z] = this.where(f.pos || [0, 0], f.set); W.sparks.burst(t, V(x, f.y ?? 1.2, z), V(0, 1, 0), { n: f.n ?? 60 }); }
    }
    if (this.hooks.afterBuild) await this.hooks.afterBuild(W, ctx, this);
  }

  // the anime village (the boulder film's world)
  buildVillage(sp, origin) {
    const { scene, tex } = this.ctx, W = this.W, P = W.P;
    buildAnimeHills(scene);
    const ground = this.ctx.physics?.ground || sp.ground || [[-80, 0], [80, 0]];
    const terrain = new Terrain({ ground, road: { x0: sp.roadX ?? -0.05, halfWidth: sp.road === false ? 0.01 : (sp.roadHalf ?? 1.95) }, channelHalf: 1.8 });
    scene.add(terrain.build(tex, { size: 320, seg: 460, center: [2, 0] }));
    const solids = [];
    const put = (src, x, z, rot = 0, s = 1) => { const o = src.clone(true); o.position.set(x, terrain.height(x, z) - 0.03, z); o.rotation.y = rot; o.scale.setScalar(s); scene.add(o); solids.push(o); return o; };
    const houses = sp.houses || VILLAGE_HOUSES;
    for (const [x, z, r] of houses) put(P.cottage, x, z, r ?? H90);
    if (sp.decor !== false) { put(P.well, -5.6, 11.2, 0.3); put(P.cart, -6.2, 5.6, 0.45); put(P.crates, -7.6, -4.9, 0.2); put(P.crates, -5.4, -19.5, -0.5); }
    if (sp.fences !== false && sp.road !== false) {
      for (let z = 7.6; z < 25; z += 3) put(P.fence, -2.7, z, H90 * 3);
      for (let z = -6.2; z > -34; z -= 3) put(P.fence, -2.7, z, H90 * 3);
      for (let z = 8.0; z < 27; z += 3) put(P.fence, 2.6, z, H90 * 3);
      for (let z = -6.0; z > -26; z -= 3) put(P.fence, 2.6, z, H90 * 3);
    }
    const set = { preset: 'village', origin, solids, height: (x, z) => terrain.height(x, z), terrain, update() {}, clampCam: (p) => p, sheet: [0.2, 8.5], area: sp.area || [0, 0],
      mood: { sky: true, sun: 4.2, hemi: 0.9, fog: [0xd4d6d2, sp.fog ?? 0.0021], exposure: 1.0 } };
    set.nature = () => {   // after the story props exist (grass / trees keep clear of them)
      const act = sp.area || [0, 0], actR = sp.areaR ?? 7;
      const nearHouse = (x, z) => houses.some(([hx, hz]) => Math.abs(x - hx) < 3.8 && Math.abs(z - hz) < 4.2);
      const sheetAt = this.S.explainer && (this.S.explainer.set || this.firstSet) === set.id ? (this.S.explainer.sheet || set.sheet) : null;
      const onSheet = (x, z) => sheetAt && Math.abs(x - sheetAt[0]) < 1.5 && Math.abs(z - sheetAt[1]) < 2.3;
      const propFoot = Object.values(W.props).filter((p) => !p.local).map((p) => [p.home.x, p.home.z]);
      const nearProp = (x, z) => propFoot.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.9);
      W.grass = buildAnimeGrass(scene, terrain, W.wind, { sunDir: W.sunDir, count: sp.grass ?? 90000, radius: 46, center: [act[0] + 1, act[1]], exclude: (x, z) => nearHouse(x, z) || onSheet(x, z) || nearProp(x, z) });
      buildDetail(scene, terrain, { center: act, radius: 26, exclude: (x, z) => nearHouse(x, z) || onSheet(x, z) || nearProp(x, z), flowers: false });
      const R = rng(sp.seed ?? 31), spots = [];
      const clearOf = (x, z) => !nearHouse(x, z) && Math.hypot(x - act[0], z - act[1]) > actR + 4 && !onSheet(x, z);
      const dense = sp.trees ?? 1;
      for (let i = 0; i < 70 * dense; i++) { const x = -12 - R() * 40, z = (R() - 0.5) * 90; if (clearOf(x, z) && Math.abs(z) > 3) spots.push({ x, z, kind: R() < 0.6 ? 'oak' : 'pine' }); }
      for (let i = 0; i < 220 * dense; i++) { const x = 5 + R() * 90, z = (R() - 0.5) * 160; if (Math.abs(z) < 7 + Math.max(0, 22 - x) * 0.3 && x < 26) continue; if (clearOf(x, z)) spots.push({ x, z, kind: R() < 0.85 ? 'pine' : 'oak', s: 0.8 + R() * 0.8 }); }
      for (let i = 0; i < 26 * dense; i++) spots.push({ x: -3 - R() * 9, z: -40 - R() * 30, kind: 'pine' });
      for (const t of sp.extraTrees || []) spots.push({ x: t[0], z: t[1], kind: t[2] || 'oak', s: t[3] });
      W.trees = buildAnimeTrees(scene, terrain, spots, W.wind);
      W.poles = sp.poles === false ? null : buildAnimePoles(scene, terrain, W.wind, { x: 4.9, z0: -63, z1: 63, step: 18 });
    };
    return set;
  }

  // ======================= places & timing =======================
  setAt(x, z) { let best = this.W.setList[0], bd = 1e9; for (const s of this.W.setList) { const d = Math.hypot(x - s.origin[0], (z - s.origin[1]) * 0.3); if (d < bd) { bd = d; best = s; } } return best; }
  toW(p, setId) { const s = this.W.sets[setId || this.firstSet] || this.W.setList[0]; return [p[0] + s.origin[0], (p.length === 3 ? p[2] : p[1]) + s.origin[1]]; }
  line(i) { return this.lines[Math.max(0, Math.min(this.lines.length - 1, i))]; }
  time(ref, base = 0) {
    if (ref == null) return base;
    if (typeof ref === 'number') return base + ref;
    const m = /^([LE])(\d+)\s*([+-]\s*[\d.]+)?$/.exec(ref.trim());
    if (m) { const l = this.line(+m[2]); return (m[1] === 'L' ? l.start : l.end) + (m[3] ? parseFloat(m[3].replace(/\s/g, '')) : 0); }
    const wm = /^(?:w:)?([^+-]+?)\s*([+-]\s*[\d.]+)?$/.exec(ref.trim());
    const key = norm(wm[1]), off = wm[2] ? parseFloat(wm[2].replace(/\s/g, '')) : 0;
    const w = this.words.find((x) => norm(x.w) === key && x.s >= base - 0.05) || this.words.find((x) => norm(x.w).startsWith(key) && x.s >= base - 0.05);
    if (!w) { console.warn('story: no word', ref); return base + off; }
    return w.s + off;
  }
  where(p, setId) {   // [x,z] (local to the set) | id of a character / prop  -> world [x, z]
    if (Array.isArray(p)) return this.toW(p, setId);
    const c = this.W.cast[p]; if (c) return [c.home.x, c.home.z];
    const pr = this.W.props[p]; if (pr) { const w = pr.o.getWorldPosition(V()); return [w.x, w.z]; }
    return this.toW([0, 0], setId);
  }
  headOf(id) { const c = this.W.cast[id]; return c ? c.ch.face.getWorldPosition(V()) : null; }
  target(p, t, setId) {   // a live 3D point: a character's head, a prop's centre, or coordinates [x,z] / [x,y,z]
    const W = this.W;
    if (p == null) return null;
    if (Array.isArray(p)) { const [x, z] = this.toW(p, setId); return V(x, p.length === 3 ? p[1] : W.ground.height(x, z) + 1.5, z); }
    if (W.cast[p]) return this.headOf(p);
    if (W.props[p]) { const b = new THREE.Box3().setFromObject(W.props[p].o); return b.isEmpty() ? W.props[p].o.getWorldPosition(V()) : b.getCenter(V()); }
    return null;
  }

  // ======================= acting =======================
  timelines() {
    const S = this.S, W = this.W, gy = (x, z) => W.ground.height(x, z);
    const per = {}; for (const id in W.cast) per[id] = [];
    W.hold = []; W.grips = []; W.flights = []; W.shotsFired = [];
    let curSet = this.firstSet;
    for (const b of S.beats || []) {
      curSet = b.set || curSet; b._set = curSet;
      const base = this.line(b.line).start;
      for (const [id, pl] of Object.entries(b.place || {})) if (per[id]) { per[id].push({ do: 'place', who: id, t: base - 0.02, tw: base, pos: pl, set: curSet }); W.cast[id].set = W.cast[id].set || curSet; }
      for (const a of b.acts || []) for (const who of [].concat(a.who)) {
        if (!per[who]) { console.warn('story: unknown cast id', who); continue; }
        const lead = a.lead ?? (a.do === 'shoot' ? 0.55 : a.do === 'throw' ? 0.35 : 0.15);
        const tw = this.time(a.at ?? 0, base);
        per[who].push({ ...a, who, set: a.set || curSet, t: tw - lead, tw, line: b.line, base });
      }
    }
    W.tl = new Map(); W.trackNew = {};
    for (const id in W.cast) {
      const C = W.cast[id], ch = C.ch, k = ch.k;
      const acts = per[id].sort((a, b) => a.t - b.t);
      let pos = C.home.clone(), heading = 0, now = -1;
      const track = W.trackNew[id] = [{ t: -1, x: pos.x, z: pos.z }];
      const faceTo = (f, setId) => { if (f == null) return; if (typeof f === 'number') { heading = deg(f); return; } const [fx, fz] = this.whereAt(f, setId, now); if (Math.hypot(fx - pos.x, fz - pos.z) > 0.15) heading = headingTo(pos, V(fx, 0, fz)); };
      faceTo(C.spec.face ?? Object.keys(W.cast).find((o) => o !== id && W.cast[o].set === C.set), C.set);
      const keys = [{ t: -1, s: this.act(C.spec.pose || 'idle', ch, { face: C.spec.mood || 'neutral', on: C.spec.on, set: C.set }, pos.clone(), heading, -1, 1e9) }];
      for (let i = 0; i < acts.length; i++) {
        const a = acts[i], t0 = Math.max(0, a.t), next = acts[i + 1] ? acts[i + 1].t : this.END + 5;
        now = a.tw ?? t0;
        if (a.do === 'place') {
          const [x, z] = this.toW([a.pos[0], a.pos[1]], a.set); pos = V(x, gy(x, z), z); track.push({ t: t0, x, z });
          if (a.pos.length > 2) faceTo(a.pos[2], a.set);
          keys.push({ t: t0, blend: 0.001, s: this.act('idle', ch, { face: C.spec.mood || 'neutral' }, pos.clone(), heading, t0, next) });
          continue;
        }
        if (a.do === 'walk' || a.do === 'run') {
          const [tx, tz] = this.whereAt(a.to, a.set, t0);
          const dest = V(tx, 0, tz);
          if (typeof a.to === 'string') { const d = V().subVectors(pos, dest).setY(0); const stop = a.stop ?? 0.9; if (d.length() > stop) dest.addScaledVector(d.normalize(), stop); }
          dest.y = gy(dest.x, dest.z);
          const dist = Math.hypot(dest.x - pos.x, dest.z - pos.z), run = a.do === 'run', spd = run ? 3.6 : (a.speed ?? 1.35);
          const t1 = Math.min(t0 + (a.dur ?? Math.max(0.9, dist / spd + 0.5)), next - 0.05);
          const path = new Path([[pos.x, pos.z], ...(a.via || []).map((p) => this.where(p, a.set)), [dest.x, dest.z]]);
          const fc = face(a.face || (run ? 'excited' : 'neutral'));
          keys.push({ t: t0, blend: 0.3, s: (t) => {
            const st = walkingState(ch, path, t, t0, t1, W.ground, { face: fc, lean: run ? 0.22 : 0, gait: run ? { stride: 1.1 * k, lift: 0.22 } : {} });
            if (a.look) st.face.gaze = this.target(a.look, t, a.set);
            if (run) { st.pose.upperArmL[0] *= 1.8; st.pose.upperArmR[0] *= 1.8; st.pose.foreArmL[0] = -1.6; st.pose.foreArmR[0] = -1.6; }
            return st;
          } });
          const end = path.at(path.len); pos = dest.clone(); heading = Math.atan2(end.dir.x, end.dir.z); track.push({ t: t1, x: pos.x, z: pos.z }); now = t1;
          if (a.then || a.look) faceTo(a.then || a.look, a.set);
          if (next > t1 + 0.1) keys.push({ t: t1, blend: 0.35, s: this.act(a.then_do || 'idle', ch, { face: a.face || 'neutral', look: a.look, set: a.set }, pos.clone(), heading, t1, next) });
          continue;
        }
        if (a.to_face != null) faceTo(a.to_face, a.set);
        else { const tgt = a.to || a.target || a.look; if (tgt && !['put', 'eat', 'drink', 'load', 'sit', 'give'].includes(a.do) && !(a.via && a.via.length)) faceTo(tgt, a.set); if (a.via && a.via.length) faceTo(a.via[0], a.set); }
        if (a.do === 'sit' && a.on && W.props[a.on]) { const pp = W.props[a.on].home; pos = V(pp.x, gy(pp.x, pp.z), pp.z); if (a.facing != null) faceTo(a.facing, a.set); }
        // props in hand
        if (a.do === 'carry' || a.do === 'pick') W.hold.push({ who: id, prop: a.prop, t0: t0 + (a.do === 'pick' ? 0.7 : 0), t1: 1e9 });
        if (['hold', 'draw', 'eat', 'drink', 'load', 'shoot', 'aim'].includes(a.do) && a.prop && !W.grips.some((g) => g.who === id && g.prop === a.prop && g.t0 <= t0 + 0.3 && g.t1 > t0))
          W.grips.push({ who: id, prop: a.prop, hand: W.props[a.prop]?.spec.kind === 'rifle' ? 'both' : 'R', t0: t0 + (a.do === 'draw' ? 0.2 : 0), t1: 1e9 });
        if (['put', 'give', 'drop', 'throw', 'holster'].includes(a.do)) {
          const h = [...W.hold].reverse().find((x) => x.who === id && x.prop === a.prop && x.t1 > t0);
          if (h) { h.t1 = t0 + (a.do === 'drop' ? 0.05 : 0.6); h.to = a.do === 'give' ? null : (a.place ? this.toW(a.place, a.set) : null); h.giveTo = a.do === 'give' ? a.to : null; }
          const g = [...W.grips].reverse().find((x) => x.who === id && x.prop === a.prop && x.t1 > t0);
          if (g) { g.t1 = a.do === 'throw' ? a.tw + 0.05 : t0 + (a.do === 'drop' ? 0.05 : 0.6); g.end = a.do; g.place = a.place ? this.toW(a.place, a.set) : null; }
          if (a.do === 'give' && g) W.grips.push({ who: a.to, prop: a.prop, hand: 'R', t0: t0 + 0.6, t1: 1e9 });
          if (a.do === 'throw') W.flights.push({ prop: a.prop, who: id, t0: a.tw + 0.05, to: a.to, set: a.set, arc: a.arc ?? 1.2, speed: a.speed ?? 9 });
          if (a.do === 'drop' && g) W.flights.push({ prop: a.prop, who: id, t0: t0 + 0.05, drop: true });
        }
        if (a.do === 'shoot') {
          const gun = a.prop || [...W.grips].reverse().find((g) => g.who === id && g.t0 <= a.tw && g.t1 > a.tw)?.prop;
          if (gun && !W.grips.some((g) => g.who === id && g.prop === gun && g.t0 <= a.tw && g.t1 > a.tw)) W.grips.push({ who: id, prop: gun, hand: W.props[gun]?.spec.kind === 'rifle' ? 'both' : 'R', t0, t1: 1e9 });
          W.shotsFired.push({ who: id, prop: gun, tF: a.tw, target: a.target, via: a.via || [], set: a.set, hat: a.hat !== false, speed: a.speed ?? 14, hole: a.hole !== false, hitT: a.hits ? [].concat(a.hits).map((h) => this.time(h, a.base)) : null });
        }
        if (a.do === 'load' && a.bullet) {
          W.grips.push({ who: id, prop: a.bullet, hand: 'L', t0: t0 + 0.1, t1: t0 + 0.8 * (a.rounds ?? 3) });
        }
        keys.push({ t: t0, blend: a.blend ?? (a.do === 'shoot' ? 0.25 : 0.35), s: this.act(a.do, ch, a, pos.clone(), heading, t0, next) });
      }
      W.tl.set(ch, keys.sort((a, b) => a.t - b.t));
    }
    W.track = W.trackNew;
  }
  whereAt(p, setId, t) {   // like where(), but a character is where its timeline has put it by time t
    const tr = typeof p === 'string' && this.W.track?.[p];
    if (tr) { let e = tr[0]; for (const x of tr) if (x.t <= t + 1e-3) e = x; return [e.x, e.z]; }
    return this.where(p, setId);
  }

  // one action -> state(t). pos/heading: where the character stands; t0..t1: how long it lasts.
  act(kind, ch, a, pos, heading, t0, t1) {
    const W = this.W, k = ch.k, gy = (x, z) => W.ground.height(x, z);
    const ph = ch.o.seed * 1.37;
    const fwdOf = (h) => V(Math.sin(h), 0, Math.cos(h)), leftOf = (h) => V(Math.cos(h), 0, -Math.sin(h));
    const look = (t) => (a.look || a.to || a.target ? this.target(a.look || a.to || a.target, t, a.set) : null);
    const F = (preset, extra) => face(a.face || preset, extra);
    const at = (h, up, fw, lf) => pos.clone().add(V(0, up * k, 0)).addScaledVector(fwdOf(h), fw * k).addScaledVector(leftOf(h), lf * k);
    const stand = (t, o = {}, fc = 'neutral') => ({ pos, heading, pose: standPose({ look: Math.sin(t * 0.5 + ph) * 0.12, ...o }), face: F(fc, { gaze: look(t) }) });
    const sh = () => ch.j.upperArmR.getWorldPosition(V());
    const isRifle = W.props[a.prop]?.spec.kind === 'rifle';
    const aimHands = (tg, extra = 0.95, both = false) => {   // right arm straight at the target, left hand supporting
      const s = sh(), d = V().subVectors(tg, s).normalize(), L = (ch.len.ua + ch.len.fa) * extra;
      const pR = s.clone().addScaledVector(d, L);
      const out = { R: { p: pR, bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.6).normalize(), grip: 0.9 } };
      if (both) out.L = { p: pR.clone().addScaledVector(d, 0.3 * k).add(V(0, -0.02, 0)), bend: V(0, -1, 0).addScaledVector(leftOf(heading), 0.8).normalize(), grip: 0.9 };
      return out;
    };
    const seated = (t, st) => {   // keep a seated lower body under any upper-body action
      if (!(a.on || a.seated)) return st;
      let seat = 0.45; if (a.on && W.props[a.on]) { const b = new THREE.Box3().setFromObject(W.props[a.on].o); seat = b.max.y - gy(pos.x, pos.z); }
      st.hipDrop = ch.rest.hips.y - seat - 0.08 * k; const fy = gy(pos.x, pos.z);
      st.feet = { L: { p: at(heading, 0, 0.55, 0.15).setY(fy), heading }, R: { p: at(heading, 0, 0.58, -0.15).setY(fy), heading } };
      return st;
    };
    switch (kind) {
      case 'idle': default: return (t) => seated(t, stand(t, {}, 'neutral'));
      case 'look': return (t) => stand(t, { nod: 0.05 }, 'neutral');
      case 'talk': return (t) => {
        const s = Math.sin(t * 5.3 + ph), s2 = Math.sin(t * 3.1 + ph * 2), flap = Math.abs(Math.sin(t * 11 + ph)) * (0.6 + 0.4 * Math.sin(t * 2.3));
        const st = stand(t, { nod: 0.06 * s2, roll: 0.04 * s, armRx: -0.5 - 0.35 * Math.max(0, s), armRz: 0.35, elbR: -1.2 - 0.3 * s, armLx: -0.2 - 0.25 * Math.max(0, -s), armLz: 0.3, elbL: -1.0 }, 'happy');
        st.face.open = 0.12 + 0.38 * flap; return seated(t, st);
      };
      case 'point': return (t) => {
        const tg = look(t) || at(heading, 1.5, 2, 0), s = sh();
        const d = V().subVectors(tg, s).normalize(), u = smoothstep(t0, t0 + 0.35, t);
        const st = stand(t, { lean: -0.04 }, 'excited');
        st.hands = { R: { p: lerpV(at(heading, 0.95, 0.1, -0.2), s.clone().addScaledVector(d, (ch.len.ua + ch.len.fa) * 0.97), u), bend: V(0, -1, 0).addScaledVector(d, -0.3).normalize(), grip: 0.6 } };
        return seated(t, st);
      };
      case 'wave': return (t) => { const s = Math.sin(t * 9); const st = stand(t, {}, 'happy'); st.hands = { R: { p: at(heading, 1.75 + 0.03 * s, 0.2, -0.4 - 0.12 * s), bend: leftOf(heading).negate().add(V(0, -0.6, 0)).normalize(), grip: 0.1 } }; return seated(t, st); };
      case 'nod': return (t) => seated(t, stand(t, { nod: 0.12 + 0.12 * Math.sin((t - t0) * 9) * (1 - smoothstep(t0 + 1.2, t0 + 1.6, t)) }, 'happy'));
      case 'shake_head': return (t) => seated(t, stand(t, { look: 0.35 * Math.sin((t - t0) * 9) * (1 - smoothstep(t0 + 1.2, t0 + 1.6, t)) }, 'sad'));
      case 'think': return (t) => { const st = stand(t, { tilt: -0.08, roll: 0.08, nod: -0.06 }, 'think'); st.hands = { R: { p: at(heading, 1.42, 0.2, -0.02), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -1).normalize(), grip: 0.7 } }; st.face.gaze = pos.clone().add(V(0, 2.6, 0)).addScaledVector(fwdOf(heading), 1.5); return seated(t, st); };
      case 'cross': return (t) => { const st = stand(t, { nod: -0.04 }, 'smug'); st.hands = { R: { p: at(heading, 1.1, 0.24, 0.12), bend: leftOf(heading).negate().add(V(0, -0.4, 0)).normalize(), grip: 0.6 }, L: { p: at(heading, 1.06, 0.26, -0.12), bend: leftOf(heading).add(V(0, -0.4, 0)).normalize(), grip: 0.6 } }; return seated(t, st); };
      case 'proud': case 'hips': return (t) => { const st = stand(t, { lean: -0.06, nod: -0.08 }, 'proud'); st.hands = { R: { p: at(heading, 0.92, 0.04, -0.24), bend: leftOf(heading).negate().addScaledVector(fwdOf(heading), -0.6).normalize(), grip: 0.6 }, L: { p: at(heading, 0.92, 0.04, 0.24), bend: leftOf(heading).addScaledVector(fwdOf(heading), -0.6).normalize(), grip: 0.6 } }; return st; };
      case 'shrug': return (t) => { const u = smoothstep(t0, t0 + 0.3, t) * (1 - 0.6 * smoothstep(t0 + 1.4, t0 + 1.9, t)); return seated(t, stand(t, { roll: 0.08 * u, armLz: 0.5 * u + 0.12, armRz: 0.5 * u + 0.12, elbL: -1.5 * u - 0.2, elbR: -1.5 * u - 0.2, armLx: -0.3 * u, armRx: -0.3 * u }, 'confused')); };
      case 'facepalm': return (t) => { const st = stand(t, { nod: 0.25, tilt: 0.1 }, 'sad'); st.hands = { R: { p: at(heading, 1.62, 0.28, 0), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -1).normalize(), grip: 0.2 } }; st.face.blink = 1; return seated(t, st); };
      case 'cheer': case 'celebrate': return (t) => { const s = Math.sin((t - t0) * 8), hop = Math.max(0, Math.sin((t - t0) * 8)) * 0.07; const st = stand(t, { lean: -0.12 }, 'excited'); st.hipDrop = -hop; st.hands = { R: { p: at(heading, 1.95 + 0.05 * s, 0.1, -0.3), bend: leftOf(heading).negate(), grip: 0.9 }, L: { p: at(heading, 1.95 - 0.05 * s, 0.1, 0.3), bend: leftOf(heading), grip: 0.9 } }; st.face.open = 0.6 + 0.2 * s; return st; };
      case 'surrender': case 'hands_up': return (t) => { const u = smoothstep(t0, t0 + 0.35, t), s = Math.sin(t * 20) * 0.01; const st = stand(t, { lean: -0.05 }, 'scared'); st.hands = { R: { p: lerpV(at(heading, 0.9, 0.1, -0.22), at(heading, 1.98 + s, 0.05, -0.33), u), bend: leftOf(heading).negate().add(V(0, -0.3, 0)), grip: 0.1 }, L: { p: lerpV(at(heading, 0.9, 0.1, 0.22), at(heading, 1.98 - s, 0.05, 0.33), u), bend: leftOf(heading).add(V(0, -0.3, 0)), grip: 0.1 } }; return st; };
      case 'jump': return (t) => { const u = clamp((t - t0) / 0.7), y = Math.sin(Math.PI * u) * 0.45; const st = stand(t, { lean: -0.1 }, 'excited'); st.pos = pos.clone().add(V(0, y, 0)); st.feet = { L: { p: at(heading, 0, 0, 0.12).setY(gy(pos.x, pos.z) + y), heading }, R: { p: at(heading, 0, 0, -0.12).setY(gy(pos.x, pos.z) + y), heading } }; st.hands = { R: { p: at(heading, 1.9 + y, 0.1, -0.35), bend: leftOf(heading).negate(), grip: 0.9 }, L: { p: at(heading, 1.9 + y, 0.1, 0.35), bend: leftOf(heading), grip: 0.9 } }; return st; };
      case 'laugh': return (t) => {
        const s = Math.sin(t * 15 + ph);
        const st = { pos, heading, hipDrop: 0.03 * Math.abs(s), pose: { spine: [-0.15 + 0.08 * s, 0, 0], chest: [-0.12, 0, 0.05 * s], neck: [-0.3, 0, 0], head: [-0.2 + 0.06 * s, 0, 0], upperArmL: [-0.4, 0, 0.5], upperArmR: [-0.3, 0, -0.5], foreArmL: [-1.7, 0, 0], foreArmR: [-1.9, 0, 0] },
          hands: { L: { p: at(heading, 0.98, 0.16, 0.2), bend: fwdOf(heading).add(leftOf(heading).multiplyScalar(0.3)).normalize() }, R: { p: at(heading, 1.0, 0.16, -0.2), bend: fwdOf(heading).add(leftOf(heading).multiplyScalar(-0.3)).normalize() } },
          face: F('laugh', { open: 0.75 + 0.2 * s, gaze: look(t) }) };
        return seated(t, st);
      };
      case 'shocked': case 'surprised': return (t) => { const j = smoothstep(t0, t0 + 0.4, t); const st = stand(t, { lean: -0.08 * j, armLx: -0.2 * j, armLz: 0.25 + 0.3 * j, armRx: -0.2 * j, armRz: 0.25 + 0.3 * j, elbL: -0.5 * j, elbR: -0.5 * j, nod: -0.05 * j }, 'shocked'); st.face.open = 0.9 * j; st.face.wideEyes = j; return seated(t, st); };
      case 'sad': return (t) => { const st = stand(t, { lean: 0.12, nod: 0.3, armLz: 0.05, armRz: 0.05, elbL: -0.1, elbR: -0.1 }, 'sad'); st.hipDrop = 0.03; return seated(t, st); };
      case 'angry': return (t) => { const s = Math.sin(t * 22) * 0.6; return seated(t, stand(t, { lean: 0.1, nod: -0.1, armLx: 0.2, armLz: 0.3, armRx: 0.2, armRz: 0.3, elbL: -0.6, elbR: -0.6, roll: 0.02 * s }, 'angry')); };
      case 'scared': return (t) => { const s = Math.sin(t * 30) * 0.5; const st = stand(t, { lean: -0.15, nod: 0.1, armLx: -0.9, armRx: -0.9, armLz: 0.3, armRz: 0.3, elbL: -2.0, elbR: -2.0, roll: 0.03 * s }, 'scared'); st.hipDrop = 0.06; return st; };
      case 'hide': case 'duck': return (t) => { const u = smoothstep(t0, t0 + 0.4, t); const st = stand(t, { lean: 0.4 * u, nod: -0.2 * u }, 'worried'); st.hipDrop = 0.42 * k * u; st.feet = { L: { p: at(heading, 0, 0.12, 0.17).setY(gy(pos.x, pos.z)), heading }, R: { p: at(heading, 0, -0.18, -0.17).setY(gy(pos.x, pos.z)), heading, pitch: 0.4 * u } }; st.hands = { R: { p: at(heading, 0.62 - 0.3 * u, 0.35, -0.18), bend: V(0, -1, 0), grip: 0.6 }, L: { p: at(heading, 0.62 - 0.3 * u, 0.35, 0.18), bend: V(0, -1, 0), grip: 0.6 } }; return st; };
      case 'sit': return (t) => {   // on a prop (a.on) or at a.height
        const u = smoothstep(t0, t0 + 0.6, t);
        let seat = a.height ?? 0.45; if (a.on && W.props[a.on]) { const b = new THREE.Box3().setFromObject(W.props[a.on].o); seat = b.max.y - gy(pos.x, pos.z); }
        const st = stand(t, { lean: -0.04 * u }, 'neutral'); st.hipDrop = (ch.rest.hips.y - seat - 0.08 * k) * u;
        const fy = gy(pos.x, pos.z);
        st.feet = { L: { p: at(heading, 0, 0.55 * u, 0.15).setY(fy), heading }, R: { p: at(heading, 0, 0.58 * u, -0.15).setY(fy), heading } };
        st.hands = { L: { p: at(heading, (ch.rest.hips.y - st.hipDrop) / k + 0.02, 0.32, 0.2), bend: leftOf(heading).add(V(0, -0.5, 0)).normalize(), grip: 0.5 }, R: { p: at(heading, (ch.rest.hips.y - st.hipDrop) / k + 0.02, 0.32, -0.2), bend: leftOf(heading).negate().add(V(0, -0.5, 0)).normalize(), grip: 0.5 } };
        return st;
      };
      case 'fall': return (t) => {
        const g = 9.81, drop = 0.78 * k, aa = Math.max(0, t - t0), tHit = Math.sqrt(2 * drop / g); let y = Math.min(drop, 0.5 * g * aa * aa);
        if (aa > tHit) { const b = aa - tHit; y = drop - Math.max(0, 0.06 * Math.sin(Math.min(Math.PI, b * 9)) * Math.exp(-b * 4)); }
        const lean = smoothstep(0, tHit, aa) * 0.9, s = Math.sin(t * 14), hip = pos.clone().addScaledVector(fwdOf(heading), -0.35 * smoothstep(0, tHit, aa));
        return { pos: hip, heading, hipDrop: y, pose: { spine: [-0.35 * lean + 0.05 * s, 0, 0], neck: [0.2 * lean, 0, 0], head: [-0.3 + 0.05 * s, 0, 0], upperArmL: [0.5, 0, 0.6 * lean], upperArmR: [0.5, 0, -0.6 * lean], foreArmL: [-0.2, 0, 0], foreArmR: [-0.2, 0, 0] },
          feet: { L: { p: hip.clone().addScaledVector(fwdOf(heading), 0.6).addScaledVector(leftOf(heading), 0.13).setY(gy(hip.x, hip.z)), heading, pitch: -0.5 * lean }, R: { p: hip.clone().addScaledVector(fwdOf(heading), 0.62).addScaledVector(leftOf(heading), -0.13).setY(gy(hip.x, hip.z)), heading, pitch: -0.5 * lean } },
          face: F('shocked', { open: 0.8 + 0.12 * s }) };
      };
      case 'push': return (t) => {
        const tg = this.target(a.target || a.to, t, a.set) || at(heading, 1.1, 0.8, 0), strain = smoothstep(t0, t0 + 2.0, t), heave = Math.sin(t * 2.2 + ph) * strain;
        const f = fwdOf(heading), root = pos.clone().addScaledVector(f, -0.02 * heave);
        const hp = (lf) => V(tg.x, pos.y + 1.15 * k, tg.z).addScaledVector(f, -(a.reach ?? 0.45)).addScaledVector(leftOf(heading), lf);
        return { pos: root, heading, hipDrop: 0.2 + 0.04 * heave, pose: { spine: [0.62 + 0.05 * heave, 0, 0], chest: [0.15, 0, 0], neck: [-0.55, 0, 0], head: [-0.2, 0, 0] },
          hands: { L: { p: hp(0.2), bend: V(0, -1, 0).addScaledVector(f, -0.3).addScaledVector(leftOf(heading), 0.5).normalize(), grip: 0.05 }, R: { p: hp(-0.2), bend: V(0, -1, 0).addScaledVector(f, -0.3).addScaledVector(leftOf(heading), -0.5).normalize(), grip: 0.05 } },
          feet: { L: { p: root.clone().addScaledVector(f, -0.12).addScaledVector(leftOf(heading), 0.16).setY(gy(root.x, root.z)), heading }, R: { p: root.clone().addScaledVector(f, -0.55).addScaledVector(leftOf(heading), -0.16).setY(gy(root.x, root.z)), heading, pitch: 0.35 } },
          face: F('strain', { flush: strain * 0.7 }) };
      };
      case 'pull': return (t) => { const s = Math.sin(t * 3 + ph); const st = stand(t, { lean: -0.35 - 0.05 * s }, 'strain'); st.hipDrop = 0.15; st.hands = { R: { p: at(heading, 1.0, 0.45, -0.05), bend: V(0, -1, 0), grip: 1 }, L: { p: at(heading, 1.02, 0.7, 0.03), bend: V(0, -1, 0), grip: 1 } }; return st; };
      case 'pick': case 'put': case 'crouch': return (t) => {
        const u = smoothstep(t0, t0 + 0.5, t) * (1 - smoothstep(t0 + 0.8, t0 + 1.3, t)); const st = stand(t, {}, 'neutral');
        st.hipDrop = 0.4 * u; st.pose.spine = [0.55 * u, 0, 0]; st.pose.neck = [0.15 * u, 0, 0];
        st.hands = { R: { p: lerpV(at(heading, 0.95, 0.15, -0.2), at(heading, 0.3, 0.5, -0.12), u), bend: V(0, 0.2, 1).normalize(), grip: 0.6 }, L: { p: lerpV(at(heading, 0.95, 0.15, 0.2), at(heading, 0.3, 0.5, 0.12), u), bend: V(0, 0.2, 1).normalize(), grip: 0.6 } };
        return st;
      };
      case 'carry': case 'drop': case 'holster': return (t) => seated(t, stand(t, {}, 'neutral'));
      case 'give': return (t) => { const u = smoothstep(t0, t0 + 0.45, t) * (1 - smoothstep(t0 + 0.9, t0 + 1.3, t)); const st = stand(t, {}, 'happy'); const tg = look(t); const p = tg ? lerpV(at(heading, 1.0, 0.25, -0.15), at(heading, 1.15, 0.6, -0.05), u) : at(heading, 1.0, 0.3, -0.15); st.hands = { R: { p, bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.7).normalize(), grip: 0.8 } }; return seated(t, st); };
      case 'work': return (t) => { const s = Math.sin((t - t0) * 6 + ph); const st = stand(t, { lean: 0.35 }, 'think'); st.hipDrop = 0.1; st.hands = { R: { p: at(heading, 0.9 + 0.12 * s, 0.5, -0.12), bend: V(0, -1, 0), grip: 0.8 }, L: { p: at(heading, 0.9 - 0.12 * s, 0.5, 0.12), bend: V(0, -1, 0), grip: 0.8 } }; return st; };
      case 'swing': return (t) => {   // a tool (pickaxe) overhead and down, repeated
        const c = ((t - t0) / 0.9) % 1, u = c < 0.55 ? smoothstep(0, 0.55, c) : 1 - smoothstep(0.55, 0.7, c);
        const st = stand(t, { lean: 0.15 + 0.25 * (1 - u) }, 'strain'); st.hipDrop = 0.08;
        const p = lerpV(at(heading, 0.75, 0.55, -0.02), at(heading, 2.0, -0.05, -0.05), u);
        st.hands = { R: { p, bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.8).normalize(), grip: 1 }, L: { p: p.clone().add(V(0, -0.12 * k, 0)).addScaledVector(fwdOf(heading), -0.06), bend: V(0, -1, 0).addScaledVector(leftOf(heading), 0.8).normalize(), grip: 1 } };
        return st;
      };
      // ---- props in hand ----
      case 'hold': case 'draw': return (t) => {   // hold a prop up in front (draw: from the hip first)
        const u = kind === 'draw' ? smoothstep(t0 + 0.15, t0 + 0.6, t) : 1;
        const st = stand(t, {}, kind === 'draw' ? 'cool' : 'neutral');
        st.hands = { R: { p: lerpV(at(heading, 0.86, 0.05, -0.26), at(heading, 1.18, 0.36, -0.14), u), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.7).normalize(), grip: 0.9 } };
        if (isRifle) st.hands.L = { p: at(heading, 1.22, 0.55, 0.1), bend: V(0, -1, 0).addScaledVector(leftOf(heading), 0.8).normalize(), grip: 0.9 };
        if (kind === 'draw') st.face.gaze = look(t) || st.hands.R.p;
        return seated(t, st);
      };
      case 'aim': return (t) => { const tg = this.aimPoint(a, t); const st = stand(t, { lean: 0.05, nod: 0.05 }, 'cool'); st.hands = aimHands(tg, 0.93, isRifle); st.face.gaze = tg; st.face.lid = 0.55; return seated(t, st); };
      case 'shoot': return (t) => {
        const tF = a.tw, tg = this.aimPoint(a, t), st = stand(t, { lean: 0.05, nod: 0.05 }, 'cool');
        const u = smoothstep(t0, t0 + 0.35, t), kick = t > tF ? Math.exp(-(t - tF) * 9) * Math.sin(Math.min(Math.PI, (t - tF) * 18)) : 0;
        const aimH = aimHands(tg.clone().add(V(0, kick * 0.9, 0)), 0.93 - kick * 0.12, isRifle);
        st.hands = { R: { p: lerpV(at(heading, 1.0, 0.25, -0.2), aimH.R.p, u), bend: aimH.R.bend, grip: 0.9 } }; if (aimH.L) st.hands.L = aimH.L;
        st.face.gaze = tg; st.face.lid = 0.6; st.face.brow = -0.4;
        return seated(t, st);
      };
      case 'load': return (t) => {   // gun up in the right hand, the left hand feeds rounds from the belt
        const st = stand(t, { nod: 0.28, lean: 0.06 }, 'cool');
        const gunP = at(heading, 1.3, 0.42, -0.04);
        const cyc = ((t - t0) / 0.8) % 1, n = Math.floor((t - t0) / 0.8);
        const up = n < (a.rounds ?? 3) ? Math.sin(Math.PI * clamp(cyc * 1.2)) : 0;
        const belt = at(heading, 0.92, 0.16, 0.2);
        st.hands = { R: { p: gunP, bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.8).normalize(), grip: 0.9 }, L: { p: lerpV(belt, gunP.clone().addScaledVector(leftOf(heading), 0.06 * k).add(V(0, 0.07 * k, 0)), up), bend: V(0, -1, 0).addScaledVector(leftOf(heading), 0.8).normalize(), grip: 0.7 } };
        st.face.gaze = gunP; st.face.lid = 0.5; return seated(t, st);
      };
      case 'eat': case 'drink': return (t) => {   // the held food goes to the mouth, a bite, then chewing
        const st = stand(t, { nod: 0.05 }, 'chew');
        const cyc = ((t - t0) / (a.every ?? 1.8)) % 1, toMouth = Math.pow(Math.sin(Math.PI * clamp(cyc * 1.6)), 0.7);
        const rest = at(heading, 1.05, 0.3, -0.12), mouth = pos.clone().add(V(0, 1.66 * k - 0, 0)).addScaledVector(fwdOf(heading), 0.36 * k).addScaledVector(leftOf(heading), -0.02);
        const st2 = seated(t, st), drop = (st2.hipDrop || 0);
        st2.hands = { R: { p: lerpV(rest, mouth, toMouth).add(V(0, -drop, 0)), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -1).normalize(), grip: 0.9 } };
        st2.face.open = toMouth > 0.8 ? 0.6 : 0.06 + 0.14 * Math.abs(Math.sin(t * 9)) * (1 - toMouth);
        st2.face.lid = 0.45; return st2;
      };
      case 'throw': return (t) => {
        const tw = a.tw, u = smoothstep(t0, tw, t), v = smoothstep(tw, tw + 0.25, t);
        const st = stand(t, { lean: -0.1 * u + 0.25 * v, twist: 0.4 * u - 0.6 * v }, 'strain');
        const back = at(heading, 1.7, -0.35, -0.25), fwd = at(heading, 1.2, 0.7, -0.05);
        st.hands = { R: { p: t < tw ? lerpV(at(heading, 1.0, 0.2, -0.2), back, u) : lerpV(back, fwd, v), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -0.8).normalize(), grip: 0.9 } };
        return st;
      };
    }
  }
  aimPoint(a, t) {   // where a gun points: the first ricochet point, else the target
    const v = (a.via || [])[0];
    if (v) { const [x, z] = this.toW(v, a.set); return V(x, v.length === 3 ? v[1] : 1.4, z); }
    return this.target(a.target, t, a.set) || V();
  }

  // pose everyone at time t (used to bake muzzles, hats, release points)
  poseAt(t) {
    const W = this.W;
    for (const id in W.cast) { const ch = W.cast[id].ch; applyState(ch, this.stateOf(id, t), W.ground, t); ch.root.updateMatrixWorld(true); }
    this.placeHeld(t);
  }
  stateOf(id, t) {
    const W = this.W, ch = W.cast[id].ch;
    const st = sampleTimeline(W.tl.get(ch), t);
    const h = W.hold.find((x) => x.who === id && t >= x.t0 && t < x.t1);
    if (h) {   // a two-hand carry overrides the arms
      const f = V(Math.sin(st.heading), 0, Math.cos(st.heading)), l = V(Math.cos(st.heading), 0, -Math.sin(st.heading));
      const c = st.pos.clone().add(V(0, 1.0 * ch.k - (st.hipDrop || 0), 0)).addScaledVector(f, 0.34 * ch.k);
      st.hands = { L: { p: c.clone().addScaledVector(l, 0.17 * ch.k), bend: l.clone().add(V(0, -0.6, 0)).normalize(), grip: 0.9 }, R: { p: c.clone().addScaledVector(l, -0.17 * ch.k), bend: l.clone().negate().add(V(0, -0.6, 0)).normalize(), grip: 0.9 } };
    }
    return st;
  }
  placeHeld(t) {   // one-hand / two-hand grips: the prop rides the fist, pointing along the forearm
    const W = this.W;
    for (const g of W.grips) {
      const pr = W.props[g.prop], ch = W.cast[g.who]?.ch; if (!pr || !ch) continue;
      if (t < g.t0 || t >= g.t1) continue;
      const hs = g.hand === 'L' ? 'L' : 'R', hR = ch.j['hand' + hs].getWorldPosition(V()), eR = ch.j['foreArm' + hs].getWorldPosition(V()), up = V(0, 1, 0);
      let fwd = V().subVectors(hR, eR).normalize();
      if (g.hand === 'both') { const hL = ch.j.handL.getWorldPosition(V()); if (hL.distanceTo(hR) > 0.05) fwd = V().subVectors(hL, hR).normalize(); }
      const m = new THREE.Matrix4();
      if (UPRIGHT.has(pr.spec.kind)) {
        const f2 = V(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
        m.lookAt(V(), f2.negate(), up); pr.o.quaternion.setFromRotationMatrix(m);
        pr.o.position.copy(hR).add(V(0, pr.spec.kind === 'lantern' ? -0.3 : -0.04, 0));
      } else {
        const side = V().crossVectors(up, fwd); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
        const u2 = V().crossVectors(fwd, side).normalize();
        m.makeBasis(side, u2, fwd); pr.o.quaternion.setFromRotationMatrix(m); pr.o.position.copy(hR);
      }
      pr.o.visible = true; pr.o.updateMatrixWorld(true);
    }
  }

  // bake what later frames depend on: shot paths (muzzle -> ricochets -> hit), hats knocked off, thrown props
  prebake() {
    const W = this.W;
    for (const s of W.shotsFired) {
      this.poseAt(s.tF);
      const gun = W.props[s.prop];
      const muzzle = gun ? gun.o.localToWorld((gun.muzzle || V(0, 0.03, 0.3)).clone()) : W.cast[s.who].ch.j.handR.getWorldPosition(V());
      const pts = [muzzle];
      for (const v of s.via) { const [x, z] = this.toW(v, s.set); pts.push(V(x, v.length === 3 ? v[1] : muzzle.y, z)); }
      let end, hatT = null;
      if (W.cast[s.target]) {
        const ch = W.cast[s.target].ch; this.poseAt(s.hitT ? s.hitT[s.hitT.length - 1] : s.tF + 0.3);
        const hasHat = s.hat && ch.hatG && ch.hatG.children.length;
        end = hasHat ? new THREE.Box3().setFromObject(ch.hatG).getCenter(V()).add(V(0, 0.04, 0)) : this.headOf(s.target);
        if (hasHat) hatT = s.target;
      } else end = this.target(s.target, s.tF, s.set) || pts[pts.length - 1].clone().add(V(0, 0, -5));
      pts.push(end);
      const seg = []; let L = 0; for (let i = 1; i < pts.length; i++) { const d = pts[i].distanceTo(pts[i - 1]); seg.push(d); L += d; }
      const hits = []; { let acc = 0; for (let i = 0; i < seg.length; i++) { acc += seg[i]; hits.push(s.hitT && s.hitT[i] != null ? Math.max(s.hitT[i], (hits[i - 1] ?? s.tF) + 0.05) : (hits[i - 1] ?? s.tF) + seg[i] / s.speed); } }
      Object.assign(s, { pts, seg, len: L, tHit: hits[hits.length - 1], hits });
      for (let i = 1; i < pts.length; i++) {
        const tt = hits[i - 1];
        const dIn = V().subVectors(pts[i], pts[i - 1]).normalize();
        if (i < pts.length - 1) {   // ricochet: sparks, dust, a hole in the wall
          const dOut = V().subVectors(pts[i + 1], pts[i]).normalize(), n = V().subVectors(dOut, dIn).normalize();
          W.sparks.burst(tt, pts[i], n, { n: 90, speed: 4.5, life: 0.7 }); W.dust.burst(tt, pts[i], { n: 25, speed: 0.6, up: 0.2, size: 0.4, life: 1.6, color: 0x9a7a5a });
          if (s.hole) { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), new THREE.MeshBasicMaterial({ color: 0x15100c, polygonOffset: true, polygonOffsetFactor: -2 })); hole.position.copy(pts[i]).addScaledVector(n, 0.015); hole.lookAt(pts[i].clone().add(n)); hole.visible = false; this.ctx.scene.add(hole); W.decals.push({ m: hole, t: tt }); }
          W.ricochetShakes.push([tt, 0.022]);
        } else {
          W.sparks.burst(tt, pts[i], dIn.clone().negate(), { n: 45, speed: 3, life: 0.5, color: 0xffe0a0 });
          if (!W.cast[s.target]) { W.dust.burst(tt, pts[i], { n: 40, speed: 0.8, up: 0.4, size: 0.5, life: 1.8, color: 0x9a7a5a }); if (s.hole) { const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 14), new THREE.MeshBasicMaterial({ color: 0x15100c })); hole.position.copy(pts[i]).addScaledVector(dIn, -0.015); hole.lookAt(pts[i].clone().addScaledVector(dIn, -1)); hole.visible = false; this.ctx.scene.add(hole); W.decals.push({ m: hole, t: tt }); } }
        }
      }
      if (hatT) {
        const ch = W.cast[hatT].ch, p0 = new THREE.Box3().setFromObject(ch.hatG).getCenter(V());
        const dIn = V().subVectors(pts[pts.length - 1], pts[pts.length - 2]).setY(0).normalize();
        s.hatFly = { who: hatT, t: s.tHit, p0, v: dIn.multiplyScalar(2.2).add(V(0, 3.6, 0)), spin: 9 };
      }
    }
    for (const f of W.flights) {
      this.poseAt(f.t0); const pr = W.props[f.prop]; if (!pr) continue;
      f.p0 = pr.o.getWorldPosition(V());
      if (f.drop) { f.p1 = f.p0.clone().setY(W.ground.height(f.p0.x, f.p0.z) + 0.03); f.dur = Math.sqrt(2 * Math.max(0.05, f.p0.y - f.p1.y) / 9.81); }
      else { const [x, z] = this.where(f.to, f.set); f.p1 = V(x, W.ground.height(x, z) + 0.03, z); f.dur = f.p0.distanceTo(f.p1) / f.speed + 0.25; }
    }
  }
  flightPos(f, u) { const p = f.p0.clone().lerp(f.p1, u); if (f.drop) p.y = lerp(f.p0.y, f.p1.y, u * u); else p.y += Math.sin(Math.PI * u) * (f.arc ?? 1.2); return p; }
  bulletAt(sf, t) {   // the bullet's position + direction at t, along its baked path
    let i = 0; while (i < sf.hits.length - 1 && t > sf.hits[i]) i++;
    const ta = i ? sf.hits[i - 1] : sf.tF, a = sf.pts[i], b = sf.pts[i + 1];
    const d = V().subVectors(b, a).normalize(), dPrev = i ? V().subVectors(sf.pts[i], sf.pts[i - 1]).normalize() : d;
    const turn = i ? Math.exp(-(t - ta) * 7) : 0;   // the camera eases round the corner
    return { p: a.clone().lerp(b, clamp((t - ta) / (sf.hits[i] - ta))), d, dCam: d.clone().lerp(dPrev, turn).normalize(), seg: i };
  }

  // ======================= camera =======================
  shots(camera) {
    const S = this.S, W = this.W, list = [];
    for (const b of S.beats || []) {
      const L = this.line(b.line), nextL = this.lines[b.line + 1], lineEnd = nextL ? nextL.start : this.END;
      const raw = b.shot == null || b.shot === 'auto' ? this.planShots(b) : [].concat(b.shot).map((s) => (typeof s === 'string' ? { type: s } : s));
      const sh = raw.map((s) => ({ ...s, set: s.set || b._set }));
      sh.forEach((s, j) => { s.t0 = s.t0 ?? this.time(s.at ?? 0, L.start); if (j === 0) s.t0 = Math.min(s.t0, L.start); });
      sh.sort((a, c) => a.t0 - c.t0);
      sh.forEach((s, j) => { s.t1 = j + 1 < sh.length ? sh[j + 1].t0 : lineEnd; });
      for (const [j, s] of sh.entries()) list.push({ t0: b.line === 0 && j === 0 ? 0 : s.t0, t1: s.t1, spec: s, fn: this.clear(s, this.shotFn(s)), ease: s.type === 'track' || s.type === 'follow' || s.type === 'tilt' ? 'linear' : undefined });
    }
    if (W.bp) list.push(...this.explainerShots());
    const ex = list.filter((s) => s.bp); const keep = list.filter((s) => s.bp || !ex.some((e) => s.t0 >= e.t0 - 1e-3 && s.t0 < e.t1 - 1e-3));
    keep.sort((a, b) => a.t0 - b.t0);
    if (!keep.length || keep[0].t0 > 0) keep.unshift({ t0: 0, t1: keep[0]?.t0 ?? this.END, fn: this.shotFn({ type: 'establish', set: this.firstSet }), spec: { type: 'establish' } });
    this.shotList = keep;
    const d = new Director(camera, keep);
    if (W.bp && this.BP.stamp) d.shake(this.BP.stamp, 0.035, 0.35, 14);
    return d;
  }
  // The planner: a line's acts -> the shots that SHOW them, cut on their words.
  planShots(b) {
    const W = this.W, base = this.line(b.line).start, out = [];
    const acts = (b.acts || []).map((a) => ({ ...a, tw: this.time(a.at ?? 0, base) })).sort((x, y) => x.tw - y.tw);
    const whoOf = (a) => [].concat(a.who);
    const setOf = W.sets[b._set];
    const everyone = [...new Set(acts.flatMap(whoOf))];
    const lead = everyone[0] || (this.S.cast || []).find((c) => (W.cast[c.id].set || this.firstSet) === b._set)?.id;
    const setChanged = b.line > 0 && (this.S.beats.find((x) => x.line === b.line - 1)?._set ?? b._set) !== b._set;
    if (b.line === 0) out.push({ type: setOf?.mood.sky ? 'tilt' : 'establish', on: lead, t0: base });
    else if (setChanged) out.push({ type: 'establish', on: everyone.length ? everyone : lead, t0: base });
    else if (!acts.length || acts[0].tw > base + 0.9) out.push({ type: everyone.length > 1 ? 'group' : 'full', on: everyone.length ? everyone : lead, t0: base });
    for (const a of acts) {
      const who = whoOf(a), w0 = who[0], t = Math.max(base, a.tw - 0.12);
      switch (a.do) {
        case 'walk': out.push({ type: 'track', on: w0, t0: t }); break;
        case 'run': out.push({ type: 'track', on: w0, t0: t, size: 4.2 }); break;
        case 'talk': out.push({ type: 'medium', on: w0, t0: t }); break;
        case 'point': out.push({ type: 'medium', on: w0, az: 65, t0: t }); if (a.target && (W.cast[a.target] || W.props[a.target])) out.push({ type: W.props[a.target] ? 'insert' : 'close', on: a.target, t0: a.tw + 0.8 }); break;
        case 'load': case 'draw': case 'eat': case 'drink': out.push({ type: 'hands', on: w0, t0: t }); break;
        case 'hold': case 'give': case 'pick': case 'put': out.push({ type: 'medium', on: w0, az: 35, t0: t }); break;
        case 'aim': out.push({ type: 'ots', on: [w0, a.via?.[0] ? a.via[0] : a.target], set: a.set, t0: t }); break;
        case 'shoot': {
          out.push({ type: 'medium', on: w0, az: 50, t0: a.tw - 0.7 }, { type: 'follow', on: w0, t0: a.tw + 0.18 });
          if (a.via && a.via.length) out.push({ type: 'ricochet', on: w0, t0: null, after: 'bounce' });
          out.push({ type: 'impact', on: w0, subject: a.target, t0: null, after: 'hit' }); break;
        }
        case 'throw': out.push({ type: 'medium', on: w0, az: 60, t0: a.tw - 0.6 }, { type: 'follow', on: w0, prop: a.prop, t0: a.tw + 0.02 }); break;
        case 'sit': case 'hide': case 'duck': case 'fall': case 'jump': out.push({ type: 'full', on: w0, t0: t, az: 40 }); break;
        case 'swing': case 'work': case 'push': case 'pull': out.push({ type: 'full', on: w0, t0: t, az: 70 }); break;
        default: out.push(who.length > 1 ? { type: 'group', on: who, t0: t } : { type: ['laugh', 'shocked', 'surprised', 'angry', 'scared', 'sad', 'facepalm', 'think', 'nod', 'shake_head'].includes(a.do) ? 'close' : 'medium', on: w0, t0: t });
      }
    }
    const L1 = this.lines[b.line + 1]?.start ?? this.END;
    for (const id in W.props) for (const k of W.props[id].keys) if (k.t >= base && k.t < L1 && !k.quiet) out.push({ type: 'insert', on: W.props[id].spec.parent || id, t0: k.t - 0.15 });
    for (const s of out) if (s.after) {
      const sf = W.shotsFired.find((x) => x.who === s.on && x.tF >= base - 0.2);
      s.t0 = !sf ? base + 1 : s.after === 'hit' ? sf.tHit - (sf.hits.length > 1 ? 0.2 : 0.05) : Math.max(sf.tF + 0.5, sf.hits[0] - 0.45);
    }
    out.sort((x, y) => x.t0 - y.t0);
    const res = [];   // a cut needs >= 0.7 s of screen time, except the bullet / impact chain
    for (const s of out) {
      const prev = res[res.length - 1];
      if (prev && s.t0 - prev.t0 < 0.7 && !['follow', 'impact', 'ricochet'].includes(s.type) && prev.type !== 'follow') {
        if (['establish', 'tilt', 'group', 'full'].includes(prev.type) && res.length > 1) res[res.length - 1] = s;
        else if (res.length === 1 && prev.t0 <= base + 0.01) { if (s.t0 - prev.t0 < 0.45) { s.t0 = prev.t0; res[0] = s; } else res.push(s); }
        continue;
      }
      res.push(s);
    }
    return res;
  }
  clear(s, fn) {   // keep the subject in sight: swing around it if a character, prop or wall is in the way
    if (!['close', 'medium', 'wide', 'full', 'low', 'high', 'track', 'two', 'group', 'insert', 'hands', 'impact', 'ricochet', 'establish'].includes(s.type) || s.clear === false) return fn;
    const W = this.W, ray = new THREE.Raycaster(), ids = [].concat(s.subject || s.on || []);
    return (k, t, u) => {
      const r = fn(k, t, u); const tgt = r.look.clone();
      const mine = new Set(ids.flatMap((id) => (W.cast[id] ? [W.cast[id].ch.root] : W.props[id] ? [W.props[id].o] : [])));
      const others = W.castList.filter((c) => !mine.has(c.root));
      const occ = [...W.solids, ...Object.values(W.props).filter((p) => !HANDHELD.has(p.spec.kind)).map((p) => p.o)].filter((o) => !mine.has(o) && ![...mine].some((m) => isAncestor(m, o) || isAncestor(o, m)));
      const blocked = (pos) => {
        const d = V().subVectors(tgt, pos), L = d.length();
        for (let i = 0; i <= 10; i++) {
          const q = pos.clone().addScaledVector(d, i / 10 * Math.max(0, (L - 0.3) / L));
          if (others.some((c) => Math.hypot(c.root.position.x - q.x, c.root.position.z - q.z) < 0.3 * c.k / 0.9 + 0.05 && q.y > c.root.position.y - 0.1 && q.y < c.root.position.y + 2.05 * c.k)) return true;
        }
        ray.set(pos, d.normalize()); ray.far = L - 0.25; return ray.intersectObjects(occ, true).length > 0;
      };
      if (!blocked(r.pos)) return r;
      for (const da of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
        const p = r.pos.clone().sub(tgt).applyAxisAngle(V(0, 1, 0), da).add(tgt);
        if (!blocked(p)) { r.pos = p; return r; }
      }
      return r;
    };
  }
  // shot spec -> fn(k, t) -> {pos, look, fov, handheld, tilt}.  Framing is by what must be SEEN (metres of picture height).
  shotFn(s) {
    const W = this.W;
    const ids = [].concat(s.on || this.S.cast?.[0]?.id).filter(Boolean);
    const chOf = (id) => W.cast[id]?.ch;
    const headingOf = (id) => (chOf(id) ? chOf(id).root.rotation.y : 0);
    const side = s.side ?? 1, mv = s.move || 'push';
    const dz = (k, d) => d * (mv === 'push' ? lerp(1.05, 0.96, k) : mv === 'pull' ? lerp(0.95, 1.1, k) : 1);
    const daz = (k) => (mv === 'left' ? lerp(-0.18, 0.18, k) : mv === 'right' ? lerp(0.18, -0.18, k) : mv === 'orbit' ? lerp(-0.6, 0.6, k) : 0);
    const dh = (k) => (mv === 'rise' ? lerp(-0.4, 0.9, k) : mv === 'fall' ? lerp(0.9, -0.2, k) : 0);
    const FOV = s.fov ?? 42, tanH = Math.tan(deg(FOV) / 2);
    const SIZE = { close: 1.5, medium: 2.6, full: 3.8, wide: 6.5, low: 2.9, high: 4.2 };
    const front = (id, size, az, camY, lookY, k, t) => {   // camY / lookY: fractions of the character's height
      const ch = chOf(id), Hc = ch ? ch.k * 2 : 1.8, root = ch ? ch.root.position.clone() : (this.target(id, t, s.set) || V());
      const vis = (s.size ?? SIZE[size]) * Math.max(0.8, Hc / 1.8), d = dz(k, s.dist ?? vis / (2 * tanH));
      const h = headingOf(id) + (s.az != null ? deg(s.az) : az) * side + daz(k);
      return { pos: root.clone().add(V(Math.sin(h) * d, Hc * camY + dh(k) + (s.height ?? 0), Math.cos(h) * d)), look: root.clone().add(V(0, Hc * lookY, 0)), fov: FOV };
    };
    const centroid = (t) => { const ps = ids.map((id) => this.target(id, t, s.set) || V()); const c = V(); ps.forEach((p) => c.add(p)); return c.multiplyScalar(1 / Math.max(1, ps.length)); };
    switch (s.type) {
      case 'tilt': return (k, t) => {
        const c = centroid(t); const a = deg(s.az ?? 160) + lerp(-0.04, 0.04, k);
        return { pos: c.clone().add(V(Math.sin(a) * (s.dist ?? 24), (s.height ?? 20) + lerp(0.6, -0.6, k), Math.cos(a) * (s.dist ?? 24))), look: c.clone().add(V(0, -1.2, 0)), fov: s.fov ?? 40, handheld: 0, tilt: 1 };
      };
      case 'close': return (k, t) => front(ids[0], 'close', 0.42, 0.84, 0.82, k, t);
      case 'medium': return (k, t) => front(ids[0], 'medium', 0.5, 0.62, 0.6, k, t);
      case 'full': return (k, t) => front(ids[0], 'full', 0.5, 0.55, 0.5, k, t);
      case 'wide': return (k, t) => front(ids[0], 'wide', 0.55, 0.75, 0.45, k, t);
      case 'low': return (k, t) => { const r = front(ids[0], 'low', 0.35, 0.18, 0.62, k, t); r.fov = s.fov ?? 46; return r; };
      case 'high': return (k, t) => front(ids[0], 'high', 0.4, 1.6, 0.4, k, t);
      case 'hands': return (k, t) => {   // what the hands are doing (loading, eating, drawing) with the face in frame
        const ch = chOf(ids[0]); if (!ch) return front(ids[0], 'medium', 0.5, 0.62, 0.6, k, t);
        const hR = ch.j.handR.getWorldPosition(V()), head = this.headOf(ids[0]), c = hR.clone().lerp(head, 0.42);
        const h = headingOf(ids[0]) + deg(s.az ?? 32) * side + daz(k), d = dz(k, s.dist ?? (s.size ?? 1.45) / (2 * tanH));
        return { pos: c.clone().add(V(Math.sin(h) * d, 0.15, Math.cos(h) * d)), look: c, fov: FOV, handheld: 0.2 };
      };
      case 'insert': return (k, t) => { const pr = W.props[ids[0]]; const p = pr ? pr.o.getWorldPosition(V()).add(V(...(s.lookAt || pr.spec.look || [0, 0.15, 0]))) : (this.target(ids[0], t, s.set) || V()); const a = deg(s.az ?? 30) + daz(k); const d = dz(k, s.dist ?? (s.size ?? 1.8) / (2 * tanH)); return { pos: p.clone().add(V(Math.sin(a) * d, 0.5 + dh(k), Math.cos(a) * d)), look: p, fov: FOV, handheld: 0.15 }; };
      case 'two': case 'group': return (k, t) => {
        const ps = ids.map((id) => (chOf(id) ? chOf(id).root.position.clone().add(V(0, chOf(id).k * 1.1, 0)) : this.target(id, t, s.set) || V()));
        const c = V(); ps.forEach((p) => c.add(p)); c.multiplyScalar(1 / Math.max(1, ps.length));
        let spread = 0; ps.forEach((p) => { spread = Math.max(spread, Math.hypot(p.x - c.x, p.z - c.z)); });
        const axis = ps.length >= 2 ? V().subVectors(ps[1], ps[0]).setY(0).normalize() : V(1, 0, 0);
        const n = V(-axis.z, 0, axis.x); if (s.side === -1) n.negate();
        const avgF = V(); ids.forEach((id) => { const h = headingOf(id); avgF.add(V(Math.sin(h), 0, Math.cos(h))); });
        if (n.dot(avgF) < 0 && s.side == null) n.negate();
        const nn = n.clone().applyAxisAngle(V(0, 1, 0), daz(k) + deg(s.az ?? 14));
        const visW = Math.max(3.2, spread * 2 + 1.8), d = dz(k, s.dist ?? Math.max(visW / (2 * tanH * 0.5625), 4.4));   // the frame is 9:16: fit the width
        return { pos: c.clone().addScaledVector(nn, d).add(V(0, 0.45 + (s.type === 'group' ? 0.5 : 0) + dh(k), 0)), look: c.clone().add(V(0, -0.15, 0)), fov: FOV };
      };
      case 'ots': return (k, t) => {   // over the shoulder of ids[0] toward ids[1] (a character, prop or [x,(y),z])
        const a = this.target(ids[0], t, s.set), b = this.target(ids[1] ?? s.to, t, s.set); if (!a || !b) return front(ids[0], 'medium', 0.5, 0.62, 0.6, k, t);
        const d = V().subVectors(a, b).setY(0).normalize(), l = V(-d.z, 0, d.x).multiplyScalar(side);
        const far = a.distanceTo(b);
        return { pos: a.clone().addScaledVector(d, dz(k, 1.3)).addScaledVector(l, 0.6).add(V(0, 0.12, 0)), look: b.clone().add(V(0, -0.25, 0)), fov: s.fov ?? clamp(2 * Math.atan(2.6 / (far + 1.3)) * 180 / Math.PI, 14, 46) };
      };
      case 'track': return (k, t) => {
        const ch = chOf(ids[0]); const r = ch ? ch.root.position.clone() : V(); const Hc = ch ? ch.k * 2 : 1.8; const h = headingOf(ids[0]) + deg(s.az ?? 28) * side;
        const d = s.dist ?? (s.size ?? 3.4) / (2 * tanH);
        return { pos: r.clone().add(V(Math.sin(h) * d, Hc * 0.62, Math.cos(h) * d)), look: r.clone().add(V(0, Hc * 0.5, 0)), fov: FOV };
      };
      case 'follow': return (k, t) => this.followCam(s, t, FOV);
      case 'impact': return (k, t) => {   // where the bullet lands, wide enough to see the target react
        const sf = W.shotsFired.filter((x) => x.who === ids[0]).sort((a, b) => Math.abs(a.tHit - s.t0) - Math.abs(b.tHit - s.t0))[0];
        if (!sf) return front(ids[0], 'medium', 0.5, 0.62, 0.6, k, t);
        const P = sf.pts[sf.pts.length - 1], A = sf.pts[sf.pts.length - 2], dIn = V().subVectors(P, A).setY(0).normalize();
        const ch = W.cast[sf.target]?.ch, look = ch ? ch.root.position.clone().add(V(0, ch.k * 1.25, 0)) : P.clone();
        const sd = V(-dIn.z, 0, dIn.x); if (sd.dot(V().subVectors(sf.pts[0], look)) < 0) sd.negate(); sd.multiplyScalar(side);
        const d = dz(k, s.dist ?? (s.size ?? 3.2) / (2 * tanH));
        return { pos: look.clone().addScaledVector(sd, d * 0.95).addScaledVector(dIn, -d * 0.25).add(V(0, 0.3, 0)), look, fov: FOV, handheld: 0.25 };
      };
      case 'ricochet': return (k, t) => {   // side-on: the plate the bullet bounces off AND where it goes, in one frame
        const sf = W.shotsFired.filter((x) => x.who === ids[0] && x.pts.length > 2).sort((a, b) => Math.abs(a.hits[0] - s.t0) - Math.abs(b.hits[0] - s.t0))[0];
        if (!sf) return front(ids[0], 'wide', 0.5, 0.7, 0.5, k, t);
        // behind the target, looking back up the bounce: the plate in the distance, the bullet coming at camera
        const B = sf.pts[sf.pts.length - 2], E = sf.pts[sf.pts.length - 1];
        const ax = V().subVectors(E, B).setY(0).normalize(), sd = V(-ax.z, 0, ax.x); if (sd.dot(V().subVectors(sf.pts[0], E).setY(0)) < 0) sd.negate();
        const ch = W.cast[sf.target]?.ch, base = ch ? ch.root.position.clone() : E.clone().setY(0);
        const pos = base.clone().addScaledVector(ax, dz(k, s.dist ?? 2.3)).addScaledVector(sd, 0.9 * side).add(V(0, 1.55, 0));
        return { pos, look: B.clone().lerp(E, 0.3).add(V(0, -0.15, 0)), fov: s.fov ?? 44, handheld: 0.15 };
      };
      case 'orbit': return (k, t) => { const c = centroid(t); const a = deg(s.az ?? 0) + lerp(-0.7, 0.7, k) * side; return { pos: orbit(c, s.dist ?? 4.2, a, s.height ?? 0.2), look: c.clone().add(V(0, -0.35, 0)), fov: FOV }; };
      case 'crane': return (k, t) => {
        const c = centroid(t); const a = deg(s.az ?? 200);
        const p0 = c.clone().add(V(Math.sin(a) * 3.6, 0.2, Math.cos(a) * 3.6)), p1 = c.clone().add(V(Math.sin(a) * (s.dist ?? 14), s.height ?? 8.5, Math.cos(a) * (s.dist ?? 14)));
        return { pos: lerpV(p0, p1, k), look: lerpV(c.clone().add(V(0, -0.3, 0)), c.clone().add(V(0, -1.5, 0)), k), fov: lerp(42, 50, k), handheld: 0.2 };
      };
      case 'establish': return (k, t) => {
        const st = W.sets[s.set || this.firstSet];
        const c = ids.length ? centroid(t) : (() => { const [x, z] = this.toW(st.area || [0, 0], st.id); return V(x, 1.4, z); })();
        const inside = st && !st.mood.sky, a = deg(s.az ?? (inside ? 20 : 150)) + lerp(-0.15, 0.15, k);
        return { pos: orbit(c, s.dist ?? (inside ? 5.5 : 9), a, s.height ?? (inside ? 0.6 : 2.6)), look: c.clone().add(V(0, -0.5, 0)), fov: s.fov ?? 48 };
      };
      case 'pos': return () => { const [x, z] = this.toW([s.pos[0], s.pos[2]], s.set); const [lx, lz] = this.toW([s.look[0], s.look[2]], s.set); return { pos: V(x, s.pos[1], z), look: V(lx, s.look[1], lz), fov: s.fov ?? 42 }; };
      default: return this.shotFn({ ...s, type: 'medium' });
    }
  }
  followCam(s, t, FOV) {   // ride beside the bullet (or a thrown prop) from the muzzle to the hit
    const W = this.W, ids = [].concat(s.on || []);
    if (s.prop) {
      const f = W.flights.find((x) => x.prop === s.prop && x.who === ids[0]);
      if (f && f.p0) { const u = clamp((t - f.t0) / f.dur), p = this.flightPos(f, u), d = V().subVectors(f.p1, f.p0).setY(0).normalize(), sd = V(-d.z, 0, d.x); return { pos: p.clone().addScaledVector(d, -2.2).addScaledVector(sd, 1.3).add(V(0, 0.7, 0)), look: p.clone().addScaledVector(d, 1.2), fov: FOV, handheld: 0.15 }; }
    }
    const sf = W.shotsFired.filter((x) => x.who === ids[0]).sort((a, b) => Math.abs(a.tF - s.t0) - Math.abs(b.tF - s.t0))[0];
    if (!sf) return { pos: V(0, 2, 5), look: V(0, 1, 0), fov: FOV };
    const b = this.bulletAt(sf, Math.min(t, sf.tHit - 0.02)), dc = b.dCam, sd = V(-dc.z, 0, dc.x).normalize().multiplyScalar(s.side ?? 1);
    if (!(sd.lengthSq() > 1e-4)) sd.set(1, 0, 0);
    const early = Math.exp(-Math.max(0, t - sf.tF) * 2.5);   // swing wide of the shooter while the bullet leaves the muzzle
    return { pos: b.p.clone().addScaledVector(dc, -1.0).addScaledVector(sd, 0.26 + 1.1 * early).add(V(0, 0.12 + 0.3 * early, 0)), look: b.p.clone().addScaledVector(dc, 0.7), fov: s.fov ?? 50, handheld: 0.1 };
  }

  // ======================= explainer (Blueprint) =======================
  prepExplainer() {
    const E = this.S.explainer, lines = E.lines || [];
    const a = this.line(lines[0]).start;
    const items = (E.items || []).map((it, i) => ({ ...it, t: this.time(it.at ?? i * 0.4, it.line != null ? this.line(it.line).start : a), i }));
    let n = 0; for (const it of items) if (it.type === 'note') it.n = ++n;
    const v = E.verdict || null;
    const stamp = v ? this.time(v.at ?? 'E' + lines[lines.length - 1], this.line(lines[lines.length - 1]).start) + (v.offset ?? 0.25) : null;
    this.BP = { a, items, stamp, end: this.lines[lines[lines.length - 1] + 1]?.start ?? this.END };
  }
  explainerShots() {
    const E = this.S.explainer, B = this.BP, bp = this.W.bp, lines = E.lines;
    const top = (u, v, h) => { const P = bp.toWorld(u, v); return { pos: P.clone().add(V(0, h, -0.12 * h)), look: P, fov: 40, handheld: 0.08 }; };
    const out = [{ t0: B.a, t1: this.line(lines[1] ?? lines[0]).start, bp: true, fn: (k) => top(600, lerp(1000, 860, k), lerp(6.6, 5.0, k)) }];
    if (out[0].t1 <= out[0].t0) out[0].t1 = B.stamp ? B.stamp - 0.12 : B.end;
    for (let j = 1; j < lines.length; j++) {
      const t0 = this.line(lines[j]).start, t1 = j + 1 < lines.length ? this.line(lines[j + 1]).start : (B.stamp ? B.stamp - 0.12 : B.end);
      const its = B.items.filter((it) => it.t >= t0 - 0.3 && it.t < t1 && it.type !== 'note');
      const bb = bbox(its);
      const cx = bb ? (bb[0] + bb[2]) / 2 : 600, cy = bb ? (bb[1] + bb[3]) / 2 : 760;
      const span = bb ? Math.max((bb[2] - bb[0]) / 1200 * 2.4 / 0.42, (bb[3] - bb[1]) / 2000 * 4.0 / 0.75) : 4.6;
      const h = clamp(span, 3.8, 5.4), pc = [clamp(cx, 440, 760), clamp(cy, 600, 1200)];
      out.push({ t0, t1, bp: true, fn: (k) => top(lerp(pc[0] - 30, pc[0] + 30, k), lerp(pc[1] + 30, pc[1] - 30, k), lerp(h * 1.04, h * 0.96, k)) });
    }
    if (B.stamp) out.push({ t0: B.stamp - 0.12, t1: B.end, bp: true, fn: (k) => top(855, 1820, lerp(1.9, 2.1, k)) });
    return out.filter((s) => s.t1 > s.t0 + 0.05);
  }
  drawExplainer(t) {
    const bp = this.W.bp, B = this.BP, E = this.S.explainer;
    if (t < B.a - 0.05) { bp.commit(0); return; }
    const P = (t0, d) => clamp((t - t0) / d);
    bp.begin();
    const unroll = ease(P(B.a, 0.9));
    bp.line([[40, 40], [1160, 40], [1160, 1960], [40, 1960], [40, 40]], P(B.a + 0.3, 0.8), 3.2);
    bp.line([[54, 54], [1146, 54], [1146, 1946], [54, 1946], [54, 54]], P(B.a + 0.45, 0.8), 1.2);
    if (E.title) bp.text(E.title.toUpperCase(), 600, 150, P(B.a + 0.5, 1.0), { size: E.titleSize ?? (E.title.length > 18 ? 74 : 92), align: 'center' });
    if (E.subtitle) bp.text(E.subtitle.toUpperCase(), 600, 210, P(B.a + 1.0, 0.9), { size: 34, align: 'center' });
    const notes = B.items.filter((it) => it.type === 'note');
    if (notes.length) { const t0 = notes[0].t - 0.3; bp.text('GENERAL NOTES', 90, 1250, P(t0, 0.6), { size: 44 }); bp.line([[90, 1262], [420, 1262]], P(t0 + 0.3, 0.4), 1.4); }
    for (const it of B.items) this.drawItem(it, t, P);
    const v = E.verdict;
    if (v) {
      const tb = P(B.a + 1.4, 1.2);
      bp.line([[560, 1700], [1146, 1700]], tb, 3.0); bp.line([[560, 1700], [560, 1946]], tb, 3.0);
      for (const [i, y] of [1760, 1820, 1880].entries()) bp.line([[560, y], [1146, y]], P(B.a + 1.6 + i * 0.15, 0.6), 1.2);
      const fields = [...(v.fields || [['PROJECT', E.title || '']]).slice(0, 3)];
      while (fields.length < 3) fields.push(['', '']);
      fields.push([v.field || 'STATUS', v.from || 'IMPOSSIBLE']);
      fields.forEach(([kk, vv], i) => { const y = 1743 + i * 60; bp.text(String(kk).toUpperCase(), 578, y, P(B.a + 1.8 + i * 0.2, 0.5), { size: 22, font: 'BPTech', weight: 700 }); bp.text(String(vv).toUpperCase(), 760, y, P(B.a + 2.0 + i * 0.2, 0.7), { size: String(vv).length > 18 ? 30 : 38 }); });
      if (t > B.stamp - 0.05) bp.line([[752, 1912], [Math.min(1130, 760 + 22 * String(v.from || 'IMPOSSIBLE').length), 1912]], P(B.stamp - 0.05, 0.2), 3.0);
      bp.stamp(String(v.stamp || 'DONE').toUpperCase(), 870, 1815, -0.16, P(B.stamp, 0.25), v.stampSize ?? (String(v.stamp || '').length > 7 ? 92 : 120));
    }
    bp.commit(unroll);
  }
  drawItem(it, t, P) {
    const bp = this.W.bp, d = it.dur ?? DUR[it.type] ?? 0.8, p = P(it.t, d), w = it.type === 'box' ? it.lw : (it.lw ?? it.w);
    if (t < it.t - 0.01) return;
    const label = (s) => (typeof s !== 'string' ? s : s.replace(/\{([\d.]+)\}/g, (_, n) => { const dec = (n.split('.')[1] || '').length; return (parseFloat(n) * ease(clamp(p * 1.4 - 0.3))).toFixed(dec); }));
    switch (it.type) {
      case 'line': return bp.line(it.pts, p, w ?? 3.2, it.dash);
      case 'circle': return bp.arc(it.c[0], it.c[1], it.r, p, w ?? 4, it.start ?? -Math.PI / 2, it.span ?? Math.PI * 2);
      case 'arc': return bp.arc(it.c[0], it.c[1], it.r, p, w ?? 3, it.start ?? 0, it.span ?? Math.PI / 2);
      case 'arrow': return bp.arrow(it.from, it.to, p, w ?? 4, it.head ?? 20);
      case 'text': return bp.text(label(it.s), it.x, it.y, p, { size: it.size ?? 44, align: it.align ?? 'left', font: it.font, weight: it.weight });
      case 'formula': return bp.text(label(it.s), 600, it.y ?? 330, p, { size: it.size ?? 70, align: 'center' });
      case 'dim': return bp.dim(it.a, it.b, it.off ?? -60, label(it.label ?? ''), p, it.size ?? 38);
      case 'balloon': return bp.balloon(it.n ?? 1, it.x, it.y, it.to, (it.label || '').toUpperCase(), p);
      case 'hatch': return bp.hatch(it.x0, it.y0, it.x1, it.y1, p, it.gap ?? 14);
      case 'ground': { const y = it.y ?? 1010; bp.line([[80, y], [1120, y]], clamp(p * 2), 3.2); bp.hatch(80, y + 2, 1120, y + 46, clamp(p * 2 - 1), 14); return; }
      case 'box': return bp.line([[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h], [it.x, it.y]], p, w ?? 3.2);
      case 'note': return bp.text(`${it.n}.  ${label(it.s).toUpperCase()}`, 90, 1320 + (it.n - 1) * 65, p, { size: it.size ?? 34 });
      case 'cross': { const [x, y] = it.c, r = it.r ?? 40; bp.line([[x - r, y - r], [x + r, y + r]], clamp(p * 2), 5); bp.line([[x + r, y - r], [x - r, y + r]], clamp(p * 2 - 1), 5); return; }
      case 'check': { const [x, y] = it.c, r = it.r ?? 40; bp.line([[x - r, y], [x - r * 0.3, y + r * 0.7], [x + r, y - r * 0.8]], p, 5); return; }
      case 'stick': return stickDraw(bp, it, p);
      default: console.warn('story: unknown blueprint item', it.type);
    }
  }

  // ======================= per frame =======================
  frame(t, ctx) {
    const W = this.W;
    const cur = W.director.shotAt(t);
    const tq = cur.spec?.type === 'tilt' ? Math.floor(t * 8) / 8 : t;
    // props: keyframed moves
    for (const id in W.props) {
      const pr = W.props[id]; if (!pr.keys.length) continue;
      let pos = pr.home.clone(), rot = pr.rot0.clone(), vis = !pr.spec.hidden;
      let prev = { pos: pr.home.clone(), rot: pr.rot0.clone() };
      for (const kf of pr.keys) {
        const kp = kf.local ? V(...kf.local) : kf.to ? (() => { const [x, z] = this.toW(kf.to, pr.spec.set); return V(x, W.ground.height(x, z) + (kf.y ?? pr.spec.y ?? 0), z); })() : kf.pos ? (() => { const [x, z] = this.toW([kf.pos[0], kf.pos[2]], pr.spec.set); return V(x, kf.pos[1], z); })() : prev.pos.clone();
        const kr = kf.rot ? new THREE.Euler(...kf.rot.map(deg)) : prev.rot.clone();
        const dur = kf.dur ?? 0.6;
        if (tq >= kf.t) {
          const u = kf.ease === 'drop' ? clamp((tq - kf.t) / dur) ** 2 : ease((tq - kf.t) / dur);
          pos = prev.pos.clone().lerp(kp, u); rot = new THREE.Euler(lerp(prev.rot.x, kr.x, u), lerp(prev.rot.y, kr.y, u), lerp(prev.rot.z, kr.z, u));
          if (kf.show) vis = true; if (kf.hide) vis = false;
        }
        prev = { pos: kp, rot: kr };
      }
      pr.o.position.copy(pos); pr.o.rotation.copy(rot); pr.o.visible = vis;
      if (pr.spec.bob) pr.o.position.y += Math.sin(tq * 2.2) * pr.spec.bob;
    }
    // characters
    for (const id in W.cast) { const ch = W.cast[id].ch; applyState(ch, this.stateOf(id, tq), W.ground, tq); ch.root.updateMatrixWorld(true); }
    // two-hand carries
    for (const h of W.hold) {
      const pr = W.props[h.prop], ch = W.cast[h.who]?.ch; if (!pr || !ch) continue;
      if (tq >= h.t0 && tq < h.t1) {
        const a = ch.j.handL.getWorldPosition(V()), b = ch.j.handR.getWorldPosition(V());
        const box = new THREE.Box3().setFromObject(pr.o), hh = (box.max.y - box.min.y) / 2;
        pr.o.position.copy(a.add(b).multiplyScalar(0.5)).add(V(0, -hh * 0.9, 0)); pr.o.rotation.set(0, ch.root.rotation.y, 0); pr.o.visible = true;
      } else if (tq >= h.t1 && h.t1 < 1e8 && !W.hold.some((x) => x.prop === h.prop && x.t0 > h.t0 && tq >= x.t0)) {
        const f = V(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
        const spot = h.to ? V(h.to[0], 0, h.to[1]) : ch.root.position.clone().addScaledVector(f, 0.55);
        if (!h.giveTo) { pr.o.position.set(spot.x, W.ground.height(spot.x, spot.z) + (pr.spec.y ?? 0), spot.z); pr.o.rotation.set(0, ch.root.rotation.y, 0); }
      }
    }
    // one-hand grips, then what happens to a prop after it leaves the hand
    for (const g of W.grips) if (tq >= g.t1 && g.t1 < 1e8) {
      const pr = W.props[g.prop]; if (!pr) continue;
      if (g.end === 'holster') pr.o.visible = false;
      else if (g.end === 'put') { const ch = W.cast[g.who].ch, f = V(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y)); const sp = g.place ? V(g.place[0], 0, g.place[1]) : ch.root.position.clone().addScaledVector(f, 0.5); pr.o.position.set(sp.x, W.ground.height(sp.x, sp.z) + (pr.spec.putY ?? 0.02), sp.z); pr.o.rotation.set(0, ch.root.rotation.y, 0); }
    }
    this.placeHeld(tq);
    for (const f of W.flights) { if (tq < f.t0 || !f.p0) continue; const pr = W.props[f.prop], u = clamp((tq - f.t0) / f.dur); pr.o.position.copy(this.flightPos(f, u)); pr.o.rotation.set(u < 1 ? (tq - f.t0) * 9 : H90, pr.o.rotation.y, 0); pr.o.visible = true; }
    this.drawShots(t, ctx);
    for (const d of W.decals) d.m.visible = t >= d.t;
    W.wind.set(t); W.clouds.update(t); W.poles?.update(t); W.motes.update(t); W.sparks.update(t);
    for (const s of W.setList) s.update(t);
    // camera
    const { look, r } = W.director.apply(t);
    const cam = ctx.camera, set = this.setAt(cam.position.x, cam.position.z);
    set.clampCam(cam.position);
    const gyc = W.ground.height(cam.position.x, cam.position.z) + 0.22;
    if (cam.position.y < gyc) cam.position.y = gyc;
    cam.lookAt(look); if (r.roll) cam.rotateZ(r.roll);
    // the set's mood: light, fog, sky (sky + clouds ride with the camera so every set has them overhead)
    const m = set.mood;
    W.lights.sun.intensity = m.sun; W.lights.hemi.intensity = m.hemi;
    if (m.hemiSky != null) { W.lights.hemi.color.set(m.hemiSky); W.lights.hemi.groundColor.set(m.hemiGround); } else { W.lights.hemi.color.set(0xc4d8f2); W.lights.hemi.groundColor.set(0x5a6234); }
    ctx.scene.fog.color.set(m.fog[0]); ctx.scene.fog.density = m.fog[1];
    ctx.scene.background = m.sky ? null : new THREE.Color(m.fog[0]);
    ctx.scene.environmentIntensity = m.sky ? 0.85 : 0.3;
    if (W.skyDome) { W.skyDome.visible = m.sky; W.skyDome.position.set(cam.position.x, 0, cam.position.z); }
    for (const c of W.clouds.cards) { c.mesh.visible = m.sky; c.mesh.position.x += cam.position.x; c.mesh.position.z += cam.position.z; c.mesh.lookAt(cam.position.x, c.mesh.position.y, cam.position.z); }
    if (m.exposure != null) ctx.renderer.toneMappingExposure = m.exposure;
    ctx.post = { tilt: r.tilt ?? 0, sat: r.tilt ? 1.22 : 1, band: 0.5 };
    if (r.tilt) { cam.updateMatrixWorld(); const id = [].concat(cur.spec?.on || this.S.cast?.[0]?.id)[0]; const hp = this.target(id, t); if (hp) { const p = hp.clone().project(cam); ctx.post.band = clamp(p.y * 0.5 + 0.5, 0.2, 0.8); } }
    W.trees?.update(t, cam);
    W.lights.follow(V(look.x * 0.6 + cam.position.x * 0.4, 0, look.z * 0.6 + cam.position.z * 0.4));
    W.dust.update(t, ctx.H * ctx.renderer.getPixelRatio());
    if (W.bp) this.drawExplainer(t);
    if (this.hooks.frame) this.hooks.frame(t, W, ctx, this);
  }
  drawShots(t, ctx) {   // muzzle flash, the bullet + its streak, hats knocked off
    const W = this.W;
    if (!W.fxObjs) {
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), color: 0xffe08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const fl = new THREE.PointLight(0xffc060, 0, 8, 1.5);
      const bullet = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 10).rotateX(H90), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), color: 0xffc860, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(0.22); bullet.add(glow);
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.003, 1.2, 8, 1, true).rotateX(H90), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      for (const o of [flash, fl, bullet, trail]) { o.visible = false; ctx.scene.add(o); }
      W.fxObjs = { flash, fl, bullet, trail };
    }
    const { flash, fl, bullet, trail } = W.fxObjs;
    flash.visible = bullet.visible = trail.visible = false; fl.intensity = 0;
    for (const s of W.shotsFired) {
      const a = t - s.tF;
      if (a >= 0 && a < 0.1) { flash.visible = true; flash.position.copy(s.pts[0]); flash.scale.setScalar(0.3 + a * 4); fl.position.copy(s.pts[0]); fl.intensity = 30 * (1 - a / 0.1); }
      if (a >= 0 && t <= s.tHit) {
        const b = this.bulletAt(s, t); bullet.visible = trail.visible = true;
        bullet.position.copy(b.p); bullet.lookAt(b.p.clone().add(b.d));
        const back = Math.min(0.6, (t - (s.hits[b.seg - 1] ?? s.tF)) * 6);
        trail.scale.z = Math.max(0.05, back / 0.6); trail.position.copy(b.p).addScaledVector(b.d, -0.6 * trail.scale.z); trail.lookAt(b.p);
      }
      if (s.hatFly) {
        const h = s.hatFly, ch = W.cast[h.who].ch;
        if (t >= h.t) {
          const gy = W.ground.height(h.p0.x, h.p0.z) + 0.06;
          let tl = t - h.t, p = h.p0.clone().addScaledVector(h.v, tl).add(V(0, -4.9 * tl * tl, 0));
          if (p.y < gy) { const A = -4.9, B = h.v.y, C = h.p0.y - gy; tl = (-B - Math.sqrt(B * B - 4 * A * C)) / (2 * A); p = h.p0.clone().addScaledVector(h.v, tl).add(V(0, -4.9 * tl * tl, 0)); p.y = gy; }
          ch.face.updateWorldMatrix(true, false);
          const pl = ch.face.worldToLocal(p.clone()), c0 = ch.face.worldToLocal(h.p0.clone());
          ch.hatG.position.copy(pl.sub(c0)); ch.hatG.rotation.set(-tl * h.spin, tl * 3, tl * h.spin * 0.4);
          ch.hatG.userData.off = true;
        } else if (!W.shotsFired.some((o) => o !== s && o.hatFly?.who === h.who && t >= o.hatFly.t)) { ch.hatG.position.set(0, 0, 0); ch.hatG.rotation.set(0, 0, 0); }
      }
    }
  }
}

// ---------------- helpers ----------------
function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, 'rgba(255,210,120,0.9)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(255,240,200,0.9)'; for (let i = 0; i < 6; i++) { g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, -6); g.lineTo(60, 0); g.lineTo(0, 6); g.fill(); g.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function isAncestor(a, o) { for (let x = o; x; x = x.parent) if (x === a) return true; return false; }
const DUR = { line: 0.6, circle: 0.8, arc: 0.6, arrow: 0.6, text: 0.9, formula: 1.0, dim: 1.2, balloon: 0.9, hatch: 0.7, ground: 1.0, box: 0.7, note: 1.3, cross: 0.4, check: 0.4, stick: 0.9 };
function bbox(items) {
  let b = null; const add = (x, y) => { if (x == null || y == null) return; if (!b) b = [x, y, x, y]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); };
  for (const it of items) {
    (it.pts || []).forEach((p) => add(...p)); if (it.c) { add(it.c[0] - (it.r || 40), it.c[1] - (it.r || 40)); add(it.c[0] + (it.r || 40), it.c[1] + (it.r || 40)); }
    if (it.from) { add(...it.from); add(...it.to); } if (it.a) { add(...it.a); add(...it.b); }
    if (it.x != null && it.y != null) { add(it.x, it.y); if (it.w) add(it.x + it.w, it.y + (it.h || 0)); if (it.type === 'stick') add(it.x, it.y - (it.h ?? 200)); }
    if (it.type === 'formula') add(600, it.y ?? 330);
  }
  return b;
}
function stickDraw(bp, it, p) {   // a stick figure in white ink: feet at (x, y), height h, a pose
  const h = it.h ?? 200, x = it.x, y = it.y, s = h / 200, dir = it.flip ? -1 : 1;
  const hip = [x, y - 95 * s], neck = [x + 4 * s * dir, y - 165 * s], hr = 18 * s;
  bp.line([hip, neck], p, 3.2); bp.arc(neck[0] + 2 * dir, neck[1] - hr - 2, hr, p, 3.2);
  bp.line([hip, [x - 14 * s, y - 48 * s], [x - 22 * s, y]], p, 2.8); bp.line([hip, [x + 14 * s, y - 48 * s], [x + 20 * s, y]], p, 2.8);
  const armP = { stand: [[-24, -110], [-26, -70], [24, -110], [26, -70]], cheer: [[-30, -195], [-34, -235], [30, -195], [34, -235]], point: [[-24, -110], [-26, -72], [40, -160], [82, -168]],
    push: [[44, -150], [86, -152], [46, -140], [88, -140]], think: [[-24, -110], [-26, -72], [22, -130], [10, -172]], shrug: [[-34, -150], [-48, -178], [34, -150], [48, -178]], aim: [[30, -150], [70, -152], [40, -150], [92, -150]] }[it.pose || 'stand'];
  const A = (dx, dy) => [x + dx * s * dir, y + dy * s];
  bp.line([neck, A(armP[0][0], armP[0][1]), A(armP[1][0], armP[1][1])], p, 2.6); bp.line([neck, A(armP[2][0], armP[2][1]), A(armP[3][0], armP[3][1])], p, 2.6);
  if (it.label) bp.text(String(it.label).toUpperCase(), x, y + 44, p, { size: 30, align: 'center' });
}
function makeProp(pr) {   // procedural props. Hand-held ones: grip at the origin, pointing along +z
  const c = col(pr.color, 0x9a7a52), g = new THREE.Group();
  const dim = (o) => { if (o.color != null) o.color = new THREE.Color(o.color).multiplyScalar(0.62); return o; };
  const MS = (o) => new THREE.MeshStandardMaterial(dim({ roughness: 0.85, ...o }));
  const m = MS({ color: c });
  const mesh = (geo, mat = m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const sz = pr.size || [];
  switch (pr.kind) {
    case 'box': mesh(new THREE.BoxGeometry(sz[0] ?? 0.5, sz[1] ?? 0.4, sz[2] ?? 0.4), m, (sz[1] ?? 0.4) / 2); break;
    case 'crate': {
      const W2 = sz[0] ?? 0.9, H2 = sz[1] ?? 0.55, D2 = sz[2] ?? 0.6;
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const q = cv.getContext('2d');
      q.fillStyle = '#d9b77c'; q.fillRect(0, 0, 512, 320); q.fillStyle = 'rgba(80,50,20,0.25)'; for (let y = 0; y < 320; y += 80) q.fillRect(0, y, 512, 6);
      q.strokeStyle = '#8a6a3a'; q.lineWidth = 18; q.strokeRect(9, 9, 494, 302);
      if (pr.text) { q.fillStyle = '#5a3f22'; q.font = 'bold 44px Georgia'; q.textAlign = 'center'; q.fillText(String(pr.text).toUpperCase(), 256, 175); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      mesh(new THREE.BoxGeometry(W2, H2, D2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: 0xc8c8c8 }), H2 / 2); break;
    }
    case 'sack': { const o = mesh(new THREE.SphereGeometry(0.16, 16, 12), MS({ color: col(pr.color, 0x9c7a48), roughness: 1 }), 0.15); o.scale.set(1, 1.2, 0.85); const tie = mesh(new THREE.ConeGeometry(0.05, 0.1, 8), o.material, 0.36); tie.rotation.x = Math.PI; break; }
    case 'ball': mesh(new THREE.SphereGeometry(sz[0] ?? 0.12, 20, 14), MS({ color: col(pr.color, 0xd94f3a), roughness: 0.6 }), sz[0] ?? 0.12); break;
    case 'rock': case 'boulder': { const r = sz[0] ?? 0.5; const geo = new THREE.IcosahedronGeometry(r, 3); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const v = V(pa.getX(i), pa.getY(i), pa.getZ(i)); v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 9) * Math.cos(v.z * 7)); pa.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); mesh(geo, MS({ color: col(pr.color, 0x9d9a92), roughness: 0.95, flatShading: true }), r * 0.9); break; }
    case 'plank': case 'beam': { const o = mesh(new THREE.BoxGeometry(sz[0] ?? 2.4, sz[1] ?? 0.06, sz[2] ?? 0.22), MS({ color: col(pr.color, 0x8a6a45), roughness: 0.9 }), (sz[1] ?? 0.06) / 2); o.position.x = -(pr.pivot ?? 0); if (pr.pivot != null) { o.position.y = 0; const pin = mesh(new THREE.CylinderGeometry(0.035, 0.035, (sz[2] ?? 0.22) + 0.1, 12), MS({ color: 0x3a3a3e, metalness: 0.6, roughness: 0.4 })); pin.rotation.x = H90; } break; }
    case 'weight': { const mm = MS({ color: col(pr.color, 0x45474d), metalness: 0.5, roughness: 0.5 }); mesh(new THREE.CylinderGeometry(sz[0] ?? 0.13, (sz[0] ?? 0.13) * 1.15, sz[1] ?? 0.2, 16), mm, (sz[1] ?? 0.2) / 2); mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 16), mm, (sz[1] ?? 0.2) + 0.04); break; }
    case 'pole': case 'stand': { const hgt = sz[1] ?? 1.1, mm = MS({ color: col(pr.color, 0x6e5236), roughness: 0.9 }); mesh(new THREE.CylinderGeometry(0.06, 0.08, hgt, 10), mm, hgt / 2); mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mm, 0.03); break; }
    case 'plate': case 'panel': {   // a steel plate (ricochet target): size [w, h], faces +z; set y + rot in story.json
      const mm = new THREE.MeshStandardMaterial({ color: col(pr.color, 0x8d949c), metalness: 0.85, roughness: 0.35 }); mesh(new THREE.BoxGeometry(sz[0] ?? 0.9, sz[1] ?? 0.7, 0.04), mm, 0);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.SphereGeometry(0.025, 8, 6), MS({ color: 0x555a60, metalness: 0.8 }), y * ((sz[1] ?? 0.7) / 2 - 0.06), x * ((sz[0] ?? 0.9) / 2 - 0.06), 0.025);
      break;
    }
    case 'bottles': { for (let i = 0; i < (pr.n ?? 3); i++) { const gm = MS({ color: [0x3a6a3a, 0x6a4a2a, 0x2a4a6a][i % 3], roughness: 0.15 }); mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), gm, 0.08, (i - 1) * 0.16); mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 10), gm, 0.2, (i - 1) * 0.16); } break; }
    case 'coin': mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), MS({ color: 0xe8c04a, metalness: 0.8, roughness: 0.3 }), 0.006); break;
    case 'post': mesh(new THREE.CylinderGeometry(0.06, 0.07, sz[1] ?? 1.2, 10), MS({ color: col(pr.color, 0x6e5236) }), (sz[1] ?? 1.2) / 2); break;
    case 'barrel': { mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.85, 16), MS({ color: col(pr.color, 0x9b6a43) }), 0.425); for (const y of [0.18, 0.67]) mesh(new THREE.TorusGeometry(0.3, 0.02, 6, 20).rotateX(H90), MS({ color: 0x3a3a3a }), y); break; }
    case 'orecart': { const mm = MS({ color: col(pr.color, 0x8a8f96), metalness: 0.5, roughness: 0.6 }); mesh(new THREE.BoxGeometry(0.9, 0.55, 1.3), mm, 0.55); for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]]) { const w = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), MS({ color: 0x2a2a2a }), 0.16, x, z); w.rotation.z = H90; } mesh(new THREE.SphereGeometry(0.38, 10, 8), MS({ color: 0x9a9a9a, flatShading: true }), 0.82); break; }
    case 'revolver': {
      const steel = MS({ color: 0x6a6e76, metalness: 0.85, roughness: 0.3 }), ivory = MS({ color: 0xf6f0e2, roughness: 0.6 });
      const grip = mesh(new THREE.BoxGeometry(0.034, 0.11, 0.05), ivory, -0.035, 0, -0.012); grip.rotation.x = 0.35;
      mesh(new THREE.BoxGeometry(0.04, 0.055, 0.11), steel, 0.028, 0, 0.045);
      const cyl = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.065, 12), steel, 0.03, 0, 0.07); cyl.rotation.x = H90;
      const bar = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 10), steel, 0.045, 0, 0.2); bar.rotation.x = H90;
      g.userData.muzzle = V(0, 0.045, 0.31); break;
    }
    case 'rifle': {
      const steel = MS({ color: 0x3a3e44, metalness: 0.85, roughness: 0.3 }), wood = MS({ color: 0xa86a3a, roughness: 0.7 });
      const stock = mesh(new THREE.BoxGeometry(0.045, 0.11, 0.38), wood, -0.03, 0, -0.2); stock.rotation.x = -0.15;
      mesh(new THREE.BoxGeometry(0.05, 0.065, 0.2), steel, 0.02, 0, 0.06);
      const bar = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.78, 10), steel, 0.045, 0, 0.52); bar.rotation.x = H90;
      mesh(new THREE.BoxGeometry(0.042, 0.04, 0.36), wood, 0.005, 0, 0.33);
      g.userData.muzzle = V(0, 0.045, 0.92); break;
    }
    case 'bullet': { mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 8), MS({ color: 0xd9b04a, metalness: 0.8, roughness: 0.3 }), 0); mesh(new THREE.ConeGeometry(0.009, 0.016, 8), MS({ color: 0xc8843a, metalness: 0.8 }), 0.026); break; }
    case 'bread': { mesh(new THREE.BoxGeometry(0.15, 0.17, 0.04), MS({ color: 0xc58a4a }), 0.06); mesh(new THREE.BoxGeometry(0.13, 0.15, 0.045), MS({ color: 0xffffff }), 0.06); break; }
    case 'apple': mesh(new THREE.SphereGeometry(0.05, 14, 10), MS({ color: 0xff4a3a, roughness: 0.4 }), 0.02); break;
    case 'mug': mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), MS({ color: col(pr.color, 0xaabaca), metalness: 0.4 }), 0.03); break;
    case 'bottle': { const gm = MS({ color: col(pr.color, 0x4a8a4a), roughness: 0.15 }); mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), gm, 0.05); mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 10), gm, 0.17); break; }
    case 'moneybag': { const o = mesh(new THREE.SphereGeometry(0.12, 14, 10), MS({ color: 0xe0c890, roughness: 1 }), -0.05); o.scale.set(1, 1.1, 0.9); mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12).rotateX(H90), MS({ color: 0x5a3f22 }), 0.06); break; }
    case 'pickaxe': { const h = mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.8, 8), MS({ color: 0xa86a3a }), 0, 0, 0.3); h.rotation.x = H90; mesh(new THREE.BoxGeometry(0.03, 0.42, 0.045), MS({ color: 0x6a6e76, metalness: 0.7 }), 0, 0, 0.68); break; }
    case 'lantern': { mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 0.1); mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 12), MS({ color: 0x3a2f26 }), 0.25); break; }
    case 'dynamite': mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10), MS({ color: 0xff4a3a }), 0.06); break;
    case 'book': case 'letter': mesh(new THREE.BoxGeometry(0.16, 0.22, pr.kind === 'book' ? 0.04 : 0.005), MS({ color: col(pr.color, pr.kind === 'book' ? 0xa83a3a : 0xffffff) }), 0.06); break;
    case 'sign': {
      mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), MS({ color: 0x6e5236 }), 0.65);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const q = cv.getContext('2d');
      q.fillStyle = '#c9a874'; q.fillRect(0, 0, 512, 256); q.strokeStyle = '#5a3f22'; q.lineWidth = 14; q.strokeRect(7, 7, 498, 242);
      q.fillStyle = '#2a1d10'; q.font = 'bold 70px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
      const words = String(pr.text || '').toUpperCase().split(' '); const l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      if (l2) { q.fillText(l1, 256, 90); q.fillText(l2, 256, 175); } else q.fillText(l1, 256, 128);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      mesh(new THREE.BoxGeometry(0.9, 0.45, 0.04), [m, m, m, m, new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: 0xc8c8c8 }), m], 1.25);
      break;
    }
    default: mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), m, 0.2);
  }
  return g;
}
const PALETTE = [0x3fa7a0, 0xd8483a, 0x4f9a3a, 0xd9a52e, 0x9a55c4, 0xe0679a, 0x3f7fd0];
const VILLAGE_HOUSES = [[-9.2, -6.8, H90], [-10.2, 7.2, H90 + 0.08], [-8.8, -23.5, H90 - 0.1], [-17, -15, H90 + 0.35], [-19, 17.5, H90 - 0.2], [-25, -3, H90], [-14.5, 28, 0.6], [-6.5, -36, 0.4]];
const DEFAULT_CLOUDS = [
  { az: -150, el: 9, size: 900, sx: 2.4, tall: 1.35, seed: 3 }, { az: -118, el: 6, size: 620, sx: 1.4, tall: 1.0, seed: 8 },
  { az: -178, el: 5, size: 700, sx: 1.6, tall: 0.8, hz: 0.3, seed: 12 }, { az: 160, el: 7, size: 760, sx: 1.8, tall: 1.1, seed: 21 },
  { az: 120, el: 5, size: 600, sx: 1.3, tall: 0.8, hz: 0.35, seed: 27 }, { az: 70, el: 8, size: 840, sx: 2.0, tall: 1.25, seed: 33 },
  { az: 25, el: 6, size: 640, sx: 1.4, tall: 0.85, hz: 0.25, seed: 41 }, { az: -60, el: 7, size: 760, sx: 1.7, tall: 1.1, seed: 52 },
  { az: -95, el: 12, size: 520, sx: 1.1, tall: 0.75, hz: 0.1, seed: 60 }, { az: -20, el: 10, size: 560, sx: 1.2, tall: 0.8, hz: 0.15, seed: 66 },
];
