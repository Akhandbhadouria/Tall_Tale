// Boss & Assistant — Episode 2: Trapped Inside the Billion-Dollar AI Vault
// v2 — camera grammar matched to the reference "storytime" Shorts (teardowns/ref-shorts-style):
//   · ACTING is per dialogue line (ACT[i]) so cuts never interrupt an animation.
//   · CAMERA is a list of keyframed setups per shot (camAt): every setup drifts in slowly (~6%/s, measured 6.5%/s)
//     with a light handheld float; a new key inside a shot is a fast 0.38 s ease-out camera move (the references'
//     "transitions"); `punch` keys are 0.2 s ease-out snap zooms (~1.3x) with white speed lines.
//   · Framing: the speaker in a medium close-up, eyeline ~1/3 from the top; inserts (< 1.3 s) on the countdown,
//     ceiling sensor, mug and mirror; wides only to reveal space.
import * as THREE from 'three';
import { clamp, lerp, eo } from './core/lib.js';
import { T, L, Wd, isSpeaking } from './core/timing.js';
import { camera, LOOK_PRESETS } from './core/engine.js';
import { makeDirector, single, V, outCubic } from './core/director.js';
import { PROPS, naturalBlink, naturalIdle, speechAct } from './core/toon.js';
import { Toon } from './core/toon.js';
import { drawSlashArc } from './core/mg.js';
import { BA_LOOK } from './cast.js';
import { makeSmartVaultWorld } from './vault_world.js';

const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const idle = naturalIdle;

const STORY = LOOK_PRESETS.story, ALARM = LOOK_PRESETS.storyAlarm, SUNNY = LOOK_PRESETS.storySunny;

// character head centres (m) and marks
const HB = 1.62, HA = 1.55;
const BX = -0.52, AX = 0.45, Z0 = -0.5;

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const NL = T.lines.length;
  const lineEnd = (i) => (i < NL - 1 ? cut(i + 1) : T.dur);
  const cam = camera(40);

  const WORLD = makeSmartVaultWorld(E);
  const boss = new Toon({ ...BA_LOOK.boss, extra: [...BA_LOOK.boss.extra] }, { height: 1.82 });
  const asst = new Toon({ ...BA_LOOK.assistant, extra: [...BA_LOOK.assistant.extra] }, { height: 1.74 });
  WORLD.scene.add(boss.group, asst.group);
  const BEAM_X = [-1.1, -0.35, 0.35, 1.1];

  // ── ACTING: one function per dialogue line → { world, look, trauma } ──────────────────────────────
  const resetWorld = () => {
    WORLD.beams.forEach((b, i) => (b.position.x = BEAM_X[i]));
    WORLD.laserGroup.visible = true; WORLD.laserGroup.position.set(0, 2.6, 0);   // armed + retracted in the ceiling
    WORLD.sweepBar.position.y = 4.3; WORLD.mugMesh.visible = true;
    WORLD.cartGroup.position.set(1.35, 0, -0.55);
  };
  const ACT = [
    // 0 narrator — "Thirty seconds before the lasers fire—and Boss locked himself inside his own smart vault!"
    (lt, d, t) => {
      const tl = Wd('lasers', 0), lk = Wd('locked', 0);
      WORLD.laserGroup.visible = t > tl - 0.1;
      WORLD.laserGroup.position.y = lerp(3.4, 2.6, outCubic((t - tl + 0.1) / 0.5));
      const bId = idle(t, 1.5, 1.8), aId = idle(t, 3.2, 0.9);
      const rushP = clamp(lt / 2.6);
      boss.at(lerp(-0.95, BX, eo(rushP)), 0, lerp(-0.3, Z0, eo(rushP))); asst.at(AX, 0, Z0);
      boss.set({ mood: t > lk ? 'panic' : 'worried', sweat: t > lk, breath: bId.breath, legs: rushP < 0.95 ? 'walk' : 'stand', phase: rushP * Math.PI * 3,
        torsoTwist: -0.2, headTurn: rushP < 0.7 ? -0.25 : 0.2, headTilt: -4, armL: [lerp(68, 110, smooth((t - lk) / 0.3)), lerp(55, 30, rushP)], handL: 'open',
        armR: [42, 68], holdR: PROPS.cup, blink: naturalBlink(t, 1.1) });
      asst.set({ mood: 'deadpan', breath: aId.breath, weight: 0.2, legs: 'stand', headTurn: -0.2, headTilt: -6, look: [-0.4, -0.4], browL: 5,
        armL: [14, 14], armR: [18, 14], handL: 'open', handR: 'open', blink: naturalBlink(t, 2.7) });
      return { world: { alarm: true, count: 30 - t * 0.4, aiMode: 'alarm' }, look: ALARM, trauma: t > lk && t < lk + 0.6 ? 0.35 : 0 };
    },
    // 1 boss — "Assistant! Forget the code! Break the titanium door right now!"
    (lt, d, t) => {
      const bId = idle(t, 1.8, 2.2), aId = idle(t, 2.9, 0.85);
      const spB = speechAct(T.words, [1], t, isSpeaking(t, 'boss'));
      const breakOn = smooth(clamp((t - Wd('Break', 1) + 0.1) / 0.3));
      boss.at(BX, 0, Z0); asst.at(AX, 0, Z0);
      boss.set({ mood: 'panic', sweat: true, talk: spB.talk, mouthShape: spB.mouth, breath: bId.breath, legs: 'stand',
        torsoTwist: lerp(0.28, -0.22, breakOn), headTurn: lerp(0.32, -0.28, breakOn), headTilt: -3 + spB.nod, shoulderTilt: -6 + spB.beat * 6,
        armL: [lerp(62, 108, breakOn) + spB.beat * 10, lerp(68, 28, breakOn)], handL: 'point', armR: [44 + spB.beat * 6, 74], holdR: PROPS.cup,
        look: [lerp(0.7, -0.5, breakOn), 0], blink: naturalBlink(t, 1.3) });
      asst.set({ mood: 'deadpan', breath: aId.breath, legs: 'stand', weight: 0.25, headTurn: -0.35, headTilt: -2, browL: 7, browR: -2, look: [-0.8, 0],
        armL: [16, 16], armR: [18, 16], handL: 'calm', handR: 'open', blink: naturalBlink(t, 2.4) });
      return { world: { alarm: true, count: 28 - lt * 0.5, aiMode: 'alarm' }, look: ALARM, trauma: 0 };
    },
    // 2 ai — "Unauthorized panic detected. Vault lockdown sealed."
    (lt, d, t) => {
      const bId = idle(t, 1.4, 1.8), aId = idle(t, 2.5, 0.8);
      boss.at(BX, 0, Z0); asst.at(AX, 0, Z0);
      boss.set({ mood: 'worried', sweat: true, breath: bId.breath, legs: 'stand', headTurn: 0.15, headTilt: -10, look: [0.2, -0.6],
        armL: [28, 68], handL: 'open', armR: [42, 72], holdR: PROPS.cup, blink: naturalBlink(t, 1.7) });
      asst.set({ mood: 'deadpan', breath: aId.breath, legs: 'stand', headTurn: -0.1, headTilt: -10, look: [0, -0.6],
        armL: [14, 14], armR: [18, 16], handL: 'open', handR: 'open', blink: naturalBlink(t, 2.8) });
      const sl = Wd('sealed', 2);
      return { world: { alarm: true, count: 25 - lt * 0.6, aiMode: 'alarm' }, look: ALARM, trauma: t > sl && t < sl + 0.5 ? 0.3 : 0 };
    },
    // 3 assistant — "Stop pacing, Sir. Its thermal sensors only track moving heat."
    (lt, d, t) => {
      const bId = idle(t, 1.6, 1.8), aId = idle(t, 3.0, 0.85);
      const spA = speechAct(T.words, [3], t, isSpeaking(t, 'assistant'));
      const freezeP = clamp(lt / 1.0), isPacing = freezeP < 0.95;
      boss.at(lerp(-0.78, BX, eo(freezeP)), 0, Z0); asst.at(AX, 0, Z0);
      boss.set({ mood: isPacing ? 'panic' : 'shock', breath: bId.breath, legs: isPacing ? 'walk' : 'stand', phase: freezeP * Math.PI * 2.2,
        headTurn: 0.32, headTilt: isPacing ? -2 : 4, look: [0.75, 0], armL: [isPacing ? 56 : 22, isPacing ? 62 : 28], handL: 'open',
        armR: [44, 72], holdR: PROPS.cup, blink: naturalBlink(t, 1.4) });
      const calmHold = smooth(clamp(lt / 0.5));
      const pointSensor = smooth(clamp((t - Wd('thermal', 3) + 0.1) / 0.35));
      asst.set({ mood: 'deadpan', talk: spA.talk, mouthShape: spA.mouth, breath: aId.breath, legs: 'stand', weight: lerp(-0.2, 0.25, pointSensor),
        torsoTwist: lerp(-0.24, 0.12, pointSensor), headTurn: lerp(-0.34, 0.18, pointSensor), headTilt: lerp(0, -6, pointSensor) + spA.nod,
        shoulderTilt: spA.beat * 4, browL: 4 + spA.brow, browR: -2,
        armL: [lerp(22, lerp(78, 128, pointSensor), calmHold) + spA.beat * 6, lerp(24, lerp(36, 18, pointSensor), calmHold)],
        handL: pointSensor > 0.45 ? 'point' : 'calm', armR: [18, 22], handR: 'open',
        look: [lerp(-0.75, 0.1, pointSensor), lerp(0, -0.45, pointSensor)], blink: naturalBlink(t, 2.2) });
      return { world: { alarm: true, count: 20 - lt * 0.5, aiMode: 'alarm', sensor: 1 }, look: ALARM, trauma: 0 };
    },
    // 4 boss — "Then freeze! Wait—why are red lasers sweeping down?"
    (lt, d, t) => {
      const k = clamp((t - Wd('Wait', 4)) / Math.max(0.3, lineEnd(4) - Wd('Wait', 4)));
      const bId = idle(t, 1.3, 1.2), aId = idle(t, 2.6, 0.8);
      const spB = speechAct(T.words, [4], t, isSpeaking(t, 'boss'));
      WORLD.laserGroup.position.y = lerp(2.6, 0.5, eo(k)); WORLD.sweepBar.position.y = lerp(4.3, 2.4, eo(k));
      boss.at(BX, 0, Z0); asst.at(AX, 0, Z0);
      const fr = Wd('freeze', 4);
      boss.set({ mood: 'shock', sweat: true, talk: spB.talk, mouthShape: spB.mouth, breath: bId.breath, legs: 'stand', weight: -0.2,
        headTurn: 0.1, headTilt: lerp(0, -12, smooth(k * 2)) + spB.nod, look: [0.1, lerp(0, -0.8, smooth(k * 2))],
        armL: [t > fr ? 20 : 46, t > fr ? 20 : 78], handL: 'open', armR: [44, 74], holdR: PROPS.cup, blink: naturalBlink(t, 1.9) });
      asst.set({ mood: 'sly', breath: aId.breath, legs: 'stand', headTurn: -0.05, headTilt: -8, look: [0, -0.6],
        armL: [20, 22], armR: [24, 34], handL: 'open', handR: 'open', blink: naturalBlink(t, 2.5) });
      return { world: { alarm: true, count: 13 - lt, aiMode: 'alarm' }, look: ALARM, trauma: 0 };
    },
    // 5 ai — "Target heartbeats rising. Firing defense grid in five seconds!"
    (lt, d, t) => {
      const bId = idle(t, 1.5, 2.1), aId = idle(t, 3.1, 0.8);
      const k = clamp(lt / d);
      WORLD.laserGroup.position.y = lerp(0.5, 0.32, k); WORLD.sweepBar.position.y = 2.2 + Math.sin(t * 6) * 0.25;
      boss.at(BX, 0, Z0); asst.at(AX, 0, Z0);
      boss.set({ mood: 'panic', sweat: true, breath: bId.breath, legs: 'crouch', headTurn: 0.2, headTilt: 5,
        armL: [115, 38], handL: 'open', armR: [44, 72], holdR: PROPS.cup, blink: naturalBlink(t, 1.2) });
      const spotCart = smooth(clamp((k - 0.35) / 0.45));
      asst.set({ mood: 'sly', breath: aId.breath, legs: 'stand', weight: lerp(0, 0.35, spotCart), torsoTwist: lerp(0, 0.25, spotCart),
        headTurn: lerp(0, 0.42, spotCart), browL: 6, browR: -4, look: [lerp(0, 0.85, spotCart), 0.25], armL: [22, 24], handL: 'open',
        armR: [lerp(26, 68, spotCart), lerp(28, 78, spotCart)], holdR: spotCart > 0.5 ? PROPS.mirror : undefined, blink: naturalBlink(t, 2.0) });
      const fv = Wd('five', 5);
      return { world: { alarm: true, count: t < Wd('Firing', 5) ? 9 - lt : Math.max(1, 5 - (t - fv) * 1.6), aiMode: 'alarm' }, look: ALARM, trauma: 0.06 };
    },
    // 6 assistant — "Hold your breath, Sir. Give me your piping hot coffee."
    (lt, d, t) => {
      const aId = idle(t, 2.4, 0.85);
      const spA = speechAct(T.words, [6], t, isSpeaking(t, 'assistant'));
      const grabT = smooth(clamp((t - Wd('coffee', 6) + 0.2) / 0.45));
      WORLD.laserGroup.position.y = 0.3;
      boss.at(BX, 0, Z0); asst.at(AX - 0.03, 0, Z0);
      boss.set({ mood: 'worried', sweat: true, breath: 0.9, legs: 'stand', headTurn: 0.35, look: [0.8, 0.1], armL: [24, 34], handL: 'open',
        armR: [lerp(44, 78, clamp(lt / 1.2)), lerp(72, 18, grabT)], holdR: grabT < 0.7 ? PROPS.cup : undefined, handR: 'open', blink: naturalBlink(t, 1.6) });
      asst.set({ mood: 'deadpan', talk: spA.talk, mouthShape: spA.mouth, breath: aId.breath, legs: 'stand', weight: lerp(0, -0.35, 1 - grabT),
        torsoTwist: lerp(-0.32, 0.22, grabT), headTurn: lerp(-0.36, 0.28, grabT), headTilt: spA.nod,
        armL: [lerp(48, 78, grabT) + spA.beat * 6, lerp(88, 42, grabT)], holdL: grabT > 0.3 ? PROPS.cup : undefined, handL: 'open',
        armR: [lerp(66, 92, grabT), lerp(74, 36, grabT)], holdR: PROPS.mirror, look: [lerp(-0.8, 0.5, grabT), 0], blink: naturalBlink(t, 2.6) });
      return { world: { alarm: true, count: 2, aiMode: 'alarm' }, look: ALARM, trauma: 0 };
    },
    // 7 narrator — "Zap! One pocket mirror plus a rolling hot mug fooled every laser on the ceiling!"
    (lt, d, t) => {
      const tZap = Wd('Zap', 7), zapT = clamp((t - tZap) / 1.4), hitOn = t >= tZap;
      const roll = clamp((t - Wd('rolling', 7) + 0.15) / 1.3);
      const cartX = lerp(1.35, -0.35, eo(roll));
      WORLD.cartGroup.position.set(cartX, 0, lerp(-0.55, 0.15, smooth(clamp((t - tZap) / 0.6))));
      WORLD.laserGroup.position.y = 0.3; WORLD.laserGroup.position.z = lerp(0, 0.95, eo(clamp((t - tZap) / 0.9)));
      WORLD.beams.forEach((b, i) => { b.position.x = lerp(BEAM_X[i], cartX + (i - 1.5) * 0.16, eo(clamp((t - tZap) / 0.9))); });
      const stepToCart = clamp(lt / 0.8);
      asst.at(lerp(AX, 0.72, eo(stepToCart)) - smooth(roll) * 0.25, 0, -0.45); boss.at(-0.68, 0, -0.55);
      boss.set({ mood: hitOn ? 'shock' : 'panic', breath: 0.8, legs: hitOn ? 'crouch' : 'stand', headTurn: 0.38,
        armL: [118, 42], armR: [112, 48], handL: 'open', handR: 'open', blink: naturalBlink(t, 1.4) });
      const raise = smooth(clamp((t - Wd('mirror', 7) + 0.3) / 0.3));
      asst.set({ mood: hitOn ? 'proud' : 'sly', legs: stepToCart < 0.92 ? 'walk' : 'stand', phase: stepToCart * Math.PI * 2,
        torsoTwist: lerp(0.32, -0.2, smooth(zapT)), headTurn: lerp(0.35, -0.2, smooth(zapT)),
        armL: [lerp(82, 42, smooth(zapT)), lerp(38, 65, smooth(zapT))], handL: 'open',
        armR: [lerp(110, 150, raise), lerp(22, 10, raise)], holdR: PROPS.mirror, look: [-0.3, -0.4], blink: naturalBlink(t, 2.3) });
      const flash = hitOn && zapT < 0.18 ? Math.sin((zapT / 0.18) * Math.PI) * 0.7 : 0;
      const chroma = hitOn && zapT < 0.3 ? Math.sin((zapT / 0.3) * Math.PI) * 0.8 : 0;
      return { world: { alarm: !hitOn, count: hitOn ? 0 : 1, aiMode: hitOn ? 'error' : 'alarm', glitch: hitOn ? 1 : 0 },
        look: { ...STORY, flash, chromatic: chroma }, trauma: hitOn && zapT < 0.3 ? 0.45 : 0 };
    },
    // 8 ai — "Error—thermal overload—override hatch opening!"
    (lt, d, t) => {
      const openP = smooth(clamp((t - Wd('opening', 8) + 0.45) / 1.4));
      WORLD.laserGroup.visible = false; WORLD.cartGroup.position.set(-0.35, 0, -0.55);
      boss.at(-0.56, 0, -0.55); asst.at(0.52, 0, -0.52);
      boss.set({ mood: openP > 0.3 ? 'happy' : 'shock', legs: 'stand', headTurn: 0.15, armL: [openP > 0.3 ? 112 : 68, 35], armR: [openP > 0.3 ? 112 : 68, 35],
        handL: 'open', handR: 'open', look: [0, -0.25], blink: naturalBlink(t, 1.5) });
      asst.set({ mood: 'proud', legs: 'stand', headTurn: -0.1, armL: [18, 18], armR: [54, 48], holdR: PROPS.mirror, handL: 'open', look: [0, -0.35], blink: naturalBlink(t, 2.7) });
      return { world: { alarm: false, aiMode: openP > 0.7 ? 'safe' : 'error', glitch: 1 - openP * 0.5, doorOpen: openP },
        look: openP > 0.4 ? SUNNY : STORY, trauma: t < Wd('overload', 8) ? 0.25 : 0 };
    },
    // 9 boss — "Haha! Pure survival genius! Just how I planned it!"
    (lt, d, t) => {
      const bId = idle(t, 1.2, 1.1), aId = idle(t, 2.8, 0.85);
      const spB = speechAct(T.words, [9], t, isSpeaking(t, 'boss'));
      const strutP = clamp(lt / 1.0), planOn = smooth(clamp((t - Wd('planned', 9) + 0.15) / 0.3));
      WORLD.laserGroup.visible = false; WORLD.cartGroup.position.set(1.15, 0, -1.35);
      boss.at(lerp(-0.85, -0.48, eo(strutP)), 0, lerp(-0.6, -0.45, eo(strutP))); asst.at(AX, 0, -0.48);
      boss.set({ mood: 'laugh', talk: spB.talk, mouthShape: spB.mouth, breath: bId.breath, chestPush: 1.0, legs: strutP < 0.94 ? 'walk' : 'stand', phase: strutP * Math.PI * 2.2,
        torsoTwist: lerp(0.05, 0.25, planOn), shoulderTilt: spB.beat * 7, headTurn: lerp(-0.05, 0.25, planOn), headTilt: -4 + spB.nod,
        armL: [lerp(128, 66, planOn) + spB.beat * 8, lerp(34, -104, planOn)], armR: [lerp(128, 92, planOn) - spB.beat * 8, lerp(34, 42, planOn)],
        handL: planOn > 0.5 ? 'point' : 'fist', handR: planOn > 0.5 ? 'open' : 'fist', look: [lerp(0, 0.65, planOn), 0], blink: naturalBlink(t, 1.6) });
      asst.set({ mood: 'deadpan', breath: aId.breath, legs: 'stand', weight: -0.2, torsoTwist: -0.2, headTurn: -0.42, headTilt: -2 + aId.microNod,
        browL: 7, browR: -3, look: [-0.85, 0], armL: [18, 22], handL: 'open', armR: [44, 72], holdR: PROPS.mirror, blink: naturalBlink(t, 2.2) });
      return { world: { alarm: false, aiMode: 'safe', doorOpen: 1 }, look: SUNNY, trauma: 0 };
    },
    // 10 assistant — "Sure, Sir. Though that security blast just cost fifty grand."
    (lt, d, t) => {
      const bId = idle(t, 1.4, 0.9), aId = idle(t, 2.7, 0.85);
      const spA = speechAct(T.words, [10], t, isSpeaking(t, 'assistant'));
      const fifty = Wd('fifty', 10), fiftyOn = t >= fifty;
      const lookCam = smooth(clamp((t - Wd('Though', 10)) / 0.5));
      WORLD.laserGroup.visible = false; WORLD.cartGroup.position.set(1.15, 0, -1.35);
      boss.at(-0.48, 0, -0.45); asst.at(AX, 0, -0.48);
      boss.set({ mood: fiftyOn ? 'shock' : 'happy', sweat: fiftyOn, breath: bId.breath, legs: 'stand', weight: 0.15, torsoTwist: 0.2, headTurn: fiftyOn ? 0 : 0.28,
        headTilt: fiftyOn ? -6 : 2, armL: [fiftyOn ? 92 : 24, fiftyOn ? 54 : 32], handL: 'open', armR: [fiftyOn ? 92 : 42, fiftyOn ? 54 : -138],
        handR: fiftyOn ? 'open' : 'fist', look: fiftyOn ? [0, 0] : [0.7, 0], blink: naturalBlink(t, 1.1) });
      const shrug = smooth(clamp((lt - 0.15) / 0.8));
      asst.set({ mood: lookCam > 0.5 ? 'sly' : 'deadpan', talk: spA.talk, mouthShape: spA.mouth, breath: aId.breath, legs: 'stand', weight: 0.2,
        torsoTwist: lerp(-0.24, 0.05, lookCam), headTurn: lerp(-0.34, 0.05, lookCam), headTilt: 4 * shrug + spA.nod, shoulderTilt: -5 * shrug + spA.beat * 4,
        browL: 6 + spA.brow, browR: 2, look: [lerp(-0.7, 0, lookCam), 0], armL: [lerp(22, 68, shrug) + spA.beat * 8, lerp(24, 58, shrug)],
        handL: 'open', wristL: spA.beat * 12, armR: [44, 72], holdR: PROPS.mirror, blink: naturalBlink(t, 2.5) });
      return { world: { alarm: false, aiMode: 'safe', doorOpen: 1 }, look: SUNNY, trauma: 0 };
    },
  ];
  const act = (t) => {
    let i = NL - 1; while (i > 0 && cut(i) > t) i--;
    resetWorld();
    const r = ACT[Math.min(i, ACT.length - 1)](t - cut(i), lineEnd(i) - cut(i), t);
    return r;
  };

  // ── CAMERA: shared storytime grammar (drift + fast in-shot moves + snap punches) from core/director.js ──
  const { shot } = makeDirector({ E, cam, add, scene: WORLD.scene, people: [boss, asst], act, beforeRender: (t, r) => WORLD.update(t, r.world) });

  // setups
  const B = (o) => single(BX, Z0, HB, o), A = (o) => single(AX, Z0, HA, { side: -0.3, ...o });
  const AI_ECU = { pos: V(0.04, 2.66, -0.3), at: V(0, 2.74, -3.55), fov: 34, drift: 0.09 };
  const AI_LOW = (side = 0.25) => ({ pos: V(side, 1.7, -0.75), at: V(0, 2.85, -3.55), fov: 40, drift: 0.025 });
  const WIDE = { pos: V(0.05, 2.25, 3.4), at: V(0, 1.55, -2.6), fov: 48 };
  const LASER_UP = { pos: V(0.45, 1.05, 1.5), at: V(-0.05, 4.1, -0.8), fov: 48 };
  const SENSOR = { pos: V(0.6, 1.5, 1.4), at: V(0.15, 4.55, -0.7), fov: 40 };
  const MUG = { pos: V(1.6, 1.12, 0.35), at: V(1.35, 0.84, -0.55), fov: 34 };
  const TWO = { pos: V(-0.03, 1.6, 3.45), at: V(-0.03, 1.2, Z0), fov: 44 };

  // ── SHOT LIST (11 shots + 5 in-shot moves; references 15.7–18.6 camera events/min incl. their moves) ──
  const tLas = Wd('lasers', 0) - 0.06, tBoss = Wd('Boss', 0) - 0.12;
  shot('S01', 0, 'insert: AI countdown screen, fast push in (first cut at ~1.1 s)', [AI_ECU]);
  cue(0.02, 'whoosh', { gain: 0.5 });

  // one long drifting single on Boss across his panic (references hold 7–13 s shots)
  shot('S02', tLas, 'lasers arm in the ceiling → fast camera drop onto Boss; holds through his yelling, punch on "locked"', [
    LASER_UP,
    { ...B({ side: 0.4, dist: 2.9 }), t: tBoss, move: 0.42, drift: 0.035, punch: [{ t: Wd('locked', 0) + 0.02, amt: 1.3 }] },
  ]);
  cue(tLas, 'slide', { dur: 0.6, gain: 0.5 }); cue(tBoss, 'whoosh', { gain: 0.6 }); cue(Wd('locked', 0), 'slam'); cue(Wd('Break', 1), 'thud');

  shot('S03', cut(2), 'Vault AI low angle, slow push', [AI_LOW(0.25)]);
  cue(cut(2), 'whoosh', { gain: 0.5 }); cue(Wd('sealed', 2), 'slam');

  shot('S04', cut(3), 'Assistant single → tilt up to the ceiling heat sensor on "sensors"', [
    A(),
    { ...SENSOR, t: Wd('sensors', 3) - 0.08, move: 0.4, drift: 0.03 },
  ]);
  cue(Wd('sensors', 3) - 0.08, 'whoosh', { gain: 0.45 }); cue(Wd('sensors', 3) + 0.15, 'tock', { gain: 0.6 });

  shot('S05', cut(4), 'Boss freezes (snap zoom) → camera drops low and looks up as the lasers sweep down', [
    { ...B({ side: -0.25 }), punch: [{ t: Wd('freeze', 4), amt: 1.3 }] },
    { ...LASER_UP, pos: V(-0.25, 0.95, 1.45), at: V(-0.4, 3.0, -0.7), t: Wd('Wait', 4) - 0.1, move: 0.4 },
  ]);
  cue(Wd('freeze', 4), 'boing', { gain: 0.5 }); cue(Wd('Wait', 4) - 0.1, 'whoosh', { gain: 0.5 }); cue(Wd('lasers', 4), 'slide', { dur: 1.2, gain: 0.5 });

  shot('S06', cut(5), 'high wide: both crouch under the laser grid while the AI counts down, punch on "five"', [
    { pos: V(0.55, 3.3, 2.7), at: V(0, 0.95, -0.6), fov: 46, punch: [{ t: Wd('five', 5), amt: 1.25 }] },
  ]);
  cue(Wd('heartbeats', 5), 'heartbeat', { gain: 0.7 }); cue(Wd('five', 5), 'pop');

  shot('S07', cut(6), 'Assistant calm single', [A({ side: -0.25 })]);

  shot('S08', Wd('coffee', 6) - 0.06, 'insert: the steaming mug on the rolling cart', [MUG]);
  cue(Wd('coffee', 6), 'pop');

  shot('S09', cut(7), 'ZAP: wide flash, lasers snap toward the cart, Assistant raises the mirror', [
    { pos: V(0.1, 2.0, 3.0), at: V(0.25, 1.35, -0.6), fov: 46, punch: [{ t: Wd('Zap', 7) + 0.02, amt: 1.2 }] },
  ], (t) => {
    const z = clamp((t - Wd('Zap', 7)) / 0.5);
    if (z > 0 && z < 1) drawSlashArc(760, 700, 330, 1050, z, '#FFF3C4');
  });
  cue(Wd('Zap', 7), 'slam'); cue(Wd('mirror', 7), 'ding');

  shot('S10', Wd('rolling', 7) - 0.12, 'tracking shot: the mug rolls, every laser bends after it', [
    { pos: V(1.9, 1.45, 1.75), at: V(1.0, 0.95, 0.15), fov: 42, drift: 0.02,
      track: (pos, at, t) => { const x = WORLD.cartGroup.position.x; pos.x = x + 1.1; at.x = x - 0.05; } },
  ]);
  cue(Wd('rolling', 7), 'slide', { dur: 1.2, gain: 0.6 }); cue(Wd('fooled', 7), 'zip', { gain: 0.5 });

  // AI glitch → the camera falls back onto Boss with daylight pouring through the doors behind him; holds through his brag
  shot('S11', cut(8), 'AI screen glitches (ECU, shake) → move onto Boss as the blast doors open behind him; he brags', [
    { ...AI_ECU, drift: 0.04 },
    { ...single(-0.6, -0.5, HB, { side: 0.35, dist: 3.1 }), t: Wd('hatch', 8) - 0.1, move: 0.45, drift: 0.035 },
  ]);
  cue(cut(8), 'zip', { gain: 0.6 }); cue(Wd('hatch', 8) - 0.1, 'whoosh', { gain: 0.6 }); cue(Wd('opening', 8), 'slide', { dur: 1.2 }); cue(Wd('Haha', 9), 'pop');

  shot('S12', cut(10), 'Assistant deadpan to camera → whip to Boss on "fifty", snap zoom on his face', [
    A({ side: -0.2 }),
    { ...single(-0.48, -0.45, HB, { side: 0.1, dist: 2.6 }), t: Wd('fifty', 10) - 0.12, move: 0.3, punch: [{ t: Wd('fifty', 10) + 0.12, amt: 1.32 }] },
  ]);
  cue(Wd('fifty', 10) - 0.12, 'whoosh', { gain: 0.7 }); cue(Wd('fifty', 10) + 0.12, 'ding');

  return { shots: S, cues: CUES };
}
