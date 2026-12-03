// MARY CELESTE PART 1 (v2) — Upgraded Tall Tale + Motion Graphics + Multi-Plane Framing
import * as THREE from 'three';
import { ctx, clamp, lerp, seg, eo, eio, eob } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera } from './core/engine.js';
import { PROPS } from './core/toon.js';
import {
  drawWhipBlur, drawCutawayPoster, drawRadarCard, drawUiMonitor, drawThoughtBubble, drawPopupStat,
} from './core/mg.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCabin, makeHold, drawBadge, drawStamp, drawPaperRoute,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(42);
  const LOOK = {
    sea:   { bloom: 0.28, aperture: 0.0007, maxblur: 0.0045, fov: 44, warm: -0.01, sat: 1.10 },
    hold:  { bloom: 0.25, aperture: 0.0008, maxblur: 0.005, fov: 42, warm: 0.04, sat: 1.12 },
    cabin: { bloom: 0.28, aperture: 0.0008, maxblur: 0.005, fov: 40, warm: 0.05, sat: 1.14 },
  };
  const shoot = (scene, people, from, to, at, at2, k, look, focus) => {
    if (cam.fov !== (look.fov || 40)) { cam.fov = look.fov || 40; cam.updateProjectionMatrix(); }
    cam.position.copy(mix(from, to, k));
    cam.lookAt(at2 ? mix(at, at2, k) : at);
    people.forEach((p) => p.face(cam));
    E.render(scene, cam, { ...look, focus: focus ?? cam.position.distanceTo(at2 ? mix(at, at2, k) : at) });
  };

  // Sets & Cast (cel-shaded thick limbs + gloves enabled via LOOK in nautical_kit.js)
  const SEA = makeOceanShip(E, { twilight: true });
  const HOLD = makeHold(E);
  const CABIN = makeCabin(E);

  const dev = person('deveau');
  const peekL = person('sailor', { height: 1.72 });
  const peekR = person('sailor', { height: 1.72 });
  SEA.scene.add(dev.group, peekL.group, peekR.group);

  const holdDev = person('deveau');
  HOLD.scene.add(holdDev.group);

  const cabDev = person('deveau');
  const cabBriggs = person('briggs'), cabSarah = person('sarah'), cabSophia = person('sophia', { height: 1.4 });
  CABIN.scene.add(cabDev.group, cabBriggs.group, cabSarah.group, cabSophia.group);

  const hideSeaPeople = () => { dev.group.visible = peekL.group.visible = peekR.group.visible = false; };

  // S01 — Multi-plane foreground peeking hook + puffy thought "?" bubble
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'multi-plane foreground sailors peeking in corners at drifting Mary Celeste + thought bubble', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.032 }); hideSeaPeople();
      peekL.group.visible = peekR.group.visible = true;
      peekL.at(-0.78, 0.06, 4.95); peekR.at(0.76, 0.04, 4.88);
      peekL.set({ mood: 'shock', look: [0.35, -0.4], armL: [115, 25], armR: [55, 20], lean: 8, blink: blink(t) });
      peekR.set({ mood: 'worried', flip: true, look: [-0.35, -0.3], armR: [120, 20], holdR: PROPS.book('LOG?', 1), v: 'q1', lean: -6, blink: blink(t, 1.3) });
      shoot(SEA.scene, [peekL, peekR], V3(-0.35, 1.68, 7.95), V3(0.15, 1.65, 7.15), V3(0, 1.45, -2.5), V3(0, 1.48, -2.0), eio(lt / d), LOOK.sea, 3.6);
      blit();
      drawThoughtBubble(790, 560, 114, clamp((lt - 0.15) * 4), (g) => {
        g.fillStyle = '#D93829'; g.font = '900 128px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText('?', 0, 8);
      });
      drawBadge('1872 · WHY ABANDON A GOOD SHIP?', 215, '#D93829');
    } });
    cue(st + 0.04, 'whoosh'); cue(st + 0.25, 'pop'); }

  // S02 — Directional whip-blur into Paper Atlas route (Dec 4, 1872)
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'whip-blur into Paper Atlas Atlantic map NY -> Azores', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.025 }); hideSeaPeople();
      shoot(SEA.scene, [], V3(1.5, 4.0, 8.2), V3(0.4, 3.3, 6.2), V3(0, 1.2, -3.0), null, eio(lt / d), LOOK.sea);
      blit();
      drawPaperRoute(clamp(lt / (d * 0.85)), 1);
      drawBadge('DEC 4, 1872 · 400 MI EAST OF AZORES', 210, '#1F2A3A');
      drawWhipBlur(lt / 0.15, 'left');
    } });
    cue(st, 'slide'); cue(Wd('four', 1), 'pop'); }

  // S03 — Extreme low-angle up-tilt at empty rotating wheel & billowing sails
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'extreme low-angle look-up at spinning empty helm & sails', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); SEA.wheel.rotation.z = Math.sin(t * 1.6) * 0.42; hideSeaPeople();
      shoot(SEA.scene, [], V3(1.15, 0.95, 3.4), V3(0.45, 1.38, 2.25), V3(0, 1.35, 1.6), V3(0, 2.65, -2.0), eio(lt / d), LOOK.sea);
      blit();
      drawPopupStat('NO HELMSMAN AT WHEEL', 540, 270, clamp((lt - 0.3) * 4), '#1E2D42');
      drawWhipBlur(lt / 0.14, 'right');
    } });
    cue(st, 'whoosh'); cue(st + 0.35, 'pop'); }

  // S04 — Cel-shaded gloved Deveau boards into eerie deck silence
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'gloved First Mate Deveau stepping on deck with lantern, mood jump on silence', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.02 }); hideSeaPeople(); dev.group.visible = true;
      const hitSilence = t >= Wd('silence', 3);
      dev.at(-0.18, 0, -1.6);
      dev.set({
        mood: hitSilence ? 'shock' : 'worried', sweat: hitSilence,
        armR: [102, 28], holdR: NPROPS.lantern, v: 'l1', armL: [48, 18],
        look: [Math.sin(t * 2.4) * 0.65, 0], blink: blink(t), bob: Math.sin(t * 4) * 8,
      });
      shoot(SEA.scene, [dev], V3(0.68, 1.5, 1.75), V3(0.08, 1.52, 0.95), V3(-0.18, 1.25, -1.6), null, eio(lt / d), LOOK.sea);
      blit();
      if (hitSilence) drawPopupStat('DEAD SILENCE', 540, 285, clamp((t - Wd('silence', 3)) * 5), '#8F3224');
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'whoosh'); cue(Wd('silence', 3), 'thud'); }

  // S05 — Animated Radar Stat Card over cargo hold (Ship stats maxed out green)
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'radial whip-blur into Hold + animated radar stat dossier card', draw(lt, d, t, blit) {
      HOLD.update(t, 0.08, 0.14); holdDev.at(0.32, 0.0, -1.65);
      holdDev.set({ mood: 'shock', armR: [110, 28], holdR: NPROPS.lantern, v: 'lh', armL: [40, 12], look: [-0.45, -0.35], blink: blink(t) });
      shoot(HOLD.scene, [holdDev], V3(-0.35, 1.5, 1.45), V3(0.05, 1.48, 0.95), V3(0.05, 1.2, -2.0), null, eio(lt / d), LOOK.hold);
      blit();
      drawRadarCard('SHIP CONDITION DOSSIER', [
        { label: 'HULL', val: 0.98, sub: 'DRY' },
        { label: 'CARGO', val: 1.0, sub: '1,701' },
        { label: 'FOOD', val: 0.95, sub: '6 MOS' },
        { label: 'WATER', val: 0.96, sub: 'FULL' },
        { label: 'GEAR', val: 0.92, sub: 'NEAT' },
      ], clamp((lt - 0.12) / (d * 0.42)), { x: 540, y: 495, w: 780, h: 500, col: '#22C55E', fill: 'rgba(34,197,94,0.28)' });
      drawWhipBlur(lt / 0.15, 'radial');
    } });
    cue(st, 'whoosh'); cue(Wd('maxed', 4), 'ding'); }

  // S06 — Split 2-beat: untouched alcohol barrels -> folded deck chests & water
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'fast cut: untouched hold barrels into folded supplies & fresh water on deck', draw(lt, d, t, blit) {
      const k2 = lt / d;
      if (k2 < 0.47) {
        HOLD.update(t, 0.08, 0.14); holdDev.at(0.25, 0, -1.6);
        holdDev.set({ mood: 'neutral', armR: [95, 22], holdR: NPROPS.lantern, v: 'lh2', armL: [28, 12], look: [-0.6, 0.2] });
        shoot(HOLD.scene, [holdDev], V3(-0.4, 1.5, 1.2), V3(0.1, 1.45, 0.75), V3(-0.2, 1.0, -2.1), null, eio(k2 / 0.47), LOOK.hold);
        blit();
        drawPopupStat('1,701 ALCOHOL BARRELS · INTACT', 540, 265, clamp(lt * 4), '#2E6B4E');
      } else {
        SEA.update(t, { roll: 0.02 }); hideSeaPeople(); dev.group.visible = true;
        dev.at(0.38, 0, -1.25);
        dev.set({ mood: 'happy', armL: [72, 22], holdL: PROPS.paper('6 MO FOOD'), v: 'fd', armR: [35, 12], blink: blink(t) });
        shoot(SEA.scene, [dev], V3(-1.25, 1.62, 1.85), V3(-0.35, 1.5, 1.25), V3(0.2, 1.15, -1.5), null, eio((k2 - 0.47) / 0.53), LOOK.sea);
        blit();
        drawPopupStat('6 MOS FOOD · WATER · WARM COATS', 540, 265, clamp((lt - d * 0.47) * 4), '#253C59');
        drawWhipBlur((lt - d * 0.47) / 0.13, 'right');
      }
    } });
    cue(st, 'whoosh'); cue(Wd('food', 5), 'pop'); }

  // S07 — Overhead high-angle desk framing on Captain Briggs's open logbook
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'overhead desk push-in on open logbook + Deveau peeking across', draw(lt, d, t, blit) {
      cabBriggs.group.visible = cabSarah.group.visible = cabSophia.group.visible = false;
      cabDev.group.visible = true; cabDev.at(-0.46, 0, -2.5);
      cabDev.set({ mood: 'worried', armR: [92, 24], look: [0.55, 0.45], blink: blink(t) });
      shoot(CABIN.scene, [cabDev], V3(0.32, 2.15, 0.25), V3(0.12, 1.85, -0.35), V3(0.0, 1.05, -2.75), null, eio(lt / d), LOOK.cabin);
      blit();
      drawStamp('LOGBOOK CALMLY OPEN', clamp((t - Wd('open', 6)) / 0.25 + 0.55), '#253C59', 295, -0.05);
      drawWhipBlur(lt / 0.14, 'down');
    } });
    cue(st, 'whoosh'); cue(Wd('open', 6), 'pop'); }

  // S08 — Ghost portrait of Briggs, Sarah & little gloved Sophia fading to slate
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'Briggs Sarah & Sophia ghost family beat fading out', draw(lt, d, t, blit) {
      cabDev.group.visible = false;
      cabBriggs.group.visible = cabSarah.group.visible = cabSophia.group.visible = true;
      cabBriggs.at(-0.52, 0, -2.55); cabSarah.at(0.1, 0, -2.6); cabSophia.at(0.55, 0, -2.35);
      const fade = clamp(1 - seg(lt, d * 0.4, d * 0.88));
      [cabBriggs, cabSarah, cabSophia].forEach((p, idx) => {
        p.set({ mood: 'sad', armR: idx === 2 ? [95, 22] : [28, 12], holdR: idx === 2 ? NPROPS.toyShip : null, v: 'ty', blink: blink(t, idx) });
        p.tint(fade > 0.35 ? '#FFFFFF' : '#587496');
      });
      shoot(CABIN.scene, [cabBriggs, cabSarah, cabSophia], V3(0.0, 1.62, 1.55), V3(0.0, 1.54, 0.95), V3(0.0, 1.18, -2.55), null, eio(lt / d), LOOK.cabin);
      blit();
      drawPopupStat('10 SOULS VANISHED · INCL. SOPHIA (2)', 540, 250, clamp(lt * 3), '#8F3224');
      drawWhipBlur(lt / 0.14, 'radial');
    } });
    cue(st, 'inhale'); cue(Wd('Sophia', 7), 'thud'); }

  // S09 — Angled Curved UI Browser / Inventory Audit Screen (3 items missing)
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'tilted UI inventory audit monitor showing Sextant Clock Lifeboat missing over empty davits', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); hideSeaPeople();
      shoot(SEA.scene, [], V3(-1.3, 1.85, 2.3), V3(-1.95, 1.75, 1.0), V3(-2.8, 1.25, -0.7), null, eio(lt / d), LOOK.sea);
      blit();
      drawUiMonitor('ship-log://mary-celeste/audit', 'SHIP MANIFEST · AUDIT', [
        { label: 'CARGO & RATIONS', tag: '1,701 BARRELS + 6 MOS FOOD', status: 'ok' },
        { label: 'NAVIGATION SEXTANT', tag: 'REMOVED FROM CHART DESK', status: 'missing' },
        { label: 'SHIP CHRONOMETER', tag: 'MISSING FROM CABIN', status: 'missing' },
        { label: 'SINGLE LIFEBOAT', tag: 'DETACHED AT STERN DAVITS', status: 'missing' },
      ], clamp((lt - 0.1) / (d * 0.7)), { x: 540, y: 650, w: 860, h: 610, tilt: -0.022 });
      drawWhipBlur(lt / 0.14, 'left');
    } });
    cue(st, 'slide'); cue(Wd('lifeboat', 8), 'slam'); }

  // S10 — Bold 3-Color Graphic Cutaway Poster ("CHOSE TO LEAVE")
  { const st = cut(9);
    add({ id: 'S10', at: st, note: '3-color red black white cutaway silhouette of intentional lifeboat departure', draw(lt, d, t, blit) {
      // Skip 3D visual fatigue with crisp bold 2D cutaway
      const k = clamp(lt / 0.35);
      drawCutawayPoster('CHOSE TO LEAVE', 'INTENTIONAL ABANDONMENT', {
        bg: '#10131C', accent: '#D93829', fg: '#FFFDF7', k, titleY: 290, subY: 382,
        drawArt(g, sc) {
          g.save();
          g.translate(540, 860);
          g.scale(sc, sc);
          // Stylized silhouette lifeboat + standing captain pointing toward horizon
          g.fillStyle = '#090B10'; g.strokeStyle = '#FFFDF7'; g.lineWidth = 10;
          g.beginPath(); g.moveTo(-280, 40); g.lineTo(280, 40); g.quadraticCurveTo(210, 145, 0, 145); g.quadraticCurveTo(-210, 145, -280, 40); g.closePath();
          g.fill(); g.stroke();
          // Silhouette silhouettes
          [[-120, -20, 0.95], [-10, -45, 1.12], [105, -18, 0.92]].forEach(([px, py, ps]) => {
            g.save(); g.translate(px, py); g.scale(ps, ps);
            g.fillStyle = '#FFFDF7';
            g.beginPath(); g.arc(0, -108, 36, 0, Math.PI * 2); g.fill();
            g.beginPath(); g.roundRect(-28, -68, 56, 112, 22); g.fill();
            g.restore();
          });
          g.restore();
        },
      });
      if (t >= Wd('chose', 9)) drawStamp('NO STRUGGLE', clamp((t - Wd('chose', 9)) / 0.18), '#FFFDF7', 1120, -0.07);
      drawWhipBlur(lt / 0.12, 'radial', '#D93829');
    } });
    cue(st, 'thud'); cue(Wd('chose', 9), 'stamp'); }

  // S11 — Final dramatic pullback + foreground wide-eyed Deveau teasing Part 2
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'pull back across dark empty brigantine with shocked Deveau teasing Part 2', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); hideSeaPeople(); dev.group.visible = true;
      dev.at(0.1, 0, 1.8);
      dev.set({ mood: 'shock', sweat: true, armL: [120, 15], armR: [120, 15], blink: blink(t) });
      shoot(SEA.scene, [dev], V3(0.0, 1.65, 3.6), V3(0.25, 2.9, 8.8), V3(0, 1.35, -2.2), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('PART 2: MURDER ACCUSATION', 260, '#D93829');
      drawWhipBlur(lt / 0.14, 'radial');
    } });
    cue(st, 'whoosh'); }

  return { shots: S, cues: CUES };
}
