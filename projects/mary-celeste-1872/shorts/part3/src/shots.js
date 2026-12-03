// MARY CELESTE PART 3 — The Fake Tea Lie & 9 Porous Barrels (9:16, Tall Tale + Paper Atlas + Cinematic 3D)
import * as THREE from 'three';
import { ctx, clamp, lerp, eo, eio, eob } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera } from './core/engine.js';
import * as PR from './core/props.js';
import { PROPS } from './core/toon.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCabin, makeHold, drawBadge, drawStamp,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);
  const LOOK = {
    sea:   { bloom: 0.25, aperture: 0.0008, maxblur: 0.005, fov: 44 },
    cabin: { bloom: 0.28, aperture: 0.001, maxblur: 0.006, fov: 40, warm: 0.05 },
    hold:  { bloom: 0.3,  aperture: 0.001, maxblur: 0.006, fov: 42, warm: 0.03 },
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

  const doyle = person('doyle'); CAB.scene.add(doyle.group);
  const dev = person('deveau'); SEA.scene.add(dev.group);
  const sailor = person('sailor'); HOLD.scene.add(sailor.group);

  // 0: "Everything you heard about warm tea and untouched breakfast on the Mary Celeste is completely made up."
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'warm cup myth crossed out in bold red stamp inside cabin', draw(lt, d, t, blit) {
      doyle.group.visible = false;
      shoot(CAB.scene, [], V3(-0.7, 1.55, 0.9), V3(0.25, 1.48, 0.2), V3(0.1, 1.05, -2.9), null, eio(lt / d), LOOK.cabin);
      blit();
      drawBadge('THE WARM TEA MYTH', 250, '#253C59');
      drawStamp('100% FAKE!', clamp((t - Wd('made', 0)) / 0.22), '#C83228', 410, -0.12);
    } });
    cue(st + 0.05, 'whoosh'); cue(Wd('made', 0), 'stamp'); }

  // 1: "In 1884, young Arthur Conan Doyle published a fictional story about the ship."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'sly Conan Doyle grinning while holding fiction book', draw(lt, d, t, blit) {
      doyle.group.visible = true; doyle.at(0, 0, -2.35);
      doyle.set({ mood: 'sly', talk: talk(t), armL: [105, -25], holdL: PROPS.book('FICTION', 1), v: 'f1', armR: [55, 25], blink: blink(t) });
      shoot(CAB.scene, [doyle], V3(-0.6, 1.6, 1.15), V3(0.25, 1.55, 0.45), V3(0, 1.25, -2.35), null, eio(lt / d), LOOK.cabin);
      blit();
      drawBadge('ARTHUR CONAN DOYLE · 1884', 255, '#6E543A');
    } });
    cue(st, 'pop'); }

  // 2: "He even misspelled her name as Marie Celeste, and the world mistook his fiction for history."
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'Paper Atlas correction card MARIE -> MARY CELESTE', draw(lt, d, t, blit) {
      doyle.group.visible = true; doyle.at(-0.42, 0, -2.4);
      doyle.set({ mood: 'laugh', armR: [120, -20], look: [0.6, 0] });
      shoot(CAB.scene, [doyle], V3(0.3, 1.55, 1.3), V3(-0.2, 1.5, 0.7), V3(-0.1, 1.25, -2.4), null, eio(lt / d), LOOK.cabin);
      blit();
      drawStamp('MARIE ≠ MARY!', clamp(lt / 0.25), '#C83228', 320, 0.08);
    } });
    cue(Wd('Marie', 2), 'boing'); }

  // 3: "Real 1872 court files mention zero hot teacups and zero uneaten meals."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'official Gibraltar court record stamping ZERO HOT TEA', draw(lt, d, t, blit) {
      doyle.group.visible = false;
      shoot(CAB.scene, [], V3(0.55, 1.55, 0.5), V3(-0.2, 1.48, -0.3), V3(0.15, 0.98, -2.95), null, eio(lt / d), LOOK.cabin);
      blit();
      drawBadge('1872 COURT FILES: ZERO MEALS', 260, '#1F2A3A');
    } });
    cue(st, 'whoosh'); }

  // 4: "Here is what Gibraltar inspectors actually wrote down below deck."
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'crane down from empty deck toward open hatch into dark hold', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.02, hatchPop: 0.45 }); dev.group.visible = true;
      dev.at(-0.25, 0, -1.6); dev.set({ mood: 'worried', look: [0.8, 0.6], armR: [80, 20] });
      shoot(SEA.scene, [dev], V3(0.55, 2.15, 1.9), V3(0.1, 1.65, 0.95), V3(-0.08, 0.85, -1.35), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('REAL 1872 SURVEY CLUES', 255, '#253C59');
    } });
    cue(st, 'whoosh'); }

  // 5: "First, three and a half feet of dark water sloshed inside the hold—uncomfortable, not sinking."
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'Cinematic 3D hold with 3.5ft water level gauge', draw(lt, d, t, blit) {
      HOLD.update(t, 0.42, 0.1); sailor.group.visible = true;
      sailor.at(0.35, 0.25, -2.1); sailor.set({ mood: 'neutral', look: [0, 0.6], blink: blink(t) });
      shoot(HOLD.scene, [sailor], V3(-0.4, 1.6, 1.65), V3(0.1, 1.4, 0.9), V3(0, 0.9, -2.2), null, eio(lt / d), LOOK.hold);
      blit();
      drawBadge('CLUE #1: 3.5 FT WATER', 255, '#2B628F');
    } });
    cue(st, 'plop'); }

  // 6: "Second, one bilge pump lay dismantled on deck beside a wooden sounding rod."
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Deveau kneeling/examining disassembled pump & sounding rod on deck', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.02 }); dev.group.visible = true;
      dev.at(0.15, 0, -1.5);
      dev.set({ mood: 'worried', sweat: true, armR: [90, 30], holdR: NPROPS.rod, v: 'rd', look: [0.5, 0.4] });
      shoot(SEA.scene, [dev], V3(0.85, 1.65, 1.35), V3(0.25, 1.45, 0.7), V3(0.25, 0.85, -1.4), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('CLUE #2: BROKEN PUMP + ROD', 255, '#E2574C');
    } });
    cue(Wd('pump', 6), 'thud'); }

  // 7: "And third, down among 1,701 alcohol barrels, exactly nine were empty."
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'push-in onto dark cargo hold barrels with bold counter 9 / 1,701 EMPTY', draw(lt, d, t, blit) {
      HOLD.update(t, 0.3, 0.35); sailor.group.visible = false;
      shoot(HOLD.scene, [], V3(0.5, 1.65, 1.4), V3(-0.45, 1.45, -0.2), V3(-1.35, 1.0, -2.4), null, eio(lt / d), LOOK.hold);
      blit();
      drawBadge('CLUE #3: 9 / 1,701 EMPTY', 255, '#9E3828');
    } });
    cue(Wd('nine', 7), 'ding'); }

  // 8: "Every single one of those nine leaking casks was made from cheap, porous red oak wood."
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'tight close-up on leaking red oak barrels glowing with vapor wisps', draw(lt, d, t, blit) {
      HOLD.update(t, 0.25, 0.55); sailor.group.visible = false;
      shoot(HOLD.scene, [], V3(0.25, 1.45, 0.9), V3(-0.15, 1.32, 0.25), V3(-1.35, 1.0, -2.1), null, eio(lt / d), LOOK.hold);
      blit();
      drawBadge('POROUS RED OAK CASKS', 255, '#C83228');
    } });
    cue(st, 'inhale'); }

  // 9: "Nine leaked barrels fill a sealed hold with explosive vapor—yet zero wood ever burned."
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'vapor rises toward timber ceiling with ZERO BURN MARKS question', draw(lt, d, t, blit) {
      HOLD.update(t, 0.25, 0.72); sailor.group.visible = true;
      sailor.at(0.35, 0.15, -2.2); sailor.set({ mood: 'shock', look: [-0.8, -0.4], armL: [120, 20] });
      shoot(HOLD.scene, [sailor], V3(-0.3, 1.4, 1.3), V3(0.15, 1.75, 0.65), V3(-0.2, 1.7, -2.2), null, eio(lt / d), LOOK.hold);
      blit();
      drawStamp('ZERO BURN MARKS?', clamp((t - Wd('burned', 9)) / 0.22), '#253C59', 360, -0.06);
    } });
    cue(Wd('burned', 9), 'thud'); }

  // 10: "How does a cargo hold blast open without scorch marks? Part Four steps inside that dark night."
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'hatch jolts upward framing Part 4 night storm tease', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.035, hatchPop: 0.35 }); dev.group.visible = false;
      shoot(SEA.scene, [], V3(0.4, 1.9, 3.6), V3(-0.3, 2.7, 7.2), V3(0, 1.1, -1.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('PART 4: NOVEMBER 25 STORM', 265, '#E2574C');
    } });
    cue(st, 'whoosh'); }

  return { shots: S, cues: CUES };
}
