# Workspace Agent Rules — Cinematic-Documentary

1. **`letsgo` One-Word Automation Trigger:**
   - Whenever the user writes **`letsgo`** or **`lets go`** (alone or with a topic), immediately load and follow [.agents/skills/letsgo/SKILL.md](file:///Users/lambardaar/Cinematic-Documentary/.agents/skills/letsgo/SKILL.md).
   - If the user did not supply a topic yet, ask **immediately and concisely** for the topic (and optional series/upload preference), and as soon as they answer, automate the full production pipeline end-to-end without stopping unnecessarily.

2. **Locked Channel & Production Standards:**
   - **Default Style:** Always **Tall Tale 3D (`tall-tale`)** at **2026 modern visual richness** (cel-shaded gloved `Toon` characters, multi-plane 3D worlds, 12 `CAM.*` camera rigs, `mg.js` overlays, `-14.2 LUFS` mix) unless explicitly overridden.
   - **Clear Dialogue Pacing (Permanent Fix):** Use `speed: 1.00–1.02` EN, `speed_hi: 0.99` HI, `gap: 0.22s`, matched concise Hindi lines, and zero-overlap alignment via `tools/build_dual_audio.py` (`tools/render_tall_tale.py`). Never rush dialogue or let Hindi lines overlap.
   - **Dual-Audio Single MP4:** Produce one `*_dual.mp4` (`eng` Track 1 + `hin` Track 2 via English Kokoro + Hindi Gemini 3.8 Flash TTS with Kokoro fallback).
   - **Strict Workspace Safety:** **NEVER delete any project files, renders, audio caches, or folders without explicit user permission.** Keep secrets (`.env`, `client_secret.json`, `.youtube_token.json`) and heavy media gitignored.
