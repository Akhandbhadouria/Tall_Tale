#!/usr/bin/env python3
"""Safely remove temporary chunks, probes, raw WAVs, and uncompressed duplicate MP4s from a project.

Keeps: final compressed MP4, audio/mix.m4a, audio/mix_hi.m4a, thumbnails, scripts, credits, and scene files.

Usage:
  .venv/bin/python3 tools/cleanup_project.py --project projects/bermuda-triangle --keep out/bermuda_triangle_dual_compressed.mp4
"""
import argparse
import pathlib
import shutil


def rm_tree(p: pathlib.Path):
    if p.exists():
        shutil.rmtree(p)
        print(f"removed dir:  {p.name}/")


def rm_file(p: pathlib.Path):
    if p.exists():
        p.unlink()
        print(f"removed file: {p.name}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", required=True)
    ap.add_argument("--keep", default="out/final_dual.mp4", help="relative path of final MP4 to preserve")
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    keep_mp4 = (proj / a.keep).resolve()

    rm_tree(proj / "out" / "chunks")
    rm_tree(proj / "out" / "probe")
    rm_tree(proj / "__pycache__")

    for mp4 in (proj / "out").glob("*.mp4"):
        if mp4.resolve() != keep_mp4:
            rm_file(mp4)

    adir = proj / "audio"
    for d in ("takes", "lines", "trimmed", "kokoro_en", "kokoro_hi", "kokoro_hi_fit"):
        rm_tree(adir / d)
    for f in adir.glob("*_raw.wav"):
        rm_file(f)
    for f in ("sfx.wav", "segments.json"):
        rm_file(adir / f)


if __name__ == "__main__":
    main()
