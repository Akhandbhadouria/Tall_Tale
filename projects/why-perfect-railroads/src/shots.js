// Why Perfect Railroads Don't Work: narrator-only storytime Short (one English narrator, characters act but never speak).
// Camera: core/director.js storytime grammar (drift + float, 0.38 s in-shot moves, 1.3x punches with speed lines),
// ~1 camera event per line. Acting/world state is one function per narration line (ACT[i]) so cuts never reset it.
//   LINE  sunny countryside: straight track → left curve, steam train, the engineer
//   SHOP  warm wheel shop: one wheelset seen head-on (cylinder → cone → steep cone), contact rings
//   HEAT  hot countryside: rails laid, glowing, buckling (sun kink), crew stretching the rail
import * as THREE from 'three';
import { clamp, lerp, ctx } from './core/lib.js';
import { T, L, Wd } from './core/timing.js';
import { camera, LOOK_PRESETS } from './core/engine.js';
import { makeDirector, single, V, outCubic } from './core/director.js';
import { Toon, naturalBlink, naturalIdle } from './core/toon.js';
import { drawPopupStat } from './core/mg.js';
import { makeLine, makeShop, makeHeat, linePath } from './rail_world.js';

const smooth = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const SUNNY = LOOK_PRESETS.storySunny, STORY = LOOK_PRESETS.story;
const COOL = { ...SUNNY, warm: -0.09, exposure: 1.06, sat: 0.9 };
const HOT = { ...SUNNY, warm: 0.15, exposure: 1.2, sat: 1.02, bloom: 0.24 };
const mixLook = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, lerp(a[key], b[key] ?? a[key], clamp(k))]));

const ENG_LOOK = { body: '#4A6FA5', pattern: 'stripes', patCol: '#DCE5F2', hat: 'cap', hatCol: '#4A6FA5', neck: 'scarf', neckCol: '#D8343F',
  extra: ['mustache'], thick: true, gloves: true, cel: true, sleeveCol: '#4A6FA5', pantCol: '#2E3E5C', bootCol: '#2A2320' };
const CREW_LOOK = (c) => ({ body: c, pattern: 'vest', patCol: '#F4EFE4', hat: 'cap', hatCol: '#F2C230', neck: 'none', thick: true, gloves: true, cel: true,
  sleeveCol: c, pantCol: '#34495E', bootCol: '#2A2320' });
const HY = 1.6;                                                     // head centre of a 1.78 m Toon with a cap

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);

  const LINE = makeLine(E), SHOP = makeShop(E), HEAT = makeHeat(E);
  const eng = new Toon(ENG_LOOK, { height: 1.78 }); LINE.scene.add(eng.group);
  const crewA = new Toon(CREW_LOOK('#E8803A'), { height: 1.76 }), crewB = new Toon({ ...CREW_LOOK('#D9643A'), extra: ['mustache'] }, { height: 1.8 });
  HEAT.scene.add(crewA.group, crewB.group);

  // engineer marks
  const E0 = { x: -5.0, z: 3.0 }, E1 = { x: 6.5, z: 4.2 };
  const engPose = (t, x, z, o = {}) => {
    const id = naturalIdle(t, 1.4, 1.0); eng.at(x, 0, z);
    eng.set({ mood: 'smug', legs: 'stand', breath: id.breath, headTilt: id.tilt ?? 0, armL: [18, 20], armR: [18, 20], handL: 'calm', handR: 'calm', blink: naturalBlink(t, 1.1), ...o });
  };
  const crewPose = (t, o = {}, oB = {}) => {
    const a = naturalIdle(t, 2.1, 1.1), b = naturalIdle(t, 3.3, 0.9);
    crewA.set({ mood: 'neutral', legs: 'stand', breath: a.breath, armL: [16, 18], armR: [16, 18], blink: naturalBlink(t, 2.2), ...o });
    crewB.set({ mood: 'neutral', legs: 'stand', breath: b.breath, armL: [16, 18], armR: [16, 18], blink: naturalBlink(t, 3.1), ...oB });
  };

  // train: per-line arc-length position (loco centre)
  const lineUp = (o) => (t) => LINE.update(t, o(t));
  const shopUp = (o) => () => SHOP.update(o);
  const heatUp = (o) => () => HEAT.update(o);

  // follow-cam: offsets in the train's frame (f = ahead, r = right, u = up) for a loco at arc-length sFn(t)
  const frame = (s) => { const { p, d } = linePath(s); const r = new THREE.Vector3(-d.z, 0, d.x); return (f, rr, u) => p.clone().addScaledVector(d, f).addScaledVector(r, rr).setY(u); };
  const follow = (sFn, [pf, pr, pu], [af, ar, au]) => ({ pos: V(0, 0, 0), at: V(0, 0, 0),
    track: (pos, at, t) => { const F = frame(sFn(t)); pos.copy(F(pf, pr, pu)); at.copy(F(af, ar, au)); } });

  // ── ACTING / WORLD per line → { scene, look, trauma, upd } ──────────────────────────────────────────
  const sL1 = (t) => 72 + (t - cut(1)) * 7;
  const sL3 = (t) => 70 + (t - cut(3)) * 3;
  const sL4 = (t) => 84 + (t - cut(4)) * 3;
  const sL8 = (t) => 74 + (t - cut(8)) * 7.5;
  const sL13 = (t) => 78 + (t - cut(13)) * 5;
  const ACT = [
    // 0 "An engineer builds the perfect railroad. Perfectly round wheels. Perfectly seamless steel rails."
    (t) => { engPose(t, E0.x, E0.z, { mood: t > Wd('perfect', 0) ? 'proud' : 'smug', armL: [lerp(18, 120, smooth((t - 0.9) / 0.4)), 30], handL: 'point', chestPush: 0.4 });
      return { scene: LINE.scene, look: SUNNY, upd: lineUp(() => ({ s: 76, speed: 0 })) }; },
    // 1 "On the very first curve, the whole train starts screaming."
    (t) => { const scr = Wd('screaming', 1);
      return { scene: LINE.scene, look: SUNNY, trauma: t > scr ? 0.28 : 0, upd: lineUp((tt) => ({ s: sL1(tt), speed: 7, spark: smooth((tt - scr + 0.1) / 0.2) })) }; },
    // 2 "Because train wheels are locked to one solid axle. They always spin together."
    (t) => ({ scene: SHOP.scene, look: STORY, upd: shopUp({ taper: 'cyl', spin: t * 3.2 }) }),
    // 3 "But on a curve, the outside rail is longer than the inside rail."
    (t) => ({ scene: LINE.scene, look: SUNNY, upd: lineUp((tt) => ({ s: sL3(tt), speed: 3, glowOut: smooth((tt - Wd('outside', 3)) / 0.25), glowIn: smooth((tt - Wd('inside', 3)) / 0.25) })) }),
    // 4 "So one wheel has to skid. Steel shrieks, and the flange grinds against the rail."
    (t) => ({ scene: LINE.scene, look: SUNNY, trauma: 0.16 + (t > Wd('grinds', 4) ? 0.2 : 0), upd: lineUp((tt) => ({ s: sL4(tt), speed: 3, spark: 0.6 + 0.4 * smooth((tt - Wd('shrieks', 4)) / 0.2) })) }),
    // 5 "Real train wheels aren't cylinders. They're cones, tapered about one in twenty."
    (t) => ({ scene: SHOP.scene, look: STORY, upd: shopUp({ taper: t > Wd('cones', 5) ? 'cone' : 'cyl', spin: t * 2 }) }),
    // 6 "In a curve, the wheels drift outward. The outer wheel rolls on its wide part."
    (t) => { const sh = 0.06 * smooth((t - Wd('drift', 6)) / 0.7);
      return { scene: SHOP.scene, look: STORY, upd: shopUp({ taper: 'cone', shift: sh, spin: t * 2, rings: smooth((t - Wd('outer', 6) + 0.2) / 0.3) }) }; },
    // 7 "The inner wheel rolls on its narrow part. Bigger circle, longer distance. No skid."
    (t) => ({ scene: SHOP.scene, look: STORY, upd: shopUp({ taper: 'cone', shift: 0.06, spin: t * 2, rings: 1 }) }),
    // 8 "The train literally steers itself, with no steering wheel at all."
    (t) => { engPose(t, E1.x, E1.z, { mood: 'happy', armL: [60, 70], armR: [60, 70], handL: 'open', handR: 'open', headTilt: 6 });
      return { scene: LINE.scene, look: SUNNY, upd: lineUp((tt) => ({ s: sL8(tt), speed: 7.5 })) }; },
    // 9 "But make the cones too steep, and at speed the wheels wobble side to side. Engineers call it hunting."
    (t) => { const g = smooth((t - Wd('speed', 9)) / 1.6), ph = (t - Wd('speed', 9)) * Math.PI * 2 * 1.5;
      const sh = 0.06 * g * Math.sin(ph);
      return { scene: SHOP.scene, look: STORY, trauma: 0.12 * g, upd: shopUp({ taper: 'steep', shift: sh, yaw: 0.16 * g * Math.cos(ph), spin: t * 6 }) }; },
    // 10 "And those seamless rails? Laid on a cool morning, by summer they've grown."
    (t) => { const lay = smooth((t - Wd('Laid', 10) + 0.4) / 1.0), hot = smooth((t - Wd('summer', 10)) / 0.6);
      crewA.at(-0.85, 0, 1.55); crewB.at(0.95, 0, 1.6);
      crewPose(t, { mood: hot > 0.5 ? 'worried' : 'happy', sweat: hot > 0.5, armL: [lerp(55, 20, lay), 40], armR: [lerp(55, 20, lay), 40], handL: 'grip', handR: 'grip', lean: lerp(0.15, 0, lay) },
        { mood: hot > 0.5 ? 'tired' : 'happy', sweat: hot > 0.5, armL: [lerp(55, 20, lay), 40], armR: [lerp(55, 20, lay), 40], handL: 'grip', handR: 'grip', lean: lerp(0.15, 0, lay) });
      return { scene: HEAT.scene, look: mixLook(COOL, HOT, hot), hot, upd: heatUp({ lay, glow: hot * 0.55, grow: hot * 0.12 }) }; },
    // 11 "Steel expands in the heat. With nowhere to go, the track buckles sideways. A sun kink."
    (t) => { const b = Wd('buckles', 11), k = 0.75 * outCubic((t - b + 0.05) / 0.45);
      crewA.at(4.6, 0, 3.2); crewB.at(6.0, 0, 3.6);
      crewPose(t, { mood: t > b ? 'shock' : 'worried', sweat: true, armL: t > b ? [130, 40] : [20, 20], armR: t > b ? [125, 40] : [20, 20], handL: 'open', handR: 'open' },
        { mood: t > b ? 'panic' : 'tired', sweat: true, armL: t > b ? [140, 30] : [20, 20], armR: [30, 30], handL: 'open' });
      return { scene: HEAT.scene, look: HOT, hot: 1, trauma: t > b && t < b + 0.7 ? 0.35 : 0, upd: heatUp({ glow: 0.7, kink: k, x0: 0, grow: 0.12 }) }; },
    // 12 "So crews stretch the rail as they lay it, as if it's already a hundred degrees out."
    (t) => { const pull = 0.5 + 0.5 * Math.sin((t - cut(12)) * 2.2);
      crewA.at(0.3, 0, 1.45); crewB.at(2.0, 0, 1.5);
      crewPose(t, { mood: 'angry', armL: [70, 10], armR: [70, 10], handL: 'grip', handR: 'grip', lean: -0.18 - pull * 0.06, headTurn: 0.3, weight: -0.3 },
        { mood: 'proud', armL: [70, 10], armR: [70, 10], handL: 'grip', handR: 'grip', lean: 0.18 + pull * 0.06, headTurn: -0.3, weight: 0.3 });
      return { scene: HEAT.scene, look: mixLook(COOL, SUNNY, 0.6), hot: 0, pull, upd: heatUp({ glow: 0, kink: 0, puller: true, pullX: 1.15, grow: 0.04 * pull }) }; },
    // 13 "The railroad works because it's built slightly wrong. On purpose."
    (t) => { const pp = Wd('purpose', 13);
      engPose(t, E1.x, E1.z, { mood: t > pp - 0.3 ? 'sly' : 'smug', armL: t > pp - 0.3 ? [100, 120] : [18, 20], handL: 'point', headTilt: -5, look: [-0.2, 0] });
      return { scene: LINE.scene, look: { ...SUNNY, warm: 0.11 }, upd: lineUp((tt) => ({ s: sL13(tt), speed: 5 })) }; },
  ];
  const lineAt = (t) => { let i = T.lines.length - 1; while (i > 0 && cut(i) > t) i--; return i; };
  let cur = null;
  const act = (t) => (cur = ACT[lineAt(t)](t));
  const { shot } = makeDirector({ E, cam, add, scene: LINE.scene, people: [eng, crewA, crewB], act, beforeRender: (t, r) => r.upd && r.upd(t) });

  // ── 2D overlays ─────────────────────────────────────────────────────────────────────────────────────
  const scr = (v) => { const p = v.clone().project(cam); return { x: (p.x + 1) * 540, y: (1 - p.y) * 960 }; };
  const pop = (txt, v, t0, t, bg, dy = 0) => { if (t < t0) return; const p = scr(v); ctx.save(); ctx.translate(clamp(p.x, 230, 850), clamp(p.y + dy, 300, 1180)); ctx.scale(1.7, 1.7); drawPopupStat(txt, 0, 0, (t - t0) / 0.25, bg); ctx.restore(); };
  const note = (txt) => { ctx.save(); ctx.font = '800 36px Inter'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.fillText(txt, 540, 150); ctx.restore(); };
  const thermo = (k, t) => {                                          // a simple cartoon thermometer, k 0..1
    const x = 900, y = 260, h = 320; ctx.save(); ctx.lineJoin = 'round';
    ctx.fillStyle = '#F4EFE4'; ctx.strokeStyle = '#12131A'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.roundRect(x - 26, y, 52, h, 26); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y + h + 26, 46, 0, 7); ctx.fill(); ctx.stroke();
    const col = k > 0.5 ? '#E2462E' : '#3DA5FF'; ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(x, y + h + 26, 34, 0, 7); ctx.fill();
    const lv = h * (0.18 + 0.75 * k); ctx.beginPath(); ctx.roundRect(x - 13, y + h - lv, 26, lv + 20, 13); ctx.fill();
    ctx.restore();
  };

  // ── SHOTS ───────────────────────────────────────────────────────────────────────────────────────────
  const engMCU = (m, o = {}) => single(m.x, m.z, HY, { dist: 2.9, ...o });
  // S01 engineer, proud, his parked train behind → round wheel → down the seamless rails
  shot('S01', 0, 'engineer → round wheel → seamless rails', [
    { ...engMCU(E0, { side: 0.35 }), fov: 38 },
    { t: Wd('Perfectly', 0) - 0.05, pos: V(-3.2, 0.62, 2.6), at: V(-4.0, 0.72, 0.75), fov: 40, drift: 0.05 },
    { t: Wd('seamless', 0) - 0.05, pos: V(-0.6, 0.42, 0.95), at: V(14, 0.2, -3.2), fov: 44, drift: 0.04 },
  ]);
  cue(Wd('Perfectly', 0) - 0.05, 'whoosh', { gain: 0.35 }); cue(Wd('seamless', 0) - 0.05, 'whoosh', { gain: 0.35 });
  cue(cut(1), 'chug', { dur: 2.6, gain: 0.8 });

  // S02 drone over the train entering the curve → snap down to the screaming wheel
  const scr1 = Wd('screaming', 1);
  shot('S02', cut(1), 'drone → wheel sparks', [
    { pos: V(-8, 10, 15), at: V(4, 0, -4), fov: 44, drift: 0.05 },
    { t: scr1 - 0.12, move: 0.16, ...follow(sL1, [2.6, 2.7, 0.55], [1.2, 0.72, 0.55]), fov: 40, punch: [{ t: scr1 + 0.05, amt: 1.22 }] },
  ]);
  cue(scr1 - 0.1, 'zip', { gain: 0.7 }); cue(scr1, 'sizzle', { dur: 0.9, gain: 0.9 });

  // S03 the wheelset: one solid axle, both wheels turn together
  shot('S03', cut(2), 'wheelset 3/4, synced stripes', [{ pos: V(2.7, 1.35, 0.6), at: V(0, 0.6, -3.2), fov: 40 }]);
  cue(cut(2), 'whoosh', { gain: 0.35 });

  // S04 overhead of the curve: outside rail glows (longer), inside rail glows (shorter)
  shot('S04', cut(3), 'overhead curve, rail lengths', [{ pos: V(8.5, 26, 4), at: V(8.5, 0, -8.5), fov: 54, drift: 0.04 }], (t) => {
    pop('LONGER', V(14.4, 0, -1.6), Wd('longer', 3), t, '#E8742C');
    pop('SHORTER', V(6.2, 0, -10.4), Wd('inside', 3), t, '#2F86D6');
  });
  cue(cut(3), 'whoosh', { gain: 0.35 }); cue(Wd('outside', 3), 'tock'); cue(Wd('inside', 3), 'tock');

  // S05 low on the outer wheel: skid, sparks, flange grinding → snap zoom on "grinds"
  shot('S05', cut(4), 'outer wheel sparks', [
    { ...follow(sL4, [3.2, 3.0, 0.5], [1.0, 0.72, 0.5]), fov: 40, punch: [{ t: Wd('grinds', 4) }] },
  ]);
  cue(cut(4), 'sizzle', { dur: 4.2, gain: 0.85 }); cue(Wd('shrieks', 4), 'zip', { gain: 0.6 }); cue(Wd('grinds', 4), 'slam', { gain: 0.45 });

  // front view used by the wheelset shots (wheelset at z -3.2, head-on)
  const FRONT = { pos: V(0, 0.7, 8.8), at: V(0, 0.58, -3.2), fov: 20, drift: 0.01 };
  // S06 cylinder → cone (snap zoom on "cones"), "1 in 20"
  shot('S06', cut(5), 'front: cylinder → cone', [{ ...FRONT, punch: [{ t: Wd('cones', 5), amt: 1.1 }] }], (t) => {
    if (t > Wd('cones', 5)) note('taper exaggerated for clarity');
    pop('1 IN 20', V(0, 1.5, -3.2), Wd('twenty', 5) - 0.1, t, '#E8742C');
  });
  cue(cut(5), 'whoosh', { gain: 0.35 }); cue(Wd('cones', 5), 'pop', { gain: 0.9 });

  // S07 front: the wheelset drifts outward, the outer contact ring lights up
  shot('S07', cut(6), 'front: drift outward, outer ring', [{ pos: V(1.15, 0.8, 1.2), at: V(0.72, 0.58, -3.2), fov: 26, drift: 0.04 }], (t) => {
    note('taper exaggerated for clarity');
    pop('WIDE PART', V(0.72, 1.35, -3.2), Wd('wide', 6) - 0.1, t, '#E8742C');
  });
  cue(cut(6), 'whoosh', { gain: 0.3 }); cue(Wd('outer', 6), 'tock');

  // S08 inner wheel close → pull back to both rings
  shot('S08', cut(7), 'inner wheel → both rings', [
    { pos: V(-1.15, 0.8, 1.2), at: V(-0.72, 0.58, -3.2), fov: 26, drift: 0.04 },
    { t: Wd('Bigger', 7) - 0.05, ...FRONT },
  ], (t) => {
    note('taper exaggerated for clarity');
    if (t < Wd('Bigger', 7) - 0.05) pop('NARROW PART', V(-0.72, 1.35, -3.2), Wd('narrow', 7) - 0.1, t, '#2F86D6');
    if (t > Wd('Bigger', 7) + 0.2) { pop('BIGGER', V(0.75, 1.32, -3.2), Wd('Bigger', 7) + 0.2, t, '#E8742C'); pop('SMALLER', V(-0.75, 1.32, -3.2), Wd('Bigger', 7) + 0.35, t, '#2F86D6'); }
  });
  cue(cut(7), 'whoosh', { gain: 0.3 }); cue(Wd('Bigger', 7) - 0.05, 'whoosh', { gain: 0.3 }); cue(Wd('No', 7), 'ding');

  // S09 the train carves the curve by itself; the engineer watches from the grass
  shot('S09', cut(8), 'tracking the train round the curve', [
    { ...follow(sL8, [7, 9, 3.2], [0, 0, 1.4]), fov: 42 },
  ]);
  cue(cut(8), 'whoosh', { gain: 0.35 }); cue(cut(8), 'chug', { dur: 3.0, gain: 0.7 });

  // S10 steep cones: hunting → snap zoom on "hunting"
  shot('S10', cut(9), 'front: hunting wobble', [{ ...FRONT, punch: [{ t: Wd('hunting', 9), amt: 1.12 }] }], (t) => {
    note('taper exaggerated for clarity');
    pop('HUNTING', V(0, 1.5, -3.2), Wd('hunting', 9), t, '#E2462E');
  });
  cue(cut(9), 'whoosh', { gain: 0.35 }); cue(Wd('wobble', 9), 'boing', { gain: 0.6 }); cue(Wd('hunting', 9), 'slam', { gain: 0.45 });

  // S11 a cool morning: the crew lays the rail; summer heat makes it glow and creep
  shot('S11', cut(10), 'crew lays rail, summer heat', [{ pos: V(0.2, 1.5, 6.8), at: V(0.1, 0.9, 0.6), fov: 44, drift: 0.05 }], (t) => {
    if (t > Wd('summer', 10) - 0.2) thermo(smooth((t - Wd('summer', 10)) / 0.6), t);
  });
  cue(cut(10), 'whoosh', { gain: 0.35 }); cue(Wd('Laid', 10) + 0.55, 'thud', { gain: 0.6 }); cue(Wd('summer', 10), 'sizzle', { dur: 1.2, gain: 0.5 });

  // S12 high along the track: it buckles sideways → snap zoom on "kink"
  shot('S12', cut(11), 'sun kink', [{ pos: V(-10, 5.2, 4.2), at: V(1.5, 0, 0), fov: 40, drift: 0.05, punch: [{ t: Wd('kink', 11) }] }], (t) => {
    thermo(1, t);
    pop('SUN KINK', V(0, 1.4, 0.8), Wd('kink', 11), t, '#E2462E');
  });
  cue(cut(11), 'whoosh', { gain: 0.35 }); cue(Wd('buckles', 11), 'thud'); cue(Wd('buckles', 11) + 0.05, 'slam', { gain: 0.5 });

  // S13 the crew stretches the rail with a puller, locking it in as if it's already ~100°F
  shot('S13', cut(12), 'crew stretches the rail', [{ pos: V(1.15, 1.5, 6.6), at: V(1.15, 0.85, 0.6), fov: 46, drift: 0.05 }], (t) => {
    const k = clamp((t - cut(12)) / 0.3);
    if (k > 0) {
      const a = scr(V(0.45, 0.95, 0.72)), b = scr(V(1.85, 0.95, 0.72));
      ctx.save(); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.globalAlpha = k;
      const pull = cur?.pull ?? 0.5;
      [[a, -1], [b, 1]].forEach(([p, s]) => { const x = p.x + s * (20 + pull * 22); ctx.beginPath(); ctx.moveTo(x - s * 70, p.y); ctx.lineTo(x, p.y); ctx.moveTo(x - s * 26, p.y - 24); ctx.lineTo(x, p.y); ctx.lineTo(x - s * 26, p.y + 24); ctx.stroke(); });
      ctx.restore();
    }
    pop('LOCKED IN AT ~100°F', V(1.15, 2.3, 0.6), Wd('hundred', 12) - 0.1, t, '#E8742C');
  });
  cue(cut(12), 'whoosh', { gain: 0.35 }); cue(Wd('stretch', 12), 'slide', { dur: 1.0, gain: 0.6 }); cue(Wd('hundred', 12), 'ding');

  // S14 payoff: the engineer, sly, with the train rolling through the curve behind → snap zoom on "purpose"
  shot('S14', cut(13), 'engineer payoff', [{ ...engMCU(E1, { side: -0.4, dist: 3.1 }), punch: [{ t: Wd('purpose', 13) }] }]);
  cue(cut(13), 'whoosh', { gain: 0.35 }); cue(Wd('purpose', 13), 'pop');

  return { shots: S, cues: CUES };
}
