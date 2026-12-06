---
name: letsgo
description: >-
  End-to-end automated YouTube Tall Tale 3D video creation pipeline triggered whenever the user types
  "letsgo" (or "lets go") in chat. Asks for the topic once if not provided, then automates scriptwriting,
  bilingual EN+HI zero-overlap voice synthesis, custom 2026 3D world & character animation, sound mixing,
  visual contact-sheet QA, dual-audio MP4 rendering, YouTube SEO packaging, and optional upload.
---

# `letsgo` — Full End-to-End Video Automation Workflow

Trigger when the user types **`letsgo`**, **`lets go`**, or provides a topic right after the `letsgo` prompt.

## Step 1 — Intake (Skip if topic already provided)
If the user only typed `letsgo` without a topic, reply in **one concise message** asking ONLY:
1. **Topic / Story Idea** (or `"pick 3"` if they want 3 hooked options).
2. **Format / Series** (default: **Boss & Assistant** episode in 9:16 Tall Tale 3D; or standalone Tall Tale short).
3. **Upload on finish?** (`Local only` vs `Upload Public / Private / Schedule 4 PM IST` — default `Local + SEO ready` unless stated).

Wait for their topic reply, then run **Steps 2–8 end-to-end automatically** without unnecessary pauses.

---

## Step 2 — Research & 9-Step Script (`yt-script`)
Read before writing `script.json`:
- `channel/voice.md` & `channel/audience_research.md` & `channel/config.json`
- `.agents/skills/yt-script/SKILL.md`
- If Boss & Assistant: `series/boss-and-assistant/SERIES_BIBLE.md` & `series/boss-and-assistant/episodes.json` (respect the ~2-in-5 absurd-science calibration and rotate worlds/supporting cast).

Script rules:
- Use **Stakes -> Escalation -> Surprise -> Payoff** + strong hook in first 3 seconds.
- Include both `"lines"` (EN) and `"lines_hi"` (HI) of matched concise length (`1:1` index alignment), with per-line `"speaker"`, `"emotion"`, `"delivery"`, and `"pause"` where comedic/dramatic beats land.
- Keep the storytime pacing defaults (pre-filled by `new_tall_tale.py`, ~195–200 WPM EN): **`speed: 1.14`** with cast speeds **1.17–1.26** (narrator fastest), **`speed_hi: 1.05`** (cast 1.04–1.08), **`gap: 0.10`**, **`lead: 0.12`**, **`outro: 0.60`**, `hi_pace: "brisk lively storytelling pace with no dragging, crisp and clear"`, pauses ≤ 0.3 s. Short lines (10–16 words max); a strange action or stakes in the first second.

---

## Step 3 — Scaffold Project (`new_tall_tale.py`)
Create the isolated folder under `projects/<slug>/` (never touching existing projects):
```bash
.venv/bin/python tools/new_tall_tale.py --title "<Title>" --series boss-and-assistant
```
*(Omit `--series` for standalone Tall Tale videos.)* Write the completed `script.json` into `projects/<slug>/script.json`.

---

## Step 4 — Synthesize Dual-Language Audio (`EN + Zero-Overlap HI`)
Run (`BypassSandbox: true` so Gemini TTS in `.env` works cleanly, falling back automatically to Kokoro on quota limit):
```bash
.venv/bin/python tools/render_tall_tale.py projects/<slug> --stage audio
```
Verify log reports **`(0 overlap)`** and check if any `[WARN]` asks to tighten a verbose Hindi line.

---

## Step 5 — Build 2026 Rich 3D Scene & Shots
Read `.agents/skills/faceless-shorts/styles/tall-tale/STYLE.md` and upgrade `src/shots.js` (plus custom world props/sets in `src/`):
- Maintain consistent `series/boss-and-assistant/cast.js` looks (`thick: true, gloves: true, cel: true`).
- The scaffold's `src/shots.js` is the **storytime starter** (`core/director.js`): it already renders one `single()` medium close-up per line. Replace its set, looks and acting with the episode's own (worked example: `projects/boss-and-assistant-ep02/src/shots.js`).
- Camera: `makeDirector(...).shot(id, at, note, keys)` only. Every setup drifts + floats; change angle with a 0.38 s in-shot move or a hard cut on a word; snap-zoom `punch` (1.3x + white speed lines) on reaction words; 0.6–1.3 s object inserts on the noun being said. **~1 camera event per line, 16–20 events/min, first cut by ~1 s.** No `drawWhipBlur` transitions by default.
- Sets: **warm, practically lit** (visible bulbs/lamps, browns + creams + one accent, no neon), graded with `LOOK_PRESETS.story` / `storyAlarm` / `storySunny`; still rich multi-plane depth.
- Acting: one `ACT[i]` per dialogue line driven by `speechAct` + `isSpeaking(t, '<id>')` lip-sync, returned through the director's `act(t)` so cuts never restart a pose.
- Captions are automatic: one white word, black outline, `y 1354`, no speaker tags. Keep faces and graphics above y ≈ 1250.
- Music bed sits −22 dB under the voice (`tools/mix.py`); SFX sparse (a whoosh/zip on big moves, a hit on punches).

---

## Step 6 — Automated Syntax, Scene Check, Sound Mix & Visual QA
1. Run syntax check (`BypassSandbox: false`):
   ```bash
   .venv/bin/python tools/render_tall_tale.py projects/<slug> --stage syntax
   ```
2. Run Chrome scene & cue check (`BypassSandbox: true`):
   ```bash
   .venv/bin/python tools/render_tall_tale.py projects/<slug> --stage check
   ```
   Must print `CHECK OK`.
3. Mix `-14.2 LUFS` EN + HI tracks (`BypassSandbox: false`):
   ```bash
   .venv/bin/python tools/render_tall_tale.py projects/<slug> --stage mix
   ```
4. Render contact sheet (`BypassSandbox: true`) & inspect it directly with `read_file`:
   ```bash
   .venv/bin/python tools/render_tall_tale.py projects/<slug> --stage sheet
   ```
   Fix any framing, clipping, caption readability, or empty-background issues before full render.

---

## Step 7 — Final Render + Dual-Audio MP4 + Compact Archive + YouTube Package
1. Render video, mux **single `_dual.mp4`**, convert EN/HI audio to compact `192 kbps` `.m4a` (`data/mix_en.m4a` + `data/mix_hi.m4a`), and drop heavy intermediate build caches (`--compact`) once `_dual.mp4` is verified (`BypassSandbox: true`):
   ```bash
   .venv/bin/python tools/render_tall_tale.py projects/<slug> --stage render --compact
   ```
2. Generate high-contrast 2–3 word thumbnail + full EN/HI SEO metadata (`yt-package`, `yt-seo`, `yt-chapters`) saved in `projects/<slug>/youtube_package.json`: keep primary English title/thumbnail crisp global US English (no region lock-in) and combine topic-specific queries with `channel/config.json` -> `seo.us_seed_tags` (`<= 15` tags total) for USA + Global + India discovery.
3. Update `series/boss-and-assistant/episodes.json` if part of the series.

---

## Step 8 — Optional YouTube Upload & Safe Backup
- **Only if user requested upload** (or asks after preview):
  ```bash
  .venv/bin/python tools/upload_youtube.py --project projects/<slug> --video renders/<slug>_dual.mp4 --privacy <public|unlisted|private> --thumb <thumb_path>
  ```
  Note: YouTube API uploads Track 1 (English) cleanly; remind the user (or use browser subagent on confirmation) to attach `projects/<slug>/data/mix_hi.wav` in Studio -> Languages if multi-audio dubs are enabled.
- **Safety Rule:** NEVER delete any existing project files, audio caches, or renders without explicit user permission.
