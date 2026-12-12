// Procedural 3D character: bone hierarchy + sculpted body/clothing meshes + face rig + two-bone IK.
// Local frame: faces +Z, up +Y, character's LEFT is +X. Root sits on the ground between the feet.
import * as THREE from 'three';
import { clamp, lerp, hash2, smoothstep } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V();

function limbGeo(len, r0, r1, { seg = 14, bulge = 0.12, flatZ = 1.0 } = {}) {
  // tapered, slightly muscular limb hanging along -Y from the joint
  const pts = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = -t * len;
    let r = lerp(r0, r1, t) * (1 + bulge * Math.sin(Math.PI * Math.min(1, t * 1.25)));
    if (i === 0) r *= 0.92; if (i === N) r *= 0.9;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  pts.unshift(new THREE.Vector2(0.0001, r0 * 0.5)); pts.push(new THREE.Vector2(0.0001, -len - r1 * 0.5));
  const g = new THREE.LatheGeometry(pts, seg); g.scale(1, 1, flatZ); g.computeVertexNormals(); return g;
}
function ellip(rx, ry, rz, seg = 24) { const g = new THREE.SphereGeometry(1, seg, Math.max(8, seg * 0.66 | 0)); g.scale(rx, ry, rz); return g; }

export class Character {
  constructor(opt = {}) {
    const o = this.o = Object.assign({
      name: 'man', height: 1.8, bulk: 1.0, belly: 0.0, skin: 0xd9a27e, shirt: 0x3d6fb3, pants: 0x4a3c2c, boots: 0x2b1d14,
      hair: 0x3a2516, beard: false, hairStyle: 'short', sleeves: 'rolled', vest: null, seed: 1, eyeColor: 0x4a3220,
    }, opt);
    const k = this.k = o.height / 1.8, b = o.bulk;
    this.root = new THREE.Group(); this.root.name = o.name;
    const J = this.j = {};
    const bone = (name, parent, p) => { const n = new THREE.Object3D(); n.name = name; n.position.copy(p); parent.add(n); J[name] = n; return n; };
    // skeleton
    bone('hips', this.root, V(0, 0.96 * k, 0));
    bone('spine', J.hips, V(0, 0.11 * k, 0));
    bone('chest', J.spine, V(0, 0.19 * k, 0));
    bone('neck', J.chest, V(0, 0.24 * k, -0.005));
    bone('head', J.neck, V(0, 0.085 * k, 0.012));
    for (const [s, sx] of [['L', 1], ['R', -1]]) {
      bone('clav' + s, J.chest, V(sx * 0.05 * b, 0.19 * k, -0.01));
      bone('upperArm' + s, J['clav' + s], V(sx * 0.135 * k * b, -0.015, 0));
      bone('foreArm' + s, J['upperArm' + s], V(0, -0.29 * k, 0));
      bone('hand' + s, J['foreArm' + s], V(0, -0.255 * k, 0));
      bone('thigh' + s, J.hips, V(sx * 0.095 * k * Math.sqrt(b), -0.035 * k, 0));
      bone('shin' + s, J['thigh' + s], V(0, -0.445 * k, 0));
      bone('foot' + s, J['shin' + s], V(0, -0.43 * k, 0));
    }
    this.len = { ua: 0.29 * k, fa: 0.255 * k, th: 0.445 * k, sh: 0.43 * k, ankle: 0.08 * k };
    this.rest = {}; for (const [n, x] of Object.entries(J)) this.rest[n] = x.position.clone();
    this.buildMeshes();
    this.root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  }

  mats() {
    const o = this.o;
    const skin = new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color(0xffc0a0), sheenRoughness: 0.6 });
    const cloth = (c, r = 0.95) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, sheen: 0.25, sheenColor: new THREE.Color(c), sheenRoughness: 0.9 });
    return {
      skin, shirt: cloth(o.shirt), pants: cloth(o.pants), vest: o.vest ? cloth(o.vest) : null,
      boots: new THREE.MeshStandardMaterial({ color: o.boots, roughness: 0.6 }),
      hair: new THREE.MeshStandardMaterial({ color: o.hair, roughness: 0.85 }),
      belt: new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.5 }),
      white: new THREE.MeshPhysicalMaterial({ color: 0xf4f0ea, roughness: 0.25, clearcoat: 0.6 }),
      iris: new THREE.MeshPhysicalMaterial({ color: o.eyeColor, roughness: 0.3, clearcoat: 1 }),
      pupil: new THREE.MeshBasicMaterial({ color: 0x050505 }),
      mouth: new THREE.MeshStandardMaterial({ color: 0x4a1612, roughness: 0.7, side: THREE.DoubleSide }),
      lip: new THREE.MeshStandardMaterial({ color: new THREE.Color(o.skin).multiplyScalar(0.8).lerp(new THREE.Color(0xa0524a), 0.35), roughness: 0.5 }),
      teeth: new THREE.MeshStandardMaterial({ color: 0xf2ece0, roughness: 0.4 }),
    };
  }

  add(parent, geo, mat, p = V(), r = null) { const m = new THREE.Mesh(geo, mat); m.position.copy(p); if (r) m.rotation.set(...r); parent.add(m); return m; }

  buildMeshes() {
    const J = this.j, k = this.k, b = this.o.bulk, o = this.o, M = this.M = this.mats();
    const top = M.vest || M.shirt;
    // pelvis + trousers top, belt
    this.add(J.hips, ellip(0.15 * k * b, 0.115 * k, 0.105 * k * b), M.pants, V(0, -0.0 * k, 0));
    this.add(J.hips, new THREE.CylinderGeometry(0.152 * k * b, 0.152 * k * b, 0.04 * k, 24).scale(1, 1, 0.74), M.belt, V(0, 0.075 * k, 0));
    // abdomen + chest (shirt)
    this.add(J.spine, ellip(0.152 * k * b * (1 + o.belly * 0.12), 0.2 * k, 0.112 * k * b * (1 + o.belly * 0.35)), M.shirt, V(0, 0.08 * k, 0.004 + o.belly * 0.02));
    this.add(J.chest, ellip(0.178 * k * b, 0.19 * k, 0.12 * k * b), top, V(0, 0.105 * k, 0.0));
    this.add(J.chest, ellip(0.195 * k * b, 0.07 * k, 0.1 * k * b), top, V(0, 0.2 * k, -0.01));          // shoulder yoke
    if (M.vest) this.add(J.chest, ellip(0.175 * k * b, 0.14 * k, 0.128 * k * b), M.shirt, V(0, 0.15 * k, 0.012)).scale.set(0.4, 1, 1);  // shirt peeking at the vest opening
    // neck + head
    this.add(J.neck, new THREE.CylinderGeometry(0.05 * k * Math.sqrt(b), 0.058 * k * Math.sqrt(b), 0.12 * k, 16), M.skin, V(0, 0.03 * k, 0));
    this.add(J.neck, new THREE.TorusGeometry(0.06 * k * Math.sqrt(b), 0.018 * k, 8, 20).rotateX(Math.PI / 2), M.shirt, V(0, -0.015 * k, 0));  // collar
    this.buildHead(J.head);
    // arms
    for (const s of ['L', 'R']) {
      const sx = s === 'L' ? 1 : -1;
      this.add(J['upperArm' + s], ellip(0.054 * k * b, 0.06 * k, 0.056 * k * b), M.shirt, V(0, -0.01, 0));           // shoulder cap
      this.add(J['upperArm' + s], limbGeo(0.29 * k, 0.052 * k * b, 0.042 * k * b, { bulge: 0.18 }), M.shirt);
      const faMat = o.sleeves === 'rolled' ? M.skin : M.shirt;
      this.add(J['foreArm' + s], ellip(0.045 * k * b, 0.045 * k, 0.045 * k * b), o.sleeves === 'rolled' ? M.shirt : M.shirt, V(0, 0.0, 0));  // elbow / rolled cuff
      if (o.sleeves === 'rolled') this.add(J['foreArm' + s], new THREE.TorusGeometry(0.043 * k * b, 0.014 * k, 6, 16).rotateX(Math.PI / 2), M.shirt, V(0, -0.03 * k, 0));
      this.add(J['foreArm' + s], limbGeo(0.255 * k, 0.041 * k * b, 0.03 * k * b, { bulge: 0.2 }), faMat);
      this.buildHand(J['hand' + s], sx);
      // legs
      this.add(J['thigh' + s], limbGeo(0.445 * k, 0.085 * k * Math.sqrt(b), 0.058 * k * Math.sqrt(b), { bulge: 0.1 }), M.pants);
      this.add(J['shin' + s], ellip(0.06 * k, 0.065 * k, 0.065 * k), M.pants);
      this.add(J['shin' + s], limbGeo(0.43 * k, 0.058 * k * Math.sqrt(b), 0.045 * k, { bulge: 0.15 }), M.pants);
      // boot: shaft + foot
      this.add(J['shin' + s], new THREE.CylinderGeometry(0.05 * k, 0.053 * k, 0.16 * k, 16), M.boots, V(0, -0.36 * k, 0));
      const foot = this.add(J['foot' + s], ellip(0.048 * k, 0.04 * k, 0.12 * k), M.boots, V(0, -0.035 * k, 0.05 * k));
      this.add(J['foot' + s], new THREE.BoxGeometry(0.1 * k, 0.018 * k, 0.26 * k), M.belt, V(0, -0.072 * k, 0.045 * k));   // sole
    }
  }

  buildHand(h, sx) {
    const k = this.k, M = this.M, b = Math.sqrt(this.o.bulk);
    const palm = this.add(h, ellip(0.042 * k * b, 0.05 * k, 0.02 * k * b), M.skin, V(0, -0.045 * k, 0));
    const fing = new THREE.Object3D(); fing.position.set(0, -0.085 * k, 0); h.add(fing);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Object3D(); f.position.set((i - 1.5) * 0.018 * k * b, 0, 0); fing.add(f);
      this.add(f, new THREE.CapsuleGeometry(0.0085 * k * b, (0.05 - Math.abs(i - 1.3) * 0.008) * k, 4, 8), M.skin, V(0, -0.028 * k, 0));
    }
    const th = new THREE.Object3D(); th.position.set(sx * 0.035 * k * b, -0.03 * k, 0.012 * k); h.add(th);
    this.add(th, new THREE.CapsuleGeometry(0.01 * k * b, 0.035 * k, 4, 8), M.skin, V(0, -0.022 * k, 0));
    th.rotation.set(0.3, 0, sx * 0.6);
    h.userData = { fing, th, sx };
  }

  buildHead(H) {
    const k = this.k, M = this.M, o = this.o;
    const R = 0.112 * k;
    this.headR = R;
    const skull = this.add(H, ellip(R * 0.93, R * 1.08, R), M.skin, V(0, 0.115 * k, 0));
    this.add(H, ellip(R * 0.72, R * 0.55, R * 0.8), M.skin, V(0, 0.045 * k, 0.025 * k));              // jaw
    this.add(H, ellip(R * 0.16, R * 0.22, R * 0.2), M.skin, V(0, 0.1 * k, R * 1.0)).rotation.x = -0.2;  // nose
    this.add(H, ellip(R * 0.12, R * 0.12, R * 0.12), M.skin, V(0, 0.078 * k, R * 1.06));               // nose tip
    for (const sx of [1, -1]) this.add(H, ellip(R * 0.1, R * 0.2, R * 0.16), M.skin, V(sx * R * 0.93, 0.105 * k, -0.01 * k));  // ears
    // hair
    const hair = ellip(R * 0.99, R * 1.0, R * 1.04, 32);
    const p = hair.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i);
      let s = 1 + hash2(i, 3, this.o.seed) * 0.05;
      if (y < -0.1 * R && z > -0.2 * R) s *= 0.9;       // cut away at the face/neck
      p.setXYZ(i, p.getX(i) * s, y * s, z * s);
    }
    hair.computeVertexNormals();
    const hm = this.add(H, hair, M.hair, V(0, 0.135 * k, -0.012 * k));
    hm.material = M.hair;
    // clip hair: only the top cap (use a clipping-free trick: scale down front-bottom vertices)
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const front = z > R * 0.35 && y < R * 0.45, low = y < -R * 0.25 && z > -R * 0.5;
      if (front || low) p.setXYZ(i, x * 0.86, y * 0.86 + (front ? -0.0 : 0), z * 0.86);
    }
    hair.computeVertexNormals();
    if (o.beard) {
      const bd = ellip(R * 0.8, R * 0.55, R * 0.85, 24); const bp = bd.attributes.position;
      for (let i = 0; i < bp.count; i++) { const z = bp.getZ(i); if (z < 0) bp.setZ(i, z * 0.3); }
      bd.computeVertexNormals();
      this.add(H, bd, M.hair, V(0, 0.03 * k, 0.03 * k));
    }
    // eyes
    this.eyes = [];
    for (const sx of [1, -1]) {
      const pivot = new THREE.Object3D(); pivot.position.set(sx * R * 0.38, 0.13 * k, R * 0.8); H.add(pivot);
      const er = R * 0.2;
      this.add(pivot, new THREE.SphereGeometry(er, 20, 14), M.white);
      this.add(pivot, new THREE.CircleGeometry(er * 0.55, 20), M.iris, V(0, 0, er * 0.985));
      this.add(pivot, new THREE.CircleGeometry(er * 0.26, 16), M.pupil, V(0, 0, er * 0.995));
      // lids (skin shells that rotate to close)
      const lidU = new THREE.Object3D(); pivot.add(lidU); const lidD = new THREE.Object3D(); pivot.add(lidD);
      this.add(lidU, new THREE.SphereGeometry(er * 1.12, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), M.skin);
      this.add(lidD, new THREE.SphereGeometry(er * 1.1, 20, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5), M.skin);
      // brow
      const brow = this.add(H, new THREE.CapsuleGeometry(R * 0.045, R * 0.3, 4, 8).rotateZ(Math.PI / 2), M.hair, V(sx * R * 0.4, 0.165 * k, R * 0.9));
      this.eyes.push({ pivot, lidU, lidD, brow, sx, browRest: brow.position.clone() });
    }
    // mouth: dynamic contour mesh on the face surface
    this.mouthN = 10;
    const mg = new THREE.BufferGeometry(); const n = this.mouthN;
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3), 3));
    const idx = []; for (let i = 0; i < n; i++) { const a = i, bb = i + 1, c = n + 1 + i, d = n + 2 + i; idx.push(a, c, bb, bb, c, d); }
    mg.setIndex(idx);
    this.mouth = this.add(H, mg, M.mouth, V(0, 0.058 * k, 0)); this.mouth.frustumCulled = false; this.mouth.castShadow = false;
    const lipG = new THREE.BufferGeometry(); lipG.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3 * 2), 3));
    const li = []; for (let L = 0; L < 2; L++) { const o0 = L * 2 * (n + 1); for (let i = 0; i < n; i++) { const a = o0 + i, bb = a + 1, c = o0 + n + 1 + i, d = c + 1; li.push(a, c, bb, bb, c, d); } }
    lipG.setIndex(li);
    this.lips = this.add(H, lipG, M.lip, V(0, 0.058 * k, 0)); this.lips.frustumCulled = false; this.lips.castShadow = false;
    this.teeth = this.add(H, ellip(R * 0.3, R * 0.06, R * 0.1), M.teeth, V(0, 0.07 * k, R * 0.8));
    this.faceState = { open: 0, smile: 0, wide: 0 };
    this.setMouth(0, 0.2, 0);
  }

  // mouth shape: open 0..1, smile -1..1 (frown..grin), wide 0..1
  setMouth(open, smile, wide = 0) {
    const n = this.mouthN, R = this.headR, k = this.k;
    const W = R * (0.33 + wide * 0.16 + Math.max(0, smile) * 0.08);
    const pos = this.mouth.geometry.attributes.position, lp = this.lips.geometry.attributes.position;
    const surf = (x, y) => { const rr = R * 1.0; const zz = Math.sqrt(Math.max(0, rr * rr - x * x * 1.6 - (y * 0.8) ** 2)); return zz * 0.95 + R * 0.04; };
    const lipT = R * 0.05;
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, x = u * W;
      const curve = -smile * R * 0.11 * (1 - u * u) + smile * R * 0.04;     // corners up for smile
      const yT = curve + open * R * 0.14 * (1 - u * u) * 0.6;
      const yB = curve - open * R * 0.42 * Math.pow(1 - u * u, 0.8);
      pos.setXYZ(i, x, yT, surf(x, yT) - 0.002);
      pos.setXYZ(n + 1 + i, x, yB, surf(x, yB) - 0.002);
      // lips: band above top contour and below bottom contour
      const th = lipT * (1 - Math.pow(Math.abs(u), 3));
      lp.setXYZ(i, x, yT + th * 0.8, surf(x, yT + th));
      lp.setXYZ(n + 1 + i, x, yT - 0.0006, surf(x, yT) + 0.0008);
      const o2 = 2 * (n + 1);
      lp.setXYZ(o2 + i, x, yB + 0.0006, surf(x, yB) + 0.0008);
      lp.setXYZ(o2 + n + 1 + i, x, yB - th * 1.1, surf(x, yB - th));
    }
    pos.needsUpdate = true; lp.needsUpdate = true;
    this.mouth.geometry.computeBoundingSphere(); this.lips.geometry.computeVertexNormals();
    this.teeth.visible = open > 0.12; this.teeth.position.y = 0.058 * k + (smile > 0.3 ? 0.0 : -0.002);
    this.teeth.scale.set(0.8 + wide * 0.4, 1, 1);
  }

  // ---------------- per-frame posing ----------------
  resetPose() {
    for (const [n, x] of Object.entries(this.j)) { x.position.copy(this.rest[n]); x.quaternion.identity(); x.scale.set(1, 1, 1); }
  }
  // pose: {joint: [rx, ry, rz]} radians (applied on top of rest)
  applyPose(pose) {
    for (const [n, e] of Object.entries(pose)) { const jj = this.j[n]; if (!jj) continue; jj.quaternion.multiply(_q.setFromEuler(new THREE.Euler(e[0] || 0, e[1] || 0, e[2] || 0, 'YXZ'))); }
  }
  place(pos, heading) { this.root.position.copy(pos); this.root.rotation.set(0, heading, 0); }

  orient(bone, dirW, poleW) {
    // make bone's local -Y point along dirW, local +Z toward poleW (orthogonalised)
    const y = _a.copy(dirW).normalize().negate();
    const z = _b.copy(poleW).addScaledVector(y, -_b.copy(poleW).dot(y)); if (z.lengthSq() < 1e-8) z.set(0, 0, 1); z.normalize();
    const x = _c.crossVectors(y, z).normalize();
    _m.makeBasis(x, y, z); _q.setFromRotationMatrix(_m);
    bone.parent.getWorldQuaternion(_q2); bone.quaternion.copy(_q2.invert().multiply(_q));
    bone.updateMatrixWorld(true);
  }
  // analytic two-bone IK. bend: world direction the middle joint should point toward
  ik(upper, lower, la, lb, target, bend) {
    upper.updateWorldMatrix(true, false);
    const S = upper.getWorldPosition(V());
    const d = V().subVectors(target, S); const dist = clamp(d.length(), Math.abs(la - lb) + 1e-3, la + lb - 1e-4); d.normalize();
    const cosA = clamp((la * la + dist * dist - lb * lb) / (2 * la * dist), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const p = V().copy(bend).addScaledVector(d, -bend.dot(d)); if (p.lengthSq() < 1e-8) p.set(0, 0, 1); p.normalize();
    const E = V().copy(S).addScaledVector(d, la * cosA).addScaledVector(p, la * sinA);
    const T = V().copy(S).addScaledVector(d, dist);
    // twist reference: keep the limb's "front" (+Z) roughly toward the bend side
    this.orient(upper, V().subVectors(E, S), p);
    this.orient(lower, V().subVectors(T, E), p.clone().negate().addScaledVector(V().subVectors(T, E).normalize(), 0));
    return { E, T, reached: d.length() > 0 };
  }
  armIK(side, target, bend) {
    return this.ik(this.j['upperArm' + side], this.j['foreArm' + side], this.len.ua, this.len.fa, V().copy(target).addScaledVector(this._handOffsetDir(side), 0), bend);
  }
  _handOffsetDir() { return V(); }
  legIK(side, ankle, kneeDir) { return this.ik(this.j['thigh' + side], this.j['shin' + side], this.len.th, this.len.sh, ankle, kneeDir); }
  // set a bone's world orientation from a world quaternion
  setWorldQuat(bone, qW) { bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(_q2); bone.quaternion.copy(_q2.invert().multiply(qW)); bone.updateMatrixWorld(true); }

  // face: {gaze: Vector3|null, blink: 0..1, brow: -1..1 (frown..raise), browWorry: 0..1, open, smile, wide, flush 0..1, squint 0..1}
  setFace(f, t = 0) {
    const H = this.j.head; H.updateWorldMatrix(true, false);
    const blinkAuto = this.blinkAt(t);
    const close = clamp(Math.max(f.blink ?? 0, blinkAuto, f.squint ?? 0));
    for (const e of this.eyes) {
      if (f.gaze) {
        const local = H.worldToLocal(f.gaze.clone()).sub(e.pivot.position);
        const yaw = clamp(Math.atan2(local.x, local.z), -0.6, 0.6), pitch = clamp(Math.atan2(-local.y, Math.hypot(local.x, local.z)), -0.45, 0.45);
        e.pivot.rotation.set(pitch, yaw, 0, 'YXZ');
      } else e.pivot.rotation.set(0, 0, 0);
      // lids: upper rotates down to close; lower rises a little
      const openU = lerp(-1.25, 0.05, close) + (f.wideEyes ?? 0) * -0.25;
      e.lidU.rotation.set(openU - e.pivot.rotation.x, -e.pivot.rotation.y, 0);
      e.lidD.rotation.set(lerp(0.95, 0.1, close * 0.6 + (f.squint ?? 0) * 0.3) - e.pivot.rotation.x, -e.pivot.rotation.y, 0);
      const br = f.brow ?? 0, worry = f.browWorry ?? 0;
      e.brow.position.copy(e.browRest); e.brow.position.y += br * this.headR * 0.12 - close * this.headR * 0.03;
      e.brow.rotation.set(0, 0, e.sx * (-br * 0.15 + worry * 0.35 - Math.max(0, -br) * 0.25));
    }
    this.setMouth(f.open ?? 0, f.smile ?? 0.1, f.wide ?? 0);
    const flush = clamp(f.flush ?? 0);
    this.M.skin.color.set(this.o.skin).lerp(new THREE.Color(0xd8584a), flush * 0.45);
  }
  blinkAt(t) {
    // deterministic blinks every ~2.5-4.5 s, 0.16 s long
    const s = this.o.seed; let tt = 0.7 + hash2(s, 0, 5) * 2;
    for (let i = 0; i < 40; i++) {
      if (t < tt) break;
      if (t < tt + 0.16) { const x = (t - tt) / 0.16; return Math.sin(Math.PI * x); }
      tt += 2.4 + hash2(s, i, 7) * 2.2;
    }
    return 0;
  }
  setGrip(side, curl = 0.8) {
    const h = this.j['hand' + side]; const u = h.userData; if (!u.fing) return;
    u.fing.rotation.x = curl * 1.4; u.th.rotation.set(0.3 + curl * 0.5, 0, u.sx * (0.6 - curl * 0.3));
  }
}

// ---------------------------------------------------------------------------------------------------------
// StickFigure: the same skeleton, IK and acting as Character, drawn as a 3D stick figure in the stickman
// skill's B1 language (directing-stickman-videos/references/b1-minimal-handdrawn.md): a modest round paper-white
// head with an ink outline, a single-line torso and limbs, small oval hands and feet, black oval eyes, pushed
// brows and a clearly changing mouth. About 4.5 heads tall. One colour accent per character (scarf, band, cap)
// so the cast stays readable; strong men draw with a heavier stroke.
export class StickFigure extends Character {
  constructor(opt) { super(opt); this.root.traverse((m) => { if (m.material === this.M.cheek) m.castShadow = false; }); }
  mats() {
    const o = this.o;
    return {
      ink: new THREE.MeshBasicMaterial({ color: 0x15161b }),
      paper: new THREE.MeshToonMaterial({ color: 0xfbfaf6, emissive: 0xfdfdfc, emissiveIntensity: 0.32, gradientMap: (() => { const d = new Uint8Array([200, 200, 200, 255, 236, 236, 236, 255]); const t = new THREE.DataTexture(d, 2, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })() }),
      outline: new THREE.MeshBasicMaterial({ color: 0x15161b, side: THREE.BackSide }),
      accent: new THREE.MeshLambertMaterial({ color: o.shirt, emissive: o.shirt, emissiveIntensity: 0.25 }),
      cheek: new THREE.MeshBasicMaterial({ color: 0xff7a7a, transparent: true, opacity: 0, depthWrite: false }),
      skin: new THREE.MeshBasicMaterial({ color: 0xffffff }),   // kept for API compatibility (setFace flush)
    };
  }
  seg(parent, a, b, r) {
    // ink capsule from a to b in parent's local frame
    const d = V().subVectors(b, a), L = d.length(); if (L < 1e-4) return null;
    const m = this.add(parent, new THREE.CapsuleGeometry(r, L, 4, 10), this.M.ink, V().addVectors(a, b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  }
  buildMeshes() {
    const J = this.j, k = this.k, o = this.o, M = this.M = this.mats();
    const r = this.stroke = 0.021 * k * (0.75 + 0.25 * o.bulk);
    const O = V();
    this.seg(J.hips, O, J.spine.position, r);
    this.seg(J.spine, O, J.chest.position, r);
    this.seg(J.chest, O, J.neck.position, r);
    this.seg(J.neck, O, V(0, 0.06 * k, 0), r * 0.9);
    for (const s of ['L', 'R']) {
      this.seg(J.chest, J.neck.position.clone().multiplyScalar(0.92), J['clav' + s].position.clone().add(J['upperArm' + s].position), r * 0.95);   // shoulder
      this.seg(J['upperArm' + s], O, J['foreArm' + s].position, r);
      this.seg(J['foreArm' + s], O, J['hand' + s].position, r * 0.92);
      this.add(J['foreArm' + s], new THREE.SphereGeometry(r * 1.05, 10, 8), M.ink);                                  // elbow joint, keeps the line unbroken
      this.add(J['hand' + s], ellip(0.028 * k, 0.04 * k, 0.02 * k, 12), M.ink, V(0, -0.03 * k, 0));                 // small oval hand
      this.seg(J.hips, O, J['thigh' + s].position, r);
      this.seg(J['thigh' + s], O, J['shin' + s].position, r);
      this.add(J['shin' + s], new THREE.SphereGeometry(r * 1.05, 10, 8), M.ink);
      this.seg(J['shin' + s], O, J['foot' + s].position, r);
      this.add(J['foot' + s], ellip(0.034 * k, 0.026 * k, 0.07 * k, 12), M.ink, V(0, -0.045 * k, 0.04 * k));       // small oval foot
      J['hand' + s].userData = {};
    }
    this.buildHead(J.head);
  }
  buildHead(H) {
    const k = this.k, M = this.M, o = this.o;
    const R = this.headR = 0.17 * k;
    const c = this.headC = V(0, 0.12 * k, 0.0);
    const face = this.face = new THREE.Group(); face.position.copy(c); H.add(face);
    this.add(face, new THREE.SphereGeometry(R, 32, 24), M.paper);
    this.add(face, new THREE.SphereGeometry(R * 1.075, 32, 24), M.outline);                    // ink outline (inverted hull)
    const onS = (x, y, lift = 1.0) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return V(x * R * lift, y * R * lift, z * R * lift); };
    // eyes: black ovals that slide on the head toward the gaze
    this.eyes = [];
    for (const sx of [1, -1]) {
      const pivot = new THREE.Object3D(); face.add(pivot);
      const p = onS(sx * 0.33, 0.1, 1.0);
      const eye = this.add(pivot, ellip(R * 0.1, R * 0.15, R * 0.06, 14), M.ink, p);
      eye.lookAt(p.clone().multiplyScalar(2));
      const brow = this.add(face, new THREE.CapsuleGeometry(R * 0.035, R * 0.24, 4, 8).rotateZ(Math.PI / 2), M.ink, onS(sx * 0.34, 0.42, 1.01));
      brow.lookAt(brow.position.clone().multiplyScalar(2)); brow.userData.q0 = brow.quaternion.clone();
      const cheek = this.add(face, new THREE.CircleGeometry(R * 0.13, 16), M.cheek, onS(sx * 0.55, -0.2, 1.012));
      cheek.lookAt(cheek.position.clone().multiplyScalar(2));
      this.eyes.push({ pivot, eye, brow, sx, browRest: brow.position.clone() });
    }
    // mouth: one filled ink shape on the sphere: a line when closed, an open shape when talking/shouting
    const n = this.mouthN = 12;
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 2 * 3), 3));
    const idx = []; for (let i = 0; i < n; i++) { const a = i, bb = i + 1, cc = n + 1 + i, d = n + 2 + i; idx.push(a, cc, bb, bb, cc, d, a, bb, cc, bb, d, cc); }
    mg.setIndex(idx);
    this.mouth = this.add(face, mg, M.ink); this.mouth.frustumCulled = false; this.mouth.castShadow = false;
    // identity: accent piece + hair / beard marks
    const neckBand = this.add(this.j.neck, new THREE.TorusGeometry(0.05 * k, 0.022 * k, 8, 20).rotateX(Math.PI / 2), M.accent, V(0, 0.02 * k, 0));
    // identity marks (story.json cast: mark = scarf|band|bow|tie|cap|none, hair = cowlick|bun|pony|spiky|none,
    // beard, glasses); the boulder film's defaults: james = scarf + cowlick, everyone else = band
    const mark = o.mark ?? (o.name === 'james' ? 'scarf' : 'band'), hair = o.hairMark ?? (o.name === 'james' ? 'cowlick' : 'none');
    if (mark === 'scarf') { const tail = this.add(this.j.neck, new THREE.ConeGeometry(0.035 * k, 0.12 * k, 8), M.accent, V(0.02 * k, -0.03 * k, -0.06 * k)); tail.rotation.set(-2.4, 0, 0.3); }
    if (mark === 'band') { const band = this.add(face, new THREE.TorusGeometry(R * 0.985, R * 0.09, 8, 32).rotateX(Math.PI / 2), M.accent, V(0, R * 0.42, 0)); band.rotation.x = -0.12; }
    if (mark === 'bow') for (const sx of [1, -1]) { const c = this.add(face, new THREE.ConeGeometry(R * 0.2, R * 0.38, 10), M.accent, onS(0.5 * sx, 0.78, 1.05)); c.rotation.set(0, 0, sx * 1.75); }
    if (mark === 'tie') { const t = this.add(this.j.chest, new THREE.ConeGeometry(0.04 * k, 0.26 * k, 4), M.accent, V(0, 0.08 * k, 0.03 * k)); t.rotation.set(Math.PI, Math.PI / 4, 0); }
    if (mark === 'cap') {
      this.add(face, new THREE.SphereGeometry(R * 1.04, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), M.accent, V(0, R * 0.08, 0));
      const brim = this.add(face, new THREE.CylinderGeometry(R * 0.6, R * 0.6, R * 0.05, 20, 1, false, -Math.PI / 2, Math.PI), M.accent, V(0, R * 0.42, R * 0.45)); brim.rotation.x = 0.18;
    }
    if (hair === 'cowlick') for (let i = 0; i < 3; i++) { const f = this.add(face, new THREE.CapsuleGeometry(R * 0.03, R * (0.22 - i * 0.04), 4, 6), M.ink, onS(-0.08 + i * 0.1, 0.97, 1.05)); f.rotation.set(0.2, 0, -0.5 + i * 0.45); }
    if (hair === 'spiky') for (let i = 0; i < 5; i++) { const f = this.add(face, new THREE.ConeGeometry(R * 0.07, R * 0.3, 6), M.ink, onS(-0.4 + i * 0.2, 0.9 - Math.abs(i - 2) * 0.08, 1.04)); f.rotation.set(0, 0, (2 - i) * 0.3); }
    if (hair === 'bun') this.add(face, new THREE.SphereGeometry(R * 0.32, 16, 12), M.ink, V(0, R * 0.95, -R * 0.35));
    if (hair === 'pony') { this.add(face, new THREE.SphereGeometry(R * 0.2, 12, 10), M.ink, V(0, R * 0.55, -R * 0.95)); const tl = this.add(face, new THREE.CapsuleGeometry(R * 0.12, R * 0.6, 4, 8), M.ink, V(0, R * 0.1, -R * 1.12)); tl.rotation.x = 0.35; }
    if (o.glasses) for (const sx of [1, -1]) { const g = this.add(face, new THREE.TorusGeometry(R * 0.17, R * 0.025, 6, 20), M.ink, onS(sx * 0.33, 0.1, 1.03)); g.lookAt(g.position.clone().multiplyScalar(2)); }
    if (o.beard) {                                                                              // scribbled beard: a heavy ink jaw-line
      const bd = new THREE.TorusGeometry(R * 0.93, R * 0.075, 8, 28, Math.PI * 0.9); bd.rotateZ(Math.PI * 1.05);
      const bm = this.add(face, bd, M.ink, V(0, -R * 0.12, R * 0.22)); bm.scale.set(0.95, 0.75, 0.55); bm.rotation.x = 0.35;
    }
    this.faceState = { open: 0, smile: 0, wide: 0 };
    this.setMouth(0, 0.2, 0);
  }
  setMouth(open, smile, wide = 0) {
    const n = this.mouthN, R = this.headR;
    const Wd = R * (0.26 + wide * 0.14 + Math.max(0, smile) * 0.08 + open * 0.04);
    const y0 = -R * 0.36, lt = R * 0.05;
    const pos = this.mouth.geometry.attributes.position;
    const surf = (x, y) => Math.sqrt(Math.max(0, (R * 1.012) ** 2 - x * x - y * y));
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, x = u * Wd, e = 1 - u * u;
      const curve = -smile * R * 0.14 * e + smile * R * 0.05;
      const yT = y0 + curve + open * R * 0.08 * e;
      const yB = y0 + curve - lt * (0.5 + 0.5 * Math.sqrt(e)) - open * R * 0.42 * Math.pow(e, 0.8);
      pos.setXYZ(i, x, yT, surf(x, yT)); pos.setXYZ(n + 1 + i, x, yB, surf(x, yB));
    }
    pos.needsUpdate = true; this.mouth.geometry.computeBoundingSphere();
  }
  setFace(f, t = 0) {
    const H = this.j.head; H.updateWorldMatrix(true, false);
    const close = clamp(Math.max(f.blink ?? 0, this.blinkAt(t), (f.squint ?? 0) * 0.75));
    const wideE = f.wideEyes ?? 0, R = this.headR;
    for (const e of this.eyes) {
      if (f.gaze) {
        const local = this.face.worldToLocal(f.gaze.clone());
        const yaw = clamp(Math.atan2(local.x, local.z), -0.6, 0.6), pitch = clamp(Math.atan2(-local.y, Math.hypot(local.x, local.z)), -0.5, 0.5);
        e.pivot.rotation.set(pitch * 0.28, yaw * 0.32, 0, 'YXZ');
      } else e.pivot.rotation.set(0, 0, 0);
      e.eye.scale.set(1 + wideE * 0.35, Math.max(0.1, (1 - close) * (1 + wideE * 0.5)), 1);
      const br = f.brow ?? 0, worry = f.browWorry ?? 0;
      e.brow.position.copy(e.browRest); e.brow.position.y += br * R * 0.12 + wideE * R * 0.08 - close * R * 0.03;
      e.brow.quaternion.copy(e.brow.userData.q0); e.brow.rotateZ(e.sx * (-br * 0.25 + worry * 0.5 - Math.max(0, -br) * 0.45));
    }
    this.setMouth(f.open ?? 0, f.smile ?? 0.1, f.wide ?? 0);
    this.M.cheek.opacity = clamp(f.flush ?? 0) * 0.75;
  }
  setGrip() {}
}
