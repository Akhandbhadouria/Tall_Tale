// Set dressing (toon-sets skill): bevelled geometry, the soft heavy props the references are full of, and a
// deterministic scatter that never repeats itself. Everything takes a seed; nothing calls Math.random().
// The rules these encode (reference/ANALYSIS.md): every edge bevelled so it catches a highlight; chunky toy
// proportions; no two neighbours the same (scale, turn, tint); lines that run into the frame (wires, rails, kerbs).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from '../util';
import { surface } from './surfaces';

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Mat = THREE.Material | THREE.Material[];

/** Box-project UVs in metres onto any geometry (each vertex takes the two axes across its normal's main axis), so a
 *  painted surface keeps its real size on rounded boxes, extrusions and deformed meshes alike. */
export function projectUVs(g: THREE.BufferGeometry, off = 0) {
  const p = g.attributes.position as THREE.BufferAttribute;
  g.computeVertexNormals();
  const n = g.attributes.normal as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u + off; uv[i * 2 + 1] = v + off * 0.7;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** A mesh that casts and takes shadows. */
export function mesh(g: THREE.BufferGeometry, m: Mat, parent?: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent?.add(o);
  return o;
}

/** A bevelled box (radius r) with metre UVs: the default block of every set. Sharp boxes read as CG; the references'
 *  sills, crates, panels and kerbs all have a rounded edge with a highlight on it. */
export function rbox(w: number, h: number, d: number, m: Mat, parent?: THREE.Object3D, x = 0, y = 0, z = 0, r = 0.025, seed = 0) {
  const rr = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const g = projectUVs(new RoundedBoxGeometry(w, h, d, 2, rr), seed * 1.37);
  return mesh(g, m, parent, x, y, z);
}

// ---------------------------------------------------------------------------------------- scatter
export interface Spot { p: THREE.Vector3; rot: number; s: number; tint: number; i: number; r: () => number }
/** Poisson-disc scatter in a rectangle (or along a path's band), seeded: min spacing, a scale range, a turn and a tint
 *  jitter per item. Use it for every repeated prop (shell casings, pebbles, cups, crates, debris) so no two look the
 *  same and none overlap. `keep` filters spots (e.g. off the walkway, outside the camera's path). */
export function scatter(o: { seed: number; n: number; x: [number, number]; z: [number, number]; y?: number; min: number; scale?: [number, number]; keep?: (p: THREE.Vector3) => boolean }): Spot[] {
  const r = rng(o.seed);
  const out: Spot[] = [];
  let tries = 0;
  while (out.length < o.n && tries++ < o.n * 60) {
    const p = V(o.x[0] + r() * (o.x[1] - o.x[0]), o.y ?? 0, o.z[0] + r() * (o.z[1] - o.z[0]));
    if (o.keep && !o.keep(p)) continue;
    if (out.some((q) => q.p.distanceTo(p) < o.min)) continue;
    const [a, b] = o.scale ?? [0.85, 1.15];
    out.push({ p, rot: r() * Math.PI * 2, s: a + r() * (b - a), tint: 0.85 + r() * 0.3, i: out.length, r });
  }
  return out;
}

// ---------------------------------------------------------------------------------------- sandbags
const bagCache = new Map<number, THREE.BufferGeometry>();
/** One sandbag (refs 10, 12, 15): a pillow, fat in the middle, pinched and tied at one end, sagging, with a seam.
 *  Six shapes cycle by seed. Size ~0.62 x 0.2 x 0.36 m. */
export function bagGeo(seed: number) {
  const k = seed % 6;
  const hit = bagCache.get(k);
  if (hit) return hit;
  const r = rng(101 + k);
  const w = 0.62, h = 0.2, d = 0.36;
  const g = new RoundedBoxGeometry(w, h, d, 6, 0.085);
  const p = g.attributes.position as THREE.BufferAttribute;
  const tie = r() < 0.5 ? 1 : -1, sag = 0.02 + r() * 0.03, tw = (r() - 0.5) * 0.12;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = x / (w / 2);
    const pinch = 1 - 0.38 * Math.pow(Math.max(0, u * tie), 3); // the tied end narrows
    y *= (1 - 0.25 * u * u) * pinch + 0.1;
    z *= (1 - 0.08 * u * u) * (0.75 + 0.25 * pinch);
    y -= sag * (1 - u * u) * (y > 0 ? 1 : 0.4); // the middle settles
    z += tw * u * 0.1;
    y += 0.012 * Math.sin(x * 17 + k) * Math.cos(z * 13); // lumps
    p.setXYZ(i, x, y, z);
  }
  projectUVs(g, k * 0.9);
  bagCache.set(k, g);
  return g;
}

/** A sandbag wall along a line, running bond, course by course, each bag its own shape, turn and tint; the top course
 *  ragged. Instanced: hundreds of bags cost a few draw calls. Returns the group (cast + take shadows). */
export function sandbagWall(o: { from: THREE.Vector3; to: THREE.Vector3; courses: number; seed: number; color?: string; ragged?: number }) {
  const grp = new THREE.Group();
  const r = rng(o.seed);
  const dir = o.to.clone().sub(o.from);
  const len = dir.length();
  dir.normalize();
  const yaw = Math.atan2(-dir.z, dir.x);
  const per: THREE.Matrix4[][] = [[], [], [], [], [], []];
  const tints: THREE.Color[][] = [[], [], [], [], [], []];
  const base = new THREE.Color(o.color ?? '#cbb58e');
  const step = 0.58;
  for (let c = 0; c < o.courses; c++) {
    const top = c === o.courses - 1;
    for (let s = (c % 2) * step * 0.5; s < len; s += step) {
      if (top && r() < (o.ragged ?? 0.15)) continue;
      const k = Math.floor(r() * 6);
      const p = o.from.clone().addScaledVector(dir, s + (r() - 0.5) * 0.05);
      p.y = o.from.y + 0.1 + c * 0.17 + (r() - 0.5) * 0.015;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, yaw + (r() - 0.5) * 0.14 + (r() < 0.5 ? Math.PI : 0), (r() - 0.5) * 0.08));
      per[k].push(new THREE.Matrix4().compose(p, q, V(1, 1, 1).multiplyScalar(0.94 + r() * 0.12)));
      const hsl = { h: 0, s: 0, l: 0 };
      base.getHSL(hsl);
      tints[k].push(new THREE.Color().setHSL(hsl.h + (r() - 0.5) * 0.03, hsl.s * (0.8 + r() * 0.4), hsl.l * (0.82 + r() * 0.3)));
    }
  }
  const mat = surface('burlap', { base: '#ffffff', seed: o.seed % 5, grime: 0.15, bump: 1.2 });
  per.forEach((ms, k) => {
    if (!ms.length) return;
    const im = new THREE.InstancedMesh(bagGeo(k), mat, ms.length);
    ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, tints[k][i]); });
    im.castShadow = im.receiveShadow = true;
    grp.add(im);
  });
  return grp;
}

// ---------------------------------------------------------------------------------------- wood and metal props
/** A plank crate with a frame and stencil text (refs 10, 16). */
export function crate(size: [number, number, number], seed: number, label = '') {
  const [w, h, d] = size;
  const g = new THREE.Group();
  const r = rng(seed);
  const wood = surface('wood', { base: ['#8a6a44', '#7a5a3a', '#6e6a48'][seed % 3], seed: seed % 4, grime: 0 });
  rbox(w, h, d, wood, g, 0, h / 2, 0, 0.015, seed);
  const frame = surface('wood', { base: '#4e3a26', seed: 9, grime: 0 });
  for (const sy of [0.04, h - 0.04]) for (const sz of [-1, 1]) rbox(w + 0.02, 0.07, 0.04, frame, g, 0, sy, (sz * d) / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rbox(0.06, h, 0.06, frame, g, (sx * (w - 0.06)) / 2, h / 2, (sz * (d - 0.02)) / 2);
  if (label) {
    const t = labelTex(label, '#1a1410', 'rgba(0,0,0,0)', 512, 160, 'Arial Black');
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 });
    mesh(new THREE.PlaneGeometry(w * 0.7, w * 0.22), m, g, 0, h * 0.55, d / 2 + 0.003, false);
  }
  g.rotation.y = (r() - 0.5) * 0.3;
  return g;
}

/** A barrel: a lathe with a belly, three hoops. */
export function barrel(seed: number, color = '#6a4a2e') {
  const g = new THREE.Group();
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector2(0.27 + 0.05 * Math.sin(t * Math.PI), t * 0.9)); }
  const body = new THREE.LatheGeometry(pts, 28);
  mesh(projectUVs(body), surface('wood', { base: color, seed, grime: 0, rotate: true }), g);
  const hoop = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.4, metalness: 0.7 });
  for (const y of [0.1, 0.45, 0.8]) mesh(new THREE.TorusGeometry(0.27 + 0.05 * Math.sin((y / 0.9) * Math.PI) + 0.004, 0.012, 6, 32).rotateX(Math.PI / 2), hoop, g, 0, y, 0);
  return g;
}

/** Duckboards: slats across two runners, each slat its own tint and a hair's tilt (ref 12). Runs along -z from `at`. */
export function duckboards(at: THREE.Vector3, length: number, width: number, seed: number) {
  const g = new THREE.Group();
  g.position.copy(at);
  const r = rng(seed);
  const wood = surface('wood', { base: '#8a6a48', seed: seed % 4, grime: 0, rotate: true });
  for (const sx of [-1, 1]) rbox(0.08, 0.08, length, wood, g, (sx * width) / 2.6, 0.04, -length / 2);
  for (let z = 0.1; z < length; z += 0.16) {
    const s = rbox(width * (0.96 + r() * 0.06), 0.035, 0.12, wood, g, (r() - 0.5) * 0.03, 0.1, -z, 0.008, seed + z);
    s.rotation.set((r() - 0.5) * 0.03, (r() - 0.5) * 0.04, (r() - 0.5) * 0.03);
  }
  return g;
}

// ---------------------------------------------------------------------------------------- lines into the frame
/** A sagging wire between two points (a catenary approximated by a parabola), as a thin tube that takes ink. */
export function wire(a: THREE.Vector3, b: THREE.Vector3, sag: number, m: THREE.Material, radius = 0.012) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) { const t = i / 24; pts.push(a.clone().lerp(b, t).add(V(0, -4 * sag * t * (1 - t), 0))); }
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, radius, 5), m, undefined, 0, 0, 0, false);
}

/** Telegraph poles receding along a line with sagging wires and a crossarm, each leaning a little (refs 9, 13). */
export function poleLine(o: { from: THREE.Vector3; dir: THREE.Vector3; count: number; spacing: number; height?: number; seed: number; wires?: number }) {
  const g = new THREE.Group();
  const r = rng(o.seed);
  const h = o.height ?? 7;
  const dir = o.dir.clone().normalize();
  const wood = surface('wood', { base: '#5a4430', seed: 3, grime: 0 });
  const wm = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.5, metalness: 0.4 });
  const tops: THREE.Vector3[][] = [];
  for (let i = 0; i < o.count; i++) {
    const p = o.from.clone().addScaledVector(dir, i * o.spacing * (0.92 + r() * 0.16));
    const pole = new THREE.Group();
    pole.position.copy(p);
    pole.rotation.set((r() - 0.5) * 0.08, Math.atan2(dir.x, dir.z), (r() - 0.5) * 0.08);
    mesh(projectUVs(new THREE.CylinderGeometry(0.09, 0.13, h, 8)), wood, pole, 0, h / 2, 0);
    rbox(1.4, 0.1, 0.1, wood, pole, 0, h - 0.35, 0, 0.01).rotation.y = Math.PI / 2;
    g.add(pole);
    pole.updateMatrixWorld(true);
    const ends: THREE.Vector3[] = [];
    const nw = o.wires ?? 3;
    for (let k = 0; k < nw; k++) ends.push(V(0, h - 0.28, (k / Math.max(1, nw - 1) - 0.5) * 1.2).applyMatrix4(pole.matrixWorld));
    tops.push(ends);
  }
  for (let i = 1; i < tops.length; i++) for (let k = 0; k < tops[i].length; k++) g.add(wire(tops[i - 1][k], tops[i][k], 0.35 + r() * 0.25, wm));
  return g;
}

/** A barbed-wire run: pickets with a coiled, sagging strand (ref 9's field). */
export function barbedWire(from: THREE.Vector3, to: THREE.Vector3, seed: number) {
  const g = new THREE.Group();
  const r = rng(seed);
  const iron = new THREE.MeshStandardMaterial({ color: '#3a3430', roughness: 0.7, metalness: 0.5 });
  const len = from.distanceTo(to);
  const n = Math.max(2, Math.round(len / 2.2));
  for (let i = 0; i <= n; i++) {
    const p = from.clone().lerp(to, i / n);
    const post = mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.1, 5), iron, g, p.x, p.y + 0.5, p.z);
    post.rotation.set((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3);
  }
  const pts: THREE.Vector3[] = [];
  const steps = Math.round(len * 12);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = t * len * 9;
    const p = from.clone().lerp(to, t);
    const dip = 0.15 * Math.abs(Math.sin(t * n * Math.PI));
    pts.push(p.add(V(Math.cos(a) * 0.22, 0.55 - dip + Math.sin(a) * 0.22, Math.sin(a * 0.5) * 0.1)));
  }
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, 0.008, 4), iron, g, 0, 0, 0, false);
  return g;
}

/** A cable or pipe run along points (conduit on a ceiling, hoses on a wall). */
export function pipe(pts: THREE.Vector3[], radius: number, m: THREE.Material) {
  return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), pts.length * 12, radius, 10), m, undefined, 0, 0, 0, true);
}

// ---------------------------------------------------------------------------------------- in-world text
/** A canvas label texture: text centred, auto-sized to fit, optional background. */
export function labelTex(text: string, ink: string, bg: string, w = 1024, h = 256, font = 'Inter', weight = 900) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const lines = text.split('\n');
  let size = h / lines.length * 0.72;
  c.font = `${weight} ${size}px ${font}, Arial Black, sans-serif`;
  const widest = Math.max(...lines.map((l) => c.measureText(l).width));
  if (widest > w * 0.88) size *= (w * 0.88) / widest;
  c.font = `${weight} ${size}px ${font}, Arial Black, sans-serif`;
  c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, w / 2, (h / lines.length) * (i + 0.5)));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** A sign plaque (refs 5, 6, 18): a bevelled board, a border, bolts, text; `glow` makes it emissive (a lit marquee or a
 *  backlit panel; keep glow 1.2-2.5 so it blooms). Faces +z; w x h metres. */
export function sign(text: string, o: { w: number; h: number; ink?: string; bg?: string; border?: string; glow?: number; bulbs?: boolean; depth?: number }) {
  const g = new THREE.Group();
  const px = 256;
  const W = Math.round((o.w / o.h) * px);
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = px;
  const c = cv.getContext('2d')!;
  c.fillStyle = o.bg ?? '#1f6a3a'; c.fillRect(0, 0, W, px);
  c.strokeStyle = o.border ?? '#f4ecd0'; c.lineWidth = px * 0.05; c.strokeRect(px * 0.06, px * 0.06, W - px * 0.12, px - px * 0.12);
  const lab = labelTex(text, o.ink ?? '#f4ecd0', 'rgba(0,0,0,0)', W, px);
  c.drawImage(lab.image as HTMLCanvasElement, 0, 0);
  if (o.bulbs) for (let x = px * 0.12; x < W - px * 0.06; x += px * 0.14) for (const y of [px * 0.06, px * 0.94]) {
    const gr = c.createRadialGradient(x, y, 0, x, y, px * 0.05);
    gr.addColorStop(0, '#fffbe8'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, px * 0.05, 0, 7); c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: o.glow ? '#ffffff' : '#000000', emissiveMap: o.glow ? t : null, emissiveIntensity: o.glow ?? 0 });
  const dep = o.depth ?? 0.05;
  const edge = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.5, metalness: 0.4 });
  rbox(o.w + 0.04, o.h + 0.04, dep, edge, g, 0, 0, -dep / 2, 0.012);
  mesh(new THREE.PlaneGeometry(o.w, o.h), face, g, 0, 0, 0.002, false);
  return g;
}

/** Stencilled or painted lettering straight on a surface (a hull name, CAPCOM on a desk, a crate's number). */
export function decal(text: string, w: number, h: number, ink = '#f4f4f0', opacity = 0.9) {
  const m = new THREE.MeshStandardMaterial({ map: labelTex(text, ink, 'rgba(0,0,0,0)', 1024, Math.round(1024 * (h / w))), transparent: true, opacity, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return mesh(new THREE.PlaneGeometry(w, h), m, undefined, 0, 0, 0, false);
}

