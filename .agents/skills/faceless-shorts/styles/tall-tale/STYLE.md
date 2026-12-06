# Tall Tale 3D: funny true stories, 9:16

Playful, clever, a little cheeky. Flat 2D cartoon people (thick ink outlines, big round white heads, bean bodies, stick
limbs) acting inside a sunny, saturated 3D world: small-town streets, wallpapered shops, meadows, trains. The camera moves
in every shot, faces react on every beat, captions come one word at a time.
Example: `example/` = **THE GIRL WHO WAS MAILED TO GRANDMA** (1914; 52 s, 21 shots). Sheet: `style-sheet.png`.

## 1. Rules
- **2026 Modern & Rich Visual Standard (Never Simple):** Every single shot must look high-craft, modern (2026 benchmark: organic non-circular pebble-head silhouettes, pear-bean torsos, variable-width brush ink outlines, cel-shaded lighting, rich multi-plane 3D depth with animated flags/lanterns/clouds/crowd, dynamic quintic camera rigs), and visually engaging—never flat, bare, or empty. Reject and enrich any simple/plain frame during QA.
- **9:16 Zero Face-Crop Rule:** Use `safePortraitDist(spread, fov, margin)` (horizontal half-width `dist * tan(fov/2) * 9/16`) and check every frame of the QA sheet so no character face, hat, or knocked-out head (`legs: 'fallen'`) is ever sliced at screen edges or hidden behind another character.
- **Action-Driven Character Animation (No Stiff Poses & No Constant Bouncing):**
  - Characters stand on clean straight grounded legs (`legs: 'stand', bob: 0`) when speaking/listening in one spot — knees bend ONLY when walking/moving between positions (`legs: 'walk'`), stepping (`footLiftL/R`), stomping, crouching (`crouch`), lunging (`lunge`), or jumping (`jump`).
  - Use `naturalBlink(t, seed)`, `naturalIdle(t, seed)`, and `speechAct(T.words, lines, t, isSpeaking)` from `core/toon.js` for crisp 2-bone elbow gestures (`handL`/`handR`: `'open'|'point'|'calm'|'fist'|'grip'`), 2.5D `headTurn`, `torsoTwist`, `shoulderTilt`, `breath` (chest/shoulder lift only), vowel mouth shapes, and chin nods synced to real story/dialogue beats — never nonstop idle arm flapping.
- **People are 2D, the world is 3D.** Every person is a `Toon` cut-out that turns to face the camera and casts a real
  shadow. Never build people in 3D; never draw sets flat.
- **Faces do the acting.** Change the mood on the beat: `smug` when someone's clever, `shock` on the reveal, `laugh` /
  `happy` for the payoff, `worried` + `sweat` for trouble. Blink with `blink(t)`, talk with `talk(t)`.
- One hat + one neck thing per character; same look all video. Kids: `kid: true` (short legs) and `height: 1.4`.
- **Camera = the storytime grammar (`core/director.js`, default since Dec 2026; see §3).** Every setup drifts in slowly (6 %/s, cap 30 %) with a handheld float; setups change through fast 0.38 s camera moves inside a shot or a hard cut on a word; reaction words get a 1.3x snap zoom with white speed lines. Speaker in a medium close-up (`single()`), eyeline ~1/3 from the top; 0.6–1.3 s object inserts on the noun being said. Budget ~1 camera event per line, **16–20 events/min**, first cut by ~1 s. No whip-blur transitions by default (`drawWhipBlur` / `CAM.*` stay available for one-off moments).
- **Look:** warm, mid-key, practically lit sets (visible hanging bulbs / lamps, browns + creams + one accent, no neon) graded with `LOOK_PRESETS.story` (`storyAlarm` for red-alert beats, `storySunny` for exteriors). Bright midday sun outside, warm bulbs inside, pink sunset for endings or flashbacks; mix in crisp 2D motion-graphic cutaways (`drawCutawayPoster`, `drawRadarCard`, `drawUiMonitor`, `drawThoughtBubble`, `drawPopupStat` from `core/mg.js`) to break up 3D stretches.
- **Captions (automatic, `core/captions.js`):** ONE spoken word per caption (a short function word like "a"/"the" rides with the next), white Inter 900 `77 px`, black `#0B0A0A` outline (`lineWidth 11`) + soft shadow, centred at `y 1354` (70.5 %), appearing 0.07 s before the word, hard cut in/out, no pop, no speaker tags or colours. Keep characters' faces and graphics above y ≈ 1250.
- **Script & Story Psychology (`yt-script/SKILL.md`):** Build every script with **Stakes, The Big Question, The Head Fake, and The Re-Hook** following the 9-step storyteller workflow + `channel/audience_research.md` (concept analysis -> 3 approaches -> 5 verbal/5 text/3 visual hooks -> 4-act structure -> spoken dialogue script with `emotion`/`delivery`/`speaker` -> 10-field scene breakdown mapped to `CAM.*` -> ruthless retention audit -> 5 endings/CTAs -> 13-point quality check). Never use clichés or filler.
- **Narration + Character Dialogue (`cast` + `speaker`):** Use `tools/build_dual_audio.py`: English uses Kokoro (`am_michael`, `am_puck`, `bm_george`, `am_fenrir`, `af_heart`, `af_bella`), while Hindi uses **Google AI Studio (`gemini-3.8-flash-tts`, `Charon`, `Puck`, `Kore`, `Aoede` via `.env` `GEMINI_API_KEY`)** primary and automatically falls back to **Kokoro (`hm_omega`, `hm_psi`, `hf_alpha`, `hf_beta`)** if API quota/limit expires. **Default Pacing (brisk storytime, ~195–200 WPM EN, Dec 2026):** `speed: 1.14` with per-cast speeds 1.17–1.26 (narrator fastest), `speed_hi: 1.05` (cast 1.04–1.08), `gap: 0.10`, `lead: 0.12`, `outro: 0.60`, `hi_pace: "brisk lively storytelling pace with no dragging, crisp and clear"`, pauses ≤ 0.3 s, `-14.2 LUFS`, music bed −22 dB under the voice. Bilingual slot alignment still guarantees Hindi never overlaps. Keep `lines_hi` concise and length-matched to `lines`! Supports per-line `"emotion"`, `"delivery"`, `"pause"`, and `"speaker"`. Use `isSpeaking(t, '<id>') ? talk(t) : 0` from `core/timing.js` so only the active character moves their mouth, (captions are speaker-neutral). Music `"bounce"` or `"tension"`. Crisp SFX (`whoosh`, `slide`, `pop`, `plop`, `thud`, `slam`, `ding`) synced to cuts & UI pops.
- Characters support `{ thick: true, gloves: true, cel: true, sleeveCol, pantCol, bootCol }` in `Toon` look for cel-shaded bodies, sleeved arms, gloved hands, and trousered legs/boots (falls back to stick limbs if omitted).
- True stories only, checked against good sources (museums, encyclopaedias, major outlets) and listed in `script.json`
  "sources". If sources disagree on a number, use the one most of them give and keep the wording simple.

## 2. Engine map (`example/src/`)
| file | gives you |
|---|---|
| `core/engine.js` | `makeEngine` (neutral tone, shadows, bloom, DoF, impact `flash`/`chromatic`/shake shader), `LOOK_PRESETS` (incl. `story`, `storyAlarm`, `storySunny`), `quint`, `safePortraitDist`, `CAM` (`pan`, `pushIn`, `ots`, `whipPan`, `sideTracking`, `sCurveTracking`, `lowAngle`, `pov`, `pushOut`, `reverseTracking`, `twoShot`, `craneOut`, `crashZoom`, `orbitalSweep`, `diveThrough`), `shootRig`, `shakeOffsets`, `camera(fov)` |
| `core/toon.js` | `drawToon(g, look, st)`, `new Toon(look, { height, res })` (`1024x1024` non-circular pebble-head & 2-bone IK rig), `naturalBlink`, `naturalIdle`, `speechAct`, combat `PROPS` (`sword`, `shield`, `spear`, `boxingGlove`, `torch`), smear arcs, fight poses |
| `core/world.js` | sets: `mainStreet`, `interior`, `meadow`, `darkAlley`, `arenaYard` (living castle plaza), `forestCamp`, `grandHall`, `rooftopNight`; pieces: `sky, clouds, sunlight, hills, tree, pole, wire, lamp, barrel, crate, car, fence, bunting, signBoard, facade, building, extras`; painted textures `T.*`; `snapshot(E, scene, cam)` |
| `core/props.js` | `house()` (`.door` opens), `signpost`, `platformScale()` (`.set(lbs)`), `train()` (`.update(t)`), `rails`, `cubbies`, `mailSack`, `parcel`, `desk`, `poster(lines)`, `chickCrate()` |
| `core/captions.js` | storytime captions: 1 word (+ glued function word), white `77 px` Inter 900 with black outline at `y 1354`, −0.07 s lead, hard cut; `captionText(text, x, y, {size, col})` for one-off text |
| `core/director.js` | storytime camera: `makeDirector({ E, cam, add, scene, people, act, beforeRender })` → `shot(id, at, note, keys, overlays)`; `single(x, z, headY, {side, dist, fov})`, `twoShot(xA, xB, z)`, `camAt`, `DIRECTOR` constants, `V`, `outCubic` |
| `core/timing.js` | `L(i)`, `Le(i)`, `Wd(word, line)`, `lineAt(t)`, `speakerAt(t)`, `isSpeaking(t, who)` |
| `core/mg.js` | `drawWhipBlur`, `drawCutawayPoster`, `drawRadarCard`, `drawUiMonitor`, `drawThoughtBubble`, `drawPopupStat`, `drawHitBurst`, `drawSlashArc`, `drawActionLines`, `drawEmotionFX`, `drawSpeechBubble`, `drawSceneWipe`, `drawGlassCard`, `drawParticles` |

**Toon look**: `{ body, pattern: plain│check│stripes│overalls│vest│apron│stamps, patCol, hat: none│cap│bowler│boater│beanie│visor│tophat│bun│flower│bow│mailcap, hatCol, band, neck: none│bowtie│tie│scarf│collar, neckCol, dots, thick, gloves, cel, sleeveCol, pantCol, bootCol, extra: [mustache, glasses, freckles, blush, pencil, monocle, bandaid, scar, headband], kid, stamps }`.
**Toon state**: `{ mood: neutral│deadpan│smug│happy│laugh│shock│worried│angry│rage│furious│evil│villain│panic│sad│cry│ko│sly│proud│tired│dizzy, look: [dx, dy], blink, talk, mouthShape: auto│o│wide│eh, headTilt, headTurn, torsoTwist, shoulderTilt, breath, weight, strideL/R, footLiftL/R, toeTapL/R, browL/R, chestPush,
sweat, tears, armL / armR: [shoulder°, elbow°] (0 = down, 150 = up), handL / handR: open│point│calm│fist│grip, wristL/R, punchL/R, smearL/R, legs: stand│walk│run│sit│jump│crouch│lunge│kick│knockback│fallen, phase, lean, bob,
holdL / holdR: PROPS.x, flip }`. A prop made with arguments (`PROPS.book('RULES', 1)`) needs a `v: 'something'` in the
state that changes when the prop changes, so the cut-out redraws.
Positions: people stand at y 0 (boardwalks y 0.18, on a counter y 1.26). Interior counter: x 2.2..3.2, clerk at x 3.55.

## 3. Storytime camera grammar (`core/director.js`): the default
Measured from 3D storytime Shorts (`teardowns/ref-shorts-style/teardown.md`); worked example: `projects/boss-and-assistant-ep02/src/shots.js`.
```js
const { shot } = makeDirector({ E, cam, add, scene: WORLD.scene, people: [boss, asst], act, beforeRender: (t, r) => WORLD.update(t, r.world) });
shot('S02', L(1) - 0.05, 'lasers → boss', [
  { pos: V(0, 0.4, 1.2), at: V(0, 1.2, -2), fov: 46 },                                  // opening setup (drifts in)
  { ...single(BX, Z0, HB), t: Wd('locked', 1) - 0.3, punch: [{ t: Wd('locked', 1) }] },   // 0.38 s camera move, then snap zoom
]);
```
- `act(t)` poses everyone for film time t (one function per dialogue line, so acting never restarts on a cut) and returns `{ look, trauma, world }`.
- Keys: `{ t, pos, at, fov, drift?, move?, punch?: [{ t, amt?, lines? }], track?(pos, at, t) }`. A key without `t` starts at the shot.
- One event per line: a cut, an in-shot move or a punch. Don't stack a punch and a move on the same line. Cut on a word start (`Wd()` / `L(i) - 0.05`).
- `single()` defaults: dist 2.8 m, fov 38, side ±0.3 (alternate sides between speakers), look 0.18 m under the head centre. Head centre ≈ 1.62 for a 1.82 m Toon, 1.55 for 1.74 m.
- New projects start from `example/src/shots_starter.js` (copied to `src/shots.js` by `tools/new_tall_tale.py`): one `single()` per line on the speaker, `twoShot()` for the narrator, a punch on lines ending in "!". Replace its set, looks and acting, then add inserts and in-shot moves.

### Legacy rigs: `CAM.*` + `shootRig` in `core/engine.js` (one-off moments only)
1. `CAM.pan(pos, targetFrom, targetTo, k)` — Introduce the world
2. `CAM.pushIn(from, to, at, k)` — Emphasize emotion
3. `CAM.ots(shoulderPos, subjectPos, k, drift, side)` — Establish character interaction
4. `CAM.whipPan(pos, targetFrom, targetTo, k)` — Create energy and surprise (pair with `drawWhipBlur`)
5. `CAM.sideTracking(from, to, offset, k)` — Follow lateral action
6. `CAM.sCurveTracking(p0, p1, p2, p3, atFrom, atTo, k)` — Dynamic Bezier movement
7. `CAM.lowAngle(basePos, targetPos, k, push)` — Amplify dramatic action
8. `CAM.pov(eyeFrom, eyeTo, lookTarget, k, t)` — Immerse audience first-person
9. `CAM.pushOut(closePos, widePos, at, k)` — Reveal the bigger picture
10. `CAM.reverseTracking(charStart, charEnd, aheadDist, height, k)` — Follow forward motion
11. `CAM.twoShot(posA, posB, k, dist)` — Balanced emotional/duel framing
12. `CAM.craneOut(lowPos, highWidePos, atStart, atEnd, k)` — End with cinematic reveal

## 4. Shot anatomy (legacy example `example/src/shots.js`; new work uses §3)
Build every set once at the top, give each set its own cut-outs, then per shot: place people, `set()` their state from
`t`, `shoot(scene, people, camFrom, camTo, lookFrom, lookTo, k, LOOK)` (moves the camera, turns everyone to face it,
renders with depth of field), `blit()`, then any 2D overlay (a RETURN TO SENDER stamp). Cues go on the word
(`cue(Wd('banned', 17), 'stamp')`).

## 5. QA pitfalls
- A cut-out seen from the side becomes a sliver: keep the camera within ~60° of facing people (`.face(cam)` handles the rest).
- People inside furniture: check feet heights (boardwalk 0.18, counter top 1.18 + scale 0.08).
- Shadows only fall inside the sun's shadow box: move `sun.key.target` near the action when you build a new set.
- Rendering speed: same as Deep Dive (`SOFTWARE_GL=1 QS='&res=0.6&aa=0&shadow=1024' FPS=24` without a GPU, ≈2-3 s/frame).
