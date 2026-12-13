// 3D wardrobe for the BeanStick cast: clothes are separate layers with thickness, worn OVER the body, never painted on.
//   top     a shell around the torso (jacket, coat, vest, robe, gi, armour) with a real front opening, lapels that fold
//           back, a lining on the inside, thick rolled edges and hems, pockets, buttons, belts, reflective stripes
//   sleeves tubes on the upper arm and forearm bones (they bend with the elbow), a shoulder cap, an elbow joint, a cuff
//   pants   tubes on the thigh and shin bones with a seat, knee joints and hems; boots and gloves
//   extras  cape (with fur trim), fur or stand collar, tie, scarf, sash, satchel, tactical vest, bandolier, number patch,
//           prayer beads, katana on the back, glowing suit lines
// Every cloth is a fabric material with a woven texture and a matching bump map (denim twill, tweed, pinstripe, camo,
// canvas, wool, leather, silk), so it catches light like cloth. The 15 styles of the reference card (S01..S15) and the
// story roles (prisoner, guard, warden) are presets of these parts: { look: head/hat/face options, wear: garments }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const INK = 0x2a2433;
const TEX = new Map();

// ---------- fabric ----------
function clothTex(kind, base, base2) {
  const key = kind + base + ':' + base2; if (TEX.has(key)) return TEX.get(key);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = b.height = S; const h = b.getContext('2d');   // bump (grey = height)
  const col = new THREE.Color(base), hx = (cc, f = 1) => '#' + new THREE.Color(cc).multiplyScalar(f).getHexString();
  let s = 7 + (base & 0xff); const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = hx(col); g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  const weave = (step, a) => {   // fine warp + weft threads: light / dark and raised / sunken
    for (let y = 0; y < S; y += step) { g.fillStyle = `rgba(0,0,0,${a})`; g.fillRect(0, y, S, 1); h.fillStyle = 'rgba(0,0,0,0.35)'; h.fillRect(0, y, S, 1); }
    for (let x = 0; x < S; x += step) { g.fillStyle = `rgba(255,255,255,${a * 0.7})`; g.fillRect(x, 0, 1, S); h.fillStyle = 'rgba(255,255,255,0.3)'; h.fillRect(x, 0, 1, S); }
  };
  if (kind === 'denim' || kind === 'twill') {
    for (let i = -S; i < S * 2; i += 4) { g.strokeStyle = `rgba(255,255,255,${0.07 + R() * 0.05})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); h.strokeStyle = 'rgba(255,255,255,0.45)'; h.lineWidth = 2; h.beginPath(); h.moveTo(i, 0); h.lineTo(i + S, S); h.stroke(); }
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.08})`; g.fillRect(R() * S, R() * S, 1 + R() * 6, 1); }
  } else if (kind === 'tweed') {
    for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? `rgba(0,0,0,${R() * 0.18})` : `rgba(255,240,210,${R() * 0.16})`; g.fillRect(R() * S, R() * S, 2 + R() * 3, 1 + R() * 2); }
    for (let x = 0; x < S; x += 32) { g.fillStyle = 'rgba(40,20,10,0.16)'; g.fillRect(x, 0, 3, S); g.fillRect(0, x, S, 3); }
    weave(3, 0.05);
  } else if (kind === 'pinstripe') {
    weave(2, 0.04); for (let x = 6; x < S; x += 22) { g.fillStyle = 'rgba(235,235,240,0.32)'; g.fillRect(x, 0, 1.6, S); }
  } else if (kind === 'camo') {
    const cs = [0x4b5a32, 0x6f7a44, 0x3a3326, 0x9a8f62];
    for (let i = 0; i < 90; i++) { g.fillStyle = hx(cs[i % 4]); g.beginPath(); const x = R() * S, y = R() * S; g.ellipse(x, y, 10 + R() * 26, 6 + R() * 16, R() * 3, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + S * (x < S / 2 ? 1 : -1), y, 10 + R() * 26, 6 + R() * 16, R() * 3, 0, 7); g.fill(); }
    weave(3, 0.06);
  } else if (kind === 'stripes') {   // wide two-tone stripes (prison, pirate shirt, sailor)
    for (let y = 0; y < S; y += 32) { g.fillStyle = hx(base2 ?? 0xffffff); g.fillRect(0, y, S, 16); }
    weave(3, 0.04);
  } else if (kind === 'leather') {
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.07})`; g.beginPath(); g.arc(R() * S, R() * S, 1 + R() * 3, 0, 7); g.fill(); h.fillStyle = `rgba(0,0,0,${R() * 0.3})`; h.beginPath(); h.arc(R() * S, R() * S, 1 + R() * 2, 0, 7); h.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(255,255,255,0.06)'; g.beginPath(); g.moveTo(R() * S, R() * S); g.lineTo(R() * S, R() * S); g.stroke(); }
  } else if (kind === 'fur') {
    for (let i = 0; i < 3000; i++) { const x = R() * S, y = R() * S, l = 3 + R() * 6; g.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 3, y + l); g.stroke(); h.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.5)'; h.beginPath(); h.moveTo(x, y); h.lineTo(x, y + l); h.stroke(); }
  } else if (kind === 'knit') {
    for (let x = 0; x < S; x += 8) for (let y = 0; y < S; y += 8) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(x + 2, y + 4, 2, 4, 0.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 6, y + 4, 2, 4, -0.4, 0, 7); g.fill(); h.fillStyle = 'rgba(255,255,255,0.5)'; h.beginPath(); h.ellipse(x + 2, y + 4, 1.6, 3.4, 0.4, 0, 7); h.fill(); h.beginPath(); h.ellipse(x + 6, y + 4, 1.6, 3.4, -0.4, 0, 7); h.fill(); }
  } else if (kind === 'silk') {
    weave(2, 0.025);
  } else {   // canvas / cotton / wool: an even plain weave with slubs
    weave(3, 0.06); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.06})`; g.fillRect(R() * S, R() * S, 2 + R() * 10, 1.2); }
  }
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const out = { map: mk(c, true), bump: mk(b, false) }; TEX.set(key, out); return out;
}
const FABRIC = { denim: [0.86, 0.22], twill: [0.8, 0.25], tweed: [0.92, 0.3], pinstripe: [0.62, 0.35], camo: [0.9, 0.2], stripes: [0.82, 0.2], leather: [0.42, 0.55], fur: [0.98, 0.15], knit: [0.95, 0.2], silk: [0.32, 0.6], canvas: [0.88, 0.22], wool: [0.94, 0.18] };
export function cloth(color, kind = 'canvas', o = {}) {
  const [rough, sheen] = FABRIC[kind] || FABRIC.canvas, t = clothTex(kind, color, o.color2);
  const rep = o.rep ?? [3, 3]; const map = t.map.clone(), bump = t.bump.clone(); map.repeat.set(...rep); bump.repeat.set(...rep); map.needsUpdate = bump.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({ color: kind === 'stripes' ? 0xffffff : 0xffffff, map, bumpMap: bump, bumpScale: o.bump ?? 1.2, roughness: o.roughness ?? rough,
    sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4), clearcoat: kind === 'leather' ? 0.35 : 0, clearcoatRoughness: 0.45,
    envMapIntensity: kind === 'leather' || kind === 'silk' ? 0.8 : 0.45, side: o.side ?? THREE.FrontSide, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.emissiveIntensity ?? 1 });
}
const metalM = (c, r = 0.28) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.92, roughness: r, clearcoat: 0.3, envMapIntensity: 1.3 });
const inkM = () => new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
const glow = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.3 });

// ---------- geometry ----------
// a surface of revolution with a per-row front opening: rows u0..u1 (u = height / body height), r(u, phi), gap(u)
// (radians of opening centred on the front, +z). Normals face out; uv: x around, y up.
function shellGeo(u0, u1, B, rf, gapf, rows = 44, cols = 72) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const u = u0 + (u1 - u0) * i / rows, gp = Math.min(TAU - 0.02, Math.max(0, gapf(u))), y = u * B;
    for (let j = 0; j <= cols; j++) { const phi = gp / 2 + (TAU - gp) * j / cols, r = rf(u, phi); pos.push(r * Math.sin(phi), y, r * Math.cos(phi)); uv.push(j / cols, i / rows); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // make sure the normals face outward (a mid-row, mid-column vertex)
  const k = Math.floor(rows / 2) * (cols + 1) + Math.floor(cols / 2), n = V().fromBufferAttribute(g.attributes.normal, k), p = V().fromBufferAttribute(g.attributes.position, k).setY(0);
  if (n.dot(p) < 0) { const ix = g.index.array; for (let q = 0; q < ix.length; q += 3) { const t = ix[q + 1]; ix[q + 1] = ix[q + 2]; ix[q + 2] = t; } g.index.needsUpdate = true; g.computeVertexNormals(); }
  return g;
}
function tube(pts, r, closed = false, seg = 10) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), Math.max(8, pts.length * 3), r, seg, closed); }
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.45));

// ---------- the styles: the reference card's 15 codes + the story roles ----------
// look: options for the head (hat, hatColor, hair, hairColor, mustache, beard, goatee, glasses, goggles, eyepatch, scar, mask)
// wear: { top:{kind, color, fabric, open, len, lapel, collar, pockets, buttons, belt, stripes, trim, sleeves}, under, pants, boots, gloves, extras... }
export const STYLES = {
  S01: { look: { hat: 'explorer', hatColor: 0x8a5a32, hair: 'short', hairColor: 0x3a2416, stubble: true }, wear: { under: 0xe9dcc0, top: { kind: 'jacket', color: 0xc9935a, fabric: 'canvas', open: 0.55, lapel: true, pockets: 4, buttons: 0 }, scarf: { color: 0xc23a2a, knot: true }, satchel: 0x7a4a26, belt: { color: 0x5a3a22, buckle: 0xc9a24a }, pants: { color: 0x7a5a3a, fabric: 'twill' }, boots: { color: 0x5a3820, tall: true } } },
  S02: { look: { hat: 'none', hair: 'messy', hairColor: 0x5a3a26, goggles: 'head' }, wear: { under: 0x8fb5d9, tie: 0x2f4f7f, top: { kind: 'coat', color: 0xf4f4f0, fabric: 'cotton', open: 0.5, len: 0.36, lapel: true, pockets: 2, penPocket: true }, pants: { color: 0x4a4e58, fabric: 'twill' }, boots: { color: 0x2a2a30 } } },
  S03: { look: { hat: 'fedora', hatColor: 0x6a4428, hatBand: 0x2a1c12, hair: 'short', hairColor: 0x2a1c14, scar: true }, wear: { under: 0x3a3a3e, tie: 0x9a2a26, top: { kind: 'coat', color: 0x8a5a34, fabric: 'twill', open: 0.42, len: 0.4, lapel: true, collar: 'stand', belt: { color: 0x6a4428, buckle: 0x9a8a6a }, buttons: 4, double: true }, pants: { color: 0x3a3430 }, boots: { color: 0x2a2018 }, prop: 'magnifier' } },
  S04: { look: { hat: 'none', hair: 'slick', hairColor: 0x2a2026 }, wear: { under: 0xf2f2ee, tie: 0xb0282a, vest: { color: 0x7a5236 }, top: { kind: 'jacket', color: 0x2c3448, fabric: 'pinstripe', open: 0.42, lapel: true, pockets: 2, buttons: 2, pocketSquare: 0xd9d9e0 }, pants: { color: 0x2c3448, fabric: 'pinstripe' }, boots: { color: 0x16121a, shine: true } } },
  S05: { look: { hat: 'hardhat', hatColor: 0xf2c418, hair: 'short', hairColor: 0x3a2618 }, wear: { under: 0x4a6fa5, top: { kind: 'vest', color: 0xf27a1a, fabric: 'canvas', open: 0.3, stripes: 0xdfe6ea, pockets: 2 }, pants: { color: 0x34507a, fabric: 'denim' }, belt: { color: 0x4a3020, buckle: 0xb8b8b8, tools: true }, boots: { color: 0x7a4a22, tall: true }, gloves: 0xb08048 } },
  S06: { look: { hat: 'helmet', hatColor: 0x56653a, goggles: 'helmet', hair: 'none' }, wear: { under: 0x56653a, top: { kind: 'jacket', color: 0x6f7a44, fabric: 'camo', open: 0, buttons: 0 }, armor: { color: 0x4f5a34, pouches: 4 }, pants: { color: 0x6f7a44, fabric: 'camo' }, boots: { color: 0x2a241c, tall: true }, gloves: 0x2a2a24, belt: { color: 0x3a3a2a, buckle: 0x6a6a5a } } },
  S07: { look: { hat: 'crown', hatColor: 0xf0c02e, hair: 'short', hairColor: 0x6a4a2a }, wear: { under: 0xb02a2a, top: { kind: 'tunic', color: 0x9a1e2a, fabric: 'silk', open: 0, len: 0.12, trim: 0xf0c02e, buttons: 3, buttonColor: 0xf0c02e }, cape: { color: 0xb3202c, trim: 0xf6f2ea, len: 0.95 }, belt: { color: 0x2a1c14, buckle: 0xf0c02e }, pants: { color: 0x2a2a36 }, boots: { color: 0x2a1c14, tall: true } } },
  S08: { look: { hat: 'fedora', hatColor: 0x1e1e24, hatBand: 0x7a1414, wide: true, hair: 'short', hairColor: 0x16121a, eyepatch: true, scar: true }, wear: { under: 0x2a2a30, top: { kind: 'coat', color: 0x1f2026, fabric: 'wool', open: 0.34, len: 0.62, lapel: true, collar: 'stand' }, scarf: { color: 0xb3221e, tail: 'front' }, belt: { color: 0x9a1a18, buckle: 0x9a9aa6 }, pants: { color: 0x1a1a20 }, boots: { color: 0x121016, tall: true }, gloves: 0x18161c } },
  S09: { look: { hat: 'none', hair: 'bald', hairColor: 0x8a8a8a, glasses: 'round', mustache: true }, wear: { under: 0xf2ece0, tie: 0x6a4a2a, vest: { color: 0x8a6a3a, fabric: 'knit' }, top: { kind: 'jacket', color: 0x7a5232, fabric: 'tweed', open: 0.5, lapel: true, pockets: 2, elbowPatch: 0x5a3a22 }, pants: { color: 0x6a5038, fabric: 'tweed' }, boots: { color: 0x3a2416 }, prop: 'book' } },
  S10: { look: { hat: 'aviator', hatColor: 0x7a4a26, goggles: 'head', hair: 'short', hairColor: 0x3a2416 }, wear: { under: 0xe9dcc0, top: { kind: 'jacket', color: 0x7a4a2a, fabric: 'leather', open: 0.38, lapel: 'fur', collar: 'fur', pockets: 2, zip: true }, scarf: { color: 0xc8322a, tail: 'fly' }, pants: { color: 0x6a5038, fabric: 'twill' }, boots: { color: 0x3a2416, tall: true } } },
  S11: { look: { hat: 'tricorn', hatColor: 0x1a1a20, skull: true, hair: 'long', hairColor: 0x3a2416, eyepatch: true, beard: false, stubble: true }, wear: { under: 0xf2ece0, top: { kind: 'coat', color: 0xa31e22, fabric: 'wool', open: 0.6, len: 0.4, lapel: true, trim: 0xd9a83a, buttons: 6, buttonColor: 0xd9a83a, double: true, cuffs: 0x1a1a20 }, sash: 0x2a2a30, belt: { color: 0x2a1c14, buckle: 0xd9a83a }, pants: { color: 0x2a2a30 }, boots: { color: 0x1a1410, tall: true } } },
  S12: { look: { hat: 'hood', hatColor: 0x1c1c22, mask: true, hair: 'none' }, wear: { under: 0x1c1c22, top: { kind: 'gi', color: 0x1c1c22, fabric: 'canvas', open: 0, len: 0.14, wrap: true }, sash: 0xb3202a, katana: true, pants: { color: 0x1c1c22, wraps: 0x2e2e34 }, boots: { color: 0x141418 }, gloves: 0x141418 } },
  S13: { look: { hat: 'cowboy', hatColor: 0x8a5a32, hair: 'short', hairColor: 0x3a2416, mustache: true }, wear: { under: 0xe0c89a, top: { kind: 'vest', color: 0x7a4a26, fabric: 'leather', open: 0.5, badge: true }, scarf: { color: 0xb3221e, knot: true }, belt: { color: 0x5a3a22, buckle: 0xd9b23a, holster: true, bullets: true }, pants: { color: 0x7a6a52, fabric: 'denim' }, boots: { color: 0x5a3820, tall: true, spurs: true } } },
  S14: { look: { hat: 'none', hair: 'bald', goatee: true, hairColor: 0x2a2026 }, wear: { under: 0xf0a020, top: { kind: 'robe', color: 0xf0a020, fabric: 'cotton', open: 0, len: 0.82, wrap: true }, beads: 0x6a3a1a, sash: 0xd97a10, pants: { color: 0xd98a18 }, boots: { color: 0x7a4a26, sandal: true } } },
  S15: { look: { hat: 'none', hair: 'spiky', hairColor: 0x1a2a3a, visor: 0x7fe6ff }, wear: { under: 0x1a222c, top: { kind: 'jacket', color: 0x1e2a36, fabric: 'silk', open: 0, glowLines: 0x4fe0ff, shoulder: true }, pants: { color: 0x1e2a36, fabric: 'silk', glow: 0x4fe0ff }, boots: { color: 0x10161c, tall: true, glow: 0x4fe0ff }, gloves: 0x10161c } },
  // story roles
  PRISONER: { look: { hat: 'none', hair: 'short', hairColor: 0x2a2026, stubble: true }, wear: { under: 0x9cbbe0, top: { kind: 'shirt', color: 0x9cbbe0, fabric: 'twill', open: 0.16, collar: 'shirt', buttons: 4, pockets: 2, patch: '1259' }, pants: { color: 0x2f4a78, fabric: 'denim', cuffs: true }, belt: { color: 0x2a2018, buckle: 0x9a9aa6 }, boots: { color: 0x1e1a1a } } },
  GUARD: { look: { hat: 'peaked', hatColor: 0x2c4068, hair: 'short', hairColor: 0x2a1c14 }, wear: { under: 0xd9dde6, tie: 0x141a2a, top: { kind: 'jacket', color: 0x34507e, fabric: 'wool', open: 0, buttons: 5, buttonColor: 0xd9a83a, pockets: 2, badge: true }, belt: { color: 0x141418, buckle: 0xd9a83a, holster: false }, pants: { color: 0x1f2a44, fabric: 'wool', stripe: 0x9aa6c0 }, boots: { color: 0x121016, shine: true } } },
  WARDEN: { look: { hat: 'none', hair: 'slick', hairColor: 0x6a6a70, mustache: true }, wear: { under: 0xf2f2ee, tie: 0x8a1e24, vest: { color: 0x56607a }, top: { kind: 'jacket', color: 0x6c7c98, fabric: 'pinstripe', open: 0.42, lapel: true, pockets: 2, buttons: 2, pocketSquare: 0xb3202a }, pants: { color: 0x6c7c98, fabric: 'pinstripe' }, boots: { color: 0x16121a, shine: true } } },
};
const TOP = { jacket: { u0: 0.05, sleeves: true }, coat: { u0: 0.05, sleeves: true }, shirt: { u0: 0.12, sleeves: true, tucked: true }, vest: { u0: 0.08, sleeves: false },
  tunic: { u0: 0.05, sleeves: true }, robe: { u0: 0.05, sleeves: true, wide: true }, gi: { u0: 0.05, sleeves: true, wide: true } };

// ---------- dress a BeanStick ----------
// B: torso height, tR(u): torso radius at u, body: the torso mesh (shells are its children, so they share its
// flattening), J: joints, k: scale, r: limb radius
export function dress(bean, W) {
  const { k, j: J } = bean, B = bean.bodyH, tR = bean.torsoR, body = bean.body, ink = inkM();
  const parts = (bean.wearParts = []);
  const add = (parent, geo, mat, p = V(), outline = 0) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.castShadow = true; m.receiveShadow = true; parent.add(m); parts.push(m); if (outline) { const h = new THREE.Mesh(geo, ink); h.scale.setScalar(outline); h.userData.noShadow = true; h.castShadow = false; m.add(h); } return m; };
  const tubeOutline = (m, s = 1.16) => { const h = new THREE.Mesh(m.geometry, ink); h.scale.set(s, 1.0, s); h.castShadow = false; h.userData.noShadow = true; m.add(h); return h; };
  const T = W.top ? { ...TOP[W.top.kind || 'jacket'], ...W.top } : null;
  const topM = T ? cloth(T.color, T.fabric || 'canvas', { rep: [6, 3] }) : null;
  const lining = T ? new THREE.MeshPhysicalMaterial({ color: new THREE.Color(T.lining ?? T.color).multiplyScalar(0.55), roughness: 0.75, side: THREE.BackSide, sheen: 0.3 }) : null;
  const surf = (u, phi, dr = 0) => { const r = shellR(u, phi) + dr; return V(r * Math.sin(phi), u * B, r * Math.cos(phi)); };
  const lenU = T?.len ? -T.len * k / B : (T?.u0 ?? 0.05);
  const uTop = 0.95;
  const ext = (u) => Math.max(0, 0.26 - u);                                    // below the waist the cloth hangs straight, flaring a little
  const flare = T?.kind === 'robe' ? 0.32 : T?.kind === 'coat' ? 0.2 : T?.kind === 'gi' ? 0.25 : 0.12;
  const thick = (T?.kind === 'coat' || T?.kind === 'robe') ? 0.014 * k : T?.kind === 'shirt' ? 0.004 * k : 0.009 * k;
  function shellR(u, phi) {
    const base = u < 0.26 ? tR(0.26) * (1 + flare * ext(u) * (B / k) * 0.9) : tR(Math.min(u, 0.985));
    return base * 1.05 + thick + (T?.kind === 'robe' || T?.kind === 'coat' ? 0.004 * k * Math.sin(phi * 9) * Math.min(1, ext(u) * 6) : 0);   // folds in the skirt
  }
  const open = T?.open ?? 0, uV = T?.vAt ?? (T?.kind === 'shirt' ? 0.78 : 0.52);
  const gapf = (u) => {
    if (T?.wrap) return u > 0.62 ? 0.06 + (u - 0.62) / (uTop - 0.62) * 1.0 : 0.0;   // a crossed wrap: V at the neck, closed below
    if (!open) return T?.kind === 'shirt' ? 0 : 0.0;
    const lowGap = (T?.kind === 'coat' && u < 0.3) ? open * 0.9 + 0.25 * Math.max(0, 0.3 - u) / 0.3 : open * 0.55;
    return u > uV ? lowGap + (u - uV) / (uTop - uV) * (T?.lapel ? 1.15 : 0.7) : lowGap;
  };
  if (T) {
    const g = shellGeo(lenU, uTop, B, shellR, gapf);
    const shell = add(body, g, topM); bean.topShell = shell;
    add(body, g, lining);                                                        // the inside of the garment
    const hull = new THREE.Mesh(g, ink); hull.scale.set(1.045, 1.006, 1.045); hull.position.y = -0.004 * k; hull.userData.noShadow = true; shell.add(hull);
    // thick rolled edges: the opening, the hem, the neckline
    const edgeM = cloth(new THREE.Color(T.trim ?? T.color).multiplyScalar(T.trim ? 1 : 0.82).getHex(), T.trim ? 'silk' : (T.fabric || 'canvas'));
    const er = (T.trim ? 0.013 : 0.007) * k;
    const gp = (u) => Math.min(TAU - 0.02, gapf(u));
    if (gp(lenU) > 0.01 || gp(uTop) > 0.01) for (const s of [-1, 1]) {
      const pts = []; for (let i = 0; i <= 24; i++) { const u = lenU + (uTop - lenU) * i / 24; pts.push(surf(u, s * gp(u) / 2, 0.002 * k)); }
      add(body, tube(pts, er), edgeM, V(), 0);
    }
    { const pts = []; const g0 = gp(lenU); for (let i = 0; i <= 48; i++) { const phi = g0 / 2 + (TAU - g0) * i / 48; pts.push(surf(lenU, phi, 0.001 * k)); } add(body, tube(pts, er * 1.15), edgeM); }
    { const g1 = gp(uTop); const pts = []; for (let i = 0; i <= 40; i++) { const phi = g1 / 2 + (TAU - g1) * i / 40; pts.push(surf(uTop, phi, 0)); } add(body, tube(pts, er), edgeM); }
    // lapels fold back along the opening above the V point
    if (T.lapel && (open || T.wrap)) {
      const lm = T.lapel === 'fur' ? cloth(0xefe4cf, 'fur', { rep: [2, 2] }) : cloth(new THREE.Color(T.color).multiplyScalar(0.9).getHex(), T.fabric || 'canvas');
      const lg = shellGeo(uV - 0.02, uTop, B, (u, phi) => shellR(u, phi) + 0.006 * k, (u) => gp(u), 16, 72);
      // keep only a band next to the opening: a narrow shell whose gap is the opening, cut by a second, wider gap
      const band = (s) => { const pts = [], uvs = [], idx = []; const rows = 16, cols = 6;
        for (let i = 0; i <= rows; i++) { const u = uV - 0.02 + (uTop - uV + 0.02) * i / rows, g0 = gp(u) / 2, w = 0.06 + 0.42 * Math.max(0, (u - uV) / (uTop - uV));
          for (let jj = 0; jj <= cols; jj++) { const phi = s * (g0 + w * jj / cols), r = shellR(u, phi) + 0.007 * k + 0.012 * k * (1 - jj / cols) * Math.max(0, (u - uV) / (uTop - uV)); pts.push(r * Math.sin(phi), u * B, r * Math.cos(phi)); uvs.push(jj / cols, i / rows); } }
        for (let i = 0; i < rows; i++) for (let jj = 0; jj < cols; jj++) { const a = i * (cols + 1) + jj, b = a + 1, c = a + cols + 1, d = c + 1; if (s > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gg.setIndex(idx); gg.computeVertexNormals(); return gg; };
      lg.dispose();
      for (const s of [-1, 1]) { const m = add(body, band(s), lm); m.material = lm.clone(); m.material.side = THREE.DoubleSide; const h = new THREE.Mesh(m.geometry, ink); h.scale.set(1.03, 1.0, 1.03); m.add(h); }
    }
    // collars
    if (T.collar === 'fur' || T.collar === 'stand' || T.collar === 'shirt') {
      const g1 = gp(uTop), cm = T.collar === 'fur' ? cloth(0xefe4cf, 'fur', { rep: [3, 1] }) : topM;
      const pts = []; for (let i = 0; i <= 40; i++) { const phi = g1 / 2 + 0.1 + (TAU - g1 - 0.2) * i / 40; pts.push(surf(uTop - 0.02, phi, 0.006 * k).add(V(0, T.collar === 'shirt' ? 0.01 * k : 0.03 * k, 0))); }
      const c = add(body, tube(pts, T.collar === 'fur' ? 0.03 * k : T.collar === 'stand' ? 0.022 * k : 0.012 * k, false, 12), cm); tubeOutline(c, 1.08);
      if (T.collar === 'shirt') for (const s of [-1, 1]) { const tip = add(body, rbox(0.06 * k, 0.05 * k, 0.008 * k, 0.004 * k), cm, surf(uTop - 0.06, s * (g1 / 2 + 0.25), 0.012 * k)); tip.rotation.set(-0.35, s * (g1 / 2 + 0.25), s * 0.5); }
    }
    // buttons, pockets, patches
    const nb = T.buttons ?? (open ? 0 : 3), btnM = T.buttonColor ? metalM(T.buttonColor, 0.3) : new THREE.MeshPhysicalMaterial({ color: new THREE.Color(T.color).multiplyScalar(0.55), roughness: 0.35, clearcoat: 0.8 });
    for (let i = 0; i < nb; i++) {
      const u = 0.24 + (Math.min(uV, 0.8) - 0.28) * (T.double ? Math.floor(i / 2) / Math.max(1, Math.ceil(nb / 2) - 1) : i / Math.max(1, nb - 1));
      const side = T.double ? (i % 2 ? -1 : 1) : 1, phi = open ? side * (gp(u) / 2 + 0.14) : (T.double ? side * 0.22 : 0);
      const b = add(body, new THREE.SphereGeometry(0.014 * k, 14, 10), btnM, surf(u, phi, 0.006 * k)); b.scale.set(1, 1, 0.5); b.rotation.y = phi;
    }
    if (T.zip) for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 10; i++) { const u = lenU + (uV - lenU) * i / 10; pts.push(surf(u, s * gp(u) / 2 + s * 0.03, 0.004 * k)); } add(body, tube(pts, 0.003 * k), metalM(0xb8b8c0)); }
    const pockets = T.pockets ?? 0;
    for (let i = 0; i < pockets; i++) {
      const s = i % 2 ? -1 : 1, low = i < 2, u = low ? (T.kind === 'coat' ? 0.08 : 0.24) : 0.62, phi = s * (low ? 0.78 : 0.55), p = surf(u, phi, 0.005 * k);
      const pk = add(body, rbox(0.1 * k, 0.09 * k, 0.012 * k, 0.006 * k), cloth(new THREE.Color(T.color).multiplyScalar(0.92).getHex(), T.fabric || 'canvas'), p); pk.rotation.y = phi; tubeOutline(pk, 1.0).scale.set(1.06, 1.08, 1.4);
      const fl = add(body, rbox(0.108 * k, 0.03 * k, 0.016 * k, 0.006 * k), cloth(new THREE.Color(T.color).multiplyScalar(0.8).getHex(), T.fabric || 'canvas'), p.clone().add(V(0, 0.045 * k, 0))); fl.rotation.y = phi;
    }
    if (T.penPocket) { const p = surf(0.66, 0.5, 0.012 * k); for (const dx of [-0.012, 0.012]) add(body, new THREE.CylinderGeometry(0.004 * k, 0.004 * k, 0.07 * k, 8), metalM(dx < 0 ? 0x2a4a9a : 0xb02020, 0.4), p.clone().add(V(dx * k, 0.04 * k, 0))); }
    if (T.pocketSquare) { const p = surf(0.68, -0.55, 0.012 * k); const sq = add(body, new THREE.ConeGeometry(0.02 * k, 0.03 * k, 4), cloth(T.pocketSquare, 'silk'), p.add(V(0, 0.05 * k, 0))); sq.rotation.y = -0.55; }
    if (T.badge || W.badge) { const p = surf(0.66, 0.5, 0.014 * k); const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 0.016 : 0.036) * k; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); }
      const b = add(body, new THREE.ExtrudeGeometry(st, { depth: 0.006 * k, bevelEnabled: true, bevelSize: 0.002 * k, bevelThickness: 0.002 * k, bevelSegments: 2 }), metalM(0xe8b93a, 0.25), p); b.rotation.y = 0.5; }
    if (T.patch) {   // a stencilled number patch on the chest
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#f4f1e8'; q.fillRect(0, 0, 256, 128); q.fillStyle = '#1e2430'; q.font = '900 92px Inter, Arial Black, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(String(T.patch), 128, 70);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
      const p = surf(0.6, 0.5, 0.008 * k), pm = add(body, rbox(0.12 * k, 0.06 * k, 0.006 * k, 0.003 * k), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 ? new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.85 })), p); pm.rotation.y = 0.5;
    }
    if (T.stripes) {   // reflective hi-vis bands
      const sm = new THREE.MeshPhysicalMaterial({ color: T.stripes, metalness: 0.55, roughness: 0.22, clearcoat: 1, envMapIntensity: 1.6, emissive: 0x2a2a2a });
      for (const u of [0.34, 0.56]) { const g2 = shellGeo(u - 0.035, u + 0.035, B, (uu, phi) => shellR(uu, phi) + 0.004 * k, gapf, 2, 64); add(body, g2, sm); }
      for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 10; i++) { const u = 0.56 + 0.38 * i / 10; pts.push(surf(u, s * (gp(u) / 2 + 0.35), 0.005 * k)); } add(body, tube(pts, 0.016 * k), sm); }
    }
    if (T.glowLines) {
      const gm = glow(T.glowLines);
      for (const u of [0.3, 0.55]) { const pts = []; for (let i = 0; i <= 48; i++) { const phi = i / 48 * TAU; pts.push(surf(u, phi, 0.003 * k)); } add(body, tube(pts, 0.005 * k, true), gm); }
      for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 12; i++) { const u = 0.1 + 0.8 * i / 12; pts.push(surf(u, s * 0.42, 0.003 * k)); } add(body, tube(pts, 0.005 * k), gm); }
    }
    if (T.shoulder) for (const s of [-1, 1]) { const sp = add(J['upperArm' + (s > 0 ? 'L' : 'R')], new THREE.SphereGeometry(0.075 * k, 24, 16, 0, TAU, 0, Math.PI * 0.5), cloth(T.color, 'leather'), V(0, 0.01 * k, 0), 1.06); sp.scale.set(1, 0.7, 1.05); }
  }
  // the waistcoat under an open jacket, the shirt collar + tie
  if (W.vest && T) {
    const vm = cloth(W.vest.color, W.vest.fabric || 'wool');
    const vr = (u, phi) => tR(Math.min(Math.max(u, 0.2), 0.985)) * 1.025 + 0.003 * k;
    add(body, shellGeo(0.18, 0.86, B, vr, (u) => (u > 0.6 ? 0.08 + (u - 0.6) * 2.2 : 0.06), 30, 64), vm);
    for (let i = 0; i < 4; i++) { const u = 0.26 + i * 0.09; const r = vr(u, 0) + 0.004 * k; add(body, new THREE.SphereGeometry(0.009 * k, 10, 8), metalM(0x9a8a6a), V(0.035 * k * 0.1, u * B, r)); }
  }
  if (W.tie) {
    const tm = cloth(W.tie, 'silk', { rep: [1, 1] });
    const sh = new THREE.Shape(); sh.moveTo(-0.018 * k, 0); sh.lineTo(0.018 * k, 0); sh.lineTo(0.032 * k, -0.26 * k); sh.lineTo(0, -0.3 * k); sh.lineTo(-0.032 * k, -0.26 * k); sh.closePath();
    const blade = add(body, new THREE.ExtrudeGeometry(sh, { depth: 0.006 * k, bevelEnabled: true, bevelSize: 0.003 * k, bevelThickness: 0.003 * k, bevelSegments: 2, curveSegments: 4 }), tm, V(0, 0.9 * B, tR(0.88) * 1.02), 0);
    blade.rotation.x = -0.12;
    const knot = add(body, new THREE.SphereGeometry(0.022 * k, 14, 10), tm, V(0, 0.92 * B, tR(0.92) * 1.04)); knot.scale.set(1.1, 0.9, 0.6);
  }
  // sleeves on the arm bones
  if (T?.sleeves !== false && (T?.sleeves || W.under)) {
    const sc = T?.sleeves ? T.color : W.under, sf = T?.sleeves ? (T.fabric || 'canvas') : 'canvas', sm = cloth(sc, sf, { rep: [2, 2] });
    const wide = T?.wide ? 1.35 : 1, rU = 0.044 * k, rF = 0.038 * k * wide;
    for (const s of ['L', 'R']) {
      const ua = J['upperArm' + s], fa = J['foreArm' + s], L1 = bean.len.ua, L2 = bean.len.fa;
      const cap = add(ua, new THREE.SphereGeometry(rU * 1.12, 24, 16), sm, V(0, 0.004 * k, 0)); cap.scale.set(1, 0.9, 1);
      const up = add(ua, new THREE.CylinderGeometry(rU, rU * 0.94, L1, 24, 1, true), sm, V(0, -L1 / 2, 0)); tubeOutline(up);
      add(fa, new THREE.SphereGeometry(rU * 0.95, 20, 14), sm);
      const fl = L2 * (T?.wide ? 0.86 : 0.8), lo = add(fa, new THREE.CylinderGeometry(rU * 0.9, rF, fl, 24, 1, true), sm, V(0, -fl / 2, 0)); tubeOutline(lo);
      const cm = T?.cuffs ? cloth(T.cuffs, 'wool') : T?.trim ? cloth(T.trim, 'silk') : cloth(new THREE.Color(sc).multiplyScalar(0.85).getHex(), sf);
      const cuff = add(fa, new THREE.TorusGeometry(rF * 0.98, (T?.cuffs || T?.trim ? 0.012 : 0.006) * k, 10, 28), cm, V(0, -fl, 0)); cuff.rotation.x = Math.PI / 2;
      if (T?.glowLines) { const r2 = add(fa, new THREE.TorusGeometry(rF * 1.01, 0.004 * k, 8, 24), glow(T.glowLines), V(0, -fl * 0.85, 0)); r2.rotation.x = Math.PI / 2; }
      if (T?.elbowPatch) { const ep = add(fa, new THREE.SphereGeometry(rU * 0.62, 16, 12), cloth(T.elbowPatch, 'leather'), V(0, -0.02 * k, -rU * 0.72)); ep.scale.set(1, 1.3, 0.35); }
    }
  }
  // trousers on the leg bones + a seat
  if (W.pants) {
    const P = W.pants, pm = cloth(P.color, P.fabric || 'twill', { rep: [2, 3] }), rT = 0.056 * k, rS = 0.048 * k;
    const seat = add(J.hips, new THREE.SphereGeometry(1, 32, 20), pm, V(0, -0.045 * k, -0.004 * k)); seat.scale.set(bean.bodyW * 0.98, 0.1 * k, bean.bodyW * 0.8);
    for (const s of ['L', 'R']) {
      const th = J['thigh' + s], sh = J['shin' + s], L1 = bean.len.th, L2 = bean.len.sh;
      add(th, new THREE.SphereGeometry(rT, 20, 14), pm);
      const t1 = add(th, new THREE.CylinderGeometry(rT, rT * 0.9, L1, 24, 1, true), pm, V(0, -L1 / 2, 0)); tubeOutline(t1);
      add(sh, new THREE.SphereGeometry(rT * 0.9, 20, 14), pm);
      const fl = L2 * (W.boots?.tall ? 0.62 : 0.86), t2 = add(sh, new THREE.CylinderGeometry(rT * 0.88, rS, fl, 24, 1, true), pm, V(0, -fl / 2, 0)); tubeOutline(t2);
      const hem = add(sh, new THREE.TorusGeometry(rS * 0.99, (P.cuffs ? 0.011 : 0.006) * k, 10, 26), cloth(new THREE.Color(P.color).multiplyScalar(P.cuffs ? 1.08 : 0.85).getHex(), P.fabric || 'twill'), V(0, -fl, 0)); hem.rotation.x = Math.PI / 2;
      if (P.stripe) for (const x of [rT * 0.99]) { const st = add(th, new THREE.BoxGeometry(0.008 * k, L1, 0.008 * k), cloth(P.stripe, 'silk'), V(s === 'L' ? x : -x, -L1 / 2, 0)); void st; }
      if (P.wraps) for (let i = 0; i < 5; i++) { const w = add(sh, new THREE.TorusGeometry(rS * 1.02, 0.007 * k, 8, 24), cloth(P.wraps, 'canvas'), V(0, -fl * (0.45 + i * 0.12), 0)); w.rotation.set(Math.PI / 2 + 0.25 * (i % 2 ? 1 : -1), 0, 0); }
      if (P.glow) { const g2 = add(sh, new THREE.TorusGeometry(rT * 0.92, 0.004 * k, 8, 24), glow(P.glow), V(0, -0.02 * k, 0)); g2.rotation.x = Math.PI / 2; }
    }
  }
  // boots (tall leather shafts over the shin, bigger glossy feet) and gloves
  if (W.boots) {
    const bt = W.boots, bm = new THREE.MeshPhysicalMaterial({ color: bt.color, roughness: bt.shine ? 0.22 : 0.45, clearcoat: bt.shine ? 1 : 0.5, clearcoatRoughness: 0.25, envMapIntensity: 1.0 });
    bean.M.shoe = bm; if (bean.shoeMeshes) for (const m of bean.shoeMeshes) { m.material = bm; m.scale.multiplyScalar(bt.sandal ? 0.9 : 1.22); }
    for (const s of ['L', 'R']) {
      const sh = J['shin' + s], L2 = bean.len.sh;
      if (bt.tall) { const shaft = add(sh, new THREE.CylinderGeometry(0.056 * k, 0.05 * k, L2 * 0.42, 24, 1, false), bm, V(0, -L2 * 0.78, 0)); tubeOutline(shaft, 1.1);
        const rim = add(sh, new THREE.TorusGeometry(0.057 * k, 0.008 * k, 8, 24), bm, V(0, -L2 * 0.57, 0)); rim.rotation.x = Math.PI / 2; }
      if (bt.glow) { const g2 = add(sh, new THREE.TorusGeometry(0.058 * k, 0.004 * k, 8, 24), glow(bt.glow), V(0, -L2 * 0.66, 0)); g2.rotation.x = Math.PI / 2; }
      if (bt.spurs) { const sp = add(J['foot' + s], new THREE.TorusGeometry(0.022 * k, 0.005 * k, 6, 12), metalM(0xc0c4cc), V(0, -0.05 * k, -0.06 * k)); sp.rotation.y = Math.PI / 2; }
    }
  }
  if (W.gloves) { const gm = cloth(W.gloves, 'leather', { rep: [1, 1] }); for (const s of ['L', 'R']) { const h = bean.handMeshes?.[s]; if (h) { h.material = gm; h.scale.setScalar(1.15); }
    const cf = add(J['foreArm' + s], new THREE.CylinderGeometry(0.036 * k, 0.04 * k, 0.05 * k, 16, 1, true), gm, V(0, -bean.len.fa * 0.95, 0)); void cf; } }
  // belts (over the top garment when it is belted)
  const belt = T?.belt || W.belt;
  if (belt) {
    const onTop = !!T?.belt, u = onTop ? 0.3 : 0.15, rf = (uu, phi) => (onTop ? shellR(uu, phi) : tR(Math.max(uu, 0.2)) * 1.03) + 0.006 * k;
    const bm = cloth(belt.color, 'leather', { rep: [4, 1] });
    add(body, shellGeo(u - 0.035, u + 0.035, B, rf, onTop ? (uu) => Math.min(TAU - 0.02, gapf(uu)) : () => 0, 2, 72), bm);
    const bk = add(body, rbox(0.075 * k, 0.06 * k, 0.014 * k, 0.006 * k), metalM(belt.buckle ?? 0xc9a24a, 0.22), V(0, u * B, rf(u, 0) + 0.006 * k)); void bk;
    if (belt.holster) { const h = add(body, rbox(0.06 * k, 0.17 * k, 0.07 * k, 0.015 * k), cloth(0x5a3a22, 'leather'), V(-rf(u, 0) * 0.95, u * B - 0.07 * k, 0.03 * k), 1.06); h.rotation.z = 0.12;
      const grip = add(body, rbox(0.035 * k, 0.09 * k, 0.03 * k, 0.01 * k), new THREE.MeshPhysicalMaterial({ color: 0xe8e4dc, roughness: 0.35, clearcoat: 0.5 }), V(-rf(u, 0) * 0.96, u * B + 0.04 * k, 0.04 * k)); grip.rotation.z = -0.35; bean.holster = grip; }
    if (belt.bullets) for (let i = 0; i < 9; i++) { const phi = -1.6 + i * 0.17; const p = V(rf(u, phi) * Math.sin(phi), u * B, rf(u, phi) * Math.cos(phi)); const c = add(body, new THREE.CylinderGeometry(0.006 * k, 0.006 * k, 0.04 * k, 8), metalM(0xd9b23a, 0.25), p.multiplyScalar(1.02)); void c; }
    if (belt.tools) { const p = V(rf(u, 1.3) * Math.sin(1.3), u * B - 0.05 * k, rf(u, 1.3) * Math.cos(1.3)); add(body, rbox(0.07 * k, 0.1 * k, 0.05 * k, 0.01 * k), cloth(0x8a5a2a, 'leather'), p, 1.06).rotation.y = 1.3;
      const hm = add(body, new THREE.CylinderGeometry(0.008 * k, 0.008 * k, 0.16 * k, 8), cloth(0x9a6a3a, 'canvas'), p.clone().add(V(0, 0.05 * k, 0.03 * k))); hm.rotation.z = 0.2; }
  }
  if (W.sash) { const u = 0.17, sm = cloth(W.sash, 'silk', { rep: [4, 1] }); add(body, shellGeo(u - 0.05, u + 0.05, B, (uu, phi) => (T ? shellR(uu, phi) : tR(0.26)) + 0.008 * k, () => 0, 3, 72), sm);
    const tail = add(body, rbox(0.05 * k, 0.16 * k, 0.012 * k, 0.006 * k), sm, V(0.06 * k, u * B - 0.09 * k, (T ? shellR(u, 0.3) : tR(0.26)) + 0.01 * k)); tail.rotation.set(0.1, 0.3, 0.15); }
  // scarf: a soft roll around the neck and a tail (front, knotted, or flying back in the wind)
  if (W.scarf) {
    const sc = cloth(W.scarf.color, 'knit', { rep: [3, 1] }), y = 0.965 * B, r = tR(0.93) * 0.92;
    const ring = add(body, new THREE.TorusGeometry(r, 0.032 * k, 14, 40), sc, V(0, y, 0)); ring.rotation.x = Math.PI / 2; ring.scale.set(1, 1, 1); tubeOutline(ring, 1.0).scale.set(1.04, 1.04, 1.25);
    if (W.scarf.knot) { const kn = add(body, new THREE.SphereGeometry(0.03 * k, 14, 10), sc, V(0.02 * k, y - 0.02 * k, r + 0.02 * k)); kn.scale.set(1, 0.8, 0.7);
      for (const s of [-1, 1]) { const t2 = add(body, new THREE.ConeGeometry(0.035 * k, 0.09 * k, 3), sc, V(0.02 * k + s * 0.02 * k, y - 0.07 * k, r + 0.025 * k)); t2.rotation.set(0.15, 0, Math.PI + s * 0.35); } }
    if (W.scarf.tail === 'front') { const pts = [V(0.04 * k, y, r), V(0.06 * k, y - 0.15 * k, r + 0.03 * k), V(0.05 * k, y - 0.34 * k, tR(0.5) * 1.08 + 0.02 * k)]; add(body, tube(pts, 0.026 * k, false, 10), sc); }
    if (W.scarf.tail === 'fly') { bean.scarfTail = add(body, tube([V(-0.03 * k, y, -r), V(-0.08 * k, y + 0.02 * k, -r - 0.15 * k), V(-0.12 * k, y - 0.04 * k, -r - 0.32 * k), V(-0.1 * k, y + 0.02 * k, -r - 0.46 * k)], 0.024 * k, false, 10), sc); }
  }
  // a cape hanging from the shoulders, with fur trim
  if (W.cape) {
    const C = W.cape, cm = cloth(C.color, 'silk', { rep: [5, 4] }), lenU2 = -(C.len ?? 0.9) * k / B;
    const cr = (u, phi) => (u < 0.26 ? tR(0.26) * (1.15 + 0.5 * (0.26 - u) * B / k) : tR(Math.min(u, 0.97)) * 1.16) + 0.02 * k + 0.008 * k * Math.sin(phi * 11) * Math.max(0, 0.3 - u);
    const cg = shellGeo(lenU2, 0.97, B, cr, () => TAU - 3.0, 40, 48);
    const cp = add(body, cg, cm); const lin = add(body, cg, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(C.color).multiplyScalar(0.5), roughness: 0.5, side: THREE.BackSide, sheen: 0.5 }));
    void lin; const hh = new THREE.Mesh(cg, ink); hh.scale.set(1.03, 1.0, 1.03); cp.add(hh);
    if (C.trim) { const fm = cloth(C.trim, 'fur', { rep: [6, 1] }); for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 20; i++) { const u = lenU2 + (0.97 - lenU2) * i / 20; const phi = s * 1.5; const r = cr(u, phi); pts.push(V(r * Math.sin(phi), u * B, r * Math.cos(phi))); } add(body, tube(pts, 0.024 * k, false, 10), fm); }
      const pts = []; for (let i = 0; i <= 30; i++) { const phi = 1.5 + (TAU - 3.0) * i / 30; const r = cr(lenU2, phi); pts.push(V(r * Math.sin(phi), lenU2 * B, r * Math.cos(phi))); } add(body, tube(pts, 0.026 * k, false, 10), fm);
      const col = add(body, new THREE.TorusGeometry(tR(0.93) * 1.15, 0.045 * k, 14, 40), fm, V(0, 0.95 * B, 0)); col.rotation.x = Math.PI / 2;
      for (let i = 0; i < 14; i++) { const phi = i / 14 * TAU; const r = tR(0.93) * 1.15 + 0.03 * k; add(body, new THREE.SphereGeometry(0.008 * k, 6, 4), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), V(r * Math.sin(phi), 0.95 * B + 0.02 * k, r * Math.cos(phi))); } }
  }
  // armour / tactical vest with pouches
  if (W.armor) {
    const am = cloth(W.armor.color, 'canvas', { rep: [4, 2] }), ar = (u, phi) => (T ? shellR(u, phi) : tR(u)) + 0.022 * k;
    const ag = shellGeo(0.3, 0.88, B, ar, () => 0, 24, 64); const a = add(body, ag, am); const h = new THREE.Mesh(ag, ink); h.scale.set(1.04, 1.01, 1.04); a.add(h);
    for (let i = 0; i < (W.armor.pouches ?? 3); i++) { const phi = -0.55 + i * 0.37, u = 0.38; const p = V(ar(u, phi) * Math.sin(phi), u * B, ar(u, phi) * Math.cos(phi)); const pu = add(body, rbox(0.075 * k, 0.1 * k, 0.04 * k, 0.012 * k), am, p, 1.06); pu.rotation.y = phi; }
    for (const s of [-1, 1]) { const st = add(body, rbox(0.05 * k, 0.03 * k, 0.17 * k, 0.01 * k), am, V(s * tR(0.92) * 0.62, 0.93 * B, 0)); void st; }
  }
  if (W.satchel) {   // a strap across the chest and a bag on the hip
    const sm = cloth(W.satchel, 'leather', { rep: [3, 1] }), R0 = tR(0.55) * 1.2 + (T ? 0.02 * k : 0);
    const st = add(body, new THREE.TorusGeometry(R0, 0.009 * k, 8, 48), sm, V(0, 0.55 * B, 0)); st.rotation.set(Math.PI / 2, 0.75, 0); st.scale.set(1, 1.3, 1);
    add(body, rbox(0.16 * k, 0.12 * k, 0.06 * k, 0.02 * k), sm, V(-tR(0.2) * 1.15, 0.06 * B, 0.05 * k), 1.06);
  }
  if (W.beads) { const bm = new THREE.MeshPhysicalMaterial({ color: W.beads, roughness: 0.35, clearcoat: 0.6 }); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, r = tR(0.85) * 0.9; add(body, new THREE.SphereGeometry(0.014 * k, 10, 8), bm, V(Math.sin(a) * r * 0.85, 0.88 * B - Math.max(0, Math.cos(a)) * 0.2 * B, Math.cos(a) * r + 0.02 * k)); } }
  if (W.katana) { const g2 = new THREE.Group(); g2.position.set(0.02 * k, 0.6 * B, -tR(0.6) * 1.15 - 0.02 * k); g2.rotation.z = 0.75; body.add(g2);
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * k, 0.016 * k, 0.62 * k, 12), new THREE.MeshPhysicalMaterial({ color: 0x1a1a1a, roughness: 0.25, clearcoat: 1 })); g2.add(sc);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.014 * k, 0.014 * k, 0.2 * k, 10), cloth(0x8a1a1a, 'silk')); hilt.position.y = 0.41 * k; g2.add(hilt);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * k, 0.035 * k, 0.008 * k, 16), metalM(0xb89a4a)); tsuba.position.y = 0.31 * k; g2.add(tsuba); }
  return parts;
}
