// MARY CELESTE PART 5 — The Fireless Blast & Snapped Rope (9:16, Tall Tale + Paper Atlas + Cinematic 3D)
import * as THREE from 'three';
import { ctx, clamp, lerp, eo, eio, eob } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera } from './core/engine.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCourtOrLab, drawBadge, drawStamp,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);
  const LOOK = {
    lab: { bloom: 0.35, aperture: 0.001, maxblur: 0.005, fov: 40, warm: -0.02, sat: 1.15 },
    sea: { bloom: 0.28, aperture: 0.0008, maxblur: 0.005, fov: 44, warm: -0.01 },
  };
  const shoot = (scene, people, from, to, at, at2, k, look, focus) => {
    if (cam.fov !== (look.fov || 40)) { cam.fov = look.fov || 40; cam.updateProjectionMatrix(); }
    cam.position.copy(mix(from, to, k));
    cam.lookAt(at2 ? mix(at, at2, k) : at);
    people.forEach((p) => p.face(cam));
    E.render(scene, cam, { ...look, focus: focus ?? cam.position.distanceTo(at2 ? mix(at, at2, k) : at) });
  };

  const LAB = makeCourtOrLab(E, 'lab');
  const SEA = makeOceanShip(E, { twilight: true, yawlOut: true });

  const sella = person('sella'); LAB.scene.add(sella.group);
  const briggs = person('briggs'), sarah = person('sarah'), sophia = person('sophia', { height: 1.4 }), sailor = person('sailor');
  SEA.scene.add(briggs.group, sarah.group, sophia.group, sailor.group);

  // 0: "Critics swore alcohol couldn't blast open the Mary Celeste without burning wood, until one London lab proved it."
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'UCL London lab table with Dr. Andrea Sella smiling beside model hold', draw(lt, d, t, blit) {
      LAB.boxLid.position.y = 1.50; LAB.boxLid.rotation.x = 0; LAB.flashOrb.material.opacity = 0;
      sella.at(-0.55, 0, -2.5);
      sella.set({ mood: 'smug', talk: talk(t), armR: [80, 20], holdR: NPROPS.flask, v: 'fs', armL: [30, 10], blink: blink(t) });
      shoot(LAB.scene, [sella], V3(0.45, 1.75, 1.35), V3(-0.15, 1.65, 0.7), V3(-0.15, 1.35, -2.7), null, eio(lt / d), LOOK.lab);
      blit();
      drawBadge('UCL LONDON · LAB TEST', 255, '#2F5C85');
    } });
    cue(st + 0.05, 'whoosh'); }

  // 1: "Chemist Andrea Sella at University College London built a model hold, filled it with ethanol vapor, and sparked it."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'close-up on Dr. Sella lighting model wooden hold box', draw(lt, d, t, blit) {
      LAB.boxLid.position.y = 1.44; LAB.boxLid.rotation.x = 0; LAB.flashOrb.material.opacity = 0;
      sella.at(-0.35, 0, -2.55);
      sella.set({ mood: 'neutral', armR: [105, 15], holdR: NPROPS.flask, v: 'fs2', look: [0.6, 0.2], blink: blink(t) });
      shoot(LAB.scene, [sella], V3(-0.25, 1.65, 1.25), V3(-0.05, 1.58, 0.75), V3(0, 1.35, -2.75), null, eio(lt / d), LOOK.lab);
      blit();
      drawBadge('ETHANOL VAPOR + SPARK', 255, '#E2574C');
    } });
    cue(Wd('sparked', 1), 'pop'); }

  // 2: "A violent pressure wave blew the heavy hatch open, yet left zero soot, zero fire, zero char."
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'blue pressure flash pops wooden lid skyward cleanly with ZERO CHAR stamp', draw(lt, d, t, blit) {
      const p = clamp(lt / 0.35);
      LAB.boxLid.position.y = 1.44 + Math.sin(clamp(lt / 0.9) * Math.PI) * 1.15;
      LAB.boxLid.rotation.x = -clamp(lt * 2) * 0.45;
      LAB.flashOrb.material.opacity = Math.max(0, 0.85 - lt * 1.6);
      LAB.flashOrb.scale.setScalar(1 + p * 2.2);
      sella.at(-0.42, 0, -2.55);
      sella.set({ mood: 'happy', armL: [120, 20], armR: [95, -20] });
      shoot(LAB.scene, [sella], V3(0.15, 1.68, 1.45), V3(-0.1, 1.7, 0.95), V3(-0.05, 1.48, -2.75), null, eio(lt / d), LOOK.lab);
      blit();
      drawStamp('ZERO FIRE · ZERO CHAR!', clamp((t - Wd('zero', 2)) / 0.2), '#2E6B4E', 350, -0.09);
    } });
    cue(st, 'slam'); cue(Wd('zero', 2), 'ding'); }

  // 3: "The vapor flashed so fast the timber never caught flame."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'proud Dr. Sella inspects clean unburned wood lid', draw(lt, d, t, blit) {
      LAB.boxLid.position.y = 1.50; LAB.boxLid.rotation.x = -0.35; LAB.flashOrb.material.opacity = 0;
      sella.at(-0.25, 0, -2.45); sella.set({ mood: 'proud', armL: [110, 25], look: [0.5, 0], blink: blink(t) });
      shoot(LAB.scene, [sella], V3(-0.45, 1.62, 0.95), V3(0.15, 1.58, 0.3), V3(-0.05, 1.35, -2.75), null, eio(lt / d), LOOK.lab);
      blit();
      drawBadge('FLASH TOO FAST TO BURN', 255, '#2F5C85');
    } });
    cue(st, 'pop'); }

  // 4: "Now replay Captain Briggs's final mistake on November 25."
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'back aboard pitching twilight ship deck as main hatch sits blown open', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.045, hatchPop: 0.75 });
      [briggs, sarah, sophia, sailor].forEach((p) => (p.group.visible = false)); SEA.yawl.visible = true; SEA.rope.visible = true;
      shoot(SEA.scene, [], V3(-1.3, 2.3, 6.2), V3(0.3, 1.85, 3.2), V3(0, 1.1, -1.0), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('NOV 25 · THE REAL EXIT', 255, '#8F3224');
    } });
    cue(st, 'whoosh'); }

  // 5: "Hearing that boom blow the hatch, Briggs never meant to abandon ship forever."
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'shocked Briggs shields ears holding sextant beside blown open hatch', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.04, hatchPop: 0.7 });
      briggs.group.visible = true; sarah.group.visible = sophia.group.visible = sailor.group.visible = false;
      briggs.at(-0.25, 0, -1.6);
      briggs.set({ mood: 'shock', sweat: true, armR: [110, 20], holdR: NPROPS.sextant, v: 'sx', armL: [130, 30] });
      shoot(SEA.scene, [briggs], V3(0.55, 1.62, 1.6), V3(-0.15, 1.55, 0.9), V3(-0.15, 1.2, -1.6), null, eio(lt / d), LOOK.sea);
      blit();
    } });
    cue(Wd('boom', 5), 'thud'); }

  // 6: "He grabbed his clock and sextant, lowered Sarah, Sophia, and seven men into the lifeboat,"
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Briggs, Sarah & Sophia huddled inside small trailing wooden yawl behind brigantine', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.04 }); SEA.yawl.visible = true; SEA.rope.visible = true;
      sailor.group.visible = false; briggs.group.visible = sarah.group.visible = sophia.group.visible = true;
      briggs.at(-1.75, -0.1, 8.9); sarah.at(-1.15, -0.1, 9.1); sophia.at(-0.78, -0.1, 9.25);
      briggs.set({ mood: 'worried', sweat: true, legs: 'sit', armR: [90, 20], holdR: NPROPS.sextant, v: 'sx2' });
      sarah.set({ mood: 'worried', legs: 'sit', armL: [65, 25] });
      sophia.set({ mood: 'sad', legs: 'sit', tears: true });
      shoot(SEA.scene, [briggs, sarah, sophia], V3(-2.6, 1.25, 12.8), V3(-1.5, 1.35, 11.6), V3(-1.3, 0.55, 8.8), null, eio(lt / d), LOOK.sea);
      blit();
    } });
    cue(st, 'whoosh'); }

  // 7: "and tied a thick tow rope to wait safely behind until the fumes cleared."
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'view along taut tow rope stretching from small boat up to ship stern', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.035 }); SEA.yawl.visible = true; SEA.rope.visible = true;
      briggs.group.visible = sarah.group.visible = sophia.group.visible = true; sailor.group.visible = false;
      briggs.at(-1.65, 0.05, 8.9); sarah.at(-1.15, 0.05, 9.1); sophia.at(-0.8, 0.05, 9.25);
      shoot(SEA.scene, [briggs, sarah, sophia], V3(-1.2, 1.55, 13.4), V3(-1.1, 1.85, 12.2), V3(-0.8, 0.75, 2.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('WAITING ON A TOW ROPE', 255, '#253C59');
    } });
    cue(st, 'tock'); }

  // 8: "Then a sudden Atlantic gust caught the open sails. The heavy brig lurched ahead."
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'ship lurches dramatically forward as yawl jerks backward', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.08 }); SEA.ship.position.z = -2.5 - lt * 1.4; SEA.rope.position.z = 7.2 - lt * 0.7;
      briggs.group.visible = sarah.group.visible = sophia.group.visible = true; sailor.group.visible = false;
      briggs.at(-1.65, 0.05, 8.9); sarah.at(-1.15, 0.05, 9.1); sophia.at(-0.8, 0.05, 9.25);
      briggs.set({ mood: 'shock', legs: 'sit', armL: [140, 20], armR: [140, -20] });
      shoot(SEA.scene, [briggs, sarah, sophia], V3(-2.3, 1.75, 13.8), V3(-2.5, 2.2, 14.6), V3(-0.7, 0.95, 1.0), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('SUDDEN ATLANTIC GUST!', 255, '#E2574C');
    } });
    cue(Wd('lurched', 8), 'whoosh'); }

  // 9: "Gibraltar's survey recorded the final clue: the main peak halyard rope was snapped in two."
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'rope snaps apart + stamp HALYARD SNAPPED IN TWO while empty ship glides off', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.04 }); SEA.ship.position.z = -4.5 - lt * 2.2; SEA.rope.visible = false;
      briggs.at(-1.55, 0.05, 8.9); sarah.at(-1.1, 0.05, 9.1); sophia.at(-0.78, 0.05, 9.25);
      briggs.set({ mood: 'sad', tears: true, legs: 'sit', armR: [130, 10] });
      sarah.set({ mood: 'sad', tears: true, legs: 'sit' }); sophia.set({ mood: 'sad', tears: true, legs: 'sit' });
      shoot(SEA.scene, [briggs, sarah, sophia], V3(-1.8, 1.55, 13.8), V3(-2.3, 2.2, 15.2), V3(-0.5, 0.85, -2.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawStamp('HALYARD SNAPPED!', clamp((t - Wd('snapped', 9)) / 0.2), '#C83228', 350, -0.09);
    } });
    cue(Wd('snapped', 9), 'slam'); }

  // 10: "Follow for the next real mystery, and share this with a friend who believes the warm-tea lie."
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'aerial pull-back as empty brigantine disappears into lonely mist', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); SEA.ship.position.z = -8.0 - lt * 1.5; SEA.rope.visible = false;
      [briggs, sarah, sophia].forEach((p) => (p.group.visible = true));
      briggs.at(-1.55, 0.05, 8.9); sarah.at(-1.1, 0.05, 9.1); sophia.at(-0.78, 0.05, 9.25);
      shoot(SEA.scene, [briggs, sarah, sophia], V3(-2.1, 2.2, 14.5), V3(-2.5, 3.6, 16.8), V3(-0.5, 0.9, -5.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('FOLLOW & SHARE THE REAL STORY', 265, '#253C59');
    } });
    cue(st, 'ding'); }

  return { shots: S, cues: CUES };
}
