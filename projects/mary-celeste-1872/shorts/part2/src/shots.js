// MARY CELESTE PART 2 (v2) — Upgraded 2026 Tall Tale 3D + Motion Graphics + Multi-Plane Framing
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera, CAM, shootRig } from './core/engine.js';
import { PROPS } from './core/toon.js';
import {
  drawWhipBlur, drawCutawayPoster, drawRadarCard, drawUiMonitor,
  drawPopupStat, drawHitBurst, drawActionLines,
  drawEmotionFX, drawGlassCard, drawParticles,
} from './core/mg.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCabin, makeCourtOrLab, drawBadge, drawStamp, drawPaperRoute,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(42);

  const LOOK = {
    sea:   { bloom: 0.28, aperture: 0.0007, maxblur: 0.0045, fov: 44, warm: -0.02, sat: 1.12 },
    cabin: { bloom: 0.26, aperture: 0.0008, maxblur: 0.005,  fov: 40, warm: 0.04,  sat: 1.12 },
    court: { bloom: 0.27, aperture: 0.0009, maxblur: 0.005,  fov: 40, warm: 0.05,  sat: 1.14 },
    lab:   { bloom: 0.30, aperture: 0.0007, maxblur: 0.0045, fov: 40, warm: -0.03, sat: 1.15 },
  };

  // Sets (each environment initialized once)
  const SEA = makeOceanShip(E, { twilight: true });
  const CAB = makeCabin(E);
  const CRT = makeCourtOrLab(E, 'court');
  const LAB = makeCourtOrLab(E, 'lab');

  // Sea cast
  const seaMore = person('morehouse');
  const peekL = person('sailor', { height: 1.72 });
  const peekR = person('sailor', { height: 1.72 });
  SEA.scene.add(seaMore.group, peekL.group, peekR.group);
  const hideSea = () => { seaMore.group.visible = peekL.group.visible = peekR.group.visible = false; };

  // Cabin cast
  const cabDev = person('deveau');
  CAB.scene.add(cabDev.group);

  // Court cast
  const crtMore = person('morehouse');
  const crtSolly = person('solly');
  const crtBriggs = person('briggs');
  CRT.scene.add(crtMore.group, crtSolly.group, crtBriggs.group);
  const hideCrt = () => { crtMore.group.visible = crtSolly.group.visible = crtBriggs.group.visible = false; };

  // Lab cast
  const labSella = person('sella');
  const labMore = person('morehouse');
  const labSolly = person('solly');
  LAB.scene.add(labSella.group, labMore.group, labSolly.group);
  const hideLab = () => { labSella.group.visible = labMore.group.visible = labSolly.group.visible = false; };

  // S01 — Multi-plane foreground sailors + Paper Atlas rescue route + MURDER TRIAL stamp
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'multi-plane peeking sailors + Paper Atlas Azores->Gibraltar + MURDER TRIAL stamp', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); hideSea();
      peekL.group.visible = peekR.group.visible = true;
      peekL.at(-0.56, 0.06, 4.45); peekR.at(0.56, 0.04, 4.42);
      peekL.set({ mood: 'shock', look: [0.35, -0.35], armL: [108, 22], armR: [55, 18], lean: 6, blink: blink(t) });
      peekR.set({ mood: 'worried', look: [-0.35, -0.3], armR: [110, 22], holdR: NPROPS.lantern, v: 'l_s1', lean: -6, blink: blink(t, 1.3) });
      const rig = CAM.pushIn([-0.32, 2.15, 7.95], [0.18, 1.88, 6.85], [0, 1.38, -2.2], lt / d, 46, 40);
      const stampT = Wd('prosecutors', 0);
      shootRig(E, SEA.scene, cam, rig, [peekL, peekR], { ...LOOK.sea, focus: 3.4 }, t >= stampT ? clamp(1 - (t - stampT) * 2.5) * 0.4 : 0, t);
      blit();
      drawParticles(t, 'dust', 22);
      drawPaperRoute(clamp(0.45 + lt / (d * 1.15)), 2);
      if (t >= stampT) {
        drawStamp('MURDER TRIAL', clamp((t - stampT) / 0.22), '#D93829', 790, -0.07);
      } else {
        drawPopupStat('700 MILES TOWED TO SAFETY', 540, 240, clamp(lt * 3.5), '#1F2A3A');
      }
    } });
    cue(st + 0.04, 'whoosh'); cue(st + 0.25, 'pop'); cue(Wd('prosecutors', 0), 'slam'); }

  // S02 — Low-angle heroic salvage claim card in Gibraltar harbor court
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'low-angle proud cel-shaded Morehouse with salvage claim + Bento glass card', draw(lt, d, t, blit) {
      hideCrt(); crtMore.group.visible = true;
      crtMore.at(-0.08, 0, -2.35);
      crtMore.set({ mood: 'proud', armR: [62, 58], holdR: PROPS.paper('CLAIM'), v: 'sv2', armL: [34, 14], blink: blink(t), bob: Math.sin(t * 3.5) * 5 });
      const rig = CAM.lowAngle([-0.42, 0.55, 1.05], [-0.08, 1.25, -2.35], lt / d, 0.65, 44);
      shootRig(E, CRT.scene, cam, rig, [crtMore], LOOK.court, 0, t);
      blit();
      drawParticles(t, 'dust', 18);
      drawGlassCard(540, 385, 790, 210, 'DEC 1872 · GIBRALTAR', [
        'Rescuer: Captain David Morehouse',
        'Claimed: Salvage Reward for Empty Ship',
      ], clamp((lt - 0.15) * 3), { accent: '#EAB308', tag: 'DEI GRATIA' });
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'pop'); cue(Wd('gold', 1), 'ding'); }

  // S03 — OTS confrontation: angry Attorney General Solly-Flood vs sweating Morehouse
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'OTS past edge Morehouse onto centered angry Solly-Flood + rage FX', draw(lt, d, t, blit) {
      hideCrt(); crtSolly.group.visible = crtMore.group.visible = true;
      crtMore.at(-0.78, 0, -1.25); crtSolly.at(0.18, 0, -2.75);
      crtMore.set({ mood: 'worried', sweat: true, look: [0.8, 0.2], armL: [30, 12], armR: [62, 22], blink: blink(t) });
      crtSolly.set({ mood: 'angry', armL: [115, -25], armR: [45, 22], lean: -0.05, talk: talk(t), blink: blink(t, 0.8) });
      const rig = CAM.ots([-0.78, 1.38, -1.25], [0.18, 1.26, -2.75], lt / d, 0.18, -1);
      const hitSusp = t >= Wd('suspicion', 2);
      shootRig(E, CRT.scene, cam, rig, [crtMore, crtSolly], LOOK.court, hitSusp ? clamp(1 - (t - Wd('suspicion', 2)) * 2.2) * 0.45 : 0, t);
      blit();
      drawActionLines(t, hitSusp ? 0.85 : 0.45, '#EF4444');
      drawEmotionFX(650, 520, 'angry', t);
      drawPopupStat('PROSECUTOR: FREDERICK SOLLY-FLOOD', 540, 245, clamp(lt * 3.5), '#9E2E3A');
      if (hitSusp) drawStamp('PRIME SUSPECT', clamp((t - Wd('suspicion', 2)) / 0.2), '#D93829', 415, 0.08);
      drawWhipBlur(lt / 0.14, 'right');
    } });
    cue(st, 'whoosh'); cue(Wd('suspicion', 2), 'slam'); }

  // S04 — TwoShot flashback + Radar Dossier cleanly ABOVE characters' heads
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'TwoShot Briggs & Morehouse cleanly below high Radar Clue Dossier', draw(lt, d, t, blit) {
      hideCrt(); crtMore.group.visible = crtBriggs.group.visible = true;
      crtMore.at(-0.52, 0, -2.45); crtBriggs.at(0.52, 0, -2.45);
      crtMore.set({ mood: 'sad', look: [0.7, 0], armL: [32, 12], blink: blink(t) });
      crtBriggs.set({ mood: 'neutral', look: [-0.7, 0], armR: [40, 15], blink: blink(t, 1.1) });
      const rig = CAM.twoShot([-0.52, 0, -2.45], [0.52, 0, -2.45], lt / d, 3.85, 0.28);
      rig.at.y = 1.48;
      shootRig(E, CRT.scene, cam, rig, [crtMore, crtBriggs], { ...LOOK.court, fov: 44, sat: 0.72, warm: -0.05 }, 0, t);
      blit();
      drawRadarCard('FOUL PLAY EVIDENCE FILE', [
        { label: 'KNOWN', val: 0.90, sub: 'FRIENDS' },
        { label: 'LOG GAP', val: 0.95, sub: '9 DAYS' },
        { label: 'CUTS', val: 0.88, sub: 'BOW RAIL' },
        { label: 'SWORD', val: 1.00, sub: 'STAINED' },
      ], clamp((lt - 0.1) / (d * 0.45)), { x: 540, y: 400, w: 690, h: 420, col: '#EF4444', fill: 'rgba(239,68,68,0.28)' });
      drawWhipBlur(lt / 0.15, 'radial');
    } });
    cue(st, 'whoosh'); cue(Wd('three', 3), 'thud'); }

  // S05 — Clue #1: Centered Cabin High-Angle Push-In on Nov 25 Logbook + 9 Silent Days
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'centered Cabin push-in on Deveau & stopped Nov 25 logbook', draw(lt, d, t, blit) {
      cabDev.group.visible = true; cabDev.at(-0.18, 0, -2.52);
      cabDev.set({ mood: 'worried', armR: [74, 48], holdR: PROPS.book('NOV 25', 1), v: 'lg25', look: [0.45, 0.35], blink: blink(t) });
      const rig = CAM.pushIn([0.22, 2.15, 0.45], [-0.04, 1.82, -0.25], [-0.08, 1.15, -2.55], lt / d, 44, 36);
      shootRig(E, CAB.scene, cam, rig, [cabDev], LOOK.cabin, 0, t);
      blit();
      drawParticles(t, 'dust', 20);
      drawGlassCard(540, 355, 810, 195, 'CLUE #1 · STOPPED LOGBOOK', [
        'Last Entry: November 25, 1872',
        'Gap Before Rescue: 9 Silent Days',
      ], clamp(lt * 3), { accent: '#F59E0B', tag: 'ANOMALY' });
      if (t >= Wd('silent', 4)) drawStamp('9 SILENT DAYS', clamp((t - Wd('silent', 4)) / 0.2), '#8F3224', 1120, -0.06);
      drawWhipBlur(lt / 0.14, 'down');
    } });
    cue(st, 'whoosh'); cue(Wd('silent', 4), 'tock'); }

  // S06 — Clue #2: Dynamic S-Curve Tracking along Ship Bow Rail in Rain
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'S-curve tracking along bow rail as Morehouse inspects deep cuts', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.024 }); hideSea(); seaMore.group.visible = true;
      seaMore.at(-1.75, 0, -1.55);
      seaMore.set({ mood: 'shock', sweat: true, look: [-0.75, 0.35], armL: [72, 42], armR: [82, 46], holdR: NPROPS.lantern, v: 'lt2', blink: blink(t) });
      const rig = CAM.sCurveTracking(
        [-0.35, 1.65, 2.1], [-1.35, 1.52, 1.2], [-0.95, 1.48, 0.45], [-1.42, 1.42, -0.05],
        [-1.75, 1.18, -1.55], [-2.15, 1.02, -1.85], lt / d, 42
      );
      shootRig(E, SEA.scene, cam, rig, [seaMore], LOOK.sea, 0, t);
      blit();
      drawParticles(t, 'rain', 34);
      drawPopupStat('CLUE #2 · AXE CUTS & SOAKED CABIN', 540, 260, clamp(lt * 3.5), '#1E293B');
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'whoosh'); cue(Wd('cuts', 5), 'thud'); }

  // S07 — Clue #3: Solly-Flood on left-center raising giant stained crimson sword into dead center
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Solly-Flood raising stained crimson sword in center frame', draw(lt, d, t, blit) {
      hideCrt(); crtSolly.group.visible = true;
      crtSolly.at(-0.22, 0, -2.35);
      crtSolly.set({ mood: 'sly', armR: [115, 48], holdR: (g, x, y, a) => NPROPS.sword(g, x, y, a, true), v: 'sw_red2', armL: [34, 16], blink: blink(t) });
      const rig = CAM.pushIn([-0.38, 1.62, 1.35], [-0.02, 1.52, 0.25], [0.02, 1.32, -2.35], lt / d, 43, 35);
      shootRig(E, CRT.scene, cam, rig, [crtSolly], { ...LOOK.court, warm: 0.08 }, 0, t);
      blit();
      drawPopupStat('CLUE #3 · RED STAINS ON SWORD', 540, 255, clamp(lt * 3.6), '#B91C1C');
      if (t >= Wd('sword', 6)) drawHitBurst(680, 740, clamp((t - Wd('sword', 6)) / 0.7), 'BLOOD?!', '#EF4444');
      drawWhipBlur(lt / 0.14, 'radial', '#B91C1C');
    } });
    cue(st, 'slide'); cue(Wd('sword', 6), 'ding'); }

  // S08 — Bold 3-Color Graphic Cutaway Poster ("10 SOULS MISSING")
  { const st = cut(7);
    add({ id: 'S08', at: st, note: '3-color red/black/ivory cutaway breaking up 3D: accusation of 10 murdered souls', draw(lt, d, t, blit) {
      const k = clamp(lt / 0.35);
      drawCutawayPoster('10 SOULS MISSING', 'MURDERED FOR SALVAGE GOLD?', {
        bg: '#10131C', accent: '#D93829', fg: '#FFFDF7', k, titleY: 290, subY: 382,
        drawArt(g, sc) {
          g.save(); g.translate(540, 860); g.scale(sc, sc);
          g.strokeStyle = '#FFFDF7'; g.lineWidth = 12; g.lineCap = 'round';
          g.beginPath(); g.moveTo(0, -170); g.lineTo(0, 175); g.moveTo(-110, 175); g.lineTo(110, 175); g.stroke();
          g.beginPath(); g.moveTo(-220, -110); g.lineTo(220, -195); g.stroke();
          g.fillStyle = '#FACC15'; g.beginPath(); g.arc(-220, -20, 44, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#D93829'; g.beginPath(); g.moveTo(220, -195); g.lineTo(165, -40); g.lineTo(275, -40); g.closePath(); g.fill();
          g.fillStyle = '#10131C'; g.strokeStyle = '#D93829'; g.lineWidth = 10;
          g.beginPath(); g.arc(0, 0, 74, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#FFFDF7'; g.font = '900 104px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText('?', 0, 6);
          g.restore();
        },
      });
      if (t >= Wd('slaughtered', 7)) drawStamp('CREW ON TRIAL', clamp((t - Wd('slaughtered', 7)) / 0.2), '#FFFDF7', 1140, -0.07);
      drawWhipBlur(lt / 0.13, 'right', '#D93829');
    } });
    cue(st, 'slam'); cue(Wd('slaughtered', 7), 'thud'); }

  // S09 — Lab Monitor cleanly ABOVE unobstructed Chemist & OTS Morehouse (in front of crate!)
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'unobstructed Chemist with flask in front of lab crate + high forensic UI monitor', draw(lt, d, t, blit) {
      hideLab(); labSella.group.visible = labMore.group.visible = true;
      // Place both characters cleanly in front/side of the lab crate at (0.35, 1.15, -2.55)
      labSella.at(-0.28, 0, -1.95); labMore.at(0.66, 0, -1.55);
      labSella.set({ mood: 'neutral', armR: [112, 46], holdR: NPROPS.flask, v: 'fl3', armL: [34, 14], blink: blink(t, 0.7) });
      labMore.set({ mood: 'worried', sweat: true, look: [-0.8, 0.1], armL: [45, 20], blink: blink(t) });
      const rig = CAM.twoShot([-0.28, 0, -1.95], [0.66, 0, -1.55], lt / d, 3.85, 0.22);
      rig.at.y = 1.52;
      shootRig(E, LAB.scene, cam, rig, [labSella, labMore], LOOK.lab, 0, t);
      blit();
      drawUiMonitor('forensics://gibraltar/1873', 'CHEMICAL LAB ANALYSIS', [
        { label: 'BLADE SWAB SAMPLE', tag: 'COLLECTED', status: 'ok' },
        { label: 'BLOOD REAGENT CHECK', tag: 'IN PROGRESS', status: 'warn' },
        { label: 'CREW VERDICT', tag: 'PENDING RESULT', status: 'missing' },
      ], clamp((lt - 0.08) / (d * 0.65)), { x: 540, y: 345, w: 760, h: 375, tilt: -0.014 });
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'slide'); cue(Wd('chemical', 8), 'tock'); }

  // S10 — WhipPan Shock: Prosecutor's Case Collapses!
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'WhipPan on jaw-dropped Solly-Flood as CASE COLLAPSED impact hits', draw(lt, d, t, blit) {
      hideCrt(); crtSolly.group.visible = true;
      crtSolly.at(-0.08, 0, -2.3);
      const hitCol = t >= Wd('collapsed', 9);
      crtSolly.set({
        mood: hitCol ? 'shock' : 'worried', sweat: true,
        armL: [115, 24], armR: [52, 74], holdR: (g, x, y, a) => NPROPS.sword(g, x, y, a, false), v: 'sw_cl',
        lean: hitCol ? 10 : 0, blink: blink(t),
      });
      const rig = CAM.whipPan([-0.12, 1.52, 1.05], [0.45, 1.32, -2.3], [-0.08, 1.3, -2.3], lt / d, 0.06);
      shootRig(E, CRT.scene, cam, rig, [crtSolly], LOOK.court, hitCol ? clamp(1 - (t - Wd('collapsed', 9)) * 2.5) * 0.6 : 0, t);
      blit();
      drawActionLines(t, hitCol ? 1.0 : 0.3, '#FACC15');
      if (hitCol) {
        drawEmotionFX(540, 440, 'shock', t);
        drawHitBurst(540, 310, clamp((t - Wd('collapsed', 9)) / 0.85), 'CASE COLLAPSED!', '#FACC15');
      }
      drawWhipBlur(lt / 0.14, 'right');
    } });
    cue(st, 'whoosh'); cue(Wd('collapsed', 9), 'slam'); }

  // S11 — Clean Unobstructed Lab Verdict: RUST, NOT BLOOD! (in front of crate!)
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'unobstructed happy chemist & Morehouse cheering + green RUST NOT BLOOD stamp', draw(lt, d, t, blit) {
      hideLab(); labSella.group.visible = labMore.group.visible = true;
      labSella.at(-0.48, 0, -1.85); labMore.at(0.45, 0, -1.85);
      labSella.set({ mood: 'happy', armR: [48, 72], holdR: (g, x, y, a) => NPROPS.sword(g, x, y, a, false), v: 'sw_clean', blink: blink(t) });
      labMore.set({ mood: 'laugh', armL: [130, 20], armR: [130, -20], bob: Math.sin(t * 9) * 14, blink: blink(t, 0.6) });
      const rig = CAM.twoShot([-0.48, 0, -1.85], [0.45, 0, -1.85], lt / d, 3.45, 0.25);
      rig.at.y = 1.38;
      shootRig(E, LAB.scene, cam, rig, [labSella, labMore], LOOK.lab, 0, t);
      blit();
      drawParticles(t, 'dust', 32);
      drawGlassCard(540, 330, 810, 195, 'LAB REPORT: INNOCENT', [
        'Human Blood Detected: 0.0%',
        'Blade Residue: 100% Plain Iron Rust',
      ], clamp(lt * 3.5), { accent: '#22C55E', tag: 'CLEARED' });
      if (t >= Wd('rust', 10)) drawStamp('RUST, NOT BLOOD!', clamp((t - Wd('rust', 10)) / 0.22), '#16A34A', 1090, -0.08);
      drawWhipBlur(lt / 0.14, 'radial', '#22C55E');
    } });
    cue(st, 'pop'); cue(Wd('rust', 10), 'ding'); }

  // S12 — Unobstructed CraneOut Finale on Bow -> Ghost Ship Drifts Back into Fog -> Part 3 Tease
  { const st = cut(11);
    add({ id: 'S12', at: st, note: 'unobstructed CraneOut showing Morehouse on bow + full Mary Celeste teasing Part 3', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); hideSea(); seaMore.group.visible = true;
      seaMore.at(0.58, 0, 2.25);
      seaMore.set({ mood: 'shock', look: [-0.2, -0.2], armL: [85, 22], armR: [55, 18], blink: blink(t) });
      const rig = CAM.craneOut([0.28, 1.62, 4.45], [-0.45, 3.45, 9.2], [0.15, 1.35, -1.4], [0, 1.45, -2.4], lt / d, 45);
      shootRig(E, SEA.scene, cam, rig, [seaMore], LOOK.sea, 0, t);
      blit();
      drawParticles(t, 'dust', 26);
      drawPopupStat('NEXT · PART 3: THE WARM TEA LIE', 540, 265, clamp(lt * 3), '#D93829');
      if (t >= Wd('myth', 11)) drawBadge('PART 3 EXPOSES THE FAMOUS MYTH', 360, '#1F2A3A');
      drawWhipBlur(lt / 0.14, 'radial');
    } });
    cue(st, 'whoosh'); cue(Wd('myth', 11), 'pop'); }

  return { shots: S, cues: CUES };
}
