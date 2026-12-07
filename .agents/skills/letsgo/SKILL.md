---
name: letsgo
description: >-
  End-to-end automated YouTube Shorts pipeline triggered whenever the user types "letsgo" (or "lets go") in chat.
  Asks for the topic once if not provided, then automates scriptwriting, the English narrator voice, the Toon Film
  picture (the Shadow Thief process: Remotion + three.js, the user's toon cast in painted 3D sets, a flying camera,
  one-word captions, light per beat), sound mixing, contact-sheet QA, MP4 rendering, YouTube SEO packaging, and
  optional upload. Tall Tale 3D stays available when the user asks for it.
---

# `letsgo` — Full End-to-End Video Automation Workflow

Trigger when the user types **`letsgo`**, **`lets go`**, or provides a topic right after the `letsgo` prompt.

## Step 1 — Intake (Skip if topic already provided)
If the user only typed `letsgo` without a topic, reply in **one concise message** asking ONLY:
1. **Topic / Story Idea** (or `"pick 3"` if they want 3 hooked options).
2. **Format / Series** (default: standalone **Toon Film** short, 9:16; or a **Boss & Assistant** episode; Tall Tale 3D only if asked).
3. **Upload on finish?** (`Local only` vs `Upload` — scheduled for the next free 7 PM IST slot, one Short a day — default `Local + SEO ready` unless stated).

Wait for their topic reply, then run **Steps 2–8 end-to-end automatically** without unnecessary pauses.

---

## Step 2 — Research & 9-Step Script (`yt-script`)
Read before writing `script.json`:
- `channel/voice.md` & `channel/audience_research.md` & `channel/config.json`
- `.agents/skills/yt-script/SKILL.md`
- If Boss & Assistant: `series/boss-and-assistant/SERIES_BIBLE.md` & `series/boss-and-assistant/episodes.json` (respect the ~2-in-5 absurd-science calibration and rotate worlds/supporting cast).

Script rules:
- Use **Stakes -> Escalation -> Surprise -> Payoff** + strong hook in first 3 seconds.
- **Narrator-only English (default):** every line `"speaker": "narrator"`, no `"lines_hi"`, no character voices — one audio track. Characters act on screen but never speak. Use `"emotion"`, `"delivery"` and short `"pause"` where beats land. (Bilingual `lines_hi` only if the user asks.)
- Keep the storytime pacing defaults (pre-filled by `new_tall_tale.py`, ~195–200 WPM EN): **`speed: 1.14`** with cast speeds **1.17–1.26** (narrator fastest), **`speed_hi: 1.05`** (cast 1.04–1.08), **`gap: 0.10`**, **`lead: 0.12`**, **`outro: 0.60`**, `hi_pace: "brisk lively storytelling pace with no dragging, crisp and clear"`, pauses ≤ 0.3 s. Short lines (10–16 words max); a strange action or stakes in the first second.

---

## Step 3 — Scaffold Project (`new_toon_film.py`)
Create the isolated folder under `projects/<slug>/` (never touching existing projects):
```bash
.venv/bin/python tools/new_toon_film.py --title "<Title>" [--series boss-and-assistant]
```
It writes the same `script.json` voice settings and `youtube_package.json` as `new_tall_tale.py`. Write the completed
`lines` into `projects/<slug>/script.json`. Story shape for this format (`styles/toon-film/STYLE.md` §2): a strange act
in the first second → doubters → escalation → crisis → "here's the weird part" explainer at 66–75 % → payoff, 40–65 s.
*(Tall Tale 3D only when the user asks: `tools/new_tall_tale.py` + `tools/render_tall_tale.py`, the old Steps 4–7.)*

---

## Step 4 — Synthesize the English narrator audio, then the film's clock
Run (the same Kokoro builder as Tall Tale; no Hindi track unless the script has `lines_hi`):
```bash
.venv/bin/python tools/render_toon_film.py projects/<slug> --stage audio
.venv/bin/python tools/render_toon_film.py projects/<slug> --stage words
```
Check the log for `[WARN]` lines and that every line was aligned. `words` copies the take's word times into
`src/films/main/words.json` (every shot is timed from them) and turns `sfx.json` into `data/cues.json`.

---

## Step 5 — Build the Toon Film (sets, light, cast, shots)
Read `.agents/skills/faceless-shorts/styles/toon-film/STYLE.md` in full, then **`.agents/skills/toon-sets/SKILL.md`
and `RECIPES.md`** (the background standard), then the worked examples: `projects/the-bridge-trap-v3/src/films/main/`
for the sets, looks, movement (`motion.ts` in every `act`) and framing (`fit`/`subjects` per shot), `projects/shadow-thief/src/films/shadow/` for the cast and shots. In `projects/<slug>/src/films/main/`:
- `world.ts`: the story's sets built from the toon-sets parts (its section 3 picks a recipe, rig and far layer from the
  script's place and mood): `surface()` materials, `rbox` bevels, 6–15 story props with in-world signs for the key
  nouns, a `Skyline` far layer, something moving in `update(t)`. Fill the template's `far` and `update`.
- `looks.ts`: one look per story time (day → sunset → night for the crisis), each with its `paint` sky, `hfog` and
  `far` tint; grades in the reference bands (lift 0.015–0.03, sat ~0.95, `sharpen` 0.3–0.5); `TRIM` stays empty.
- `film.ts`: the W table (word times from `words.json`), the cast (`Actor` specs; drawn in the user's toon style; give
  each a full `toon` look for patterns/hats/extras), and the shot list.
  **Dress every character for the story** (STYLE.md, "Wardrobe"): a real garment `pattern`, `sleeve`s, a collar or
  tie, a role hat, and one story detail (paint splats, epaulettes, sash, badge), true to the place and era. Replace the template's one-shot-per-line list.
  Join most line changes into camera moves (`joinAt`) for 12–19 cuts a minute; every shot moves.
  **Animate every body part** (STYLE.md, "Movement"): poses come from `engine/motion.ts`: `travel` for walks and runs,
  `jump`, `sit`, `gestureTrack` arm keys, `faceTrack` expression keys, `listen` nods; never slide or snap a still figure.
  **Frame for 9:16** (STYLE.md, "Framing"): give each shot `fit` ('full' for movement and two-shots, 'medium', 'close' for
  reactions); the guard dollies back so no head, hat, hand or foot is cut off.
- The subscribe outro is appended automatically at render (`tools/build_outro.py`, cached); don't write it into the story.
- Effects on words in `sfx.json` (`{"word": "...", "n": 0, "type": "whoosh"}`), sparse.
- Boss & Assistant: draw the series cast with `toon` looks matching `series/boss-and-assistant/cast.js`.

---

## Step 6 — Check, Mix and Visual QA
```bash
.venv/bin/python tools/render_toon_film.py projects/<slug> --stage check
.venv/bin/python tools/render_toon_film.py projects/<slug> --stage mix
.venv/bin/python tools/render_toon_film.py projects/<slug> --stage sheet --step 2
```
`check` must print `CHECK OK`. Run the background gate on stills (from the project folder):
`node scripts/stills.mjs <frames every ~2.5 s> --id Main --nocaps --out out/qc` then
`../../.venv/bin/python ../../.agents/skills/toon-sets/tools/qc_sets.py out/qc`. Fix any failing set frame (the
gate names the fix; full-screen graphics and dissolve frames are exempt) and log it in `REVISIONS.md`.
Run the framing gate: `node scripts/stills.mjs <same frames> --id Main --nocaps --out out/qc --log out/qc/framing.log`, then
`grep -E "margin=-|OCCLUDED|FORCED" out/qc/framing.log` must print nothing (fix the camera or the prop).
Read `review/<slug>_sheet.jpg` and fix any cut-off head or feet, anything between the lens
and the subject, a figure seen edge-on, an empty or flat frame, or a caption over a face, before the full render.

---

## Step 7 — Final Render (single-track `<slug>.mp4`) + YouTube Package
1. Render video and mux **`renders/<slug>.mp4`** with the one English narrator track (`_dual.mp4` only for opt-in bilingual scripts). Add `--compact` (archives the mix as `.m4a` and DELETES caches) only with the user's explicit OK:
   ```bash
   .venv/bin/python tools/render_toon_film.py projects/<slug> --stage render
   ```
   Optional quality loop: `--stage measure` → `review/measure_NN/compare.md` against the reference channel; fix one
   gap per round, log it in `REVISIONS.md`, re-render.
2. **Bespoke AI Thumbnail (Character-Matched via Reference Stills):** Extract **1–2 character reference stills** from the rendered video (e.g. `out/stills/` or `review/ref*.jpg`), read `script.json`, and pass both the reference stills + story hook to `image-generator` so the generated custom scene keeps the **exact same character proportions, faces, hats, and outfits** as the video (NO generic character redesigns, NO baked AI text). Composite a crisp 2–3 word `#FACC15` / white `Inter-Black` headline via PIL onto `projects/<slug>/renders/thumb_<slug>.jpg` and visually inspect it (`read_file`) before finalizing.
3. **Title (channel lane, `channel/config.json` → `lane`):** 4–7 words, one curiosity gap ("Why ___", "How ___ Stopped ___", "The ___ Who ___"), English, no year / emoji / `|` / Part / Ep / #Shorts (put `#shorts` in the description); 5–8 topic-specific tags only; a one-line question for the pinned comment in `youtube_package.json` → `pinned_comment`. Every Short is one complete story (never a series part).
4. Generate full EN/HI SEO metadata (`yt-package`, `yt-seo`, `yt-chapters`) saved in `projects/<slug>/youtube_package.json`: keep primary English title/thumbnail crisp global US English (no region lock-in) and combine topic-specific queries with `channel/config.json` -> `seo.us_seed_tags` (`<= 15` tags total) for USA + Global + India discovery.
4. Update `series/boss-and-assistant/episodes.json` if part of the series.

---

## Step 8 — Optional YouTube Upload & Safe Backup
- **Only if user requested upload** (or asks after preview) — always upload as **`public`** with the latest bespoke character-matched AI thumbnail (`renders/thumb_<slug>.jpg`):
  ```bash
  .venv/bin/python tools/upload_youtube.py --project projects/<slug> --video renders/<slug>.mp4 --daily-slot --thumb renders/thumb_<slug>.jpg
  ```
  Note: YouTube API uploads Track 1 (English) cleanly; remind the user (or use browser subagent on confirmation) to attach `projects/<slug>/data/mix_hi.wav` in Studio -> Languages if multi-audio dubs are enabled.
- **Safety Rule:** NEVER delete any existing project files, audio caches, or renders without explicit user permission.
