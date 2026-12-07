// Recipe: a sunny city crossing (refs 17, 18). Asphalt with lane paint and a crosswalk, kerbed pavements, a row of
// buildings each side (brick and stucco, window grids set INTO the wall, cornices, a striped awning, a marquee sign),
// a traffic-light mast arm, street signs, lamp posts, trees, a city skyline with a landmark tower in the haze.
// Layout: the road runs along -z, 10 m wide (x -5..5), pavements to x = +-8.5, facades from there; the cross street
// is at z = -14. Camera low by the kerb, looking down -z.
import * as THREE from 'three';
import { rng } from '../../util';
import { SetBuild } from '../build';
import { Skyline } from '../far';
import { labelTex, mesh, projectUVs, rbox, sign, V } from '../props';
import { HARD_DAY, STORM_DUSK } from '../rigs';
import { css, surface } from '../surfaces';

/** The road markings painted on a canvas (lane lines, a stop line, crosswalk bars) laid over the asphalt. */
function markings(w: number, d: number) {
  const px = 40;
  const cv = document.createElement('canvas');
  cv.width = w * px; cv.height = d * px;
  const c = cv.getContext('2d')!;
  c.fillStyle = css('#f2efe6', 0.92);
  for (let z = 0; z < d; z += 6) if (Math.abs(z - (d - 14)) > 5) c.fillRect((w / 2 - 0.06) * px, z * px, 0.12 * px, 3 * px); // dashed centre
  c.fillStyle = css('#f2c23a', 0.95);
  for (const zz of [d - 6, d - 26]) for (let x = 0.4; x < w - 0.2; x += 1.1) c.fillRect(x * px, (zz - 0.15) * px, 0.6 * px, 3.2 * px); // crosswalks
  c.fillStyle = css('#f2efe6', 0.95);
  c.fillRect(0.3 * px, (d - 2.2) * px, (w / 2 - 0.4) * px, 0.4 * px); // stop line
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** A building: a box in a painted surface, window bays set into it (dark glass that mirrors the sky, white frames,
 *  sills), a cornice, a ground-floor storefront. Faces +x (sx = -1, left side) or -x (sx = 1). */
function building(o: { x: number; z: number; w: number; h: number; d: number; sx: number; kind: 'brick' | 'plaster'; base: string; seed: number; awning?: string; label?: string }) {
  const g = new THREE.Group();
  const r = rng(o.seed);
  const wallM = surface(o.kind, { base: o.base, seed: o.seed % 5 + 1, grime: 0.35, scale: o.kind === 'brick' ? 0.45 : 1 });
  const faceX = o.x - o.sx * (o.d / 2); // the street face
  rbox(o.d, o.h, o.w, wallM, g, o.x, o.h / 2, o.z, 0.02, o.seed);
  const glass = new THREE.MeshStandardMaterial({ color: '#1c2a3a', roughness: 0.05, metalness: 0.2, envMapIntensity: 1.4 });
  const frame = new THREE.MeshStandardMaterial({ color: r() < 0.5 ? '#f2efe8' : '#2a2a2e', roughness: 0.5 });
  const stone = surface('stone', { base: '#d8d0c0', seed: 3, grime: 0 });
  const cols = Math.max(2, Math.floor(o.w / 1.9)), floorH = 3.2;
  for (let f = 1; f * floorH + 2 < o.h; f++) for (let i = 0; i < cols; i++) {
    const z = o.z - o.w / 2 + (i + 0.5) * (o.w / cols), y = f * floorH + 1.0;
    // the reveal: four frame bars standing 0.14 m proud of the wall, the glass just in front of the wall between them
    const out = -o.sx; // towards the street
    for (const [bw, bh, dz, dy] of [[1.0, 0.1, 0, 0.8], [1.0, 0.1, 0, -0.8], [0.1, 1.7, -0.45, 0], [0.1, 1.7, 0.45, 0]] as number[][])
      rbox(0.14, bh, bw, frame, g, faceX + out * 0.07, y + dy, z + dz, 0.012);
    const pane = mesh(new THREE.PlaneGeometry(0.82, 1.52), glass, g, faceX + out * 0.015, y, z, false);
    pane.rotation.y = -o.sx * Math.PI / 2;
    rbox(0.1, 0.05, 0.84, frame, g, faceX + out * 0.05, y + 0.25, z, 0.01); // transom
    rbox(0.24, 0.08, 1.2, stone, g, faceX + out * 0.12, y - 0.88, z, 0.02); // sill
    if (r() < 0.3) rbox(0.02, 0.5 + r() * 0.8, 0.8, new THREE.MeshStandardMaterial({ color: ['#e8d8b0', '#c84a3a', '#5a7ab0'][Math.floor(r() * 3)], roughness: 0.9 }), g, faceX + out * 0.03, y + 0.4, z, 0.005); // a half-drawn blind
  }
  rbox(0.5, 0.35, o.w + 0.2, stone, g, faceX - o.sx * 0.2, o.h - 0.2, o.z, 0.04); // cornice
  rbox(0.3, 0.18, o.w + 0.1, stone, g, faceX - o.sx * 0.12, floorH + 0.1, o.z, 0.03); // string course
  // the storefront: a big window (reflects the street), a door, an awning
  const shopW = o.w * 0.7;
  const sp = mesh(new THREE.PlaneGeometry(shopW, 2.2), glass, g, faceX + o.sx * 0.01, 1.4, o.z, false);
  sp.rotation.y = -o.sx * Math.PI / 2;
  rbox(0.12, 2.5, 0.1, frame, g, faceX, 1.3, o.z - shopW / 2, 0.01);
  rbox(0.12, 2.5, 0.1, frame, g, faceX, 1.3, o.z + shopW / 2, 0.01);
  if (o.awning) {
    const ac = document.createElement('canvas'); ac.width = 256; ac.height = 64;
    const ax = ac.getContext('2d')!;
    for (let i = 0; i < 16; i++) { ax.fillStyle = i % 2 ? '#fbf4e4' : o.awning; ax.fillRect(i * 16, 0, 16, 64); }
    const at = new THREE.CanvasTexture(ac); at.colorSpace = THREE.SRGBColorSpace;
    const aw = mesh(new THREE.BoxGeometry(1.4, 0.04, shopW + 0.4), new THREE.MeshStandardMaterial({ map: at, roughness: 0.85 }), g, faceX - o.sx * 0.7, 2.75, o.z);
    aw.rotation.z = o.sx * 0.35;
    const valance = mesh(new THREE.PlaneGeometry(shopW + 0.4, 0.28), new THREE.MeshStandardMaterial({ map: at, roughness: 0.85, side: THREE.DoubleSide }), g, faceX - o.sx * 1.35, 2.38, o.z);
    valance.rotation.y = Math.PI / 2;
  }
  if (o.label) {
    const s = sign(o.label, { w: Math.min(o.w * 0.6, 4), h: 0.55, bg: '#1a1a22', ink: '#f4d27a', border: '#f4d27a', glow: 0.6 });
    s.position.set(faceX - o.sx * 0.06, 2.95 + (o.awning ? 0.4 : 0), o.z);
    s.rotation.y = -o.sx * Math.PI / 2;
    g.add(s);
  }
  return g;
}

export function buildStreet(scene: THREE.Scene, seed = 11): SetBuild {
  const R = rng(seed);
  const root = new THREE.Group();
  scene.add(root);
  const L = 120, zc = -L / 2 + 10;
  // ---------------- ground: asphalt, markings, pavements with kerbs
  const road = new THREE.PlaneGeometry(10, L).rotateX(-Math.PI / 2);
  projectUVs(road);
  mesh(road, surface('asphalt', { seed: 2 }), root, 0, 0, zc, false);
  const mk = mesh(new THREE.PlaneGeometry(10, L).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: markings(10, L), transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), root, 0, 0.004, zc, false);
  mk.receiveShadow = true;
  const cross = new THREE.PlaneGeometry(60, 10).rotateX(-Math.PI / 2);
  projectUVs(cross);
  mesh(cross, surface('asphalt', { seed: 3 }), root, 0, 0.002, -14, false);
  const pave = surface('concrete', { seed: 4 });
  const kerb = surface('stone', { base: '#cfc8bc', seed: 6, grime: 0.1 });
  for (const sx of [-1, 1]) for (const [z0, z1] of [[10, -8.5], [-19.5, -L + 10]]) {
    const len = z0 - z1;
    rbox(3.5, 0.16, len, pave, root, sx * 6.75, 0.08, (z0 + z1) / 2, 0.01);
    rbox(0.22, 0.17, len, kerb, root, sx * 5.08, 0.085, (z0 + z1) / 2, 0.03);
  }
  // ---------------- the facades: both sides, varied heights, widths, materials and colours
  const pal = ['#b04a34', '#c8643a', '#e8c89a', '#8a3a2a', '#d8d0c0', '#2f8a8a', '#a8b8c8'];
  const labels = ['BARBER', 'DINER', '', 'HARDWARE', '', 'PHARMACY', ''];
  const awnings = ['#c8281e', '', '#2a6ac8', '', '#2a8a4a', '', '#e8a020'];
  let k = 0;
  for (const sx of [-1, 1]) {
    for (let z = 8; z > -L + 12;) {
      const w = 7 + R() * 6;
      if (z > -19.5 && z - w < -8.5) { z = -19.5; continue; } // a building would span the cross street: start past it
      const h = 9 + Math.floor(R() * 4) * 3.2;
      root.add(building({ x: sx * (8.5 + 4), z: z - w / 2, w: w - 0.15, h, d: 8, sx, kind: R() < 0.55 ? 'brick' : 'plaster', base: pal[k % pal.length], seed: seed + k, awning: awnings[k % awnings.length] || undefined, label: labels[k % labels.length] || undefined }));
      z -= w; k++;
    }
  }
  // ---------------- street furniture: a traffic-light mast arm, signs, lamp posts, trees
  const iron = new THREE.MeshStandardMaterial({ color: '#3a3c40', roughness: 0.4, metalness: 0.6 });
  const mast = new THREE.Group();
  mast.position.set(5.5, 0, -9.2);
  mesh(new THREE.CylinderGeometry(0.12, 0.16, 6.2, 12), iron, mast, 0, 3.1, 0);
  const arm = mesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 10), iron, mast, -3.4, 5.9, 0);
  arm.rotation.z = Math.PI / 2 + 0.05;
  const head = (x: number) => {
    const hd = new THREE.Group();
    rbox(0.42, 1.15, 0.36, new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.5 }), hd, 0, 0, 0, 0.05);
    ['#ff3a2a', '#ffb02a', '#3aff7a'].forEach((col, i) => {
      const on = i === 2;
      mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshStandardMaterial({ color: '#111', emissive: col, emissiveIntensity: on ? 2.2 : 0.08 }), hd, 0, 0.34 - i * 0.34, 0.185, false);
      const visor = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 16, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#1a1a1c', side: THREE.DoubleSide }), hd, 0, 0.36 - i * 0.34, 0.25);
      visor.rotation.x = Math.PI / 2;
    });
    hd.position.set(x, 5.35, 0.05);
    hd.rotation.y = Math.PI;
    mast.add(hd);
  };
  head(-2.2); head(-5.6);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), new THREE.MeshStandardMaterial({ map: labelTex('5th AVE', '#ffffff', '#1f7a3a', 512, 120), roughness: 0.4 }));
  street.position.set(-0.8, 6.25, 0.08); street.rotation.y = Math.PI; mast.add(street);
  root.add(mast);
  const speed = sign('SPEED\nLIMIT\n25', { w: 0.6, h: 0.78, bg: '#f6f6f2', ink: '#111', border: '#111', depth: 0.02 });
  speed.position.set(5.6, 2.4, -2.5); // faces +z: towards the traffic and the camera
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), iron, root, 5.6, 1.25, -2.45);
  root.add(speed);
  const lamps: THREE.MeshStandardMaterial[] = [];
  for (const sx of [-1, 1]) for (let z = 2; z > -L + 20; z -= 16) {
    if (z < -8 && z > -20) continue;
    const lp = new THREE.Group();
    lp.position.set(sx * 5.5, 0, z + (sx > 0 ? 8 : 0));
    mesh(new THREE.CylinderGeometry(0.07, 0.11, 5, 10), iron, lp, 0, 2.5, 0);
    const a = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8), iron, lp, -sx * 0.6, 4.95, 0);
    a.rotation.z = Math.PI / 2;
    const gm = new THREE.MeshStandardMaterial({ color: '#f4eedc', emissive: '#ffd8a0', emissiveIntensity: 0, roughness: 0.3 });
    lamps.push(gm);
    rbox(0.5, 0.1, 0.25, gm, lp, -sx * 1.2, 4.9, 0, 0.03);
    root.add(lp);
  }
  // trees in pavement pits: a trunk and a clump of leafy lobes (each tree its own shape and green)
  const bark = surface('bark', { seed: 4, base: '#6a5a48' });
  for (const sx of [-1, 1]) for (let z = -2; z > -L + 25; z -= 12) {
    if (z < -7 && z > -21) continue;
    const tz = z + (sx > 0 ? 5 : -1) + (R() - 0.5) * 2;
    mesh(projectUVs(new THREE.CylinderGeometry(0.1, 0.16, 3, 8)), bark, root, sx * 6.2, 1.5, tz);
    const leaf = new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.27 + (R() - 0.5) * 0.05, 0.45, 0.3 + R() * 0.08), roughness: 0.8, flatShading: true });
    for (let i = 0; i < 7; i++) {
      const s = 0.7 + R() * 0.6;
      const b = mesh(new THREE.IcosahedronGeometry(s, 1), leaf, root, sx * 6.2 + (R() - 0.5) * 1.6, 3.4 + R() * 1.4, tz + (R() - 0.5) * 1.6);
      b.scale.y = 0.8;
    }
  }
  // ---------------- the far layer: a skyline with a landmark tower at the end of the street
  const city = new Skyline({ kind: 'city', radius: 210, height: 90, seed: seed + 5, base: -2, windows: 0.6 });
  root.add(city.mesh);
  const tower = new THREE.Group();
  const glassT = new THREE.MeshStandardMaterial({ color: '#4a5a7a', roughness: 0.15, metalness: 0.4 });
  rbox(14, 90, 14, glassT, tower, 0, 45, 0, 0.3);
  rbox(10, 14, 10, glassT, tower, 0, 97, 0, 0.3);
  mesh(new THREE.ConeGeometry(2, 14, 4), new THREE.MeshStandardMaterial({ color: '#c8281e', roughness: 0.4 }), tower, 0, 111, 0);
  tower.position.set(14, 0, -160);
  root.add(tower);

  return {
    root,
    marks: { kerb: V(4.4, 0, -3.5), crossing: V(1.2, 0, -6.4), pavement: V(-6.4, 0.16, -4) },
    cams: {
      // low at the kerb, wide: the crosswalk, the mast arm overhead, the street running to the tower (ref 17)
      kerbLow: { pos: V(5.9, 0.75, 3.5), tgt: V(1.0, 2.6, -30), fov: 66 },
      // up a facade from the pavement (ref 18): the cornice, windows and a sign against the sky
      facadeUp: { pos: V(2.0, 1.1, 3.0), tgt: V(-8.5, 7.5, -1.5), fov: 66 },
    },
    look: HARD_DAY,
    looks: { day: HARD_DAY, dusk: STORM_DUSK },
    far: [city],
    practicals: (k) => { for (const m of lamps) m.emissiveIntensity = 2.6 * k; },
    update: () => {},
  };
}
