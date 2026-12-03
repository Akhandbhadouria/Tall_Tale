// MARY CELESTE PART 2 — The Gibraltar Murder Trial (9:16, Tall Tale + Paper Atlas + Cinematic 3D)
import * as THREE from 'three';
import { ctx, clamp, lerp, eo, eio } from './core/lib.js';
import { L, Wd } from './core/timing.js';
import { camera } from './core/engine.js';
import * as PR from './core/props.js';
import { PROPS } from './core/toon.js';
import {
  V3, mix, talk, blink, person, NPROPS,
  makeOceanShip, makeCourtOrLab, drawBadge, drawStamp, drawPaperRoute,
} from './nautical_kit.js';

export function buildShots(E) {
  const S = [], CUES = [], add = (o) => (S.push(o), o), cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);
  const LOOK = {
    sea:   { bloom: 0.25, aperture: 0.0008, maxblur: 0.005, fov: 44, warm: -0.02 },
    court: { bloom: 0.25, aperture: 0.001, maxblur: 0.006, fov: 40, warm: 0.04 },
  };
  const shoot = (scene, people, from, to, at, at2, k, look, focus) => {
    if (cam.fov !== (look.fov || 40)) { cam.fov = look.fov || 40; cam.updateProjectionMatrix(); }
    cam.position.copy(mix(from, to, k));
    cam.lookAt(at2 ? mix(at, at2, k) : at);
    people.forEach((p) => p.face(cam));
    E.render(scene, cam, { ...look, focus: focus ?? cam.position.distanceTo(at2 ? mix(at, at2, k) : at) });
  };

  const SEA = makeOceanShip(E, { twilight: true });
  const CRT = makeCourtOrLab(E, 'court');

  const more = person('morehouse'), solly = person('solly'), briggs = person('briggs');
  CRT.scene.add(more.group, solly.group, briggs.group);
  const seaMore = person('morehouse'); SEA.scene.add(seaMore.group);

  // 0: "You rescued a drifting ghost ship and towed it seven hundred miles, then prosecutors accused you of murder."
  { const st = cut(0);
    add({ id: 'S01', at: st, note: 'Paper Atlas route Azores -> Gibraltar with ACCUSED OF MURDER stamp', draw(lt, d, t, blit) {
      SEA.update(t); seaMore.group.visible = false;
      shoot(SEA.scene, [], V3(-0.8, 2.8, 7.6), V3(0.4, 2.3, 5.8), V3(0, 1.3, -2.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawPaperRoute(clamp(0.55 + lt / (d * 2.1)), 2);
      drawStamp('MURDER SUSPECTS', clamp((lt - 1.5) / 0.25), '#C83228', 250, -0.08);
    } });
    cue(st + 0.05, 'whoosh'); cue(Wd('murder', 0), 'slam'); }

  // 1: "When Captain David Morehouse brought the Mary Celeste into Gibraltar, he expected salvage gold."
  { const st = cut(1);
    add({ id: 'S02', at: st, note: 'proud Morehouse at Gibraltar harbor expecting salvage reward', draw(lt, d, t, blit) {
      solly.group.visible = briggs.group.visible = false; more.group.visible = true;
      more.at(-0.18, 0, -2.4);
      more.set({ mood: 'proud', armR: [80, 20], holdR: PROPS.paper('SALVAGE CLAIM'), v: 'sc', armL: [25, 10], blink: blink(t) });
      shoot(CRT.scene, [more], V3(-0.6, 1.58, 1.1), V3(0.3, 1.52, 0.3), V3(0, 1.25, -2.5), null, eio(lt / d), LOOK.court);
      blit();
    } });
    cue(st, 'pop'); }

  // 2: "Instead, Attorney General Frederick Solly-Flood put Morehouse on trial in everything but name."
  { const st = cut(2);
    add({ id: 'S03', at: st, note: 'angry Solly-Flood points sharply at sweating Morehouse in court', draw(lt, d, t, blit) {
      briggs.group.visible = false; solly.group.visible = more.group.visible = true;
      solly.at(0.42, 0, -2.45); more.at(-0.42, 0, -2.45);
      solly.set({ mood: 'angry', talk: talk(t), armL: [115, -15], armR: [40, 20], lean: -0.05 });
      more.set({ mood: 'worried', sweat: true, armL: [25, 10], armR: [65, 25], look: [0.8, 0], blink: blink(t) });
      shoot(CRT.scene, [solly, more], V3(-0.2, 1.62, 1.65), V3(0.15, 1.55, 1.1), V3(0, 1.25, -2.5), null, eio(lt / d), LOOK.court);
      blit();
      drawBadge('PROSECUTOR SOLLY-FLOOD', 255, '#252734');
    } });
    cue(st, 'whoosh'); cue(Wd('trial', 2), 'thud'); }

  // 3: "Morehouse actually knew missing Captain Briggs. To prosecutors, every clue screamed foul play."
  { const st = cut(3);
    add({ id: 'S04', at: st, note: 'Morehouse and Briggs standing together side by side in flashback tint', draw(lt, d, t, blit) {
      solly.group.visible = false; more.group.visible = briggs.group.visible = true;
      more.at(-0.4, 0, -2.45); briggs.at(0.4, 0, -2.45);
      more.set({ mood: 'sad', look: [0.7, 0], blink: blink(t) });
      briggs.set({ mood: 'neutral', look: [-0.7, 0], armL: [35, 15] });
      shoot(CRT.scene, [more, briggs], V3(0.4, 1.6, 1.45), V3(-0.2, 1.55, 1.0), V3(0, 1.25, -2.5), null, eio(lt / d), LOOK.court);
      blit();
      drawStamp('FOUL PLAY?', clamp((lt - 1.2) / 0.25), '#C83228', 310, 0.08);
    } });
    cue(Wd('foul', 3), 'stamp'); }

  // 4: "First, the logbook stopped on November 25—nine silent days before rescuers arrived."
  { const st = cut(4);
    add({ id: 'S05', at: st, note: 'empty ship deck under twilight with 9 SILENT DAYS badge', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.025 }); seaMore.group.visible = false;
      shoot(SEA.scene, [], V3(1.1, 2.3, 4.5), V3(-0.9, 1.9, 2.4), V3(0, 1.2, -1.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('NOV 25 -> DEC 4 · 9 SILENT DAYS', 260, '#8F3224');
    } });
    cue(st, 'whoosh'); cue(Wd('silent', 4), 'tock'); }

  // 5: "Second, inspectors found deep axe-like cuts along the bow rail and soaked cabin floors."
  { const st = cut(5);
    add({ id: 'S06', at: st, note: 'bow rail survey with worried Morehouse inspecting cuts', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.02 }); seaMore.group.visible = true;
      seaMore.at(-1.8, 0, -1.6);
      seaMore.set({ mood: 'worried', sweat: true, look: [-0.8, 0.4], armL: [85, 15], blink: blink(t) });
      shoot(SEA.scene, [seaMore], V3(-0.5, 1.55, 1.3), V3(-1.3, 1.45, 0.5), V3(-2.1, 1.05, -1.8), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('AXE CUTS & SOAKED CABIN', 260, '#252734');
    } });
    cue(Wd('cuts', 5), 'thud'); }

  // 6: "And third, dark red-brown stains streaked straight down Captain Briggs's own sword."
  { const st = cut(6);
    add({ id: 'S07', at: st, note: 'Solly-Flood raises Captain Briggs stained sword gleefully', draw(lt, d, t, blit) {
      briggs.group.visible = more.group.visible = false; solly.group.visible = true;
      solly.at(-0.15, 0, -2.35);
      solly.set({ mood: 'sly', armR: [95, 35], holdR: (g, x, y, a) => NPROPS.sword(g, x, y, a, true), v: 'swr', armL: [30, 15] });
      shoot(CRT.scene, [solly], V3(0.45, 1.62, 0.9), V3(-0.1, 1.5, -0.1), V3(0, 1.32, -2.35), null, eio(lt / d), LOOK.court);
      blit();
      drawBadge('RED STAINS ON SWORD', 260, '#C83228');
    } });
    cue(Wd('sword', 6), 'ding'); }

  // 7: "Had Morehouse's crew slaughtered ten friends to claim the salvage fortune?"
  { const st = cut(7);
    add({ id: 'S08', at: st, note: 'Morehouse recoils in shock under fierce accusation', draw(lt, d, t, blit) {
      solly.group.visible = true; more.group.visible = true; briggs.group.visible = false;
      solly.at(0.45, 0, -2.5); more.at(-0.42, 0, -2.35);
      solly.set({ mood: 'angry', armL: [130, -10], talk: talk(t) });
      more.set({ mood: 'shock', sweat: true, armL: [110, 20], armR: [110, -20] });
      shoot(CRT.scene, [solly, more], V3(-0.35, 1.55, 1.25), V3(-0.38, 1.58, 0.45), V3(-0.2, 1.35, -2.4), null, eio(lt / d), LOOK.court);
      blit();
    } });
    cue(st, 'slam'); }

  // 8: "For months, innocent sailors' freedom hung on a chemical lab test in Gibraltar."
  { const st = cut(8);
    add({ id: 'S09', at: st, note: 'tense close-up on chemist flask above stained sword blade', draw(lt, d, t, blit) {
      solly.group.visible = briggs.group.visible = false; more.group.visible = true;
      more.at(0.32, 0, -2.4);
      more.set({ mood: 'worried', sweat: true, armL: [85, 25], holdL: NPROPS.flask, v: 'fl', blink: blink(t) });
      shoot(CRT.scene, [more], V3(-0.5, 1.58, 0.8), V3(0.05, 1.5, -0.2), V3(0.2, 1.25, -2.4), null, eio(lt / d), LOOK.court);
      blit();
      drawBadge('CHEMICAL LAB TEST · 1873', 260, '#253C59');
    } });
    cue(st, 'tock'); }

  // 9: "When the report came back, the case collapsed: every stain on that sword was plain rust, not blood."
  { const st = cut(9);
    add({ id: 'S10', at: st, note: 'Solly-Flood jaw-drop shock as RUST, NOT BLOOD stamp slams down', draw(lt, d, t, blit) {
      more.group.visible = briggs.group.visible = false; solly.group.visible = true;
      solly.at(-0.1, 0, -2.35);
      solly.set({ mood: 'shock', sweat: true, armR: [95, 35], holdR: (g, x, y, a) => NPROPS.sword(g, x, y, a, false), v: 'swcl', armL: [110, 20] });
      shoot(CRT.scene, [solly], V3(-0.4, 1.6, 0.9), V3(0.1, 1.55, 0.1), V3(0, 1.32, -2.35), null, eio(lt / d), LOOK.court);
      blit();
      drawStamp('RUST, NOT BLOOD!', clamp((t - Wd('rust', 9)) / 0.22), '#2E6B4E', 380, -0.1);
    } });
    cue(Wd('rust', 9), 'stamp'); }

  // 10: "No pirates. No mutiny. Part Three exposes the famous ghost story that lied to the world."
  { const st = cut(10);
    add({ id: 'S11', at: st, note: 'Case cleared, ship fades back into fog teasing Part 3 myth bust', draw(lt, d, t, blit) {
      SEA.update(t, { roll: 0.03 }); seaMore.group.visible = false;
      shoot(SEA.scene, [], V3(0.2, 2.2, 4.2), V3(-0.3, 3.0, 8.8), V3(0, 1.3, -2.5), null, eio(lt / d), LOOK.sea);
      blit();
      drawBadge('PART 3: THE WARM TEA LIE', 265, '#E2574C');
    } });
    cue(st, 'whoosh'); }

  return { shots: S, cues: CUES };
}
