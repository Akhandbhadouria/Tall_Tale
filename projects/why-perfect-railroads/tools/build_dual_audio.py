#!/usr/bin/env python3
"""Build dual-language (English + synced Hindi) multi-speaker narration + Whisper word timings.

Hybrid emotion workflow:
- The script JSON supplies semantic direction per line: emotion + delivery.
- Kokoro still generates the voice using its native voice and speed controls.
- A deterministic audio profile applies subtle pitch/EQ/gain shaping with FFmpeg.
- Per-line pauses are added to the English timeline; Hindi is fitted into the same line slots.

Backward compatible with the original script.json fields:
  title, music, speed, speed_hi, gap, lead, outro, cast, lines, lines_hi

Optional per-line fields:
  emotion, delivery, speed, speed_hi, pitch, pitch_hi, pause, gap, voice, voice_hi

Pitch is in semitones. Keep it subtle (usually -2 to +2). The emotion labels do not
magically make Kokoro act; they select reproducible DSP profiles. For more natural
acting, have your script-writing LLM choose emotion/delivery based on each line.

Usage:
  .venv/bin/python tools/build_dual_audio.py .
"""
import base64
import json
import math
import os
import pathlib
import re
import subprocess
import sys
import urllib.error
import urllib.request
import wave

import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from kokoro import KPipeline

GEMINI_TTS_MODEL = os.environ.get("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts")
GEMINI_VOICE_MAP = {
    "hm_omega": "Charon",
    "hm_psi": "Puck",
    "hf_alpha": "Kore",
    "hf_beta": "Aoede",
}
GEMINI_TONE_HINTS = {
    "neutral": "clear, natural conversational pacing",
    "mysterious": "low, mysterious, measured pacing",
    "suspense": "tense, suspenseful, crisp pacing without long dead pauses",
    "shocked": "urgent, shocked, expressive",
    "surprised": "bright, surprised, clear",
    "confident": "firm, confident documentary",
    "angry": "sharp, intense, angry",
    "rage": "fierce, furious",
    "sad": "soft, somber, clear pacing",
    "happy": "warm, upbeat, clear",
    "funny": "light, playful, amused",
    "suspicious": "skeptical, guarded, crisp",
    "sarcastic": "dry, sarcastic, articulate",
    "whisper": "soft, tense, articulate hushed tone without long dead pauses",
}

PREFERRED_HI_ATEMPO = 1.14
EMERGENCY_MAX_HI_ATEMPO = 1.65
MAX_EN_EXTRA_PAUSE = 0.40
HI_END_CUSHION = 0.14
HI_PACE = "comfortable steady speed"  # overridden per project by script.json "hi_pace"

SR_K, SR_OUT = 24000, 48000
TRIM = (
    "silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,"
    "areverse,silenceremove=start_periods=1:start_silence=0:start_threshold=-50dB,areverse"
)
TRIM_HI_INTERNAL = (
    "silenceremove=start_periods=1:start_silence=0:start_threshold=-48dB:"
    "stop_periods=-1:stop_duration=0.35:stop_threshold=-45dB:stop_silence=0.25,"
    "areverse,silenceremove=start_periods=1:start_silence=0:start_threshold=-48dB,areverse"
)

# Hybrid emotion profiles. Values are deliberately conservative.
# speed_mult affects the requested/cast speed; pitch_st is added to line pitch.
# EQ/gain are subtle tonal cues, not a substitute for expressive voice acting.
EMOTION_PROFILES = {
    "neutral":     {"speed_mult": 1.00, "pitch_st":  0.0, "gain_db":  0.0, "eq": "anull"},
    "mysterious":  {"speed_mult": 0.94, "pitch_st": -0.7, "gain_db": -0.5, "eq": "lowpass=f=9000"},
    "suspense":    {"speed_mult": 0.91, "pitch_st": -0.8, "gain_db": -0.8, "eq": "lowpass=f=7800"},
    "shocked":     {"speed_mult": 1.04, "pitch_st":  1.0, "gain_db":  0.5, "eq": "equalizer=f=2600:t=q:w=1.0:g=1.2"},
    "surprised":   {"speed_mult": 1.04, "pitch_st":  0.8, "gain_db":  0.3, "eq": "equalizer=f=2400:t=q:w=1.0:g=0.8"},
    "confident":   {"speed_mult": 1.00, "pitch_st": -0.2, "gain_db":  0.3, "eq": "equalizer=f=1800:t=q:w=1.0:g=0.7"},
    "angry":       {"speed_mult": 1.04, "pitch_st":  0.4, "gain_db":  0.5, "eq": "equalizer=f=3000:t=q:w=1.0:g=1.0"},
    "sad":         {"speed_mult": 0.91, "pitch_st": -0.8, "gain_db": -1.0, "eq": "lowpass=f=8500"},
    "happy":       {"speed_mult": 1.04, "pitch_st":  0.6, "gain_db":  0.3, "eq": "equalizer=f=3000:t=q:w=1.0:g=0.8"},
    "funny":       {"speed_mult": 1.05, "pitch_st":  0.5, "gain_db":  0.2, "eq": "equalizer=f=2800:t=q:w=1.0:g=0.6"},
    "suspicious":  {"speed_mult": 0.96, "pitch_st": -0.3, "gain_db": -0.2, "eq": "lowpass=f=9500"},
    "sarcastic":   {"speed_mult": 0.98, "pitch_st": -0.2, "gain_db":  0.0, "eq": "equalizer=f=2000:t=q:w=1.0:g=0.5"},
    "whisper":     {"speed_mult": 0.92, "pitch_st": -0.5, "gain_db": -2.0, "eq": "lowpass=f=6500",
                    "note": "softened/filtered voice; Kokoro does not produce a true whisper"},
}

# Optional delivery labels refine the emotion profile.
DELIVERY_PROFILES = {
    "slow_dramatic":       {"speed_mult": 0.94, "pitch_st": -0.2},
    "surprised":           {"speed_mult": 1.02, "pitch_st":  0.3},
    "whisper_tension":     {"speed_mult": 0.94, "pitch_st": -0.2},
    "calm_authoritative":  {"speed_mult": 0.98, "pitch_st": -0.2},
    "aggressive":          {"speed_mult": 1.03, "pitch_st":  0.2},
    "emotional_soft":      {"speed_mult": 0.94, "pitch_st": -0.3},
    "cheerful":            {"speed_mult": 1.03, "pitch_st":  0.2},
    "playful":             {"speed_mult": 1.04, "pitch_st":  0.2},
    "questioning":         {"speed_mult": 1.00, "pitch_st":  0.3},
    "mocking":             {"speed_mult": 0.98, "pitch_st": -0.1},
}


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']+", "", w.lower())


def dur(p: pathlib.Path) -> float:
    return float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)],
        capture_output=True, text=True, check=True,
    ).stdout.strip())


def run_ffmpeg(args):
    subprocess.run(args, check=True)


def silence(p: pathlib.Path, sec: float):
    sec = max(0.0, float(sec))
    if sec <= 0:
        # A zero-length file is not useful in concat; create a tiny silent file.
        sec = 0.001
    run_ffmpeg([
        "ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i",
        f"anullsrc=r={SR_OUT}:cl=mono", "-t", f"{sec:.3f}", str(p),
    ])


def resolve_profile(line: dict, base_speed: float, language: str):
    """Return final Kokoro speed, pitch semitones and audio filter for one line."""
    emotion = str(line.get("emotion", "neutral")).lower().strip()
    delivery = str(line.get("delivery", "")).lower().strip()
    ep = EMOTION_PROFILES.get(emotion, EMOTION_PROFILES["neutral"])
    dp = DELIVERY_PROFILES.get(delivery, {})

    speed_key = "speed_hi" if language == "hi" else "speed"
    pitch_key = "pitch_hi" if language == "hi" else "pitch"

    # An explicit line speed is the base; emotion/delivery gently modulate it.
    requested_speed = float(line.get(speed_key) or (line.get("speed") if language == "en" else None) or base_speed)
    speed = requested_speed * float(ep.get("speed_mult", 1.0)) * float(dp.get("speed_mult", 1.0))
    speed = min(1.35, max(0.65, speed))

    # Explicit pitch is additive to the selected emotion/delivery profile.
    pitch = float(line.get(pitch_key, line.get("pitch", 0.0)))
    pitch += float(ep.get("pitch_st", 0.0)) + float(dp.get("pitch_st", 0.0))
    pitch = min(3.0, max(-3.0, pitch))

    gain_db = float(ep.get("gain_db", 0.0))
    eq = ep.get("eq", "anull")
    return emotion, delivery, speed, pitch, gain_db, eq


def make_audio_filter(pitch_st: float, gain_db: float, eq: str) -> str:
    """Pitch-shift while approximately preserving duration, then apply gentle EQ/gain."""
    filters = [TRIM]
    if abs(pitch_st) >= 0.05:
        ratio = 2.0 ** (pitch_st / 12.0)
        # Change sample-rate interpretation to shift pitch, then compensate duration.
        filters.extend([
            f"asetrate={SR_K}*{ratio:.8f}",
            f"aresample={SR_K}",
            f"atempo={1.0 / ratio:.8f}",
        ])
    if eq and eq != "anull":
        filters.append(eq)
    if abs(gain_db) > 0.01:
        filters.append(f"volume={gain_db:.3f}dB")
    filters.extend([f"aresample={SR_OUT}", "aformat=sample_fmts=s16:channel_layouts=mono"])
    return ",".join(filters)


def synth_one(
    pipe: KPipeline,
    txt: str,
    voice: str,
    speed: float,
    raw: pathlib.Path,
    clean: pathlib.Path,
    pitch_st: float = 0.0,
    gain_db: float = 0.0,
    eq: str = "anull",
):
    chunks = [
        np.asarray(a, dtype=np.float32)
        for _, _, a in pipe(txt, voice=voice, speed=speed)
        if a is not None and len(a) > 0
    ]
    if not chunks:
        raise RuntimeError(f"Empty audio for voice={voice}: {txt!r}")
    sf.write(str(raw), np.concatenate(chunks), SR_K)
    af = make_audio_filter(pitch_st, gain_db, eq)
    run_ffmpeg(["ffmpeg", "-y", "-v", "error", "-i", str(raw), "-af", af,
                "-ar", str(SR_OUT), "-ac", "1", str(clean)])


def load_gemini_key(proj: pathlib.Path) -> str:
    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY") or ""
    if key:
        return key.strip()
    for d in [proj, *proj.parents]:
        env_file = d / ".env"
        if env_file.is_file():
            for raw_line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                if k.strip() in ("GEMINI_API_KEY", "GOOGLE_API_KEY") and v.strip():
                    return v.strip().strip('"').strip("'")
    return ""


def _write_decoded_audio(audio_bytes: bytes, mime: str, raw: pathlib.Path, clean: pathlib.Path):
    if "wav" in mime.lower() or audio_bytes[:4] == b"RIFF":
        raw.write_bytes(audio_bytes)
    else:
        m_rate = re.search(r"rate=(\d+)", mime)
        m_ch = re.search(r"channels=(\d+)", mime)
        sr = int(m_rate.group(1)) if m_rate else 24000
        ch = int(m_ch.group(1)) if m_ch else 1
        with wave.open(str(raw), "wb") as wf:
            wf.setnchannels(ch)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            wf.writeframes(audio_bytes)
    run_ffmpeg([
        "ffmpeg", "-y", "-v", "error", "-i", str(raw),
        "-af", f"{TRIM_HI_INTERNAL},aresample={SR_OUT},aformat=sample_fmts=s16:channel_layouts=mono",
        "-ar", str(SR_OUT), "-ac", "1", str(clean),
    ])


def synth_gemini_hi(
    txt: str,
    api_key: str,
    gemini_voice: str,
    emotion: str,
    delivery: str,
    raw: pathlib.Path,
    clean: pathlib.Path,
) -> tuple[bool, bool]:
    """Generate Hindi TTS via Google AI Studio (gemini-3.8-flash-tts Interactions API, with generateContent fallback).
    Returns (ok, quota_exhausted).
    """
    tone = GEMINI_TONE_HINTS.get(emotion, "clear, expressive")
    if delivery:
        tone = f"{tone}, {delivery.replace('_', ' ')}"
    style = f"clear natural conversational Hindi narration at {HI_PACE}, {tone}"

    # 1. Try modern Gemini 3.8 TTS Interactions API (3.8-flash-tts -> 3.8-flash-lite-tts)
    url_inter = "https://generativelanguage.googleapis.com/v1beta/interactions"
    inter_models = [GEMINI_TTS_MODEL]
    if GEMINI_TTS_MODEL != "gemini-3.8-flash-lite-tts":
        inter_models.append("gemini-3.8-flash-lite-tts")
    for mdl in inter_models:
        payload_inter = json.dumps({
            "model": mdl,
            "input": [{
                "type": "user_input",
                "content": [{
                    "type": "text",
                    "text": txt,
                    "annotations": [{"type": "speech_metadata", "style": style}],
                }],
            }],
            "response_format": {"type": "audio"},
            "generation_config": {"speech_config": [{"voice": gemini_voice}]},
        }).encode("utf-8")
        req1 = urllib.request.Request(
            url_inter, data=payload_inter,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key}, method="POST",
        )
        try:
            with urllib.request.urlopen(req1, timeout=45) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            audio_blocks = [
                item
                for step in body.get("steps", [])
                if step.get("type") == "model_output"
                for item in step.get("content", [])
                if item.get("type") == "audio" and item.get("data")
            ]
            if audio_blocks:
                part = audio_blocks[-1]
                _write_decoded_audio(base64.b64decode(part["data"]), str(part.get("mime_type") or "audio/wav"), raw, clean)
                return True, False
        except urllib.error.HTTPError as err:
            err_body = err.read().decode("utf-8", errors="ignore")
            if err.code in (403, 429) or "RESOURCE_EXHAUSTED" in err_body or "quota" in err_body.lower():
                print(f"  [Hindi Gemini {mdl} HTTP {err.code}] quota reached -> trying fallback", flush=True)
                continue
        except Exception:
            continue

    # 2. Fallback REST endpoint (gemini-2.5-flash-preview-tts generateContent)
    url_gc = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent"
    payload_gc = json.dumps({
        "contents": [{"parts": [{"text": f"Say in {style}: {txt}"}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": gemini_voice}}},
        },
    }).encode("utf-8")
    req2 = urllib.request.Request(
        url_gc, data=payload_gc,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key}, method="POST",
    )
    try:
        with urllib.request.urlopen(req2, timeout=45) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        part = body["candidates"][0]["content"]["parts"][0]["inlineData"]
        _write_decoded_audio(base64.b64decode(part["data"]), str(part.get("mimeType", "audio/L16;rate=24000")), raw, clean)
        return True, False
    except urllib.error.HTTPError as err:
        err_body = err.read().decode("utf-8", errors="ignore")
        quota_hit = err.code in (403, 429) or "RESOURCE_EXHAUSTED" in err_body or "quota" in err_body.lower()
        print(f"  [Hindi Gemini HTTP {err.code}] falling back to Kokoro ({err_body[:160]})", flush=True)
        return False, quota_hit
    except Exception as exc:
        print(f"  [Hindi Gemini error: {exc}] falling back to Kokoro", flush=True)
        return False, False


def _atempo_chain(factor: float) -> str:
    """Build valid FFmpeg atempo chain (each stage within [0.5, 2.0])."""
    parts = []
    f = float(factor)
    while f > 2.0:
        parts.append("atempo=2.0")
        f /= 2.0
    while f < 0.5:
        parts.append("atempo=0.5")
        f *= 2.0
    parts.append(f"atempo={f:.5f}")
    return ",".join(parts)


def fit_audio(src: pathlib.Path, dst: pathlib.Path, max_duration: float, max_factor: float = 1.35):
    """Speed up only as gently as needed to fit a line cleanly inside its non-overlapping slot."""
    current = dur(src)
    if max_duration <= 0 or current <= max_duration:
        return src
    factor = min(max_factor, current / max_duration)
    run_ffmpeg([
        "ffmpeg", "-y", "-v", "error", "-i", str(src),
        "-af", _atempo_chain(factor), "-ar", str(SR_OUT), "-ac", "1", str(dst),
    ])
    return dst


def build_project(proj: pathlib.Path, pipes: dict, whisper_model: WhisperModel):
    script = json.loads((proj / "script.json").read_text(encoding="utf-8"))
    global HI_PACE
    HI_PACE = script.get("hi_pace", HI_PACE)
    ddir = proj / "data"
    adir_en = proj / "audio" / "segs_en"
    adir_hi = proj / "audio" / "segs_hi"
    pdir = proj / "audio" / "parts"
    for d in (ddir, adir_en, adir_hi, pdir):
        d.mkdir(parents=True, exist_ok=True)

    cast = script.get("cast", {})
    def_voice_en = script.get("voice", "am_michael")
    def_voice_hi = script.get("voice_hi", "hm_omega")
    def_spd_en = float(script.get("speed", 1.00))
    def_spd_hi = float(script.get("speed_hi", 0.99))
    gap_def = float(script.get("gap", 0.22))
    lead = float(script.get("lead", 0.25))
    outro = float(script.get("outro", 0.70))

    lines_en = script.get("lines", [])
    lines_hi = script.get("lines_hi", [])
    if not lines_en:
        raise ValueError("script.json must contain a non-empty 'lines' array.")
    if lines_hi and len(lines_hi) != len(lines_en):
        raise ValueError(
            f"'lines_hi' has {len(lines_hi)} lines but 'lines' has {len(lines_en)}. "
            "Keep English and Hindi arrays line-for-line synchronized."
        )

    def get_pipe(code: str) -> KPipeline:
        if code not in pipes:
            pipes[code] = KPipeline(lang_code=code, repo_id="hexgrad/Kokoro-82M")
        return pipes[code]

    # ---------- 1. Synthesize English segments ----------
    segs = []
    for idx, ln in enumerate(lines_en):
        txt = ln["text"].strip()
        spk = ln.get("speaker", "narrator")
        c = cast.get(spk, {})
        v_en = ln.get("voice") or c.get("voice") or def_voice_en
        base_spd_en = float(c.get("speed", def_spd_en))
        emotion, delivery, spd_en, pitch, gain_db, eq = resolve_profile(ln, base_spd_en, "en")
        lang_code = "b" if v_en.startswith("b") else "a"
        raw = adir_en / f"raw{idx:02d}.wav"
        clean = adir_en / f"seg{idx:02d}.wav"
        synth_one(get_pipe(lang_code), txt, v_en, spd_en, raw, clean, pitch, gain_db, eq)
        line_gap = max(0.06, float(ln.get("gap", gap_def)))
        line_pause = max(0.0, float(ln.get("pause", 0.0)))
        segs.append({
            "i": idx, "speaker": spk, "voice": v_en, "text": txt,
            "gap": line_gap + line_pause, "emotion": emotion, "delivery": delivery,
            "speed": spd_en, "pitch": pitch, "pause": line_pause,
            "dur_en": dur(clean), "dur_hi": 0.0,
        })

    # ---------- 2. Synthesize Hindi segments BEFORE building shared timeline ----------
    hi_engines_used = set()
    if lines_hi:
        gemini_key = load_gemini_key(proj)
        use_gemini = bool(gemini_key)
        if not use_gemini:
            print("  [Hindi TTS] GEMINI_API_KEY not found -> using Kokoro fallback.", flush=True)
        pipe_hi = None
        for idx, hl in enumerate(lines_hi):
            htxt = hl["text"].strip()
            en_line = lines_en[idx]
            spk = hl.get("speaker") or en_line.get("speaker", "narrator")
            c = cast.get(spk, {})
            v_hi = hl.get("voice_hi") or c.get("voice_hi") or def_voice_hi
            v_gemini = hl.get("gemini_voice_hi") or c.get("gemini_voice_hi") or GEMINI_VOICE_MAP.get(v_hi, "Charon")
            base_spd_hi = float(c.get("speed_hi", def_spd_hi))

            merged = dict(en_line)
            merged.update(hl)
            emotion, delivery, spd_hi, pitch_hi, gain_db_hi, eq_hi = resolve_profile(
                merged, base_spd_hi, "hi"
            )
            raw = adir_hi / f"raw{idx:02d}.wav"
            clean = adir_hi / f"seg{idx:02d}.wav"

            did_gemini = False
            if use_gemini:
                did_gemini, quota_hit = synth_gemini_hi(
                    htxt, gemini_key, v_gemini, emotion, delivery, raw, clean
                )
                if did_gemini:
                    hi_engines_used.add(f"gemini:{v_gemini}")
                elif quota_hit:
                    use_gemini = False

            if not did_gemini:
                if pipe_hi is None:
                    pipe_hi = get_pipe("h")
                synth_one(
                    pipe_hi, htxt, v_hi, spd_hi, raw, clean,
                    pitch_hi, gain_db_hi, eq_hi,
                )
                hi_engines_used.add(f"kokoro:{v_hi}")

            segs[idx]["dur_hi"] = dur(clean)

    # ---------- 3. Build shared bilingual timeline (expand slot gap if Hindi needs breathing room) ----------
    lead_sil = pdir / "sil_lead.wav"
    silence(lead_sil, lead)
    parts_en = [lead_sil]
    lines_out = []
    cursor = lead
    for idx, s in enumerate(segs):
        src = adir_en / f"seg{idx:02d}.wav"
        d_en = s["dur_en"]
        d_hi = s["dur_hi"]
        base_slot = d_en + (s["gap"] if idx < len(segs) - 1 else 0.0)
        if d_hi > 0:
            hi_need = (d_hi / PREFERRED_HI_ATEMPO) + HI_END_CUSHION
            max_en_slot = base_slot + (MAX_EN_EXTRA_PAUSE if idx < len(segs) - 1 else 0.0)
            slot_dur = min(max(base_slot, hi_need), max_en_slot)
        else:
            slot_dur = base_slot

        lines_out.append({
            "i": idx, "speaker": s["speaker"], "voice": s["voice"], "text": s["text"],
            "start": round(cursor, 3), "end": round(cursor + d_en, 3),
            "emotion": s["emotion"], "delivery": s["delivery"],
            "speed": round(s["speed"], 4), "pitch": round(s["pitch"], 3),
            "pause": round(s["pause"], 3),
        })
        parts_en.append(src)
        cursor += d_en
        trailing_gap = max(0.0, slot_dur - d_en)
        if idx < len(segs) - 1:
            if trailing_gap > 0:
                gs = pdir / f"sil_g{idx}.wav"
                silence(gs, trailing_gap)
                parts_en.append(gs)
                cursor += trailing_gap
        elif trailing_gap > outro:
            outro = round(max(outro, trailing_gap + 0.15), 3)

    outro_sil = pdir / "sil_outro.wav"
    silence(outro_sil, outro)
    parts_en.append(outro_sil)
    total = round(cursor + outro, 3)

    lst = pdir / "concat_en.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts_en), encoding="utf-8")
    nar_wav = ddir / "narration.wav"
    run_ffmpeg([
        "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
        "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
        "-ar", str(SR_OUT), "-ac", "2", str(nar_wav),
    ])

    # ---------- 4. Whisper English word timestamps ----------
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(nar_wav), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"],
        capture_output=True, check=True,
    ).stdout
    whisper_words = []
    segs_gen, _ = whisper_model.transcribe(
        np.frombuffer(pcm, dtype=np.float32),
        word_timestamps=True,
        language="en",
    )
    for sg in segs_gen:
        for w in (sg.words or []):
            whisper_words.append({"w": w.word.strip(), "s": w.start, "e": w.end})

    words_out = []
    for ln in lines_out:
        i, t0, t1 = ln["i"], ln["start"], ln["end"]
        in_win = [w for w in whisper_words if w["e"] > t0 and w["s"] < t1 - 0.04]
        toks = [x for x in ln["text"].split() if x.strip()]
        pos, last_t = 0, t0
        for k, tok in enumerate(toks):
            nt = norm(tok)
            hit_idx = next(
                (j for j in range(pos, min(len(in_win), pos + 4)) if norm(in_win[j]["w"]) == nt),
                None,
            )
            if hit_idx is not None:
                ws = min(t1 - 0.06, max(last_t, in_win[hit_idx]["s"]))
                we = max(ws + 0.06, min(t1, in_win[hit_idx]["e"]))
                words_out.append({"line": i, "w": tok, "s": round(ws, 3), "e": round(we, 3)})
                pos = hit_idx + 1
                last_t = we
            else:
                ws = min(t1 - 0.06, max(last_t, t0 + (k / max(1, len(toks))) * (t1 - t0)))
                we = max(ws + 0.06, min(t1, ws + 0.20))
                words_out.append({"line": i, "w": tok, "s": round(ws, 3), "e": round(we, 3)})
                last_t = we

    (ddir / "lines.json").write_text(
        json.dumps({"duration": total, "cast": cast, "lines": lines_out}, indent=1, ensure_ascii=False),
        encoding="utf-8",
    )
    (ddir / "words.json").write_text(
        json.dumps(words_out, indent=1, ensure_ascii=False),
        encoding="utf-8",
    )

    # ---------- 5. Assemble zero-overlap Hindi narration aligned to shared timeline ----------
    if lines_hi:
        hi_buf = np.zeros(int(round(total * SR_OUT)), dtype=np.float32)
        max_overlap_ms = 0.0
        for idx in range(len(lines_hi)):
            clean = adir_hi / f"seg{idx:02d}.wav"
            slot_start = lines_out[idx]["start"]
            next_start = lines_out[idx + 1]["start"] if idx + 1 < len(lines_out) else total
            max_slot = max(0.20, next_start - slot_start - HI_END_CUSHION)
            needed_factor = dur(clean) / max_slot if max_slot > 0 else 1.0
            if needed_factor > 1.25:
                print(
                    f"  [WARN] Line {idx} HI ({dur(clean):.2f}s) needs {needed_factor:.2f}x to fit slot "
                    f"({max_slot:.2f}s) — consider shortening lines_hi[{idx}] slightly.",
                    flush=True,
                )
            use = fit_audio(
                clean, pdir / f"hi_fit{idx:02d}.wav", max_slot, max_factor=EMERGENCY_MAX_HI_ATEMPO
            )
            data, _ = sf.read(str(use), dtype="float32")
            if data.ndim > 1:
                data = data.mean(axis=1)
            s0 = int(round(slot_start * SR_OUT))
            hard_end = (
                int(round((next_start - 0.08) * SR_OUT))
                if idx + 1 < len(lines_out)
                else len(hi_buf)
            )
            hard_limit = max(0, min(len(hi_buf), hard_end) - s0)
            if len(data) > hard_limit > 0:
                overlap_ms = ((len(data) - hard_limit) / SR_OUT) * 1000.0
                max_overlap_ms = max(max_overlap_ms, overlap_ms)
                data = data[:hard_limit].copy()
                fade_n = min(len(data), int(0.015 * SR_OUT))
                if fade_n > 0:
                    data[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)
            s1 = min(len(hi_buf), s0 + len(data))
            if s1 > s0:
                hi_buf[s0:s1] = data[:s1 - s0]

        hi_raw = pdir / "nar_hi_raw.wav"
        sf.write(str(hi_raw), hi_buf, SR_OUT)
        nar_hi = ddir / "narration_hi.wav"
        run_ffmpeg([
            "ffmpeg", "-y", "-v", "error", "-i", str(hi_raw),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000",
            "-ar", str(SR_OUT), "-ac", "2", str(nar_hi),
        ])
        print(
            f"DONE: EN={total:.2f}s | HI={dur(nar_hi):.2f}s ({', '.join(sorted(hi_engines_used))}) | "
            f"{len(lines_out)} lines | {len(words_out)} words | trimmed_tail={max_overlap_ms:.1f}ms (0 overlap)",
            flush=True,
        )
    else:
        print(f"DONE: EN={total:.2f}s | {len(lines_out)} lines | {len(words_out)} words", flush=True)


if __name__ == "__main__":
    proj = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
    pipes = {}
    whisper_model = WhisperModel("small.en", device="cpu", compute_type="int8")
    build_project(proj, pipes, whisper_model)
