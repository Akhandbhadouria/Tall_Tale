# Cinema 2.5D Style & Directing Guide (`cinema25d`)

**Reference Film:** `cinema25d-pipeline/renders/the_gold_mine_scam_cinema25d.mp4` (`720x1280`, `30 fps`, `80.30s`, full voiceover + SFX).
**Reference Engine:** `cinema25d-pipeline/film_full.html`, `rigs.js`, `vfx.js`.

## 1. Visual Architecture (No Slideshow Rule)
Every Cinema 2.5D Short is composed of **independent depth layers** rendered on a `720x1280` HTML5 Canvas at `30 fps`:
1. **Layer 0 — Painted Clean Diorama Plates (`assets/plate_1.jpg..plate_N.jpg`):**
   - High-resolution (`1080x1920`) AI-painted environments with **zero baked-in characters**, matched lighting, rich hand-painted textures, and atmospheric depth.
   - Prepared via `prepare_plates.py` (removes watermarks, normalizes `1080x1920`, builds `review/plates_check.jpg`).
2. **Layer 1 — Midground Animated Props & Vehicles (`rigs.js`):**
   - Independently animated vehicles (rolling cars with spinning spoked wheels and opening doors), counters, scales, ore carts, dynamite, magnifying glasses, and props that move across the background with independent parallax.
3. **Layer 2 — Articulated Expressive Character Rigs (`rigs.js`):**
   - Smoothly animated characters with walking/running cycles, sitting, driving, aiming, swinging tools, head turns, eye tracking, blinking, lip/mouth reactions, and emotional expressions (`determined`, `smirk`, `skeptical`, `proud`, `shock`, `worried`, `happy`, `sad`).
   - Characters are NEVER frozen cutouts or static overlays.
4. **Layer 3 — Atmospheric & Impact VFX (`vfx.js`):**
   - Floating dust motes, volumetric light shafts, muzzle flashes, flying gold nuggets, sparks, dynamite explosions, clearing smoke/dust curtains, and subtle cinematic film vignette.
5. **Layer 4 — Lower-Third One-Word Captions (`data/words.json`):**
   - Bold white word-by-word captions with heavy black outline at `y = 0.84` (lower third) synced to Whisper word timings.

## 2. Script-Synchronized Direction
- Every narrator line in `data/lines.json` and key word in `data/words.json` drives a concrete visual action:
  - *Example:* When the narrator says *"The rich guy arrives"*, show the car driving into frame, braking, the door opening, and the character stepping out — never a static portrait.
- Keep camera motion continuous within every beat (push-ins, pull-backs, tracking pans, crane tilts, subtle handheld breathing, impact shakes on gunshots/bonks/explosions). Avoid jarring jumps or dead pauses.

## 3. Build & QA Workflow
1. Scaffold: `.venv/bin/python tools/new_cinema25d.py --title "<Title>"`
2. Voice & Timing:
   ```bash
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage audio
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage words
   ```
3. Generate clean environment plates (no characters) and run `prepare_plates.py` into `projects/<slug>/assets/plate_1.jpg..plate_N.jpg`.
4. Direct all beats in `projects/<slug>/film.html` (using `rigs.js` + `vfx.js` + `data/lines.json` timings).
5. Check, mix, and visually inspect contact sheet:
   ```bash
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage check
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage mix
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage sheet --step 2
   ```
   Inspect `review/<slug>_sheet.jpg`, fix any framing, expression, occlusion, or timing issues, and re-verify before final render.
6. Final `720x1280 @ 30fps` render + audio mux:
   ```bash
   .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage render --workers 2
   ```
