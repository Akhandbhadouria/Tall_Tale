// Brick Toy sets for Toon Films: glossy ABS plastic, rounded bricks with studs, instanced so a canyon of thousands of
// bricks stays cheap. Geometry and the plastic material are adapted from Lemo-Opuscar's brick-toy demo
// (styles/brick-toy/demo/bricks.js, MIT, Lemomo (LemoLab), https://github.com/lemomo-ai/lemo-opuscar); changed:
// TypeScript, world units (P = one stud pitch in metres-units), instancing with per-brick colours, lower stud detail.
// Style rules: .agents/skills/lemo-opuscar/library/styles/brick-toy/STYLE.md
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** one stud pitch in world units (the toon cast is ~1.6 tall = about 4 bricks: minifig scale) */
export const P = 0.4;
export const BRICK = 1.2 * P;
export const PLATE = 0.4 * P;
const STUD_R = 0.24 * P, STUD_H = 0.18 * P;

/** the classic toy palette (STYLE.md §3) plus earth tones for rock */
export const COL = {
  red: '#c91a09', blue: '#0055bf', yellow: '#f2cd37', green: '#237841', white: '#f4f4f1', black: '#1b2a34',
  orange: '#fe8a18', lgray: '#a0a5a9', dgray: '#6c6e68', tan: '#e4cd9e', dtan: '#958a73', azure: '#36aebf',
  lime: '#bbe90b', dorange: '#a95500', brown: '#82422a', rbrown: '#582a12', purple: '#7b2fbe', lilac: '#a36bd8',
  bgreen: '#4b9f4a', sand: '#d9bb7b',
};

// plastic surface: a roughness map with faint fingerprints and scratches (green channel)
function smudgeTex(seed: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d')!;
  let s = seed * 9301;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = 'rgb(0,52,0)'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 10; i++) {
    const cx = R() * 256, cy = R() * 256, r0 = 10 + R() * 22;
    x.strokeStyle = 'rgba(0,120,0,.08)'; x.lineWidth = 1;
    for (let r = 3; r < r0; r += 2.5) { x.beginPath(); x.ellipse(cx, cy, r, r * 0.75, R() * 3, 0, Math.PI * 2); x.stroke(); }
  }
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(0,${(90 + R() * 80) | 0},0,${0.1 + R() * 0.2})`; x.lineWidth = 0.5 + R() * 0.6;
    const px = R() * 256, py = R() * 256, a = R() * Math.PI, l = 6 + R() * 30;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let SMUDGE: THREE.Texture | null = null;
const matCache = new Map<string, THREE.Material>();

/** glossy ABS (clearcoat), or a translucent piece (water, fire, glass). White base when the colour comes per instance. */
export function plastic(color = '#ffffff', o: { trans?: boolean; opacity?: number; glow?: number; matte?: boolean } = {}) {
  const key = color + JSON.stringify(o);
  const hit = matCache.get(key);
  if (hit) return hit;
  SMUDGE ??= smudgeTex(3);
  const m = o.trans
    ? new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: o.opacity ?? 0.72, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05,
      emissive: color, emissiveIntensity: o.glow ?? 0.12, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ color, roughness: o.matte ? 0.55 : 0.3, roughnessMap: o.matte ? null : SMUDGE,
      clearcoat: o.matte ? 0.25 : 0.85, clearcoatRoughness: 0.08, specularIntensity: 0.9, envMapIntensity: 1.1,
      emissive: color, emissiveIntensity: o.glow ?? 0 });
  matCache.set(key, m);
  return m;
}

function studs(w: number, d: number, y: number, seg: number) {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < w; i++)
    for (let j = 0; j < d; j++) {
      const g = new THREE.CylinderGeometry(STUD_R, STUD_R, STUD_H, seg, 1);
      g.translate((i - w / 2 + 0.5) * P, y + STUD_H / 2, (j - d / 2 + 0.5) * P);
      gs.push(g);
    }
  return gs;
}
const clean = (g: THREE.BufferGeometry) => {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
  return n;
};
const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, fn: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) { g = fn(); geoCache.set(key, g); }
  return g;
}

/** a w×d brick (studs), h = BRICK or PLATE (or k*PLATE); bottom at y = 0. tile = no studs */
export function brickGeo(w: number, d: number, h = BRICK, tile = false) {
  return cached(`b${w}x${d}x${h.toFixed(3)}${tile ? 't' : ''}`, () => {
    const body = new RoundedBoxGeometry(w * P - 0.008, h - 0.004, d * P - 0.008, 2, 0.022);
    body.translate(0, h / 2, 0);
    return mergeGeometries([body, ...(tile ? [] : studs(w, d, h, w * d > 16 ? 8 : 12))].map(clean))!;
  });
}
/** a round brick (r in studs: 0.5 = 1×1, 1 = 2×2) */
export function roundGeo(r: number, h = BRICK, tile = false) {
  return cached(`r${r}x${h.toFixed(3)}${tile ? 't' : ''}`, () => {
    const body = new THREE.CylinderGeometry(r * P - 0.005, r * P - 0.005, h - 0.004, 20, 1);
    body.translate(0, h / 2, 0);
    const n = Math.max(1, Math.round(r * 2));
    return mergeGeometries([body, ...(tile ? [] : studs(n, n, h, 12))].map(clean))!;
  });
}

export function brickMesh(geo: THREE.BufferGeometry, color: string, o: Parameters<typeof plastic>[1] = {}) {
  const m = new THREE.Mesh(geo, plastic(color, o));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const brick = (w: number, d: number, color: string, h = BRICK) => brickMesh(brickGeo(w, d, h), color);
export const plate = (w: number, d: number, color: string) => brickMesh(brickGeo(w, d, PLATE), color);
export const tile = (w: number, d: number, color: string, o: Parameters<typeof plastic>[1] = {}) => brickMesh(brickGeo(w, d, PLATE, true), color, o);

/** a baseplate: one big thin plate with studs (merged, not instanced). w×d in studs */
export function baseplate(w: number, d: number, color: string) {
  const body = new THREE.BoxGeometry(w * P, PLATE * 0.6, d * P);
  body.translate(0, (PLATE * 0.6) / 2, 0);
  const g = mergeGeometries([body, ...studs(w, d, PLATE * 0.6, 8)].map(clean))!;
  const m = new THREE.Mesh(g, plastic(color, { matte: true }));
  m.receiveShadow = true;
  return m;
}

/** Many bricks of a few shapes: add() them, then build() makes one InstancedMesh per shape with per-brick colours. */
export class BrickBatch {
  private items = new Map<string, { geo: THREE.BufferGeometry; trans: boolean; list: { m: THREE.Matrix4; c: THREE.Color }[] }>();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3(1, 1, 1);
  count = 0;

  /** a brick w×d studs, height h, bottom centre at (x, y, z), turned rotY radians */
  add(w: number, d: number, h: number, x: number, y: number, z: number, color: string, rotY = 0, flat = false) {
    this.put(`b${w}x${d}x${h.toFixed(3)}${flat ? 't' : ''}`, () => brickGeo(w, d, h, flat), x, y, z, color, rotY, false);
  }
  round(r: number, h: number, x: number, y: number, z: number, color: string, trans = false) {
    this.put(`r${r}x${h.toFixed(3)}${trans ? 'T' : ''}`, () => roundGeo(r, h), x, y, z, color, 0, trans);
  }
  trans(w: number, d: number, h: number, x: number, y: number, z: number, color: string) {
    this.put(`b${w}x${d}x${h.toFixed(3)}tT`, () => brickGeo(w, d, h, true), x, y, z, color, 0, true);
  }
  private put(key: string, geo: () => THREE.BufferGeometry, x: number, y: number, z: number, color: string, rotY: number, trans: boolean) {
    let it = this.items.get(key);
    if (!it) { it = { geo: geo(), trans, list: [] }; this.items.set(key, it); }
    this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    it.list.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q, this.s), c: new THREE.Color(color) });
    this.count++;
  }
  build(parent: THREE.Object3D) {
    for (const it of this.items.values()) {
      const mat = it.trans ? plastic('#ffffff', { trans: true, opacity: 0.68, glow: 0.05 }) : plastic('#ffffff');
      const im = new THREE.InstancedMesh(it.geo, mat, it.list.length);
      it.list.forEach((b, i) => { im.setMatrixAt(i, b.m); im.setColorAt(i, b.c); });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = !it.trans;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      parent.add(im);
    }
    return this;
  }
}
