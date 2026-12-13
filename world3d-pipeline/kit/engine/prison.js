// Prison locations and props, all built in code (no images): the escalation from a shed to Alcatraz.
//   yard       a walled prison yard: packed dirt with stones and weeds, a high ashlar wall with a walkway, coiled wire
//              and a guard tower; open sky (story props stand in it: shed, stone cell, bars, a dug hole, a rope)
//   cellhouse  a long 1930s cellhouse hall: polished concrete floor that reflects, painted walls with tall barred
//              windows and light shafts, a two-tier cell block built back to back in the middle (barred fronts,
//              bunks, catwalk + railings), a caged gun gallery up on the north wall (height() lifts the guards onto it),
//              and a mess hall at the east end: long tables, trays, and tear-gas canisters hanging from the ceiling
//   bay        Alcatraz at dusk: a rocky island with cliffs, the cellhouse on top, a lighthouse, a water tower, a
//              sweeping searchlight; cold water with rolling waves and reflections, foam on the rocks, and a city
//              glowing across the bay
// Every set returns { preset, origin, solids, height(x,z), update(t), clampCam(p), mood, area, sheet, envAt, envY }.
import * as THREE from 'three';
import { fbm2, rng, clamp, smoothstep } from './noise.js';
import { wood, rock, metal, ink, groundMat, soften, crateMesh, barrelMesh } from './matlib.js';
import { inkify } from './toon.js';
import { scatterDebris } from './sets.js';
import { sandGround, cobbles, bricks, planarUV } from './paint.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const hex = (c) => '#' + new THREE.Color(c).getHexString();
function mesh(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(soften(geo, 0.02), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
function canvasTex(w, h, draw, rep = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
const TEXC = new Map();
// cut-stone blocks (ashlar) with mortar: colour + bump (raised blocks, sunk mortar, chipped corners)
export function ashlar(base = 0xa89a86, o = {}) {
  const key = 'ash' + base + JSON.stringify(o); if (TEXC.has(key)) return TEXC.get(key).clone();
  const S = 1024, bh = o.bh ?? 96, bw = o.bw ?? 192, R = rng(o.seed ?? 4), col = new THREE.Color(base);
  const blocks = [];
  for (let y = 0, row = 0; y < S; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < S; x += bw) blocks.push([x, y, bw, bh, R()]);
  const draw = (g, bump) => {
    g.fillStyle = bump ? '#202020' : hex(col.clone().multiplyScalar(0.62)); g.fillRect(0, 0, S, S);
    for (const [x, y, w, h, r] of blocks) {
      const c2 = col.clone().offsetHSL((r - 0.5) * 0.03, (r - 0.5) * 0.08, (r - 0.5) * 0.12);
      g.fillStyle = bump ? `rgb(${160 + r * 60 | 0},${160 + r * 60 | 0},${160 + r * 60 | 0})` : hex(c2);
      g.beginPath(); g.roundRect(x + 5, y + 5, w - 10, h - 10, 10); g.fill();
      if (x + w > S) { g.beginPath(); g.roundRect(x + 5 - S, y + 5, w - 10, h - 10, 10); g.fill(); }
      if (!bump) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)'); g.fillStyle = gr; g.fillRect(x + 5, y + 5, w - 10, h - 10); }
      for (let i = 0; i < 40; i++) { g.fillStyle = bump ? `rgba(0,0,0,${R() * 0.4})` : `rgba(0,0,0,${R() * 0.08})`; g.beginPath(); g.arc(x + 10 + R() * (w - 20), y + 10 + R() * (h - 20), 1 + R() * 4, 0, 7); g.fill(); }
      if (R() < 0.3) { g.fillStyle = bump ? '#303030' : 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(x + (R() < 0.5 ? 8 : w - 8), y + (R() < 0.5 ? 8 : h - 8), 8 + R() * 10, 0, 7); g.fill(); }
    }
    if (!bump) for (let i = 0; i < 26; i++) { const x = R() * S, gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(40,36,30,0)'); gr.addColorStop(1, 'rgba(40,36,30,0.07)'); g.fillStyle = gr; g.fillRect(x, R() * S * 0.5, 4 + R() * 14, S); }
  };
  const map = canvasTex(S, S, (g) => draw(g, false), o.rep ?? [1, 1]), bump = canvasTex(S, S, (g) => draw(g, true), o.rep ?? [1, 1], false);
  const m = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: o.bumpScale ?? 3.5, roughness: 0.92, color: 0xffffff });
  TEXC.set(key, m); return m.clone();
}
// polished concrete: stains, trowel marks and expansion joints; glossy enough to reflect the windows
function concrete(o = {}) {
  const S = 1024, R = rng(o.seed ?? 8);
  const draw = (g, rough) => {
    g.fillStyle = rough ? '#5a5a5a' : hex(o.color ?? 0x9a978e); g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) { const x = R() * S, y = R() * S, r = 20 + R() * 120, gr = g.createRadialGradient(x, y, 0, x, y, r); const a = R() * (rough ? 0.35 : 0.08);
      gr.addColorStop(0, rough ? `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${a})` : `rgba(${R() < 0.5 ? '40,36,30' : '255,250,240'},${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.strokeStyle = rough ? '#c0c0c0' : 'rgba(30,28,24,0.55)'; g.lineWidth = 4; for (let x = 0; x <= S; x += S / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(S, x); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * (rough ? 0.3 : 0.05)})`; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
  };
  const rep = o.rep ?? [6, 6];
  return new THREE.MeshPhysicalMaterial({ map: canvasTex(S, S, (g) => draw(g, false), rep), roughnessMap: canvasTex(S, S, (g) => draw(g, true), rep, false), roughness: o.roughness ?? 0.42, clearcoat: o.clearcoat ?? 0.35, clearcoatRoughness: 0.25, envMapIntensity: 1.1 });
}
// institutional paint: pale upper wall over a darker dado, with grime and drips
function paint(top = 0xd8d4c4, low = 0x6f8a7a, o = {}) {
  const S = 1024, R = rng(o.seed ?? 12);
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = hex(top); g.fillRect(0, 0, S, S); g.fillStyle = hex(low); g.fillRect(0, S * (o.split ?? 0.72), S, S);
    g.fillStyle = 'rgba(30,30,30,0.5)'; g.fillRect(0, S * (o.split ?? 0.72) - 6, S, 8);
    for (let i = 0; i < 120; i++) { const x = R() * S, y = R() * S, r = 30 + R() * 140, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(60,55,45,${R() * 0.08})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S * 0.7; g.fillStyle = 'rgba(80,70,55,0.08)'; g.fillRect(x, y, 2 + R() * 4, 40 + R() * 200); }
  }, o.rep ?? [1, 1]);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
}
const steel = () => new THREE.MeshPhysicalMaterial({ color: 0x7c828a, metalness: 0.95, roughness: 0.22, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 1.5 });
const ironM = () => new THREE.MeshStandardMaterial({ color: 0x3e3a36, metalness: 0.75, roughness: 0.55, envMapIntensity: 0.8 });
const paintedSteel = (c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.4, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 1.0 });
// many identical bars in one draw call: [x, y, z] centres, length, radius, axis 'y' | 'x' | 'z'
function bars(parent, pts, len, r, mat, axis = 'y') {
  const geo = new THREE.CylinderGeometry(r, r, len, 12); if (axis === 'x') geo.rotateZ(Math.PI / 2); if (axis === 'z') geo.rotateX(Math.PI / 2);
  const im = new THREE.InstancedMesh(geo, mat, pts.length), M = new THREE.Matrix4();
  pts.forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p[0], p[1], p[2]))); im.castShadow = true; im.receiveShadow = true; parent.add(im); return im;
}
function boxes(parent, list, mat) {   // list of [w, h, d, x, y, z] as one instanced rounded box
  const geo = soften(new THREE.BoxGeometry(1, 1, 1), 0.08), im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  list.forEach(([w, h, d, x, y, z], i) => im.setMatrixAt(i, M.compose(V(x, y, z), q, V(w, h, d)))); im.castShadow = true; im.receiveShadow = true; parent.add(im); return im;
}
function hills(G, R, n, dist, hMin, hMax, color) {   // hazy distant ridges
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: false });
  for (let i = 0; i < n; i++) { const a = i / n * TAU + R() * 0.3, d = dist * (0.85 + R() * 0.3), h = hMin + R() * (hMax - hMin), r = h * (2.2 + R());
    const g = new THREE.ConeGeometry(r, h, 24, 4); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y > -h / 2 + 0.1) { p.setX(k, p.getX(k) * (1 + 0.15 * Math.sin(k * 1.7))); } } g.computeVertexNormals();
    const c = new THREE.Mesh(g, m); c.position.set(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d); c.scale.set(1, 1, 0.6); G.add(c); }
}
function wire(G, x0, x1, y, z, color = 0x6a6a70) {   // coiled concertina wire along x
  const pts = []; for (let i = 0; i <= (x1 - x0) * 18; i++) { const u = i / 18, a = u * 5.2; pts.push(V(x0 + u + Math.sin(a) * 0.05, y + 0.3 + Math.sin(a) * 0.3, z + Math.cos(a) * 0.3)); }
  const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.012, 5), new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.35 })); G.add(t); return t;
}

// ======================= YARD =======================
export function buildYard(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const solids = [], R = rng(o.seed ?? 21), WZ = o.wallZ ?? -10, WH = o.wallH ?? 6.5;
  const h = (x, z) => fbm2(x * 0.07, z * 0.07, 3, 5) * 0.12 * smoothstep(3, 12, Math.hypot(x, z));
  const gg = new THREE.PlaneGeometry(220, 220, 160, 160).rotateX(-Math.PI / 2); const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, h(gp.getX(i), gp.getZ(i)));
  const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, gp.getX(i) / 3.2, gp.getZ(i) / 3.2); gg.computeVertexNormals();
  const cols = []; for (let i = 0; i < gp.count; i++) { const n = fbm2(gp.getX(i) * 0.05, gp.getZ(i) * 0.05, 2, 3); const n2 = fbm2(gp.getX(i) * 0.013 + 9, gp.getZ(i) * 0.013, 2, 4); cols.push(1.0 + n * 0.16 + n2 * 0.08, 0.97 + n * 0.13 + n2 * 0.05, 0.94 + n * 0.1); } gg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(gg, sandGround({ vertexColors: true, seed: 23, base: o.ground ?? 0xcaa57c })); ground.receiveShadow = true; G.add(ground);
  scatterDebris(G, h, { R: rng(5), x0: -40, x1: 40, z0: WZ + 1, z1: 30, skip: (x, z) => Math.hypot(x, z) < (o.clear ?? 4.5), stones: 110, splinters: 20, tufts: 420 });
  // the wall: ashlar blocks, a capstone ledge, buttresses, wire on top, a walkway behind
  // brick walls (paint.js): per-brick colour, recessed mortar, chips, soot, cracks and a few bullet holes; world-scale UVs
  const wm = bricks({ palette: o.brick ?? 'red', holes: 5, cracks: 4, seed: 7 }), wm2 = bricks({ palette: o.brick ?? 'red', holes: 0, cracks: 2, seed: 8 });
  const uvm = (m, size, k = 0) => { planarUV(m.geometry, size, [k * 0.37, k * 0.21]); return m; };
  const wall = uvm(mesh(G, new THREE.BoxGeometry(80, WH, 1.2), wm, 0, WH / 2, WZ - 0.6), 1.0); solids.push(wall);
  const capM = ashlar(0xd2b892, { rep: [1, 1], bh: 200, bw: 340 });
  uvm(mesh(G, new THREE.BoxGeometry(80.6, 0.35, 1.7), capM, 0, WH + 0.17, WZ - 0.6), 1.4);
  for (let x = -36; x <= 36; x += 6) { uvm(mesh(G, new THREE.BoxGeometry(0.9, WH * 0.85, 0.7), wm2, x, WH * 0.425, WZ + 0.3), 1.0, x); uvm(mesh(G, new THREE.BoxGeometry(1.06, 0.22, 0.86), capM, x, WH * 0.85 + 0.11, WZ + 0.3), 1.4, x); }
  // a cobbled walk along the foot of the wall, with a kerb
  const cob = new THREE.Mesh(planarUV(new THREE.PlaneGeometry(80, 3.2).rotateX(-Math.PI / 2), 2.2), cobbles({ seed: 5 })); cob.position.set(0, 0.025, WZ + 1.6); cob.receiveShadow = true; G.add(cob);
  uvm(mesh(G, new THREE.BoxGeometry(80, 0.12, 0.22), capM, 0, 0.05, WZ + 3.25), 1.4);
  wire(G, -40, 40, WH + 0.3, WZ - 0.6);
  for (let x = -36; x <= 36; x += 4) mesh(G, new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), ironM(), x, WH + 0.8, WZ - 0.6);
  // a stain of damp at the foot of the wall
  // guard tower
  const T = new THREE.Group(); T.position.set(o.towerX ?? -16, 0, WZ - 1); G.add(T);
  const tm = bricks({ palette: o.brick ?? 'red', holes: 2, cracks: 3, seed: 9 });
  uvm(mesh(T, new THREE.BoxGeometry(3.2, 10, 3.2), tm, 0, 5, 0), 1.0); solids.push(T.children[0]);
  mesh(T, new THREE.BoxGeometry(4.2, 2.4, 4.2), paint(0xe2dccb, 0xe2dccb), 0, 11.2, 0);
  for (const [x, z, ry] of [[0, 2.11, 0], [0, -2.11, 0], [2.11, 0, Math.PI / 2], [-2.11, 0, Math.PI / 2]]) { const w = mesh(T, new THREE.BoxGeometry(3.2, 1.2, 0.05), new THREE.MeshPhysicalMaterial({ color: 0x9fb6c4, roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.6 }), x, 11.4, z); w.rotation.y = ry; }
  const roof = mesh(T, new THREE.ConeGeometry(3.6, 1.6, 4), new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.6 }), 0, 13.2, 0); roof.rotation.y = Math.PI / 4;
  const spot = mesh(T, new THREE.CylinderGeometry(0.35, 0.45, 0.6, 20), paintedSteel(0x2a2a2e), 1.5, 12.8, 1.5); spot.rotation.x = 1.0;
  // lamp posts and a far fence of hills
  for (const x of [-8, 9]) { mesh(G, new THREE.CylinderGeometry(0.08, 0.11, 5.2, 12), paintedSteel(0x2e3236), x, 2.6, WZ + 2); const sh = mesh(G, new THREE.ConeGeometry(0.4, 0.3, 20, 1, true), paintedSteel(0x2e3236), x, 5.25, WZ + 2.2); sh.material.side = THREE.DoubleSide; }
  hills(G, R, 14, 160, 12, 34, o.hills ?? 0x9aa886);
  if (o.dressing !== false) yardDressing(G, h, WZ, o);
  G.updateMatrixWorld(true);
  return {
    preset: 'yard', group: G, origin, solids, height: (x, z) => h(x - ox, z - oz), update() {},
    clampCam: (p) => { p.z = Math.max(p.z, oz + WZ + 0.6); return p; }, sheet: [0, 4], area: [0, 0], envAt: [0, 2], envY: 1.4,
    // high-key warm noon (visual-quality skill: yard palette): warm sun, a strong sky fill, sand bounce from below
    mood: { sky: true, sun: 3.4, sunColor: 0xfff1dc, hemi: 1.9, env: 0.9, hemiSky: 0xdde8f6, hemiGround: 0xc9a070, fog: [0xdfe6ea, 0.0035], exposure: 1.2,
      skyCols: [0x2f6aae, 0x4f8fd0, 0x9fcbe6, 0xd2e6ee, 0xeef3ee], grade: { sat: 1.02, contrast: 1.04, warm: 0.04, lift: 0.1, vig: 0.16, dof: 1 } },
  };
}

// yard dressing: bevelled, outlined props that give the reference's density (crates, barrels, sandbags, a bench,
// a water pump and bucket, brick rubble and plank scraps). o.dressing: false to leave the yard bare.
function yardDressing(G, h, WZ, o = {}) {
  const D = new THREE.Group(); D.name = 'dressing'; G.add(D); const R = rng(o.seed ?? 33);
  const put = (obj, x, z, ry = 0, s = 1) => { obj.position.set(x, h(x, z), z); obj.rotation.y = ry; obj.scale.setScalar(s); obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); D.add(obj); return obj; };
  // crates and barrels
  put(crateMesh({ w: 0.9, h: 0.6, d: 0.65, text: 'Kitchen', outline: false }), -8.6, -6.8, 0.2);
  put(crateMesh({ w: 0.9, h: 0.6, d: 0.65, outline: false }), -8.5, -6.75, 0.1).position.y += 0.6;
  put(crateMesh({ w: 0.75, h: 0.5, d: 0.55, outline: false }), -7.5, -7.3, -0.4);
  put(barrelMesh({ outline: false }), -9.7, -7.2); put(barrelMesh({ outline: false, color: 0x7c4e2c }), 7.4, -2.6, 0.5); put(barrelMesh({ outline: false }), 8.1, -3.1, 1.2);
  // sandbags: squashed burlap pillows in two staggered courses
  const burlap = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#c9a874'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(110,80,40,${0.1 + R() * 0.08})`; g.fillRect(i, 0, 2, 256); g.fillRect(0, i, 256, 2); }
    g.strokeStyle = 'rgba(90,60,30,0.6)'; g.lineWidth = 4; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bagM = new THREE.MeshStandardMaterial({ map: burlap, roughness: 0.95 });
  const bagG = new THREE.SphereGeometry(1, 28, 16); { const p = bagG.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, Math.sign(y) * Math.pow(Math.abs(y), 0.7)); } bagG.computeVertexNormals(); }
  for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(bagG, bagM); b.scale.set(0.34, 0.12, 0.2); b.position.set(5.9 + i * 0.62 + (row % 2) * 0.31, h(6, -6.6) + 0.11 + row * 0.21, -6.6 + (R() - 0.5) * 0.06);
    b.rotation.set((R() - 0.5) * 0.1, (R() - 0.5) * 0.2, (R() - 0.5) * 0.08); b.castShadow = b.receiveShadow = true; D.add(b); }
  // a bench against the walk, a pump and a bucket
  const wm = wood(0x9a6a40, { boards: 1, seed: 41 }), bench = new THREE.Group();
  for (const z of [-0.12, 0.12]) { const pl = new THREE.Mesh(soften(new THREE.BoxGeometry(1.8, 0.05, 0.2), 0.012), wm); pl.position.set(0, 0.46, z); bench.add(pl); }
  for (const x of [-0.75, 0.75]) { const lg = new THREE.Mesh(soften(new THREE.BoxGeometry(0.08, 0.44, 0.42), 0.012), wood(0x7a5230, { boards: 1, seed: 42 })); lg.position.set(x, 0.22, 0); bench.add(lg); }
  put(bench, -1.2, -7.9);
  const iron = new THREE.MeshStandardMaterial({ color: 0x3e6a52, roughness: 0.5, metalness: 0.4 }), pump = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.0, 24), iron); body.position.y = 0.5; pump.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), iron); cap.position.y = 1.0; pump.add(cap);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 14), iron); sp.position.set(0, 0.78, 0.15); sp.rotation.x = 1.25; pump.add(sp);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 10), iron); hd.position.set(0, 1.1, -0.22); hd.rotation.x = -0.9; pump.add(hd);
  const base = new THREE.Mesh(soften(new THREE.BoxGeometry(0.42, 0.1, 0.42), 0.02), new THREE.MeshStandardMaterial({ color: 0x9a8e7c, roughness: 0.9 })); base.position.y = 0.05; pump.add(base);
  put(pump, 1.2, -7.7, 0.3);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x9aa4ac, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide })); bucket.position.y = 0.13;
  const bk = new THREE.Group(); bk.add(bucket); const bb = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20).rotateX(-Math.PI / 2), bucket.material); bb.position.y = 0.01; bk.add(bb); put(bk, 1.6, -7.2);
  // brick rubble and plank scraps (instanced, outlined): along the wall foot and around the yard, clear of the action
  const brickG = soften(new THREE.BoxGeometry(0.22, 0.07, 0.1), 0.012), BR = [0x9b4a2c, 0xb35b3a, 0x8e3a22, 0xc4633a];
  const pts = []; for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 34, z = WZ + 0.9 + R() ** 1.6 * 9; if (Math.abs(x - 3.5) < 1.6 && z > -8 && z < -2.5) continue; if (Math.hypot(x + 5, z - 1.5) < 3.5) continue; pts.push([x, z]); }
  const rub = new THREE.InstancedMesh(brickG, new THREE.MeshStandardMaterial({ roughness: 0.9 }), pts.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler();
  pts.forEach(([x, z], i) => { const s = 0.6 + R() * 0.6; M4.compose(V(x, h(x, z) + 0.03 * s, z), q.setFromEuler(E.set((R() - 0.5) * 0.6, R() * 6, (R() - 0.5) * 0.6)), V(s, s, s * (0.5 + R() * 0.7))); rub.setMatrixAt(i, M4); rub.setColorAt(i, new THREE.Color(BR[i % 4])); });
  rub.castShadow = rub.receiveShadow = true; D.add(rub);
  const plankG = soften(new THREE.BoxGeometry(0.6, 0.03, 0.12), 0.008), pl2 = []; for (let i = 0; i < 14; i++) pl2.push([-6 + R() * 5, -3.2 + R() * 3.5]);
  const planks = new THREE.InstancedMesh(plankG, wood(0xa07a50, { boards: 1, seed: 44 }), pl2.length);
  pl2.forEach(([x, z], i) => { M4.compose(V(x, h(x, z) + 0.02, z), q.setFromEuler(E.set(0, R() * 6, (R() - 0.5) * 0.15)), V(0.5 + R() * 0.8, 1, 1)); planks.setMatrixAt(i, M4); }); planks.castShadow = planks.receiveShadow = true; D.add(planks);
  inkify(D, { toon: false, px: 6, near: 14, instanced: true, minR: 0.03 });
  return D;
}

// ======================= CELLHOUSE =======================
export function buildCellhouse(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const solids = [], R = rng(o.seed ?? 31), W = o.width ?? 56, D = o.depth ?? 28, H = o.height ?? 14;
  const X0 = o.blockX0 ?? -18, NC = o.cells ?? 12, CW = 2.0, CD = 2.4, TH = 2.9, X1 = X0 + NC * CW;   // cell block extent
  const GZ = -D / 2 + 2.4, GY = o.galleryY ?? 4.2, GX0 = X0 - 2, GX1 = X1 + 2;                     // gun gallery
  // floor, walls, ceiling
  const floor = mesh(G, new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), concrete({ rep: [W / 6, D / 6] }), 0, 0, 0, false);
  const wallM = paint(0xeee2c6, 0x6d9070, { rep: [1, 1] });
  for (const [w, x, z, ry] of [[W, 0, -D / 2, 0], [W, 0, D / 2, Math.PI], [D, -W / 2, 0, Math.PI / 2], [D, W / 2, 0, -Math.PI / 2]]) { const wl = mesh(G, new THREE.PlaneGeometry(w, H), wallM.clone(), x, H / 2, z, false); wl.rotation.y = ry; wl.material.map = wallM.map.clone(); wl.material.map.repeat.set(w / 14, 1); wl.material.map.needsUpdate = true; }
  mesh(G, new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8a8678, roughness: 0.9 }), 0, H, 0, false);
  for (let x = -W / 2 + 4; x < W / 2; x += 6) mesh(G, new THREE.BoxGeometry(0.5, 0.7, D), paintedSteel(0x6a6a62), x, H - 0.35, 0);   // roof trusses
  // tall barred windows with daylight and soft light shafts
  const winM = new THREE.MeshBasicMaterial({ color: 0xeef6ff }), shaftM = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const zs of [-1, 1]) for (let x = -W / 2 + 5; x < W / 2 - 3; x += 5.5) {
    const z = zs * (D / 2 - 0.02), wn = mesh(G, new THREE.PlaneGeometry(2.4, 5.6), winM, x, 8.2, z, false); wn.rotation.y = zs > 0 ? Math.PI : 0;
    bars(G, [-0.9, -0.45, 0, 0.45, 0.9].map((dx) => [x + dx, 8.2, z - zs * 0.04]), 5.6, 0.035, ironM());
    bars(G, [5.6, 6.9, 8.2, 9.5, 10.8].map((y) => [x, y, z - zs * 0.05]), 2.4, 0.035, ironM(), 'x');
    if (zs < 0) { const sh = mesh(G, new THREE.PlaneGeometry(2.4, 12), shaftM, x + 1.8, 4.6, z + 3.2, false); sh.rotation.set(-0.55, 0.25, 0); sh.renderOrder = 5; }
  }
  // the cell block: two tiers of cells back to back; nothing touches an outside wall
  const conc = ashlar(0xcfc9b8, { bh: 64, bw: 256, rep: [1, 1], bumpScale: 1.2 });
  const cellIn = new THREE.MeshStandardMaterial({ color: 0xb9b3a0, roughness: 0.9 });
  const B = new THREE.Group(); G.add(B);
  const blockBox = mesh(B, new THREE.BoxGeometry(X1 - X0, 0.01, 0.01), cellIn, (X0 + X1) / 2, 0.01, 0); blockBox.visible = false;
  const slabs = [], walls = [], bunks = [], barPts = [], railPts = [], rails = [];
  for (let tier = 0; tier < 2; tier++) {
    const y0 = tier * TH;
    slabs.push([X1 - X0 + 0.3, 0.25, 2 * CD + 0.3, (X0 + X1) / 2, y0 + TH + 0.12, 0]);
    for (const s of [-1, 1]) {
      for (let i = 0; i <= NC; i++) walls.push([0.16, TH, CD, X0 + i * CW, y0 + TH / 2, s * CD / 2]);
      for (let i = 0; i < NC; i++) { const cx = X0 + (i + 0.5) * CW;
        bunks.push([1.7, 0.12, 0.7, cx, y0 + 0.55, s * 0.5]); bunks.push([0.1, 0.55, 0.7, cx - 0.82, y0 + 0.28, s * 0.5]); bunks.push([1.6, 0.1, 0.6, cx, y0 + 0.66, s * 0.5]);
        for (let b = 0; b < 13; b++) barPts.push([cx - CW / 2 + 0.16 + b * 0.14, y0 + TH / 2, s * CD]);
        for (const y of [0.2, 1.3, 2.5]) rails.push([cx, y0 + y, s * CD]); }
      if (tier === 1) for (let x = X0; x <= X1 + 0.01; x += 1.2) railPts.push([x, y0 + 0.55, s * (CD + 1.0)]);
    }
  }
  walls.push([X1 - X0, 2 * TH, 0.3, (X0 + X1) / 2, TH, 0]);                          // the shared back wall
  boxes(B, walls, conc); boxes(B, slabs, conc); boxes(B, bunks, new THREE.MeshStandardMaterial({ color: 0x6f6a5c, roughness: 0.8 }));
  boxes(B, [[X1 - X0 + 0.3, 0.6, 2 * CD + 0.3, (X0 + X1) / 2, 2 * TH + 0.55, 0]], conc);
  for (const s of [-1, 1]) boxes(B, [[X1 - X0, 0.14, 1.0, (X0 + X1) / 2, TH + 0.07, s * (CD + 0.5)]], paintedSteel(0x4d5a52));   // catwalk
  bars(B, barPts, TH - 0.1, 0.022, steel());
  bars(B, rails, CW - 0.04, 0.03, paintedSteel(0x4a5450), 'x');
  bars(B, railPts.map(([x, y, z]) => [x, y + TH, z]), 1.1, 0.025, paintedSteel(0x4a5450));
  for (const s of [-1, 1]) for (const y of [TH + 0.55, TH + 1.08]) bars(B, [[(X0 + X1) / 2, y, s * (CD + 1.0)]], X1 - X0, 0.03, paintedSteel(0x4a5450), 'x');
  for (const x of [X0 - 0.15, X1 + 0.15]) { const ew = mesh(B, new THREE.BoxGeometry(0.3, 2 * TH + 0.8, 2 * CD + 0.3), paint(0xeee2c6, 0x6d9070, { split: 0.62 }), x, TH + 0.4, 0); solids.push(ew); }
  const solidBlock = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 2 * TH + 0.8, 2 * CD), cellIn); solidBlock.position.set((X0 + X1) / 2, TH + 0.4, 0); solidBlock.visible = false; B.add(solidBlock); solids.push(solidBlock);
  // the gun gallery: a steel cage up on the north wall, a grated floor, bars all round
  const gal = new THREE.Group(); G.add(gal);
  const grate = mesh(gal, new THREE.BoxGeometry(GX1 - GX0, 0.16, -D / 2 + 0.1 - GZ < 0 ? GZ + D / 2 : 2.4), paintedSteel(0x3c4440), (GX0 + GX1) / 2, GY - 0.08, (-D / 2 + GZ) / 2); solids.push(grate);
  const gb = []; for (let x = GX0; x <= GX1; x += 0.16) gb.push([x, GY + 1.6, GZ]);
  bars(gal, gb, 3.2, 0.02, steel());
  for (const y of [GY + 0.1, GY + 1.1, GY + 2.2, GY + 3.2]) bars(gal, [[(GX0 + GX1) / 2, y, GZ]], GX1 - GX0, 0.035, paintedSteel(0x3c4440), 'x');
  const roofG = mesh(gal, new THREE.BoxGeometry(GX1 - GX0, 0.12, GZ + D / 2), paintedSteel(0x3c4440), (GX0 + GX1) / 2, GY + 3.26, (-D / 2 + GZ) / 2); void roofG;
  for (let x = GX0; x <= GX1; x += 4) mesh(gal, new THREE.BoxGeometry(0.2, GY, 0.2), paintedSteel(0x3c4440), x, GY / 2, GZ - 0.1);
  // the mess hall: long tables with trays and cups; tear-gas canisters hanging from the ceiling
  const MX0 = X1 + 4, MX1 = W / 2 - 1.5, tables = [], benches = [], trays = [], cups = [];
  for (const z of o.tableZ ?? [-7, -2.5, 2.5, 7]) {
    tables.push([MX1 - MX0, 0.08, 1.0, (MX0 + MX1) / 2, 0.78, z]); for (let x = MX0 + 0.6; x < MX1; x += 2.2) tables.push([0.1, 0.74, 0.8, x, 0.37, z]);
    for (const s of [-1, 1]) benches.push([MX1 - MX0, 0.06, 0.34, (MX0 + MX1) / 2, 0.46, z + s * 0.75]);
    for (let x = MX0 + 0.8; x < MX1 - 0.4; x += 1.1) for (const s of [-1, 1]) { trays.push([0.42, 0.03, 0.3, x, 0.835, z + s * 0.28]); cups.push([x + 0.16, 0.88, z + s * 0.12]); }
  }
  boxes(G, tables, wood(0x8a6a48, { boards: 4, vertical: false, seed: 11 })); boxes(G, benches, wood(0x7a5a3a, { boards: 2, seed: 12 }));
  boxes(G, trays, steel()); bars(G, cups, 0.1, 0.04, steel());
  const canM = paintedSteel(0x6f7a5c), canisters = [];
  for (let x = MX0 + 2; x < MX1; x += 3.4) for (const z of [-4.5, 4.5]) {
    const c = mesh(G, new THREE.CylinderGeometry(0.32, 0.32, 0.9, 24), canM, x, H - 2.6, z); c.rotation.z = Math.PI / 2; canisters.push(c);
    mesh(G, new THREE.CylinderGeometry(0.03, 0.03, 1.9, 8), ironM(), x, H - 1.2, z);
    const v = mesh(G, new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12), paintedSteel(0xb02a20), x + 0.5, H - 2.6, z); v.rotation.z = Math.PI / 2;
  }
  // hanging lamps over the corridors and the mess hall
  const lampM = paintedSteel(0x2e3a34), bulbM = new THREE.MeshBasicMaterial({ color: 0xfff1c8 });
  for (const [x, z] of [[-14, 6], [-4, 6], [6, 6], [-14, -6], [-4, -6], [6, -6], [MX0 + 2, 0], [MX0 + 8, 0]]) {
    mesh(G, new THREE.CylinderGeometry(0.015, 0.015, 3.0, 6), ironM(), x, H - 1.5, z, false);
    const sh = mesh(G, new THREE.ConeGeometry(0.5, 0.35, 24, 1, true), lampM, x, H - 3.1, z); sh.material.side = THREE.DoubleSide;
    mesh(G, new THREE.SphereGeometry(0.12, 12, 8), bulbM, x, H - 3.25, z, false);
    const L = new THREE.PointLight(0xffe2b0, 14, 16, 1.6); L.position.set(x, H - 3.4, z); G.add(L);
  }
  G.updateMatrixWorld(true);
  const height = (x, z) => { const lx = x - ox, lz = z - oz; return (lz < GZ && lx > GX0 && lx < GX1) ? GY : 0; };
  return {
    preset: 'cellhouse', group: G, origin, solids, height, update() {}, canisters,
    clampCam(p) { p.x = ox + clamp(p.x - ox, -W / 2 + 0.4, W / 2 - 0.4); p.y = clamp(p.y, 0.3, H - 0.4); p.z = oz + clamp(p.z - oz, -D / 2 + 0.4, D / 2 - 0.4); return p; },
    sheet: [0, 6], area: [0, 6], envAt: [MX0 - 2, 6], envY: 2.0, block: { X0, X1, CD, TH }, gallery: { GX0, GX1, GZ, GY }, mess: { MX0, MX1 },
    // warm institutional interior (visual-quality skill): cream over sage paint, bright fill so the cast never sinks into grey
    mood: { sky: false, sun: 1.25, sunColor: 0xfff0d8, hemi: 1.4, env: 0.6, hemiSky: 0xfff4e2, hemiGround: 0x8a7a62, fog: [0xd6ccb6, 0.01], exposure: 1.16,
      grade: { sat: 1.04, contrast: 1.06, warm: 0.1, lift: 0.06, vig: 0.26, dof: 1 } },
  };
}

// ======================= THE BAY (Alcatraz at dusk) =======================
export function buildBay(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const solids = [], R = rng(o.seed ?? 51), IR = o.radius ?? 34, TOP = o.top ?? 9;
  const rad = (a) => IR * (1 + 0.13 * Math.sin(3 * a + 1.1) + 0.07 * Math.sin(5 * a + 2.3) + 0.04 * Math.sin(9 * a + 0.4));
  const isl = (x, z) => {   // plateau, cliffs, a rocky apron at the waterline, under water beyond
    const r = Math.hypot(x, z), a = Math.atan2(z, x), q = r / rad(a);
    const n = fbm2(x * 0.12, z * 0.12, 3, 7) * 0.9 + fbm2(x * 0.5, z * 0.5, 2, 9) * 0.25;
    if (q < 0.78) return TOP + n * 0.6;
    if (q < 0.92) return TOP * (1 - smoothstep(0.78, 0.92, q)) * 0.88 + 1.2 + n;
    if (q < 1.08) return 1.2 * (1 - smoothstep(0.92, 1.08, q)) + n * 0.8 - 0.3;
    return -3;
  };
  const ig = new THREE.PlaneGeometry(IR * 2.6, IR * 2.6, 180, 180).rotateX(-Math.PI / 2), ip = ig.attributes.position, icol = [];
  for (let i = 0; i < ip.count; i++) { const x = ip.getX(i), z = ip.getZ(i), y = isl(x, z); ip.setY(i, y); const top = smoothstep(TOP - 1.5, TOP - 0.2, y), wet = 1 - smoothstep(0, 1.4, y);
    icol.push(0.92 - 0.2 * top - 0.3 * wet, 0.92 - 0.02 * top - 0.3 * wet, 0.9 - 0.3 * top - 0.25 * wet); }
  const iuv = ig.attributes.uv; for (let i = 0; i < iuv.count; i++) iuv.setXY(i, ip.getX(i) / 3.2, (ip.getZ(i) + ip.getY(i)) / 3.2);
  ig.setAttribute('color', new THREE.Float32BufferAttribute(icol, 3)); ig.computeVertexNormals();
  const im = groundMat({ kind: 'dirt', vertexColors: true, rep: [1, 1], seed: 57, wet: 0.1 });
  const island = new THREE.Mesh(ig, im); island.receiveShadow = true; island.castShadow = true; G.add(island);
  // boulders on the apron
  const bm = new THREE.MeshStandardMaterial({ color: 0x9a8e80, roughness: 0.9 });
  for (let i = 0; i < 70; i++) { const a = R() * TAU, r = rad(a) * (0.94 + R() * 0.14), x = Math.cos(a) * r, z = Math.sin(a) * r, s = 0.5 + R() * 1.6;
    const g = new THREE.IcosahedronGeometry(s, 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = V(p.getX(k), p.getY(k), p.getZ(k)); v.multiplyScalar(1 + 0.25 * fbm2(v.x * 2 + i, v.z * 2, 2, 3)); p.setXYZ(k, v.x, v.y * 0.7, v.z); } g.computeVertexNormals();
    const b = mesh(G, g, bm, x, isl(x, z) - s * 0.25, z); b.rotation.y = R() * 6; }
  // the cellhouse on the plateau, an annex, the lighthouse, the water tower
  const bldM = ashlar(0xd8d0bc, { bh: 64, bw: 160, rep: [6, 2] });
  const winT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 24; y < h; y += 80) for (let x = 12; x < w; x += 42) { const on = R() < 0.7; g.fillStyle = on ? `rgb(255,${200 + R() * 40 | 0},${120 + R() * 50 | 0})` : '#1a1a20'; g.fillRect(x, y, 22, 46); g.fillStyle = '#000'; g.fillRect(x + 10, y, 2, 46); g.fillRect(x, y + 22, 22, 2); } }, [3, 1]);
  const bld = mesh(G, new THREE.BoxGeometry(36, 10, 11), [bldM, bldM, new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 }), bldM, bldM, bldM], -2, TOP + 5, -4); solids.push(bld);
  for (const z of [-9.53, 1.53]) { const wp = mesh(G, new THREE.PlaneGeometry(35, 8), new THREE.MeshBasicMaterial({ map: winT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), -2, TOP + 5, z, false); if (z < 0) wp.rotation.y = Math.PI; }
  mesh(G, new THREE.BoxGeometry(36.4, 0.6, 11.4), ashlar(0xc8c0ac, { rep: [8, 0.2] }), -2, TOP + 10.3, -4);
  const ann = mesh(G, new THREE.BoxGeometry(12, 6, 8), bldM, 14, TOP + 3, 6); solids.push(ann);
  const LH = new THREE.Group(); LH.position.set(-18, TOP, 9); G.add(LH);
  mesh(LH, new THREE.CylinderGeometry(1.3, 1.8, 14, 28), paint(0xf2eee2, 0xf2eee2), 0, 7, 0);
  mesh(LH, new THREE.CylinderGeometry(2.2, 2.2, 0.3, 28), paintedSteel(0x2a2a2e), 0, 14.15, 0);
  const lamp = mesh(LH, new THREE.CylinderGeometry(1.1, 1.1, 1.8, 24), new THREE.MeshPhysicalMaterial({ color: 0xfff4c8, emissive: 0xffe6a0, emissiveIntensity: 1.6, roughness: 0.1, transmission: 0.3 }), 0, 15.2, 0);
  mesh(LH, new THREE.ConeGeometry(1.4, 1.2, 24), paintedSteel(0x2a2a2e), 0, 16.7, 0); void lamp;
  const lhL = new THREE.PointLight(0xffe2a0, 60, 60, 1.6); lhL.position.set(0, 15.2, 0); LH.add(lhL);
  const WT = new THREE.Group(); WT.position.set(16, TOP, -12); G.add(WT);
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) mesh(WT, new THREE.CylinderGeometry(0.12, 0.16, 10, 10), paintedSteel(0x6a6460), x, 5, z);
  mesh(WT, new THREE.CylinderGeometry(2.6, 2.6, 3.6, 28), paintedSteel(0x8a8478), 0, 11.8, 0); mesh(WT, new THREE.ConeGeometry(2.8, 1.2, 28), paintedSteel(0x5a5450), 0, 14.2, 0);
  // the searchlight: a lamp on a post at the shore, a soft additive beam that sweeps the water
  const sp = o.search ?? [8, 22], spY = isl(sp[0], sp[1]);
  const SL = new THREE.Group(); SL.position.set(sp[0], spY, sp[1]); G.add(SL);
  mesh(SL, new THREE.CylinderGeometry(0.14, 0.2, 4.2, 12), paintedSteel(0x2a2a2e), 0, 2.1, 0);
  const head = new THREE.Group(); head.position.y = 4.4; SL.add(head);
  const drum = mesh(head, new THREE.CylinderGeometry(0.45, 0.55, 0.9, 24), paintedSteel(0x30343a), 0, 0, 0); drum.rotation.x = Math.PI / 2;
  mesh(head, new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), 0, 0, 0.46, false);
  const beamG = new THREE.CylinderGeometry(0.4, 9, 90, 40, 1, true).translate(0, -45, 0).rotateX(-Math.PI / 2);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uOn: { value: 1 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 w = modelViewMatrix * vec4(position,1.); vV = normalize(-w.xyz); vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix * w; }',
    fragmentShader: 'uniform float uOn; varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ float along = clamp(vP.z/90.,0.,1.); float edge = pow(abs(dot(vN,vV)),1.6); gl_FragColor = vec4(vec3(1.,0.97,0.86), uOn*0.6*(1.-along)*(1.-along)*edge); }' });
  const beam = new THREE.Mesh(beamG, beamMat); beam.renderOrder = 8; head.add(beam);
  const spotL = new THREE.SpotLight(0xfff6dc, 900, 140, 0.11, 0.5, 1.2); spotL.position.set(0, 0, 0.5); head.add(spotL); const tgt = new THREE.Object3D(); tgt.position.set(0, 0, 40); head.add(tgt); spotL.target = tgt;
  // the water: rolling waves in the vertex shader, glossy, reflecting the sky; foam around the rocks
  const nTex = canvasTex(512, 512, (g, w, h) => { const img = g.createImageData(w, h), d = img.data; const hh = (x, y) => fbm2(x / w * 8, y / h * 8, 3, 5) + 0.5 * Math.sin((x / w) * TAU * 6 + Math.sin(y / h * TAU * 2) * 2);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = hh(x + 1, y) - hh(x - 1, y), dy = hh(x, y + 1) - hh(x, y - 1), i = (y * w + x) * 4; d[i] = 128 - dx * 90; d[i + 1] = 128 - dy * 90; d[i + 2] = 255; d[i + 3] = 255; } g.putImageData(img, 0, 0); }, [40, 40], false);
  const waterM = new THREE.MeshPhysicalMaterial({ color: o.water ?? 0x1e3a48, roughness: 0.06, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: nTex, normalScale: new THREE.Vector2(0.45, 0.45), envMapIntensity: 1.5, transparent: false });
  const WU = { uT: { value: 0 } };
  waterM.onBeforeCompile = (sh) => { sh.uniforms.uT = WU.uT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', `
      vec3 wp0 = (modelMatrix * vec4(position, 1.0)).xyz;
      float h0 = 0.0; vec2 grad = vec2(0.0);
      vec2 Ds[4]; Ds[0] = normalize(vec2(0.3, 1.0)); Ds[1] = normalize(vec2(-0.6, 0.8)); Ds[2] = normalize(vec2(0.9, 0.2)); Ds[3] = normalize(vec2(-0.2, -1.0));
      float As[4]; As[0] = 0.32; As[1] = 0.18; As[2] = 0.12; As[3] = 0.07; float Ks[4]; Ks[0] = 0.09; Ks[1] = 0.16; Ks[2] = 0.27; Ks[3] = 0.45;
      for (int i = 0; i < 4; i++) { float ph = dot(Ds[i], wp0.xz) * Ks[i] + uT * (1.1 + float(i) * 0.37); h0 += As[i] * sin(ph); grad += As[i] * Ks[i] * cos(ph) * Ds[i]; }
      vec3 objectNormal = normalize(vec3(-grad.x, 1.0, -grad.y));`).replace('#include <begin_vertex>', 'vec3 transformed = vec3(position); transformed.y += h0;');
  };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 260, 260).rotateX(-Math.PI / 2), waterM); water.receiveShadow = true; G.add(water);
  const foamT = canvasTex(512, 64, (g, w, h) => { for (let i = 0; i < 900; i++) { const x = R() * w, y = R() * h, r = 1 + R() * 5; g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.6 * (1 - y / h)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }, [1, 1]);
  const fg = new THREE.RingGeometry(1, 1.12, 180, 2), fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i), a = Math.atan2(y, x), r = Math.hypot(x, y); const rr = rad(a) * (1.0 + (r - 1) * 1.0) * 1.02; fp.setXY(i, Math.cos(a) * rr, Math.sin(a) * rr); }
  { const fu = fg.attributes.uv; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fu.setXY(i, (Math.atan2(y, x) / TAU + 0.5) * 40, (Math.hypot(x, y) / IR - 1.0) * 8); } }
  fg.rotateX(-Math.PI / 2);
  const foam = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: foamT, transparent: true, opacity: 0.75, depthWrite: false, color: 0xe8eef0 })); foam.position.y = 0.25; foam.renderOrder = 3; G.add(foam);
  // the city across the bay: towers with lit windows, hills behind, a long pier
  const cityT = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#2a2c3a'; g.fillRect(0, 0, w, h); for (let y = 6; y < h; y += 14) for (let x = 6; x < w; x += 12) if (R() < 0.55) { g.fillStyle = `rgb(255,${190 + R() * 60 | 0},${110 + R() * 70 | 0})`; g.fillRect(x, y, 6, 7); } }, [1, 1]);
  const cityM = new THREE.MeshStandardMaterial({ map: cityT, emissive: 0xffffff, emissiveMap: cityT, emissiveIntensity: 1.3, roughness: 0.6 });
  const CZ = o.cityZ ?? 340, n = 260, cg = new THREE.BoxGeometry(1, 1, 1), city = new THREE.InstancedMesh(cg, cityM, n), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const x = (R() - 0.5) * 700, z = CZ + R() * 80, hh = (8 + R() ** 2.2 * 70) * (1 - Math.abs(x) / 520), w = 6 + R() * 12; city.setMatrixAt(i, M.compose(V(x, hh / 2, z), q, V(w, hh, w * (0.8 + R() * 0.4)))); }
  G.add(city);
  hills(G, R, 22, 470, 30, 70, 0x4a4660);
  const lightsT = canvasTex(1024, 32, (g, w, h) => { for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,${200 + R() * 50 | 0},140,${0.4 + R() * 0.6})`; g.fillRect(R() * w, R() * h, 2, 2); } });
  const strip = mesh(G, new THREE.PlaneGeometry(900, 6), new THREE.MeshBasicMaterial({ map: lightsT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 2.5, CZ - 6, false); strip.rotation.y = Math.PI;
  G.updateMatrixWorld(true);
  const height = (x, z) => Math.max(isl(x - ox, z - oz), 0.0);
  const sweep = o.sweep ?? [-0.9, 0.9], spd = o.sweepSpeed ?? 0.35;
  return {
    preset: 'bay', group: G, origin, solids, height, island: isl, beam, head, spotL,
    update(t) {
      WU.uT.value = t; nTex.offset.set(t * 0.004, t * 0.006); foamT.offset.x = t * 0.01; foam.material.opacity = 0.55 + 0.2 * Math.sin(t * 1.3);
      head.rotation.y = sweep[0] + (sweep[1] - sweep[0]) * (0.5 + 0.5 * Math.sin(t * spd)); head.rotation.x = 0.16;
    },
    clampCam: (p) => { p.y = Math.max(p.y, Math.max(isl(p.x - ox, p.z - oz), 0) + 0.6); return p; },
    sheet: [0, 0], area: [6, 20], envAt: [10, 30], envY: 3,
    mood: { sky: true, sun: 2.6, sunColor: 0xffc49a, hemi: 1.25, env: 1.2, hemiSky: 0xc4c4e4, hemiGround: 0x6a5a5a, fog: [0xb49aa6, 0.0032], exposure: 1.18,
      skyCols: [0x26305e, 0x4a4f86, 0xb07a92, 0xf0a77a, 0xf8cf96], grade: { sat: 1.08, contrast: 1.08, warm: 0.22, vig: 0.42, dof: 1 } },
  };
}

// ======================= story props =======================
// kinds: shed (a plank hut, front wall missing), shedwall (the front wall: tips over on a rot key), stonecell (a stone
// hut with a barred window), cellbars (iron, or steel: true), hole (a dug hole in a wall), rope, hacksaw, knife, spoon,
// bag (a canvas kit bag). Hand-held ones: grip at the origin, pointing along +z.
export function prisonProp(pr) {
  const g = new THREE.Group(), sz = pr.size || [];
  const M = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(soften(geo, 0.012), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  switch (pr.kind) {
    case 'shed': case 'shedwall': {
      const W = sz[0] ?? 2.4, D = sz[2] ?? 2.2, H = sz[1] ?? 2.3, R = rng(pr.seed ?? 3);
      const pm = (c) => wood(c, { boards: 1, nails: true, seed: Math.floor(R() * 99) });
      const plankWall = (parent, w, h, x, z, ry) => { const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; parent.add(grp); const n = Math.round(w / 0.22);
        for (let i = 0; i < n; i++) { const p = M(new THREE.BoxGeometry(w / n - 0.012, h * (0.97 + R() * 0.03), 0.045), pm([0x9a7650, 0x8a6a46, 0xa88460][i % 3]), -w / 2 + (i + 0.5) * w / n, h / 2, 0, grp); p.rotation.z = (R() - 0.5) * 0.012; }
        for (const y of [0.35, h - 0.35]) M(new THREE.BoxGeometry(w, 0.12, 0.05), pm(0x7a5a3a), 0, y, -0.045, grp);
        if (pr.kind === 'shedwall') { const br = M(new THREE.BoxGeometry(Math.hypot(w, h - 0.7) - 0.1, 0.11, 0.05), pm(0x7a5a3a), 0, h / 2, -0.045, grp); br.rotation.z = Math.atan2(h - 0.7, w); }
        return grp; };
      if (pr.kind === 'shedwall') { const grp = plankWall(g, W, H, 0, 0, 0); grp.children.forEach((c) => { c.position.y -= 0; }); break; }
      plankWall(g, W, H, 0, -D / 2, 0); plankWall(g, D, H, -W / 2, 0, Math.PI / 2); plankWall(g, D, H, W / 2, 0, -Math.PI / 2);
      for (const s of [-1, 1]) { const r = M(new THREE.BoxGeometry(W + 0.5, 0.05, D * 0.62), wood(0x5a4a3a, { boards: 6, vertical: false, seed: 9 }), 0, H + 0.38, s * D * 0.26); r.rotation.x = s * 0.62; }
      for (const s of [-1, 1]) { const gb = new THREE.Shape(); gb.moveTo(-D / 2, 0); gb.lineTo(D / 2, 0); gb.lineTo(0, 0.72); gb.closePath(); const gm = M(new THREE.ExtrudeGeometry(gb, { depth: 0.04, bevelEnabled: false }), pm(0x8a6a46), s * W / 2, H, 0); gm.rotation.y = Math.PI / 2; }
      for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) M(new THREE.BoxGeometry(0.1, H, 0.1), pm(0x6a4a2a), x, H / 2, z);
      M(new THREE.BoxGeometry(W - 0.2, 0.04, D - 0.2), wood(0x7a5a3a, { boards: 8, vertical: false, seed: 5 }), 0, 0.02, 0);
      break;
    }
    case 'stonecell': {
      const W = sz[0] ?? 2.8, D = sz[2] ?? 2.6, H = sz[1] ?? 2.8, t = 0.36, sm = ashlar(pr.stone ?? 0xd3bc96, { rep: [1, 1], bh: 150, bw: 300, bumpScale: 4 });
      const capS = ashlar(pr.cap ?? 0xb8a07c, { rep: [1, 1], bh: 220, bw: 420 });
      const S = (geo, mat, x, y, z) => { const m = M(geo, mat, x, y, z); planarUV(m.geometry, 1.3, [x * 0.31, z * 0.17]); return m; };
      const wW = 0.8, wH = 0.7, wY = 1.5;   // the window opening in the front wall
      S(new THREE.BoxGeometry(W, H, t), sm, 0, H / 2, -D / 2 + t / 2);
      S(new THREE.BoxGeometry(t, H, D), sm, -W / 2 + t / 2, H / 2, 0); S(new THREE.BoxGeometry(t, H, D), sm, W / 2 - t / 2, H / 2, 0);
      S(new THREE.BoxGeometry((W - wW) / 2, H, t), sm, -(W + wW) / 4, H / 2, D / 2 - t / 2); S(new THREE.BoxGeometry((W - wW) / 2, H, t), sm, (W + wW) / 4, H / 2, D / 2 - t / 2);
      S(new THREE.BoxGeometry(wW, wY - wH / 2, t), sm, 0, (wY - wH / 2) / 2, D / 2 - t / 2); S(new THREE.BoxGeometry(wW, H - wY - wH / 2, t), sm, 0, H - (H - wY - wH / 2) / 2, D / 2 - t / 2);
      S(new THREE.BoxGeometry(W + 0.3, 0.3, D + 0.3), capS, 0, H + 0.15, 0);
      S(new THREE.BoxGeometry(wW + 0.24, 0.12, t + 0.14), capS, 0, wY - wH / 2 - 0.06, D / 2 - t / 2);
      const dark = M(new THREE.BoxGeometry(W - 2 * t - 0.06, H - 0.08, D - 2 * t - 0.06), new THREE.MeshBasicMaterial({ color: 0x141210, side: THREE.BackSide }), 0, H / 2, 0); dark.castShadow = false; dark.receiveShadow = false; dark.userData.keep = true; dark.userData.noOutline = true;
      g.userData.window = [0, wY, D / 2 - t / 2, wW, wH];
      break;
    }
    case 'cellbars': {   // a barred grille for a window: [w, h], iron (rusty) or steel (polished)
      const w = sz[0] ?? 0.8, h = sz[1] ?? 0.7, mat = pr.steel ? steel() : new THREE.MeshStandardMaterial({ color: 0x5a4636, metalness: 0.6, roughness: 0.7 });
      const n = Math.round(w / 0.13); bars(g, Array.from({ length: n }, (_, i) => [-w / 2 + (i + 0.5) * w / n, 0, 0]), h + 0.1, pr.steel ? 0.026 : 0.022, mat);
      for (const y of [-h / 2 + 0.06, h / 2 - 0.06]) M(new THREE.BoxGeometry(w + 0.06, 0.05, 0.04), mat, 0, y, 0);
      break;
    }
    case 'hole': {   // a rough dug hole in a wall: dark inside, a lip of broken blocks, rubble on the ground below
      const r = sz[0] ?? 0.5, hm = new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 1 });
      const sh = new THREE.Shape(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, rr = r * (0.85 + 0.25 * Math.sin(a * 5 + 1) * Math.sin(a * 3)); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr * 0.9); }
      M(new THREE.ShapeGeometry(sh), hm, 0, 0, 0.005).castShadow = false;
      const rb = new THREE.MeshStandardMaterial({ color: 0x9a8e7a, roughness: 0.95 }), R = rng(pr.seed ?? 7);
      for (let i = 0; i < 14; i++) { const a = R() * TAU; const s = 0.05 + R() * 0.1; const st = M(new THREE.DodecahedronGeometry(s, 0), rb, Math.cos(a) * r * 1.05, Math.sin(a) * r * 0.95, 0.04); st.rotation.set(R() * 3, R() * 3, R() * 3); }
      for (let i = 0; i < 18; i++) { const s = 0.04 + R() * 0.12; const st = M(new THREE.DodecahedronGeometry(s, 0), rb, (R() - 0.5) * r * 2.2, -(pr.drop ?? 1.0) + s, 0.15 + R() * 0.5); st.rotation.set(R() * 3, R() * 3, R() * 3); }
      break;
    }
    case 'rope': { const L = sz[1] ?? 6.5; const pts = []; for (let i = 0; i <= 20; i++) pts.push(V(Math.sin(i * 0.7) * 0.03, -i / 20 * L, Math.sin(i * 0.4) * 0.04));
      M(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.025, 8), new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 0.95 })); M(new THREE.TorusGeometry(0.12, 0.03, 8, 16), metal('iron'), 0, 0.05, 0); break; }
    case 'hacksaw': {
      const fr = metal('steel'); const frame = M(new THREE.TorusGeometry(0.16, 0.008, 8, 24, Math.PI), fr, 0, 0.02, 0.2); frame.rotation.set(0, Math.PI / 2, Math.PI / 2);
      M(new THREE.BoxGeometry(0.004, 0.018, 0.33), steel(), 0, -0.03, 0.2); const hd = M(new THREE.BoxGeometry(0.03, 0.09, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a2a1a, roughness: 0.5 }), 0, 0, 0); void hd; break; }
    case 'knife': { M(new THREE.BoxGeometry(0.018, 0.022, 0.1), wood(0x5a3a22, { boards: 1, nails: false }), 0, 0, 0); const bl = new THREE.Shape(); bl.moveTo(0, 0); bl.lineTo(0.13, 0); bl.lineTo(0.16, 0.012); bl.lineTo(0, 0.022); bl.closePath();
      const b = M(new THREE.ExtrudeGeometry(bl, { depth: 0.003, bevelEnabled: false }), steel(), 0, -0.01, 0.05); b.rotation.y = -Math.PI / 2; break; }
    case 'spoon': { M(new THREE.BoxGeometry(0.012, 0.005, 0.12), steel(), 0, 0, 0.03); const bowl = M(new THREE.SphereGeometry(0.025, 14, 8), steel(), 0, 0, 0.11); bowl.scale.set(0.8, 0.3, 1.2); break; }
    case 'bag': { const c = new THREE.MeshStandardMaterial({ color: pr.color ?? 0x7a7a5a, roughness: 0.95 }); const b = M(new THREE.CapsuleGeometry(0.18, 0.4, 8, 16), c, 0, 0.2, 0); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, 0.8); ink(b, 0.012); M(new THREE.TorusGeometry(0.1, 0.015, 8, 16, Math.PI), c, 0, 0.38, 0); break; }
    default: return null;
  }
  return g;
}
