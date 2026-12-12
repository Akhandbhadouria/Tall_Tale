// Set surfaces, part 2 (toon-sets skill): the materials the reference sets are made of that paint.ts doesn't have.
// Each painter draws three seeded canvases: colour, height (bump) and roughness, so gloss changes ACROSS a surface
// (wet pools on mud, scuffs on glossy tiles, oily seams on metal): the references never have one roughness per
// object. surface() also takes paint.ts's kinds (brick, plaster, cobbles, tiles, wood, stone, burlap, grass, slabs) and
// hands them on, so a set needs one function. Every texture is anisotropic x16 and sized for 1080 x 1920 close-ups.
import * as THREE from 'three';
import { paint, PaintOpts, Surface } from '../paint';
import { rng } from '../util';

type Ctx = CanvasRenderingContext2D;
type R = () => number;

/** '#rrggbb' + alpha -> a canvas colour, with an optional value multiplier (k). Canvases work in sRGB: no conversion. */
export function css(hex: string, a = 1, k = 1) {
  const n = parseInt(hex.replace('#', ''), 16);
  const ch = (s: number) => Math.round(Math.min(255, ((n >> s) & 255) * k));
  return `rgba(${ch(16)},${ch(8)},${ch(0)},${a})`;
}
/** A colour nudged in value (v) and hue (h): the per-tile, per-panel variation that kills the copy-paste look. */
export function jitter(hex: string, r: R, v = 0.1, h = 0.02) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL((hsl.h + (r() - 0.5) * 2 * h + 1) % 1, hsl.s, THREE.MathUtils.clamp(hsl.l * (1 + (r() - 0.5) * 2 * v), 0, 1));
  return '#' + c.getHexString();
}
const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;

interface Sheets { c: Ctx; b: Ctx; g: Ctx; W: number; H: number; r: R }

/** Draw at (x, y) and its wrapped copies so the sheet tiles without a seam. */
function wrap(W: number, H: number, x: number, y: number, rad: number, f: (x: number, y: number) => void) {
  for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
    const px = x + dx, py = y + dy;
    if (px + rad > 0 && px - rad < W && py + rad > 0 && py - rad < H) f(px, py);
  }
}
/** Soft stains: low-frequency mottling (the main reason a surface stops reading as a fill). */
function stains(c: Ctx, s: Sheets, n: number, rmin: number, rmax: number, tones: string[], alpha: number) {
  const { W, H, r } = s;
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, rad = rmin + r() * (rmax - rmin), tone = tones[Math.floor(r() * tones.length)];
    const a = alpha * (0.4 + r() * 0.6), sx = 0.5 + r();
    wrap(W, H, x, y, rad * 1.6, (px, py) => {
      c.save(); c.translate(px, py); c.scale(sx, 1 / sx);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      gr.addColorStop(0, tone.startsWith('rgba') ? tone.replace(/[\d.]+\)$/, `${a})`) : css(tone, a));
      gr.addColorStop(1, tone.startsWith('rgba') ? tone.replace(/[\d.]+\)$/, '0)') : css(tone, 0));
      c.fillStyle = gr; c.fillRect(-rad, -rad, rad * 2, rad * 2); c.restore();
    });
  }
}
function speckle(c: Ctx, s: Sheets, n: number, size: number, tones: string[], alpha: number) {
  const { W, H, r } = s;
  for (let i = 0; i < n; i++) {
    const tone = tones[Math.floor(r() * tones.length)];
    c.fillStyle = tone.startsWith('rgb') ? tone : css(tone, alpha * (0.3 + r() * 0.7));
    const z = size * (0.4 + r());
    c.fillRect(r() * W, r() * H, z, z);
  }
}
/** An irregular closed blob (a stone, a puddle, a patch). */
function blob(c: Ctx, x: number, y: number, rx: number, ry: number, r: R, jag = 0.2, pts = 14) {
  const ph = r() * 6.28, k = [r(), r(), r()];
  c.beginPath();
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const m = 1 + jag * (Math.sin(a * 2 + ph) * k[0] + 0.7 * Math.sin(a * 3 + ph * 1.7) * k[1] + 0.4 * Math.sin(a * 5 + ph * 2.3) * k[2]);
    const px = x + Math.cos(a) * rx * m, py = y + Math.sin(a) * ry * m;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
}
/** A hairline crack: a random walk with branches. */
function crack(c: Ctx, x: number, y: number, len: number, r: R, col: string, w = 1.2, branch = 2) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  let a = r() * Math.PI * 2;
  c.beginPath(); c.moveTo(x, y);
  for (let i = 0; i < len / 6; i++) {
    a += (r() - 0.5) * 0.9; x += Math.cos(a) * 6; y += Math.sin(a) * 6; c.lineTo(x, y);
    if (branch > 0 && r() < 0.06) { c.stroke(); crack(c, x, y, len * 0.4, r, col, w * 0.7, branch - 1); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); }
  }
  c.stroke();
}
function fill(s: Sheets, base: string, height = 128, rough = 200) {
  s.c.fillStyle = css(base); s.c.fillRect(0, 0, s.W, s.H);
  s.b.fillStyle = grey(height); s.b.fillRect(0, 0, s.W, s.H);
  s.g.fillStyle = grey(rough); s.g.fillRect(0, 0, s.W, s.H);
}

// ---------------------------------------------------------------------------------------- the painters

/** Riveted metal wall panels (ref 1): per-panel tone, bevelled seams (a dark groove with a lit lip), rivets along the
 *  edges, brushed streaks, oily grime at the seams (glossier), scratches. One sheet = 2 x 2 panels. */
function metal(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 128, 120);
  const n = 2, pw = W / n, ph = H / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = i * pw, y = j * ph;
    c.fillStyle = css(jitter(base, r, 0.12, 0.01)); c.fillRect(x, y, pw, ph);
    g.fillStyle = grey(100 + Math.floor(r() * 50)); g.fillRect(x, y, pw, ph);
    // brushed streaks
    for (let k = 0; k < 60; k++) {
      const yy = y + r() * ph;
      c.fillStyle = css(r() < 0.5 ? '#ffffff' : '#000000', 0.025); c.fillRect(x, yy, pw, 1 + r() * 2);
    }
    // a raised panel face: bump plateau inside a chamfer
    const m = 10;
    b.fillStyle = grey(150); b.fillRect(x + m, y + m, pw - 2 * m, ph - 2 * m);
    b.fillStyle = grey(140); b.fillRect(x + m - 4, y + m - 4, pw - 2 * m + 8, 4); // chamfer top
    // the seam: dark groove, a lit lip on its lower edge
    c.fillStyle = css('#000000', 0.55); c.fillRect(x, y, pw, 3); c.fillRect(x, y, 3, ph);
    c.fillStyle = css('#ffffff', 0.12); c.fillRect(x + 3, y + 3, pw - 3, 2); c.fillRect(x + 3, y + 3, 2, ph - 3);
    b.fillStyle = grey(40); b.fillRect(x, y, pw, 4); b.fillRect(x, y, 4, ph);
    // rivets along all four edges, every ~5 % of the panel
    const step = pw / 16;
    for (let k = 0.5; k < 16; k++) for (const [rx, ry] of [[x + k * step, y + 18], [x + k * step, y + ph - 18], [x + 18, y + k * (ph / 16)], [x + pw - 18, y + k * (ph / 16)]]) {
      const gr = b.createRadialGradient(rx, ry, 0, rx, ry, 6);
      gr.addColorStop(0, grey(235)); gr.addColorStop(1, grey(150));
      b.fillStyle = gr; b.beginPath(); b.arc(rx, ry, 6, 0, 7); b.fill();
      c.fillStyle = css('#000000', 0.35); c.beginPath(); c.arc(rx + 1.5, ry + 2, 5.5, 0, 7); c.fill();
      c.fillStyle = css(jitter(base, r, 0.25), 1); c.beginPath(); c.arc(rx, ry, 4.5, 0, 7); c.fill();
      c.fillStyle = css('#ffffff', 0.35); c.beginPath(); c.arc(rx - 1.5, ry - 1.5, 1.6, 0, 7); c.fill();
    }
    // grime gathers in the seams and runs down; it is oily (glossier)
    const gr = c.createLinearGradient(0, y + ph - 60, 0, y + ph);
    gr.addColorStop(0, css('#000000', 0)); gr.addColorStop(1, css('#000000', 0.22));
    c.fillStyle = gr; c.fillRect(x, y + ph - 60, pw, 60);
    g.fillStyle = grey(70, 0.6); g.fillRect(x, y + ph - 30, pw, 30);
  }
  for (let k = 0; k < 40; k++) crack(c, r() * W, r() * H, 20 + r() * 40, r, css('#ffffff', 0.08), 1, 0); // scratches
  stains(c, s, 10, 60, 200, ['#000000'], 0.12);
}

/** Glossy checker tiles (ref 1): two tile colours, grout, per-tile tone, hairline cracks on a few, scuffed (rougher)
 *  traffic patches. Low roughness so the floor mirrors the room at grazing angles. One sheet = 4 x 4 tiles. */
function checker(s: Sheets, base: string, alt = '#151515') {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 140, 40);
  const n = 4, t = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const col = (i + j) % 2 ? alt : base;
    c.fillStyle = css(jitter(col, r, 0.06)); c.fillRect(i * t, j * t, t, t);
    g.fillStyle = grey(25 + Math.floor(r() * 30)); g.fillRect(i * t, j * t, t, t);
    if (r() < 0.3) crack(c, i * t + r() * t, j * t + r() * t, 60 + r() * 120, r, (i + j) % 2 ? css('#ffffff', 0.18) : css('#000000', 0.25), 1.1);
  }
  c.strokeStyle = css('#6a6a6a', 0.9); c.lineWidth = 3; b.strokeStyle = grey(60); b.lineWidth = 5; g.strokeStyle = grey(200); g.lineWidth = 5;
  for (let k = 0; k <= n; k++) for (const ctx of [c, b, g]) {
    ctx.beginPath(); ctx.moveTo(k * t, 0); ctx.lineTo(k * t, H); ctx.moveTo(0, k * t); ctx.lineTo(W, k * t); ctx.stroke();
  }
  stains(g, s, 10, 80, 220, ['rgba(160,160,160,1)'], 0.5); // scuffs: rougher patches where feet go
  stains(c, s, 8, 60, 160, ['#7a6a5a'], 0.06);
}

/** Churned mud with craters' pools (refs 8, 9, 14): mottled earth, ruts, pebbles and puddles. Puddles are dark,
 *  flat and nearly mirror-smooth (roughness ~0.05), with a pale wet rim: they pick up the sky from the env map. */
function mud(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 128, 235);
  stains(c, s, 40, 40, 200, [jitter(base, r, 0.3), '#2a1c12', '#c9a77a'], 0.35);
  stains(b, s, 40, 30, 160, ['rgba(80,80,80,1)', 'rgba(190,190,190,1)'], 0.5);
  for (let i = 0; i < 26; i++) { // ruts and boot-churn: curved dark strokes with a lit edge
    const x = r() * W, y = r() * H, a = r() * Math.PI, l = 80 + r() * 200;
    for (const [ctx, colr, off, w] of [[c, css('#1e140c', 0.35), 0, 6], [c, css('#e8cfa6', 0.18), 4, 2], [b, grey(70, 0.8), 0, 8]] as [Ctx, string, number, number][]) {
      ctx.strokeStyle = colr; ctx.lineWidth = w; ctx.beginPath();
      ctx.moveTo(x + off, y + off); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 60, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
  }
  for (let i = 0; i < 260; i++) { // pebbles
    const x = r() * W, y = r() * H, rad = 2 + r() * 6;
    blob(c, x, y, rad, rad * 0.8, r); c.fillStyle = css(jitter('#8a7a68', r, 0.3)); c.fill();
    blob(b, x, y, rad, rad * 0.8, r); b.fillStyle = grey(200); b.fill();
  }
  for (let i = 0; i < 7; i++) { // puddles
    const x = r() * W, y = r() * H, rx = 40 + r() * 110, ry = rx * (0.4 + r() * 0.5);
    wrap(W, H, x, y, rx * 1.4, (px, py) => {
      blob(c, px, py, rx * 1.15, ry * 1.15, r, 0.25); c.fillStyle = css('#3a2a1c', 0.5); c.fill();
      blob(c, px, py, rx, ry, r, 0.25); c.fillStyle = css('#1a1612', 0.92); c.fill();
      blob(g, px, py, rx * 1.15, ry * 1.15, r, 0.25); g.fillStyle = grey(120); g.fill();
      blob(g, px, py, rx, ry, r, 0.25); g.fillStyle = grey(10); g.fill();
      blob(b, px, py, rx * 1.1, ry * 1.1, r, 0.25); b.fillStyle = grey(90); b.fill();
    });
  }
}

/** Soil strata for cutaways (ref 11): wavy horizontal bands (dark topsoil, cracked clay, pebbly gravel, sand), roots
 *  near the top. Use on a vertical face with the sheet's top at ground level (tile 3 m tall). */
function strata(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 128, 240);
  const bands = [[0, 0.08, '#4a3020'], [0.08, 0.3, jitter(base, r, 0.08)], [0.3, 0.55, '#c99a58'], [0.55, 0.72, '#b88a52'], [0.72, 1.0, '#e0c79a']] as [number, number, string][];
  const edge = (k: number, x: number) => k * H + 10 * Math.sin((x / W) * Math.PI * 2 * 3 + k * 9) + 5 * Math.sin((x / W) * Math.PI * 2 * 7 + k * 3);
  for (const [a, z, col] of bands) {
    c.fillStyle = css(col); c.beginPath(); c.moveTo(0, edge(a, 0));
    for (let x = 0; x <= W; x += 8) c.lineTo(x, edge(a, x));
    for (let x = W; x >= 0; x -= 8) c.lineTo(x, edge(z, x));
    c.fill();
    c.strokeStyle = css('#000000', 0.25); c.lineWidth = 3; c.beginPath(); c.moveTo(0, edge(a, 0));
    for (let x = 0; x <= W; x += 8) c.lineTo(x, edge(a, x));
    c.stroke();
  }
  // cracked clay: polygon cells in band 2
  for (let i = 0; i < 40; i++) {
    const x = r() * W, y = (0.3 + r() * 0.24) * H;
    c.strokeStyle = css('#5a3a1a', 0.55); c.lineWidth = 2; c.beginPath();
    let px = x, py = y; c.moveTo(px, py);
    for (let k = 0; k < 4; k++) { px += (r() - 0.5) * 90; py += (r() - 0.5) * 40; c.lineTo(px, py); }
    c.stroke();
    b.strokeStyle = grey(70); b.lineWidth = 3; b.beginPath(); b.moveTo(x, y); b.lineTo(px, py); b.stroke();
  }
  for (let i = 0; i < 500; i++) { // pebbles, denser low
    const y = Math.pow(r(), 0.6) * H, x = r() * W, rad = 2 + r() * 7;
    blob(c, x, y, rad, rad * 0.7, r); c.fillStyle = css(jitter('#e6d2b0', r, 0.3)); c.fill();
    c.fillStyle = css('#000000', 0.3); blob(c, x + 1.5, y + 2, rad, rad * 0.4, r); c.fill();
    blob(b, x, y, rad, rad * 0.7, r); b.fillStyle = grey(210); b.fill();
  }
  for (let i = 0; i < 14; i++) crack(c, r() * W, 0.02 * H, 60 + r() * 120, r, css('#2a1a10', 0.6), 2.2, 2); // roots
  stains(c, s, 20, 40, 160, ['#000000', '#ffffff'], 0.06);
}

/** Speckled commercial carpet (ref 6): dense multi-colour flecks, matte. */
function carpet(s: Sheets, base: string) {
  fill(s, base, 128, 250);
  speckle(s.c, s, 26000, 2.2, ['#ffffff', '#9ab0ff', jitter(base, s.r, 0.5), '#0a1030'], 0.55);
  speckle(s.b, s, 12000, 2, ['rgba(170,170,170,1)', 'rgba(90,90,90,1)'], 1);
  stains(s.c, s, 12, 80, 260, ['#000000'], 0.08);
}

/** Quilted diamond padding (ref 5): puffy diamonds, stitched seams with a button at each crossing. */
function quilt(s: Sheets, base: string) {
  const { c, b, g, W, H } = s;
  fill(s, base, 110, 215);
  const n = 6, t = W / n;
  for (let i = -1; i <= n; i++) for (let j = -1; j <= n * 2; j++) {
    const cx = (i + (j % 2 ? 0.5 : 0)) * t, cy = (j * t) / 2;
    const gr = b.createRadialGradient(cx, cy, 0, cx, cy, t * 0.55);
    gr.addColorStop(0, grey(210)); gr.addColorStop(1, grey(90));
    b.fillStyle = gr; b.beginPath(); b.moveTo(cx, cy - t / 2); b.lineTo(cx + t / 2, cy); b.lineTo(cx, cy + t / 2); b.lineTo(cx - t / 2, cy); b.closePath(); b.fill();
    const gc = c.createRadialGradient(cx - t * 0.1, cy - t * 0.12, 0, cx, cy, t * 0.55);
    gc.addColorStop(0, css('#ffffff', 0.16)); gc.addColorStop(1, css('#000000', 0.22));
    c.fillStyle = gc; c.beginPath(); c.moveTo(cx, cy - t / 2); c.lineTo(cx + t / 2, cy); c.lineTo(cx, cy + t / 2); c.lineTo(cx - t / 2, cy); c.closePath(); c.fill();
    c.fillStyle = css('#000000', 0.45); c.beginPath(); c.arc(cx, cy - t / 2, 3.5, 0, 7); c.fill();
  }
  c.strokeStyle = css('#000000', 0.25); c.setLineDash([6, 5]); c.lineWidth = 1.5;
  for (let k = -n; k <= 2 * n; k++) {
    c.beginPath(); c.moveTo(k * t, 0); c.lineTo(k * t + H, H); c.stroke();
    c.beginPath(); c.moveTo(k * t, 0); c.lineTo(k * t - H, H); c.stroke();
  }
  c.setLineDash([]);
  g.fillStyle = grey(220); g.fillRect(0, 0, W, H);
}

/** Perforated deck plate (ref 5's floor): a hole grid in a slightly glossy sheet, with scuffs. */
function perforated(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 150, 150);
  const n = 32, t = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x = (i + 0.5) * t, y = (j + 0.5) * t;
    c.fillStyle = css('#000000', 0.55); c.beginPath(); c.arc(x, y, t * 0.22, 0, 7); c.fill();
    c.fillStyle = css('#ffffff', 0.15); c.beginPath(); c.arc(x - 1, y - 1.5, t * 0.22, Math.PI, Math.PI * 1.6); c.fill();
    b.fillStyle = grey(40); b.beginPath(); b.arc(x, y, t * 0.22, 0, 7); b.fill();
  }
  stains(g, s, 12, 60, 200, ['rgba(220,220,220,1)'], 0.5);
  stains(c, s, 10, 60, 200, ['#000000'], 0.1);
  for (let k = 0; k < 30; k++) crack(c, r() * W, r() * H, 30 + r() * 40, r, css('#ffffff', 0.08), 1, 0);
}

/** Pavement slabs (ref 17's sidewalk): poured slabs with saw-cut joints, speckle, gum spots and stains. */
function concrete(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 140, 215);
  speckle(c, s, 14000, 2, ['#ffffff', '#5a5a5a', jitter(base, r, 0.3)], 0.35);
  stains(c, s, 18, 50, 220, ['#4a4440', '#ffffff'], 0.12);
  const n = 2, t = W / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = css(jitter(base, r, 0.05), 0.4); c.fillRect(i * t, j * t, t, t); }
  for (let k = 0; k <= n; k++) for (const [ctx, col, w] of [[c, css('#2a2826', 0.7), 4], [b, grey(40), 6]] as [Ctx, string, number][]) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(k * t, 0); ctx.lineTo(k * t, H); ctx.moveTo(0, k * t); ctx.lineTo(W, k * t); ctx.stroke();
  }
  for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H; c.fillStyle = css('#2a2a2a', 0.35); blob(c, x, y, 4 + r() * 5, 4 + r() * 4, r); c.fill(); }
  for (let i = 0; i < 6; i++) crack(c, r() * W, r() * H, 80 + r() * 140, r, css('#1a1a1a', 0.45), 1.4);
  stains(g, s, 8, 60, 180, ['rgba(120,120,120,1)'], 0.6);
}

/** Road asphalt (ref 17): dark aggregate speckle, tar-sealed cracks (glossy black lines), oil stains. */
function asphalt(s: Sheets, base: string) {
  const { c, g, W, H, r } = s;
  fill(s, base, 128, 225);
  speckle(c, s, 40000, 1.8, ['#a8a49c', '#1a1a1a', '#6a665e'], 0.45);
  speckle(s.b, s, 30000, 1.8, ['rgba(200,200,200,1)', 'rgba(60,60,60,1)'], 1);
  stains(c, s, 20, 60, 240, ['#000000', '#8a8680'], 0.12);
  for (let i = 0; i < 10; i++) { const x = r() * W, y = r() * H; crack(c, x, y, 120 + r() * 200, r, css('#0a0a0a', 0.85), 4, 1); crack(g, x, y, 0, r, grey(60), 4, 0); }
  stains(g, s, 6, 60, 160, ['rgba(80,80,80,1)'], 0.7); // oil: glossier
}

/** Tent canvas (ref 10): a soft weave, faded patches, a stitched seam every half sheet. */
function canvas(s: Sheets, base: string) {
  const { c, b, W, H, r } = s;
  fill(s, base, 128, 245);
  for (let y = 0; y < H; y += 3) { c.fillStyle = css('#000000', 0.03 + 0.02 * r()); c.fillRect(0, y, W, 1); }
  for (let x = 0; x < W; x += 3) { c.fillStyle = css('#ffffff', 0.02 + 0.02 * r()); c.fillRect(x, 0, 1, H); }
  stains(c, s, 18, 60, 220, ['#ffffff', '#5a4a30'], 0.14);
  for (const x of [0, W / 2]) {
    c.fillStyle = css('#000000', 0.18); c.fillRect(x, 0, 8, H);
    b.fillStyle = grey(170); b.fillRect(x + 2, 0, 4, H);
    c.strokeStyle = css('#3a3020', 0.5); c.setLineDash([7, 6]); c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(x + 14, 0); c.lineTo(x + 14, H); c.stroke(); c.setLineDash([]);
  }
}

/** Fibrous bark (ref 8's giant trunk): deep vertical grooves that wander and split, lit ridges, knots. Map it with the
 *  sheet's v along the trunk. */
function bark(s: Sheets, base: string) {
  const { c, b, W, H, r } = s;
  fill(s, base, 150, 230);
  for (let i = 0; i < 70; i++) {
    const x = r() * W, w = 3 + r() * 9;
    // one wandering path, drawn three times: the dark groove, its lit ridge beside it, the groove in the bump
    const path: number[] = [];
    let xx = x;
    for (let y = -24; y <= H + 24; y += 24) { xx += (r() - 0.5) * 8; path.push(xx); }
    for (const [ctx, col, ww, off] of [[c, css('#1a120c', 0.75), w, 0], [c, css('#ffe9c8', 0.22), w * 0.3, w * 0.7], [b, grey(30), w * 1.3, 0]] as [Ctx, string, number, number][]) {
      ctx.strokeStyle = col; ctx.lineWidth = ww; ctx.beginPath();
      path.forEach((px, i) => (i ? ctx.lineTo(px + off, i * 24 - 24) : ctx.moveTo(px + off, -24)));
      ctx.stroke();
    }
  }
  for (let i = 0; i < 8; i++) { const x = r() * W, y = r() * H; blob(c, x, y, 16, 26, r); c.fillStyle = css('#1a120c', 0.7); c.fill(); blob(b, x, y, 16, 26, r); b.fillStyle = grey(40); b.fill(); }
  stains(c, s, 20, 40, 180, ['#ffffff', '#000000'], 0.1);
}

/** Woven wicker revetment (ref 15): horizontal withies over and under vertical stakes. */
function wicker(s: Sheets, base: string) {
  const { c, b, W, H, r } = s;
  fill(s, '#2a1e14', 60, 240);
  const rows = 40, h = H / rows, stakes = 8, sw = W / stakes;
  for (let j = 0; j < rows; j++) for (let i = 0; i < stakes; i++) {
    const over = (i + j) % 2 === 0, x = i * sw, y = j * h;
    const gr = c.createLinearGradient(0, y, 0, y + h);
    const col = jitter(base, r, 0.15);
    gr.addColorStop(0, css(col, 1, over ? 1.25 : 0.8)); gr.addColorStop(0.5, css(col, 1, over ? 1.05 : 0.7)); gr.addColorStop(1, css(col, 1, 0.5));
    c.fillStyle = gr; c.fillRect(x, y + 1, sw, h - 2);
    const gb = b.createLinearGradient(0, y, 0, y + h);
    gb.addColorStop(0, grey(over ? 170 : 120)); gb.addColorStop(0.5, grey(over ? 230 : 150)); gb.addColorStop(1, grey(90));
    b.fillStyle = gb; b.fillRect(x, y + 1, sw, h - 2);
  }
}

/** Sandstone cliff (canyon walls, mesas, quarry faces): thin wavy bands of reds and ochres, pale bed lines, vertical
 *  joint cracks with a lit edge, dark desert-varnish streaks running down from the bands, fine grit. Vertical faces
 *  with v = height in metres (tile 4 m). */
function cliff(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 140, 232);
  // beds: 9-14 bands of varied thickness, each its own red/ochre, edges wavy
  let y = 0;
  const tones = [base, jitter(base, r, 0.18, 0.03), '#c27a52', '#9a4a32', '#b8664a', '#d49468', '#8a4030'];
  while (y < H) {
    const h = H * (0.04 + r() * 0.1), col = tones[Math.floor(r() * tones.length)];
    const ph = r() * 9, amp = 3 + r() * 7;
    const edge = (x: number, yy: number) => yy + amp * Math.sin((x / W) * Math.PI * 2 * 2 + ph) + 2 * Math.sin((x / W) * Math.PI * 2 * 9 + ph * 2);
    c.fillStyle = css(col, 0.9); c.beginPath(); c.moveTo(0, edge(0, y));
    for (let x = 0; x <= W; x += 8) c.lineTo(x, edge(x, y));
    for (let x = W; x >= 0; x -= 8) c.lineTo(x, edge(x, y + h));
    c.fill();
    // the bed line: a pale lip on top, a dark undercut below (bump too)
    for (const [ctx, colr, off, w] of [[c, css('#f2c9a0', 0.45), 0, 2.5], [c, css('#3a1a10', 0.35), 4, 3], [b, grey(220), 0, 3], [b, grey(60), 4, 4]] as [Ctx, string, number, number][]) {
      ctx.strokeStyle = colr; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, edge(0, y) + off);
      for (let x = 0; x <= W; x += 8) ctx.lineTo(x, edge(x, y) + off);
      ctx.stroke();
    }
    y += h;
  }
  // desert varnish: dark streaks running down from random points
  for (let i = 0; i < 26; i++) {
    const x = r() * W, y0 = r() * H, len = 60 + r() * 260, w = 6 + r() * 22;
    const gr = c.createLinearGradient(0, y0, 0, y0 + len);
    gr.addColorStop(0, css('#2a140c', 0.32)); gr.addColorStop(1, css('#2a140c', 0));
    c.fillStyle = gr; c.fillRect(x - w / 2, y0, w, len);
  }
  // joints: near-vertical cracks, dark with a lit edge, deep in bump, rough in gloss
  for (let i = 0; i < 18; i++) {
    let x = r() * W, yy = r() * H * 0.4;
    const n = 6 + Math.floor(r() * 8);
    const pts: [number, number][] = [[x, yy]];
    for (let k = 0; k < n; k++) { x += (r() - 0.5) * 16; yy += 18 + r() * 40; pts.push([x, yy]); }
    for (const [ctx, colr, off, w] of [[c, css('#1e0c06', 0.6), 0, 3], [c, css('#f0b890', 0.35), 3, 1.5], [b, grey(30), 0, 5]] as [Ctx, string, number, number][]) {
      ctx.strokeStyle = colr; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pts[0][0] + off, pts[0][1]);
      for (const [px, py] of pts) ctx.lineTo(px + off, py);
      ctx.stroke();
    }
  }
  stains(c, s, 30, 40, 160, ['#5a2414', '#e0a070', jitter(base, r, 0.25)], 0.22);
  speckle(c, s, 5000, 2.2, ['#3a1a10', '#f0c8a0'], 0.35);
  speckle(b, s, 5000, 2.2, [grey(60, 0.6), grey(220, 0.6)], 1);
  g.globalAlpha = 1;
}

/** Organic hand-painted cavern / sandstone rock (zero horizontal zebra stripes): warm ochre & burnt-sienna mottling,
 *  irregular rock facets, and subtle dark fractures with lit lips. Use for caves, mines, and natural rock walls. */
function cavern(s: Sheets, base: string) {
  const { c, b, g, W, H, r } = s;
  fill(s, base, 136, 236);
  stains(c, s, 64, 50, 210, [base, jitter(base, r, 0.22, 0.025), '#c9884e', '#8e5128', '#d9a166', '#6b3c1c'], 0.34);
  stains(b, s, 52, 40, 180, ['rgba(78,78,78,1)', 'rgba(196,196,196,1)'], 0.45);
  for (let i = 0; i < 42; i++) {
    const x = r() * W, y = r() * H, rx = 28 + r() * 88, ry = 20 + r() * 68;
    const tone = jitter(base, r, 0.24, 0.02);
    wrap(W, H, x, y, Math.max(rx, ry) * 1.4, (px, py) => {
      blob(c, px, py, rx, ry, r, 0.28, 12);
      c.fillStyle = css(tone, 0.28); c.fill();
      blob(b, px, py, rx, ry, r, 0.28, 12);
      b.fillStyle = grey(r() < 0.5 ? 168 : 108, 0.45); b.fill();
    });
  }
  for (let i = 0; i < 24; i++) {
    const x = r() * W, y = r() * H, len = 70 + r() * 190;
    crack(c, x, y, len, r, css('#2b170b', 0.48), 2.2, 2);
    crack(c, x + 2.5, y + 1.5, len * 0.65, r, css('#f2c78e', 0.22), 1.2, 1);
    crack(b, x, y, len, r, grey(45), 3.2, 1);
  }
  speckle(c, s, 7000, 2.2, ['#3c1f0e', '#f0c690', '#9f6132'], 0.3);
  speckle(b, s, 5000, 2.2, [grey(70, 0.55), grey(210, 0.55)], 1);
  g.globalAlpha = 1;
}

const PAINTERS = {
  metal: { fn: metal, size: [1024, 1024], tile: 2.4, base: '#3a3d44', metalness: 0.35 },
  checker: { fn: checker, size: [1024, 1024], tile: 2.4, base: '#e8e6e0', metalness: 0 },
  mud: { fn: mud, size: [2048, 2048], tile: 8, base: '#8a6a48', metalness: 0 },
  strata: { fn: strata, size: [1024, 1024], tile: 3, base: '#7a5236', metalness: 0 },
  cliff: { fn: cliff, size: [1024, 1024], tile: 4, base: '#b0583a', metalness: 0 },
  cavern: { fn: cavern, size: [1024, 1024], tile: 4, base: '#b57440', metalness: 0 },
  carpet: { fn: carpet, size: [1024, 1024], tile: 2, base: '#2e3a78', metalness: 0 },
  quilt: { fn: quilt, size: [1024, 1024], tile: 1.6, base: '#c9cdd2', metalness: 0 },
  perforated: { fn: perforated, size: [1024, 1024], tile: 1.6, base: '#8e939a', metalness: 0.3 },
  concrete: { fn: concrete, size: [1024, 1024], tile: 3, base: '#b8b2a8', metalness: 0 },
  asphalt: { fn: asphalt, size: [2048, 2048], tile: 6, base: '#4a4946', metalness: 0 },
  canvas: { fn: canvas, size: [1024, 1024], tile: 2.5, base: '#d9cfb4', metalness: 0 },
  bark: { fn: bark, size: [1024, 1024], tile: 2.5, base: '#8a7356', metalness: 0 },
  wicker: { fn: wicker, size: [1024, 1024], tile: 1.5, base: '#9a7a4a', metalness: 0 },
} as const;
export type SetSurface = keyof typeof PAINTERS;
export type AnySurface = SetSurface | Surface;
export const SET_SURFACES = Object.keys(PAINTERS) as SetSurface[];

export interface SurfaceOpts extends PaintOpts {
  /** 0..1: wetter = glossier everywhere (rain, a hosed deck). Puddles on mud are always wet. */
  wet?: number;
  /** checker only: the second tile colour */
  alt?: string;
  /** override the metalness the kind comes with */
  metalness?: number;
  /** roughness multiplier on the painted roughness map (default 1) */
  roughK?: number;
}

const cache = new Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture; rough: THREE.CanvasTexture }>();
const mats = new Map<string, THREE.MeshStandardMaterial>();

function sheets(kind: SetSurface, base: string, seed: number, alt?: string) {
  const key = `${kind}|${base}|${seed}|${alt}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const p = PAINTERS[kind];
  const [W, H] = p.size;
  const mk = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return cv; };
  const [a, bb, gg] = [mk(), mk(), mk()];
  const s: Sheets = { c: a.getContext('2d')!, b: bb.getContext('2d')!, g: gg.getContext('2d')!, W, H, r: rng(seed * 7919 + kind.length) };
  if (kind === 'checker') checker(s, base, alt);
  else (p.fn as (s: Sheets, base: string) => void)(s, base);
  const tex = (cv: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    t.repeat.set(1 / p.tile, 1 / p.tile);
    return t;
  };
  const out = { map: tex(a, true), bump: tex(bb, false), rough: tex(gg, false) };
  cache.set(key, out);
  return out;
}

/** One function for every set surface: the kinds above, or paint.ts's (brick, plaster, cobbles, tiles, wood, stone,
 *  burlap, grass, slabs). UVs must be in metres (paint.ts boxUVs / planeUVs, or props.ts projectUVs). */
export function surface(kind: AnySurface, o: SurfaceOpts = {}): THREE.MeshStandardMaterial {
  if (!(kind in PAINTERS)) {
    const m = paint(kind as Surface, o);
    if (o.wet) { const w = m.clone(); w.roughness = THREE.MathUtils.lerp(m.roughness, 0.25, o.wet); return w; }
    return m;
  }
  const k = kind as SetSurface;
  const p = PAINTERS[k];
  const key = JSON.stringify([k, o]);
  const hit = mats.get(key);
  if (hit) return hit;
  let { map, bump, rough } = sheets(k, o.base ?? p.base, o.seed ?? 1, o.alt);
  if (o.scale && o.scale !== 1) {
    [map, bump, rough] = [map, bump, rough].map((t) => { const c = t.clone(); c.repeat.set(1 / (p.tile * o.scale!), 1 / (p.tile * o.scale!)); c.needsUpdate = true; return c; }) as typeof map[];
  }
  if (o.rotate) {
    [map, bump, rough] = [map, bump, rough].map((t) => { const c = t.clone(); c.rotation = Math.PI / 2; c.needsUpdate = true; return c; }) as typeof map[];
  }
  const m = new THREE.MeshStandardMaterial({
    map, bumpMap: bump, bumpScale: o.bump ?? 1.5, roughnessMap: rough,
    roughness: (o.roughK ?? 1) * THREE.MathUtils.lerp(1, 0.35, o.wet ?? 0),
    metalness: o.metalness ?? p.metalness, color: o.tint ?? '#ffffff',
  });
  const grime = o.grime ?? 0;
  if (grime > 0) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGrime = { value: grime };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGrimeY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrimeY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGrimeY;\nuniform float uGrime;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - uGrime * smoothstep(1.3, 0.0, vGrimeY);');
    };
    m.customProgramCacheKey = () => `setgrime${grime}`;
  }
  mats.set(key, m);
  return m;
}

/** A glossy dark pool (a puddle, a flooded crater, a wet patch): it mirrors the sky through the env map. Lay it 5 mm
 *  above the ground it sits on. */
export function puddle(tint = '#1c1a1a') {
  return new THREE.MeshStandardMaterial({ color: tint, roughness: 0.04, metalness: 0.0, envMapIntensity: 1.6 });
}
