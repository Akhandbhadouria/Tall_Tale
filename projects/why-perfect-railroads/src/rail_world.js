// Why Perfect Railroads Don't Work: sets.
//   makeLine(E)   sunny countryside with a straight track that sweeps into a left-hand curve, a steam train that
//                 follows the track (posAt(s)), telegraph poles, and glowing overlays for the curve's two rails.
//   makeShop(E)   warm wheel shop: a short straight track running toward camera and ONE wheelset (axle + two wheels)
//                 whose tread can be a cylinder, a gentle cone or a steep cone. update({ taper, shift, yaw, spin }).
//   makeHeat(E)   a second stretch of countryside with a straight track whose rails can be laid, glow hot and buckle
//                 sideways (sun kink), plus a rail puller clamp for the stretching beat.
import * as THREE from 'three';
import { clamp } from './core/lib.js';
import { T, mat, sky, clouds, sunlight, hills, tree, pole, wire } from './core/world.js';
import * as WD from './core/world.js';
import { train } from './core/props.js';

const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const GAUGE = 0.72;                    // half gauge (m): rails at ±0.72 like props.rails()
const STEEL = () => mat({ color: '#7A7470', roughness: 0.35, metalness: 0.65 });

/* ---------- shared countryside ---------- */
function land(E, { hot = false, cool = false } = {}) {
  const scene = new THREE.Scene();
  sky(scene, hot ? { top: '#4F8FD8', horizon: '#F6D9A8' } : cool ? { top: '#5E8FD0', horizon: '#D6E6F2' } : { top: '#3D8EE0', horizon: '#CBEAF8' });
  const sun = sunlight(scene, E, hot ? { col: '#FFD39A', i: 3.0, pos: [10, 14, 8], box: 30, sky: '#FFE6C0', ground: '#B58A55', hemi: 1.2 }
    : { col: '#FFF0D6', i: 2.7, pos: [10, 14, 8], box: 30 });
  clouds(scene, [[-40, 26, -110, 16], [30, 32, -120, 20], [80, 22, -100, 13], [-90, 20, -60, 12]], hot ? '#FFF2DC' : '#FFFFFF');
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat({ map: T.grass(hot ? '#9DB257' : '#6DBB4A', [90, 90]) }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  hills(scene, { z: -90, col: hot ? '#A7B75E' : '#79C25A' });
  return { scene, sun };
}

/* ---------- a track along a centre-line function ---------- */
// path(s) → { p: Vector3, d: Vector3 (unit heading) }. Builds ballast ribbon, ties and two rails from small segments.
function trackAlong(path, s0, s1, { seg = 0.5, glow = false } = {}) {
  const g = new THREE.Group(), n = Math.ceil((s1 - s0) / seg);
  const up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const railL = new THREE.InstancedMesh(new THREE.BoxGeometry(seg * 1.02, 0.1, 0.08), glow ? mat({ color: '#9A8F86', roughness: 0.3, metalness: 0.6, emissive: '#3DA5FF', emissiveIntensity: 0 }) : STEEL(), n);   // left = inner rail of the left curve
  const railR = new THREE.InstancedMesh(railL.geometry, glow ? mat({ color: '#9A8F86', roughness: 0.3, metalness: 0.6, emissive: '#FF8A3D', emissiveIntensity: 0 }) : railL.material, n);  // right = outer rail
  const nt = Math.ceil((s1 - s0) / 0.7);
  const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.1, 2.2), mat({ color: '#5A3E2A', roughness: 0.9 }), nt);
  const place = (mesh, i, s, off, y) => {
    const { p, d } = path(s), nrm = new THREE.Vector3().crossVectors(up, d).normalize();   // left of travel
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d);
    m4.compose(p.clone().addScaledVector(nrm, off).setY(y), q, new THREE.Vector3(1, 1, 1)); mesh.setMatrixAt(i, m4);
  };
  for (let i = 0; i < n; i++) { const s = s0 + (i + 0.5) * seg; place(railL, i, s, GAUGE, 0.17); place(railR, i, s, -GAUGE, 0.17); }
  for (let i = 0; i < nt; i++) place(ties, i, s0 + i * 0.7, 0, 0.07);
  [railL, railR, ties].forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); });
  // ballast ribbon
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + i * seg, { p, d } = path(s), nrm = new THREE.Vector3().crossVectors(up, d).normalize();
    [1.6, -1.6].forEach((o, k) => { const v = p.clone().addScaledVector(nrm, o); pos.push(v.x, 0.02, v.z); uv.push(k, s / 4); });
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setIndex(idx); bg.computeVertexNormals();
  const tex = T.dirt('#9C8A78', [1, 1], false).clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.needsUpdate = true;
  const bed = new THREE.Mesh(bg, mat({ map: tex, side: THREE.DoubleSide })); bed.receiveShadow = true; g.add(bed);
  g.railL = railL; g.railR = railR;
  return g;
}

/* ---------- 1. the line: straight → left curve → straight ---------- */
export const CURVE = { R: 16, s0: 80 };            // straight from x=-80 to x=0, then a left curve of radius 16 (centre at z=-16)
export function linePath(s) {
  const { R, s0 } = CURVE, arc = (Math.PI / 2) * R;
  if (s <= s0) return { p: new THREE.Vector3(s - s0, 0, 0), d: new THREE.Vector3(1, 0, 0) };
  if (s <= s0 + arc) { const f = (s - s0) / R; return { p: new THREE.Vector3(R * Math.sin(f), 0, -R + R * Math.cos(f)), d: new THREE.Vector3(Math.cos(f), 0, -Math.sin(f)) }; }
  const u = s - s0 - arc; return { p: new THREE.Vector3(R, 0, -R - u), d: new THREE.Vector3(0, 0, -1) };
}

function coach() {
  const g = new THREE.Group();
  const red = mat({ color: '#9E3B2E', roughness: 0.55, map: T.planks('#9E3B2E', [2, 1]) }), cream = mat({ color: '#F2E6CF' }), black = mat({ color: '#25242B', roughness: 0.45, metalness: 0.3 });
  const b = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  b(6.4, 1.5, 2.2, red, 0, 1.55, 0); b(6.4, 0.7, 2.21, cream, 0, 2.6, 0); b(6.7, 0.18, 2.5, black, 0, 3.05, 0); b(6.2, 0.3, 1.6, black, 0, 0.75, 0);
  for (let x = -2.6; x <= 2.6; x += 1.04) [1, -1].forEach((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), mat({ color: '#F2D37A', emissive: '#F2C060', emissiveIntensity: 0.35 })); w.position.set(x, 2.6, s * 1.112); if (s < 0) w.rotation.y = Math.PI; g.add(w); });
  const wheels = [];
  [-2.3, -1.5, 1.5, 2.3].forEach((x) => [-GAUGE, GAUGE].forEach((z) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 18), black); w.rotation.x = Math.PI / 2; w.position.set(x, 0.6, z); w.castShadow = true; g.add(w); wheels.push(w); }));
  g.wheels = wheels; return g;
}

export function makeLine(E) {
  const { scene, sun } = land(E);
  const { R, s0 } = CURVE, arc = (Math.PI / 2) * R, S_END = s0 + arc + 60;
  scene.add(trackAlong(linePath, 0, s0));
  const curve = trackAlong(linePath, s0, s0 + arc, { glow: true }); scene.add(curve);
  scene.add(trackAlong(linePath, s0 + arc, S_END));
  const ribbon = (off, col) => {
    const pts = []; for (let i = 0; i <= 64; i++) { const { p, d } = linePath(s0 + (i / 64) * arc); pts.push(p.clone().add(new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(-off)).setY(0.26)); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 128, 0.2, 8), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    scene.add(m); return m;
  };
  const ribIn = ribbon(GAUGE, '#4FB4FF'), ribOut = ribbon(-GAUGE, '#FF9A3D');
  // a "PERFECT" sign board by the track + scenery
  const sb = WD.signBoard('THE PERFECT RAILROAD', { w: 3.4, h: 0.55, bg: '#2E4E3F', fg: '#F2D37A' }); sb.position.set(-9.5, 2.4, -2.4); scene.add(sb);
  [[-11.2, -2.45], [-7.8, -2.45]].forEach(([x, z]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), mat({ color: '#6B4A30' })); p.position.set(x, 1.1, z); p.castShadow = true; scene.add(p); });
  const poles = [];
  for (let x = -70; x <= -2; x += 9) { const p = pole(6); p.position.set(x, 0, -3.4); scene.add(p); poles.push(p); }
  for (let i = 0; i < poles.length - 1; i++) scene.add(wire(new THREE.Vector3(poles[i].position.x, 5.6, -3.4), new THREE.Vector3(poles[i + 1].position.x, 5.6, -3.4), 0.5));
  [[-14, -12, 'round'], [-26, -9, 'cypress'], [6, 8, 'round'], [26, -4, 'round'], [30, -24, 'cypress'], [-4, -26, 'round'], [9, -30, 'cypress'], [-40, 10, 'round'], [22, 10, 'cypress'], [-22, 12, 'round']]
    .forEach(([x, z, k], i) => { const t = tree(1.3 + rnd(i) * 0.5, '#4E9A3C', k); t.position.set(x, 0, z); scene.add(t); });
  // flowers + tufts on the grass
  const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 2400), m4 = new THREE.Matrix4();
  for (let i = 0; i < 2400; i++) { let x, z, j = 0; do { x = (rnd(i + j * 7919) - 0.5) * 70; z = (rnd(i * 3.3 + j * 13.7) - 0.5) * 60; j++; } while (j < 20 && ((Math.abs(z) < 2.2 && x < 0) || (Math.abs(Math.hypot(x, z + R) - R) < 2.2 && x > 0 && z > -R))); m4.makeTranslation(x, 0.06, z); fl.setMatrixAt(i, m4); fl.setColorAt(i, new THREE.Color(['#F2D23A', '#F29BB5', '#FFFFFF', '#B98ACF', '#F28C4A'][i % 5])); }
  scene.add(fl);

  const loco = train(); loco.children[1].visible = false;            // keep the locomotive, drop the mail car
  const car = coach(); scene.add(loco, car);
  const sparks = [];                                                   // spark sprites at the front wheels
  const sc0 = document.createElement('canvas'); sc0.width = sc0.height = 64; { const g = sc0.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.35, 'rgba(255,200,110,0.9)'); gr.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const sparkMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sc0), color: '#FFC36A', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false });
  for (let i = 0; i < 44; i++) { const s = new THREE.Sprite(sparkMat); s.visible = false; scene.add(s); sparks.push(s); }

  const placeOn = (obj, s) => { const { p, d } = linePath(s); obj.position.copy(p); obj.rotation.y = Math.atan2(-d.z, d.x); };
  return {
    scene, sun, curve, loco, car, linePath, S_END,
    /** s = arc-length of the loco centre; spark 0..1 = flange screech at the leading wheels */
    update(t, { s = 60, speed = 6, spark = 0, glowOut = 0, glowIn = 0 } = {}) {
      placeOn(loco, s); placeOn(car, s - 6.3);
      loco.update(t, speed); car.wheels.forEach((w) => { w.rotation.y = -t * speed * 1.6; });
      curve.railR.material.emissiveIntensity = glowOut * 1.6; curve.railL.material.emissiveIntensity = glowIn * 1.6; ribOut.material.opacity = glowOut * 0.9; ribIn.material.opacity = glowIn * 0.9;
      const { p, d } = linePath(s + 1.2), nrm = new THREE.Vector3(-d.z, 0, d.x);    // right-hand (outer) rail at the leading wheels
      sparks.forEach((sp, i) => {
        sp.visible = spark > 0.02;
        if (!sp.visible) return;
        const age = (t * 3.1 + rnd(i)) % 1, dir = rnd(i * 5) - 0.5;
        sp.position.copy(p).addScaledVector(nrm, GAUGE + dir * 0.2).addScaledVector(d, -age * 1.4 * (0.5 + rnd(i * 2)));
        sp.position.y = 0.25 + age * (0.9 + rnd(i * 7)) - age * age * 1.2;
        const sc = (0.09 + rnd(i * 9) * 0.13) * (1 - age) * spark; sp.scale.set(sc, sc, 1);
      });
    },
    posAt: (s) => linePath(s).p,
  };
}

/* ---------- 2. the wheel shop: one wheelset, front view ---------- */
// wheel profile in the lathe's frame: x = radius, y = axial distance outward from the flange face
function wheelGeo(taper) {
  const r0 = 0.46, w = 0.22, pts = [
    new THREE.Vector2(0.0, -0.045), new THREE.Vector2(0.56, -0.045), new THREE.Vector2(0.56, -0.01), new THREE.Vector2(r0 + 0.012, 0.03),
    new THREE.Vector2(r0, 0.045), new THREE.Vector2(r0 - taper * (w - 0.045), w), new THREE.Vector2(0.0, w),
  ];
  return new THREE.LatheGeometry(pts, 48);
}
export function makeShop(E) {
  const set = WD.interior(E, { w: 7, depth: 7, wall: '#7E5236', motif: '#8E6040', floor: '#8F6A48', ceiling: '#4A3428', signText: 'WHEEL SHOP · EST. 1890', picture: false, counterOn: false, litter: false });
  const { scene } = set;
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(12, 14), mat({ map: T.planks('#8F6A48', [4, 5]) })); apron.rotation.x = -Math.PI / 2; apron.position.set(0, -0.002, 8); apron.receiveShadow = true; scene.add(apron);
  // short straight track along z through the room
  const tr = trackAlong((s) => ({ p: new THREE.Vector3(0, 0, 1.5 - s), d: new THREE.Vector3(0, 0, -1) }), 0, 6.5);
  scene.add(tr);
  // workbench + tools for depth
  const bench = new THREE.Group(); bench.position.set(-2.6, 0, -4.2); scene.add(bench);
  const bm = mat({ map: T.planks('#7A4A2C', [1, 1]) });
  const B = (w, h, d, m, x, y, z, p = bench) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  B(1.6, 0.08, 0.8, bm, 0, 0.92, 0); [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]].forEach(([x, z]) => B(0.08, 0.9, 0.08, bm, x, 0.45, z));
  B(0.5, 0.3, 0.3, mat({ color: '#B5372E' }), -0.3, 1.11, 0); B(0.4, 0.12, 0.25, mat({ color: '#3C6FB6' }), 0.4, 1.02, 0);
  // spare wheels leaning on the right wall
  [[2.9, -3.2], [2.9, -4.4]].forEach(([x, z]) => { const m = new THREE.Mesh(wheelGeo(0.2), mat({ color: '#5B5654', metalness: 0.5, roughness: 0.4 })); m.rotation.z = Math.PI / 2; m.rotation.y = 0.15; m.position.set(x, 0.56, z); m.castShadow = true; scene.add(m); });
  // warm hanging bulbs over the demo
  [[-0.9, -2.4], [1.0, -4.2]].forEach(([x, z]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshStandardMaterial({ color: '#FFF6DA', emissive: '#FFE0A0', emissiveIntensity: 2.4 })); b.position.set(x, 3.0, z); scene.add(b);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1.2), new THREE.MeshBasicMaterial({ color: '#2A2320' })); c.position.set(x, 3.65, z); scene.add(c);
    const l = new THREE.PointLight('#FFC98A', 5, 7, 1.5); l.position.set(x, 2.9, z); scene.add(l);
  });

  // the wheelset
  const ws = new THREE.Group(); ws.position.set(0, 0, -3.2); scene.add(ws);
  const steel = mat({ color: '#6E6A6A', roughness: 0.35, metalness: 0.6 }), red = mat({ color: '#B5372E', roughness: 0.5 });
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 20), steel); axle.rotation.z = Math.PI / 2; axle.castShadow = true;
  const spin = new THREE.Group(); ws.add(spin); spin.add(axle);
  const kinds = { cyl: 0, cone: 0.6, steep: 1.0 };          // visual tapers (real ones are ~1 in 20: exaggerated, and labelled so)
  const wheels = {};
  Object.entries(kinds).forEach(([k, tp]) => {
    const geo = wheelGeo(tp);
    const pair = [-1, 1].map((side) => {
      const m = new THREE.Mesh(geo, red); m.castShadow = true;
      // lathe axis (y) → world x; flange faces the track centre, tread runs outward
      m.rotation.z = side < 0 ? Math.PI / 2 : -Math.PI / 2; m.position.x = side * (GAUGE - 0.11);           // contact point (0.11 m out) sits on the rail crown
      // white stripe on the outside face so you can see both wheels turn together
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.07), new THREE.MeshBasicMaterial({ color: '#FFF4DA' })); st.position.set(0.22, 0.226, 0); m.add(st);
      spin.add(m); return m;
    });
    wheels[k] = pair;
  });
  // contact rings (glow): outer = orange, inner = blue
  const ring = (col) => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 64), new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true })); r.rotation.y = Math.PI / 2; ws.add(r); return r; };
  const ringR = ring('#FF9A3D'), ringL = ring('#4FB4FF');
  return {
    scene, ws,
    /** taper: 'cyl' | 'cone' | 'steep'; shift (m, +x = toward the right/outer rail), yaw (rad), spin (rad), rings 0..1 */
    update({ taper = 'cyl', shift = 0, yaw = 0, roll = 0, spin: a = 0, rings = 0 } = {}) {
      Object.entries(wheels).forEach(([k, pr]) => pr.forEach((m) => (m.visible = k === taper)));
      spin.rotation.x = a;
      const tp = kinds[taper], r0 = 0.46, u0 = 0.11;                 // contact point 0.11 m out from the flange face
      const rr = r0 - tp * (u0 - 0.045 - shift), rl = r0 - tp * (u0 - 0.045 + shift);
      ws.position.set(shift, (rr + rl) / 2 + 0.22, -3.2); ws.rotation.set(0, yaw, roll + Math.atan2(rr - rl, 2 * GAUGE));
      [[ringR, rr, GAUGE], [ringL, rl, -GAUGE]].forEach(([r, rad, x]) => { r.visible = rings > 0.01; r.scale.setScalar(rad + 0.004); r.position.set(x - shift, 0, 0); r.material.opacity = rings; });
      return { rr, rl };
    },
  };
}

/* ---------- 3. the heat: a straight track that can buckle ---------- */
export function makeHeat(E) {
  const { scene, sun } = land(E, { hot: true });
  const len = 60, n = 240, seg = len / n;
  const up = new THREE.Vector3(0, 1, 0);
  const railMat = mat({ color: '#8A817A', roughness: 0.3, metalness: 0.6, emissive: '#FF6A1F', emissiveIntensity: 0 });
  const railL = new THREE.InstancedMesh(new THREE.BoxGeometry(seg * 1.05, 0.1, 0.08), railMat, n), railR = new THREE.InstancedMesh(railL.geometry, railMat, n);
  const nt = Math.floor(len / 0.7), ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.1, 2.2), mat({ color: '#5A3E2A', roughness: 0.9 }), nt);
  [railL, railR, ties].forEach((m) => { m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(len, 3.6), mat({ map: T.dirt('#A08C76', [len / 4, 1], false) })); bed.rotation.x = -Math.PI / 2; bed.position.set(0, 0.02, 0); bed.receiveShadow = true; scene.add(bed);
  [[-12, -9, 'round'], [9, -12, 'cypress'], [18, -7, 'round'], [-22, -14, 'cypress'], [-6, 9, 'round'], [14, 8, 'round']].forEach(([x, z, k], i) => { const t = tree(1.3 + rnd(i) * 0.4, '#6E9A3C', k); t.position.set(x, 0, z); scene.add(t); });
  for (let x = -22.5; x <= 27; x += 9) { const p = pole(6); p.position.set(x, 0, -3.4); scene.add(p); }
  // rail puller clamp (yellow) used for the stretching beat
  const puller = new THREE.Group(); scene.add(puller);
  const yel = mat({ color: '#F2B230', roughness: 0.5 }), dk = mat({ color: '#2A2A30', metalness: 0.4, roughness: 0.4 });
  [[-0.5, yel, 0.5, 0.35, 0.5], [0.5, yel, 0.5, 0.35, 0.5]].forEach(([x, m, w, h, d]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, 0.38, 0); o.castShadow = true; puller.add(o); });
  [0.12, -0.12].forEach((z) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 10), dk); o.rotation.z = Math.PI / 2; o.position.set(0, 0.42, z); puller.add(o); });
  puller.position.set(1.2, 0, GAUGE); puller.visible = false;

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  const zAt = (x, kink, x0) => kink * Math.exp(-Math.pow((x - x0) / 2.4, 2)) * (1 - 0.35 * Math.exp(-Math.pow((x - x0 - 3.2) / 1.4, 2)));
  return {
    scene, sun, puller,
    /** lay 0..1 lowers the rails onto the ties, glow 0..1 = heat, kink (m) = sideways buckle centred on x0, grow = rail creep (m) */
    update({ lay = 1, glow = 0, kink = 0, x0 = 0, grow = 0, puller: pv = false, pullX = 1.2 } = {}) {
      railMat.emissiveIntensity = glow * 0.9; puller.visible = pv; puller.position.x = pullX;
      const dz = (x) => (zAt(x + 0.01, kink, x0) - zAt(x - 0.01, kink, x0)) / 0.02;
      for (let i = 0; i < n; i++) {
        const x = -len / 2 + (i + 0.5) * seg, z = zAt(x, kink, x0), a = Math.atan(dz(x));
        q.setFromAxisAngle(up, -a);
        const yL = 0.17 + (1 - lay) * 0.9 * (x > -6 && x < 6 ? 1 : 0);
        const shiftX = grow * (x + len / 2) / len;
        m4.compose(new THREE.Vector3(x + shiftX, yL, z + GAUGE), q, new THREE.Vector3(1, 1, 1)); railL.setMatrixAt(i, m4);
        m4.compose(new THREE.Vector3(x + shiftX, yL, z - GAUGE), q, new THREE.Vector3(1, 1, 1)); railR.setMatrixAt(i, m4);
      }
      for (let i = 0; i < nt; i++) { const x = -len / 2 + i * 0.7, a = Math.atan(dz(x)); q.setFromAxisAngle(up, -a); m4.compose(new THREE.Vector3(x, 0.07, zAt(x, kink, x0) * 0.92), q, new THREE.Vector3(1, 1, 1)); ties.setMatrixAt(i, m4); }
      railL.instanceMatrix.needsUpdate = railR.instanceMatrix.needsUpdate = ties.instanceMatrix.needsUpdate = true;
      railL.computeBoundingSphere(); railR.computeBoundingSphere(); ties.computeBoundingSphere();
    },
  };
}
