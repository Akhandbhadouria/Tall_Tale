// Recipe: low orbit (refs 2, 4, 7). A planet below with a glowing limb, a nebula and three sizes of stars, one hard
// sun, and a long station hull with rows of lit windows, a glowing trim line, solar wings and its name painted on.
// The hull is a set piece (swap in your own vehicle); the planet, sky and light are the environment.
// Layout: the hull runs along x at the origin; the planet's top is ~12 m below, its centre far down at -z.
import * as THREE from 'three';
import { SetBuild } from '../build';
import { Sparkles } from '../far';
import { decal, mesh, rbox, V } from '../props';
import { SPACE } from '../rigs';
import { Planet } from '../skies';
import { surface } from '../surfaces';

export function buildOrbit(scene: THREE.Scene, seed = 5): SetBuild {
  const root = new THREE.Group();
  scene.add(root);
  const planet = new Planet({ radius: 220, sunDir: SPACE.keyDir, seed });
  planet.group.position.set(0, -236, -120);
  planet.group.rotation.x = Math.PI / 2.3; // the equator towards the camera, not the ice cap
  root.add(planet.group);

  // ---------------- the hull: a long bevelled body, a nose, window rows, a trim line, wings, a name
  const hull = new THREE.Group();
  root.add(hull);
  const skin = surface('metal', { base: '#5a5e6a', seed, bump: 1.4, metalness: 0.45 });
  rbox(14, 2.2, 2.6, skin, hull, 0, 0, 0, 0.35);
  const nose = mesh(new THREE.CylinderGeometry(0.6, 1.5, 3, 6), skin, hull, 8.4, 0, 0);
  nose.rotation.z = -Math.PI / 2;
  const glow = new THREE.MeshStandardMaterial({ color: '#2a1a08', emissive: '#ffc070', emissiveIntensity: 0, roughness: 0.2 });
  for (let i = 0; i < 16; i++) {
    const w = rbox(0.34, 0.6, 0.06, glow, hull, -6 + i * 0.78, 0.1, 1.31, 0.08);
    w.userData.i = i;
  }
  const trim = new THREE.MeshStandardMaterial({ color: '#3a1404', emissive: '#ff6a1a', emissiveIntensity: 0, roughness: 0.3 });
  rbox(14, 0.06, 0.04, trim, hull, 0, -0.75, 1.3, 0.02);
  const name = decal('LODESTAR', 4.2, 0.6, '#eef0f4');
  name.position.set(0, 0.85, 1.31);
  hull.add(name);
  // solar wings: a truss and blue cell panels with a cell grid
  const cc = document.createElement('canvas'); cc.width = 256; cc.height = 512;
  const cx = cc.getContext('2d')!;
  cx.fillStyle = '#18306a'; cx.fillRect(0, 0, 256, 512);
  cx.strokeStyle = '#8ab0ff'; cx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, 512); cx.stroke(); }
  for (let y = 0; y <= 512; y += 32) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(256, y); cx.stroke(); }
  const cellT = new THREE.CanvasTexture(cc); cellT.colorSpace = THREE.SRGBColorSpace;
  const cells = new THREE.MeshStandardMaterial({ map: cellT, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
  const truss = new THREE.MeshStandardMaterial({ color: '#c8c8cc', roughness: 0.4, metalness: 0.7 });
  for (const sz of [-1, 1]) {
    rbox(0.12, 0.12, 4, truss, hull, -4, 0, sz * 3.2, 0.02);
    for (const dx of [-1.3, 1.3]) {
      const p = mesh(new THREE.BoxGeometry(2.2, 0.04, 4.2), cells, hull, -4 + dx, 0, sz * 5.4);
      p.rotation.x = 0.35;
    }
  }
  const tank = new THREE.MeshStandardMaterial({ color: '#f2c23a', roughness: 0.35, metalness: 0.3 });
  for (const x of [-8.5, -10.2]) { const t = mesh(new THREE.CapsuleGeometry(0.7, 1.1, 8, 16), tank, hull, x, 0, 0); t.rotation.z = Math.PI / 2; }
  rbox(1.2, 1.6, 1.6, skin, hull, -11.8, 0, 0, 0.2);
  hull.rotation.set(0.12, 0.45, -0.06);

  // ---------------- glitter close to the lens (ref 4): a few twinkles between camera and hull
  const sparkle = new Sparkles({ box: new THREE.Box3(V(-8, -4, 2), V(8, 6, 12)), count: 160, size: 0.08, seed, color: '#dfe8ff' });
  root.add(sparkle.points);

  return {
    root,
    marks: { hull: V(0, 1.1, 0) },
    cams: {
      // the hull on a diagonal with the planet's limb low in frame (ref 2/7)
      hullWide: { pos: V(9, 5.5, 16), tgt: V(-1, -2.5, 0), fov: 52 },
      // over the planet's curve: the hull small, the limb glowing (ref 7)
      planetCurve: { pos: V(16, 9, 28), tgt: V(0, -9, -30), fov: 60 },
    },
    look: SPACE,
    far: [],
    practicals: (k) => { glow.emissiveIntensity = 2.6 * k; trim.emissiveIntensity = 3 * k; },
    update: (t) => { planet.update(t); sparkle.update(t); hull.rotation.y = 0.45 + t * 0.01; },
  };
}
