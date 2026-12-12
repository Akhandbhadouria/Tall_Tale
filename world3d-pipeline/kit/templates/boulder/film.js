// "The Idiot Who Moved a Giant Boulder" — World3D film direction.
// Everything here is a pure function of time t (seconds), so frames can render in any order.
import * as THREE from 'three';
import { Terrain, buildSky, buildLights, buildClouds, buildMountains, buildGrass, buildDetail, buildTrees, loadProps, dressMaterials } from './engine/world.js';
import { StickFigure as Character } from './engine/character.js';
import { AnimeWind, buildAnimeSky, buildAnimeClouds, buildAnimeTrees, buildAnimeGrass, buildAnimePoles, buildAnimeHills } from './engine/animeNature.js';
import { Path, walkingState, sampleTimeline, applyState, standPose, headingTo } from './engine/motion.js';
import { PhysicsTrack, buildBoulder, poseBody } from './engine/boulder.js';
import { Dust, Motes } from './engine/vfx.js';
import { Director, orbit, lerpV } from './engine/camera.js';
import { Blueprint } from './engine/blueprint.js';
import { clamp, lerp, smoothstep, ease, easeInOut, rng } from './engine/noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const H90 = Math.PI / 2;               // heading toward +x (down the slope, toward the boulder)
let W;                                  // world handles

// ---- story clock (seconds, from data/lines.json) ----
const T = {
  L0: 0.12, L1: 2.41, L2: 5.74, L3: 9.59, L4: 11.31, L5: 13.80, L6: 17.12, L7: 20.98, L8: 23.63, L9: 25.78, L10: 27.89, L11: 30.96, L12: 32.61, L13: 35.20, END: 38.69,
  PHYS0: 25.30,                         // physics frame 0 = James throws his weight on the lever
};

export async function build(ctx) {
  const { scene, renderer, tex, physics } = ctx;
  for (const l of ctx.lines.lines) T['L' + l.i] = l.start;           // lock to the real narration timings
  T.END = ctx.lines.duration; T.PHYS0 = T.L9 - 0.42;

  scene.fog = new THREE.FogExp2(0xd4d6d2, 0.0021);
  const { sky, sunDir } = buildSky(scene, renderer, { sunEl: 17, sunAz: -140 });   // keeps the PBR environment light
  sky.visible = false; buildAnimeSky(scene, sunDir);                                // anime-clouds sky: cerulean -> warm cyan -> cream
  const lights = buildLights(scene, sunDir);
  buildAnimeHills(scene);
  // one wind for grass, trees, flowers and wires: a breeze, a gust on the walk-in, one as the boulder lets go
  const wind = new AnimeWind([{ t0: 3.0, amp: 0.9, dur: 3.5 }, { t0: T.PHYS0 + 0.5, amp: 1.25, dur: 4.0 }, { t0: T.PHYS0 + 9.0, amp: 0.7, dur: 4.0 }]);
  const clouds = buildAnimeClouds(scene, sunDir, [
    { az: -150, el: 9, size: 900, sx: 2.4, tall: 1.35, seed: 3 }, { az: -118, el: 6, size: 620, sx: 1.4, tall: 1.0, seed: 8 },
    { az: -178, el: 5, size: 700, sx: 1.6, tall: 0.8, hz: 0.3, seed: 12 }, { az: 160, el: 7, size: 760, sx: 1.8, tall: 1.1, seed: 21 },
    { az: 120, el: 5, size: 600, sx: 1.3, tall: 0.8, hz: 0.35, seed: 27 }, { az: 70, el: 8, size: 840, sx: 2.0, tall: 1.25, seed: 33 },
    { az: 25, el: 6, size: 640, sx: 1.4, tall: 0.85, hz: 0.25, seed: 41 }, { az: -60, el: 7, size: 760, sx: 1.7, tall: 1.1, seed: 52 },
    { az: -95, el: 12, size: 520, sx: 1.1, tall: 0.75, hz: 0.1, seed: 60 }, { az: -20, el: 10, size: 560, sx: 1.2, tall: 0.8, hz: 0.15, seed: 66 },
  ], wind);

  const terrain = new Terrain({ ground: physics.ground, road: { x0: -0.05, halfWidth: 1.95 }, channelHalf: 1.8 });
  scene.add(terrain.build(tex, { size: 320, seg: 460, center: [2, 0] }));

  // ---- props (Sculta GLBs) ----
  const P = await loadProps('assets/props', ['cottage', 'fence', 'cart', 'well', 'crates', 'lever', 'fulcrum']);
  for (const k in P) dressMaterials(P[k], tex);
  const solids = [];   // props the camera must never enter (checked by world3d-pipeline/tests/regress.py)
  const put = (src, x, z, rot = 0, s = 1) => { const o = src.clone(true); o.position.set(x, terrain.height(x, z) - 0.03, z); o.rotation.y = rot; o.scale.setScalar(s); scene.add(o); solids.push(o); return o; };
  const houses = [[-9.2, -6.8, H90], [-10.2, 7.2, H90 + 0.08], [-8.8, -23.5, H90 - 0.1], [-17, -15, H90 + 0.35], [-19, 17.5, H90 - 0.2], [-25, -3, H90], [-14.5, 28, 0.6], [-6.5, -36, 0.4]];
  const houseFoot = houses.map(([x, z]) => [x, z]);
  for (const [x, z, r] of houses) put(P.cottage, x, z, r);
  put(P.well, -5.6, 11.2, 0.3); put(P.cart, -4.6, 5.2, 0.45); put(P.crates, -7.6, -4.9, 0.2); put(P.crates, -5.4, -19.5, -0.5);
  for (let z = 4.6; z < 22; z += 3) put(P.fence, -2.7, z + 3, H90 * 3);          // fences along the uphill road edge
  for (let z = -6.2; z > -34; z -= 3) put(P.fence, -2.7, z, H90 * 3);
  for (let z = 5.0; z < 24; z += 3) put(P.fence, 2.6, z + 3, H90 * 3);
  for (let z = -6.0; z > -26; z -= 3) put(P.fence, 2.6, z, H90 * 3);

  // ---- vegetation ----
  const nearHouse = (x, z) => houseFoot.some(([hx, hz]) => Math.abs(x - hx) < 3.8 && Math.abs(z - hz) < 4.2);
  const BPC = V(-0.3, terrain.height(-0.3, -6.6) + 0.045, -6.6);                                    // the blueprint sheet's place
  const onSheet = (x, z) => Math.abs(x - BPC.x) < 1.4 && Math.abs(z - BPC.z) < 2.2;
  const grass = buildAnimeGrass(scene, terrain, wind, { sunDir, count: 90000, radius: 46, center: [1, -6], exclude: nearHouse });
  buildDetail(scene, terrain, { center: [0, -4], radius: 26, exclude: (x, z) => nearHouse(x, z) || onSheet(x, z), flowers: false });
  const R = rng(31), spots = [];
  for (let i = 0; i < 70; i++) { const x = -12 - R() * 40, z = (R() - 0.5) * 90; if (!nearHouse(x, z) && Math.abs(z) > 3) spots.push({ x, z, kind: R() < 0.6 ? 'oak' : 'pine' }); }
  for (let i = 0; i < 220; i++) { const x = 5 + R() * 90, z = (R() - 0.5) * 160; if (Math.abs(z) < 7 + Math.max(0, 22 - x) * 0.3 && x < 26) continue; spots.push({ x, z, kind: R() < 0.85 ? 'pine' : 'oak', s: 0.8 + R() * 0.8 }); }
  for (let i = 0; i < 26; i++) { const x = -3 - R() * 9, z = -40 - R() * 30; spots.push({ x, z, kind: 'pine' }); }
  spots.push({ x: 4.6, z: 9.5, kind: 'pine', s: 1.1 }, { x: -7.4, z: 5.6, kind: 'oak', s: 0.9 });
  const trees = buildAnimeTrees(scene, terrain, spots, wind);
  const poles = buildAnimePoles(scene, terrain, wind, { x: 4.9, z0: -63, z1: 63, step: 18 });

  // ---- boulder / lever / fulcrum, bound to the BoneDry XPBD track ----
  const track = new PhysicsTrack(physics);
  const boulder = buildBoulder(physics, tex); scene.add(boulder.group);
  const lever = new THREE.Group(); const lv = P.lever.clone(true); lever.add(lv); scene.add(lever);
  const fulcrum = P.fulcrum.clone(true); scene.add(fulcrum);
  const fx = physics.fulcrum.x;
  const fulcrumRest = V(fx, 0.0, 0);

  // ---- cast ----
  const james = new Character({ name: 'james', height: 1.76, bulk: 0.92, skin: 0xe0ab86, shirt: 0x5b86b5, pants: 0x5a4632, hair: 0x4a2c18, seed: 3, eyeColor: 0x3d6a8a });
  const bruno = new Character({ name: 'bruno', height: 1.9, bulk: 1.32, belly: 0.6, skin: 0xc98e6b, shirt: 0xa33a2c, vest: 0x5b3b22, pants: 0x3c3328, hair: 0x1d1510, beard: true, seed: 11 });
  const tomas = new Character({ name: 'tomas', height: 1.86, bulk: 1.22, skin: 0xe2b294, shirt: 0x4f7c3a, pants: 0x46392c, hair: 0x8c4a22, beard: true, seed: 17, eyeColor: 0x3f5f2f });
  const viktor = new Character({ name: 'viktor', height: 1.84, bulk: 1.26, skin: 0xb98060, shirt: 0xc79b3e, pants: 0x3b3a36, hair: 0x6b6660, beard: true, seed: 23 });
  for (const c of [james, bruno, tomas, viktor]) scene.add(c.root);
  const stone = P.fulcrum.clone(true); scene.add(stone);      // the stone James carries == the fulcrum (swapped at placement)

  // contact points on the boulder for the men's hands (raycast onto the real mesh)
  const ray = new THREE.Raycaster(); boulder.group.updateMatrixWorld(true);
  const contact = (z, y) => { ray.set(V(-6, y, z), V(1, 0, 0)); const h = ray.intersectObject(boulder.mesh)[0]; return h ? h.point : V(-0.7, y, z); };

  // ---- Lemo-Opuscar blueprint device: a cyanotype sheet that unrolls on the cleared road and explains the lever ----
  const bp = new Blueprint(scene, { center: BPC, tiltZ: -Math.atan(0.036) });
  await bp.loadFonts(); bp.group.updateMatrixWorld(true); bp.commit(0);
  const dust = new Dust(scene); const motes = new Motes(scene, V(-1, 0.2, 0));
  // dust events from the simulated impacts + continuous rolling dust while in contact
  for (const im of track.impacts(0.6)) { const tt = T.PHYS0 + im.t; const p = V(im.p.x, terrain.height(im.p.x, 0) + 0.05, 0); dust.burst(tt, p, { n: Math.min(260, 70 + im.dv * 50), speed: 1.4 + im.dv * 0.6, up: 0.8 + im.dv * 0.3, size: 1.1, life: 3.2 }); }
  for (let s = 0.4; s < 6.5; s += 0.12) { const c = track.comWorld(s); const gy = terrain.height(c.x, 0); if (c.y - gy < 1.35) dust.burst(T.PHYS0 + s, V(c.x + 0.3, gy + 0.05, 0), { n: 10, speed: 0.6, up: 0.5, size: 0.8, life: 1.8 }); }

  W = { bp, terrain, lights, grass, wind, clouds, trees, poles, track, boulder, lever, fulcrum, fulcrumRest, stone, james, bruno, tomas, viktor, contact, dust, motes, sunDir };
  W.cast = [james, bruno, tomas, viktor];
  W.words = Array.isArray(ctx.words) ? ctx.words : ctx.words.words; W.lv = leverNumbers(ctx); W.BP = blueprintTimes();
  ctx.qaWorld = { terrain, solids: [...solids, boulder.group, ...W.cast.map((c) => c.root)] };
  W.tl = buildTimelines();
  W.director = buildShots(ctx.camera);
  // impact camera shakes synced to the physics
  for (const im of track.impacts(0.9)) W.director.shake(T.PHYS0 + im.t, clamp(0.03 + im.dv * 0.025, 0, 0.12), 0.7);
  W.director.shake(T.PHYS0 + 0.25, 0.05, 0.5);
  W.director.shake(W.BP.stamp, 0.035, 0.35, 14);                           // the stamp lands
}

// ---------------- helpers ----------------
const norm = (w) => w.toLowerCase().replace(/[^a-z']/g, '');
function wt(word, after = 0) { const w = W.words.find((x) => norm(x.w) === word && x.s >= after - 0.05); return w ? w.s : after; }
function leverNumbers(ctx) {
  // the real lever, from mechanics.json: pivot = top of the fulcrum stone, tip under the boulder
  const m = ctx.mechanics, piv = [m.fulcrum.x, m.fulcrum.h], tip = m.lever.tip;
  const load = Math.hypot(tip[0] - piv[0], tip[1] - piv[1]), eff = m.lever.length - load;
  const F = m.hand.effort_N / 9.81;
  return { load, eff, ratio: eff / load, F, out: F * eff / load, mass: ctx.physics.boulder.mass };
}
function leverPose(tSim) {
  const s = W.track.sample('lever', tSim), L = W.track.ph.lever.length;
  const dir = V(Math.cos(s.a), Math.sin(s.a), 0);
  const c = V(s.x, s.y, 0);
  return { s, c, dir, leftEnd: c.clone().addScaledVector(dir, -L / 2), grip: c.clone().addScaledVector(dir, -L / 2 + 0.24) };
}
const simT = (t) => clamp(t - T.PHYS0, 0, W.track.ph.duration - 0.001);
const comAt = (t) => W.track.comWorld(simT(t));

// The pipe's transform for every phase: carried -> dropped -> slid into place -> physics.
function pipeTransform(t, js) {
  const rest = leverPose(0);
  const restQ = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rest.s.a);
  const ground = { c: V(-2.35, 0.05, -1.05), q: new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.12) };
  if (t < T.L5 + 1.1) {        // carried on James's right shoulder
    const sh = W.james.j.upperArmR.getWorldPosition(V());
    const hq = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), W.james.root.rotation.y);
    const fwd = V(0, 0, 1).applyQuaternion(hq);
    const dirW = fwd.clone().multiplyScalar(0.96).add(V(0, -0.27, 0)).normalize();       // tip forward, tail up behind
    const c = sh.clone().add(V(0, 0.07, 0)).addScaledVector(dirW, 0.45);
    const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), dirW);
    if (t > T.L5 + 0.4) { const u = ease((t - T.L5 - 0.4) / 0.7); return { c: c.lerp(ground.c, u), q: q.slerp(ground.q, u) }; }
    return { c, q };
  }
  const tLift = T.L7 + 0.55, tSlide0 = T.L7 + 1.05, tSlide1 = T.L8 - 0.05;
  if (t < tLift) return ground;
  const back = 1.25;          // slide distance along its own axis
  const pre = { c: rest.c.clone().addScaledVector(rest.dir, -back), q: restQ };
  if (t < tSlide0) { const u = easeInOut((t - tLift) / (tSlide0 - tLift)); return { c: ground.c.clone().lerp(pre.c, u), q: ground.q.clone().slerp(restQ, u) }; }
  if (t < tSlide1) { const u = easeInOut((t - tSlide0) / (tSlide1 - tSlide0)); return { c: pre.c.clone().lerp(rest.c, u), q: restQ }; }
  const lp = leverPose(simT(t));
  return { c: lp.c, q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), lp.s.a) };
}

// ---------------- character timelines ----------------
function buildTimelines() {
  const terr = W.terrain;
  const ground = (x, z) => V(x, terr.height(x, z), z);
  const boulderC = () => V(0.4, 1.1, 0);
  // the three strong men: pushing positions from real contact points
  const men = [
    { ch: W.bruno, z: 0.05, step: V(-2.6, 0, 1.75), fall: true },
    { ch: W.tomas, z: 0.9, step: V(-1.75, 0, 2.45) },
    { ch: W.viktor, z: -0.85, step: V(-0.85, 0, 2.95) },
  ];
  const tl = new Map();
  for (const [i, m] of men.entries()) {
    const k = m.ch.k;
    const cHi = W.contact(m.z + 0.2, 1.28 * k), cLo = W.contact(m.z - 0.2, 1.12 * k);
    const pushRoot = ground(Math.min(cHi.x, cLo.x) - 0.74 * k, m.z);
    const idleRoot = ground(pushRoot.x - 0.5, m.z + (i - 1) * 0.15);
    const standRoot = ground(m.step.x, m.step.z);
    const ph = i * 1.3;
    const lookBoulder = { gaze: boulderC() };
    const idle = (o = {}) => (t) => ({ pos: idleRoot, heading: H90 + (i - 1) * 0.25, pose: standPose({ armLx: 0.25, armLz: 0.55, armRx: 0.25, armRz: 0.55, elbL: -1.6, elbR: -1.6, nod: 0.05, look: Math.sin(t * 0.6 + ph) * 0.25 }), face: { gaze: boulderC().add(V(0, 0.2, Math.sin(t * 0.5 + ph))), brow: -0.3, smile: -0.1 }, ...o });
    const push = (t, a) => {
      const strain = smoothstep(0, 2.5, a), throb = Math.sin(t * 9 + ph) * 0.5 + 0.5, heave = Math.sin(t * 2.2 + ph) * strain;
      const root = pushRoot.clone().add(V(-0.02 * heave, 0, 0));
      return { pos: root, heading: H90, hipDrop: 0.2 + 0.04 * heave, pose: { spine: [0.62 + 0.05 * heave, 0, 0], chest: [0.15, 0, 0], neck: [-0.55, 0, 0], head: [-0.2, 0, 0.04 * throb] },
        hands: { L: { p: cHi.clone().add(V(-0.04, 0, 0)), bend: V(-0.3, -1, 0.5).normalize(), grip: 0.05 }, R: { p: cLo.clone().add(V(-0.04, 0, 0)), bend: V(-0.3, -1, -0.5).normalize(), grip: 0.05 } },
        feet: { L: { p: ground(root.x - 0.12, m.z + 0.16), heading: H90 }, R: { p: ground(root.x - 0.55, m.z - 0.16), heading: H90, pitch: 0.35 } },
        face: { squint: 0.75 * strain, brow: -0.9, open: 0.2 + 0.15 * throb, smile: -0.6, wide: 0.9, flush: strain * (0.6 + 0.3 * throb), gaze: null } };
    };
    const winded = (t, a) => ({ pos: lerpV(pushRoot, idleRoot, ease(a / 0.6)), heading: H90, hipDrop: 0.22, pose: { spine: [0.75, 0, 0], neck: [-0.55, 0, 0], head: [Math.sin(t * 6) * 0.04, 0, 0] },
      hands: { L: { p: ground(idleRoot.x + 0.33, m.z + 0.14).add(V(0, 0.5 * k, 0)), bend: V(1, 0, 1).normalize() }, R: { p: ground(idleRoot.x + 0.33, m.z - 0.14).add(V(0, 0.5 * k, 0)), bend: V(1, 0, -1).normalize() } },
      feet: null, face: { open: 0.45 + Math.sin(t * 7) * 0.15, smile: -0.3, brow: 0.2, browWorry: 0.6, flush: 0.7 * (1 - a / 3), gaze: null } });
    const walkTo = (t0, t1, from, to, face = {}) => { const path = new Path([[from.x, from.z], [to.x, to.z]]); return (t) => walkingState(m.ch, path, t, t0, t1, terr, { face }); };
    const watchJames = (extraFace = {}) => (t) => {
      const jh = W.james.j.head.getWorldPosition(V());
      return { pos: standRoot, heading: headingTo(standRoot, jh) * 0.6 + H90 * 0.4, pose: standPose({ armLx: 0.3, armLz: 0.45, armRx: 0.3, armRz: 0.45, elbL: -1.9, elbR: -1.9, nod: -0.05, look: 0.25, roll: 0.05 * Math.sin(t + ph) }), face: { gaze: jh, smile: 0.5, brow: 0.3, ...extraFace } };
    };
    const laugh = (t, a) => {
      const s = Math.sin(t * 15 + ph), jh = W.james.j.head.getWorldPosition(V());
      return { pos: standRoot, heading: headingTo(standRoot, jh), pose: { spine: [-0.15 + 0.08 * s, 0, 0], chest: [-0.12, 0, 0.05 * s], neck: [-0.3, 0, 0], head: [-0.2 + 0.06 * s, 0, 0],
        upperArmL: [-0.4, 0, 0.5], upperArmR: [-0.3, 0, -0.5], foreArmL: [-1.7, 0, 0], foreArmR: [-1.9, 0, 0] },
        hands: { L: { p: standRoot.clone().add(V(0, 0.98 * k, 0)).add(V(0.12, 0, 0.12)), bend: V(0.3, -0.2, 1).normalize() }, R: { p: standRoot.clone().add(V(0, 1.0 * k, 0)).add(V(0.12, 0, -0.12)), bend: V(0.3, -0.2, -1).normalize() } },
        hipDrop: 0.03 * Math.abs(s), face: { open: 0.75 + 0.2 * s, smile: 0.95, wide: 0.6, squint: 0.65, brow: 0.6, flush: 0.4, gaze: jh } };
    };
    const fallSit = (t, a) => {   // Bruno laughs so hard he falls on his backside (gravity-timed drop + bounce)
      const g = 9.81, drop = 0.78 * k; let y = Math.min(drop, 0.5 * g * a * a); const tHit = Math.sqrt(2 * drop / g);
      if (a > tHit) { const b = a - tHit; y = drop - Math.max(0, 0.06 * Math.sin(Math.min(Math.PI, b * 9)) * Math.exp(-b * 4)); }
      const lean = smoothstep(0, tHit, a) * 0.9, s = Math.sin(t * 14);
      const root = standRoot.clone(); const back = V(-Math.sin(H90 + 0.6), 0, -Math.cos(H90 + 0.6));
      const hip = root.clone().addScaledVector(back, 0.35 * smoothstep(0, tHit, a));
      return { pos: hip, heading: H90 + 0.6, hipDrop: y, pose: { spine: [-0.35 * lean + 0.05 * s, 0, 0], chest: [-0.1, 0, 0], neck: [0.2 * lean, 0, 0], head: [-0.3 + 0.05 * s, 0, 0],
        upperArmL: [0.5, 0, 0.6 * lean], upperArmR: [0.5, 0, -0.6 * lean], foreArmL: [-0.2, 0, 0], foreArmR: [-0.2, 0, 0] },
        feet: { L: { p: ground(hip.x + 0.55 * Math.sin(H90 + 0.6) + 0.1, hip.z + 0.55 * Math.cos(H90 + 0.6) + 0.12), heading: H90 + 0.6, pitch: -0.5 * lean }, R: { p: ground(hip.x + 0.6 * Math.sin(H90 + 0.6) - 0.1, hip.z + 0.6 * Math.cos(H90 + 0.6) - 0.12), heading: H90 + 0.6, pitch: -0.5 * lean } },
        face: { open: 0.85 + 0.12 * s, smile: 0.9, wide: 0.7, squint: 0.7, brow: 0.7, flush: 0.5, gaze: null } };
    };
    const shocked = (t, a) => {
      const c = comAt(t); const look = V(c.x, c.y, c.z);
      const root = m.fall ? standRoot.clone().add(V(0.2, 0, 0.2)) : standRoot;
      const jaw = smoothstep(0, 0.5, a);
      return { pos: root, heading: lerp(headingTo(root, W.james.root.position), headingTo(root, look), smoothstep(0, 0.8, a)), pose: standPose({ armLx: -0.1, armLz: 0.25 + 0.2 * jaw, armRx: -0.1, armRz: 0.25 + 0.2 * jaw, elbL: -0.4, elbR: -0.4, nod: 0.1 * jaw }),
        face: { open: 0.9 * jaw, smile: -0.2 * jaw, wide: 0.1, brow: 1.0 * jaw, wideEyes: jaw, gaze: look } };
    };
    const keys = [
      { t: 0, s: idle() },
      { t: T.L2 + 0.05 + i * 0.12, s: (t) => push(t, t - T.L2 - i * 0.12), blend: 0.45 },
      { t: T.L3 + 0.35 + i * 0.1, s: (t) => winded(t, t - T.L3 - 0.35 - i * 0.1), blend: 0.5 },
      { t: T.L4 - 0.3 + i * 0.15, s: walkTo(T.L4 - 0.3 + i * 0.15, T.L4 + 1.2 + i * 0.25, idleRoot, standRoot, { gaze: V(-0.8, 1.6, -6) }), blend: 0.4 },
      { t: T.L4 + 1.3 + i * 0.25, s: watchJames({ smile: 0.35 }), blend: 0.4 },
      { t: T.L5 + 0.05 + i * 0.08, s: (t) => laugh(t, t - T.L5), blend: 0.3 },
    ];
    if (m.fall) keys.push({ t: T.L5 + 1.35, s: (t) => fallSit(t, t - T.L5 - 1.35), blend: 0.12 }, { t: T.L6 + 1.1, s: watchJames({ smile: 0.6, open: 0.2 }), blend: 0.9 });
    else keys.push({ t: T.L6 + 0.2 + i * 0.2, s: watchJames({ smile: 0.4, brow: -0.1 }), blend: 0.6 });
    keys.push({ t: T.L8 + 0.6, s: watchJames({ smile: 0.15, brow: 0.2 }), blend: 0.6 });
    keys.push({ t: T.PHYS0 + 0.35 + i * 0.12, s: (t) => shocked(t, t - T.PHYS0 - 0.35 - i * 0.12), blend: 0.35 });
    keys.push({ t: T.L12 + 0.4 + i * 0.3, s: (t) => { const st = shocked(t, 5); st.face.open = 0.25; st.face.brow = 0.6; st.face.smile = 0.1 * i; st.pose.neck = [0, 0, 0]; const jh = W.james.j.head.getWorldPosition(V()); st.face.gaze = jh; st.heading = headingTo(st.pos, jh); if (i === 2) { st.hands = { R: { p: st.pos.clone().add(V(-0.05, 1.82 * m.ch.k, 0.05)), bend: V(0, 1, -1).normalize() } }; } return st; }, blend: 0.6 });
    tl.set(m.ch, keys);
  }
  // ----- James -----
  const J = W.james, k = J.k;
  const pathA = new Path([[-0.6, -31.5], [-0.9, -26.0], [-1.1, -21.6]]);
  const pathE = new Path([[-0.7, -10.5], [-0.9, -4.6], [-2.25, -1.95]]);
  const placeSpot = ground(-1.32, -0.42);
  const pipeGroundSpot = ground(-2.45, -1.75);
  const behindLever = ground(-3.78, 0.0);
  const grip = () => leverPose(0).grip;
  const jk = [];
  jk.push({ t: 0, s: (t) => walkingState(J, pathA, t, -0.6, 3.4, W.terrain, { face: { smile: 0.75, open: 0.25, wide: 0.0, brow: 0.5, gaze: V(-1, 2.2, -14) } }) });
  jk.push({ t: 3.6, s: (t) => ({ pos: ground(-1.1, -21.6), heading: 0.2, pose: standPose({}), face: { smile: 0.5 } }) });
  // walks in carrying the pipe (pipe on right shoulder, right hand on it)
  const carry = (t) => {
    const st = walkingState(J, pathE, t, T.L4 - 1.2, T.L5 + 0.25, W.terrain, { face: { smile: 0.55, brow: 0.35, gaze: V(0.4, 1.3, 0) } });
    st.pose.upperArmR = [-0.2, 0, -2.6]; st.pose.foreArmR = [-1.9, 0, 0];
    return st;
  };
  jk.push({ t: T.L4 - 1.2, s: carry, blend: 0.05 });
  // stops, lowers the pipe to the ground (hands follow the pipe)
  jk.push({ t: T.L5 + 0.25, s: (t) => {
    const a = t - T.L5 - 0.25; const bend = smoothstep(0.1, 0.6, a) * (1 - smoothstep(1.0, 1.5, a));
    const pt = pipeTransform(t); const pd = V(1, 0, 0).applyQuaternion(pt.q);
    return { pos: pipeGroundSpot, heading: 0.35, hipDrop: 0.25 * bend, pose: { spine: [0.6 * bend, 0, 0], neck: [-0.2 * bend, 0, 0] },
      hands: bend > 0.05 ? { R: { p: pt.c.clone().addScaledVector(pd, -0.4), bend: V(1, 0, -0.3).normalize(), grip: 0.8 }, L: { p: pt.c.clone().addScaledVector(pd, 0.2), bend: V(1, 0, 0.3).normalize(), grip: 0.8 } } : {},
      face: { smile: 0.2, brow: 0, gaze: pt.c } };
  }, blend: 0.3 });
  // ignores the laughing men, calm; stone comes out of the left pocket
  jk.push({ t: T.L5 + 1.8, s: (t) => ({ pos: pipeGroundSpot, heading: H90 * 0.6, pose: standPose({ armLx: 0.1, elbL: -1.5, nod: 0.1, look: -0.15 }),
    hands: { L: { p: pipeGroundSpot.clone().add(V(0.32, 1.0 * k, 0.12)), bend: V(0, -1, 0.5).normalize(), grip: 0.85 } }, face: { smile: 0.25, brow: -0.1, squint: 0.2, gaze: V(0.2, 0.3, 0) } }), blend: 0.6 });
  const toPlace = new Path([[pipeGroundSpot.x, pipeGroundSpot.z], [placeSpot.x, placeSpot.z]]);
  jk.push({ t: T.L6 + 0.15, s: (t) => { const st = walkingState(J, toPlace, t, T.L6 + 0.15, T.L6 + 1.25, W.terrain, { face: { smile: 0.2, gaze: V(-0.6, 0.2, 0) } }); st.hands = { L: { p: V(), bend: V(0, -1, 0.5) } }; st.hands.L.p = J.j.chest.getWorldPosition(V()).add(V(0.15, -0.25, 0.25)); st.hands.L.grip = 0.85; return st; }, blend: 0.3 });
  // crouch and place the stone exactly where the fulcrum sits
  jk.push({ t: T.L6 + 1.3, s: (t) => {
    const a = t - T.L6 - 1.3; const down = smoothstep(0, 0.7, a) * (1 - smoothstep(2.0, 2.6, a)); const reach = smoothstep(0.4, 1.3, a) * (1 - smoothstep(1.8, 2.4, a));
    const stoneP = W.fulcrumRest.clone().add(V(0, 0.13, 0));
    const handP = lerpV(placeSpot.clone().add(V(0.35, 0.55, 0.1)), stoneP.clone().add(V(-0.02, 0.1, 0)), reach);
    return { pos: placeSpot, heading: H90 + 0.55, hipDrop: 0.46 * down, pose: { spine: [0.5 * down, 0, 0], chest: [0.1 * down, 0, 0], neck: [0.1 * down, 0, 0] },
      feet: { L: { p: ground(placeSpot.x + 0.15, placeSpot.z + 0.18), heading: H90 + 0.55 }, R: { p: ground(placeSpot.x - 0.15, placeSpot.z - 0.18), heading: H90 + 0.55, pitch: 0.35 * down } },
      hands: { L: { p: handP, bend: V(0, 0.2, 1).normalize(), grip: a < 1.35 ? 0.85 : 0.25 }, R: { p: placeSpot.clone().add(V(0.25, 0.48 - 0.1 * down, -0.2)), bend: V(0.5, 0, -1).normalize(), grip: 0.2 } },
      face: { smile: 0.15, brow: -0.2, squint: 0.15, gaze: stoneP } };
  }, blend: 0.35 });
  // back to the pipe, pick it up, slide it under the rock over the stone
  const toPipe = new Path([[placeSpot.x, placeSpot.z], [-2.15, -1.25], [behindLever.x + 0.2, -0.05]]);
  jk.push({ t: T.L7 - 0.2, s: (t) => walkingState(J, toPipe, t, T.L7 - 0.2, T.L7 + 0.55, W.terrain, { face: { smile: 0.3, gaze: V(-2.3, 0.1, -1.0) }, gait: { stride: 0.55 } }), blend: 0.3 });
  const holdPipe = (t) => {
    const pt = pipeTransform(t); const pd = V(1, 0, 0).applyQuaternion(pt.q); const L = W.track.ph.lever.length;
    const end = pt.c.clone().addScaledVector(pd, -L / 2);
    const hR = end.clone().addScaledVector(pd, 0.18), hL = end.clone().addScaledVector(pd, 0.55);
    const root = ground(end.x - 0.38, end.z - 0.05 + 0.02);
    const low = clamp(1 - (hL.y - 0.2) / 1.2);
    return { pos: root, heading: H90, hipDrop: 0.3 * low, pose: { spine: [0.35 * low + 0.05, 0, 0], neck: [-0.15, 0, 0] },
      feet: { L: { p: ground(root.x + 0.12, 0.16), heading: H90 }, R: { p: ground(root.x - 0.22, -0.14), heading: H90 } },
      hands: { R: { p: hR.add(V(0, 0.03, -0.045)), bend: V(-0.3, -1, -0.6).normalize(), grip: 0.9 }, L: { p: hL.add(V(0, 0.03, 0.045)), bend: V(-0.3, -1, 0.6).normalize(), grip: 0.9 } },
      face: { smile: 0.1, brow: -0.3, squint: 0.3, open: 0.05, gaze: V(-0.3, 0.2, 0) } };
  };
  jk.push({ t: T.L7 + 0.55, s: holdPipe, blend: 0.4 });
  // takes the far end, sets his grip, then throws all his weight down (body follows the simulated lever)
  const press = (t) => {
    const lp = leverPose(simT(t)); const gp = lp.grip; const pre = t < T.PHYS0;
    const a = t - T.L8; const settle = smoothstep(0, 0.6, a);
    const drop = clamp((leverPose(0).grip.y - gp.y) / 1.55);        // 0 at rest .. 1 lever down
    const hop = pre ? smoothstep(T.PHYS0 - 0.45, T.PHYS0 - 0.1, t) * 0.05 : 0;
    const root = ground(gp.x - 0.5 + 0.25 * drop, 0);
    const strain = smoothstep(T.L8 + 0.6, T.PHYS0, t) * (1 - smoothstep(T.PHYS0 + 1.2, T.PHYS0 + 2.2, t));
    return { pos: root, heading: H90, hipDrop: -hop + 0.62 * Math.pow(drop, 1.2), pose: { spine: [0.15 + 0.55 * drop, 0, 0], chest: [0.1 * drop, 0, 0], neck: [-0.25 - 0.2 * drop, 0, 0] },
      feet: { L: { p: ground(root.x + 0.05, 0.17), heading: H90 + 0.1 }, R: { p: ground(root.x - 0.32, -0.15), heading: H90 - 0.1, pitch: 0.3 * drop } },
      hands: { R: { p: gp.clone().add(V(0, 0.05, -0.055)), bend: V(-0.4, 0.4, -1).normalize(), grip: 0.95 }, L: { p: gp.clone().add(V(0.0, 0.05, 0.055)), bend: V(-0.4, 0.4, 1).normalize(), grip: 0.95 } },
      face: { squint: 0.7 * strain, brow: -0.8 * strain, open: 0.15 + 0.25 * strain, smile: -0.5 * strain, wide: 0.8 * strain, flush: 0.55 * strain, gaze: pre ? V(0.4, 1.0, 0) : comAt(t) } };
  };
  jk.push({ t: T.L8 - 0.05, s: press, blend: 0.4 });
  // gets up, watches the boulder go, then turns to the men and dusts his hands
  const upSpot = ground(-3.55, -0.75);
  jk.push({ t: T.PHYS0 + 2.4, s: (t) => { const c = comAt(t); return { pos: upSpot, heading: headingTo(upSpot, c), pose: standPose({ nod: 0.05 }), face: { smile: 0.35, brow: 0.5, gaze: c, open: 0.1 } }; }, blend: 0.9 });
  jk.push({ t: T.L12 - 0.2, s: (t) => {
    const mh = W.tomas.j.head.getWorldPosition(V()); const a = t - T.L12 + 0.2; const clap = Math.sin(a * 16) * (1 - smoothstep(1.4, 1.8, a));
    const hp = upSpot.clone().add(V(0, 1.12 * k, 0)); const f = V(Math.sin(headingTo(upSpot, mh)), 0, Math.cos(headingTo(upSpot, mh)));
    return { pos: upSpot, heading: headingTo(upSpot, mh), pose: standPose({ tilt: -0.05, nod: -0.08 }),
      hands: (() => { const lf = V(f.z, 0, -f.x); const hip = upSpot.clone().add(V(0, 0.98 * k, 0)); return { L: { p: hip.clone().addScaledVector(lf, 0.2).addScaledVector(f, -0.02), bend: lf.clone().addScaledVector(f, -0.6).normalize(), grip: 0.6 }, R: { p: hip.clone().addScaledVector(lf, -0.2).addScaledVector(f, -0.02), bend: lf.clone().negate().addScaledVector(f, -0.6).normalize(), grip: 0.6 } }; })(),
      face: { smile: 0.85, brow: 0.55, squint: 0.25, gaze: mh } };
  }, blend: 0.5 });
  tl.set(J, jk);
  return tl;
}

// ---------------- camera ----------------
function buildShots(camera) {
  const jHead = () => W.james.j.head.getWorldPosition(V());
  const jRoot = () => W.james.root.position.clone();
  const S = [
    // A: tracking James through the village, dolly back ahead of him
    { t0: 0, t1: T.L0 + 1.25, fn: (k) => ({ pos: V(lerp(4.5, 3.8, k), lerp(21, 19.5, k), lerp(-47, -45.5, k)), look: V(-0.6, 0, lerp(-21, -22, k)), fov: 40, handheld: 0, tilt: 1 }) },   // Lemo-Opuscar tilt-shift: the village as a miniature
    { t0: T.L0 + 1.25, t1: T.L1, fn: (k, t) => { const r = jRoot(); return { pos: r.clone().add(V(0.9 - k * 0.3, 1.5, 3.1)), look: jHead().add(V(0, -0.2, 0)), fov: 38 }; } },
    // B: orbit-crane reveal of the boulder on the road
    { t0: T.L1, t1: T.L2, fn: (k) => ({ pos: orbit(V(0.4, 0, 0), lerp(11.5, 8.0, k), lerp(-2.95, -3.85, k), lerp(1.1, 3.4, k)), look: V(lerp(0.0, -0.6, k), lerp(1.4, 1.1, k), 0), fov: 42 }) },
    // C: the strong men push: wide side, pushing in to strained faces
    { t0: T.L2, t1: T.L3, fn: (k) => ({ pos: V(lerp(-0.6, -0.35, k), lerp(1.5, 1.65, k), lerp(6.4, 3.1, k)), look: V(lerp(-0.8, -1.1, k), lerp(1.2, 1.55, k), 0.0), fov: lerp(40, 34, k) }) },
    // D: ground-level macro: it doesn't budge
    { t0: T.L3, t1: T.L4, fn: (k) => ({ pos: V(lerp(-1.0, -0.6, k), 0.28, lerp(-2.6, -2.35, k)), look: V(0.0, 0.35, 0.2), fov: 32, handheld: 0.15 }) },
    // E: James walks up with the pipe (low angle, dolly back)
    { t0: T.L4, t1: T.L5, fn: (k) => { const r = jRoot(); return { pos: V(r.x + 1.0, 0.75, Math.min(r.z + 3.6 - k * 0.4, -2.6)), look: jHead().add(V(0, -0.35, 0)), fov: 40 }; } },   // never closer than the boulder's near face
    // F: the men laugh; Bruno falls over
    { t0: T.L5, t1: T.L6, fn: (k) => ({ pos: V(lerp(-6.6, -6.2, k), 1.55, lerp(-1.6, -1.2, k)), look: V(-1.7, lerp(1.25, 0.95, k), 2.1), fov: 44 }) },
    // G: James places the stone (low, pushing in)
    { t0: T.L6, t1: T.L7, fn: (k) => ({ pos: V(lerp(1.7, 1.0, k), lerp(1.15, 0.75, k), lerp(-3.4, -2.6, k)), look: V(lerp(-1.4, -0.75, k), lerp(0.85, 0.25, k), lerp(-0.4, -0.05, k)), fov: 40 }) },
    // H: profile — the whole lever geometry: rock, stone, pipe sliding in
    { t0: T.L7, t1: T.L8, fn: (k) => ({ pos: V(lerp(-2.6, -2.0, k), 1.3, -7.4), look: V(lerp(-2.2, -1.7, k), 0.8, 0), fov: 47 }) },
    // I: behind James, low: he takes the end and throws his weight down
    { t0: T.L8, t1: T.PHYS0 + 0.85, fn: (k) => ({ pos: V(lerp(-6.8, -6.2, k), lerp(1.5, 1.3, k), lerp(-3.4, -3.0, k)), look: V(lerp(-3.0, -2.6, k), lerp(1.15, 0.9, k), 0.0), fov: lerp(44, 40, k) }) },
    // J: wide profile tracking the boulder as it tips and rolls
    { t0: T.PHYS0 + 0.85, t1: T.L10, fn: (k, t) => { const c = comAt(t); return { pos: V(c.x - 1.5, 1.6, -9.5), look: V(c.x + 0.5, Math.max(0.6, c.y), 0), fov: 42 }; } },
    // K: chase cam down the slope into the ditch
    { t0: T.L10, t1: T.L11, fn: (k, t) => { const c = comAt(t); return { pos: V(c.x - 5.5, c.y + 2.6, -4.2), look: V(c.x + 1.5, c.y - 0.2, 0), fov: 44 }; } },
    // L: the men, jaws on the floor
    { t0: T.L11, t1: T.L12, fn: (k) => ({ pos: V(lerp(2.3, 1.8, k), 1.78, lerp(1.0, 1.3, k)), look: V(-1.5, 1.62, 2.45), fov: 40 }) },
    // M: orbit James, smug, lever and stone in frame
    { t0: T.L12, t1: T.L13, fn: (k) => { const r = jRoot(); return { pos: orbit(r, 3.3, lerp(-0.4, 0.6, k) - 1.2, 1.55), look: jHead().add(V(0, -0.25, 0)), fov: 38 }; } },
    // N: crane up and back: road cleared, boulder in the ditch, the valley
    // BP1-BP4: the blueprint sheet (Lemo-Opuscar Blueprint as an in-world device), top-down like an eye reading a drawing
    { t0: T.L13, t1: T.L14, fn: (k) => topDown(600, lerp(1000, 760, k), lerp(6.4, 4.3, k)) },
    { t0: T.L14, t1: T.L15, fn: (k) => topDown(lerp(470, 560, k), lerp(740, 700, k), 4.6), ease: 'linear' },          // track along the path of force
    { t0: T.L15, t1: W.BP.stamp - 0.12, fn: (k) => topDown(lerp(520, 540, k), lerp(760, 720, k), lerp(4.6, 4.3, k)) },
    { t0: W.BP.stamp - 0.12, t1: T.L16, fn: (k) => topDown(855, 1820, lerp(1.75, 1.95, k)) },                           // cut on the downbeat to the verdict
    // N: crane up off the sheet: the road cleared, the boulder in the ditch, the valley
    { t0: T.L16, t1: T.END, fn: (k) => { const c = W.bp.toWorld(600, 900); return { pos: lerpV(c.clone().add(V(0, 3.2, -0.6)), V(-6.5, 8.5, -16), k), look: lerpV(c, V(7, -0.5, -1), k), fov: lerp(42, 50, k) }; } },
  ];
  return new Director(camera, S);
}
function topDown(u, v, h) {
  const P = W.bp.toWorld(u, v);
  return { pos: P.clone().add(V(0, h, -0.12 * h)), look: P, fov: 40, handheld: 0.08 };
}

// ---------------- per frame ----------------
export function frame(t, ctx) {
  const ts = simT(t);
  // boulder (+ the men's futile push: tiny elastic rocking about the downhill edge)
  const b = W.track.sample('boulder', ts);
  poseBody(W.boulder.group, b, 0);
  if (t > T.L2 && t < T.L4) {
    const a = t - T.L2 - 0.2; const rock = a > 0 ? -0.0045 * Math.sin(a * 5.2) * Math.min(1, a) * Math.exp(-Math.max(0, t - T.L3) * 2) * (0.6 + 0.4 * Math.sin(a * 1.7)) : 0;
    const piv = V(1.55, 0.0, 0);   // rocks about its downhill contact edge
    W.boulder.group.position.sub(piv).applyAxisAngle(V(0, 0, 1), rock).add(piv); W.boulder.group.rotation.z += rock;
  }
  // characters (James first: the pipe and the men's gaze depend on him)
  const tq = t < T.L0 + 1.25 ? Math.floor(t * 8) / 8 : t;      // tilt-shift: people move in stepped time
  for (const ch of W.cast) {
    const st = sampleTimeline(W.tl.get(ch), tq);
    applyState(ch, st, W.terrain, tq);
    ch.root.updateMatrixWorld(true);
  }
  // pipe / lever
  const pt = pipeTransform(t);
  W.lever.position.copy(pt.c); W.lever.quaternion.copy(pt.q); W.lever.visible = t > T.L4 - 1.25;
  // fulcrum stone: in James's hand until placed, then on the ground
  const placedAt = T.L6 + 2.65;
  W.fulcrum.visible = t >= placedAt; W.stone.visible = t < placedAt && t > T.L5 + 1.8;
  W.fulcrum.position.copy(W.fulcrumRest);
  if (W.stone.visible) { const h = W.james.j.handL.getWorldPosition(V()); const d = W.james.j.handL.localToWorld(V(0, -0.09, 0.03)); W.stone.position.copy(d).add(V(0, -0.1, 0)); W.stone.scale.setScalar(0.85); }
  // world animation
  W.wind.set(t); W.clouds.update(t); W.poles.update(t); W.motes.update(t);
  const { look, r: shotR } = W.director.apply(t);
  ctx.post = { tilt: shotR.tilt ?? 0, sat: shotR.tilt ? 1.22 : 1, band: 0.5 };
  if (shotR.tilt) { ctx.camera.updateMatrixWorld(); const p = W.james.j.head.getWorldPosition(V()).project(ctx.camera); ctx.post.band = clamp(p.y * 0.5 + 0.5, 0.2, 0.8); }
  W.trees.update(t, ctx.camera);
  W.lights.follow(V(look.x * 0.6, 0, look.z * 0.6));
  W.dust.update(t, ctx.H * (ctx.renderer.getPixelRatio()));
  drawBlueprint(t);
}

// ---------------- the blueprint explainer (Lemo-Opuscar Blueprint: drafting order, live annotations, verdict) ----------------
function blueprintTimes() {
  const a = T.L13, b = T.L14, c = T.L15;
  return { a, stone: wt('stone', a), fulcrum: wt('fulcrum', a), pipe: wt('pipe', a), pivots: wt('pivots', a),
    end: wt('end', b), six: wt('six', b), under: wt('under', b), rock: wt('rock', b),
    push: wt('push', c), hit: wt('hit', c), harder: wt('harder', c), stamp: wt('harder', c) + 0.25 };
}
// the drawing (canvas px, 160 px = 1 m; ground line y 1010)
const BPK = 160, GY = 1010, PIV = [600, GY - 0.26 * BPK];
function drawBlueprint(t) {
  const bp = W.bp, B = W.BP, L = W.lv;
  if (t < B.a - 0.05) { bp.commit(0); return; }
  const P = (t0, d) => clamp((t - t0) / d);
  bp.begin();
  const unroll = ease(P(B.a, 0.9));
  // border + header (drafting order: frame, centre lines, outlines, detail, hatching, dimensions, balloons, labels)
  bp.line([[40, 40], [1160, 40], [1160, 1960], [40, 1960], [40, 40]], P(B.a + 0.3, 0.8), 3.2);
  bp.line([[54, 54], [1146, 54], [1146, 1946], [54, 1946], [54, 54]], P(B.a + 0.45, 0.8), 1.2);
  bp.text('THE BOULDER PROBLEM', 600, 150, P(B.a + 0.5, 1.0), { size: 92, align: 'center' });
  bp.text('FIG. 1  —  CLEARING THE ROAD WITH A LEVER', 600, 210, P(B.a + 1.0, 0.9), { size: 36, align: 'center' });
  // ground line + soil hatching
  bp.line([[80, GY], [1120, GY]], P(B.a + 0.8, 0.5), 3.2);
  bp.hatch(80, GY + 2, 1120, GY + 46, P(B.a + 1.1, 0.7), 14);
  // live state of the press (L15): pipe rotates about the pivot, the boulder tips up about its far contact
  const press = ease(P(B.push - 0.1, 0.9)), ang = -0.2 * press;
  const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
  const dir = [-0.912, -0.41], loadPx = L.load * BPK, effPx = L.eff * BPK;
  const d = rot(dir, ang), tip = [PIV[0] - d[0] * loadPx, PIV[1] - d[1] * loadPx], end = [PIV[0] + d[0] * effPx, PIV[1] + d[1] * effPx];
  const rise = (PIV[1] + 0.41 * loadPx) - tip[1];
  // boulder (1): outline then crack detail, tipping about its downhill contact
  const R = 1.15 * BPK, bc0 = [PIV[0] + 1.05 * BPK, GY - R], tilt = -rise / (2 * R);
  const piv2 = [bc0[0] + R * 0.55, GY];
  const bcR = rot([bc0[0] - piv2[0], bc0[1] - piv2[1]], tilt); const bc = [piv2[0] + bcR[0], piv2[1] + bcR[1]];
  bp.arc(bc[0], bc[1], R, P(B.a + 1.0, 0.8), 5.0, -Math.PI / 2 + tilt);
  bp.line([[bc[0] - 60, bc[1] - 90], [bc[0] - 20, bc[1] - 30], [bc[0] - 40, bc[1] + 40]], P(B.a + 1.7, 0.4), 2.0);
  bp.line([[bc[0] + 50, bc[1] - 120], [bc[0] + 80, bc[1] - 60]], P(B.a + 1.8, 0.3), 2.0);
  bp.text('11 t', bc[0] + 10, bc[1] + 20, P(B.a + 2.0, 0.4), { size: 64, align: 'center' });
  // the stone = fulcrum (2)
  const sp = P(B.stone - 0.1, 0.5);
  bp.line([[PIV[0] - 36, GY], [PIV[0] - 26, PIV[1] + 14], [PIV[0] - 8, PIV[1]], [PIV[0] + 12, PIV[1] + 2], [PIV[0] + 30, PIV[1] + 18], [PIV[0] + 38, GY]], sp, 4.0);
  bp.balloon(2, 330, 1130, [PIV[0] - 10, GY + 8], 'FULCRUM', P(B.fulcrum - 0.05, 0.9));
  // the pipe: two parallel outline strokes + centre line
  const n = [-d[1], d[0]], th = 0.035 * BPK, pp = P(B.pipe - 0.25, 0.7);
  bp.line([[tip[0] + n[0] * th, tip[1] + n[1] * th], [end[0] + n[0] * th, end[1] + n[1] * th]], pp, 3.2);
  bp.line([[tip[0] - n[0] * th, tip[1] - n[1] * th], [end[0] - n[0] * th, end[1] - n[1] * th]], pp, 3.2);
  bp.line([tip, end], pp, 1.0, [26, 8, 4, 8]);
  // pivot mark
  if (t > B.pivots - 0.1) { bp.arc(PIV[0], PIV[1], 13, P(B.pivots - 0.1, 0.4), 2.2); bp.line([[PIV[0] - 26, PIV[1]], [PIV[0] + 26, PIV[1]]], P(B.pivots, 0.3), 1.0); bp.line([[PIV[0], PIV[1] - 26], [PIV[0], PIV[1] + 26]], P(B.pivots, 0.3), 1.0); }
  // James as a stick figure on the far end (B1 stick drawing in white ink)
  const jp = P(B.pipe + 0.25, 0.9), lean = press;
  const hand = end, neck = [end[0] - 40 - 10 * lean, end[1] - 22 + 26 * lean], hip = [neck[0] - 20 - 18 * lean, neck[1] + 120 - 10 * lean];
  bp.line([hip, neck], jp, 3.2); bp.arc(neck[0] - 6, neck[1] - 34, 30, jp, 3.2);
  bp.line([neck, [(neck[0] + hand[0]) / 2 + 6, (neck[1] + hand[1]) / 2 + 22], hand], jp, 2.6);
  bp.line([[neck[0] + 4, neck[1] + 10], [(neck[0] + hand[0]) / 2 + 2, (neck[1] + hand[1]) / 2 + 34], [hand[0] - 4, hand[1] + 4]], jp, 2.6);
  bp.line([hip, [hip[0] - 28, hip[1] + 70], [hip[0] - 50, GY]], jp, 2.8); bp.line([hip, [hip[0] + 14, hip[1] + 74], [hip[0] + 6, GY]], jp, 2.8);
  bp.balloon(3, 290, 560, [neck[0] - 6, neck[1] - 70], 'EFFORT', P(B.end - 0.1, 0.9));
  bp.balloon(1, 860, 470, [bc[0] + R * 0.5, bc[1] - R * 0.82], 'LOAD', P(B.rock - 0.1, 0.9));
  // live dimensions: the arms measure themselves and count up
  const q1 = P(B.end, 1.2), q2 = P(B.under - 0.1, 0.9);
  bp.dim(end, PIV, -70, `${(L.eff * ease(clamp(q1 * 1.4 - 0.3))).toFixed(2)} m`, q1, 40);
  bp.dim(PIV, tip, -70, `${(L.load * ease(clamp(q2 * 1.4 - 0.3))).toFixed(2)} m`, q2, 34);
  bp.text(`${L.eff.toFixed(2)} ÷ ${L.load.toFixed(2)} ≈ ×${Math.round(L.ratio)}`, 600, 330, P(B.six, 1.0), { size: 70, align: 'center' });
  // forces: the push, and the same push six times bigger under the rock
  const fp = P(B.push - 0.05, 0.6), F0 = 70;
  bp.arrow([end[0], end[1] - 30 - F0], [end[0], end[1] - 30], fp, 4, 20);
  bp.text(`F ≈ ${Math.round(L.F / 10) * 10} kgf`, end[0] + 22, end[1] - 70, P(B.push + 0.3, 0.6), { size: 36 });
  const gp = ease(P(B.hit - 0.1, 1.1));
  bp.arrow([tip[0], tip[1] + 8], [tip[0], tip[1] + 8 - F0 * L.ratio * gp], gp > 0 ? 1 : 0, 5, 26);
  bp.text(`×${Math.round(L.ratio)} F ≈ ${(Math.round(L.out / 100) * 100).toLocaleString('en-US')} kgf`, tip[0] + 24, tip[1] - F0 * L.ratio + 40, P(B.hit + 0.6, 0.7), { size: 40 });
  // general notes (the voiceover, lettered into the sheet)
  bp.text('GENERAL NOTES', 90, 1250, P(B.pivots - 0.3, 0.6), { size: 44 });
  bp.line([[90, 1262], [420, 1262]], P(B.pivots, 0.4), 1.4);
  bp.text('1.  THE LITTLE STONE IS THE FULCRUM: THE PIVOT.', 90, 1320, P(B.pivots + 0.1, 1.3), { size: 36 });
  bp.text(`2.  LONG END ${L.eff.toFixed(2)} m  ÷  SHORT END ${L.load.toFixed(2)} m  ≈  ${Math.round(L.ratio)}.`, 90, 1385, P(B.rock + 0.2, 1.4), { size: 36 });
  bp.text(`3.  EVERY PUSH COUNTS ${Math.round(L.ratio)} TIMES UNDER THE ROCK.`, 90, 1450, P(B.hit + 0.4, 1.3), { size: 36 });
  // title block: the status field is the verdict
  const tb = P(B.a + 1.4, 1.2);
  bp.line([[560, 1700], [1146, 1700]], tb, 3.0); bp.line([[560, 1700], [560, 1946]], tb, 3.0);
  for (const [i, y] of [1760, 1820, 1880].entries()) bp.line([[560, y], [1146, y]], P(B.a + 1.6 + i * 0.15, 0.6), 1.2);
  const fld = (k, v, y, d0) => { bp.text(k, 578, y, P(B.a + d0, 0.5), { size: 22, font: 'BPTech', weight: 700 }); bp.text(v, 760, y, P(B.a + d0 + 0.2, 0.7), { size: 38 }); };
  fld('PROJECT', 'CLEAR THE ROAD', 1743, 1.8); fld('DRAWN BY', 'JAMES ("THE IDIOT")', 1803, 2.0);
  fld('LOAD', `${(L.mass / 1000).toFixed(0)} t GRANITE`, 1863, 2.2); fld('STATUS', 'IMPOSSIBLE', 1923, 2.4);
  if (t > B.stamp - 0.05) bp.line([[752, 1912], [960, 1912]], P(B.stamp - 0.05, 0.2), 3.0);
  bp.stamp('MOVED', 870, 1815, -0.16, P(B.stamp, 0.25), 120);
  bp.commit(unroll);
}
