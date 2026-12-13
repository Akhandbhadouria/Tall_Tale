// Procedural materials (all painted in code, no image files): colour + bump maps that give objects real surface:
//   wood   boards with grain, knots, gaps, nail heads, worn edges
//   rock   rounded stone slabs split by dark cracks (painted cave rock, as in the channel's mine frames)
//   sand   warm desert sand: soft tonal drift, fine grain, sparse outlined pebbles and hairline cracks
//   metal  brushed / blued gun steel with a roughness map; brass; iron
// plus ink(): the cartoon outline (an inverted hull) used on sets and props so they match the characters.
import * as THREE from 'three';
import { rng, fbm2 } from './noise.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const cache = new Map();
const hex = (c) => '#' + new THREE.Color(c).getHexString();
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
const shade = (c, f) => { const x = new THREE.Color(c); x.multiplyScalar(f); return '#' + x.getHexString(); };
const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

export const INK = 0x2a2433;
const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
// a constant-width outline around a convex mesh (box, cylinder, sphere, lathe): an inverted copy, e metres larger
export function ink(m, e = 0.025) {
  if (!m.geometry) return null;
  m.geometry.computeBoundingBox(); const s = new THREE.Vector3(); m.geometry.boundingBox.getSize(s); const c = new THREE.Vector3(); m.geometry.boundingBox.getCenter(c);
  const h = new THREE.Mesh(m.geometry, inkMat); h.scale.set((s.x + 2 * e) / Math.max(s.x, 1e-3), (s.y + 2 * e) / Math.max(s.y, 1e-3), (s.z + 2 * e) / Math.max(s.z, 1e-3));
  h.position.copy(c).multiplyScalar(1 - h.scale.x); h.position.y = c.y * (1 - h.scale.y); h.position.z = c.z * (1 - h.scale.z);
  h.castShadow = false; h.receiveShadow = false; h.userData.noDepth = false; m.add(h); return h;
}

// ---------- wood ----------
export function wood(base = 0x9a6a40, o = {}) {
  const key = 'wood' + base + JSON.stringify(o); if (cache.has(key)) return cache.get(key).clone();
  const W = 512, H = 512, n = o.boards ?? 6, vertical = o.vertical ?? true, R = rng(o.seed ?? (base & 0xfff));
  const bw = W / n;
  const col = canvas(W, H, (g) => {
    for (let i = 0; i < n; i++) {
      const tone = 0.86 + R() * 0.24, c = shade(base, tone);
      const x0 = i * bw;
      g.fillStyle = c; g.fillRect(x0, 0, bw, H);
      for (let k = 0; k < 26; k++) {   // grain: long wavy streaks
        const x = x0 + R() * bw, a = 0.05 + R() * 0.12; g.strokeStyle = R() < 0.6 ? `rgba(60,32,12,${a})` : `rgba(255,235,200,${a * 0.8})`;
        g.lineWidth = 1 + R() * 2.5; g.beginPath(); g.moveTo(x, 0);
        for (let y = 0; y <= H; y += 32) g.lineTo(x + Math.sin(y * 0.02 + k) * 3 + (R() - 0.5) * 2, y); g.stroke();
      }
      if (R() < 0.45) { const ky = R() * H, kx = x0 + bw * (0.3 + R() * 0.4); g.fillStyle = 'rgba(70,38,16,0.55)'; g.beginPath(); g.ellipse(kx, ky, 5 + R() * 6, 10 + R() * 12, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(70,38,16,0.3)'; g.lineWidth = 2; g.beginPath(); g.ellipse(kx, ky, 12, 24, 0, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(255,240,210,0.18)'; g.fillRect(x0 + 4, 0, 3, H);           // lit bevel
      g.fillStyle = 'rgba(28,14,6,0.85)'; g.fillRect(x0, 0, 4, H);                 // gap
      if (o.nails !== false) for (const y of [H * 0.08, H * 0.92]) { g.fillStyle = 'rgba(40,36,34,0.9)'; g.beginPath(); g.arc(x0 + bw * 0.5, y, 3.2, 0, 7); g.fill(); }
    }
    if (o.dusty) { const gr = g.createLinearGradient(0, H, 0, H * 0.7); gr.addColorStop(0, 'rgba(200,160,110,0.3)'); gr.addColorStop(1, 'rgba(225,190,140,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  });
  const bump = canvas(W, H, (g) => {
    const R2 = rng(o.seed ?? (base & 0xfff)); g.fillStyle = '#888'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < n; i++) { const x0 = i * bw; for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(0,0,0,${0.08 + R2() * 0.1})`; g.lineWidth = 1 + R2() * 2; const x = x0 + R2() * bw; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (R2() - 0.5) * 4, H); g.stroke(); } g.fillStyle = '#111'; g.fillRect(x0, 0, 5, H); }
  });
  const rot = (t) => { if (!vertical) { t.rotation = Math.PI / 2; t.center.set(0.5, 0.5); } return t; };
  const m = new THREE.MeshStandardMaterial({ map: rot(tex(col, o.rep || [1, 1])), bumpMap: rot(tex(bump, o.rep || [1, 1], false)), bumpScale: 1.2, roughness: 0.82, color: 0xffffff });
  cache.set(key, m); return m.clone();
}

// ---------- rock slabs ----------
export function rock(o = {}) {
  const key = 'rock' + JSON.stringify(o); if (cache.has(key)) return cache.get(key);
  const W = 1024, R = rng(o.seed ?? 3), lit = o.lit ?? 0xcf8f4c, mid = o.mid ?? 0xb3713a, dark = o.dark ?? 0x6e4424;
  // jittered grid of slab centres (wraps)
  const N = o.cells ?? 7, pts = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) pts.push([(i + 0.15 + R() * 0.7) / N * W, (j + 0.15 + R() * 0.7) / N * W, R()]);
  const nearest = (x, y) => { let d1 = 1e9, d2 = 1e9, best = 0;
    for (const [k, p] of pts.entries()) for (const ox of [-W, 0, W]) for (const oy of [-W, 0, W]) { const d = Math.hypot(x - p[0] - ox, y - p[1] - oy); if (d < d1) { d2 = d1; d1 = d; best = k; } else if (d < d2) d2 = d; }
    return [d1, d2, best]; };
  const S = 256, cimg = new ImageData(S, S), himg = new ImageData(S, S);
  const cL = new THREE.Color(lit), cM = new THREE.Color(mid), cD = new THREE.Color(dark);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / S * W, Y = y / S * W, [d1, d2, k] = nearest(X, Y), edge = d2 - d1;   // 0 on a crack
    const dome = Math.min(1, edge / 70), n = fbm2(X * 0.012, Y * 0.012, 4, 7) * 0.5 + 0.5;
    const c = cM.clone().lerp(cL, Math.min(1, dome * 0.9 * (0.6 + pts[k][2] * 0.6)) * (0.75 + n * 0.4)).lerp(cD, edge < 5 ? 0.85 : edge < 14 ? 0.35 : 0);
    const i = (y * S + x) * 4; cimg.data.set([c.r * 255, c.g * 255, c.b * 255, 255], i);
    const h = edge < 4 ? 20 : 90 + dome * 140 + n * 25; himg.data.set([h, h, h, 255], i);
  }
  const col = canvas(W, W, (g) => {
    const s = canvas(S, S, (q) => q.putImageData(cimg, 0, 0)); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, W, W);
    const r = rng(11); for (let i = 0; i < 1800; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,30,10,0.18)' : 'rgba(255,225,180,0.14)'; g.fillRect(r() * W, r() * W, 2 + r() * 3, 2 + r() * 3); }
    g.strokeStyle = 'rgba(55,28,10,0.55)'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { let x = r() * W, y = r() * W; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); }
  });
  const bump = canvas(W, W, (g) => { const s = canvas(S, S, (q) => q.putImageData(himg, 0, 0)); g.drawImage(s, 0, 0, W, W); });
  const rep = o.rep || [6, 2];
  const m = new THREE.MeshStandardMaterial({ map: tex(col, rep), bumpMap: tex(bump, rep, false), bumpScale: 3.5, roughness: 0.95, side: o.side ?? THREE.FrontSide });
  cache.set(key, m); return m;
}

// ---------- desert sand ----------
export function sandTex(o = {}) {
  const W = 1024, R = rng(o.seed ?? 77);
  const col = canvas(W, W, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, W);
    for (let i = 0; i < 26000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(150,100,50,${0.04 + R() * 0.05})` : `rgba(255,250,235,${0.04 + R() * 0.05})`; g.fillRect(R() * W, R() * W, 1 + R() * 2, 1 + R() * 2); }
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(170,120,70,${0.03 + R() * 0.04})`; g.beginPath(); g.ellipse(R() * W, R() * W, 40 + R() * 120, 20 + R() * 60, R() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < (o.pebbles ?? 70); i++) {   // pebbles with an ink edge and a highlight, as in the reference street
      const x = R() * W, y = R() * W, r = 3 + R() * 7; g.fillStyle = mix(0xe9cf9d, 0xc9a274, R()); g.beginPath(); g.ellipse(x, y, r * 1.3, r, R() * 3, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,60,40,0.75)'; g.lineWidth = 1.6; g.stroke(); g.fillStyle = 'rgba(255,250,235,0.7)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.25, 0, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(120,80,45,0.35)'; g.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) { let x = R() * W, y = R() * W; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 60; y += (R() - 0.2) * 40; g.lineTo(x, y); } g.stroke(); }
  });
  return tex(col, o.rep || [40, 40]);
}

// ---------- metal ----------
export function metal(kind = 'steel') {
  const key = 'metal' + kind; if (cache.has(key)) return cache.get(key);
  const P = { steel: [0x5c626b, 0.9, 0.32], blued: [0x30343e, 0.75, 0.38], brass: [0xc9a03e, 0.95, 0.3], iron: [0x3b3b3e, 0.7, 0.55], silver: [0xc8ccd2, 0.95, 0.22] }[kind] || [0x777777, 0.8, 0.4];
  const R = rng(5);
  const rough = canvas(256, 256, (g) => { g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${0.05 + R() * 0.1})`; g.fillRect(R() * 256, R() * 256, 20 + R() * 60, 1); } });
  const m = new THREE.MeshStandardMaterial({ color: P[0], metalness: P[1], roughness: P[2], roughnessMap: tex(rough, [2, 2], false), envMapIntensity: kind === 'blued' || kind === 'iron' ? 0.7 : 1.1 });
  cache.set(key, m); return m;
}

// a soft painted window: sky reflection gradient, a diagonal glint
export function glassTex(tint = 0x3f6fae) {
  const key = 'glass' + tint; if (cache.has(key)) return cache.get(key);
  const t = tex(canvas(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, mix(tint, 0xffffff, 0.45)); gr.addColorStop(0.55, hex(tint)); gr.addColorStop(1, shade(tint, 0.55)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(w * 0.15, 0); g.lineTo(w * 0.45, 0); g.lineTo(w * 0.05, h * 0.6); g.lineTo(0, h * 0.6); g.lineTo(0, h * 0.25); g.fill();
  }));
  cache.set(key, t); return t;
}

// ---------- shared dressing props (sets and story props use the same detailed models) ----------
// barrel: bulged staves (lathe), iron hoops, a lid with boards; origin at the base
export function barrelMesh(o = {}) {
  const G = new THREE.Group(), h = o.h ?? 0.85, r = o.r ?? 0.3;
  const prof = []; for (let i = 0; i <= 28; i++) { const y = i / 28; prof.push(new THREE.Vector2(r * (0.88 + 0.12 * Math.sin(Math.PI * y)), y * h)); }
  const staves = wood(o.color ?? 0x8f5c34, { boards: 10, seed: 21, nails: false, rep: [2, 1] });
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 56), staves); body.castShadow = body.receiveShadow = true; G.add(body);
  const lid = new THREE.Mesh(new THREE.CircleGeometry(r * 0.86, 24).rotateX(-Math.PI / 2), wood(shadeHex(o.color ?? 0x8f5c34, 0.8), { boards: 4, vertical: false, nails: false })); lid.position.y = h - 0.01; G.add(lid);
  for (const f of [0.12, 0.36, 0.64, 0.88]) { const rr = r * (0.88 + 0.12 * Math.sin(Math.PI * f)) + 0.006; const hp = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 10, 56).rotateX(Math.PI / 2), metal('iron')); hp.scale.y = 1.6; hp.position.y = f * h; hp.castShadow = true; G.add(hp); }
  if (o.outline !== false) ink(body, 0.018);
  return G;
}
const shadeHex = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
// crate: framed boards with corner braces and a stencil
export function crateMesh(o = {}) {
  const G = new THREE.Group(), W = o.w ?? 0.9, H = o.h ?? 0.55, D = o.d ?? 0.6;
  const side = canvas(512, 320, (g, w, h) => {
    const R = rng(4); const n = 4, bh = h / n;
    for (let i = 0; i < n; i++) { g.fillStyle = mix(0xd7b27a, 0xc49a5e, R()); g.fillRect(0, i * bh, w, bh); for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(90,55,20,${0.08 + R() * 0.1})`; g.lineWidth = 1 + R() * 2; const y = i * bh + R() * bh; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (R() - 0.5) * 6); g.stroke(); } g.fillStyle = 'rgba(40,20,8,0.75)'; g.fillRect(0, i * bh, w, 3); }
    g.fillStyle = '#b08850'; g.fillRect(0, 0, 34, h); g.fillRect(w - 34, 0, 34, h); g.fillRect(0, 0, w, 26); g.fillRect(0, h - 26, w, 26);
    g.strokeStyle = 'rgba(40,20,8,0.7)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.strokeRect(34, 26, w - 68, h - 52);
    g.fillStyle = '#b08850'; g.save(); g.translate(w / 2, h / 2); g.rotate(-Math.atan2(h - 52, w - 68)); g.fillRect(-w * 0.55, -13, w * 1.1, 26); g.restore();
    for (const [x, y] of [[17, 13], [w - 17, 13], [17, h - 13], [w - 17, h - 13]]) { g.fillStyle = '#3a3330'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    if (o.text) { g.fillStyle = 'rgba(60,35,15,0.85)'; g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(o.text).toUpperCase(), w / 2, h / 2); }
  });
  const mt = new THREE.MeshStandardMaterial({ map: tex(side), roughness: 0.85 });
  const box = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.018), mt); box.position.y = H / 2; box.castShadow = box.receiveShadow = true; G.add(box);
  const bat = new THREE.MeshStandardMaterial({ color: 0xb48c56, roughness: 0.8 });   // raised edge battens: real relief on the faces
  for (const sz of [-1, 1]) for (const sy of [-1, 1]) { const b = new THREE.Mesh(new RoundedBoxGeometry(W + 0.012, 0.05, 0.025, 2, 0.008), bat); b.position.set(0, H / 2 + sy * (H / 2 - 0.03), sz * (D / 2 + 0.005)); b.castShadow = true; G.add(b); }
  for (const sz of [-1, 1]) { const b = new THREE.Mesh(new RoundedBoxGeometry(Math.hypot(W - 0.1, H - 0.1), 0.045, 0.02, 2, 0.007), bat); b.position.set(0, H / 2, sz * (D / 2 + 0.006)); b.rotation.z = Math.atan2(H - 0.1, W - 0.1); b.castShadow = true; G.add(b); }
  if (o.outline !== false) ink(box, 0.014);
  return G;
}

// ---------- ground (v2: real surface) ----------
// groundMat({ kind: 'mud' | 'sand' | 'dirt', rep, seed, wet }) -> MeshStandardMaterial with
//   map          tone drift, fine grit, clods, pebbles with shaded sides, cracks and boot prints (multiplied over vertex colours)
//   normalMap    from one painted height field (Sobel), so clods, ruts, pebbles and cracks catch the sun and cast relief
//   roughnessMap wet hollows are glossy (they pick up the sky), dry crust is matte
// The same height field darkens crevices in the colour map: a baked micro ambient occlusion.
export function groundMat(o = {}) {
  const kind = o.kind ?? 'mud', key = 'ground' + kind + (o.seed ?? 0) + (o.wet ?? 0); if (cache.has(key)) return cache.get(key).clone();
  const N = 1024, R = rng(o.seed ?? 19), hgt = new Float32Array(N * N), wetM = new Float32Array(N * N);
  const P = { mud: { dark: [70, 52, 36], lite: [235, 222, 200], peb: [0xb9aa94, 0x8c7c68], wet: o.wet ?? 0.55 },
    sand: { dark: [150, 100, 50], lite: [255, 248, 232], peb: [0xe9cf9d, 0xc9a274], wet: o.wet ?? 0.0 },
    dirt: { dark: [90, 66, 44], lite: [240, 228, 205], peb: [0xc4b298, 0x968470], wet: o.wet ?? 0.2 } }[kind];
  const wrap = (x) => ((x % N) + N) % N;
  const stamp = (cx, cy, r, h, sharp = 2) => {   // add a soft bump (h > 0) or dent (h < 0), tiling
    const ri = Math.ceil(r);
    for (let y = -ri; y <= ri; y++) for (let x = -ri; x <= ri; x++) { const d = Math.hypot(x, y) / r; if (d >= 1) continue; const i = wrap(cy + y) * N + wrap(cx + x); hgt[i] += h * Math.pow(1 - d * d, sharp); }
  };
  // 1. large undulation + medium lumps (tileable value noise via fbm on a torus)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N * Math.PI * 2, b = y / N * Math.PI * 2;
    const n1 = fbm2(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6 + Math.cos(b) * 1.6 + 3, 4, 5), n2 = fbm2(Math.sin(b) * 4.2 + 11, Math.cos(a) * 4.2 + Math.sin(a) * 2.1, 3, 9);
    hgt[y * N + x] = n1 * 0.55 + n2 * 0.22;
    wetM[y * N + x] = Math.max(0, -n1 - 0.12) * 3.2;
  }
  // 2. clods, 3. pebbles (sharper), 4. boot prints / hoof dents, 5. cracks
  for (let i = 0; i < (kind === 'sand' ? 900 : 1800); i++) stamp(R() * N | 0, R() * N | 0, 4 + R() * 14, (R() - 0.35) * 0.22, 1.5);
  const pebbles = [];
  for (let i = 0; i < (o.pebbles ?? (kind === 'sand' ? 160 : 260)); i++) { const p = [R() * N | 0, R() * N | 0, 3 + R() ** 2 * 11]; pebbles.push(p); stamp(p[0], p[1], p[2], 0.55, 0.6); }
  if (kind !== 'sand') for (let i = 0; i < 26; i++) {   // boot prints: an oval heel + sole pair
    const x = R() * N, y = R() * N, a = R() * 6.28, c = Math.cos(a), s = Math.sin(a);
    for (const [u, v, r] of [[0, 0, 9], [0, 14, 8], [0, 26, 10], [0, 36, 9]]) stamp((x + c * u - s * v) | 0, (y + s * u + c * v) | 0, r, -0.18, 1.2);
  }
  const crackPts = [];
  for (let i = 0; i < (kind === 'sand' ? 8 : 22); i++) { let x = R() * N, y = R() * N, a = R() * 6.28; const pts = [[x, y]]; for (let k = 0; k < 9; k++) { a += (R() - 0.5) * 1.2; x += Math.cos(a) * (10 + R() * 22); y += Math.sin(a) * (10 + R() * 22); pts.push([x, y]); } crackPts.push(pts); for (const [px, py] of pts) stamp(px | 0, py | 0, 3, -0.25, 1); }
  // colour: tone from height + crevice darkening (AO) + wet darkening, then painted details on top
  let lo = 1e9, hi = -1e9; for (const v of hgt) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
  const nrm = document.createElement('canvas'); nrm.width = nrm.height = N; const gn = nrm.getContext('2d'), ni = gn.createImageData(N, N), nd = ni.data;
  const rgh = document.createElement('canvas'); rgh.width = rgh.height = N; const gr = rgh.getContext('2d'), ri = gr.createImageData(N, N), rd = ri.data;
  const H = (x, y) => (hgt[wrap(y) * N + wrap(x)] - lo) / (hi - lo);
  const str = o.relief ?? 6.0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, h = H(x, y), j = i * 4;
    const dx = (H(x + 1, y - 1) + 2 * H(x + 1, y) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x - 1, y) + H(x - 1, y + 1));
    const dy = (H(x - 1, y + 1) + 2 * H(x, y + 1) + H(x + 1, y + 1)) - (H(x - 1, y - 1) + 2 * H(x, y - 1) + H(x + 1, y - 1));
    let nx = -dx * str, ny = -dy * str, nz = 1; const L = Math.hypot(nx, ny, nz); nx /= L; ny /= L; nz /= L;
    nd[j] = (nx * 0.5 + 0.5) * 255; nd[j + 1] = (ny * 0.5 + 0.5) * 255; nd[j + 2] = nz * 255; nd[j + 3] = 255;
    const cav = Math.max(0, (H(x - 3, y) + H(x + 3, y) + H(x, y - 3) + H(x, y + 3)) / 4 - h) * 9;   // crevice = lower than its neighbours
    const wet = Math.min(1, wetM[i] * P.wet);
    const t = Math.min(1, Math.max(0, 0.35 + h * 0.75 - cav * 0.6 - wet * 0.35));
    const grit = (R() - 0.5) * 18;
    for (let c = 0; c < 3; c++) d[j + c] = Math.max(0, Math.min(255, P.dark[c] + (P.lite[c] - P.dark[c]) * t + grit));
    d[j + 3] = 255;
    const rough = Math.min(1, Math.max(0.18, 0.95 - wet * 0.75 + cav * 0.05)); rd[j] = rd[j + 1] = rd[j + 2] = rough * 255; rd[j + 3] = 255;
  }
  g.putImageData(img, 0, 0); gn.putImageData(ni, 0, 0); gr.putImageData(ri, 0, 0);
  // painted details: pebble faces (lit top, shaded side, ink rim), cracks, a few twigs / straw
  for (const [x, y, r] of pebbles) for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) {
    if (x + ox < -20 || x + ox > N + 20 || y + oy < -20 || y + oy > N + 20) continue;
    const X = x + ox, Y = y + oy;
    g.fillStyle = mix(P.peb[0], P.peb[1], R()); g.beginPath(); g.ellipse(X, Y, r * 1.15, r * 0.9, R() * 3, 0, 7); g.fill();
    g.fillStyle = 'rgba(40,30,20,0.28)'; g.beginPath(); g.ellipse(X + r * 0.25, Y + r * 0.3, r * 0.9, r * 0.6, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,250,235,0.45)'; g.beginPath(); g.ellipse(X - r * 0.3, Y - r * 0.35, r * 0.45, r * 0.28, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(42,36,51,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(X, Y, r * 1.15, r * 0.9, 0, 0, 7); g.stroke();
  }
  g.strokeStyle = 'rgba(45,32,22,0.55)'; g.lineWidth = 1.6; g.lineJoin = 'round';
  for (const pts of crackPts) { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
  if (kind !== 'sand') { g.strokeStyle = 'rgba(160,130,80,0.55)'; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = R() * N, y = R() * N, a = R() * 6.28, l = 8 + R() * 22; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
  const rep = o.rep || [40, 40];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: !!o.vertexColors, map: tex(cv, rep), normalMap: tex(nrm, rep, false), normalScale: new THREE.Vector2(o.normal ?? 1.1, o.normal ?? 1.1),
    roughnessMap: tex(rgh, rep, false), roughness: 1, metalness: 0, envMapIntensity: 0.6 });
  cache.set(key, m); return m.clone();
}

// soften(geo): a plain BoxGeometry becomes a RoundedBoxGeometry of the same size (bevelled edges catch a highlight
// and read as real objects; sharp CG boxes do not). Other geometries pass through. Face groups / UVs are kept.
export function soften(geo, r) {
  if (!geo || geo.type !== 'BoxGeometry') return geo;
  const { width: w, height: h, depth: d } = geo.parameters, m = Math.min(w, h, d);
  if (m < 0.004) return geo;
  const rr = Math.min(r ?? 0.025, m * 0.3);
  const g2 = new RoundedBoxGeometry(w, h, d, 3, rr); g2.userData.soft = true; geo.dispose(); return g2;
}
