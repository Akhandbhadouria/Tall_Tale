// Story runtime: turns projects/<slug>/story.json into a World3D film (the boulder film's look, for any topic).
//   set      anime village / meadow (anime-scenes trees, grass, clouds, poles, hills) + kit Sculta props
//   cast     3D stick figures (stickman B1 language) with one accent colour + identity marks
//   beats    per narrator line: what each character does (an action library) and how the camera sees it
//   explainer  Lemo-Opuscar Blueprint: a cyanotype sheet on the ground that draws the concept in drafting order
// Every frame is a pure function of t. Timing refs ("at"): seconds | "L3" | "L3+0.4" | "E3" (line end) | a word
// ("fulcrum", "fulcrum+0.2"): the first spoken word that matches, at/after the beat's line start.
import * as THREE from 'three';
import { Terrain, buildSky, buildLights, buildDetail, loadProps, dressMaterials } from '../engine/world.js';
import { StickFigure } from '../engine/character.js';
import { AnimeWind, buildAnimeSky, buildAnimeClouds, buildAnimeTrees, buildAnimeGrass, buildAnimePoles, buildAnimeHills } from '../engine/animeNature.js';
import { Path, walkingState, sampleTimeline, applyState, standPose, headingTo } from '../engine/motion.js';
import { Dust, Motes } from '../engine/vfx.js';
import { Director, orbit, lerpV } from '../engine/camera.js';
import { Blueprint } from '../engine/blueprint.js';
import { clamp, lerp, smoothstep, ease, rng } from '../engine/noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const H90 = Math.PI / 2;
const KIT_PROPS = ['cottage', 'fence', 'cart', 'well', 'crates', 'lever', 'fulcrum'];
const col = (c, d = 0x5b86b5) => (c == null ? d : typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16));
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');

// ---------------- face presets ----------------
export const FACES = {
  neutral: { smile: 0.15 }, happy: { smile: 0.75, brow: 0.45 }, smug: { smile: 0.6, brow: -0.25, squint: 0.35 },
  worried: { smile: -0.35, browWorry: 0.8, brow: 0.2 }, sad: { smile: -0.65, browWorry: 1.0, brow: 0.1 },
  angry: { brow: -1.0, smile: -0.55, squint: 0.3, flush: 0.55 }, shocked: { open: 0.85, wideEyes: 1, brow: 1.0, smile: -0.2 },
  strain: { squint: 0.75, brow: -0.9, open: 0.3, smile: -0.6, wide: 0.9, flush: 0.7 }, think: { smile: -0.1, brow: 0.35, squint: 0.3 },
  excited: { smile: 0.9, open: 0.45, brow: 0.7, wideEyes: 0.4 }, laugh: { open: 0.75, smile: 0.95, wide: 0.6, squint: 0.65, brow: 0.6, flush: 0.4 },
  confused: { smile: -0.15, brow: 0.6, browWorry: 0.5, open: 0.1 }, proud: { smile: 0.55, brow: 0.3, squint: 0.15 },
};
const face = (f, extra = {}) => ({ ...(typeof f === 'string' ? FACES[f] || {} : f || {}), ...extra });

export class StoryFilm {
  constructor(hooks = {}) { this.hooks = hooks; }

  // ======================= build =======================
  async build(ctx) {
    const { scene, renderer, tex } = ctx;
    const S = this.S = ctx.story || (await (await fetch('story.json')).json());
    this.ctx = ctx; this.lines = ctx.lines.lines; this.END = ctx.lines.duration;
    this.words = Array.isArray(ctx.words) ? ctx.words : ctx.words.words;
    const set = S.set || {};
    const W = this.W = {};

    // ---- sky, light, wind ----
    scene.fog = new THREE.FogExp2(0xd4d6d2, set.fog ?? 0.0021);
    const { sky, sunDir } = buildSky(scene, renderer, { sunEl: set.sunEl ?? 17, sunAz: set.sunAz ?? -140 });
    sky.visible = false; buildAnimeSky(scene, sunDir);
    W.sunDir = sunDir; W.lights = buildLights(scene, sunDir);
    buildAnimeHills(scene);
    const gusts = (set.gusts || [{ at: 3.0, amp: 0.9, dur: 3.5 }]).map((g) => ({ t0: this.time(g.at), amp: g.amp ?? 1, dur: g.dur ?? 3.5 }));
    if (S.climax != null && !set.gusts) gusts.push({ t0: this.time('L' + S.climax) + 0.4, amp: 1.2, dur: 4 });
    W.wind = new AnimeWind(gusts);
    W.clouds = buildAnimeClouds(scene, sunDir, set.clouds || DEFAULT_CLOUDS, W.wind);

    // ---- ground: flat village road (or a mechanics.json profile when the story has physics) ----
    const ground = ctx.physics?.ground || set.ground || [[-80, 0], [80, 0]];
    const terrain = W.terrain = new Terrain({ ground, road: { x0: set.roadX ?? -0.05, halfWidth: set.road === false ? 0.01 : (set.roadHalf ?? 1.95) }, channelHalf: 1.8 });
    scene.add(terrain.build(tex, { size: 320, seg: 460, center: [2, 0] }));

    // ---- props ----
    const P = W.P = await loadProps('assets/props', [...new Set([...KIT_PROPS, ...(S.extraProps || [])])]);
    for (const k in P) dressMaterials(P[k], tex);
    const solids = W.solids = [];
    const gy = (x, z) => terrain.height(x, z);
    const put = (src, x, z, rot = 0, s = 1) => { const o = src.clone(true); o.position.set(x, gy(x, z) - 0.03, z); o.rotation.y = rot; o.scale.setScalar(s); scene.add(o); solids.push(o); return o; };
    const preset = set.preset || 'village';
    const houses = preset === 'village' ? (set.houses || VILLAGE_HOUSES) : (set.houses || []);
    for (const [x, z, r] of houses) put(P.cottage, x, z, r ?? H90);
    if (preset === 'village' && set.decor !== false) { put(P.well, -5.6, 11.2, 0.3); put(P.cart, -6.2, 5.6, 0.45); put(P.crates, -7.6, -4.9, 0.2); put(P.crates, -5.4, -19.5, -0.5); }
    if (set.fences !== false && set.road !== false) {
      for (let z = 7.6; z < 25; z += 3) put(P.fence, -2.7, z, H90 * 3);
      for (let z = -6.2; z > -34; z -= 3) put(P.fence, -2.7, z, H90 * 3);
      for (let z = 8.0; z < 27; z += 3) put(P.fence, 2.6, z, H90 * 3);
      for (let z = -6.0; z > -26; z -= 3) put(P.fence, 2.6, z, H90 * 3);
    }
    // story props: kit Sculta props or procedural ones (box, sack, ball, plank, rock, sign, coin, beam)
    W.props = {};
    for (const pr of S.props || []) {
      const o = P[pr.kind] ? P[pr.kind].clone(true) : makeProp(pr, tex);
      o.scale.setScalar(pr.scale ?? 1); o.rotation.y = THREE.MathUtils.degToRad(pr.rot ?? 0);
      const [x, z] = pr.at || [0, 0]; o.position.set(x, gy(x, z) + (pr.y ?? 0), z);
      scene.add(o); if (pr.solid !== false && !pr.small) solids.push(o);
      W.props[pr.id] = { o, spec: pr, home: o.position.clone(), rot0: o.rotation.clone(), keys: (pr.keys || []).map((k) => ({ ...k, t: this.time(k.at) })).sort((a, b) => a.t - b.t) };
    }
    for (const pr of S.props || []) if (pr.parent && W.props[pr.parent]) {   // attached: rides on another prop (pans on a beam)
      const me = W.props[pr.id]; W.props[pr.parent].o.add(me.o); me.o.position.set(...(pr.local || [0, 0, 0])); me.home = me.o.position.clone(); me.local = true;
      const i = solids.indexOf(me.o); if (i >= 0) solids.splice(i, 1);
    }

    // ---- vegetation (kept out of the action area and the blueprint sheet) ----
    const act = set.area || [0, 0], actR = set.areaR ?? 7;
    const houseFoot = houses.map(([x, z]) => [x, z]);
    const nearHouse = (x, z) => houseFoot.some(([hx, hz]) => Math.abs(x - hx) < 3.8 && Math.abs(z - hz) < 4.2);
    const sheetAt = (S.explainer && (S.explainer.sheet || [0.2, 8.5])) || null;
    const onSheet = (x, z) => sheetAt && Math.abs(x - sheetAt[0]) < 1.5 && Math.abs(z - sheetAt[1]) < 2.3;
    const propFoot = Object.values(W.props).map((p) => [p.home.x, p.home.z]);
    const nearProp = (x, z) => propFoot.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.9);
    W.grass = buildAnimeGrass(scene, terrain, W.wind, { sunDir, count: set.grass ?? 90000, radius: 46, center: [act[0] + 1, act[1]], exclude: (x, z) => nearHouse(x, z) || onSheet(x, z) || nearProp(x, z) });
    buildDetail(scene, terrain, { center: act, radius: 26, exclude: (x, z) => nearHouse(x, z) || onSheet(x, z) || nearProp(x, z), flowers: false });
    const R = rng(set.seed ?? 31), spots = [];
    const clearOf = (x, z) => !nearHouse(x, z) && Math.hypot(x - act[0], z - act[1]) > actR + 4 && !onSheet(x, z);
    const dense = set.trees ?? 1;
    for (let i = 0; i < 70 * dense; i++) { const x = -12 - R() * 40, z = (R() - 0.5) * 90; if (clearOf(x, z) && Math.abs(z) > 3) spots.push({ x, z, kind: R() < 0.6 ? 'oak' : 'pine' }); }
    for (let i = 0; i < 220 * dense; i++) { const x = 5 + R() * 90, z = (R() - 0.5) * 160; if (Math.abs(z) < 7 + Math.max(0, 22 - x) * 0.3 && x < 26) continue; if (clearOf(x, z)) spots.push({ x, z, kind: R() < 0.85 ? 'pine' : 'oak', s: 0.8 + R() * 0.8 }); }
    for (let i = 0; i < 26 * dense; i++) spots.push({ x: -3 - R() * 9, z: -40 - R() * 30, kind: 'pine' });
    for (const t of set.extraTrees || []) spots.push({ x: t[0], z: t[1], kind: t[2] || 'oak', s: t[3] });
    W.trees = buildAnimeTrees(scene, terrain, spots, W.wind);
    W.poles = set.poles === false ? { update() {} } : buildAnimePoles(scene, terrain, W.wind, { x: 4.9, z0: -63, z1: 63, step: 18 });

    // ---- cast ----
    W.cast = {}; W.castList = [];
    for (const [i, c] of (S.cast || []).entries()) {
      const ch = new StickFigure({ name: c.id, height: c.height ?? 1.78, bulk: c.bulk ?? 1.0, shirt: col(c.accent, PALETTE[i % PALETTE.length]),
        mark: c.mark ?? 'band', hairMark: c.hair ?? 'none', beard: !!c.beard, glasses: !!c.glasses, seed: 3 + i * 7 });
      scene.add(ch.root);
      const [x, z] = c.at || [i * 1.2 - 1, 0];
      W.cast[c.id] = { ch, spec: c, home: V(x, gy(x, z), z) };
      W.castList.push(ch);
    }
    ctx.qaWorld = { terrain, solids: [...solids, ...W.castList.map((c) => c.root)] };

    // ---- explainer sheet ----
    if (S.explainer) {
      const [bx, bz] = sheetAt;
      W.bp = new Blueprint(scene, { center: V(bx, gy(bx, bz) + 0.045, bz), tiltZ: 0 });
      await W.bp.loadFonts(); W.bp.group.updateMatrixWorld(true); W.bp.commit(0);
      this.prepExplainer();
    }

    // ---- fx ----
    W.dust = new Dust(scene); W.motes = new Motes(scene, V(act[0] - 1, 0.2, act[1]));
    this.timelines();
    W.director = this.shots(ctx.camera);
    for (const f of S.fx || []) {
      const t = this.time(f.at);
      if (f.kind === 'shake') W.director.shake(t, f.amp ?? 0.05, f.dur ?? 0.5);
      if (f.kind === 'dust') { const [x, z] = this.where(f.pos || act); W.dust.burst(t, V(x, gy(x, z) + 0.05, z), { n: f.n ?? 120, speed: 1.2, up: 0.8, size: 1.0, life: 2.6 }); }
    }
    if (this.hooks.afterBuild) await this.hooks.afterBuild(W, ctx, this);
  }

  // ======================= timing =======================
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
  where(p) {   // [x,z] | id of a character / prop  -> [x, z]
    if (Array.isArray(p)) return [p[0], p.length === 3 ? p[2] : p[1]];
    const c = this.W.cast[p]; if (c) return [c.home.x, c.home.z];
    const pr = this.W.props[p]; if (pr) return [pr.home.x, pr.home.z];
    return [0, 0];
  }
  // a live 3D point to look at: a character's head, a prop's centre, or coordinates
  target(p, t) {
    const W = this.W;
    if (p == null) return null;
    if (Array.isArray(p)) { const [x, z] = this.where(p); return V(x, p.length === 3 ? p[1] : W.terrain.height(x, z) + 1.5, z); }
    if (W.cast[p]) return W.cast[p].ch.j.head.getWorldPosition(V());
    if (W.props[p]) { const b = new THREE.Box3().setFromObject(W.props[p].o); return b.getCenter(V()); }
    return null;
  }

  // ======================= acting =======================
  timelines() {
    const S = this.S, W = this.W, gy = (x, z) => W.terrain.height(x, z);
    const per = {}; for (const id in W.cast) per[id] = [];
    W.hold = [];                                            // [{who, prop, t0, t1}]
    for (const b of S.beats || []) {
      const base = this.line(b.line).start;
      for (const a of b.acts || []) for (const who of [].concat(a.who)) {
        if (!per[who]) { console.warn('story: unknown cast id', who); continue; }
        per[who].push({ ...a, who, t: this.time(a.at ?? 0, base) - (a.lead ?? 0.15), lineEnd: this.line(b.line).end });
      }
    }
    W.tl = new Map();
    for (const id in W.cast) {
      const C = W.cast[id], ch = C.ch, k = ch.k;
      const acts = per[id].sort((a, b) => a.t - b.t);
      let pos = C.home.clone(), heading = C.spec.face != null ? (typeof C.spec.face === 'number' ? THREE.MathUtils.degToRad(C.spec.face) : null) : null;
      if (heading == null) { const f = C.spec.face ?? Object.keys(W.cast).find((o) => o !== id); const [fx, fz] = this.where(f ?? [0, 0]); heading = headingTo(pos, V(fx, 0, fz)); }
      const keys = [{ t: -1, s: this.act('idle', ch, { face: C.spec.mood || 'neutral' }, pos, heading, 0, 1e9) }];
      for (let i = 0; i < acts.length; i++) {
        const a = acts[i], t0 = Math.max(0, a.t), next = acts[i + 1] ? acts[i + 1].t : this.END + 5;
        if (a.do === 'walk' || a.do === 'run') {
          let [tx, tz] = this.where(a.to);
          const dest = V(tx, 0, tz);
          if (typeof a.to === 'string') { const d = V().subVectors(pos, dest).setY(0); const stop = a.stop ?? 0.9; if (d.length() > stop) dest.addScaledVector(d.normalize(), stop); }
          dest.y = gy(dest.x, dest.z);
          const dist = Math.hypot(dest.x - pos.x, dest.z - pos.z), spd = a.do === 'run' ? 3.4 : (a.speed ?? 1.35);
          const t1 = Math.min(t0 + (a.dur ?? Math.max(0.9, dist / spd + 0.5)), next - 0.05);
          const path = new Path([[pos.x, pos.z], ...(a.via || []).map((p) => this.where(p)), [dest.x, dest.z]]);
          const fc = face(a.face || (a.do === 'run' ? 'excited' : 'neutral'));
          const run = a.do === 'run';
          keys.push({ t: t0, blend: 0.3, s: (t) => {
            const st = walkingState(ch, path, t, t0, t1, W.terrain, { face: fc, lean: run ? 0.18 : 0, gait: run ? { stride: 1.05 * k, lift: 0.2 } : {} });
            if (a.look) st.face.gaze = this.target(a.look, t);
            if (run) { st.pose.upperArmL[0] *= 1.6; st.pose.upperArmR[0] *= 1.6; st.pose.foreArmL[0] = -1.5; st.pose.foreArmR[0] = -1.5; }
            return st;
          } });
          const end = path.at(path.len); pos = dest.clone(); heading = Math.atan2(end.dir.x, end.dir.z);
          if (a.then || a.look) { const [lx, lz] = this.where(a.then || a.look); heading = headingTo(pos, V(lx, 0, lz)); }
          if (next > t1 + 0.1) keys.push({ t: t1, blend: 0.35, s: this.act(a.then_do || 'idle', ch, { face: a.face || 'neutral', look: a.look }, pos.clone(), heading, t1, next) });
          continue;
        }
        if (a.turn != null || a.to_face) { const [lx, lz] = this.where(a.to_face || a.turn); heading = headingTo(pos, V(lx, 0, lz)); }
        const tgt = a.to || a.target || a.look;
        if (tgt && a.do !== 'put') { const [lx, lz] = this.where(tgt); if (Math.hypot(lx - pos.x, lz - pos.z) > 0.2) heading = headingTo(pos, V(lx, 0, lz)); }
        if (a.do === 'carry' || a.do === 'pick') {
          const h = { who: id, prop: a.prop, t0: t0 + (a.do === 'pick' ? 0.7 : 0), t1: 1e9 };
          W.hold.push(h);
        }
        if (a.do === 'put' || a.do === 'give' || a.do === 'drop') {
          const h = [...W.hold].reverse().find((x) => x.who === id && x.prop === a.prop && x.t1 > t0);
          if (h) { h.t1 = t0 + (a.do === 'drop' ? 0.05 : 0.6); h.to = a.do === 'give' ? null : (a.place || null); h.giveTo = a.do === 'give' ? a.to : null; h.drop = a.do === 'drop'; }
          if (a.do === 'give') W.hold.push({ who: a.to, prop: a.prop, t0: t0 + 0.6, t1: 1e9 });
        }
        keys.push({ t: t0, blend: a.blend ?? 0.35, s: this.act(a.do, ch, a, pos.clone(), heading, t0, next) });
      }
      W.tl.set(ch, keys.sort((a, b) => a.t - b.t));
    }
  }

  // one action -> state(t). pos/heading: where the character stands; t0..t1: how long it lasts.
  act(kind, ch, a, pos, heading, t0, t1) {
    const W = this.W, k = ch.k, gy = (x, z) => W.terrain.height(x, z);
    const ph = ch.o.seed * 1.37;
    const fwdOf = (h) => V(Math.sin(h), 0, Math.cos(h)), leftOf = (h) => V(Math.cos(h), 0, -Math.sin(h));
    const look = (t) => (a.look || a.to || a.target ? this.target(a.look || a.to || a.target, t) : null);
    const F = (preset, extra) => face(a.face || preset, extra);
    const at = (h, up, fw, lf) => pos.clone().add(V(0, up * k, 0)).addScaledVector(fwdOf(h), fw * k).addScaledVector(leftOf(h), lf * k);
    const stand = (t, o = {}, fc = 'neutral') => ({ pos, heading, pose: standPose({ look: Math.sin(t * 0.5 + ph) * 0.12, ...o }), face: F(fc, { gaze: look(t) }) });
    switch (kind) {
      case 'idle': default: return (t) => stand(t, {}, 'neutral');
      case 'look': return (t) => stand(t, { nod: 0.05 }, 'neutral');
      case 'talk': return (t) => {   // pantomime speech: beat gestures + mouth flaps
        const s = Math.sin(t * 5.3 + ph), s2 = Math.sin(t * 3.1 + ph * 2), flap = Math.abs(Math.sin(t * 11 + ph)) * (0.6 + 0.4 * Math.sin(t * 2.3));
        const st = stand(t, { nod: 0.06 * s2, roll: 0.04 * s, armRx: -0.5 - 0.35 * Math.max(0, s), armRz: 0.35, elbR: -1.2 - 0.3 * s, armLx: -0.2 - 0.25 * Math.max(0, -s), armLz: 0.3, elbL: -1.0 }, 'happy');
        st.face.open = 0.12 + 0.38 * flap; return st;
      };
      case 'point': return (t) => {
        const tg = look(t) || at(heading, 1.5, 2, 0), sh = ch.j.upperArmR.getWorldPosition(V());
        const d = V().subVectors(tg, sh).normalize(), u = smoothstep(t0, t0 + 0.35, t);
        const st = stand(t, { lean: -0.04, armLx: 0.05, armLz: 0.12 }, 'excited');
        st.hands = { R: { p: lerpV(at(heading, 0.95, 0.1, -0.2), sh.clone().addScaledVector(d, 0.62 * k), u), bend: V(0, -1, 0).addScaledVector(d, -0.3).normalize(), grip: 0.6 } };
        return st;
      };
      case 'wave': return (t) => { const s = Math.sin(t * 9); const st = stand(t, {}, 'happy'); st.hands = { R: { p: at(heading, 1.85 + 0.03 * s, 0.25, -0.35 - 0.12 * s), bend: leftOf(heading).negate().add(V(0, -0.6, 0)).normalize(), grip: 0.1 } }; return st; };
      case 'nod': return (t) => stand(t, { nod: 0.12 + 0.12 * Math.sin((t - t0) * 9) * (1 - smoothstep(t0 + 1.2, t0 + 1.6, t)) }, 'happy');
      case 'shake_head': return (t) => stand(t, { look: 0.35 * Math.sin((t - t0) * 9) * (1 - smoothstep(t0 + 1.2, t0 + 1.6, t)) }, 'sad');
      case 'think': return (t) => { const st = stand(t, { tilt: -0.08, roll: 0.08, nod: -0.06 }, 'think'); st.hands = { R: { p: at(heading, 1.47, 0.16, -0.03), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -1).normalize(), grip: 0.7 }, L: { p: at(heading, 1.08, 0.14, 0.05), bend: leftOf(heading).add(V(0, -0.5, 0)).normalize(), grip: 0.5 } }; st.face.gaze = pos.clone().add(V(0, 2.4, 0)).addScaledVector(fwdOf(heading), 1.5); return st; };
      case 'cross': return (t) => { const st = stand(t, { nod: -0.04 }, 'smug'); st.hands = { R: { p: at(heading, 1.2, 0.2, 0.12), bend: leftOf(heading).negate().add(V(0, -0.4, 0)).normalize(), grip: 0.6 }, L: { p: at(heading, 1.16, 0.22, -0.12), bend: leftOf(heading).add(V(0, -0.4, 0)).normalize(), grip: 0.6 } }; return st; };
      case 'proud': case 'hips': return (t) => { const st = stand(t, { lean: -0.06, nod: -0.08 }, 'proud'); st.hands = { R: { p: at(heading, 0.98, 0.02, -0.2), bend: leftOf(heading).negate().addScaledVector(fwdOf(heading), -0.6).normalize(), grip: 0.6 }, L: { p: at(heading, 0.98, 0.02, 0.2), bend: leftOf(heading).addScaledVector(fwdOf(heading), -0.6).normalize(), grip: 0.6 } }; return st; };
      case 'shrug': return (t) => { const u = smoothstep(t0, t0 + 0.3, t) * (1 - 0.6 * smoothstep(t0 + 1.4, t0 + 1.9, t)); const st = stand(t, { roll: 0.08 * u, armLz: 0.5 * u + 0.12, armRz: 0.5 * u + 0.12, elbL: -1.5 * u - 0.2, elbR: -1.5 * u - 0.2, armLx: -0.3 * u, armRx: -0.3 * u }, 'confused'); st.hipShift = V(0, 0.03 * u, 0); return st; };
      case 'facepalm': return (t) => { const st = stand(t, { nod: 0.25, tilt: 0.1 }, 'sad'); st.hands = { R: { p: at(heading, 1.5, 0.2, 0), bend: V(0, -1, 0).addScaledVector(leftOf(heading), -1).normalize(), grip: 0.2 } }; st.face.blink = 1; return st; };
      case 'cheer': case 'celebrate': return (t) => { const s = Math.sin((t - t0) * 8), hop = Math.max(0, Math.sin((t - t0) * 8)) * 0.07; const st = stand(t, { lean: -0.12 }, 'excited'); st.hipDrop = -hop; st.hands = { R: { p: at(heading, 2.15 + 0.05 * s, 0.1, -0.3), bend: leftOf(heading).negate(), grip: 0.9 }, L: { p: at(heading, 2.15 - 0.05 * s, 0.1, 0.3), bend: leftOf(heading), grip: 0.9 } }; st.face.open = 0.6 + 0.2 * s; return st; };
      case 'jump': return (t) => { const u = clamp((t - t0) / 0.7), y = Math.sin(Math.PI * u) * 0.45; const st = stand(t, { lean: -0.1 }, 'excited'); st.pos = pos.clone().add(V(0, y, 0)); st.feet = { L: { p: at(heading, 0, 0, 0.12).setY(gy(pos.x, pos.z) + y), heading }, R: { p: at(heading, 0, 0, -0.12).setY(gy(pos.x, pos.z) + y), heading } }; st.hands = { R: { p: at(heading, 2.0 + y, 0.1, -0.35), bend: leftOf(heading).negate(), grip: 0.9 }, L: { p: at(heading, 2.0 + y, 0.1, 0.35), bend: leftOf(heading), grip: 0.9 } }; return st; };
      case 'laugh': return (t) => {
        const s = Math.sin(t * 15 + ph);
        const st = { pos, heading, hipDrop: 0.03 * Math.abs(s), pose: { spine: [-0.15 + 0.08 * s, 0, 0], chest: [-0.12, 0, 0.05 * s], neck: [-0.3, 0, 0], head: [-0.2 + 0.06 * s, 0, 0], upperArmL: [-0.4, 0, 0.5], upperArmR: [-0.3, 0, -0.5], foreArmL: [-1.7, 0, 0], foreArmR: [-1.9, 0, 0] },
          hands: { L: { p: at(heading, 0.98, 0.12, 0.17), bend: fwdOf(heading).add(leftOf(heading).multiplyScalar(0.3)).normalize() }, R: { p: at(heading, 1.0, 0.12, -0.17), bend: fwdOf(heading).add(leftOf(heading).multiplyScalar(-0.3)).normalize() } },
          face: F('laugh', { open: 0.75 + 0.2 * s, gaze: look(t) }) };
        return st;
      };
      case 'shocked': case 'surprised': return (t) => { const j = smoothstep(t0, t0 + 0.4, t); const st = stand(t, { lean: -0.08 * j, armLx: -0.2 * j, armLz: 0.25 + 0.3 * j, armRx: -0.2 * j, armRz: 0.25 + 0.3 * j, elbL: -0.5 * j, elbR: -0.5 * j, nod: -0.05 * j }, 'shocked'); st.face.open = 0.9 * j; st.face.wideEyes = j; return st; };
      case 'sad': return (t) => { const st = stand(t, { lean: 0.12, nod: 0.3, armLz: 0.05, armRz: 0.05, elbL: -0.1, elbR: -0.1 }, 'sad'); st.hipDrop = 0.03; return st; };
      case 'angry': return (t) => { const s = Math.sin(t * 22) * 0.6; const st = stand(t, { lean: 0.1, nod: -0.1, armLx: 0.2, armLz: 0.3, armRx: 0.2, armRz: 0.3, elbL: -0.6, elbR: -0.6, roll: 0.02 * s }, 'angry'); st.grip = 1; return st; };
      case 'scared': return (t) => { const s = Math.sin(t * 30) * 0.5; const st = stand(t, { lean: -0.15, nod: 0.1, armLx: -0.9, armRx: -0.9, armLz: 0.3, armRz: 0.3, elbL: -2.0, elbR: -2.0, roll: 0.03 * s }, 'worried'); st.face.wideEyes = 0.8; st.face.open = 0.3; st.hipDrop = 0.06; return st; };
      case 'sit': return (t) => { const u = smoothstep(t0, t0 + 0.6, t); const st = stand(t, { lean: -0.2 * u }, 'neutral'); st.hipDrop = 0.78 * k * u; const f = fwdOf(heading); st.feet = { L: { p: at(heading, 0, 0.55 * u, 0.14).setY(gy(pos.x, pos.z)), heading, pitch: -0.4 * u }, R: { p: at(heading, 0, 0.55 * u, -0.14).setY(gy(pos.x, pos.z)), heading, pitch: -0.4 * u } }; st.pose.upperArmL = [0.4 * u, 0, 0.5 * u]; st.pose.upperArmR = [0.4 * u, 0, -0.5 * u]; return st; };
      case 'fall': return (t) => {   // laughs/shocks so hard he lands on his backside (gravity-timed drop + bounce)
        const g = 9.81, drop = 0.78 * k, aa = Math.max(0, t - t0), tHit = Math.sqrt(2 * drop / g); let y = Math.min(drop, 0.5 * g * aa * aa);
        if (aa > tHit) { const b = aa - tHit; y = drop - Math.max(0, 0.06 * Math.sin(Math.min(Math.PI, b * 9)) * Math.exp(-b * 4)); }
        const lean = smoothstep(0, tHit, aa) * 0.9, s = Math.sin(t * 14), hip = pos.clone().addScaledVector(fwdOf(heading), -0.35 * smoothstep(0, tHit, aa));
        return { pos: hip, heading, hipDrop: y, pose: { spine: [-0.35 * lean + 0.05 * s, 0, 0], neck: [0.2 * lean, 0, 0], head: [-0.3 + 0.05 * s, 0, 0], upperArmL: [0.5, 0, 0.6 * lean], upperArmR: [0.5, 0, -0.6 * lean], foreArmL: [-0.2, 0, 0], foreArmR: [-0.2, 0, 0] },
          feet: { L: { p: hip.clone().addScaledVector(fwdOf(heading), 0.6).addScaledVector(leftOf(heading), 0.13).setY(gy(hip.x, hip.z)), heading, pitch: -0.5 * lean }, R: { p: hip.clone().addScaledVector(fwdOf(heading), 0.62).addScaledVector(leftOf(heading), -0.13).setY(gy(hip.x, hip.z)), heading, pitch: -0.5 * lean } },
          face: F(a.face ? a.face : 'laugh', { open: 0.8 + 0.12 * s }) };
      };
      case 'push': return (t) => {   // lean into a prop with both hands (strain builds)
        const tg = this.target(a.target || a.to, t) || at(heading, 1.1, 0.8, 0), strain = smoothstep(t0, t0 + 2.0, t), heave = Math.sin(t * 2.2 + ph) * strain;
        const f = fwdOf(heading), root = pos.clone().addScaledVector(f, -0.02 * heave);
        const hp = (lf) => V(tg.x, pos.y + 1.2 * k, tg.z).addScaledVector(f, -(a.reach ?? 0.45)).addScaledVector(leftOf(heading), lf);
        return { pos: root, heading, hipDrop: 0.2 + 0.04 * heave, pose: { spine: [0.62 + 0.05 * heave, 0, 0], chest: [0.15, 0, 0], neck: [-0.55, 0, 0], head: [-0.2, 0, 0] },
          hands: { L: { p: hp(0.2), bend: V(0, -1, 0).addScaledVector(f, -0.3).addScaledVector(leftOf(heading), 0.5).normalize(), grip: 0.05 }, R: { p: hp(-0.2), bend: V(0, -1, 0).addScaledVector(f, -0.3).addScaledVector(leftOf(heading), -0.5).normalize(), grip: 0.05 } },
          feet: { L: { p: root.clone().addScaledVector(f, -0.12).addScaledVector(leftOf(heading), 0.16).setY(gy(root.x, root.z)), heading }, R: { p: root.clone().addScaledVector(f, -0.55).addScaledVector(leftOf(heading), -0.16).setY(gy(root.x, root.z)), heading, pitch: 0.35 } },
          face: F('strain', { flush: strain * 0.7, open: 0.2 + 0.15 * Math.abs(Math.sin(t * 9)) }) };
      };
      case 'pull': return (t) => { const s = Math.sin(t * 3 + ph); const st = stand(t, { lean: -0.35 - 0.05 * s }, 'strain'); st.hipDrop = 0.15; st.hands = { R: { p: at(heading, 1.0, 0.45, -0.05), bend: V(0, -1, 0), grip: 1 }, L: { p: at(heading, 1.02, 0.7, 0.03), bend: V(0, -1, 0), grip: 1 } }; return st; };
      case 'pick': case 'put': case 'crouch': return (t) => {   // crouch and reach to the ground in front
        const u = smoothstep(t0, t0 + 0.5, t) * (1 - smoothstep(t0 + 0.8, t0 + 1.3, t)); const st = stand(t, {}, 'neutral');
        st.hipDrop = 0.4 * u; st.pose.spine = [0.55 * u, 0, 0]; st.pose.neck = [0.15 * u, 0, 0];
        st.hands = { R: { p: lerpV(at(heading, 0.95, 0.15, -0.2), at(heading, 0.3, 0.5, -0.12), u), bend: V(0, 0.2, 1).normalize(), grip: 0.6 }, L: { p: lerpV(at(heading, 0.95, 0.15, 0.2), at(heading, 0.3, 0.5, 0.12), u), bend: V(0, 0.2, 1).normalize(), grip: 0.6 } };
        return st;
      };
      case 'carry': case 'give': case 'drop': return (t) => stand(t, {}, kind === 'give' ? 'happy' : 'neutral');
      case 'work': return (t) => { const s = Math.sin((t - t0) * 6 + ph); const st = stand(t, { lean: 0.35 }, 'think'); st.hipDrop = 0.1; st.hands = { R: { p: at(heading, 0.9 + 0.12 * s, 0.5, -0.12), bend: V(0, -1, 0), grip: 0.8 }, L: { p: at(heading, 0.9 - 0.12 * s, 0.5, 0.12), bend: V(0, -1, 0), grip: 0.8 } }; return st; };
    }
  }

  // ======================= camera =======================
  shots(camera) {
    const S = this.S, W = this.W, list = [];
    const head = (id) => () => this.target(id, 0);
    for (const b of S.beats || []) {
      const L = this.line(b.line), nextL = this.lines[b.line + 1], lineEnd = nextL ? nextL.start : this.END;
      const sh = [].concat(b.shot || this.autoShot(b)).map((s) => (typeof s === 'string' ? { type: s } : s));
      sh.forEach((s, j) => { s.t0 = this.time(s.at ?? 0, L.start); if (j === 0) s.t0 = Math.min(s.t0, L.start); });
      sh.forEach((s, j) => { s.t1 = j + 1 < sh.length ? sh[j + 1].t0 : lineEnd; });
      for (const [j, s] of sh.entries()) if (s.type !== 'sheet') list.push({ t0: j0(s.t0, b.line === 0 && j === 0), t1: s.t1, spec: s, fn: this.clear(s, this.shotFn(s)), ease: s.move === 'track' ? 'linear' : undefined });
    }
    if (W.bp) list.push(...this.explainerShots());
    // explainer shots replace anything that overlaps them
    const ex = list.filter((s) => s.bp); const keep = list.filter((s) => s.bp || !ex.some((e) => s.t0 >= e.t0 - 1e-3 && s.t0 < e.t1 - 1e-3));
    keep.sort((a, b) => a.t0 - b.t0);
    if (!keep.length || keep[0].t0 > 0) keep.unshift({ t0: 0, t1: keep[0]?.t0 ?? this.END, fn: this.shotFn({ type: 'tilt' }), spec: { type: 'tilt' } });
    const d = new Director(camera, keep);
    if (W.bp && this.BP.stamp) d.shake(this.BP.stamp, 0.035, 0.35, 14);
    return d;
    function j0(t, first) { return first ? 0 : t; }
  }
  // keep the subject in sight: if another character, a prop or a wall sits between camera and subject,
  // swing the camera around the subject (smallest turn that clears it)
  clear(s, fn) {
    if (!['close', 'medium', 'wide', 'full', 'low', 'high', 'track', 'two', 'group', 'insert'].includes(s.type) || s.clear === false) return fn;
    const W = this.W, ray = new THREE.Raycaster(), ids = [].concat(s.on || []);
    return (k, t, u) => {
      const r = fn(k, t, u); const tgt = r.look.clone();
      const mine = new Set(ids.flatMap((id) => (W.cast[id] ? [W.cast[id].ch.root] : W.props[id] ? [W.props[id].o] : [])));
      const occ = [...W.castList.map((c) => c.root), ...Object.values(W.props).map((p) => p.o), ...W.solids].filter((o) => !mine.has(o) && ![...mine].some((m) => isAncestor(m, o) || isAncestor(o, m)));
      const others = W.castList.filter((c) => !mine.has(c.root));
      const solidsOcc = s.type === 'insert' ? W.solids : occ.filter((o) => !W.castList.some((c) => c.root === o));
      const blocked = (pos) => {
        const d = V().subVectors(tgt, pos), L = d.length();
        for (let i = 0; i <= 10; i++) {   // stick figures are thin: test a 0.32 m column around each other character
          const q = pos.clone().addScaledVector(d, i / 10 * Math.max(0, (L - 0.3) / L));
          if (others.some((c) => Math.hypot(c.root.position.x - q.x, c.root.position.z - q.z) < 0.32 && q.y > c.root.position.y - 0.1 && q.y < c.root.position.y + 1.95 * c.k)) return true;
        }
        ray.set(pos, d.normalize()); ray.far = L - 0.25; return ray.intersectObjects(solidsOcc, true).length > 0;
      };
      if (!blocked(r.pos)) return r;
      for (const da of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
        const p = r.pos.clone().sub(tgt).applyAxisAngle(V(0, 1, 0), da).add(tgt);
        if (!blocked(p)) { r.pos = p; return r; }
      }
      return r;
    };
  }
  autoShot(b) {   // variety when a beat names no shot
    const who = [...new Set((b.acts || []).flatMap((a) => [].concat(a.who)))];
    const n = b.line % 4, any = who[0] || this.S.cast?.[0]?.id;
    if (b.line === 0) return { type: 'tilt', on: any };
    if (who.length >= 2) return { type: 'two', on: who.slice(0, 2) };
    return [{ type: 'medium', on: any }, { type: 'close', on: any, side: -1 }, { type: 'wide', on: any }, { type: 'low', on: any }][n];
  }
  // shot spec -> fn(k, t) -> {pos, look, fov, handheld, tilt}
  shotFn(s) {
    const W = this.W, gy = (x, z) => W.terrain.height(x, z);
    const ids = [].concat(s.on || this.S.cast?.[0]?.id).filter(Boolean);
    const P = (t) => ids.map((id) => this.target(id, t) || V());
    const chOf = (id) => W.cast[id]?.ch;
    const headingOf = (id) => (chOf(id) ? chOf(id).root.rotation.y : 0);
    const side = s.side ?? 1, mv = s.move || 'push';
    const dz = (k, d) => d * (mv === 'push' ? lerp(1.1, 0.92, k) : mv === 'pull' ? lerp(0.92, 1.15, k) : 1);
    const daz = (k) => (mv === 'left' ? lerp(-0.18, 0.18, k) : mv === 'right' ? lerp(0.18, -0.18, k) : mv === 'orbit' ? lerp(-0.6, 0.6, k) : 0);
    const dh = (k) => (mv === 'rise' ? lerp(-0.4, 0.9, k) : mv === 'fall' ? lerp(0.9, -0.2, k) : 0);
    const front = (id, az, dist, hOff, lookOff, fov, k, t) => {
      const p = this.target(id, t) || V(); const h = headingOf(id) + (s.az != null ? s.az * Math.PI / 180 : az) * side + daz(k), d = dz(k, dist);
      const pos = p.clone().add(V(Math.sin(h) * d, hOff + dh(k), Math.cos(h) * d));
      return { pos, look: p.clone().add(V(0, lookOff, 0)), fov: s.fov ?? fov };
    };
    const centroid = (t) => { const ps = P(t); const c = V(); ps.forEach((p) => c.add(p)); return c.multiplyScalar(1 / Math.max(1, ps.length)); };
    switch (s.type) {
      case 'tilt': return (k, t) => {   // Lemo-Opuscar tilt-shift miniature: the world as a toy, people in stepped time
        const c = centroid(t); const a = (s.az ?? 160) * Math.PI / 180 + lerp(-0.04, 0.04, k);
        return { pos: c.clone().add(V(Math.sin(a) * (s.dist ?? 24), (s.height ?? 20) + lerp(0.6, -0.6, k), Math.cos(a) * (s.dist ?? 24))), look: c.clone().add(V(0, -1.2, 0)), fov: s.fov ?? 40, handheld: 0, tilt: 1 };
      };
      case 'close': return (k, t) => ({ ...front(ids[0], 0.42, s.dist ?? 1.55, -0.02, -0.08, 36, k, t) });
      case 'medium': return (k, t) => ({ ...front(ids[0], 0.5, s.dist ?? 2.8, -0.1, -0.35, 40, k, t) });
      case 'wide': case 'full': return (k, t) => ({ ...front(ids[0], 0.55, s.dist ?? 5.5, 0.4, -0.75, 42, k, t) });
      case 'low': return (k, t) => { const r = front(ids[0], 0.35, s.dist ?? 2.4, 0, -0.15, 40, k, t); r.pos.y = gy(r.pos.x, r.pos.z) + 0.45; return r; };
      case 'high': return (k, t) => { const r = front(ids[0], 0.4, s.dist ?? 3.2, 2.6, -0.6, 42, k, t); return r; };
      case 'insert': return (k, t) => { const pr = W.props[ids[0]]; const p = pr ? pr.o.getWorldPosition(V()).add(V(...(s.lookAt || pr.spec.look || [0, 0.15, 0]))) : (this.target(ids[0], t) || V()); const a = (s.az ?? 30) * Math.PI / 180 + daz(k); const d = dz(k, s.dist ?? 1.4); return { pos: p.clone().add(V(Math.sin(a) * d, 0.55 + dh(k), Math.cos(a) * d)), look: p, fov: s.fov ?? 38, handheld: 0.15 }; };
      case 'two': case 'group': return (k, t) => {
        const ps = P(t), c = centroid(t); let spread = 0; ps.forEach((p) => { spread = Math.max(spread, p.distanceTo(c)); });
        let axis = ps.length >= 2 ? V().subVectors(ps[1], ps[0]).setY(0).normalize() : V(1, 0, 0);
        let n = V(-axis.z, 0, axis.x); if (s.side === -1) n.negate();
        const avgF = V(); ids.forEach((id) => { const h = headingOf(id); avgF.add(V(Math.sin(h), 0, Math.cos(h))); });
        if (n.dot(avgF) < 0 && s.side == null) n.negate();
        const a = daz(k), nn = n.clone().applyAxisAngle(V(0, 1, 0), a + (s.az ?? 0.25));
        const d = dz(k, s.dist ?? Math.max(3.4, spread * 2.6 + 2.2));
        return { pos: c.clone().addScaledVector(nn, d).add(V(0, 0.15 + (s.type === 'group' ? 0.5 : 0) + dh(k), 0)), look: c.clone().add(V(0, -0.35, 0)), fov: s.fov ?? 42 };
      };
      case 'ots': return (k, t) => {   // over the shoulder of on[0], looking at on[1]
        const a = this.target(ids[0], t), b = this.target(ids[1], t); if (!a || !b) return { pos: V(0, 2, 6), look: V(0, 1.4, 0), fov: 40 };
        const d = V().subVectors(a, b).setY(0).normalize(), l = V(-d.z, 0, d.x).multiplyScalar(side);
        return { pos: a.clone().addScaledVector(d, dz(k, 0.95)).addScaledVector(l, 0.42).add(V(0, 0.08, 0)), look: b.clone().add(V(0, -0.1, 0)), fov: s.fov ?? 38 };
      };
      case 'track': return (k, t) => {   // lead the subject: in front, dollying back as it walks
        const ch = chOf(ids[0]); const r = ch ? ch.root.position.clone() : V(); const h = headingOf(ids[0]) + 0.35 * side;
        const p = this.target(ids[0], t) || r;
        return { pos: r.clone().add(V(Math.sin(h) * (s.dist ?? 3.2), 1.5, Math.cos(h) * (s.dist ?? 3.2))), look: p.clone().add(V(0, -0.2, 0)), fov: s.fov ?? 38 };
      };
      case 'orbit': return (k, t) => { const c = centroid(t); const a = (s.az ?? 0) * Math.PI / 180 + lerp(-0.7, 0.7, k) * side; return { pos: orbit(c, s.dist ?? 3.4, a, s.height ?? 0.1), look: c.clone().add(V(0, -0.25, 0)), fov: s.fov ?? 38 }; };
      case 'crane': return (k, t) => {   // rise up and back off the subject to show the place (good last shot)
        const c = centroid(t); const a = (s.az ?? 200) * Math.PI / 180;
        const p0 = c.clone().add(V(Math.sin(a) * 3, 0.2, Math.cos(a) * 3)), p1 = c.clone().add(V(Math.sin(a) * 14, 8.5, Math.cos(a) * 14));
        return { pos: lerpV(p0, p1, k), look: lerpV(c.clone().add(V(0, -0.3, 0)), c.clone().add(V(0, -1.5, 0)), k), fov: lerp(40, 48, k), handheld: 0.2 };
      };
      case 'establish': return (k, t) => { const c = centroid(t); const a = (s.az ?? 150) * Math.PI / 180 + lerp(-0.25, 0.25, k); return { pos: orbit(c, s.dist ?? 11, a, s.height ?? 3.4), look: c.clone().add(V(0, -0.6, 0)), fov: s.fov ?? 44 }; };
      case 'pos': return () => ({ pos: V(...s.pos), look: V(...s.look), fov: s.fov ?? 40 });
      default: return this.shotFn({ ...s, type: 'medium' });
    }
  }

  // ======================= explainer (Blueprint) =======================
  prepExplainer() {
    const E = this.S.explainer, lines = E.lines || [];
    const a = this.line(lines[0]).start;
    const items = (E.items || []).map((it, i) => {
      const li = it.line ?? lines.find((l) => true);
      const base = it.line != null ? this.line(it.line).start : a;
      return { ...it, t: this.time(it.at ?? i * 0.4, base), i };
    });
    let n = 0; for (const it of items) if (it.type === 'note') it.n = ++n;
    const v = E.verdict || null;
    const lastL = this.line(lines[lines.length - 1]);
    const stamp = v ? this.time(v.at ?? 'E' + lines[lines.length - 1], this.line(lines[lines.length - 1]).start) + (v.offset ?? 0.25) : null;
    this.BP = { a, items, stamp, end: this.lines[lines[lines.length - 1] + 1]?.start ?? this.END };
  }
  explainerShots() {
    const E = this.S.explainer, B = this.BP, bp = this.W.bp, lines = E.lines;
    const top = (u, v, h) => { const P = bp.toWorld(u, v); return { pos: P.clone().add(V(0, h, -0.12 * h)), look: P, fov: 40, handheld: 0.08 }; };
    const out = [{ t0: B.a, t1: this.line(lines[1] ?? lines[0]).start, bp: true, fn: (k) => top(600, lerp(1000, 820, k), lerp(6.4, 4.6, k)) }];
    if (out[0].t1 <= out[0].t0) out[0].t1 = B.stamp ? B.stamp - 0.12 : B.end;
    for (let j = 1; j < lines.length; j++) {
      const t0 = this.line(lines[j]).start, t1 = j + 1 < lines.length ? this.line(lines[j + 1]).start : (B.stamp ? B.stamp - 0.12 : B.end);
      const its = B.items.filter((it) => it.t >= t0 - 0.3 && it.t < t1 && it.type !== 'note');
      const bb = bbox(its);
      const cx = bb ? (bb[0] + bb[2]) / 2 : 600, cy = bb ? (bb[1] + bb[3]) / 2 : 760;
      const span = bb ? Math.max((bb[2] - bb[0]) / 1200 * 2.4 / 0.42, (bb[3] - bb[1]) / 2000 * 4.0 / 0.75) : 4.4;
      const h = clamp(span, 3.4, 5.2);
      const pc = [clamp(cx, 420, 780), clamp(cy, 560, 1250)];
      out.push({ t0, t1, bp: true, fn: (k) => top(lerp(pc[0] - 40, pc[0] + 40, k), lerp(pc[1] + 30, pc[1] - 30, k), lerp(h * 1.04, h * 0.96, k)) });
    }
    if (B.stamp) out.push({ t0: B.stamp - 0.12, t1: B.end, bp: true, fn: (k) => top(855, 1820, lerp(1.75, 1.95, k)) });
    return out.filter((s) => s.t1 > s.t0 + 0.05);
  }
  drawExplainer(t) {
    const bp = this.W.bp, B = this.BP, E = this.S.explainer;
    if (t < B.a - 0.05) { bp.commit(0); return; }
    if (t > B.end + 6) { /* keep the finished sheet on the ground */ }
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
    // title block: the last field is the verdict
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
    const label = (s) => {   // "{count}" counts up while the item draws: e.g. label "{3.08} m"
      if (typeof s !== 'string') return s;
      return s.replace(/\{([\d.]+)\}/g, (_, n) => { const dec = (n.split('.')[1] || '').length; return (parseFloat(n) * ease(clamp(p * 1.4 - 0.3))).toFixed(dec); });
    };
    switch (it.type) {
      case 'line': return bp.line(it.pts, p, w ?? 3.2, it.dash);
      case 'circle': return bp.arc(it.c[0], it.c[1], it.r, p, w ?? 4, it.start ?? -Math.PI / 2);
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
    const stepped = cur.spec?.type === 'tilt';
    const tq = stepped ? Math.floor(t * 8) / 8 : t;
    // props: keyframed moves (pos / rot / show / hide)
    for (const id in W.props) {
      const pr = W.props[id]; if (!pr.keys.length) continue;
      let pos = pr.home.clone(), rot = pr.rot0.clone(), vis = pr.spec.hidden ? false : true;
      let prev = { t: -1, pos: pr.home.clone(), rot: pr.rot0.clone() };
      for (const kf of pr.keys) {
        const kp = kf.local ? V(...kf.local) : kf.to ? (() => { const [x, z] = this.where(kf.to); return V(x, W.terrain.height(x, z) + (kf.y ?? pr.spec.y ?? 0), z); })() : kf.pos ? V(...kf.pos) : prev.pos.clone();
        const kr = kf.rot ? new THREE.Euler(...kf.rot.map((r) => THREE.MathUtils.degToRad(r))) : prev.rot.clone();
        const dur = kf.dur ?? 0.6;
        if (t >= kf.t) {
          const u = kf.ease === 'drop' ? clamp((t - kf.t) / dur) ** 2 : ease((t - kf.t) / dur);
          pos = prev.pos.clone().lerp(kp, u); rot = new THREE.Euler(lerp(prev.rot.x, kr.x, u), lerp(prev.rot.y, kr.y, u), lerp(prev.rot.z, kr.z, u));
          if (kf.show) vis = true; if (kf.hide) vis = false;
          if (kf.bob) pos.y += Math.abs(Math.sin((t - kf.t) * kf.bob)) * 0.05;
        }
        prev = { t: kf.t, pos: kp, rot: kr };
      }
      pr.o.position.copy(pos); pr.o.rotation.copy(rot); pr.o.visible = vis;
    }
    // characters
    for (const id in W.cast) {
      const ch = W.cast[id].ch;
      const st = sampleTimeline(W.tl.get(ch), tq);
      const h = W.hold.find((x) => x.who === id && tq >= x.t0 && tq < x.t1);
      if (h) {   // carrying something: both hands hold it in front of the chest
        const f = V(Math.sin(st.heading), 0, Math.cos(st.heading)), l = V(Math.cos(st.heading), 0, -Math.sin(st.heading));
        const c = st.pos.clone().add(V(0, 1.02 * ch.k - (st.hipDrop || 0), 0)).addScaledVector(f, 0.34 * ch.k);
        st.hands = { L: { p: c.clone().addScaledVector(l, 0.17 * ch.k), bend: l.clone().add(V(0, -0.6, 0)).normalize(), grip: 0.9 }, R: { p: c.clone().addScaledVector(l, -0.17 * ch.k), bend: l.clone().negate().add(V(0, -0.6, 0)).normalize(), grip: 0.9 } };
      }
      applyState(ch, st, W.terrain, tq);
      ch.root.updateMatrixWorld(true);
    }
    // held props follow the hands; when let go they stay where they were put
    for (const h of W.hold) {
      const pr = W.props[h.prop]; if (!pr) continue;
      const ch = W.cast[h.who]?.ch; if (!ch) continue;
      if (tq >= h.t0 && tq < h.t1) {
        const a = ch.j.handL.getWorldPosition(V()), b = ch.j.handR.getWorldPosition(V());
        const box = new THREE.Box3().setFromObject(pr.o), hh = (box.max.y - box.min.y) / 2;
        pr.o.position.copy(a.add(b).multiplyScalar(0.5)).add(V(0, -hh * 0.9, 0));
        pr.o.rotation.set(0, ch.root.rotation.y, 0); pr.o.visible = true; pr.lastHeld = { p: pr.o.position.clone(), r: ch.root.rotation.y };
      } else if (tq >= h.t1 && h.t1 < 1e8 && !W.hold.some((x) => x.prop === h.prop && x.t0 > h.t0 && tq >= x.t0)) {
        const f = V(Math.sin(ch.root.rotation.y), 0, Math.cos(ch.root.rotation.y));
        const spot = h.to ? (() => { const [x, z] = this.where(h.to); return V(x, 0, z); })() : ch.root.position.clone().addScaledVector(f, 0.55);
        if (!h.giveTo) { pr.o.position.set(spot.x, W.terrain.height(spot.x, spot.z) + (pr.spec.y ?? 0), spot.z); pr.o.rotation.set(0, ch.root.rotation.y, 0); }
      }
    }
    W.wind.set(t); W.clouds.update(t); W.poles.update(t); W.motes.update(t);
    const { look, r } = W.director.apply(t);
    // never let the camera go below the ground
    const cam = ctx.camera, gyc = W.terrain.height(cam.position.x, cam.position.z) + 0.22;
    if (cam.position.y < gyc) { cam.position.y = gyc; cam.lookAt(look); }
    ctx.post = { tilt: r.tilt ?? 0, sat: r.tilt ? 1.22 : 1, band: 0.5 };
    if (r.tilt) { cam.updateMatrixWorld(); const id = [].concat(cur.spec?.on || this.S.cast?.[0]?.id)[0]; const hp = this.target(id, t); if (hp) { const p = hp.clone().project(cam); ctx.post.band = clamp(p.y * 0.5 + 0.5, 0.2, 0.8); } }
    W.trees.update(t, cam);
    W.lights.follow(V(look.x * 0.6, 0, look.z * 0.6));
    W.dust.update(t, ctx.H * ctx.renderer.getPixelRatio());
    if (W.bp) this.drawExplainer(t);
    if (this.hooks.frame) this.hooks.frame(t, W, ctx, this);
  }
}

// ---------------- helpers ----------------
function isAncestor(a, o) { for (let x = o; x; x = x.parent) if (x === a) return true; return false; }
const DUR = { line: 0.6, circle: 0.8, arrow: 0.6, text: 0.9, formula: 1.0, dim: 1.2, balloon: 0.9, hatch: 0.7, ground: 1.0, box: 0.7, note: 1.3, cross: 0.4, check: 0.4, stick: 0.9 };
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
function stickDraw(bp, it, p) {   // a B1 stick figure in white ink: feet at (x, y), height h, a pose
  const h = it.h ?? 200, x = it.x, y = it.y, s = h / 200, dir = it.flip ? -1 : 1;
  const hip = [x, y - 95 * s], neck = [x + 4 * s * dir, y - 165 * s], hr = 18 * s;
  bp.line([hip, neck], p, 3.2); bp.arc(neck[0] + 2 * dir, neck[1] - hr - 2, hr, p, 3.2);
  bp.line([hip, [x - 14 * s, y - 48 * s], [x - 22 * s, y]], p, 2.8); bp.line([hip, [x + 14 * s, y - 48 * s], [x + 20 * s, y]], p, 2.8);
  const armP = { stand: [[-24, -110], [-26, -70], [24, -110], [26, -70]], cheer: [[-30, -195], [-34, -235], [30, -195], [34, -235]], point: [[-24, -110], [-26, -72], [40, -160], [82, -168]],
    push: [[44, -150], [86, -152], [46, -140], [88, -140]], think: [[-24, -110], [-26, -72], [22, -130], [10, -172]], shrug: [[-34, -150], [-48, -178], [34, -150], [48, -178]] }[it.pose || 'stand'];
  const A = (dx, dy) => [x + dx * s * dir, y + dy * s];
  bp.line([neck, A(armP[0][0], armP[0][1]), A(armP[1][0], armP[1][1])], p, 2.6); bp.line([neck, A(armP[2][0], armP[2][1]), A(armP[3][0], armP[3][1])], p, 2.6);
  if (it.label) bp.text(String(it.label).toUpperCase(), x, y + 44, p, { size: 30, align: 'center' });
}
function makeProp(pr, tex) {   // procedural props for things the kit has no Sculta asset for
  const c = col(pr.color, 0x9a7a52), g = new THREE.Group();
  const MS = THREE.MeshStandardMaterial;   // colours are authored as seen; the IBL brightens them, so darken a little
  const dim = (o) => { if (o.color) o.color = new THREE.Color(o.color).multiplyScalar(0.62); return o; };
  const m = new MS(dim({ color: c, roughness: 0.85 }));
  const mesh = (geo, mat = m, y = 0) => { const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const sz = pr.size || [];
  switch (pr.kind) {
    case 'box': mesh(new THREE.BoxGeometry(sz[0] ?? 0.5, sz[1] ?? 0.4, sz[2] ?? 0.4), m, (sz[1] ?? 0.4) / 2); break;
    case 'sack': { const o = mesh(new THREE.SphereGeometry(0.16, 16, 12), new MS(dim({ color: col(pr.color, 0x9c7a48), roughness: 1 })), 0.15); o.scale.set(1, 1.2, 0.85); const tie = mesh(new THREE.ConeGeometry(0.05, 0.1, 8), o.material, 0.36); tie.rotation.x = Math.PI; break; }
    case 'ball': mesh(new THREE.SphereGeometry(sz[0] ?? 0.12, 20, 14), new MS(dim({ color: col(pr.color, 0xd94f3a), roughness: 0.6 })), sz[0] ?? 0.12); break;
    case 'rock': case 'boulder': { const r = sz[0] ?? 0.5; const geo = new THREE.IcosahedronGeometry(r, 3); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const v = V(pa.getX(i), pa.getY(i), pa.getZ(i)); v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 9) * Math.cos(v.z * 7)); pa.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); mesh(geo, new MS(dim({ color: col(pr.color, 0x9d9a92), roughness: 0.95, flatShading: true })), r * 0.9); break; }
    case 'plank': case 'beam': { const o = mesh(new THREE.BoxGeometry(sz[0] ?? 2.4, sz[1] ?? 0.06, sz[2] ?? 0.22), new MS(dim({ color: col(pr.color, 0x8a6a45), roughness: 0.9 })), (sz[1] ?? 0.06) / 2); o.position.x = -(pr.pivot ?? 0); if (pr.pivot != null) { o.position.y = 0; const pin = mesh(new THREE.CylinderGeometry(0.035, 0.035, (sz[2] ?? 0.22) + 0.1, 12), new MS(dim({ color: 0x3a3a3e, metalness: 0.6, roughness: 0.4 }))); pin.rotation.x = Math.PI / 2; } break; }
    case 'weight': { const mm = new MS(dim({ color: col(pr.color, 0x45474d), metalness: 0.5, roughness: 0.5 })); mesh(new THREE.CylinderGeometry(sz[0] ?? 0.13, (sz[0] ?? 0.13) * 1.15, sz[1] ?? 0.2, 16), mm, (sz[1] ?? 0.2) / 2); mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 16), mm, (sz[1] ?? 0.2) + 0.04); break; }
    case 'pole': case 'stand': { const hgt = sz[1] ?? 1.1, mm = new MS(dim({ color: col(pr.color, 0x6e5236), roughness: 0.9 })); mesh(new THREE.CylinderGeometry(0.06, 0.08, hgt, 10), mm, hgt / 2); mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mm, 0.03); break; }
    case 'coin': mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), new MS(dim({ color: 0xe8c04a, metalness: 0.8, roughness: 0.3 })), 0.006); break;
    case 'post': mesh(new THREE.CylinderGeometry(0.06, 0.07, sz[1] ?? 1.2, 10), new MS(dim({ color: col(pr.color, 0x6e5236) })), (sz[1] ?? 1.2) / 2); break;
    case 'sign': {
      mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), new MS(dim({ color: 0x6e5236 })), 0.65);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const q = cv.getContext('2d');
      q.fillStyle = '#c9a874'; q.fillRect(0, 0, 512, 256); q.strokeStyle = '#5a3f22'; q.lineWidth = 14; q.strokeRect(7, 7, 498, 242);
      q.fillStyle = '#2a1d10'; q.font = 'bold 70px sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
      const words = String(pr.text || '').toUpperCase().split(' '); const l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
      if (l2) { q.fillText(l1, 256, 90); q.fillText(l2, 256, 175); } else q.fillText(l1, 256, 128);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      mesh(new THREE.BoxGeometry(0.9, 0.45, 0.04), [m, m, m, m, new MS(dim({ map: t, roughness: 0.9 })), m], 1.25);
      break;
    }
    default: mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), m, 0.2);
  }
  return g;
}
const PALETTE = [0x3f7fd0, 0xd8483a, 0x4f9a3a, 0xd9a52e, 0x9a55c4, 0xe0679a, 0x2fa3a0];
const VILLAGE_HOUSES = [[-9.2, -6.8, H90], [-10.2, 7.2, H90 + 0.08], [-8.8, -23.5, H90 - 0.1], [-17, -15, H90 + 0.35], [-19, 17.5, H90 - 0.2], [-25, -3, H90], [-14.5, 28, 0.6], [-6.5, -36, 0.4]];
const DEFAULT_CLOUDS = [
  { az: -150, el: 9, size: 900, sx: 2.4, tall: 1.35, seed: 3 }, { az: -118, el: 6, size: 620, sx: 1.4, tall: 1.0, seed: 8 },
  { az: -178, el: 5, size: 700, sx: 1.6, tall: 0.8, hz: 0.3, seed: 12 }, { az: 160, el: 7, size: 760, sx: 1.8, tall: 1.1, seed: 21 },
  { az: 120, el: 5, size: 600, sx: 1.3, tall: 0.8, hz: 0.35, seed: 27 }, { az: 70, el: 8, size: 840, sx: 2.0, tall: 1.25, seed: 33 },
  { az: 25, el: 6, size: 640, sx: 1.4, tall: 0.85, hz: 0.25, seed: 41 }, { az: -60, el: 7, size: 760, sx: 1.7, tall: 1.1, seed: 52 },
  { az: -95, el: 12, size: 520, sx: 1.1, tall: 0.75, hz: 0.1, seed: 60 }, { az: -20, el: 10, size: 560, sx: 1.2, tall: 0.8, hz: 0.15, seed: 66 },
];
