#!/usr/bin/env python3
"""Copy nautical_kit.js into part1..5/src/ and patch mix.py to accept MIX_VOICE / MIX_OUT env vars."""
import pathlib
import shutil

BASE = pathlib.Path(__file__).resolve().parent
KIT = BASE / "nautical_kit.js"

for i in range(1, 6):
    p = BASE / f"part{i}"
    shutil.copy2(KIT, p / "src" / "nautical_kit.js")
    mp = p / "tools" / "mix.py"
    txt = mp.read_text()
    if "MIX_VOICE" not in txt:
        txt = txt.replace(
            "import json, subprocess, sys",
            "import json, os, subprocess, sys",
        ).replace(
            "vf = P / 'data/narration.wav'",
            "vf = P / os.environ.get('MIX_VOICE', 'data/narration.wav')",
        ).replace(
            "wavfile.write(P / 'data/mix.wav', SR, (mix * 32767).astype(np.int16))",
            "out_rel = os.environ.get('MIX_OUT', 'data/mix.wav')\nwavfile.write(P / out_rel, SR, (mix * 32767).astype(np.int16))",
        )
        mp.write_text(txt)
    print(f"Updated part{i}")
