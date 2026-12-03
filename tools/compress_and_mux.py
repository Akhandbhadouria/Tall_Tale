#!/usr/bin/env python3
"""Compress a rendered MP4 cleanly (CRF 22) and mux English + Hindi audio tracks.

Usage:
  .venv/bin/python3 tools/compress_and_mux.py --project projects/my-topic
"""
import argparse
import pathlib
import subprocess
import sys


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", required=True)
    ap.add_argument("--video", default="out/raw.mp4")
    ap.add_argument("--en-audio", default="audio/mix.m4a")
    ap.add_argument("--hi-audio", default="audio/mix_hi.m4a")
    ap.add_argument("--out", default="out/final_dual.mp4")
    ap.add_argument("--crf", type=int, default=22)
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    vid = proj / a.video
    en = proj / a.en_audio
    hi = proj / a.hi_audio
    out = proj / a.out
    if not vid.exists():
        sys.exit(f"Missing video: {vid}")
    if not en.exists():
        sys.exit(f"Missing English audio: {en}")

    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(vid), "-i", str(en)]
    maps = ["-map", "0:v", "-map", "1:a"]
    meta = ["-metadata:s:a:0", "language=eng", "-metadata:s:a:0", "title=English (Kokoro)", "-disposition:a:0", "default"]
    if hi.exists():
        cmd += ["-i", str(hi)]
        maps += ["-map", "2:a"]
        meta += ["-metadata:s:a:1", "language=hin", "-metadata:s:a:1", "title=Hindi (Kokoro)", "-disposition:a:1", "0"]

    cmd += [
        *maps,
        "-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf), "-pix_fmt", "yuv420p",
        "-c:a", "copy", *meta, "-shortest", "-movflags", "+faststart", str(out),
    ]
    subprocess.run(cmd, check=True)
    mb = out.stat().st_size / 1e6
    print(f"wrote {out} ({mb:.1f} MB, CRF {a.crf})")


if __name__ == "__main__":
    main()
