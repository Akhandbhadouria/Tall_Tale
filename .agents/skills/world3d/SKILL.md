---
name: world3d
description: >-
  The channel's DEFAULT video style: a code-built 3D animated Short (World3D story pipeline) - bean-stickman cast (big drawn faces, hats, outfits), script-driven code-built locations (western town, mine,
  room, anime-scenes village (painted trees, toon grass, clouds, poles), cinematic 3D camera opening on a tilt-shift
  miniature, and a Lemo-Opuscar blueprint sheet that explains the story's concept. One topic/description in ->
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
- Turn the topic into **an underdog story with one teachable idea**. Shape it as:
  1. Hook (line 0).
  2. Stakes.
  3. The obvious way fails, or the crowd mocks the underdog.
  4. The odd move.
  5. The payoff.
  6. **2–3 explainer lines**: "Here's the trick..." plus numbers.
  7. The consequence, then the button.

  Aim for 9–12 lines of 10–16 words each (about 35–50 s), narrator only.
- Choose a concept you can draw in 2D on a sheet: forces, ratios, before/after, a timeline, a comparison, or
  a cause → effect chain. Real numbers that you compute are better than adjectives.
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
- **Explainer:** an Oscilloscope Math CRT stands in the set (`explainer.at`, `face`); place it near the action,
  clear of the bullet path. Its lines draw in drafting order:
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
