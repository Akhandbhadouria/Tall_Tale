// Blueprint sheet: Lemo-Opuscar's Blueprint style (.agents/skills/lemo-opuscar/library/styles/blueprint) used as a
// device inside the 3D world: a cyanotype sheet lying in the set that draws itself in drafting order (centre lines,
// outlines, detail, hatching, dimensions, balloons, labels), with live annotations and a title block whose status
// is the verdict. Blue and white only; one stamp colour, used once. Everything is a pure function of the progress
// values the film passes in, so any frame can be drawn on its own.
import * as THREE from 'three';
import { fbm2, rng, clamp } from './noise.js';

const INK = '#e7f0f9';
export class Blueprint {
  constructor(scene, { px = [1200, 2000], size = [2.4, 4.0], center = new THREE.Vector3(), tiltZ = 0, device = false } = {}) {
    this.W = px[0]; this.H = px[1]; this.size = size; this.center = center.clone();
    this.cv = document.createElement('canvas'); this.cv.width = this.W; this.cv.height = this.H; this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    if (device) return;   // a subclass (Scope) builds its own device and only borrows the drawing code
    this.bg = this.paintSheet();
    const uni = this.uni = { uP: { value: 1 } };
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, color: 0xf2f2f2, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });   // a print keeps its true blue
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uP = uni.uP;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uP;')
        .replace('#include <map_fragment>', 'if (vMapUv.y < 1.0 - uP) discard;\n#include <map_fragment>');
    };
    const geo = new THREE.PlaneGeometry(size[0], size[1]); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);   // canvas top -> +z, canvas right -> -x
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.receiveShadow = true;
    this.group = new THREE.Group(); this.group.position.copy(center); this.group.rotation.z = tiltZ; this.group.add(this.mesh);
    // the paper roll that travels as the sheet unrolls
    this.roll = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, size[0] * 1.01, 24).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2a58a6, emissive: 0x18336b, emissiveIntensity: 0.4 }));
    this.roll.castShadow = true; this.group.add(this.roll);
    scene.add(this.group);
  }
  paintSheet() {
    // procedural cyanotype: fbm between two Prussian blues, coating streaks, fibres, a fold cross, bleached edges, specks
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d');
    const img = g.createImageData(this.W, this.H), d = img.data, A = [0x18, 0x33, 0x6b], B = [0x2a, 0x58, 0xa6];
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      let k = 0.5 + 0.55 * fbm2(x * 0.004, y * 0.004, 4, 3) + 0.12 * fbm2(x * 0.002, y * 0.05, 2, 7);   // streaks along the coating
      const ex = Math.min(x, this.W - 1 - x, y, this.H - 1 - y); k += Math.max(0, 1 - ex / 40) * 0.5;      // bleached edges
      const fold = Math.max(0, 1 - Math.abs(x - this.W / 2) / 3) * 0.25 + Math.max(0, 1 - Math.abs(y - this.H / 2) / 3) * 0.25;
      k = clamp(k + fold);
      const i = (y * this.W + x) * 4;
      for (let j = 0; j < 3; j++) d[i + j] = A[j] + (B[j] - A[j]) * k;
      d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const r = rng(17); g.fillStyle = 'rgba(231,240,249,0.18)';
    for (let i = 0; i < 900; i++) g.fillRect(r() * this.W, r() * this.H, 1 + r() * 2, 1 + r() * 2);
    return c;
  }
  async loadFonts(base = 'engine/fonts/') {
    const faces = [new FontFace('BPHand', `url(${base}Caveat.ttf)`), new FontFace('BPTech', `url(${base}NotoSans.ttf)`)];
    for (const f of faces) { await f.load(); document.fonts.add(f); }
  }
  // ---- per frame ----
  begin() { const g = this.g; g.globalAlpha = 1; g.drawImage(this.bg, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = INK; }
  nib(x, y) { const g = this.g, gr = g.createRadialGradient(x, y, 0, x, y, 16); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.fillStyle = gr; g.fillRect(x - 16, y - 16, 32, 32); g.restore(); }
  line(pts, p, w = 3.2, dash = null) {
    p = clamp(p); if (p <= 0 || pts.length < 2) return;
    const g = this.g, L = []; let tot = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
    let rem = tot * p; g.save(); g.lineWidth = w; if (dash) g.setLineDash(dash); g.beginPath(); g.moveTo(...pts[0]);
    let hx = pts[0][0], hy = pts[0][1];
    for (let i = 1; i < pts.length && rem > 0; i++) {
      const f = Math.min(1, rem / L[i - 1]); hx = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f; hy = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
      g.lineTo(hx, hy); rem -= L[i - 1];
    }
    g.stroke(); g.restore(); if (p < 0.995) this.nib(hx, hy);
  }
  arc(cx, cy, r, p, w = 3.2, a0 = -Math.PI / 2, span = Math.PI * 2) {
    const n = 64, pts = []; for (let i = 0; i <= n; i++) { const a = a0 + span * i / n; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    this.line(pts, p, w);
  }
  text(s, x, y, p, { size = 40, font = 'BPHand', align = 'left', color = INK, weight = '' } = {}) {
    p = clamp(p); if (p <= 0) return; const g = this.g; const n = Math.ceil(s.length * p);
    g.save(); g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillStyle = color;
    const full = g.measureText(s).width, part = s.slice(0, n);
    const x0 = align === 'center' ? x - full / 2 : align === 'right' ? x - full : x;
    g.textAlign = 'left'; g.fillText(part, x0, y); if (p < 0.995) this.nib(x0 + g.measureText(part).width, y - size * 0.3);
    g.restore();
  }
  hatch(x0, y0, x1, y1, p, sp = 12, w = 1.4) {
    p = clamp(p); if (p <= 0) return; const g = this.g, n = Math.ceil(((x1 - x0) + (y1 - y0)) / sp);
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.lineWidth = w;
    for (let i = 0; i < n * p; i++) { const o = i * sp; g.beginPath(); g.moveTo(x0 + o, y0); g.lineTo(x0 + o - (y1 - y0), y1); g.stroke(); }
    g.restore();
  }
  arrow(a, b, p, w = 4, head = 22) {
    p = clamp(p); if (p <= 0) return; const e = [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
    this.line([a, e], 1, w); const ang = Math.atan2(e[1] - a[1], e[0] - a[0]), g = this.g;
    g.save(); g.beginPath(); g.moveTo(...e); g.lineTo(e[0] - Math.cos(ang - 0.38) * head, e[1] - Math.sin(ang - 0.38) * head); g.lineTo(e[0] - Math.cos(ang + 0.38) * head, e[1] - Math.sin(ang + 0.38) * head); g.closePath(); g.fill(); g.restore();
  }
  // dimension: extension lines from a,b offset by off along the normal, arrowed dim line, label in the middle
  dim(a, b, off, label, p, size = 34) {
    p = clamp(p); if (p <= 0) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L * off, ny = dx / L * off;
    const A = [a[0] + nx, a[1] + ny], B = [b[0] + nx, b[1] + ny];
    this.line([[a[0] + nx * 0.15, a[1] + ny * 0.15], [A[0] + nx * 0.15, A[1] + ny * 0.15]], p * 2, 1.4);
    this.line([[b[0] + nx * 0.15, b[1] + ny * 0.15], [B[0] + nx * 0.15, B[1] + ny * 0.15]], p * 2 - 0.4, 1.4);
    const m = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], q = clamp(p * 1.6 - 0.3);
    if (q > 0) { this.arrow(m, A, q, 2, 16); this.arrow(m, B, q, 2, 16); }
    if (p > 0.55) { const g = this.g; g.save(); g.translate(m[0] + nx * 0.5, m[1] + ny * 0.5); let ang = Math.atan2(dy, dx); if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI; g.rotate(ang); g.restore();
      this.textRot(label, m[0] + nx * 0.55, m[1] + ny * 0.55, Math.atan2(dy, dx), clamp((p - 0.55) / 0.45), size); }
  }
  textRot(s, x, y, ang, p, size) { const g = this.g; if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI; g.save(); g.translate(x, y); g.rotate(ang); this.text(s, 0, size * 0.35, p, { size, align: 'center' }); g.restore(); }
  balloon(n, x, y, to, label, p, r = 30) {
    p = clamp(p); if (p <= 0) return;
    this.line([to, [x, y]], p * 2, 1.6); if (p > 0.3) this.arc(x, y, r, (p - 0.3) / 0.4, 2.6);
    if (p > 0.55) { this.text(String(n), x, y + r * 0.42, (p - 0.55) / 0.2, { size: r * 1.2, align: 'center', font: 'BPTech', weight: 700 }); this.text(label, x + r + 12, y + r * 0.38, (p - 0.65) / 0.35, { size: r * 1.15 }); }
  }
  stamp(s, x, y, ang, p, size = 150) {
    if (p <= 0) return; const g = this.g, k = 1 + 0.6 * Math.max(0, 1 - p * 4);        // slams down from slightly larger
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(k, k); g.globalAlpha = clamp(p * 4) * 0.92;
    g.font = `700 ${size}px BPTech`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(s).width;
    g.strokeStyle = '#d9372b'; g.fillStyle = '#d9372b'; g.lineWidth = 10; g.strokeRect(-w / 2 - 34, -size * 0.62, w + 68, size * 1.24);
    g.fillText(s, 0, size * 0.04);
    const r = rng(5); g.globalCompositeOperation = 'destination-out';                  // worn rubber: knock out specks
    for (let i = 0; i < 260; i++) g.fillRect((r() - 0.5) * (w + 60), (r() - 0.5) * size * 1.2, 2 + r() * 5, 2 + r() * 4);
    g.restore();
  }
  view(u, v, h) { const P = this.toWorld(u, v); return { pos: P.clone().add(new THREE.Vector3(0, h, -0.12 * h)), look: P, fov: 40, handheld: 0.08 }; }
  // world position of a canvas pixel
  toWorld(u, v) {
    const p = new THREE.Vector3(-(u / this.W - 0.5) * this.size[0], 0, (0.5 - v / this.H) * this.size[1]);
    return p.applyMatrix4(this.group.matrixWorld);
  }
  commit(unroll = 1) {
    this.tex.needsUpdate = true; this.uni.uP.value = clamp(unroll);
    const H = this.size[1], z = H / 2 - H * clamp(unroll), r = 0.02 + 0.07 * (1 - clamp(unroll));
    this.roll.visible = unroll > 0.001 && unroll < 0.999; this.roll.scale.set(1, r, r); this.roll.position.set(0, r, z);
    this.group.visible = unroll > 0.001;
  }
}
