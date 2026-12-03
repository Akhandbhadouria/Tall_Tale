// STANISLAV PETROV (1983): Tall Tale 3D YouTube Short (9:16, ~46s, 15 expressive shots).
// Flat 2D cartoon Toon people with dramatic emotional expressions inside saturated 3D worlds.
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd, T } from './core/timing.js';
import { camera } from './core/engine.js';
import * as WD from './core/world.js';
import * as PR from './core/props.js';
import { Toon, PROPS } from './core/toon.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, k) => a.clone().lerp(b, k);
const talk = (t, on = 1) => (on ? 0.25 + 0.75 * Math.abs(Math.sin(t * 13)) * (0.6 + 0.4 * Math.sin(t * 5.3)) : 0);
const blink = (t, off = 0) => (((t + off) % 3.2) < 0.12 ? 1 : 0);

const LOOK = {
  petrov: { body: '#4D6B4A', pattern: 'vest', patCol: '#324A30', hat: 'mailcap', hatCol: '#384F36', neck: 'tie', neckCol: '#D8343F', extra: ['mustache'] },
  general: { body: '#4A4560', hat: 'tophat', hatCol: '#242030', neck: 'bowtie', neckCol: '#D8343F', pattern: 'vest', patCol: '#242030', extra: ['monocle', 'mustache'] },
  tech: { body: '#4FB3A9', hat: 'visor', hatCol: '#2F8F5B', neck: 'collar', pattern: 'vest', patCol: '#2B5E73', extra: ['glasses', 'pencil'] },
};
const person = (k, opts) => new Toon({ ...LOOK[k], extra: [...(LOOK[k].extra || [])] }, opts);

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(38);
  const LOOKS = {
    street: { bloom: 0.2, aperture: 0.0012, maxblur: 0.007, fov: 40 },
    bunker: { bloom: 0.35, aperture: 0.001, maxblur: 0.007, fov: 40 },
    field: { bloom: 0.28, aperture: 0.001, maxblur: 0.007, fov: 42 },
  };
  const shoot = (scene, people, from, to, at, at2, k, look, focus) => {
    if (cam.fov !== (look.fov || 38)) { cam.fov = look.fov || 38; cam.updateProjectionMatrix(); }
    cam.position.copy(mix(from, to, k));
    cam.lookAt(at2 ? mix(at, at2, k) : at);
    people.forEach((p) => p.face(cam));
    E.render(scene, cam, { ...look, focus: focus ?? cam.position.distanceTo(at2 ? mix(at, at2, k) : at) });
  };
  const view = (scene, from, look, people = []) => {
    const c = new THREE.PerspectiveCamera(42, 4 / 3, 0.1, 800); c.position.copy(from); c.lookAt(look);
    people.forEach((p) => p.face(c)); const t = WD.snapshot(E, scene, c); t.wrapS = THREE.RepeatWrapping; return t;
  };

  // ── 1. Dramatic Cold War Dusk Moscow Street (Line 3) ──
  const ST = WD.mainStreet(E, {
    dusk: true, cars: true, people: true,
    shops: [['MOSCOW COMMAND', '#3B4A5E', 'brick', '#B5372E'], ['RADIO LAB', '#4F6D6A', 'wood', null],
            ['ARCHIVE', '#7A3E36', 'brick', '#E2B33C'], ['BUNKERS', '#3A455A', 'brick', null]],
  });
  ST.sun.key.target.position.set(0, 0, -6.5);
  const stPetrov = person('petrov'), stGen = person('general');
  ST.scene.add(stPetrov.group, stGen.group);
  stPetrov.at(-0.6, 0, -6.5); stGen.at(0.65, 0, -6.8);
  const stPeople = [...ST.people, stPetrov, stGen];

  // Dark midnight sky texture for bunker window (deep underground / blast wall feel)
  const bunkerSky = WD.canvasTex('bnkSky', 256, 256, (g) => {
    g.fillStyle = '#0D1422'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#1D2940'; g.fillRect(0, 180, 256, 76);
    for (let i = 0; i < 18; i++) { g.fillStyle = '#F2E6CF'; g.fillRect((i * 47) % 240, (i * 31) % 160, 3, 3); }
  });

  // ── 2. 3D Serpukhov-15 Underground Bunker Command Interior ──
  const BK = WD.interior(E, {
    w: 7.4, depth: 6.4, h: 4.1, wall: '#283B4A', motif: '#344C5E', ceiling: '#1A242E', floor: '#6A4C3B',
    signText: 'SERPUKHOV-15', counterOn: false, litter: false, view: bunkerSky, picture: false,
  });
  // Concrete blast door & DEFCON board on back wall so it reads 100% as a secret military bunker
  const wallBoard = PR.poster(['SERPUKHOV-15', 'EARLY WARNING', 'OKO NETWORK', 'MOSCOW USSR'], { w: 1.5, h: 1.8 });
  wallBoard.position.set(-2.35, 2.15, -6.22); BK.scene.add(wallBoard);
  const desk = PR.desk(3.2); desk.position.set(0, 0, -3.2); BK.scene.add(desk);

  const crtCv = document.createElement('canvas'); crtCv.width = 512; crtCv.height = 320;
  const crtCtx = crtCv.getContext('2d');
  const crtTex = new THREE.CanvasTexture(crtCv); crtTex.colorSpace = THREE.SRGBColorSpace;
  const monGroup = new THREE.Group(); monGroup.position.set(0.65, 1.32, -3.25); monGroup.rotation.y = -0.22; BK.scene.add(monGroup);
  monGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.78, 0.5), new THREE.MeshStandardMaterial({ color: '#1F2633', roughness: 0.6 })));
  const scrMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.64), new THREE.MeshBasicMaterial({ map: crtTex, toneMapped: false }));
  scrMesh.position.z = 0.26; monGroup.add(scrMesh);

  const btnPed = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.36), new THREE.MeshStandardMaterial({ color: '#2B3140', roughness: 0.5 }));
  btnPed.position.set(-0.75, 0.94, -3.05); btnPed.castShadow = true; BK.scene.add(btnPed);
  const redBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.08, 20), new THREE.MeshStandardMaterial({ color: '#E23A32', emissive: '#FF2A22', emissiveIntensity: 1.2, roughness: 0.3 }));
  redBtn.position.set(-0.75, 1.04, -3.05); BK.scene.add(redBtn);
  const phoneBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), new THREE.MeshStandardMaterial({ color: '#C82A24', roughness: 0.35 }));
  phoneBox.position.set(-1.18, 0.94, -3.05); BK.scene.add(phoneBox);

  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.18, 18), new THREE.MeshStandardMaterial({ color: '#F4EFE4', roughness: 0.4 }));
  mug.position.set(-0.18, 0.96, -2.92); mug.castShadow = true; BK.scene.add(mug);
  const steam = [];
  for (let i = 0; i < 6; i++) {
    const sm = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55, depthWrite: false });
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.055 + i * 0.008, 10, 8), sm);
    BK.scene.add(sp); steam.push({ mesh: sp, mat: sm, phase: i / 6 });
  }
  const sirenCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 16), new THREE.MeshBasicMaterial({ color: '#FF2B24' }));
  sirenCap.position.set(0, 3.85, -2.8); BK.scene.add(sirenCap);
  const redPulse = new THREE.PointLight('#FF2424', 0, 14, 1.3);
  redPulse.position.set(0, 3.3, -2.6); BK.scene.add(redPulse);

  const bkPetrov = person('petrov'), bkGen = person('general');
  BK.scene.add(bkPetrov.group, bkGen.group);
  bkGen.group.visible = false;
  const bkPeople = [bkPetrov, bkGen];

  const updateBunker = (t, alarm = 0, missiles = 0, radarZero = false) => {
    for (const s of steam) {
      const u = (t * 0.55 + s.phase) % 1;
      s.mesh.position.set(-0.18 + Math.sin(u * 8 + s.phase * 6) * 0.05, 1.08 + u * 0.45, -2.92);
      const sc = 0.7 + u * 1.2; s.mesh.scale.setScalar(sc);
      s.mat.opacity = Math.sin(u * Math.PI) * 0.5;
    }
    const p = 0.5 + 0.5 * Math.sin(t * 8.5);
    redPulse.intensity = alarm * (12 + 22 * p);
    sirenCap.material.color.set(alarm > 0.3 ? (p > 0.5 ? '#FF3A30' : '#7A1210') : '#5A1B18');

    crtCtx.fillStyle = missiles > 0 ? '#240B0D' : '#0B2118';
    crtCtx.fillRect(0, 0, 512, 320);
    crtCtx.strokeStyle = missiles > 0 ? 'rgba(255,68,58,0.45)' : 'rgba(100,220,130,0.4)';
    crtCtx.lineWidth = 4;
    crtCtx.beginPath(); crtCtx.arc(145, 160, 105, 0, 7); crtCtx.stroke();
    crtCtx.beginPath(); crtCtx.arc(145, 160, 55, 0, 7); crtCtx.stroke();
    const ang = t * 2.4;
    crtCtx.strokeStyle = missiles > 0 ? '#FF4036' : '#5EFF9A'; crtCtx.lineWidth = 6;
    crtCtx.beginPath(); crtCtx.moveTo(145, 160); crtCtx.lineTo(145 + Math.cos(ang) * 105, 160 + Math.sin(ang) * 105); crtCtx.stroke();
    for (let i = 0; i < missiles; i++) {
      crtCtx.fillStyle = '#FF4036';
      crtCtx.beginPath(); crtCtx.arc(145 + Math.cos(i * 1.15) * 65, 160 + Math.sin(i * 1.15) * 65, 11, 0, 7); crtCtx.fill();
    }
    crtCtx.font = '900 42px Inter'; crtCtx.textAlign = 'left'; crtCtx.textBaseline = 'middle';
    crtCtx.fillStyle = missiles > 0 ? '#FF4036' : '#5EFF9A';
    crtCtx.fillText(missiles > 0 ? `ALERT: ${missiles}` : radarZero ? '0 BLIPS' : 'OKO OK', 270, 125);
    crtCtx.font = '900 26px Inter'; crtCtx.fillStyle = '#FFFFFF';
    crtCtx.fillText(missiles > 0 ? 'INBOUND!' : radarZero ? 'SKY CLEAR' : 'NOMINAL', 270, 185);
    crtTex.needsUpdate = true;
  };

  // ── 3. 3D Ground Radar Station Interior ──
  const RD = WD.interior(E, { w: 7.4, depth: 6.2, h: 3.9, wall: '#24584C', motif: '#2E6E5F', ceiling: '#1E2D2A', floor: '#8A5A36', signText: 'GROUND RADAR', counterOn: false, litter: false, view: bunkerSky });
  const rdDesk = PR.desk(2.4); rdDesk.position.set(0.2, 0, -3.3); RD.scene.add(rdDesk);
  const rdTech = person('tech'), rdPetrov = person('petrov');
  RD.scene.add(rdTech.group, rdPetrov.group);
  rdTech.at(0.32, 0, -3.7); rdPetrov.at(-0.32, 0, -2.45);

  // ── 4. 3D Montana Sunset Meadow + Glowing High-Altitude Clouds + Orbiting Oko Satellite ──
  const MT = WD.meadow(E, { sunset: true });
  MT.sun.key.target.position.set(0, 0, -5);
  const oSat = new THREE.Group(); oSat.position.set(0, 4.3, -7.2); MT.scene.add(oSat);
  oSat.add(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), new THREE.MeshStandardMaterial({ color: '#D0D6E2', roughness: 0.35, metalness: 0.6 })));
  oSat.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.65), new THREE.MeshStandardMaterial({ color: '#2F64B8', roughness: 0.35 })));
  const beamGeo = new THREE.ConeGeometry(2.2, 3.6, 24, 1, true); beamGeo.translate(0, -1.8, 0);
  const satBeam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#FF5448', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  satBeam.position.set(0, -0.3, 0); oSat.add(satBeam);
  const cloudPuff = new THREE.Group(); cloudPuff.position.set(0, 1.35, -7.2); MT.scene.add(cloudPuff);
  const clM = new THREE.MeshStandardMaterial({ color: '#FFF2CC', emissive: '#FFB35C', emissiveIntensity: 0.55, roughness: 0.8 });
  for (const [cx, cy, cz, r] of [[-0.9, 0, 0, 0.75], [0, 0.2, 0.2, 0.95], [0.95, -0.05, 0, 0.8]]) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), clM); c.scale.set(1.25, 0.65, 0.9); c.position.set(cx, cy, cz); cloudPuff.add(c);
  }
  const mtPetrov = person('petrov'); MT.scene.add(mtPetrov.group);

  // ── SHOTS (15 lines -> dramatic framing + crystal clear 2D acting!) ──
  // 0: "In 1983, one man in a secret bunker stopped World War Three."
  { const st = cut(0), wb = Wd('bunker', 0);
    add({ id: 'S01', at: st, note: 'hook: dramatic bunker push-in, Petrov looking heroic over coffee', draw(lt, d, t, blit) {
      updateBunker(t, 0.25, 0); bkGen.group.visible = false;
      bkPetrov.at(-0.2, 0, -2.35);
      bkPetrov.set({ mood: t > wb ? 'proud' : 'neutral', talk: talk(t, 0), blink: blink(t), holdL: PROPS.cup, armL: [50, -35], armR: [25, 10], look: [0, 0] });
      shoot(BK.scene, [bkPetrov], V3(1.1, 1.65, 1.1), V3(0.35, 1.48, -0.15), V3(0.0, 1.2, -2.5), null, eio(lt / d), LOOKS.bunker);
      blit();
      if (t > wb - 0.1) {
        const sc = eob(clamp((t - wb + 0.1) / 0.25));
        ctx.save(); ctx.translate(540, 290); ctx.scale(sc, sc);
        ctx.fillStyle = '#181C26'; ctx.beginPath(); ctx.roundRect(-210, -56, 420, 112, 56); ctx.fill();
        ctx.fillStyle = '#F2B23E'; ctx.font = '900 66px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1983 BUNKER', 0, 3);
        ctx.restore();
      }
    } });
    cue(st, 'whoosh'); cue(wb, 'pop'); }

  // 1: "By literally doing nothing."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'Petrov sips coffee, smug & relaxed', draw(lt, d, t, blit) {
      updateBunker(t, 0.1, 0); bkGen.group.visible = false;
      bkPetrov.at(-0.2, 0, -2.35);
      bkPetrov.set({ mood: 'smug', blink: blink(t), holdL: PROPS.cup, armL: [95, -55], armR: [15, 25], lean: -0.05 });
      shoot(BK.scene, [bkPetrov], V3(-0.6, 1.5, -0.1), V3(-0.2, 1.48, -0.65), V3(-0.2, 1.32, -2.35), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'boing', { gain: 0.45 }); }

  // 2: "Meet Stanislav Petrov, sitting alone at midnight with his coffee."
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'Petrov centered behind glowing bunker desk, tired midnight shift sipping coffee', draw(lt, d, t, blit) {
      updateBunker(t, 0.2, 0); bkGen.group.visible = false;
      bkPetrov.at(-0.25, 0, -2.45);
      bkPetrov.set({ mood: 'tired', blink: blink(t, 0.6), legs: 'sit', holdL: PROPS.cup, armL: [70, -40], armR: [35, 10], bob: Math.sin(t * 2) * 0.01 });
      shoot(BK.scene, [bkPetrov], V3(1.25, 1.65, 0.8), V3(0.45, 1.48, -0.1), V3(-0.1, 1.15, -2.6), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'whoosh'); }

  // 3: "Outside, the Cold War was freezing cold."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'dramatic 3D Moscow dusk street, Petrov & General centered', draw(lt, d, t, blit) {
      const k = eio(lt / d);
      stPetrov.set({ mood: 'worried', armL: [50, -60], armR: [50, 60], blink: blink(t) });
      stGen.set({ mood: 'angry', armL: [40, -50], armR: [90, 20], talk: talk(t) });
      shoot(ST.scene, stPeople, V3(0.6, 1.7, -1.6), V3(-0.25, 1.6, -2.6), V3(0, 1.15, -6.6), null, k, LOOKS.street);
      blit();
    } });
    cue(st, 'whoosh'); }

  // 4: "Inside Soviet bunker Serpukhov fifteen, sirens suddenly screamed."
  { const st = cut(4), ws = Wd('sirens', 4);
    add({ id: 'S05', at: st, note: 'red emergency beacon erupts inside bunker, Petrov jumps in shock', draw(lt, d, t, blit) {
      const isAl = t > ws - 0.15;
      updateBunker(t, isAl ? 1.0 : 0.2, isAl ? 1 : 0); bkGen.group.visible = false;
      bkPetrov.at(-0.25, 0, -2.35);
      bkPetrov.set({ mood: isAl ? 'shock' : 'tired', armL: isAl ? [140, -20] : [60, -30], armR: isAl ? [140, 20] : [20, 10], sweat: isAl, legs: isAl ? 'jump' : 'stand', phase: t * 14, holdL: isAl ? null : PROPS.cup });
      shoot(BK.scene, [bkPetrov], V3(-0.7, 1.55, 0.35), V3(0.15, 1.55, -0.2), V3(-0.1, 1.25, -2.5), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'whoosh'); cue(ws - 0.1, 'alarm', { dur: 1.4, gain: 0.7 }); }

  // 5: "The brand-new satellite yelled: one American missile launched!"
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'pan onto glowing CRT radar flashing 1 missile launch', draw(lt, d, t, blit) {
      updateBunker(t, 1.0, 1); bkGen.group.visible = false;
      bkPetrov.at(-0.4, 0, -2.3);
      bkPetrov.set({ mood: 'shock', sweat: true, look: [0.8, 0.2], armR: [90, -20], armL: [40, 20] });
      shoot(BK.scene, [bkPetrov], V3(-0.2, 1.55, -0.35), V3(0.5, 1.48, -1.0), V3(0.35, 1.32, -3.1), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'pop'); }

  // 6: "Then two. Three. Four. Five incoming warheads!"
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'missiles tick up 2..5, Petrov dizzy & sweating', draw(lt, d, t, blit) {
      const m = clamp(Math.floor(2 + (lt / Math.max(0.2, d * 0.7)) * 3.5), 2, 5);
      updateBunker(t, 1.0, m); bkGen.group.visible = false;
      bkPetrov.at(-0.4, 0, -2.3);
      bkPetrov.set({ mood: m >= 5 ? 'dizzy' : 'shock', sweat: true, armL: [120, 30], armR: [120, -30], blink: blink(t) });
      shoot(BK.scene, [bkPetrov], V3(0.16, 1.58, 2.35), V3(0.14, 1.52, 1.85), V3(0.16, 1.25, -2.65), null, eio(lt / d), LOOKS.bunker);
      blit();
      ctx.save(); ctx.translate(540, 310);
      ctx.fillStyle = '#E2574C'; ctx.beginPath(); ctx.roundRect(-240, -56, 480, 112, 56); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = '900 58px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(`${m} MISSILES!`, 0, 4);
      ctx.restore();
    } });
    cue(st + 0.3, 'thud'); cue(st + 1.4, 'thud'); }

  // 7: "The rulebook screamed: hit the red button back!"
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'angry General slams rulebook waving at giant red button', draw(lt, d, t, blit) {
      updateBunker(t, 0.9, 5); bkGen.group.visible = true;
      bkGen.at(0.45, 0, -2.25); bkPetrov.at(-0.55, 0, -2.35);
      bkGen.set({ mood: 'angry', talk: talk(t), armL: [110, -20], holdL: PROPS.book('RULES', 0), v: 'rl', armR: [80, 30], lean: -0.06 });
      bkPetrov.set({ mood: 'worried', sweat: true, look: [0.8, 0], armL: [30, 10], armR: [40, -20] });
      shoot(BK.scene, bkPeople, V3(-0.15, 1.65, 1.15), V3(-0.1, 1.52, 0.45), V3(-0.1, 1.15, -2.4), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'whoosh'); cue(Wd('button', 7), 'ding', { gain: 0.7 }); }

  // 8: "Petrov froze, sweating beside the hotline phone."
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'tight reaction shot on Petrov sweating beside red hotline phone', draw(lt, d, t, blit) {
      updateBunker(t, 0.75, 5); bkGen.group.visible = false;
      bkPetrov.at(-0.95, 0, -2.35);
      bkPetrov.set({ mood: 'worried', sweat: true, blink: blink(t), armL: [20, 10], armR: [75, 25], look: [-0.4, 0.2] });
      shoot(BK.scene, [bkPetrov], V3(-1.15, 1.52, -0.2), V3(-0.95, 1.45, -0.7), V3(-0.95, 1.25, -2.5), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'whoosh'); }

  // 9 & 10: "See, he thought: why only five missiles? A real attack fires hundreds."
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'Petrov switches sly/smug with 5 vs 500 logic bubble', draw(lt, d, t, blit) {
      updateBunker(t, 0.45, 5); bkGen.group.visible = false;
      bkPetrov.at(-0.35, 0, -2.35);
      const sly = t > L(10);
      bkPetrov.set({ mood: sly ? 'smug' : 'sly', blink: blink(t), armR: [110, 35], armL: [25, 10], lean: 0.04 });
      shoot(BK.scene, [bkPetrov], V3(-0.7, 1.55, 0.25), V3(0.0, 1.5, -0.35), V3(-0.2, 1.25, -2.4), null, eio(lt / d), LOOKS.bunker);
      blit();
      const pop = eob(clamp(lt / 0.35));
      ctx.save(); ctx.translate(540, 330); ctx.scale(pop, pop);
      ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#1F1C33'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.roundRect(-310, -80, 620, 160, 44); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#E2574C'; ctx.font = '900 54px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(sly ? 'REAL WAR = 500+' : 'ONLY 5?!', 0, 2);
      ctx.restore();
    } });
    cue(st, 'pop'); cue(L(10), 'ding', { gain: 0.6 }); }

  // 11: "And ground radar showed zero blips."
  { const st = cut(11);
    add({ id: 'S11', at: st, note: 'ground radar room: tech shrugs smugly holding 0 BLIPS report beside Petrov', draw(lt, d, t, blit) {
      rdTech.at(0.32, 0, -3.7); rdPetrov.at(-0.32, 0, -2.45);
      rdTech.set({ mood: 'smug', holdR: PROPS.paper('0 BLIPS'), v: 'zb', armR: [80, 20], armL: [30, 10], blink: blink(t) });
      rdPetrov.set({ mood: 'smug', armR: [100, -20], look: [0.9, 0] });
      shoot(RD.scene, [rdTech, rdPetrov], V3(-0.25, 1.62, 1.85), V3(0.18, 1.55, 1.25), V3(0.02, 1.22, -2.95), null, eio(lt / d), LOOKS.bunker);
      blit();
    } });
    cue(st, 'whoosh'); cue(Wd('zero', 11), 'pop'); }

  // 12: "So he logged it a false alarm."
  { const st = cut(12), wf = Wd('false', 12);
    add({ id: 'S12', at: st, note: 'Petrov stamps FALSE ALARM cleanly with huge grin', draw(lt, d, t, blit) {
      updateBunker(t, 0.0, 0, true); bkGen.group.visible = false;
      bkPetrov.at(-0.2, 0, -2.35);
      bkPetrov.set({ mood: t > wf ? 'happy' : 'smug', armR: [120, -40], holdR: PROPS.rubberStamp, v: 'fa', armL: [25, 10] });
      shoot(BK.scene, [bkPetrov], V3(0.4, 1.55, 0.1), V3(-0.2, 1.5, -0.35), V3(-0.15, 1.25, -2.4), null, eio(lt / d), LOOKS.bunker);
      blit();
      const sp = clamp((t - wf) / 0.22);
      if (sp > 0) {
        ctx.save(); ctx.translate(540, 420); ctx.rotate(-0.14); const s = lerp(2.4, 1.05, eo(sp)); ctx.scale(s, s);
        ctx.strokeStyle = '#3E9A54'; ctx.lineWidth = 14; ctx.beginPath(); ctx.roundRect(-290, -80, 580, 160, 20); ctx.stroke();
        ctx.fillStyle = '#3E9A54'; ctx.font = '900 76px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FALSE ALARM', 0, 4);
        ctx.restore();
      }
    } });
    cue(wf, 'stamp', { gain: 0.9 }); }

  // 13: "Turns out sunlight bouncing off clouds fooled the satellite."
  { const st = cut(13);
    add({ id: 'S13', at: st, note: 'dramatic 3D sunset clouds over Montana valley fooled orbiting Oko satellite', draw(lt, d, t, blit) {
      oSat.position.y = 4.3 + Math.sin(t * 2) * 0.12;
      mtPetrov.at(-0.45, 0, -3.4); mtPetrov.set({ mood: 'happy', armR: [130, 15], look: [0.3, -0.6], blink: blink(t) });
      shoot(MT.scene, [mtPetrov], V3(0.2, 1.85, 2.2), V3(0.0, 1.95, 1.0), V3(-0.1, 1.85, -6.8), null, eio(lt / d), LOOKS.field);
      blit();
    } });
    cue(st, 'whoosh'); cue(Wd('clouds', 13), 'ding', { gain: 0.65 }); }

  // 14: Payoff punchline — "He broke every rule, kept his coffee warm, and saved the world."
  { const st = cut(14);
    add({ id: 'S14', at: st, note: 'sunny sunset payoff: laughing Petrov holding coffee cup waving joyfully', draw(lt, d, t, blit) {
      mtPetrov.at(0, 0, -3.2);
      const laugh = t > Wd('saved', 14) - 0.1;
      mtPetrov.set({ mood: laugh ? 'laugh' : 'happy', armL: [85, -45], holdL: PROPS.cup, armR: [135 + Math.sin(t * 9) * 18, 10], bob: Math.abs(Math.sin(t * 6)) * 0.04, talk: talk(t) });
      shoot(MT.scene, [mtPetrov], V3(-0.35, 1.65, 0.65), V3(0.35, 1.5, 0.0), V3(0, 1.15, -3.2), null, eio(lt / d), LOOKS.field);
      blit();
    } });
    cue(st, 'whoosh'); cue(Wd('saved', 14), 'sparkle', { gain: 0.7 }); }

  return { shots: S, cues: CUES };
}
