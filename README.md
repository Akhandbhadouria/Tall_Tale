# Tall_Tale — Mystery of India (`@mystery00-7`) Automated Documentary & Shorts Studio

Unified video production workspace combining:
- **`.agents/skills/cinematic-film/`** — `16:9` widescreen archival documentaries (`1920x1080`)
- **`.agents/skills/faceless-shorts/`** — `9:16` Shorts (`night-file` 3D, `paper-atlas`, `deep-dive`, `inside-out`, `stick-story`, `tall-tale`)
- **`.agents/skills/yt-*/`** — 11 YouTube strategy, hook-scoring (`hookscore.py`), packaging (`title.py`), SEO, chapters (`chapters.py`), Shorts, and retention skills
- **Kokoro-82M** (`.venv`) — Dual-language narration (**English `am_michael`** + **Hindi `hm_omega`**)

## Structure

```text
Cinematic-Documentary/
├── .agents/skills/          # Installed skills (cinematic-film, faceless-shorts, yt-*)
├── .venv/                   # Python 3.12 env (skia, kokoro, kokoro-onnx, faster-whisper, YouTube API)
├── channel/
│   ├── config.json          # @mystery00-7 defaults (4 PM IST schedule, voices, CRF 22, genres)
│   └── voice.md             # Channel tone, guardrails, and formatting profile for yt-* skills
├── tools/
│   ├── new_topic.py         # Scaffold projects/<slug>/ with EN+HI scripts and YouTube package
│   ├── kokoro_dub.py        # Synthesize Kokoro EN + synced HI audio, SFX, and LUFS-normalized mixes
│   ├── compress_and_mux.py  # CRF 22 H.264 compression + dual-track (eng + hin) MP4 muxing
│   ├── upload_youtube.py    # YouTube Data API v3 upload + thumbnail + 4:00 PM IST scheduling
│   └── cleanup_project.py   # Remove temporary chunks, probes, raw WAVs, and duplicate MP4s
├── projects/
│   └── bermuda-triangle/    # Completed project (live at https://www.youtube.com/watch?v=ext03D04WNU)
├── client_secret.json       # Google Cloud Desktop OAuth credentials (gitignored)
└── .youtube_token.json      # Cached YouTube refresh token for @mystery00-7 (gitignored)
```

## Topic Workflow (Just Give a Topic)

1. **Scaffold & Research:** `.venv/bin/python3 tools/new_topic.py <slug> --title "..." --genre mystery`
2. **Script, Hook & Packaging:** Use `/yt-script`, `/yt-package`, `/yt-seo`, `/yt-chapters`, and `channel/voice.md`
3. **Voice & Timing (EN + HI):** `.venv/bin/python3 tools/kokoro_dub.py --project projects/<slug>`
4. **Render & Compress Dual-Audio MP4:** `render.py` (`cinematic-film`) or `capture.mjs` (`faceless-shorts`) → `tools/compress_and_mux.py --project projects/<slug> --crf 22`
5. **Upload & Schedule for 4:00 PM IST:** `.venv/bin/python3 tools/upload_youtube.py --project projects/<slug> --at-4pm`
6. **Clean Temporary Files:** `.venv/bin/python3 tools/cleanup_project.py --project projects/<slug>`
