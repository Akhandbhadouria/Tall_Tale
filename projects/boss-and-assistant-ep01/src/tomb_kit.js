// 3D Egyptian Pharaoh Tomb + Desert Pyramid Exterior Kit (Tall Tale 2026)
import * as THREE from 'three';
import { clamp, lerp } from './core/lib.js';
import { lightRig } from './core/engine.js';
import * as WD from './core/world.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const mix = (a, b, k) => a.clone().lerp(b, k);
export const talk = (t, on = 1) => (on ? 0.25 + 0.75 * Math.abs(Math.sin(t * 14)) * (0.6 + 0.4 * Math.sin(t * 5.7)) : 0);
export const blink = (t, off = 0) => (((t + off) % 3.1) < 0.11 ? 1 : 0);

// Custom Episode 1 Hand Props
export const EPROPS = {
  scarab: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.fillStyle = '#FACC15';
    g.beginPath(); g.ellipse(0, -10, 22, 16, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#38BDF8';
    g.beginPath(); g.arc(0, -10, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  },
  tapeMeasure: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.fillStyle = '#EAB308';
    g.beginPath(); g.roundRect(-20, -20, 40, 40, 10); g.fill(); g.stroke();
    g.fillStyle = '#FFFFFF'; g.fillRect(10, -8, 42, 14); g.strokeRect(10, -8, 42, 14);
    g.restore();
  },
};

const box = (w, h, d, m, x, y, z, parent) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z); b.castShadow = b.receiveShadow = true;
  if (parent) parent.add(b);
  return b;
};

/** Set 1: Pharaoh's Sealed Sandstone Chamber with Rising Sand Raft, Doorway & Sun/Moon Levers */
export function makePharaohTomb(E) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#18110B');
  scene.fog = new THREE.FogExp2('#2A1C11', 0.032);
  scene.environment = E.envMap; scene.environmentIntensity = 0.3;

  const stoneMat = WD.mat({ map: WD.T.brick('#B8864E', [4, 3]), roughness: 0.88 });
  const darkStone = WD.mat({ color: '#4B3725', roughness: 0.9 });
  const goldMat = WD.mat({ color: '#EAB308', roughness: 0.35, metalness: 0.65 });
  const sandMat = WD.mat({ map: WD.T.dirt('#D9A55B', [6, 6], false), roughness: 0.92 });
  const woodMat = WD.mat({ map: WD.T.planks('#7A4B2A', [3, 3]), roughness: 0.85 });

  // Chamber walls & ceiling shaft
  const floorBase = new THREE.Mesh(new THREE.PlaneGeometry(12, 16), darkStone);
  floorBase.rotation.x = -Math.PI / 2; floorBase.receiveShadow = true; scene.add(floorBase);
  box(0.5, 8, 16, stoneMat, -4.6, 4, -2, scene);
  box(0.5, 8, 16, stoneMat, 4.6, 4, -2, scene);
  // Back wall with center doorway opening (z = -5.6)
  box(3.4, 8, 0.5, stoneMat, -2.9, 4, -5.6, scene);
  box(3.4, 8, 0.5, stoneMat, 2.9, 4, -5.6, scene);
  box(2.6, 4.4, 0.5, stoneMat, 0, 5.8, -5.6, scene);
  // Outer corridor floor behind doorway (so Competitor stands outside cleanly)
  box(6, 0.2, 5, stoneMat, 0, -0.1, -8.2, scene);

  // Sliding heavy granite slab door
  const doorSlab = box(2.7, 3.8, 0.36, WD.mat({ color: '#484D59', roughness: 0.85 }), 0, 5.4, -5.3, scene);

  // Sandstone pillars + wall torches + gold trim
  [-3.3, 3.3].forEach((x) => {
    [-1.2, -4.0].forEach((z) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 7.2, 10), stoneMat);
      col.position.set(x, 3.6, z); col.castShadow = col.receiveShadow = true; scene.add(col);
      // Warm glowing torch sconce
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), new THREE.MeshBasicMaterial({ color: '#FF8A2B' }));
      f.position.set(x > 0 ? x - 0.55 : x + 0.55, 2.6, z); scene.add(f);
    });
  });

  // Altar pedestal + Golden Scarab + 7 glowing red seals
  const altar = box(1.1, 1.05, 1.1, stoneMat, -1.65, 0.52, -3.1, scene);
  const scarab = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), goldMat);
  scarab.scale.set(1.2, 0.75, 1.4); scarab.position.set(-1.65, 1.25, -3.1); scene.add(scarab);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const seal = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: '#DC2626', emissive: '#EF4444', emissiveIntensity: 1.5 }));
    seal.position.set(-1.65 + Math.cos(a) * 0.46, 1.08, -3.1 + Math.sin(a) * 0.46);
    scene.add(seal);
  }

  // Sun & Moon Lever Panel on right wall (x = 2.05, z = -2.6)
  const panel = box(1.8, 1.6, 0.35, stoneMat, 2.05, 1.15, -2.8, scene);
  const sunDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 16), goldMat);
  sunDisc.rotation.x = Math.PI / 2; sunDisc.position.set(1.6, 1.65, -2.6); scene.add(sunDisc);
  const moonDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 16), WD.mat({ color: '#94A3B8', metalness: 0.7, roughness: 0.3 }));
  moonDisc.rotation.x = Math.PI / 2; moonDisc.position.set(2.5, 1.65, -2.6); scene.add(moonDisc);

  const sunLever = new THREE.Group(); sunLever.position.set(1.6, 1.05, -2.6); scene.add(sunLever);
  box(0.08, 0.55, 0.08, darkStone, 0, 0.25, 0.12, sunLever);
  const sKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), goldMat); sKnob.position.set(0, 0.52, 0.15); sunLever.add(sKnob);

  const moonLever = new THREE.Group(); moonLever.position.set(2.5, 1.05, -2.6); scene.add(moonLever);
  box(0.08, 0.55, 0.08, darkStone, 0, 0.25, 0.12, moonLever);
  const mKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), WD.mat({ color: '#E2E8F0', metalness: 0.7 })); mKnob.position.set(0, 0.52, 0.15); moonLever.add(mKnob);

  // Rising wooden raft platform + filling desert sand + ceiling chute streams
  const sandFloor = box(9.0, 4.0, 12.0, sandMat, 0, -2.0, -1.6, scene);
  const raft = box(3.8, 0.22, 3.6, woodMat, 0, 0.11, -1.8, scene);
  const stream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.65, 7.5, 12),
    new THREE.MeshStandardMaterial({ color: '#E6B973', roughness: 0.9, transparent: true, opacity: 0.85 }),
  );
  stream.position.set(0, 3.8, -3.9); stream.visible = false; scene.add(stream);

  // Lighting
  const sun = lightRig(scene, {
    key: '#FFB86B', keyI: 2.5, keyPos: [2, 6, 2],
    rimCol: '#38BDF8', rimI: 1.4, sky: '#D9934E', ground: '#2C1B0E', hemiI: 0.95, shadowBox: 8, target: [0, 1, -2.5],
  });
  const torchPt = new THREE.PointLight('#FF7A28', 8, 12, 1.4); torchPt.position.set(0, 3.2, -2.2); scene.add(torchPt);

  return {
    scene, sun, scarab, doorSlab, sunLever, moonLever, raft, sandFloor, stream,
    update(t, { doorClose = 0, sandH = 0, moonPull = 0, pouring = false, streamMult = 1 } = {}) {
      doorSlab.position.y = lerp(5.4, 1.85, clamp(doorClose));
      sandFloor.position.y = -2.0 + sandH;
      raft.position.y = 0.11 + sandH;
      moonLever.rotation.x = lerp(0, 0.85, clamp(moonPull));
      stream.visible = pouring;
      stream.scale.set(streamMult, 1, streamMult);
      torchPt.intensity = 7.5 + Math.sin(t * 17) * 1.1;
    },
  };
}

/** Set 2: Sunny Giza Desert Exterior + Giant Great Pyramid + Roof Hatch + Rival Escape Camp */
export function makeDesertPlateau(E) {
  const scene = new THREE.Scene();
  WD.sky(scene, { top: '#2E6CB8', horizon: '#F5C487', sunset: false });
  scene.fog = new THREE.FogExp2('#EAC394', 0.012);
  const sun = WD.sunlight(scene, E, { col: '#FFF0CE', i: 3.1, pos: [10, 12, 6], box: 16 });
  WD.clouds(scene, [[-28, 22, -85, 14], [24, 28, -95, 18]], '#FFFFFF');

  const sandFloor = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), WD.mat({ map: WD.T.dirt('#DFAC64', [28, 28], false) }));
  sandFloor.rotation.x = -Math.PI / 2; sandFloor.receiveShadow = true; scene.add(sandFloor);

  // Great Pyramid + hidden stone roof hatch near base plateau
  const pyr = new THREE.Mesh(new THREE.ConeGeometry(13, 14, 4), WD.mat({ map: WD.T.brick('#C99A5B', [8, 6]) }));
  pyr.rotation.y = Math.PI / 4; pyr.position.set(0, 6.5, -14); pyr.castShadow = pyr.receiveShadow = true; scene.add(pyr);

  const hatchFrame = box(2.6, 0.35, 2.6, WD.mat({ color: '#9E7342' }), 0, 0.18, -3.2, scene);
  const hatchLid = new THREE.Group(); hatchLid.position.set(0, 0.35, -4.5); scene.add(hatchLid);
  box(2.5, 0.2, 2.5, WD.mat({ map: WD.T.planks('#7A4B2A', [2, 2]) }), 0, 0, 1.25, hatchLid);

  // Rival's wooden crate table + stacked cash + festive bunting
  const crate = WD.crate(0.85); crate.position.set(-2.2, 0, -1.8); scene.add(crate);
  const crate2 = WD.crate(0.65); crate2.position.set(2.4, 0, -2.6); scene.add(crate2);

  return {
    scene, sun, hatchLid,
    update(kOpen = 0) {
      hatchLid.rotation.x = -clamp(kOpen) * 1.9;
    },
  };
}
