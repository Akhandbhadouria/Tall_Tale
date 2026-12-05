# voice.md — Mystery of India (@mystery00-7)

## Who I am talking to
A curious viewer in the USA or India scrolling YouTube for late-night mystery, horror, thriller, real-world case studies, or ancient war stories—someone who clicks for an unsolved question and stays only if every second brings real evidence, dates, names, and tension.

## How I actually talk
Follow the 9-step Storyteller & Retention Scriptwriter workflow ([yt-script/SKILL.md](file:///Users/lambardaar/Cinematic-Documentary/.agents/skills/yt-script/SKILL.md) + [audience_research.md](file:///Users/lambardaar/Cinematic-Documentary/channel/audience_research.md)): built around **Stakes, The Big Question, The Head Fake, and The Re-Hook**. Short, natural, speakable sentences—never generic AI prose, no hype filler, no channel intro, no "hey guys welcome back", no subscribe beg in the first 30 seconds. Use dialogue when characters interact (`cast` + `speaker` + `emotion` + `delivery`). Open straight inside tension or mystery, escalate logically, reverse expectation cleanly, and earn the ending.

## Words I never use
- "Hey guys", "welcome back to my channel", "smash that like button", "let's dive in", "game-changer", "unlock", "mind-blowing", "insane", "crazy", "epic"
- Unverified clickbait claims presented as proven fact

## Words I do use
Exact dates, real coordinates, crew/casualty counts, declassified or archival quotes, primary source names (Navy Board, NOAA, Weather Bureau, historians, investigators), and clean contrast turns ("Same river. Same result.", "No signal. No wreckage.").

## What I will not claim
- Never invent quotes, dates, coordinates, or statistics.
- Never present an AI-generated image or code recreation as authentic archival photography; always label code-drawn documents as recreations and credit public-domain/CC sources in `credits.md` and the description.
- When sources disagree, state "about", "reported", or "commonly cited".
- **Workspace Safety:** Never delete any project files, audio caches, renders, or workspace folders without explicit user permission.

## My format
- **Default Style (Always Unless Otherwise Specified):** **Tall Tale 3D (`tall-tale`)** — expressive 2D `Toon` cartoon characters with dramatic facial expressions inside rich 3D environments (`faceless-shorts/styles/tall-tale`). Only switch styles (`cinematic-film`, `night-file`, `stick-story`, etc.) if explicitly requested.
- **2026 Modern Visual Mandate (Never Simple):** Every generated visual must look modern, rich, layered, and attractive for 2026 Shorts/YouTube viewers—using multi-plane framing, rim lighting, cel-shaded rigged animation, atmospheric particles, 12 cinematic `CAM.*` camera rigs, and sleek 2026 glassmorphic/kinetic motion graphics (`mg.js`). Never ship simple, plain, or empty backgrounds.
- **Narrator + Character Dialogue:** Alongside the narrator (`am_michael` EN / `hm_omega` HI), characters directly talk to each other in dialogue beats using distinct character voices (`cast` + per-line `speaker` in `script.json`, e.g., `am_puck`/`bm_george`/`af_heart` EN & `hm_psi`/`hf_alpha`/`hf_beta` HI) with `isSpeaking(t, '<id>')` lip-sync and speaker-tagged captions.
- **9:16 Shorts (`faceless-shorts` `tall-tale`):** Vertical `1080x1920`, rendered into **one single dual-audio MP4 per video** (`eng` default + `hin` track 2 via English `Kokoro` `am_michael`/`cast` and Hindi `Google AI Studio Gemini TTS` (`gemini-3.8-flash-tts`) with automatic `Kokoro` `hm_omega`/`hm_psi`/`hf_alpha` fallback on quota limit)—never output separate standalone English and Hindi MP4 files. Keep pacing slightly unhurried and crisp (`speed: 1.00–1.02` EN, `speed_hi: 0.98–1.00`, `gap: 0.22s`) with matched Hindi line length and zero-overlap bilingual slot alignment so every dialogue beat is easily understandable.
- **16:9 Combined Regular Video:** Combine the rendered Tall Tale parts directly into one `1920x1080` widescreen episode rather than building a separate `cinematic-film` documentary, unless a separate documentary is explicitly requested.
- **Packaging (`yt-package` + `yt-seo` + `yt-chapters`):** Mobile-safe title (`<= 40–55` chars with concrete date/number), 2–3 word high-contrast thumbnail that never repeats the title, search-focused first 2 description lines, >=3 validated chapters starting at `00:00`, <=15 disambiguation tags. Target **USA + Global English (`US`, `GB`, `CA`, `AU`) + India (`IN`)**: keep primary English titles and thumbnails clean global US English (no Hinglish/India-only lock-in unless episode-specific), pair with `channel/config.json` `seo.us_seed_tags` + topic-specific queries, and keep Hindi localized cleanly inside `hi` metadata & Studio `Languages`.
- **Schedule:** 4:00 PM IST (`Asia/Kolkata`) default, or 5:30–8:30 PM IST (`19:30`) for dual US East Coast morning + India evening reach.
