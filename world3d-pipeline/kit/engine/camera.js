// Camera direction: shots are functions of time returning {pos, look, fov, roll}; handheld + impact shake.
import * as THREE from 'three';
import { clamp, easeInOut, fbm2, lerp } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerpV = (a, b, t) => V(0, 0, 0).lerpVectors(a, b, t);
export function catmull(pts, t) { const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); return c.getPoint(clamp(t)); }
// orbit helper: around centre at radius r, azimuth a (rad, 0 = +z), elevation height h
export const orbit = (c, r, a, h) => V(c.x + Math.sin(a) * r, c.y + h, c.z + Math.cos(a) * r);

export class Director {
  constructor(camera, shots) { this.cam = camera; this.shots = shots.sort((a, b) => a.t0 - b.t0); this.shakes = []; }
  shake(t, amp = 0.15, dur = 0.6, freq = 18) { this.shakes.push({ t, amp, dur, freq }); }
  shotAt(t) { let s = this.shots[0]; for (const x of this.shots) if (x.t0 <= t) s = x; return s; }
  apply(t) {
    const s = this.shotAt(t), u = clamp((t - s.t0) / Math.max(1e-3, (s.t1 ?? s.t0 + 3) - s.t0));
    const k = s.ease === 'linear' ? u : easeInOut(u * 0.85 + 0.075) ;
    const r = s.fn(k, t, u);
    const cam = this.cam;
    let pos = r.pos.clone(), look = r.look.clone();
    // handheld drift (subtle, filmic)
    const hh = r.handheld ?? 0.35;
    pos.x += fbm2(t * 0.35, 1.3, 3, 5) * 0.06 * hh; pos.y += fbm2(t * 0.31, 7.1, 3, 6) * 0.05 * hh;
    look.x += fbm2(t * 0.4, 3.7, 3, 7) * 0.05 * hh; look.y += fbm2(t * 0.37, 9.2, 3, 8) * 0.04 * hh;
    for (const sh of this.shakes) {
      const a = t - sh.t; if (a < 0 || a > sh.dur) continue;
      const env = Math.exp(-a * 5 / sh.dur) * sh.amp;
      pos.x += Math.sin(a * sh.freq * 6.28) * env * 0.6; pos.y += Math.sin(a * sh.freq * 5.1 + 1) * env; look.y += Math.sin(a * sh.freq * 4.3 + 2) * env * 0.7;
    }
    cam.position.copy(pos); cam.up.set(0, 1, 0); cam.lookAt(look);
    if (r.roll) cam.rotateZ(r.roll);
    cam.fov = r.fov ?? 40; cam.updateProjectionMatrix();
    return { shot: s, look, r };
  }
}
