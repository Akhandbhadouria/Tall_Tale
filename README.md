# Tall Tale — AI 3D cartoon Shorts studio

Turn a topic into a finished vertical (1080x1920) animated Short: script → narrator voice → 3D cartoon scenes with a
moving camera → one-word captions → music + SFX mix → MP4 → YouTube package. Everything renders locally and for free
(Kokoro TTS, Whisper, three.js, headless Chrome / Remotion). It is built to be driven by an AI coding agent
(Claude Code, Codex, …) that reads [`AGENTS.md`](AGENTS.md) and the skills in `.agents/skills/`, but every step is a
plain command you can run yourself.

Example in this repo: [`projects/why-perfect-railroads`](projects/why-perfect-railroads) (57 s, one English narrator).

## Two animation styles

| Style | Look | Build | Scaffold / render |
|---|---|---|---|
| **Toon Film** (default) | toon cast in painted, lit 3D sets, flying camera, a look per story beat | Remotion + three.js (TypeScript) | `tools/new_toon_film.py` · `tools/render_toon_film.py` |
| **Tall Tale** | cel-shaded cut-out characters in multi-plane three.js worlds, "storytime" camera (drift, snap zooms) | plain three.js in headless Chrome, no npm install | `tools/new_tall_tale.py` · `tools/render_tall_tale.py` |

Both share the voice, captions (one white word at 70 % height), the −14.2 LUFS mix and the YouTube packaging.
Style rules: `.agents/skills/faceless-shorts/styles/<style>/STYLE.md`.

## Requirements

- macOS or Linux (Windows: use WSL2)
- **Python 3.12** (or [uv](https://docs.astral.sh/uv/), which fetches it)
- **Node.js 22+**
- **ffmpeg**
- **Google Chrome or Chromium** (Tall Tale renders frames through headless Chrome; set `CHROME=/path/to/chrome` if it is somewhere unusual)
- optional: `espeak-ng` (only for Hindi Kokoro voices)
- ~3 GB disk for Python packages and models, + ~740 MB for the Toon Film kit's `node_modules`

macOS: `brew install python@3.12 node ffmpeg espeak-ng` · Ubuntu/Debian: `sudo apt install python3.12-venv nodejs ffmpeg espeak-ng chromium`

## Install

```bash
git clone https://github.com/Akhandbhadouria/Tall_Tale.git
cd Tall_Tale
./setup.sh            # add --no-toon to skip the Toon Film kit, --check to only list what is missing
```

`setup.sh` creates `.venv`, installs `requirements.txt`, installs the Toon Film kit (`npm ci`), and copies
`.env.example → .env` and `channel.example/ → channel/`. The first voice build downloads the Kokoro voice (~330 MB)
and a Whisper model automatically.

Check the install by rendering the example's contact sheet:

```bash
.venv/bin/python tools/render_tall_tale.py projects/why-perfect-railroads --stage audio
.venv/bin/python tools/render_tall_tale.py projects/why-perfect-railroads --stage check
.venv/bin/python tools/render_tall_tale.py projects/why-perfect-railroads --stage sheet   # → review/why-perfect-railroads_sheet.jpg
```

## Make a video

### With an AI agent (easiest)

Open the folder in Claude Code (or another agent that reads `AGENTS.md`) and type:

```
letsgo Why Perfect Railroads Don't Work
```

The agent follows [`.agents/skills/letsgo/SKILL.md`](.agents/skills/letsgo/SKILL.md): research → script → voice →
scenes → QA contact sheet → render → YouTube package, end to end.

### By hand: Tall Tale

```bash
.venv/bin/python tools/new_tall_tale.py --title "My Story"                 # → projects/my-story/
# 1. write projects/my-story/script.json "lines" (every line "speaker": "narrator")
.venv/bin/python tools/render_tall_tale.py projects/my-story --stage audio   # narrator voice + word timings
# 2. build the scenes in projects/my-story/src/shots.js (starts as a watchable one-shot-per-line draft)
.venv/bin/python tools/render_tall_tale.py projects/my-story --stage check   # must print CHECK OK
.venv/bin/python tools/render_tall_tale.py projects/my-story --stage mix
.venv/bin/python tools/render_tall_tale.py projects/my-story --stage sheet   # look at review/<slug>_sheet.jpg
.venv/bin/python tools/render_tall_tale.py projects/my-story --stage render  # → renders/my-story.mp4
```

Live preview while you edit `shots.js`: `cd projects/my-story && node tools/capture.mjs preview` → http://127.0.0.1:8765

### By hand: Toon Film

```bash
.venv/bin/python tools/new_toon_film.py --title "My Story"
.venv/bin/python tools/render_toon_film.py projects/my-story --stage audio
.venv/bin/python tools/render_toon_film.py projects/my-story --stage words
# build the film in projects/my-story/src/films/main/ (sets, looks, shots); examples in src/films/shadow and src/films/mill
.venv/bin/python tools/render_toon_film.py projects/my-story --stage check
.venv/bin/python tools/render_toon_film.py projects/my-story --stage mix
.venv/bin/python tools/render_toon_film.py projects/my-story --stage sheet
.venv/bin/python tools/render_toon_film.py projects/my-story --stage render  # → renders/my-story.mp4
```

Remotion Studio for live editing: `cd projects/my-story && npx remotion studio`

## Voice and audio defaults

- One English narrator (Kokoro `am_michael`), brisk storytime pace (~200 wpm: `speed 1.14`, narrator `1.26`, `gap 0.10`).
  Characters act on screen but don't speak. Output: a single-track `renders/<slug>.mp4`.
- Optional bilingual video: add `"lines_hi"` to `script.json` → Hindi track 2 via Gemini TTS (`GEMINI_API_KEY` in `.env`,
  free key from Google AI Studio) with automatic Kokoro fallback → `renders/<slug>_dual.mp4`.
- Music bed (`"music": "tension" | "bounce" | "bed" | "none"`) generated in code, −22 dB under the voice; SFX are
  `cue(t, 'whoosh' | 'pop' | 'thud' | 'ding' | …)` calls in the shot list.

## Your channel

Edit `channel/` (created from `channel.example/`): `voice.md` (audience, tone, banned words), `audience_research.md`,
`config.json` (name, handle, publish time, SEO seed tags). The script and packaging skills read these. `channel/` is
gitignored, so your profile stays on your machine.

## YouTube upload (optional)

1. In Google Cloud Console create an OAuth **Desktop app** client for the YouTube Data API v3 and save it as
   `client_secret.json` in the repo root (gitignored).
2. `.venv/bin/python tools/upload_youtube.py --project projects/<slug> --video renders/<slug>.mp4 --privacy public --thumb <thumb.jpg>`
   The first run opens a browser to sign in; the token is cached in `.youtube_token.json` (gitignored).

## Layout

```text
.agents/skills/            agent skills: letsgo (end-to-end), faceless-shorts (styles + engines), yt-* (script, hooks, SEO, packaging…), cinematic-film (16:9 docs)
  faceless-shorts/styles/tall-tale/example/   Tall Tale template copied into every new project
  faceless-shorts/styles/toon-film/kit/       Toon Film (Remotion) kit copied into every new project
tools/                     scaffolds, stage runners, YouTube upload
channel.example/           template channel profile (copied to channel/)
series/                    optional recurring series (cast + episode list)
projects/                  your videos (gitignored except the example)
teardowns/                 style teardowns of reference Shorts (numbers + boards)
AGENTS.md                  rules the AI agent follows
```

Generated media (`*.mp4`, `*.wav`, `audio/`, `renders/`, `review/`), `.env`, `client_secret.json` and
`.youtube_token.json` are gitignored.

## Troubleshooting

- `./setup.sh --check` lists anything missing.
- `Chrome not found`: install Chrome/Chromium or `export CHROME=/path/to/chrome`.
- Slow renders without a GPU: Tall Tale accepts `SOFTWARE_GL=1 QS='&res=0.6&aa=0&shadow=1024' FPS=24` for drafts.
- `The kit has no node_modules`: run `./setup.sh` again without `--no-toon`.

## Credits

three.js (MIT, `vendor/LICENSE-three.txt`), Remotion (see its license for company use), Kokoro-82M (Apache-2.0),
faster-whisper (MIT), Inter / Archivo Black / Caladea fonts (SIL OFL). Teardowns in `teardowns/` study other
creators' public videos for style only; their footage, characters and lines are not reused.
