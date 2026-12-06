// Director: the "storytime" camera grammar (measured from reference 3D story Shorts; see
// teardowns/ref-shorts-style/teardown.md). Use it in every new Tall Tale shots.js.
//
//   · every camera setup DRIFTS slowly toward its subject (~6 %/s, capped at 30 %) with a light handheld float
//   · a new key inside a shot is a FAST CAMERA MOVE (0.38 s ease-out cubic): change angle without an edit
//   · PUNCH keys are snap zooms: ~1.3x over 0.2 s ease-out, with white speed lines fading over 0.45 s
//   · frame the speaker in a medium close-up with `single()`; eyeline lands ~1/3 from the top
//   · budget: ~1 camera event per line (cut OR move OR punch), 16–20 events/min; first cut by ~1 s
//
//   import { makeDirector, single, V } from './core/director.js';
//   const D = makeDirector({ E, cam, add, scene: WORLD.scene, people: [boss, asst], act, beforeRender: (t, r) => WORLD.update(t, r.world) });
//   D.shot('S01', 0, 'note', [ single(-0.5, -0.5, 1.62), { ...single(0.45, -0.5, 1.55, { side: -0.3 }), t: Wd('word', 0), punch: [{ t: Wd('x', 0) }] } ]);
//
// act(t) poses the characters for film time t (one function per dialogue line keeps acting continuous across cuts)
// and returns { look, trauma, world } for this frame.
import * as THREE from 'three';
import { clamp, lerp } from './lib.js';
import { shakeOffsets, LOOK_PRESETS } from './engine.js';
import { drawActionLines } from './mg.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const outCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const DIRECTOR = { drift: 0.06, driftCap: 0.3, move: 0.38, punch: 1.3, punchT: 0.2, linesT: 0.45, linesCol: '#FFFFFF', float: 1 };

/** medium close-up of a character standing at (x, z) whose head centre is at height hy (Toon 1.82 m ≈ 1.62, 1.74 m ≈ 1.55).
 *  side moves the camera left/right of the subject; dist 2.8 m at fov 38 keeps hat + chest in a 9:16 frame. */
export const single = (x, z, hy, { dist = 2.8, side = 0.3, up = -0.05, fov = 38, drop = 0.18 } = {}) => ({
  pos: V(x + side, hy + up, z + dist), at: V(x + side * 0.12, hy - drop, z), fov,
});

/** a two-shot that keeps two subjects at xA and xB in frame (portrait-safe) */
export const twoShot = (xA, xB, z, { height = 1.6, look = 1.2, fov = 44, margin = 0.9 } = {}) => {
  const mid = (xA + xB) / 2, half = Math.abs(xB - xA) / 2 + margin;
  const dist = half / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (1080 / 1920));
  return { pos: V(mid, height, z + Math.max(2.6, dist)), at: V(mid, look, z), fov };
};

const drifted = (k, t) => {
  const u = Math.max(0, t - k.t), dir = k.at.clone().sub(k.pos);
  const pos = k.pos.clone().add(dir.multiplyScalar(Math.min(DIRECTOR.driftCap, (k.drift ?? DIRECTOR.drift) * u)));
  const at = k.at.clone();
  if (k.track) k.track(pos, at, t);                       // optional per-frame follow of a moving subject (mutates copies only)
  return { pos, at, fov: k.fov ?? 40 };
};

/** keys: [{ t, pos, at, fov, drift?, move?, punch?: [{ t, amt?, lines? }], track? }] with absolute times, sorted.
 *  Returns { pos, at, fov, lines } for film time t. Pure function of t (renders are deterministic). */
export function camAt(keys, t) {
  let i = keys.length - 1; while (i > 0 && keys[i].t > t) i--;
  const k = keys[i];
  let p = drifted(k, t);
  const mv = k.move ?? DIRECTOR.move;
  if (i > 0 && t - k.t < mv) {                             // fast, front-loaded camera move between setups
    const q = drifted(keys[i - 1], t), e = outCubic((t - k.t) / mv);
    p = { pos: q.pos.lerp(p.pos, e), at: q.at.lerp(p.at, e), fov: lerp(q.fov, p.fov, e) };
  }
  let zoom = 1, lines = 0;
  (k.punch || []).forEach((pt) => {
    if (t < pt.t) return;
    zoom *= 1 + ((pt.amt ?? DIRECTOR.punch) - 1) * outCubic((t - pt.t) / DIRECTOR.punchT);
    if (pt.lines !== false) lines = Math.max(lines, 1 - (t - pt.t) / DIRECTOR.linesT);
  });
  const f = DIRECTOR.float;                                 // handheld float: low frequency, centimetre scale
  p.pos.x += (Math.sin(t * 1.31) * 0.012 + Math.sin(t * 2.7) * 0.004) * f; p.pos.y += Math.sin(t * 1.73 + 1) * 0.009 * f;
  p.at.x += Math.sin(t * 0.97 + 2) * 0.008 * f; p.at.y += Math.sin(t * 1.21) * 0.006 * f;
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(p.fov) / 2) / zoom));
  return { ...p, fov, lines: clamp(lines) };
}

/** Wires the camera grammar to a scene. `add` is the shot list's push; `act(t)` poses everyone and returns
 *  { look, trauma, world }; `beforeRender(t, r)` updates animated sets. */
export function makeDirector({ E, cam, add, scene, people = [], act = () => ({}), beforeRender = () => {} }) {
  const shoot = (rig, r, t) => {
    if (cam.fov !== rig.fov) { cam.fov = rig.fov; cam.updateProjectionMatrix(); }
    cam.position.copy(rig.pos); cam.lookAt(rig.at);
    const sh = shakeOffsets(r.trauma || 0, t);
    if (sh.roll) cam.rotation.z += sh.roll;
    people.forEach((p) => p.face(cam));
    beforeRender(t, r);
    E.render(r.scene || scene, cam, { ...(r.look || LOOK_PRESETS.story), focus: cam.position.distanceTo(rig.at), shakeX: sh.x, shakeY: sh.y, t });
  };
  /** a shot = start time + camera keys (keys without t start at the shot); overlays(t, rig) draws 2D on top */
  const shot = (id, at, note, keys, overlays) => add({ id, at, note, draw(lt, d, t, blit) {
    const r = act(t) || {};
    const rig = camAt(keys.map((k) => ({ ...k, t: k.t ?? at })), t);
    shoot(rig, r, t);
    blit();
    if (rig.lines > 0) drawActionLines(t, rig.lines, DIRECTOR.linesCol);
    if (overlays) overlays(t, rig);
  } });
  return { shot, shoot, camAt };
}
