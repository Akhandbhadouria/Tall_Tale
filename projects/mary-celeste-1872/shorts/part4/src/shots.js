// MARY CELESTE PART 4 — Inside the Dark Hold, Nov 25 (9:16, Tall Tale + Paper Atlas + Cinematic 3D)
import * as THREE from 'three';
import { ctx, clamp, lerp, eo, eio } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera } from './core/engine.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCabin, makeHold, drawBadge, drawStamp, drawPaperRoute,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);
  const LOOK = {
    sea:   { bloom: 0.28, aperture: 0.0008, maxblur: 0.005, fov: 44 },
    cabin: { bloom: 0.28, aperture: 0.001, maxblur: 0.006, fov: 40, warm: 0.04 },
    hold:  { bloom: 0.32, aperture: 0.001, maxblur: 0.006, fov: 42, warm: 0.05 },
  };
  const shoot = (scene, people, from, to, at, at2, k, look, focus) => {
    if (cam.fov !== (look.fov || 40)) { cam.fov = look.fov || 40; cam.updateProjectionMatrix(); }
    cam.position.copy(mix(from, to, k));
    cam.lookAt(at2 ? mix(at, at2, k) : at);
    people.forEach((p) => p.face(cam));
    E.render(scene, cam, { ...look, focus: focus ?? cam.position.distanceTo(at2 ? mix(at, at2, k) : at) });
  };

  const SEA = makeOceanShip(E, { twilight: true });
  const CAB = makeCabin(E);
  const HOLD = makeHold(E);

  const cabBriggs = person('briggs'), cabSophia = person('sophia', { height: 1.4 }), cabSarah = person('sarah');
  CAB.scene.add(cabBriggs.group, cabSophia.group, cabSarah.group);
  const deckBriggs = person('briggs'), deckSailor = person('sailor'), deckSarah = person('sarah'), deckSophia = person('sophia', { height: 1.4 });
  SEA.scene.add(deckBriggs.group, deckSailor.group, deckSarah.group, deckSophia.group);
  const holdBriggs = person('briggs'), holdSailor = person('sailor');
  HOLD.scene.add(holdBriggs.group, holdSailor.group);

  // 0: "Put yourself in Captain Briggs's boots: dark rising water, a broken pump, and your toddler sleeping upstairs."
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'worried Briggs looking toward sleeping toddler Sophia in pitching cabin', draw(lt, d, t, blit) {
      cabSarah.group.visible = false; cabBriggs.group.visible = cabSophia.group.visible = true;
      cabBriggs.at(-0.32, 0, -2.35); cabSophia.at(0.45, 0, -2.55);
      cabBriggs.set({ mood: 'worried', sweat: true, look: [0.7, 0.5], armR: [50, 20], blink: blink(t) });
      cabSophia.set({ mood: 'tired', blink: 1, armR: [20, 15], holdR: NPROPS.toyShip, v: 'ty' });
      shoot(CAB.scene, [cabBriggs, cabSophia], V3(-0.6, 1.62, 1.55), V3(0.05, 1.52, 0.85), V3(0.05, 1.18, -2.4), null, eio(lt / d), LOOK.cabin);
      blit();
      drawBadge('NOV 25 · 10 FT OVER THE HOLD', 255, '#8F3224');
    } });
    cue(st + 0.05, 'whoosh'); }

  // 1: "Rewind to November 25, 1872, near Santa Maria Island in the Azores."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'Paper Atlas Azores marker & pitching storm horizon', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.055 }); [deckBriggs, deckSailor, deckSarah, deckSophia].forEach((p) => (p.group.visible = false));
      shoot(SEA.scene, [], V3(-1.4, 2.5, 7.2), V3(0.3, 2.1, 5.2), V3(0, 1.2, -2.0), null, eio(lt / d), LOOK.sea);
      blit();
      drawPaperRoute(0.65, 1);
      drawBadge('NOV 25, 1872 · SANTA MARIA', 210, '#1F2A3A');
    } });
    cue(st, 'slide'); }

  // 2: "Researcher Anne MacGregor traced logs showing days of fierce Atlantic storms battering the ship."
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'heavy rolling storm deck as exhausted sailor braces wheel', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.075 });
      deckBriggs.group.visible = deckSarah.group.visible = deckSophia.group.visible = false; deckSailor.group.visible = true;
      deckSailor.at(0.15, 0, 1.2);
      deckSailor.set({ mood: 'tired', sweat: true, armL: [95, 25], armR: [95, -25], lean: Math.sin(t * 2) * 8 });
      shoot(SEA.scene, [deckSailor], V3(1.5, 1.65, 4.4), V3(-0.6, 1.75, 3.2), V3(0.1, 1.25, 0.8), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('DAYS OF ATLANTIC STORMS', 255, '#253C59');
    } });
    cue(st, 'whoosh'); }

  // 3: "Heavy debris jammed one bilge pump, forcing exhausted sailors to tear it apart mid-storm."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'sweating sailor pulling apart jammed bilge pump on deck', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.06 });
      deckBriggs.group.visible = deckSarah.group.visible = deckSophia.group.visible = false; deckSailor.group.visible = true;
      deckSailor.at(0.6, 0, -0.45);
      deckSailor.set({ mood: 'angry', sweat: true, armL: [110, 35], armR: [75, -30], lean: -8 });
      shoot(SEA.scene, [deckSailor], V3(1.35, 1.62, 2.3), V3(0.75, 1.52, 1.6), V3(0.75, 1.1, -0.45), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('PUMP JAMMED MID-STORM', 255, '#C83228');
    } });
    cue(Wd('jammed', 3), 'thud'); }

  // 4: "Briggs dropped the sounding rod, and rough waves gave him terrifying water readings."
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'Briggs stares in shock at wet sounding rod measurement', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.06 });
      deckSailor.group.visible = deckSarah.group.visible = deckSophia.group.visible = false; deckBriggs.group.visible = true;
      deckBriggs.at(0, 0, -1.6);
      deckBriggs.set({ mood: 'shock', sweat: true, armR: [115, 25], holdR: NPROPS.rod, v: 'r4', armL: [35, 10] });
      shoot(SEA.scene, [deckBriggs], V3(-0.6, 1.58, 1.4), V3(0.25, 1.55, 0.75), V3(0, 1.25, -1.6), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('FALSE SINKING READING!', 255, '#E2574C');
    } });
    cue(Wd('terrifying', 4), 'ding'); }

  // 5: "Meanwhile, warmer Azores air expanded fumes leaking from those nine red-oak barrels."
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'Cinematic 3D hold filling fast with translucent vapor wisps from red oak barrels', draw(lt, d, t, blit) {
      HOLD.update(t, 0.36, 0.78); holdBriggs.group.visible = holdSailor.group.visible = false;
      shoot(HOLD.scene, [], V3(0.65, 1.5, 1.35), V3(-0.55, 1.35, -0.35), V3(-1.3, 1.0, -2.2), null, eio(lt / d), LOOK.hold);
      blit();
      drawBadge('INVISIBLE VAPOR EXPANDING', 255, '#9E3828');
    } });
    cue(st, 'inhale'); }

  // 6: "Imagine the trap: sharp alcohol smell rising through deck planks, broken pumps, darkness below."
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Briggs holds lantern inside dense smoky hold looking panicked', draw(lt, d, t, blit) {
      HOLD.update(t, 0.38, 0.85); holdSailor.group.visible = false; holdBriggs.group.visible = true;
      holdBriggs.at(0.25, 0.1, -2.1);
      holdBriggs.set({ mood: 'worried', sweat: true, armR: [110, 20], holdR: NPROPS.lantern, v: 'lb', armL: [75, 20], look: [-0.8, 0.1] });
      shoot(HOLD.scene, [holdBriggs], V3(-0.5, 1.52, 1.25), V3(0.2, 1.48, 0.55), V3(0, 1.2, -2.1), null, eio(lt / d), LOOK.hold);
      blit();
    } });
    cue(st, 'heartbeat'); }

  // 7: "One stray lantern spark or sudden pressure roar shakes the floorboards right beneath Briggs's boots."
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'sudden camera shake + hatch jolt as pressure pulse hits hold', draw(lt, d, t, blit) {
      const bang = clamp((t - Wd('shakes', 7)) / 0.25);
      const shake = bang > 0 && bang < 0.9 ? Math.sin(t * 90) * 0.14 : 0;
      HOLD.update(t, 0.38, 1.0); holdSailor.group.visible = false; holdBriggs.group.visible = true;
      holdBriggs.at(0.1, 0.15, -2.15);
      holdBriggs.set({ mood: 'dizzy', sweat: true, legs: 'jump', phase: t * 18, armL: [140, 20], armR: [140, -20] });
      shoot(HOLD.scene, [holdBriggs], V3(shake, 1.55 + shake * 0.5, 1.3), V3(-shake, 1.52, 0.75), V3(0.05, 1.25, -2.15), null, eio(lt / d), LOOK.hold);
      blit();
      if (bang > 0) drawStamp('PRESSURE ROAR!', bang, '#E2574C', 320, -0.08);
    } });
    cue(Wd('shakes', 7), 'slam'); }

  // 8: "In three seconds, a father believes seventeen hundred barrels are moments from blowing apart."
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'Briggs panicked inside cabin shielding terrified family', draw(lt, d, t, blit) {
      cabSarah.group.visible = cabBriggs.group.visible = cabSophia.group.visible = true;
      cabBriggs.at(-0.25, 0, -2.35); cabSarah.at(0.32, 0, -2.4); cabSophia.at(0.68, 0, -2.18);
      cabBriggs.set({ mood: 'shock', sweat: true, talk: talk(t), armL: [135, -25], armR: [120, 20] });
      cabSarah.set({ mood: 'worried', sweat: true, armL: [90, 20], look: [-0.8, 0] });
      cabSophia.set({ mood: 'sad', tears: true, armL: [110, 25] });
      shoot(CAB.scene, [cabBriggs, cabSarah, cabSophia], V3(0.45, 1.62, 1.55), V3(-0.15, 1.55, 0.85), V3(0.12, 1.22, -2.35), null, eio(lt / d), LOOK.cabin);
      blit();
      drawBadge('3 SECONDS TO DECIDE', 255, '#C83228');
    } });
    cue(st, 'heartbeat'); }

  // 9: "He shouts everyone toward the tiny lifeboat—if a fireless blast was even possible."
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'Briggs rallies Sarah, Sophia & crew toward empty port davit rail', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.04, hatchPop: 0.5 });
      deckBriggs.group.visible = deckSarah.group.visible = deckSophia.group.visible = true; deckSailor.group.visible = false;
      deckBriggs.at(-0.42, 0, -1.5); deckSarah.at(0.08, 0, -1.6); deckSophia.at(0.45, 0, -1.4);
      deckBriggs.set({ mood: 'angry', talk: talk(t), armR: [140, -15], armL: [65, 20] });
      deckSarah.set({ mood: 'worried', armR: [55, 25] }); deckSophia.set({ mood: 'worried', armL: [85, 20] });
      shoot(SEA.scene, [deckBriggs, deckSarah, deckSophia], V3(0.65, 1.62, 2.3), V3(-0.1, 1.55, 1.4), V3(0.02, 1.22, -1.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('WHY NO FIRE MARKS?', 255, '#253C59');
    } });
    cue(st, 'whoosh'); }

  // 10: "Part Five shows the London lab experiment that proved it in milliseconds."
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'dramatic zoom on steaming open ship hatch teasing Part 5 London lab', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03, hatchPop: 0.65 });
      [deckBriggs, deckSarah, deckSophia, deckSailor].forEach((p) => (p.group.visible = false));
      shoot(SEA.scene, [], V3(-0.3, 1.8, 2.6), V3(0.2, 2.8, 6.2), V3(0, 0.85, -0.4), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('PART 5: THE FIRELESS BLAST', 265, '#C83228');
    } });
    cue(st, 'whoosh'); }

  return { shots: S, cues: CUES };
}
