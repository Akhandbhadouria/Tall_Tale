#!/usr/bin/env python3
"""Mux ONE single Dual-Audio (EN + HI) MP4 + cover thumbnail per part (no separate EN/HI MP4s)."""
import pathlib
import subprocess

BASE = pathlib.Path(__file__).resolve().parent
RENDERS = BASE / "renders"
THUMB_TIMES = {1: 55.5, 2: 54.5, 3: 44.5, 4: 46.0, 5: 19.5}

for i in range(1, 6):
    pdir = BASE / f"part{i}"
    vid_raw = RENDERS / f"mary_celeste_p{i}_en.mp4"
    mix_en = pdir / "data" / "mix.wav"
    mix_hi = pdir / "data" / "mix_hi.wav"
    if not vid_raw.exists():
        continue

    out_dual = RENDERS / f"mary_celeste_p{i}_dual.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error",
        "-i", str(vid_raw), "-i", str(mix_en), "-i", str(mix_hi),
        "-map", "0:v", "-map", "1:a", "-map", "2:a",
        "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-metadata:s:a:0", "language=eng", "-metadata:s:a:0", "title=English (Kokoro)", "-disposition:a:0", "default",
        "-metadata:s:a:1", "language=hin", "-metadata:s:a:1", "title=Hindi (Kokoro)", "-disposition:a:1", "0",
        "-shortest", "-movflags", "+faststart", str(out_dual),
    ], check=True)

    thumb = RENDERS / f"thumb_p{i}.jpg"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error",
        "-ss", str(THUMB_TIMES[i]), "-i", str(out_dual),
        "-frames:v", "1", "-q:v", "2", str(thumb),
    ], check=True)
    vid_raw.unlink()
    print(f"part{i}: dual={out_dual.stat().st_size/1e6:.1f}MB, thumb={thumb.name}")
