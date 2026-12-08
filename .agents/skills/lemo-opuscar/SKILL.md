---
name: lemo-opuscar
description: Directing layer for Toon Films. Lemo-Opuscar's director method (treatment first, hook, native move, sound layers, silences, camera reasons, performance) plus four of its styles used as in-world devices (tilt-shift miniature wides, blueprint sheets, oscilloscope readouts, sci-fi toon reaction grammar). Use when building or restyling any Toon Film so the visuals read better and hold the viewer.
---

# Lemo-Opuscar inside the Toon Film lane

Source: **Lemo-Opuscar by Lemomo (LemoLab)**, https://github.com/lemomo-ai/lemo-opuscar. The docs are under
CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/) with an extra permission to follow and adapt them for our
own films, commercial ones included. The films we make are ours and need no credit. The docs themselves must not
be redistributed, so they live in `library/` (gitignored). Fetch them with `bash tools/get_lemo_opuscar.sh`.
This file is our own summary of how we use them, and it changes nothing in the originals.

The repo has ~99 styles. Our lane is fixed (English 3D toon storytime Shorts, AGENTS.md), so we take only these (Brick Toy only when the user asks for brick sets):

| From | Path | What we use it for |
|---|---|---|
| Director method | `library/DIRECTOR.md` | every film: treatment, hook, native move, sound, camera, performance, review |
| Technique | `library/TECHNIQUE.md` | deterministic render(t), one timeline, ASR voice check, −14 LUFS, review loop |
| Tilt-Shift Miniature | `library/styles/tilt-shift/STYLE.md` | **scale wides**: high oblique view, a sharp band and blurred top/bottom, saturated sun, the *scale reveal* |
| Blueprint | `library/styles/blueprint/STYLE.md` | **explainers**: a blueprint sheet in the set that draws itself, *live annotations*, a *title block as verdict* |
| Oscilloscope Math | `library/styles/oscilloscope-math/STYLE.md` | **science beats**: a green phosphor scope in the set, *live readouts*, a *cursor measurement*, *power-off* |
| Sci-Fi Toon | `library/styles/scifi-toon/STYLE.md` | **comedy grammar**: a reaction close-up after every absurd image, a shake on the key word, a dead-air reversal, a callback ending |
| Brick Toy | `library/styles/brick-toy/STYLE.md` | **brick sets** (on request): the world built from glossy studded plastic bricks on a real desk, translucent bricks for water and fire, a pull-back *scale reveal* to the desk. Kit: `src/engine/bricks.ts` (geometry adapted from the style's MIT demo code) |

The other styles stay out: they are flat-2D, live-action, maps, or news, all outside the lane. These four are not
used as whole looks. Each one becomes a **device inside the toon world** (a prop, a lens, a screen) while the
cast, captions and pacing stay Toon Film (`faceless-shorts/styles/toon-film/STYLE.md`).

## The workflow it adds to a Toon Film

1. **`TREATMENT.md` before `film.ts`** (DIRECTOR §4), in the project folder:
   - three candidate structures and the chosen one;
   - logline, and setup → turn → ending;
   - a benchmark: what to learn, what not to take;
   - a shot list with a reason for every shot (framing, angle, move);
   - a beat sheet keyed to narration words;
   - a sound table (ambience, foley, music state per section);
   - the **native move** at the peak.
2. **Hook in the first 3 s**: open on the most charged image of the story, not on setup.
3. **Sound in three layers** (ambience, foley on every visible action, music) and **two near-silences**: in mix.py
   terms, the music drops out (sfx `type` cues + a `silence` window) before the turn, and the first sound after it is the big one.
4. **Camera**:
   - at least 4 different moves;
   - one signature shot;
   - the subject at least 1/3 of frame height at key moments;
   - transitions made in the world (whip, wipe through a prop, a push into a screen), never default fades.
5. **Performance**:
   - anticipation → action → follow-through on every big move;
   - faces change emotion (the cast.ts Face set);
   - every absurd or shocking image is followed by a reaction close-up.
6. **Pace for the viewer**:
   - vary it, with one acceleration and one held breath;
   - in-world signs stay up long enough to read: letters ÷ 15 + 1.5 s.
7. **The failures to check on the sheet**:
   - subject too small or at the edge;
   - colour on the same colour;
   - captions over the subject;
   - a gag too fast to read;
   - blank frames at joins.
8. **One fix round** after the contact sheet, then render.

## Devices as three.js set pieces (toon-film kit)

- **Tilt-shift wide**:
  - a camera high (45–55° pitch) over a miniature of the set;
  - a blur band: two semi-transparent gradient planes near the camera, or the kit's DOF if available;
  - saturated `look` (sun, sat 1.2+);
  - vehicles and people move in stepped time (quantise t to 1/8 s).
  - Use it for the opening scale reveal or the "whole situation at once" wide.
- **Blueprint sheet**:
  - a canvas texture on a board or a giant sheet laid in the set;
  - Prussian blue ground, white lines that draw on with t (dash offset), dimension arrows that measure moving parts;
  - a title block whose STATUS field turns from APPROVED to FAILED, or to a stamp.
- **Oscilloscope**:
  - a CRT box in the set with a canvas screen: green trace and afterglow (draw the last N frames with falling alpha);
  - amplitude computed from the story's state (a live readout);
  - an amber cursor measuring the peak;
  - end with power-off, the trace collapsing to a dot.
- **Sci-fi toon grammar**: cut to a tight close-up with a 4–6 frame shake on the key word. Hold one slow push on a still
  two-shot in silence after the reversal. The last line or image calls back to the first.

## Credits

Put in the project's TREATMENT.md: `Directing method and style devices adapted from Lemo-Opuscar by Lemomo (LemoLab),
https://github.com/lemomo-ai/lemo-opuscar, CC BY-NC 4.0 (adapted).` Nothing is shown on screen. Our films need no credit.
