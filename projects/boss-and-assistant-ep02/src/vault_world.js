// 2026 Underground Billionaire AI Smart Vault World for Boss & Assistant Episode 2
// Features: Steel grid floor, glowing cyan/crimson server pillars, glass diamond-trophy pedestal,
// titanium split blast doors revealing warm outside world on override, floating Holographic AI Eye Drone
// with live countdown/error display, sweeping ceiling laser grid, and rolling coffee decoy cart!
import * as THREE from 'three';
import { lightRig } from './core/engine.js';
import * as WD from './core/world.js';

function makeVaultFloorTex() {
  return WD.canvasTex('vault_floor_2026', 512, 512, (g, w, h) => {
    g.fillStyle = '#5B4A3F';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#46382F';
    g.lineWidth = 6;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
    g.strokeStyle = 'rgba(255, 214, 160, 0.16)';
    g.lineWidth = 2;
    for (let i = 0; i <= 8; i++) {
      const p = (i / 8) * w;
      g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke();
      g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke();
    }
  }, [6, 6]);
}

function makeVaultWallTex() {
  // Wall of brass safe-deposit boxes (rich, readable background detail like the reference sets)
  return WD.canvasTex('vault_wall_boxes_v2', 512, 512, (g, w, h) => {
    g.fillStyle = '#4A3A30'; g.fillRect(0, 0, w, h);
    const cols = 4, rows = 6, pad = 6, bw = w / cols, bh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = c * bw + pad, y = r * bh + pad, ww = bw - pad * 2, hh = bh - pad * 2;
      const shade = ((r * 7 + c * 3) % 5) * 6;
      g.fillStyle = `rgb(${176 + shade},${132 + shade},${72 + shade * 0.6})`; g.fillRect(x, y, ww, hh);   // brass door
      g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(x, y, ww, 4); g.fillRect(x, y, 4, hh);          // top/left bevel light
      g.fillStyle = 'rgba(40,24,10,0.45)'; g.fillRect(x, y + hh - 5, ww, 5); g.fillRect(x + ww - 5, y, 5, hh);
      g.fillStyle = '#F1E3C4'; g.fillRect(x + ww * 0.5 - 14, y + 12, 28, 12);                          // number plate
      g.fillStyle = '#3A2A1E'; g.font = 'bold 10px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(100 + r * cols + c), x + ww * 0.5, y + 18.5);
      g.fillStyle = '#2A1C12'; g.beginPath(); g.arc(x + ww * 0.5, y + hh * 0.62, 6, 0, Math.PI * 2); g.fill();  // keyhole
      g.fillRect(x + ww * 0.5 - 2, y + hh * 0.62, 4, 11);
    }
  }, [3, 2]);
}

export function makeSmartVaultWorld(E) {
  const scene = new THREE.Scene();
  WD.sky(scene, { top: '#7FA7D9', horizon: '#FFD29A', ground: '#FFD29A' });
  scene.fog = new THREE.Fog('#3A2C25', 18, 48);

  const sun = lightRig(scene, {
    key: '#FFE0BC', keyI: 3.0, keyPos: [1.8, 5.4, 4.2],
    rimCol: '#A9C8FF', rimI: 1.5,
    sky: '#FFE9D0', ground: '#6B5444', hemiI: 1.55, shadowBox: 7.5, target: [0, 1.1, -0.8],
  });

  // 1. Vault Floor + Armoured Ceiling + Side Walls
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 14),
    WD.mat({ map: makeVaultFloorTex(), roughness: 0.38, metalness: 0.32 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wallM = WD.mat({ map: makeVaultWallTex(), roughness: 0.5, metalness: 0.25 });
  const darkMetal = WD.mat({ color: '#56504B', roughness: 0.5, metalness: 0.35 });
  const neonStripMats = [];

  [-1, 1].forEach((s) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.6, 13), wallM);
    wall.position.set(s * 4.6, 2.8, -0.5); wall.receiveShadow = true; scene.add(wall);
    // Server racks & vertical LED warning pillars along left/right walls
    for (let i = 0; i < 4; i++) {
      const z = 1.8 - i * 2.2;
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, 0.7), darkMetal);
      col.position.set(s * 4.15, 2.4, z); col.castShadow = true; scene.add(col);
      const ledMat = new THREE.MeshBasicMaterial({ color: '#E5533D' });
      neonStripMats.push(ledMat);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 4.2, 0.14), ledMat);
      strip.position.set(s * 3.82, 2.4, z); scene.add(strip);
    }
  });

  // Ceiling + Structural Beams
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(10, 0.3, 13), darkMetal);
  ceil.position.set(0, 5.5, -0.5); scene.add(ceil);
  [-1.8, 0.2, 2.2].forEach((bz) => {
    const bm = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.35, 0.45), darkMetal);
    bm.position.set(0, 5.2, bz); scene.add(bm);
  });

  // Warm practical lights: hanging bulbs on cords (storytime interiors are lit by visible lamps)
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#FFE2A8', toneMapped: false });
  const cordMat = WD.mat({ color: '#2A211C' });
  [[-2.1, 0.9], [2.1, 0.9], [-1.4, -2.9], [1.4, -2.9]].forEach(([bx, bz]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6), cordMat); cord.position.set(bx, 4.9, bz); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 16, 1, true), WD.mat({ color: '#3B4A3F', side: THREE.DoubleSide }));
    shade.position.set(bx, 4.42, bz); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), bulbMat); bulb.position.set(bx, 4.3, bz); scene.add(bulb);
    const pl = new THREE.PointLight('#FFC98A', 7, 7.5, 1.6); pl.position.set(bx, 4.2, bz); scene.add(pl);
  });

  // Ceiling thermal sensor dome (the thing the Assistant points at)
  const sensor = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), WD.mat({ color: '#2E2A28', roughness: 0.25, metalness: 0.5 }));
  dome.rotation.x = Math.PI; sensor.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.03, 8, 24), WD.mat({ color: '#D9A441', roughness: 0.3, metalness: 0.55 })); ring.rotation.x = Math.PI / 2; sensor.add(ring);
  const lensMat = new THREE.MeshBasicMaterial({ color: '#FF3B30', toneMapped: false });
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), lensMat); lens.position.y = -0.22; sensor.add(lens);
  sensor.position.set(0.15, 5.33, -0.7); scene.add(sensor);

  // 2. Titanium Split Blast Doors at z = -4.2 (slide open smoothly in S09-S11!)
  const frameL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 0.7), wallM);
  frameL.position.set(-3.1, 2.7, -4.2); scene.add(frameL);
  const frameR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 0.7), wallM);
  frameR.position.set(3.1, 2.7, -4.2); scene.add(frameR);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.5, 0.75), darkMetal);
  frameTop.position.set(0, 4.75, -4.2); scene.add(frameTop);

  const doorMat = WD.mat({ color: '#8A847C', roughness: 0.35, metalness: 0.5 });
  const lockAccent = WD.mat({ color: '#D9A441', roughness: 0.3, metalness: 0.55 });
  const doorL = new THREE.Group();
  const slabL = new THREE.Mesh(new THREE.BoxGeometry(1.85, 4.0, 0.35), doorMat);
  slabL.position.set(-0.92, 2.0, 0); slabL.castShadow = true; doorL.add(slabL);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 10, 24), lockAccent);
  wheel.position.set(-0.25, 2.0, 0.22); doorL.add(wheel);
  doorL.position.set(0, 0, -4.15); scene.add(doorL);

  const doorR = new THREE.Group();
  const slabR = new THREE.Mesh(new THREE.BoxGeometry(1.85, 4.0, 0.35), doorMat);
  slabR.position.set(0.92, 2.0, 0); slabR.castShadow = true; doorR.add(slabR);
  const stripeR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.6, 0.38), lockAccent);
  stripeR.position.set(0.18, 2.0, 0); doorR.add(stripeR);
  doorR.position.set(0, 0, -4.15); scene.add(doorR);

  // Warm Sunny Outdoor World visible behind blast doors when open (z = -6..-14)
  const outFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    WD.mat({ map: WD.T.brick('#C9A882', [6, 5]) })
  );
  outFloor.rotation.x = -Math.PI / 2; outFloor.position.set(0, 0.005, -10.5); scene.add(outFloor);
  [-3.2, 3.2].forEach((tx, idx) => {
    const tr = WD.tree(1.15, '#4A8E42', idx ? 'cypress' : 'round');
    tr.position.set(tx, 0, -9.5); scene.add(tr);
  });

  // 3. Center Golden Diamond Trophy Pedestal (right inside vault at z = -2.4, x = 0)
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.92, 16), darkMetal);
  ped.position.set(0, 0.46, -2.55); ped.castShadow = true; ped.receiveShadow = true; scene.add(ped);
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.45, roughness: 0.1, metalness: 0.3 })
  );
  diamond.position.set(0, 1.32, -2.55); scene.add(diamond);

  // 4. Floating Holographic Vault AI Sentinel Drone with Dynamic Canvas Face & Countdown
  const aiCanv = document.createElement('canvas');
  aiCanv.width = 512; aiCanv.height = 320;
  const aiCtx = aiCanv.getContext('2d');
  const aiTex = new THREE.CanvasTexture(aiCanv);
  aiTex.colorSpace = THREE.SRGBColorSpace;
  const aiGroup = new THREE.Group();
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.92, 0.32), darkMetal);
  chassis.castShadow = true; aiGroup.add(chassis);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.28, 0.78),
    new THREE.MeshBasicMaterial({ map: aiTex, toneMapped: false })
  );
  screenMesh.position.z = 0.17; aiGroup.add(screenMesh);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.38, 8), lockAccent);
  antenna.position.y = 0.62; aiGroup.add(antenna);
  aiGroup.position.set(0, 2.75, -3.55); scene.add(aiGroup);

  // 5. Overhead Defense Laser Array (descends from ceiling toward decoy!)
  const laserGroup = new THREE.Group();
  const laserMat = new THREE.MeshBasicMaterial({ color: '#FF3B30', transparent: true, opacity: 0.9 });
  const beams = [];
  [-1.1, -0.35, 0.35, 1.1].forEach((lx) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.6, 8), laserMat);
    b.position.set(lx, 2.4, -0.8);
    laserGroup.add(b);
    beams.push(b);
  });
  // Horizontal sweeping scanner bar
  const sweepBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.6, 8), laserMat);
  sweepBar.rotation.z = Math.PI / 2;
  sweepBar.position.set(0, 3.8, -0.8);
  laserGroup.add(sweepBar);
  laserGroup.visible = false;
  scene.add(laserGroup);

  // 6. Rolling Lab Trolley Cart + Steaming Hot Coffee Decoy Mug!
  const cartGroup = new THREE.Group();
  const cartTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.56), WD.mat({ color: '#94A3B8', metalness: 0.6, roughness: 0.25 }));
  cartTop.position.y = 0.68; cartTop.castShadow = true; cartGroup.add(cartTop);
  [[-0.32, -0.22], [0.32, -0.22], [-0.32, 0.22], [0.32, 0.22]].forEach(([cx, cz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.64, 8), darkMetal);
    leg.position.set(cx, 0.34, cz); cartGroup.add(leg);
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10), WD.mat({ color: '#0F172A' }));
    wh.rotation.x = Math.PI / 2; wh.position.set(cx, 0.07, cz); cartGroup.add(wh);
  });
  const mugMesh = new THREE.Group();
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.22, 14), WD.mat({ color: '#F8FAFC', roughness: 0.3 }));
  mugBody.position.y = 0.83; mugBody.castShadow = true; mugMesh.add(mugBody);
  const coffeeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.02, 12), WD.mat({ color: '#451A03' }));
  coffeeTop.position.y = 0.935; mugMesh.add(coffeeTop);
  cartGroup.add(mugMesh);
  cartGroup.position.set(1.65, 0, -0.6);
  scene.add(cartGroup);

  const drawAiScreen = (t, { mode = 'alarm', count = 25, glitch = 0 } = {}) => {
    const g = aiCtx;
    g.fillStyle = mode === 'error' ? '#1E1108' : mode === 'safe' ? '#062019' : '#19060D';
    g.fillRect(0, 0, 512, 320);

    // Subtle scanlines
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 320; y += 8) g.fillRect(0, y, 512, 2);

    const accent = mode === 'error' ? '#F59E0B' : mode === 'safe' ? '#34D399' : '#FF2A4B';
    g.strokeStyle = accent; g.lineWidth = 8;
    g.strokeRect(12, 12, 488, 296);

    if (mode === 'error') {
      const gx = Math.sin(t * 45) * 14 * glitch;
      g.fillStyle = '#FACC15'; g.font = '900 58px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText('SYS ERROR!', 256 + gx, 130);
      g.fillStyle = '#EF4444'; g.font = '800 32px Inter, sans-serif';
      g.fillText('THERMAL OVERLOAD', 256 - gx * 0.5, 200);
      g.fillStyle = '#34D399'; g.fillText('HATCH OVERRIDE', 256, 255);
    } else if (mode === 'safe') {
      g.fillStyle = '#34D399'; g.font = '900 56px Inter, sans-serif'; g.textAlign = 'center';
      g.fillText('UNLOCKED', 256, 155);
      g.font = '800 28px Inter, sans-serif';
      g.fillText('BALANCE DUE: $50,000', 256, 225);
    } else {
      // Menacing digital eye + countdown
      g.fillStyle = accent;
      g.beginPath(); g.ellipse(256, 108, 86, 46, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#090D16';
      g.beginPath(); g.arc(256 + Math.sin(t * 2.5) * 18, 108, 22, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#FFFFFF';
      g.beginPath(); g.arc(250 + Math.sin(t * 2.5) * 18, 100, 7, 0, Math.PI * 2); g.fill();

      const secs = Math.max(0, Math.ceil(count));
      g.fillStyle = '#FFF1F2';
      g.font = '900 72px Inter, monospace';
      g.textAlign = 'center';
      g.fillText(`00:${String(secs).padStart(2, '0')}`, 256, 245);
      g.fillStyle = accent; g.font = '800 22px Inter, sans-serif';
      g.fillText('LASER LOCKDOWN ACTIVE', 256, 286);
    }
    aiTex.needsUpdate = true;
  };

  return {
    scene, sun, aiGroup, laserGroup, beams, sweepBar, doorL, doorR, cartGroup, mugMesh,
    update(t, opts = {}) {
      const { alarm = true, count = 25, aiMode = 'alarm', doorOpen = 0, glitch = 0 } = opts;
      lens.scale.setScalar(1 + (Math.sin(t * 9) > 0 ? 0.25 : 0) * (alarm ? 1 : 0));
      diamond.rotation.y = t * 1.3;
      diamond.position.y = 1.32 + Math.sin(t * 2.4) * 0.06;
      aiGroup.position.y = 2.75 + Math.sin(t * 2.2) * 0.08;

      const ledCol = aiMode === 'safe' ? '#10B981' : aiMode === 'error' ? '#F59E0B' : (alarm && Math.sin(t * 8) > 0 ? '#E5533D' : '#6B2A22');
      neonStripMats.forEach((m) => m.color.set(ledCol));

      // Split blast doors slide outward ±2.05m when overriding open
      doorL.position.x = -doorOpen * 2.15;
      doorR.position.x = doorOpen * 2.15;

      drawAiScreen(t, { mode: aiMode, count, glitch });
    },
  };
}
