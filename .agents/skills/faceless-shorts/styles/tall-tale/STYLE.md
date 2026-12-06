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
- Camera always moving: push-ins, pans, crane-downs, multi-plane foreground peeking (large close characters framing the background), overhead top-down tables, and punch-ins on reveal words. New shot every 1.5-3 s with fast directional/radial whip-blur transitions (`drawWhipBlur` in `core/mg.js`) between distinct setups.
- Bright midday sun outside, warm bulbs inside, pink sunset for endings or flashbacks; mix in crisp 2D motion-graphic cutaways (`drawCutawayPoster`, `drawRadarCard`, `drawUiMonitor`, `drawThoughtBubble`, `drawPopupStat` from `core/mg.js`) to break up 3D stretches.
- Captions: energetic 2–3 word chunks (`<= 18` chars), white Inter Black (`66 px`, `lineWidth 12`) with crisp edge and shadow at `y 1415` so custom characters and graphics have room to breathe.
- **Script & Story Psychology (`yt-script/SKILL.md`):** Build every script with **Stakes, The Big Question, The Head Fake, and The Re-Hook** following the 9-step storyteller workflow + `channel/audience_research.md` (concept analysis -> 3 approaches -> 5 verbal/5 text/3 visual hooks -> 4-act structure -> spoken dialogue script with `emotion`/`delivery`/`speaker` -> 10-field scene breakdown mapped to `CAM.*` -> ruthless retention audit -> 5 endings/CTAs -> 13-point quality check). Never use clichés or filler.
- **Narration + Character Dialogue (`cast` + `speaker`):** Use `tools/build_dual_audio.py`: English uses Kokoro (`am_michael`, `am_puck`, `bm_george`, `am_fenrir`, `af_heart`, `af_bella`), while Hindi uses **Google AI Studio (`gemini-3.8-flash-tts`, `Charon`, `Puck`, `Kore`, `Aoede` via `.env` `GEMINI_API_KEY`)** primary and automatically falls back to **Kokoro (`hm_omega`, `hm_psi`, `hf_alpha`, `hf_beta`)** if API quota/limit expires. **Default Pacing (Clear & Unhurried Dialogue Delivery):** Use `speed: 1.00–1.02` (`~145–150 WPM` EN), `speed_hi: 0.98–1.00`, `gap: 0.22` between dialogue cuts, `lead: 0.25`, `outro: 0.70`, `-14.2 LUFS`, with bilingual slot alignment so Hindi never overlaps or rushes. Keep `lines_hi` concise and length-matched to `lines`! Supports per-line `"emotion"`, `"delivery"`, `"pause"`, and `"speaker"`. Use `isSpeaking(t, '<id>') ? talk(t) : 0` from `core/timing.js` so only the active character moves their mouth, and captions highlight the active speaker tag & color automatically. Music `"bounce"` or `"tension"`. Crisp SFX (`whoosh`, `slide`, `pop`, `plop`, `thud`, `slam`, `ding`) synced to cuts & UI pops.
- Characters support `{ thick: true, gloves: true, cel: true, sleeveCol, pantCol, bootCol }` in `Toon` look for cel-shaded bodies, sleeved arms, gloved hands, and trousered legs/boots (falls back to stick limbs if omitted).
- True stories only, checked against good sources (museums, encyclopaedias, major outlets) and listed in `script.json`
  "sources". If sources disagree on a number, use the one most of them give and keep the wording simple.

## 2. Engine map (`example/src/`)
| file | gives you |
|---|---|
| `core/engine.js` | `makeEngine` (neutral tone, shadows, bloom, DoF, impact `flash`/`chromatic`/shake shader), `LOOK_PRESETS`, `quint`, `safePortraitDist`, `CAM` (`pan`, `pushIn`, `ots`, `whipPan`, `sideTracking`, `sCurveTracking`, `lowAngle`, `pov`, `pushOut`, `reverseTracking`, `twoShot`, `craneOut`, `crashZoom`, `orbitalSweep`, `diveThrough`), `shootRig`, `shakeOffsets`, `camera(fov)` |
| `core/toon.js` | `drawToon(g, look, st)`, `new Toon(look, { height, res })` (`1024x1024` non-circular pebble-head & 2-bone IK rig), `naturalBlink`, `naturalIdle`, `speechAct`, combat `PROPS` (`sword`, `shield`, `spear`, `boxingGlove`, `torch`), smear arcs, fight poses |
| `core/world.js` | sets: `mainStreet`, `interior`, `meadow`, `darkAlley`, `arenaYard` (living castle plaza), `forestCamp`, `grandHall`, `rooftopNight`; pieces: `sky, clouds, sunlight, hills, tree, pole, wire, lamp, barrel, crate, car, fence, bunting, signBoard, facade, building, extras`; painted textures `T.*`; `snapshot(E, scene, cam)` |
| `core/props.js` | `house()` (`.door` opens), `signpost`, `platformScale()` (`.set(lbs)`), `train()` (`.update(t)`), `rails`, `cubbies`, `mailSack`, `parcel`, `desk`, `poster(lines)`, `chickCrate()` |
| `core/captions.js` | 2–3 word `66 px` captions at `y 1415` with live active-word karaoke highlight, speaker color tags, emotion jitter/scale (`angry`/`whisper`/`funny`), `capY` override |
| `core/timing.js` | `L(i)`, `Le(i)`, `Wd(word, line)`, `lineAt(t)`, `speakerAt(t)`, `isSpeaking(t, who)` |
| `core/mg.js` | `drawWhipBlur`, `drawCutawayPoster`, `drawRadarCard`, `drawUiMonitor`, `drawThoughtBubble`, `drawPopupStat`, `drawHitBurst`, `drawSlashArc`, `drawActionLines`, `drawEmotionFX`, `drawSpeechBubble`, `drawSceneWipe`, `drawGlassCard`, `drawParticles` |

**Toon look**: `{ body, pattern: plain│check│stripes│overalls│vest│apron│stamps, patCol, hat: none│cap│bowler│boater│beanie│visor│tophat│bun│flower│bow│mailcap, hatCol, band, neck: none│bowtie│tie│scarf│collar, neckCol, dots, thick, gloves, cel, sleeveCol, pantCol, bootCol, extra: [mustache, glasses, freckles, blush, pencil, monocle, bandaid, scar, headband], kid, stamps }`.
**Toon state**: `{ mood: neutral│deadpan│smug│happy│laugh│shock│worried│angry│rage│furious│evil│villain│panic│sad│cry│ko│sly│proud│tired│dizzy, look: [dx, dy], blink, talk, mouthShape: auto│o│wide│eh, headTilt, headTurn, torsoTwist, shoulderTilt, breath, weight, strideL/R, footLiftL/R, toeTapL/R, browL/R, chestPush,
sweat, tears, armL / armR: [shoulder°, elbow°] (0 = down, 150 = up), handL / handR: open│point│calm│fist│grip, wristL/R, punchL/R, smearL/R, legs: stand│walk│run│sit│jump│crouch│lunge│kick│knockback│fallen, phase, lean, bob,
holdL / holdR: PROPS.x, flip }`. A prop made with arguments (`PROPS.book('RULES', 1)`) needs a `v: 'something'` in the
state that changes when the prop changes, so the cut-out redraws.
Positions: people stand at y 0 (boardwalks y 0.18, on a counter y 1.26). Interior counter: x 2.2..3.2, clerk at x 3.55.

## 3. 12 Cinematic Camera Rig Techniques (`CAM.*` + `shootRig` in `core/engine.js`)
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

## 4. Shot anatomy (see `example/src/shots.js`)
Build every set once at the top, give each set its own cut-outs, then per shot: place people, `set()` their state from
`t`, `shoot(scene, people, camFrom, camTo, lookFrom, lookTo, k, LOOK)` (moves the camera, turns everyone to face it,
renders with depth of field), `blit()`, then any 2D overlay (a RETURN TO SENDER stamp). Cues go on the word
(`cue(Wd('banned', 17), 'stamp')`).

## 5. QA pitfalls
- A cut-out seen from the side becomes a sliver: keep the camera within ~60° of facing people (`.face(cam)` handles the rest).
- People inside furniture: check feet heights (boardwalk 0.18, counter top 1.18 + scale 0.08).
- Shadows only fall inside the sun's shadow box: move `sun.key.target` near the action when you build a new set.
- Rendering speed: same as Deep Dive (`SOFTWARE_GL=1 QS='&res=0.6&aa=0&shadow=1024' FPS=24` without a GPU, ≈2-3 s/frame).
