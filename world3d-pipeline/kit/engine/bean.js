// BeanStick: the channel's stick-figure cast, rebuilt from the reference frames.
//   big white round head with a thick dark outline and a drawn face (half-lidded oval eyes, bold brows,
//   open mouth with teeth + tongue, mustache / goatee, sweat drops), a coloured bean-shaped body with
//   clothing painted on (collar, buttons, plaid, vest, suspenders, belt + buckle), thin dark stick limbs,
//   small boots, and hats (beanie, cowboy, miner helmet with lamp, top hat, cap) or hair.
// Same skeleton / IK / acting API as Character, so every action in story.js drives it unchanged.
import * as THREE from 'three';
import { Character } from './character.js';
import { clamp, lerp } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const INK = 0x2a2433, INKS = '#2a2433';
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
const skinMat = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xe6e1da, roughness: 0.55, clearcoat: 0.1, clearcoatRoughness: 0.4, sheen: 0.25, sheenRoughness: 0.5,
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
    const m = this.add(parent, new THREE.CapsuleGeometry(r, L, 4, 10), this.M.ink, V().addVectors(a, b).multiplyScalar(0.5));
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
      this.add(J['hand' + s], new THREE.SphereGeometry(r * 2.1, 12, 10), M.ink, V(0, -0.01 * k, 0));
      this.limb(J.hips, V(J['thigh' + s].position.x, -0.02 * k, 0), J['thigh' + s].position, r);
      this.limb(J['thigh' + s], O, J['shin' + s].position, r * 1.05);
      this.add(J['shin' + s], new THREE.SphereGeometry(r * 1.07, 10, 8), M.ink);
      this.limb(J['shin' + s], O, J['foot' + s].position, r * 1.05);
      const boot = new THREE.SphereGeometry(1, 14, 10); boot.scale(0.035 * k, 0.03 * k, 0.075 * k);
      this.add(J['foot' + s], boot, M.ink, V(0, -0.05 * k, 0.03 * k));
      if (o.spurs) { const sp = this.add(J['foot' + s], new THREE.TorusGeometry(0.02 * k, 0.005 * k, 6, 10), new THREE.MeshStandardMaterial({ color: 0xc0c4cc, metalness: 0.8, roughness: 0.3 }), V(0, -0.05 * k, -0.05 * k)); sp.rotation.y = Math.PI / 2; }
      J['hand' + s].userData = {};
    }
    // bean body: lathe profile, clothing painted on a canvas wrapped around it (front = u 0.5)
    const BP = this.bodyP, B = this.bodyH = 0.66 * k * BP.h, bw = 0.2 * k * (0.85 + 0.25 * o.bulk) * BP.w, belly = 1 + 0.15 * (o.belly ?? 0);
    const prof = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24, y = u * B;
      const round = Math.sin(Math.PI * Math.min(1, u * 3.2) / 2) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.78) / 0.22), 2)));
      const taper = lerp(BP.bot * belly, BP.top, u) * (1 + BP.mid * Math.sin(Math.PI * clamp(u / 0.8)));
      prof.push(new THREE.Vector2(Math.max(0.001, bw * round * taper), y));
    }
    const bodyGeo = new THREE.LatheGeometry(prof, 40, Math.PI, Math.PI * 2);
    this.bodyTex = this.paintBody(fit);
    const body = this.body = this.add(J.spine, bodyGeo, fabric({ map: this.bodyTex }), V(0, -0.2 * k, 0));
    body.scale.set(1, 1, 0.8 + 0.12 * ((this.headP.seed * 7) % 1));
    const bh = this.hull(body, 1.0); bh.scale.set(1.07, 1.025, 1.08); bh.position.y = -0.008 * k;
    if (fit.holster) {   // gun belt holster on the right hip
      const hm = toon(0x5a3a22);
      const hol = this.add(J.hips, new THREE.BoxGeometry(0.05 * k, 0.2 * k, 0.07 * k), hm, V(-0.19 * k, -0.09 * k, 0.02 * k)); hol.rotation.z = 0.12; this.hull(hol, 1.12);
      const grip = this.add(J.hips, new THREE.BoxGeometry(0.035 * k, 0.09 * k, 0.03 * k), toon(0xe8e4dc), V(-0.2 * k, 0.04 * k, 0.03 * k)); grip.rotation.z = -0.35; this.hull(grip, 1.15);
      this.holster = grip;
    }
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
    const out = this.hull(skull, 1.065);
    // the drawn face: a canvas on a front cap of the sphere (lat-long mapped: ±63° wide, 27°..153° tall)
    const c = this.fc = document.createElement('canvas'); c.width = c.height = 512; this.fg = c.getContext('2d');
    this.faceTex = new THREE.CanvasTexture(c); this.faceTex.colorSpace = THREE.SRGBColorSpace; this.faceTex.anisotropy = 4;
    this.PHI = 2.2; this.THE = [0.47, 2.67];
    const capG = headDeform(new THREE.SphereGeometry(R * 1.004, 48, 36, Math.PI / 2 - this.PHI / 2, this.PHI, this.THE[0], this.THE[1] - this.THE[0]), HP, R);
    const cap = this.add(face, capG, skinMat({ color: 0xffffff, map: this.faceTex, transparent: true, emissive: 0xffffff, emissiveMap: this.faceTex, emissiveIntensity: 0.07, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    cap.userData.noShadow = true; cap.rotation.y = Math.PI / 2 * 0; this.faceCap = cap;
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
    } else if (hat === 'bowler') {
      const hm = toon(hc); const dome = this.add(HG, new THREE.SphereGeometry(R * 0.78, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hm, onTop(0.6)); outl(dome, 1.05);
      const brim = this.add(HG, new THREE.CylinderGeometry(R * 1.12, R * 1.12, R * 0.05, 32), hm, onTop(0.6)); outl(brim, 1.03);
    }
    // hair when there is no hat (or a fringe under a beanie / cap)
    const hair = o.hair ?? (hat === 'none' ? 'fringe' : 'none');
    const hm = toon(o.hairColor ?? INK);
    if (hat === 'none' && (hair === 'fringe' || hair === 'messy')) { const cp = this.add(face, headDeform(new THREE.SphereGeometry(R * 1.03, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.36), HP, R), hm, onTop(0)); cp.rotation.x = -0.25; this.hairFringe = true; }
    if (hair === 'spiky') for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; const sp = this.add(face, new THREE.ConeGeometry(R * 0.16, R * 0.5, 6), hm, V(Math.sin(a) * R * 0.7, R * 0.82, Math.cos(a) * R * 0.1 - R * 0.1)); sp.rotation.set(-0.2, 0, -a * 0.9); }
    if (hair === 'bun') { const b = this.add(face, new THREE.SphereGeometry(R * 0.3, 16, 12), hm, V(0, R * 0.95, -R * 0.4)); outl(b); }
    if (hair === 'pony') { const b = this.add(face, new THREE.CapsuleGeometry(R * 0.16, R * 0.55, 4, 8), hm, V(0, R * 0.1, -R * 1.08)); b.rotation.x = 0.3; outl(b); }
    if (hair === 'bow' || o.bow) for (const sx of [1, -1]) { const c2 = this.add(face, new THREE.ConeGeometry(R * 0.2, R * 0.38, 10), toon(o.bowColor ?? 0xe0679a), V(sx * R * 0.42, R * 0.9, -R * 0.1)); c2.rotation.set(0, 0, sx * 1.75); outl(c2); }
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
      g.fillStyle = ink; g.beginPath(); g.ellipse(x + gx, eyeY + gy, erx, ery, 0, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x + gx - erx * 0.3, eyeY + gy - ery * 0.4, erx * 0.28, ery * 0.2, 0, 0, 7); g.fill();
      if (lid > 0.05) {   // heavy upper lid: head-white over the top of the eye + a dark lid line
        const ly = eyeY - ery * 1.15 + lid * ery * 2.1;
        g.fillStyle = '#f6f6f3'; g.fillRect(x - erx * 1.6, eyeY - ery * 1.6, erx * 3.2, ly - (eyeY - ery * 1.6));
        g.strokeStyle = ink; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - erx * 1.25, ly + s * (f.angryLid ?? 0) * -6); g.lineTo(x + erx * 1.25, ly + s * (f.angryLid ?? 0) * 6); g.stroke();
      }
      // brow: a bold rounded bar
      const br = f.brow ?? 0, wr = f.browWorry ?? 0, ang = s * (-Math.max(0, -br) * 0.45 + wr * 0.4) + s * 0.05;
      const by = eyeY - 72 - br * 22 - (f.wideEyes ?? 0) * 12 + lid * 10;
      g.save(); g.translate(x + s * 4, by); g.rotate(ang); g.fillStyle = ink; g.beginPath(); g.roundRect(-36, -9, 72, 18, 9); g.fill(); g.restore();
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
