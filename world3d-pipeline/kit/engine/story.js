// Story runtime: turns projects/<slug>/story.json into a World3D film (one spec -> any topic, any location).
//   sets       script-driven locations built in code: village (anime-scenes nature), western town, mine, room, WWI trench.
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
import { buildWestern, buildMine, buildRoom, buildTrench, deadTree } from './sets.js';
import { buildYard, buildCellhouse, buildBay, prisonProp } from './prison.js';
import { inkify } from './toon.js';
import { Path, walkingState, sampleTimeline, applyState, standPose, headingTo } from './motion.js';
import { Dust, Motes, Sparks, Debris, Pops } from './vfx.js';
import { Director, orbit, lerpV } from './camera.js';
import { LENS, lensFov, easeOf, withMove, takeFn, moveName } from './cinema.js';
import { wood, metal, ink, barrelMesh, crateMesh, soften } from './matlib.js';
import { Blueprint } from './blueprint.js';
import { Scope } from './scope.js';
import { Tablet } from './tablet.js';
import { CLOUD_U, SKY_CLOUDS, cloudShadow } from './clouds.js';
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
const HANDHELD = new Set(['revolver', 'rifle', 'bread', 'bottle', 'mug', 'bullet', 'pickaxe', 'lantern', 'moneybag', 'dynamite', 'book', 'apple', 'letter', 'coin', 'hacksaw', 'knife', 'spoon']);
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
    const sp0 = specs[0], anySky = specs.some((s) => ['village', 'western', 'yard', 'bay'].includes(s.preset) || (s.preset === 'trench' && !s.night));
    scene.fog = new THREE.FogExp2(0xd4d6d2, 0.0021);
    const { sky, sunDir } = buildSky(scene, renderer, { sunEl: sp0.sunEl ?? ({ western: 30, yard: 40, cellhouse: 40 }[sp0.preset] ?? 17), sunAz: sp0.sunAz ?? -140 });
    sky.visible = false; W.sunDir = sunDir;
    W.skyDome = anySky ? buildAnimeSky(scene, sunDir) : null;
    W.lights = buildLights(scene, sunDir);
    const gusts = (sp0.gusts || [{ at: 3.0, amp: 0.9, dur: 3.5 }]).map((g) => ({ t0: this.time(g.at), amp: g.amp ?? 1, dur: g.dur ?? 3.5 }));
    if (S.climax != null && !sp0.gusts) gusts.push({ t0: this.time('L' + S.climax) + 0.4, amp: 1.2, dur: 4 });
    W.wind = new AnimeWind(gusts);
    W.clouds = anySky ? buildAnimeClouds(scene, sunDir, sp0.clouds || SKY_CLOUDS, W.wind) : { update() {}, cards: [] };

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
      else if (sp.preset === 'trench') set = buildTrench(scene, origin, { ...sp, dawnT: sp.dawn != null ? this.time(sp.dawn) : undefined });
      else if (sp.preset === 'yard') set = buildYard(scene, origin, sp);
      else if (sp.preset === 'cellhouse') set = buildCellhouse(scene, origin, sp);
      else if (sp.preset === 'bay') set = buildBay(scene, origin, sp);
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
      if (pr.outline !== false && S.look?.propOutline !== false) inkify(o, { toon: false, px: pr.outlinePx ?? 6, near: 14, minR: 0.02, instanced: true });   // outlined props (toon.js)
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
      const styled = c.style ? (() => {   // a wardrobe style (S01..S15, PRISONER, GUARD, WARDEN): pass only what the entry sets itself
        const o = { name: c.id, height: c.height ?? 1.8, bulk: c.bulk ?? 1.0, belly: c.belly ?? 0, seed: 3 + i * 7, style: c.style, head: c.head, body: c.body };
        if (c.wear) o.wear = JSON.parse(JSON.stringify(c.wear), (k, v) => (typeof v === 'string' && v[0] === '#' ? col(v) : v));
        for (const k of ['hat', 'hair', 'mustache', 'goatee', 'beard', 'stubble', 'glasses', 'goggles', 'eyepatch', 'scar', 'visor', 'wide', 'skull', 'fringe']) if (c[k] !== undefined) o[k] = c[k];
        for (const k of ['hatColor', 'hatBand', 'hairColor']) if (c[k] != null) o[k] = col(c[k]);
        return new BeanStick(o); })() : null;
      const ch = styled || new BeanStick({ name: c.id, height: c.height ?? 1.8, bulk: c.bulk ?? 1.0, belly: c.belly ?? 0, seed: 3 + i * 7, shirt: accent,
        outfit: { ...oc, color: accent, color2: oc.color2 != null ? col(oc.color2) : undefined, tie: oc.tie != null ? col(oc.tie) : undefined, bandana: oc.bandana != null ? col(oc.bandana) : undefined, suspColor: oc.suspColor != null ? col(oc.suspColor) : undefined, beltColor: oc.beltColor != null ? col(oc.beltColor) : undefined },
        hat: c.hat ?? 'none', hatColor: col(c.hatColor, 0xd9a52e), hatBand: c.hatBand != null ? col(c.hatBand) : undefined,
        hair: c.hair, hairColor: c.hairColor != null ? col(c.hairColor) : undefined, mustache: !!c.mustache, goatee: !!c.goatee, beard: !!c.beard, stubble: !!c.stubble,
        head: c.head, body: c.body, bow: !!c.bow, bowColor: c.bowColor != null ? col(c.bowColor) : undefined, spurs: !!c.spurs, fringe: c.fringe });
      if (c.toon !== false && S.look?.toon !== false) inkify(ch.root, { px: c.outline ?? S.look?.outline ?? 8, near: 9 });   // hybrid toon cast (toon.js)
      scene.add(ch.root);
      if (S.look?.contact !== false) {   // contact shadow (toon.js look): grounds the cast where the sun shadow is soft or off-screen
        const bl = new THREE.Mesh(new THREE.CircleGeometry(0.42 * (c.height ?? 1.8) / 1.8, 40).rotateX(-Math.PI / 2), contactMat()); bl.renderOrder = 2; scene.add(bl); this._blob = bl;
      }
      const setId = c.set || this.firstSet, [x, z] = this.toW(c.at || [i * 1.2 - 1, 0], setId);
      W.cast[c.id] = { ch, spec: c, home: V(x, gy(x, z), z), set: setId, blob: this._blob }; this._blob = null;
      W.castList.push(ch);
    }
    ctx.qaWorld = { terrain: W.ground, solids: [...W.solids, ...W.castList.map((c) => c.root)], cast: W.cast, propSolids: W.solids, W };

    // ---- explainer sheet ----
    if (S.explainer) {
      const set = W.sets[S.explainer.set || this.firstSet];
      const E = S.explainer, [bx, bz] = this.toW(E.at || E.sheet || set.sheet || [0.2, 8.5], set.id);
      if ((E.style || 'scope') === 'blueprint') W.bp = new Blueprint(scene, { center: V(bx, gy(bx, bz) + 0.045, bz), tiltZ: 0 });
      else if (E.style === 'tablet') W.bp = new Tablet(scene, { screen: [ctx.W, ctx.H] });   // Tablet Sketch Explainer: a full-frame drawing page
      else {   // Oscilloscope Math: a CRT instrument standing in the set, facing the action (or explainer.face, degrees)
        let hd = E.face != null ? deg(E.face) : null;
        if (hd == null) { const near = Object.values(W.cast).filter((c) => c.set === set.id).sort((a, b) => a.home.distanceTo(V(bx, 0, bz)) - b.home.distanceTo(V(bx, 0, bz)))[0];
          hd = near ? Math.atan2(near.home.x - bx, near.home.z - bz) : 0; }
        W.bp = new Scope(scene, { center: V(bx, gy(bx, bz), bz), heading: hd });
        W.solids.push(W.bp.solid); set.solids?.push(W.bp.solid);
      }
      await W.bp.loadFonts(); W.bp.group.updateMatrixWorld(true); W.bp.commit(0);
      this.prepExplainer();
    }

    // ---- fx ----
    W.dust = new Dust(scene); W.sparks = new Sparks(scene); W.debris = new Debris(scene); W.pops = new Pops(scene);
    const a0 = W.sets[this.firstSet]; W.motes = new Motes(scene, V(a0.origin[0] - 1, 0.2, a0.origin[1]));
    this.cues = (await fetch('data/cues.json').then((r) => (r.ok ? r.json() : null)).catch(() => null))?.cues || [];
    this.timelines(); this.timelines();   // pass 2 sees where everyone moved in pass 1
    this.prebake();
    W.director = this.shots(ctx.camera);
    for (const [t, a] of W.ricochetShakes) W.director.shake(t, a, 0.22, 18);
    for (const sh of W.shotsFired) W.director.shake(sh.tF, 0.03, 0.25, 20);
    for (const [t, a] of this.kicks || []) if (!W.shotsFired.some((x) => Math.abs(x.tF - t) < 0.15)) W.director.shake(t, a, 0.3, 16);
    for (const f of S.fx || []) {
      const t = this.time(f.at);
      if (f.kind === 'shake') W.director.shake(t, f.amp ?? 0.05, f.dur ?? 0.5);
      if (f.kind === 'dust') { const [x, z] = this.where(f.pos || [0, 0], f.set); W.dust.burst(t, V(x, gy(x, z) + 0.05, z), { n: f.n ?? 120, speed: 1.2, up: 0.8, size: 1.0, life: 2.6 }); }
      if (f.kind === 'debris') { const [x, z] = this.where(f.pos || [0, 0], f.set), g0 = gy(x, z); W.debris.burst(t, V(x, g0 + (f.y ?? 0.6), z), { n: f.n ?? 16, kind: f.type ?? 'brick', dir: f.dir, speed: f.speed, up: f.up, ground: g0 }); }
      if (f.kind === 'pop') { const [x, z] = this.where(f.pos || [0, 0], f.set); W.pops.pop(t, V(x, gy(x, z) + (f.y ?? 1.2), z), { size: f.size }); }
      if (f.kind === 'sparks') { const [x, z] = this.where(f.pos || [0, 0], f.set); W.sparks.burst(t, V(x, f.y ?? 1.2, z), V(0, 1, 0), { n: f.n ?? 60 }); }
    }
    if (this.hooks.afterBuild) await this.hooks.afterBuild(W, ctx, this);
    if (S.reflections !== false) this.bakeEnvs();
  }

  // Reflections: each location bakes its own environment map from inside itself (a cube camera at the action area,
  // the set's own light, fog and sky), so steel, brass, glass, water and glossy cloth reflect the walls, ground,
  // props and sky around them instead of one generic sky. The map switches with the camera's set every frame.
  bakeEnvs() {
    const { renderer, scene } = this.ctx, W = this.W, pm = new THREE.PMREMGenerator(renderer);
    const rt = new THREE.WebGLCubeRenderTarget(this.S.envSize ?? 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cc = new THREE.CubeCamera(0.05, 3000, rt); scene.add(cc);
    W.baseEnv = scene.environment;
    const hidden = [...W.castList.map((c) => c.root), ...Object.values(W.props).filter((p) => HANDHELD.has(p.spec.kind)).map((p) => p.o)].filter((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; });
    const keep = { fog: scene.fog.color.clone(), dens: scene.fog.density, bg: scene.background };
    for (const set of W.setList) {
      const m = set.mood, sp = set.spec || {};
      const at = sp.envAt || set.envAt || set.area || [0, 0], [x, z] = this.toW(at, set.id), y = (sp.envY ?? set.envY ?? 1.4) + W.ground.height(x, z);
      W.lights.sun.intensity = m.sun; W.lights.hemi.intensity = m.hemi; W.lights.sun.color.set(m.sunColor ?? 0xffe0b0);
      if (m.hemiSky != null) { W.lights.hemi.color.set(m.hemiSky); W.lights.hemi.groundColor.set(m.hemiGround); }
      scene.fog.color.set(m.fog[0]); scene.fog.density = m.fog[1]; scene.background = m.sky ? null : new THREE.Color(m.fog[0]);
      W.lights.follow(V(x, 0, z));
      if (W.skyDome) { W.skyDome.visible = m.sky; W.skyDome.position.set(x, 0, z); const U = W.skyDome.material.uniforms, sc = m.skyCols || [0x1b5fbe, 0x4c98dc, 0x9fd3e6, 0xcdeae2, 0xe8f2dc]; ['uTop', 'uMid', 'uCy', 'uPale', 'uHor'].forEach((k, i) => U[k].value.set(sc[Math.min(i, sc.length - 1)])); }
      W.clouds.update(0); for (const c of W.clouds.cards) { c.mesh.visible = m.sky; c.mesh.position.x += x; c.mesh.position.z += z; }
      set.update?.(0);
      scene.environment = W.baseEnv; scene.environmentIntensity = m.env ?? (m.sky ? 0.95 : 0.3);
      cc.position.set(x, y, z); cc.update(renderer, scene);
      set.envMap = pm.fromCubemap(rt.texture).texture;
    }
    hidden.forEach((o) => { o.visible = true; });
    scene.fog.color.copy(keep.fog); scene.fog.density = keep.dens; scene.background = keep.bg;
    scene.remove(cc); rt.dispose(); pm.dispose();
  }

  // the anime village (the boulder film's world)
  buildVillage(sp, origin) {
    const { scene, tex } = this.ctx, W = this.W, P = W.P;
    buildAnimeHills(scene);
    const ground = this.ctx.physics?.ground || sp.ground || [[-80, 0], [80, 0]];
    const terrain = new Terrain({ ground, road: { x0: sp.roadX ?? -0.05, halfWidth: sp.road === false ? 0.01 : (sp.roadHalf ?? 1.95) }, channelHalf: 1.8 });
    const tmesh = terrain.build(tex, { size: 320, seg: 460, center: [2, 0] }); scene.add(tmesh);
    tmesh.traverse((m) => { if (m.isMesh && m.material?.isMeshStandardMaterial) cloudShadow(m.material); });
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
    W.hold = []; W.grips = []; W.loads = []; W.flights = []; W.shotsFired = [];
    let curSet = this.firstSet;
    for (const b of S.beats || []) {
      curSet = b.set || curSet; b._set = curSet;
      const base = this.line(b.line).start;
      for (const [id, pl] of Object.entries(b.place || {})) if (per[id]) { per[id].push({ do: 'place', who: id, t: base - 1e-5, tw: base, pos: pl, set: curSet }); W.cast[id].set = W.cast[id].set || curSet; }   // place lands on the same frame as the line's cut (csk contact checker: no one-frame pop)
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
        if (a.do === 'load') { const gun = a.prop || [...W.grips].reverse().find((g) => g.who === id && g.t0 <= t0 + 0.3)?.prop; (W.loads = W.loads || []).push({ who: id, prop: gun, t0, t1: next }); }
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
      case 'kick': return (t) => {   // a front kick: the right leg snaps out at the word, the body leans back, arms out for balance
        const u = smoothstep(t0, t0 + 0.16, t) * (1 - smoothstep(t0 + 0.42, t0 + 0.8, t));
        const st = stand(t, { lean: -0.16 * u, armLz: 0.15 + 0.6 * u, armRz: 0.15 + 0.5 * u, elbL: -0.6 * u, elbR: -0.6 * u }, a.face || 'angry');
        const g0 = gy(pos.x, pos.z);
        st.feet = { L: { p: at(heading, 0, -0.06, 0.12).setY(g0), heading }, R: { p: at(heading, 0, 0.05 + 0.62 * u, -0.1).setY(g0 + 0.62 * u), heading, pitch: -0.9 * u } };
        st.face.open = 0.3 + 0.4 * u; st.face.grit = u > 0.3 ? 1 : 0; return st; };
      case 'climb': return (t) => {   // hand over hand up a rope or wall (film.js / keys lift the body); hands alternate overhead
        const s = Math.sin((t - t0) * 7), st = stand(t, { lean: 0.08 }, a.face || 'strain');
        st.hands = { R: { p: at(heading, 1.75 + 0.2 * s, 0.18, -0.08), bend: V(0, -1, 0), grip: 1 }, L: { p: at(heading, 1.75 - 0.2 * s, 0.18, 0.08), bend: V(0, -1, 0), grip: 1 } };
        st.feet = { L: { p: at(heading, 0.25 + 0.15 * s, 0.14, 0.1).setY(gy(pos.x, pos.z) + 0.25 + 0.15 * s), heading }, R: { p: at(heading, 0.25 - 0.15 * s, 0.14, -0.1).setY(gy(pos.x, pos.z) + 0.25 - 0.15 * s), heading } };
        return st; };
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
    const st = sampleTimeline(W.tl.get(ch), t, 0.35, ch.k ?? 1);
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
      const ld = (W.loads || []).find((x) => x.who === g.who && x.prop === g.prop && t >= x.t0 && t < x.t1);
      if (ld) { const hd = ch.root.rotation.y, f = V(Math.sin(hd), 0, Math.cos(hd)), l = V(Math.cos(hd), 0, -Math.sin(hd)); fwd = f.multiplyScalar(0.3).addScaledVector(l, 0.92).add(V(0, -0.12, 0)).normalize(); }   // loading: barrel across the body, cylinder to the face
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
  // ---- the camera ----
  // Every shot is defined by position + target (the framing fn), trajectory (move), lens, duration and easing.
  // Planner shots on one subject that follow each other closely are joined into a single continuous take.
  shots(camera) {
    const S = this.S, W = this.W, list = [];
    for (const b of S.beats || []) {
      const L = this.line(b.line), nextL = this.lines[b.line + 1], lineEnd = nextL ? nextL.start : this.END;
      const auto = b.shot == null || b.shot === 'auto';
      const raw = auto ? this.planShots(b) : [].concat(b.shot).map((s) => (typeof s === 'string' ? { type: s } : s));
      const sh = raw.map((s) => ({ ...s, set: s.set || b._set, _auto: auto }));
      sh.forEach((s, j) => { s.t0 = s.t0 ?? this.time(s.at ?? 0, L.start); if (j === 0) s.t0 = Math.min(s.t0, L.start); });
      sh.sort((a, c) => a.t0 - c.t0);
      sh.forEach((s, j) => { s.t1 = j + 1 < sh.length ? sh[j + 1].t0 : lineEnd; });
      for (const [j, s] of sh.entries()) { if (b.line === 0 && j === 0) s.t0 = 0; if (j === 0 && b.line > 0 && Object.keys(b.place || {}).length) s.placeCut = true; list.push(this.makeShot(s)); }   // a line that re-places people opens on a cut
    }
    if (W.bp && !W.bp.isTablet) list.push(...this.explainerShots());
    const ex = list.filter((s) => s.bp); let keep = list.filter((s) => s.bp || !ex.some((e) => s.t0 >= e.t0 - 1e-3 && s.t0 < e.t1 - 1e-3));
    keep.sort((a, b) => a.t0 - b.t0);
    keep.forEach((s, j) => { if (j + 1 < keep.length) s.t1 = Math.min(s.t1 ?? 1e9, keep[j + 1].t0); });
    if (!keep.length || keep[0].t0 > 0) keep.unshift(this.makeShot({ type: 'establish', set: this.firstSet, t0: 0, t1: keep[0]?.t0 ?? this.END }));
    this.syncToSound(keep);
    this.chooseClearance(keep);
    keep = this.joinTakes(keep);
    this.shotList = keep;
    const d = new Director(camera, keep);
    if (W.bp && this.BP.stamp) d.shake(this.BP.stamp, 0.035, 0.35, 14);
    return d;
  }
  makeShot(s) {   // spec -> director entry: framing (+ the move riding on it), lens, easing, settle, whip
    const raw = withMove(s, this.shotFn(s));
    const moving = ['track', 'follow', 'tilt', 'crane', 'orbit'].includes(s.type);
    const e = { t0: s.t0, t1: s.t1, spec: s, raw, settle: s.settle, whip: s.in === 'whip' ? (s.whipDur ?? 0.24) : 0,
      easeName: s.ease ?? (moving ? 'linear' : 'sine') };
    e.ease = easeOf(e.easeName, s.settle);
    e.fn = (k, t, u) => { const r = e.raw(k, t, u); if (e.da || e.rise || (e.pull && e.pull !== 1)) { r.pos = this.escape(r.pos, r.look, [e.da || 0, e.rise || 0, e.pull ?? 1]); if (e.pull && e.pull !== 1 && r.fov) r.fov = Math.min(75, 2 * Math.atan(Math.tan(deg(r.fov) / 2) / e.pull) * 180 / Math.PI); } return r; };
    return e;
  }
  // Takes. Default (story.camera.cuts = "set"): ONE continuous camera move per location: the camera never cuts
  // inside a set, it travels from framing to framing (dolly, arc, crane, push into the oscilloscope), and the only
  // cuts are the changes of location. cuts = "auto": the older behaviour, joining same-subject framings into
  // takes of up to ~7 s.
  joinTakes(list) {
    const mode = this.S.camera?.cuts ?? 'set';
    const setOf = (e) => e.spec?.set ?? (e.bp ? (this.S.explainer?.set || this.firstSet) : null);
    const mk = (run) => {
      if (run.length === 1) return run[0];
      const keys = run.map((e) => ({ t0: e.t0, t1: e.t1, fn: e.fn, ease: e.ease || ((u) => u), whip: e.whip, fast: ['follow', 'ricochet', 'impact'].includes(e.spec?.type), e }));
      const fn = takeFn(keys);
      const T = { t0: run[0].t0, t1: run[run.length - 1].t1, spec: { type: 'take', set: setOf(run[0]), on: run[0].spec?.on, parts: run.map((e) => e.spec || { type: 'scope' }) },
        fn, easeName: 'linear', ease: (u) => u, parts: run, whip: 0, keys };
      T.partAt = (t) => run[fn.partAt(t)];
      return T;
    };
    if (mode === 'set') {
      // a framing held under ~1 s inside a one-take reads as a jitter: fold it into its neighbour (not the bullet chain)
      const L = []; for (const e of list) {
        const short = e.t1 - e.t0 < 1.0 && !e.bp && !['follow', 'ricochet', 'impact'].includes(e.spec?.type);
        if (short && L.length && setOf(L[L.length - 1]) === setOf(e)) { L[L.length - 1].t1 = e.t1; continue; }
        L.push(e);
      }
      // collision-aware takes (csk integration): every glide of the take is sampled; a glide that would carry the
      // camera through a wall, a shed or a cell becomes an intentional cut instead (the camera never flies through solids)
      const splitBlocked = (r) => {
        if (r.length < 2) return [r];
        const T = mk(r), parts = []; let cur = [r[0]];
        for (let j = 1; j < r.length; j++) {
          const K = r[j]; let hit = false;
          // blocked = the camera enters a solid, or a wall hides the subject for a third of a second (a glide that
          // slides behind a wall shows nothing but bricks: the csk flicker scan flags it)
          let hidden = 0;
          for (let t = Math.max(r[0].t0, K.t0 - 1.4); t <= Math.min(T.t1, K.t0 + 1.4) && !hit; t += 0.08) {
            const f = T.fn(0, t, 0); hit = this.insideSolid(f.pos);
            hidden = this.wallBetween(f.pos, f.look) ? hidden + 1 : 0; if (hidden >= 4) hit = true;
          }
          if (hit) { parts.push(cur); cur = [K]; this.blockedGlides = (this.blockedGlides || 0) + 1; } else cur.push(K);
        }
        parts.push(cur); return parts;
      };
      const out = []; let run = [];
      const flushRun = () => { for (const r of splitBlocked(run)) out.push(mk(r)); run = []; };
      for (const e of L) { if (run.length && (setOf(e) !== setOf(run[0]) || e.spec?.placeCut)) flushRun(); run.push(e); }
      if (run.length) flushRun();
      return out;
    }
    const FR = new Set(['full', 'medium', 'close', 'hands', 'macro', 'group', 'two', 'low', 'high', 'insert']);
    const subj = (e) => [].concat(e.spec.subject || e.spec.on || [])[0];
    const near = (a, b) => { const pa = this.target(subj(a), a.t0, a.spec.set), pb = this.target(subj(b), b.t0, b.spec.set); return pa && pb && pa.distanceTo(pb) < 3.5; };
    const out = []; let run = null;
    const flush = () => { if (!run) return; out.push(mk(run)); run = null; };
    for (const e of list) {
      const ok = (!!e.spec?._auto && FR.has(e.spec.type) && !e.whip && e.spec.take !== false) || e.spec?.take === true;   // hand-directed shots join with take: true
      if (run && ok && e.spec.set === run[0].spec.set && (subj(e) === subj(run[run.length - 1]) || near(run[run.length - 1], e)) && (e.t1 - run[0].t0 <= 7.2 || (e.spec.take === true && run[0].spec.take === true))) { run.push(e); continue; }
      flush(); if (ok) run = [e]; else out.push(e);
    }
    flush();
    return out;
  }
  // is p inside (or within 15 cm of) a solid mesh? exact parity raycast, like the camera.outside_solids QA check
  insideSolid(p) {
    if (!this._solidMeshes) {
      this._solidMeshes = []; this._ray = new THREE.Raycaster();
      for (const o of this.W.solids) o.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.userData.isOutline || m.userData.keep) return; m.updateMatrixWorld(true); const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(m.matrixWorld); if (b.getSize(V()).y < 0.05) return; const sz = b.getSize(V()); this._solidMeshes.push({ m, box: b.expandByScalar(0.15), thin: Math.min(sz.x, sz.z) < 0.12 || /bar|fence|rail|grill|wire/i.test(m.name + (m.parent?.name || '')) }); });
    }
    const dirs = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], probes = [p, p.clone().add(V(0.15, 0, 0)), p.clone().add(V(-0.15, 0, 0)), p.clone().add(V(0, 0, 0.15)), p.clone().add(V(0, 0, -0.15))];
    for (const { m, box } of this._solidMeshes) {
      if (!box.containsPoint(p)) continue;
      const mats = [].concat(m.material), sides = mats.map((x) => x.side); mats.forEach((x) => { x.side = THREE.DoubleSide; });
      let inside = false;
      for (const q of probes) { const odd = dirs.filter((d) => { this._ray.set(q, d); return this._ray.intersectObject(m, false).length % 2 === 1; }).length; if (odd >= 2) { inside = true; break; } }
      mats.forEach((x, j) => { x.side = sides[j]; });
      if (inside) return true;
    }
    return false;
  }
  // does an opaque solid stand between the camera and what it looks at (farther than 0.4 m from both ends)?
  wallBetween(p, look) {
    if (!this._solidMeshes) this.insideSolid(p);
    const d = V().subVectors(look, p), L = d.length(); if (L < 0.9) return false;
    this._ray.set(p, d.normalize()); this._ray.near = 0.4; this._ray.far = L - 0.4;
    const hits = this._ray.intersectObjects(this._solidMeshes.filter((o) => !o.thin).map((o) => o.m), false);
    this._ray.near = 0; this._ray.far = Infinity;
    return hits.some((h) => !(h.object.material?.transparent));
  }
  // Sound sync: hits from sfx cues kick the camera; a whoosh right on a cut turns that cut into a whip pan.
  syncToSound(list) {
    const W = this.W, cues = this.cues || [];
    const KICK = { slam: 0.045, thud: 0.03, boom: 0.06, crash: 0.05, punch: 0.04, hit: 0.035, bang: 0.05, pop: 0.014, ding: 0.012, tock: 0.006, plop: 0.01 };
    this.kicks = cues.filter((c) => KICK[c.type]).map((c) => [c.t, KICK[c.type] * (c.gain ?? 1)]);
    for (const c of cues) if (c.type === 'whoosh') {
      const e = list.find((x) => Math.abs(x.t0 - c.t) < 0.35 && x.t0 > 0.5 && !x.bp && !['follow', 'ricochet', 'impact'].includes(x.spec.type));
      if (e && !e.whip) e.whip = 0.24;
    }
  }
  // Keep the subject in sight: before rendering, find ONE swing around the subject that clears every character,
  // prop and wall for the whole shot (sampled at start, middle and end), so the camera never jumps mid-shot.
  chooseClearance(list) {
    const W = this.W, ray = new THREE.Raycaster();
    const TYPES = new Set(['close', 'medium', 'wide', 'full', 'low', 'high', 'track', 'two', 'group', 'insert', 'hands', 'impact', 'ricochet', 'establish', 'macro']);
    const tests = [];
    for (const e of list) {
      const parts = e.parts || [e];
      for (const p of parts) if (p.spec && TYPES.has(p.spec.type) && p.spec.clear !== false) tests.push(p);
    }
    for (const e of tests) {
      const ids = [].concat(e.spec.subject || e.spec.on || []);
      const mine = new Set(ids.flatMap((id) => (W.cast[id] ? [W.cast[id].ch.root] : W.props[id] ? [W.props[id].o] : [])));
      const others = W.castList.filter((c) => !mine.has(c.root));
      const occ = [...W.solids, ...Object.values(W.props).filter((p) => !HANDHELD.has(p.spec.kind)).map((p) => p.o)].filter((o) => !mine.has(o) && ![...mine].some((m) => isAncestor(m, o) || isAncestor(o, m)));
      const blocked = (pos, tgt) => {
        const d = V().subVectors(tgt, pos), L = d.length();
        for (let i = 0; i <= 10; i++) {
          const q = pos.clone().addScaledVector(d, i / 10 * Math.max(0, (L - 0.3) / L));
          if (others.some((c) => Math.hypot(c.root.position.x - q.x, c.root.position.z - q.z) < 0.3 * c.k / 0.9 + 0.08 && q.y > c.root.position.y - 0.1 && q.y < c.root.position.y + 2.05 * c.k)) return true;
        }
        ray.set(pos, d.normalize()); ray.far = L - 0.25; return ray.intersectObjects(occ, true).length > 0;
      };
      const ts = [0.08, 0.5, 0.92].map((f) => e.t0 + (e.t1 - e.t0) * f);
      const frames = ts.map((t) => { this.poseAt(t); const r = e.raw(e.ease((t - e.t0) / Math.max(0.05, e.t1 - e.t0)), t, 0); return { t, pos: r.pos.clone(), look: r.look.clone() }; });
      // escapes in order: swing around the subject, rise over heads, then move in past the blocker
      const cands = [];
      for (const da of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25]) cands.push([da, 0, 1]);
      for (const rise of [0.5, 0.9]) for (const da of [0, 0.3, -0.3]) cands.push([da, rise, 1]);
      for (const pull of [0.72, 0.5]) for (const da of [0, 0.3, -0.3, 0.6, -0.6]) cands.push([da, 0, pull]);
      let best = cands[0], bestN = 99;
      for (const c of cands) {
        let n = 0;
        for (const f of frames) { this.poseAt(f.t); if (blocked(this.escape(f.pos, f.look, c), f.look)) n++; }
        if (n < bestN) { best = c; bestN = n; } if (n === 0) break;
      }
      [e.da, e.rise, e.pull] = best;
    }
  }
  escape(pos, look, [da, rise, pull]) { const o = pos.clone().sub(look).applyAxisAngle(V(0, 1, 0), da).multiplyScalar(pull); o.y += rise; return o.add(look); }
  // The planner: a line's acts -> the shots that SHOW them, cut on their words. Angle, lens and move follow the
  // action and the emotion: power from below, fear from above, a snap push-in that settles on a shocked face,
  // a slow push for thinking, a pull-out for sadness, a whip pan to what someone points at, a POV for a look.
  planShots(b) {
    const W = this.W, base = this.line(b.line).start, out = [];
    const acts = (b.acts || []).map((a) => ({ ...a, tw: this.time(a.at ?? 0, base) })).sort((x, y) => x.tw - y.tw);
    const whoOf = (a) => [].concat(a.who);
    const setOf = W.sets[b._set];
    const everyone = [...new Set(acts.flatMap(whoOf))];
    const lead = everyone[0] || (this.S.cast || []).find((c) => (W.cast[c.id].set || this.firstSet) === b._set)?.id;
    const setChanged = b.line > 0 && (this.S.beats.find((x) => x.line === b.line - 1)?._set ?? b._set) !== b._set;
    const outdoor = !!setOf?.mood.sky;
    this._seen = this._seen || new Set();
    const EMO = {
      angry: { angle: 'low', move: 'dolly-in', ease: 'out', settle: 0.45 }, proud: { angle: 'low', move: 'arc-right' }, smug: { angle: 'low', move: 'dolly-in', amount: 0.6 },
      laugh: { angle: 'low', move: 'arc-left' }, excited: { move: 'crane-up' }, shocked: { move: 'dolly-in', ease: 'expoOut', settle: 0.35, amount: 1.7 },
      scared: { angle: 'high', move: 'dolly-in', ease: 'out', settle: 0.45 }, sad: { angle: 'high', move: 'dolly-out', ease: 'sine' },
      think: { move: 'dolly-in', ease: 'sine', amount: 0.7 }, confused: { move: 'arc-left', amount: 0.6 }, worried: { move: 'dolly-in', amount: 0.6, settle: 0.6 },
    };
    const emo = (a) => EMO[typeof a.face === 'string' ? a.face : ''] || EMO[a.do] || {};
    if (b.line === 0) out.push(outdoor ? { type: 'tilt', on: lead, t0: base } : { type: 'establish', on: lead, t0: base, move: 'dolly-in', amount: 1.4, ease: 'sine' });
    else if (setChanged) out.push({ type: 'establish', on: everyone.length ? everyone : lead, t0: base, move: outdoor ? 'crane-down' : 'dolly-in', amount: 1.2, ease: 'sine' });
    else if (!acts.length || acts[0].tw > base + 0.9) out.push({ type: everyone.length > 1 ? 'group' : 'full', on: everyone.length ? everyone : lead, t0: base, move: 'arc-left', amount: 0.7 });
    for (const a of acts) {
      const who = whoOf(a), w0 = who[0], t = Math.max(base, a.tw - 0.12), E = emo(a), first = !this._seen.has(w0);
      this._seen.add(w0);
      switch (a.do) {
        case 'walk': out.push(first ? { type: 'track', on: w0, t0: t, move: 'tilt-up', ease: 'out', settle: 0.5 } : { type: 'track', on: w0, t0: t }); break;
        case 'run': out.push({ type: 'track', on: w0, t0: t, size: 4.2, handheld: 0.4 }); break;
        case 'talk': out.push({ type: 'medium', on: w0, t0: t, move: 'dolly-in', amount: 0.6, ...E }); break;
        case 'point': out.push({ type: 'medium', on: w0, az: 65, t0: t, move: 'arc-right', amount: 0.5 });
          if (a.target && (W.cast[a.target] || W.props[a.target])) out.push({ type: W.props[a.target] ? 'insert' : 'close', on: a.target, t0: a.tw + 0.8, in: 'whip', move: 'dolly-in', ease: 'out', settle: 0.5 }); break;
        case 'look': if (a.target && (W.cast[a.target] || W.props[a.target])) out.push({ type: 'pov', on: [w0, a.target], t0: t, move: 'dolly-in', amount: 0.5 }); else out.push({ type: 'close', on: w0, t0: t, ...E }); break;
        case 'load': out.push(a.bullet ? { type: 'macro', on: w0, prop: a.prop, t0: t, move: 'dolly-in', amount: 0.6, take: false }
          : { type: 'hands', on: w0, t0: t, move: 'dolly-in', amount: 0.7 });
          if (a.bullet) out.push({ type: 'hands', on: w0, t0: t + Math.min(2.2, (a.rounds ?? 1) * 0.8), move: 'dolly-out', amount: 0.8, ease: 'sine', take: false }); break;
        case 'draw': out.push({ type: 'hands', on: w0, t0: t, angle: 'low', move: 'dolly-in', ease: 'out', settle: 0.5 }); break;
        case 'eat': case 'drink': out.push({ type: 'hands', on: w0, t0: t, move: 'dolly-in', amount: 0.6 }); break;
        case 'hold': case 'give': case 'pick': case 'put': out.push({ type: 'medium', on: w0, az: 35, t0: t, move: 'arc-right', amount: 0.6 }); break;
        case 'aim': out.push({ type: 'ots', on: [w0, a.via?.[0] ? a.via[0] : a.target], set: a.set, t0: t, move: 'dolly-in', amount: 1.2, ease: 'sine' }); break;
        case 'shoot': {
          out.push({ type: 'medium', on: w0, az: 50, angle: 'low', t0: a.tw - 0.7, move: 'dolly-in', amount: 1.3, ease: 'in', take: false }, { type: 'follow', on: w0, t0: a.tw + 0.18 });
          if (a.via && a.via.length) out.push({ type: 'ricochet', on: w0, t0: null, after: 'bounce' });
          out.push({ type: 'impact', on: w0, subject: a.target, t0: null, after: 'hit', move: 'dolly-in', ease: 'expoOut', settle: 0.4 }); break;
        }
        case 'throw': out.push({ type: 'medium', on: w0, az: 60, t0: a.tw - 0.6, take: false }, { type: 'follow', on: w0, prop: a.prop, t0: a.tw + 0.02 }); break;
        case 'sit': out.push({ type: 'full', on: w0, t0: t, az: 40, move: 'crane-down', amount: 0.6, ease: 'out', settle: 0.6 }); break;
        case 'hide': case 'duck': out.push({ type: 'full', on: w0, t0: t, az: 40, angle: 'high', move: 'dolly-in', ease: 'out', settle: 0.5 }); break;
        case 'fall': case 'jump': out.push({ type: 'full', on: w0, t0: t, az: 40, move: a.do === 'jump' ? 'crane-up' : 'crane-down', ease: 'out', settle: 0.55 }); break;
        case 'swing': case 'work': case 'push': case 'pull': out.push({ type: 'full', on: w0, t0: t, az: 70, move: 'truck-right', amount: 0.7 }); break;
        default: {
          const react = ['laugh', 'shocked', 'surprised', 'angry', 'scared', 'sad', 'facepalm', 'think', 'nod', 'shake_head', 'cheer', 'proud', 'shrug'].includes(a.do);
          out.push(who.length > 1 ? { type: 'group', on: who, t0: t, move: 'arc-left', amount: 0.6 }
            : first && !react ? { type: 'full', on: w0, t0: t, move: 'tilt-up', ease: 'out', settle: 0.55 }
            : { type: react ? 'close' : 'medium', on: w0, t0: t, move: react ? 'dolly-in' : 'arc-right', amount: react ? 1 : 0.5, ...(react ? { ease: 'out', settle: 0.5 } : {}), ...E });
        }
      }
    }
    const L1 = this.lines[b.line + 1]?.start ?? this.END;
    for (const id in W.props) for (const k of W.props[id].keys) if (k.t >= base && k.t < L1 && !k.quiet) out.push({ type: 'insert', on: W.props[id].spec.parent || id, t0: k.t - 0.15, move: 'dolly-in', ease: 'out', settle: 0.5 });
    for (const s of out) if (s.after) {
      const sf = W.shotsFired.find((x) => x.who === s.on && x.tF >= base - 0.2);
      s.t0 = !sf ? base + 1 : s.after === 'hit' ? sf.tHit - (sf.hits.length > 1 ? 0.2 : 0.05) : Math.max(sf.tF + 0.5, sf.hits[0] - 0.45);
    }
    out.sort((x, y) => x.t0 - y.t0);
    const CHAIN = ['follow', 'impact', 'ricochet'], MIN = 0.9;   // a cut needs screen time, except the bullet / impact chain
    const res = [];
    for (const s of out) {
      const prev = res[res.length - 1];
      if (prev && s.t0 - prev.t0 < MIN && !CHAIN.includes(s.type) && prev.type !== 'follow') {
        if (['establish', 'tilt', 'group', 'full'].includes(prev.type) && res.length > 1) res[res.length - 1] = s;
        else if (res.length === 1 && prev.t0 <= base + 0.01) { if (s.t0 - prev.t0 < 0.5) { s.t0 = prev.t0; res[0] = s; } else res.push(s); }
        continue;
      }
      res.push(s);
    }
    return res;
  }
  // a report of every shot: position, target, trajectory, lens, duration and easing (review/shots.json)
  shotReport(ctx) {
    const W = this.W, r3 = (v) => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
    return this.shotList.map((e) => {
      const at = (t) => { this.frame(t, ctx); const c = ctx.camera, lk = W.lastLook; return { t: +t.toFixed(2), pos: r3(c.position), look: r3(lk), fov: +c.fov.toFixed(1), lens_mm: +(15 / Math.tan(c.fov * Math.PI / 360)).toFixed(0) }; };
      const span = e.t1 - e.t0, sp = e.spec || { type: e.bp ? 'blueprint' : 'shot' };
      return { t0: +e.t0.toFixed(2), t1: +e.t1.toFixed(2), dur: +span.toFixed(2), type: sp.type, subject: sp.subject || sp.on, set: sp.set,
        move: moveName(sp.move), angle: sp.angle || 'eye', ease: e.easeName, settle: e.settle ?? null, in: e.whip ? 'whip' : 'cut', swing_deg: e.da ? +(e.da * 57.3).toFixed(0) : 0,
        parts: e.parts ? e.parts.map((p) => ({ t0: +p.t0.toFixed(2), type: p.spec?.type ?? 'scope', move: moveName(p.spec?.move), on: p.spec?.subject || p.spec?.on, ...(e.keys ? { glide: e.keys.find((k) => k.e === p)?.whip ? 'whip' : 'glide' } : {}) })) : undefined,
        start: at(e.t0 + Math.min(0.04, span / 4)), mid: at(e.t0 + span / 2), end: at(e.t1 - Math.min(0.04, span / 4)) };
    });
  }
  // shot spec -> fn(k, t) -> {pos, look, fov, handheld, tilt}.  Framing is by what must be SEEN (metres of picture height).
  shotFn(s) {
    const W = this.W;
    const ids = [].concat(s.on || this.S.cast?.[0]?.id).filter(Boolean);
    const chOf = (id) => W.cast[id]?.ch;
    const headingOf = (id) => (chOf(id) ? chOf(id).root.rotation.y : 0);
    const side = s.side ?? 1;
    const dz = (k, d) => d, daz = () => 0, dh = () => 0;   // camera moves are applied on top by cinema.withMove
    const st0 = W.sets[s.set || this.firstSet], indoor = st0 && !st0.mood.sky;
    const mm = s.lens ?? Math.min(LENS[s.type] ?? 45, indoor ? (st0.preset === 'room' ? 40 : 60) : 999);   // tight interiors: shorter lenses
    const FOV = s.fov ?? lensFov(mm), tanH = Math.tan(deg(FOV) / 2);
    const ANG = { low: [0.22, 0.62], high: [1.35, 0.5], eye: null };   // camera / look height as fractions of the body
    const SIZE = { close: 1.5, medium: 2.6, full: 3.8, wide: 6.5, low: 2.9, high: 4.2 };
    const front = (id, size, az, camY, lookY, k, t) => {   // camY / lookY: fractions of the character's height
      const ch = chOf(id), Hc = ch ? ch.k * 2 : 1.8, root = ch ? ch.root.position.clone() : (this.target(id, t, s.set) || V());
      const vis = (s.size ?? SIZE[size]) * Math.max(0.8, Hc / 1.8), d = dz(k, s.dist ?? vis / (2 * tanH));
      const h = headingOf(id) + (s.az != null ? deg(s.az) : az) * side + daz(k);
      if (ANG[s.angle]) { camY = size === 'close' ? lerp(camY, ANG[s.angle][0], 0.5) : ANG[s.angle][0]; lookY = Math.max(lookY, size === 'close' ? 0.8 : ANG[s.angle][1]); }
      return { pos: root.clone().add(V(Math.sin(h) * d, Hc * camY + dh(k) + (s.height ?? 0), Math.cos(h) * d)), look: root.clone().add(V(0, Hc * lookY, 0)), fov: FOV, vis };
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
      case 'macro': return (k, t) => {   // extreme close-up with a long lens: a bullet going in, a bite, a trigger finger
        const pr = W.props[s.prop || ids[1] || ids[0]], ch = chOf(ids[0]);
        const c = pr && pr.o.visible ? pr.o.getWorldPosition(V()).add(V(0, 0, 0.1).applyQuaternion(pr.o.getWorldQuaternion(new THREE.Quaternion()))) : ch ? ch.j.handR.getWorldPosition(V()).lerp(ch.j.handL.getWorldPosition(V()), 0.5) : (this.target(ids[0], t, s.set) || V());
        const h = headingOf(ids[0]) + deg(s.az ?? 12) * side, d = (s.size ?? 0.6) / (2 * tanH);
        return { pos: c.clone().add(V(Math.sin(h) * d, d * 0.35, Math.cos(h) * d)), look: c, fov: FOV, handheld: 0.08, vis: s.size ?? 0.6 };
      };
      case 'pov': return (k, t) => {   // through a character's eyes, at what they look at
        const ch = chOf(ids[0]), eye = ch ? this.headOf(ids[0]).add(V(0, ch.k * 0.05, 0)) : (this.target(ids[0], t, s.set) || V()), b = this.target(ids[1] ?? s.to, t, s.set);
        if (!b) return front(ids[0], 'medium', 0.5, 0.62, 0.6, k, t);
        const d = V().subVectors(b, eye).setY(0).normalize();
        return { pos: eye.clone().addScaledVector(d, 0.25 * (ch ? ch.k : 1)), look: b.clone(), fov: FOV, handheld: 0.35 };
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
      case 'pos': return () => { const [x, z] = this.toW([s.pos[0], s.pos[2]], s.set); const [lx, lz] = this.toW([s.look[0], s.look[2]], s.set); return { pos: V(x, s.pos[1], z), look: V(lx, s.look[1], lz), fov: s.fov ?? 42, ...(s.tilt ? { handheld: 0, tilt: s.tilt } : {}) }; };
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
    return { pos: b.p.clone().addScaledVector(dc, -0.62).addScaledVector(sd, 0.2 + 1.1 * early).add(V(0, 0.08 + 0.3 * early, 0)), look: b.p.clone().addScaledVector(dc, 0.45), fov: s.fov ?? 48, handheld: 0.1, focus: 0.7, dof: 0.12 };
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
    const top = (u, v, h) => bp.view(u, v, h);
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
    if (t < B.a - (bp.isTablet ? 0.4 : 0.05)) { if (bp.isTablet) bp.present(t, null, 0); else bp.commit(0); return; }
    const P = (t0, d) => clamp((t - t0) / d);
    let unroll = ease(P(B.a, 0.9));
    if (bp.isScope) {   // CRT power-on as the explanation starts, power-off once it is over
      unroll = ease(P(B.a - 0.1, 0.7)) * (1 - ease(P(B.end - 0.15, 0.55)));
      if (unroll <= 0) { bp.commit(0); return; }
    }
    bp.begin();
    if (bp.isScope) bp.hud(t, { stop: B.stamp != null && t > B.stamp });
    else if (!bp.isTablet) {
      bp.line([[40, 40], [1160, 40], [1160, 1960], [40, 1960], [40, 40]], P(B.a + 0.3, 0.8), 3.2);
      bp.line([[54, 54], [1146, 54], [1146, 1946], [54, 1946], [54, 54]], P(B.a + 0.45, 0.8), 1.2);
    }
    if (bp.isTablet) return this.drawTablet(t, P);
    if (E.title) bp.text(E.title.toUpperCase(), 600, 150, P(B.a + 0.5, 1.0), { size: E.titleSize ?? (E.title.length > 18 ? 74 : 92), align: 'center' });
    if (E.subtitle) bp.text(E.subtitle.toUpperCase(), 600, 210, P(B.a + 1.0, 0.9), { size: 34, align: 'center' });
    const notes = B.items.filter((it) => it.type === 'note');
    if (notes.length) { const t0 = notes[0].t - 0.3; bp.text('GENERAL NOTES', 90, 1250, P(t0, 0.6), { size: 44 }); bp.line([[90, 1262], [420, 1262]], P(t0 + 0.3, 0.4), 1.4); }
    for (const it of B.items) this.drawItem(it, t, P);
    bp.channel = 'beam';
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
  // Tablet page: title with a mustard block under its key word + coral underline, the items (line first, colour
  // second), notes in the empty space, the verdict written last. Then the gesture camera and the pinch in / out.
  drawTablet(t, P) {
    const bp = this.W.bp, B = this.BP, E = this.S.explainer;
    if (E.title) {
      const ttl = E.title, key = (E.titleKey || ttl.split(' ').slice(-1)[0]), g = bp.g; g.save(); g.font = '700 104px BPHand';
      const full = g.measureText(ttl).width, pre = g.measureText(ttl.slice(0, ttl.lastIndexOf(key))).width, kw = g.measureText(key).width; g.restore();
      const x0 = 600 - full / 2 + pre;
      bp.block([[x0 - 14, 112], [x0 + kw + 14, 112], [x0 + kw + 14, 176], [x0 - 14, 176]], '#F1C04F', P(B.a + 0.9, 0.5), 5, { sp: 30, ang: 0 });
      bp.channel = 'beam'; bp.text(ttl, 600, 160, P(B.a + 0.15, 0.9), { size: 96, align: 'center' });
      bp.channel = 'amber'; bp.line([[600 - full / 2, 190], [600 + full / 2, 186]], P(B.a + 1.1, 0.4), 5);
    }
    if (E.subtitle) { bp.channel = 'light'; bp.text(E.subtitle, 600, 250, P(B.a + 1.2, 0.8), { size: 40, align: 'center' }); }
    for (const it of B.items) this.drawItem(it, t, P);
    const v = E.verdict;
    if (v) {
      bp.channel = 'beam'; bp.text(String(v.field || 'status').toLowerCase() + ':', 150, 1790, P(B.a + 1.6, 0.5), { size: 50 });
      bp.text(String(v.from || ''), 420, 1790, P(B.a + 1.9, 0.7), { size: 58 });
      if (t > B.stamp - 0.1) { bp.channel = 'amber'; bp.line([[410, 1772], [430 + 26 * String(v.from || '').length, 1768]], P(B.stamp - 0.1, 0.2), 6); }
      bp.stamp(String(v.stamp || 'done').toUpperCase(), 640, 1900, 0, P(B.stamp, 0.55));
    }
    bp.channel = 'beam';
    const inS = clamp((t - (B.a - 0.35)) / 0.55), outS = 1 - clamp((t - (B.end + (E.hold ?? 0.15))) / 0.4);
    bp.present(t, this.tabletCam(t), inS, outS);
  }
  tabletCam(t) {   // two fingers on the glass: one gesture per line, a punch-in on the verdict, the whole page before leaving
    const B = this.BP, E = this.S.explainer, lines = E.lines, fit = this.ctx.W / 1200 * 1.07;
    if (!this._tabKeys) {
      const K = [{ t: B.a - 0.4, x: 600, y: 900, s: fit * 0.98, rot: 0 }];
      lines.forEach((ln, j) => {
        const t0 = this.line(ln).start, t1 = j + 1 < lines.length ? this.line(lines[j + 1]).start : (B.stamp ?? B.end);
        const bb = bbox(B.items.filter((it) => it.t >= t0 - 0.3 && it.t < t1 && it.type !== 'note'));
        if (!bb) return;
        const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, s = Math.min(this.ctx.W * 0.86 / Math.max(260, bb[2] - bb[0]), this.ctx.H * 0.62 / Math.max(300, bb[3] - bb[1])) / 0.6;
        K.push({ t: t0 + (j === 0 ? 0.9 : 0), x: clamp(cx, 300, 900), y: clamp(cy, 420, 1600), s: clamp(s * 0.9, fit, fit * 1.5), rot: (j % 2 ? -1 : 1) * 0.035 });
      });
      if (B.stamp != null) { K.push({ t: B.stamp - 0.35, x: 560, y: 1500, s: fit * 1.25, rot: 0 }); K.push({ t: B.stamp - 0.02, x: 560, y: 1560, s: fit * 1.38, rot: 0.015, punch: true }); }
      this._tabKeys = K.sort((a, b) => a.t - b.t);
    }
    const K = this._tabKeys; let a = K[0], b = K[0];
    for (const k of K) { if (k.t <= t) a = k; }
    const i = K.indexOf(a); b = K[i + 1] && t >= a.t ? a : a; const prev = K[i - 1] || a;
    const u = easeGesture((t - a.t) / (a.punch ? 0.16 : 0.85));
    const drift = Math.sin(t * 0.7) * 4;
    return { x: prev.x + (a.x - prev.x) * u + drift, y: prev.y + (a.y - prev.y) * u, s: prev.s + (a.s - prev.s) * u, rot: prev.rot + (a.rot - prev.rot) * u };
  }
  drawItem(it, t, P) {
    const bp = this.W.bp, d = it.dur ?? DUR[it.type] ?? 0.8, p = P(it.t, d), w = it.type === 'box' ? it.lw : (it.lw ?? it.w);
    if (t < it.t - 0.01) return;
    // Oscilloscope Math colour logic: amber only for measurements and findings, beam green for the signal
    bp.channel = it.amber ?? (['dim', 'arc', 'balloon', 'cross', 'check'].includes(it.type) || (it.type === 'text' && String(it.s).length <= 3)) ? 'amber' : 'beam';
    const label = (s) => (typeof s !== 'string' ? s : s.replace(/\{([\d.]+)\}/g, (_, n) => { const dec = (n.split('.')[1] || '').length; return (parseFloat(n) * ease(clamp(p * 1.4 - 0.3))).toFixed(dec); }));
    if (bp.isTablet) {   // colour pass after the line: a block under the shape, re-registered states via `fill` + `refill`
      bp.channel = it.amber ?? (['dim', 'arc', 'balloon', 'cross', 'check', 'arrow'].includes(it.type)) ? 'amber' : it.light ? 'light' : 'beam';
      const poly = it.type === 'blob' ? it.pts : it.type === 'box' ? [[it.x, it.y], [it.x + it.w, it.y], [it.x + it.w, it.y + it.h], [it.x, it.y + it.h]]
        : it.type === 'circle' ? Array.from({ length: 40 }, (_, i) => [it.c[0] + Math.cos(i / 40 * 6.283) * it.r, it.c[1] + Math.sin(i / 40 * 6.283) * it.r]) : it.type === 'line' && it.fill ? it.pts : null;
      if (it.fill && poly) { const cp = it.type === 'blob' ? P(it.t, it.dur ?? 0.7) : P(it.t + d * 0.7, it.colorDur ?? 0.6); bp.block(poly, it.fill, cp * (it.stop ?? 1), it.i + 3, { shade: it.shadeFill }); }
      if (it.refill && poly) bp.block(poly, it.refill, P(this.time(it.refillAt, it.t), 0.6), it.i + 41, {});
      if (it.type === 'blob') { if (it.outline !== false) bp.line([...it.pts, it.pts[0]], P(it.t - 0.4, 0.5), 3); return; }
    }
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
    const cur0 = W.director.shotAt(t), cur = cur0.partAt ? cur0.partAt(t) : cur0;
    const tq = cur.spec?.type === 'tilt' && !(cur0.partAt && cur0.fn(0, t).glide) ? Math.floor(t * 8) / 8 : t;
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
    for (const id in W.cast) {   // contact shadow: a soft dark ellipse on the ground under each character, fading as they leave it
      const C = W.cast[id], b = C.blob; if (!b) continue; const p = C.ch.root.position, gh = W.ground.height(p.x, p.z), up = Math.max(0, p.y - gh);
      b.position.set(p.x, gh + 0.012, p.z); b.visible = C.ch.root.visible && up < 1.2; b.material.opacity = (C.spec.blob ?? 0.42) * Math.max(0, 1 - up / 1.2); b.scale.setScalar(1 + up * 0.6);
    }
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
    W.wind.set(t); W.clouds.update(t); W.poles?.update(t); W.motes.update(t); W.sparks.update(t); W.debris.update(t); W.pops.update(t);
    for (const s of W.setList) s.update(t);
    // camera
    const { look, r } = W.director.apply(t);
    const cam = ctx.camera, set = this.setAt(cam.position.x, cam.position.z);
    const d0 = cam.position.distanceTo(look);
    set.clampCam(cam.position);
    const gyc = W.ground.height(cam.position.x, cam.position.z) + 0.22;
    if (cam.position.y < gyc) cam.position.y = gyc;
    const d1 = cam.position.distanceTo(look);
    if (d1 < d0 - 0.02 && !r.tilt) {   // a wall pushed the camera in: widen the lens so the framing (subject size) holds
      cam.fov = Math.min(80, 2 * Math.atan(Math.tan(deg(cam.fov) / 2) * d0 / Math.max(0.3, d1)) * 180 / Math.PI); cam.updateProjectionMatrix();
    }
    cam.lookAt(look); if (r.roll) cam.rotateZ(r.roll);
    W.lastLook = look.clone();
    // the set's mood: light, fog, sky (sky + clouds ride with the camera so every set has them overhead)
    const m = set.mood;
    W.lights.sun.intensity = m.sun; W.lights.hemi.intensity = m.hemi; W.lights.sun.color.set(m.sunColor ?? 0xffe0b0);   // sunColor: a per-set sun tint (dusk)
    if (m.hemiSky != null) { W.lights.hemi.color.set(m.hemiSky); W.lights.hemi.groundColor.set(m.hemiGround); } else { W.lights.hemi.color.set(0xc4d8f2); W.lights.hemi.groundColor.set(0x5a6234); }
    ctx.scene.fog.color.set(m.fog[0]); ctx.scene.fog.density = m.fog[1];
    ctx.scene.background = m.sky ? null : new THREE.Color(m.fog[0]);
    ctx.scene.environmentIntensity = m.env ?? (m.sky ? 0.95 : 0.3);
    if (set.envMap) ctx.scene.environment = set.envMap; else if (W.baseEnv) ctx.scene.environment = W.baseEnv;
    if (W.skyDome) { W.skyDome.visible = m.sky; W.skyDome.position.set(cam.position.x, 0, cam.position.z);
      const U = W.skyDome.material.uniforms, sc = m.skyCols || [0x1b5fbe, 0x4c98dc, 0x9fd3e6, 0xcdeae2, 0xe8f2dc];   // anime-clouds sky
      ['uTop', 'uMid', 'uCy', 'uPale', 'uHor'].forEach((k, i) => U[k].value.set(sc[Math.min(i, sc.length - 1)])); }
    CLOUD_U.uCloudT.value = t; CLOUD_U.uCloudOn.value = m.sky ? 1 : 0;
    for (const c of W.clouds.cards) { c.mesh.visible = m.sky; c.mesh.position.x += cam.position.x; c.mesh.position.z += cam.position.z; c.mesh.lookAt(cam.position.x, c.mesh.position.y, cam.position.z); }
    if (m.exposure != null) ctx.renderer.toneMappingExposure = m.exposure;
    const g = m.grade || {}, mmLens = 15 / Math.tan(deg(cam.fov) / 2);
    ctx.post = { tilt: r.tilt ?? 0, sat: (g.sat ?? 1.1) * (1 + 0.12 * (r.tilt ?? 0)), band: 0.5, contrast: g.contrast ?? 1.06, warm: g.warm ?? 0, lift: g.lift ?? 0, vig: g.vig ?? 0.3,
      whip: r.whip || 0, whipDir: r.whipDir || 1,
      // depth of field: focus on the subject; longer lenses and closer subjects blur the background more
      focus: r.focus ?? d1, aperture: (1 - clamp(r.tilt ?? 0)) * (mmLens * mmLens) / ((2.8 / ((g.dof ?? 1) * (r.dof ?? 1))) * Math.max(mmLens * 2, (r.focus ?? d1) * 1000 - mmLens)) / 30 * 0.5 * (cur.bp ? 0.35 : 1) };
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
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex(), color: 0xffc860, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(0.3); bullet.add(glow);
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
const easeGesture = (u) => 1 - Math.pow(1 - clamp(u), 3.4);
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
let CONTACT = null;
function contactMat() {   // a radial soft shadow texture, multiplied onto the ground
  if (!CONTACT) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); gr.addColorStop(0, '#fff'); gr.addColorStop(0.45, '#bfbfbf'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    CONTACT = new THREE.CanvasTexture(c); }
  return new THREE.MeshBasicMaterial({ color: 0x2a1a10, alphaMap: CONTACT, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
}
function makeProp(pr) {   // procedural props. Hand-held ones: grip at the origin, pointing along +z
  const c = col(pr.color, 0x9a7a52), g = new THREE.Group();
  const dim = (o) => { if (o.color != null) o.color = new THREE.Color(o.color).multiplyScalar(0.8); return o; };
  const MS = (o) => new THREE.MeshStandardMaterial(dim({ roughness: 0.85, ...o }));
  const m = MS({ color: c });
  const mesh = (geo, mat = m, y = 0, x = 0, z = 0) => { const o = new THREE.Mesh(soften(geo, 0.004), mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const sz = pr.size || [];
  { const pp = prisonProp(pr); if (pp) return pp; }
  switch (pr.kind) {
    case 'box': mesh(new THREE.BoxGeometry(sz[0] ?? 0.5, sz[1] ?? 0.4, sz[2] ?? 0.4), m, (sz[1] ?? 0.4) / 2); break;
    case 'crate': g.add(crateMesh({ w: sz[0] ?? 0.9, h: sz[1] ?? 0.55, d: sz[2] ?? 0.6, text: pr.text })); break;
    case 'sack': { const o = mesh(new THREE.SphereGeometry(0.16, 16, 12), MS({ color: col(pr.color, 0x9c7a48), roughness: 1 }), 0.15); o.scale.set(1, 1.2, 0.85); const tie = mesh(new THREE.ConeGeometry(0.05, 0.1, 8), o.material, 0.36); tie.rotation.x = Math.PI; break; }
    case 'ball': mesh(new THREE.SphereGeometry(sz[0] ?? 0.12, 20, 14), MS({ color: col(pr.color, 0xd94f3a), roughness: 0.6 }), sz[0] ?? 0.12); break;
    case 'rock': case 'boulder': { const r = sz[0] ?? 0.5; const geo = new THREE.IcosahedronGeometry(r, 3); const pa = geo.attributes.position; for (let i = 0; i < pa.count; i++) { const v = V(pa.getX(i), pa.getY(i), pa.getZ(i)); v.multiplyScalar(1 + 0.08 * Math.sin(v.x * 9) * Math.cos(v.z * 7)); pa.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); mesh(geo, MS({ color: col(pr.color, 0x9d9a92), roughness: 0.95, flatShading: true }), r * 0.9); break; }
    case 'plank': case 'beam': { const o = mesh(new THREE.BoxGeometry(sz[0] ?? 2.4, sz[1] ?? 0.06, sz[2] ?? 0.22), MS({ color: col(pr.color, 0x8a6a45), roughness: 0.9 }), (sz[1] ?? 0.06) / 2); o.position.x = -(pr.pivot ?? 0); if (pr.pivot != null) { o.position.y = 0; const pin = mesh(new THREE.CylinderGeometry(0.035, 0.035, (sz[2] ?? 0.22) + 0.1, 12), MS({ color: 0x3a3a3e, metalness: 0.6, roughness: 0.4 })); pin.rotation.x = H90; } break; }
    case 'weight': { const mm = MS({ color: col(pr.color, 0x45474d), metalness: 0.5, roughness: 0.5 }); mesh(new THREE.CylinderGeometry(sz[0] ?? 0.13, (sz[0] ?? 0.13) * 1.15, sz[1] ?? 0.2, 16), mm, (sz[1] ?? 0.2) / 2); mesh(new THREE.TorusGeometry(0.05, 0.015, 8, 16), mm, (sz[1] ?? 0.2) + 0.04); break; }
    case 'pole': case 'stand': { const hgt = sz[1] ?? 1.1, mm = MS({ color: col(pr.color, 0x6e5236), roughness: 0.9 }); mesh(new THREE.CylinderGeometry(0.06, 0.08, hgt, 10), mm, hgt / 2); mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), mm, 0.03); break; }
    case 'plate': case 'panel': {   // a steel plate (ricochet target): size [w, h], faces +z; set y + rot in story.json
      const mm = metal('steel'); ink(mesh(new THREE.BoxGeometry(sz[0] ?? 0.9, sz[1] ?? 0.7, 0.04), mm, 0), 0.012);
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.SphereGeometry(0.025, 8, 6), MS({ color: 0x555a60, metalness: 0.8 }), y * ((sz[1] ?? 0.7) / 2 - 0.06), x * ((sz[0] ?? 0.9) / 2 - 0.06), 0.025);
      break;
    }
    case 'bottles': { for (let i = 0; i < (pr.n ?? 3); i++) { const gm = MS({ color: [0x3a6a3a, 0x6a4a2a, 0x2a4a6a][i % 3], roughness: 0.15 }); mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), gm, 0.08, (i - 1) * 0.16); mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 10), gm, 0.2, (i - 1) * 0.16); } break; }
    case 'deadtree': case 'willow': g.add(deadTree({ h: sz[1] ?? 4.6, steel: pr.steel ?? 0, seed: pr.seed ?? 41 })); break;
    case 'coin': mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 20), MS({ color: 0xe8c04a, metalness: 0.8, roughness: 0.3 }), 0.006); break;
    case 'post': mesh(new THREE.CylinderGeometry(0.06, 0.07, sz[1] ?? 1.2, 10), MS({ color: col(pr.color, 0x6e5236) }), (sz[1] ?? 1.2) / 2); break;
    case 'barrel': g.add(barrelMesh({ color: col(pr.color, 0x8f5c34), h: sz[1] ?? 0.85, r: sz[0] ?? 0.3 })); break;
    case 'orecart': { const mm = metal('iron'); ink(mesh(new THREE.BoxGeometry(0.9, 0.55, 1.3), mm, 0.55), 0.015); for (const z of [-0.66, 0.66]) mesh(new THREE.BoxGeometry(0.94, 0.06, 0.04), metal('steel'), 0.78, 0, z); for (const x of [-0.46, 0.46]) for (const z of [-0.5, 0, 0.5]) mesh(new THREE.SphereGeometry(0.018, 6, 4), metal('steel'), 0.7, x, z); for (const [x, z] of [[-0.42, -0.45], [0.42, -0.45], [-0.42, 0.45], [0.42, 0.45]]) { const w = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 14), MS({ color: 0x2a2a2a }), 0.16, x, z); w.rotation.z = H90; } mesh(new THREE.SphereGeometry(0.38, 10, 8), MS({ color: 0x9a9a9a, flatShading: true }), 0.82); break; }
    case 'revolver': {   // single-action six-shooter: fluted cylinder with chambers, octagonal barrel, front sight, hammer,
      // trigger + guard, ejector rod, frame, a checkered ivory grip with a medallion. Grip at the origin, barrel along +z.
      const steel = metal('blued'), bright = metal('steel'), brass = metal('brass');
      const gripTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#efe6d2'; q.fillRect(0, 0, 128, 128); q.strokeStyle = 'rgba(120,100,70,0.55)'; q.lineWidth = 1.4; for (let i = -128; i < 256; i += 9) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i + 128, 128); q.stroke(); q.beginPath(); q.moveTo(i + 128, 0); q.lineTo(i, 128); q.stroke(); } q.fillStyle = '#9a9aa2'; q.beginPath(); q.arc(64, 50, 11, 0, 7); q.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
      const ivory = new THREE.MeshStandardMaterial({ map: gripTex, color: 0xb8b0a0, roughness: 0.5 });
      const grip = mesh(new THREE.BoxGeometry(0.03, 0.105, 0.045), ivory, -0.04, 0, -0.016); grip.rotation.x = 0.32;
      const butt = mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.034, 12), steel, -0.093, 0, -0.033); butt.rotation.z = H90;
      mesh(new THREE.BoxGeometry(0.03, 0.05, 0.075), steel, 0.024, 0, 0.026);                                          // frame
      const cyl = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.058, 6), steel, 0.03, 0, 0.083); cyl.rotation.x = H90; // fluted (hex) cylinder
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6, ch = mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 }), 0.03 + Math.cos(a) * 0.018, Math.sin(a) * 0.018, 0.083); ch.rotation.x = H90; }
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), brass, 0.03 - 0.018, 0, 0.055).rotation.x = H90;          // a cartridge rim showing
      const bar = mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.2, 8), steel, 0.045, 0, 0.212); bar.rotation.x = H90;
      const rod = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 8), bright, 0.027, 0.012, 0.19); rod.rotation.x = H90;
      mesh(new THREE.BoxGeometry(0.004, 0.012, 0.012), steel, 0.06, 0, 0.305);                                        // front sight
      const ham = mesh(new THREE.BoxGeometry(0.012, 0.03, 0.014), steel, 0.05, 0, 0.0); ham.rotation.x = -0.6;         // hammer
      const guard = mesh(new THREE.TorusGeometry(0.019, 0.0035, 6, 14, Math.PI * 1.2), brass, -0.006, 0, 0.032); guard.rotation.y = H90;
      mesh(new THREE.BoxGeometry(0.004, 0.02, 0.005), steel, -0.004, 0, 0.033);                                       // trigger
      g.userData.muzzle = V(0, 0.045, 0.315); break;
    }
    case 'rifle': {   // lever-action carbine: walnut stock + fore-end, blued barrel and magazine tube, brass receiver, lever loop
      const steel = metal('blued'), brass = metal('brass'), walnut = wood(0x7a4524, { boards: 1, nails: false, seed: 31 });
      const stock = mesh(new THREE.BoxGeometry(0.042, 0.1, 0.34), walnut, -0.035, 0, -0.19); stock.rotation.x = -0.16;
      mesh(new THREE.BoxGeometry(0.04, 0.12, 0.03), steel, -0.06, 0, -0.36);                                        // butt plate
      mesh(new THREE.BoxGeometry(0.046, 0.068, 0.17), brass, 0.018, 0, 0.055);                                      // receiver
      const bar = mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.78, 10), steel, 0.05, 0, 0.53); bar.rotation.x = H90;
      const mag = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 10), steel, 0.026, 0, 0.45); mag.rotation.x = H90;
      mesh(new THREE.BoxGeometry(0.044, 0.036, 0.32), walnut, 0.012, 0, 0.32);                                       // fore-end
      const lever = mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 16, Math.PI * 1.4), steel, -0.03, 0, 0.04); lever.rotation.y = H90;
      mesh(new THREE.BoxGeometry(0.004, 0.012, 0.01), steel, 0.065, 0, 0.9);
      g.userData.muzzle = V(0, 0.05, 0.92); break;
    }
    case 'bullet': {   // a cartridge: brass case with a rim, lead bullet
      const c1 = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.03, 12), metal('brass'), 0); mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.003, 12), metal('brass'), -0.016);
      mesh(new THREE.SphereGeometry(0.0082, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a8d94, metalness: 0.6, roughness: 0.45 }), 0.015); c1.userData.hand = true; break;
    }
    case 'bread': {   // a slice: golden crust rim, airy crumb face, a bite out of the corner
      const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d'); q.fillStyle = '#f4e6c4'; q.fillRect(0, 0, 128, 128); const r = rng(8); for (let i = 0; i < 160; i++) { q.fillStyle = `rgba(190,150,90,${0.15 + r() * 0.25})`; q.beginPath(); q.ellipse(r() * 128, r() * 128, 1 + r() * 3, 1 + r() * 2, r() * 3, 0, 7); q.fill(); }
      const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace;
      const sh = new THREE.Shape(); sh.moveTo(-0.07, -0.08); sh.lineTo(0.07, -0.08); sh.lineTo(0.07, 0.03); sh.quadraticCurveTo(0.08, 0.1, 0.02, 0.1); sh.absarc(0.035, 0.085, 0.022, Math.PI, Math.PI * 1.5, true); sh.lineTo(-0.04, 0.1); sh.quadraticCurveTo(-0.085, 0.1, -0.07, 0.03); sh.lineTo(-0.07, -0.08);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2 }); geo.translate(0, 0, -0.011);
      const uvs = geo.attributes.uv; for (let i = 0; i < uvs.count; i++) uvs.setXY(i, uvs.getX(i) * 6 + 0.5, uvs.getY(i) * 6 + 0.5);
      mesh(geo, [new THREE.MeshStandardMaterial({ map: ct, roughness: 0.95 }), new THREE.MeshStandardMaterial({ color: 0xb8783a, roughness: 0.8 })], 0.07); break;
    }
    case 'apple': mesh(new THREE.SphereGeometry(0.05, 14, 10), MS({ color: 0xff4a3a, roughness: 0.4 }), 0.02); break;
    case 'mug': mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 14), MS({ color: col(pr.color, 0xaabaca), metalness: 0.4 }), 0.03); break;
    case 'bottle': { const gm = MS({ color: col(pr.color, 0x4a8a4a), roughness: 0.15 }); mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 12), gm, 0.05); mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.08, 10), gm, 0.17); break; }
    case 'moneybag': { const o = mesh(new THREE.SphereGeometry(0.12, 14, 10), MS({ color: 0xe0c890, roughness: 1 }), -0.05); o.scale.set(1, 1.1, 0.9); mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12).rotateX(H90), MS({ color: 0x5a3f22 }), 0.06); break; }
    case 'pickaxe': { const h = mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.8, 8), MS({ color: 0xa86a3a }), 0, 0, 0.3); h.rotation.x = H90; mesh(new THREE.BoxGeometry(0.03, 0.42, 0.045), MS({ color: 0x6a6e76, metalness: 0.7 }), 0, 0, 0.68); break; }
    case 'lantern': { const ir = metal('iron'); mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 14), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 1.6, transparent: true, opacity: 0.9, roughness: 0.1 }), 0.1); mesh(new THREE.CylinderGeometry(0.08, 0.085, 0.03, 14), ir, 0.01); mesh(new THREE.ConeGeometry(0.08, 0.06, 14), ir, 0.21); for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(0.008, 0.16, 0.008), ir, 0.1, Math.cos(i * H90) * 0.068, Math.sin(i * H90) * 0.068); mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 12), ir, 0.27); break; }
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

