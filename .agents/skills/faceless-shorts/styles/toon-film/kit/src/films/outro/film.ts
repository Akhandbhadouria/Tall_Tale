// The subscribe outro, played after every Toon Film (tools/build_outro.py renders it once and render_toon_film.py
// appends it). Kid 1 shouts "subscribe to the video", the chief smacks him and corrects him ("the CHANNEL"), the kid
// says sorry and gets it right, a cursor clicks the giant button, confetti. The machinery is the starter's.
// Times come from timing.json, written by tools/build_outro.py from the three recorded lines.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { Sky } from '../../engine/sky';
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { BUTTON, buildWorld, CHIEF, CHIEF_ASIDE, CHIEF_IN, KID, World } from './world';
import { EnvKind, Look, skyLight } from '../starter/looks';
import { STAGE, STAGE_TRIM } from './looks';
import words from './words.json';
import timing from './timing.json';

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
  if (i < 0 || i + 1 >= L.length) throw new Error(`starter: no shot "${id}" with a shot after it to join`);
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

// ---------------------------------------------------------------- times (tools/build_outro.py writes timing.json)
type Line = [number, number];
const T = timing as { kid: Line; slap: number; chief: Line; kid2: Line; click: number; end: number };
export const DURATION = T.end;
type Spoken = Word & { who?: string };
const WORDS = words as Spoken[];

/** Lip sync for whoever says the word at t (the starter's viseme), a closed mouth otherwise. */
function mouth(t: number, who: string) {
  for (const x of WORDS) {
    if (x.who !== who || t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 0;
}

const KID_HEAD = KID.clone().add(V(0, 0.8, 0));
const CHIEF_HEAD = CHIEF.clone().add(V(0, 1.3, 0));

/** The chief: walks in from the right while the kid shouts, winds up and smacks him on "slap", then scolds. */
function chiefPose(t: number): [THREE.Vector3, Pose] {
  const k = easeInOutSine(remap(t, T.kid[0] + 0.7, T.slap - 0.4));
  const walking = k > 0 && k < 1;
  const p = CHIEF_IN.clone().lerp(CHIEF, k);
  if (t < T.slap - 0.4) return [p, { face: 'angry', arms: 'down', walk: walking ? t * 1.8 : undefined, turn: -0.4, look: -0.8 }];
  if (t < T.slap + 0.35) {
    // the wind-up (arm high) then the smack (arm down on the kid's crown)
    const ph = t < T.slap - 0.08 ? 0.25 : 0.25 + 0.5 * easeOutCubic(remap(t, T.slap - 0.08, T.slap));
    return [p, { face: 'angry', arms: 'hammer', phase: ph, armsFrom: 'down', armsK: smoothstep(T.slap - 0.4, T.slap - 0.15, t), turn: -0.5, look: -1, emanata: t > T.slap ? 1 - remap(t, T.slap, T.slap + 0.35) : 0 }];
  }
  if (t < T.kid2[0]) {
    const talk = mouth(t, 'chief');
    return [p, { face: t > T.chief[0] + (T.chief[1] - T.chief[0]) * 0.55 ? 'angry' : 'determined', arms: 'point', armsFrom: 'hammer', armsK: smoothstep(T.slap + 0.35, T.slap + 0.7, t), turn: -0.5, look: -0.9, talk, emanata: t > T.chief[1] - 0.9 && t < T.chief[1] ? 0.8 : 0 }];
  }
  // he steps aside (arms crossed) while the kid says sorry, clearing the label for the click
  const ka = easeInOutSine(remap(t, T.kid2[0] + 0.1, T.kid2[0] + 0.9));
  const pa = CHIEF.clone().lerp(CHIEF_ASIDE, ka);
  if (t < T.click + 0.1) return [pa, { face: 'smug', arms: 'cross', armsFrom: 'point', armsK: smoothstep(T.kid2[0], T.kid2[0] + 0.4, t), turn: -0.3, look: -0.6, walk: ka > 0 && ka < 1 ? t * 1.6 : undefined }];
  return [pa, { face: 'laugh', arms: 'up', armsFrom: 'cross', armsK: smoothstep(T.click + 0.1, T.click + 0.4, t), turn: 0, bob: -10 * Math.abs(Math.sin((t - T.click) * 7)) }];
}

/** Kid 1: shouts the wrong thing (bouncing, arms up), gets smacked, rubs his head through the telling-off, says sorry
 *  sheepishly, gets it right, then jumps for joy when the button is clicked. */
function kidPose(t: number): Pose {
  if (t < T.slap) {
    const hop = -18 * Math.abs(Math.sin(t * 8));
    return { face: t < T.kid[0] ? 'happy' : 'laugh', arms: 'up', armsFrom: 'down', armsK: smoothstep(0, 0.35, t), turn: 0.15, look: 0.2, talk: mouth(t, 'kid'), bob: hop };
  }
  if (t < T.slap + 0.6) {
    const k = remap(t, T.slap, T.slap + 0.6);
    return { face: 'shock', arms: 'raise', armsFrom: 'up', armsK: smoothstep(T.slap, T.slap + 0.12, t), shake: 10 * (1 - k) * Math.sin(t * 90), tilt: -0.18 * (1 - k), emanata: 1 - k, squash: 1 - 0.08 * (1 - k), look: 0.6 };
  }
  if (t < T.kid2[0]) return { face: 'worried', arms: 'raise', turn: 0.35, look: 0.9, tilt: -0.06 };
  if (t < T.click + 0.1) {
    const got = t > T.kid2[0] + (T.kid2[1] - T.kid2[0]) * 0.4; // "...subscribe to the channel!"
    return { face: got ? 'laugh' : 'worried', arms: got ? 'point' : 'raise', armsFrom: 'raise', armsK: got ? smoothstep(T.kid2[0] + 0.9, T.kid2[0] + 1.2, t) : 1, turn: got ? 0.1 : 0.3, look: got ? 0 : 0.5, talk: mouth(t, 'kid2'), tilt: got ? 0 : -0.08 };
  }
  const air = Math.abs(Math.sin((t - T.click) * 6.5));
  return { face: 'laugh', arms: 'up', armsFrom: 'point', armsK: smoothstep(T.click + 0.05, T.click + 0.3, t), legs: air > 0.5 ? 'jump' : undefined, bob: -30 * air, turn: 0 };
}

function shots(L: Look): Shot[] {
  const both = (t: number, f: Film) => {
    f.put('kid', KID, kidPose(t));
    const [p, pose] = chiefPose(t);
    f.put('chief', p, pose, t < T.click + 0.1); // flipped while he faces the kid, to his right
  };
  const S: Shot[] = [
    {
      // the kid big in the frame, the button behind him; a slow push in while the chief walks in from the right
      id: 'kid shouts', a: 0, b: T.slap, look: L, hand: 0.8,
      cam: (t) => ({ pos: drift(move(t, 0, T.slap, KID.clone().add(V(0.45, 1.25, 4.1)), KID.clone().add(V(0.35, 1.15, 3.45))), t), tgt: KID.clone().add(V(0.2, 0.98, -1.0)), fov: 46 }),
      act: both,
    },
    {
      // the telling-off: a lower two-shot, the chief towering; it creeps in on him for "CHANNEL"
      id: 'chief scolds', a: T.slap, b: T.kid2[0] - 0.1, look: L, hand: 1.1,
      cam: (t) => ({ pos: drift(move(t, T.slap, T.chief[1], V(0.85, 0.95, 3.5), V(0.55, 1.1, 2.75)), t), tgt: move(t, T.slap, T.chief[1], V(-0.1, 1.1, -0.2), CHIEF_HEAD.clone().add(V(-0.2, -0.15, 0))), fov: 46 }),
      act: both,
    },
    {
      // the sheepish sorry: close on the kid, the chief's arms crossed behind
      id: 'kid sorry', a: T.kid2[0] - 0.1, b: T.click - 0.7, look: L, hand: 0.9, aperture: 3,
      cam: (t) => ({ pos: drift(move(t, T.kid2[0], T.click - 0.7, KID_HEAD.clone().add(V(-0.35, -0.05, 1.75)), KID_HEAD.clone().add(V(-0.2, -0.06, 1.45))), t), tgt: KID_HEAD.clone().add(V(0.12, -0.05, 0)), fov: 34 }),
      act: both,
    },
    {
      // the click: on the button's label, the cursor flies in and taps
      id: 'click', a: T.click - 0.7, b: T.click + 0.35, look: L, hand: 0.5, shutterMax: 0.3,
      cam: (t) => ({ pos: move(t, T.click - 0.7, T.click + 0.35, BUTTON.clone().add(V(0.1, 1.0, 5.4)), BUTTON.clone().add(V(0.05, 0.9, 4.7))), tgt: BUTTON.clone().add(V(0.0, 0.45, 0)), fov: 46 }),
      act: both,
    },
    {
      // the party: pull back and rise over the stage, confetti and fireworks
      id: 'celebrate', a: T.click + 0.35, b: T.end, look: L, hand: 0.6,
      cam: (t) => ({ pos: move(t, T.click + 0.35, T.end + 0.3, V(0.35, 1.6, 4.8), V(0.3, 2.5, 7.2), easeOutCubic), tgt: move(t, T.click + 0.35, T.end + 0.3, V(0.2, 1.1, -0.6), V(0.15, 1.6, -1.2), easeOutCubic), fov: 50 }),
      act: both,
    },
  ];
  joinAt(S, 'kid shouts', T.slap, 0.8);
  joinAt(S, 'kid sorry', T.click - 0.7, 0.8);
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
type Who = 'kid' | 'chief';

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
  private placed = new Set<Who>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    return new Film(canvas, o);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.shots = shots(STAGE);
    this.trim = STAGE_TRIM;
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
    // the channel's outro pair, dressed (STYLE.md, "Wardrobe"): the schoolboy and the chief from The Cows With Eyes
    this.cast = {
      kid: new Actor({ body: '#d8b866', shirt: '#f4ebd0', hat: 'cap', hatColor: '#2f6fb0', hair: '#2a1a14', height: 1.0, blush: true, seed: 31,
        toon: { body: '#D8B866', pattern: 'shirt', collarCol: '#F4EBD0', sleeve: 'short', hat: 'schoolcap', hatCol: '#2F6FB0', neck: 'tie', neckCol: '#2F6FB0', blush: true } }),
      chief: new Actor({ body: '#7a2e34', shirt: '#5a1f26', hat: 'none', hatColor: '#c8383a', hair: '#2a1a14', height: 1.62, seed: 21,
        toon: { body: '#7A2E34', pattern: 'greatcoat', patCol: '#5A1F26', collarCol: '#5A1F26', btnCol: '#F2C14E', sleeve: 'long', cuffCol: '#F2C14E', hem: 90, epaulettes: true, aiguillette: true, sash: 'leopard', hat: 'pillbox', band: '#C8383A', extra: ['mustache'], mustacheCol: '#2A1A14' } }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s); // last: every mesh built so far gets its normal material for the ink pass
  }

  /** Place a character with its feet at p, facing the camera, in a Pose (engine/cast.ts: face, arms, turn, walk, talk). */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose)); // drawn once a frame, not per motion-blur subframe
    this.placed.add(who);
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
    for (const a of Object.values(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0); // a warm rim from a fire (mill's blast): off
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
    this.curT = t;
    p.act?.(t, this);
    this.world.update(t, this.core.camera, T);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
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
