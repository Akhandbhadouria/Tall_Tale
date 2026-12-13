// Painted physically based surfaces (colour + normal + roughness maps drawn in code), tuned from the visual
// reverse-engineering (engine/skills/visual-quality/SKILL.md): warm, clean, readable at phone size. Low-frequency
// variation carries the look; high-frequency noise is kept faint (it reads as grain at 720p).
//   sandGround   warm packed sand: soft blotches, faint wind ripples, a few pebbles with a light rim
//   cobbles      rounded stones in staggered rows, colour per stone, dark joints with sand in them
//   bricks       per-brick colour (deep red .. orange .. tan, a few burnt), recessed light mortar, bevelled
//                edges, chipped corners, speckle; soot at the base, stains, cracks, optional bullet holes
//   planarUV     world-scale UVs (dominant-axis projection) so a texture keeps its real size on any box
import * as THREE from 'three';
import { fbm2, rng } from './noise.js';

const N = 1024, CACHE = new Map();
const wrap = (x) => ((x % N) + N) % N;
const cv = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
const tex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const hex = (c) => '#' + new THREE.Color(c).getHexString();
const rgb = (c) => { const x = new THREE.Color(c); return [x.r * 255, x.g * 255, x.b * 255]; };
const tnoise = (x, y, f, oct, s) => { const a = x / N * Math.PI * 2, b = y / N * Math.PI * 2; return fbm2(Math.cos(a) * f + s, Math.sin(a) * f + Math.cos(b) * f + s * 0.7, oct, s | 0) * 0.5 + fbm2(Math.sin(b) * f + 3 + s, Math.cos(b) * f * 0.7 + Math.sin(a) * f, oct, (s | 0) + 5) * 0.5; };

// height (Float32Array N*N, 0..1-ish) -> normal map canvas (Sobel, tiling)
function normalFrom(H, str) {
  const c = cv(), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, h = (x, y) => H[wrap(y) * N + wrap(x)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
    const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) - (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
    let nx = -dx * str, ny = -dy * str, nz = 1; const L = Math.hypot(nx, ny, nz), j = (y * N + x) * 4;
    d[j] = (nx / L * 0.5 + 0.5) * 255; d[j + 1] = (ny / L * 0.5 + 0.5) * 255; d[j + 2] = nz / L * 255; d[j + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
function material(key, colour, height, rough, o) {
  const m = new THREE.MeshStandardMaterial({ map: tex(colour), normalMap: tex(normalFrom(height, o.relief ?? 4), false), normalScale: new THREE.Vector2(o.normal ?? 1, o.normal ?? 1),
    roughnessMap: tex(rough, false), roughness: 1, metalness: 0, envMapIntensity: o.env ?? 0.5, color: o.tint ?? 0xffffff, vertexColors: !!o.vertexColors });
  m.userData.painted = key; return m;
}
const reuse = (key, o, make) => { if (!CACHE.has(key)) CACHE.set(key, make()); const m = CACHE.get(key).clone(); if (o.rep) for (const t of [m.map, m.normalMap, m.roughnessMap]) { const t2 = t.clone(); t2.repeat.set(...o.rep); t2.needsUpdate = true; m[t === m.map ? 'map' : t === m.normalMap ? 'normalMap' : 'roughnessMap'] = t2; } if (o.vertexColors) m.vertexColors = true; return m; };

// ---------------------------------------------------------------- sand
export function sandGround(o = {}) {
  const base = o.base ?? 0xcaa57c, key = 'sand' + base + (o.seed ?? 3) + (o.pebbles ?? 70);
  return reuse(key, o, () => {
    const R = rng(o.seed ?? 3), H = new Float32Array(N * N), col = cv(), g = col.getContext('2d'), im = g.createImageData(N, N), d = im.data;
    const B = rgb(base), dark = rgb(o.dark ?? 0xb48f68), lite = rgb(o.lite ?? 0xe0c7a2);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, j = i * 4;
      const big = tnoise(x, y, 1.1, 3, 2), mid = tnoise(x, y, 3.0, 2, 9), rip = Math.sin((x * 0.9 + y * 0.35) / N * Math.PI * 2 * 22 + mid * 6) * 0.5;
      H[i] = big * 0.6 + mid * 0.25 + rip * 0.04;
      const t = Math.max(0, Math.min(1, 0.56 + big * 0.32 + mid * 0.12)), grit = (R() - 0.5) * 6;
      for (let c = 0; c < 3; c++) { const v = t < 0.5 ? dark[c] + (B[c] - dark[c]) * (t / 0.5) : B[c] + (lite[c] - B[c]) * Math.min(1, (t - 0.5) / 0.5); d[j + c] = Math.max(0, Math.min(255, v + grit)); }
      d[j + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    // soft stains and scuffs (low contrast), then a few pebbles with a lit top and a soft shadow
    for (let i = 0; i < 40; i++) { const x = R() * N, y = R() * N, r = 30 + R() * 110, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(110,70,40,${0.05 + R() * 0.08})`); gr.addColorStop(1, 'rgba(110,70,40,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const peb = o.pebbles ?? 70;
    for (let i = 0; i < peb; i++) {
      const x = R() * N, y = R() * N, r = 3 + R() ** 2 * 9;
      for (let yy = -r | 0; yy <= r; yy++) for (let xx = -r | 0; xx <= r; xx++) { const q = Math.hypot(xx, yy) / r; if (q < 1) H[wrap(y + yy | 0) * N + wrap(x + xx | 0)] += 0.35 * (1 - q * q); }
      g.fillStyle = 'rgba(70,45,25,0.3)'; g.beginPath(); g.ellipse(x + r * 0.35, y + r * 0.35, r * 1.1, r * 0.8, 0, 0, 7); g.fill();
      g.fillStyle = hex(new THREE.Color().setRGB(0.62 + R() * 0.2, 0.5 + R() * 0.15, 0.38 + R() * 0.12, THREE.SRGBColorSpace)); g.beginPath(); g.ellipse(x, y, r, r * 0.8, R() * 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,240,215,0.45)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.3, 0, 0, 7); g.fill();
    }
    const rc = cv(), rg = rc.getContext('2d'); rg.fillStyle = '#e6e6e6'; rg.fillRect(0, 0, N, N);
    return material(key, col, H, rc, { relief: 3, normal: 0.8, ...o });
  });
}

// ---------------------------------------------------------------- cobbles
export function cobbles(o = {}) {
  const key = 'cob' + (o.seed ?? 5) + (o.rows ?? 9) + (o.palette ?? 'warm');
  return reuse(key, o, () => {
    const R = rng(o.seed ?? 5), rows = o.rows ?? 9, H = new Float32Array(N * N), col = cv(), g = col.getContext('2d');
    const joint = o.joint ?? '#5a4632', pal = o.palette === 'grey' ? [0x8e8a84, 0xa8a49c, 0x77736e, 0xb8b2a6, 0x9a9488] : [0x9a8a78, 0xb3a28c, 0x857360, 0xc2b098, 0x8e7c6a, 0xa89580];
    g.fillStyle = joint; g.fillRect(0, 0, N, N);
    const rh = N / rows; const stones = [];
    for (let r = 0; r < rows; r++) { let x = (r % 2) * rh * 0.5 - rh; while (x < N + rh) { const w = rh * (0.8 + R() * 0.5); stones.push([x + w / 2, r * rh + rh / 2, w / 2 - 5, rh / 2 - 5, R()]); x += w; } }
    for (const [cx, cy, rx, ry, rr] of stones) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const X = cx + ox, Y = cy + oy; if (X < -rh || X > N + rh || Y < -rh || Y > N + rh) continue;
      const c = new THREE.Color(pal[Math.floor(rr * pal.length)]).offsetHSL(0, (R() - 0.5) * 0.04, (R() - 0.5) * 0.06);
      const gr = g.createRadialGradient(X - rx * 0.3, Y - ry * 0.4, 1, X, Y, Math.max(rx, ry) * 1.1);
      gr.addColorStop(0, hex(c.clone().offsetHSL(0, 0, 0.08))); gr.addColorStop(0.7, hex(c)); gr.addColorStop(1, hex(c.clone().offsetHSL(0, 0, -0.12)));
      g.fillStyle = gr; g.beginPath(); g.ellipse(X, Y, rx, ry, 0, 0, 7); g.fill();
      for (let yy = -ry | 0; yy <= ry; yy++) for (let xx = -rx | 0; xx <= rx; xx++) { const q = (xx / rx) ** 2 + (yy / ry) ** 2; if (q < 1) { const i = wrap(Y + yy | 0) * N + wrap(X + xx | 0); H[i] = Math.max(H[i], Math.sqrt(1 - q) * 0.8 + 0.2); } }
    }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,30,20' : '255,245,225'},${R() * 0.12})`; g.beginPath(); g.arc(R() * N, R() * N, 1 + R() * 3, 0, 7); g.fill(); }
    const rc = cv(), rg = rc.getContext('2d'); rg.fillStyle = '#c8c8c8'; rg.fillRect(0, 0, N, N);
    return material(key, col, H, rc, { relief: 3.5, normal: 1.1, ...o });
  });
}

// ---------------------------------------------------------------- bricks
// tile = `cols` bricks across x `courses` rows (default 4 x 12 -> a 1 m x 1 m tile of 25 x 8.3 cm bricks)
export function bricks(o = {}) {
  const key = 'brk' + JSON.stringify([o.seed ?? 7, o.palette ?? 'red', o.cols ?? 4, o.courses ?? 12, o.holes ?? 0, o.cracks ?? 3, o.soot ?? 0.5]);
  return reuse(key, o, () => {
    const R = rng(o.seed ?? 7), cols = o.cols ?? 4, courses = o.courses ?? 12, bw = N / cols, bh = N / courses, gap = o.gap ?? 7;
    const PAL = { red: [0x8e3a22, 0xa5442a, 0xb6522f, 0xc4633a, 0x7c3020, 0xcf7849, 0x9b4a2c, 0xb35b3a], tan: [0xc79a6a, 0xb98a5a, 0xd4ab7c, 0xa97a4c, 0xdcb98c],
      grey: [0x9a948a, 0xaaa398, 0x8a847a, 0xb6b0a4] }[o.palette ?? 'red'];
    const mortar = new THREE.Color(o.mortar ?? 0xcfb294);
    const H = new Float32Array(N * N), col = cv(), g = col.getContext('2d'), rc = cv(), rg = rc.getContext('2d');
    g.fillStyle = hex(mortar); g.fillRect(0, 0, N, N);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '90,70,50' : '255,245,230'},${R() * 0.2})`; g.fillRect(R() * N, R() * N, 2, 2); }
    rg.fillStyle = '#f0f0f0'; rg.fillRect(0, 0, N, N);
    for (let r = 0; r < courses; r++) for (let c = -1; c <= cols; c++) {
      const x0 = c * bw + (r % 2) * bw / 2 + gap / 2, y0 = r * bh + gap / 2, w = bw - gap, h = bh - gap, q = R();
      let bc = new THREE.Color(PAL[Math.floor(q * PAL.length)]).offsetHSL((R() - 0.5) * 0.02, (R() - 0.5) * 0.08, (R() - 0.5) * 0.08);
      if (R() < 0.08) bc = bc.multiplyScalar(0.62);                       // a burnt brick
      if (R() < 0.06) bc = bc.lerp(new THREE.Color(0xd8b48a), 0.5);        // a pale one
      const chip = R() < 0.35 ? [R() < 0.5 ? 0 : 1, R() < 0.5 ? 0 : 1, 6 + R() * 14] : null;
      const draw = (ox) => {
        const X = x0 + ox; if (X > N || X + w < 0) return;
        const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, hex(bc.clone().offsetHSL(0, 0, 0.05))); gr.addColorStop(0.5, hex(bc)); gr.addColorStop(1, hex(bc.clone().offsetHSL(0, 0, -0.07)));
        g.fillStyle = gr; g.beginPath(); g.roundRect(X, y0, w, h, 5); g.fill();
        for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,15,5' : '255,220,190'},${0.05 + R() * 0.12})`; g.beginPath(); g.arc(X + R() * w, y0 + R() * h, 0.8 + R() * 2.6, 0, 7); g.fill(); }
        if (chip) { const cx = X + chip[0] * w, cy = y0 + chip[1] * h; g.fillStyle = hex(mortar.clone().multiplyScalar(0.9)); g.beginPath(); g.arc(cx, cy, chip[2], 0, 7); g.fill(); }
        rg.fillStyle = `rgb(${200 + R() * 40 | 0},${200 + R() * 40 | 0},${200 + R() * 40 | 0})`; rg.fillRect(X, y0, w, h);
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {   // a bevelled brick face standing out of the mortar
          const e = Math.min(xx, w - 1 - xx, yy, h - 1 - yy), v = Math.min(1, e / 5) * 0.85 + 0.15;
          const ch = chip && Math.hypot(X + xx - (X + chip[0] * w), y0 + yy - (y0 + chip[1] * h)) < chip[2];
          const i = wrap(y0 + yy | 0) * N + wrap(X + xx | 0); H[i] = ch ? 0.12 : v;
        }
      };
      draw(0); draw(N); draw(-N);
    }
    // weathering: soot rising from the base, rain stains, cracks, bullet holes
    const so = o.soot ?? 0.5; if (so > 0) { const gr = g.createLinearGradient(0, 0, 0, N); gr.addColorStop(0, 'rgba(30,20,15,0)'); gr.addColorStop(0.7, 'rgba(30,20,15,0)'); gr.addColorStop(1, `rgba(30,20,15,${0.25 * so})`); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
    for (let i = 0; i < 10; i++) { const x = R() * N, y = R() * N, r = 40 + R() * 120, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(50,30,20,${0.05 + R() * 0.07})`); gr.addColorStop(1, 'rgba(50,30,20,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.strokeStyle = 'rgba(30,14,8,0.7)'; g.lineWidth = 2.2; g.lineJoin = 'round';
    for (let k = 0; k < (o.cracks ?? 3); k++) { let x = R() * N, y = R() * N * 0.4, a = Math.PI / 2 + (R() - 0.5); g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 14; s++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < (o.holes ?? 0); k++) {
      const x = R() * N, y = R() * N, r = 9 + R() * 7;
      g.fillStyle = hex(mortar.clone().multiplyScalar(0.95)); g.beginPath(); g.arc(x, y, r * 1.9, 0, 7); g.fill();
      g.fillStyle = '#2a1a12'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = '#120a06'; g.beginPath(); g.arc(x + 2, y + 2, r * 0.55, 0, 7); g.fill();
      for (let yy = -r * 2 | 0; yy <= r * 2; yy++) for (let xx = -r * 2 | 0; xx <= r * 2; xx++) { const q = Math.hypot(xx, yy); if (q < r * 1.9) H[wrap(y + yy | 0) * N + wrap(x + xx | 0)] = q < r ? -0.4 : 0.1; }
    }
    return material(key, col, H, rc, { relief: 5, normal: 1.25, env: 0.35, ...o });
  });
}

// world-scale UVs: each vertex projects on the plane facing its dominant normal axis; `size` metres per texture tile
export function planarUV(geo, size = 1, off = [0, 0]) {
  const p = geo.attributes.position, n = geo.attributes.normal; if (!n) geo.computeVertexNormals();
  const N2 = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(N2.getX(i)), ay = Math.abs(N2.getY(i)), az = Math.abs(N2.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v; if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z * Math.sign(N2.getX(i) || 1) * -1; v = y; } else { u = x * Math.sign(N2.getZ(i) || 1); v = y; }
    uv[i * 2] = u / size + off[0]; uv[i * 2 + 1] = v / size + off[1];
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
