// Recipe: a space-station module interior (refs 1, 3, 5). Dark riveted panels, chamfered ceiling beams, a glossy
// checker floor, a porthole with Earth in it, a hatch with a lit corridor beyond, one warm overhead practical pooling
// on the back wall, a dense shelf, a checklist, conduit on the ceiling, a live status screen. The INT_PRACTICAL rig is
// its home; INT_BRIGHT turns it into the galley look (ref 5).
// Layout: the room is 4 m wide (x -2..2), 2.7 m high, from z = +3 (behind the camera) to z = -4 (the hatch wall).
import * as THREE from 'three';
import { rng } from '../../util';
import { SetBuild } from '../build';
import { mesh, pipe, rbox, scatter, sign, V } from '../props';
import { INT_BRIGHT, INT_PRACTICAL } from '../rigs';
import { met, Screen } from '../screens';
import { surface } from '../surfaces';

const W = 4, H = 2.7, Z0 = 3, Z1 = -4;

/** Earth through a porthole: painted once (an emissive disc behind the glass). */
function earthDisc() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d')!;
  const r = rng(77);
  c.fillStyle = '#02020c'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; const s = r() < 0.1 ? 2.2 : 1.1; c.fillRect((i * 97.3) % 512, (i * 53.7 + i * i * 0.13) % 512, s, s); }
  const g = c.createRadialGradient(330, 420, 60, 330, 420, 300);
  g.addColorStop(0, '#3a8ae0'); g.addColorStop(0.75, '#1a5ab8'); g.addColorStop(0.93, '#7ac8ff'); g.addColorStop(1, 'rgba(120,200,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(330, 420, 300, 0, 7); c.fill();
  c.fillStyle = '#5aa04a';
  for (const [x, y, r] of [[250, 330, 60], [300, 300, 40], [420, 360, 70], [380, 450, 50]]) { c.beginPath(); c.ellipse(x, y, r, r * 0.6, 0.4, 0, 7); c.fill(); }
  for (let i = 0; i < 160; i++) { // soft cloud swirls: many small gradients, not white pills
    const x = 120 + r() * 380, y = 150 + r() * 340, rad = 6 + r() * 26;
    const cg = c.createRadialGradient(x, y, 0, x, y, rad);
    cg.addColorStop(0, 'rgba(255,255,255,0.55)'); cg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = cg; c.save(); c.translate(x, y); c.scale(1.8, 0.7); c.translate(-x, -y); c.fillRect(x - rad, y - rad, rad * 2, rad * 2); c.restore();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildStation(scene: THREE.Scene, seed = 3): SetBuild {
  const root = new THREE.Group();
  scene.add(root);
  const D = Z0 - Z1, zc = (Z0 + Z1) / 2;
  const wall = surface('metal', { base: '#3a3d46', seed, bump: 2 });
  const wallLite = surface('metal', { base: '#4a4e58', seed: seed + 1, bump: 2 });
  const floorM = surface('checker', { base: '#ecebe6', alt: '#141416', seed, bump: 0.6, scale: 0.7 });
  const trim = new THREE.MeshStandardMaterial({ color: '#8a8e96', roughness: 0.35, metalness: 0.7 });

  // ---------------- shell: floor, walls, ceiling, chamfered beams where walls meet the ceiling
  rbox(W, 0.1, D, floorM, root, 0, -0.05, zc, 0.01);
  rbox(W, 0.1, D, wall, root, 0, H + 0.05, zc, 0.01);
  rbox(0.12, H, D, wall, root, -W / 2 - 0.06, H / 2, zc, 0.01);
  rbox(0.12, H, D, wallLite, root, W / 2 + 0.06, H / 2, zc, 0.01);
  const back = new THREE.Group();
  root.add(back);
  // the back wall, built around a hatch opening (1.0 x 1.9) left of centre
  const hx = -0.55, hw = 1.0, hh = 1.9;
  rbox(W / 2 + hx - hw / 2, H, 0.12, wall, back, (-W / 2 + hx - hw / 2) / 2, H / 2, Z1 - 0.06, 0.01, 1);
  rbox(W / 2 - hx - hw / 2, H, 0.12, wall, back, (W / 2 + hx + hw / 2) / 2, H / 2, Z1 - 0.06, 0.01, 2);
  rbox(hw, H - hh, 0.12, wall, back, hx, hh + (H - hh) / 2, Z1 - 0.06, 0.01, 3);
  // the hatch frame: a fat rounded rim, and a lit blue corridor beyond
  for (const [w, h, x, y] of [[0.16, hh + 0.1, hx - hw / 2 - 0.05, hh / 2], [0.16, hh + 0.1, hx + hw / 2 + 0.05, hh / 2], [hw + 0.26, 0.16, hx, hh + 0.05]] as number[][])
    rbox(w, h, 0.26, trim, back, x, y, Z1 + 0.02, 0.06);
  const corridor = new THREE.MeshStandardMaterial({ color: '#0a1838', emissive: '#2a5ad8', emissiveIntensity: 0.9, roughness: 0.6 });
  mesh(new THREE.PlaneGeometry(hw, hh), corridor, back, hx, hh / 2, Z1 - 1.2, false);
  rbox(hw, 0.08, 1.2, surface('perforated', { seed: 2 }), back, hx, 0.04, Z1 - 0.6, 0.01);
  // chamfered beams along the ceiling edges and ribs across the room
  for (const sx of [-1, 1]) {
    const beam = rbox(0.5, 0.18, D, trim, root, sx * (W / 2 - 0.16), H - 0.16, zc, 0.03);
    beam.rotation.z = sx * 0.78;
  }
  for (let z = Z0 - 0.5; z > Z1; z -= 2.2) rbox(W, 0.16, 0.2, trim, root, 0, H - 0.08, z, 0.03);
  // the drain grate strip along the floor of the right wall (ref 1)
  rbox(0.18, 0.04, D, surface('perforated', { seed: 5, base: '#5a5e66' }), root, W / 2 - 0.12, 0.02, zc, 0.01);
  rbox(W, 0.12, 0.06, trim, root, 0, 0.06, Z1 + 0.03, 0.02); // kick plate

  // ---------------- the porthole on the right wall, Earth outside
  const port = new THREE.Group();
  port.position.set(W / 2 - 0.02, 1.55, -1.8);
  port.rotation.y = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(0.42, 0.09, 16, 48), trim, port, 0, 0, 0.02);
  const earth = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: earthDisc(), emissiveIntensity: 1.25 });
  mesh(new THREE.CircleGeometry(0.42, 48), earth, port, 0, 0, 0.006, false);
  mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1 }), port, 0, 0, 0.014, false);
  for (let a = 0; a < 8; a++) mesh(new THREE.SphereGeometry(0.025, 8, 6), trim, port, Math.cos((a / 8) * Math.PI * 2) * 0.42, Math.sin((a / 8) * Math.PI * 2) * 0.42, 0.1);
  root.add(port);

  // ---------------- the shelf: a counter with cups, a toothbrush, a towel (dense, story-true props)
  const counter = surface('wood', { base: '#6a3e26', seed: 4, grime: 0 });
  rbox(0.42, 0.06, 1.6, counter, root, W / 2 - 0.22, 1.05, -0.6, 0.02);
  rbox(0.38, 0.95, 0.06, trim, root, W / 2 - 0.22, 0.52, -1.35, 0.02);
  const cupCols = ['#f4f4f0', '#3a7ad8', '#f2c23a', '#e8e8e2'];
  for (const sp of scatter({ seed: seed + 7, n: 4, x: [W / 2 - 0.34, W / 2 - 0.12], z: [-1.25, -0.2], min: 0.14 })) {
    const cup = mesh(new THREE.CylinderGeometry(0.035 * sp.s, 0.03 * sp.s, 0.09 * sp.s, 16), new THREE.MeshStandardMaterial({ color: cupCols[sp.i % 4], roughness: 0.3 }), root, sp.p.x, 1.08 + 0.045 * sp.s, sp.p.z);
    cup.rotation.y = sp.rot;
  }
  const brush = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), new THREE.MeshStandardMaterial({ color: '#e83a3a', roughness: 0.4 }), root, W / 2 - 0.2, 1.17, -0.95);
  brush.rotation.z = 0.5;
  // a striped towel hanging off the counter
  const tc = document.createElement('canvas'); tc.width = 64; tc.height = 256;
  const tx = tc.getContext('2d')!; tx.fillStyle = '#f08a1a'; tx.fillRect(0, 0, 64, 256); tx.fillStyle = '#fff4e0'; tx.fillRect(0, 150, 64, 26); tx.fillRect(0, 186, 64, 10);
  const towelTex = new THREE.CanvasTexture(tc); towelTex.colorSpace = THREE.SRGBColorSpace;
  const towelG = new THREE.PlaneGeometry(0.34, 0.62, 6, 12);
  const tp = towelG.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tp.count; i++) tp.setZ(i, 0.025 * Math.sin(tp.getX(i) * 18) + 0.02 * Math.sin(tp.getY(i) * 9));
  towelG.computeVertexNormals();
  const towel = mesh(towelG, new THREE.MeshStandardMaterial({ map: towelTex, roughness: 0.95, side: THREE.DoubleSide }), root, W / 2 - 0.44, 0.76, -0.05);
  towel.rotation.y = -Math.PI / 2;

  // ---------------- the left wall: a checklist, conduit, a status screen
  const check = sign('FLUSH LOG\n03:12  OK\n07:40  OK\n11:05  FAIL', { w: 0.42, h: 0.56, bg: '#f2f0ea', ink: '#1a2a5a', border: '#1a2a5a', depth: 0.01 });
  check.position.set(-W / 2 + 0.01, 1.45, -1.2); check.rotation.y = Math.PI / 2;
  root.add(check);
  const status = new Screen({ kind: 'text', w: 0.6, h: 0.36, lines: ['ECLSS', 'H2O  ' + '98%', 'WASTE  ERR'], color: '#5ff0a0', glow: 1.6 });
  status.group.position.set(-W / 2 + 0.03, 1.55, 0.6); status.group.rotation.y = Math.PI / 2;
  root.add(status.group);
  const conduitM = new THREE.MeshStandardMaterial({ color: '#c8a03a', roughness: 0.4, metalness: 0.5 });
  root.add(pipe([V(-1.6, H - 0.3, Z0), V(-1.62, H - 0.3, 0), V(-1.6, H - 0.32, Z1 + 0.2)], 0.035, conduitM));
  root.add(pipe([V(-1.45, H - 0.34, Z0), V(-1.47, H - 0.34, 0), V(-1.45, H - 0.35, Z1 + 0.2)], 0.022, new THREE.MeshStandardMaterial({ color: '#2a2a30', roughness: 0.5 })));
  // a red handrail on the right wall and a yellow-black hazard band at the hatch
  root.add(pipe([V(W / 2 - 0.08, 1.0, 1.8), V(W / 2 - 0.08, 1.0, 0.6)], 0.025, new THREE.MeshStandardMaterial({ color: '#c8281e', roughness: 0.35 })));

  // ---------------- stowage and kit (ref 5): strapped bags up high, a locker, an extinguisher, a vent, hazard bands
  const bagCols = ['#2a5ac8', '#f08a1a', '#c8281e', '#e8e4d8'];
  const strap = new THREE.MeshStandardMaterial({ color: '#8a8e96', roughness: 0.6 });
  [[-W / 2 + 0.22, 2.05, 1.6, 0.36], [-W / 2 + 0.24, 2.1, 0.9, 0.42], [-W / 2 + 0.2, 1.7, 1.3, 0.3], [W / 2 - 0.24, 2.05, 1.9, 0.4]].forEach(([x, y, z, s], i) => {
    const bag = rbox(0.4, s, 0.62, surface('canvas', { base: bagCols[i % 4], seed: i + 1 }), root, x, y, z, 0.09, i);
    bag.rotation.y = (i % 2 ? 0.06 : -0.05);
    rbox(0.42, 0.04, 0.05, strap, root, x, y, z - 0.18, 0.01);
    rbox(0.42, 0.04, 0.05, strap, root, x, y, z + 0.18, 0.01);
  });
  const locker = rbox(0.5, 1.5, 0.7, surface('metal', { base: '#5a6a7a', seed: 9 }), root, -W / 2 + 0.26, 0.75, -2.6, 0.03);
  locker.castShadow = true;
  for (let y = 0.3; y < 1.4; y += 0.08) rbox(0.02, 0.025, 0.4, new THREE.MeshStandardMaterial({ color: '#1a1a1e' }), root, -W / 2 + 0.52, y + 0.6 > 1.45 ? y : y, -2.6, 0.005);
  const ext = new THREE.Group();
  mesh(new THREE.CapsuleGeometry(0.08, 0.36, 6, 16), new THREE.MeshStandardMaterial({ color: '#d42a1e', roughness: 0.3 }), ext, 0, 0.3, 0);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), new THREE.MeshStandardMaterial({ color: '#1a1a1a', metalness: 0.6, roughness: 0.3 }), ext, 0, 0.58, 0);
  ext.position.set(hx + hw / 2 + 0.35, 0.2, Z1 + 0.12);
  root.add(ext);
  const hazard = document.createElement('canvas'); hazard.width = 256; hazard.height = 32;
  const hz = hazard.getContext('2d')!; hz.fillStyle = '#f2c23a'; hz.fillRect(0, 0, 256, 32); hz.fillStyle = '#141414';
  for (let x = -32; x < 256; x += 32) { hz.beginPath(); hz.moveTo(x, 32); hz.lineTo(x + 16, 32); hz.lineTo(x + 32, 0); hz.lineTo(x + 16, 0); hz.fill(); }
  const hzT = new THREE.CanvasTexture(hazard); hzT.colorSpace = THREE.SRGBColorSpace; hzT.wrapS = THREE.RepeatWrapping; hzT.repeat.set(3, 1);
  mesh(new THREE.PlaneGeometry(hw + 0.5, 0.1), new THREE.MeshStandardMaterial({ map: hzT, roughness: 0.5 }), root, hx, 0.02, Z1 + 0.35, false).rotation.x = -Math.PI / 2;
  const vent = sign('', { w: 0.5, h: 0.3, bg: '#2a2c32', border: '#6a6e76', depth: 0.03 });
  vent.position.set(1.2, 2.2, Z1 + 0.02); root.add(vent);
  for (let i = 0; i < 6; i++) rbox(0.42, 0.02, 0.02, trim, root, 1.2, 2.11 + i * 0.035, Z1 + 0.04, 0.005);
  const label = sign('MODULE 4  -  HYGIENE', { w: 1.1, h: 0.16, bg: '#d8d4c8', ink: '#1a1a1a', border: '#1a1a1a', depth: 0.01 });
  label.position.set(hx, hh + 0.28, Z1 + 0.04); root.add(label);
  // a mirror cabinet over the shelf and a water readout beside it: detail for the close-up
  const cab = new THREE.Group();
  rbox(0.08, 0.55, 0.7, surface('metal', { base: '#7a7e88', seed: 12 }), cab, 0, 0, 0, 0.02);
  mesh(new THREE.PlaneGeometry(0.6, 0.45), new THREE.MeshStandardMaterial({ color: '#c8d4e0', roughness: 0.02, metalness: 0.9 }), cab, -0.042, 0, 0, false).rotation.y = -Math.PI / 2;
  cab.position.set(W / 2 - 0.04, 1.55, -0.5);
  root.add(cab);
  const h2o = new Screen({ kind: 'wave', w: 0.34, h: 0.22, color: '#5ff0ff', glow: 1.6, value: () => ['98.2'] });
  h2o.group.position.set(W / 2 - 0.03, 1.5, 0.2); h2o.group.rotation.y = -Math.PI / 2;
  root.add(h2o.group);
  // a warm strip under the shelf: a second, low practical so the close-up has a lit edge
  const strip = new THREE.MeshStandardMaterial({ color: '#fff0d8', emissive: '#ffcf90', emissiveIntensity: 0 });
  rbox(0.04, 0.02, 1.5, strip, root, W / 2 - 0.4, 1.0, -0.6, 0.005);
  const stripLight = new THREE.PointLight('#ffc888', 0, 0, 2);
  stripLight.position.set(W / 2 - 0.45, 0.95, -0.6);
  root.add(stripLight);

  // ---------------- the practical: a warm overhead panel that pools on the back wall (a spot, shadows on)
  const panelGlow = new THREE.MeshStandardMaterial({ color: '#fff6e6', emissive: '#ffe2b8', emissiveIntensity: 0, roughness: 0.3 });
  rbox(0.9, 0.04, 0.5, panelGlow, root, 0.2, H - 0.02, Z1 + 1.4, 0.01);
  const spot = new THREE.SpotLight('#ffd6a0', 0, 9, 0.75, 0.55, 2);
  spot.position.set(0.2, H - 0.06, Z1 + 1.6);
  spot.target.position.set(0.1, 0.9, Z1);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  spot.shadow.bias = -0.0004;
  root.add(spot, spot.target);
  const fill = new THREE.PointLight('#9ab0ff', 0, 0, 2); // the porthole's cool spill
  fill.position.set(W / 2 - 0.4, 1.55, -1.8);
  root.add(fill);

  return {
    root,
    marks: { centre: V(0.2, 0, -1.0), hatch: V(hx, 0, Z1 + 0.5), shelf: V(W / 2 - 0.8, 0, -0.4) },
    cams: {
      // from the front corner, low and wide: floor checker runs in, hatch and porthole both in frame (ref 1)
      corner: { pos: V(-1.2, 1.05, 2.6), tgt: V(0.4, 1.1, -3.0), fov: 64 },
      // across the shelf to the porthole (the dressing close-up)
      shelf: { pos: V(-0.4, 1.45, 1.1), tgt: V(W / 2 - 0.2, 1.3, -0.9), fov: 50 },
    },
    look: INT_PRACTICAL,
    looks: { dark: INT_PRACTICAL, bright: INT_BRIGHT },
    far: [],
    practicals: (k) => { panelGlow.emissiveIntensity = 2.4 * k; spot.intensity = 40 * k; fill.intensity = 0.5 * k; strip.emissiveIntensity = 2.2 * k; stripLight.intensity = 1.6 * k; },
    update: (t) => { status.o.lines![1] = 'MET ' + met(t); status.update(t); h2o.update(t); },
  };
}
