#!/usr/bin/env python3
"""Generate Kokoro am_michael narration + faster-whisper word timestamps for Tall Tale 3D."""
import json
import pathlib
import re
import subprocess
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from kokoro import KPipeline

PROJ = pathlib.Path(__file__).resolve().parent
SR_K, SR_OUT = 24000, 48000
TRIM = ("silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,areverse,"
        "silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,areverse")


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", w.lower())


def dur(p: pathlib.Path) -> float:
    return float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
        capture_output=True, text=True, check=True,
    ).stdout.strip())


def main():
    script = json.loads((PROJ / "script.json").read_text())
    ddir = PROJ / "data"
    adir = PROJ / "audio" / "segs"
    pdir = PROJ / "audio" / "parts"
    ddir.mkdir(parents=True, exist_ok=True)
    adir.mkdir(parents=True, exist_ok=True)
    pdir.mkdir(parents=True, exist_ok=True)

    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    voice = script.get("voice", "am_michael")
    speed = float(script.get("speed", 1.05))
    gap_def = float(script.get("gap", 0.16))
    lead = float(script.get("lead", 0.3))
    outro = float(script.get("outro", 1.0))

    segs = []
    for idx, ln in enumerate(script["lines"]):
        txt = ln["text"].strip()
        chunks = [np.asarray(a, dtype=np.float32) for _, _, a in pipe(txt, voice=voice, speed=speed) if a is not None and len(a) > 0]
        raw = adir / f"raw{idx:02d}.wav"
        clean = adir / f"seg{idx:02d}.wav"
        sf.write(str(raw), np.concatenate(chunks), SR_K)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", TRIM, "-ar", str(SR_OUT), "-ac", "1", str(clean)], check=True)
        segs.append({"i": idx, "text": txt, "gap": float(ln.get("gap", gap_def))})
        print(f"line {idx:02d}: {dur(clean):.2f}s  {txt[:55]}", flush=True)

    raw_speech = sum(dur(adir / f"seg{s['i']:02d}.wav") for s in segs)
    fixed = lead + outro + sum(s["gap"] for s in segs[:-1])
    target = 54.0 if (raw_speech + fixed) > 56.0 else (raw_speech + fixed)
    tempo = max(0.95, min(1.15, raw_speech / (target - fixed)))
    print(f"speech {raw_speech:.2f}s + pauses {fixed:.2f}s -> tempo {tempo:.4f}")

    def silence(sec, tag):
        p = pdir / f"sil_{tag}.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"anullsrc=r={SR_OUT}:cl=mono", "-t", f"{sec:.3f}", str(p)], check=True)
        return p

    parts = [silence(lead, "lead")]
    lines_out = []
    cursor = lead
    for idx, s in enumerate(segs):
        dst = pdir / f"seg{idx:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(adir / f"seg{idx:02d}.wav"),
                        "-af", f"atempo={tempo:.6f}", "-ar", str(SR_OUT), "-ac", "1", str(dst)], check=True)
        d = dur(dst)
        lines_out.append({"i": idx, "text": s["text"], "start": round(cursor, 3), "end": round(cursor + d, 3)})
        parts.append(dst)
        cursor += d
        if idx < len(segs) - 1:
            parts.append(silence(s["gap"], f"g{idx}"))
            cursor += s["gap"]
    parts.append(silence(outro, "outro"))
    total = round(cursor + outro, 3)

    lst = pdir / "concat.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
    nar_wav = ddir / "narration.wav"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-ar", str(SR_OUT), "-ac", "2", str(nar_wav),
    ], check=True)

    # Run Whisper small.en directly via 16kHz numpy array
    model = WhisperModel("small.en", device="cpu", compute_type="int8")
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(nar_wav), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    whisper_words = []
    segs_gen, _ = model.transcribe(np.frombuffer(pcm, dtype=np.float32), word_timestamps=True, language="en")
    for sg in segs_gen:
        for w in (sg.words or []):
            whisper_words.append({"w": w.word.strip(), "s": w.start, "e": w.end})

    words_out = []
    for ln in lines_out:
        i, t0, t1 = ln["i"], ln["start"], ln["end"]
        in_win = [w for w in whisper_words if w["e"] > t0 - 0.15 and w["s"] < t1 + 0.15]
        toks = [x for x in ln["text"].split() if x.strip()]
        pos = 0
        last_t = t0
        for k, tok in enumerate(toks):
            nt = norm(tok)
            hit_idx = next((idx for idx in range(pos, len(in_win)) if norm(in_win[idx]["w"]) == nt), None)
            if hit_idx is not None:
                ws = max(last_t, in_win[hit_idx]["s"])
                we = max(ws + 0.08, min(t1, in_win[hit_idx]["e"]))
                words_out.append({"line": i, "w": tok, "s": round(ws, 3), "e": round(we, 3)})
                pos = hit_idx + 1
                last_t = we
            else:
                ws = max(last_t, t0 + (k / max(1, len(toks))) * (t1 - t0))
                we = max(ws + 0.08, min(t1, ws + 0.22))
                words_out.append({"line": i, "w": tok, "s": round(ws, 3), "e": round(we, 3)})
                last_t = we

    (ddir / "lines.json").write_text(json.dumps({"duration": total, "lines": lines_out}, indent=1))
    (ddir / "words.json").write_text(json.dumps(words_out, indent=1))
    print(f"DONE: {nar_wav} ({total:.2f}s), {len(lines_out)} lines, {len(words_out)} words")


if __name__ == "__main__":
    main()
