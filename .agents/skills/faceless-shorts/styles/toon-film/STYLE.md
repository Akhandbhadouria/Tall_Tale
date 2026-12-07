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
