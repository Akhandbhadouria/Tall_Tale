// BOSS & ASSISTANT EPISODE 1 — The Pharaoh's 45-Second Sand Trap (2026 Tall Tale 3D)
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Le, Wd, isSpeaking } from './core/timing.js';
import { Toon, PROPS } from './core/toon.js';
import { camera, CAM, shootRig, LOOK_PRESETS } from './core/engine.js';
import {
  drawWhipBlur, drawCutawayPoster, drawPopupStat, drawHitBurst, drawSlashArc,
  drawActionLines, drawEmotionFX, drawGlassCard, drawParticles, drawSceneWipe,
} from './core/mg.js';
import { BA_LOOK } from './cast.js';
import { V3, mix, talk, blink, EPROPS, makePharaohTomb, makeDesertPlateau } from './tomb_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(42);

  // Sets & Recurring Cast (created per scene safely)
  const TOMB = makePharaohTomb(E);
  const DESERT = makeDesertPlateau(E);

  const mk = (id, sc) => {
    const t = new Toon({ ...BA_LOOK[id], extra: [...BA_LOOK[id].extra] }, { height: id === 'boss' ? 1.82 : 1.74 });
    sc.add(t.group); return t;
  };
  const tBoss = mk('boss', TOMB.scene), tAst = mk('assistant', TOMB.scene), tComp = mk('competitor', TOMB.scene);
  const dBoss = mk('boss', DESERT.scene), dAst = mk('assistant', DESERT.scene), dComp = mk('competitor', DESERT.scene);

  const hideTomb = () => { tBoss.group.visible = tAst.group.visible = tComp.group.visible = false; };
  const hideDesert = () => { dBoss.group.visible = dAst.group.visible = dComp.group.visible = false; };
  const spkTalk = (t, who) => (isSpeaking(t, who) ? talk(t) : 0);

  // S01 (Line 0): HOOK "You have 45 seconds before 2,000 tons of sand..."
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'CAM.lowAngle hook inside flooding vault + 45s Glass HUD', draw(lt, d, t, blit) {
      const sandH = 0.25 + (lt / d) * 0.25;
      TOMB.update(t, { doorClose: 1, sandH, pouring: true, streamMult: 1.0 });
      hideTomb(); tBoss.group.visible = tAst.group.visible = true;
      tBoss.at(-0.62, sandH + 0.18, -1.8); tAst.at(0.68, sandH + 0.18, -1.75);
      tBoss.set({ mood: 'panic', legs: 'crouch', armL: [130, 15], armR: [135, 18], sweat: true, bob: Math.sin(t * 14) * 10, blink: blink(t) });
      tAst.set({ mood: 'neutral', legs: 'stand', armL: [15, 10], armR: [80, 35], look: [-0.4, 0], blink: blink(t, 1.1) });
      const rig = CAM.lowAngle([0.1, 0.55, 2.25], [0, 1.35, -1.8], eio(lt / d), 0.85, 45);
      shootRig(E, TOMB.scene, cam, rig, [tBoss, tAst], LOOK_PRESETS.battleDark, 0.22, t);
      blit();
      drawParticles(t, 'dust', 34);
      const secLeft = Math.max(41, 45 - Math.floor(lt * 1.1));
      drawGlassCard(540, 270, 790, 165, `${secLeft} SECONDS TO LIVE`, ['2,000 TONS OF SAND INCOMING', 'LEVERS: SUN vs MOON'], clamp(lt * 3), { accent: '#EF4444', tag: 'CRITICAL' });
    } });
    cue(st + 0.04, 'thud'); cue(Wd('forty', 0), 'alarm', { dur: 1.2 }); }

  // S02 (Line 1): Flashback "Two minutes earlier, Boss ignored 7 warning seals..."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'CAM.pushIn on Boss snatching golden scarab past red warning seals', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const grabbed = k > 0.45;
      TOMB.scarab.visible = !grabbed;
      TOMB.update(t, { doorClose: 0, sandH: 0, pouring: false });
      hideTomb(); tBoss.group.visible = true;
      tBoss.at(-0.98, 0, -2.95);
      tBoss.set({
        mood: 'smug', legs: 'lunge', armR: [grabbed ? 115 : 88, 25], holdR: grabbed ? EPROPS.scarab : null,
        smearR: k > 0.35 && k < 0.6 ? 0.9 : 0, v: grabbed ? 'sc1' : 'sc0', look: [-0.3, 0.2], blink: blink(t),
      });
      const rig = CAM.pushIn([0.2, 1.75, 1.35], [-0.45, 1.55, 0.25], [-1.15, 1.2, -2.95], k, 46, 38);
      shootRig(E, TOMB.scene, cam, rig, [tBoss], LOOK_PRESETS.flashback, 0, t);
      blit();
      drawParticles(t, 'dust', 20);
      drawEmotionFX(340, 560, 'shock', t);
      drawPopupStat('7 RED WARNING SEALS IGNORED', 540, 265, clamp(lt * 3), '#DC2626');
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'whoosh'); cue(Wd('grabbed', 1), 'pop'); }

  // S03 (Line 2): Competitor OTS "Enjoy your dusty museum, old man!"
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'CAM.ots past Boss Top Hat toward smug Competitor in corridor', draw(lt, d, t, blit) {
      TOMB.scarab.visible = false;
      TOMB.update(t, { doorClose: 0.15, sandH: 0, pouring: false });
      hideTomb(); tBoss.group.visible = tComp.group.visible = true;
      tBoss.at(-0.72, 0, -3.4); tComp.at(0.15, 0, -6.3);
      tBoss.set({ mood: 'shock', holdR: EPROPS.scarab, v: 'sc1', armR: [65, 20], look: [0.3, -0.1] });
      tComp.set({ mood: 'evil', armL: [110, 20], armR: [55, 15], talk: spkTalk(t, 'competitor'), look: [-0.2, 0.1], blink: blink(t) });
      const rig = CAM.ots([-0.72, 1.55, -3.4], [0.15, 1.25, -6.3], lt / d, 0.2, 1);
      shootRig(E, TOMB.scene, cam, rig, [tBoss, tComp], LOOK_PRESETS.action, 0, t);
      blit();
      drawWhipBlur(lt / 0.13, 'right');
    } });
    cue(st, 'slide'); cue(Wd('Cairo', 2), 'pop'); }

  // S04 (Line 3): Granite slab slams shut + sand pours -> CAM.whipPan
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'CAM.whipPan from granite door slam across to shocked Boss & Assistant', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const slamK = clamp(lt / 0.35);
      TOMB.update(t, { doorClose: slamK, sandH: clamp(k - 0.35) * 0.15, pouring: k > 0.32 });
      hideTomb(); tBoss.group.visible = tAst.group.visible = true;
      tBoss.at(-0.65, 0.18, -2.0); tAst.at(0.75, 0.18, -1.9);
      tBoss.set({ mood: 'shock', armL: [125, 15], armR: [125, 15], sweat: true, look: [0, -0.3] });
      tAst.set({ mood: 'neutral', armL: [18, 8], armR: [45, 25], look: [0, -0.4], blink: blink(t) });
      const rig = CAM.whipPan([0.0, 1.65, 1.35], [0, 2.2, -5.5], [0.0, 1.35, -2.0], k, 0.08);
      const trauma = k > 0.22 && k < 0.55 ? 0.72 * (1 - (k - 0.22) / 0.33) : 0;
      const flash = k > 0.24 && k < 0.31 ? 0.65 : 0;
      shootRig(E, TOMB.scene, cam, rig, [tBoss, tAst], { ...LOOK_PRESETS.battleDark, flash }, trauma, t);
      blit();
      drawParticles(t, 'dust', 36);
      if (k > 0.25 && k < 0.6) drawHitBurst(540, 620, (k - 0.25) / 0.35, 'SLAM!', '#FACC15');
    } });
    cue(st + 0.22, 'slam'); cue(Wd('sand', 3), 'sizzle', { dur: 1.0 }); }

  // S05 (Line 4): CAM.twoShot "Assistant! Pull one of the levers! Sun or Moon?!"
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'CAM.twoShot Boss panicking left vs Assistant calm right', draw(lt, d, t, blit) {
      TOMB.update(t, { doorClose: 1, sandH: 0.14, pouring: true });
      hideTomb(); tBoss.group.visible = tAst.group.visible = true;
      tBoss.at(-0.75, 0.32, -1.9); tAst.at(0.75, 0.32, -1.8);
      tBoss.set({ mood: 'panic', talk: spkTalk(t, 'boss'), armL: [120, 20], armR: [130, 18], sweat: true, headTilt: Math.sin(t * 16) * 5 });
      tAst.set({ mood: 'neutral', armR: [75, 18], look: [0.6, 0], blink: blink(t) });
      const rig = CAM.twoShot([-0.75, 0.32, -1.9], [0.75, 0.32, -1.8], lt / d, 4.45, 0.35);
      shootRig(E, TOMB.scene, cam, rig, [tBoss, tAst], LOOK_PRESETS.comedy, 0.1, t);
      blit();
      drawParticles(t, 'dust', 30);
      drawPopupStat('SUN OR MOON LEVER?!', 540, 265, clamp(lt * 3.5), '#F59E0B', '#111827');
    } });
    cue(st, 'boing'); }

  // S06 (Line 5): CAM.sideTracking "Let's go with Moon!" (Boss lunges & yanks lever!)
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'CAM.sideTracking Boss lunging right to yank Moon lever', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      TOMB.update(t, { doorClose: 1, sandH: 0.18, moonPull: eo(clamp((k - 0.35) * 2.5)), pouring: true });
      hideTomb(); tBoss.group.visible = true;
      const bx = lerp(0.1, 1.45, eo(k));
      tBoss.at(bx, 0.35, -2.05);
      tBoss.set({
        mood: 'rage', legs: 'lunge', talk: spkTalk(t, 'boss'),
        armR: [118, 22], punchR: k > 0.3 ? 0.85 : 0.2, smearR: k > 0.25 && k < 0.7 ? 0.95 : 0,
        armL: [65, 25], lean: 14,
      });
      const rig = CAM.sideTracking([0.1, 0.35, -2.05], [1.45, 0.35, -2.05], [-0.45, 1.45, 3.35], k, 40);
      shootRig(E, TOMB.scene, cam, rig, [tBoss], LOOK_PRESETS.action, k > 0.45 ? 0.3 : 0, t);
      blit();
      drawActionLines(t, 0.7, '#FACC15');
      drawWhipBlur(lt / 0.12, 'right');
    } });
    cue(st, 'whoosh'); cue(Wd('Moon', 5), 'thud'); }

  // S07 (Line 6): Wrong lever! Sand chute doubles!
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'hit burst WRONG! + 2x sand torrent pouring faster', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      TOMB.update(t, { doorClose: 1, sandH: 0.2 + k * 0.22, moonPull: 1, pouring: true, streamMult: 2.15 });
      hideTomb(); tBoss.group.visible = tAst.group.visible = true;
      tBoss.at(0.68, 0.38 + k * 0.22, -2.05); tAst.at(-0.55, 0.38 + k * 0.22, -1.85);
      tBoss.set({ mood: 'shock', legs: 'knockback', armL: [130, 10], armR: [130, 10], sweat: true });
      tAst.set({ mood: 'neutral', armR: [35, 15], look: [0.5, -0.3] });
      const rig = CAM.pushOut([0.25, 1.55, 1.25], [0.05, 1.82, 2.55], [0.05, 1.35, -2.0], k, 40, 48);
      shootRig(E, TOMB.scene, cam, rig, [tBoss, tAst], { ...LOOK_PRESETS.battleDark, chromatic: k < 0.45 ? 0.85 : 0.2, flash: k < 0.12 ? 0.55 : 0 }, 0.85 * (1 - k * 0.6), t);
      blit();
      drawActionLines(t, 0.9, '#EF4444');
      drawHitBurst(680, 740, clamp(lt / 0.65), 'WRONG!', '#EF4444');
      drawGlassCard(540, 265, 760, 140, '2X SAND OVERLOAD', ['MAIN CHUTE JAMMED WIDE OPEN'], clamp(lt * 3), { accent: '#EF4444', tag: 'ALERT' });
    } });
    cue(st, 'slam'); cue(st + 0.15, 'alarm', { dur: 1.0 }); }

  // S08 (Line 7): Boss screams "We're going to be buried alive!" -> CAM.reverseTracking
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'CAM.reverseTracking ahead of frantic rising sand & Boss panic', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const sh = 0.44 + k * 0.16;
      TOMB.update(t, { doorClose: 1, sandH: sh, moonPull: 1, pouring: true, streamMult: 2.0 });
      hideTomb(); tBoss.group.visible = true;
      const bz = lerp(-2.1, -1.25, k);
      tBoss.at(-0.2, sh + 0.12, bz);
      tBoss.set({ mood: 'panic', legs: 'run', phase: t * 14, talk: spkTalk(t, 'boss'), armL: [135, 12], armR: [140, 10], sweat: true });
      const rig = CAM.reverseTracking([-0.2, sh + 0.12, -2.1], [-0.2, sh + 0.12, -1.25], 2.55, 1.65 + sh * 0.4, k, 43);
      shootRig(E, TOMB.scene, cam, rig, [tBoss], LOOK_PRESETS.battleDark, 0.32, t);
      blit();
      drawParticles(t, 'dust', 38);
      drawEmotionFX(540, 480, 'panic', t);
    } });
    cue(st, 'whoosh'); }

  // S09 (Line 8): Assistant deadpan signature joke ("At this angle, skeletons remarkably balanced")
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'CAM.pushIn tight on calm Assistant measuring 47 degrees with tape measure', draw(lt, d, t, blit) {
      TOMB.update(t, { doorClose: 1, sandH: 0.62, moonPull: 1, pouring: true, streamMult: 1.8 });
      hideTomb(); tAst.group.visible = true;
      tAst.at(-0.55, 0.72, -1.85);
      tAst.set({ mood: 'neutral', legs: 'stand', armR: [95, 22], holdR: EPROPS.tapeMeasure, v: 'tm1', talk: spkTalk(t, 'assistant'), look: [0.1, 0], blink: blink(t) });
      const rig = CAM.pushIn([0.05, 1.95, 1.25], [-0.18, 2.02, 0.45], [-0.25, 1.92, -1.85], lt / d, 42, 34);
      shootRig(E, TOMB.scene, cam, rig, [tAst], LOOK_PRESETS.comedy, 0, t);
      blit();
      drawGlassCard(760, 410, 440, 205, '47° BURIAL', ['SURVIVAL: 0%', 'SYMMETRY: 100%'], clamp((lt - 0.15) * 2.5), { accent: '#38BDF8', tag: 'MATH' });
      drawWhipBlur(lt / 0.12, 'left');
    } });
    cue(st, 'ding'); cue(Wd('angle', 8), 'tock'); }

  // S10 (Line 9): Boss furious OTS ("Is that supposed to help?!")
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'CAM.ots past calm Assistant shoulder onto raging Boss', draw(lt, d, t, blit) {
      TOMB.update(t, { doorClose: 1, sandH: 0.65, moonPull: 1, pouring: true, streamMult: 1.8 });
      hideTomb(); tBoss.group.visible = tAst.group.visible = true;
      tAst.at(0.55, 0.75, -1.35); tBoss.at(-0.45, 0.75, -2.55);
      tAst.set({ mood: 'neutral', holdR: EPROPS.tapeMeasure, v: 'tm1' });
      tBoss.set({ mood: 'rage', talk: spkTalk(t, 'boss'), armL: [120, -10], armR: [120, -10], headTilt: -7, look: [0.3, 0] });
      const rig = CAM.ots([0.55, 2.15, -1.35], [-0.45, 2.02, -2.55], lt / d, 0.16, -1);
      shootRig(E, TOMB.scene, cam, rig, [tAst, tBoss], LOOK_PRESETS.action, 0.25, t);
      blit();
      drawEmotionFX(380, 450, 'rage', t);
    } });
    cue(st, 'thud'); }

  // S11 (Line 10): Re-Hook CAM.pov ("Wait, Sir. Look down. Dust blowing UP!")
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'CAM.pov tilting down at wooden floor cracks with cyan rising airflow', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      TOMB.update(t, { doorClose: 1, sandH: 0.68 + k * 0.15, moonPull: 1, pouring: true, streamMult: 1.5 });
      hideTomb(); tAst.group.visible = true;
      tAst.at(0.35, 0.78 + k * 0.15, -2.1);
      tAst.set({ mood: 'sly', armR: [45, 35], talk: spkTalk(t, 'assistant'), look: [0, 0.65], blink: blink(t) });
      const rig = CAM.pov([-0.3, 2.25, 0.35], [-0.1, 1.95, 0.15], [0.1, 1.2 + k * 0.7, -2.1], k, t, 0.025);
      shootRig(E, TOMB.scene, cam, rig, [tAst], LOOK_PRESETS.suspense, 0, t);
      blit();
      drawSlashArc(340, 1280, 390, 820, (t * 1.4) % 1, '#38BDF8');
      drawSlashArc(720, 1300, 660, 840, ((t * 1.4) + 0.5) % 1, '#38BDF8');
      drawPopupStat('AIRFLOW GOING UP?!', 540, 275, clamp((lt - 0.35) * 3.5), '#0284C7');
      drawWhipBlur(lt / 0.12, 'down');
    } });
    cue(Wd('down', 10), 'sparkle'); }

  // S12 (Line 11): 3-Color Graphic Blueprint Twist ("Counterweight shaft!")
  { const st = cut(11);
    add({ id: 'S12', at: st, note: '2D graphic schematic revealing sand counterweight elevator mechanism', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      drawCutawayPoster('HIDDEN ELEVATOR', 'SAND LIFTS THE FLOOR', {
        bg: '#0E1422', accent: '#EAB308', fg: '#FFFDF7', k: clamp(lt * 2.5), titleY: 280, subY: 370,
        drawArt(g, sc) {
          g.save(); g.translate(540, 890); g.scale(sc, sc);
          // Outer U-tube stone walls
          g.strokeStyle = '#FFFDF7'; g.lineWidth = 10; g.fillStyle = '#1E293B';
          g.fillRect(-260, -240, 520, 440); g.strokeRect(-260, -240, 520, 440);
          // Falling sand on left pushing central raft UP on right!
          const lift = eo(clamp((k - 0.15) * 1.3)) * 180;
          g.fillStyle = '#EAB308';
          g.fillRect(-230, -190, 120, 360);
          g.fillRect(-230, 80, 460, 90);
          // Wooden raft rising up right shaft
          g.fillStyle = '#8B5A2B'; g.strokeStyle = '#FFFDF7'; g.lineWidth = 6;
          g.fillRect(-20, 40 - lift, 220, 32); g.strokeRect(-20, 40 - lift, 220, 32);
          // Up arrows
          g.fillStyle = '#38BDF8'; g.font = '900 72px Inter'; g.textAlign = 'center';
          g.fillText('▲ UP ▲', 90, -20 - lift);
          g.restore();
        },
      });
      drawWhipBlur(lt / 0.13, 'radial', '#EAB308');
    } });
    cue(st, 'whoosh'); cue(Wd('counterweight', 11), 'ding'); }

  // S13 (Line 12): Exterior Cairo Camp CAM.sCurveTracking ("Nobody survives a 3,000-yr curse—")
  { const st = cut(12);
    add({ id: 'S13', at: st, note: 'CAM.sCurveTracking around gloating Competitor outside pyramid hatch', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      DESERT.update(0);
      hideDesert(); dComp.group.visible = true;
      dComp.at(-0.55, 0, -1.6);
      dComp.set({ mood: 'smug', armR: [85, 25], holdR: PROPS.cash(3), v: 'c3', talk: spkTalk(t, 'competitor'), look: [-0.2, 0], blink: blink(t) });
      const rig = CAM.sCurveTracking([1.6, 1.45, 2.2], [0.8, 1.55, 0.8], [-1.3, 1.45, 0.2], [-0.8, 1.48, 1.4], [-0.4, 1.15, -2.0], [-0.3, 1.25, -2.4], k, 41);
      shootRig(E, DESERT.scene, cam, rig, [dComp], LOOK_PRESETS.sunny, k > 0.7 ? 0.18 : 0, t);
      blit();
      drawWhipBlur(lt / 0.13, 'up');
    } });
    cue(st, 'slide'); }

  // S14 (Line 13): BOOM! Skylight blasts open behind Competitor!
  { const st = cut(13);
    add({ id: 'S14', at: st, note: 'Hatch blasts open! Boss & Assistant burst up while Competitor panics', draw(lt, d, t, blit) {
      const k = clamp(lt / d);
      const popK = eo(clamp(k * 2.2));
      DESERT.update(popK);
      hideDesert(); dBoss.group.visible = dAst.group.visible = dComp.group.visible = true;
      const airY = Math.sin(clamp(k * 1.3) * Math.PI) * 1.15;
      dBoss.at(-0.75, airY, -3.1); dAst.at(0.65, airY, -3.1);
      dComp.at(-0.2, 0, -0.65);
      dBoss.set({ mood: 'laugh', legs: k < 0.7 ? 'jump' : 'stand', armL: [135, 10], armR: [135, 10], holdR: EPROPS.scarab, v: 'sc2' });
      dAst.set({ mood: 'neutral', legs: k < 0.7 ? 'jump' : 'stand', armL: [15, 5], armR: [15, 5] });
      dComp.set({ mood: 'ko', legs: 'knockback', armL: [120, 20], armR: [125, 20], sweat: true });
      const rig = CAM.lowAngle([0.1, 0.5, 2.4], [0, 1.4, -2.5], k, 0.65, 48);
      shootRig(E, DESERT.scene, cam, rig, [dBoss, dAst, dComp], { ...LOOK_PRESETS.action, flash: k < 0.16 ? 0.75 : 0, chromatic: k < 0.35 ? 0.8 : 0 }, k < 0.5 ? 0.9 * (1 - k * 2) : 0, t);
      blit();
      drawParticles(t, 'dust', 32);
      drawActionLines(t, 0.85, '#FACC15');
      if (k < 0.75) drawHitBurst(540, 560, k / 0.75, 'BOOM!', '#FACC15');
    } });
    cue(st, 'slam'); cue(st + 0.1, 'boing'); }

  // S15 (Lines 14-15): Boss smug + Assistant "Pure engineering" -> CAM.craneOut
  { const st = cut(14);
    add({ id: 'S15', at: st, note: 'CAM.craneOut over desert pyramid as Boss brags and Assistant sighs', draw(lt, d, t, blit) {
      const l15 = L(15);
      const totD = Le(15) - st;
      const k = clamp((t - st) / Math.max(0.5, totD));
      DESERT.update(1);
      hideDesert(); dBoss.group.visible = dAst.group.visible = dComp.group.visible = true;
      dBoss.at(-0.65, 0, -2.2); dAst.at(0.65, 0, -2.2); dComp.at(1.75, 0, -1.2);
      dBoss.set({ mood: 'smug', talk: spkTalk(t, 'boss'), armL: [40, 25], armR: [115, 18], holdR: EPROPS.scarab, v: 'sc2', look: [0.3, 0], blink: blink(t) });
      dAst.set({ mood: t >= l15 ? 'tired' : 'neutral', talk: spkTalk(t, 'assistant'), armL: [15, 5], armR: [30, 35], look: [-0.4, 0], blink: blink(t, 0.8) });
      dComp.set({ mood: 'dizzy', legs: 'sit', armL: [25, 25], armR: [25, 25] });
      const rig = CAM.craneOut([0.0, 1.55, 1.85], [0.4, 4.1, 7.2], [0, 1.25, -2.2], [0, 1.8, -5.0], k, 45);
      shootRig(E, DESERT.scene, cam, rig, [dBoss, dAst, dComp], LOOK_PRESETS.comedy, 0, t);
      blit();
      drawGlassCard(540, 265, 790, 150, 'SUN OR MOON LEVER?', ['EPISODE 2: DINOSAURS OR OUTER SPACE? COMMENT!'], clamp((k - 0.35) * 2.5), { accent: '#38BDF8', tag: 'EPISODE 1' });
    } });
    cue(st, 'ding'); cue(Wd('Pure', 15), 'pop'); }

  return { shots: S, cues: CUES };
}
