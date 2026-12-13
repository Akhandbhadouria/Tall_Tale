#!/usr/bin/env python3
"""Run the build stages of a Toon Film project (tools/new_toon_film.py). The voice, the mix, the mux and the compact
step are Tall Tale's own (tools/render_tall_tale.py); only the picture is new (Remotion + three.js, src/films/main).

Stages:
  script  - Compile SCENES.txt to the directed camera/scene plan and script.json speech lines
  audio   - Build the narration (+ Hindi if script.json has lines_hi): tools/build_dual_audio.py, as Tall Tale
  words   - data/words.json + lines.json -> src/films/<film>/words.json + timing.json (the film's clock), and
            sfx.json (effects on words) -> data/cues.json for the mixer
  check   - TypeScript check (npx tsc --noEmit): every W word the film cuts on must be in words.json
  sheet   - Contact sheet of stills every --step s -> review/<slug>_sheet.jpg (read it before the full render)
  mix     - data/mix.wav (+ data/mix_hi.wav) at -14.2 LUFS, as Tall Tale (script.json "music": bed|tension|bounce|none|file)
  render  - Full render (motion blur, 1080x1920) -> renders/video_only.mp4, then mux -> renders/<slug>.mp4 (or _dual)
            and the channel's subscribe outro appended (tools/build_outro.py; --no-outro or script.json "outro": false)
  mux     - Mux an existing renders/video_only.mp4 with the mixes (+ the outro, as render)
  measure - reverse-video measure of the final MP4 vs the reference channel (review/measure_NN/compare.md)
  compact - As Tall Tale: keep the MP4 + 192k .m4a mixes, drop WAV/cache intermediates (only with the user's OK)
  all     - audio -> words -> check -> mix -> sheet -> render

Usage:
  .venv/bin/python tools/render_toon_film.py projects/<slug> --stage all
"""
import argparse
import json
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import scene_directions as directions
import render_tall_tale as tt  # noqa: E402  (same audio, mix, mux, compact)

RV = pathlib.Path.home() / ".claude" / "skills" / "reverse-video"
REF_WORK = ROOT / "projects" / "shadow-thief" / "teardown" / "work"  # the reference channel's measured videos (local)
REF_IDS = ("PL-Yro2meY4", "Mz72MuPgnGY", "VS1Z_Q-Klt8")
FPS = 30


def film_dir(proj: pathlib.Path, film: str) -> pathlib.Path:
    d = proj / "src" / "films" / film
    if not d.is_dir():
        raise SystemExit(f"No film folder {d}")
    return d


def do_words(proj: pathlib.Path, film: str):
    data = proj / "data"
    words = json.loads((data / "words.json").read_text(encoding="utf-8"))
    lines = json.loads((data / "lines.json").read_text(encoding="utf-8"))
    out = []
    for w in words:
        m = re.match(r"^(.*?)([^\w']*)$", w["w"])  # trailing punctuation goes to p (the film cuts on bare words)
        out.append({"w": m.group(1) or w["w"], "s": w["s"], "e": w["e"], "p": m.group(2), "line": w.get("line", 0)})
    fd = film_dir(proj, film)
    (fd / "words.json").write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    duration = float(lines["duration"])
    (fd / "timing.json").write_text(json.dumps({"duration": duration}) + "\n", encoding="utf-8")

    plan = fd / "directions.json"
    if plan.exists():
        (fd/"dialogueTimes.json").write_text(json.dumps(lines["lines"]))
    cues = json.loads(plan.read_text())["cues"] if plan.exists() else []
    sfx_path = proj / "sfx.json"
    for c in json.loads(sfx_path.read_text(encoding="utf-8")) if sfx_path.exists() else []:
        hits = [x for x in out if x["w"].lower() == c["word"].lower()]
        n = c.get("n", 0)
        if n >= len(hits):
            print(f"  [WARN] sfx word {c['word']!r} #{n} not in the narration: skipped")
            continue
        cue = {"t": round(hits[n]["s"] + c.get("offset", 0.0), 3), "type": c["type"]}
        for k in ("gain", "dur"):
            if k in c:
                cue[k] = c[k]
        cues.append(cue)
    (data / "cues.json").write_text(json.dumps({"duration": duration, "cues": cues}, indent=1) + "\n", encoding="utf-8")
    print(f"WORDS: {len(out)} words, {duration:.2f} s, {len(lines['lines'])} lines -> {fd.relative_to(proj)}; {len(cues)} cues")


def do_check(proj: pathlib.Path):
    tt.run(["npx", "tsc", "--noEmit"], proj)
    print("CHECK OK")


def do_sheet(proj: pathlib.Path, comp: str, step: float, cols: int):
    timing = json.loads((film_dir(proj, comp.lower()) / "timing.json").read_text())
    dur = timing.get("duration") or 30
    frames = [int(round(t * FPS)) for t in [x * step + step / 2 for x in range(int(dur // step))]]
    if not frames:
        frames = [max(0,round(dur*FPS/2)-1)]
    stills = proj / "out" / "stills"
    tt.run(["node", "scripts/stills.mjs", *map(str, frames), "--id", comp, "--out", str(stills)], proj)
    rows = (len(frames) + cols - 1) // cols
    out = proj / "review" / f"{proj.name}_sheet.jpg"
    ins = []
    for f in frames:
        ins += ["-i", str(stills / f"f{f:04d}.png")]
    filt = "".join(f"[{i}]scale=216:384[s{i}];" for i in range(len(frames)))
    filt += "".join(f"[s{i}]" for i in range(len(frames))) + f"xstack=inputs={len(frames)}:layout=" + "|".join(
        f"{(i % cols) * 216}_{(i // cols) * 384}" for i in range(len(frames))) + ":fill=black"
    if len(frames) == 1:
        filt = "[0]scale=216:384"
    tt.run(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", filt, "-frames:v", "1", str(out)], proj)
    print(f"SHEET: {out} ({len(frames)} frames every {step} s, {rows} rows)")


def do_render(proj: pathlib.Path, comp: str, crf: int):
    tt.run(["node", "scripts/render.mjs", "--id", comp, "--name", "final", "--film", comp.lower()], proj)
    (proj / "renders").mkdir(exist_ok=True)
    shutil.copy2(proj / "out" / comp.lower() / "final.mp4", proj / "renders" / "video_only.mp4")
    tt.do_mux(proj, crf)


def append_outro(proj: pathlib.Path, crf: int):
    """Put the channel's subscribe outro (Kid 1 and the chief, tools/build_outro.py) after the story, in the same MP4.
    Built once and cached; a project opts out with script.json "outro": false."""
    try:
        if json.loads((proj / "script.json").read_text(encoding="utf-8")).get("outro", True) is False:
            print("OUTRO: off for this project (script.json \"outro\": false)")
            return
    except FileNotFoundError:
        pass
    final = tt.final_mp4(proj)
    streams = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(final)],
                             capture_output=True, text=True, check=True).stdout.split()
    if len(streams) != 1:
        print(f"OUTRO: skipped ({len(streams)} audio tracks: the outro is English only)")
        return
    tt.run([sys.executable, ROOT / "tools" / "build_outro.py"], ROOT)  # a no-op when the cached outro is current
    outro = ROOT / ".agents/skills/faceless-shorts/styles/toon-film/kit/out/outro/outro_final.mp4"
    tmp = final.with_name(final.stem + ".with_outro.mp4")
    norm = "fps=30,scale=1080:1920,setsar=1,format=yuv420p"
    aud = "aresample=48000,aformat=channel_layouts=stereo"
    tt.run(["ffmpeg", "-y", "-v", "error", "-i", final, "-i", outro, "-filter_complex",
            f"[0:v]{norm}[v0];[1:v]{norm}[v1];[0:a]{aud}[a0];[1:a]{aud}[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]",
            "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-metadata:s:a:0", "language=eng", "-metadata:s:a:0", "title=English",
            "-movflags", "+faststart", tmp], proj)
    tmp.replace(final)
    d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(final)], capture_output=True, text=True).stdout)
    print(f"OUTRO: appended -> {final} ({d:.2f} s)")


def do_measure(proj: pathlib.Path):
    py = RV / ".venv" / "bin" / "python"
    if not py.exists():
        raise SystemExit(f"reverse-video is not set up at {RV}")
    final = tt.final_mp4(proj)
    # a new folder every time: a reused work folder can hand back the last render's numbers (nothing is deleted)
    n = 1
    while (proj / "review" / f"measure_{n:02d}").exists():
        n += 1
    work = proj / "review" / f"measure_{n:02d}"
    tt.run([py, "-I", RV / "scripts" / "fetch.py", final, work], proj)
    tt.run([py, "-I", RV / "scripts" / "measure.py", work], proj)
    refs = [REF_WORK / i for i in REF_IDS if (REF_WORK / i / "measures.json").exists()]
    tt.run([py, "-I", RV / "scripts" / "compare.py", *refs, work, "--out", work / "compare.md"], proj)
    print(f"MEASURED: {work / 'compare.md'} ({len(refs)} reference videos)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("--stage", default="all", choices=["script", "audio", "words", "check", "sheet", "mix", "render", "mux", "measure", "compact", "all"])
    ap.add_argument("--comp", default="Main", help="Composition id (src/films/<id lower case>)")
    ap.add_argument("--crf", type=int, default=22)
    ap.add_argument("--step", type=float, default=3.4, help="Contact sheet frame interval (seconds)")
    ap.add_argument("--cols", type=int, default=5)
    ap.add_argument("--compact", action="store_true", help="After render: keep the MP4 + .m4a mixes, drop intermediates")
    ap.add_argument("--no-outro", action="store_true", help="Don't append the subscribe outro after render/mux")
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    if not proj.is_dir():
        raise SystemExit(f"Project folder not found: {proj}")
    st = a.stage
    directed = (proj / "SCENES.txt").is_file()
    if st == "script" and not directed:
        raise SystemExit("Create SCENES.txt from SCENES.example.txt before compiling.")
    if directed and st in ("script","audio","all"):
        if not (proj / "src/films/main/directed.ts").exists():
            directions.install_template(proj)
        directions.compile_project(proj)
    if st in ("audio", "all"):
        if directed and not json.loads((proj/"script.json").read_text())["lines"]:
            import numpy as np
            import soundfile as sf
            duration=json.loads((proj/"src/films/main/directions.json").read_text())["duration"]
            sf.write(proj/"data/narration.wav",np.zeros((round(48000*duration),2),dtype="float32"),48000)
            (proj/"data/lines.json").write_text(json.dumps({"duration":duration,"lines":[]}))
            (proj/"data/words.json").write_text("[]")
        else:
            tt.do_audio(proj)
            if directed:
                directions.align_audio(proj)
    if st in ("words", "all"):
        do_words(proj, a.comp.lower())
    if st in ("check", "all"):
        do_check(proj)
    if st in ("mix", "all"):
        tt.do_mix(proj)
    if st in ("sheet", "all"):
        do_sheet(proj, a.comp, a.step, a.cols)
    if st in ("render", "all"):
        do_render(proj, a.comp, a.crf)
    if st == "mux":
        tt.do_mux(proj, a.crf)
    if st in ("render", "mux", "all") and not a.no_outro:
        append_outro(proj, a.crf)
    if st == "measure":
        do_measure(proj)
    if st == "compact" or (a.compact and st in ("render", "mux", "all")):
        tt.do_compact(proj)


if __name__ == "__main__":
    main()
