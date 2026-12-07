#!/usr/bin/env python3
"""Build the channel's subscribe outro once: the three lines, their word times, the picture, the sound, one MP4.

  .venv/bin/python tools/build_outro.py [--force]

The scene (kit src/films/outro/): Kid 1 shouts "Hey guys, subscribe to the video!", the chief smacks him and corrects
him ("You don't subscribe to the video. You subscribe to the channel!"), the kid says sorry and gets it right, a cursor
clicks the giant SUBSCRIBE button, confetti and fireworks.

Steps: Kokoro voices (kid: am_fenrir pitched up, chief: am_onyx pitched down) -> the lines laid out one after another
-> word times (faster-whisper) -> src/films/outro/timing.json + words.json -> the Outro composition rendered with the
kit -> tools/mix.py (voice + procedural effects + the "bounce" bed) -> one MP4.

Output (cached, gitignored): .agents/skills/faceless-shorts/styles/toon-film/kit/out/outro/outro_final.mp4
render_toon_film.py appends it to every film (skip with --no-outro). Re-run with --force after changing the scene.
"""
import argparse, hashlib, json, pathlib, subprocess, sys
import numpy as np
import soundfile as sf

ROOT = pathlib.Path(__file__).resolve().parent.parent
KIT = ROOT / ".agents/skills/faceless-shorts/styles/toon-film/kit"
FILM = KIT / "src/films/outro"
WORK = KIT / "out/outro"
FINAL = WORK / "outro_final.mp4"
SR = 24000

# who, voice, speed, pitch (rate factor), text
LINES = [
    ("kid", "am_fenrir", 1.2, 1.22, "Hey guys, subscribe to the video!"),
    ("chief", "am_onyx", 1.08, 0.94, "You don't subscribe to the video. You subscribe to the channel!"),
    ("kid2", "am_fenrir", 1.12, 1.22, "Oh, right. Sorry... Subscribe to the channel!"),
]


def run(cmd, cwd=ROOT):
    print("+", " ".join(str(c) for c in cmd))
    subprocess.run([str(c) for c in cmd], cwd=str(cwd), check=True)


def stamp() -> str:
    """A hash of everything the outro is made from: a change to the scene or the lines rebuilds it."""
    h = hashlib.sha256(json.dumps(LINES).encode())
    for f in sorted(FILM.glob("*.ts")) + [KIT / "src/engine/toon.ts", KIT / "src/engine/cast.ts"]:
        h.update(f.read_bytes())
    return h.hexdigest()[:16]


def voices():
    from kokoro import KPipeline
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    out = {}
    for who, voice, speed, pitch, text in LINES:
        raw = WORK / f"{who}_raw.wav"
        wav = WORK / f"{who}.wav"
        a = np.concatenate([x.audio.numpy() for x in pipe(text, voice=voice, speed=speed)])
        sf.write(raw, a, SR)
        # pitch by resampling, then tempo back, so the kid sounds young and the chief deep at the same pace
        run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", f"asetrate={SR}*{pitch},aresample={SR},atempo={1 / pitch:.4f}", wav])
        out[who], _ = sf.read(wav)
    return out


def word_times(clips):
    from faster_whisper import WhisperModel
    from scipy.signal import resample_poly
    m = WhisperModel("small.en", compute_type="int8")
    res = {}
    for who, a in clips.items():
        seg, _ = m.transcribe(resample_poly(a, 2, 3).astype("float32"), word_timestamps=True)
        res[who] = [(w.word.strip(), w.start, w.end) for s in seg for w in s.words]
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    WORK.mkdir(parents=True, exist_ok=True)
    key = stamp()
    if FINAL.exists() and (WORK / "stamp.txt").exists() and (WORK / "stamp.txt").read_text() == key and not a.force:
        print(f"OUTRO: up to date {FINAL}")
        return

    clips = voices()
    times = word_times(clips)
    dur = {w: len(x) / SR for w, x in clips.items()}

    # the layout: kid, a beat, the smack, the chief, the kid's sorry, the click, the party
    T = {}
    T["kid"] = [0.3, 0.3 + dur["kid"]]
    T["slap"] = round(T["kid"][1] + 0.2, 3)
    T["chief"] = [T["slap"] + 0.25, T["slap"] + 0.25 + dur["chief"]]
    T["kid2"] = [T["chief"][1] + 0.25, T["chief"][1] + 0.25 + dur["kid2"]]
    T["click"] = round(T["kid2"][1] + 0.22, 3)
    T["end"] = round(T["click"] + 1.8, 3)
    for k in ("kid", "chief", "kid2"):
        T[k] = [round(T[k][0], 3), round(T[k][1], 3)]
    (FILM / "timing.json").write_text(json.dumps(T) + "\n")

    words = []
    for who, *_rest in LINES:
        script_words = _rest[-1].replace("...", " ").split()
        got = times[who]
        for i, (w, s, e) in enumerate(got):
            text = script_words[i] if len(got) == len(script_words) else w
            core = text.rstrip(".,!?")
            words.append({"w": core, "s": round(T[who][0] + s, 3), "e": round(T[who][0] + max(e, s + 0.08), 3), "p": text[len(core):], "who": who})
    (FILM / "words.json").write_text(json.dumps(words, indent=1) + "\n")
    print("TIMING:", T)

    # the voice track at 48 kHz, each line at its start
    n = int((T["end"] + 0.2) * 48000)
    nar = np.zeros(n)
    from scipy.signal import resample_poly
    for who in clips:
        x = resample_poly(clips[who], 2, 1)
        i = int(T[who][0] * 48000)
        nar[i:i + len(x)] += x[: n - i]
    data = WORK / "data"
    data.mkdir(exist_ok=True)
    sf.write(data / "narration.wav", nar, 48000)
    tc = T["click"]
    cues = [
        {"t": T["kid"][0] + 0.9, "type": "whoosh", "gain": 0.5},  # the chief strides in
        {"t": T["slap"], "type": "slam", "gain": 0.9},
        {"t": T["slap"] + 0.05, "type": "boing", "gain": 0.6},
        {"t": tc - 0.02, "type": "tock", "gain": 1.0},
        {"t": tc + 0.05, "type": "pop", "gain": 1.0},
        {"t": tc + 0.1, "type": "sparkle", "gain": 0.8, "dur": 1.5},
        {"t": tc + 0.3, "type": "pop", "gain": 0.7},
        {"t": tc + 0.65, "type": "pop", "gain": 0.6},
    ]
    (data / "cues.json").write_text(json.dumps({"duration": T["end"], "cues": cues}, indent=1))
    (WORK / "script.json").write_text(json.dumps({"music": "bounce"}))
    run([sys.executable, KIT / "tools/mix.py", WORK])

    # the picture (the kit's Outro composition, motion blur on), then picture + sound
    run(["node", "scripts/render.mjs", "--id", "Outro", "--name", "outro", "--film", "outro"], KIT)
    run(["ffmpeg", "-y", "-v", "error", "-i", WORK / "outro.mp4", "-i", data / "mix.wav", "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", "30",
         "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-shortest", "-movflags", "+faststart", FINAL])
    (WORK / "stamp.txt").write_text(stamp())  # after timing.json/words.json changed nothing in the .ts files
    print(f"OUTRO: {FINAL} ({T['end']:.2f} s)")


if __name__ == "__main__":
    main()
