// Story locations, all built in code (no images): each preset returns
//   { preset, origin:[x,z], height(x,z), solids[], update(t, camera), clampCam(pos), mood{...}, area:[x,z], sheet:[x,z] }
// Coordinates passed in story.json are LOCAL to the set (origin added by story.js); height() takes world coords.
//   western  desert main street: false-front timber shops with porches + signs, boardwalks, barrels, troughs,
//            hitching rails, cacti, telegraph poles, red mesas, a mine portal at the far end
//   mine     timbered tunnel: rock walls, rails + sleepers, posts and caps, lanterns, a light shaft, ore cart
//   room     interior: plank floor, papered walls, window light, table, chairs, shelves
import { cloudShadow } from './clouds.js';
import * as THREE from 'three';
import { fbm2, rng, clamp, smoothstep } from './noise.js';
import { wood, rock, sandTex, metal, glassTex, ink, barrelMesh, crateMesh, INK, groundMat, soften } from './matlib.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
function canvasTex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
const hex = (c) => '#' + new THREE.Color(c).getHexString();
function mesh(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(soften(geo), mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; }
function signTex(text, bg = '#3a2a1c', fg = '#f3e4c0', w = 1024, h = 256) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = fg; g.font = `900 ${Math.min(150, Math.floor(w * 1.5 / Math.max(4, text.length)))}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 6);
  });
}
function plankTex(base, vertical = true, gap = 64) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, w, h); const R = rng(base & 0xffff);
    for (let i = 0; i < w; i += gap) {
      g.fillStyle = `rgba(0,0,0,${0.05 + R() * 0.1})`; vertical ? g.fillRect(i, 0, gap, h) : g.fillRect(0, i, w, gap);
      g.fillStyle = 'rgba(30,18,10,0.55)'; vertical ? g.fillRect(i, 0, 4, h) : g.fillRect(0, i, w, 4);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(40,25,12,0.12)'; const p = i + R() * gap; vertical ? g.fillRect(p, R() * h, 2, 40 + R() * 120) : g.fillRect(R() * w, p, 40 + R() * 120, 2); }
    }
  });
}
function noiseGround(base, dark, spots = 2200, rep = 1) {
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = hex(base); g.fillRect(0, 0, w, h); const R = rng(77);
    for (let i = 0; i < spots; i++) { g.fillStyle = R() < 0.5 ? `rgba(${dark},${0.06 + R() * 0.12})` : `rgba(255,250,230,${0.05 + R() * 0.08})`; g.beginPath(); g.ellipse(R() * w, R() * h, 3 + R() * 26, 2 + R() * 14, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${dark},0.35)`; g.beginPath(); g.arc(R() * w, R() * h, 1.5 + R() * 3, 0, 7); g.fill(); }
  }, [rep, rep]);
}

// ======================= WESTERN TOWN =======================
const SHOPS = ['SALOON', 'BANK', 'GENERAL STORE', 'SHERIFF', 'HOTEL', 'BARBER', 'POST OFFICE', 'BLACKSMITH', 'ASSAY OFFICE', 'DRY GOODS', 'LIVERY', 'GUNSMITH'];
const WCOL = [0x9b3a30, 0x5476a8, 0xd9c49a, 0x76809a, 0xb5582f, 0x7a5236, 0x8a2f2c, 0x4f8a7a, 0xc98e4e];
export function buildWestern(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const solids = [], R = rng(o.seed ?? 5);
  const streetHalf = o.streetHalf ?? 5.5;
  const hLocal = (x, z) => { const away = smoothstep(streetHalf + 9, streetHalf + 40, Math.abs(x)) + smoothstep(60, 120, Math.abs(z)); return away * (fbm2(x * 0.02, z * 0.02, 4, 3) * 6 + 2.5) + fbm2(x * 0.3, z * 0.3, 2, 9) * 0.04; };
  // ground: sand + packed street
  const gGeo = new THREE.PlaneGeometry(700, 700, 220, 220); gGeo.rotateX(-Math.PI / 2);
  const p = gGeo.attributes.position, col = new Float32Array(p.count * 3);
  const sand = new THREE.Color(0xf2c47c), street = new THREE.Color(0xdcae78), far = new THREE.Color(0xeab276), warm = new THREE.Color(0xf6cf86);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, hLocal(x, z));
    const st = 1 - smoothstep(streetHalf - 1, streetHalf + 1.5, Math.abs(x));
    const c = sand.clone().lerp(warm, clamp(fbm2(x * 0.04, z * 0.04, 3, 4) * 0.8 + 0.4)).lerp(street, st * 0.75).lerp(far, smoothstep(40, 200, Math.hypot(x, z)) * 0.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); gGeo.computeVertexNormals();
  const ground = mesh(G, gGeo, cloudShadow(groundMat({ kind: 'sand', vertexColors: true, rep: [150, 150], seed: 7, relief: 4 })), 0, 0, 0, false); ground.name = 'ground';
  // wheel ruts down the street
  for (const x of [-1.1, 1.1]) { const r = mesh(G, new THREE.PlaneGeometry(0.35, 120).rotateX(-Math.PI / 2), std(0xc79d68, { transparent: true, opacity: 0.55, roughness: 1 }), x, 0.012, -10, false); r.receiveShadow = true; }
  // buildings both sides
  const names = [...(o.shops || SHOPS)];
  let ni = 0;
  for (const side of [-1, 1]) {
    let z = o.zFrom ?? -44;
    while (z < (o.zTo ?? 40)) {
      const w = 6 + R() * 3, d = 7 + R() * 3, h = 3.6 + R() * 2.2, fh = h + 1.2 + R() * 1.6, c = WCOL[Math.floor(R() * WCOL.length)];
      const B = new THREE.Group(); B.position.set(side * (streetHalf + 1.6 + d / 2), 0, z + w / 2); B.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2; G.add(B);
      const wall = wood(c, { boards: 7, dusty: true, seed: Math.floor(R() * 999), rep: [w / 3.2, 1] });
      const body = mesh(B, new THREE.BoxGeometry(w, h, d), wall, 0, h / 2, 0); solids.push(body); ink(body, 0.03);
      const front = mesh(B, new THREE.BoxGeometry(w + 0.2, fh, 0.25), wall, 0, fh / 2, d / 2 + 0.1); solids.push(front); ink(front, 0.035);
      const trimC = R() < 0.5 ? 0xf3ead6 : 0xe9dcc0, trim = std(trimC, { roughness: 0.7 });
      ink(mesh(B, new THREE.BoxGeometry(w + 0.6, 0.25, 0.45), trim, 0, fh + 0.05, d / 2 + 0.15), 0.025);                   // cornice
      if (R() < 0.5) ink(mesh(B, new THREE.BoxGeometry(w * 0.4, 0.7, 0.25), wall, 0, fh + 0.4, d / 2 + 0.1), 0.03);         // stepped top
      mesh(B, new THREE.BoxGeometry(w, 0.3, d).translate(0, 0, 0), std(0x5a4636), 0, h + 0.15, 0);                          // roof
      for (const cx of [-w / 2 - 0.02, w / 2 + 0.02]) ink(mesh(B, new THREE.BoxGeometry(0.18, fh, 0.32), trim, cx, fh / 2, d / 2 + 0.12), 0.02);   // corner boards
      const glass = std(0xffffff, { map: glassTex(R() < 0.5 ? 0x3d6fb0 : 0x4a7fa8), roughness: 0.15, metalness: 0.2 });
      const win = (x, y, ww, hh) => {   // glass + white frame + cross bars + sill
        mesh(B, new THREE.BoxGeometry(ww, hh, 0.06), glass, x, y, d / 2 + 0.25, false);
        for (const [fw, fh2, fx, fy] of [[ww + 0.16, 0.08, 0, hh / 2], [ww + 0.16, 0.08, 0, -hh / 2], [0.08, hh, -ww / 2, 0], [0.08, hh, ww / 2, 0], [ww, 0.05, 0, 0], [0.05, hh, 0, 0]]) mesh(B, new THREE.BoxGeometry(fw, fh2, 0.09), trim, x + fx, y + fy, d / 2 + 0.29, false);
        ink(mesh(B, new THREE.BoxGeometry(ww + 0.3, 0.07, 0.18), trim, x, y - hh / 2 - 0.07, d / 2 + 0.32), 0.015);
      };
      for (const wx of [-w * 0.25, w * 0.25]) win(wx, h + 0.55, 0.95, 1.25);
      // door (panelled) + shop window
      const door = mesh(B, new THREE.BoxGeometry(1.15, 2.3, 0.1), wood(0x5a3a24, { boards: 3, nails: false, seed: 3 }), -w * 0.18, 1.15, d / 2 + 0.26); ink(door, 0.02);
      mesh(B, new THREE.SphereGeometry(0.04, 8, 6), metal('brass'), -w * 0.18 + 0.42, 1.1, d / 2 + 0.33, false);
      win(w * 0.22, 1.5, 1.9, 1.3);
      // sign board
      const name = names[ni++ % names.length];
      const sg = mesh(B, new THREE.BoxGeometry(Math.min(w - 0.6, 1 + name.length * 0.38), 0.75, 0.08), [std(0x3a2a1c), std(0x3a2a1c), std(0x3a2a1c), std(0x3a2a1c), std(0xffffff, { map: signTex(name) }), std(0x3a2a1c)], 0, h + 2.0 > fh - 0.3 ? fh - 0.55 : h + 2.0, d / 2 + 0.3);
      sg.userData.shop = name; ink(sg, 0.025);
      // porch: roof on posts + boardwalk
      const porch = wood(0x8a6444, { boards: 8, vertical: false, seed: 7, rep: [w / 3, 1] });
      ink(mesh(B, new THREE.BoxGeometry(w + 0.2, 0.18, 2.4), porch, 0, 0.09, d / 2 + 1.3), 0.02);
      const pr = mesh(B, new THREE.BoxGeometry(w + 0.3, 0.1, 2.5), wood(0x6b4a32, { boards: 6, vertical: false, nails: false }), 0, 3.0, d / 2 + 1.35); pr.rotation.x = 0.12; ink(pr, 0.02);
      const postM = wood(0x7a5a3c, { boards: 1, nails: false, seed: 9 });
      for (const px of [-w / 2 + 0.15, 0, w / 2 - 0.15]) ink(mesh(B, new THREE.BoxGeometry(0.16, 3.0, 0.16), postM, px, 1.5, d / 2 + 2.45), 0.02);
      // street dressing
      if (R() < 0.6) { const b = barrelMesh({ color: [0x8f5c34, 0x7a4e2c, 0x9a6a3e][Math.floor(R() * 3)] }); b.position.set(side * (streetHalf + 0.2), 0, z + R() * w); b.rotation.y = R() * 6; G.add(b); solids.push(b); }
      if (R() < 0.35) { const hx = side * (streetHalf - 0.2); for (const dz of [0, 2]) mesh(G, new THREE.BoxGeometry(0.1, 1.0, 0.1), std(0x6e5236), hx, 0.5, z + 1 + dz); mesh(G, new THREE.BoxGeometry(0.08, 0.08, 2.2), std(0x6e5236), hx, 0.95, z + 2); }
      z += w + 0.4 + R() * 2;
    }
  }
  // water trough, cacti, telegraph poles, mesas
  const tr = mesh(G, new THREE.BoxGeometry(0.7, 0.55, 2.0), wood(0x6b4d33, { boards: 4, vertical: false }), -(streetHalf - 0.3), 0.28, 6); solids.push(tr); ink(tr, 0.02);
  mesh(G, new THREE.PlaneGeometry(0.55, 1.85).rotateX(-Math.PI / 2), std(0x4d7f8f, { roughness: 0.05, metalness: 0.3 }), -(streetHalf - 0.3), 0.5, 6, false);
  // 3D pebbles with ink outlines scattered along the street (the reference street's signature detail)
  { const n = 900, geo = new THREE.IcosahedronGeometry(1, 1), pm = new THREE.InstancedMesh(geo, std(0xe6c895, { flatShading: true }), n), pl = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), n), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Rp = rng(31);
    for (let i = 0; i < n; i++) { const x = (Rp() - 0.5) * (streetHalf * 2 + 3), z = (Rp() - 0.5) * 110, r = 0.018 + Rp() ** 3 * 0.05; Q.setFromEuler(new THREE.Euler(Rp() * 3, Rp() * 3, 0)); M4.compose(V(x, hLocal(x, z) + r * 0.25, z), Q, V(r * 1.3, r * 0.6, r)); pm.setMatrixAt(i, M4); M4.compose(V(x, hLocal(x, z) + r * 0.25, z), Q, V(r * 1.3 + 0.012, r * 0.6 + 0.012, r + 0.012)); pl.setMatrixAt(i, M4); }
    pm.receiveShadow = true; pm.castShadow = true; G.add(pm); G.add(pl); }
  const cact = std(0x4f8f45, { roughness: 0.7 });
  const cactus = (x, z, s = 1) => { const c = new THREE.Group(); c.position.set(x, hLocal(x, z), z); c.scale.setScalar(s); G.add(c); mesh(c, new THREE.CapsuleGeometry(0.22, 2.2, 4, 10), cact, 0, 1.3, 0); for (const sx of [-1, 1]) { const a = mesh(c, new THREE.CapsuleGeometry(0.13, 0.7, 4, 8), cact, sx * 0.42, 1.5 + sx * 0.2, 0); const b = mesh(c, new THREE.CapsuleGeometry(0.13, 0.4, 4, 8), cact, sx * 0.3, 1.2 + sx * 0.2, 0); b.rotation.z = sx * 1.2; } return c; };
  for (let i = 0; i < 40; i++) { const x = (R() < 0.5 ? -1 : 1) * (streetHalf + 14 + R() * 60), z = (R() - 0.5) * 160; cactus(x, z, 0.7 + R() * 0.7); }
  const poleM = std(0x6e5236), wire = new THREE.LineBasicMaterial({ color: 0x2b2420 }); let prev = null;
  for (let z = -60; z <= 60; z += 16) { const x = streetHalf + 0.6; mesh(G, new THREE.CylinderGeometry(0.09, 0.12, 7, 8), poleM, x, 3.5, z); mesh(G, new THREE.BoxGeometry(1.4, 0.1, 0.1), poleM, x, 6.6, z); if (prev != null) for (const dx of [-0.6, 0.6]) { const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12; pts.push(V(x + dx, 6.65 - Math.sin(Math.PI * u) * 0.5, prev + (z - prev) * u)); } G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire)); } prev = z; }
  const mesaM = std(0xe39a66, { roughness: 1, flatShading: true }), mesaM2 = std(0xeeae7c, { roughness: 1, flatShading: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + R() * 0.3, dist = 230 + R() * 160, w2 = 40 + R() * 70, h2 = 25 + R() * 45;
    const m = mesh(G, new THREE.CylinderGeometry(w2 * 0.8, w2, h2, 7 + Math.floor(R() * 4), 3), i % 2 ? mesaM : mesaM2, Math.sin(a) * dist, h2 / 2 - 2, Math.cos(a) * dist, false);
    m.scale.set(1, 1, 0.6); m.rotation.y = R() * 3;
  }
  // mine portal at the far end of the street (z = zMine)
  const zM = o.mineZ ?? -58;
  const hill = mesh(G, new THREE.SphereGeometry(22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xc98a58, { roughness: 1, flatShading: true }), 0, -2, zM - 18, false); hill.scale.set(1.3, 0.55, 1);
  const woodM = std(0xb08a5a);
  for (const x of [-1.6, 1.6]) mesh(G, new THREE.BoxGeometry(0.35, 3.4, 0.35), woodM, x, 1.7, zM);
  mesh(G, new THREE.BoxGeometry(4.0, 0.4, 0.4), woodM, 0, 3.45, zM);
  mesh(G, new THREE.PlaneGeometry(3.0, 3.2), new THREE.MeshBasicMaterial({ color: 0x0d0907 }), 0, 1.6, zM - 0.25, false);
  const ms = mesh(G, new THREE.BoxGeometry(2.6, 0.6, 0.08), [woodM, woodM, woodM, woodM, std(0xffffff, { map: signTex('SILVER MINE') }), woodM], 0, 4.05, zM + 0.1);
  for (let z = zM; z < zM + 20; z += 0.7) mesh(G, new THREE.BoxGeometry(1.4, 0.06, 0.18), std(0x6e5236), 0, 0.03, z, false);
  for (const x of [-0.45, 0.45]) mesh(G, new THREE.BoxGeometry(0.05, 0.08, 20), std(0x7a7f87, { metalness: 0.7, roughness: 0.4 }), x, 0.1, zM + 10, false);
  G.updateMatrixWorld(true);
  return {
    preset: 'western', group: G, origin, solids, height: (x, z) => hLocal(x - ox, z - oz),
    update() {}, clampCam: (p) => p, sheet: [0, 12], area: [0, 0],
    mood: { sky: true, sun: 3.0, hemi: 1.0, env: 0.9, hemiSky: 0xf4e4d0, hemiGround: 0xd89a5c, fog: [0xdfe3dc, 0.0017], exposure: 1.0, sunTint: 0xfff0d0, grade: { sat: 1.22, contrast: 1.1, warm: 0.32, vig: 0.22, dof: 1 } },
    tumble: null,
  };
}

// ======================= MINE TUNNEL =======================
export function buildMine(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const W = o.width ?? 5.0, Hh = o.height ?? 3.6, z0 = o.zFrom ?? -30, z1 = o.zTo ?? 24, solids = [], R = rng(o.seed ?? 9);
  // rock: rounded orange stone slabs split by dark cracks, with real relief (bump) for the lantern light to rake across
  const rockMat = rock({ side: THREE.DoubleSide, rep: [1.6, 2.6], cells: 6 });
  // tunnel shell: an arch cross-section swept along z, rock-displaced, seen from inside
  const segA = 36, segZ = Math.round((z1 - z0) * 3), pos = [], uv = [], idx = [];
  const arch = (u) => {   // u 0..1 around: floor edge left -> wall -> ceiling -> wall -> floor edge right
    const a = Math.PI * (1 - u);   // pi .. 0
    const x = Math.cos(a) * W / 2, y = Math.min(1, Math.sin(a) * 1.6) * Hh * (0.55 + 0.45 * Math.sin(a));
    return [x, Math.max(0, y)];
  };
  for (let j = 0; j <= segZ; j++) {
    const z = z0 + (z1 - z0) * j / segZ;
    for (let i = 0; i <= segA; i++) {
      const u = i / segA; let [x, y] = arch(u);
      const n = fbm2(u * 9 + 3, z * 0.6, 4, 5) * 0.45 + fbm2(u * 30, z * 2.2, 2, 7) * 0.08;
      const nx = Math.sign(x) * (Math.abs(x) / (W / 2)), ny = y / Hh;
      x += nx * n * 0.9; y += (ny > 0.7 ? n * 0.6 : 0);
      if (i === 0 || i === segA) y = -0.05;
      pos.push(x, y, z); uv.push(u * 3, z / 6);
    }
  }
  for (let j = 0; j < segZ; j++) for (let i = 0; i < segA; i++) { const a = j * (segA + 1) + i, b = a + segA + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const shell = mesh(G, tg, rockMat, 0, 0, 0); shell.castShadow = true; shell.name = 'tunnel';
  // floor + rails + sleepers
  const fl = mesh(G, new THREE.PlaneGeometry(W + 1, z1 - z0).rotateX(-Math.PI / 2), std(0x9a7650, { map: sandTex({ rep: [3, 30], pebbles: 160, seed: 5 }), roughness: 1 }), 0, 0.0, (z0 + z1) / 2, false);
  for (let i = 0; i < 70; i++) { const r = 0.04 + R() ** 2 * 0.16, x = (R() < 0.5 ? -1 : 1) * (W / 2 - 0.25 - R() * 0.6), z = z0 + R() * (z1 - z0), st = mesh(G, new THREE.IcosahedronGeometry(r, 0), std(0x8a5a32, { flatShading: true, roughness: 1 }), x, r * 0.5, z, true); st.rotation.set(R() * 3, R() * 3, 0); }   // fallen rocks along the walls
  const railX = o.railX ?? 0;
  if (o.rails !== false) {
    const slM = wood(0x6a4a2c, { boards: 2, vertical: false, nails: false });
    for (let z = z0 + 0.5; z < (o.railsTo ?? z1); z += 0.7) mesh(G, new THREE.BoxGeometry(1.5, 0.07, 0.2), slM, railX, 0.035, z, false);
    for (const x of [-0.48, 0.48]) mesh(G, new THREE.BoxGeometry(0.06, 0.09, (o.railsTo ?? z1) - z0), metal('steel'), railX + x, 0.11, (z0 + (o.railsTo ?? z1)) / 2, false);
  }
  // timber frames + lanterns
  const timber = wood(0xd2a868, { boards: 1, nails: false, seed: 12 }), lights = [];
  const frameZ = []; for (let z = z0 + 2; z < z1 - 1; z += o.frameStep ?? 4.5) frameZ.push(z);
  for (const [i, z] of frameZ.entries()) {
    for (const x of [-W / 2 + 0.35, W / 2 - 0.35]) { const post = mesh(G, new THREE.BoxGeometry(0.3, Hh - 0.25, 0.3), timber, x, (Hh - 0.25) / 2, z); solids.push(post); ink(post, 0.018); }
    ink(mesh(G, new THREE.BoxGeometry(W - 0.3, 0.32, 0.36), timber, 0, Hh - 0.2, z), 0.018);
    if (i % 2 === 0) {   // a lantern hanging on the post
      const lx = (i % 4 === 0 ? -1 : 1) * (W / 2 - 0.62), L = new THREE.Group(); L.position.set(lx, 2.1, z + 0.25); G.add(L);
      mesh(L, new THREE.CylinderGeometry(0.1, 0.12, 0.05, 10), std(0x3a2f26), 0, 0.17, 0); mesh(L, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10), std(0x3a2f26), 0, -0.17, 0);
      mesh(L, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a }), 0, 0, 0, false);
      if (lights.length < 5) { const pl = new THREE.PointLight(0xffa24a, 12, 11, 1.5); pl.position.set(lx, 2.1, z + 0.4); G.add(pl); lights.push(pl); }
    }
  }
  // light shaft from a hole in the ceiling
  const shafts = [];
  for (const sz of o.shafts ?? [4]) {
    const sp = new THREE.SpotLight(0xfff0cc, 60, 14, 0.32, 0.6, 1.2); sp.position.set(0.3, Hh + 3, sz); sp.target.position.set(0.3, 0, sz); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); G.add(sp); G.add(sp.target);
    const cone = mesh(G, new THREE.ConeGeometry(1.25, Hh + 0.4, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0.3, (Hh + 0.4) / 2, sz, false);
    cone.castShadow = false; shafts.push(cone);
    mesh(G, new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }), 0.3, 0.02, sz, false);
  }
  // bright entrance at the near end, dark far end
  mesh(G, new THREE.PlaneGeometry(W, Hh + 0.5), new THREE.MeshBasicMaterial({ color: 0xfff3dc }), 0, Hh / 2, z1 - 0.05, false).rotation.y = Math.PI;
  mesh(G, new THREE.PlaneGeometry(W + 1, Hh + 1), new THREE.MeshBasicMaterial({ color: 0x0b0806 }), 0, Hh / 2, z0 + 0.05, false);
  // dressing: barrels, tool rack, pickaxe, crates
  for (let i = 0; i < 6; i++) { const side = i % 2 ? 1 : -1, z = z0 + 4 + R() * (z1 - z0 - 8); if (Math.abs(z - (o.keepClear ?? 999)) < 3) continue; const b = i % 3 === 2 ? crateMesh({ text: 'TNT', w: 0.7, h: 0.45, d: 0.5 }) : barrelMesh({ h: 0.8, r: 0.29 }); b.position.set(side * (W / 2 - 0.75), 0, z); b.rotation.y = R() * 6; G.add(b); solids.push(b); }
  G.updateMatrixWorld(true);
  const lo = (p) => [p.x - ox, p.z - oz];
  return {
    preset: 'mine', group: G, origin, solids, lights, shafts,
    height: () => 0,
    update(t) { for (const [i, l] of lights.entries()) l.intensity = 11.5 + Math.sin(t * 9 + i * 3) * 0.7 + Math.sin(t * 23 + i) * 0.5; },
    clampCam(p) { const [x, z] = lo(p); const hw = W / 2 - 0.45; p.x = ox + clamp(x, -hw, hw); p.y = clamp(p.y, 0.25, Hh - 0.35 - Math.max(0, Math.abs(x) - 1.0) * 0.5); p.z = oz + clamp(z, z0 + 0.5, z1 - 0.3); return p; },
    sheet: [0, (z1 - 6)], area: [0, 0], width: W,
    mood: { sky: false, sun: 0.0, hemi: 0.3, hemiSky: 0xffb874, hemiGround: 0x2a170b, fog: [0x170d06, 0.032], exposure: 1.2,
      grade: { sat: 1.14, contrast: 1.12, warm: 0.35, vig: 0.42, lift: 0.1, dof: 1.1 } },
  };
}

// ======================= INTERIOR ROOM =======================
export function buildRoom(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const W = o.width ?? 9, D = o.depth ?? 8, Hh = o.height ?? 3.4, solids = [];
  mesh(G, new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), wood(o.floor ?? 0x9a7048, { boards: 8, vertical: false, rep: [W / 3, D / 3] }), 0, 0, 0, false);
  const paper = canvasTex(512, 512, (g, w, h) => { g.fillStyle = hex(o.wall ?? 0x7d9a8a); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.08)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 18, h); g.fillStyle = 'rgba(0,0,0,0.08)'; for (let y = 32; y < h; y += 64) for (let x = 32; x < w; x += 64) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } }, [3, 1]);
  const wm = std(0xffffff, { map: paper, side: THREE.DoubleSide });
  const back = mesh(G, new THREE.PlaneGeometry(W, Hh), wm, 0, Hh / 2, -D / 2);
  const left = mesh(G, new THREE.PlaneGeometry(D, Hh), wm, -W / 2, Hh / 2, 0); left.rotation.y = Math.PI / 2;
  const right = mesh(G, new THREE.PlaneGeometry(D, Hh), wm, W / 2, Hh / 2, 0); right.rotation.y = -Math.PI / 2;
  mesh(G, new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), std(0x5a4636, { side: THREE.DoubleSide }), 0, Hh, 0, false);
  mesh(G, new THREE.BoxGeometry(W, 0.18, 0.05), std(0x4a3020), 0, 0.09, -D / 2 + 0.03);
  // window with daylight
  mesh(G, new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: 0xdff2ff }), W / 4, 1.8, -D / 2 + 0.02, false);
  for (const [w, h, x, y] of [[1.8, 0.1, W / 4, 2.42], [1.8, 0.1, W / 4, 1.18], [0.08, 1.2, W / 4, 1.8]]) mesh(G, new THREE.BoxGeometry(w, h, 0.08), std(0xf1e6cc), x, y, -D / 2 + 0.05);
  const sp = new THREE.SpotLight(0xfff3dd, 40, 14, 0.5, 0.7, 1.2); sp.position.set(W / 4, 2.6, -D / 2 - 2); sp.target.position.set(0, 0, 1); sp.castShadow = true; G.add(sp); G.add(sp.target);
  const lamp = new THREE.PointLight(0xffd59a, 10, 12, 1.5); lamp.position.set(0, Hh - 0.5, 0); G.add(lamp);
  // table + chairs + shelf
  const woodM = std(0x7a5236);
  const T = new THREE.Group(); T.position.set(...(o.table || [0, 0, 0])); G.add(T);
  mesh(T, new THREE.BoxGeometry(1.8, 0.08, 1.0), woodM, 0, 0.78, 0); for (const [x, z] of [[-0.8, -0.42], [0.8, -0.42], [-0.8, 0.42], [0.8, 0.42]]) mesh(T, new THREE.BoxGeometry(0.08, 0.78, 0.08), woodM, x, 0.39, z);
  solids.push(T.children[0]);
  const shelf = mesh(G, new THREE.BoxGeometry(2.2, 1.9, 0.4), std(0x6b4a2e), -W / 2 + 1.6, 0.95, -D / 2 + 0.22); solids.push(shelf);
  for (let i = 0; i < 8; i++) mesh(G, new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8), std([0x3f6f4a, 0x7a3a2a, 0x2f4a6a][i % 3], { roughness: 0.3 }), -W / 2 + 0.8 + i * 0.22, 1.35 + (i % 2) * 0.55, -D / 2 + 0.25);
  G.updateMatrixWorld(true);
  return {
    preset: 'room', group: G, origin, solids, height: () => 0, update() {},
    clampCam(p) { p.x = ox + clamp(p.x - ox, -W / 2 + 0.3, W / 2 - 0.3); p.y = clamp(p.y, 0.3, Hh - 0.3); p.z = oz + clamp(p.z - oz, -D / 2 + 0.3, D / 2 - 0.3); return p; },
    sheet: [0, 1.5], area: [0, 0],
    mood: { sky: false, sun: 0.6, hemi: 0.55, hemiSky: 0xfff0dc, hemiGround: 0x4a3626, fog: [0x2a2018, 0.01], exposure: 1.05, grade: { sat: 1.1, contrast: 1.06, warm: 0.2, vig: 0.35 } },
  };
}

// ======================= WWI TRENCH (Western Front) =======================
// A fire trench along z (floor y -1.9, |x| < 0.85) with a fire step on the enemy side (x 0.85..1.2, y -1.0),
// timber revetments, duckboards, sandbag parapet (+x) and parados (-x); no-man's-land toward +x: mud, shell craters
// with standing water, barbed-wire belts, shattered stumps; the enemy trench at x = enemyX. A flat patch behind the
// trench (o.flat, default [-5, 2]) holds the blueprint. o.night: moonlit blue with drifting star-shell flares; with
// o.dawnT (seconds, story.js resolves spec.dawn) the night warms into sunrise over ~2 s.
export function deadTree(o = {}) {   // a shattered dead willow: hollow trunk with a jagged broken top, broken limbs.
  // o.steel 0..1: that fraction from the top shows riveted steel rings (the copy, half clad); o.h height.
  const g = new THREE.Group(), R = rng(o.seed ?? 41), H = o.h ?? 4.6, r0 = o.r0 ?? 0.55, r1 = o.r1 ?? 0.44, rin = o.rin ?? 0.36;
  const bark = TEXC.bark ||= canvasTex(256, 512, (q, w, h) => {
    q.fillStyle = '#7a6a58'; q.fillRect(0, 0, w, h); const Rb = rng(5);
    for (let i = 0; i < 70; i++) { const x = Rb() * w; q.strokeStyle = `rgba(${40 + Rb() * 20},${32 + Rb() * 16},${26},${0.35 + Rb() * 0.4})`; q.lineWidth = 2 + Rb() * 5; q.beginPath(); q.moveTo(x, 0); for (let y = 0; y <= h; y += 32) q.lineTo(x + Math.sin(y * 0.03 + i) * 6, y); q.stroke(); }
    for (let i = 0; i < 40; i++) { q.fillStyle = `rgba(200,190,170,${0.12 + Rb() * 0.12})`; q.fillRect(Rb() * w, Rb() * h, 3 + Rb() * 8, 20 + Rb() * 60); }
  }, [2, 2]);
  const steelTex = TEXC.steel ||= canvasTex(256, 512, (q, w, h) => {
    q.fillStyle = '#8d949c'; q.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) { q.fillStyle = 'rgba(40,44,50,0.7)'; q.fillRect(0, y, w, 4); q.fillStyle = 'rgba(255,255,255,0.18)'; q.fillRect(0, y + 4, w, 3); for (let x = 8; x < w; x += 24) { q.fillStyle = '#5a6068'; q.beginPath(); q.arc(x, y + 12, 3.5, 0, 7); q.fill(); } }
  }, [2, 1]);
  const segA = 56, segY = 40, pos = [], uv = [], idx = [], jag = [];
  for (let i = 0; i <= segA; i++) jag.push(i === segA ? jag[0] : (R() * 0.55 + (i % 14 === 0 ? 0.5 : 0)) * (R() < 0.5 ? 1 : 0.6));
  for (let j = 0; j <= segY; j++) {
    const v = j / segY;
    for (let i = 0; i <= segA; i++) {
      const a = i / segA * Math.PI * 2, bend = Math.sin(v * 2.2) * 0.12, rr = lerpN(r0, r1, v) * (1 + 0.06 * Math.sin(a * 3 + v * 9)) * (j === 0 ? 1.18 : 1);
      const y = v * (H - (j === segY ? jag[i] : 0)) - (j === segY ? 0 : 0);
      pos.push(Math.cos(a) * rr + bend, y, Math.sin(a) * rr); uv.push(i / segA, v);
    }
  }
  for (let j = 0; j < segY; j++) for (let i = 0; i < segA; i++) { const a = j * (segA + 1) + i, b = a + segA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
  const sf = o.steel ?? 0;
  const barkM = std(0xffffff, { map: bark, roughness: 0.95 }), steelM = std(0xffffff, { map: steelTex, roughness: 0.22, metalness: 0.8, envMapIntensity: 1.8 });
  if (sf > 0) {   // two materials split by height: groups over index ranges (rows)
    const cut = Math.round(segY * (1 - sf)); tg.clearGroups(); tg.addGroup(0, cut * segA * 6, 0); tg.addGroup(cut * segA * 6, (segY - cut) * segA * 6, 1);
    mesh(g, tg, [barkM, steelM]);
  } else mesh(g, tg, barkM);
  ink(g.children[0], 0.03);
  // hollow inside: dark back faces just inside the shell
  const inner = new THREE.Mesh(tg.clone().scale(rin / r1, 0.995, rin / r1), new THREE.MeshBasicMaterial({ color: 0x1c140e, side: THREE.BackSide })); g.add(inner);
  const rim = new THREE.Mesh(new THREE.RingGeometry(rin, r1 * 1.02, 28).rotateX(-Math.PI / 2), std(0x4a3a2c, { side: THREE.DoubleSide })); rim.position.y = H - 0.3; rim.visible = false; g.add(rim);
  // broken limbs
  const limbM = sf > 0.5 ? steelM : barkM;
  const limbs = o.limbs ?? [[1.9, 0.6, 1.05, 1.5, 0.16], [2.9, 2.6, 0.75, 1.1, 0.13], [3.6, 4.4, 0.95, 0.9, 0.11], [1.2, 3.7, 0.6, 0.7, 0.12]];
  for (const [y, a, tilt, len, rad] of limbs) {
    const L = new THREE.Group(); L.position.set(0, y, 0); L.rotation.set(0, a, 0); g.add(L);
    const geo = new THREE.CylinderGeometry(rad * 0.55, rad, len, 18, 4); geo.translate(0, len / 2, 0);
    const lm = mesh(L, geo, limbM); lm.rotation.z = -tilt; lm.position.x = lerpN(r0, r1, y / H) * 0.85; ink(lm, 0.025);
    const tw = new THREE.CylinderGeometry(rad * 0.18, rad * 0.4, len * 0.45, 12); tw.translate(0, len * 0.22, 0);
    const t2 = mesh(lm, tw, limbM, 0, len * 0.8, 0); t2.rotation.z = 0.7 * (R() < 0.5 ? 1 : -1); ink(t2, 0.02);
  }
  // roots flaring into the mud
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.4, rt = mesh(g, new THREE.ConeGeometry(0.16, 0.9, 7), barkM, Math.cos(a) * r0 * 0.95, 0.12, Math.sin(a) * r0 * 0.95); rt.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); }
  g.userData.top = H; return g;
}
const lerpN = (a, b, u) => a + (b - a) * u;
const TEXC = {};

export function buildTrench(scene, origin, o = {}) {
  const [ox, oz] = origin, G = new THREE.Group(); G.position.set(ox, 0, oz); scene.add(G);
  const solids = [], R = rng(o.seed ?? 14), night = !!o.night;
  const FLOOR = -1.9, STEP = o.step ?? -1.0, EX = o.enemyX ?? 26, flat = o.flat ?? [-5, 2];
  const craters = [];
  for (let i = 0; i < 70; i++) {
    const x = 3 + R() * (EX - 5), z = (R() - 0.5) * 90, r = 1.2 + R() * 2.4;
    if (o.keepClear && o.keepClear.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < r + (kr ?? 2))) continue;
    craters.push([x, z, r, 0.35 + R() * 0.6]);
  }
  for (let i = 0; i < 40; i++) { const x = -12 - R() * 60, z = (R() - 0.5) * 100, r = 1.5 + R() * 3; if (Math.hypot(x - flat[0], z - flat[1]) < r + 4) continue; craters.push([x, z, r, 0.4 + R() * 0.6]); }
  for (let i = 0; i < 40; i++) { const x = EX + 4 + R() * 60, z = (R() - 0.5) * 100, r = 1.5 + R() * 3; craters.push([x, z, r, 0.4 + R() * 0.6]); }
  const mud = (x, z) => {
    let y = fbm2(x * 0.08, z * 0.08, 3, 3) * 0.35 + fbm2(x * 0.5, z * 0.5, 2, 8) * 0.05;
    for (const [cx, cz, r, d] of craters) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.25) y += q < 1 ? -d * (1 - q * q) : d * 0.35 * Math.sin((q - 1) / 0.25 * Math.PI); }
    const f = Math.hypot((x - flat[0]) / 2.2, (z - flat[1]) / 3.2); if (f < 1.6) y *= smoothstep(0.9, 1.6, f);
    return y;
  };
  const trenchCut = (x, z, cx, depth, step) => {   // returns null outside the trench profile
    const u = x - cx;
    if (u < -1.05 || u > 1.35) return null;
    if (u < -0.85) return lerpN(mud(x, z), depth, (u + 1.05) / 0.2);
    if (u < 0.75) return depth;
    if (u < 0.85) return lerpN(depth, step, (u - 0.75) / 0.1);
    if (u < 1.2) return step;
    return lerpN(step, mud(x, z), (u - 1.2) / 0.15);
  };
  const hLocal = (x, z) => { let y = trenchCut(x, z, 0, FLOOR, STEP); if (y != null) return y; y = trenchCut(-(x - EX), z, 0, -1.6, -0.75); if (y != null) return y; return mud(x, z); };
  // ground mesh: x samples dense across both trenches, z uniform
  const xs = []; { let x = -160; while (x < 200) { xs.push(x); const near = Math.min(Math.abs(x - 0.15), Math.abs(x - EX)); x += near < 1.6 ? 0.05 : near < 8 ? 0.25 : near < 40 ? 0.5 : 2.5; } }
  const zs = []; for (let z = -110; z <= 110; z += (Math.abs(z) < 45 ? 0.4 : 2)) zs.push(z);
  const nx = xs.length, nz = zs.length, P = new Float32Array(nx * nz * 3), C = new Float32Array(nx * nz * 3), UV = new Float32Array(nx * nz * 2), I = [];
  const cMud = new THREE.Color(night ? 0x6a5848 : 0x9c7a58), cWet = new THREE.Color(night ? 0x3a3028 : 0x6b5038), cDry = new THREE.Color(night ? 0x857260 : 0xbf9e74), cFloor = new THREE.Color(night ? 0x3e3026 : 0x5e4632), cMoss = new THREE.Color(night ? 0x56604a : 0x8a8f5e);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], y = hLocal(x, z), k = j * nx + i; P.set([x, y, z], k * 3); UV.set([x / 3.2, z / 3.2], k * 2);
    const c = cMud.clone().lerp(cDry, clamp(fbm2(x * 0.06, z * 0.06, 3, 4) * 0.9 + 0.35)).lerp(cMoss, clamp(fbm2(x * 0.03 + 9, z * 0.03, 2, 2) * 0.8) * 0.35);
    if (y < -0.2) c.lerp(y < -1.4 ? cFloor : cWet, clamp(-y / 1.2));
    C.set([c.r, c.g, c.b], k * 3);
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const gGeo = new THREE.BufferGeometry(); gGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); gGeo.setAttribute('color', new THREE.BufferAttribute(C, 3)); gGeo.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); gGeo.setIndex(I); gGeo.computeVertexNormals();
  const ground = mesh(G, gGeo, cloudShadow(groundMat({ kind: 'mud', vertexColors: true, rep: [1, 1], seed: night ? 3 : 19, wet: 0.6 })), 0, 0, 0, false); ground.name = 'ground'; ground.receiveShadow = true;
  scatterDebris(G, (x, z) => hLocal(x, z), { R: rng((o.seed ?? 14) + 5), x0: -14, x1: EX + 6, z0: -30, z1: 30, night,
    skip: (x, z) => (x > -1.1 && x < 1.4) || (x > EX - 1.4 && x < EX + 1.1) || Math.hypot(x - flat[0], z - flat[1]) < 3.2 || (o.keepClear || []).some(([kx, kz]) => Math.hypot(x - kx, z - kz) < 1.2) });
  const far = mesh(G, new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), std(night ? 0x2e2a28 : 0x9a8466, { roughness: 1 }), 0, -2.6, 0, false); far.receiveShadow = false;
  // standing water in the deeper craters
  const waterM = new THREE.MeshPhysicalMaterial({ color: night ? 0x2a3850 : 0x6f8486, roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.4 });
  for (const [cx, cz, r, d] of craters) if (d > 0.6) { const w = mesh(G, new THREE.CircleGeometry(r * 0.55, 24).rotateX(-Math.PI / 2), waterM, cx, mud(cx, cz) + d * 0.35, cz, false); w.receiveShadow = true; }
  // revetments: plank walls on both sides of the fire trench, a riser under the fire step
  const plank = wood(0x8a6a48, { boards: 9, vertical: true, nails: true, seed: 21, rep: [8, 1] });
  const zA = o.zFrom ?? -40, zB = o.zTo ?? 40, LZ = zB - zA, zc = (zA + zB) / 2;
  ink(mesh(G, new THREE.BoxGeometry(0.06, 1.95, LZ), plank, -0.87, FLOOR + 0.97, zc, false), 0.012);
  ink(mesh(G, new THREE.BoxGeometry(0.06, STEP - FLOOR, LZ), plank, 0.78, (FLOOR + STEP) / 2, zc, false), 0.012);
  ink(mesh(G, new THREE.BoxGeometry(0.06, -STEP + 0.05, LZ), plank, 1.22, STEP / 2, zc, false), 0.012);
  const postM = wood(0x6a4e34, { boards: 1, nails: false, seed: 3 });
  for (let z = zA + 1; z < zB; z += 2.4) for (const [x, y0, y1] of [[-0.83, FLOOR, 0.15], [1.18, STEP, 0.2]]) mesh(G, new THREE.BoxGeometry(0.1, y1 - y0, 0.1), postM, x, (y0 + y1) / 2, z, false);
  // duckboards
  const duck = wood(0xa88660, { boards: 1, nails: false, seed: 17 });
  for (let z = zA + 0.2; z < zB; z += 0.32) mesh(G, new THREE.BoxGeometry(0.95, 0.04, 0.2), duck, -0.05, FLOOR + 0.1, z, false);
  for (const x of [-0.42, 0.32]) mesh(G, new THREE.BoxGeometry(0.08, 0.08, LZ), duck, x, FLOOR + 0.05, zc, false);
  // sandbags: parapet (+x) and parados (-x), instanced rounded bags with ink hulls
  const bagGeo = new THREE.SphereGeometry(1, 14, 8); bagGeo.scale(0.36, 0.13, 0.2);
  const bags = [];
  for (let z = zA; z < zB; z += 0.62) {
    for (let row = 0; row < 3; row++) for (let c = 0; c < 2; c++) { const x = 1.5 + c * 0.42 + row * 0.04, zz = z + (row % 2) * 0.31; bags.push([x, mud(x, zz) * 0.3 + 0.05 + row * 0.2 - (Math.abs(zz - (o.peekZ ?? 0)) < 1.4 && row === 2 ? 99 : 0), zz, R()]); }
    for (let row = 0; row < 2; row++) { const x = -1.35 - row * 0.05, zz = z + (row % 2) * 0.31; bags.push([x, 0.05 + row * 0.2, zz, R()]); }
  }
  const real = bags.filter((b) => b[1] > -50);
  const bagM = std(night ? 0x8a8270 : 0xd8c69a, { roughness: 1 }), bagIM = new THREE.InstancedMesh(bagGeo, bagM, real.length), bagOut = new THREE.InstancedMesh(bagGeo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), real.length);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion();
  real.forEach(([x, y, z, r], i) => { Q.setFromEuler(new THREE.Euler(0, Math.PI / 2 + (r - 0.5) * 0.3, (r - 0.5) * 0.15)); M4.compose(V(x, y + 0.13, z), Q, V(1, 1, 1)); bagIM.setMatrixAt(i, M4); M4.compose(V(x, y + 0.13, z), Q, V(1.05, 1.12, 1.08)); bagOut.setMatrixAt(i, M4); });
  bagIM.castShadow = bagIM.receiveShadow = true; G.add(bagIM); G.add(bagOut);
  // enemy parapet (grey bags) facing -x
  const eBags = []; for (let z = zA; z < zB; z += 0.62) for (let row = 0; row < 3; row++) eBags.push([EX - 1.5, 0.05 + row * 0.2, z + (row % 2) * 0.31]);
  const eIM = new THREE.InstancedMesh(bagGeo, std(night ? 0x5a5c58 : 0x9a9e94, { roughness: 1 }), eBags.length), eOut = new THREE.InstancedMesh(bagGeo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), eBags.length);
  eBags.forEach(([x, y, z], i) => { Q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)); M4.compose(V(x, y + 0.13, z), Q, V(1, 1, 1)); eIM.setMatrixAt(i, M4); M4.compose(V(x, y + 0.13, z), Q, V(1.05, 1.12, 1.08)); eOut.setMatrixAt(i, M4); });
  eIM.castShadow = true; G.add(eIM); G.add(eOut);
  // barbed wire belts: crossed pickets + sagging coils
  const wireM = new THREE.LineBasicMaterial({ color: 0x2b2420 }), picket = std(0x5a4a3a);
  for (const bx of [o.wireX ?? 5.0, EX - 4.5]) {
    let prevZ = null;
    for (let z = zA; z <= zB; z += 2.2 + R() * 0.6) {
      const y0 = mud(bx, z);
      for (const s of [-1, 1]) { const p = mesh(G, new THREE.BoxGeometry(0.06, 1.3, 0.06), picket, bx, y0 + 0.55, z, true); p.rotation.x = s * 0.35; }
      if (prevZ != null) {
        const pts = []; for (let k = 0; k <= 80; k++) { const u = k / 80, zz = prevZ + (z - prevZ) * u, a = u * 22; pts.push(V(bx + Math.cos(a) * 0.32, mud(bx, zz) + 0.45 + Math.sin(a) * 0.32 - Math.sin(Math.PI * u) * 0.08, zz)); }
        G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
        for (const hy of [0.35, 0.95]) G.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(bx, mud(bx, prevZ) + hy, prevZ), V(bx, mud(bx, (prevZ + z) / 2) + hy - 0.1, (prevZ + z) / 2), V(bx, mud(bx, z) + hy, z)]), wireM));
      }
      prevZ = z;
    }
  }
  // shattered stumps across the field and the horizon (the willow itself is a story prop)
  const stumpSpots = [];
  for (let i = 0; i < 46; i++) { const x = (R() < 0.75 ? 6 + R() * 70 : -10 - R() * 50), z = (R() - 0.5) * 140; if (Math.abs(z) < 8 && x > 3 && x < EX + 2) continue; if (Math.hypot(x - flat[0], z - flat[1]) < 4) continue; stumpSpots.push([x, z]); }
  for (const [x, z] of stumpSpots) { const s = deadTree({ seed: Math.floor(R() * 999), h: 1.2 + R() * 3.8, r0: 0.25 + R() * 0.2, r1: 0.18, rin: 0.12, limbs: R() < 0.5 ? [[0.9 + R(), R() * 6, 0.9, 0.8, 0.07]] : [] }); s.position.set(x, mud(x, z) - 0.1, z); s.rotation.set((R() - 0.5) * 0.25, R() * 6, (R() - 0.5) * 0.25); G.add(s); }
  // a trench sign, ladders, a periscope box
  const sg = mesh(G, new THREE.BoxGeometry(0.05, 0.42, 1.5), [std(0x4a3a2a), std(0xffffff, { map: signTex(o.sign ?? 'FIRE TRENCH', '#3a2a1c', '#f3e4c0', 1024, 288) }), std(0x4a3a2a), std(0x4a3a2a), std(0x4a3a2a), std(0x4a3a2a)], -0.83, FLOOR + 1.45, o.signZ ?? -4.5, false); ink(sg, 0.012);
  const ladM = wood(0x9a7650, { boards: 1, nails: false, seed: 6 });
  for (const lz of o.ladders ?? [-9, 8]) { const L = new THREE.Group(); L.position.set(-0.7, FLOOR, lz); L.rotation.z = 0.32; G.add(L); for (const dz of [-0.22, 0.22]) mesh(L, new THREE.BoxGeometry(0.06, 2.4, 0.06), ladM, 0, 1.2, dz); for (let y = 0.3; y < 2.3; y += 0.35) mesh(L, new THREE.BoxGeometry(0.04, 0.04, 0.44), ladM, 0, y, 0); }
  // lighting extras: night flares (star shells) drifting down on parachutes
  const flares = [];
  if (night) {
    for (const [fx, fz, ph] of [[14, -6, 0], [20, 9, 3.3]]) {
      const L = new THREE.PointLight(0xdfe6ff, 0, 60, 1.2); G.add(L);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xf4f6ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.9); G.add(s);
      flares.push({ L, s, fx, fz, ph });
    }
    const moon = mesh(G, new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xf2f0dc, fog: false }), 160, 60, -120, false); moon.lookAt(0, 2, 0);
  }
  G.updateMatrixWorld(true);
  const dayMood = { sky: true, sun: 2.6, hemi: 1.0, env: 0.9, hemiSky: 0xe6e8e0, hemiGround: 0x8a6a4a, fog: [0xd9d6c8, 0.0065], exposure: 1.0, sunTint: 0xfff0d8,
    skyCols: [0x4f7fae, 0x7ea6c8, 0xb8cdd4, 0xd8ddd0, 0xe8e2cc], grade: { sat: 1.08, contrast: 1.1, warm: 0.18, vig: 0.3, dof: 1 } };
  const nightMood = { sky: false, sun: 0.35, hemi: 0.55, env: 0.35, hemiSky: 0x7c95cc, hemiGround: 0x1e1a18, fog: [0x1a2440, 0.016], exposure: 1.15,
    grade: { sat: 0.95, contrast: 1.12, warm: -0.15, vig: 0.5, lift: 0.04, dof: 1 } };
  const dawnMood = { sky: false, sun: 2.2, hemi: 0.95, env: 0.7, hemiSky: 0xffd2a8, hemiGround: 0x6a4a3a, fog: [0xf0b48a, 0.011], exposure: 1.05, grade: { sat: 1.12, contrast: 1.08, warm: 0.45, vig: 0.35, dof: 1 } };
  const mood = night ? { ...nightMood, grade: { ...nightMood.grade } } : dayMood;
  const cA = new THREE.Color(), cB = new THREE.Color();
  const mixC = (a, b, u) => '#' + cA.set(a).lerp(cB.set(b), u).getHexString();
  return {
    preset: 'trench', group: G, origin, solids, height: (x, z) => hLocal(x - ox, z - oz), mud,
    update(t) {
      if (!night) return;
      for (const f of flares) { const c = ((t + f.ph) % 6.5) / 6.5, on = c < 0.85 ? Math.sin(Math.min(1, c / 0.85) * Math.PI) : 0; f.L.intensity = on * 60; f.L.position.set(f.fx, 18 - c * 10, f.fz); f.s.position.copy(f.L.position); f.s.visible = on > 0.02; }
      const u = o.dawnT != null ? smoothstep(o.dawnT, o.dawnT + 2.2, t) : 0;
      for (const k of ['sun', 'hemi', 'env', 'exposure']) mood[k] = lerpN(nightMood[k], dawnMood[k], u);
      mood.hemiSky = mixC(nightMood.hemiSky, dawnMood.hemiSky, u); mood.hemiGround = mixC(nightMood.hemiGround, dawnMood.hemiGround, u);
      mood.fog = [mixC(nightMood.fog[0], dawnMood.fog[0], u), lerpN(nightMood.fog[1], dawnMood.fog[1], u)];
      for (const k of ['sat', 'contrast', 'warm', 'vig', 'lift']) mood.grade[k] = lerpN(nightMood.grade[k] ?? 0, dawnMood.grade[k] ?? 0, u);
      for (const f of flares) f.L.intensity *= 1 - u;
    },
    clampCam: (p) => p, sheet: flat, area: [0, 0], mood, envAt: [3.5, -1], envY: 1.1,
  };
}

// Ground debris in 3D: outlined stones half-sunk in the soil, broken wood splinters, dry grass tufts.
// Real geometry so they cast and catch shadows at grazing light (a texture alone reads flat).
export function scatterDebris(G, h, o) {
  const R = o.R, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const spot = (n, near = 1) => { const out = []; let tries = 0; while (out.length < n && tries++ < n * 6) { const x = o.x0 + R() * (o.x1 - o.x0), z = o.z0 + R() * (o.z1 - o.z0); if (o.skip(x, z)) continue; if (near < 1 && R() > near + (1 - near) * Math.exp(-Math.abs(z) / 10)) continue; out.push([x, z]); } return out; };
  // stones: rounded, slightly squashed icosahedra (subdivided: no visible facets), each with an ink hull
  { const pts = spot(o.stones ?? 1400, 0.4), geo = new THREE.IcosahedronGeometry(1, 2), a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(a, i); v.multiplyScalar(1 + 0.12 * Math.sin(v.x * 4.1 + v.z * 2.3) * Math.cos(v.y * 3.3)); a.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals();
    const sm = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: o.night ? 0x5a544e : 0x8c7d6c, roughness: 0.85 }), pts.length);
    const sl = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), pts.length), col = new THREE.Color();
    pts.forEach(([x, z], i) => { const r = 0.025 + R() ** 3 * 0.16, y = h(x, z) - r * 0.25; Q.setFromEuler(E.set(R() * 3, R() * 3, R() * 3)); const S = new THREE.Vector3(r * (1.1 + R() * 0.5), r * (0.55 + R() * 0.3), r);
      M4.compose(new THREE.Vector3(x, y, z), Q, S); sm.setMatrixAt(i, M4); sm.setColorAt(i, col.setHSL(0.08, 0.1, 0.62 + R() * 0.3));
      M4.compose(new THREE.Vector3(x, y, z), Q, S.addScalar(0.012)); sl.setMatrixAt(i, M4); });
    sm.castShadow = sm.receiveShadow = true; G.add(sm); G.add(sl); }
  // splinters: broken planks / branches lying in the mud
  { const pts = spot(o.splinters ?? 260, 0.5), geo = new THREE.CylinderGeometry(0.5, 0.35, 1, 7, 1); geo.rotateZ(Math.PI / 2);
    const wm = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: o.night ? 0x5a4a3a : 0x8a6a4a, roughness: 0.9 }), pts.length);
    pts.forEach(([x, z], i) => { const L = 0.2 + R() * 0.9, r = 0.015 + R() * 0.03; Q.setFromEuler(E.set(0, R() * 6.3, (R() - 0.5) * 0.3)); M4.compose(new THREE.Vector3(x, h(x, z) + r * 0.5, z), Q, new THREE.Vector3(L, r * 2, r * 2)); wm.setMatrixAt(i, M4); });
    wm.castShadow = wm.receiveShadow = true; G.add(wm); }
  // dry grass tufts: 7 bent blades each, two tones, on crater rims and away from the walkways
  { const blade = new THREE.ConeGeometry(0.012, 1, 3, 1); blade.translate(0, 0.5, 0);
    const pts = spot(o.tufts ?? 1500, 0.3), n = pts.length * 7, gm = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), n), col = new THREE.Color();
    let k = 0; for (const [x, z] of pts) { const y = h(x, z), hh = 0.08 + R() * 0.2; for (let b = 0; b < 7; b++) { Q.setFromEuler(E.set((R() - 0.5) * 0.9, R() * 6.3, (R() - 0.5) * 0.9)); M4.compose(new THREE.Vector3(x + (R() - 0.5) * 0.08, y - 0.01, z + (R() - 0.5) * 0.08), Q, new THREE.Vector3(1, hh * (0.6 + R() * 0.6), 1)); gm.setMatrixAt(k, M4); gm.setColorAt(k, o.night ? col.setHSL(0.2, 0.15, 0.22 + R() * 0.08) : col.setHSL(0.1 + R() * 0.07, 0.3 + R() * 0.2, 0.32 + R() * 0.16)); k++; } }
    gm.castShadow = true; gm.receiveShadow = true; G.add(gm); }
}
