# Workspace Agent Rules — Cinematic-Documentary

1. **`letsgo` One-Word Automation Trigger:**
   - Whenever the user writes **`letsgo`** or **`lets go`** (alone or with a topic), immediately load and follow [.agents/skills/letsgo/SKILL.md](file:///Users/lambardaar/Cinematic-Documentary/.agents/skills/letsgo/SKILL.md).
   - If the user did not supply a topic yet, ask **immediately and concisely** for the topic (and optional series/upload preference), and as soon as they answer, automate the full production pipeline end-to-end without stopping unnecessarily.

2. **Locked Channel & Production Standards:**
   - **Default Style:** Always **Tall Tale 3D (`tall-tale`)** at **2026 modern visual richness** (cel-shaded gloved `Toon` characters, warm practically lit multi-plane 3D worlds graded with `LOOK_PRESETS.story`, the storytime camera grammar in `core/director.js` — drift + handheld float, 0.38 s in-shot moves, 1.3x snap-zoom punches, `single()` medium close-ups, ~16–20 camera events/min, first cut by ~1 s — `mg.js` overlays, `-14.2 LUFS` mix, music bed −22 dB) unless explicitly overridden.
   - **Brisk Storytime Pacing (Dec 2026 default, ~195–200 WPM EN):** Use `speed: 1.14` EN with cast speeds 1.17–1.26, `speed_hi: 1.05` HI (cast 1.04–1.08), `gap: 0.10s`, `lead: 0.12`, `outro: 0.60`, the brisk `hi_pace` Gemini prompt, matched concise Hindi lines, and zero-overlap alignment via `tools/build_dual_audio.py` (`tools/render_tall_tale.py`). Keep every word crisp and never let Hindi lines overlap.
   - **Captions:** one white word at a time (black outline, `y 1354`, no speaker tags), automatic via `core/captions.js`.
   - **Dual-Audio Single MP4:** Produce one `*_dual.mp4` (`eng` Track 1 + `hin` Track 2 via English Kokoro + Hindi Gemini 3.8 Flash TTS with Kokoro fallback).
   - **Strict Workspace Safety:** **NEVER delete any project files, renders, audio caches, or folders without explicit user permission.** Keep secrets (`.env`, `client_secret.json`, `.youtube_token.json`) and heavy media gitignored.
