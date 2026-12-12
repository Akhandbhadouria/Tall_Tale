// Character motion: blendable action states, foot-planted walking on terrain, grounded IK posing.
import * as THREE from 'three';
import { clamp, lerp, smoothstep, ease, vnoise2 } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const headingTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- paths ----------
export class Path {
  constructor(pts) { this.p = pts.map((q) => V(q[0], 0, q[1])); this.L = [0]; for (let i = 1; i < this.p.length; i++) this.L.push(this.L[i - 1] + this.p[i].distanceTo(this.p[i - 1])); this.len = this.L[this.L.length - 1]; }
  at(s) {
    s = clamp(s, 0, this.len); let i = 1; while (i < this.L.length - 1 && this.L[i] < s) i++;
    const t = (s - this.L[i - 1]) / Math.max(1e-6, this.L[i] - this.L[i - 1]);
    const pos = V().lerpVectors(this.p[i - 1], this.p[i], t), dir = V().subVectors(this.p[i], this.p[i - 1]).normalize();
    // smooth heading around corners
    const dirN = i < this.p.length - 1 ? V().subVectors(this.p[i + 1], this.p[i]).normalize() : dir;
    const corner = smoothstep(0.7, 1.0, t) * 0.5;
    const d = V().copy(dir).lerp(dirN, corner).normalize();
    return { pos, dir: d };
  }
}

// distance travelled along a path for a walk that starts at t0 and ends at t1 (ease in/out ~0.4 s)
export function walkDistance(t, t0, t1, len) {
  const T = t1 - t0, a = Math.min(0.45, T * 0.3);
  const vmax = len / (T - a);              // trapezoid velocity profile
  const tt = clamp(t - t0, 0, T);
  if (tt < a) return 0.5 * vmax * tt * tt / a;
  if (tt > T - a) { const r = T - tt; return len - 0.5 * vmax * r * r / a; }
  return 0.5 * vmax * a + vmax * (tt - a);
}

// ---------- gait: returns root pos, heading, foot targets (no sliding: feet are planted) ----------
export function gait(path, dist, terrain, { stride = 0.72, width = 0.11, lift = 0.11, run = 0 } = {}) {
  const C = stride * 2, here = path.at(dist);
  const heading = Math.atan2(here.dir.x, here.dir.z);
  const feet = {};
  for (const [side, off, sx] of [['L', 0, 1], ['R', stride, -1]]) {
    // the plant positions of this foot are at body distances n*C + off
    const n = Math.floor((dist - off + C * 0.5) / C);
    const dPlant = n * C + off;                    // current/next plant centre
    const stanceHalf = stride * 0.62;
    let fpos, fl = 0, fdir;
    const plantAt = (d) => { const a = path.at(clamp(d, 0, path.len)); const lat = V(a.dir.z, 0, -a.dir.x).multiplyScalar(sx * width); return { p: a.pos.clone().add(lat), dir: a.dir }; };
    if (Math.abs(dist - dPlant) <= stanceHalf || dist >= path.len - 0.02) {
      const pl = plantAt(Math.min(dPlant, path.len)); fpos = pl.p; fdir = pl.dir;
    } else {
      // swing from previous plant (dPlant - C or dPlant) to next
      const prev = dist > dPlant ? dPlant : dPlant - C, next = prev + C;
      const s0 = prev + stanceHalf, s1 = next - stanceHalf; const u = clamp((dist - s0) / (s1 - s0));
      const A = plantAt(Math.min(prev, path.len)), B = plantAt(Math.min(next, path.len));
      const ue = u * u * (3 - 2 * u);
      fpos = V().lerpVectors(A.p, B.p, ue); fdir = A.dir.clone().lerp(B.dir, ue).normalize();
      fl = Math.sin(Math.PI * u) * lift * clamp(B.p.distanceTo(A.p) / C * 2);
    }
    fpos.y = terrain.height(fpos.x, fpos.z) + fl;
    feet[side] = { p: fpos, lift: fl, heading: Math.atan2(fdir.x, fdir.z) };
  }
  const phase = (dist / C) * Math.PI * 2;
  const moving = clamp(Math.abs(dist - path.len) * 4) * clamp(dist * 4);
  const pos = here.pos.clone(); pos.y = terrain.height(pos.x, pos.z);
  return { pos, heading, feet, phase, moving };
}

// ---------- state blending ----------
// A "state" = {pos, heading, hipDrop, hipShift:V, pose:{joint:[x,y,z]}, hands:{L,R:{p,bend,grip}}, feet:{L,R:{p,heading}}, face:{...}}
export function blendStates(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = { pos: V().lerpVectors(a.pos, b.pos, t), heading: a.heading + wrapA(b.heading - a.heading) * t,
    hipDrop: lerp(a.hipDrop || 0, b.hipDrop || 0, t), hipShift: V().lerpVectors(a.hipShift || V(), b.hipShift || V(), t), pose: {}, hands: {}, feet: {}, face: {} };
  const keys = new Set([...Object.keys(a.pose || {}), ...Object.keys(b.pose || {})]);
  for (const k of keys) { const x = a.pose?.[k] || [0, 0, 0], y = b.pose?.[k] || [0, 0, 0]; o.pose[k] = [0, 1, 2].map((i) => lerp(x[i] || 0, y[i] || 0, t)); }
  for (const s of ['L', 'R']) {
    const ha = a.hands?.[s], hb = b.hands?.[s];
    if (ha && hb) o.hands[s] = { p: V().lerpVectors(ha.p, hb.p, t), bend: V().lerpVectors(ha.bend, hb.bend, t).normalize(), grip: lerp(ha.grip ?? 0.3, hb.grip ?? 0.3, t) };
    else if (ha || hb) { o.hands[s] = (t < 0.5 ? ha : hb) || null; o.handW = o.handW || {}; o.handW[s] = ha ? 1 - t : t; }
    const fa = a.feet?.[s], fb = b.feet?.[s];
    if (fa && fb) o.feet[s] = { p: V().lerpVectors(fa.p, fb.p, t), heading: fa.heading + wrapA(fb.heading - fa.heading) * t };
    else o.feet[s] = fa || fb;
  }
  const fk = new Set([...Object.keys(a.face || {}), ...Object.keys(b.face || {})]);
  for (const k of fk) {
    const x = a.face?.[k], y = b.face?.[k];
    if (x instanceof THREE.Vector3 || y instanceof THREE.Vector3) o.face[k] = x && y ? V().lerpVectors(x, y, t) : (y || x);
    else o.face[k] = lerp(x ?? 0, y ?? 0, t);
  }
  o.props = t < 0.5 ? a.props : b.props;
  return o;
}

// timeline of keyed states for a character: [{t, state(fn or obj)}]; blends over `blend` seconds
export function sampleTimeline(keys, t, blend = 0.35) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const cur = keys[i], sA = typeof cur.s === 'function' ? cur.s(t, t - cur.t) : cur.s;
  if (i > 0) {
    const prev = keys[i - 1], bl = cur.blend ?? blend, u = (t - cur.t) / bl;
    if (u < 1) { const sP = typeof prev.s === 'function' ? prev.s(t, t - prev.t) : prev.s; return blendStates(sP, sA, ease(u)); }
  }
  return sA;
}

// ---------- apply a state to a Character (grounded IK) ----------
const _up = V(0, 1, 0);
export function applyState(ch, st, terrain, t) {
  ch.resetPose();
  ch.place(st.pos, st.heading);
  ch.j.hips.position.y -= st.hipDrop || 0;
  if (st.hipShift) { const hs = st.hipShift.clone().applyAxisAngle(_up, 0); ch.j.hips.position.add(hs); }
  // breathing
  const br = Math.sin(t * 2 * Math.PI / (st.breathT || 3.6) + ch.o.seed) * (st.breath ?? 1);
  ch.applyPose({ spine: [-0.015 * br, 0, 0], chest: [-0.02 * br, 0, 0] });
  ch.applyPose(st.pose || {});
  ch.j.chest.scale.set(1 + 0.012 * br, 1, 1 + 0.02 * br);
  ch.root.updateMatrixWorld(true);
  const hq = new THREE.Quaternion().setFromAxisAngle(_up, st.heading);
  const fwd = V(0, 0, 1).applyQuaternion(hq), left = V(1, 0, 0).applyQuaternion(hq);
  // legs: planted feet (default stance if none given)
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    let f = st.feet?.[s];
    if (!f) { const p = st.pos.clone().addScaledVector(left, sx * 0.12 * ch.k); p.y = terrain.height(p.x, p.z); f = { p, heading: st.heading + sx * 0.12 }; }
    const ankle = f.p.clone(); ankle.y += ch.len.ankle;
    const kneeDir = V(Math.sin(f.heading), 0, Math.cos(f.heading)).addScaledVector(left, sx * 0.15).normalize();
    ch.legIK(s, ankle, kneeDir);
    const fq = new THREE.Quaternion().setFromAxisAngle(_up, f.heading);
    if (f.pitch) fq.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), f.pitch));
    ch.setWorldQuat(ch.j['foot' + s], fq);
  }
  // arms
  for (const [s, sx] of [['L', 1], ['R', -1]]) {
    const h = st.hands?.[s];
    if (h) {
      const w = st.handW?.[s] ?? 1;
      const elbowBend = h.bend || V().copy(fwd).multiplyScalar(-1).addScaledVector(left, sx * 0.6).add(V(0, -0.4, 0)).normalize();
      let tgt = h.p;
      if (w < 1) { // fade toward the FK pose
        const hw = ch.j['hand' + s].getWorldPosition(V()); tgt = V().lerpVectors(hw, h.p, w);
      }
      ch.armIK(s, tgt, elbowBend);
      if (h.palm) ch.setWorldQuat(ch.j['hand' + s], h.palm);
    }
    ch.setGrip(s, h?.grip ?? st.grip ?? 0.25);
  }
  ch.setFace({ ...(st.face || {}) }, t);
}

// ---------- pose helpers ----------
export function standPose(o = {}) {
  return { spine: [o.lean || 0, o.twist || 0, 0], chest: [o.chest || 0, o.twist2 || 0, 0], neck: [o.nod || 0, o.look || 0, 0], head: [o.tilt || 0, 0, o.roll || 0],
    upperArmL: [o.armLx ?? 0.05, 0, o.armLz ?? 0.12], upperArmR: [o.armRx ?? 0.05, 0, -(o.armRz ?? 0.12)],
    foreArmL: [o.elbL ?? -0.25, 0, 0], foreArmR: [o.elbR ?? -0.25, 0, 0] };
}
// arm swing for walking (FK)
export function walkPose(phase, k = 1, o = {}) {
  const s = Math.sin(phase);
  return { spine: [0.06 * k + (o.lean || 0), -0.07 * s * k, 0], chest: [0, 0.1 * s * k, 0], neck: [0, 0.03 * s, 0], head: [o.tilt || 0, 0, 0],
    upperArmL: [-0.42 * s * k, 0, 0.1], upperArmR: [0.42 * s * k, 0, -0.1],
    foreArmL: [-0.35 - 0.25 * Math.max(0, -s) * k, 0, 0], foreArmR: [-0.35 - 0.25 * Math.max(0, s) * k, 0, 0] };
}
export function walkingState(ch, path, t, t0, t1, terrain, extra = {}) {
  const d = walkDistance(t, t0, t1, path.len);
  const g = gait(path, d, terrain, { stride: 0.7 * ch.k, ...(extra.gait || {}) });
  const bob = Math.abs(Math.cos(g.phase)) * 0.035 * g.moving;
  const st = { pos: g.pos, heading: g.heading, feet: { L: g.feet.L, R: g.feet.R }, hipDrop: 0.035 * g.moving - bob,
    hipShift: V(0, 0, 0), pose: walkPose(g.phase, g.moving, extra), face: { smile: 0.2, ...(extra.face || {}) }, hands: {} };
  st.pose.hips = [0, 0.08 * Math.sin(g.phase) * g.moving, 0.04 * Math.sin(g.phase) * g.moving];
  return st;
}
