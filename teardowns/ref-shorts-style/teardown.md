# Ricks Clips: 3D cartoon "storytime" Shorts, style teardown

Sources (3 Shorts, one channel, 9:16 1080x1920 30 fps):
`PL-Yro2meY4` (39.1 s, 16.9M views) · `Mz72MuPgnGY` (64.6 s, 17.5M views) · `VS1Z_Q-Klt8` (64.9 s, 36.1M views).
Raw measurements: `work/<id>/summary.md`, `work/compare.md`. Only the style is used here. Nothing of theirs (footage, characters, lines, music) is copied.

## The style in one paragraph

These are narrated true-or-odd story Shorts. One male narrator talks almost non-stop at ~220 wpm (measured), over warmly lit, painterly 3D sets with simple round-headed cartoon characters. The camera never stops moving: every shot drifts in slowly (6.5%/s, measured) with a handheld float. Big moments get a 0.2 s snap zoom with white speed lines (seen 0:04.7, VS1Z), and setups change through fast camera moves of 0.3–0.5 s rather than through edits (measured as "transition" cuts). Long drifting shots alternate with sub-1 s inserts. One white word sits at 70% height and appears 0.13 s before it is spoken (measured). A tense music bed runs the whole time about 21 dB under the voice (measured / heard).

## Hard numbers (median of 3; STEADY = the same in all three)

| Metric | Value | |
|---|---|---|
| Cuts/min | 15.7 (12.3–18.6) | measured |
| Shot length | mean 3.6 s, median 2.2 s; 0–38% under 1 s | measured |
| First cut | 0.8–1.3 s (PL: 4.0 s) | measured |
| Cuts on a word start | 87.5% | measured, STEADY |
| Camera | handheld push/pull 76–88% of the time, push 6.5%/s, snap zooms inside shots | measured, STEADY |
| Eyeline | 0.33–0.50 from the top | measured |
| Look | brightness 0.26–0.43, saturation 0.39–0.59, warm | measured |
| Captions | 1 word, held 0.33 s, y 70.5%, ~60 px caps, white + black outline, −0.13 s vs voice | measured, STEADY |
| Speech | 218–229 wpm while talking, talking 99%+, longest pause ≤0.32 s, 12 words in the first 3 s | measured, STEADY |
| Sound | −14 LUFS; music 100% of the time, −21 dB under the voice; CLAP "tense suspense music" 0.67–0.74 | measured / heard, STEADY |

## 1. Script and structure
A single narrator, with no on-screen dialogue (heard). The pattern: a strange action in the first second ("he put X in Y"), then the stakes ("told the emperor that if…"), then escalating consequences, ending on a payoff or reveal. Sentences run 10–16 words with no pauses between them (measured), so the voice itself carries the momentum.

Formula (new words): *[Someone] did [odd thing] → because [stakes] → but [complication] → so [clever fix] → and that's why [payoff today].*

## 2–4. Pacing, shots, editing
- **Compositions** (seen, boards `img/shots_*.jpg`): a character in medium close-up filling ~50% of the frame width with the head in the top third (most common); a prop or object insert (dragon head, oil pot, plates); a wide establishing shot of the set (castle, ship in a storm); a rare top-down or graphic insert (cork board, `PL` 0:28).
- **Moves:** constant slow push-in plus handheld float (measured 76–88%). Setups change through fast camera flies inside one continuous shot (VS1Z 0:02.1–2.4: the camera swings from the dragon head across to the throne room in about 0.3 s; `img/hook_VS1Z.jpg`).
- **Snap zoom** (`img/strip_snapzoom.jpg`, VS1Z 0:04.65): about 1.35x over 0.2 s (6 frames), ease-out, with white radial speed lines that fade over ~0.4 s; it lands on a reaction word.
- **Jump cuts / inserts:** Mz72 has 50% jump cuts, with inserts of 0.2–1.3 s between long drifting shots (measured).

## 5–6. Motion and captions
- Caption (`img/strip_caption.jpg`): a hard cut in and out, with no pop. A short function word joins the next word ("a giant"). The font is a heavy rounded sans; the closest free match is **Inter Black / Nunito Black** (a match, not confirmed). Text is as spoken (sentence case), white `#FBFAFA` with a black `#070506` outline and a soft shadow.
- Character acting does the rest: sweat drops, blinking and arm gestures. There are very few text graphics beyond the captions (seen).

## 7. Colour and look
Warm, mid-key interiors with visible practical lights (hanging bulbs, candles), or saturated sky and sea exteriors. The palette is browns and creams with one accent (`img/palette_VS1Z.jpg`). Brightness is 0.26–0.43 with no neon (measured).

## 8. Sound
A continuous "tense suspense" bed (CLAP 0.67–0.74, heard) at −20 to −22 dB under the voice; −14 LUFS overall. Few added effects: listen.py confidently names only 1–2 per video (a coin, a bubble pop). Most transients are part of the music (heard).

## 10. Why it works (inferred)
Speech never stops and the camera never stops, so there is no still moment to swipe away on. The snap zooms mark punchlines without any text. Captions sit just ahead of the voice, so the eye reads and the ear confirms.

## 11. Recreate it in this project (Tall Tale three.js; applied to `projects/boss-and-assistant-ep02`)

| Element | Build with | Settings | Effort |
|---|---|---|---|
| Drift + handheld | `camAt()` in `src/core/director.js` (template default since Dec 2026) | drift 6%/s toward the subject (cap 30%), float ±1 cm at 1–3 Hz | done |
| Fast camera moves | camera keys inside a shot | 0.38 s ease-out cubic (0.3–0.45 s) | done |
| Snap zoom + speed lines | `punch` keys + `drawActionLines` | 1.2–1.32x by FOV, 0.2 s ease-out, white lines fading over 0.45 s | done |
| Framing | `single()` | dist 2.8 m, fov 38, look-at 0.18 m under head centre → eyeline ~0.35 | done |
| Inserts | AI screen, sensor, mug, mirror | 0.6–1.3 s | done |
| Captions | `src/core/captions.js` | 1 word (+ joined function word), Inter 900 77 px, y 1354, −0.13 s, hard cut | done |
| Look | `STORY` grade + `vault_world.js` | warm key, 4 hanging bulbs, brass and steel; exposure 1.22, sat 0.98 | done |
| Pace | `script.json` + `tools/build_dual_audio.py` | cast speeds 1.11–1.18 EN, gaps 0.10 s, Hindi "brisk" Gemini prompt | done |

### Clashes with the project's locked rules (user decisions)
- **Pace:** AGENTS.md says speed 1.00–1.02, gap 0.22 s, "never rush". The user chose a **middle ground** (~190 wpm instead of the references' ~220).
- **Captions:** the Tall Tale standard uses speaker-tagged coloured 66 px captions. The user chose the **reference style** (plain white, one word).
- **Format:** the references use a single narrator, while Boss & Assistant is multi-voice dialogue. The camera cuts to whoever is speaking, a choice the references never face.

## 12. Confidence and open questions
- Face metrics under-count cartoon faces (YuNet). I trust the boards over the "Face size: wide" figure.
- Measured shot counts include in-shot camera flies tagged as `transition`, so the true edit count is lower.
- The fonts are a visual match only.

## 13. Result: ep02 before and after (same measure.py)

| Metric | References (median) | ep02 v1 | ep02 v2 (now) |
|---|---|---|---|
| First cut | 1.07 s | 6.0 s | 1.1 s |
| Main camera move | handheld push/pull | push in | handheld push/pull |
| Eyeline y | 0.45 | 0.44 | 0.46 |
| Brightness | 0.41 | 0.16 | 0.35 |
| Saturation | 0.49 | 0.82 | 0.57 |
| Caption words / y / height | 1 / 70.5% / 4.3% | 2 / 73.6% / 3.8% | 1 / 70.4% / 4.4% |
| Caption vs voice | −0.13 s | −0.09 s | −0.15 s |
| Camera events/min (cuts + in-shot moves + snap zooms) | 16–19 | 14 (slow, static rigs) | 37 detected ≈ 32 real (the ZAP flash and fade-out add ~4) |

The remaining gap is density. The ep02 dialogue has 11 lines across 4 speakers, and the shot list is already down to about one setup per line (11 shots, 5 in-shot moves, 3–5 snap zooms). Getting to the references' 16–19 would mean fewer snap zooms or merging the AI shots.
