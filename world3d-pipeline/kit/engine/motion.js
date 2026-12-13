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
      const uh = clamp(u / 0.85), ue = uh * uh * (3 - 2 * uh);   // the foot arrives over its mark first, then drops straight down (no landing skid)
      fpos = V().lerpVectors(A.p, B.p, ue); fdir = A.dir.clone().lerp(B.dir, ue).normalize();
      fl = Math.sin(Math.PI * Math.pow(u, 0.8)) * lift * clamp(B.p.distanceTo(A.p) / C * 2);   // cartoon-shorts-kit swing: the foot leaves the ground early, so it never skates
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
export function blendStates(a, b, t, k = 1) {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = { pos: V().lerpVectors(a.pos, b.pos, t), heading: a.heading + wrapA(b.heading - a.heading) * t,
    hipDrop: lerp(a.hipDrop || 0, b.hipDrop || 0, t), hipShift: V().lerpVectors(a.hipShift || V(), b.hipShift || V(), t), pose: {}, hands: {}, feet: {}, face: {} };
  const keys = new Set([...Object.keys(a.pose || {}), ...Object.keys(b.pose || {})]);
  for (const k of keys) { const x = a.pose?.[k] || [0, 0, 0], y = b.pose?.[k] || [0, 0, 0]; o.pose[k] = [0, 1, 2].map((i) => lerp(x[i] || 0, y[i] || 0, t)); }
  for (const s of ['L', 'R']) {
    const ha = a.hands?.[s], hb = b.hands?.[s];
    if (ha && hb) o.hands[s] = { p: V().lerpVectors(ha.p, hb.p, t), bend: V().lerpVectors(ha.bend, hb.bend, t).normalize(), grip: lerp(ha.grip ?? 0.3, hb.grip ?? 0.3, t) };
    else if (ha || hb) { o.hands[s] = (t < 0.5 ? ha : hb) || null; o.handW = o.handW || {}; o.handW[s] = ha ? 1 - t : t; }
    // planted feet (cartoon-shorts-kit motion rule): a state without feet stands in its default stance, and a foot that
    // has to move more than 3 cm between two states STEPS there (lifts on an arc and lands), it never slides
    const fa = a.feet?.[s] || stanceFoot(a, s, k), fb = b.feet?.[s] || stanceFoot(b, s, k);
    // the two feet step one after the other (L first), and each foot finishes travelling before it sets down: no skate on landing
    const d = Math.hypot(fb.p.x - fa.p.x, fb.p.z - fa.p.z), st = d > 0.03 ? clamp(s === 'L' ? t / 0.65 : (t - 0.35) / 0.65, 0, 1) : t;
    const q = d > 0.03 ? smooth01(Math.min(1, st / 0.8)) : st;
    const p = V().lerpVectors(fa.p, fb.p, q); if (d > 0.03) p.y += Math.sin(Math.PI * st) * Math.min(0.12, 0.04 + d * 0.35);
    o.feet[s] = { p, heading: fa.heading + wrapA(fb.heading - fa.heading) * q, pitch: lerp(fa.pitch ?? 0, fb.pitch ?? 0, q) };
  }
  // face change (cartoon-shorts-kit faceChange): when the eyes change a lot, they switch INSIDE a quick blink and the
  // mouth follows a beat later, instead of a soft cross-fade of every feature at once
  const EYE = ['wideEyes', 'lid', 'squint', 'brow', 'browWorry', 'anger'], MOUTH = ['smile', 'open', 'wide', 'grit', 'smirk'];
  const eyeJump = EYE.reduce((m, k) => Math.max(m, Math.abs((b.face?.[k] ?? 0) - (a.face?.[k] ?? 0))), 0) > 0.35;
  const fk = new Set([...Object.keys(a.face || {}), ...Object.keys(b.face || {})]);
  for (const k of fk) {
    const x = a.face?.[k], y = b.face?.[k];
    if (x instanceof THREE.Vector3 || y instanceof THREE.Vector3) { o.face[k] = x && y ? V().lerpVectors(x, y, t) : (y || x); continue; }
    let w = t;
    if (eyeJump && EYE.includes(k)) w = t < 0.42 ? 0 : 1;                                   // eyes swap behind the lids
    else if (eyeJump && MOUTH.includes(k)) w = smooth01(clamp((t - 0.5) / 0.35));            // the mouth lands after the eyes
    o.face[k] = lerp(x ?? 0, y ?? 0, w);
  }
  if (eyeJump) o.face.blink = Math.max(o.face.blink ?? 0, t < 0.25 ? 0 : t < 0.42 ? (t - 0.25) / 0.17 : t < 0.6 ? 1 - (t - 0.42) / 0.18 : 0);
  o.props = t < 0.5 ? a.props : b.props;
  return o;
}

// the default stance of a state (the same feet applyState draws when a state gives none)
const smooth01 = (x) => x * x * (3 - 2 * x);
export function stanceFoot(st, s, k = 1) {
  const sx = s === 'L' ? 1 : -1, h = st.heading || 0, left = V(Math.cos(h), 0, -Math.sin(h));
  const p = st.pos.clone().addScaledVector(left, sx * 0.12 * k); return { p, heading: h + sx * 0.12, stance: true };
}
// planted feet for acts that give none (cartoon-shorts-kit: the feet stay where the act started while the hips lean,
// shift and lunge over them). The anchor is the act's own state at its key time: a pure function, cached on the key.
// A body that travels more than 30 cm from the anchor (a shove that carries it) falls back to the stance under it.
function planted(key, st, k) {
  if (!st || st.feet?.L || st.feet?.R || !st.pos) return st;
  const a = key._anchor || (key._anchor = (() => { const s0 = typeof key.s === 'function' ? key.s(Math.max(0, key.t), 0) : key.s; return s0?.pos ? { pos: s0.pos.clone(), L: stanceFoot(s0, 'L', k), R: stanceFoot(s0, 'R', k) } : null; })());
  if (!a || Math.hypot(st.pos.x - a.pos.x, st.pos.z - a.pos.z) > 0.3) return st;
  return { ...st, feet: { L: a.L, R: a.R } };
}
// timeline of keyed states for a character: [{t, state(fn or obj)}]; blends over `blend` seconds
export function sampleTimeline(keys, t, blend = 0.35, k = 1) {
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const cur = keys[i], sA = planted(cur, typeof cur.s === 'function' ? cur.s(t, t - cur.t) : cur.s, k);
  if (i > 0) {
    const prev = keys[i - 1], bl = cur.blend ?? blend, u = (t - cur.t) / bl;
    if (u < 1) { const sP = planted(prev, typeof prev.s === 'function' ? prev.s(t, t - prev.t) : prev.s, k); return blendStates(sP, sA, ease(u), k); }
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
