---
name: letsgo
description: >-
  End-to-end automated YouTube Shorts pipeline triggered whenever the user types "letsgo" (or "lets go") in chat.
  Asks for the topic once if not provided, then automates the DEFAULT World3D story film: Lemo-Opuscar treatment
  and narrator script, Kokoro voiceover + mix, a code-built 3D film from story.json (bean-stickman cast,
  script-driven locations - western town, mine, room, anime village - a camera that shows every narrated action,
  blueprint explainer of the concept) at 720x1280 30fps, contact-sheet QA,
  render, bespoke thumbnail, YouTube SEO packaging and optional upload. Cinema 2.5D only when asked.
---

# `letsgo` — topic in, World3D Short out

Trigger when the user types **`letsgo`** or **`lets go`**, or gives a topic right after a `letsgo` prompt.
The default result is a Short in the style of `projects/ricochet-shot` (spec copy: `world3d-pipeline/examples/ricochet-shot/`):
- bean stickmen (big drawn faces, outfits, hats, facial hair) acting with hand props;
- the locations the script names (western town, mine, room, anime village), all built in code;
- a tilt-shift opening on outdoor sets;
- a camera that shows each narrated action on its word (loading -> hands, shot -> bullet flight -> ricochet -> impact),
  framed wide enough to read;
- a Lemo-Opuscar blueprint that explains the idea and ends with a stamped verdict.

## Step 1 — Intake (skip it if the user already gave a topic)
Ask once, in one short message, for:
1. **The topic or description**, or `"pick 3"` for three hooked options.
2. **Upload when finished?** The default is local only, with the SEO package ready.

Then run Steps 2–7 end to end without stopping.

## Step 2 — Treatment and script
1. Scaffold the project: `.venv/bin/python world3d-pipeline/tools/new_world3d.py <slug> --title "<Title>" --topic "<topic>"`.
2. Follow `.agents/skills/world3d/SKILL.md` §1:
   - Turn the topic into a story built from **Stakes** (a character to root for, something at risk, urgency),
     **the Big question** (enough context that a question pops up), **the Head fake** (lead them to expect A,
     snap to B) and **the Re-hook** (open the next loop as soon as the last one closes). Read the Lemo-Opuscar
     library (`bash tools/get_lemo_opuscar.sh` once) and fill in `TREATMENT.md`.
   - Write `script.json`: narrator only, 9–12 lines of 10–16 words. The script is story-driven, not
     explanation-driven: add 1–3 explaining lines only when the payoff needs a piece of logic, and draw them with
     the Tablet Sketch Explainer (`"style": "tablet"`).
   - Write `sfx.json`, including `silence` cues before the turn and before the stamp.
   - Also read `channel/voice.md` and `.agents/skills/yt-script/SKILL.md`.

## Step 3 — Audio
Run `D=".venv/bin/python world3d-pipeline/tools/render_world3d.py projects/<slug>"`, then `$D --stage props`,
`audio`, `words` and `mix`. Read `data/lines.json` and `data/words.json`; every action and cut locks to these word
times.

## Step 4 — Direct `story.json`
Spec: `world3d-pipeline/STORY.md`. Fill in:
- **sets:** every location the script names (`western`, `mine`, `room`, `village`); each beat names its `set`, and
  `place` moves characters between sets;
- **cast:** bean stickmen, each with its own outfit colour, hat and facial hair (match the setting: cowboys in a
  western, miner helmets in a mine);
- **props:** set props (barrel, crate, plate...) and hand props (`hidden`, gripped by actions), with keys and parents;
- **beats:** acts and faces for every character in frame, each `at` a spoken word. Leave `shot` out: the camera
  planner shows what the line narrates. Hand-direct a line only when the planner misses the point (opener, ending crane).
  For gunshots, give `hits` (one word per impact) so the bullet lands on the narration;
- **fx:** shake and dust;
- **explainer:** the blueprint items in drafting order and the verdict stamp;
- **thumbnail:** `at` (a word works), `set` + hero `cam` in that set's coordinates, two-line headline.

For anything the spec can't express, use the hooks in `film.js` (`afterBuild`, `frame`).

## Step 5 — Mandatory visual QA loop
1. Run `$D --stage shots` (the shot list: move, lens, angle, easing, takes), `$D --stage probe --times ...` on the key
   beats, then `$D --stage sheet --step 2`.
2. Inspect **every** frame of `review/<slug>_sheet.jpg`. Look for occlusion, cut-off heads, wrong facing, actions
   that miss their word, and blueprint text that is illegible or overlapping.
3. Fix `story.json` and look again. `$D --stage qa` must pass.

## Step 6 — Render and thumbnail
- `$D --stage render --workers 2` produces `renders/<slug>.mp4`. Then run `$D --stage qa` again: the format,
  duration and loudness checks must pass.
- `$D --stage thumb` produces `renders/thumb_<slug>.jpg`. It is a fresh 1080x1920 hero-camera render of the cast
  with a 2–3 word Inter-Black headline. **Never a video frame.** Inspect it.
- Fill in `youtube_package.json`: a 4–7 word curiosity-gap title, a description with `#shorts`, 5–8 tags plus the
  seed tags from `channel/config.json`, and a `pinned_comment`.

## Step 7 — Optional upload
Upload only if the user asked:
`.venv/bin/python tools/upload_youtube.py --project projects/<slug> --video renders/<slug>.mp4 --daily-slot --thumb renders/thumb_<slug>.jpg`.

**Safety:** never delete existing project files, audio caches or renders without explicit permission.
If you re-render, rename the old files `_v1`.

---

## Legacy: Cinema 2.5D (only when the user asks for it)
The previous default flow is below. Use it only for an explicit "Cinema 2.5D" or "painted plates" request.


### Cinema 2.5D workflow

Trigger when the user types **`letsgo`**, **`lets go`**, or provides a topic right after the `letsgo` prompt.

## Step 1 — Intake (Skip if topic already provided)
If the user only typed `letsgo` without a topic, reply in **one concise message** asking ONLY:
1. **Topic / Story Idea** (or `"pick 3"` if they want 3 hooked options).
2. **Format / Series** (default: standalone **Cinema 2.5D** Short, `720x1280 @ 30fps`; or a **Boss & Assistant** episode; legacy Toon Film / Tall Tale 3D only if asked).
3. **Upload on finish?** (`Local only` vs `Upload` — scheduled for the next free 7 PM IST slot, one Short a day — default `Local + SEO ready` unless stated).

Wait for their topic reply, then run **Steps 2–8 end-to-end automatically** without unnecessary pauses.

---

## Step 2 — Research & 9-Step Script (`yt-script`)
Read before writing `script.json`:
- `channel/voice.md`, `channel/audience_research.md`, and `channel/config.json`
- `.agents/skills/yt-script/SKILL.md`
- If Boss & Assistant: `series/boss-and-assistant/SERIES_BIBLE.md` & `series/boss-and-assistant/episodes.json`

Script rules:
- Use **Stakes -> Big question -> Head fake -> Re-hook** (open the next loop as soon as one closes) + a strong hook in the first 3 seconds. Story first; explain only when the logic is needed.
- **Narrator-only English (default):** every line `"speaker": "narrator"`, no `"lines_hi"` unless requested.
- Keep brisk storytime pacing (`speed: 1.14`, narrator `1.26`, `gap: 0.10`, `lead: 0.12`, `outro: 0.60`, pauses ≤ 0.3s, short 10–16 word lines).

---

## Step 3 — Scaffold Cinema 2.5D Project (`new_cinema25d.py`)
Create the isolated project under `projects/<slug>/` (never touching existing projects):
```bash
.venv/bin/python tools/new_cinema25d.py --title "<Title>" [--series boss-and-assistant]
```
Write the completed `lines` into `projects/<slug>/script.json` and sound-effect cues into `projects/<slug>/sfx.json`.

---

## Step 4 — Synthesize Voiceover & Word Timings
Run:
```bash
.venv/bin/python tools/render_cinema25d.py projects/<slug> --stage audio
.venv/bin/python tools/render_cinema25d.py projects/<slug> --stage words
```
Inspect `projects/<slug>/data/lines.json` and `data/words.json` — every beat, character action, and camera move in Step 5 must be synchronized directly to these exact timestamps.

---

## Step 5 — Generate Painted Clean Plates & Direct `film.html`
Read `.agents/skills/faceless-shorts/styles/cinema25d/STYLE.md` and reference `cinema25d-pipeline/film_full.html`.
1. **Clean Environment Plates (`assets/plate_1.jpg..plate_N.jpg`):**
   - Generate 1 high-res painted 9:16 environment plate per distinct story location with **NO characters** (consistent art style, lighting, and palette).
   - Run `.venv/bin/python prepare_plates.py <raw_images...> --out-dir assets` inside `projects/<slug>/` to normalize to `1080x1920`, remove watermarks, and verify `review/plates_check.jpg`.
2. **Direct `projects/<slug>/film.html` (with `rigs.js` & `vfx.js`):**
   - Extend `rigs.js` if the story needs new character outfits, props, or vehicles.
   - Direct every beat in `window.renderAtTime(sec)` synced to `data/lines.json`:
     - Show every described action visually (walking, driving, opening doors, grabbing props, swinging tools, reacting).
     - Animate facial expressions, blinking, eye gaze, and body language continuously.
     - Keep camera movements smooth and continuous within every shot (dolly, push-in, tracking pan, crane, impact shake) with independent foreground/midground/background parallax.
     - Layer `vfx.js` (dust motes, light shafts, sparks, smoke, explosions, vignette) and one-word lower-third captions (`drawWordCaption(sec)`).

---

## Step 6 — Check, Mix & Visual QA Loop
```bash
.venv/bin/python tools/render_cinema25d.py projects/<slug> --stage check
.venv/bin/python tools/render_cinema25d.py projects/<slug> --stage mix
.venv/bin/python tools/render_cinema25d.py projects/<slug> --stage sheet --step 2
```
Visually inspect `projects/<slug>/review/<slug>_sheet.jpg`. Fix any cut-off heads/feet, static poses, awkward framing, missing plates, or timing mismatches in `film.html`/`rigs.js`/`vfx.js`, log fixes in `REVISIONS.md`, and re-verify `--stage sheet` before rendering.

---

## Step 7 — Final Render (`720x1280 @ 30fps`) + Thumbnail + YouTube Package
1. Render all 30fps frames and mux with the mixed voiceover + SFX track into `projects/<slug>/renders/<slug>.mp4`:
   ```bash
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage render --workers 2
   ```
2. **Bespoke AI Thumbnail:** Extract 1–2 character reference stills from the rendered video, generate a custom dramatic character-matched scene (no baked AI text), composite a crisp 2–3 word `Inter-Black` headline onto `projects/<slug>/renders/thumb_<slug>.jpg`, and visually inspect it.
3. **YouTube SEO Package:** Complete `projects/<slug>/youtube_package.json` (4–7 word curiosity-gap title, description with `#shorts`, 5–8 topic tags + `channel/config.json` seed tags, and `pinned_comment`).

---

## Step 8 — Optional YouTube Upload & Safe Backup
- Only if the user requested upload:
  ```bash
  .venv/bin/python tools/upload_youtube.py --project projects/<slug> --video renders/<slug>.mp4 --daily-slot --thumb renders/thumb_<slug>.jpg
  ```
- **Safety Rule:** NEVER delete any existing project files, audio caches, or renders without explicit user permission.
