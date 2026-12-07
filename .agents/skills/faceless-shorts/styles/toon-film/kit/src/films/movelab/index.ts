// MoveLab: the cast's movement test bench (Dec 2026). 20 s on the toon-sets street, two dressed characters, every
// body mechanic engine/motion.ts has and the framing guard (engine/framing.ts) on every frame:
//   0-3 idle (breathing, weight shift, blinks, looking round) . 3-6 walk . 6-8.6 run and jump a crate .
//   8.6-11 sit on a bench and stand . 11-14 gestures (wave, point, shrug, hips, thumbs up, facepalm, clap) while the
//   second character walks in . 14-17 expressions in close-up . 17-20 a talk (beats, nods), then both wave.
// The labels at the top name each test. Render stills with the framing log and check them:
//   node scripts/stills.mjs 45 120 ... --id MoveLab --nocaps --out out/movelab --log out/movelab/framing.log
//   node scripts/render.mjs --id MoveLab --name dummy --log out/movelab/framing.log
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { Actor, Face, Pose } from '../../engine/cast';
import { adoptHeightFog, buildStreet, rbox, SetBuild, SetStage, sign, surface } from '../../engine/sets';
import { compose, faceTrack, Gesture, gestureTrack, idle, jump, listen, sit, speak, syllables, travel, turnToward } from '../../engine/motion';
import { CamLike, check, dolly, fit, FitKind, occluded, report } from '../../engine/framing';
import { easeInOutCubic, easeInOutSine, lerp, noise1, remap } from '../../engine/util';
import { FilmDef, FilmEngine, Word } from '../../types';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const DUR = 20;
const Z = -4.6; // the line the action runs along (just behind the street's stop line, on the asphalt)
const CRATE = V(1.7, 0, Z - 0.05);
const BENCH = V(3.7, 0, Z - 0.3);
const SEAT = V(3.7, 0, Z); // her feet when seated: in front of the seat

// ---------------------------------------------------------------- blocking: where each character is, in what pose
type Who = 'maya' | 'viktor';
const WALK = { from: V(-3.4, 0, Z), to: V(-0.4, 0, Z), t0: 3.0, t1: 6.0, gait: 'walk' as const };
const RUN = { from: V(-0.4, 0, Z), to: V(3.7, 0, Z), t0: 6.05, t1: 8.15, gait: 'run' as const };
const VWALK = { from: V(-3.6, 0, Z - 0.3), to: V(2.15, 0, Z - 0.3), t0: 11.2, t1: 14.0, gait: 'walk' as const };
const AIR = 0.5;
/** the jump starts so she is at the top over the crate */
const JUMP_T0 = (() => {
  const right = V(1, 0, 0);
  let tc = RUN.t0;
  for (let t = RUN.t0; t < RUN.t1; t += 0.005) if (travel(t, RUN, right).pos.x >= CRATE.x) { tc = t; break; }
  return tc - 0.28 - AIR / 2;
})();

const MAYA_FACES: [number, Face][] = [
  [0, 'neutral'], [1.6, 'happy'], [3.0, 'determined'], [6.0, 'determined'], [JUMP_T0 + 0.3, 'shock'], [8.2, 'laugh'], [8.9, 'neutral'],
  [9.7, 'sleepy'], [10.3, 'happy'], [11.0, 'happy'], [12.0, 'worried'], [12.5, 'smug'], [13.0, 'happy'], [13.4, 'worried'], [13.7, 'laugh'],
  [14.05, 'happy'], [14.45, 'shock'], [14.85, 'angry'], [15.25, 'sad'], [15.65, 'cry'], [17.0, 'neutral'], [18.5, 'smug'], [19.4, 'happy'],
];
const VIK_FACES: [number, Face][] = [
  [0, 'neutral'], [14.0, 'smug'], [15.65, 'laugh'], [16.05, 'panic'], [16.45, 'smug'], [16.75, 'proud'], [17.0, 'determined'], [18.5, 'neutral'], [19.4, 'happy'],
];
const MAYA_ARMS: [number, Gesture][] = [
  [0, 'down'], [8.6, 'down'], [11.0, 'wave'], [11.55, 'point'], [12.05, 'shrug'], [12.5, 'hips'], [13.0, 'thumbs'], [13.4, 'facepalm'], [13.75, 'clap'],
  [14.1, 'down'], [14.45, 'up'], [14.85, 'hips'], [15.25, 'down'], [15.65, 'belly'], [16.2, 'down'], [18.5, 'point'], [19.05, 'down'], [19.4, 'wave2'],
];
const VIK_ARMS: [number, Gesture][] = [[0, 'down'], [14.2, 'cross'], [15.65, 'belly'], [16.05, 'flail'], [16.45, 'hips'], [17.1, 'beat'], [18.4, 'down'], [19.4, 'wave2']];
const VLINE = syllables('so you jumped the crate and sat down', 17.1, 18.35);
const MLINE = syllables('every single bit', 18.5, 19.25);

interface Block { pos: THREE.Vector3; pose: Pose; on: boolean }
function blocking(t: number, camRight: THREE.Vector3): Record<Who, Block> {
  // Maya
  let pos = WALK.from.clone();
  let parts: (Partial<Pose> | null)[] = [idle(t, 1)];
  let lift = 0;
  if (t < 3) parts.push({ turn: 0.7 * Math.sin(remap(t, 0.4, 2.8) * Math.PI * 2) * (t > 0.4 && t < 2.8 ? 1 : 0), look: 0.8 * Math.sin(remap(t, 0.4, 2.8) * Math.PI * 2) });
  else if (t < RUN.t0) {
    const m = travel(t, WALK, camRight);
    pos = m.pos;
    parts.push(m.pose);
  } else if (t < 8.6) {
    const m = travel(t, RUN, camRight);
    pos = m.pos;
    parts.push(m.pose);
    const j = jump(t, JUMP_T0, { height: 0.75, air: AIR });
    if (j) {
      lift = j.y;
      parts.push(j.pose);
    }
  } else if (t < 11) {
    // step back to the seat, sit, a beat seated, stand
    pos = RUN.to.clone().lerp(SEAT, easeInOutSine(remap(t, 8.6, 8.9)));
    const k = t < 10.1 ? remap(t, 8.85, 9.75) : 1 - remap(t, 10.15, 10.95);
    parts.push(sit(k));
    if (t > 9.6 && t < 10.2) parts.push({ lean: -0.03, tilt: 0.08 });
  } else pos = SEAT.clone();
  const mF = faceTrack(t, MAYA_FACES, 1);
  const mA = t >= 8.6 ? gestureTrack(t, MAYA_ARMS) : {};
  const mayaSpeak = speak(t, MLINE.syll, MLINE.stress);
  const mayaListen = listen(t, [17.6, 18.35], 2);
  const vik = viktor(t, camRight);
  if (t >= 17) parts.push({ turn: turnToward(pos, vik.pos, camRight, 0.8) });
  if (t >= 14 && t < 17) parts.push({ turn: 0.15 }); // face the camera in the close-ups
  const maya = compose({ face: 'neutral' }, mF, ...(t < 8.6 ? [] : [mA]), ...parts, mayaSpeak, mayaListen);
  const mp = pos.clone();
  mp.y += lift;
  return { maya: { pos: mp, pose: maya, on: true }, viktor: vik };
}
function viktor(t: number, camRight: THREE.Vector3): Block {
  if (t < VWALK.t0) return { pos: VWALK.from, pose: { face: 'neutral' }, on: false };
  const m = travel(t, VWALK, camRight, 1.72);
  const parts: (Partial<Pose> | null)[] = [idle(t, 4), m.pose];
  if (t >= 14 && t < 17) parts.push({ turn: -0.15 });
  if (t >= 17) parts.push({ turn: turnToward(m.pos, SEAT, camRight, 0.8) });
  const pose = compose({ face: 'neutral' }, faceTrack(t, VIK_FACES, 4), ...(m.moving ? [] : [gestureTrack(t, VIK_ARMS)]), ...parts, speak(t, VLINE.syll, VLINE.stress), listen(t, [19.25], 5));
  return { pos: m.pos, pose, on: true };
}

// ---------------------------------------------------------------- the camera: always moving; each part a fit kind
interface CamKey { a: number; b: number; kind: FitKind; who?: (t: number) => Who[]; label: string; cam: (t: number, B: Record<Who, Block>) => CamLike }
const follow = (B: Record<Who, Block>, who: Who) => B[who].pos.clone().setY(0);
const CAMS: CamKey[] = [
  { a: 0, b: 3, kind: 'full', label: 'idle', cam: (t) => ({ pos: V(-3.4, 1.15, Z + 3.3).lerp(V(-3.0, 1.05, Z + 2.9), easeInOutSine(t / 3)), tgt: V(-3.4, 0.95, Z), fov: 50 }) },
  { a: 3, b: 6, kind: 'full', label: 'walk', cam: (t, B) => { const p = follow(B, 'maya'); return { pos: p.clone().add(V(0.5, 1.1, 3.4)), tgt: p.clone().add(V(0.35, 0.85, 0)), fov: 50 }; } },
  { a: 6, b: 8.6, kind: 'full', label: 'run', cam: (t) => { const k = easeInOutSine(remap(t, 6, 8.6)); return { pos: V(lerp(0.1, 3.0, k), 1.05, Z + 3.7), tgt: V(lerp(0.4, 3.2, k), 0.95, Z), fov: 50 }; } },
  { a: 8.6, b: 11, kind: 'full', label: 'sit', cam: (t) => ({ pos: V(3.3, 1.05, Z + 3.2).lerp(V(3.1, 0.95, Z + 2.8), easeInOutSine(remap(t, 8.6, 11))), tgt: V(3.6, 0.8, Z), fov: 48 }) },
  { a: 11, b: 14, kind: 'medium', who: () => ['maya'], label: 'gestures', cam: (t) => { const k = easeInOutSine(remap(t, 11, 14)); return { pos: V(lerp(3.9, 3.3, k), 1.2, Z + lerp(2.7, 3.4, k)), tgt: V(lerp(3.65, 3.45, k), 1.05, Z), fov: 48 }; } },
  { a: 14, b: 17, kind: 'close', who: (t) => (t < 15.35 ? ['maya'] : t > 15.95 ? ['viktor'] : []), label: 'faces', cam: (t, B) => {
    const k = easeInOutCubic(remap(t, 15.35, 15.95));
    const who = follow(B, 'maya').lerp(follow(B, 'viktor'), k);
    const h = lerp(1.25, 1.4, k);
    return { pos: who.clone().add(V(0.3 + 0.05 * Math.sin(t), h + 0.05, 1.6 - 0.12 * remap(t, 14, 17))), tgt: who.clone().add(V(0, h - 0.05, 0)), fov: 40 };
  } },
  { a: 17, b: 20, kind: 'medium', label: 'talk', cam: (t) => { const k = easeInOutSine(remap(t, 17, 20)); return { pos: V(lerp(2.6, 3.1, k), 1.25, Z + lerp(4.3, 3.9, k)), tgt: V(2.95, 1.0, Z - 0.15), fov: 48 }; } },
];
const camKey = (t: number) => CAMS.find((c) => t >= c.a && t < c.b) ?? CAMS[CAMS.length - 1];

// the labels at the top: one word per test, as captions
const LABELS: [number, number, string][] = [[0, 3, 'IDLE'], [3, 6, 'WALK'], [6, 7.2, 'RUN'], [7.2, 8.6, 'JUMP'], [8.6, 9.8, 'SIT'], [9.8, 11, 'STAND'], [11, 14, 'GESTURES'], [14, 17, 'FACES'], [17, 19.4, 'TALK'], [19.4, 20, 'WAVE']];
const WORDS: Word[] = LABELS.map(([s, e, w]) => ({ w, s, e: e - 0.02, p: '' }));

class MoveLab implements FilmEngine {
  core: Core;
  scene = new THREE.Scene();
  stage: SetStage;
  build: SetBuild;
  cast: Record<Who, Actor>;
  names: Who[] = ['maya', 'viktor'];
  constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
    this.stage = new SetStage(this.scene, this.core.renderer);
    this.build = buildStreet(this.scene);
    // the test's two props: a crate to jump, a bench to sit on
    const wood = surface('wood', { base: '#9a6a3e', seed: 3 });
    const crate = rbox(0.62, 0.48, 0.55, wood, this.scene, CRATE.x, 0.24, CRATE.z, 0.03);
    crate.name = 'crate';
    const plate = sign('JUMP', { w: 0.42, h: 0.16, bg: '#f2c23a', ink: '#1a1410' });
    plate.position.set(CRATE.x, 0.3, CRATE.z + 0.28);
    this.scene.add(plate);
    const bench = new THREE.Group();
    bench.name = 'bench';
    const iron = surface('metal', { base: '#2c3138', seed: 4 });
    rbox(1.5, 0.07, 0.42, wood, bench, 0, 0.45, 0, 0.02);
    rbox(1.5, 0.32, 0.06, wood, bench, 0, 0.78, -0.2, 0.02);
    for (const sx of [-0.65, 0.65]) rbox(0.06, 0.45, 0.4, iron, bench, sx, 0.225, 0, 0.01);
    bench.position.copy(BENCH);
    this.scene.add(bench);
    this.cast = {
      maya: new Actor({ body: '#e8742a', shirt: '#f3e3c3', hat: 'none', hatColor: '#facc15', hair: '#451a03', height: 1.56, seed: 11,
        toon: { body: '#F3E3C3', head: '#FDE8D7', pattern: 'overalls', patCol: '#E8742A', sleeve: 'rolled', splat: true, belt: 'leather', hat: 'helmet', hatCol: '#FACC15', hair: 'parted', hairCol: '#451A03', blush: true } }),
      viktor: new Actor({ body: '#2b2140', shirt: '#7c3aed', hat: 'none', hatColor: '#0f0b1a', hair: '#1e1b4b', height: 1.72, seed: 22,
        toon: { body: '#2B2140', head: '#F8FAFC', pattern: 'greatcoat', patCol: '#1E1730', collarCol: '#1E1730', btnCol: '#F2C14E', sleeve: 'long', cuffCol: '#F2C14E', hem: 80, neck: 'tie', neckCol: '#DC2626', hat: 'tophat', hatCol: '#0F0B1A', extra: ['mustache', 'monocle'] } }),
    };
    for (const a of Object.values(this.cast)) this.scene.add(a.mesh, a.blob);
    adoptHeightFog(this.scene);
    this.core.collect(this.scene);
  }

  private place(B: Record<Who, Block>, camPos: THREE.Vector3) {
    for (const w of this.names) {
      const b = B[w];
      const a = this.cast[w];
      if (!b.on) { a.hide(); continue; }
      a.mesh.position.copy(b.pos);
      a.blob.position.set(b.pos.x, 0.02, b.pos.z + 0.03);
      a.blob.visible = a.mesh.visible = true;
      a.blob.scale.setScalar(1 / (1 + b.pos.y * 1.5)); // the shadow shrinks under a jump
      a.mesh.scale.x = 1;
      a.faceCamera(camPos);
    }
  }
  /** who this camera part must keep in the safe area (anyone else may cross the frame's edge, as an entrance) */
  private subjects(ck: CamKey, t: number, B: Record<Who, Block>) {
    return (ck.who ? ck.who(t) : this.names).filter((w) => B[w].on);
  }
  private fitAt(t: number) {
    const ck = camKey(t);
    // the camera's right vector, for the travel's direction: from the unfitted cam (it's what the action is staged to)
    const right = V(1, 0, 0);
    const B0 = blocking(t, right);
    const raw = ck.cam(t, B0);
    // a little handheld life, before the guard (so the wobble never pushes anyone past the safe edge)
    raw.tgt = raw.tgt.clone().add(V(noise1(t * 2.3, 21) * 0.006, noise1(t * 2.1, 22) * 0.005, 0).multiplyScalar(raw.pos.distanceTo(raw.tgt)));
    this.place(B0, raw.pos);
    const on = this.subjects(ck, t, B0);
    return { ck, B: B0, raw, r: fit(raw, on.map((w) => this.cast[w]), ck.kind) };
  }
  frame(t: number) {
    t = Math.min(t, DUR - 1 / 60);
    // the framing guard, smoothed: the widest pull needed within +-0.35 s of now (inside this camera part), so the
    // camera eases out ahead of a jump or an arm instead of jerking on the frame it's needed
    const ck = camKey(t);
    let pull = 1;
    for (let d = -0.35; d <= 0.351; d += 0.07) {
      const tt = Math.min(ck.b - 1e-3, Math.max(ck.a, t + d));
      pull = Math.max(pull, this.fitAt(tt).r.pull * (1 - 0.3 * Math.abs(d) / 0.35) + 0.3 * Math.abs(d) / 0.35);
    }
    const { B, raw, r } = this.fitAt(t);
    const p = Math.max(pull, r.pull);
    const aim = r.cam.tgt;
    const cam: CamLike = dolly(raw, p, aim);
    const q = this.core.camera;
    q.fov = cam.fov ?? 50;
    q.updateProjectionMatrix();
    q.position.copy(cam.pos);
    q.up.set(0, 1, 0);
    q.lookAt(cam.tgt);
    q.updateMatrixWorld();
    this.place(B, cam.pos);
    for (const w of this.names) if (B[w].on) this.cast[w].draw(B[w].pose);
    const look = this.build.look;
    this.build.practicals(look.lamp);
    this.build.update(t);
    for (const f of this.build.far) f.setTint(look.far.sil, look.fog, look.far.k, look.far.windows);
    this.stage.apply(look, cam.pos, t);
    this.scene.updateMatrixWorld();
    const on = this.subjects(ck, t, B);
    const final = check(cam, on.map((w) => this.cast[w]), ck.kind);
    report(t, ck.label, { pull: p, forced: r.forced, m: final.m, edge: final.edge }, occluded(cam, this.scene, on.map((w) => this.cast[w])), on);
    this.core.begin();
    this.core.view(this.scene, 1, { clear: new THREE.Color(look.clear), ink: look.ink, inkFar: 60, bloom: look.bloom, bloomThreshold: look.bloomThreshold, focus: cam.pos.distanceTo(cam.tgt), aperture: 0 });
    const g: Grade = { ...DEFAULT_GRADE, ...look.grade };
    this.core.finish(g);
  }
  dispose() {
    this.core.dispose();
  }
}

export const movelab: FilmDef = {
  id: 'MoveLab',
  duration: DUR,
  words: WORDS,
  captions: { words: 1, y: 0.115, lead: 0, font: 'Inter', weight: 900, size: 64, stroke: 7 },
  create: (canvas, o) => new MoveLab(canvas, o),
};
