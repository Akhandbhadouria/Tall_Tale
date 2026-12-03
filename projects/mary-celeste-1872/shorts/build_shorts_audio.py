#!/usr/bin/env python3
"""Generate English (am_michael) + Hindi (hm_omega) Kokoro narration and Whisper word timings for Mary Celeste Shorts."""
import json
import pathlib
import re
import subprocess
import sys
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from kokoro import KPipeline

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


def silence(p: pathlib.Path, sec: float):
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"anullsrc=r={SR_OUT}:cl=mono", "-t", f"{sec:.3f}", str(p)],
        check=True,
    )


def synth_one(pipe: KPipeline, txt: str, voice: str, speed: float, raw: pathlib.Path, clean: pathlib.Path):
    chunks = [np.asarray(a, dtype=np.float32) for _, _, a in pipe(txt, voice=voice, speed=speed) if a is not None and len(a) > 0]
    if not chunks:
        raise RuntimeError(f"Empty audio for voice={voice}: {txt!r}")
    sf.write(str(raw), np.concatenate(chunks), SR_K)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", TRIM, "-ar", str(SR_OUT), "-ac", "1", str(clean)], check=True)


def build_project(proj: pathlib.Path, pipe_en: KPipeline, pipe_hi: KPipeline, whisper_model: WhisperModel):
    print(f"\n=== Audio: {proj.name} ===", flush=True)
    script = json.loads((proj / "script.json").read_text())
    ddir = proj / "data"
    adir_en = proj / "audio" / "segs_en"
    adir_hi = proj / "audio" / "segs_hi"
    pdir = proj / "audio" / "parts"
    for d in (ddir, adir_en, adir_hi, pdir):
        d.mkdir(parents=True, exist_ok=True)

    voice_en = script.get("voice", "am_michael")
    voice_hi = script.get("voice_hi", "hm_omega")
    speed_en = float(script.get("speed", 1.04))
    speed_hi = float(script.get("speed_hi", 1.02))
    gap_def = float(script.get("gap", 0.18))
    lead = float(script.get("lead", 0.30))
    outro = float(script.get("outro", 1.00))

    segs = []
    for idx, ln in enumerate(script["lines"]):
        txt = ln["text"].strip()
        raw = adir_en / f"raw{idx:02d}.wav"
        clean = adir_en / f"seg{idx:02d}.wav"
        synth_one(pipe_en, txt, voice_en, speed_en, raw, clean)
        segs.append({"i": idx, "text": txt, "gap": float(ln.get("gap", gap_def))})

    raw_speech = sum(dur(adir_en / f"seg{s['i']:02d}.wav") for s in segs)
    fixed = lead + outro + sum(s["gap"] for s in segs[:-1])
    total_raw = raw_speech + fixed
    # Target 60-90s cleanly (if > 76s pull gently toward 72s; never squeeze below 60s)
    target = 72.0 if total_raw > 76.0 else total_raw
    tempo = max(0.94, min(1.12, raw_speech / max(1.0, (target - fixed))))
    print(f"  EN speech {raw_speech:.2f}s + pauses {fixed:.2f}s -> tempo {tempo:.4f}", flush=True)

    lead_sil = pdir / "sil_lead.wav"
    silence(lead_sil, lead)
    parts_en = [lead_sil]
    lines_out = []
    cursor = lead
    for idx, s in enumerate(segs):
        dst = pdir / f"en_seg{idx:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(adir_en / f"seg{idx:02d}.wav"),
                        "-af", f"atempo={tempo:.6f}", "-ar", str(SR_OUT), "-ac", "1", str(dst)], check=True)
        d = dur(dst)
        lines_out.append({"i": idx, "text": s["text"], "start": round(cursor, 3), "end": round(cursor + d, 3)})
        parts_en.append(dst)
        cursor += d
        if idx < len(segs) - 1:
            gs = pdir / f"sil_g{idx}.wav"
            silence(gs, s["gap"])
            parts_en.append(gs)
            cursor += s["gap"]
    outro_sil = pdir / "sil_outro.wav"
    silence(outro_sil, outro)
    parts_en.append(outro_sil)
    total = round(cursor + outro, 3)

    lst = pdir / "concat_en.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts_en))
    nar_wav = ddir / "narration.wav"
    subprocess.run([
        "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-ar", str(SR_OUT), "-ac", "2", str(nar_wav),
    ], check=True)

    # Whisper monotonic word timestamps via ffmpeg f32le numpy array
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(nar_wav), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
                         capture_output=True, check=True).stdout
    whisper_words = []
    segs_gen, _ = whisper_model.transcribe(np.frombuffer(pcm, dtype=np.float32), word_timestamps=True, language="en")
    for sg in segs_gen:
        for w in (sg.words or []):
            whisper_words.append({"w": w.word.strip(), "s": w.start, "e": w.end})

    words_out = []
    for ln in lines_out:
        i, t0, t1 = ln["i"], ln["start"], ln["end"]
        in_win = [w for w in whisper_words if w["e"] > t0 - 0.15 and w["s"] < t1 + 0.15]
        toks = [x for x in ln["text"].split() if x.strip()]
        pos, last_t = 0, t0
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

    # Build synced Hindi track matching exact total duration & line slots
    lines_hi = script.get("lines_hi", [])
    if lines_hi:
        hi_buf = np.zeros(int(round(total * SR_OUT)), dtype=np.float32)
        for idx, hl in enumerate(lines_hi):
            htxt = hl["text"].strip()
            raw = adir_hi / f"raw{idx:02d}.wav"
            clean = adir_hi / f"seg{idx:02d}.wav"
            synth_one(pipe_hi, htxt, voice_hi, speed_hi, raw, clean)
            slot_start = lines_out[idx]["start"]
            next_start = lines_out[idx + 1]["start"] if idx + 1 < len(lines_out) else (total - 0.5)
            max_slot = max(0.8, next_start - slot_start - 0.12)
            d_hi = dur(clean)
            use = clean
            if d_hi > max_slot:
                factor = min(1.35, d_hi / max_slot)
                use = pdir / f"hi_fit{idx:02d}.wav"
                subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(clean),
                                "-af", f"atempo={factor:.5f}", "-ar", str(SR_OUT), "-ac", "1", str(use)], check=True)
            data, _ = sf.read(str(use), dtype="float32")
            s0 = int(round(slot_start * SR_OUT))
            s1 = min(len(hi_buf), s0 + len(data))
            hi_buf[s0:s1] += data[: s1 - s0]
        hi_raw = pdir / "nar_hi_raw.wav"
        sf.write(str(hi_raw), hi_buf, SR_OUT)
        nar_hi = ddir / "narration_hi.wav"
        subprocess.run([
            "ffmpeg", "-y", "-v", "error", "-i", str(hi_raw),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-ar", str(SR_OUT), "-ac", "2", str(nar_hi),
        ], check=True)
        print(f"  DONE: EN={total:.2f}s | HI={dur(nar_hi):.2f}s | {len(lines_out)} lines | {len(words_out)} words", flush=True)


def main():
    base = pathlib.Path(__file__).resolve().parent
    targets = sys.argv[1:] or [f"part{i}" for i in range(1, 6)]
    pipe_en = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    pipe_hi = KPipeline(lang_code="h", repo_id="hexgrad/Kokoro-82M")
    whisper_model = WhisperModel("small.en", device="cpu", compute_type="int8")
    for t in targets:
        build_project(base / t, pipe_en, pipe_hi, whisper_model)


if __name__ == "__main__":
    main()
