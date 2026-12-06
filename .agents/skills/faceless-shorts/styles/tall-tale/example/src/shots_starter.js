// STARTER shot list for a new Tall Tale project (tools/new_tall_tale.py copies this to src/shots.js).
// It already follows the default "storytime" camera grammar (core/director.js) and renders a watchable first cut
// straight from script.json: one setup per line on the speaker, wides for the narrator, a snap zoom on lines that
// end in "!". Replace the set, the looks and the acting with the episode's own, then add inserts / in-shot moves:
//   · ~1 camera event per line (cut OR in-shot move OR punch), 16–20 events/min, first cut by ~1 s
//   · speaker in a medium close-up via single(x, z, headY); object inserts 0.6–1.3 s on the noun being said
//   · warm, practically lit sets + LOOK_PRESETS.story*; captions are automatic (core/captions.js)
import { T, L, isSpeaking } from './core/timing.js';
import { camera, LOOK_PRESETS } from './core/engine.js';
import { makeDirector, single, twoShot } from './core/director.js';
import { Toon, naturalBlink, naturalIdle, speechAct } from './core/toon.js';
import * as WD from './core/world.js';

export function buildShots(E) {
  const S = [], CUES = [];
  const add = (o) => (S.push(o), o);
  const cue = (t, type, o = {}) => CUES.push({ t: +t.toFixed(3), type, ...o });
  const cut = (i) => (i === 0 ? 0 : L(i) - 0.05);
  const cam = camera(40);

  // set: a warm interior with visible bulbs (swap for the episode's own world)
  const SET = WD.interior(E, { wall: '#8A5A3C', motif: '#9A6A48', floor: '#A8693E', ceiling: '#4A3428', signText: null, picture: false, counterOn: false, litter: false });

  // cast: every speaker except the narrator, spaced across the set (swap looks for series/<name>/cast.js BA_LOOK)
  const names = Object.keys(T.cast || {}).filter((k) => k !== 'narrator' && T.lines.some((l) => l.speaker === k));
  const X = names.map((_, i) => (i - (names.length - 1) / 2) * 0.8), Z0 = -3.4;   // deep enough that wides stay inside the room
  const people = names.map((k, i) => {
    const p = new Toon({ body: T.cast[k].col || '#6FA3B8', thick: true, gloves: true, cel: true }, { height: 1.78 });
    p.at(X[i], 0, Z0); SET.scene.add(p.group); return p;
  });
  const HY = 1.58;                                         // head centre for a ~1.78 m Toon

  const lineAt = (t) => { let i = T.lines.length - 1; while (i > 0 && cut(i) > t) i--; return i; };
  const act = (t) => {
    const i = lineAt(t);
    people.forEach((p, k) => {
      const who = names[k], sp = speechAct(T.words, [i], t, isSpeaking(t, who)), id = naturalIdle(t, 1.3 + k, 1.2);
      const speaking = T.lines[i]?.speaker === who;
      p.set({ mood: speaking ? 'happy' : 'neutral', talk: sp.talk, mouthShape: sp.mouth, breath: id.breath, legs: 'stand',
        headTilt: sp.nod, armL: [8 + sp.beat * 14, 18 + sp.beat * 20], armR: [8, 14], blink: naturalBlink(t, 1.1 + k) });
    });
    return { look: LOOK_PRESETS.story, trauma: 0 };
  };

  const { shot } = makeDirector({ E, cam, add, scene: SET.scene, people, act });

  T.lines.forEach((ln, i) => {
    const k = names.indexOf(ln.speaker);
    const last = T.words.filter((w) => w.line === i).pop();
    const punch = /!\s*$/.test(ln.text) && last ? [{ t: last.s }] : [];
    const setup = k < 0 || !people.length
      ? { ...twoShot(Math.min(...X, 0), Math.max(...X, 0), Z0, { fov: 50, margin: 0.55 }), drift: 0.025 }   // slow drift keeps the outer people in frame
      : single(X[k], Z0, HY, { side: (i % 2 ? -1 : 1) * 0.3, dist: 3.2 });
    shot(`S${String(i + 1).padStart(2, '0')}`, cut(i), `line ${i} · ${ln.speaker || 'narrator'}`, [{ ...setup, punch }]);
    cue(cut(i), 'whoosh', { gain: 0.45 });
  });
  return { shots: S, cues: CUES };
}
