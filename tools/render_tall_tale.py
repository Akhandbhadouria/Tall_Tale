#!/usr/bin/env python3
"""Run deterministic build stages for any Tall Tale 3D project.

Stages:
  syntax  - Run `node --check` on all src/*.js and src/core/*.js files
  audio   - Build synced English + Hindi audio (`tools/build_dual_audio.py`)
  check   - Run `node tools/capture.mjs check` and `cues`
  sheet   - Render visual QA contact sheet (`review/<slug>_sheet.jpg`)
  mix     - Build EN (`data/mix.wav`) + HI (`data/mix_hi.wav`) at -14.2 LUFS
  render  - Capture video (`renders/video_only.mp4`) and mux CRF 22 MP4: `renders/<slug>.mp4` (narrator-only EN, default)
            or `renders/<slug>_dual.mp4` when script.json has `lines_hi`
  mux     - Compress & mux existing `renders/video_only.mp4` + mixes into `renders/<slug>_dual.mp4`
  compact - Archive EN/HI mixes as 192k .m4a and remove heavy intermediate audio/WAV/raw-video caches
  all     - syntax -> audio -> check -> mix -> sheet -> render

Usage:
  .venv/bin/python tools/render_tall_tale.py projects/boss-and-assistant-ep02 --stage all --compact
"""
import argparse
import os
import pathlib
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PY = ROOT / ".venv" / "bin" / "python"


def run(cmd, cwd: pathlib.Path, env=None):
    merged_env = os.environ.copy()
    if env:
        merged_env.update(env)
    print("+", " ".join(str(x) for x in cmd), flush=True)
    subprocess.run([str(x) for x in cmd], cwd=str(cwd), env=merged_env, check=True)


def do_syntax(proj: pathlib.Path):
    js_files = sorted(proj.glob("src/*.js")) + sorted((proj / "src" / "core").glob("*.js"))
    for jf in js_files:
        run(["node", "--check", str(jf)], proj)
    print(f"SYNTAX OK ({len(js_files)} JS files)")


def do_audio(proj: pathlib.Path):
    py_exe = str(PY if PY.exists() else sys.executable)
    run([py_exe, "tools/build_dual_audio.py", "."], proj)


def do_check(proj: pathlib.Path):
    run(["node", "tools/capture.mjs", "check"], proj)
    run(["node", "tools/capture.mjs", "cues"], proj)


def do_sheet(proj: pathlib.Path, step: float, cols: int):
    out = proj / "review" / f"{proj.name}_sheet.jpg"
    run(["node", "tools/capture.mjs", "sheet", str(out), str(step), str(cols)], proj)


def do_mix(proj: pathlib.Path):
    py_exe = str(PY if PY.exists() else sys.executable)
    run([py_exe, "tools/mix.py", "."], proj)
    nar_hi = proj / "data" / "narration_hi.wav"
    if nar_hi.exists():
        run(
            [py_exe, "tools/mix.py", "."],
            proj,
            env={"MIX_VOICE": "data/narration_hi.wav", "MIX_OUT": "data/mix_hi.wav"},
        )


def final_mp4(proj: pathlib.Path) -> pathlib.Path:
    """Narrator-only English projects (no lines_hi) get `<slug>.mp4`; bilingual ones keep `<slug>_dual.mp4`."""
    import json
    try:
        bilingual = bool(json.loads((proj / "script.json").read_text(encoding="utf-8")).get("lines_hi"))
    except Exception:
        bilingual = (proj / "data" / "mix_hi.wav").exists()
    return proj / "renders" / (f"{proj.name}_dual.mp4" if bilingual else f"{proj.name}.mp4")


def do_mux(proj: pathlib.Path, crf: int):
    vid = proj / "renders" / "video_only.mp4"
    en_mix = proj / "data" / "mix.wav"
    hi_mix = proj / "data" / "mix_hi.wav"
    out = final_mp4(proj)
    if not vid.exists():
        raise SystemExit(f"Missing rendered video: {vid}")
    if not en_mix.exists():
        raise SystemExit(f"Missing English mix: {en_mix}")

    cmd = ["ffmpeg", "-y", "-v", "error", "-i", str(vid), "-i", str(en_mix)]
    maps = ["-map", "0:v", "-map", "1:a"]
    meta = [
        "-metadata:s:a:0", "language=eng",
        "-metadata:s:a:0", "title=English",
        "-disposition:a:0", "default",
    ]
    if hi_mix.exists() and out.name.endswith("_dual.mp4"):
        cmd += ["-i", str(hi_mix)]
        maps += ["-map", "2:a"]
        meta += [
            "-metadata:s:a:1", "language=hin",
            "-metadata:s:a:1", "title=Hindi",
            "-disposition:a:1", "0",
        ]
    cmd += [
        *maps,
        "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", *meta,
        "-shortest", "-movflags", "+faststart", str(out),
    ]
    run(cmd, proj)
    mb = out.stat().st_size / 1e6
    print(f"FINAL MP4: {out} ({mb:.2f} MB, CRF {crf})")


def do_render(proj: pathlib.Path, crf: int, draft: bool):
    vid = proj / "renders" / "video_only.mp4"
    cmd = ["node", "tools/capture.mjs", "video", str(vid)]
    if draft:
        cmd.append("--draft")
    run(cmd, proj)
    do_mux(proj, crf)


def do_compact(proj: pathlib.Path):
    """Preserve dual MP4, YT metadata, src/script, and compressed 192k .m4a EN/HI mixes; drop heavy build intermediates."""
    dual = final_mp4(proj)
    if not dual.exists() or dual.stat().st_size < 200_000:
        raise SystemExit(f"Refusing compact: valid final MP4 missing at {dual}")

    ddir = proj / "data"
    en_wav, hi_wav = ddir / "mix.wav", ddir / "mix_hi.wav"
    en_m4a, hi_m4a = ddir / "mix_en.m4a", ddir / "mix_hi.m4a"
    for src_w, dst_m in ((en_wav, en_m4a), (hi_wav, hi_m4a)):
        if src_w.exists():
            run(["ffmpeg", "-y", "-v", "error", "-i", str(src_w), "-c:a", "aac", "-b:a", "192k", str(dst_m)], proj)
            if not dst_m.exists() or dst_m.stat().st_size < 10_000:
                raise SystemExit(f"Refusing compact: failed to encode {dst_m}")

    removed = 0
    adir = proj / "audio"
    if adir.exists():
        removed += sum(f.stat().st_size for f in adir.rglob("*") if f.is_file())
        shutil.rmtree(adir)
    for p in (proj / "renders" / "video_only.mp4", en_wav, hi_wav, ddir / "narration.wav", ddir / "narration_hi.wav"):
        if p.exists():
            removed += p.stat().st_size
            p.unlink()
    kept_mb = sum(f.stat().st_size for f in proj.rglob("*") if f.is_file()) / 1e6
    print(f"COMPACTED: freed {removed / 1e6:.2f} MB intermediates | project size now {kept_mb:.2f} MB")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project", help="Path to Tall Tale project folder (e.g. projects/boss-and-assistant-ep02)")
    ap.add_argument("--stage", default="all", choices=["syntax", "audio", "check", "sheet", "mix", "mux", "render", "compact", "all"])
    ap.add_argument("--crf", type=int, default=22)
    ap.add_argument("--step", type=float, default=2.5, help="Contact sheet frame interval (seconds)")
    ap.add_argument("--cols", type=int, default=5, help="Contact sheet columns")
    ap.add_argument("--draft", action="store_true", help="Use --draft during Chrome video capture")
    ap.add_argument("--compact", action="store_true", help="Keep dual MP4, metadata, src, and 192k .m4a EN/HI mixes; drop heavy WAV/cache intermediates")
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    if not proj.is_dir():
        raise SystemExit(f"Project folder not found: {proj}")

    if a.stage in ("syntax", "all"):
        do_syntax(proj)
    if a.stage in ("audio", "all"):
        do_audio(proj)
    if a.stage in ("check", "all"):
        do_check(proj)
    if a.stage in ("mix", "all"):
        do_mix(proj)
    if a.stage in ("sheet", "all"):
        do_sheet(proj, a.step, a.cols)
    if a.stage == "mux":
        do_mux(proj, a.crf)
    if a.stage in ("render", "all"):
        do_render(proj, a.crf, a.draft)
    if a.stage == "compact" or (a.compact and a.stage in ("render", "mux", "all")):
        do_compact(proj)


if __name__ == "__main__":
    main()
