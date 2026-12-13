// Camera direction: shots are functions of time returning {pos, look, fov, roll}; handheld + impact shake.
import * as THREE from 'three';
import { clamp, easeInOut, fbm2, lerp } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lerpV = (a, b, t) => V(0, 0, 0).lerpVectors(a, b, t);
export function catmull(pts, t) { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return c.getPoint(clamp(t)); }
// orbit helper: around centre at radius r, azimuth a (rad, 0 = +z), elevation height h
export const orbit = (c, r, a, h) => V(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r);

export class Director {
  // shots: [{t0, t1, fn, spec, ease?: fn(u), settle?, whip?}]. Every frame: the shot's eased progress k, a soft
  // handheld drift that dies down once the move settles, impact shakes, and an optional whip pan into the shot.
  constructor(camera, shots) { this.cam = camera; this.shots = shots.sort((a, b) => a.t0 - b.t0); this.shakes = []; }
  shake(t, amp = 0.15, dur = 0.6, freq = 18) { this.shakes.push({ t, amp, dur, freq }); }
  shotAt(t) { let s = this.shots[0]; for (const x of this.shots) if (x.t0 <= t) s = x; return s; }
  indexAt(t) { let i = 0; this.shots.forEach((x, j) => { if (x.t0 <= t) i = j; }); return i; }
  apply(t) {
    const i = this.indexAt(t), s = this.shots[i], len = Math.max(1e-3, (s.t1 ?? s.t0 + 3) - s.t0), u = clamp((t - s.t0) / len);
    const k = s.ease ? s.ease(u) : s.easeName === 'linear' ? u : easeInOut(u * 0.85 + 0.075);
    const r = s.fn(k, t, u);
    const cam = this.cam;
    let pos = r.pos.clone(), look = r.look.clone();
    // never a dead frame (cartoon-shorts-kit camera rule, measured by csk camera_check STILL): a slow arc around the
    // subject. One continuous function of time (two slow sines, 14 s and 9.3 s), so it never jumps inside a take and its
    // speed is almost never zero; ±4° at most. Off with spec.drift: 0 (or director.drift = 0).
    const dr = s.drift ?? s.spec?.drift ?? this.drift ?? 1;
    if (dr && !s.bp) {
      const a = dr * (Math.PI / 180) * (2.5 * Math.sin(2 * Math.PI * t / 14 + 0.7) + 1.5 * Math.sin(2 * Math.PI * t / 9.3 + 2.1));
      const off = pos.clone().sub(look).applyAxisAngle(new THREE.Vector3(0, 1, 0), a); pos = look.clone().add(off);
    }
    // handheld drift (subtle, filmic); it fades out while the camera settles on an expression or a reveal
    const settled = s.settle ? smooth(clamp((u - s.settle) / 0.15)) : 0;
    const hh = (r.handheld ?? 0.18) * (1 - 0.8 * settled);
    pos.x += fbm2(t * 0.35, 1.3, 3, 5) * 0.06 * hh; pos.y += fbm2(t * 0.31, 7.1, 3, 6) * 0.05 * hh;
    look.x += fbm2(t * 0.4, 3.7, 3, 7) * 0.05 * hh; look.y += fbm2(t * 0.37, 9.2, 3, 8) * 0.04 * hh;
    for (const sh of this.shakes) {
      const a = t - sh.t; if (a < 0 || a > sh.dur) continue;
      const env = Math.exp(-a * 5 / sh.dur) * sh.amp;
      pos.x += Math.sin(a * sh.freq * 6.28) * env * 0.6; pos.y += Math.sin(a * sh.freq * 5.1 + 1) * env; look.y += Math.sin(a * sh.freq * 4.3 + 2) * env * 0.7;
    }
    // whip pan in: swing the view from where the last shot was looking onto this one, smeared by motion blur
    let whip = 0;
    if (s.whip && i > 0 && t - s.t0 < s.whip) {
      const p = this.shots[i - 1], rp = p.fn(1, t, 1), w = (t - s.t0) / s.whip;
      const d0 = V().subVectors(rp.look, rp.pos).normalize(), d1 = V().subVectors(look, pos).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(d0, d1), dir = d0.clone().applyQuaternion(new THREE.Quaternion().slerp(q, easeInOut(w)));
      look = pos.clone().addScaledVector(dir, pos.distanceTo(look)); whip = Math.sin(Math.PI * w);
      const side = V().crossVectors(d0, d1).y; r.whipDir = side >= 0 ? 1 : -1;
    }
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look);
    if (r.roll) cam.rotateZ(r.roll);
    cam.fov = r.fov ?? 40; cam.updateProjectionMatrix();
    r.whip = Math.max(whip, r.whip || 0); r.focus = r.focus ?? r.pos.distanceTo(r.look);
    return (this.last = { shot: s, look: look.clone(), r });
  }
}
const smooth = (x) => x * x * (3 - 2 * x);
