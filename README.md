# Tall Tale — World3D Story Shorts Studio

Turn a topic into a finished vertical Short (`720x1280` at 30 fps). The pipeline goes:
1. a Lemo-Opuscar treatment and a narrator script;
2. a Kokoro voice and Whisper word timings;
3. a **code-built 3D film**: bean-stickman cast, the script's locations (western town, mine, room, anime village), a camera that shows every narrated action, and a blueprint sheet that explains the concept;
4. one-word captions, then a music + SFX mix at −14.2 LUFS;
5. the MP4, a bespoke thumbnail and the YouTube package.

Everything renders locally and for free (three.js in headless Chrome, FFmpeg).

Reference films:
- [`projects/boulder-world3d/renders/boulder-world3d.mp4`](projects/boulder-world3d/renders/boulder-world3d.mp4): the look;
- [`projects/ricochet-shot/renders/ricochet-shot.mp4`](projects/ricochet-shot/renders/ricochet-shot.mp4): the current default look (mine + western town, bean stickmen, action camera), made entirely from `story.json`.
- [`projects/crooked-scale/renders/crooked-scale.mp4`](projects/crooked-scale/renders/crooked-scale.mp4): the earlier village look.

## Animation Pipelines

| Style | Look | Engine | Scaffold / Render |
|---|---|---|---|
| **World3D story** *(default)* | Bean stickmen with hand props, script-driven code-built locations (western town, mine, room, anime village), tilt-shift opener, action-synced camera, Lemo-Opuscar blueprint explainer | three.js + Sculta props in headless Chrome, driven by `story.json` | `world3d-pipeline/tools/new_world3d.py` · `world3d-pipeline/tools/render_world3d.py` |
| **Cinema 2.5D** *(opt-in)* | Painted AI diorama clean plates, articulated `rigs.js` cast, `vfx.js`, 2.5D camera | HTML5 Canvas + headless Chrome CDP | `tools/new_cinema25d.py` · `tools/render_cinema25d.py` |
| **Toon Film** *(legacy opt-in)* | Toon cast in lit 3D sets, flying camera | Remotion + three.js (TypeScript) | `tools/new_toon_film.py` · `tools/render_toon_film.py` |
| **Tall Tale 3D** *(legacy opt-in)* | Cel-shaded cutouts in multi-plane three.js worlds | Plain three.js in headless Chrome | `tools/new_tall_tale.py` · `tools/render_tall_tale.py` |

All pipelines share:
- the Kokoro narrator voice and Whisper word timings;
- the −14.2 LUFS music/SFX mixer;
- bespoke thumbnails and YouTube packaging.

## Make a Video (World3D default)

Open the repo in your AI agent and type `letsgo <your topic or description>`. The agent follows
[`.agents/skills/letsgo/SKILL.md`](.agents/skills/letsgo/SKILL.md) and [`.agents/skills/world3d/SKILL.md`](.agents/skills/world3d/SKILL.md):
1. Writes the treatment and script.
2. Records the voice and builds the mix.
3. Fills in `story.json` (spec: [`world3d-pipeline/STORY.md`](world3d-pipeline/STORY.md)).
4. Runs the QA probes and contact sheet, plus the regression checks.
5. Renders the video, then the thumbnail.

To run it by hand:
```bash
.venv/bin/python world3d-pipeline/tools/new_world3d.py my-story --title "My Story" --topic "..."
D=".venv/bin/python world3d-pipeline/tools/render_world3d.py projects/my-story"
$D --stage props; $D --stage audio; $D --stage words; $D --stage mix     # after writing script.json + sfx.json
$D --stage shots; $D --stage sheet --step 2; $D --stage qa               # after writing story.json; read the shot list, look at every frame
$D --stage render --workers 2; $D --stage thumb
```

## Requirements

- macOS or Linux (Windows: WSL2)
- **Python 3.12** (or `uv`)
- **Node.js 22+**
- **ffmpeg**
- **Google Chrome or Chromium** (auto-detected on macOS and Linux; override with `CHROME=/path/to/chrome`)
- Optional: `espeak-ng` (only for Hindi Kokoro voices)

macOS: `brew install python@3.12 node ffmpeg` · Ubuntu/Debian: `sudo apt install python3.12-venv nodejs ffmpeg chromium`

## Make a Cinema 2.5D Video (opt-in)

### With an AI agent (easiest)

Open the repo in your AI agent and type:

```text
letsgo Why The Gold Mine Scam Backfired
```

The agent follows [`.agents/skills/letsgo/SKILL.md`](.agents/skills/letsgo/SKILL.md): research → script → voiceover → clean painted plates → `film.html` direction → contact-sheet QA → `720x1280 @ 30fps` render → thumbnail & YouTube SEO package.

### By hand

```bash
# 1. Scaffold a new Cinema 2.5D project
.venv/bin/python tools/new_cinema25d.py --title "My Story"

# 2. Write script lines in projects/my-story/script.json, then build voiceover & word timings
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage audio
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage words

# 3. Prepare painted clean background plates (no characters) into assets/plate_1.jpg..plate_N.jpg
cd projects/my-story && ../../.venv/bin/python prepare_plates.py raw_1.png raw_2.png && cd ../..

# 4. Direct scenes, rigs.js cast actions, vfx.js, and camera moves in projects/my-story/film.html
#    (Open film.html directly in Chrome for instant visual preview)

# 5. Validate, mix audio (-14.2 LUFS), and visually inspect the contact sheet
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage check
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage mix
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage sheet --step 2

# 6. Render full 720x1280 @ 30fps MP4 with synchronized voiceover
.venv/bin/python tools/render_cinema25d.py projects/my-story --stage render --workers 2
```

## Layout

```text
cinema25d-pipeline/                                Reference Cinema 2.5D production (the_gold_mine_scam_cinema25d.mp4)
.agents/skills/
  letsgo/SKILL.md                                  End-to-end automated Cinema 2.5D workflow
  faceless-shorts/styles/cinema25d/                Default Cinema 2.5D STYLE.md + reusable kit (rigs.js, vfx.js, render_film.mjs, film.html, prepare_plates.py)
  faceless-shorts/styles/toon-film/                Legacy Remotion + three.js kit
  faceless-shorts/styles/tall-tale/                Legacy plain three.js kit
tools/
  new_cinema25d.py                                 Scaffold a new Cinema 2.5D project (default)
  render_cinema25d.py                              Stage runner: audio, words, check, mix, sheet, render, mux, compact
  upload_youtube.py                                Daily-slot YouTube uploader with custom thumbnail
projects/                                          Your generated videos
AGENTS.md                                          Workspace rules for AI agents
```
