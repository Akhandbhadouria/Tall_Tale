---
name: world3d
description: >-
  The channel's DEFAULT video style: a code-built 3D animated Short (World3D story pipeline) - bean-stickman cast (big drawn faces, hats, outfits), script-driven code-built locations (western town, mine,
  room, anime-scenes village (painted trees, toon grass, clouds, poles), cinematic 3D camera opening on a tilt-shift
  miniature, story-first scripts (stakes, big question, head fake, re-hook) and, only when logic needs it, a Lemo-Opuscar Tablet Sketch explainer. One topic/description in ->
  scripted, voiced, directed, QA'd, rendered Short + bespoke thumbnail out. Use for every `letsgo` / new video
  unless the user asks for Cinema 2.5D or another legacy style.
---

# World3D story films (default)

The goal is a Short like `projects/ricochet-shot/renders/ricochet-shot.mp4` (spec copy in
`world3d-pipeline/examples/ricochet-shot/`), made from any topic: bean stickmen, the script's own locations, and a
camera that shows every narrated action. Older looks: `projects/boulder-world3d/`, `projects/crooked-scale/`. The spec for `story.json` is `world3d-pipeline/STORY.md`, and the
engine documentation is `world3d-pipeline/README.md`. The output is 720x1280 at 30 fps, H.264 + AAC at
-14.2 LUFS.

Driver: `D=".venv/bin/python world3d-pipeline/tools/render_world3d.py projects/<slug>"`, then run `$D --stage <stage>`.

## 1. Story (Lemo-Opuscar first)
- If the Lemo library is missing, fetch it with `bash tools/get_lemo_opuscar.sh`, then read the relevant parts of
  `.agents/skills/lemo-opuscar/library`. Also read `channel/voice.md` and `.agents/skills/yt-script/SKILL.md`.
- **Write it as a STORY, not an explanation.** Every script is built from four loops:
  1. **Stakes** – a character the viewer can root for, something they can lose, and a clock (urgency) by line 1–2.
  2. **The big question** – give just enough context that a question pops into the viewer's head ("how do you
     watch the enemy without being shot?") and do not answer it yet.
  3. **The head fake** – lead them to expect A (the obvious answer, the crowd's bet, the likely failure), then snap
     the story to B on one word. Put a `silence` cue right before the snap.
  4. **The re-hook** – the moment one loop closes, open the next ("...but that was the easy part."). No line may
     end with every question answered except the last one.

  Aim for 9–12 lines of 10–16 words each (about 35–50 s), narrator only.
- **Explain only when the story needs it.** Most films need no explainer at all: the action and the camera tell
  it. Add one only when the payoff hangs on a piece of logic the pictures alone can't carry (a mechanism, a ratio,
  a trick with numbers), and then keep it to **1–3 lines inside the story**, never a lecture. When you do explain,
  use the **Tablet Sketch Explainer** (`"style": "tablet"`, see STORY.md): a pencil-and-colour page that pinches in,
  draws the logic with real numbers, ends on a written verdict, and dissolves back to the world.
- Fill in `TREATMENT.md`: the one-line story, the three structures, the native move, the beat sheet, and the
  sound plan.

## 2. Scaffold and audio
```bash
.venv/bin/python world3d-pipeline/tools/new_world3d.py <slug> --title "<Title>" --topic "<the user's topic>"
```
- Write `script.json` with these settings: music `bounce` (light comedy), `tension` (mystery) or `bed`; speed 1.14,
  narrator 1.22, gap .10, lead .12, outro .60, and pauses of at most .35.
- Write `sfx.json` with one cue per visible action. Add `silence` cues (dur .5–.6, offset −dur) right before the
  turn and before the stamp word.
- Run `$D --stage props`, then `audio`, then `words`, then `mix`. Read `data/lines.json` and `data/words.json`:
  every action and cut locks to these word times.

## 3. Direct `story.json` (see STORY.md)
- **Sets (locations follow the script):** list every place the script names in `sets` (`western`, `mine`, `room`,
  `village`) and give each beat its `set`; move characters between sets with `place`. Never put a western or mine
  story in the village.
- **Cast:** 2–6 bean stickmen (engine/bean.js, from the channel's reference frames): each gets its own shirt colour
  (`outfit`: shirt/plaid/vest/sweater/overalls + belt, buckle, suspenders, holster), a hat (cowboy, miner, beanie,
  top, cap, bowler) and facial hair (mustache, goatee, beard, stubble). Hand props (`revolver`, `rifle`, `bread`...)
  start `hidden` and appear in the fist.
- **Camera follows the script:** leave `shot` out and the planner cuts to what each line narrates (loading → hands,
  shoot → bullet follow → ricochet → impact, walk → track, reaction → close). Use `hits` on `shoot` so each impact
  lands on its word. The planner picks angle, lens and move from the action and emotion (low angle for power, high
  for fear, snap push-in that settles on shock, whip pan to what is pointed at, POV for a look, macro for loading),
  joins same-subject framings into continuous 3–7 s takes, and syncs kicks / whip pans to sfx cues. Hand-direct a
  line only when the planner misses the point; then give each shot its `move`, `lens`, `angle`, `ease`, `settle`,
  and `take: true` to make it one continuous move (STORY.md lists them).
- **Props:** kit Sculta props plus procedural ones. Use `parent`/`local` for things that ride on other things.
  Use `keys` for moves, tilts and swaps, timed to words.
- **Beats:** give every line acts for every character in frame, and a face for every reaction (the face drives the
  camera angle and move). Prefer fewer, longer moves over many cuts.
  - Typical order: `tilt` opener → `medium`/`close` on the hero → `establish` → `insert` on the key prop →
    `group` reactions → `crane` last.
  - Point and talk shots read best at `az` 60–80 with the arm toward the camera side.
- **Camera = one take per location:** inside a set the camera never cuts; it travels framing to framing (glides,
  whip pans, a push into the oscilloscope). Only a change of location cuts: plan 1–2 sets for 1–2 cuts.
- **Look:** lit heads and light cloth colours, varied `head` / `body` shapes per character, anime-clouds sky and
  cloud shadows (STORY.md).
- **Explainer (optional):** default to `"style": "tablet"` (Tablet Sketch Explainer) when the story needs one;
  plan the page for the final whole-page view (about six drawings, a dozen short notes), give drawn objects `fill`
  colours (soft subject colours) and re-register a colour (`refill` + `refillAt`) when the thing changes. The older
  in-world Oscilloscope Math CRT (`scope`, `explainer.at`, `face`) or Blueprint sheet stay available. Lines draw in drafting order:
  1. outline;
  2. dimensions with `{counting}` labels;
  3. balloons;
  4. formula;
  5. notes;
  6. the title-block verdict (`from` gets struck out, then the red `stamp` lands).
- Set `"thumbnail": {at, cam, headline}`.

## 4. QA loop (mandatory) → render → thumbnail
- Run `$D --stage shots` and read the shot list (`review/shots.json`: position, target, move, angle, lens, duration,
  easing per shot): no story shot under ~0.9 s outside the bullet chain, takes where one subject carries a line.
- Probe the key moments with `$D --stage probe --times ...`, then run `$D --stage sheet --step 2` and look at
  **every** frame. Check for:
  - occluded or cut-off subjects;
  - a camera inside or behind a prop;
  - wrong facing;
  - an action that misses its word;
  - blueprint text overlapping or falling outside the frame.

  Fix `story.json`, then check again.
- `$D --stage qa` must pass: props, timing, camera above the terrain, camera outside solids. After the render it
  also checks format, duration and loudness.
- Render with `$D --stage render --workers 2`, producing `renders/<slug>.mp4`.
- Make the thumbnail with `$D --stage thumb`, producing `renders/thumb_<slug>.jpg`. This is a fresh hero-camera
  render plus the headline, never a video frame. Look at it before calling it done.
- Then write the YouTube package (`youtube_package.json`) and upload only if asked, per AGENTS.md.

If you edit `world3d-pipeline/kit/engine/*`, run `$D --stage sync`. Never delete project files, renders or caches
without the user's permission. Keep old renders by renaming them `_v1`.

## Wardrobe and sound (added)
- Dress every character in real 3D clothes: cast `"style"` = `S01`–`S15` (explorer, scientist, detective, tycoon,
  worker, soldier, king, villain, professor, pilot, pirate, ninja, cowboy, monk, tech hero) or `PRISONER`/`GUARD`/`WARDEN`
  (engine/wear.js); override pieces with `hat`, `hair`, `wear: {...}`. See STORY.md, Cast.
- Sound effects come from earshot: `sfx.json` cues with `"sound": "<earshot id>"` (setup: `bash tools/setup_earshot.sh`).
- Portrait framing: the horizontal view is ~0.56× the vertical; keep two-shots tight and give dolly-ins an `amount`.
- **Visual quality (default look):** read `world3d-pipeline/kit/engine/skills/visual-quality/SKILL.md` before building or
  restyling a set. Outlined toon cast, painted PBR sets (`paint.js` sand/cobbles/bricks + `planarUV`), contact shadows,
  warm noon or warm interior moods, `debris`/`pop` FX on every action, cast cheated toward camera at 40–90 % of frame
  height. Check the first 10 s with `--stage preview --label vN --ref <reference.mp4>` before the sheet.
- **Motion and camera checks (cartoon-shorts-kit):** before the final render, also run `--stage check --seconds 30 --label X`
  (camera cuts and dead frames, planted feet, cast inside walls, flicker). Planned events go in the project's `checks.json`,
  each with a why. See `world3d-pipeline/kit/engine/skills/csk-integration/SKILL.md`.
