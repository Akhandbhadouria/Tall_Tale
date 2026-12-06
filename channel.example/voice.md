# voice.md — Your Channel Name (@your-handle)

> Template: edit the audience, tone and format below for your own channel. The AI skills (yt-script, letsgo) read this file.

## Who I am talking to
A curious viewer in the USA or India scrolling YouTube for late-night mystery, horror, thriller, real-world case studies, or ancient war stories—someone who clicks for an unsolved question and stays only if every second brings real evidence, dates, names, and tension.

## How I actually talk
Follow the 9-step Storyteller & Retention Scriptwriter workflow ([yt-script/SKILL.md](../.agents/skills/yt-script/SKILL.md) + [audience_research.md](../channel/audience_research.md)): built around **Stakes, The Big Question, The Head Fake, and The Re-Hook**. Short, natural, speakable sentences—never generic AI prose, no hype filler, no channel intro, no "hey guys welcome back", no subscribe beg in the first 30 seconds. Narrator only: show interactions through acting, not character voices. Open straight inside tension or mystery, escalate logically, reverse expectation cleanly, and earn the ending.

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
- **Narrator Only (Dec 2026 default):** One English narrator (`am_michael`, Kokoro) tells the whole story; characters act on screen but never speak. One audio track per video. Character dialogue / Hindi dub only if explicitly requested.
- **9:16 Shorts (`faceless-shorts` `tall-tale`):** Vertical `1080x1920`, one `renders/<slug>.mp4` with a single English narrator track. Brisk storytime pace (~200 wpm, `speed 1.14` / narrator `1.26`, `gap 0.10s`), sentences 10–16 words with no dead air.
- **16:9 Combined Regular Video:** Combine the rendered Tall Tale parts directly into one `1920x1080` widescreen episode rather than building a separate `cinematic-film` documentary, unless a separate documentary is explicitly requested.
- **Packaging (`yt-package` + `yt-seo` + `yt-chapters`):** Mobile-safe title (`<= 40–55` chars with concrete date/number), bespoke AI-generated 2–3 word high-contrast thumbnail built from `script.json` + **1–2 character reference stills from the video** (`image-generator`, keeping exact character design match while creating a custom composition — NEVER a raw video frame or off-model character redesign) that never repeats the title, search-focused first 2 description lines, >=3 validated chapters starting at `00:00`, <=15 disambiguation tags. Target **USA + Global English (`US`, `GB`, `CA`, `AU`) + India (`IN`)**: keep primary English titles and thumbnails clean global US English (no Hinglish/India-only lock-in unless episode-specific), pair with `channel/config.json` `seo.us_seed_tags` + topic-specific queries, and keep Hindi localized cleanly inside `hi` metadata & Studio `Languages`.
- **Schedule:** 4:00 PM IST (`Asia/Kolkata`) default, or 5:30–8:30 PM IST (`19:30`) for dual US East Coast morning + India evening reach.
