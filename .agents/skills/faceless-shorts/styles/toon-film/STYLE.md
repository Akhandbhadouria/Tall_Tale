# Toon Film: storytime Shorts in the Shadow Thief process, 9:16 (channel default since Dec 2026)

A tall tale that hides a true fact, told by one narrator, acted by the user's own toon cast (organic pebble heads, pear
torsos, brush outlines that swell and taper) inside painted, lit 3D sets, with a camera that never stops moving and
one white word on screen at a time. Built in code: three.js scenes inside Remotion, rendered at 1080x1920, 30 fps.
Worked example: **The Shadow Thief** (`projects/shadow-thief/`, `src/films/shadow/`; 51 s, 17 shots, 8 logged rounds).

**Voice, mix, mux, YouTube package and upload are Tall Tale's, unchanged:** `script.json` (same fields, same Kokoro
narrator and pacing, optional `lines_hi` for a Hindi track), `tools/build_dual_audio.py`, `tools/mix.py` (-14.2 LUFS,
bed -22 dB), `render_tall_tale.do_mux` (`renders/<slug>.mp4` or `_dual.mp4`), `youtube_package.json`,
`tools/upload_youtube.py`. Only the picture changed.

## 1. The process (the loop that made Shadow Thief)
1. **Scaffold:** `.venv/bin/python tools/new_toon_film.py --title "<Title>" [--series <name>]` → `projects/<slug>/`
   (the kit, `node_modules` linked to the kit's shared copy, `script.json`, `youtube_package.json`, `sfx.json`).
2. **Script** in the format below, into `script.json` `lines` (narrator only by default).
3. **Voice:** `tools/render_toon_film.py projects/<slug> --stage audio`, then `--stage words` (the take's word times
   become the film's clock: `src/films/main/words.json` + `timing.json`; `sfx.json` → `data/cues.json`).
4. **Build the film** in `src/films/main/` (`world.ts` sets, `looks.ts` light per beat, `film.ts` W table + shots +
   cast). The scaffold's film cuts once per line so it renders on day one; replace it with the story's own shots.
   Read `projects/shadow-thief/src/films/shadow/` first: every pattern below is in it.
5. **Check:** `--stage check` (TypeScript; a W word missing from the take fails here), then `--stage sheet` and READ
   `review/<slug>_sheet.jpg`. Fix framing before any full render (stills cost seconds, a render minutes).
6. **Mix + render:** `--stage mix`, `--stage render` → `renders/<slug>.mp4`.
7. **Measure** (optional loop): `--stage measure` → `review/measure_NN/compare.md` against the reference channel's
   three videos. One gap per round, logged in `REVISIONS.md` (gap, fix, numbers before/after), then re-render.
8. **Package & upload** exactly as Tall Tale (`yt-package`, `yt-seo`, `upload_youtube.py`). Always pass **1–2 reference stills** from the rendered video + `script.json` to `image-generator` so the AI thumbnail keeps the exact same toon characters while composing a custom hero scene (`renders/thumb_<slug>.jpg`), never a plain video screenshot.

## 2. The format (keep pile, measured on the reference channel: `reference/teardown.md`, `style.json`)
| | target |
|---|---|
| Story | strange act in the first second → doubters → escalation → crisis → "here's the weird part" / "you see" explainer at 66–75 % → payoff |
| Length | 40–65 s |
| Cuts | 12–19 a minute (joins turn most line changes into camera moves), mean shot 3–4.4 s, first cut 0.8–4 s |
| Camera | always moving: handheld push/pull most of the time, push-ins, the odd snap zoom (`snap()`) |
| Captions | 1 word (short words paired: `pairShort: 2, pairWords: ['the','and']`), hold 0.33–0.37 s, y 70.5 %, 0.13–0.14 s lead, Inter 900 white, dark outline |
| Picture | brightness 0.26–0.43 (TRIM gamma ~1.14), saturation 0.39–0.59 |
| Light | changes with the story: day → sunset (`SQUARE_DUSK`) → moonlit night for the crisis (`LAB_NIGHT`) |
| In-world text | the key noun on a sign or board in the explainer (Shadow Thief's chalkboard easel) |
| Sound | Tall Tale's mix: one narrator, a continuous bed, sparse effects on words (`sfx.json`) |

Voice pace note: the reference narrates at ~225 wpm; the channel's Tall Tale voice settings (~195–200 wpm) are kept
on purpose (the user's choice: voice unchanged). The picture targets above don't depend on it.

## 3. Engine map (`kit/src/`)
| file | gives you |
|---|---|
| `engine/cast.ts` | `Actor(spec)`: a canvas cut-out that faces the camera; `Pose` (face, arms, armsFrom/armsK easing, turn, look, walk, talk, emanata, lean, tilt, bob, shake). Draws in the user's toon style by default (`toonLook(spec)` from the spec's colours, or `spec.toon` for a full look); `classic: true` for the kit's old round-head drawing |
| `engine/toon.ts` | the toon drawing (ported from `review/char_style_test/test_toon.js`): look `{ body, pattern: plain│apron│vest│royal│cowboy│labcoat│shirt│tunic│greatcoat│stripes│print│overalls, patCol, collarCol, btnCol, sleeve: none│short│rolled│long, sleeveCol, cuffCol, hem (coat length px), epaulettes, epCol, aiguillette, sash: leopard, splat (paint), hat: none│tophat│cowboy│crown│helmet│skullcap│bun│peaked│bushhat│headwrap│pillbox│schoolcap, hatCol, band, badge, hair: sideTufts│parted, hairCol, neck: bowtie│tie│collar, neckCol, extra: [mustache, glasses, monocle, straw, bruise], beard: goatee│longWhite, belt: holster│leather, blush }` |
| `engine/core.ts` | renderer, ink pass, bloom, depth of field, grade |
| `films/main/film.ts` | the machinery: `Shot` (a, b from W, look, cam, act, dissolve, aperture, hand, shutterMax, grade), `move`, `drift`, `snap`, `join`/`joinAt` (a cut → a camera move), motion blur, dissolves (9 frames), `put()` |
| `films/shadow/shade.ts` | a character's ground shadow drawn from its own canvas: lie, rise (`rise`), slide (`at`), shrink (`scale`), face the camera as it stands (`cam`) |
| `films/shadow/world.ts` | two full sets (a lab, a town square), `sign()` for in-world text, props that animate (lever, bulbs, jars, pigeons) |
| `films/shadow/looks.ts` | `SQUARE`, `LAB`, `LAB_RUN`, `SQUARE_DUSK`, `LAB_NIGHT`, film-wide `TRIM` |
| `engine/sets/` | **toon-sets** (the background standard, Dec 2026 default; `.agents/skills/toon-sets/SKILL.md`): `surface()` painters (metal, checker, mud, strata, cliff, carpet, quilt, perforated, concrete, asphalt, canvas, bark, wicker + paint.ts's), `PaintedSky`, `Planet`, props (`rbox`, `scatter`, `sandbagWall`, `crate`, `barrel`, `sign`, `decal`, `wire`, `poleLine`, `barbedWire`, `pipe`), `Screen`, `Skyline` (city, ruins, industrial, forest, hills, mesa), `SmokeColumn`, `Sparkles`, rigs (`HARD_DAY` … `SPACE`), height fog, `terrain`, four recipes (trench, station, street, orbit) |
| `films/setlab/` | the toon-sets test bench: every recipe, camera and rig; render its stills and run `qc_sets.py` |
| `engine/motion.ts` | **body mechanics** (Dec 2026 default): `travel` (walk/run with leg phase from distance, bounce, lean, counter-swinging arms, eased start and settle), `jump` (anticipation, stretch, air, landing squash, recovery), `sit`, `gestureTrack` (spring-eased arm keys, the hand trailing the elbow; `wave`, `beat`, `clap`, `thumbs`, `facepalm` + every `Arms`), `faceTrack` (expression keys behind a blink, head pop, emanata ramp), `speak`/`syllables` (mouth and nods from syllables), `listen`, `idle` (breathing, weight shift, head drift, seeded blinks), `compose` |
| `engine/framing.ts` | **the Shorts safe-area guard**: `fit(cam, actors, 'full'\|'medium'\|'close')` dollies back along the aim until feet/hips/chest-to-hat sit inside SAFE (6 % left, 13 % right, 8 % top, 15 % bottom); `occluded()` names anything between the lens and a face; `report()` logs `[framing]` lines (`stills.mjs`/`render.mjs --log`) |
| `films/movelab/` | the movement test bench (20 s): idle, walk, run, jump, sit/stand, gestures, expressions, talk, wave, with the guard on |

## Sets: reference-grade backgrounds (default, Dec 2026)
Every film's world follows `.agents/skills/toon-sets/SKILL.md`. The template `films/main` is wired for it: `PaintedSky`
in place of `Sky`, height fog, each `Look` carrying `paint`, `hfog`/`hfogTop` and a `far` tint, `World` returning
`far` (Skyline silhouettes) and `update(t)`, grades absolute in the reference bands (no `TRIM`). In short: painted
and bevelled everything, one hard key with near-black shadows, glowing practicals, three depth layers with the far
one in the haze, a painted sky per story beat, 6–15 story props with signs for the key nouns, one wet or glossy
surface, something moving. Gate: `qc_sets.py` on stills before the full render. Worked example:
`projects/the-bridge-trap-v3` (a red-rock canyon with two building sites; QC 10/15 → 14/15 against V2's sets).

## Movement: every body part moves on its own (default, Dec 2026)
A character is never moved as one still picture. In `act()`, build each actor's pose with `engine/motion.ts` and pass
it to `put()`; `alive()` adds `idle()` underneath (breathing, weight shift, head drift, blinks) to every pose.
- **Getting somewhere:** `travel(t, {from, to, t0, t1, gait}, camRight)` gives the position and the pose (walk 1.15 m
  or run 2.0 m a stride, so feet don't skate). Never slide a standing figure.
- **Jumps, falls, sits:** `jump()` (lift its `y` onto the feet), `sit(k)` with the feet just in front of the seat.
- **Arms:** `gestureTrack(t, [[time, gesture], ...])` springs between gestures; a talker gets `beat` on the stresses.
- **Faces:** `faceTrack(t, [[time, face], ...])` changes behind a blink with a head pop; a reaction close-up after a
  shock gets `shock` → `worried`/`cry` keys, not one held face.
- **Speech:** the narrator is the only voice, but a character a line is about reacts: `listen()` nods at phrase ends;
  `speak(t, syllables(...))` only in a scene written as dialogue.
- Merge with `compose(base, idle, travel.pose, gestures, face, ...)`: dip/lean/tilt/turn add, the rest last-wins.
Test bench: `films/movelab` (render: `node scripts/render.mjs --id MoveLab --name dummy --log out/movelab/framing.log`).
The template (`films/main`) already shows each one: a gesture and a nod (wide), a face change (close-up), a `travel`
walk with a pointing arrival (low angle) and a `jump` (pull back). Worked example on a full story:
`projects/the-bridge-trap-v3` (REVISIONS.md, "movement + framing"): walks in, hops, a head shake, nods, a fright jump,
knees giving way, a jump for joy.

## Framing: zoomed out for 9:16, nobody cut off (default, Dec 2026)
Every template shot runs the guard (`engine/framing.ts`) after `act()`: the camera dollies straight back along its aim
until each subject's required points are inside the Shorts safe area, smoothed over ±0.3 s so it eases out ahead of
a jump or a raised arm. Per shot: `fit: 'full'` (feet to hat: walks, runs, jumps, two-shots), `'medium'` (hips to
hat: the default), `'close'` (chest to hat: reactions; never tighter), or `false` for an insert or a deliberate crop;
`subjects: (t) => [...]` when only some of the cast must stay in (an entrance may cross the edge). Start shots wider
than before: a close-up is fov 40–44 at 1.6–1.9 m from the face, not 1.3 m; a pull over ~1.6 in the log means the
shot is set too tight. Gate before the full render: stills with `--log out/framing.log`, then
`grep -E "margin=-|OCCLUDED|FORCED" out/framing.log` must print nothing (a face behind a cable, a post or a wall is
fixed by moving the camera or the prop, never by accepting it). The guard never dollies a camera under the ground: a
low camera pulls back level at 0.25 m. A shot that pushes into an object (a screen, a map) on purpose drops its
subjects for the push (`subjects: (t) => t < X ? ['maya'] : []`); an entrance from the edge is not held until the
character arrives.

## The subscribe outro (every film, automatic)
`render` / `mux` append the channel's outro (kit `src/films/outro/`: the schoolboy and the chief on a starry stage,
a giant SUBSCRIBE button, the smack, the click, confetti) after the story. `tools/build_outro.py` records its three
lines, times them, renders it once and caches `kit/out/outro/outro_final.mp4`; it rebuilds itself when the scene's
files change (`--force` to rebuild anyway). Skip for one film with `--no-outro` or script.json `"outro": false`.
Measure stage numbers include the outro's 11.7 s.

## Wardrobe: every character is dressed for the story (default, Dec 2026)
No plain blobs. Every cast member gets a full `toon` look built from real clothes, chosen for who they are in this
story and where it happens (worked example: `projects/cow-eyes`, a Botswana village):
- **A garment** (`pattern`): shirt, tunic, greatcoat, overalls, stripes, print, labcoat, apron, vest... not `plain`.
- **Sleeves** (`sleeve`): `rolled` for workers, `long` + `cuffCol` for officials/formal, `short` for kids and heat.
- **A collar or neck piece** (comes with shirt/tunic/greatcoat; add `neck: tie│bowtie` where it fits).
- **A hat or hair** that names the role: peaked (officer, guard), bushhat (farmer, ranger), pillbox (chief, ruler),
  schoolcap (kid), headwrap (village woman), helmet, tophat, crown.
- **One story detail**: paint splats on the painter, epaulettes + braid + `hem` on the boss, a leopard sash on a chief,
  a badge, a belt. Status shows in the clothes: the more powerful, the more gold and the longer the coat.
- **Colours**: each character a different main colour, readable against the set; costume true to the place and era
  (local prints, uniforms of the time). Never copy a reference image's outfit: use it to learn *how* clothes are drawn.
- Check the cast in a lineup or on the sheet: sleeves must sit on the arms in every pose the film uses.
- **Fuller body (option, Dec 2026):** `limbs: 'full'` swaps the ink-stick legs and arms for trouser tubes
  (`trouserCol`), shoes (`shoeCol`), skin arms and mitten hands (`skin`, default the head colour). Head, torso and ink stay
  the channel's. Worked example: `projects/the-bridge-trap-dummy`.

## 4. Rules learned in the Shadow Thief rounds (`reference/shadow-thief_REVISIONS.md`)
- **Every time from W** (word starts in `words.json`), never raw seconds: a new take moves the whole film.
- **Cut less than once a line:** `joinAt(S, id, W.word, 0.9–1.4)` turns a cut into a move. Keep a join's blend ≥ 0.7 s.
- **Frame for 9:16:** line things up in depth, not side by side. Check every character's head and feet on the sheet.
- **Nothing between the lens and the subject:** hoses, counters and tables were the commonest fault; move the prop or
  raise the camera.
- **Cut-outs face the camera.** Anything that stands up from the ground (a shadow, a ghost) must turn to the lens as
  it rises (`cam: f.core.camera.position`), or it reads as a black blade.
- **A lectern / counter hides a short figure:** keep furniture under the chest line.
- **White heads bloom:** keep `bloomThreshold` ≥ 1.0 in looks with bloom.
- **Light per beat:** a look per story time (day, sunset, night); a join blends looks inside the move.
- **The explainer shows the fact in the world** (a board, a sign, a labelled object).
- **Captions pair short words** so a caption stays ~0.35 s; never across punctuation.
- **Measure at full size** (stills and drafts lie about brightness), one gap per round, undo a fix that doesn't move
  its number.

## 5. QA pitfalls
- Contact sheet first (`--stage sheet --step 2`), full render last. A sheet frame at a join shows motion blur: normal.
- `npx tsc --noEmit` throws on a W word not in the take: re-read the take's words (Whisper may write "Dr." or "2").
- Renders need the GPU (ANGLE); ~5 min for 50 s at motion-blur quality on this Mac.
- Disk: projects link the kit's `node_modules`; never `npm install` inside a project.
