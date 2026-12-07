// Live screens and readouts (toon-sets skill): the practicals that light the references' tech sets (refs 3, 5, 6).
// A Screen is a plane whose picture is redrawn from t each frame (deterministic: any worker draws the same frame), with
// scanlines, a vignette and glowing strokes, emissive above the bloom threshold so it blooms and lights the set
// (pair it with a PointLight of the same colour, decay 2, a hand's width in front). Kinds:
//   alert   a flashing banner ("COMM INCOMING"), with status squares
//   clock   7-segment LED counters with labels (MET, CST, LOS)
//   wave    an oscilloscope trace (a live waveform) and a frequency readout
//   map     a world map with a sine-wave ground track and a moving dot
//   text    any lines of text, typewriter-on optional
//   feed    a picture from a callback (another location, a camera feed)
import * as THREE from 'three';
import { mesh } from './props';

export type ScreenKind = 'alert' | 'clock' | 'wave' | 'map' | 'text' | 'feed';
export interface ScreenOpts {
  kind: ScreenKind;
  w: number; h: number; // metres
  color?: string; // the trace/text colour
  bg?: string;
  lines?: string[]; // alert, text, clock labels
  value?: (t: number) => string[]; // clock/wave readouts as strings (e.g. a MET counter from t)
  glow?: number; // emissive strength (default 1.8)
  px?: number; // canvas height in pixels (default 512)
  bezel?: boolean;
  draw?: (c: CanvasRenderingContext2D, W: number, H: number, t: number) => void; // feed
}

const SEG: Record<string, number[]> = { // segments a..g
  '0': [1, 1, 1, 1, 1, 1, 0], '1': [0, 1, 1, 0, 0, 0, 0], '2': [1, 1, 0, 1, 1, 0, 1], '3': [1, 1, 1, 1, 0, 0, 1], '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1], '6': [1, 0, 1, 1, 1, 1, 1], '7': [1, 1, 1, 0, 0, 0, 0], '8': [1, 1, 1, 1, 1, 1, 1], '9': [1, 1, 1, 1, 0, 1, 1], '-': [0, 0, 0, 0, 0, 0, 1], ' ': [0, 0, 0, 0, 0, 0, 0],
};
/** Draw 7-segment digits ("01:24:17", "121.5") at x, y with digit height h. */
export function sevenSeg(c: CanvasRenderingContext2D, s: string, x: number, y: number, h: number, on: string, off = 'rgba(255,255,255,0.05)') {
  const w = h * 0.5, t = h * 0.11;
  for (const ch of s) {
    if (ch === ':' || ch === '.') {
      c.fillStyle = on;
      if (ch === ':') { c.fillRect(x, y + h * 0.28, t, t); c.fillRect(x, y + h * 0.66, t, t); } else c.fillRect(x, y + h - t, t, t);
      x += t * 2.2; continue;
    }
    const seg = SEG[ch] ?? SEG[' '];
    const R = [[t, 0, w - 2 * t, t], [w - t, t, t, h / 2 - 1.5 * t], [w - t, h / 2 + t / 2, t, h / 2 - 1.5 * t], [t, h - t, w - 2 * t, t], [0, h / 2 + t / 2, t, h / 2 - 1.5 * t], [0, t, t, h / 2 - 1.5 * t], [t, h / 2 - t / 2, w - 2 * t, t]];
    R.forEach((r, i) => { c.fillStyle = seg[i] ? on : off; c.save(); c.transform(1, 0, -0.08, 1, 0, 0); c.fillRect(x + r[0] + (y + r[1]) * 0.08, y + r[1], r[2], r[3]); c.restore(); });
    x += w + t * 1.6;
  }
}

/** A rough world map as polygons (lon, lat in degrees): enough to read as Earth on a wall screen. */
const LANDS: [number, number][][] = [
  [[-168, 65], [-140, 70], [-95, 72], [-60, 60], [-80, 45], [-75, 35], [-97, 26], [-105, 20], [-90, 16], [-80, 8], [-118, 32], [-125, 48], [-150, 60]],
  [[-80, 10], [-60, 8], [-35, -6], [-40, -22], [-58, -38], [-70, -55], [-75, -40], [-72, -18], [-80, -4]],
  [[-10, 36], [10, 37], [32, 31], [43, 12], [51, 11], [40, -15], [32, -30], [18, -34], [12, -18], [8, 4], [-17, 14]],
  [[-10, 44], [0, 50], [10, 58], [30, 70], [60, 70], [100, 76], [140, 72], [170, 66], [140, 50], [122, 30], [108, 20], [100, 10], [80, 8], [72, 20], [56, 25], [36, 36], [26, 40], [10, 44], [-2, 44]],
  [[114, -22], [130, -12], [146, -18], [153, -28], [146, -38], [132, -32], [115, -34]],
  [[-50, 60], [-30, 70], [-20, 80], [-60, 82], [-72, 78]],
];

export class Screen {
  readonly group = new THREE.Group();
  readonly mat: THREE.MeshStandardMaterial;
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private last = -1;
  constructor(readonly o: ScreenOpts) {
    const H = o.px ?? 512;
    const W = Math.round((o.w / o.h) * H);
    this.cv = document.createElement('canvas');
    this.cv.width = W; this.cv.height = H;
    this.c = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: o.glow ?? 1.8, roughness: 0.15, metalness: 0 });
    mesh(new THREE.PlaneGeometry(o.w, o.h), this.mat, this.group, 0, 0, 0.004, false);
    if (o.bezel !== false) {
      const frame = new THREE.MeshStandardMaterial({ color: '#16161a', roughness: 0.35, metalness: 0.5 });
      const b = 0.04 * Math.min(o.w, o.h) + 0.02;
      for (const [w, h, x, y] of [[o.w + 2 * b, b, 0, (o.h + b) / 2], [o.w + 2 * b, b, 0, -(o.h + b) / 2], [b, o.h, (o.w + b) / 2, 0], [b, o.h, -(o.w + b) / 2, 0]])
        mesh(new THREE.BoxGeometry(w, h, 0.05), frame, this.group, x, y, -0.015);
      mesh(new THREE.BoxGeometry(o.w, o.h, 0.04), frame, this.group, 0, 0, -0.022);
    }
    this.update(0);
  }

  /** Redraw at t (once per video frame; cheap enough for a dozen screens). */
  update(t: number) {
    const f = Math.floor(t * 30);
    if (f === this.last) return;
    this.last = f;
    const { c, cv, o } = this;
    const W = cv.width, H = cv.height;
    const col = o.color ?? '#5ff0ff';
    c.fillStyle = o.bg ?? '#050a14'; c.fillRect(0, 0, W, H);
    c.save();
    c.shadowColor = col; c.shadowBlur = H * 0.02;
    if (o.kind === 'alert') {
      const on = Math.floor(t * 2.4) % 2 === 0;
      c.fillStyle = on ? (o.color ?? '#ff2a2a') : '#5a0a0a';
      c.fillRect(W * 0.08, H * 0.28, W * 0.84, H * 0.44);
      c.shadowBlur = 0;
      c.fillStyle = on ? '#fff4f0' : '#ff8a80';
      c.font = `900 ${H * 0.15}px Inter, Arial Black, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      (o.lines ?? ['ALERT']).forEach((l, i, a) => c.fillText(l, W / 2, H * 0.5 + (i - (a.length - 1) / 2) * H * 0.17));
      ['#38e0d0', '#38e0d0', '#38e0d0', '#ffd23a'].forEach((s, i) => { c.fillStyle = s; c.fillRect(W * (0.25 + i * 0.14), H * 0.8, W * 0.08, H * 0.06); });
      c.fillStyle = '#38e0d0'; c.font = `700 ${H * 0.06}px Inter, sans-serif`;
      ['PWR', 'O2', 'H2O', 'PROP'].forEach((s, i) => c.fillText(s, W * (0.18 + i * 0.16), H * 0.14));
    } else if (o.kind === 'clock') {
      const vals = o.value ? o.value(t) : ['00:00:00'];
      const labels = o.lines ?? [];
      const n = vals.length;
      vals.forEach((v, i) => {
        const x0 = (W / n) * i + W * 0.02;
        c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = `700 ${H * 0.12}px Inter, sans-serif`; c.textAlign = 'left';
        c.fillText(labels[i] ?? '', x0, H * 0.2);
        sevenSeg(c, v, x0, H * 0.3, H * 0.55, col);
      });
    } else if (o.kind === 'wave') {
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 1;
      for (let x = 0; x < W; x += W / 12) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y < H; y += H / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.strokeStyle = col; c.lineWidth = H * 0.012; c.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const u = x / W;
        const y = H * 0.62 + H * 0.2 * (Math.sin(u * 40 + t * 9) * 0.5 + Math.sin(u * 97 - t * 15) * 0.3 + Math.sin(u * 13 + t * 3) * 0.4) * (0.4 + 0.6 * Math.abs(Math.sin(u * 6 + t)));
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
      const v = o.value ? o.value(t)[0] : (121.5 + 0.1 * Math.floor(t * 2) % 3).toFixed(1);
      sevenSeg(c, v, W * 0.06, H * 0.08, H * 0.28, o.lines?.[0] ? col : '#ffc23a');
    } else if (o.kind === 'map') {
      c.strokeStyle = 'rgba(120,200,255,0.12)'; c.lineWidth = 1;
      for (let x = 0; x < W; x += W / 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y < H; y += H / 12) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      const P = (lon: number, lat: number) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
      c.shadowBlur = 0;
      c.fillStyle = '#5a9aa0'; c.strokeStyle = '#9adfe0'; c.lineWidth = 2;
      for (const poly of LANDS) { c.beginPath(); poly.forEach(([lo, la], i) => { const [x, y] = P(lo, la); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke(); }
      c.shadowBlur = H * 0.02;
      const ph = t * 12; // the ground track: a sine of the orbit, drawn up to the dot
      c.strokeStyle = o.color ?? '#ffe25a'; c.lineWidth = H * 0.008; c.beginPath();
      for (let lon = -180; lon <= 180; lon += 2) { const [x, y] = P(lon, 51.6 * Math.sin(((lon - ph) / 180) * Math.PI * 1.0)); if (lon === -180) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
      const dl = ((ph + 120) % 360) - 180;
      const [dx, dy] = P(dl, 51.6 * Math.sin(((dl - ph) / 180) * Math.PI));
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(dx, dy, H * 0.018, 0, 7); c.fill();
    } else if (o.kind === 'text') {
      c.fillStyle = col; c.font = `800 ${H * 0.11}px Inter, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top';
      (o.lines ?? []).forEach((l, i) => c.fillText(l, W * 0.06, H * (0.08 + i * 0.15)));
    } else if (o.kind === 'feed' && o.draw) {
      c.shadowBlur = 0;
      o.draw(c, W, H, t);
    }
    c.restore();
    // scanlines, a vignette, a sheen: the screen reads as glass in light, not a sticker
    c.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.5);
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
    this.tex.needsUpdate = true;
  }
}

/** Mission elapsed time strings from t: a counter that ticks with the film. */
export const met = (t: number, start = 4 * 3600 + 17 * 60) => {
  const s = Math.floor(start + t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
};
