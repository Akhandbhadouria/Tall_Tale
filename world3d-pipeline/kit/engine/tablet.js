// Tablet Sketch Explainer (Lemo-Opuscar style "ipad-sketch", grammar only): when a story needs to explain a piece
// of logic, the film cuts from the 3D world to ONE cream drawing page that fills the frame while the narrator explains.
//   - line first, colour second: graphite pencil marks (grain-broken, slight wobble, never boiling), then flat colour
//     blocks shifted down-right off the line, ragged, multiplied UNDER the pencil, revealed in back-and-forth strokes
//   - system colours: graphite #43362E, construction #A8998A, coral #DC6A4C for the explaining marks (arrows,
//     dimensions, balloons, ticks, the number that matters), mustard #F1C04F under the key word
//   - the canvas moves, the marks don't: two-finger gestures (pan / pinch / turn 1-4 deg) that settle with momentum,
//     a punch-in on the verdict, the whole page at the end, then a pinch-out back to the world
//   - a clean stylus rides the mark being made and lifts away between marks
// It reuses the Blueprint item API (line, arc, text, arrow, dim, balloon, hatch, stick, note, verdict), so the same
// story.json explainer items draw here; items may add `fill` (a colour block) and the new type `blob` (polygon + fill).
import * as THREE from 'three';
import { Blueprint } from './blueprint.js';
import { fbm2, rng, clamp } from './noise.js';

const PAPER = '#F3EADB', GRAPH = '#43362E', LIGHT = '#A8998A', CORAL = '#DC6A4C', MUSTARD = '#F1C04F';
const easeG = (u) => 1 - Math.pow(1 - clamp(u), 3.2);   // a gesture: quick start, settles with momentum

export class Tablet extends Blueprint {
  constructor(scene, o = {}) {
    super(scene, { ...o, device: true });
    this.isTablet = true; this.group = new THREE.Group(); scene.add(this.group);
    this.col = document.createElement('canvas'); this.col.width = this.W; this.col.height = this.H; this.gc = this.col.getContext('2d');
    this.paper = this.paintPaper(); this.grain = this.paintGrain();
    const SW = o.screen?.[0] ?? 720, SH = o.screen?.[1] ?? 1280;
    this.out = document.createElement('canvas'); this.out.width = SW * 2; this.out.height = SH * 2;   // 2x buffer: the camera scales it, grain stays crisp
    Object.assign(this.out.style, { position: 'absolute', left: 0, top: 0, width: SW + 'px', height: SH + 'px', pointerEvents: 'none', display: 'none' });
    document.body.appendChild(this.out); this.go = this.out.getContext('2d'); this.SW = SW; this.SH = SH;
    this.tip = null; this.seedN = 0;
  }
  paintPaper() {   // cream canvas: fine value noise + a slow mottle, anchored to the page
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d');
    g.fillStyle = PAPER; g.fillRect(0, 0, this.W, this.H);
    const img = g.getImageData(0, 0, this.W, this.H), d = img.data, R = rng(9);
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const i = (y * this.W + x) * 4, m = fbm2(x * 0.004, y * 0.004, 3, 2) * 10 + (R() - 0.5) * 9;
      d[i] += m; d[i + 1] += m; d[i + 2] += m * 0.9;
    }
    g.putImageData(img, 0, 0); return c;
  }
  paintGrain() {   // paper tooth: specks that knock holes in light pencil (destination-out over the graphite layer)
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d'), R = rng(23);
    for (let i = 0; i < 90000; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + R() * 0.55})`; g.fillRect(R() * this.W, R() * this.H, 1 + R() * 1.6, 1 + R() * 1.2); }
    return c;
  }
  async loadFonts(base = 'engine/fonts/') { await super.loadFonts(base); }
  // ---- per frame: the page is redrawn from scratch (marks are a pure function of t) ----
  begin() {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, this.W, this.H); g.lineCap = 'round'; g.lineJoin = 'round';
    this.gc.clearRect(0, 0, this.W, this.H); this.tip = null; this.seedN = 0;
  }
  ink() { return this.channel === 'amber' ? CORAL : this.channel === 'light' ? LIGHT : GRAPH; }
  nib(x, y) { this.tip = [x, y]; }
  // pencil line: the polyline gets a slow wobble along its normal (seeded per mark, so finished marks never boil),
  // drawn as a soft wide pass + a sharper core so pressure reads; the grain pass later breaks its edges
  line(pts, p, w = 3.2, dash = null) {
    p = clamp(p); const seed = ++this.seedN; if (p <= 0 || pts.length < 2) return;
    const dense = []; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 14)); for (let k = 0; k < n; k++) dense.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); }
    dense.push(pts[pts.length - 1]);
    let tot = 0; const acc = [0]; for (let i = 1; i < dense.length; i++) { tot += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]); acc.push(tot); }
    const wob = dense.map(([x, y], i) => { const j = Math.min(i, dense.length - 2), dx = dense[j + 1][0] - dense[j][0], dy = dense[j + 1][1] - dense[j][1], L = Math.hypot(dx, dy) || 1, a = fbm2(acc[i] * 0.012 + seed * 3.1, seed, 2, 3) * 3.2; return [x - dy / L * a, y + dx / L * a]; });
    const end = tot * p, g = this.g; g.save(); g.strokeStyle = this.ink(); if (dash) g.setLineDash(dash);
    for (const [lw, al] of [[w * 1.9, 0.28], [w * 1.05, 0.92]]) {
      g.lineWidth = lw; g.globalAlpha = al; g.beginPath(); g.moveTo(...wob[0]); let hx = wob[0][0], hy = wob[0][1];
      for (let i = 1; i < wob.length; i++) { if (acc[i] > end) { const f = (end - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1]); hx = wob[i - 1][0] + (wob[i][0] - wob[i - 1][0]) * f; hy = wob[i - 1][1] + (wob[i][1] - wob[i - 1][1]) * f; g.lineTo(hx, hy); break; } hx = wob[i][0]; hy = wob[i][1]; g.lineTo(hx, hy); }
      g.stroke(); if (lw < w * 1.5 && p < 0.995) this.nib(hx, hy);
    }
    g.restore();
  }
  text(s, x, y, p, { size = 40, align = 'left', weight = '' } = {}) {
    p = clamp(p); if (p <= 0) return; const g = this.g, n = Math.ceil(s.length * p);
    g.save(); g.font = `${weight || 700} ${size * 1.08}px BPHand`; g.textBaseline = 'alphabetic'; g.fillStyle = this.ink();
    const full = g.measureText(s).width, x0 = align === 'center' ? x - full / 2 : align === 'right' ? x - full : x, part = s.slice(0, n);
    g.textAlign = 'left'; g.fillText(part, x0, y); if (p < 0.995) this.nib(x0 + g.measureText(part).width, y - size * 0.3);
    g.restore();
  }
  arrow(a, b, p, w = 4, head = 22) {   // a hand-drawn arrow: shaft then two separate head strokes
    p = clamp(p); if (p <= 0) return; const e = [a[0] + (b[0] - a[0]) * Math.min(1, p * 1.25), a[1] + (b[1] - a[1]) * Math.min(1, p * 1.25)];
    this.line([a, e], 1, w); if (p < 0.8) return; const q = (p - 0.8) / 0.2, ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (const s of [-1, 1]) this.line([b, [b[0] - Math.cos(ang + s * 0.45) * head * 1.2, b[1] - Math.sin(ang + s * 0.45) * head * 1.2]], q, w);
  }
  // colour block: the shape shifted down-right off the line, edge ragged by noise, filled by back-and-forth strokes
  block(poly, colour, p, seed = 1, o = {}) {
    p = clamp(p); if (p <= 0 || poly.length < 3) return;
    const g = this.gc, dx = o.dx ?? 9, dy = o.dy ?? 9, R = rng(seed * 13 + 1);
    const rag = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 18)); for (let k = 0; k < n; k++) { const u = k / n, j = (R() - 0.5) * 7; rag.push([a[0] + (b[0] - a[0]) * u + dx + j, a[1] + (b[1] - a[1]) * u + dy + j]); } }
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of rag) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    g.save(); g.beginPath(); rag.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
    const ang = o.ang ?? -0.5, sp = o.sp ?? 26, ca = Math.cos(ang), sa = Math.sin(ang), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, span = Math.hypot(x1 - x0, y1 - y0) / 2 + 20;
    const rows = Math.ceil(span * 2 / sp), total = rows * p; g.strokeStyle = colour; g.lineWidth = sp * 1.35; g.lineCap = 'round'; g.globalAlpha = o.a ?? 0.92;
    for (let r = 0; r < Math.ceil(total); r++) {   // boustrophedon colouring path; the last row is part-done
      const v = -span + (r + 0.5) * sp, f = Math.min(1, total - r), dir = r % 2 ? -1 : 1, u0 = -span * dir, u1 = u0 + 2 * span * dir * f;
      const P = (u) => [cx + ca * u - sa * v, cy + sa * u + ca * v];
      g.beginPath(); g.moveTo(...P(u0)); g.lineTo(...P(u1)); g.stroke();
      if (f < 1) this.nib(...P(u1));
    }
    g.restore();
    if (o.shade) this.block(poly.map(([x, y]) => [x + 10, y + 14]), o.shade, p * 0.9, seed + 7, { dx, dy, a: 0.35, sp: 30, ang: ang + 0.3 });
  }
  hatch(x0, y0, x1, y1, p, sp = 12, w = 1.4) { const ch = this.channel; this.channel = 'light'; super.hatch(x0, y0, x1, y1, p, sp * 1.4, w); this.channel = ch; }
  stamp(s, x, y, ang, p) {   // the verdict, tablet way: a mustard block wipes under the word, the word is written in coral, a coral ring
    if (p <= 0) return; const g = this.g; g.save(); g.font = `700 110px BPHand`; const w = g.measureText(s).width; g.restore();
    const box = [[x - w / 2 - 30, y - 70], [x + w / 2 + 30, y - 70], [x + w / 2 + 30, y + 40], [x - w / 2 - 30, y + 40]];
    this.block(box, MUSTARD, clamp(p * 2.2), 77, { sp: 34, ang: 0 });
    const ch = this.channel; this.channel = 'amber';
    this.text(s, x, y + 20, clamp(p * 2 - 0.3), { size: 104, align: 'center' });
    const pts = []; for (let i = 0; i <= 70; i++) { const a = -2.6 + i / 70 * 6.6, rr = 1 + 0.05 * Math.sin(i * 0.4); pts.push([x + Math.cos(a) * (w / 2 + 70) * rr, y - 15 + Math.sin(a) * 105 * rr]); }
    this.line(pts, clamp(p * 1.6 - 0.6), 6); this.channel = ch;
  }
  hud() {}
  view(u, v, h) { return { pos: new THREE.Vector3(0, 50, 0), look: new THREE.Vector3(), fov: 40 }; }
  commit() {}
  // ---- composite to the screen overlay: paper -> colour (multiply) -> graphite with paper tooth -> stylus ----
  // cam: { x, y, s, rot } page centre in canvas units, scale (screen px per canvas unit), rotation; show 0..1 (pinch in/out)
  present(t, cam, show, out = 1) {
    const o = this.out, g = this.go;
    if (show <= 0.001 || out <= 0.001) { o.style.display = 'none'; return; }
    o.style.display = 'block'; o.style.opacity = out < 1 ? (out * out * (3 - 2 * out)).toFixed(3) : '1';   // leaving: the page dissolves back into the world
    const SW = o.width, SH = o.height, k = 2;   // 2x buffer
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SW, SH);
    // pinch in from the middle of the frame: the page grows from a small turned card to the full gesture camera
    const ps = 0.42 + 0.58 * easeG(show), prot = (1 - easeG(show)) * 0.09;
    g.save(); g.translate(SW / 2, SH / 2); g.rotate(prot + cam.rot); g.scale(cam.s * k * ps, cam.s * k * ps); g.translate(-cam.x, -cam.y);
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 40 * (1 - show) + 6; g.shadowOffsetY = 10;
    g.fillStyle = PAPER; g.fillRect(-1200, -2000, this.W + 2400, this.H + 4000);   // the canvas runs past the page: no edge in frame
    g.shadowColor = 'transparent'; g.drawImage(this.paper, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.drawImage(this.col, 0, 0);
    g.globalCompositeOperation = 'source-over';
    const gc = this.g; gc.save(); gc.setTransform(1, 0, 0, 1, 0, 0); gc.globalCompositeOperation = 'destination-out'; gc.globalAlpha = 0.55; gc.drawImage(this.grain, 0, 0); gc.restore();
    g.drawImage(this.cv, 0, 0);
    if (this.tip) {   // the stylus: a slim rounded pen riding the mark, tip on the paper
      const [x, y] = this.tip; g.save(); g.translate(x, y); g.rotate(-0.62 - cam.rot); const L = 330 / Math.max(0.6, cam.s * 1.4);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.beginPath(); g.ellipse(L * 0.5 + 14, 20, L * 0.5, 9, 0.05, 0, 7); g.fill();
      g.fillStyle = '#f7f7f5'; g.strokeStyle = '#2c2622'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(26, -7); g.lineTo(L, -11); g.arcTo(L + 14, -11, L + 14, 0, 11); g.arcTo(L + 14, 11, L, 11, 11); g.lineTo(26, 7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#c9c7c2'; g.fillRect(L * 0.72, -11, 8, 22); g.fillStyle = '#2c2622'; g.beginPath(); g.moveTo(0, 0); g.lineTo(10, -3); g.lineTo(10, 3); g.closePath(); g.fill();
      g.restore();
    }
    g.restore();
    // a light screen-space corner falloff only
    const vg = g.createRadialGradient(SW / 2, SH / 2, SH * 0.35, SW / 2, SH / 2, SH * 0.75); vg.addColorStop(0, 'rgba(60,40,20,0)'); vg.addColorStop(1, `rgba(60,40,20,${0.16 * show})`);
    g.fillStyle = vg; g.fillRect(0, 0, SW, SH);
  }
}
