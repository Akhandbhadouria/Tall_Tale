// Recipe: a front-line trench and the field beyond it (refs 8-16). A worked example of every rule in the skill:
// three depth layers (sandbags at the lens, the trench and its people, the ruined town in the haze), real materials
// (mud with pools, burlap, timber, wicker), lines into the frame (duckboards, poles and wires), dense story props
// (crates, ladder, periscopes, lantern, wire), motion (smoke columns), a painted sky.
// Layout: the trench runs along -z from z = +6, floor at y = 0, 1.8 m wide; ground level y = 1.7; the cast stand on
// the duckboards. Camera mostly looks along -z (down the trench) or over the parapet towards -x.
import * as THREE from 'three';
import { rng } from '../../util';
import { SetBuild, terrain } from '../build';
import { Skyline, SmokeColumn } from '../far';
import { barbedWire, barrel, crate, duckboards, mesh, poleLine, projectUVs, rbox, sandbagWall, scatter, sign, V } from '../props';
import { GOLDEN_HAZE, PAINTED_DAY, STORM_DUSK } from '../rigs';
import { puddle, surface } from '../surfaces';

const TOP = 1.7; // ground level
const HALF = 0.9; // half the trench width
/** keep debris out of the craters' pools */
const sp0 = (_p: THREE.Vector3) => true;

export function buildTrench(scene: THREE.Scene, seed = 7): SetBuild {
  const R = rng(seed);
  const root = new THREE.Group();
  scene.add(root);

  // ---------------- the field: cratered mud at ground level, either side of the trench cut
  const craters = scatter({ seed: seed + 1, n: 90, x: [-70, 70], z: [-110, 10], min: 3.2, scale: [0.5, 1.8], keep: (p) => Math.abs(p.x) > 4 });
  const hField = (x: number, z: number) => {
    let y = TOP + 0.12 * Math.sin(x * 0.21 + z * 0.13) + 0.08 * Math.sin(x * 0.53 - z * 0.37);
    for (const c of craters) {
      const rad = 2.2 * c.s, d = Math.hypot(x - c.p.x, z - c.p.z) / rad;
      if (d < 1) y -= 0.85 * c.s * (1 - d * d);
      else if (d < 1.5) y += 0.22 * c.s * Math.sin(((d - 1) / 0.5) * Math.PI); // the thrown-up rim
    }
    return y;
  };
  const mud = surface('mud', { seed: seed % 3 + 1, scale: 0.55, bump: 2.2, base: '#7a5a3c' });
  for (const sx of [-1, 1]) {
    const w = 140;
    const g = terrain(w, 140, 220, hField, sx * (HALF + 0.05 + w / 2), -55);
    const m = mesh(g, mud, root, 0, 0, 0, false);
    m.receiveShadow = true;
  }
  const pool = puddle('#24201c');
  for (const c of craters.filter((_, i) => i % 3 !== 0)) {
    const y = hField(c.p.x, c.p.z) + 0.25 * c.s;
    const disc = mesh(new THREE.CircleGeometry(1.1 * c.s, 32).rotateX(-Math.PI / 2), pool, root, c.p.x, y, c.p.z, false);
    disc.scale.set(1, 1, 0.7 + R() * 0.3);
  }

  // ---------------- the trench: floor, revetments, posts, duckboards
  const END = -60; // the trench ends in a sandbag traverse; beyond it the field closes over the cut
  const floor = terrain(HALF * 2 + 0.2, 6 - END, 12, (x, z) => 0.03 * Math.sin(z * 1.3) + 0.04 * Math.sin(x * 5), 0, (6 + END) / 2);
  mesh(floor, surface('mud', { seed: 4, base: '#6a5038' }), root, 0, 0, 0, false);
  root.add(duckboards(V(0, 0, 6), 6 - END - 1, 1.0, seed));
  mesh(terrain(HALF * 2 + 0.4, 70, 10, hField, 0, END - 35), mud, root, 0, 0, 0, false); // the field over the cut, past the end
  root.add(sandbagWall({ from: V(-HALF - 0.4, 0, END + 0.3), to: V(HALF + 0.4, 0, END + 0.3), courses: 10, seed: seed + 13, ragged: 0.1 }));
  const timber = surface('wood', { base: '#7a5a3c', seed: 2, grime: 0.4 });
  const wick = surface('wicker', { seed: 3 });
  for (const sx of [-1, 1]) {
    for (let z = 6, k = 0; z > END; z -= 2.4, k++) {
      const useWicker = sx > 0 && k % 3 === 1;
      const panel = rbox(0.08, TOP, 2.36, useWicker ? wick : timber, root, sx * (HALF + 0.04), TOP / 2, z - 1.2, 0.01, k);
      panel.rotation.z = sx * 0.04; // walls lean back a little
      if (!useWicker) for (let y = 0.25; y < TOP; y += 0.22) rbox(0.03, 0.02, 2.36, new THREE.MeshStandardMaterial({ color: '#2a1c12', roughness: 0.9 }), root, sx * (HALF - 0.005), y, z - 1.2, 0.004); // plank gaps
      rbox(0.14, TOP + 0.35, 0.14, timber, root, sx * (HALF - 0.02), (TOP + 0.35) / 2, z, 0.02, k + 9); // posts
    }
    // the parapet: three courses of sandbags on the lip, a ragged top
    root.add(sandbagWall({ from: V(sx * (HALF + 0.42), TOP, 6), to: V(sx * (HALF + 0.42), TOP, END), courses: sx < 0 ? 3 : 2, seed: seed + (sx > 0 ? 11 : 12), color: sx < 0 ? '#cdb892' : '#b9a27c', ragged: 0.2 }));
  }

  // ---------------- props along the trench (each one belongs to a trench)
  const props: [THREE.Object3D, number, number, number][] = [];
  const c1 = crate([0.7, 0.45, 0.5], 1, 'S.A.A.'); props.push([c1, -0.5, 0, -3.2]);
  const c2 = crate([0.62, 0.42, 0.46], 2, ''); props.push([c2, -0.48, 0.46, -3.1]);
  const c3 = crate([0.8, 0.5, 0.5], 3, 'RATIONS'); props.push([c3, 0.45, 0, -8.5]);
  props.push([barrel(4), 0.5, 0, -1.4]);
  for (const [o, x, y, z] of props) { o.position.set(x, y, z); root.add(o); }
  // a ladder up the wall
  const lad = new THREE.Group();
  const lw = surface('wood', { base: '#9a7a52', seed: 6, grime: 0 });
  for (const sx of [-1, 1]) rbox(0.06, 2.4, 0.06, lw, lad, sx * 0.22, 1.2, 0, 0.01);
  for (let y = 0.3; y < 2.3; y += 0.3) rbox(0.44, 0.04, 0.05, lw, lad, 0, y, 0, 0.008);
  lad.position.set(HALF - 0.25, 0, -5.4);
  lad.rotation.z = 0.16;
  root.add(lad);
  // periscopes over the parapet
  const tin = new THREE.MeshStandardMaterial({ color: '#8a96a0', roughness: 0.45, metalness: 0.6 });
  for (const z of [-2.2, -11]) {
    const p = new THREE.Group();
    rbox(0.12, 2.2, 0.1, tin, p, 0, 1.1, 0, 0.01);
    rbox(0.14, 0.2, 0.2, tin, p, 0, 2.2, 0.05, 0.01);
    rbox(0.1, 0.1, 0.02, new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: 0.05 }), p, 0, 2.22, 0.16, 0.005);
    rbox(0.13, 0.12, 0.11, surface('canvas', { base: '#c8b890', seed: 1 }), p, 0, 1.5, 0, 0.02); // the wrap
    p.position.set(-HALF + 0.18, 0, z);
    root.add(p);
  }
  // a lantern on a post: the dusk practical
  const lantern = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: '#f2e2c0', emissive: '#ffb060', emissiveIntensity: 0, roughness: 0.2 });
  mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 8), glass, lantern, 0, 0, 0, false);
  mesh(new THREE.ConeGeometry(0.1, 0.08, 8), new THREE.MeshStandardMaterial({ color: '#222', metalness: 0.6, roughness: 0.4 }), lantern, 0, 0.12, 0);
  lantern.position.set(-HALF + 0.12, 1.55, -6.2);
  root.add(lantern);
  const lampLight = new THREE.PointLight('#ffae5a', 0, 0, 2);
  lampLight.position.copy(lantern.position).add(V(0.2, 0, 0));
  root.add(lampLight);
  // a trench sign: in-world text naming the place
  const s = sign('PICCADILLY\nCIRCUS', { w: 0.7, h: 0.32, bg: '#e8dcc0', ink: '#2a2420', border: '#2a2420' });
  s.position.set(HALF - 0.06, 1.3, -2.6); s.rotation.y = -Math.PI / 2;
  root.add(s);

  // ---------------- the field's dressing: wire, poles and wires into the distance, stumps
  for (let i = 0; i < 6; i++) root.add(barbedWire(V(-6 - i * 3, hField(-6 - i * 3, -8 - i * 9), -8 - i * 9).setY(TOP - 0.05), V(-16 - i * 3, TOP, -14 - i * 9), seed + i));
  const poles = poleLine({ from: V(6, TOP - 0.1, -6), dir: V(0.35, 0, -1), count: 9, spacing: 11, seed: seed + 3 });
  root.add(poles);
  const barkM = surface('bark', { seed: 2 });
  for (const sp of scatter({ seed: seed + 5, n: 9, x: [-40, 40], z: [-80, -12], min: 8, keep: (p) => Math.abs(p.x) > 6 })) {
    const h = 1.5 + sp.r() * 3.5;
    const st = mesh(projectUVs(new THREE.CylinderGeometry(0.12 * sp.s, 0.28 * sp.s, h, 7)), barkM, root, sp.p.x, hField(sp.p.x, sp.p.z) + h / 2 - 0.1, sp.p.z);
    st.rotation.set((sp.r() - 0.5) * 0.25, sp.rot, (sp.r() - 0.5) * 0.25);
  }

  // debris over the field: broken planks, stones, a few stakes (scattered, never repeated, thinning with distance)
  const plankM = surface('wood', { base: '#6a5038', seed: 5, grime: 0 });
  const stoneM = surface('stone', { base: '#9a8e80', seed: 4, grime: 0 });
  for (const sp of scatter({ seed: seed + 41, n: 160, x: [-36, 36], z: [-60, 4], min: 1.1, scale: [0.6, 1.5], keep: (p) => Math.abs(p.x) > 2.2 && sp0(p) })) {
    const y = hField(sp.p.x, sp.p.z);
    const kind = sp.r();
    const o = kind < 0.45
      ? rbox(1.2 * sp.s, 0.05, 0.16, plankM, root, sp.p.x, y + 0.03, sp.p.z, 0.01, sp.i)
      : kind < 0.85 ? rbox(0.3 * sp.s, 0.2 * sp.s, 0.25 * sp.s, stoneM, root, sp.p.x, y + 0.06, sp.p.z, 0.05, sp.i)
        : rbox(0.06, 0.9 * sp.s, 0.06, plankM, root, sp.p.x, y + 0.35, sp.p.z, 0.01, sp.i);
    o.rotation.set((sp.r() - 0.5) * 0.4, sp.rot, (sp.r() - 0.5) * (kind < 0.85 ? 0.3 : 0.6));
  }

  // ---------------- the far layer: a ruined town with a spire, smoke rising from it
  const ruins = new Skyline({ kind: 'ruins', radius: 190, height: 26, seed: seed + 21, base: TOP - 2, arc: [Math.PI * 0.55, Math.PI * 1.45] });
  const hills = new Skyline({ kind: 'hills', radius: 230, height: 30, seed: seed + 22, base: TOP - 3 });
  root.add(hills.mesh, ruins.mesh);
  const smoke = [
    new SmokeColumn({ at: V(-60, TOP, -150), height: 70, width: 14, wind: V(0.5, 0, 0.1), seed: seed + 31, color: '#4a4448' }),
    new SmokeColumn({ at: V(45, TOP, -120), height: 45, width: 9, wind: V(0.45, 0, 0.1), seed: seed + 32, color: '#5a5458', rate: 0.04 }),
    new SmokeColumn({ at: V(-14, TOP, -45), height: 16, width: 3.5, wind: V(0.4, 0, 0), seed: seed + 33, color: '#6a6266', rate: 0.07, count: 24 }),
  ];
  for (const sm of smoke) root.add(sm.group);

  return {
    root,
    marks: { trench: V(0, 0.12, -3.6), trenchFar: V(0, 0.12, -9), parapet: V(-2.4, TOP, -4), field: V(-8, TOP, -20) },
    cams: {
      // down the trench, low: duckboards run into the frame, sandbags both sides, sky above
      trenchLow: { pos: V(0.15, 0.85, 1.8), tgt: V(-0.05, 1.35, -8), fov: 62 },
      // over the parapet: sandbags at the lens, the cratered field, wires and poles, the town in the haze
      overTop: { pos: V(0.2, TOP + 0.8, -1.0), tgt: V(-9, TOP - 1.6, -30), fov: 60 },
      // a high wide (ref 9): the plain, the trench as a line, the far town
      wideHigh: { pos: V(6, TOP + 6.5, 8), tgt: V(-4, TOP, -30), fov: 55 },
    },
    look: GOLDEN_HAZE,
    looks: { golden: GOLDEN_HAZE, day: PAINTED_DAY, dusk: STORM_DUSK },
    far: [ruins, hills],
    practicals: (k) => { glass.emissiveIntensity = 3 * k; lampLight.intensity = 6 * k; },
    update: (t) => { for (const sm of smoke) sm.update(t); },
  };
}
