#!/usr/bin/env python3
"""Generate Kokoro-82M English + time-synced Hindi narration and mixed soundtracks.

Usage:
  .venv/bin/python3 tools/kokoro_dub.py --project projects/my-topic
"""
import argparse
import json
import pathlib
import subprocess
import sys

import numpy as np
import soundfile as sf
from kokoro import KPipeline

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILL_SCRIPTS = ROOT / ".agents" / "skills" / "cinematic-film" / "scripts"
SR_KOKORO = 24000
SR_OUT = 48000


def dur(p: pathlib.Path) -> float:
    return float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
        capture_output=True, text=True, check=True,
    ).stdout.strip())


def synth_lines(pipe: KPipeline, lines: list[dict], voice: str, speed: float, out_dir: pathlib.Path):
    out_dir.mkdir(parents=True, exist_ok=True)
    trim = ("silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,areverse,"
            "silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,areverse")
    for item in lines:
        lid = item["id"]
        text = item["spoken"].strip()
        chunks = [np.asarray(a, dtype=np.float32) for _, _, a in pipe(text, voice=voice, speed=speed) if a is not None and len(a) > 0]
        if not chunks:
            raise RuntimeError(f"Empty Kokoro output for line {lid}: {text!r}")
        raw = out_dir / f"raw{lid:02d}.wav"
        clean = out_dir / f"seg{lid:02d}.wav"
        sf.write(str(raw), np.concatenate(chunks), SR_KOKORO)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", trim,
                        "-ar", str(SR_OUT), "-ac", "1", str(clean)], check=True)
        print(f"  line {lid:02d} ({voice}): {clean.name}", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--project", required=True)
    ap.add_argument("--en-lang", default="a")
    ap.add_argument("--en-voice", default="am_michael")
    ap.add_argument("--en-speed", type=float, default=0.96)
    ap.add_argument("--hi-voice", default="hm_omega")
    ap.add_argument("--hi-speed", type=float, default=1.02)
    ap.add_argument("--skip-synth", action="store_true", help="reuse existing kokoro_en/kokoro_hi clips")
    a = ap.parse_args()

    proj = pathlib.Path(a.project).resolve()
    script_en = json.loads((proj / "script.json").read_text())
    script_hi_path = proj / "script_hi.json"
    has_hi = script_hi_path.exists()
    adir = proj / "audio"
    en_dir = adir / "kokoro_en"
    hi_dir = adir / "kokoro_hi"

    if not a.skip_synth:
        print(f"Synthesizing English ({a.en_voice})...")
        pipe_en = KPipeline(lang_code=a.en_lang, repo_id="hexgrad/Kokoro-82M")
        en_lines = [l for t in script_en["takes"] for l in t["lines"]]
        synth_lines(pipe_en, en_lines, a.en_voice, a.en_speed, en_dir)

        if has_hi:
            print(f"Synthesizing Hindi (Gemini TTS -> Kokoro fallback {a.hi_voice})...")
            script_hi = json.loads(script_hi_path.read_text())
            hi_lines = [l for t in script_hi["takes"] for l in t["lines"]]
            import importlib.util
            bda_path = ROOT / ".agents/skills/faceless-shorts/styles/tall-tale/example/tools/build_dual_audio.py"
            spec = importlib.util.spec_from_file_location("bda", bda_path)
            bda = importlib.util.module_from_spec(spec); spec.loader.exec_module(bda)
            g_key = bda.load_gemini_key(proj)
            use_g = bool(g_key)
            pipe_hi = None
            hi_dir.mkdir(parents=True, exist_ok=True)
            for item in hi_lines:
                lid, txt = item["id"], item["spoken"].strip()
                raw, clean = hi_dir / f"raw{lid:02d}.wav", hi_dir / f"seg{lid:02d}.wav"
                did_g = False
                if use_g:
                    did_g, q_hit = bda.synth_gemini_hi(txt, g_key, bda.GEMINI_VOICE_MAP.get(a.hi_voice, "Charon"), item.get("emotion", "neutral"), item.get("delivery", ""), raw, clean)
                    if q_hit:
                        use_g = False
                if not did_g:
                    if pipe_hi is None:
                        pipe_hi = KPipeline(lang_code="h", repo_id="hexgrad/Kokoro-82M")
                    synth_lines(pipe_hi, [item], a.hi_voice, a.hi_speed, hi_dir)

    # Assemble English timeline + stereo AAC narration
    flat_en = [(t["take"], l, i == len(t["lines"]) - 1)
               for t in script_en["takes"] for i, l in enumerate(t["lines"])]
    lead, tail = 0.9, 3.0
    timeline, cursor = [], lead
    en_chunks = [np.zeros(int(round(lead * SR_OUT)), dtype=np.float32)]
    for idx, (take, l, end_of_take) in enumerate(flat_en):
        lid = l["id"]
        data, sr = sf.read(str(en_dir / f"seg{lid:02d}.wav"), dtype="float32")
        assert sr == SR_OUT
        d = len(data) / SR_OUT
        gap = l.get("gap_after", 1.0 if end_of_take else 0.45)
        timeline.append({
            "id": lid, "scene": take, "caption": l["text"], "vo": l["spoken"],
            "start": round(cursor, 3), "end": round(cursor + d, 3), "duration": round(d, 3),
        })
        en_chunks.append(data)
        cursor += d
        if idx < len(flat_en) - 1:
            en_chunks.append(np.zeros(int(round(gap * SR_OUT)), dtype=np.float32))
            cursor += gap
    en_chunks.append(np.zeros(int(round(tail * SR_OUT)), dtype=np.float32))
    total = round(cursor + tail, 3)

    en_raw = adir / "kokoro_en_raw.wav"
    sf.write(str(en_raw), np.concatenate(en_chunks), SR_OUT)
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-i", str(en_raw),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
        "-ac", "2", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
        str(adir / "narration.m4a"),
    ], check=True)
    (adir / "timing.json").write_text(json.dumps({
        "total_duration": total, "lead_in": lead, "tail_out": tail, "tempo": 1.0, "segments": timeline,
    }, indent=2))
    print(f"English narration: {total:.2f}s -> {adir / 'narration.m4a'}")

    if has_hi:
        hi_buf = np.zeros(int(round(total * SR_OUT)), dtype=np.float32)
        hi_fit = adir / "kokoro_hi_fit"
        hi_fit.mkdir(exist_ok=True)
        for idx, seg in enumerate(timeline):
            lid = seg["id"]
            src = hi_dir / f"seg{lid:02d}.wav"
            next_start = timeline[idx + 1]["start"] if idx + 1 < len(timeline) else (total - 1.5)
            max_slot = max(0.5, next_start - seg["start"] - 0.18)
            d_hi = dur(src)
            use = src
            if d_hi > max_slot:
                factor = min(1.35, d_hi / max_slot)
                use = hi_fit / f"seg{lid:02d}.wav"
                subprocess.run([
                    "ffmpeg", "-y", "-v", "error", "-i", str(src),
                    "-af", f"atempo={factor:.5f}", "-ar", str(SR_OUT), "-ac", "1", str(use),
                ], check=True)
            data, _ = sf.read(str(use), dtype="float32")
            s0 = int(round(seg["start"] * SR_OUT))
            s1 = min(len(hi_buf), s0 + len(data))
            hi_buf[s0:s1] += data[: s1 - s0]

        hi_raw = adir / "kokoro_hi_raw.wav"
        sf.write(str(hi_raw), hi_buf, SR_OUT)
        subprocess.run([
            "ffmpeg", "-y", "-v", "error", "-i", str(hi_raw),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
            "-ac", "2", "-ar", "48000", "-c:a", "aac", "-b:a", "192k",
            str(adir / "narration_hi.m4a"),
        ], check=True)
        print(f"Hindi narration:   {dur(adir / 'narration_hi.m4a'):.2f}s -> {adir / 'narration_hi.m4a'}")

    # Update beats.md
    subprocess.run([sys.executable, str(SKILL_SCRIPTS / "make_beats.py"), "--project", str(proj)], check=True)
    # Build cues + SFX + mixes if scene.py exists
    if (proj / "scene.py").exists():
        subprocess.run([sys.executable, str(SKILL_SCRIPTS / "render.py"), "--project", str(proj), "--cues"], check=True)
        subprocess.run([sys.executable, str(SKILL_SCRIPTS / "build_sfx.py"), "--project", str(proj)], check=True)
        subprocess.run([sys.executable, str(SKILL_SCRIPTS / "mix_soundtrack.py"), "--project", str(proj),
                        "--voice", "audio/narration.m4a", "--out", "audio/mix.m4a"], check=True)
        if has_hi:
            subprocess.run([sys.executable, str(SKILL_SCRIPTS / "mix_soundtrack.py"), "--project", str(proj),
                            "--voice", "audio/narration_hi.m4a", "--out", "audio/mix_hi.m4a"], check=True)


if __name__ == "__main__":
    main()
