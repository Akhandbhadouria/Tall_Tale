# BOSS & ASSISTANT — Official Tall Tale 3D Series Bible

**Style:** Upgraded 2026 Tall Tale 3D (`tall-tale` — cel-shaded gloved `Toon` characters in layered 3D worlds, 12 `CAM.*` rigs, `mg.js` 2026 motion graphics & combat VFX, karaoke + speaker captions, `-14.2 LUFS` mix, single dual-audio `_dual.mp4`).  
**Audio Pipeline:** English via Kokoro-82M (`am_fenrir`, `bm_george`, `am_michael`, etc.) + Hindi via Google AI Studio (`gemini-3.8-flash-tts`, automatic Kokoro fallback when quota expires).  
**Script Engine:** 9-Step Storyteller & Retention framework (`yt-script/SKILL.md`), balancing comedy, adventure, mystery, action, and physics/science.

---

## 1. Locked Recurring Cast (Consistent Visuals & Voices Every Episode)

| Role | ID | Visual Design (`series/boss-and-assistant/cast.js`) | EN Voice | HI Voice (`Gemini -> Kokoro`) | Caption Tag & Color |
|---|---|---|---|---|---|
| **The Boss** | `boss` | Burgundy executive suit (`#8F242E`), vest (`#4A1219`), gold tie (`#EAB308`), tall black Top Hat (`#1C1D24`, gold band), big mustache, thick cuffed gloves | `am_fenrir` (loud, dramatic, `x1.00`) | `Fenrir` -> `hm_omega` | `BOSS` (`#FB7185`) |
| **The Assistant** | `assistant` | Slate-teal suit (`#1E3A4C`), cyan tie (`#38BDF8`), clean bald round head, round glasses + signature pencil behind ear, cuffed gloves | `bm_george` (deadpan calm UK intellect, `x0.98`) | `Puck` -> `hm_psi` | `ASSISTANT` (`#38BDF8`) |
| **Boss's Wife** | `wife` | Royal plum suit (`#6B2158`), gold scarf (`#FDE047`), sleek bun, glasses + blush, cuffed gloves | `bf_emma` (sharp, poised, `x0.99`) | `Kore` -> `hf_alpha` | `WIFE` (`#E879F9`) |
| **Competitor** | `competitor` | Emerald-gold pinstripe suit (`#1B4332` / `#D4AF37`), bowler hat, gold monocle, mustache, bowtie | `am_onyx` (smug rival, `x1.00`) | `Orus` -> `hm_omega` | `RIVAL` (`#4ADE80`) |
| **Narrator** | `narrator` | Off-screen storyteller framing tension & cuts | `am_michael` (`x1.02`) | `Charon` -> `hm_omega` | Plain `#FFFFFF` |

*(Guest characters—mad scientists, aliens, emperors, detectives, robots, historical icons—are generated per episode using matching cel-shaded `thick: true, gloves: true, cel: true` proportions.)*

---

## 2. Core Series Rules & Pacing Targets

1. **Stakes -> Escalation -> Surprise -> Payoff:** Open inside immediate danger or an impossible hook. Zero slow intros.
2. **Signature Comedy Calibration (~2 out of every 5 episodes):**
   - **~40% (2 in 5 episodes):** Assistant delivers genuinely absurd pseudo-physics/imaginary-logic solutions with total deadpan seriousness (*"Rotate the Earth backwards so the explosion looks symmetrical, Sir."*).
   - **~60% (3 in 5 episodes):** Assistant solves crises via **real science, engineering, clever deduction, or tactical bluffing**, OR his plan backfires into worse chaos, OR the Boss unexpectedly outsmarts everyone!
   - Assistant **always calls Boss "Sir"**, never cracks a smile or plays the clown intentionally.
3. **Unlimited Worlds & Genres:** Never trap the series in an office. Rotate between prehistoric jungles, sealed tombs, alien planets, underwater domes, dystopian AI cities, medieval courts, survival islands, and heist vaults.
4. **Supporting Cast Restraint:** Do NOT force Wife, Competitor, or guests into every episode—only deploy them when they sharpen conflict or raise stakes.
5. **Visual Continuity & Variety:** Reuse `series/boss-and-assistant/cast.js` across every episode (`series/boss-and-assistant/episodes.json` tracks episode history, absurd-science ratio, and guest appearances).
6. **Pacing & Dialogue Clarity (Locked Default):** Keep narration at `x1.02` and character dialogue at `x0.98–1.00` with `gap: 0.22s` between turns, matched concise Hindi wording, and zero-overlap Hindi alignment (`build_dual_audio.py`) so every comic beat and "Sir" line lands cleanly without rushing.
