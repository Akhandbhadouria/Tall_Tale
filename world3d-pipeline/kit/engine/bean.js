// BeanStick: the channel's stick-figure cast, rebuilt from the reference frames.
//   big white round head with a thick dark outline and a drawn face (half-lidded oval eyes, bold brows,
//   open mouth with teeth + tongue, mustache / goatee, sweat drops), a coloured bean-shaped body with
//   clothing painted on (collar, buttons, plaid, vest, suspenders, belt + buckle), thin dark stick limbs,
//   small boots, and hats (beanie, cowboy, miner helmet with lamp, top hat, cap) or hair.
// Same skeleton / IK / acting API as Character, so every action in story.js drives it unchanged.
import * as THREE from 'three';
import { Character } from './character.js';
import { clamp, lerp } from './noise.js';
import { STYLES, dress, cloth } from './wear.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const INK = 0x1c1c34, INKS = '#1c1c34';
const css = (c) => '#' + new THREE.Color(c).getHexString();
const shade = (c, f) => '#' + new THREE.Color(c).multiplyScalar(f).getHexString();
let GRAD = null;
function toonGrad() {
  if (GRAD) return GRAD;
  const d = new Uint8Array([178, 178, 178, 255, 232, 232, 232, 255, 255, 255, 255, 255]);
  GRAD = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true; return GRAD;
}
// Natural light on the cast: physically lit materials (the sun side brightens, the shade side falls off softly,
// highlights and the sky reflect on the surface), with a faint warm self-light so whites never go grey.
const toon = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.62, metalness: 0, sheen: 0.2, sheenRoughness: 0.6, sheenColor: 0x8a8070, envMapIntensity: 0.55, ...o });
const fabric = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xe8e8e8, roughness: 0.82, sheen: 0.3, sheenRoughness: 0.55, sheenColor: 0x9a8c7a, envMapIntensity: 0.45, ...o });
const skinMat = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xf6efdf, roughness: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.4, sheen: 0.25, sheenRoughness: 0.5,
  sheenColor: 0x9c8878, emissive: 0xfff1e4, emissiveIntensity: 0.02, envMapIntensity: 0.4, ...o });
// lighter, clearly visible clothes: every cloth colour is lifted toward white and kept saturated
export function lightCloth(c, amt = 0.24) { const x = new THREE.Color(c), h = {}; x.getHSL(h); return x.setHSL(h.h, Math.min(1, h.s * 1.08), Math.min(0.78, h.l + (1 - h.l) * amt)).getHex(); }
// Not perfectly round: every head and body gets its own shape (named preset or numbers), from the reference frames
export const HEADS = {
  egg: { sx: 0.95, sy: 1.1, sz: 0.97, egg: 0.09, jaw: 0.0 },
  jowly: { sx: 1.07, sy: 0.97, sz: 1.0, egg: -0.11, jaw: 0.1 },
  tall: { sx: 0.92, sy: 1.12, sz: 0.95, egg: 0.03, jaw: 0.02 },
  wide: { sx: 1.1, sy: 0.94, sz: 1.0, egg: -0.04, jaw: 0.04 },
  bean: { sx: 0.98, sy: 1.05, sz: 0.96, egg: -0.07, jaw: 0.06, lean: 0.06 },
  round: { sx: 1.02, sy: 1.0, sz: 0.98, egg: 0.02, jaw: 0.02 },
};
export const BODIES = { bean: { w: 1, top: 0.84, bot: 1.0, mid: 0, h: 1 }, pear: { w: 1.02, top: 0.74, bot: 1.14, mid: 0, h: 0.97 }, barrel: { w: 1.0, top: 0.9, bot: 0.96, mid: 0.13, h: 1 },
  slim: { w: 0.88, top: 0.86, bot: 0.94, mid: 0, h: 1.07 }, broad: { w: 1.12, top: 0.98, bot: 0.92, mid: 0.04, h: 0.97 } };
const hashStr = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
function headDeform(geo, P, R, off = V()) {   // positions are in face space (head centre at the origin) after `off`
  const a = geo.attributes.position, v = V();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i).add(off);
    const ny = clamp(v.y / R, -1.2, 1.2), n = v.clone().normalize();
    let sxz = 1 + P.egg * ny;
    if (ny < 0) sxz *= 1 + P.jaw * ny * ny;
    const lump = 1 + 0.018 * Math.sin(3.1 * n.x + 1.7 * n.y + P.seed) * Math.sin(2.3 * n.y - 1.3 * n.z + P.seed * 0.7);
    v.x *= P.sx * sxz * lump; v.z *= P.sz * sxz * lump * (v.z < 0 ? 0.96 : 1); v.y *= P.sy * lump;
    v.z += (P.lean || 0) * R * Math.max(0, -ny);   // a slightly forward chin on some heads
    v.sub(off); a.setXYZ(i, v.x, v.y, v.z);
  }
  a.needsUpdate = true; geo.computeVertexNormals(); return geo;
}

// outfits: {type: shirt|plaid|vest|sweater|overalls|dress, color, color2, belt, buckle, suspenders, buttons, collar, holster}
const OUTFIT = { type: 'shirt', color: 0x3fa7a0, color2: 0x8a5a32, belt: true, buttons: true, collar: true };

export class BeanStick extends Character {
  constructor(opt = {}) {
    // a style code from the wardrobe card (S01..S15, PRISONER, GUARD, WARDEN) fills in the look and the 3D garments;
    // anything the cast entry sets itself wins (outfit colours: wear.top.color etc.)
    const st = STYLES[String(opt.style || '').toUpperCase()];
    const merge = (a, b) => { const o = { ...a }; for (const [k2, v] of Object.entries(b || {})) o[k2] = v && typeof v === 'object' && !Array.isArray(v) && a?.[k2] && typeof a[k2] === 'object' ? { ...a[k2], ...v } : v; return o; };
    if (st) opt = { ...st.look, ...opt, wear: merge(st.wear, opt.wear) };
    super({ ...opt, height: (opt.height ?? 1.8) * 0.9 });   // visual height H: head top = 2.0 k, k = H / 2
    this.faceKey = ''; this.root.traverse((m) => { if (m.isMesh && m.userData.noShadow) m.castShadow = false; });
  }
  mats() {
    return {
      ink: new THREE.MeshBasicMaterial({ color: INK }),
      line: new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }),
      head: skinMat(),   // paper-white heads, lit by the sun: bright on the sun side, soft shade, a sheen and a highlight
      skin: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    };
  }
  limb(parent, a, b, r) {
    const d = V().subVectors(b, a), L = d.length(); if (L < 1e-4) return null;
    const m = this.add(parent, new THREE.CapsuleGeometry(r, L, 6, 16), this.M.ink, V().addVectors(a, b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m;
  }
  hull(mesh, s = 1.06) {   // thick cartoon outline: an inverted, slightly bigger copy
    const h = new THREE.Mesh(mesh.geometry, this.M.line); h.scale.setScalar(s); h.userData.noShadow = true; mesh.add(h); return h;
  }
  buildMeshes() {
    const J = this.j, k = this.k, o = this.o, M = this.M = this.mats();
    const fit0 = { ...OUTFIT, ...(o.outfit || {}), color: o.outfit?.color ?? o.shirt ?? OUTFIT.color };
    const L = o.outfit?.light ?? 0.24;
    const fit = this.fit = { ...fit0, color: lightCloth(fit0.color, L), color2: fit0.color2 != null ? lightCloth(fit0.color2, L * 0.6) : undefined };
    const key = hashStr(o.name ?? o.seed ?? 'x');
    const hs = typeof o.head === 'object' ? o.head : HEADS[o.head] || Object.values(HEADS)[key % Object.keys(HEADS).length];
    this.headP = { sx: 1, sy: 1, sz: 1, egg: 0, jaw: 0, lean: 0, ...hs, seed: (key % 97) / 9 };
    this.bodyP = { ...BODIES.bean, ...(typeof o.body === 'object' ? o.body : BODIES[o.body] || Object.values(BODIES)[(key >> 4) % Object.keys(BODIES).length]) };
    const r = 0.017 * k * (0.8 + 0.2 * o.bulk);
    const O = V();
    // limbs (thin dark sticks), hands = small round nubs, boots
    for (const s of ['L', 'R']) {
      this.limb(J['upperArm' + s], O, J['foreArm' + s].position, r);
      this.limb(J['foreArm' + s], O, J['hand' + s].position, r);
      this.add(J['foreArm' + s], new THREE.SphereGeometry(r * 1.02, 10, 8), M.ink);
      (this.handMeshes ||= {})[s] = this.add(J['hand' + s], new THREE.SphereGeometry(r * 2.2, 20, 16), M.ink, V(0, -0.01 * k, 0));
      this.limb(J.hips, V(J['thigh' + s].position.x, -0.02 * k, 0), J['thigh' + s].position, r);
      this.limb(J['thigh' + s], O, J['shin' + s].position, r * 1.05);
      this.add(J['shin' + s], new THREE.SphereGeometry(r * 1.07, 10, 8), M.ink);
      this.limb(J['shin' + s], O, J['foot' + s].position, r * 1.05);
      const shoeM = this.M.shoe || (this.M.shoe = new THREE.MeshPhysicalMaterial({ color: 0x241f2b, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.8 }));
      const heel = new THREE.SphereGeometry(1, 24, 16); heel.scale(0.036 * k, 0.026 * k, 0.05 * k);
      (this.shoeMeshes ||= []).push(this.add(J['foot' + s], heel, shoeM, V(0, -0.052 * k, 0.0)));
      const toe = new THREE.SphereGeometry(1, 24, 16); toe.scale(0.04 * k, 0.03 * k, 0.05 * k);
      this.shoeMeshes.push(this.add(J['foot' + s], toe, shoeM, V(0, -0.05 * k, 0.05 * k)));
      const sole = new THREE.CylinderGeometry(1, 1, 1, 24); sole.scale(0.041 * k, 0.008 * k, 0.085 * k);
      this.add(J['foot' + s], sole, new THREE.MeshStandardMaterial({ color: 0x14111a, roughness: 0.9 }), V(0, -0.074 * k, 0.03 * k));
      if (o.spurs) { const sp = this.add(J['foot' + s], new THREE.TorusGeometry(0.02 * k, 0.005 * k, 6, 10), new THREE.MeshStandardMaterial({ color: 0xc0c4cc, metalness: 0.8, roughness: 0.3 }), V(0, -0.05 * k, -0.05 * k)); sp.rotation.y = Math.PI / 2; }
      J['hand' + s].userData = {};
    }
    // bean body: lathe profile, clothing painted on a canvas wrapped around it (front = u 0.5)
    const BP = this.bodyP, B = this.bodyH = 0.62 * k * BP.h, bw = 0.205 * k * (0.85 + 0.25 * o.bulk) * BP.w, belly = 1 + 0.15 * (o.belly ?? 0);
    const prof = [];
    for (let i = 0; i <= 48; i++) {   // reference torso: a soft rounded box (flat sides, round hem, square rounded shoulders)
      const u = i / 48, y = u * B;
      const hem = Math.pow(Math.sin(Math.PI * Math.min(1, u * 4.2) / 2), 0.7);
      const sh = u > 0.74 ? Math.pow(Math.max(0, 1 - Math.pow((u - 0.74) / 0.26, 3.2)), 1 / 3.2) : 1;
      const round = hem * sh;
      const taper = lerp(BP.bot * belly, BP.top, u) * (1 + BP.mid * Math.sin(Math.PI * clamp(u / 0.8)));
      prof.push(new THREE.Vector2(Math.max(0.001, bw * round * taper), y));
    }
    const bodyGeo = new THREE.LatheGeometry(prof, 72, Math.PI, Math.PI * 2);
    this.torsoR = (u) => { const f = clamp(u, 0, 1) * 48, i = Math.min(47, Math.floor(f)); return lerp(prof[i].x, prof[i + 1].x, f - i); };
    this.bodyW = bw;
    if (o.wear) {   // 3D wardrobe: the torso is only the shirt underneath; every garment is its own layer (wear.js)
      Object.assign(fit, { type: 'shirt', color: lightCloth(o.wear.under ?? o.wear.top?.color ?? 0xdddddd, 0.06), collar: false, belt: false, buttons: false, pocket: false, suspenders: false, bandana: false, badge: false, holster: false });
    }
    this.bodyTex = this.paintBody(fit);
    const body = this.body = this.add(J.spine, bodyGeo, o.wear ? cloth(o.wear.under ?? 0xdddddd, 'canvas', { rep: [5, 2] }) : fabric({ map: this.bodyTex }), V(0, -0.2 * k, 0));
    body.scale.set(1, 1, 0.8 + 0.12 * ((this.headP.seed * 7) % 1));
    const bh = this.hull(body, 1.0); bh.scale.set(1.07, 1.025, 1.08); bh.position.y = -0.008 * k;
    if (fit.holster) {   // gun belt holster on the right hip
      const hm = toon(0x5a3a22);
      const hol = this.add(J.hips, new THREE.BoxGeometry(0.05 * k, 0.2 * k, 0.07 * k), hm, V(-0.19 * k, -0.09 * k, 0.02 * k)); hol.rotation.z = 0.12; this.hull(hol, 1.12);
      const grip = this.add(J.hips, new THREE.BoxGeometry(0.035 * k, 0.09 * k, 0.03 * k), toon(0xe8e4dc), V(-0.2 * k, 0.04 * k, 0.03 * k)); grip.rotation.z = -0.35; this.hull(grip, 1.15);
      this.holster = grip;
    }
    if (fit.backpack) {   // reference: a rounded canvas backpack with straps and a flap
      const pc = lightCloth(typeof fit.backpack === 'number' || typeof fit.backpack === 'string' ? fit.backpack : 0xc9a03a, 0.1), pm = toon(pc, { roughness: 0.8 });
      const bag = new THREE.SphereGeometry(1, 32, 24); bag.scale(bw * 0.82, B * 0.36, bw * 0.42);
      const pk = this.add(J.spine, bag, pm, V(0, -0.2 * k + B * 0.55, -bw * 0.95)); this.hull(pk, 1.06);
      const flap = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5); flap.scale(bw * 0.74, B * 0.14, bw * 0.4);
      this.add(J.spine, flap, toon(shade(pc, 0.82)), V(0, -0.2 * k + B * 0.72, -bw * 1.02));
      for (const sx of [-1, 1]) { const st = this.add(J.spine, new THREE.TorusGeometry(bw * 0.62, 0.008 * k, 8, 32, Math.PI), toon(0x6b4a2e), V(sx * bw * 0.45, -0.2 * k + B * 0.62, -bw * 0.12)); st.rotation.set(0, Math.PI / 2, Math.PI / 2); st.scale.set(1, 1.3, 1); }
    }
    if (o.wear) { body.updateMatrixWorld(true); dress(this, o.wear); }
    if (o.wear?.prop) this.styleProp = o.wear.prop;
    this.buildHead(J.head);
  }
  paintBody(f) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    const W = 1024, H = 512, front = W / 2, base = css(f.color), dark = shade(f.color, 0.72);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    // (canvas y: 0 = top of the bean)
    if (f.type === 'plaid') {
      g.globalAlpha = 0.35; g.fillStyle = shade(f.color, 0.45);
      for (let x = 0; x < W; x += 64) g.fillRect(x, 0, 22, H);
      for (let y = 0; y < H; y += 64) g.fillRect(0, y, W, 22);
      g.globalAlpha = 0.5; g.fillStyle = '#f4e7c8'; for (let x = 30; x < W; x += 64) g.fillRect(x, 0, 4, H); for (let y = 30; y < H; y += 64) g.fillRect(0, y, W, 4);
      g.globalAlpha = 1;
    }
    if (f.type === 'sweater') { g.strokeStyle = dark; g.lineWidth = 4; for (let y = 60; y < H; y += 26) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
    if (f.type === 'vest' || f.type === 'jacket') {   // open vest panels either side of a shirt strip
      const vc = css(f.color2 ?? 0x8a5a32), half = 70;
      g.fillStyle = vc; g.fillRect(0, 0, front - half, H); g.fillRect(front + half, 0, W - front - half, H);
      g.strokeStyle = shade(f.color2 ?? 0x8a5a32, 0.55); g.lineWidth = 10; g.beginPath(); g.moveTo(front - half, 0); g.lineTo(front - half, H); g.moveTo(front + half, 0); g.lineTo(front + half, H); g.stroke();
      g.setLineDash([16, 12]); g.lineWidth = 4; g.strokeStyle = '#f3e6cc'; g.beginPath(); g.moveTo(front - half - 18, 40); g.lineTo(front - half - 18, H); g.moveTo(front + half + 18, 40); g.lineTo(front + half + 18, H); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#f1c232'; for (const y of [260, 350]) { g.beginPath(); g.arc(front + half + 40, y, 13, 0, 7); g.fill(); g.strokeStyle = INKS; g.lineWidth = 3; g.stroke(); }
    }
    if (f.type === 'overalls') { g.fillStyle = css(f.color2 ?? 0x3d5a8a); g.fillRect(front - 120, 220, 240, H); g.fillRect(0, 330, W, H); }
    if (f.suspenders) { g.fillStyle = css(f.suspColor ?? 0xd9a441); g.fillRect(front - 95, 0, 34, H); g.fillRect(front + 61, 0, 34, H); g.fillStyle = '#6b4a1e'; for (const x of [front - 78, front + 78]) { g.beginPath(); g.arc(x, 395, 12, 0, 7); g.fill(); } }
    if (f.collar !== false) {   // V-neck collar with two flaps
      g.fillStyle = shade(f.color, 1.15); g.strokeStyle = INKS; g.lineWidth = 6;
      g.beginPath(); g.moveTo(front - 70, 0); g.lineTo(front, 70); g.lineTo(front + 70, 0); g.closePath(); g.fillStyle = dark; g.fill(); g.stroke();
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(front, 70); g.lineTo(front + s * 70, 0); g.lineTo(front + s * 95, 28); g.closePath(); g.fillStyle = shade(f.color, 1.2); g.fill(); g.stroke(); }
      if (f.tie) { g.fillStyle = css(f.tie); g.beginPath(); g.moveTo(front - 16, 70); g.lineTo(front + 16, 70); g.lineTo(front + 22, 260); g.lineTo(front, 290); g.lineTo(front - 22, 260); g.closePath(); g.fill(); g.stroke(); }
    }
    if (f.buttons && f.type !== 'vest' && !f.tie) { g.fillStyle = '#f5efe2'; for (const y of [130, 200, 270]) { g.beginPath(); g.arc(front, y, 9, 0, 7); g.fill(); g.strokeStyle = INKS; g.lineWidth = 3; g.stroke(); } }
    if (f.bandana) { g.fillStyle = css(f.bandana); g.beginPath(); g.moveTo(front - 120, 0); g.quadraticCurveTo(front, 120, front + 120, 0); g.fill(); g.strokeStyle = INKS; g.lineWidth = 5; g.stroke(); }
    if (f.pocket !== false && (f.type === 'shirt' || f.type === 'plaid')) { g.strokeStyle = shade(f.color, 0.6); g.lineWidth = 5; g.beginPath(); g.roundRect(front - 175, 150, 70, 64, 8); g.stroke(); g.beginPath(); g.moveTo(front - 175, 172); g.lineTo(front - 105, 172); g.stroke(); }
    if (f.badge) {   // a gold sheriff star on the left chest
      const bx = front - 140, by = 190; g.fillStyle = '#f1c232'; g.strokeStyle = INKS; g.lineWidth = 4; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 16 : 38; g.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff8'; g.beginPath(); g.arc(bx - 8, by - 8, 6, 0, 7); g.fill();
    }
    if (f.belt) {
      g.fillStyle = css(f.beltColor ?? 0x4a3020); g.fillRect(0, 410, W, 46); g.fillStyle = '#2b1c12'; g.fillRect(0, 410, W, 6); g.fillRect(0, 450, W, 6);
      g.fillStyle = f.buckle === 'silver' ? '#d9dde3' : '#e6b23a'; g.beginPath(); g.ellipse(front, 433, 40, 30, 0, 0, 7); g.fill(); g.strokeStyle = INKS; g.lineWidth = 5; g.stroke();
      g.fillStyle = '#fff6'; g.beginPath(); g.ellipse(front - 8, 425, 14, 8, 0, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  buildHead(H) {
    const k = this.k, M = this.M, o = this.o;
    const R = this.headR = 0.27 * k;
    const face = this.face = new THREE.Group(); face.position.set(0, 0.16 * k, 0.01 * k); H.add(face);
    const HP = this.headP;
    const skull = this.add(face, headDeform(new THREE.SphereGeometry(R, 48, 36), HP, R), M.head);
    const out = this.hull(skull, 1.065); skull.userData.toonLo = 0.84;
    // the drawn face: a canvas on a front cap of the sphere (lat-long mapped: ±63° wide, 27°..153° tall)
    const c = this.fc = document.createElement('canvas'); c.width = c.height = 512; this.fg = c.getContext('2d');
    this.faceTex = new THREE.CanvasTexture(c); this.faceTex.colorSpace = THREE.SRGBColorSpace; this.faceTex.anisotropy = 4;
    this.PHI = 2.2; this.THE = [0.47, 2.67];
    const capG = headDeform(new THREE.SphereGeometry(R * 1.004, 48, 36, Math.PI / 2 - this.PHI / 2, this.PHI, this.THE[0], this.THE[1] - this.THE[0]), HP, R);
    const cap = this.add(face, capG, skinMat({ color: 0xffffff, map: this.faceTex, transparent: true, emissive: 0xffffff, emissiveMap: this.faceTex, emissiveIntensity: 0.07, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    cap.userData.noShadow = true; cap.userData.toonLo = 0.84; cap.rotation.y = Math.PI / 2 * 0; this.faceCap = cap;
    // headwear
    const hat = o.hat ?? 'none', hc = o.hatColor ?? 0xd9a52e;
    const HGs = new THREE.Group(); HGs.position.y = R * (HP.sy * (1 + HP.egg) - 1) * 0.85; HGs.scale.set(HP.sx * (1 + HP.egg * 0.6), 1, HP.sz * (1 + HP.egg * 0.6)); face.add(HGs);
    const HG = this.hatG = new THREE.Group(); HGs.add(HG);
    const outl = (m, s = 1.07) => this.hull(m, s);
    const onTop = (y) => V(0, R * y, 0);
    if (hat === 'beanie') {
      const tex = (() => { const cc = document.createElement('canvas'); cc.width = 256; cc.height = 64; const q = cc.getContext('2d'); q.fillStyle = css(hc); q.fillRect(0, 0, 256, 64); q.fillStyle = shade(hc, 0.78); for (let x = 0; x < 256; x += 10) q.fillRect(x, 0, 4, 64); const t = new THREE.CanvasTexture(cc); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3; return t; })();
      const top = this.add(HG, new THREE.SphereGeometry(R * 1.06, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), toon(0xffffff, { map: tex }), onTop(0.04)); outl(top, 1.04);
      const band = this.add(HG, new THREE.CylinderGeometry(R * 1.02, R * 1.06, R * 0.28, 32, 1, true), toon(hc, { side: THREE.DoubleSide, map: tex }), onTop(0.36)); outl(band, 1.05);
      this.hairFringe = true;
    } else if (hat === 'cowboy') {
      const crown = new THREE.LatheGeometry([new THREE.Vector2(R * 0.72, 0), new THREE.Vector2(R * 0.66, R * 0.5), new THREE.Vector2(R * 0.5, R * 0.62), new THREE.Vector2(0.001, R * 0.55)], 28);
      const cm = toon(hc); const cr = this.add(HG, crown, cm, onTop(0.62)); outl(cr, 1.06);
      const brimG = new THREE.LatheGeometry([new THREE.Vector2(R * 0.6, 0.0), new THREE.Vector2(R * 1.4, R * 0.02), new THREE.Vector2(R * 1.8, R * 0.16), new THREE.Vector2(R * 1.84, R * 0.2)], 40);
      const brim = this.add(HG, brimG, toon(hc, { side: THREE.DoubleSide }), onTop(0.62)); brim.scale.set(1, 1, 0.62); outl(brim, 1.03);
      const band = this.add(HG, new THREE.CylinderGeometry(R * 0.71, R * 0.72, R * 0.1, 28, 1, true), toon(o.hatBand ?? 0x3a2a1c, { side: THREE.DoubleSide }), onTop(0.69));
      face.rotation.z = 0; this.hatTilt = 0.08;
    } else if (hat === 'miner') {
      const hm = toon(hc); const dome = this.add(HG, new THREE.SphereGeometry(R * 1.08, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.45), hm, onTop(0.12)); outl(dome, 1.04);
      const brim = this.add(HG, new THREE.CylinderGeometry(R * 1.45, R * 1.45, R * 0.05, 36), hm, onTop(0.33)); brim.scale.set(1, 1, 0.82); outl(brim, 1.03);
      const lampM = toon(0xd9a52e); const lamp = this.add(HG, new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 0.16, 20), lampM, V(0, R * 0.78, R * 0.86)); lamp.rotation.x = Math.PI / 2 - 0.35; outl(lamp, 1.1);
      const lens = this.add(HG, new THREE.CircleGeometry(R * 0.14, 20), new THREE.MeshBasicMaterial({ color: 0xfff6d0 }), V(0, R * 0.81, R * 0.95)); lens.rotation.x = -0.35;
      this.lamp = lens;
    } else if (hat === 'top') {
      const hm = toon(hc); const cyl = this.add(HG, new THREE.CylinderGeometry(R * 0.66, R * 0.7, R * 0.95, 28), hm, onTop(1.12)); outl(cyl, 1.05);
      const brim = this.add(HG, new THREE.CylinderGeometry(R * 1.2, R * 1.2, R * 0.05, 32), hm, onTop(0.66)); outl(brim, 1.03);
      this.add(HG, new THREE.CylinderGeometry(R * 0.705, R * 0.71, R * 0.16, 28, 1, true), toon(o.hatBand ?? 0xc9a227, { side: THREE.DoubleSide }), onTop(0.78));
    } else if (hat === 'cap') {
      const hm = toon(hc); const dome = this.add(HG, new THREE.SphereGeometry(R * 1.05, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), hm, onTop(0.05)); outl(dome, 1.04);
      const brim = this.add(HG, new THREE.CylinderGeometry(R * 0.7, R * 0.7, R * 0.05, 24, 1, false, -Math.PI / 2, Math.PI), hm, V(0, R * 0.38, R * 0.62)); brim.rotation.x = 0.15; outl(brim, 1.05);
      this.hairFringe = !!o.fringe;
    } else if (hat === 'brodie') {   // WWI British steel helmet: a shallow dish with a wide flat brim and a chin strap
      const hm = toon(hc);
      const dish = new THREE.LatheGeometry([new THREE.Vector2(R * 1.55, 0), new THREE.Vector2(R * 1.5, R * 0.05), new THREE.Vector2(R * 1.0, R * 0.14), new THREE.Vector2(R * 0.9, R * 0.5), new THREE.Vector2(R * 0.6, R * 0.74), new THREE.Vector2(0.001, R * 0.8)], 36);
      const d = this.add(HG, dish, toon(hc, { side: THREE.DoubleSide, roughness: 0.42, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.28, envMapIntensity: 1.0 }), onTop(0.42)); d.scale.set(1, 1, 0.9); outl(d, 1.04);
      this.add(HG, new THREE.SphereGeometry(R * 0.07, 10, 8), toon(shade(hc, 0.7)), onTop(1.21));
      const strap = this.add(HG, new THREE.TorusGeometry(R * 0.95, R * 0.035, 6, 24, Math.PI), toon(0x4a3a26), V(0, R * 0.35, 0)); strap.rotation.set(0, Math.PI / 2, Math.PI); strap.scale.set(1, 1.15, 1);
    } else if (hat === 'stahlhelm') {   // WWI German coal-scuttle helmet: tall dome, flared skirt at the back and sides, side lugs
      const dome = this.add(HG, new THREE.SphereGeometry(R * 1.1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), toon(hc), onTop(0.2)); dome.scale.set(1, 1.05, 1.05); outl(dome, 1.04);
      const skirt = this.add(HG, new THREE.CylinderGeometry(R * 1.12, R * 1.38, R * 0.42, 32, 1, true, Math.PI * 0.25, Math.PI * 1.5), toon(hc, { side: THREE.DoubleSide }), onTop(0.02)); outl(skirt, 1.03);
      const visor = this.add(HG, new THREE.CylinderGeometry(R * 1.12, R * 1.26, R * 0.12, 24, 1, true, -Math.PI * 0.25, Math.PI * 0.5), toon(hc, { side: THREE.DoubleSide }), onTop(0.18));
      for (const sx of [-1, 1]) { const lug = this.add(HG, new THREE.CylinderGeometry(R * 0.1, R * 0.1, R * 0.08, 12), toon(shade(hc, 0.75)), V(sx * R * 1.08, R * 0.55, 0)); lug.rotation.z = Math.PI / 2; }
      void visor;
    } else if (hat === 'beret') {   // a soft artist's beret, slouched to one side, with a little stalk
      const b = this.add(HG, new THREE.SphereGeometry(R * 1.12, 32, 14), toon(hc), V(R * 0.18, R * 0.62, -R * 0.05)); b.scale.set(1.05, 0.34, 1.0); b.rotation.z = -0.22; outl(b, 1.05);
      this.add(HG, new THREE.CylinderGeometry(R * 0.04, R * 0.05, R * 0.16, 8), toon(hc), V(R * 0.14, R * 1.0, -R * 0.05));
      this.hairFringe = !!o.fringe;
    } else if (hat === 'fedora' || hat === 'explorer') {   // pinched crown with a centre dent, a band, a snap brim
      const hm = toon(hc, { roughness: 0.8, sheen: 0.4 }), wide = o.wide || hat === 'explorer' ? 1.15 : 1;
      const crown = new THREE.LatheGeometry([new THREE.Vector2(R * 0.74, 0), new THREE.Vector2(R * 0.72, R * 0.36), new THREE.Vector2(R * 0.62, R * 0.58), new THREE.Vector2(R * 0.3, R * 0.6), new THREE.Vector2(0.001, R * 0.48)], 40);
      const cr = this.add(HG, crown, hm, onTop(0.6)); cr.scale.set(1, 1, 0.86); outl(cr, 1.05);
      for (const sx of [-1, 1]) { const pinch = this.add(HG, new THREE.SphereGeometry(R * 0.2, 12, 8), toon(shade(hc, 0.85)), V(sx * R * 0.42, R * 1.06, R * 0.38)); pinch.scale.set(0.5, 0.5, 0.3); }
      const brimG = new THREE.LatheGeometry([new THREE.Vector2(R * 0.7, 0.0), new THREE.Vector2(R * 1.3 * wide, -R * 0.02), new THREE.Vector2(R * 1.52 * wide, R * (hat === 'explorer' ? 0.1 : 0.05)), new THREE.Vector2(R * 1.56 * wide, R * 0.09)], 48);
      const brim = this.add(HG, brimG, toon(hc, { side: THREE.DoubleSide, roughness: 0.8 }), onTop(0.6)); brim.scale.set(1, 1, 0.9); brim.rotation.x = 0.06; outl(brim, 1.03);
      this.add(HG, new THREE.CylinderGeometry(R * 0.735, R * 0.745, R * 0.12, 36, 1, true), toon(o.hatBand ?? 0x2a1c12, { side: THREE.DoubleSide }), onTop(0.67));
      if (hat === 'explorer') this.add(HG, new THREE.SphereGeometry(R * 0.06, 8, 6), toon(0xc0c0c0), V(R * 0.74, R * 0.73, 0));
    } else if (hat === 'hardhat') {   // a glossy ABS hard hat: dome with a centre ridge and a peak
      const hm = toon(hc, { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15, envMapIntensity: 1.1 });
      const d = this.add(HG, new THREE.SphereGeometry(R * 1.1, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hm, onTop(0.18)); d.scale.set(1, 0.95, 1.08); outl(d, 1.04);
      const ridge = this.add(HG, new THREE.TorusGeometry(R * 1.02, R * 0.07, 10, 36, Math.PI), hm, onTop(0.2)); ridge.rotation.y = Math.PI / 2;
      const peak = this.add(HG, new THREE.CylinderGeometry(R * 1.28, R * 1.3, R * 0.06, 48, 1, false, -Math.PI * 0.45, Math.PI * 0.9), hm, onTop(0.2)); peak.scale.set(1, 1, 1.15); outl(peak, 1.03);
      const rim = this.add(HG, new THREE.TorusGeometry(R * 1.12, R * 0.04, 8, 40), hm, onTop(0.19)); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1.08, 1);
    } else if (hat === 'helmet') {   // a combat helmet with a fabric cover and a strap
      const hm = toon(hc, { roughness: 0.85 });
      const d = this.add(HG, new THREE.SphereGeometry(R * 1.15, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.55), hm, onTop(0.12)); d.scale.set(1, 0.96, 1.06); outl(d, 1.04);
      const rim = this.add(HG, new THREE.TorusGeometry(R * 1.1, R * 0.06, 8, 40), hm, onTop(0.0)); rim.rotation.x = Math.PI / 2;
      const band = this.add(HG, new THREE.TorusGeometry(R * 1.14, R * 0.035, 6, 40), toon(shade(hc, 0.7)), onTop(0.42)); band.rotation.x = Math.PI / 2;
      for (const sx of [-1, 1]) this.add(HG, new THREE.BoxGeometry(R * 0.06, R * 0.7, R * 0.08), toon(0x3a3a2a), V(sx * R * 1.04, -R * 0.2, R * 0.05));
    } else if (hat === 'crown') {   // a gold crown: a band, eight points with pearls, gems
      const gold = new THREE.MeshPhysicalMaterial({ color: hc, metalness: 1, roughness: 0.22, clearcoat: 0.6, envMapIntensity: 1.6 });
      const band = this.add(HG, new THREE.CylinderGeometry(R * 0.78, R * 0.74, R * 0.28, 48, 1, true), gold, onTop(0.78)); band.material.side = THREE.DoubleSide; outl(band, 1.04);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const pt = this.add(HG, new THREE.ConeGeometry(R * 0.13, R * 0.34, 4), gold, V(Math.sin(a) * R * 0.76, R * 1.08, Math.cos(a) * R * 0.76)); pt.rotation.y = a;
        this.add(HG, new THREE.SphereGeometry(R * 0.05, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0xfff8ee, roughness: 0.15, clearcoat: 1 }), V(Math.sin(a) * R * 0.76, R * 1.27, Math.cos(a) * R * 0.76)); }
      for (const [a, c] of [[0, 0xd0202a], [Math.PI / 2, 0x2a6ad0], [-Math.PI / 2, 0x20a050], [Math.PI, 0xd0202a]]) { const gm = this.add(HG, new THREE.OctahedronGeometry(R * 0.08, 1), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, transmission: 0.3, clearcoat: 1, envMapIntensity: 2 }), V(Math.sin(a) * R * 0.8, R * 0.8, Math.cos(a) * R * 0.8)); gm.scale.set(1, 1.3, 0.6); gm.rotation.y = a; }
      const cap = this.add(HG, new THREE.SphereGeometry(R * 0.74, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), toon(0xa31e2a, { roughness: 0.6, sheen: 0.6 }), onTop(0.7)); cap.scale.y = 0.55;
    } else if (hat === 'tricorn') {   // a pirate's three-cornered hat with gold trim and a skull
      const hm = toon(hc, { roughness: 0.8, sheen: 0.4 });
      const cr = this.add(HG, new THREE.SphereGeometry(R * 0.82, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hm, onTop(0.6)); cr.scale.set(1, 0.7, 0.95); outl(cr, 1.05);
      const gold = toon(0xd9a83a, { metalness: 0.6, roughness: 0.35 });
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; const side = new THREE.Group(); side.position.copy(onTop(0.6)); side.rotation.y = a; HG.add(side);
        const w = this.add(side, new THREE.CylinderGeometry(R * 1.05, R * 1.05, R * 0.42, 32, 1, true, -0.62, 1.24), toon(hc, { side: THREE.DoubleSide }), V(0, R * 0.18, -R * 0.55)); w.scale.set(1, 1, 0.55); outl(w, 1.03);
        const tr = this.add(side, new THREE.TorusGeometry(R * 1.05, R * 0.025, 6, 24, 1.24), gold, V(0, R * 0.39, -R * 0.55)); tr.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.62 + Math.PI); tr.scale.set(1, 0.55, 1); }
      if (o.skull) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.beginPath(); q.arc(64, 54, 30, 0, 7); q.fill(); q.fillRect(46, 70, 36, 22); q.fillStyle = '#111'; for (const x of [52, 76]) { q.beginPath(); q.arc(x, 54, 8, 0, 7); q.fill(); } q.strokeStyle = '#fff'; q.lineWidth = 10; q.beginPath(); q.moveTo(20, 100); q.lineTo(108, 120); q.moveTo(108, 100); q.lineTo(20, 120); q.stroke();
        const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sk = this.add(HG, new THREE.PlaneGeometry(R * 0.5, R * 0.5), new THREE.MeshBasicMaterial({ map: tx, transparent: true }), V(0, R * 0.92, R * 0.62)); sk.rotation.x = -0.25; }
    } else if (hat === 'aviator') {   // a leather flying cap with ear flaps and fleece edge
      const hm = toon(hc, { roughness: 0.45, clearcoat: 0.4 });
      const d = this.add(HG, new THREE.SphereGeometry(R * 1.07, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52), hm, onTop(0.06)); outl(d, 1.04);
      for (const sx of [-1, 1]) { const fl = this.add(HG, new THREE.SphereGeometry(R * 0.36, 20, 16), hm, V(sx * R * 0.98, -R * 0.12, R * 0.02)); fl.scale.set(0.35, 1.1, 0.85); outl(fl, 1.08);
        const fz = this.add(HG, new THREE.TorusGeometry(R * 0.3, R * 0.06, 8, 20), toon(0xefe4cf, { roughness: 1 }), V(sx * R * 1.02, -R * 0.12, R * 0.02)); fz.rotation.y = Math.PI / 2; fz.scale.set(1, 1.2, 1); }
      const fe = this.add(HG, new THREE.TorusGeometry(R * 1.05, R * 0.06, 10, 40, Math.PI * 0.9), toon(0xefe4cf, { roughness: 1 }), onTop(0.3)); fe.rotation.set(Math.PI / 2, 0, Math.PI * 0.05); 
    } else if (hat === 'hood') {   // a ninja hood: the whole head wrapped, only an eye slit (drawn on the face) shows
      const hm = toon(hc, { roughness: 0.85, sheen: 0.3 });
      const back = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.035, 48, 32, Math.PI * 0.84, Math.PI * 1.32), HP, R), hm); outl(back, 1.04);
      const knot = this.add(HG, new THREE.SphereGeometry(R * 0.14, 12, 8), hm, V(0, R * 0.3, -R * 1.02)); for (const sx of [-1, 1]) { const tl = this.add(HG, new THREE.ConeGeometry(R * 0.08, R * 0.5, 4), hm, V(sx * R * 0.1, R * 0.05, -R * 1.18)); tl.rotation.set(-2.6, 0, sx * 0.3); }
      void knot; this.maskColor = hc;
    } else if (hat === 'peaked') {   // a guard's peaked cap: a stiff flat top, a band, a glossy visor and a badge
      const hm = toon(hc, { roughness: 0.75, sheen: 0.4 });
      const crown = new THREE.LatheGeometry([new THREE.Vector2(R * 0.78, 0), new THREE.Vector2(R * 0.84, R * 0.22), new THREE.Vector2(R * 1.02, R * 0.36), new THREE.Vector2(R * 1.0, R * 0.42), new THREE.Vector2(0.001, R * 0.44)], 40);
      const cr = this.add(HG, crown, hm, onTop(0.5)); cr.scale.set(1, 1, 0.95); outl(cr, 1.04);
      this.add(HG, new THREE.CylinderGeometry(R * 0.79, R * 0.79, R * 0.14, 40, 1, true), toon(0x141418, { side: THREE.DoubleSide }), onTop(0.57));
      const vis = this.add(HG, new THREE.CylinderGeometry(R * 0.86, R * 0.86, R * 0.04, 32, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshPhysicalMaterial({ color: 0x0e0e12, roughness: 0.15, clearcoat: 1, envMapIntensity: 1.2 }), V(0, R * 0.5, R * 0.18)); vis.scale.set(1, 1, 0.72); vis.rotation.x = 0.28; outl(vis, 1.05);
      const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.05 : 0.11) * R; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, -Math.sin(a) * rr); }
      this.add(HG, new THREE.ExtrudeGeometry(st, { depth: R * 0.02, bevelEnabled: false }), new THREE.MeshPhysicalMaterial({ color: 0xd9a83a, metalness: 1, roughness: 0.25, envMapIntensity: 1.5 }), V(0, R * 0.78, R * 0.84));
    } else if (hat === 'bowler') {
      const hm = toon(hc); const dome = this.add(HG, new THREE.SphereGeometry(R * 0.78, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hm, onTop(0.6)); outl(dome, 1.05);
      const brim = this.add(HG, new THREE.CylinderGeometry(R * 1.12, R * 1.12, R * 0.05, 32), hm, onTop(0.6)); outl(brim, 1.03);
    }
    if (hat !== 'none' && o.hair !== 'none' && o.hair !== 'bald') {   // reference: dark hair shows at the sides and back under every hat
      const hm2 = toon(o.hairColor ?? 0x2a2026, { roughness: 0.7 });
      const band = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.03, 64, 24, Math.PI * 0.9, Math.PI * 1.2, Math.PI * 0.04, Math.PI * 0.6), HP, R), hm2);
      band.rotation.y = 0; this.hairBand = band;
      for (const sx of [-1, 1]) { const sb = this.add(face, new THREE.SphereGeometry(R * 0.2, 16, 12), hm2, V(sx * R * 0.9, R * 0.12, R * 0.18)); sb.scale.set(0.5, 1.2, 0.8); }
    }
    // hair when there is no hat (or a fringe under a beanie / cap)
    const hair = o.hair ?? (hat === 'none' ? 'fringe' : 'none');
    const hm = toon(o.hairColor ?? INK);
    if (hat === 'none' && (hair === 'fringe' || hair === 'messy')) { const cp = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.03, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), HP, R), hm, onTop(0)); cp.rotation.x = -0.25; this.hairFringe = true; }
    if (hair === 'spiky') for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; const sp = this.add(face, new THREE.ConeGeometry(R * 0.16, R * 0.5, 6), hm, V(Math.sin(a) * R * 0.7, R * 0.82, Math.cos(a) * R * 0.1 - R * 0.1)); sp.rotation.set(-0.2, 0, -a * 0.9); }
    if (hair === 'bun') { const b = this.add(face, new THREE.SphereGeometry(R * 0.3, 16, 12), hm, V(0, R * 0.95, -R * 0.4)); outl(b); }
    if (hair === 'pony') { const b = this.add(face, new THREE.CapsuleGeometry(R * 0.16, R * 0.55, 4, 8), hm, V(0, R * 0.1, -R * 1.08)); b.rotation.x = 0.3; outl(b); }
    if (hair === 'bow' || o.bow) for (const sx of [1, -1]) { const c2 = this.add(face, new THREE.ConeGeometry(R * 0.2, R * 0.38, 10), toon(o.bowColor ?? 0xe0679a), V(sx * R * 0.42, R * 0.9, -R * 0.1)); c2.rotation.set(0, 0, sx * 1.75); outl(c2); }
    if (hat === 'none' && (hair === 'short' || hair === 'slick' || hair === 'long')) {   // a hair cap; slick is combed back, long falls behind
      const cp = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.035, 48, 24, 0, Math.PI * 2, 0, Math.PI * (hair === 'slick' ? 0.3 : 0.34)), HP, R), toon(o.hairColor ?? INK, { roughness: hair === 'slick' ? 0.3 : 0.75, clearcoat: hair === 'slick' ? 0.6 : 0 }), onTop(0)); cp.rotation.x = hair === 'slick' ? -0.42 : -0.3; outl(cp, 1.025);
      const sideM = toon(o.hairColor ?? INK, { roughness: 0.7 });
      this.add(face, headDeform(new THREE.SphereGeometry(R * 1.025, 64, 24, Math.PI * 0.9, Math.PI * 1.2, Math.PI * 0.1, Math.PI * 0.42), HP, R), sideM);
      if (hair === 'long') { const lb = this.add(face, new THREE.CapsuleGeometry(R * 0.55, R * 0.6, 6, 16), sideM, V(0, -R * 0.35, -R * 0.55)); lb.scale.set(1.3, 1, 0.6); outl(lb, 1.04); }
    }
    // face gear (3D): round glasses, goggles (on the forehead or the helmet), an eyepatch strap, a cyber visor
    const eyeP = (sx) => V(sx * R * 0.29, R * 0.18, R * 1.0 * HP.sz);
    if (o.glasses) { const gm = new THREE.MeshPhysicalMaterial({ color: 0x1e1a1e, roughness: 0.3, metalness: 0.5, clearcoat: 0.6 }), lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 0.9, transparent: true, opacity: 0.18, envMapIntensity: 1.6, clearcoat: 1 });
      for (const sx of [-1, 1]) { const rim = this.add(face, new THREE.TorusGeometry(R * 0.19, R * 0.028, 10, 32), gm, eyeP(sx).add(V(0, 0, R * 0.06))); rim.rotation.y = sx * 0.2; const l = this.add(face, new THREE.CircleGeometry(R * 0.18, 28), lens, eyeP(sx).add(V(0, 0, R * 0.065))); l.rotation.y = sx * 0.2; l.userData.noShadow = true;
        const arm = this.add(face, new THREE.CylinderGeometry(R * 0.022, R * 0.022, R * 0.9, 8), gm, V(sx * R * 0.86, R * 0.2, R * 0.5)); arm.rotation.x = Math.PI / 2; arm.rotation.y = -sx * 0.25; }
      const br = this.add(face, new THREE.TorusGeometry(R * 0.08, R * 0.022, 8, 16, Math.PI), gm, V(0, R * 0.2, R * 1.04 * HP.sz)); void br; }
    if (o.goggles) { const up = o.goggles === 'helmet' ? R * 0.62 : R * 0.6, z = o.goggles === 'helmet' ? R * 1.02 : R * 0.9;
      const fm = new THREE.MeshPhysicalMaterial({ color: 0x6a4a2a, roughness: 0.5, clearcoat: 0.4 }), gl = new THREE.MeshPhysicalMaterial({ color: 0x8fd4e8, roughness: 0.04, metalness: 0.3, clearcoat: 1, envMapIntensity: 2.2 });
      const strap = this.add(face, new THREE.TorusGeometry(R * 1.04, R * 0.05, 8, 48), toon(0x3a2a1c), V(0, up - R * 0.04, 0)); strap.rotation.x = Math.PI / 2 - 0.25;
      for (const sx of [-1, 1]) { const g0 = new THREE.Group(); g0.position.set(sx * R * 0.3, up, z); g0.rotation.x = -0.35; g0.rotation.y = sx * 0.3; face.add(g0);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.22, R * 0.16, 28), fm); cup.rotation.x = Math.PI / 2; g0.add(cup); this.hull(cup, 1.1);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.19, R * 0.035, 10, 28), new THREE.MeshPhysicalMaterial({ color: 0xc9b07a, metalness: 1, roughness: 0.25 })); ring.position.z = R * 0.09; g0.add(ring);
        const l = new THREE.Mesh(new THREE.SphereGeometry(R * 0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.32), gl); l.rotation.x = Math.PI / 2; l.position.z = R * 0.02; g0.add(l); } }
    if (o.eyepatch) { const st = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.012, 64, 6, 0, Math.PI * 2, Math.PI * 0.36, Math.PI * 0.035), HP, R), new THREE.MeshBasicMaterial({ color: 0x141018 })); st.rotation.z = 0.32; st.position.y = R * 0.04; }
    if (o.visor) { const vm = new THREE.MeshPhysicalMaterial({ color: o.visor, roughness: 0.04, metalness: 0.2, transmission: 0.4, transparent: true, opacity: 0.85, clearcoat: 1, emissive: o.visor, emissiveIntensity: 0.35, envMapIntensity: 2 });
      const v = this.add(face, new THREE.SphereGeometry(R * 1.08, 48, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.16), vm); v.rotation.y = 0; outl(v, 1.02); v.userData.noShadow = true;
      const fr = this.add(face, new THREE.TorusGeometry(R * 1.04, R * 0.03, 8, 48, Math.PI * 0.7), new THREE.MeshPhysicalMaterial({ color: 0x1a222c, metalness: 0.8, roughness: 0.3 }), V(0, R * 0.12, 0)); fr.rotation.set(Math.PI / 2, 0, Math.PI * 0.15 + Math.PI); }
    if (this.hatTilt) face.children.slice(3).forEach((m) => { if (m !== this.faceCap) m.rotation.z += 0; });
    this.faceState = {};
    this.setFace({ smile: 0.2 }, 0);
  }
  // ---- the drawn face ----
  drawFace(f) {
    const g = this.fg, o = this.o, S = 512, cx = 256;
    g.clearRect(0, 0, S, S);
    const ink = INKS;
    // hair fringe (scalloped bangs) under a beanie / cap / bare head
    if (this.hairFringe) {
      g.fillStyle = css(o.hairColor ?? INK); g.beginPath(); g.moveTo(40, 0); g.lineTo(472, 0); g.lineTo(472, 40);
      for (let x = 472; x >= 40; x -= 36) g.quadraticCurveTo(x - 18, 88 + (x % 72 ? 10 : 0), x - 36, 46);
      g.closePath(); g.fill();
    }
    const eyeY = 214 + (f.lookY ?? 0) * 0, ex = 64, erx = 17 * (1 + 0.25 * (f.wideEyes ?? 0)), ery = 27 * (1 + 0.3 * (f.wideEyes ?? 0));
    const gx = clamp(f.gx ?? 0, -1, 1) * 12, gy = clamp(f.gy ?? 0, -1, 1) * 9;
    const lid = clamp(Math.max(f.lid ?? 0.12, f.squint ?? 0, f.blink ?? 0));
    // flush
    if ((f.flush ?? 0) > 0.02) { g.fillStyle = `rgba(255,110,120,${0.5 * clamp(f.flush)})`; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 120, 300, 44, 24, 0, 0, 7); g.fill(); } }
    for (const s of [-1, 1]) {
      const x = cx + s * ex;
      if ((f.wideEyes ?? 0) > 0.6 && f.ringEyes) {   // shocked: ringed eyes
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, eyeY, erx * 1.7, ery * 1.4, 0, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke();
      }
      if (lid > 0.92) { g.strokeStyle = ink; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - erx * 1.2, eyeY + 4); g.quadraticCurveTo(x, eyeY + 14 * (f.smile > 0.5 ? -1 : 1), x + erx * 1.2, eyeY + 4); g.stroke(); continue; }
      const goo = clamp(((f.wideEyes ?? 0) - 0.35) / 0.3) * (lid < 0.5 ? 1 : 0);
      if (goo > 0.01) {   // surprise / fear: big white googly eyes with an ink rim and a small pupil that follows the gaze
        const rr = 30 + 16 * goo; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, eyeY - 4, rr, rr * 1.08, 0, 0, 7); g.fill();
        g.strokeStyle = ink; g.lineWidth = 7; g.stroke();
        g.fillStyle = ink; g.beginPath(); g.ellipse(x + gx * 1.4 + s * 4, eyeY - 2 + gy * 1.2, 11 + 3 * goo, 12 + 3 * goo, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + gx * 1.4 + s * 4 - 4, eyeY - 7 + gy * 1.2, 3.5, 0, 7); g.fill();
      } else {
      g.fillStyle = ink; g.beginPath(); g.ellipse(x + gx, eyeY + gy, erx, ery, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + gx - erx * 0.3, eyeY + gy - ery * 0.4, erx * 0.28, ery * 0.2, 0, 0, 7); g.fill();
      }
      if (lid > 0.05 && !(goo > 0.01)) {   // heavy upper lid: head-white over the top of the eye + a dark lid line
        const ly = eyeY - ery * 1.15 + lid * ery * 2.1;
        g.fillStyle = '#f6efdf'; g.fillRect(x - erx * 1.6, eyeY - ery * 1.6, erx * 3.2, ly - (eyeY - ery * 1.6));
        g.strokeStyle = ink; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - erx * 1.25, ly + s * (f.angryLid ?? 0) * -6); g.lineTo(x + erx * 1.25, ly + s * (f.angryLid ?? 0) * 6); g.stroke();
      }
      // brow: a bold rounded bar
      const br = f.brow ?? 0, wr = f.browWorry ?? 0, ang = s * (-Math.max(0, -br) * 0.45 + wr * 0.4) + s * 0.05;
      const by = eyeY - 74 - br * 30 - (f.wideEyes ?? 0) * 26 + lid * 10;
      g.save(); g.translate(x + s * 4, by); g.rotate(ang); g.fillStyle = ink; g.beginPath(); g.roundRect(-40, -11, 80, 22, 11); g.fill(); g.restore();
    }
    // mouth
    const my = 338, op = clamp(f.open ?? 0), sm = clamp(f.smile ?? 0, -1, 1), wd = clamp(f.wide ?? 0);
    const mw = 44 + 26 * wd + 16 * Math.max(0, sm) + 12 * op;
    g.lineJoin = 'round'; g.lineCap = 'round';
    if ((f.grit ?? 0) > 0.5) {   // clenched teeth (strain / anger)
      const hh = 38; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - mw, my - hh / 2, mw * 2, hh, 10); g.fill(); g.strokeStyle = ink; g.lineWidth = 6; g.stroke();
      g.lineWidth = 3; g.beginPath(); g.moveTo(cx - mw, my); g.lineTo(cx + mw, my); for (let x = cx - mw + 14; x < cx + mw; x += 14) { g.moveTo(x, my - hh / 2); g.lineTo(x, my + hh / 2); } g.stroke();
    } else if ((f.wideEyes ?? 0) > 0.5 && sm < 0.15 && op > 0.3) {   // shocked: a round O mouth
      g.fillStyle = '#5a1a26'; g.beginPath(); g.ellipse(cx, my + 14, 26 + 10 * wd, 24 + 34 * op, 0, 0, 7); g.fill();
      g.fillStyle = '#e8607a'; g.beginPath(); g.ellipse(cx, my + 24 + 26 * op, 18, 10 + 6 * op, 0, 0, 7); g.fill();
      g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.ellipse(cx, my + 14, 26 + 10 * wd, 24 + 34 * op, 0, 0, 7); g.stroke();
    } else if (op < 0.07) {
      g.strokeStyle = ink; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - mw * 0.8, my - sm * 6); g.quadraticCurveTo(cx, my + sm * 34, cx + mw * 0.8, my - sm * 6 - (f.smirk ?? 0) * 14); g.stroke();
    } else {
      const top = my - 14 - sm * 6, bot = my + 10 + op * 62 + Math.max(0, sm) * 10;
      g.beginPath(); g.moveTo(cx - mw, top - sm * 4); g.quadraticCurveTo(cx, top + sm * 16, cx + mw, top - sm * 4); g.quadraticCurveTo(cx + mw * 0.75, bot, cx, bot); g.quadraticCurveTo(cx - mw * 0.75, bot, cx - mw, top - sm * 4); g.closePath();
      g.fillStyle = '#5a1a26'; g.fill();
      g.save(); g.clip();
      g.fillStyle = '#ffffff'; g.fillRect(cx - mw, top - 30, mw * 2, 30 + 16 + op * 6);                       // top teeth
      g.strokeStyle = '#c9c4c8'; g.lineWidth = 2; for (let x = cx - mw + 16; x < cx + mw; x += 16) { g.beginPath(); g.moveTo(x, top - 10); g.lineTo(x, top + 14); g.stroke(); }
      g.fillStyle = '#e8607a'; g.beginPath(); g.ellipse(cx + 6, bot, mw * 0.62, 10 + op * 26, 0, 0, 7); g.fill();   // tongue
      g.restore();
      g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - mw, top - sm * 4); g.quadraticCurveTo(cx, top + sm * 16, cx + mw, top - sm * 4); g.quadraticCurveTo(cx + mw * 0.75, bot, cx, bot); g.quadraticCurveTo(cx - mw * 0.75, bot, cx - mw, top - sm * 4); g.closePath(); g.stroke();
    }
    // facial hair
    if (o.mustache) {
      g.fillStyle = css(o.hairColor ?? 0x2a2026);
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, my - 40); g.bezierCurveTo(cx + s * 30, my - 66, cx + s * 78, my - 50, cx + s * 84, my - 8); g.bezierCurveTo(cx + s * 70, my - 24, cx + s * 40, my - 16, cx, my - 22); g.closePath(); g.fill(); }
      g.strokeStyle = '#ffffff22'; g.lineWidth = 3; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(cx + i * 14, my - 48); g.lineTo(cx + i * 15, my - 24); g.stroke(); }
    }
    if (o.goatee) { g.fillStyle = css(o.hairColor ?? INK); g.beginPath(); g.moveTo(cx - 20, my + 50 + op * 30); g.lineTo(cx + 20, my + 50 + op * 30); g.lineTo(cx, my + 92 + op * 30); g.closePath(); g.fill(); }
    if (o.stubble) { g.fillStyle = '#2a243355'; for (let i = 0; i < 90; i++) { const a = (i * 2.39996) % 6.28, rr = 70 + (i * 37 % 50); g.beginPath(); g.arc(cx + Math.cos(a) * rr * 1.3, my + 20 + Math.abs(Math.sin(a)) * rr * 0.6, 2.5, 0, 7); g.fill(); } }
    if (o.beard) { g.fillStyle = css(o.hairColor ?? INK); g.beginPath(); g.moveTo(40, 260); g.quadraticCurveTo(cx, 560, 472, 260); g.lineTo(440, 300); g.quadraticCurveTo(cx, 470 + op * 30, 72, 300); g.closePath(); g.fill(); }
    if (o.eyepatch) { g.fillStyle = '#141018'; g.beginPath(); g.ellipse(cx + 64, 214, 44, 38, 0, 0, 7); g.fill(); g.fillStyle = '#ffffff18'; g.beginPath(); g.ellipse(cx + 54, 202, 14, 8, -0.4, 0, 7); g.fill(); }
    if (o.scar) { g.strokeStyle = '#b8364a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 100, 150); g.lineTo(cx - 40, 280); g.stroke(); g.lineWidth = 4; for (let i = 0; i < 4; i++) { const t2 = i / 3, x = cx - 100 + 60 * t2, y = 150 + 130 * t2; g.beginPath(); g.moveTo(x - 12, y + 4); g.lineTo(x + 12, y - 4); g.stroke(); } }
    if (this.maskColor != null) { g.fillStyle = css(this.maskColor); g.fillRect(0, 0, S, 150); g.fillRect(0, 272, S, S - 272); g.fillStyle = '#00000022'; for (let y = 290; y < S; y += 26) g.fillRect(0, y, S, 3); }
    // sweat drops / anger mark
    if ((f.sweat ?? 0) > 0.05) { g.fillStyle = '#7cc7f2'; g.strokeStyle = ink; g.lineWidth = 4; for (const [x, y] of [[60, 150], [452, 170], [470, 260]]) { const yy = y + ((f.t ?? 0) * 60 % 40) * f.sweat; g.beginPath(); g.moveTo(x, yy - 22); g.quadraticCurveTo(x + 16, yy + 6, x, yy + 12); g.quadraticCurveTo(x - 16, yy + 6, x, yy - 22); g.fill(); g.stroke(); } }
    if ((f.anger ?? 0) > 0.3) { g.strokeStyle = '#e0373a'; g.lineWidth = 9; const x = 400, y = 90; for (const [a, b] of [[[-22, -6], [-6, -6]], [[6, -6], [22, -6]], [[-22, 6], [-6, 6]], [[6, 6], [22, 6]]]) { g.beginPath(); g.moveTo(x + a[0], y + a[1] - 12); g.quadraticCurveTo(x + a[0] + 4, y + a[1], x + b[0], y + b[1]); g.stroke(); } }
    this.faceTex.needsUpdate = true;
  }
  setMouth() {}
  setFace(f, t = 0) {
    const H = this.j.head; H.updateWorldMatrix(true, false);
    let gx = 0, gy = 0;
    if (f.gaze) { const l = this.face.worldToLocal(f.gaze.clone()); gx = clamp(Math.atan2(l.x, l.z) / 0.6, -1, 1); gy = clamp(Math.atan2(-l.y + this.headR * 0.2, Math.hypot(l.x, l.z)) / 0.5, -1, 1); }
    const blink = Math.max(f.blink ?? 0, this.blinkAt(t));
    const lid = blink > 0.5 ? 1 : clamp(Math.max(f.lid ?? (f.wideEyes ? 0 : 0.12), (f.squint ?? 0) * 0.7));
    const q = (x, n = 10) => Math.round((x ?? 0) * n) / n;
    const F = { ...f, gx, gy, lid, t };
    const key = [q(gx), q(gy), q(lid, 20), q(f.open, 20), q(f.smile, 10), q(f.wide), q(f.brow), q(f.browWorry), q(f.wideEyes), q(f.flush), (f.grit ?? 0) > 0.5 ? 1 : 0, q(f.sweat), q(f.anger), (f.ringEyes ?? 0) > 0.5 ? 1 : 0, q(f.smirk), f.sweat ? Math.floor(t * 8) : 0].join(',');
    if (key !== this.faceKey) { this.faceKey = key; this.drawFace(F); }
    if (this.lamp) this.lamp.material.color.setScalar(1);
  }
  setGrip() {}
}
