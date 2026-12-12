// Motion: the cast's body mechanics over time (Dec 2026). A Pose (cast.ts) is one drawing; these functions turn time
// into Poses so every part moves on its own: legs that walk at the speed the body travels (no foot sliding), arms that
// swing against the legs, a bounce on each step, anticipation before a jump and a squash on landing, a sit that lowers
// the hips before the seat takes them, gestures that ease in with a little overshoot and a hand that trails its elbow,
// expressions that change behind a blink, a mouth driven by syllables with a nod on the stresses, breathing, weight
// shifts and blinks while idle.
//
// Every function is deterministic in t (Remotion renders frames out of order, on many workers): no Math.random.
// Compose the parts with `compose(base, ...parts)`: dip, lean, tilt, turn and bob add up; the rest is last-wins.
// Units: dip/bob in toon px (the figure is ~950 px from feet to crown), lean/tilt in radians, turn -1..1.
import * as THREE from 'three';
import { Arms, armPoints, Face, Pose } from './cast';
import { clamp01, easeInOutSine, hash1, lerp, noise1, smoothstep } from './util';

/** A gesture: one of the cast's arm poses, or motion's own. */
export type Gesture = Arms | 'wave' | 'wave2' | 'beat' | 'back' | 'thumbs' | 'facepalm' | 'clap' | 'rifle' | 'headache' | 'holdPaper' | 'chin' | 'push';

/** Spring ease 0..1: overshoots by about `over` and settles (a hand arriving, not a slider). */
export function spring(x: number, over = 0.09) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const e = 1 - Math.pow(1 - x, 3);
  return e + over * Math.sin(Math.PI * x) * Math.sin(Math.PI * x * 1.5) * (1 - x) * 4;
}

// ------------------------------------------------------------------------------------------------ idle life

/** Blinks on a seeded schedule: one every 2.2-4.6 s (a double now and then), 0.12 s each. */
export function blinkAt(t: number, seed = 1) {
  let at = 0.6 + hash1(seed * 97) * 1.6;
  for (let i = 0; at < t + 0.2 && i < 400; i++) {
    if (t >= at && t < at + 0.12) return true;
    if (hash1(seed * 131 + i) < 0.18 && t >= at + 0.22 && t < at + 0.34) return true; // the double
    at += 2.2 + hash1(seed * 53 + i * 7) * 2.4;
  }
  return false;
}

/** Breathing, weight shift, a drifting head and blinks: the floor every character stands on (amt 0..1). */
export function idle(t: number, seed = 1, amt = 1): Partial<Pose> {
  return {
    dip: amt * (3 + 3 * Math.sin((2 * Math.PI * t) / 3.4 + seed)),
    lean: amt * 0.02 * noise1(t * 0.32, seed),
    tilt: amt * 0.06 * noise1(t * 0.45, seed + 3),
    turn: amt * 0.12 * noise1(t * 0.28, seed + 5),
    look: amt * 0.25 * noise1(t * 0.6, seed + 7),
    blink: blinkAt(t, seed),
  };
}

// ------------------------------------------------------------------------------------------------ faces

const EMANATA: Partial<Record<Face, true>> = { shock: true, angry: true, worried: true, laugh: true, panic: true };
/** Expressions over time: [time, face] keys. Each change hides behind a blink, pops the head (a small tilt that
 *  settles) and grows its emanata (shock lines, sweat, steam) over 0.35 s. */
export function faceTrack(t: number, keys: [number, Face][], seed = 1): Partial<Pose> & { face: Face } {
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  const [t0, face] = keys[i];
  const since = t - t0;
  const changed = i > 0 || t0 > 0;
  const pop = changed ? 0.1 * Math.exp(-since * 7) * Math.sin(since * 22) * (hash1(seed + i) > 0.5 ? 1 : -1) : 0;
  return {
    face,
    blink: (changed && since >= -0.03 && since < 0.08) || blinkAt(t, seed),
    tilt: pop,
    emanata: EMANATA[face] ? smoothstep(0.02, 0.35, since) : 0,
    squash: face === 'shock' || face === 'panic' ? 1 + 0.06 * Math.exp(-since * 8) : 1,
  };
}

// ------------------------------------------------------------------------------------------------ arms

const DOWN = [86, 494, 119, 597];
const sd = (side: number, q: number[]) => [side * q[0], q[1], side * q[2], q[3]];
/** Arm points for a gesture at a moment (some gestures move: a wave, a clap, a beat). */
export function gesturePoints(side: number, g: Gesture, t = 0): number[] {
  switch (g) {
    case 'wave': // the right hand up, waving at the wrist
      return side > 0 ? [150, 300, 190 + 34 * Math.sin(t * 11), 168 - 8 * Math.abs(Math.cos(t * 11))] : sd(side, DOWN);
    case 'wave2': // both hands up, waving
      return sd(side, [150, 300, 190 + 34 * Math.sin(t * 11 + (side > 0 ? 0 : 1.2)), 168]);
    case 'beat': // a talking hand: forearm up, palm out, a small downbeat
      return side > 0 ? [140, 470, 170, 420 + 14 * Math.max(0, Math.sin(t * 9))] : sd(side, DOWN);
    case 'back': // arms swung back (a jump's wind-up)
      return sd(side, [120, 500, 175, 560]);
    case 'thumbs':
      return side > 0 ? [160, 440, 150, 360] : sd(side, [125, 480, 50, 540]);
    case 'facepalm':
      return side > 0 ? [140, 380, 40, 230] : sd(side, DOWN);
    case 'clap': { // hands meet in front, apart, meet
      const o = Math.abs(Math.sin(t * 9)) * 70;
      return sd(side, [120, 430, 10 + o, 420]);
    }
    case 'rifle': // two-handed shotgun/rifle aim forward-right
      return side > 0 ? [128, 442, 168, 408] : [-105, 452, 85, 415];
    case 'headache': // both hands clutching head in pain
      return sd(side, [148, 340, 68, 195 + 6 * Math.sin(t * 14)]);
    case 'holdPaper': // both hands holding newspaper/document out front
      return sd(side, [132, 465, 92, 405 + 4 * Math.sin(t * 3.5)]);
    case 'chin': // skeptical/thinking: right hand on chin, left arm folded
      return side > 0 ? [136, 430, 32, 312] : [-124, 480, 24, 492];
    case 'push': // extending hand across counter to hand over or slide item
      return side > 0 ? [146, 448, 212, 432] : sd(side, DOWN);
    default:
      return armPoints(side, g, t);
  }
}

/** Gestures over time: [time, gesture] keys. Each change eases with a spring over `dur` s; the hand trails the
 *  elbow by 0.06 s (follow-through), so the arm bends on the way and doesn't slide as one stick. */
export function gestureTrack(t: number, keys: [number, Gesture][], dur = 0.42): Partial<Pose> {
  let i = 0;
  while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  const [t0, g] = keys[i];
  const prev = i > 0 ? keys[i - 1][1] : g;
  const arm = (side: number) => {
    const a = gesturePoints(side, prev, t), b = gesturePoints(side, g, t);
    const ke = spring((t - t0) / dur), kh = spring((t - t0 - 0.06) / dur);
    return [lerp(a[0], b[0], ke), lerp(a[1], b[1], ke), lerp(a[2], b[2], kh), lerp(a[3], b[3], kh)];
  };
  return { armL: arm(-1), armR: arm(1) };
}

// ------------------------------------------------------------------------------------------------ travel

export interface Leg { from: THREE.Vector3; to: THREE.Vector3; t0: number; t1: number; gait?: 'walk' | 'run' }
/** A walk or a run from one mark to another between t0 and t1. The body accelerates and settles (0.3 s ramps); the
 *  legs' phase is the distance covered over the stride, so feet never slide; the arms swing against the legs; the
 *  body bounces on each step and leans into the travel; the head turns the way it's going. `camRight` is the
 *  camera's right vector (screen direction of travel). `height` scales the stride to the figure. */
export function travel(t: number, leg: Leg, camRight: THREE.Vector3, height = 1.55): { pos: THREE.Vector3; pose: Partial<Pose>; moving: boolean } {
  const run = leg.gait === 'run';
  const D = leg.from.distanceTo(leg.to);
  const T = Math.max(0.01, leg.t1 - leg.t0);
  const u = clamp01((t - leg.t0) / T);
  // distance along with eased start and stop: constant speed in the middle
  const ramp = Math.min(0.3 / T, 0.45);
  const v = 1 / (1 - ramp); // the cruising speed that covers 1 in the time with two ramps
  const s = u < ramp ? (v * u * u) / (2 * ramp) : u > 1 - ramp ? 1 - (v * (1 - u) * (1 - u)) / (2 * ramp) : v * (u - ramp / 2);
  const dist = clamp01(s) * D;
  const pos = leg.from.clone().lerp(leg.to, clamp01(s));
  const speedK = u <= 0 || u >= 1 ? 0 : Math.min(1, u / ramp, (1 - u) / ramp);
  const stride = (run ? 2.0 : 1.15) * (height / 1.55);
  const phase = dist / stride;
  const dir = Math.sign(leg.to.clone().sub(leg.from).dot(camRight)) || 1;
  const moving = t > leg.t0 && t < leg.t1;
  const after = t - leg.t1;
  if (!moving) {
    // arriving: the body settles with one small dip
    const settle = after > 0 && after < 0.35 ? 10 * Math.sin((after / 0.35) * Math.PI) : 0;
    return { pos, pose: { dip: settle }, moving: false };
  }
  const sw = Math.sin(phase * Math.PI * 2) * speedK;
  const bounce = (run ? 16 : 7) * (0.5 + 0.5 * Math.cos(phase * Math.PI * 4)) * speedK;
  const armL = run ? [-118 + sw * 30, 470 - Math.abs(sw) * 10, -78 + sw * 64, 430 - Math.max(0, sw) * 40] : [-86 - sw * 22, 494 - Math.abs(sw) * 6, -119 - sw * 50, 597 - Math.abs(sw) * 24];
  const armR = run ? [118 - sw * 30, 470 - Math.abs(sw) * 10, 78 - sw * 64, 430 - Math.max(0, -sw) * 40] : [86 - sw * 22, 494 - Math.abs(sw) * 6, 119 - sw * 50, 597 - Math.abs(sw) * 24];
  return {
    pos,
    moving,
    pose: {
      legs: run ? 'run' : 'walk',
      walk: phase,
      dip: bounce + (run ? 18 : 0) * speedK,
      lean: dir * (run ? 0.12 : 0.045) * speedK,
      turn: dir * 0.5 * speedK,
      look: dir * 0.6 * speedK,
      armL, armR,
    },
  };
}

// ------------------------------------------------------------------------------------------------ jump

/** A jump starting at t0: 0.22 s anticipation (sink, arms back), a 0.06 s take-off stretch, `air` s in the air
 *  (`height` metres at the top, legs tucked, arms up), a 0.14 s landing squash, a 0.3 s recovery. Returns the lift
 *  in metres (add it to the feet) and the pose; null outside the jump. */
export function jump(t: number, t0: number, o: { height?: number; air?: number } = {}): { y: number; pose: Partial<Pose> } | null {
  const air = o.air ?? 0.55, h = o.height ?? 0.6;
  const A = 0.22, T = 0.06, L = 0.14, R = 0.3;
  const x = t - t0;
  if (x < 0 || x > A + T + air + L + R) return null;
  const up = (k: number) => ({ armL: gesturePoints(-1, 'up'), armR: gesturePoints(1, 'up'), k });
  if (x < A) {
    const k = easeInOutSine(x / A);
    return { y: 0, pose: { dip: 70 * k, squash: 1 - 0.07 * k, armL: lerpArm(DOWN, [120, 500, 175, 560], k, -1), armR: lerpArm(DOWN, [120, 500, 175, 560], k, 1) } };
  }
  if (x < A + T) {
    const k = (x - A) / T;
    return { y: 0.08 * k, pose: { dip: 70 * (1 - k), squash: 1 + 0.12 * k, legs: 'wide', ...up(k) } };
  }
  if (x < A + T + air) {
    const k = (x - A - T) / air;
    return { y: 0.08 + h * 4 * k * (1 - k), pose: { legs: 'jump', squash: 1 + 0.12 * (1 - Math.min(1, k * 3)), armL: up(0).armL, armR: up(0).armR } };
  }
  if (x < A + T + air + L) {
    const k = (x - A - T - air) / L;
    return { y: 0, pose: { legs: 'crouch', dip: -40 * (1 - k), squash: 0.86 + 0.08 * k, armL: lerpArm([150, 280, 178, 150], [140, 460, 190, 520], k, -1), armR: lerpArm([150, 280, 178, 150], [140, 460, 190, 520], k, 1) } };
  }
  const k = easeInOutSine((x - A - T - air - L) / R);
  return { y: 0, pose: { dip: 50 * (1 - k), squash: 0.94 + 0.06 * k, armL: lerpArm([140, 460, 190, 520], DOWN, k, -1), armR: lerpArm([140, 460, 190, 520], DOWN, k, 1) } };
}
function lerpArm(a: number[], b: number[], k: number, side: number) {
  return [side * lerp(a[0], b[0], k), lerp(a[1], b[1], k), side * lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
}

// ------------------------------------------------------------------------------------------------ sit

/** Sitting down (k 0 standing -> 1 seated; run k back down to stand up). The hips lower over planted feet first,
 *  hands go to the knees, then the seat takes the weight; one continuous body height across the switch. Put the
 *  figure's feet just in front of the seat (about 0.3 of its height). */
export function sit(k: number, overrideArms = true): Partial<Pose> {
  k = clamp01(k);
  const hands = (q: number) => (overrideArms ? { armL: lerpArm(DOWN, [110, 520, 95, 610], q, -1), armR: lerpArm(DOWN, [110, 520, 95, 610], q, 1) } : {});
  if (k < 0.5) {
    const e = easeInOutSine(k / 0.5);
    return { dip: 110 * e, squash: 1 - 0.04 * e, ...hands(e) };
  }
  const e = easeInOutSine((k - 0.5) / 0.5);
  return { legs: 'sit', dip: -85 * (1 - e), ...hands(1) };
}

// ------------------------------------------------------------------------------------------------ speech

/** Speech from syllable times ([start, end] s): the mouth opens and closes on each syllable (shapes vary), the head
 *  nods a little on the first syllable of each word (`stress`), the body lifts on the stress. */
export function speak(t: number, syll: [number, number][], stress: number[] = []): Partial<Pose> {
  for (let i = 0; i < syll.length; i++) {
    const [a, b] = syll[i];
    if (t >= a && t < b) {
      const u = (t - a) / (b - a);
      const open = Math.sin(Math.PI * u);
      const st = stress.includes(i);
      return { talk: 1 + Math.round(open * (1 + (i % 3))), tilt: st ? 0.05 * open : 0.015 * open, dip: st ? -4 * open : 0 };
    }
  }
  return {};
}

/** A listener: a slow nod (or two) when the speaker ends a phrase (phrase end times). */
export function listen(t: number, phraseEnds: number[], seed = 1): Partial<Pose> {
  for (const e of phraseEnds) {
    const x = t - e;
    if (x > 0 && x < 0.6) return { tilt: 0.09 * Math.sin((x / 0.6) * Math.PI * 2) * (hash1(seed) > 0.5 ? 1 : 0.7), dip: 4 * Math.sin((x / 0.6) * Math.PI) };
  }
  return {};
}

/** Syllable times for a line of `words` spread over [t0, t1] (a dummy speaker, or a speaker without word times):
 *  returns the syllables and the indexes of each word's first one. */
export function syllables(text: string, t0: number, t1: number): { syll: [number, number][]; stress: number[] } {
  const words = text.split(/\s+/).filter(Boolean);
  const counts = words.map((w) => Math.max(1, (w.toLowerCase().match(/[aeiouy]+/g) ?? []).length));
  const n = counts.reduce((a, b) => a + b, 0);
  const d = (t1 - t0) / n;
  const syll: [number, number][] = [];
  const stress: number[] = [];
  let k = 0;
  for (const c of counts) {
    stress.push(k);
    for (let j = 0; j < c; j++, k++) syll.push([t0 + k * d, t0 + k * d + d * 0.85]);
  }
  return { syll, stress };
}

// ------------------------------------------------------------------------------------------------ helpers

/** Turn (-1..1) for a head looking at a world point from `at`, as the camera sees it. */
export function turnToward(at: THREE.Vector3, target: THREE.Vector3, camRight: THREE.Vector3, amt = 0.7) {
  return Math.max(-0.85, Math.min(0.85, target.clone().sub(at).normalize().dot(camRight) * amt));
}

/** Merge pose parts: dip, bob, lean, tilt, turn and look add; squash multiplies; everything else, last wins. */
export function compose(base: Pose, ...parts: (Partial<Pose> | null | undefined)[]): Pose {
  const o: Pose = { ...base };
  for (const p of parts) {
    if (!p) continue;
    for (const [k, v] of Object.entries(p) as [keyof Pose, unknown][]) {
      if (v === undefined) continue;
      if (k === 'dip' || k === 'bob' || k === 'lean' || k === 'tilt' || k === 'turn' || k === 'look') (o as unknown as Record<string, unknown>)[k] = ((o[k] as number) ?? 0) + (v as number);
      else if (k === 'squash') o.squash = (o.squash ?? 1) * (v as number);
      else if (k === 'blink') o.blink = o.blink || (v as boolean);
      else (o as unknown as Record<string, unknown>)[k] = v;
    }
  }
  return o;
}
