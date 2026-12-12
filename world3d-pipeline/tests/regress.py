#!/usr/bin/env python3
"""World3D regression checks: lock verified improvements so later edits cannot silently undo them.

    python world3d-pipeline/tests/regress.py projects/<slug> [--no-browser]

Each check prints PASS/FAIL with the measured value. Exit code 1 if any check fails.

  props     every Sculta source has a strict-built GLB in assets/props
  physics   BoneDry track: no ground penetration, boulder really moves, settles at rest at the end
  timing    narration lines ordered + non-overlapping, words inside the film, mix length == film length
  camera    (headless Chrome) camera never below terrain + 0.25 m and never inside a prop/character box,
            sampled every 0.25 s across the whole film -- the bug class fixed repeatedly during QA
  render    if renders/<slug>.mp4 exists: 720x1280, 30 fps, H.264 + AAC, duration and loudness (-14.2 LUFS +/-1)
"""
import json, math, pathlib, subprocess, sys, tempfile, wave

ROOT = pathlib.Path(__file__).resolve().parents[2]
KIT = ROOT / "world3d-pipeline" / "kit"
results = []


def check(name, ok, detail):
    results.append(ok)
    print(f"{'PASS' if ok else 'FAIL'}  {name:<28} {detail}", flush=True)


def ground_y(ground, x):
    for (x0, y0), (x1, y1) in zip(ground, ground[1:]):
        if x0 <= x <= x1 and x1 > x0:
            return y0 + (y1 - y0) * (x - x0) / (x1 - x0)
    return ground[0][1] if x < ground[0][0] else ground[-1][1]


def props(proj):
    srcs = sorted((KIT / "props").glob("*.sculta")) + sorted((proj / "props").glob("*.sculta"))
    missing = [s.stem for s in srcs if not (proj / "assets" / "props" / f"{s.stem}.glb").exists()]
    check("props.built", not missing, f"{len(srcs) - len(missing)}/{len(srcs)} GLBs" + (f" missing {missing}" if missing else ""))


def physics(proj):
    ph = json.loads((proj / "data" / "physics.json").read_text())
    ground = ph["ground"]; poly = ph["boulder"]["poly"]; tr = ph["tracks"]["boulder"]
    pen = 0.0
    for x, y, a in tr:
        c, s = math.cos(a), math.sin(a)
        for vx, vy in poly:
            wx, wy = c * vx - s * vy + x, s * vx + c * vy + y
            if ground[0][0] < wx < ground[-1][0] - 1.5:          # ignore the far retaining wall
                pen = max(pen, ground_y(ground, wx) - wy)
    check("physics.penetration", pen <= 0.03, f"max {pen:.3f} m (<= 0.03)")
    dx = tr[-1][0] - tr[0][0]
    check("physics.travel", dx >= 5.0, f"boulder moved {dx:.2f} m downhill (>= 5)")
    n = min(15, len(tr) - 1); v = math.hypot(tr[-1][0] - tr[-1 - n][0], tr[-1][1] - tr[-1 - n][1]) * ph["fps"] / n
    w = abs(tr[-1][2] - tr[-1 - n][2]) * ph["fps"] / n
    check("physics.settled", v < 0.15 and w < 0.2, f"end speed {v:.3f} m/s, spin {w:.3f} rad/s")
    road_edge = 2.0
    check("physics.road_cleared", tr[-1][0] - 1.2 > road_edge, f"boulder rests at x={tr[-1][0]:.2f} (clear of road edge {road_edge})")


def timing(proj):
    L = json.loads((proj / "data" / "lines.json").read_text()); lines = L["lines"]; dur = L["duration"]
    bad = [l["i"] for a, l in zip(lines, lines[1:]) if l["start"] < a["end"] - 1e-3]
    check("timing.lines_no_overlap", not bad, f"{len(lines)} lines" + (f", overlaps at {bad}" if bad else ""))
    W = json.loads((proj / "data" / "words.json").read_text())
    words = W["words"] if isinstance(W, dict) else W
    ts = [w.get("s", w.get("start", 0)) for w in words]
    ok = all(b >= a - 1e-3 for a, b in zip(ts, ts[1:])) and (not ts or ts[-1] < dur)
    check("timing.words_monotonic", ok, f"{len(words)} words within {dur:.2f}s")
    mix = proj / "data" / "mix.wav"
    if mix.exists():
        with wave.open(str(mix)) as f: md = f.getnframes() / f.getframerate()
        check("timing.mix_length", abs(md - dur) < 0.5, f"mix {md:.2f}s vs film {dur:.2f}s")


def camera(proj, step=0.25):
    dur = json.loads((proj / "data" / "lines.json").read_text())["duration"]
    times = [round(i * step, 3) for i in range(int(dur / step))]
    with tempfile.TemporaryDirectory() as td:
        out = pathlib.Path(td) / "qa.json"
        subprocess.run(["node", "render_world.mjs", "--html", "film.html", "--outDir", td, "--width", "720", "--height", "1280",
                        "--fps", "30", "--duration", f"{dur:.3f}", "--qa", str(out), "--times", ",".join(map(str, times))],
                       cwd=proj, check=True, stdout=subprocess.DEVNULL)
        recs = json.loads(out.read_text())
    low = [r for r in recs if r.get("clear", 9) < 0.25]
    inside = [r for r in recs if r["inside"]]
    check("camera.above_terrain", not low, f"min clearance {min(r.get('clear', 9) for r in recs):.2f} m over {len(recs)} samples"
          + (f"; low at {[r['t'] for r in low][:8]}" if low else ""))
    check("camera.outside_solids", not inside, f"{len(recs)} samples"
          + (f"; inside at {[(r['t'], r['inside'][:2]) for r in inside][:8]}" if inside else ""))


def ffprobe(path, *args):
    return subprocess.run(["ffprobe", "-v", "error", *args, str(path)], capture_output=True, text=True).stdout.strip()


def render(proj):
    mp4 = proj / "renders" / f"{proj.name}.mp4"
    if not mp4.exists():
        print(f"SKIP  render                       {mp4.name} not rendered yet"); return
    v = json.loads(ffprobe(mp4, "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,r_frame_rate", "-of", "json"))["streams"][0]
    a = ffprobe(mp4, "-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0")
    check("render.format", (v["codec_name"], v["width"], v["height"], v["r_frame_rate"], a) == ("h264", 720, 1280, "30/1", "aac"),
          f"{v['codec_name']} {v['width']}x{v['height']} @{v['r_frame_rate']} + {a}")
    dur = json.loads((proj / "data" / "lines.json").read_text())["duration"]
    md = float(ffprobe(mp4, "-show_entries", "format=duration", "-of", "csv=p=0"))
    check("render.duration", abs(md - dur) < 0.5, f"{md:.2f}s vs {dur:.2f}s")
    r = subprocess.run(["ffmpeg", "-nostats", "-i", str(mp4), "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    I = [l for l in r.splitlines() if l.strip().startswith("I:")]
    lufs = float(I[-1].split()[1]) if I else 0.0
    check("render.loudness", abs(lufs + 14.2) <= 1.0, f"{lufs:.1f} LUFS (target -14.2 +/- 1)")


def main():
    proj = pathlib.Path(sys.argv[1]).resolve()
    props(proj)
    if (proj / "data" / "physics.json").exists(): physics(proj)
    else: print("SKIP  physics                  (no mechanics in this story)")
    timing(proj)
    if "--no-browser" not in sys.argv: camera(proj)
    render(proj)
    n = len(results); f = n - sum(results)
    print(f"\n{n - f}/{n} checks passed" + (f", {f} FAILED" if f else ""))
    sys.exit(1 if f else 0)


if __name__ == "__main__":
    main()
