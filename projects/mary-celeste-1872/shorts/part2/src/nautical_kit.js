// Multi-style Nautical Kit blending Tall Tale 2D-in-3D Toons, Paper Atlas overlays, and Cinematic 3D ship environments.
import * as THREE from 'three';
import { ctx, clamp, lerp, eo, eob } from './core/lib.js';
import { lightRig } from './core/engine.js';
import * as WD from './core/world.js';
import * as PR from './core/props.js';
import { Toon } from './core/toon.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const mix = (a, b, k) => a.clone().lerp(b, k);
export const talk = (t, on = 1) => (on ? 0.25 + 0.75 * Math.abs(Math.sin(t * 13)) * (0.6 + 0.4 * Math.sin(t * 5.3)) : 0);
export const blink = (t, off = 0) => (((t + off) % 3.2) < 0.12 ? 1 : 0);

export const LOOK = {
  briggs:    { body: '#253C59', sleeveCol: '#253C59', pantCol: '#182436', bootCol: '#1A1822', pattern: 'vest', patCol: '#17283D', hat: 'mailcap', hatCol: '#1A2738', band: '#E2B33C', neck: 'scarf', neckCol: '#D8D0C0', thick: true, gloves: true, cel: true, extra: ['mustache'] },
  sarah:     { body: '#7D3442', sleeveCol: '#7D3442', pantCol: '#4B2230', bootCol: '#241B22', pattern: 'plain', hat: 'bun', hatCol: '#4A2E20', neck: 'collar', neckCol: '#F2E6CF', thick: true, gloves: true, cel: true, extra: ['blush'] },
  sophia:    { body: '#EAE0D0', sleeveCol: '#EAE0D0', pantCol: '#B5A898', bootCol: '#382B24', pattern: 'plain', hat: 'bow', hatCol: '#E2574C', neck: 'collar', neckCol: '#F6EFE4', kid: true, thick: true, gloves: true, cel: true, extra: ['blush', 'freckles'] },
  deveau:    { body: '#2B4D4B', sleeveCol: '#2B4D4B', pantCol: '#1E2D36', bootCol: '#1B1A20', pattern: 'vest', patCol: '#1D3332', hat: 'beanie', hatCol: '#3B5E5A', neck: 'scarf', neckCol: '#C86A3B', thick: true, gloves: true, cel: true, extra: ['mustache'] },
  morehouse: { body: '#384A5E', sleeveCol: '#384A5E', pantCol: '#202B3A', bootCol: '#1A1B24', pattern: 'vest', patCol: '#243242', hat: 'mailcap', hatCol: '#24303E', band: '#C9A13B', neck: 'tie', neckCol: '#2B3E52', thick: true, gloves: true, cel: true, extra: ['mustache'] },
  solly:     { body: '#252734', sleeveCol: '#252734', pantCol: '#181A24', bootCol: '#14151C', pattern: 'vest', patCol: '#9E2E3A', hat: 'tophat', hatCol: '#1B1C24', band: '#9E2E3A', neck: 'bowtie', neckCol: '#B8343E', thick: true, gloves: true, cel: true, extra: ['monocle', 'mustache'] },
  doyle:     { body: '#6E543A', sleeveCol: '#6E543A', pantCol: '#3B2D20', bootCol: '#241C16', pattern: 'vest', patCol: '#4B3725', hat: 'bowler', hatCol: '#3A2C22', neck: 'bowtie', neckCol: '#3A5873', thick: true, gloves: true, cel: true, extra: ['mustache', 'pencil'] },
  sella:     { body: '#E8EDF2', sleeveCol: '#E8EDF2', pantCol: '#2C3748', bootCol: '#1D202B', pattern: 'plain', hat: 'none', neck: 'tie', neckCol: '#2F5C85', thick: true, gloves: true, cel: true, extra: ['glasses'] },
  sailor:    { body: '#2F4C6E', sleeveCol: '#2F4C6E', pantCol: '#1C293B', bootCol: '#1A1C24', pattern: 'stripes', patCol: '#EAE5DA', hat: 'beanie', hatCol: '#243548', neck: 'collar', neckCol: '#EAE5DA', thick: true, gloves: true, cel: true, extra: [] },
};

export const person = (k, opts) => new Toon({ ...LOOK[k], extra: [...(LOOK[k].extra || [])] }, opts);

// Custom historical/nautical props matching Toon hand-callback contract (g, x, y, angle)
export const NPROPS = {
  lantern: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = '#1F1C33'; g.lineWidth = 6;
    g.beginPath(); g.arc(0, -18, 12, Math.PI, 0); g.stroke();
    g.fillStyle = '#38404E'; g.fillRect(-16, -12, 32, 8); g.strokeRect(-16, -12, 32, 8);
    g.fillStyle = '#FFD36B'; g.fillRect(-12, -4, 24, 26); g.strokeRect(-12, -4, 24, 26);
    g.fillStyle = '#38404E'; g.fillRect(-15, 22, 30, 8); g.strokeRect(-15, 22, 30, 8);
    g.restore();
  },
  sword: (g, x, y, a, rusty = true) => {
    g.save(); g.translate(x, y); g.rotate(a * 0.25 - 0.35);
    g.strokeStyle = '#1F1C33'; g.lineWidth = 6;
    g.fillStyle = '#E2E8F0'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-7, -125); g.lineTo(0, -142); g.lineTo(7, -125); g.lineTo(7, 0); g.closePath(); g.fill(); g.stroke();
    if (rusty) {
      g.fillStyle = '#991B1B';
      g.fillRect(-5, -108, 10, 34); g.fillRect(-4, -58, 9, 26); g.fillRect(-5, -24, 8, 16);
    }
    g.fillStyle = '#D97706'; g.fillRect(-24, 0, 48, 10); g.strokeRect(-24, 0, 48, 10);
    g.fillStyle = '#4B2E1E'; g.fillRect(-6, 10, 12, 24); g.strokeRect(-6, 10, 12, 24);
    g.restore();
  },
  sextant: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = '#D9AE42'; g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(0, -24); g.lineTo(-22, 14); g.quadraticCurveTo(0, 26, 22, 14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2B4C70'; g.fillRect(-6, -26, 22, 8); g.strokeRect(-6, -26, 22, 8);
    g.restore();
  },
  rod: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = '#B8834B'; g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.fillRect(-5, -75, 10, 82); g.strokeRect(-5, -75, 10, 82);
    g.fillStyle = '#224F6E'; g.fillRect(-4, -30, 8, 37);
    g.restore();
  },
  flask: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = '#A8E6FF'; g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.beginPath(); g.arc(0, 6, 18, 0, 7); g.fill(); g.stroke();
    g.fillRect(-6, -24, 12, 16); g.strokeRect(-6, -24, 12, 16);
    g.restore();
  },
  toyShip: (g, x, y, a) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = '#9C5832'; g.strokeStyle = '#1F1C33'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(-24, 0); g.lineTo(24, 0); g.lineTo(16, 14); g.lineTo(-16, 14); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#FFFDF5'; g.beginPath(); g.moveTo(-2, -2); g.lineTo(-2, -28); g.lineTo(14, -10); g.closePath(); g.fill(); g.stroke();
    g.restore();
  },
};

export function makeOceanShip(E, { twilight = true, yawlOut = false, tornSail = false } = {}) {
  const scene = new THREE.Scene();
  const top = twilight ? '#0D1E33' : '#1E4C78', hor = twilight ? '#395A7A' : '#8EBAD9';
  scene.fog = new THREE.FogExp2(twilight ? '#192E47' : '#7BA6C9', twilight ? 0.032 : 0.018);
  WD.sky(scene, { top, horizon: hor, sunset: false });
  const sun = lightRig(scene, {
    key: twilight ? '#BFD8FF' : '#FFF1D4', keyI: twilight ? 2.4 : 3.2, keyPos: [5, 8, 5],
    rimCol: twilight ? '#FFAE66' : '#DCEEFF', rimI: 2.0, sky: hor, ground: '#102A42', hemiI: 0.95, shadowBox: 7, target: [0, 1, -2.5],
  });

  // Animated 3D Atlantic sea plane
  const seaGeo = new THREE.PlaneGeometry(80, 80, 32, 32); seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position, seaY0 = Float32Array.from({ length: seaPos.count }, (_, i) => seaPos.getY(i));
  const seaMat = new THREE.MeshStandardMaterial({ color: '#143857', roughness: 0.35, metalness: 0.15, flatShading: true });
  const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.set(0, -1.25, -8); sea.receiveShadow = true; scene.add(sea);

  // Brigantine ship group (so it can pitch & roll slightly)
  const ship = new THREE.Group(); ship.position.set(0, 0, -2.5); scene.add(ship);
  const plankM = WD.mat({ map: WD.T.planks('#8E5532', [4, 4]), roughness: 0.8 });
  const darkWood = WD.mat({ color: '#4E2D1A', roughness: 0.85 });
  const railM = WD.mat({ color: '#6E3E22', roughness: 0.75 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.4, 11.5), plankM);
  deck.position.set(0, -0.2, 0); deck.receiveShadow = true; deck.castShadow = true; ship.add(deck);
  // Hull bulwarks left & right & bow/stern
  [-2.85, 2.85].forEach((x) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 11.5), railM); wall.position.set(x, 0.45, 0); wall.castShadow = true; ship.add(wall);
  });
  const sternWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.0, 0.22), railM); sternWall.position.set(0, 0.45, 5.65); ship.add(sternWall);
  // Twin masts placed cleanly fore/aft of central action deck so masts never block faces
  const sailM = WD.mat({ color: '#EDE6D6', roughness: 0.9, side: THREE.DoubleSide });
  [-3.8, 4.9].forEach((mz, idx) => {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 7.6, 12), darkWood);
    mast.position.set(0, 3.8, mz); mast.castShadow = true; ship.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8), darkWood);
    yard.rotation.z = Math.PI / 2; yard.position.set(0, 5.4, mz); ship.add(yard);
    if (!(tornSail && idx === 1)) {
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 2.7, 6, 4), sailM);
      sail.position.set(0, 4.05, mz + 0.18);
      const sp = sail.geometry.attributes.position;
      for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin((sp.getX(i) + 2) / 4 * Math.PI) * 0.45);
      sail.geometry.computeVertexNormals(); sail.castShadow = true; ship.add(sail);
    }
  });
  // Ship wheel at stern
  const wheel = new THREE.Group(); wheel.position.set(0, 1.05, 4.3); ship.add(wheel);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 20), darkWood));
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.05, 0.05), darkWood); sp.rotation.z = i * Math.PI / 4; wheel.add(sp);
  }
  // Central cargo hatch + dismantled bilge pump + oak barrels + coat chest
  const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.28, 1.65), darkWood);
  hatchFrame.position.set(0, 0.14, -0.4); hatchFrame.castShadow = true; ship.add(hatchFrame);
  const hatchLid = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.6), railM);
  hatchLid.position.set(0, 0.34, -0.4); hatchLid.castShadow = true; ship.add(hatchLid);

  const crate = (x, z, w = 0.85, h = 0.65) => {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), WD.mat({ color: '#9C623B', roughness: 0.8 }));
    c.position.set(x, h / 2, z); c.castShadow = true; ship.add(c); return c;
  };
  crate(-1.8, -1.8, 0.9, 0.65); crate(1.7, -1.3, 0.75, 0.55);
  const barrel = (x, z, col = '#8A522E') => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.78, 12), WD.mat({ color: col, roughness: 0.78 }));
    b.position.set(x, 0.39, z); b.castShadow = true; ship.add(b); return b;
  };
  barrel(-1.9, 0.5); barrel(-1.45, 0.8); barrel(1.85, 0.6);
  // Dismantled bilge pump cylinder + davit arms (empty lifeboat hangers)
  const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.85, 12), WD.mat({ color: '#4B525E', metalness: 0.5, roughness: 0.45 }));
  pump.position.set(1.25, 0.22, -0.2); pump.rotation.z = 1.25; ship.add(pump);
  [-0.9, 0.9].forEach((zOff) => {
    const dav = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), WD.mat({ color: '#2E3642' }));
    dav.position.set(-2.95, 1.35, 1.8 + zOff); ship.add(dav);
  });

  // Trailing yawl boat (if yawlOut = true) + frayed tow rope
  const yawl = new THREE.Group(); yawl.visible = yawlOut; yawl.position.set(-1.4, -0.75, 9.2); scene.add(yawl);
  const yHull = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.55, 2.7), railM); yHull.castShadow = true; yawl.add(yHull);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 4.2, 6), WD.mat({ color: '#C8B088' }));
  rope.rotation.x = Math.PI / 2; rope.position.set(-0.6, 0.1, 7.2); rope.visible = yawlOut; scene.add(rope);

  return {
    scene, sun, ship, hatchLid, wheel, yawl, rope,
    update(t, { roll = 0.025, hatchPop = 0 } = {}) {
      for (let i = 0; i < seaPos.count; i++) {
        const vx = seaPos.getX(i), vz = seaPos.getZ(i);
        seaPos.setY(i, seaY0[i] + Math.sin(vx * 0.35 + t * 1.9) * 0.22 + Math.cos(vz * 0.4 + t * 1.4) * 0.18);
      }
      seaGeo.computeVertexNormals(); seaPos.needsUpdate = true;
      ship.rotation.z = Math.sin(t * 1.1) * roll;
      ship.rotation.x = Math.cos(t * 0.8) * (roll * 0.6);
      hatchLid.position.y = 0.34 + hatchPop;
      hatchLid.rotation.x = -hatchPop * 0.45;
    },
  };
}

export function makeHold(E) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120C09');
  scene.fog = new THREE.FogExp2('#160F0B', 0.06);
  const sun = lightRig(scene, {
    key: '#FFB86B', keyI: 2.5, keyPos: [0, 3.8, 1.5],
    rimCol: '#6DA4D6', rimI: 1.1, sky: '#2D221B', ground: '#0E0907', hemiI: 0.7, shadowBox: 4, target: [0, 0.8, -2.5],
  });
  const plank = WD.mat({ map: WD.T.planks('#52321E', [3, 3]), roughness: 0.85 });
  const darkBeam = WD.mat({ color: '#2B190E', roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 12), plank); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 11), new THREE.MeshStandardMaterial({ color: '#143345', roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.82 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.22; scene.add(water);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(8, 4.5, 0.3), darkBeam); backW.position.set(0, 2.2, -5.2); scene.add(backW);
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 10), darkBeam); ceil.position.set(0, 3.6, -1.5); scene.add(ceil);

  // Stacked white-oak barrels + 9 prominent reddish porous oak casks on left
  const barrels = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const isRed = row === 1 && col < 4;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 14),
        WD.mat({ color: isRed ? '#9E3828' : '#855532', roughness: 0.75 }));
      b.rotation.z = Math.PI / 2;
      b.position.set(-1.55 + (col % 2 === 0 ? 0 : 0.04), 0.45 + row * 0.68, -1.2 - col * 0.85);
      b.castShadow = true; scene.add(b);
      if (isRed) barrels.push(b);
    }
  }
  for (let col = 0; col < 4; col++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 14), WD.mat({ color: '#7D4E2E', roughness: 0.8 }));
    b.rotation.z = Math.PI / 2; b.position.set(1.55, 0.45, -1.3 - col * 0.85); b.castShadow = true; scene.add(b);
  }
  // Vapor wisps
  const vapors = [];
  for (let i = 0; i < 10; i++) {
    const vm = new THREE.MeshBasicMaterial({ color: '#DCEEFF', transparent: true, opacity: 0.28, depthWrite: false });
    const vp = new THREE.Mesh(new THREE.SphereGeometry(0.16 + (i % 3) * 0.08, 10, 8), vm);
    scene.add(vp); vapors.push({ m: vp, mat: vm, i });
  }
  return {
    scene, sun, water, vapors, barrels,
    update(t, waterH = 0.22, glow = 0.28) {
      water.position.y = waterH + Math.sin(t * 2.1) * 0.02;
      vapors.forEach((v) => {
        const p = ((t * 0.35 + v.i / 10) % 1);
        v.m.position.set(-1.35 + Math.sin(t + v.i) * 0.28, 0.9 + p * 2.2, -1.6 - (v.i % 4) * 0.75);
        v.mat.opacity = Math.sin(p * Math.PI) * glow;
        v.m.scale.setScalar(0.8 + p * 0.9);
      });
    },
  };
}

export function makeCabin(E) {
  const sky = WD.canvasTex('oceanPor', 256, 256, (g) => {
    g.fillStyle = '#0E243B'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#204569'; g.fillRect(0, 155, 256, 101);
  });
  const C = WD.interior(E, { w: 7.0, depth: 6.0, h: 3.7, wall: '#5A3A28', motif: '#6D4832', ceiling: '#2A1D16', floor: '#7A4E2E', signText: 'CAPTAIN CABIN', counterOn: false, litter: false, view: sky, picture: false });
  const desk = PR.desk(2.5); desk.position.set(0.3, 0, -3.1); C.scene.add(desk);
  const log = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.4), WD.mat({ color: '#F2E7CE' })); log.position.set(0.15, 0.9, -2.95); C.scene.add(log);
  const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 0.9), WD.mat({ color: '#3E5B78' })); bunk.position.set(-1.9, 0.22, -3.8); C.scene.add(bunk);
  return C;
}

export function makeCourtOrLab(E, kind = 'court') {
  const sky = WD.canvasTex(kind + 'Sky', 256, 256, (g) => {
    g.fillStyle = kind === 'lab' ? '#D6E8F5' : '#A9C8DF'; g.fillRect(0, 0, 256, 256);
  });
  const C = WD.interior(E, kind === 'court'
    ? { w: 7.4, depth: 6.2, h: 4.0, wall: '#B89B6E', motif: '#A3865B', ceiling: '#3A2E25', floor: '#6F4A31', signText: 'GIBRALTAR 1872', counterOn: false, litter: false, view: sky, picture: false }
    : { w: 7.4, depth: 6.2, h: 3.9, wall: '#D6E2E9', motif: '#C3D3DE', ceiling: '#F2F6F9', floor: '#8A9AA6', signText: 'UCL LONDON LAB', counterOn: false, litter: false, view: sky, picture: false });
  const desk = PR.desk(2.8); desk.position.set(0, 0, -3.2); C.scene.add(desk);
  if (kind === 'lab') {
    const boxFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.72), new THREE.MeshStandardMaterial({ color: '#B37B46', roughness: 0.75 }));
    boxFrame.position.set(0.35, 1.15, -2.55); C.scene.add(boxFrame);
    const boxLid = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.09, 0.76), new THREE.MeshStandardMaterial({ color: '#8A562E', roughness: 0.75 }));
    boxLid.position.set(0.35, 1.44, -2.55); C.scene.add(boxLid);
    const flashOrb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: '#7FE3FF', transparent: true, opacity: 0, depthWrite: false }));
    flashOrb.position.set(0.35, 1.50, -2.55); C.scene.add(flashOrb);
    return { ...C, boxLid, flashOrb };
  }
  return C;
}

// ── 2D Paper Atlas & Evidence Overlays (rendered cleanly inside 1080x1920 safe zone) ──
export function drawBadge(text, y = 270, bg = '#E2574C', fg = '#FFFFFF') {
  ctx.save(); ctx.translate(540, y);
  ctx.font = '900 40px Inter';
  const tw = ctx.measureText(text).width;
  const sc = Math.min(1, 860 / Math.max(1, tw));
  const w = Math.min(960, Math.max(440, tw * sc + 80));
  ctx.fillStyle = '#1F1C33'; ctx.beginPath(); ctx.roundRect(-w / 2 + 5, -42 + 7, w, 84, 42); ctx.fill();
  ctx.fillStyle = bg; ctx.strokeStyle = '#1F1C33'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-w / 2, -42, w, 84, 42); ctx.fill(); ctx.stroke();
  ctx.scale(sc, sc);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 2);
  ctx.restore();
}

export function drawStamp(text, sp, col = '#C83228', y = 410, rot = -0.14) {
  if (sp <= 0) return;
  const s = lerp(2.2, 1.0, eo(clamp(sp)));
  ctx.save(); ctx.translate(540, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.font = '900 54px Inter';
  const w = Math.max(460, ctx.measureText(text).width + 80);
  ctx.fillStyle = 'rgba(255,248,234,0.92)'; ctx.strokeStyle = col; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(-w / 2, -52, w, 104, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 3);
  ctx.restore();
}

export function drawPaperRoute(prog, routeStage = 1) {
  ctx.save(); ctx.translate(540, 560);
  // Parchment card
  ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.roundRect(-410, -250, 840, 520, 24); ctx.fill();
  ctx.fillStyle = '#EBD9B4'; ctx.strokeStyle = '#523B24'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.roundRect(-420, -260, 840, 520, 24); ctx.fill(); ctx.stroke();
  // Grid lines
  ctx.strokeStyle = 'rgba(110,82,50,0.16)'; ctx.lineWidth = 2;
  for (let x = -340; x <= 340; x += 110) { ctx.beginPath(); ctx.moveTo(x, -240); ctx.lineTo(x, 240); ctx.stroke(); }
  for (let y = -180; y <= 180; y += 90) { ctx.beginPath(); ctx.moveTo(-400, y); ctx.lineTo(400, y); ctx.stroke(); }
  // Simplified Atlantic continents (US East left, Azores center, Europe/Gibraltar right)
  ctx.fillStyle = '#C9B080'; ctx.strokeStyle = '#5A4128'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-400, -180); ctx.lineTo(-270, -140); ctx.lineTo(-320, 120); ctx.lineTo(-400, 180); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(220, -210); ctx.lineTo(390, -210); ctx.lineTo(390, 90); ctx.lineTo(250, 75); ctx.lineTo(210, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(10, -10, 16, 0, 7); ctx.fill(); ctx.stroke(); // Azores
  // Dashed crimson track: NY (-300, -40) -> Azores (10, -10) -> Found (95, -5) -> Gibraltar (255, 42)
  const pts = [[-300, -40], [10, -10], [95, -5], [255, 42]];
  ctx.strokeStyle = '#C83228'; ctx.lineWidth = 7; ctx.setLineDash([14, 12]);
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  const maxSeg = routeStage === 1 ? 2 : 3;
  for (let i = 1; i <= maxSeg; i++) {
    const segK = clamp(prog * maxSeg - (i - 1));
    if (segK <= 0) break;
    ctx.lineTo(lerp(pts[i - 1][0], pts[i][0], segK), lerp(pts[i - 1][1], pts[i][1], segK));
  }
  ctx.stroke(); ctx.setLineDash([]);
  // Labels
  ctx.fillStyle = '#2B1F16'; ctx.font = '800 28px Inter'; ctx.textAlign = 'center';
  ctx.fillText('NEW YORK', -295, 22);
  ctx.fillText('AZORES', 10, -44);
  if (prog > 0.45) { ctx.fillStyle = '#C83228'; ctx.fillText('FOUND DEC 4', 105, 42); }
  if (routeStage >= 2 && prog > 0.75) { ctx.fillStyle = '#2B1F16'; ctx.fillText('GIBRALTAR', 270, 90); }
  ctx.restore();
}
