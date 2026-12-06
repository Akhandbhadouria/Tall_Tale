// REVERSE-ENGINEERED v2: Living Animated 3D Castle Plaza + Safe 9:16 Framing (Zero Face Crop!)
// Matches Ricks Clips references: rich multi-layer 3D buildings/flags/lanterns/crowd/clouds in continuous motion,
// buttery smooth quintic camera choreography, zero clipped faces at any frame.
import * as THREE from 'three';
import { clamp, lerp, eo } from './core/lib.js';
import { T, L, Wd, isSpeaking } from './core/timing.js';
import { camera, CAM, shootRig } from './core/engine.js';
import { PROPS } from './core/toon.js';
import * as WD from './core/world.js';
import {
  drawWhipBlur, drawActionLines, drawHitBurst, drawSlashArc,
  drawEmotionFX, drawParticles,
} from './core/mg.js';
import { TestToon, naturalBlink, naturalIdle, speechAct } from './test_toon.js';

const quint = (x) => { const c = clamp(x); return c * c * c * (c * (c * 6 - 15) + 10); };
const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };

// Ornate Stone & Gold Archway for Forward Dive-In Push (wide ring so camera dives cleanly inside)
function makeArchway() {
  const g = new THREE.Group();
  const stone = WD.mat({ color: '#4B4453', map: WD.T.brick('#5C5366', [4, 6]) });
  const gold = WD.mat({ color: '#FACC15', roughness: 0.3, metalness: 0.35 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 0.7), stone); postL.position.set(-1.55, 1.9, 0);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 0.7), stone); postR.position.set(1.55, 1.9, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.7, 0.8), stone); beam.position.set(0, 3.65, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 12, 36), gold); ring.position.set(0, 1.92, 0);
  const crownTop = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.34, 6), gold); crownTop.position.set(0, 4.18, 0);
  [postL, postR, beam, ring, crownTop].forEach((m) => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
  return g;
}

// Rich Living 3D Medieval Town & Castle Courtyard (zero empty void!)
function makeLivingCastleWorld(E) {
  const scene = new THREE.Scene();
  WD.sky(scene, { top: '#2A224F', horizon: '#F08A5D', ground: '#F08A5D' });
  scene.fog = new THREE.Fog('#D97E58', 18, 52);
  const sun = WD.sunlight(scene, E, { col: '#FFD59E', i: 2.9, pos: [-8, 12, 6], box: 16, sky: '#FFEAD2', ground: '#6A4E3B', hemi: 1.25 });

  // Cobblestone road + grassy outer lawn
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), WD.mat({ map: WD.T.grass('#487D3E', [28, 28]) }));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);

  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(11, 46), WD.mat({ map: WD.T.brick('#9E8B76', [6, 22]) }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.015, -6); plaza.receiveShadow = true; scene.add(plaza);

  // Raised golden crown stone pedestal in midground
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.95, 12), WD.mat({ map: WD.T.brick('#7E7587', [2, 2]) }));
  ped.position.set(0, 0.47, -2.9); ped.castShadow = true; ped.receiveShadow = true; scene.add(ped);
  const crownProp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.28, 8), WD.mat({ color: '#FACC15', roughness: 0.25, metalness: 0.5 }));
  crownProp.position.set(0, 1.12, -2.9); crownProp.castShadow = true; scene.add(crownProp);

  // Animated fluttering flags, swinging lanterns, drifting clouds
  const flags = [];
  const lanterns = [];
  const cloudList = [];

  for (let i = 0; i < 8; i++) {
    const cg = new THREE.Group();
    const m = WD.mat({ color: '#FFF4E6', roughness: 0.9 });
    [[-1.2, 0, 1.3], [0, 0.5, 1.7], [1.3, 0.1, 1.2]].forEach(([dx, dy, r]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m);
      s.position.set(dx, dy, 0); cg.add(s);
    });
    const baseX = -22 + i * 7;
    cg.position.set(baseX, 11 + (i % 3) * 2.2, -22 - (i % 2) * 8);
    scene.add(cg);
    cloudList.push({ g: cg, baseX, speed: 0.45 + (i % 3) * 0.2 });
  }

  // Left & right rows of colorful medieval buildings + striped awnings + street lamps + trees (deep parallax!)
  const houseCols = [
    ['#C95D48', '#2E4E3F'], ['#3D648E', '#9E322E'], ['#D69E4E', '#3A5873'],
    ['#6B507A', '#C85242'], ['#4B7F6E', '#8F3224'],
  ];
  for (let row = 0; row < 5; row++) {
    const z = 2.5 - row * 4.4;
    [-1, 1].forEach((side, si) => {
      const [wall, sign] = houseCols[(row + si) % houseCols.length];
      const bw = 4.2;
      const bh = 6.2 + (row % 2) * 1.4;
      const bd = 2.8;
      const signs = ['BAKERY', 'ARMORY', 'INN', 'SMITH', 'TAVERN', 'GUILD', 'MARKET', 'BOOKS', 'BREW', 'TAILOR'];
      const facTex = WD.facade(`h_${row}_${si}`, { wall, sign, signText: signs[(row * 2 + si) % signs.length], awning: '#D93829', w: bw, h: bh, seed: row * 3 + si });
      const wallM = WD.mat({ color: wall, roughness: 0.85 });
      const facM = WD.mat({ map: facTex, roughness: 0.8 });
      const bldg = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        [wallM, wallM, wallM, wallM, facM, wallM]
      );
      body.position.y = bh / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      bldg.add(body);
      const gable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, bw * 0.74, 2.1, 4),
        WD.mat({ color: (row + si) % 2 ? '#A63A2B' : '#3C4E6E', roughness: 0.78 })
      );
      gable.rotation.y = Math.PI * 0.25;
      gable.position.y = bh + 1.0;
      gable.scale.set(1, 1, bd / bw);
      gable.castShadow = true;
      bldg.add(gable);
      bldg.rotation.y = side * -Math.PI * 0.5;
      bldg.position.set(side * 7.8, 0, z);
      scene.add(bldg);

      // Street lamp with swinging lantern & flickering warm aura
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 8), WD.mat({ color: '#272630' }));
      post.position.set(side * 4.2, 1.8, z + 0.8); post.castShadow = true; scene.add(post);
      const lan = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.28), new THREE.MeshBasicMaterial({ color: '#FFE066' }));
      lan.position.set(side * 3.8, 3.3, z + 0.8); scene.add(lan);
      lanterns.push({ m: lan, baseX: side * 3.8, phase: row * 1.3 + si });

      // Trees & crates between buildings for multi-plane motion
      const tr = WD.tree(1.0 + (row % 2) * 0.25, row % 2 ? '#3C7E3B' : '#52943E', row % 2 ? 'cypress' : 'round');
      tr.position.set(side * 5.1, 0, z - 2.1); scene.add(tr);
    });
  }

  // Towering Rear Castle Keep + Gate + Waving Banners at back of road (z = -17)
  const keepMat = WD.mat({ map: WD.T.brick('#736B7C', [8, 6]) });
  const roofMat = WD.mat({ color: '#394366' });
  const wallBack = new THREE.Mesh(new THREE.BoxGeometry(16, 8.5, 2.2), keepMat);
  wallBack.position.set(0, 4.25, -17); wallBack.castShadow = true; wallBack.receiveShadow = true; scene.add(wallBack);
  [-5.2, -1.9, 1.9, 5.2].forEach((tx, idx) => {
    const h = Math.abs(tx) < 3 ? 11.5 : 9.5;
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, h, 14), keepMat);
    tw.position.set(tx, h / 2, -16.6); tw.castShadow = true; scene.add(tw);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.8, 14), roofMat);
    rf.position.set(tx, h + 1.4, -16.6); scene.add(rf);
    const flg = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.65, 0.06), WD.mat({ color: idx % 2 ? '#D93829' : '#FACC15' }));
    flg.position.set(tx + 0.6, h + 2.6, -16.6);
    scene.add(flg);
    flags.push({ m: flg, phase: idx * 1.2 });
  });
  // Dark arched castle gate
  const gate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 2.4), WD.mat({ color: '#1A1624' }));
  gate.position.set(0, 2.1, -16.8); scene.add(gate);

  // Outer street stone pillars outside orbit corridor (never block camera sweeps!)
  [-4.9, 4.9].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 12), keepMat);
    pil.position.set(px, 2.2, 4.8); pil.castShadow = true; scene.add(pil);
  });

  // Animated bystander town crowd watching from behind road edges
  const crowd = WD.extras(scene, [
    [-3.7, -3.2, 0, 'shock'], [3.7, -2.8, 1, 'happy'],
    [-3.8, -6.2, 2, 'angry'], [3.6, -6.5, 4, 'laugh'],
    [-3.2, -9.8, 3, 'happy'], [3.1, -9.4, 5, 'shock'],
  ]);

  return {
    scene, sun, crownProp, crowd,
    update(t, cam) {
      crownProp.rotation.y = t * 1.4;
      crownProp.position.y = 1.12 + Math.sin(t * 2.5) * 0.05;
      flags.forEach((f) => { f.m.rotation.y = Math.sin(t * 4.5 + f.phase) * 0.35; });
      lanterns.forEach((l) => { l.m.position.x = l.baseX + Math.sin(t * 2.8 + l.phase) * 0.08; });
      cloudList.forEach((c) => { c.g.position.x = ((c.baseX + t * c.speed + 26) % 52) - 26; });
      // Bystanders react organically to battle clash & cheer in finale
      const clashDone = t > 16.0;
      crowd.forEach((p, idx) => {
        const hop = clashDone ? Math.abs(Math.sin(t * 6.8 + idx * 1.1)) * 0.11 : Math.abs(Math.sin(t * 2.4 + idx * 1.7)) * 0.03;
        p.group.position.y = hop;
        const wave = clashDone ? 105 + Math.sin(t * 9 + idx) * 28 : 16 + Math.sin(t * 2.3 + idx) * 10;
        p.set({
          mood: clashDone ? (t < 19.5 ? 'shock' : 'happy') : idx % 2 ? 'worried' : 'shock',
          armL: [wave, 20], armR: [clashDone ? wave * 0.9 : 14, 15],
          headTilt: Math.sin(t * 3.1 + idx) * 5,
          blink: naturalBlink(t, idx + 4) > 0.6 ? 1 : 0,
        });
        p.face(cam);
      });
    },
  };
}

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(44);

  const WORLD = makeLivingCastleWorld(E);
  const ARCH = makeArchway();
  ARCH.position.set(0, 0, 5.6);
  ARCH.visible = false;
  WORLD.scene.add(ARCH);

  const boss = new TestToon({
    body: '#9E2A36', pattern: 'vest', patCol: '#4A1219', hat: 'tophat', hatCol: '#1E1B28', band: '#EAB308',
    extra: ['mustache'], belt: 'holster',
  });
  const asst = new TestToon({
    body: '#3C546A', pattern: 'apron', patCol: '#EDE6DA', pocketPens: true,
    hair: 'sideTufts', hairCol: '#5B5968', neck: 'tie', neckCol: '#38BDF8', extra: ['glasses'],
  });
  const rival = new TestToon({
    body: '#1F7A6E', pattern: 'vest', patCol: '#7B5B3E', hat: 'cowboy', hatCol: '#D4B97A', band: '#9E2A36',
    extra: ['mustache', 'straw'], belt: 'holster',
  });
  WORLD.scene.add(boss.group, asst.group, rival.group);

  const LOOK = {
    sunset: { bloom: 0.28, aperture: 0.0007, maxblur: 0.004, fov: 44, warm: 0.03, sat: 1.14 },
    climax: { bloom: 0.36, aperture: 0.0008, maxblur: 0.0045, fov: 46, warm: 0.05, sat: 1.20 },
  };

  // Silky camera rig with gentle breathing drift and clean impact recoil
  const shootCustom = (pos, target, { fov = 44, roll = 0, drift = 0, impact = 0, look = LOOK.sunset, t = 0 } = {}) => {
    const dx = Math.sin(t * 1.8) * drift * 0.012 + Math.cos(t * 2.9) * drift * 0.007;
    const dy = Math.cos(t * 2.2) * drift * 0.010;
    const dr = Math.sin(t * 1.5) * drift * 0.004;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(pos[0] + dx, pos[1] + dy + impact * 0.4, pos[2]);
    cam.lookAt(target[0], target[1], target[2]);
    cam.rotation.z += roll + dr + impact * 0.3;
    [boss, asst, rival].forEach((p) => p.face(cam));
    WORLD.update(t, cam);
    const focus = cam.position.distanceTo(new THREE.Vector3(...target));
    E.render(WORLD.scene, cam, { ...look, focus, shakeX: impact * 0.25, shakeY: impact * 0.25, t });
  };

  // Helpers binding natural biology + word-level dialogue acting
  const idleB = (t, tempo = 1.0) => naturalIdle(t, 1.1, tempo);
  const idleA = (t, tempo = 0.85) => naturalIdle(t, 2.7, tempo);
  const idleR = (t, tempo = 1.15) => naturalIdle(t, 4.3, tempo);

  // S01 — Fast Crash Zoom-In & Low-Angle Tilt onto Rival (Walks into place -> plants steadily while gesturing!)
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'crash zoom on Rival walking into place then planting cleanly while gesturing', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const bId = idleB(t, 1.4), aId = idleA(t, 0.8), rId = idleR(t, 1.0);
      const spR = speechAct(T.words, [0], t, isSpeaking(t, 'competitor'));
      const claimOn = smooth(clamp((t - Wd('Tonight', 0) + 0.1) / 0.4));

      boss.at(-2.1, 0, -4.4); asst.at(-1.3, 0, -4.2);
      // Rival walks forward for first 1.25s (knees bend while moving), then plants cleanly (straight planted legs!)
      const walkDone = clamp(lt / 1.25);
      const isWalking = walkDone < 0.98;
      rival.at(lerp(0.86, 0.64, eo(walkDone)), 0, lerp(-0.10, -0.42, eo(walkDone)));

      boss.set({
        mood: 'worried', breath: bId.breath, weight: -0.3,
        shoulderTilt: -4, headTurn: 0.35, torsoTwist: 0.2,
        armL: [34, 72], armR: [28, -88], handL: 'open', handR: 'fist',
        blink: naturalBlink(t, 1),
      });
      asst.set({
        mood: 'deadpan', breath: aId.breath, weight: 0.2,
        headTurn: 0.32, look: [0.65, 0], browL: 5,
        armL: [14, 12], armR: [16, 12], handL: 'open', handR: 'open',
        blink: naturalBlink(t, 2.4),
      });

      const pointP = smooth(clamp((lt - 0.35) / 0.4));
      rival.set({
        mood: 'angry', talk: spR.talk, mouthShape: spR.mouth,
        breath: rId.breath,
        legs: isWalking ? 'walk' : 'stand',
        phase: walkDone * Math.PI * 2.5,
        headTurn: lerp(-0.34, 0.22, claimOn) + rId.microTurn,
        headTilt: lerp(-2, -6, claimOn) + spR.nod,
        torsoTwist: lerp(-0.26, 0.20, claimOn),
        shoulderTilt: lerp(-6, 8, claimOn) + spR.beat * 4,
        browL: spR.brow, browR: spR.brow * 0.6,
        armL: [lerp(64, 118, claimOn) + spR.beat * 6, lerp(88, 18, claimOn)],
        holdL: PROPS.sword, wristL: spR.beat * 6,
        armR: [lerp(24, lerp(86, 36, claimOn), pointP) + spR.beat * 8, lerp(18, lerp(28, -96, claimOn), pointP)],
        handR: claimOn < 0.5 ? 'point' : 'fist',
        wristR: spR.beat * -10,
        look: [lerp(-0.6, 0.2, claimOn), lerp(0, -0.25, claimOn)],
        blink: naturalBlink(t, 4.1),
      });

      const cz = eo(clamp(k / 0.52)) * 0.88 + k * 0.12;
      shootCustom([lerp(-0.4, 0.58, cz), lerp(2.35, 0.72, cz), lerp(9.2, 2.75, cz)], [lerp(0.1, 0.65, cz), lerp(1.18, 1.32, cz), -0.4], {
        fov: lerp(52, 38, cz), roll: lerp(0, -0.04, cz), t,
      });
      blit();
      drawParticles(t, 'embers', 22);
      drawActionLines(t, clamp(1.1 - k * 1.05), '#FACC15');
    } });
    cue(st + 0.03, 'whoosh'); cue(Wd('crown', 0), 'slam'); }

  // S02 — Snappy Whip-Pan -> Smooth Tracking: Boss Steps Back 1 Step & Plants Cleanly While Panicking!
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'whip-pan onto Boss taking backward step then planting cleanly while Assistant draws wrench', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const bId = idleB(t, 2.2), aId = idleA(t, 0.85), rId = idleR(t, 1.0);
      const spB = speechAct(T.words, [1], t, isSpeaking(t, 'boss'));
      const bladeLook = smooth(clamp((t - Wd('blade', 1) + 0.1) / 0.35)) * (1 - smooth(clamp((t - Wd('right', 1) + 0.1) / 0.3)));

      const stepBack = clamp(lt / 1.05);
      boss.at(lerp(-1.20, -1.32, eo(stepBack)), 0, -0.40);
      asst.at(-0.54, 0, -0.45);
      rival.at(1.25, 0, -1.8);

      // Boss bends knees ONLY while stepping back (first 1.05s), then plants steadily with smooth purposeful gestures!
      boss.set({
        mood: 'panic', aura: 'fire', talk: spB.talk, mouthShape: spB.mouth,
        breath: bId.breath, weight: stepBack < 1 ? -0.3 : -0.45,
        legs: stepBack < 0.96 ? 'walk' : 'stand', phase: -stepBack * Math.PI * 2.0,
        torsoTwist: lerp(0.28, -0.22, bladeLook),
        headTurn: lerp(0.36, -0.35, bladeLook),
        headTilt: spB.nod - 3,
        shoulderTilt: -6 + spB.beat * 6,
        browL: spB.brow, browR: spB.brow,
        armL: [lerp(62, 88, bladeLook) + spB.beat * 10, lerp(78, 32, bladeLook)], handL: 'open', wristL: spB.beat * 12,
        armR: [lerp(82, 62, bladeLook) + spB.beat * 8, lerp(36, 86, bladeLook)],
        handR: bladeLook > 0.35 ? 'point' : 'open', wristR: spB.beat * -12,
        look: [lerp(0.85, -0.65, bladeLook), 0.05],
        blink: naturalBlink(t, 1.2),
      });

      // Assistant stands rock-steady (planted legs), calmly draws wrench from pocket!
      const pullTool = smooth(clamp((k - 0.50) / 0.38));
      asst.set({
        mood: 'deadpan', breath: aId.breath, weight: 0.25,
        lean: 3 * smooth(clamp(k / 0.4)),
        torsoTwist: lerp(-0.22, 0.16, pullTool),
        headTurn: lerp(-0.34, 0.28, pullTool),
        headTilt: -2 + aId.microNod,
        browL: 7, browR: -2,
        look: [lerp(-0.78, 0.62, pullTool), 0.05],
        armL: [16, 16], handL: 'calm',
        armR: [lerp(18, 56, pullTool), lerp(16, -92, Math.sin(pullTool * Math.PI)) + pullTool * 56],
        handR: pullTool > 0.6 ? 'grip' : 'open',
        blink: naturalBlink(t, 2.9),
      });

      rival.set({
        mood: 'smug', breath: rId.breath, weight: 0.3,
        headTurn: -0.25 + rId.microTurn,
        armL: [94, 48], holdL: PROPS.sword,
        armR: [20, 22], handR: 'fist', blink: naturalBlink(t, 4.4),
      });

      const whip = clamp(k / 0.22);
      const camX = k < 0.22 ? lerp(0.65, -0.92, quint(whip)) : -0.92;
      const tgtX = k < 0.22 ? lerp(0.65, -0.92, quint(whip)) : -0.92;
      shootCustom([camX, 1.48, lerp(3.85, 4.10, k)], [tgtX, 1.24, -0.42], {
        fov: 46, roll: k < 0.22 ? Math.sin(whip * Math.PI) * 0.08 : 0.015, t,
      });
      blit();
      drawParticles(t, 'embers', 24);
      drawEmotionFX(340, 440, 'panic', t);
      if (k < 0.26) drawWhipBlur(k / 0.24, 'left');
    } });
    cue(st, 'whoosh'); cue(Wd('blade', 1), 'thud'); }

  // S03 — Assistant Steadicam Drift: Stands Calmly -> Steps Into Ready Stance Only When Switching Focus!
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'Assistant stands steady calming Boss, takes one crisp step pointing at Rival boot', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const bId = idleB(t, 1.1), aId = idleA(t, 0.8), rId = idleR(t, 1.2);
      const spA = speechAct(T.words, [2], t, isSpeaking(t, 'assistant'));
      const watchOn = smooth(clamp((t - Wd('Watch', 2) + 0.15) / 0.45));
      const stepMove = clamp((t - Wd('Watch', 2) + 0.1) / 0.65);

      boss.at(-2.2, 0, -1.4);
      // Assistant shifts cleanly 0.12m rightward during stepMove (knees bend ONLY during that step!)
      asst.at(lerp(-0.54, -0.42, eo(stepMove)), 0, -0.35);
      rival.at(1.25, 0, -1.6);

      const deepInhale = Math.sin(clamp((t - st) / 1.4) * Math.PI);
      boss.set({
        mood: 'worried', sweat: true,
        breath: 0.2 + deepInhale * 0.8,
        shoulderTilt: -deepInhale * 5,
        headTurn: 0.35, headTilt: -deepInhale * 5,
        armL: [lerp(60, 22, clamp(k / 0.45)), 36], armR: [20, 22],
        handL: 'open', handR: 'open', look: [0.7, 0.05], blink: naturalBlink(t, 1.5),
      });

      const calmPat = Math.sin(clamp((t - st) / 1.35) * Math.PI * 2.0);
      asst.set({
        mood: watchOn > 0.7 ? 'sly' : 'deadpan', talk: spA.talk, mouthShape: spA.mouth,
        breath: 0.3 + deepInhale * 0.4 + aId.breath * 0.3,
        weight: lerp(-0.35, 0.25, watchOn),
        // Walks/steps ONLY during the 0.65s side step, then stands solidly planted!
        legs: stepMove > 0.02 && stepMove < 0.98 ? 'walk' : 'stand',
        phase: stepMove * Math.PI * 1.1,
        torsoTwist: lerp(-0.26, 0.30, watchOn),
        headTurn: lerp(-0.34, 0.38, watchOn),
        headTilt: lerp(2, -4, watchOn) + spA.nod,
        shoulderTilt: lerp(5, -7, watchOn) + spA.beat * 3.5,
        browL: 3 + spA.brow * 0.8, browR: (watchOn > 0.5 ? -3 : 2),
        look: [lerp(-0.75, 0.78, watchOn), lerp(0, 0.18, watchOn)],
        armL: [lerp(64 + calmPat * 14, 18, watchOn), lerp(52 + calmPat * 32, 22, watchOn)],
        handL: watchOn < 0.55 ? 'calm' : 'open',
        wristL: watchOn < 0.55 ? -18 + calmPat * 16 : 0,
        armR: [lerp(36, 74, watchOn) + spA.beat * 8, lerp(-84, 24, watchOn) + spA.beat * 18],
        holdR: watchOn > 0.35 ? PROPS.key : undefined,
        handR: watchOn > 0.35 ? 'grip' : 'point',
        wristR: spA.beat * 10,
        blink: naturalBlink(t, 2.1),
      });

      const tapCycle = Math.abs(Math.sin(t * 6.0));
      rival.set({
        mood: 'angry', breath: rId.breath, weight: 0.4,
        toeTapL: tapCycle * 22, footLiftL: tapCycle * 0.25,
        headTurn: -0.35, armL: [98, 42], holdL: PROPS.sword,
        armR: [22, 28], handR: 'fist', blink: naturalBlink(t, 4.7),
      });

      shootCustom([lerp(-0.85, -0.25, quint(k)), 1.46, lerp(2.85, 2.55, quint(k))], [-0.45, 1.24, -0.35], {
        fov: lerp(44, 40, quint(k)), roll: lerp(0.02, 0.14, quint(k)), drift: 0.85, t,
      });
      blit();
      drawParticles(t, 'dust', 22);
      if (k < 0.16) drawWhipBlur(lt / 0.15, 'right');
    } });
    cue(st, 'slide'); cue(Wd('three', 2), 'tock'); }

  // S04 — Duel Count & Charge: Legs/Arms Move Strictly With Exact Stomp -> Coil -> Lunge Actions!
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'word-synced stomp, deep coil & lunge action', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const bId = idleB(t, 2.0), aId = idleA(t, 0.9);
      const spR = speechAct(T.words, [3], t, isSpeaking(t, 'competitor'));

      const tOne = Wd('One', 3), tTwo = Wd('two', 3), tThree = Wd('three', 3);
      const pTwo = smooth(clamp((t - tTwo + 0.05) / 0.35));
      const pLunge = eo(clamp((t - tThree + 0.05) / 0.45));
      const stompLift = t < tTwo ? Math.sin(clamp((t - tOne) / 0.35) * Math.PI) : 0;

      boss.at(-2.2, 0, -2.0);
      asst.at(-0.54, 0, -0.4);
      rival.at(lerp(0.60, 0.22, pLunge), 0, -0.5);

      boss.set({
        mood: 'panic', sweat: true, breath: bId.breath,
        headTurn: 0.3, armL: [72, 78], armR: [68, 78], handL: 'open', handR: 'open',
      });

      const parryPrep = smooth(k);
      asst.set({
        mood: 'sly', breath: aId.breath,
        legs: parryPrep > 0.2 ? 'crouch' : 'stand', squash: parryPrep * -0.04,
        weight: lerp(0.2, -0.5, parryPrep),
        torsoTwist: lerp(0.15, -0.35, parryPrep),
        headTurn: 0.36, headTilt: -5, browL: 6, browR: -4,
        shoulderTilt: lerp(0, 12, parryPrep),
        armL: [lerp(24, 58, parryPrep), lerp(24, 88, parryPrep)], handL: 'open',
        armR: [lerp(62, 108, parryPrep), lerp(45, -108, parryPrep)], holdR: PROPS.key,
        look: [0.85, 0.05], blink: naturalBlink(t, 2.2),
      });

      const swingArm = pLunge > 0.05 ? lerp(138, 86, pLunge) : lerp(92, 138, pTwo);
      const swingElb = pLunge > 0.05 ? lerp(108, -14, pLunge) : lerp(78, 108, pTwo);
      rival.set({
        mood: 'rage', aura: 'fire', talk: spR.talk, mouthShape: spR.mouth,
        legs: pLunge > 0.2 ? 'lunge' : pTwo > 0.3 ? 'crouch' : 'stand',
        footLiftL: Math.max(0, stompLift) * 0.92,
        lean: lerp(-4, -14, pTwo) + pLunge * 26,
        torsoTwist: lerp(-0.1, 0.4, pTwo) - pLunge * 0.7,
        shoulderTilt: lerp(-6, -15, pTwo) + pLunge * 26,
        headTurn: -0.35, headTilt: pLunge * -6 + spR.nod,
        armL: [swingArm, swingElb], holdL: PROPS.sword, wristL: pLunge * -18,
        armR: [lerp(36, 68, pLunge), lerp(68, 98, pLunge)], handR: 'fist',
        look: [-0.85, 0], blink: naturalBlink(t, 4.9),
      });

      shootCustom([lerp(0.05, -0.10, quint(k)), 1.38, 3.95], [-0.04, 1.22, -0.45], {
        fov: 48, roll: lerp(0.05, -0.12, quint(k)), drift: 0.95, look: LOOK.climax, t,
      });
      blit();
      drawActionLines(t, 0.9, '#EF4444');
      drawEmotionFX(700, 480, 'angry', t);
    } });
    cue(st, 'whoosh'); cue(Wd('goodbye', 3), 'slam'); }

  // S05 — Climax Orbital Sweep: Unblocked Rival Face at 20.08s + Action-Based Parry -> Grounded Stance!
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'orbital sweep keeping knocked-out Rival head unobstructed at 20.08s', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const tClang = Wd('Clang', 4);
      const hitOn = t >= tClang;
      const hitT = clamp((t - tClang) / 1.15);
      const preT = clamp(lt / Math.max(0.08, tClang - st));

      const cx0 = 0.04, cz0 = -0.45;
      // Smooth 135° sweep keeps Rival cleanly to right of Assistant at 20.08s so his face NEVER hides behind Assistant!
      const angle = lerp(-Math.PI * 0.36, Math.PI * 0.36, quint(k));
      const rad = lerp(4.05, 3.85, Math.sin(k * Math.PI));
      const cx = cx0 + Math.sin(angle) * rad;
      const cz = cz0 + Math.cos(angle) * rad;
      const cy = 1.54 + Math.sin(k * Math.PI) * 0.30;

      boss.at(-2.1, 0, -2.4);
      asst.at(-0.50, 0, -0.40);
      const flyT = clamp((t - tClang) / 1.50);
      const arcY = hitOn ? (flyT < 0.78 ? Math.sin((flyT / 0.78) * Math.PI) * 0.75 : Math.abs(Math.sin(((flyT - 0.78) / 0.22) * Math.PI)) * 0.14) : 0;
      rival.at(hitOn ? lerp(0.28, 0.42, eo(hitT)) : 0.28, arcY, hitOn ? lerp(-0.52, -0.34, eo(hitT)) : -0.52);

      const bossShock = clamp((t - tClang - 0.15) / 0.45);
      boss.set({
        mood: 'shock', breath: 0.8,
        armL: [lerp(56, 138, bossShock), lerp(95, 24, bossShock)],
        armR: [lerp(56, 138, bossShock), lerp(95, 24, bossShock)],
        handL: 'open', handR: 'open', headTilt: lerp(6, -8, bossShock),
      });

      const settle = smooth(clamp((t - tClang - 1.3) / 0.7));
      asst.set({
        mood: hitOn ? 'proud' : 'sly',
        legs: settle > 0.45 ? 'stand' : 'crouch',
        weight: hitOn ? lerp(-0.35, 0.2, settle) : lerp(-0.4, 0.4, preT),
        torsoTwist: hitOn ? lerp(0.42, 0.05, settle) : lerp(-0.3, 0.45, preT),
        shoulderTilt: hitOn ? lerp(-14, 2, settle) : lerp(12, -14, preT),
        lean: hitOn ? lerp(10, 0, settle) : lerp(-6, 10, preT),
        headTurn: hitOn ? lerp(0.25, 0.08, settle) : 0.35,
        armR: hitOn
          ? [lerp(148, 38, settle), lerp(-18, 72, settle)]
          : [lerp(108, 148, eo(preT)), lerp(-108, -14, preT)],
        holdR: PROPS.key, wristR: hitOn ? Math.sin(t * 10) * (1 - settle) * 18 : 0,
        armL: [hitOn ? lerp(72, 18, settle) : 52, hitOn ? lerp(62, 18, settle) : 85], handL: 'open',
      });

      // Rival arcs cleanly & lands slumped RIGHTWARD (fallen -> +46° leans away from Assistant with clear visible head!)
      const landed = hitOn && flyT > 0.82;
      const limbFlail = hitOn && !landed ? Math.sin(t * 18) * 28 : 0;
      rival.set({
        mood: hitOn ? 'ko' : 'rage',
        legs: hitOn ? (landed ? 'fallen' : 'jump') : 'lunge',
        footLiftL: hitOn && !landed ? Math.max(0, Math.sin(t * 16)) * 0.85 : 0,
        footLiftR: hitOn && !landed ? Math.max(0, -Math.sin(t * 16)) * 0.85 : 0,
        lean: hitOn ? (landed ? 2 : lerp(12, 48, eo(flyT / 0.82))) : 14,
        headTilt: hitOn ? 10 : 0,
        armL: hitOn ? (landed ? [42, 48] : [115 + limbFlail, 52]) : [138, -10],
        holdL: landed ? undefined : PROPS.sword, handL: 'open',
        armR: hitOn ? (landed ? [36, 56] : [110 - limbFlail, 58]) : [48, 82],
        handR: 'open',
      });

      const hitSec = Math.max(0, t - tClang);
      const impact = hitOn && hitSec < 0.35 ? Math.exp(-hitSec * 12) * Math.sin(hitSec * 28) * 0.035 : 0;
      shootCustom([cx, cy, cz], [0.06, 1.16, -0.45], {
        fov: 52, roll: Math.sin(k * Math.PI) * 0.04, impact, look: LOOK.climax, t,
      });
      blit();
      drawActionLines(t, 1.0, '#FACC15');
      if (hitOn && hitT < 0.95) {
        drawSlashArc(280, 980, 840, 520, clamp(hitT * 2.0), '#38BDF8');
        drawHitBurst(540, 660, clamp(hitT), 'CLANG!', '#FACC15');
      }
    } });
    cue(Wd('Clang', 4), 'slam'); cue(Wd('Clang', 4) + 0.12, 'ding'); }

  // S06 — Smooth Dive-In Through Archway: Boss Walks In Cleanly Then Plants Firmly While Bragging!
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'forward dive-in through archway onto Boss walking into place then planting firmly', draw(lt, d, t, blit) {
      ARCH.visible = true;
      const k = clamp(lt / d);
      const bId = idleB(t, 1.1), aId = idleA(t, 0.8);
      const spB = speechAct(T.words, [5], t, isSpeaking(t, 'boss'));
      const taughtOn = smooth(clamp((t - Wd('taught', 5) + 0.1) / 0.3));

      const diveZ = lerp(8.4, 3.15, quint(k));
      const diveY = lerp(2.10, 1.50, quint(k));
      const strutStep = clamp(k / 0.45);
      boss.at(-0.48, 0, lerp(-0.95, -0.52, quint(strutStep)));
      asst.at(0.18, 0, -0.52);
      rival.at(0.75, 0, -1.45);

      boss.set({
        mood: 'laugh', talk: spB.talk, mouthShape: spB.mouth,
        breath: bId.breath, chestPush: 0.85,
        legs: strutStep < 0.95 ? 'walk' : 'stand', phase: strutStep * Math.PI * 2.2,
        weight: 0.15,
        torsoTwist: lerp(0.05, 0.25, taughtOn),
        shoulderTilt: spB.beat * 6,
        headTurn: lerp(-0.08, 0.28, taughtOn), headTilt: -4 + spB.nod,
        armL: [lerp(122, 62, taughtOn) + spB.beat * 8, lerp(68, -108, taughtOn)],
        armR: [lerp(124, 92, taughtOn) - spB.beat * 8, lerp(72, 42, taughtOn)],
        handL: taughtOn > 0.5 ? 'point' : 'fist', handR: taughtOn > 0.5 ? 'open' : 'fist',
        look: [lerp(0, 0.65, taughtOn), 0],
        blink: naturalBlink(t, 1.8),
      });

      asst.set({
        mood: 'proud', breath: aId.breath, weight: -0.25,
        legs: 'stand',
        torsoTwist: -0.18, headTurn: -0.42, headTilt: -3 + aId.microNod,
        browL: 7, browR: -3, shoulderTilt: 3,
        look: [-0.85, 0],
        armL: [16, 18], handL: 'open',
        armR: [44, 78], holdR: PROPS.key,
        blink: naturalBlink(t, 2.0),
      });

      rival.set({
        mood: 'ko', extra: ['mustache', 'bruise'], legs: 'fallen',
        armL: [40, 48], armR: [36, 52], handL: 'open', handR: 'open',
        headTilt: 10,
      });

      shootCustom([0.0, diveY, diveZ], [0.06, 1.24, -0.75], {
        fov: lerp(50, 46, quint(k)), roll: 0, t,
      });
      blit();
      drawParticles(t, 'dust', 30);
    } });
    cue(st, 'whoosh'); cue(Wd('brute', 5), 'pop'); }

  // S07 — Slow Crane Pullback: Steady Planted Legs, Calm Shrug & Chin-Rest Finish!
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'slow crane pullback with steady stance, crisp shrug & chin ponder', draw(lt, d, t, blit) {
      ARCH.visible = false;
      const k = clamp(lt / d);
      const bId = idleB(t, 0.9), aId = idleA(t, 0.8);
      const spA = speechAct(T.words, [6], t, isSpeaking(t, 'assistant'));
      const lookCam = smooth(clamp((t - Wd('Pure', 6) + 0.1) / 0.4));

      boss.at(-0.48, 0, -0.52);
      asst.at(0.18, 0, -0.52);
      rival.at(0.75, 0, -1.45);

      boss.set({
        mood: 'happy', breath: bId.breath, weight: 0.2, legs: 'stand',
        torsoTwist: 0.22, headTurn: 0.28, headTilt: Math.sin(t * 4.5) * 4,
        armL: [18, 22], handL: 'open',
        armR: [42, -148], handR: 'fist',
        look: [0.65, 0], blink: naturalBlink(t, 1.3),
      });

      const shrug = smooth(clamp((t - st) / 0.85)) * (1 - smooth(clamp((t - st - 1.45) / 0.7)) * 0.45);
      asst.set({
        mood: lookCam > 0.5 ? 'sly' : 'deadpan', talk: spA.talk, mouthShape: spA.mouth,
        breath: aId.breath, weight: 0.15, legs: 'stand',
        torsoTwist: lerp(-0.22, 0.06, lookCam),
        headTurn: lerp(-0.32, 0.06, lookCam),
        headTilt: 4 * shrug + spA.nod,
        shoulderTilt: -6 * shrug + spA.beat * 4,
        browL: 6 + spA.brow, browR: 2,
        look: [lerp(-0.65, 0.0, lookCam), 0],
        armL: [lerp(24, 72, shrug) + spA.beat * 8, lerp(28, 62, shrug)],
        handL: 'open', wristL: spA.beat * 12,
        armR: [44 + shrug * 16, 82 - shrug * 18], holdR: PROPS.key,
        blink: naturalBlink(t, 2.5),
      });

      const groan = Math.sin(clamp(k / 0.65) * Math.PI);
      rival.set({
        mood: 'ko', extra: ['mustache', 'bruise'], legs: 'fallen',
        armL: [40 + groan * 36, 48 + groan * 42], armR: [36, 52], handL: 'open',
        headTilt: 10,
      });

      const rig = CAM.craneOut([0.0, 1.50, 3.15], [0.55, 5.2, 5.1], [0.06, 1.24, -0.75], [0.0, 1.45, -4.2], k, lerp(46, 54, k));
      if (cam.fov !== rig.fov) { cam.fov = rig.fov; cam.updateProjectionMatrix(); }
      cam.position.copy(rig.pos); cam.lookAt(rig.at);
      [boss, asst, rival].forEach((p) => p.face(cam));
      WORLD.update(t, cam);
      E.render(WORLD.scene, cam, { ...LOOK.sunset, fov: rig.fov, focus: cam.position.distanceTo(rig.at), t });
      blit();
      drawParticles(t, 'embers', 28);
    } });
    cue(st, 'whoosh'); cue(Wd('physics', 6), 'ding'); }

  return { shots: S, cues: CUES };
}
