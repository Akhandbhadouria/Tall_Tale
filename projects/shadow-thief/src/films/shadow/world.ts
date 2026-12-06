// "The Shadow Thief" sets (YOURS, from PILES.md): Bramblewick, a sunny hill town in a mint, coral and butter-yellow
// palette, and Doctor Ida Quill's laboratory-turned-shadow-shop. Two places, built once, far apart:
//   the LAB around the origin: an open-roofed room (the afternoon sun falls in), the brass shadow machine with its
//     lever and nozzle, a shelf wall of jars, the shop sign;
//   the SQUARE around SQ (x = 40): cobbles, the bakery, the town hall with its podium and clock, the lab's front.
// Units are metres, y up; both places face +z (the camera mostly looks towards -z).
import * as THREE from 'three';
import { boxUVs, canvasTexture, paint, planeUVs } from '../../engine/paint';
import { rng } from '../../engine/util';

const R = rng(77);
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- the spots the shots use
/** The sun: high on the right and a little behind, so every shadow falls left and a little towards the camera. */
export const SUN_DIR = V(0.78, 0.62, -0.1).normalize();
/** Where a ground shadow points (away from the sun, along the ground) and how long it is for a figure's height. */
export const SHADE_DIR = V(-SUN_DIR.x, 0, -SUN_DIR.z).normalize();
// round 4: the sun's own ratio (1.27) left a short blob on busy cobbles; a long late-afternoon shadow reads as a figure.
// Drawn longer than the scene's light would cast (the story's shadows are props, the set's are the sun's)
export const SHADE_LEN = 1.8;

/** Lab: where Ida stands at the machine, the lever's pivot, the nozzle's mouth, the jar under it, the counter. */
export const MACHINE = V(0.4, 0, -2.2);
export const IDA_AT = V(-0.9, 0, -0.6);
export const LEVER = V(1.55, 1.35, -1.75);
export const NOZZLE = V(0.0, 1.05, -0.95);
export const JAR = V(0.0, 0, -0.55);
// round 1: the shop corner sat between the camera and the machine in every lab shot; it now stands at the front right
export const COUNTER = V(2.9, 0, 3.4);
export const CUSTOMER = V(1.7, 0, 4.25);
/** the vacuum hose's mouth, over the counter's front edge */
export const MOUTH = V(2.35, 1.25, 3.2);
/** the shelf wall (left wall of the lab, x = -3.6): rows of jars facing +x */
export const SHELF_X = -3.45;

/** The square (x around 40). */
export const SQ = V(40, 0, 0);
export const BAKERY_DOOR = V(36.6, 0, -2.6);
export const PODIUM = V(43.4, 0.9, -3.75);
export const LAB_DOOR = V(49.0, 0, -1.6);

/** A mesh that casts and takes shadows. */
function mesh(g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0, shadow = true) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = shadow;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
function box(w: number, h: number, d: number, m: THREE.Material | THREE.Material[], parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.BoxGeometry(w, h, d);
  boxUVs(g, w, h, d, R);
  return mesh(g, m, parent, x, y, z);
}
const std = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });

/** A painted sign: Inter lettering on a board, sized in metres. depthWrite on (the depth of field reads depth). */
export function sign(text: string[], w: number, h: number, bg: string, fg: string, border = '#2a1f2e') {
  const px = 512;
  const tex = canvasTexture(px, Math.round((px * h) / w), (c) => {
    const W = c.canvas.width;
    const H = c.canvas.height;
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = border;
    c.lineWidth = 14;
    c.strokeRect(10, 10, W - 20, H - 20);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const n = text.length;
    text.forEach((line, i) => {
      const big = i === 0;
      const size = big ? Math.min(H / (n + 0.6), W / (line.length * 0.62)) : Math.min(H / (n + 1.6), W / (line.length * 0.6));
      c.font = `900 ${size}px Inter`;
      c.fillText(line, W / 2, (H * (i + 0.5)) / n + (n > 1 ? (big ? H * 0.04 : -H * 0.02) : 0));
    });
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
}

export interface World {
  lever: THREE.Object3D; // rotates about x: 0 up, 1 pulled down
  bulbs: THREE.MeshStandardMaterial; // the machine's lamps: emissive pulses when it runs
  nozzleGlow: THREE.MeshStandardMaterial;
  /** the jar under the nozzle: its shadow fill (scale.y 0..1) */
  jarFill: THREE.Mesh;
  /** every shelf jar's fill; full 0..1 sets how many are full, lids lift when empty */
  shelfFills: THREE.Mesh[];
  shelfLids: THREE.Mesh[];
  /** where each shelf jar's fill stands (the floor of the jar), and its row */
  shelfPos: { p: THREE.Vector3; row: number }[];
  pigeons: THREE.Group[];
  dough: THREE.Mesh;
  /** round 7: the explainer's chalkboard easel in the square (shown in that shot only) */
  easel: THREE.Group;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);
  // ground: one big field of cobbles under both places (grass ignores base: cobbles read as a town)
  const groundG = new THREE.PlaneGeometry(220, 220);
  planeUVs(groundG, 220, 220);
  groundG.rotateX(-Math.PI / 2);
  mesh(groundG, paint('cobbles', { seed: 5, grime: 0, bump: 1.1 }), root, 20, 0, 0, false);

  // ================================================================ THE LAB (origin)
  const lab = new THREE.Group();
  root.add(lab);
  const wallMint = paint('plaster', { base: '#a8dcc8', seed: 7, grime: 0.25 });
  const floorWood = paint('wood', { base: '#c98a52', seed: 10, grime: 0 });
  const darkWood = paint('wood', { base: '#7a4a32', seed: 12, grime: 0 });
  const brass = std('#d9a441', { metalness: 0.75, roughness: 0.32 });
  const copper = std('#c8643a', { metalness: 0.7, roughness: 0.35 });
  const iron = std('#2d2a38', { metalness: 0.5, roughness: 0.45 });
  // floor (raised 1 cm over the cobbles), back wall, left wall (the shelves), right wall with a big window gap
  const fl = new THREE.PlaneGeometry(8, 10.5);
  planeUVs(fl, 8, 10.5);
  fl.rotateX(-Math.PI / 2);
  mesh(fl, floorWood, lab, 0, 0.01, 0.25, false);
  box(8.4, 4.4, 0.3, wallMint, lab, 0, 2.2, -4.9);
  box(0.3, 4.4, 10.5, wallMint, lab, -4.05, 2.2, 0.25);
  box(0.3, 4.4, 3.2, wallMint, lab, 4.05, 2.2, -3.4);
  box(0.3, 1.0, 5.8, wallMint, lab, 4.05, 0.5, 1.4); // under the window: the sun comes in over it
  box(0.3, 0.6, 5.8, wallMint, lab, 4.05, 4.1, 1.4);
  // a skirting of dark wood, and a chequer of coral tiles on the back wall behind the machine
  box(8.2, 0.22, 0.06, darkWood, lab, 0, 0.11, -4.72);
  const coral = paint('tiles', { base: '#e77a64', seed: 9, grime: 0 });
  box(3.6, 3.0, 0.05, coral, lab, 0.4, 1.9, -4.72);

  // ---- the shadow machine: a brass boiler on iron feet, a copper dome, pipes, gauges, a horn-shaped nozzle
  const mach = new THREE.Group();
  mach.position.copy(MACHINE);
  lab.add(mach);
  mesh(new THREE.CylinderGeometry(0.85, 0.95, 2.0, 32), brass, mach, 0, 1.25, 0);
  mesh(new THREE.SphereGeometry(0.85, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), copper, mach, 0, 2.25, 0);
  mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.12, 32), iron, mach, 0, 0.3, 0);
  mesh(new THREE.CylinderGeometry(0.98, 0.98, 0.1, 32), iron, mach, 0, 2.2, 0);
  for (const a of [0.6, 2.2, 3.8, 5.4]) mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 8), iron, mach, Math.cos(a) * 0.8, 0.15, Math.sin(a) * 0.8);
  // rivets
  const rivet = new THREE.SphereGeometry(0.035, 8, 6);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    for (const y of [0.45, 2.05]) mesh(rivet, iron, mach, Math.cos(a) * 0.9, y, Math.sin(a) * 0.9, false);
  }
  // a chimney on the dome with a glass bulb that glows
  mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 12), copper, mach, 0.3, 3.2, 0);
  const bulbs = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: '#ffd34a', emissiveIntensity: 0.3, roughness: 0.2 });
  mesh(new THREE.SphereGeometry(0.2, 16, 12), bulbs, mach, 0.3, 3.65, 0, false);
  for (const [x, y] of [[-0.55, 1.95], [0.55, 1.95], [-0.2, 2.6]]) mesh(new THREE.SphereGeometry(0.1, 12, 8), bulbs, mach, x, y, 0.78, false);
  // two gauges on the front: a painted dial in a brass ring
  const dial = canvasTexture(128, 128, (c) => {
    c.fillStyle = '#fbf3dc';
    c.beginPath();
    c.arc(64, 64, 60, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a1f2e';
    c.lineWidth = 5;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.8 + (i / 8) * 1.4);
      c.beginPath();
      c.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
      c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56);
      c.stroke();
    }
    c.fillStyle = '#d6453a';
    c.fillRect(60, 22, 8, 44);
  });
  for (const x of [-0.35, 0.35]) {
    const g = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), brass, mach, x, 1.45, 0.88);
    g.rotation.x = Math.PI / 2;
    const face = mesh(new THREE.CircleGeometry(0.16, 24), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.5 }), mach, x, 1.45, 0.93, false);
    face.rotation.z = x;
  }
  // the nozzle: a pipe out of the front, bending down into a flared horn over the jar
  const pipe = mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 12), copper, lab, NOZZLE.x, 1.75, (MACHINE.z + NOZZLE.z) / 2 + 0.25);
  pipe.rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.55, 12), copper, lab, NOZZLE.x, 1.5, NOZZLE.z);
  mesh(new THREE.SphereGeometry(0.15, 12, 8), copper, lab, NOZZLE.x, 1.76, NOZZLE.z);
  const horn = mesh(new THREE.CylinderGeometry(0.13, 0.42, 0.42, 24, 1, true), brass, lab, NOZZLE.x, NOZZLE.y + 0.02, NOZZLE.z);
  (horn.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
  const nozzleGlow = new THREE.MeshStandardMaterial({ color: '#3a2a50', emissive: '#9b7bff', emissiveIntensity: 0, roughness: 0.4 });
  const ng = mesh(new THREE.CircleGeometry(0.4, 24), nozzleGlow, lab, NOZZLE.x, NOZZLE.y - 0.18, NOZZLE.z, false);
  ng.rotation.x = Math.PI / 2;
  // the lever on the machine's right: a slotted brass plate, an iron arm with a red ball; pivots at LEVER
  box(0.12, 0.9, 0.3, brass, lab, LEVER.x + 0.02, LEVER.y - 0.2, LEVER.z);
  const lever = new THREE.Group();
  lever.position.copy(LEVER);
  lab.add(lever);
  const arm = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8), iron, lever, 0.08, 0.37, 0);
  arm.rotation.z = 0;
  mesh(new THREE.SphereGeometry(0.09, 16, 12), std('#d6453a', { roughness: 0.35 }), lever, 0.08, 0.76, 0);
  // the jar under the nozzle on a small table: glass, a dark fill that rises, a brass lid
  const glass = new THREE.MeshStandardMaterial({ color: '#dff6ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const shadowInk = new THREE.MeshStandardMaterial({ color: '#0e0a16', roughness: 1, emissive: '#3a2468', emissiveIntensity: 0.5 }); // a dark violet smoke
  box(0.8, 0.06, 0.8, darkWood, lab, JAR.x, 0.62, JAR.z);
  for (const [dx, dz] of [[-0.33, -0.33], [0.33, -0.33], [-0.33, 0.33], [0.33, 0.33]]) box(0.06, 0.6, 0.06, darkWood, lab, JAR.x + dx, 0.3, JAR.z + dz);
  mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 24), glass, lab, JAR.x, 0.9, JAR.z, false);
  const jf = new THREE.CylinderGeometry(0.21, 0.21, 0.46, 24);
  jf.translate(0, 0.23, 0);
  const jarFill = mesh(jf, shadowInk, lab, JAR.x, 0.66, JAR.z, false);
  jarFill.scale.y = 0.001;
  // a workbench at the back left with bottles and a lamp, a stool, a chalkboard of sums
  box(1.8, 0.08, 0.8, darkWood, lab, -2.4, 0.95, -3.9);
  for (const x of [-3.2, -1.6]) box(0.08, 0.92, 0.7, darkWood, lab, x, 0.46, -3.9);
  for (let i = 0; i < 6; i++) {
    const c = ['#7fd1b9', '#f2c14e', '#e77a64', '#9b7bff', '#7fb2f0', '#f29ac0'][i];
    mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28 + 0.1 * (i % 2), 12), std(c, { transparent: true, opacity: 0.85, roughness: 0.15 }), lab, -3.1 + i * 0.27, 1.13, -3.8 + (i % 2) * 0.15);
  }
  const board = sign(['E = mc²?', 'light → jar', 'shade ≠ dark'], 1.6, 1.1, '#2b3a36', '#f6f1df', '#7a4a32');
  board.position.set(-1.6, 2.4, -4.72);
  lab.add(board);
  const plan = sign(['SUN-BOTTLER', 'Mk. IV'], 0.9, 0.55, '#f6f1df', '#2b3a36');
  plan.position.set(2.5, 2.3, -4.72);
  lab.add(plan);

  // ---- the shelf wall: four shelves of jars along the left wall, each jar a glass, a dark fill and a lid
  const shelfFills: THREE.Mesh[] = [];
  const shelfLids: THREE.Mesh[] = [];
  const shelfPos: { p: THREE.Vector3; row: number }[] = [];
  const lidM = brass;
  const fillG = new THREE.CylinderGeometry(0.13, 0.13, 0.3, 16);
  fillG.translate(0, 0.15, 0);
  for (let row = 0; row < 4; row++) {
    const y = 0.55 + row * 0.78;
    box(0.42, 0.05, 7.2, darkWood, lab, -3.72, y, -0.9);
    for (let i = 0; i < 12; i++) {
      const z = -4.1 + i * 0.58 + (row % 2) * 0.12;
      if (z > 2.5) continue;
      const x = SHELF_X - 0.25 + (i % 3) * 0.04;
      mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 16), glass, lab, x, y + 0.205, z, false);
      const f = mesh(fillG, shadowInk, lab, x, y + 0.03, z, false);
      shelfFills.push(f);
      shelfPos.push({ p: V(x, y + 0.03, z), row });
      const lid = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), lidM, lab, x, y + 0.41, z, false);
      shelfLids.push(lid);
    }
  }
  // brackets
  for (const z of [-4.2, -1.5, 1.2]) box(0.4, 3.2, 0.06, darkWood, lab, -3.72, 1.7, z);

  // ---- the shop corner by the window: a counter with a till, the sign hung over it
  box(2.0, 1.0, 0.7, darkWood, lab, COUNTER.x, 0.5, COUNTER.z - 0.6);
  box(2.1, 0.06, 0.8, std('#f2c14e'), lab, COUNTER.x, 1.03, COUNTER.z - 0.6);
  box(0.4, 0.3, 0.3, brass, lab, COUNTER.x + 0.6, 1.2, COUNTER.z - 0.6);
  const shop = sign(['SHADOWS REMOVED', '1 COIN · NO REFUNDS'], 1.9, 0.7, '#f2c14e', '#2a1f2e');
  shop.position.set(COUNTER.x, 2.75, COUNTER.z - 1.6);
  lab.add(shop);
  for (const dx of [-0.8, 0.8]) mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 6), iron, lab, COUNTER.x + dx, 3.9, COUNTER.z - 1.6, false);
  // a flexible hose from the machine to the counter (the vacuum)
  // round 4: slung overhead (along the floor it crossed in front of Ida in every front view of the lab)
  const curve = new THREE.CatmullRomCurve3([V(0.9, 1.6, -1.75), V(1.4, 2.9, -1.2), V(2.4, 3.1, 0.6), V(3.2, 2.6, 2.3), MOUTH.clone().add(V(0.1, 0.25, -0.3)), MOUTH.clone().add(V(0.1, 0.05, -0.25))]);
  mesh(new THREE.TubeGeometry(curve, 48, 0.07, 10), std('#5a4a6a', { roughness: 0.5 }), lab, 0, 0, 0, false);
  const mouth = mesh(new THREE.CylinderGeometry(0.07, 0.16, 0.22, 16, 1, true), brass, lab, MOUTH.x, MOUTH.y, MOUTH.z, false);
  mouth.rotation.x = Math.PI / 2.4;

  // ================================================================ THE SQUARE (x = 40)
  const sq = new THREE.Group();
  sq.position.copy(SQ);
  root.add(sq);
  const tilesRed = paint('tiles', { base: '#c8583f', seed: 21, grime: 0, rotate: true });
  const tilesTeal = paint('tiles', { base: '#3f8a86', seed: 22, grime: 0, rotate: true });
  /** a house: plaster box, a pitched roof, a door and two windows (front faces +z) */
  const house = (x: number, z: number, w: number, h: number, d: number, wall: string, roof: THREE.Material, seed: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    sq.add(g);
    box(w, h, d, paint('plaster', { base: wall, seed, grime: 0.3 }), g, 0, h / 2, -d / 2);
    const rise = 1.4;
    const slope = Math.atan2(rise, d / 2);
    const run = (d / 2 + 0.35) / Math.cos(slope);
    for (const s of [1, -1]) {
      const slab = box(w + 0.5, 0.14, run, roof, g, 0, h + rise / 2 - 0.05, -d / 2 + (s * (d / 2 + 0.35)) / 2);
      slab.rotation.x = s * slope;
    }
    for (const sx of [-1, 1]) {
      const tri = new THREE.Shape();
      tri.moveTo(0, h);
      tri.lineTo(d, h);
      tri.lineTo(d / 2, h + rise);
      tri.closePath();
      const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.2, bevelEnabled: false });
      tg.rotateY(Math.PI / 2);
      mesh(tg, paint('plaster', { base: wall, seed, grime: 0 }), g, sx > 0 ? w / 2 - 0.2 : -w / 2, 0, 0);
    }
    return g;
  };
  const window_ = (g: THREE.Object3D, x: number, y: number, w = 0.9, h = 1.1, frame = '#2f4f62') => {
    const lit = canvasTexture(128, 128, (c) => {
      const gr = c.createLinearGradient(0, 0, 128, 128);
      gr.addColorStop(0, '#cfe8f4');
      gr.addColorStop(0.5, '#7fa8c0');
      gr.addColorStop(1, '#4a5f78');
      c.fillStyle = gr;
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath();
      c.moveTo(20, 128);
      c.lineTo(70, 0);
      c.lineTo(95, 0);
      c.lineTo(45, 128);
      c.fill();
    });
    mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: lit, roughness: 0.15 }), g, x, y, 0.02, false);
    const fm = std(frame);
    for (const [bw, bh, bx, by] of [[w + 0.16, 0.09, x, y + h / 2], [w + 0.16, 0.09, x, y - h / 2], [0.09, h, x - w / 2, y], [0.09, h, x + w / 2, y], [0.05, h, x, y], [w, 0.05, x, y]] as number[][])
      box(bw, bh, 0.08, fm, g, bx, by, 0.05);
    box(w + 0.3, 0.07, 0.25, std('#f6f1df'), g, x, y - h / 2 - 0.08, 0.12);
  };
  const door = (g: THREE.Object3D, x: number, col: string) => {
    box(1.1, 2.1, 0.08, std(col, { roughness: 0.5 }), g, x, 1.05, 0.04);
    box(1.3, 0.12, 0.12, std('#f6f1df'), g, x, 2.16, 0.06);
    mesh(new THREE.SphereGeometry(0.05, 10, 8), brass, g, x + 0.38, 1.0, 0.12, false);
  };
  // the bakery (left): coral plaster, a striped awning, a sign, a table out front (the shadow kneads here)
  const bakery = house(BAKERY_DOOR.x - SQ.x + 1.0, -3.0, 5.2, 4.0, 5, '#f2a48e', tilesRed, 31);
  door(bakery, -1.0, '#3f8a86');
  window_(bakery, 1.0, 1.55, 1.5, 1.2);
  window_(bakery, -1.0, 3.2, 0.8, 0.8);
  window_(bakery, 1.2, 3.2, 0.8, 0.8);
  const bsign = sign(['BAKERY'], 2.2, 0.55, '#f6f1df', '#c8583f');
  bsign.position.set(0, 2.62, 0.08);
  bakery.add(bsign);
  const awn = canvasTexture(256, 64, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#f6f1df' : '#e77a64';
      c.fillRect(i * 32, 0, 32, 64);
    }
  });
  const aw = mesh(new THREE.PlaneGeometry(2.2, 0.9), new THREE.MeshStandardMaterial({ map: awn, side: THREE.DoubleSide, roughness: 0.8 }), bakery, 1.0, 2.35, 0.4);
  aw.rotation.x = -0.9;
  // the table and the dough
  box(1.4, 0.06, 0.8, darkWood, sq, BAKERY_DOOR.x - SQ.x + 0.2, 0.9, BAKERY_DOOR.z + 1.4);
  for (const [dx, dz] of [[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]]) box(0.06, 0.88, 0.06, darkWood, sq, BAKERY_DOOR.x - SQ.x + 0.2 + dx, 0.44, BAKERY_DOOR.z + 1.4 + dz);
  const dough = mesh(new THREE.SphereGeometry(0.25, 20, 12), std('#f3dcb0', { roughness: 0.9 }), sq, BAKERY_DOOR.x - SQ.x + 0.25, 0.98, BAKERY_DOOR.z + 1.4);
  dough.scale.set(1.2, 0.5, 1.0);
  for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.11, 12, 8), std('#c98a52'), sq, BAKERY_DOOR.x - SQ.x - 0.3 + i * 0.13, 0.98, BAKERY_DOOR.z + 1.55 - (i % 2) * 0.2).scale.set(1.4, 0.7, 1);

  // the town hall (middle): butter-yellow, a clock in the gable, steps and a podium
  const hall = house(PODIUM.x - SQ.x, -4.6, 6.4, 5.2, 5, '#f4d98a', tilesTeal, 33);
  door(hall, 0, '#c8583f');
  window_(hall, -2.0, 1.7, 1.0, 1.4);
  window_(hall, 2.0, 1.7, 1.0, 1.4);
  window_(hall, -1.6, 3.9, 0.9, 1.0);
  window_(hall, 1.6, 3.9, 0.9, 1.0);
  const clock = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#fbf3dc';
    c.beginPath();
    c.arc(128, 128, 122, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a1f2e';
    c.lineWidth = 10;
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
      c.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
      c.stroke();
    }
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(128, 128);
    c.lineTo(128, 52);
    c.moveTo(128, 128);
    c.lineTo(180, 140);
    c.stroke();
  });
  mesh(new THREE.CircleGeometry(0.62, 32), new THREE.MeshStandardMaterial({ map: clock, roughness: 0.6 }), hall, 0, 5.75, 0.25, false);
  mesh(new THREE.TorusGeometry(0.64, 0.06, 8, 32), brass, hall, 0, 5.75, 0.25, false);
  const hsign = sign(['TOWN HALL'], 2.6, 0.5, '#3f8a86', '#f6f1df', '#f6f1df');
  hsign.position.set(0, 2.75, 0.08);
  hall.add(hsign);
  const stone = paint('stone', { base: '#d8cfc0', seed: 34, grime: 0.2 });
  for (let i = 0; i < 3; i++) box(4.2 - i * 0.5, 0.3, 1.0 - i * 0.25, stone, sq, PODIUM.x - SQ.x, 0.15 + i * 0.3, -4.0 + i * 0.12);
  // round 5: a lectern, not a wall (at 1.0 tall it hid the speaking shadow up to its hat)
  box(0.8, 0.55, 0.45, darkWood, sq, PODIUM.x - SQ.x, PODIUM.y + 0.275, PODIUM.z + 0.55);
  const pseal = sign(['★'], 0.5, 0.5, '#c8583f', '#f2c14e', '#f2c14e');
  pseal.position.set(PODIUM.x - SQ.x, PODIUM.y + 0.28, PODIUM.z + 0.785);
  pseal.scale.setScalar(0.8);
  sq.add(pseal);
  // bunting across the square
  const flagC = ['#e77a64', '#f2c14e', '#7fd1b9', '#7fb2f0'];
  for (let i = 0; i < 18; i++) {
    const k = i / 17;
    const p = V(36.0 + k * 10.0, 5.6 - Math.sin(k * Math.PI) * 0.9, -1.2 + k * 0.6);
    const fgeo = new THREE.BufferGeometry().setFromPoints([V(-0.18, 0, 0), V(0.18, 0, 0), V(0, -0.42, 0)]);
    fgeo.computeVertexNormals();
    const fm = new THREE.Mesh(fgeo, std(flagC[i % 4], { side: THREE.DoubleSide }));
    fm.position.copy(p).sub(SQ);
    sq.add(fm);
  }
  const line = new THREE.CatmullRomCurve3([V(-4.0, 5.6, -1.2), V(1.0, 4.7, -0.9), V(6.0, 5.6, -0.6)]);
  mesh(new THREE.TubeGeometry(line, 32, 0.015, 4), iron, sq, 0, 0, 0, false);
  // the lab's front (right): mint, a round window, a sign
  const labF = house(LAB_DOOR.x - SQ.x + 0.4, -3.0, 4.6, 4.4, 5, '#a8dcc8', tilesRed, 35);
  door(labF, -0.4, '#9b7bff');
  window_(labF, 1.3, 1.7, 0.8, 1.0);
  const lsign = sign(['DR. I. QUILL', 'SHADOW SHOP'], 2.4, 0.8, '#2b3a36', '#f2c14e', '#f2c14e');
  lsign.position.set(0, 3.0, 0.08);
  labF.add(lsign);
  // a fountain in the middle of the square, low, so it doesn't block the hall
  // round 1: it filled the hook's foreground; now off to the right of the square
  const FX = 6.2, FZ = 3.2;
  mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.5, 32), stone, sq, FX, 0.25, FZ);
  mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.06, 32), std('#7fb2f0', { roughness: 0.1, metalness: 0.2 }), sq, FX, 0.46, FZ, false);
  mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.3, 12), stone, sq, FX, 0.9, FZ);
  mesh(new THREE.SphereGeometry(0.35, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone, sq, FX, 1.5, FZ);
  // houses filling the back and the sides
  house(-9.5, -2.0, 4.5, 3.6, 5, '#cfe2f3', tilesTeal, 41);
  house(14.0, -2.5, 4.8, 3.8, 5, '#f2c6d8', tilesRed, 42);
  house(-1.0, -12.0, 6.0, 5.0, 5, '#f6f1df', tilesRed, 43);
  house(6.5, -11.0, 5.0, 4.4, 5, '#cfe8c0', tilesTeal, 44);
  house(-7.5, -11.5, 5.0, 4.0, 5, '#f4d98a', tilesRed, 45);
  // pigeons by the podium: a grey body, a head, a beak
  const pigeons: THREE.Group[] = [];
  const grey = std('#7d8296', { roughness: 0.8 });
  const dove = std('#4f6a78', { roughness: 0.8 });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.position.set(PODIUM.x - SQ.x - 1.6 + i * 0.62 + R() * 0.2, 0, PODIUM.z + 2.2 + R() * 0.8);
    g.rotation.y = Math.PI + (R() - 0.5) * 0.8; // facing the podium
    sq.add(g);
    const body = mesh(new THREE.SphereGeometry(0.15, 14, 10), grey, g, 0, 0.17, 0);
    body.scale.set(1, 0.85, 1.45);
    mesh(new THREE.SphereGeometry(0.085, 12, 8), dove, g, 0, 0.32, 0.17);
    const beak = mesh(new THREE.ConeGeometry(0.025, 0.07, 6), std('#f2c14e'), g, 0, 0.31, 0.27);
    beak.rotation.x = Math.PI / 2;
    // round 5: big white eyes so a pigeon reads as a bird, not a grey ball
    for (const sx of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.032, 10, 8), std('#ffffff', { roughness: 0.4 }), g, sx * 0.05, 0.345, 0.225, false);
      mesh(new THREE.SphereGeometry(0.016, 6, 4), iron, g, sx * 0.055, 0.35, 0.25, false);
    }
    for (const sx of [-1, 1]) {
      const wing = mesh(new THREE.SphereGeometry(0.1, 10, 6), dove, g, sx * 0.12, 0.2, -0.02);
      wing.scale.set(0.35, 0.6, 1.2);
    }
    const tail = mesh(new THREE.ConeGeometry(0.08, 0.2, 4), grey, g, 0, 0.2, -0.2);
    tail.rotation.x = -Math.PI / 2.4;
    g.scale.setScalar(1.5);
    pigeons.push(g);
  }
  // far hills to fill the horizon
  const hillM = paint('grass', { seed: 51, grime: 0, tint: '#c8dcb0' });
  for (const [x, z, sx, sy] of [[-40, -110, 70, 16], [50, -130, 90, 22], [120, -80, 60, 12], [-100, -60, 60, 10]]) {
    const hill = mesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillM, root, x, -0.5, z, false);
    hill.scale.set(sx, sy, sx * 0.6);
  }
  // round 7: theirs put the fact on an in-world sign (ref 2's "STORM OIL" tin); ours, a chalkboard on an easel
  const easel = new THREE.Group();
  easel.position.set(40.25, 0, 1.15);
  easel.rotation.y = 0.42;
  root.add(easel);
  const legWood = std('#6a4a32', { roughness: 0.8 });
  for (const [x, z, rz, rx] of [[-0.42, 0.12, 0.12, -0.12], [0.42, 0.12, -0.12, -0.12], [0, -0.35, 0, 0.3]] as const) {
    const leg = mesh(new THREE.BoxGeometry(0.05, 1.75, 0.05), legWood, easel, x, 0.85, z, false);
    leg.rotation.set(rx, 0, rz);
  }
  const board = sign(['A SHADOW =', 'THE LIGHT', 'YOU BLOCK'], 1.05, 0.82, '#2f4a3e', '#f4f1e6', '#8a6a4a');
  board.position.set(0, 1.25, 0.2);
  board.rotation.x = -0.12;
  easel.add(board);
  mesh(new THREE.BoxGeometry(1.0, 0.04, 0.1), legWood, easel, 0, 0.82, 0.25, false);
  easel.visible = false;
  return { lever, bulbs, nozzleGlow, jarFill, shelfFills, shelfLids, shelfPos, pigeons, dough, easel };
}
