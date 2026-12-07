// Framing: the guard that keeps the cast inside a 9:16 Short's safe area (Dec 2026). Hand-set close cameras (fov
// 38-40 at 1.3-1.5 m) cut heads, hats and hands off at the frame's edges and sat too tight for a phone screen; set
// geometry in front of the lens (a cable, a post) covered faces. This module measures both on every frame:
//
//   fit(cam, actors, kind)  dollies the camera straight back along its aim until every required point of every
//                           actor sits inside SAFE (the aim and the lens don't change, so it reads as the same shot a
//                           little wider), and returns how far it pulled;
//   occluded(cam, scene, actors)  casts a ray from the lens to each actor's eyes and names anything in the way.
//
// Shot kinds and what must stay in frame (with the hat, always):
//   'full'    feet to hat (walks, runs, jumps, sits, two-shots) - the default for a Short;
//   'medium'  hips to hat (talk, gestures);
//   'close'   chest to hat (reactions) - never tighter: the head and hat always fit, with the safe top margin.
// SAFE is the 9:16 frame minus the Shorts UI: 6 % left, 13 % right (the like/share rail), 8 % top, 15 % bottom (the
// title and channel strip). Captions sit at 70.5 % and may cross the feet: they're drawn over everything.
import * as THREE from 'three';
import type { Actor } from './cast';

export type FitKind = 'full' | 'medium' | 'close';
/** The safe area as fractions of the frame from each edge. */
export const SAFE = { l: 0.06, r: 0.13, t: 0.08, b: 0.15 };
/** the guard fits to this much inside SAFE, so the handheld and the smoothing never tip a point over the edge */
const PAD = 0.008;
export interface CamLike { pos: THREE.Vector3; tgt: THREE.Vector3; fov?: number; roll?: number }

/** The points of an actor a shot kind must hold in frame. */
export function required(a: Actor, kind: FitKind): THREE.Vector3[] {
  const b = a.bounds();
  const pts = [...b.top, ...b.head];
  if (kind !== 'close') pts.push(...b.chest);
  if (kind === 'medium') pts.push(...b.hips);
  if (kind === 'full') pts.push(...b.hips, ...b.feet);
  if (kind === 'close') pts.push(...b.chest.map((p) => p.clone().lerp(b.eyes, 0.35)));
  return pts;
}

const tmpCam = new THREE.PerspectiveCamera();
function aimTmp(c: CamLike, aspect: number) {
  tmpCam.fov = c.fov ?? 50;
  tmpCam.aspect = aspect;
  tmpCam.near = 0.05;
  tmpCam.far = 2000;
  tmpCam.updateProjectionMatrix();
  tmpCam.position.copy(c.pos);
  tmpCam.up.set(0, 1, 0);
  tmpCam.lookAt(c.tgt);
  if (c.roll) tmpCam.rotateZ(c.roll);
  tmpCam.updateMatrixWorld();
  tmpCam.matrixWorldInverse.copy(tmpCam.matrixWorld).invert();
  return tmpCam;
}

/** The worst margin of a set of points against SAFE (in frame fractions; negative = outside by that much). Points
 *  behind the lens count as far outside. Also says which edge is the worst. */
export function margin(c: CamLike, pts: THREE.Vector3[], aspect = 9 / 16): { m: number; edge: string } {
  const q = aimTmp(c, aspect);
  let m = Infinity, edge = '';
  for (const p of pts) {
    const v = p.clone().applyMatrix4(q.matrixWorldInverse);
    if (v.z > -0.05) return { m: -1, edge: 'behind' };
    const n = p.clone().project(q);
    const x = (n.x + 1) / 2, y = (1 - n.y) / 2; // 0..1 from the left / top
    const e: [number, string][] = [[x - SAFE.l, 'left'], [1 - SAFE.r - x, 'right'], [y - SAFE.t, 'top'], [1 - SAFE.b - y, 'bottom']];
    for (const [d, s] of e) if (d < m) [m, edge] = [d, s];
  }
  return { m, edge };
}

/** The camera dollied back by factor f along its aim. A low camera looking up would dolly under the ground: it stays
 *  at `floor` (metres) instead and pulls back level, so the guard never shows the underside of the world. */
export function dolly(c: CamLike, f: number, aim = c.tgt, floor = 0.25): CamLike {
  const pos = aim.clone().add(c.pos.clone().sub(c.tgt).multiplyScalar(f));
  if (pos.y < floor && c.pos.y >= floor) pos.y = floor;
  return { ...c, tgt: aim, pos };
}

/** The plain margin of a camera as it is (no pull, no re-aim): what the gate reports. */
export function check(c: CamLike, actors: Actor[], kind: FitKind | FitKind[], aspect = 9 / 16) {
  const kinds = Array.isArray(kind) ? kind : actors.map(() => kind);
  const pts = actors.flatMap((a, i) => required(a, kinds[i] ?? kinds[0]));
  return pts.length ? margin(c, pts, aspect) : { m: 1, edge: '' };
}

/** Dolly a camera back along its aim (pos moves away from tgt by a factor) until the actors' required points are
 *  inside SAFE. Returns the camera to use and the pull factor (1 = untouched). If even `maxPull` can't fit them (a
 *  point far off the aim line), the aim slides toward the points' centre as well, and `forced` says so. */
export function fit(c: CamLike, actors: Actor[], kind: FitKind | FitKind[], aspect = 9 / 16, maxPull = 2.6): { cam: CamLike; pull: number; forced: boolean; m: number; edge: string } {
  const kinds = Array.isArray(kind) ? kind : actors.map(() => kind);
  const pts = actors.flatMap((a, i) => required(a, kinds[i] ?? kinds[0]));
  if (!pts.length) return { cam: c, pull: 1, forced: false, m: 1, edge: '' };
  const at = (f: number, aim = c.tgt): CamLike => dolly(c, f, aim);
  const m0 = margin(c, pts, aspect);
  if (m0.m >= PAD) return { cam: c, pull: 1, forced: false, ...m0 };
  let aim = c.tgt;
  let forced = false;
  if (margin(at(maxPull), pts, aspect).m < PAD) {
    // re-aim: move the aim point toward the points' centre (at the aim's depth) until the widest pull fits
    const centre = pts.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / pts.length);
    forced = true;
    for (let k = 0.25; k <= 1.001; k += 0.25) {
      aim = c.tgt.clone().lerp(centre, k);
      if (margin(at(maxPull, aim), pts, aspect).m >= PAD) break;
    }
  }
  let lo = 1, hi = maxPull;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (margin(at(mid, aim), pts, aspect).m >= PAD) hi = mid;
    else lo = mid;
  }
  const cam = at(hi, aim);
  return { cam, pull: hi, forced, ...margin(cam, pts, aspect) };
}

/** What stands between the lens and each actor's eyes (meshes on layer 0 that aren't the cast and aren't sky or far
 *  layers). Returns one entry per blocked actor: the actor's index and the blocking mesh's name (or its type). */
export function occluded(c: CamLike, scene: THREE.Scene, actors: Actor[]): { who: number; by: string; d: number }[] {
  const out: { who: number; by: string; d: number }[] = [];
  scene.updateMatrixWorld(); // a set group's matrix can be stale before the frame's own update (a false hit)
  const skip = new Set<THREE.Object3D>(actors.flatMap((a) => [a.mesh, a.blob]));
  const ray = new THREE.Raycaster();
  ray.layers.set(0);
  const targets: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || skip.has(o) || !o.layers.isEnabled(0)) return;
    if (o.userData.noOcclude || (m.material as THREE.Material & { depthWrite?: boolean }).depthWrite === false) return;
    targets.push(o);
  });
  actors.forEach((a, i) => {
    if (!a.mesh.visible) return;
    // the face: the eyes, the mouth and both cheeks (a cable across the mouth counts as much as one across the eyes)
    const b = a.bounds();
    const face = [b.eyes, ...b.head.map((p) => p.clone().lerp(b.eyes, 0.45))];
    for (const pt of face) {
      const dir = pt.clone().sub(c.pos);
      const d = dir.length();
      ray.set(c.pos, dir.normalize());
      ray.near = 0.05;
      ray.far = d - 0.12;
      const hit = ray.intersectObjects(targets, false)[0];
      if (hit) {
        out.push({ who: i, by: hit.object.name || (hit.object as THREE.Mesh).geometry?.type || hit.object.type, d: +hit.distance.toFixed(2) });
        break;
      }
    }
  });
  return out;
}

/** One log line for the frame (stills.mjs/render.mjs --log collect lines that start with [framing]). */
export function report(t: number, shot: string, r: { pull: number; forced: boolean; m: number; edge: string }, occ: { who: number; by: string; d?: number }[], names: string[]) {
  const o = occ.map((x) => `${names[x.who]} behind ${x.by}${x.d !== undefined ? ' at ' + x.d + ' m' : ''}`).join('; ');
  console.log(`[framing] t=${t.toFixed(2)} shot=${shot} pull=${r.pull.toFixed(2)}${r.forced ? ' FORCED' : ''} margin=${r.m.toFixed(3)} ${r.edge}${o ? ' OCCLUDED: ' + o : ''}`);
}
