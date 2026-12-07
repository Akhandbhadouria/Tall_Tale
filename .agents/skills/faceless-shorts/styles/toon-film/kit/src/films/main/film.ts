// toon-film's template film (copied to every new project as films/main by tools/new_toon_film.py). From the starter film: one place, one actor, four shots (the first two joined into one camera move), 8.5 s, in a day
// look and a night look (StarterDay and StarterNight run this same file). A TEMPLATE to start a new film from: the machinery is the worked example's
// (films/mill/film.ts) cut to the minimum; the place, the actor and the shots are placeholders.
// Change for your story (marked YOURS): W (your words), the cast in the constructor, the shot list, and the light
// in looks.ts and the sets in world.ts.
// Keep: the Shot fields, the camera helpers, join(), frame()'s motion blur and dissolves, the ink pass and the grade.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Pose } from '../../engine/cast';
import { compose, faceTrack, gestureTrack, idle, jump, listen, travel } from '../../engine/motion'; // body mechanics: travel, jump, sit, gestureTrack, faceTrack, speak (STYLE.md, "Movement")
import { check, dolly, fit, FitKind, occluded, report } from '../../engine/framing'; // the safe-area guard (STYLE.md, "Framing")
import { adoptHeightFog, HFOG, installHeightFog, PaintedSky } from '../../engine/sets'; // toon-sets: .agents/skills/toon-sets/SKILL.md
import { easeInOutCubic, easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../engine/util';
import { Word } from '../../types';
import { buildWorld, LAMP, MARK, MOON_SKY, World } from './world';
import { EnvKind, Look, LOOKS, Mode, skyLight, TRIM } from './looks';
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
  /** the framing guard (engine/framing.ts): what of each subject must stay inside the Shorts safe area. 'full' feet
   *  to hat, 'medium' hips to hat, 'close' chest to hat (the default: 'medium'); false turns it off (an insert, a
   *  deliberate crop). The camera dollies straight back along its aim until it fits. */
  fit?: FitKind | false;
  /** who the guard holds in frame (default: everyone placed); anyone else may cross the edge as an entrance */
  subjects?: (t: number) => string[];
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

// ---------------------------------------------------------------- the word times we cut on (YOURS: your words)
// toon-film: words.json comes from the project's own voice (tools/render_toon_film.py --stage words: build_dual_audio's
// Whisper timings, each word with its script line). This template cuts once per line so ANY script renders on day one;
// a real film replaces W and shots() with its own beats (worked example: films/shadow/film.ts).
type LWord = Word & { line?: number };
const WORDS = words as LWord[];
/** When the nth saying of a word starts, in words.json. It throws if the word isn't there. */
export function at(w: string, n = 0) {
  const hit = WORDS.filter((x) => x.w === w)[n];
  if (!hit) throw new Error(`main: "${w}" (#${n}) is not in words.json: update W in film.ts`);
  return hit.s;
}
/** The script's lines, from the words' line numbers (or the sentence ends when the words carry none). */
function linesOf(): { s: number; e: number }[] {
  const out: { s: number; e: number }[] = [];
  let cur: LWord[] = [];
  WORDS.forEach((x, i) => {
    cur.push(x);
    const nx = WORDS[i + 1];
    const brk = !nx || (x.line !== undefined ? nx.line !== x.line : /[.!?]/.test(x.p));
    if (brk) {
      out.push({ s: cur[0].s, e: cur[cur.length - 1].e });
      cur = [];
    }
  });
  return out;
}
const LINES = linesOf();
const W = {
  open: 0,
  end: WORDS[WORDS.length - 1].e + 0.6, // build_dual_audio's outro is 0.6 s
};
export const DURATION = Math.max(W.end, timing.duration ?? 0);

/** Lip sync on the words (a new mouth shape every 2 frames inside a word), a closed smile between. */
function mouth(t: number) {
  for (const x of WORDS) {
    if (t < x.s - 0.03 || t >= x.e) continue;
    const k = Math.floor((t - x.s + 0.03) * 15);
    const h = Math.abs(Math.sin(k * 12.9898 + x.s * 78.233) * 43758.5453) % 1;
    return k === 0 ? 2 : h < 0.4 ? 3 : h < 0.65 ? 2 : h < 0.85 ? 4 : 1;
  }
  return 1;
}

const HEAD = MARK.clone().add(V(0, 1.24, 0));
const WALK_TO = V(1.75, 0, 2.05);
const FACES: Pose['face'][] = ['smug', 'determined', 'shock', 'smirk', 'worried', 'laugh'];
const ARMS: Pose['arms'][] = ['hips', 'shrug', 'flail', 'point', 'cross', 'up'];

/** The template shot list: one camera setup per script line, four setups in turn, every other cut joined into a
 *  camera move (the reference cuts 12 to 19 times a minute, not once a line). YOURS: replace with the story's shots. */
function shots(L: Look): Shot[] {
  const setups: ((a: number, b: number, i: number) => Shot)[] = [
    (a, b, i) => ({
      id: `wide ${i}`, a, b, look: L, hand: 0.4,
      cam: (t) => {
        const k = easeInOutSine(remap(t, a, b));
        return { pos: drift(V(5.6, 3.1, 8.6).lerp(V(2.6, 1.55, 6.3), k), t), tgt: V(1.0, 2.6, 0).lerp(V(0.3, 1.25, 1.3), k), fov: lerp(54, 44, k) };
      },
      // motion.ts: a gesture that springs in, a nod at the line's end
      act: (t, f) => f.put('host', MARK, compose({ face: FACES[i % FACES.length], turn: 0.3, look: 0.4 }, gestureTrack(t, [[a - 1, 'down'], [a + 0.1, ARMS[i % ARMS.length]!]]), listen(t, [b - 0.7], i))),
    }),
    (a, b, i) => ({
      id: `close-up ${i}`, a, b, look: L, aperture: 4, shutterMax: 0.25, fit: 'close', // a reaction: chest to hat, never tighter
      cam: (t) => ({ pos: move(t, a, b, HEAD.clone().add(V(1.55, 0.05, 1.55)), HEAD.clone().add(V(1.32, 0.02, 1.32)), easeInOutSine), tgt: HEAD.clone().add(V(0, -0.14, 0)), fov: 40 }),
      // motion.ts: the expression changes behind a blink half way through (a reaction, not one held face)
      act: (t, f) => f.put('host', MARK, compose({ face: FACES[i % FACES.length], turn: -0.2, talk: mouth(t) }, faceTrack(t, [[a, FACES[i % FACES.length]], [(a + b) / 2, FACES[(i + 2) % FACES.length]]], i), gestureTrack(t, [[a - 1, 'hips'], [a + 0.1, ARMS[i % ARMS.length]!]]))),
    }),
    (a, b, i) => ({
      id: `low angle ${i}`, a, b, look: L, hand: 1.4, fit: 'full', // movement: feet to hat
      cam: (t) => ({ pos: move(t, a, b, V(-1.9, 0.45, 5.0), V(-1.4, 0.5, 4.7)), tgt: move(t, a, b, MARK.clone().lerp(LAMP, 0.4).setY(1.7), LAMP.clone().lerp(WALK_TO, 0.35).setY(2.2)), fov: 54 }),
      // motion.ts travel(): legs stepping at the speed the body moves (no sliding), arms swinging, a bounce on each
      // step, a lean into the walk, a settle on arrival; then a pointing gesture springs in
      act: (t, f) => {
        const right = V(1, 0, 0).applyQuaternion(f.core.camera.quaternion);
        const m = travel(t, { from: MARK, to: WALK_TO, t0: a + 0.2, t1: b - 0.6 }, right, 1.5);
        const face = { face: FACES[i % FACES.length], turn: 0.5 } as Pose;
        f.put('host', m.pos, m.moving ? compose(face, m.pose) : compose(face, m.pose, gestureTrack(t, [[a, 'down'], [b - 0.55, 'point']])));
      },
    }),
    (a, b, i) => ({
      id: `pull back ${i}`, a, b, look: L, hand: 0.5,
      cam: (t) => ({ pos: move(t, a, b + 0.4, V(4.2, 1.6, 7.0), V(5.2, 3.4, 12.0), easeOutCubic), tgt: move(t, a, b + 0.4, V(2.1, 1.7, 1.8), V(1.2, 2.9, -1.0), easeOutCubic), fov: 50 }),
      // motion.ts jump(): anticipation, take-off, air, landing squash, recovery (lift its y onto the feet)
      act: (t, f) => {
        const j = jump(t, a + 0.3, { height: 0.35, air: 0.4 });
        f.put('host', WALK_TO.clone().setY(j?.y ?? 0), compose({ face: FACES[i % FACES.length], turn: 0.2 }, gestureTrack(t, [[a - 1, 'point'], [a + 0.1, 'up']]), j?.pose));
      },
    }),
  ];
  const S: Shot[] = LINES.map((ln, i) => setups[i % setups.length](i === 0 ? W.open : ln.s - 0.05, i + 1 < LINES.length ? LINES[i + 1].s - 0.05 : W.end, i));
  // join every other cut into a camera move (a line about 3 s long: one cut a line would be about 20 a minute)
  for (let i = S.length - 2; i >= 0; i -= 2) joinAt(S, S[i].id, S[i].b);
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
type Who = 'host'; // YOURS: one name per character

export class Film {
  core: Core;
  scene = new THREE.Scene();
  world: World;
  sky = new PaintedSky(); // toon-sets: the painterly sky (Sky's uniforms + .paint(look.paint))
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

  static create(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    return new Film(canvas, o, mode);
  }

  private constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, mode: Mode) {
    this.core = new Core(canvas, o);
    installHeightFog(); // toon-sets: fog thicker near the ground (Look.hfog)
    this.shots = shots(LOOKS[mode]);
    this.trim = TRIM[mode];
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
    this.sky.mat.uniforms.uMoonDir.value.copy(MOON_SKY);
    this.world = buildWorld(s);
    // YOURS: the cast. Dress every character for the story (STYLE.md, "Wardrobe"): a full `toon` look with a
    // garment pattern, sleeves, a collar or neck piece, a hat and one detail that tells their job or role
    this.cast = {
      host: new Actor({ body: '#3f8a6a', shirt: '#f3efe6', hat: 'flatcap', hatColor: '#6a3e5e', hair: '#c9844a', scarf: '#f2b33c', scarfDots: '#fff4d8', blush: true, height: 1.5, seed: 31,
        toon: { body: '#3F8A6A', pattern: 'shirt', collarCol: '#F3EFE6', sleeve: 'rolled', neck: 'tie', neckCol: '#F2B33C', hat: 'schoolcap', hatCol: '#6A3E5E', band: '#F2B33C', hair: 'sideTufts', hairCol: '#C9844A', blush: true } }),
    };
    for (const a of Object.values(this.cast)) {
      s.add(a.mesh, a.blob);
      a.hide();
    }
    adoptHeightFog(s);
    this.core.collect(s); // last: every mesh built so far gets its normal material for the ink pass
  }

  /** Place a character with its feet at p, facing the camera, in a Pose (engine/cast.ts: face, arms, turn, walk, talk). */
  put(who: Who, p: THREE.Vector3, pose: Pose, flip = false) {
    const a = this.cast[who];
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (this.redraw) a.draw(this.alive(who, pose)); // drawn once a frame, not per motion-blur subframe
    this.placed.add(who);
  }

  /** Nobody is ever still: breathing, a weight shift, a drifting head and blinks (motion.ts idle), each on its own seed. */
  private alive(who: Who, pose: Pose): Pose {
    // engine/motion.ts idle(): breathing over planted feet, a weight shift, a drifting head and seeded blinks, each
    // actor on its own seed. Walking, running, jumping, sitting, gestures and faces over time: build them in act()
    // with motion.ts (travel, jump, sit, gestureTrack, faceTrack, speak) and pass the composed pose to put()
    const seed = 1 + Object.keys(this.cast).indexOf(who) * 3;
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    const life = idle(this.curT, seed, pose.walk !== undefined || pose.legs ? 0.4 : 1);
    if (closed) life.blink = false;
    return compose(pose, life);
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
    this.sky.paint(look.paint); // toon-sets: clouds, sun glow, horizon haze, stars per look
    HFOG.k.value = look.hfog;
    HFOG.top.value = look.hfogTop;
    for (const f of this.world.far) f.setTint(look.far.sil, look.fog, look.far.k, look.far.windows); // the far layer sits in the haze
    // the set's practicals (YOURS: whatever your set lights up)
    const w = this.world;
    w.lampLight.intensity = 10 * look.lamp; // decay 2 (world.ts): it pools on the wall and the cobbles, the rest stays blue
    w.lampGlass.emissiveIntensity = 3.2 * look.lamp;
    w.windowGlass.emissiveIntensity = 1.3 * look.lamp;
    w.windowGlass.color.set(look.lamp > 0 ? '#2a2420' : '#6a7480'); // at night the room glows; by day it's dim glass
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
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    // the framing guard: dolly back until the subjects sit inside the Shorts safe area, smoothed over +-0.3 s so the
    // camera eases out ahead of a jump or a raised arm, then turn the cast to the moved lens
    if (!tc && p.fit !== false) {
      const pull = this.pullAt(shot, t);
      if (pull > 1.0005) {
        cam.pos = dolly(cam, pull).pos; // never under the ground
        this.aim(this.core.camera, cam);
        for (const k of this.placed) this.cast[k].faceCamera(cam.pos);
      }
      if (this.redraw) {
        const subj = this.subjectsOf(p, t);
        const r = check(cam, subj.map((k) => this.cast[k]), p.fit ?? 'medium', this.core.W / this.core.H);
        report(t, p.id, { pull, forced: pull >= 2.55, m: r.m, edge: r.edge }, occluded(cam, this.scene, subj.map((k) => this.cast[k])), subj);
      }
    }
    this.sky.mat.uniforms.uTime.value = t; // the clouds drift
    this.world.update(t); // toon-sets: everything that moves in the set (smoke, water, screens, dust)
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

  private subjectsOf(p: Shot, t: number): Who[] {
    const all = [...this.placed];
    return p.subjects ? (p.subjects(t) as Who[]).filter((k) => this.placed.has(k)) : all;
  }
  /** How far the guard pulls the camera back at t: the widest pull needed within +-0.3 s (inside the same part),
   *  tapering, so the move starts early and never jerks. Runs the shot's act without drawing. */
  private pullAt(shot: Shot, t: number) {
    const keepRedraw = this.redraw;
    const keepT = this.curT;
    this.redraw = false;
    let best = 1;
    for (let d = -0.3; d <= 0.301; d += 0.1) {
      const tt = Math.max(shot.a, Math.min(shot.b - 1e-3, t + d));
      const p = shot.part ? shot.part(tt) : shot;
      if (p.fit === false) continue;
      const c = handheld(shot.cam(tt), tt, p.hand ?? 1);
      this.aim(this.core.camera, c);
      this.placed.clear();
      this.curT = tt;
      p.act?.(tt, this);
      const subj = this.subjectsOf(p, tt);
      const r = fit(c, subj.map((k) => this.cast[k]), p.fit ?? 'medium', this.core.W / this.core.H);
      const w = Math.abs(d) / 0.3;
      best = Math.max(best, r.pull * (1 - 0.3 * w) + 0.3 * w);
    }
    // put the frame's own state back
    this.redraw = keepRedraw;
    this.curT = keepT;
    const c = handheld(shot.cam(t), t, (shot.part ? shot.part(t) : shot).hand ?? 1);
    this.aim(this.core.camera, c);
    this.placed.clear();
    const p = shot.part ? shot.part(t) : shot;
    p.act?.(t, this);
    return best;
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
