// Boss & Assistant — Episode 2: Trapped Inside the Billion-Dollar AI Vault
// Built with 2026 Upgraded Tall Tale 3D v3 standards:
// - Consistent BA_LOOK characters (Toon v3: non-circular organic heads, pear torsos, 2-bone IK knees & elbows, gloved hands)
// - Action-driven animation: knees bend ONLY on walking/stepping/ducking; straight grounded stance when standing still
// - Zero 9:16 face-crop framing + smooth quintic CAM.* camera choreography
import * as THREE from 'three';
import { clamp, lerp, eo } from './core/lib.js';
import { T, L, Wd, isSpeaking } from './core/timing.js';
import { camera, CAM, LOOK_PRESETS, quint, safePortraitDist, shakeOffsets } from './core/engine.js';
import { Toon, PROPS, naturalBlink, naturalIdle, speechAct } from './core/toon.js';
import {
  drawWhipBlur, drawActionLines, drawHitBurst, drawSlashArc,
  drawEmotionFX, drawParticles,
} from './core/mg.js';
import { BA_LOOK } from './cast.js';
import { makeSmartVaultWorld } from './vault_world.js';

const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const idle = naturalIdle;

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(45);

  const WORLD = makeSmartVaultWorld(E);

  const boss = new Toon({ ...BA_LOOK.boss, extra: [...BA_LOOK.boss.extra] }, { height: 1.82 });
  const asst = new Toon({ ...BA_LOOK.assistant, extra: [...BA_LOOK.assistant.extra] }, { height: 1.74 });
  WORLD.scene.add(boss.group, asst.group);

  const shootVault = (rig, people, look, trauma, t, worldOpts) => {
    const fov = look.fov ?? rig.fov ?? 45;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(rig.pos);
    cam.lookAt(rig.at);
    const sh = shakeOffsets(trauma, t);
    if (rig.roll || sh.roll) cam.rotation.z += (rig.roll || 0) + sh.roll;
    people.forEach((p) => p.face(cam));
    WORLD.update(t, worldOpts);
    const focus = cam.position.distanceTo(rig.at);
    // Keep bloom gentle (0.24) so crisp white character faces & ink outlines never halo
    E.render(WORLD.scene, cam, { ...look, bloom: Math.min(0.24, look.bloom ?? 0.24), maxblur: 0.003, focus, shakeX: sh.x, shakeY: sh.y, t });
  };

  // S01 (0.00 -> 5.99) — Opening Hook: Blast Doors Slam Shut Trapping Boss & Assistant!
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'crash zoom into smart vault as blast doors lock & Boss rushes keypad', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.5, 1.8), aId = idle(t, 3.2, 0.9);
      WORLD.laserGroup.visible = false;
      WORLD.cartGroup.position.set(1.65, 0, -0.6);
      WORLD.mugMesh.visible = true;

      // Boss walks briskly left -> center trying door, then plants worried
      const rushP = clamp(lt / 2.2);
      boss.at(lerp(-0.95, -0.58, eo(rushP)), 0, lerp(-0.35, -0.65, eo(rushP)));
      asst.at(0.46, 0, -0.55);

      boss.set({
        mood: t > Wd('locked', 0) ? 'panic' : 'worried', breath: bId.breath,
        legs: rushP < 0.95 ? 'walk' : 'stand', phase: rushP * Math.PI * 3.0,
        torsoTwist: -0.2, headTurn: rushP < 0.7 ? -0.25 : 0.25, headTilt: -4,
        armL: [lerp(68, 92, rushP), lerp(55, 22, rushP)], handL: 'open',
        armR: [42, 68], holdR: PROPS.cup,
        blink: naturalBlink(t, 1.1),
      });
      asst.set({
        mood: 'deadpan', breath: aId.breath, weight: 0.2, legs: 'stand',
        headTurn: -0.2, headTilt: -6, look: [-0.4, -0.4], browL: 5,
        armL: [14, 14], armR: [18, 14], handL: 'open', handR: 'open',
        blink: naturalBlink(t, 2.7),
      });

      const rig = CAM.crashZoom([0.0, 2.15, 4.15], [-0.04, 1.44, 3.05], [-0.05, 1.24, -0.6], k, 50, 44, -0.025);
      const lockHit = t >= Wd('locked', 0) && t < Wd('locked', 0) + 0.95;
      shootVault(rig, [boss, asst], { ...LOOK_PRESETS.battleDark, warm: -0.02 }, lockHit ? 0.35 : 0, t, { alarm: true, count: 30 - t * 0.4, aiMode: 'alarm', doorOpen: 0 });
      blit();
      drawParticles(t, 'dust', 22);
      if (lockHit) drawHitBurst(540, 560, clamp((t - Wd('locked', 0)) / 0.8), 'LOCKED!', '#FF2A4B');
    } });
    cue(st + 0.04, 'whoosh'); cue(Wd('locked', 0), 'slam'); }

  // S02 (5.99 -> 9.77) — Whip-Pan onto Boss Steps Back Yelling at Door!
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'whip-pan onto Boss stepping back panicking & gesturing to titanium door', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.8, 2.2), aId = idle(t, 2.9, 0.85);
      const spB = speechAct(T.words, [1], t, isSpeaking(t, 'boss'));
      const stepBack = clamp(lt / 1.05);

      boss.at(lerp(-0.58, -0.52, eo(stepBack)), 0, lerp(-0.65, -0.45, eo(stepBack)));
      asst.at(0.46, 0, -0.55);

      const breakOn = smooth(clamp((t - Wd('Break', 1) + 0.1) / 0.3));
      boss.set({
        mood: 'panic', talk: spB.talk, mouthShape: spB.mouth,
        breath: bId.breath, legs: stepBack < 0.95 ? 'walk' : 'stand', phase: -stepBack * Math.PI * 1.8,
        torsoTwist: lerp(0.28, -0.22, breakOn),
        headTurn: lerp(0.32, -0.28, breakOn), headTilt: -3 + spB.nod,
        shoulderTilt: -6 + spB.beat * 6,
        armL: [lerp(62, 108, breakOn) + spB.beat * 10, lerp(68, 28, breakOn)], handL: 'point',
        armR: [44 + spB.beat * 6, 74], holdR: PROPS.cup,
        look: [lerp(0.7, -0.5, breakOn), 0],
        blink: naturalBlink(t, 1.3),
      });
      asst.set({
        mood: 'deadpan', breath: aId.breath, legs: 'stand', weight: 0.25,
        headTurn: -0.35, headTilt: -2, browL: 7, browR: -2, look: [-0.8, 0],
        armL: [16, 16], armR: [18, 16], handL: 'calm', handR: 'open',
        blink: naturalBlink(t, 2.4),
      });

      const rig = CAM.whipPan([-0.04, 1.46, 3.15], [0.2, 1.3, -1.8], [-0.04, 1.24, -0.5], clamp(k / 0.28), 0.05, 46);
      shootVault(rig, [boss, asst], LOOK_PRESETS.battleDark, 0, t, { alarm: true, count: 27 - lt * 0.5, aiMode: 'alarm', doorOpen: 0 });
      blit();
      drawEmotionFX(330, 460, 'panic', t);
      if (k < 0.22) drawWhipBlur(k / 0.22, 'left', '#FF2A4B');
    } });
    cue(st, 'whoosh'); cue(Wd('door', 1), 'thud'); }

  // S03 (9.77 -> 13.78) — Low Angle Threat: Vault AI Drone Seals Lockdown!
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'low-angle upward push on hovering Vault AI Sentinel drone counting down', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.4, 1.8), aId = idle(t, 2.5, 0.8);
      boss.at(-0.62, 0, -0.55);
      asst.at(0.54, 0, -0.55);

      boss.set({
        mood: 'worried', sweat: true, breath: bId.breath, legs: 'stand',
        headTurn: 0.15, headTilt: -10, look: [0.2, -0.6],
        armL: [28, 68], handL: 'open', armR: [42, 72], holdR: PROPS.cup,
        blink: naturalBlink(t, 1.7),
      });
      asst.set({
        mood: 'deadpan', breath: aId.breath, legs: 'stand',
        headTurn: -0.1, headTilt: -10, look: [0, -0.6],
        armL: [14, 14], armR: [18, 16], handL: 'open', handR: 'open',
        blink: naturalBlink(t, 2.8),
      });

      // Push cleanly past characters directly onto hovering Vault AI Sentinel drone (zero edge-cropped faces!)
      const rig = CAM.lowAngle([0.0, 1.45, 0.25], [0.0, 2.55, -3.55], k, 1.15, 44);
      shootVault(rig, [boss, asst], { ...LOOK_PRESETS.battleDark, sat: 1.22 }, 0, t, { alarm: true, count: 24 - lt * 0.6, aiMode: 'alarm', doorOpen: 0 });
      blit();
      drawActionLines(t, 0.65, '#FF2A4B');
    } });
    cue(st, 'slide'); cue(Wd('sealed', 2), 'slam'); }

  // S04 (13.78 -> 18.44) — Assistant Stops Pacing Boss: "Thermal sensors track moving heat."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'Boss paces nervously until Assistant calmly holds out palm & Boss freezes', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.6, 1.8), aId = idle(t, 3.0, 0.85);
      const spA = speechAct(T.words, [3], t, isSpeaking(t, 'assistant'));
      const freezeP = clamp(lt / 1.15);
      const isPacing = freezeP < 0.95;

      // Boss paces left/right for first 1.15s, then freezes rock still when Assistant commands "Stop pacing, Sir."
      boss.at(lerp(-0.78, -0.52, eo(freezeP)), 0, -0.50);
      asst.at(0.44, 0, -0.50);

      boss.set({
        mood: isPacing ? 'panic' : 'shock', breath: bId.breath,
        legs: isPacing ? 'walk' : 'stand', phase: freezeP * Math.PI * 2.2,
        headTurn: 0.32, headTilt: isPacing ? -2 : 4, look: [0.75, 0],
        armL: [isPacing ? 56 : 22, isPacing ? 62 : 28], handL: 'open',
        armR: [44, 72], holdR: PROPS.cup,
        blink: naturalBlink(t, 1.4),
      });

      const calmHold = smooth(clamp(lt / 0.55));
      const pointSensor = smooth(clamp((t - Wd('thermal', 3) + 0.1) / 0.35));
      asst.set({
        mood: 'deadpan', talk: spA.talk, mouthShape: spA.mouth,
        breath: aId.breath, legs: 'stand', weight: lerp(-0.2, 0.25, pointSensor),
        torsoTwist: lerp(-0.24, 0.12, pointSensor),
        headTurn: lerp(-0.34, 0.18, pointSensor), headTilt: lerp(0, -6, pointSensor) + spA.nod,
        shoulderTilt: spA.beat * 4,
        browL: 4 + spA.brow, browR: -2,
        armL: [lerp(22, lerp(78, 128, pointSensor), calmHold) + spA.beat * 6, lerp(24, lerp(36, 18, pointSensor), calmHold)],
        handL: pointSensor > 0.45 ? 'point' : 'calm',
        armR: [18, 22], handR: 'open',
        look: [lerp(-0.75, 0.1, pointSensor), lerp(0, -0.45, pointSensor)],
        blink: naturalBlink(t, 2.2),
      });

      const dist = Math.max(3.6, safePortraitDist(1.1, 46, 0.85));
      const rig = CAM.twoShot([-0.52, 0, -0.50], [0.44, 0, -0.50], k, dist, 0.25, 46);
      shootVault(rig, [boss, asst], LOOK_PRESETS.battleDark, 0, t, { alarm: true, count: 18 - lt * 0.5, aiMode: 'alarm', doorOpen: 0 });
      blit();
      drawParticles(t, 'dust', 16);
    } });
    cue(st, 'whoosh'); cue(Wd('thermal', 3), 'pop'); }

  // S05 (18.44 -> 21.38) — Escalation: Red Lasers Descend From Ceiling!
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'push-in on frozen Boss & Assistant as overhead crimson laser grid descends', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.3, 1.2), aId = idle(t, 2.6, 0.8);
      const spB = speechAct(T.words, [4], t, isSpeaking(t, 'boss'));

      WORLD.laserGroup.visible = true;
      WORLD.laserGroup.position.y = lerp(2.2, 0.35, eo(k));
      WORLD.sweepBar.position.y = lerp(4.3, 2.35, eo(k));

      boss.at(-0.50, 0, -0.50);
      asst.at(0.46, 0, -0.50);

      boss.set({
        mood: 'shock', talk: spB.talk, mouthShape: spB.mouth,
        breath: bId.breath, legs: 'stand', weight: -0.2,
        headTurn: 0.1, headTilt: -10 + spB.nod, look: [0.1, -0.75],
        armL: [46, 78], handL: 'open', armR: [44, 74], holdR: PROPS.cup,
        blink: naturalBlink(t, 1.9),
      });
      asst.set({
        mood: 'sly', breath: aId.breath, legs: 'stand',
        headTurn: -0.05, headTilt: -8, look: [0, -0.6],
        armL: [20, 22], armR: [24, 34], handL: 'open', handR: 'open',
        blink: naturalBlink(t, 2.5),
      });

      const rig = CAM.pushIn([0.0, 1.48, 3.65], [-0.02, 1.42, 3.05], [-0.02, 1.34, -0.5], k, 48, 42);
      shootVault(rig, [boss, asst], { ...LOOK_PRESETS.battleDark, bloom: 0.48 }, 0, t, { alarm: true, count: 12 - lt, aiMode: 'alarm', doorOpen: 0 });
      blit();
    } });
    cue(Wd('lasers', 4), 'thud'); }

  // S06 (21.38 -> 25.64) — "Firing defense grid in five seconds!" (Countdown 5..1 + Cart Visible!)
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'S-curve sweep across vault as Vault AI counts 5 seconds & Assistant spots rolling coffee cart', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.5, 2.1), aId = idle(t, 3.1, 0.8);
      WORLD.laserGroup.visible = true;
      WORLD.laserGroup.position.y = 0.32;
      WORLD.sweepBar.position.y = 2.2 + Math.sin(t * 6) * 0.25;

      boss.at(-0.52, 0, -0.50);
      asst.at(0.46, 0, -0.50);

      boss.set({
        mood: 'panic', sweat: true, breath: bId.breath, legs: 'crouch',
        headTurn: 0.2, headTilt: 5,
        armL: [115, 38], handL: 'open', armR: [44, 72], holdR: PROPS.cup,
        blink: naturalBlink(t, 1.2),
      });
      // Assistant calmly spots rolling cart at x=1.65 and draws pocket mirror!
      const spotCart = smooth(clamp((k - 0.35) / 0.45));
      asst.set({
        mood: 'sly', breath: aId.breath, legs: 'stand', weight: lerp(0, 0.35, spotCart),
        torsoTwist: lerp(0, 0.25, spotCart), headTurn: lerp(0, 0.42, spotCart),
        browL: 6, browR: -4, look: [lerp(0, 0.85, spotCart), 0.25],
        armL: [22, 24], handL: 'open',
        armR: [lerp(26, 68, spotCart), lerp(28, 78, spotCart)], holdR: spotCart > 0.5 ? PROPS.mirror : undefined,
        blink: naturalBlink(t, 2.0),
      });

      const rig = CAM.sCurveTracking([-0.9, 1.55, 3.4], [-0.3, 1.7, 3.55], [0.4, 1.65, 3.45], [0.8, 1.48, 3.3], [-0.1, 1.35, -0.8], [0.35, 1.25, -0.6], k, 46);
      shootVault(rig, [boss, asst], LOOK_PRESETS.battleDark, 0.08, t, { alarm: true, count: Math.max(1, 5 - lt * 0.9), aiMode: 'alarm', doorOpen: 0 });
      blit();
      drawEmotionFX(340, 500, 'panic', t);
    } });
    cue(st, 'slide'); cue(Wd('five', 5), 'pop'); }

  // S07 (25.64 -> 29.20) — "Hold your breath, Sir. Give me your piping hot coffee."
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Assistant calmly takes Boss hot coffee mug while Boss freezes holding breath', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.1, 0.5), aId = idle(t, 2.4, 0.85);
      const spA = speechAct(T.words, [6], t, isSpeaking(t, 'assistant'));
      const grabT = smooth(clamp((t - Wd('coffee', 6) + 0.2) / 0.45));

      WORLD.laserGroup.visible = true;
      WORLD.laserGroup.position.y = 0.28;
      boss.at(-0.50, 0, -0.50);
      asst.at(0.42, 0, -0.50);

      boss.set({
        mood: 'worried', sweat: true, breath: 0.9, legs: 'stand',
        headTurn: 0.35, look: [0.8, 0.1],
        armL: [24, 34], handL: 'open',
        armR: [lerp(44, 78, clamp(k / 0.5)), lerp(72, 18, grabT)],
        holdR: grabT < 0.7 ? PROPS.cup : undefined, handR: 'open',
        blink: naturalBlink(t, 1.6),
      });
      asst.set({
        mood: 'deadpan', talk: spA.talk, mouthShape: spA.mouth,
        breath: aId.breath, legs: 'stand', weight: lerp(0, -0.35, 1 - grabT),
        torsoTwist: lerp(-0.32, 0.22, grabT), headTurn: lerp(-0.36, 0.28, grabT), headTilt: spA.nod,
        // Left hand holds out pocket mirror cleanly; right hand grabs coffee mug!
        armL: [lerp(48, 78, grabT) + spA.beat * 6, lerp(88, 42, grabT)],
        holdL: grabT > 0.3 ? PROPS.cup : undefined, handL: 'open',
        armR: [lerp(66, 92, grabT), lerp(74, 36, grabT)], holdR: PROPS.mirror,
        look: [lerp(-0.8, 0.5, grabT), 0],
        blink: naturalBlink(t, 2.6),
      });

      const rig = CAM.twoShot([-0.50, 0, -0.50], [0.42, 0, -0.50], k, 3.65, 0.2, 46);
      shootVault(rig, [boss, asst], LOOK_PRESETS.battleDark, 0, t, { alarm: true, count: 2, aiMode: 'alarm', doorOpen: 0 });
      blit();
    } });
    cue(Wd('coffee', 6), 'pop'); }

  // S08 (29.20 -> 34.50) — Climax ZAP! Assistant Walks to Cart, Rolls Hot Coffee Decoy & Flashes Mirror!
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'orbital sweep as Assistant places mug on rolling cart, flashes mirror & Zap! shorts AI lasers', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const tZap = Wd('Zap', 7);
      const hitOn = t >= tZap;
      const zapT = clamp((t - tZap) / 1.4);
      const preT = clamp(lt / Math.max(0.1, tZap - st + 0.1));

      // Assistant steps briskly to cart while Boss stays safely inside left margin (-0.68)!
      const stepToCart = clamp(lt / 0.85);
      const asstX = lerp(0.42, 0.72, eo(stepToCart)) - (hitOn ? smooth(clamp((t - tZap - 0.5) / 1.2)) * 0.28 : 0);
      const cartX = hitOn ? lerp(1.35, -0.35, eo(clamp((t - tZap) / 1.25))) : 1.35;
      WORLD.cartGroup.position.set(cartX, 0, -0.55);
      WORLD.mugMesh.visible = true;
      WORLD.laserGroup.visible = true;
      WORLD.beams.forEach((b, i) => {
        const origX = [-1.1, -0.35, 0.35, 1.1][i];
        b.position.x = hitOn ? lerp(origX, cartX + (i - 1.5) * 0.16, eo(zapT)) : origX;
      });

      boss.at(-0.68, 0, -0.55);
      asst.at(asstX, 0, -0.45);

      boss.set({
        mood: hitOn ? 'shock' : 'panic', breath: 0.8, legs: hitOn ? 'crouch' : 'stand',
        headTurn: 0.38, armL: [118, 42], armR: [112, 48], handL: 'open', handR: 'open',
      });
      asst.set({
        mood: hitOn ? 'proud' : 'sly',
        legs: stepToCart < 0.92 ? 'walk' : 'stand', phase: stepToCart * Math.PI * 2.0,
        torsoTwist: lerp(0.32, -0.35, hitOn ? 1 : 0),
        headTurn: lerp(0.35, -0.32, smooth(zapT)),
        armL: [lerp(82, 42, smooth(zapT)), lerp(38, 65, smooth(zapT))], handL: 'open',
        armR: [hitOn ? lerp(128, 72, smooth(clamp((t - tZap - 0.8) / 0.7))) : 110, 22],
        holdR: PROPS.mirror,
        look: [-0.45, -0.2],
        blink: naturalBlink(t, 2.3),
      });

      const rig = CAM.orbitalSweep([0.0, 0, -0.5], 4.25, 4.05, -Math.PI * 0.24, Math.PI * 0.24, 1.54, k, 54);
      const flashSpike = hitOn && zapT < 0.25 ? Math.sin((zapT / 0.25) * Math.PI) * 0.75 : 0;
      const chromaSpike = hitOn && zapT < 0.4 ? Math.sin((zapT / 0.4) * Math.PI) * 0.9 : 0;
      shootVault(rig, [boss, asst], { ...LOOK_PRESETS.action, flash: flashSpike, chromatic: chromaSpike }, hitOn && zapT < 0.35 ? 0.5 : 0, t, {
        alarm: !hitOn, count: hitOn ? 0 : 1, aiMode: hitOn ? 'error' : 'alarm', glitch: hitOn ? 1 : 0, doorOpen: 0,
      });
      blit();
      drawActionLines(t, 0.95, '#38BDF8');
      if (hitOn && zapT < 0.9) {
        drawSlashArc(680, 760, 420, 410, clamp(zapT * 2.2), '#38BDF8');
        drawHitBurst(480, 620, clamp(zapT), 'ZAP!', '#FACC15');
      }
      drawParticles(t, 'embers', 28);
    } });
    cue(Wd('Zap', 7), 'slam'); cue(Wd('mirror', 7), 'ding'); }

  // S09 (34.50 -> 38.18) — "Error—thermal overload—override hatch opening!"
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'whip-pan onto glitching Vault AI drone as titanium doors slide open to sunlit outside', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const openP = smooth(clamp((t - Wd('opening', 8) + 0.45) / 1.4));
      WORLD.laserGroup.visible = false;
      WORLD.cartGroup.position.set(-0.55, 0, -0.55);

      boss.at(-0.56, 0, -0.55);
      asst.at(0.52, 0, -0.52);

      boss.set({
        mood: openP > 0.3 ? 'happy' : 'shock', legs: 'stand', headTurn: 0.15,
        armL: [openP > 0.3 ? 112 : 68, 35], armR: [openP > 0.3 ? 112 : 68, 35],
        handL: 'open', handR: 'open', look: [0, -0.25], blink: naturalBlink(t, 1.5),
      });
      asst.set({
        mood: 'proud', legs: 'stand', headTurn: -0.1,
        armL: [18, 18], armR: [54, 48], holdR: PROPS.mirror, handL: 'open',
        look: [0, -0.35], blink: naturalBlink(t, 2.7),
      });

      const rig = CAM.whipPan([0.0, 1.48, 3.65], [0.2, 1.4, -1.0], [0.0, 1.62, -2.6], clamp(k / 0.25), 0.04, 50);
      shootVault(rig, [boss, asst], { ...LOOK_PRESETS.sunny, bloom: 0.42 }, 0, t, {
        alarm: false, aiMode: openP > 0.7 ? 'safe' : 'error', glitch: 1 - openP * 0.5, doorOpen: openP,
      });
      blit();
      drawParticles(t, 'dust', 24);
      if (k < 0.22) drawWhipBlur(k / 0.22, 'right', '#FACC15');
    } });
    cue(st, 'whoosh'); cue(Wd('opening', 8), 'slide'); }

  // S10 (38.18 -> 41.17) — Boss Struts Proudly: "Haha! Pure survival genius! Just how I planned it!"
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'Boss walks forward bragging with chest puffed while Assistant listens deadpan', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.2, 1.1), aId = idle(t, 2.8, 0.85);
      const spB = speechAct(T.words, [9], t, isSpeaking(t, 'boss'));
      const strutP = clamp(lt / 1.1);
      const planOn = smooth(clamp((t - Wd('planned', 9) + 0.15) / 0.35));

      WORLD.laserGroup.visible = false;
      WORLD.cartGroup.position.set(1.15, 0, -1.35);

      // Boss walks briskly forward, then plants firmly chest-puffed!
      boss.at(lerp(-0.95, -0.45, eo(strutP)), 0, lerp(-0.65, -0.45, eo(strutP)));
      asst.at(0.42, 0, -0.48);

      boss.set({
        mood: 'laugh', talk: spB.talk, mouthShape: spB.mouth,
        breath: bId.breath, chestPush: 1.0,
        legs: strutP < 0.94 ? 'walk' : 'stand', phase: strutP * Math.PI * 2.2,
        torsoTwist: lerp(0.05, 0.25, planOn), shoulderTilt: spB.beat * 7,
        headTurn: lerp(-0.05, 0.25, planOn), headTilt: -4 + spB.nod,
        armL: [lerp(128, 66, planOn) + spB.beat * 8, lerp(34, -104, planOn)],
        armR: [lerp(128, 92, planOn) - spB.beat * 8, lerp(34, 42, planOn)],
        handL: planOn > 0.5 ? 'point' : 'fist', handR: planOn > 0.5 ? 'open' : 'fist',
        look: [lerp(0, 0.65, planOn), 0], blink: naturalBlink(t, 1.6),
      });

      asst.set({
        mood: 'deadpan', breath: aId.breath, legs: 'stand', weight: -0.2,
        torsoTwist: -0.2, headTurn: -0.42, headTilt: -2 + aId.microNod,
        browL: 7, browR: -3, look: [-0.85, 0],
        armL: [18, 22], handL: 'open',
        armR: [44, 72], holdR: PROPS.mirror,
        blink: naturalBlink(t, 2.2),
      });

      const rig = CAM.diveThrough([0.0, 1.56, 3.65], [0.0, 1.44, 2.85], [0.0, 1.24, -0.5], k, 48, 45);
      shootVault(rig, [boss, asst], LOOK_PRESETS.comedy, 0, t, { alarm: false, aiMode: 'safe', doorOpen: 1 });
      blit();
      drawParticles(t, 'dust', 16);
    } });
    cue(st, 'whoosh'); cue(Wd('Haha', 9), 'pop'); }

  // S11 (41.17 -> 45.89) — Deadpan Tag & Crane Pullback: "$50,000 Security Bill!"
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'slow crane pullback as Assistant calmly shrugs & Boss jaw drops on fifty grand', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const bId = idle(t, 1.4, 0.9), aId = idle(t, 2.7, 0.85);
      const spA = speechAct(T.words, [10], t, isSpeaking(t, 'assistant'));
      const fiftyOn = t >= Wd('fifty', 10);
      const lookCam = smooth(clamp((t - Wd('Though', 10)) / 0.5));

      WORLD.laserGroup.visible = false;
      WORLD.cartGroup.position.set(1.15, 0, -1.35);

      boss.at(-0.45, 0, -0.45);
      asst.at(0.42, 0, -0.48);

      boss.set({
        mood: fiftyOn ? 'shock' : 'happy', breath: bId.breath, legs: 'stand', weight: 0.15,
        torsoTwist: 0.2, headTurn: 0.28, headTilt: fiftyOn ? -6 : 2,
        armL: [fiftyOn ? 92 : 24, fiftyOn ? 54 : 32], handL: 'open',
        armR: [fiftyOn ? 92 : 42, fiftyOn ? 54 : -138], handR: fiftyOn ? 'open' : 'fist',
        look: [0.7, 0], blink: naturalBlink(t, 1.1),
      });

      const shrug = smooth(clamp((lt - 0.15) / 0.85)) * (1 - smooth(clamp((lt - 2.8) / 1.0)) * 0.45);
      asst.set({
        mood: lookCam > 0.5 ? 'sly' : 'deadpan', talk: spA.talk, mouthShape: spA.mouth,
        breath: aId.breath, legs: 'stand', weight: 0.2,
        torsoTwist: lerp(-0.24, 0.05, lookCam),
        headTurn: lerp(-0.34, 0.05, lookCam),
        headTilt: 4 * shrug + spA.nod, shoulderTilt: -5 * shrug + spA.beat * 4,
        browL: 6 + spA.brow, browR: 2,
        look: [lerp(-0.7, 0.0, lookCam), 0],
        armL: [lerp(22, 68, shrug) + spA.beat * 8, lerp(24, 58, shrug)],
        handL: 'open', wristL: spA.beat * 12,
        armR: [44, 72], holdR: PROPS.mirror,
        blink: naturalBlink(t, 2.5),
      });

      const rig = CAM.craneOut([0.0, 1.44, 2.85], [0.25, 2.85, 3.95], [0.0, 1.24, -0.5], [0.0, 1.38, -2.5], k, 48);
      shootVault(rig, [boss, asst], LOOK_PRESETS.sunny, 0, t, { alarm: false, aiMode: 'safe', doorOpen: 1 });
      blit();
      drawParticles(t, 'dust', 20);
    } });
    cue(Wd('fifty', 10), 'ding'); }

  return { shots: S, cues: CUES };
}
