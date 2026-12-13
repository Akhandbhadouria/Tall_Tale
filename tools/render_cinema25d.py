#!/usr/bin/env python3
"""Run the build stages of a Cinema 2.5D project (tools/new_cinema25d.py).

Produces 720x1280 @ 30fps animated Shorts using painted AI clean plates, rigs.js,
vfx.js, and headless Chrome CDP (render_film.mjs), paired with Tall Tale's Kokoro
voiceover, Whisper word timings, and -14.2 LUFS audio mixer.

Stages:
  audio   - Synthesize narrator voice (+ Hindi if script.json has lines_hi) & Whisper word timings
  words   - Resolve data/words.json + data/lines.json -> data/timing.json & sfx.json -> data/cues.json
  check   - Validate film.html, rigs.js, vfx.js, render_film.mjs syntax and check assets/plate_*.jpg
  mix     - Build data/mix.wav (+ data/mix_hi.wav) at -14.2 LUFS
  sheet   - Render timestamped visual QA contact sheet -> review/<slug>_sheet.jpg
  render  - Render all 30fps frames (parallel Chrome workers) -> renders/video_only.mp4 -> mux -> renders/<slug>.mp4
  mux     - Mux existing renders/video_only.mp4 with data/mix.wav (or film-mix.m4a)
  compact - Keep final MP4 + 192k .m4a mix, remove intermediate frames/WAVs (only with user's OK)
  all     - audio -> words -> check -> mix -> sheet -> render

Usage:
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage all --workers 2
"""
import argparse
import glob
import json
import math
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import render_tall_tale as tt  # noqa: E402


def get_html_path(proj: pathlib.Path, html_arg: str) -> pathlib.Path:
    if html_arg:
        p = proj / html_arg
        if not p.is_file():
            raise SystemExit(f"HTML film file not found: {p}")
        return p
    for cand in ("film.html", "film_full.html", "engine.html"):
        if (proj / cand).is_file():
            return proj / cand
    raise SystemExit(f"No film.html / film_full.html / engine.html found in {proj}")


def get_duration(proj: pathlib.Path, override: float | None) -> float:
    if override and override > 0:
        return float(override)
    for p in (proj / "data" / "timing.json", proj / "data" / "lines.json"):
        if p.is_file():
            d = json.loads(p.read_text(encoding="utf-8")).get("duration")
            if d:
                return float(d)
    for aud in (proj / "data" / "mix.wav", proj / "film-mix.m4a", proj / "data" / "narration.wav"):
        if aud.is_file():
            out = subprocess.run(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(aud)],
                capture_output=True, text=True, check=True,
            ).stdout.strip()
            if out:
                return float(out)
    return 60.0


def do_words(proj: pathlib.Path):
    data = proj / "data"
    words = json.loads((data / "words.json").read_text(encoding="utf-8"))
    lines = json.loads((data / "lines.json").read_text(encoding="utf-8"))
    duration = float(lines["duration"])
    (data / "timing.json").write_text(json.dumps({"duration": duration}, indent=2) + "\n", encoding="utf-8")

    cues = []
    sfx_path = proj / "sfx.json"
    if sfx_path.is_file():
        clean_words = []
        for w in words:
            m = re.match(r"^(.*?)([^\w']*)$", w["w"])
            clean_words.append({"w": (m.group(1) or w["w"]).lower(), "s": w["s"]})
        for c in json.loads(sfx_path.read_text(encoding="utf-8")):
            hits = [x for x in clean_words if x["w"] == c["word"].lower()]
            n = c.get("n", 0)
            if n >= len(hits):
                print(f"  [WARN] sfx word {c['word']!r} #{n} not in narration: skipped")
                continue
            cue = {"t": round(hits[n]["s"] + c.get("offset", 0.0), 3), "type": c.get("type", "es")}
            for k in ("gain", "dur", "pan", "es", "sound", "level", "len", "seed", "loop"):   # es/sound/...: earshot cues
                if k in c:
                    cue[k] = c[k]
            cues.append(cue)
    (data / "cues.json").write_text(json.dumps({"duration": duration, "cues": cues}, indent=1) + "\n", encoding="utf-8")
    print(f"WORDS: {len(words)} words, {duration:.2f}s, {len(lines.get('lines', []))} lines, {len(cues)} cues")


def do_check(proj: pathlib.Path, html_path: pathlib.Path):
    for js in ("rigs.js", "vfx.js", "render_film.mjs"):
        p = proj / js
        if not p.is_file():
            raise SystemExit(f"Missing required Cinema 2.5D file: {p}")
        tt.run(["node", "--check", str(p)], proj)
    plates = sorted(glob.glob(str(proj / "assets" / "plate_*.jpg"))) + sorted(glob.glob(str(proj / "assets" / "plate_*.png")))
    if not plates:
        print("  [WARN] No assets/plate_*.jpg found yet (film.html will render fallback gradient).")
    else:
        print(f"  Found {len(plates)} painted clean plate(s) in assets/")
    html_text = html_path.read_text(encoding="utf-8")
    if "renderAtTime" not in html_text:
        raise SystemExit(f"{html_path.name} does not define window.renderAtTime(sec)")
    print(f"CHECK OK ({html_path.name}, {len(plates)} plates)")


def do_sheet(proj: pathlib.Path, html_path: pathlib.Path, duration: float, width: int, height: int, fps: int, step: float, cols: int):
    from PIL import Image, ImageDraw

    sheet_dir = proj / "review" / "_sheet_frames"
    if sheet_dir.exists():
        shutil.rmtree(sheet_dir)
    sheet_dir.mkdir(parents=True, exist_ok=True)

    step_frames = max(1, int(round(step * fps)))
    total_frames = max(1, int(round(duration * fps)))
    tt.run([
        "node", str(proj / "render_film.mjs"),
        "--html", str(html_path),
        "--outDir", str(sheet_dir),
        "--width", str(width),
        "--height", str(height),
        "--fps", str(fps),
        "--duration", f"{duration:.3f}",
        "--from", "0",
        "--to", str(total_frames - 1),
        "--step", str(step_frames),
        "--quality", "88",
    ], proj)

    files = sorted(sheet_dir.glob("f_*.jpg"))
    if not files:
        raise SystemExit("No contact sheet frames rendered.")
    tw, th = 270, 480
    rows = math.ceil(len(files) / cols)
    canvas = Image.new("RGB", (cols * tw, rows * th), (15, 15, 18))
    draw = ImageDraw.Draw(canvas)
    for i, f in enumerate(files):
        frame_num = int(f.stem.split("_")[1])
        sec = frame_num / fps
        im = Image.open(f).convert("RGB").resize((tw, th), Image.LANCZOS)
        r, c = divmod(i, cols)
        x, y = c * tw, r * th
        canvas.paste(im, (x, y))
        draw.rectangle([x + 4, y + 4, x + 78, y + 28], fill=(0, 0, 0))
        draw.text((x + 10, y + 9), f"{sec:05.1f}s", fill=(255, 225, 90))
    out = proj / "review" / f"{proj.name}_sheet.jpg"
    canvas.save(out, quality=90)
    shutil.rmtree(sheet_dir, ignore_errors=True)
    print(f"SHEET: {out} ({len(files)} frames every {step}s, {cols}x{rows})")


def do_mux_cinema25d(proj: pathlib.Path, crf: int):
    video_only = proj / "renders" / "video_only.mp4"
    if not video_only.is_file():
        raise SystemExit(f"Missing {video_only}; run --stage render first.")
    mix_wav = proj / "data" / "mix.wav"
    mix_m4a = proj / "film-mix.m4a"
    if mix_wav.is_file():
        tt.do_mux(proj, crf)
        return
    if mix_m4a.is_file():
        out = proj / "renders" / f"{proj.name}.mp4"
        tt.run([
            "ffmpeg", "-y", "-v", "error",
            "-i", str(video_only), "-i", str(mix_m4a),
            "-c:v", "copy", "-c:a", "copy",
            "-movflags", "+faststart", "-shortest", str(out),
        ], proj)
        print(f"MUXED: {out} (using film-mix.m4a)")
        return
    out = proj / "renders" / f"{proj.name}.mp4"
    shutil.copy2(video_only, out)
    print(f"WARN: No audio mix found (data/mix.wav or film-mix.m4a); saved silent video to {out}")


def do_render(proj: pathlib.Path, html_path: pathlib.Path, duration: float, width: int, height: int, fps: int, crf: int, workers: int):
    frames_dir = proj / "frames"
    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True, exist_ok=True)
    (proj / "renders").mkdir(parents=True, exist_ok=True)

    total_frames = max(1, int(round(duration * fps)))
    workers = max(1, min(workers, 4, total_frames))
    chunk = math.ceil(total_frames / workers)

    procs = []
    for w in range(workers):
        f0 = w * chunk
        f1 = min(total_frames - 1, (w + 1) * chunk - 1)
        if f0 > f1:
            break
        cmd = [
            "node", str(proj / "render_film.mjs"),
            "--html", str(html_path),
            "--outDir", str(frames_dir),
            "--width", str(width),
            "--height", str(height),
            "--fps", str(fps),
            "--duration", f"{duration:.3f}",
            "--from", str(f0),
            "--to", str(f1),
            "--step", "1",
            "--quality", "92",
        ]
        print(f"Worker {w}: frames {f0}..{f1}")
        procs.append(subprocess.Popen(cmd, cwd=proj))

    for idx, p in enumerate(procs):
        rc = p.wait()
        if rc != 0:
            raise SystemExit(f"Render worker {idx} exited with code {rc}")

    video_only = proj / "renders" / "video_only.mp4"
    tt.run([
        "ffmpeg", "-y", "-v", "error",
        "-framerate", str(fps),
        "-i", str(frames_dir / "f_%05d.jpg"),
        "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(video_only),
    ], proj)
    print(f"ENCODED: {video_only} ({total_frames} frames @ {width}x{height}, {fps}fps)")
    do_mux_cinema25d(proj, crf)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project", help="Path to Cinema 2.5D project folder (e.g. projects/my-story)")
    ap.add_argument("--stage", default="all", choices=["audio", "words", "check", "mix", "sheet", "render", "mux", "compact", "all"])
    ap.add_argument("--html", default="", help="Override HTML entry file (default: film.html / film_full.html)")
    ap.add_argument("--width", type=int, default=720)
    ap.add_argument("--height", type=int, default=1280)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--duration", type=float, default=0.0, help="Override duration in seconds (auto from timing/audio if 0)")
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--step", type=float, default=2.0, help="Contact sheet interval in seconds")
    ap.add_argument("--cols", type=int, default=8, help="Contact sheet columns")
    ap.add_argument("--workers", type=int, default=2, help="Parallel headless Chrome workers for --stage render (1-4)")
    ap.add_argument("--compact", action="store_true", help="Drop intermediate frames/WAVs after render")
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    if not proj.is_dir():
        raise SystemExit(f"Project folder not found: {proj}")
    html_path = get_html_path(proj, a.html)
    st = a.stage

    if st in ("audio", "all"):
        tt.do_audio(proj)
    if st in ("words", "all"):
        do_words(proj)
    if st in ("check", "all"):
        do_check(proj, html_path)
    if st in ("mix", "all"):
        tt.do_mix(proj)

    dur = get_duration(proj, a.duration if a.duration > 0 else None)
    if st in ("sheet", "all"):
        do_sheet(proj, html_path, dur, a.width, a.height, a.fps, a.step, a.cols)
    if st in ("render", "all"):
        do_render(proj, html_path, dur, a.width, a.height, a.fps, a.crf, a.workers)
    if st == "mux":
        do_mux_cinema25d(proj, a.crf)
    if st == "compact" or (a.compact and st in ("render", "mux", "all")):
        shutil.rmtree(proj / "frames", ignore_errors=True)
        tt.do_compact(proj)


if __name__ == "__main__":
    main()
