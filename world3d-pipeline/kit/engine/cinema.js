// Cinematography vocabulary for the story camera: lenses, easing curves, camera moves, continuous takes.
//   A shot is fn(k, t, u) -> { pos, look, fov, handheld, tilt, focus }. k is the eased progress of the shot.
//   Lenses are in mm on a 30 mm-tall sensor (the 9:16 frame held upright): fov = 2 atan(15 / mm).
//   Moves: dolly-in / dolly-out, truck-left / truck-right, arc-left / arc-right, pan-left / pan-right (a reveal that
//   lands on the subject), tilt-up / tilt-down (a reveal that lands on the subject), crane-up / crane-down, static.
//   Old names still work: push, pull, left, right, orbit, rise, fall.
//   A take joins several framings into ONE continuous camera move (no cut): the camera glides from framing to
//   framing around the subject, each glide timed to the word that triggered it.
import * as THREE from 'three';
import { clamp, lerp } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const deg = (d) => d * Math.PI / 180;
export const SENSOR = 30;
export const lensFov = (mm) => 2 * Math.atan(SENSOR / 2 / mm) * 180 / Math.PI;
export const fovLens = (fov) => SENSOR / 2 / Math.tan(fov * Math.PI / 360);
// default lens per shot type: wide lenses for space, long lenses for faces (compressed, soft backgrounds)
export const LENS = { tilt: 50, establish: 24, wide: 28, full: 35, medium: 50, close: 75, low: 32, high: 35, hands: 60, insert: 60,
  macro: 100, two: 40, group: 35, ots: 85, track: 40, follow: 26, impact: 40, ricochet: 32, orbit: 40, crane: 30, pov: 32, pos: 40 };

export const EASE = {
  linear: (u) => clamp(u),
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u)),                                         // gentle start and stop
  inOut: (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }, // firm accelerate / decelerate
  out: (u) => 1 - Math.pow(1 - clamp(u), 3),                                                      // arrives fast, settles
  expoOut: (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(u))),                                 // snap, then a long settle
  in: (u) => Math.pow(clamp(u), 3),
};
// settle s (0..1): the move is done by that fraction of the shot, then the camera holds still on the moment
export const easeOf = (name, settle) => { const f = EASE[name] || EASE.sine; return settle ? (u) => f(clamp(u / settle)) : f; };

const ALIAS = { push: 'dolly-in', pull: 'dolly-out', left: 'truck-left', right: 'truck-right', orbit: 'arc-right', rise: 'crane-up', fall: 'crane-down', none: 'static' };
export const moveName = (m) => ALIAS[m] || m || 'static';

// apply a camera move on top of a framing (the framing keeps tracking its subject; the move rides on it)
export function withMove(s, fn) {
  const mv = moveName(s.move), amt = s.amount ?? 1;
  if (mv === 'static') return fn;
  return (k, t, u) => {
    const r = fn(k, t, u), pos = r.pos, look = r.look, off = V().subVectors(pos, look), dist = Math.max(0.3, off.length());
    const side = V().crossVectors(V().subVectors(look, pos), V(0, 1, 0)).normalize();
    const sg = /left|up/.test(mv) ? -1 : 1;
    switch (mv) {
      case 'dolly-in': r.pos = look.clone().addScaledVector(off, lerp(1 + 0.09 * amt, 1 - 0.09 * amt, k)); break;
      case 'dolly-out': r.pos = look.clone().addScaledVector(off, lerp(1 - 0.07 * amt, 1 + 0.12 * amt, k)); break;
      case 'truck-left': case 'truck-right': {   // the camera slides sideways; the subject drifts a little -> parallax
        const d = lerp(-1, 1, k) * sg * Math.min(0.9, 0.14 * dist) * amt; r.pos = pos.clone().addScaledVector(side, d); r.look = look.clone().addScaledVector(side, d * 0.5); break;
      }
      case 'arc-left': case 'arc-right': r.pos = look.clone().add(off.applyAxisAngle(V(0, 1, 0), lerp(-1, 1, k) * sg * deg(s.arc ?? 14) * amt)); break;
      case 'pan-left': case 'pan-right': {   // starts looking off to one side, pans onto the subject
        const dir = V().subVectors(look, pos).applyAxisAngle(V(0, 1, 0), (1 - k) * sg * deg(s.pan ?? 22) * amt); r.look = pos.clone().add(dir); break;
      }
      case 'tilt-up': case 'tilt-down': r.look = look.clone().add(V(0, (1 - k) * sg * Math.tan(deg(s.tiltDeg ?? 20)) * dist * amt, 0)); break;
      case 'crane-up': case 'crane-down': { const h = lerp(-1, 1, k) * (mv === 'crane-up' ? 1 : -1) * Math.min(0.8, 0.18 * dist) * amt; r.pos = pos.clone().add(V(0, h, 0)); r.look = look.clone().add(V(0, h * 0.25, 0)); break; }
      default: break;
    }
    return r;
  };
}

// glide between two framings around their subjects: the offset swings on a sphere instead of cutting a chord; a
// long travel rises a little in the middle (a crane-like move over heads and props), a whip glide smears.
function blendFrames(a, b, w, { whip = false } = {}) {
  const la = a.look, lb = b.look, oa = V().subVectors(a.pos, la), ob = V().subVectors(b.pos, lb);
  const travel = la.distanceTo(lb), na = oa.clone().normalize(), nb = ob.clone().normalize();
  if (whip) {   // a whip pan: the camera body barely moves, the view swings fast from one subject to the next
    const pos = a.pos.clone().lerp(b.pos, EASE.inOut(w)), da = V().subVectors(la, a.pos), db = V().subVectors(lb, b.pos);
    const ua = da.clone().normalize(), ub = db.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(ua, ub);
    const dir = ua.clone().applyQuaternion(new THREE.Quaternion().slerp(q, w));
    const s = V().crossVectors(ua, ub).y;
    return { pos, look: pos.clone().addScaledVector(dir, lerp(da.length(), db.length(), w)), fov: lerp(a.fov ?? 40, b.fov ?? 40, w),
      handheld: 0.1, focus: null, tilt: lerp(a.tilt ?? 0, b.tilt ?? 0, w), dof: lerp(a.dof ?? 1, b.dof ?? 1, w), glide: w, whip: Math.sin(Math.PI * w), whipDir: s >= 0 ? 1 : -1 };
  }
  if (travel > 2.5 && !whip) {
    // a long travel: the camera body dollies along a smooth path while the view leads, finding the new subject
    // early (pan first, then the move completes): the frame never drifts over empty ground
    const lw = 1 - Math.pow(1 - w, 2.2), pw = w;
    const look = la.clone().lerp(lb, lw), pos = a.pos.clone().lerp(b.pos, pw);
    pos.y += Math.min(0.9, 0.07 * travel) * Math.sin(Math.PI * pw);
    return { pos, look, fov: lerp(a.fov ?? 40, b.fov ?? 40, w), handheld: lerp(a.handheld ?? 0.2, b.handheld ?? 0.2, w), focus: null,
      tilt: lerp(a.tilt ?? 0, b.tilt ?? 0, w), dof: lerp(a.dof ?? 1, b.dof ?? 1, w), glide: w };
  }
  const look = la.clone().lerp(lb, w);
  const q = new THREE.Quaternion().setFromUnitVectors(na, nb), dir = na.clone().applyQuaternion(new THREE.Quaternion().slerp(q, w));
  const pos = look.clone().addScaledVector(dir, lerp(oa.length(), ob.length(), w));
  const r = { pos, look, fov: lerp(a.fov ?? 40, b.fov ?? 40, w), handheld: lerp(a.handheld ?? 0.2, b.handheld ?? 0.2, w), focus: null,
    tilt: lerp(a.tilt ?? 0, b.tilt ?? 0, w), dof: lerp(a.dof ?? 1, b.dof ?? 1, w), glide: w };
  if (whip) { r.whip = Math.sin(Math.PI * w); const s = V().crossVectors(na, nb).y; r.whipDir = s >= 0 ? 1 : -1; }
  return r;
}
// keys: [{ t0, t1, fn, ease, whip?, fast? }] in time order -> one continuous camera move. Each glide starts a little
// before its key's word and lands just after it; its length grows with the distance travelled (0.8-2.4 s), a whip
// key glides in 0.3 s with motion blur, a fast key (the bullet) is caught in 0.45 s.
export function takeFn(keys, glide = 1.2) {
  const local = (j, t) => { const K = keys[j], d = Math.max(0.05, K.t1 - K.t0), e = K.ease || ((u) => u); return K.fn(e(clamp((t - K.t0) / d)), t, clamp((t - K.t0) / d)); };
  // glide windows, fixed once from the framings at the cut points (deterministic, no per-frame jitter)
  const win = keys.map((K, j) => {
    if (!j) return null;
    const P = keys[j - 1], a = local(j - 1, K.t0), b = local(j, K.t0), D = a.look.distanceTo(b.look) + 0.5 * a.pos.distanceTo(b.pos);
    // a jump to a far subject (another character across the set) is a whip pan, not a slow drift over the floor
    if (!K.fast && a.look.distanceTo(b.look) > 6) K.whip = true;
    let g = K.whip ? 0.3 : K.fast ? 0.45 : clamp(glide * 0.7 + 0.14 * D, 0.8, 2.4);
    g = Math.min(g, (K.t1 - K.t0) * 0.85 + (P.t1 - P.t0) * 0.45);
    const pre = K.fast ? 0.15 : K.whip ? 0.5 : 0.45;
    return { w0: Math.max(P.t0 + 0.1, K.t0 - g * pre), w1: Math.min(K.t1 - 0.05, K.t0 + g * (1 - pre)), whip: !!K.whip };
  });
  const fn = (k, t) => {
    for (let j = 1; j < keys.length; j++) {
      const W = win[j];
      if (t < W.w0) return local(j - 1, t);
      if (t < W.w1) return blendFrames(local(j - 1, t), local(j, t), EASE.inOut((t - W.w0) / (W.w1 - W.w0)), { whip: W.whip });
    }
    return local(keys.length - 1, t);
  };
  fn.partAt = (t) => { let j = 0; for (let i = 1; i < keys.length; i++) if (t >= win[i].w1 || t >= keys[i].t0) j = i; return j; };
  return fn;
}
