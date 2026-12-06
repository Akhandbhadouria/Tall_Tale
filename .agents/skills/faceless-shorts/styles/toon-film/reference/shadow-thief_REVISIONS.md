# The Shadow Thief: revision log

The RicksClips-style film "The Shadow Thief" (original story, our cast, our sets). Each round: the gap found against
their videos, the fix, and where it was checked. Their numbers: teardown/ (reverse-video). Picture only for now (the
user: "audio choro, pehle video improve karo"), so sound rows are blank and the film is silent. Scores out of 10
(Claude's judgement): look, motion, edit pace, captions, sound, story.

## Round 0: build (version 1 code)
- Script (176 words, 51 s at 225 wpm), placeholder word timings (`scripts/paced_words.py`), two sets, 9 characters,
  17 shots joined into 11 camera moves.
- Shadows are the film's own (`shade.ts`): a copy of each character's drawing laid on the ground away from the sun,
  able to rise, slide and shrink; living shadows are the rig in a silhouette mode (`uSil` in cast.ts).

## Round 1: every shadow was invisible
- **Gap**: no shadow anywhere, in a film about shadows. A red debug plane showed the mesh was placed; its alpha read 0.
- **Cause**: lying flat, the plane is seen at a grazing angle and samples a small mip level of the drawing, empty.
- **Fix** (`shade.ts`): sample the full-size level (bias -16). Checked: out/stills debug frames, then out/sheet_r2.jpg.

## Round 2: the stills sheet (out/sheet_r2.jpg)
- **Gaps**: the shop counter stood between the camera and the machine in every lab shot; the fountain filled the
  hook's foreground; living shadows read as grey people (uSil 0.9); the jar fills read as white; the last jar showed
  a fill, not Ida; the running lamps bloomed into a white disc over Ida's head.
- **Fixes**: counter, sign and hose moved to the front right, lab shots shot from the front left; fountain moved off
  the hook's line; uSil 1.0; glass 0.16 and a violet-black fill; the last jar empty with tiny Ida in it; lamp
  emission cut to about a third.

## Version 1 measured (teardown/work/ours_v1, measure.py --stems off, the same as theirs)
| | Theirs (3 refs) | v1 |
|---|---|---|
| Cuts a minute | 12.3 to 18.6 | 17.6 |
| First cut | 0.8 to 4.0 s | 3.43 s |
| Brightness | 0.256 to 0.431 | **0.469** (too bright) |
| Caption hold | 0.33 to 0.37 s | **0.23 s** (too quick) |
| Single-word captions | 70 to 74% | **97.6%** |
| Caption y | 70.5% | 70.7% |
| Warmth | -0.004 to +0.126 | 0.19 (a yours-pile colour: kept) |

Scores v1: look 6, motion 7, pace 7, captions 6, sound 0 (silent, on hold), story 7.

## Round 3 (version 2): glowing heads and the peel
- **Gaps**: the running lab's bloom turned Ida's white head into a glowing disc; the rising shadow stood edge-on (a
  sliver) and inside her; the hook's shadow was a smudge from 2 m up; a purple disc sat in the jar before it filled.
- **Fixes**: `LAB_RUN` bloomThreshold 0.85 to 1.05; the shadow peels up a step away along the sun line and turns to
  face the camera as it stands; the hook shot from above; the jar fill hidden while empty. Checked: out/sheet_v2.jpg.
- Scores v2: look 6.5, motion 7, pace 7, captions 6, sound 0, story 7.5.

## Round 4 (version 3): captions, brightness, framing
- **Gaps** (v1 numbers, v2 sheet): caption hold 0.23 s against their 0.33 to 0.37; brightness 0.469 against their
  top 0.431; the hook shadow still blobby; in the floor shot and shot 14 Ida was cut off by the frame and the vacuum
  hose crossed in front of her; her own jar still showed full after "every jar was empty".
- **Fixes**:
  - captions (`Captions.tsx`, new `pairShort` and `pairWords`): a word of 2 letters or fewer, or "the" and "and",
    shares its caption with the next (never across punctuation). On our words: 139 captions, 73% single, mean hold
    0.364 s (a timing threshold couldn't do it: at 225 wpm every word is 0.2 to 0.3 s, so it paired all or none);
  - `TRIM.day` gamma 1.14;
  - shadows drawn 1.8x long and crisper (blur taps halved); the hook shadow at 0.95 alpha and framed left;
  - the hose slung overhead; floor shot from above her shoulder; shot 14 further back with Ida by the jar table;
  - the jar empties at "Then".
- Checked: out/sheet_r4c.jpg. Measured: see version 3 below.

## Version 3 measured (teardown/work/ours_v3, compare_v3.md)
| | Theirs (3 refs) | v1 | v3 |
|---|---|---|---|
| Cuts a minute | 12.3 to 18.6 | 17.6 | 18.8 |
| Mean shot | 3.08 to 4.35 s | | 3.0 s |
| Shots under 1 s | 0 to 38% | | 17.6% |
| First cut | 0.8 to 4.0 s | 3.43 s | 3.43 s |
| Brightness | 0.256 to 0.431 | 0.469 | **0.428** (in range) |
| Saturation | 0.388 to 0.587 | | 0.436 |
| Caption hold | 0.33 to 0.37 s | 0.23 s | **0.37 s** (in range) |
| Caption y, height | 70.5%, 4.22 to 4.37% | 70.7% | 70.7%, 4.22% |
| Edge pixels (detail.py) | 1.11 to 5.69% | | 2.22% |
| Laplacian (detail.py) | 205 to 1445 | | 69: not comparable across sources (detail.py's own note: it measures the encoder); not chased with fake grain |
| Warmth | -0.004 to 0.126 | 0.19 | 0.184 (yours pile: kept) |

Scores v3: look 7, motion 7, pace 7.5, captions 8.5, sound 0 (on hold), story 7.5.

## Round 5 (version 4): the light tells the time; two beats that didn't read
- **Gaps** (theirs side by side with v3 at 3, 20 and 40 s): their light changes with the story (sunset, moonlit night
  for the crisis), ours was afternoon all through; at 40 s the mayor's shadow stood behind a lectern 1 m tall, only
  its hat showing, and the pigeons read as grey balls; in shot 14 Ida blocked her own shadow's walk.
- **Fixes**: `SQUARE_DUSK` for "By Friday, the whole town was shadowless"; `LAB_NIGHT` (moonlit, plum-blue, the
  machine's lamps warm) for "Ida's shadow walked into the lab"; the lectern 0.55 m; pigeons 1.5x with white eyes and
  wings; the podium shot from higher; shot 14 follows the shadow from the right of frame to the lever from its first
  word, Ida off to the left. Checked: out/sheet_r5a.jpg to r5d.jpg.

## Version 4 measured (compare_v4.md)
Cuts 16.5 a minute, mean shot 3.4 s, brightness 0.415, saturation 0.447, caption hold 0.37 s at 70.7%: every picture
row inside their range. Scores v4: look 7.5, motion 7.5, pace 8, captions 8.5, sound 0 (on hold), story 8.

## Round 6 (version 5): two beats that still didn't read (v3 contact sheet)
- **Gaps**: the baker's shadow rose edge-on, a black blade (the ghost shadow had no camera to turn to); a table hid it;
  in the end shot Ida's shadow stood in front of the lens, a black wall.
- **Fixes**: the rising shadow turns to the camera; the bakery shot from higher; the end shot's shadow by the shelf.
  Checked: out/sheet_r6a.jpg, r6b.jpg.

## Round 7 (in version 6): the explainer's fact on an in-world sign
- **Gap**: their explainers put the key noun on screen in the world (ref 2's "STORM OIL" tin); ours showed only Ida.
- **Fix**: a chalkboard easel in the square, "A SHADOW = THE LIGHT YOU BLOCK", shown in the explainer shot only.

## Round 8 (version 6): the cast in the user's own character style (the user's request)
- The user's style test (review/char_style_test: test_toon.js and its two sheets) ported to `src/engine/toon.ts`:
  an organic pebble head, a pear torso, brush outlines that swell and taper, soft 3D shading, glow eyes for shock,
  lidded eyes for smug and sly. `Actor.draw` uses it for any cast member with a `toon` look (cast.ts `drawToon`).
- Kept: every pose (arms map to elbow and hand points), the feet line and crown height (so framing, ground shadows
  and silhouettes hold), the colours of each character, every set, shot, camera, caption and look.
- Faces mapped: determined to angry, smirk to sly, sleepy to tired; Ida wears a new lab-coat pattern (teal collar V,
  buttons, pens).

## For you to judge
- The voice (none yet): record the script yourself (`scripts/words.py --film shadow take.wav`), or a free local
  Kokoro take (bf_emma at speed about 1.12 reads 225 wpm). Either replaces the placeholder timings; every shot follows.
- The music (none yet): a free procedural bed, or a track you have the rights to.
- The yours pile (PILES.md) was chosen by Claude while you were away.
