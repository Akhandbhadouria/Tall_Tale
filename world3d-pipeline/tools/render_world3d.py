#!/usr/bin/env python3
"""World3D pipeline driver: a genuine code-built 3D film (three.js world + Sculta props + BoneDry
physics + Jolteon lookdev), 720x1280 @ 30 fps, narrator audio from the existing Tall Tale tools.

Stages (run in order with --stage all, or one at a time):
  refs     Measure references/*.png (palette, horizon, light side, key) -> references/analysis.json
  props    Build every kit/props/*.sculta (+ project props/*.sculta) with Sculta --strict -> assets/props/*.glb
  physics  Simulate mechanics.json with BoneDry simulate_2d -> data/physics.json (+ physics QA)
  audio    Kokoro narrator + Whisper word timings (project tools/build_dual_audio.py)
  words    data/words.json + sfx.json -> data/cues.json
  mix      data/mix.wav at -14.2 LUFS (music bed + SFX)
  sync     Copy the shared engine (kit/engine, film.html, render_world.mjs) into the project
  probe    Render specific times: --times 3.0,12.5 -> review/probe/
  shots    The shot list -> review/shots.json: per shot position, target, move, angle, lens, duration, easing
  sheet    Contact sheet every --step seconds -> review/<slug>_sheet.jpg
  lookdev  Export the world at --times to GLB and path-trace it with Jolteon (if built) -> review/lookdev/
  render   All frames (parallel GPU Chrome workers) -> renders/video_only.mp4 -> mux -> renders/<slug>.mp4
  mux      Mux renders/video_only.mp4 with data/mix.wav
  thumb    Bespoke thumbnail: hero-camera 1080x1920 render (story.json "thumbnail") + headline -> renders/thumb_<slug>.jpg
  qa       Regression checks (tests/regress.py): props, physics, timing, camera clearance, render format/loudness

Usage:
  .venv/bin/python world3d-pipeline/tools/render_world3d.py projects/<slug> --stage sheet --step 1.5
"""
import argparse, json, math, pathlib, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
PIPE = ROOT / "world3d-pipeline"
KIT = PIPE / "kit"
SCULTA = PIPE / "vendor" / "sculta" / "bin" / "sculta.mjs"
PY = ROOT / ".venv" / "bin" / "python"


def run(cmd, cwd):
    print("+", " ".join(str(c) for c in cmd), flush=True)
    subprocess.run([str(c) for c in cmd], cwd=str(cwd), check=True)


def duration(proj):
    return float(json.loads((proj / "data" / "lines.json").read_text())["duration"])


def do_props(proj):
    out = proj / "assets" / "props"; out.mkdir(parents=True, exist_ok=True)
    srcs = sorted((KIT / "props").glob("*.sculta")) + sorted((proj / "props").glob("*.sculta"))
    for s in srcs:
        run(["node", SCULTA, "eval", "--strict", "--scene", "--out", out / f"{s.stem}.glb", "--render", proj / "review" / f"prop_{s.stem}.png", s], proj)
    print(f"PROPS: {len(srcs)} Sculta assets (strict watertight) -> {out}")


def do_sync(proj):
    shutil.copytree(KIT / "engine", proj / "engine", dirs_exist_ok=True)
    for f in ("film.html", "render_world.mjs"):
        shutil.copy2(KIT / f, proj / f)
    print("SYNC: engine + film.html + render_world.mjs")


def render_frames(proj, out_dir, frames, w, h, fps, dur, extra=()):
    out_dir.mkdir(parents=True, exist_ok=True)
    for f in frames:
        run(["node", "render_world.mjs", "--html", "film.html", "--outDir", out_dir, "--width", w, "--height", h,
             "--fps", fps, "--duration", f"{dur:.3f}", "--from", f, "--to", f, *extra], proj)


def do_probe(proj, times, a):
    d = duration(proj); frames = [int(round(float(t) * a.fps)) for t in times.split(",")]
    out = proj / "review" / "probe"
    # one Chrome session for all requested frames: render_world.mjs supports --list
    run(["node", "render_world.mjs", "--html", "film.html", "--outDir", out, "--width", a.width, "--height", a.height,
         "--fps", a.fps, "--duration", f"{d:.3f}", "--list", ",".join(map(str, frames))], proj)
    print("PROBE:", ", ".join(str(out / f"f_{f:05d}.jpg") for f in frames))


def do_shots(proj, a):
    out = proj / "review" / "shots.json"; out.parent.mkdir(exist_ok=True)
    run(["node", "render_world.mjs", "--html", "film.html", "--outDir", proj / "review" / "probe", "--width", a.width, "--height", a.height,
         "--fps", a.fps, "--duration", f"{duration(proj):.3f}", "--shots", out], proj)
    shots = json.loads(out.read_text())
    print(f"{'t0':>6} {'dur':>5}  {'type':<10} {'move':<11} {'angle':<5} {'lens':>5} {'ease':<8} {'in':<5} subject")
    for s in shots:
        parts = " -> ".join(f"{p['type']}" for p in s.get("parts") or [])
        print(f"{s['t0']:6.2f} {s['dur']:5.2f}  {s['type']:<10} {s.get('move') or '-':<11} {s.get('angle') or '-':<5} {s['mid']['lens_mm']:>4}mm {s.get('ease') or '-':<8} {s['in']:<5} {s.get('subject') or ''}" + (f"  [{parts}]" if parts else ""))
    film = [s for s in shots if s["type"] != "blueprint"]
    moves = sum(len(s.get("parts") or [1]) for s in film)
    print(f"SHOTS: {len(shots)} shots = {max(0, len(shots) - 1)} cuts, {moves} framings joined by camera moves; "
          f"longest take {max((s['dur'] for s in film), default=0):.2f}s, whips {sum(1 for s in film if s['in'] == 'whip') + sum(1 for s in film for p in s.get('parts') or [] if p.get('glide') == 'whip')} -> {out}")


def do_sheet(proj, a):
    from PIL import Image, ImageDraw
    d = duration(proj); step = max(1, int(round(a.step * a.fps))); total = int(round(d * a.fps))
    tmp = proj / "review" / "_sheet_frames"
    shutil.rmtree(tmp, ignore_errors=True)
    run(["node", "render_world.mjs", "--html", "film.html", "--outDir", tmp, "--width", a.width, "--height", a.height,
         "--fps", a.fps, "--duration", f"{d:.3f}", "--from", 0, "--to", total - 1, "--step", step, "--quality", 88], proj)
    files = sorted(tmp.glob("f_*.jpg")); cols = a.cols; tw, th = 270, 480
    rows = math.ceil(len(files) / cols)
    canvas = Image.new("RGB", (cols * tw, rows * th), (15, 15, 18)); dr = ImageDraw.Draw(canvas)
    for i, f in enumerate(files):
        sec = int(f.stem.split("_")[1]) / a.fps
        r, c = divmod(i, cols); canvas.paste(Image.open(f).convert("RGB").resize((tw, th), Image.LANCZOS), (c * tw, r * th))
        dr.rectangle([c * tw + 4, r * th + 4, c * tw + 70, r * th + 24], fill=(0, 0, 0)); dr.text((c * tw + 9, r * th + 8), f"{sec:05.1f}s", fill=(255, 225, 90))
    out = proj / "review" / f"{proj.name}_sheet.jpg"; canvas.save(out, quality=88)
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"SHEET: {out} ({len(files)} frames)")


def do_render(proj, a):
    d = duration(proj); total = int(round(d * a.fps)); frames = proj / "frames"
    shutil.rmtree(frames, ignore_errors=True); frames.mkdir(parents=True)
    (proj / "renders").mkdir(exist_ok=True)
    W = max(1, min(a.workers, 4)); chunk = math.ceil(total / W); procs = []
    for w in range(W):
        f0, f1 = w * chunk, min(total - 1, (w + 1) * chunk - 1)
        if f0 > f1: break
        cmd = ["node", "render_world.mjs", "--html", "film.html", "--outDir", str(frames), "--width", str(a.width), "--height", str(a.height),
               "--fps", str(a.fps), "--duration", f"{d:.3f}", "--from", str(f0), "--to", str(f1), "--quality", "93"]
        print(f"worker {w}: frames {f0}..{f1}"); procs.append(subprocess.Popen(cmd, cwd=proj))
    for i, p in enumerate(procs):
        if p.wait() != 0: raise SystemExit(f"render worker {i} failed")
    vo = proj / "renders" / "video_only.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-framerate", a.fps, "-i", frames / "f_%05d.jpg", "-c:v", "libx264", "-preset", "slow", "-crf", a.crf,
         "-pix_fmt", "yuv420p", "-movflags", "+faststart", vo], proj)
    do_mux(proj)
    shutil.rmtree(frames, ignore_errors=True)       # frames are regenerable; keep disk free


def do_preview(proj, a):
    """Iteration preview: the first --seconds at --width x --height, muxed with the mix, plus a contact sheet
    (one frame a second, the reference's frames in a second row when --ref is a video). Kept per --label (v1, v2...)."""
    from PIL import Image, ImageDraw
    d = duration(proj); total = min(int(round(d * a.fps)), int(round(a.seconds * a.fps)))
    out = proj / "review" / "preview" / a.label; frames = out / "frames"
    shutil.rmtree(frames, ignore_errors=True); frames.mkdir(parents=True)
    W = max(1, min(a.workers, 4)); chunk = math.ceil(total / W); procs = []
    for w in range(W):
        f0, f1 = w * chunk, min(total - 1, (w + 1) * chunk - 1)
        if f0 > f1: break
        cmd = ["node", "render_world.mjs", "--html", "film.html", "--outDir", str(frames), "--width", str(a.width), "--height", str(a.height),
               "--fps", str(a.fps), "--duration", f"{d:.3f}", "--from", str(f0), "--to", str(f1), "--quality", "92", "--query", f"w={a.width}&h={a.height}&ss=2"]
        procs.append(subprocess.Popen(cmd, cwd=proj, stdout=subprocess.DEVNULL))
    for i, p in enumerate(procs):
        if p.wait() != 0: raise SystemExit(f"preview worker {i} failed")
    mp4 = out / f"{proj.name}_{a.label}.mp4"; mix = proj / "data" / "mix.wav"
    cmd = ["ffmpeg", "-y", "-v", "error", "-framerate", a.fps, "-i", frames / "f_%05d.jpg"]
    if mix.exists(): cmd += ["-i", mix, "-c:a", "aac", "-b:a", "160k", "-shortest"]
    run(cmd + ["-c:v", "libx264", "-preset", "medium", "-crf", 18, "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4], proj)
    secs = [s for s in range(int(a.seconds)) if (frames / f"f_{int(s * a.fps + a.fps // 2):05d}.jpg").exists()]
    tw, th = 216, 384; rows = [[Image.open(frames / f"f_{int(s * a.fps + a.fps // 2):05d}.jpg").convert("RGB") for s in secs]]
    labels = [a.label]
    if a.ref and pathlib.Path(a.ref).exists():
        tmp = out / "_ref"; shutil.rmtree(tmp, ignore_errors=True); tmp.mkdir()
        run(["ffmpeg", "-y", "-v", "error", "-ss", a.ref_from, "-i", a.ref, "-t", len(secs), "-vf", "fps=1", tmp / "r_%03d.jpg"], proj)
        rows.append([Image.open(f).convert("RGB") for f in sorted(tmp.glob("r_*.jpg"))][:len(secs)]); labels.append("reference")
    sheet = Image.new("RGB", (tw * max(len(r) for r in rows), th * len(rows)), (16, 16, 16)); dr = ImageDraw.Draw(sheet)
    for ri, row in enumerate(rows):
        for ci, im in enumerate(row):
            sheet.paste(im.resize((tw, th), Image.LANCZOS), (ci * tw, ri * th))
            dr.rectangle([ci * tw + 3, ri * th + 3, ci * tw + 96, ri * th + 21], fill=(0, 0, 0)); dr.text((ci * tw + 7, ri * th + 6), f"{labels[ri]} {ci + 0.5:.1f}s", fill=(255, 225, 90))
    sp = out / f"{proj.name}_{a.label}_sheet.jpg"; sheet.save(sp, quality=90)
    if not a.keep_frames: shutil.rmtree(frames, ignore_errors=True)
    print(f"PREVIEW: {mp4}\nSHEET: {sp}")


def do_check(proj, a):
    """Cartoon-shorts-kit checkers over the first --seconds (camera, contacts, collisions the lens sees) and, when the
    --label preview exists, the kit's flaw_scan (flicker and one-frame pops) with the caption band masked out."""
    d = duration(proj); out = proj / "review" / "check" / a.label; out.mkdir(parents=True, exist_ok=True)
    dump = out / "dump.json"; t1 = min(d, a.seconds)
    run(["node", "render_world.mjs", "--html", "film.html", "--outDir", out, "--width", a.width, "--height", a.height, "--fps", a.fps,
         "--duration", f"{d:.3f}", "--dump", dump, "--dump-range", f"0,{t1:.3f}"], proj)
    rc = subprocess.run(["node", PIPE / "tools" / "csk_check.mjs", dump, out, "--width", str(a.width), "--height", str(a.height)], cwd=proj).returncode
    mp4 = proj / "review" / "preview" / a.label / f"{proj.name}_{a.label}.mp4"
    if mp4.exists():
        cuts = json.loads((out / "csk_summary.json").read_text())["cuts"]
        ck = proj / "checks.json"; ck = json.loads(ck.read_text()) if ck.exists() else {}   # planned flashes, each with a why
        fps = float(a.fps); planned = [[round(p["t"][0] * fps), round(p["t"][1] * fps)] for p in ck.get("flaws_planned", [])]
        (out / "flaw_meta.json").write_text(json.dumps({"shots": [{"a": c} for c in cuts], "planned": planned}))
        masked = out / "masked.mp4"   # captions change on every word: grey out their band so they do not count as pops
        run(["ffmpeg", "-y", "-v", "error", "-i", mp4, "-vf", "drawbox=x=0:y=ih*0.74:w=iw:h=ih*0.2:color=0x808080:t=fill", "-an", "-c:v", "libx264", "-crf", "16", masked], proj)
        py = str(PY if PY.exists() else sys.executable)
        r = subprocess.run([py, ROOT / "vendor" / "cartoon-shorts-kit" / "checkers" / "flaw_scan.py", masked, out / "flaws", "--meta", out / "flaw_meta.json", "--sheets", "12", "--print", "12"],
                           cwd=proj, capture_output=True, text=True)
        txt = (r.stdout + r.stderr).strip(); (out / "flaw_report.txt").write_text(txt + "\n"); print("FLAW SCAN:\n" + "\n".join(txt.splitlines()[-14:]))
        rc = rc or r.returncode
    print(f"CHECK: {out} -> {'PASS' if rc == 0 else 'FAIL'}")


def do_mux(proj):
    vo = proj / "renders" / "video_only.mp4"; mix = proj / "data" / "mix.wav"
    out = proj / "renders" / f"{proj.name}.mp4"
    run(["ffmpeg", "-y", "-v", "error", "-i", vo, "-i", mix, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], proj)
    print(f"FINAL: {out}")


def resolve_time(proj, ref):
    """seconds | 'L3' | 'L3+0.4' | 'E3' -> seconds (from data/lines.json)"""
    if isinstance(ref, (int, float)): return float(ref)
    import re
    m = re.match(r"^([LE])(\d+)\s*([+-]\s*[\d.]+)?$", str(ref).strip())
    if not m:   # a spoken word, as in story.json: "knocked" / "knocked+0.3"
        wm = re.match(r"^(?:w:)?([^+-]+?)\s*([+-]\s*[\d.]+)?$", str(ref).strip())
        words = json.loads((proj / "data" / "words.json").read_text()); words = words if isinstance(words, list) else words["words"]
        key = re.sub(r"[^a-z0-9']", "", wm.group(1).lower()) if wm else ""
        hit = [w for w in words if re.sub(r"[^a-z0-9']", "", w["w"].lower()) == key] or [w for w in words if re.sub(r"[^a-z0-9']", "", w["w"].lower()).startswith(key)]
        if not hit: raise SystemExit(f"thumbnail.at: {ref!r} is not seconds, L<n>[+s], E<n>[+s] or a spoken word")
        return hit[0]["s"] + (float(wm.group(2).replace(" ", "")) if wm.group(2) else 0.0)
    L = json.loads((proj / "data" / "lines.json").read_text())["lines"][int(m.group(2))]
    return (L["start"] if m.group(1) == "L" else L["end"]) + (float(m.group(3).replace(" ", "")) if m.group(3) else 0.0)


def set_origin(proj, set_id):
    """World origin of a story.json set, by the same rule as engine/story.js (village first at 0,0; others 700 m apart)."""
    S = json.loads((proj / "story.json").read_text())
    specs = S.get("sets") or [{"id": "main", **(S.get("set") or {})}]
    slot, used0 = 1, False
    for i, sp in enumerate(specs):
        sid, pre = sp.get("id") or f"set{i}", sp.get("preset", "village")
        if sp.get("origin"): o = sp["origin"]
        elif pre == "village" and not used0: o = [0, 0]; used0 = True
        else: o = [slot * 700, 0]; slot += 1
        if sid == set_id: return o
    raise SystemExit(f"thumbnail.set: no set {set_id!r} in story.json")


def do_thumb(proj, a):
    """Bespoke thumbnail: a fresh 1080x1920 render of the posed 3D world from a hero camera (story.json "thumbnail":
    {at, cam:[x,y,z,lookX,lookY,lookZ,fov], headline:[line1, line2]}) + an Inter-Black headline. Never a video frame."""
    from PIL import Image, ImageDraw, ImageFont, ImageEnhance
    st = json.loads((proj / "story.json").read_text()).get("thumbnail") or {}
    t = resolve_time(proj, st.get("at", duration(proj) * 0.6)); fps = 30; f = int(round(t * fps))
    out = proj / "review" / "thumb_frames"; out.mkdir(parents=True, exist_ok=True)
    cam = list(st["cam"]) if st.get("cam") else None
    if cam and st.get("set"):   # cam given in a set's local coordinates: add that set's world origin
        ox, oz = set_origin(proj, st["set"]); cam[0] += ox; cam[2] += oz; cam[3] += ox; cam[5] += oz
    q = "w=1080&h=1920&nocap=1" + (("&cam=" + ",".join(str(v) for v in cam)) if cam else "")
    run(["node", "render_world.mjs", "--html", "film.html", "--outDir", out, "--width", 1080, "--height", 1920, "--fps", fps,
         "--duration", f"{duration(proj):.3f}", "--query", q, "--list", f, "--quality", 97], proj)
    im = Image.open(out / f"f_{f:05d}.jpg").convert("RGB")
    im = ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(1.1)).enhance(1.15)
    W, H = im.size
    grad = Image.new("L", (1, H)); grad.putdata([int(140 * max(0, 1 - y / (H * 0.40))) for y in range(H)])
    im = Image.composite(Image.new("RGB", (W, H), (10, 14, 28)), im, grad.resize((W, H)))
    d = ImageDraw.Draw(im); font = KIT / "engine" / "fonts" / "Inter-Black.ttf"
    if not font.exists(): font = KIT / "engine" / "fonts" / "NotoSans.ttf"
    hl = st.get("headline") or [json.loads((proj / "script.json").read_text())["title"].upper()]
    y = 150
    for i, line in enumerate(hl[:2]):
        size = 170 if i == 0 else 250
        fnt = ImageFont.truetype(str(font), size)
        while d.textlength(line, font=fnt) > W * 0.92 and size > 60: size -= 8; fnt = ImageFont.truetype(str(font), size)
        d.text(((W - d.textlength(line, font=fnt)) / 2, y), line, font=fnt, fill=(255, 255, 255) if i == 0 else (255, 206, 40),
               stroke_width=int(size * 0.09), stroke_fill=(0, 0, 0))
        y += int(size * 1.12)
    dst = proj / "renders" / f"thumb_{proj.name}.jpg"; dst.parent.mkdir(exist_ok=True)
    im.save(dst, quality=92); print(f"THUMB: {dst}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("--stage", default="sheet", choices=["refs", "props", "physics", "audio", "words", "mix", "sync", "probe", "shots", "sheet", "lookdev", "render", "mux", "thumb", "qa", "preview", "check", "all"])
    ap.add_argument("--times", default="1,5,10")
    ap.add_argument("--step", type=float, default=1.5)
    ap.add_argument("--cols", type=int, default=8)
    ap.add_argument("--width", type=int, default=720); ap.add_argument("--height", type=int, default=1280); ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--workers", type=int, default=2); ap.add_argument("--crf", type=int, default=17)
    ap.add_argument("--seconds", type=float, default=10); ap.add_argument("--label", default="v0")
    ap.add_argument("--ref", default=""); ap.add_argument("--ref-from", dest="ref_from", type=float, default=0.5)
    ap.add_argument("--keep-frames", dest="keep_frames", action="store_true")
    a = ap.parse_args()
    proj = pathlib.Path(a.project).resolve(); st = a.stage
    py = str(PY if PY.exists() else sys.executable)
    if st in ("refs", "all"): run([py, PIPE / "tools" / "analyze_refs.py", proj], proj)
    if st in ("props", "all"): do_props(proj)
    if st in ("physics", "all") and (proj / "mechanics.json").exists(): run([sys.executable, PIPE / "tools" / "mechanics.py", proj], proj)
    if st in ("audio", "all"): run([py, "tools/build_dual_audio.py", "."], proj)
    if st in ("words", "all"):
        sys.path.insert(0, str(ROOT / "tools")); import render_cinema25d as c25; c25.do_words(proj)
    if st in ("mix", "all"): run([py, "tools/mix.py", "."], proj)
    if st in ("sync", "all"): do_sync(proj)
    if st == "probe": do_probe(proj, a.times, a)
    if st in ("shots", "all"): do_shots(proj, a)
    if st in ("sheet", "all"): do_sheet(proj, a)
    if st == "lookdev": run(["node", PIPE / "tools" / "lookdev.mjs", proj, a.times], proj)
    if st in ("qa", "all"): run([py, PIPE / "tests" / "regress.py", proj], proj)
    if st in ("render", "all"): do_render(proj, a)
    if st == "mux": do_mux(proj)
    if st == "thumb": do_thumb(proj, a)
    if st == "preview": do_preview(proj, a)
    if st == "check": do_check(proj, a)


if __name__ == "__main__":
    main()
