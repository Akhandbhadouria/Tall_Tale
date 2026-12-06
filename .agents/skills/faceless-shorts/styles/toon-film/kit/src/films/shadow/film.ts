// "The Shadow Thief": the film. Built from the kit's starter (films/starter/film.ts): its machinery is kept as is
// (Shot, join, the camera helpers, frame()'s motion blur and dissolves, the ink pass, the grade); the cast, the word
// table, the shot list and the set's moving parts are this film's.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeSnap, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, CUSTOMER, MOUTH, PODIUM, SHADE_DIR, World } from './world';
import { EnvKind, LAB, LAB_NIGHT, LAB_RUN, Look, skyLight, SQUARE, SQUARE_DUSK, TRIM } from './looks';
import { Shade, ShadeOpts } from './shade';
import words from './words.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const D = 9 / 30; // a dissolve's length: 9 frames (mill round 94: the reference's are 5 to 9)
/** fov is vertical, in degrees. A 9x16 frame is 0.56 as wide as it is tall: line things up in depth, not side by side. */
export interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

// ---------------------------------------------------------------- shots
export interface Shot {
  id: string; // a name you'll recognise in the logs
  a: number; // start and end, seconds: always from W
  b: number;
  dissolve?: boolean; // comes in on a dissolve of D (else a cut): keep them for changes of place
  look: Look;
  cam: (t: number) => Cam;
  act?: (t: number, f: Film) => void; // place the cast (f.put) and move anything that moves
  blur?: number; // motion-blur subframes at quality 1 (default 2, raised on fast moves)
  shutter?: number; // in frames; unset = adaptive (blur only on fast moves)
  shutterMax?: number; // a ceiling on the adaptive shutter: a face stays readable through a fast move
  grade?: (t: number) => Partial<Grade>; // on top of the look's grade
  aperture?: number; // depth of field (0, the default, is off); the focus is where the camera aims
  hand?: number; // the handheld wobble's strength (1 = default, 0 = locked off)
  focus?: (t: number) => number; // a focus distance override, metres
  part?: (t: number) => Shot; // set by join(): the part on screen at t, for its look, action, lens and handheld
  mix?: (t: number) => { A: Shot; B: Shot; k: number } | null; // set by join(): inside the move, both parts and how far along
}

// ---------------------------------------------------------------- joins: two shots as one camera move
// The reference's cut rate is usually far under one cut per line (the worked example's reference 5.5 to 21 a minute;
// a starter film that cuts on every line measured 36). A join turns a cut into a camera move: shot A until `at`, then
// a move of `blend` seconds into shot B, the cast switching to B's places at `at`, inside the move's motion blur.
// What reverse-video's cut detector still counts as a cut (all found by measuring, none visible on stills):
// - a move under about 0.7 s (a 0.3 s whip measured as a hard cut): keep `blend` at 0.7 to 1.4 s;
// - the light switching in one frame inside a smooth move: here the whole look blends inside the move (every light,
//   the cast's tint, the fog, bloom, depth of field and the grade), so give each shot its own look freely;
// - someone vanishing in front of the lens when the cast switch: put the same people in both shots, or keep the
//   path clear of them (`lift` cranes the camera over heads on the way);
// - a camera that turns 100 degrees or more: a slid aim point passes under the lens and the move looks at the floor;
//   `turn` turns the camera on the short arc instead. Only where the aims are far apart: turning every join made
//   more hard cuts, not fewer.
// Check a join on the measured render (scripts/cutspots.py on its work folder, or the detector's cut list), never on
// stills: three rounds of a test film "passed" on stills a few frames apart and the detector still counted the cut.
/** Two shots as one camera move into B, centred on `at` (seconds, from W). */
function join(A: Shot, B: Shot, at: number, blend = 0.9, lift = 0, turn = false): Shot {
  const cam = (t: number): Cam => {
    if (t <= at - blend / 2) return A.cam(t);
    if (t >= at + blend / 2) return B.cam(t);
    const k = easeInOutCubic(remap(t, at - blend / 2, at + blend / 2));
    const ca = A.cam(t);
    const cb = B.cam(t);
    const pos = ca.pos.clone().lerp(cb.pos, k);
    pos.y += lift * Math.sin(Math.PI * k); // a crane over heads on the way
    const da = ca.tgt.clone().sub(ca.pos);
    const db = cb.tgt.clone().sub(cb.pos);
    let tgt = ca.tgt.clone().lerp(cb.tgt, k);
    if (turn && da.angleTo(db) > 1.75) {
      // yaw on the short arc, pitch and aim distance, from the moving camera
      const la = da.length();
      const lb = db.length();
      const ya = Math.atan2(da.x, da.z);
      let dy = Math.atan2(db.x, db.z) - ya;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      const yaw = ya + dy * k;
      const pitch = lerp(Math.asin(da.y / la), Math.asin(db.y / lb), k);
      tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(lerp(la, lb, k)));
    }
    return { pos, tgt, fov: lerp(ca.fov ?? 50, cb.fov ?? 50, k), roll: lerp(ca.roll ?? 0, cb.roll ?? 0, k) };
  };
  const mix = (t: number): { A: Shot; B: Shot; k: number } | null => {
    if (Math.abs(t - at) < blend / 2) return { A, B, k: easeInOutCubic(remap(t, at - blend / 2, at + blend / 2)) };
    const x = t < at ? A : B;
    return x.mix ? x.mix(t) : null;
  };
  // a joined shot can join again: part and mix look inside
  const part = (t: number): Shot => {
    const x = t < at ? A : B;
    return x.part ? x.part(t) : x;
  };
  return { ...A, id: `${A.id} + ${B.id}`, b: B.b, dissolve: A.dissolve, cam, part, mix, blur: Math.max(A.blur ?? 2, B.blur ?? 2, 3) };
}
/** Join the shot whose id starts with `id` to the one after it, in place. */
function joinAt(L: Shot[], id: string, at: number, blend = 0.9, lift = 0, turn = false) {
  const i = L.findIndex((x) => x.id.startsWith(id));
  if (i < 0 || i + 1 >= L.length) throw new Error(`shadow: no shot "${id}" with a shot after it to join`);
  L.splice(i, 2, join(L[i], L[i + 1], at, blend, lift, turn));
}

// ---------------------------------------------------------------- camera helpers. mill also has bez (a curved move),
// keyPath (one camera through many keyframes) and shake (impacts): copy them from films/mill/film.ts as you need them
/** A straight move from p0 to p1 between times a and b. */
function move(t: number, a: number, b: number, p0: THREE.Vector3, p1: THREE.Vector3, ease = easeInOutCubic) {
  return p0.clone().lerp(p1, ease(remap(t, a, b)));
}
/** A slow gimbal drift: a little life in a camera that would otherwise sit still. */
function drift(p: THREE.Vector3, t: number, k = 1) {
  return p.clone().add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}
/** Handheld: a small aim and roll wobble at 2 to 6 Hz, the same angle near or far. renderShot applies it to every
 *  shot at the shot's `hand` (mill: the reference's frame-to-frame jitter is 0.5 to 2.5% of the frame's width). */
function handheld(c: Cam, t: number, k = 1) {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.006 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  c.tgt = c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  c.roll = (c.roll ?? 0) + noise1(t * 1.2, 25) * 0.005 * k;
  return c;
}

// ---------------------------------------------------------------- the word times we cut on
const WORDS = words as Word[];
/** When the nth saying of a word starts (n from 0). It throws if the word isn't there: after a new take, every shot
 *  follows, because each shot's times come from W, never from raw seconds. */
function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`shadow: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
function end(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`shadow: "${w}" (#${n}) is not in words.json`);
  return hit.e;
}
const W = {
  open: 0,
  off: at('off'),
  blame: at('blame'),
  she: at('She'),
  pulled: at('pulled'),
  it: at('It'),
  her: at('Her'),
  peeled: at('peeled'),
  slid: at('slid'),
  jar: at('jar'),
  now: at('Now'),
  ida2: at('Ida', 1),
  shop: at('shop'),
  forr: at('For'),
  coin: at('coin'),
  vacuum: at('vacuum'),
  so: at('so'),
  baker: at('The'),
  mayor: at('The', 1),
  by: at('By'),
  shelves: at('shelves'),
  then: at('Then'),
  every: at('every'),
  empty: at('empty'),
  heres: at("Here's"),
  a: at('A'),
  so2: at('so', 1),
  copying: at('copying'),
  bakerSh: at('The', 2),
  mayorSh: at('The', 3),
  and3: at('And'),
  walked: at('walked'),
  pulled2: at('pulled', 1),
  so3: at('So'),
  scientist: at('scientist'),
  waving: at('waving'),
  end: WORDS[WORDS.length - 1].e + 0.45, // the worked example ends 0.45 s after the last word, no hold
};
export const DURATION = W.end;

/** a gentle snap: the reference's snap zooms (ref 1 0:20.7) are a fast fov change on a steady frame */
function snap(t: number, t0: number, f0: number, f1: number, dur = 0.22) {
  return lerp(f0, f1, easeSnap(remap(t, t0, t0 + dur)));
}

// the cast's marks
const IDA_LEVER = V(2.05, 0, -1.25); // Ida by the lever, her shadow falls left towards the jar
const IDA_HEAD = IDA_LEVER.clone().add(V(0, 1.33, 0));
const IDA_DESK = V(3.3, 0, 2.15); // behind the counter
const FOUNTAIN_SPOT = V(41.2, 0, 1.4);

/** The shot list. */
function shots(): Shot[] {
  const S: Shot[] = [
    // 1. HOOK: a man walks through the sunny square; his shadow stops, turns, and walks off the other way
    {
      id: 'hook: a shadow walks off without him',
      a: W.open, b: W.blame, look: SQUARE, hand: 0.7,
      // round 3: from 2 m up the walking-off shadow was a smudge; from above it reads as a man
      cam: (t) => ({ pos: drift(move(t, 0, W.blame + 0.6, V(40.6, 4.6, 5.2), V(40.1, 3.9, 4.4), easeInOutSine), t), tgt: move(t, 0, W.blame, V(39.1, 0.3, 0.3), V(39.0, 0.3, 0.5)), fov: 50 }),
      act: (t, f) => {
        const k = remap(t, -0.4, W.blame + 0.6);
        const p = V(38.7, 0, 0.4).lerp(V(41.0, 0, 0.9), k);
        // the shadow keeps with him until "off", stops, turns round and walks off left on its own
        const free = smoothstep(W.off - 0.1, W.off + 0.3, t);
        const sp = p.clone().lerp(V(38.1, 0, 0.2), 0).clone();
        const stopAt = V(38.7, 0, 0.4).lerp(V(41.0, 0, 0.9), remap(W.off, -0.4, W.blame + 0.6));
        const away = stopAt.clone().add(V(-1.6, 0, 0.5).multiplyScalar(easeInOutSine(remap(t, W.off + 0.2, W.blame + 0.4))));
        const shadeAt = free > 0 ? sp.lerp(away, free) : p;
        f.put('passer', p, { face: t < W.off + 0.4 ? 'neutral' : 'shock', arms: t < W.off + 0.4 ? 'down' : 'flail', armsFrom: 'down', armsK: smoothstep(W.off + 0.3, W.off + 0.6, t), walk: t < W.off + 0.5 ? t * 1.8 : undefined, turn: 0.5, emanata: smoothstep(W.off + 0.3, W.off + 0.6, t) },
          false, { at: shadeAt, alpha: 0.95, yaw: free * 0.9 * Math.sin(Math.min(1, remap(t, W.off, W.off + 0.5)) * Math.PI * 0.5) });
      },
    },
    // 2. "blame Doctor Ida Quill": the camera flies down the square to her at her shop door
    {
      id: 'Ida at her shop door',
      a: W.blame, b: W.she, look: SQUARE, hand: 0.8, aperture: 3,
      cam: (t) => ({ pos: move(t, W.blame, W.she, V(48.0, 1.45, 1.9), V(48.25, 1.4, 1.45)), tgt: V(49.0, 1.2, -1.15), fov: 40 }),
      act: (t, f) => f.put('ida', V(49.0, 0, -1.15), { face: 'smug', arms: 'hips', armsFrom: 'down', armsK: smoothstep(W.blame, W.blame + 0.4, t), turn: -0.3, look: -0.3 }),
    },
    // 3. the lab: she's building a machine to bottle sunlight; she pulls the lever
    {
      id: 'lab: Ida pulls the lever',
      a: W.she, b: W.it, look: LAB, dissolve: true, hand: 0.7,
      cam: (t) => ({ pos: drift(move(t, W.she, W.it, V(-1.0, 1.95, 2.9), V(-0.55, 1.75, 2.0)), t), tgt: move(t, W.she, W.it, V(0.9, 1.6, -1.8), V(1.3, 1.4, -1.5)), fov: 50 }),
      act: (t, f) => {
        const pulled = smoothstep(W.pulled + 0.1, W.pulled + 0.4, t);
        f.lever(pulled);
        f.running(pulled);
        f.put('ida', IDA_LEVER, { face: t < W.pulled ? 'determined' : t < W.pulled + 0.6 ? 'smirk' : 'worried', arms: 'raise', armsFrom: 'down', armsK: smoothstep(W.pulled - 0.35, W.pulled, t), turn: -0.5, look: -0.6 });
      },
      grade: (t) => ({ flash: 0.5 * Math.exp(-Math.max(0, t - (W.pulled + 0.4)) * 6) * (t > W.pulled + 0.4 ? 1 : 0) }),
    },
    // 4. low on the floor: "it caught the dark patch underneath her" (her shadow shivers)
    {
      id: 'floor: her shadow shivers',
      a: W.it, b: W.her, look: LAB_RUN, hand: 0.9,
      // round 3: aimed at the floor between her feet and the jar, her legs on the right
      // round 4: her shadow ran into the machine's own shade; now from the front left, her feet in frame, the shadow on lit boards
      cam: (t) => ({ pos: move(t, W.it, W.her, V(1.25, 2.0, 1.15), V(1.2, 1.85, 0.85)), tgt: V(1.55, 0.1, -1.3), fov: 62 }),
      act: (t, f) => {
        f.running(1);
        f.lever(1);
        f.put('ida', IDA_LEVER, { face: 'worried', arms: 'raise', turn: -0.5, look: -0.6, shake: 2 }, false, { rise: 0.05 + 0.07 * Math.abs(Math.sin(t * 19)), yaw: 0.05 * Math.sin(t * 23), alpha: 0.85 });
      },
    },
    // 5. it peels off the floor, slides into the jar under the nozzle; she can only watch
    {
      id: 'the shadow peels up into the jar',
      a: W.her, b: W.now, look: LAB_RUN, hand: 0.9,
      cam: (t) => ({ pos: move(t, W.her, W.now, V(-1.1, 1.45, 2.3), V(-0.8, 1.4, 1.9)), tgt: V(1.0, 1.0, -0.95), fov: 48 }),
      act: (t, f) => {
        f.running(1);
        f.lever(1);
        const rise = easeInOutCubic(remap(t, W.peeled - 0.05, W.slid));
        const go = easeInOutCubic(remap(t, W.slid - 0.1, W.jar + 0.15));
        // it peels up a step away from her (round 3: rising at her feet it stood inside her) and turns to the camera
        const base = IDA_LEVER.clone().addScaledVector(SHADE_DIR, 0.75 * rise).lerp(V(0.05, 0.66, -0.8), go);
        base.y += lerp(0, 0.35, smoothstep(0.6, 1, go));
        f.jar(smoothstep(0.7, 1.0, go));
        f.put('ida', IDA_LEVER, { face: 'shock', arms: 'flail', armsFrom: 'raise', armsK: smoothstep(W.peeled, W.peeled + 0.3, t), turn: -0.5, look: -0.7, emanata: smoothstep(W.peeled, W.peeled + 0.3, t) },
          false, go >= 0.999 ? null : { at: base, rise: Math.max(rise, 0.05), scale: lerp(1, 0.18, smoothstep(0.45, 1, go)), alpha: 0.85, cam: f.core.camera.position });
      },
    },
    // 6. "Now, most people would panic. Ida opened a shop." A close-up, dead calm (no shadow under her now)
    {
      id: 'close: Ida, calm',
      a: W.now, b: W.forr, look: LAB, hand: 1, aperture: 4, shutterMax: 0.25,
      cam: (t) => ({ pos: move(t, W.now, W.shop, IDA_HEAD.clone().add(V(0.95, 0.02, 1.25)), IDA_HEAD.clone().add(V(0.8, 0.0, 1.05)), easeInOutSine), tgt: IDA_HEAD.clone().add(V(0, -0.12, 0)), fov: snap(t, W.ida2, 40, 34) }),
      act: (t, f) => {
        f.jar(1);
        f.put('ida', IDA_LEVER, { face: t < W.ida2 ? 'sleepy' : 'smug', arms: t < W.ida2 ? 'cross' : 'coin', armsFrom: 'cross', armsK: smoothstep(W.ida2, W.ida2 + 0.35, t), turn: 0.35, look: 0.5 }, false, false);
      },
    },
    // ... then up to the sign over the counter
    {
      id: 'the shop sign',
      a: W.shop, b: W.forr, look: LAB, hand: 0.6,
      cam: (t) => ({ pos: move(t, W.shop - 0.5, W.forr, V(3.15, 2.2, 4.9), V(3.0, 2.4, 4.4)), tgt: V(2.9, 2.72, 1.8), fov: 40 }),
      act: () => {},
    },
    // 7. the counter: the baker pays a coin; the hose sucks his shadow off the floor
    {
      id: 'counter: the baker is vacuumed',
      a: W.forr, b: W.baker, look: LAB, hand: 0.8,
      cam: (t) => ({ pos: drift(move(t, W.forr, W.baker, V(-0.4, 1.75, 7.9), V(0.0, 1.6, 7.2)), t), tgt: V(2.1, 1.05, 3.4), fov: 48 }),
      act: (t, f) => {
        const go = easeInOutCubic(remap(t, W.vacuum + 0.05, W.so + 0.35));
        const feet = CUSTOMER;
        f.put('baker', feet, { face: go < 1 ? 'smug' : 'laugh', arms: 'coin', armsFrom: 'down', armsK: smoothstep(W.forr, W.coin, t), turn: 0.5, look: 0.6 },
          false, go >= 0.999 ? null : { at: feet.clone().lerp(MOUTH, go), rise: smoothstep(0, 0.6, go), scale: lerp(1, 0.12, smoothstep(0.3, 1, go)), alpha: 0.85, cam: f.core.camera.position });
        f.put('ida', IDA_DESK, { face: 'determined', arms: 'point', turn: -0.5, look: -0.6 }, false, false);
      },
    },
    // 8. "The baker sold his." He skips out into the sun with no shadow at all
    {
      id: 'the baker skips out, shadowless',
      a: W.baker, b: W.mayor, look: LAB, hand: 1,
      cam: (t) => ({ pos: move(t, W.baker, W.mayor, V(3.9, 1.35, 7.4), V(3.5, 1.3, 7.6)), tgt: move(t, W.baker, W.mayor, V(1.7, 0.95, 4.25), V(0.6, 0.95, 5.0)), fov: 46 }),
      act: (t, f) => {
        const k = remap(t, W.baker, W.mayor + 0.6);
        f.put('baker', CUSTOMER.clone().lerp(V(-0.3, 0, 5.4), k), { face: 'laugh', arms: 'up', armsFrom: 'coin', armsK: smoothstep(W.baker, W.baker + 0.3, t), walk: t * 2.2, turn: -0.4, bob: 6 * Math.abs(Math.sin(t * 7)) }, false, null);
      },
    },
    // "The mayor sold his." Same counter, the mayor's turn
    {
      id: 'counter: the mayor is vacuumed',
      a: W.mayor, b: W.by, look: LAB, hand: 0.8,
      cam: (t) => ({ pos: move(t, W.mayor, W.by, V(0.6, 1.55, 6.9), V(0.85, 1.5, 6.5)), tgt: V(2.1, 1.15, 3.6), fov: 44 }),
      act: (t, f) => {
        const go = easeInOutCubic(remap(t, W.mayor + 0.3, W.by - 0.05));
        const feet = CUSTOMER;
        f.put('mayor', feet, { face: go < 0.5 ? 'smug' : 'laugh', arms: 'coin', turn: 0.5, look: 0.6 },
          false, go >= 0.999 ? null : { at: feet.clone().lerp(MOUTH, go), rise: smoothstep(0, 0.6, go), scale: lerp(1, 0.12, smoothstep(0.3, 1, go)), alpha: 0.85, cam: f.core.camera.position });
        f.put('ida', IDA_DESK, { face: 'smug', arms: 'point', turn: -0.5, look: -0.6 }, false, false);
      },
    },
    // 9. "By Friday, the whole town was shadowless": the square from high up, houses cast shadows, people don't
    {
      id: 'square from above: a town with no shadows',
      a: W.by, b: W.shelves, look: SQUARE_DUSK, dissolve: true, hand: 0.5,
      cam: (t) => ({ pos: move(t, W.by, W.shelves + 0.5, V(41.5, 7.2, 10.5), V(41.2, 6.2, 8.8), easeInOutSine), tgt: V(41.0, 0.6, -0.8), fov: 52 }),
      act: (t, f) => {
        f.put('baker', V(37.2, 0, -0.4).add(V(0.6 * Math.sin(t * 0.7), 0, 0)), { face: 'laugh', arms: 'up', turn: 0.3, walk: t * 1.6 }, false, false);
        f.put('mayor', V(43.0, 0, -1.2), { face: 'smug', arms: 'hips', turn: -0.2 }, false, false);
        f.put('passer', V(39.2 + (t - W.by) * 0.5, 0, 2.2), { face: 'laugh', arms: 'down', walk: t * 1.8, turn: 0.5 }, false, false);
        f.put('extra', V(45.6 - (t - W.by) * 0.45, 0, 1.0), { face: 'smirk', arms: 'down', walk: t * 1.7, turn: -0.5 }, false, false);
        f.put('ida', V(48.4, 0, -0.9), { face: 'smug', arms: 'hips', turn: -0.4 }, false, false);
      },
    },
    // 10. "...and Ida's shelves were packed with jars": a track along the shelf wall
    {
      id: 'the shelves, packed with jars',
      a: W.shelves, b: W.then, look: LAB, dissolve: true, hand: 0.5, aperture: 2,
      cam: (t) => ({ pos: move(t, W.shelves - 0.3, W.then, V(-1.1, 1.65, 2.0), V(-1.2, 1.55, -0.2), easeInOutSine), tgt: move(t, W.shelves - 0.3, W.then, V(-3.4, 1.4, 0.0), V(-3.4, 1.3, -2.3), easeInOutSine), fov: 46 }),
      act: (t, f) => {
        f.put('ida', V(-2.3, 0, -1.6), { face: 'smug', arms: 'hips', turn: 0.4, look: 0.4 }, false, false);
      },
    },
    // 11. "Then, one morning, every jar was empty." Lids off, glass clear; a snap zoom on her face
    {
      id: 'every jar empty',
      a: W.then, b: W.heres, look: LAB, hand: 1,
      cam: (t) => ({ pos: move(t, W.then, W.heres, V(-0.4, 1.5, 1.3), V(-0.55, 1.5, 1.05)), tgt: move(t, W.then, W.heres, V(-3.3, 1.35, -1.2), V(-2.0, 1.35, -0.75), easeInOutSine), fov: snap(t, W.empty, 50, 34) }),
      act: (t, f) => {
        const k = remap(t, W.every - 0.05, W.every + 0.55);
        f.shelf(1 - k);
        f.put('ida', V(-1.95, 0, -0.75), { face: t < W.every ? 'sleepy' : 'shock', arms: t < W.every ? 'down' : 'flail', armsFrom: 'down', armsK: smoothstep(W.every, W.every + 0.25, t), turn: 0.45, look: -0.5, emanata: smoothstep(W.every + 0.1, W.every + 0.4, t) }, false, false);
      },
    },
    // 12. EXPLAINER: "A shadow is just the shape of light you're blocking": in the sun, she raises an arm, so does it
    {
      id: 'explainer: the shape of light you block',
      a: W.heres, b: W.bakerSh, look: SQUARE, dissolve: true, hand: 0.7,
      cam: (t) => ({ pos: drift(move(t, W.heres, W.so2, V(43.0, 1.7, 5.4), V(42.6, 1.55, 4.7)), t), tgt: V(40.6, 0.55, 1.1), fov: 46 }),
      act: (t, f) => {
        // her own shadow came back for this one beat: she's the demonstration (a stand-in from the jar, the narration's
        // aside); the camera looks at the shadow on the cobbles, not her face
        f.world.easel.visible = true;
        f.put('ida', FOUNTAIN_SPOT, { face: t < W.a ? 'neutral' : 'smirk', arms: t < W.a + 0.6 ? 'point' : 'up', armsFrom: 'point', armsK: smoothstep(W.a + 0.6, W.a + 1.0, t), turn: -0.4, look: -0.4 }, false, { alpha: 0.7 });
      },
    },
    // ... then across to the bakery, where something dark stands up off the cobbles by the table
    {
      id: 'a shadow stands up by the bakery',
      a: W.so2, b: W.bakerSh, look: SQUARE, hand: 0.9,
      // round 6: higher, so the table doesn't hide the shadow standing up behind it
      cam: (t) => ({ pos: move(t, W.so2, W.bakerSh, V(38.6, 2.1, 2.0), V(38.4, 2.0, 1.5)), tgt: V(36.85, 0.7, -1.7), fov: 46 }),
      act: (t, f) => {
        const r = easeInOutCubic(remap(t, W.so2 + 0.3, W.copying + 0.2));
        if (r < 0.98) f.ghost('bakerSh', V(36.9, 0, -1.95), { face: 'neutral', arms: 'down' }, { rise: r, alpha: 0.8, cam: f.core.camera.position }); // round 6: turns to the lens as it stands (it rose edge-on, a black blade)
        else f.put('bakerSh', V(36.9, 0, -1.95), { face: 'smirk', arms: 'hips', armsFrom: 'down', armsK: smoothstep(W.copying + 0.2, W.copying + 0.6, t), turn: 0.2 }, false, false);
      },
    },
    // 13. "The baker's shadow kneaded dough." The real baker, shadowless, stares
    {
      id: "the baker's shadow kneads dough",
      a: W.bakerSh, b: W.mayorSh, look: SQUARE, hand: 1,
      cam: (t) => ({ pos: move(t, W.bakerSh, W.mayorSh, V(38.3, 1.5, 1.6), V(38.0, 1.45, 1.2)), tgt: V(36.75, 1.0, -1.35), fov: 44 }),
      act: (t, f) => {
        f.knead(t);
        f.put('bakerSh', V(36.95, 0, -1.95), { face: 'determined', arms: 'hammer', phase: (t * 2.2) % 1, turn: 0.15, bob: 5 * Math.sin(t * 13.8) }, false, false);
        f.put('baker', V(37.5, 0, -1.0), { face: 'shock', arms: 'flail', turn: -0.4, look: -0.6, emanata: 1 }, false, false);
      },
    },
    // "The mayor's shadow gave speeches to the pigeons."
    {
      id: "the mayor's shadow speaks to the pigeons",
      a: W.mayorSh, b: W.and3, look: SQUARE, hand: 0.8,
      // round 5: higher, looking down past the pigeons to the shadow at the lectern
      cam: (t) => ({ pos: move(t, W.mayorSh, W.and3, V(42.7, 2.0, 2.4), V(42.9, 1.95, 1.7)), tgt: V(43.4, 1.35, -2.6), fov: 48 }),
      act: (t, f) => {
        f.pigeons(t);
        const beat = Math.floor((t - W.mayorSh) * 2.2) % 2;
        f.put('mayorSh', PODIUM, { face: 'determined', arms: beat ? 'up' : 'point', armsFrom: beat ? 'point' : 'up', armsK: smoothstep(0, 0.25, ((t - W.mayorSh) * 2.2) % 1), turn: 0, talk: 2 + beat }, false, false);
        f.put('mayor', V(44.9, 0, -1.4), { face: 'shock', arms: 'down', turn: -0.5, look: -0.6, emanata: 0.8 }, false, false);
      },
    },
    // 14. "And Ida's shadow walked into the lab and pulled the lever."
    {
      id: "Ida's shadow pulls the lever",
      a: W.and3, b: W.so3, look: LAB_NIGHT, dissolve: true, hand: 1,
      // round 4: Ida was cut off at the left; she stands by the jar table now, the camera further back
      cam: (t) => ({ pos: move(t, W.and3, W.so3, V(-0.6, 1.8, 3.9), V(-0.2, 1.7, 3.2)), tgt: move(t, W.and3, W.so3, V(1.9, 1.0, 0.0), V(1.6, 1.1, -1.0), easeInOutSine), fov: 52 }),
      act: (t, f) => {
        const k = easeInOutSine(remap(t, W.and3, W.pulled2 - 0.2)); // round 5: walking from the first word
        const pulled = smoothstep(W.pulled2 + 0.05, W.pulled2 + 0.35, t);
        f.lever(pulled);
        f.running(0.4 + 0.6 * pulled);
        // round 5: walks in from the right in frame (from 3.0, 1.6 it was behind the camera until the last step)
        f.put('idaSh', V(2.7, 0, 0.35).lerp(IDA_LEVER, k), { face: 'smirk', arms: pulled > 0 || k > 0.95 ? 'raise' : 'down', walk: k > 0 && k < 1 ? t * 1.7 : undefined, turn: -0.5 }, false, false);
        const gone = t > W.pulled2 + 0.45;
        if (!gone) f.put('ida', V(-0.35, 0, 0.3), { face: 'shock', arms: 'flail', turn: 0.4, look: 0.7, emanata: 1 }, false, false);
      },
      grade: (t) => ({ flash: t > W.pulled2 + 0.35 ? 0.9 * Math.exp(-(t - W.pulled2 - 0.35) * 5) : 0 }),
    },
    // 15. "...one jar left on the shelf, and the scientist inside it is waving for help." Push in to the jar
    {
      id: 'end: the scientist in the jar',
      a: W.so3, b: W.end, look: LAB, dissolve: true, hand: 0.6, aperture: 3,
      cam: (t) => {
        const k = easeInOutCubic(remap(t, W.so3, W.scientist + 0.3));
        const P = LAST.p;
        return { pos: V(-0.7, 1.6, 1.4).lerp(P.clone().add(V(0.95, 0.12, 0.35)), k), tgt: V(-3.0, 1.3, -0.6).lerp(P.clone().add(V(0, 0.15, 0)), k), fov: lerp(48, 34, k) };
      },
      act: (t, f) => {
        f.shelf(0, LAST.i);
        // round 6: by the shelf, beside the jar (at -2.2, 0.5 it stood in front of the lens, a black wall)
        f.put('idaSh', V(-2.75, 0, 0.15), { face: 'smug', arms: 'hips', turn: -0.6, look: -0.8 }, false, false);
        const wave = Math.sin(t * 10);
        f.put('mini', LAST.p, { face: t < W.waving ? 'worried' : 'shock', arms: 'up', turn: 0.5, tilt: 0.12 * wave, lean: 0.06 * wave, emanata: 1 }, false, false);
      },
    },
  ];
  // joins: fewer cuts than lines (theirs 12.3 cuts a minute)
  joinAt(S, 'hook', W.blame, 1.1);
  joinAt(S, 'floor', W.her, 1.0);
  joinAt(S, 'close', W.shop, 0.9, 0.2);
  joinAt(S, 'the baker skips', W.mayor, 1.0);
  joinAt(S, 'explainer', W.so2, 1.1);
  joinAt(S, "the baker's shadow", W.mayorSh, 1.2, 0.4);
  return S;
}

/** Blend two looks (or grades) k of the way from a to b: numbers, number arrays, '#rrggbb' colours and Vector3s blend,
 *  plain objects (the sky) blend field by field, everything else (envKind, the shadow box) switches at halfway. */
function blendObj(a: object, b: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ---------------------------------------------------------------- the film
type Who = 'ida' | 'baker' | 'mayor' | 'passer' | 'extra' | 'idaSh' | 'bakerSh' | 'mayorSh' | 'mini';
/** the living shadows: the same rig drawn as a near-black silhouette */
const SIL: Who[] = ['idaSh', 'bakerSh', 'mayorSh'];
/** the shelf jar the last shot ends on (set when the world is built) */
let LAST = { p: V(0, 0, 0), i: 0 };
/** a ground shadow for put(): options and where its feet are (default: the character's feet); null: none, false: none */
type ShadeArg = (ShadeOpts & { at?: THREE.Vector3 }) | null | false;

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new Sky();
  cast: Record<Who, Actor>;
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot[];
  private trim: Partial<Grade>;
  shades = {} as Record<Who, Shade>;
  private placed = new Set<Who>();
  private shaded = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots();
    this.trim = TRIM.day;
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 140;
    this.world = buildWorld(s);
    // the last jar: the row at eye height, nearest the room's middle
    const cand = this.world.shelfPos.map((x, i) => ({ ...x, i })).filter((x) => x.row === 1);
    cand.sort((a, b) => Math.abs(a.p.z + 0.9) - Math.abs(b.p.z + 0.9));
    LAST = { p: cand[0].p, i: cand[0].i };
    // YOURS: the cast. Design your own (engine.md, "The cast"): colours, hat, hair, height, extras and a seed
    // the cast (PILES.md): Ida in her lab coat with a shock of orange hair; the baker; the mayor; two townsfolk; their
    // living shadows (the same specs, drawn as silhouettes); and Ida, small, for the jar
    // round 8: drawn in the user's toon style (src/engine/toon.ts, from review/char_style_test); same colours as before
    const IDA = { body: '#f4f2ec', shirt: '#3f8a86', hat: 'none' as const, hatColor: '#000000', hair: '#e8743a', blush: true, height: 1.62, seed: 11,
      toon: { body: '#F4F2EC', pattern: 'labcoat', patCol: '#3F8A86', hair: 'sideTufts', hairCol: '#E8743A', blush: true } };
    const BAKER = { body: '#f2c14e', shirt: '#fbf6ec', apron: '#fbf6ec', hat: 'beanie' as const, hatColor: '#fbf6ec', hair: '#6a3e2e', mustache: true, belly: 0.7, blush: true, height: 1.5, seed: 21,
      toon: { body: '#F2C14E', pattern: 'apron', patCol: '#FBF6EC', hat: 'skullcap', hatCol: '#FBF6EC', extra: ['mustache'], mustacheCol: '#6A3E2E', blush: true } };
    const MAYOR = { body: '#c8583f', shirt: '#f6f1df', hat: 'tophat' as const, hatColor: '#2a2440', hair: '#9a9aa8', mustache: true, waistcoat: true, belly: 0.4, height: 1.58, seed: 31,
      toon: { body: '#C8583F', pattern: 'vest', patCol: '#7A2E26', hat: 'tophat', hatCol: '#2A2440', band: '#F2C14E', extra: ['mustache'], mustacheCol: '#9A9AA8', neck: 'bowtie', neckCol: '#2A2440' } };
    this.cast = {
      ida: new Actor(IDA),
      baker: new Actor(BAKER),
      mayor: new Actor(MAYOR),
      passer: new Actor({ body: '#7fb2f0', shirt: '#ffffff', hat: 'cap', hatColor: '#3f8a86', hair: '#3a2a20', height: 1.52, seed: 41, toon: { body: '#7FB2F0', hat: 'skullcap', hatCol: '#3F8A86', hair: 'sideTufts', hairCol: '#3A2A20' } }),
      extra: new Actor({ body: '#9b7bff', shirt: '#ffffff', hat: 'flatcap', hatColor: '#e77a64', hair: '#f2c14e', scarf: '#7fd1b9', height: 1.45, seed: 51, toon: { body: '#9B7BFF', hat: 'skullcap', hatCol: '#E77A64', hair: 'sideTufts', hairCol: '#F2C14E', neck: 'tie', neckCol: '#7FD1B9' } }),
      idaSh: new Actor(IDA),
      bakerSh: new Actor(BAKER),
      mayorSh: new Actor(MAYOR),
      mini: new Actor({ ...IDA, height: 0.3 }),
    };
    for (const [k, a] of Object.entries(this.cast) as [Who, Actor][]) {
      a.mesh.castShadow = false; // their shadows are the film's own (shade.ts), so the story can steal them
      s.add(a.mesh, a.blob);
      a.hide();
      const sh = new Shade(a);
      this.shades[k] = sh;
      s.add(sh.object);
    }
    this.core.collect(s); // last: every mesh built so far gets its normal material for the ink pass
  }

  /** Place a character with its feet at p, facing the camera, in a Pose (engine/cast.ts: face, arms, turn, walk, talk). */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false, shade: ShadeArg = {}) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose)); // drawn once a frame, not per motion-blur subframe
    this.placed.add(who);
    a.blob.visible = !!shade; // no shadow: no contact blob either (the whole town is shadowless)
    if (shade) {
      this.shades[who].put(shade.at ?? p, shade);
      this.shaded.add(who);
    }
  }

  /** Only the shadow: the figure is drawn (for its shape) but kept out of sight. */
  ghost(who: Who, p: THREE.Vector3, pose: Pose, shade: ShadeOpts) {
    const a = this.cast[who];
    a.place(p.x, -200, p.z, this.core.camera);
    if (this.redraw) a.draw(this.alive(who, pose));
    a.blob.visible = false;
    this.placed.add(who);
    this.shades[who].put(p, shade);
    this.shaded.add(who);
  }

  // ---- the set's moving parts, reset every frame in renderShot (state never leaks from one shot to the next)
  lever(k: number) {
    this.world.lever.rotation.x = 1.15 * k;
  }
  running(k: number) {
    const pulse = 0.5 + 0.5 * Math.sin(this.curT * 14);
    // round 2: at 2.2 to 3.2 the lamps bloomed into a white disc over Ida's head
    this.world.bulbs.emissiveIntensity = lerp(0.3, 0.9 + 0.35 * pulse, k);
    this.world.nozzleGlow.emissiveIntensity = lerp(0, 1.3 + 0.4 * pulse, k);
  }
  jar(k: number) {
    this.world.jarFill.scale.y = Math.max(0.001, k);
    this.world.jarFill.visible = k > 0.01; // round 3: a flat fill showed as a violet disc before the shadow arrived
  }
  /** how full the shelves are, 1 to 0: jars empty one after another along the wall, lids pop up and tip */
  shelf(full: number, except = -1) {
    const n = this.world.shelfFills.length;
    this.world.shelfFills.forEach((f, i) => {
      const order = (i * 7) % n / n; // a scattered order
      const k = i === except ? 0 : smoothstep(order - 0.15, order, full);
      f.scale.y = Math.max(0.001, k);
      f.visible = k > 0.01;
      const lid = this.world.shelfLids[i];
      const open = i === except ? 0 : 1 - k;
      lid.position.y = (lid.userData.y0 ??= lid.position.y) + 0.12 * open;
      lid.rotation.z = 0.7 * open;
    });
  }
  knead(t: number) {
    const d = this.world.dough;
    const k = Math.abs(Math.sin(t * 6.9));
    d.scale.set(1.2 + 0.25 * k, 0.5 - 0.15 * k, 1.0 + 0.1 * k);
  }
  pigeons(t: number) {
    this.world.pigeons.forEach((g, i) => {
      g.position.y = 0.03 * Math.max(0, Math.sin(t * 9 + i * 1.7));
      g.rotation.x = 0.15 * Math.max(0, Math.sin(t * 4.5 + i * 2.3));
    });
  }
  private resetSet() {
    this.lever(0);
    this.running(0);
    // round 4: her own jar empties with the rest ("every jar was empty"): in shot 14 it still showed full
    this.jar(this.curT > W.jar && this.curT < W.then ? 1 : 0);
    this.shelf(1);
    this.knead(0);
    this.pigeons(0);
    this.world.easel.visible = false;
  }

  /** Nobody is ever still: a slow sway, breathing and a blink every 3.2 s, each actor on his own phase. */
  private alive(who: Who, pose: Pose): Pose {
    const T = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T * 1.6 + ph) + 0.02 * Math.sin(T * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T * 2.3 + ph),
      blink: pose.blink || (!closed && (T + ph * 0.61) % 3.2 < 0.09),
    };
  }

  /** The shots on screen at t and their weights (two during a dissolve). */
  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i];
      const inD = s.dissolve ? D / 2 : 0;
      const outD = S[i + 1]?.dissolve ? D / 2 : 0;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S[S.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 60);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos); // the dome follows the camera: it's at infinity
    for (const [k, a] of Object.entries(this.cast) as [Who, Actor][]) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
      a.colorMat.uniforms.uSil.value = SIL.includes(k) ? 1 : 0; // round 1: at 0.9 they read as grey people
    }
  }

  /** Point a camera along a Cam (the film's camera, or a probe for the shutter). */
  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  /** How far the picture moves over the shutter, in output pixels: the most-moving of 27 probe points 2.5, 5 and 15 m
   *  out along the frame's rays (mill round 64). Drives the adaptive shutter and the number of subframes. */
  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    // a thumbnail can set its own fixed camera (Film.tsx's `thumbCam` prop); unset for the film
    const tc = (globalThis as { __thumbCam?: { pos: number[]; tgt: number[]; fov: number } | null }).__thumbCam;
    // a joined shot: the part on screen for the action, lens and handheld; inside the move, the two looks blended
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = tc ? { pos: V(tc.pos[0], tc.pos[1], tc.pos[2]), tgt: V(tc.tgt[0], tc.tgt[1], tc.tgt[2]), fov: tc.fov } : handheld(shot.cam(t), t, p.hand ?? 1);
    this.aim(this.core.camera, cam); // before act: put() turns the cast to face this camera
    this.placed.clear();
    this.shaded.clear();
    this.curT = t;
    this.resetSet();
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) {
      if (!this.placed.has(k)) this.cast[k].hide();
      if (!this.shaded.has(k)) this.shades[k].hide();
    }
    this.sky.mat.uniforms.uTime.value = t; // the clouds drift
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
    });
  }

  /** The look at t: a plain shot's own; inside a join's move, the two parts' looks blended (numbers, colours,
   *  directions and the sky), so the light never switches in one frame (the detector counts that as a cut). */
  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b.look, m.k) as Look, aperture: lerp(a.aperture, b.aperture, m.k) };
  }

  /** Draw the frame at t seconds. quality 0: one subframe (stills, previews); 1: each shot's motion blur. */
  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    // a dissolve's two shots go into two accumulators, are graded on their own and mixed on screen (mill round 79)
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      // the adaptive shutter (mill rounds 91 and 109): 0.15 of a frame on slow moves rising to 0.3 on fast ones (25 to
      // 70 px a frame), so drifts stay crisp and whips streak; enough subframes to sit at most 5 px apart (up to 24)
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade; // inside a join's move the grade travels too
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (this.trim[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}
