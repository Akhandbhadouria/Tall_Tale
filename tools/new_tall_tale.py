#!/usr/bin/env python3
"""Bootstrap a new Tall Tale 3D project (optionally inside a series) with upgraded core/tools.

Usage:
  .venv/bin/python tools/new_tall_tale.py --slug boss-and-assistant-ep02 --title "Boss & Assistant Ep 2" --series boss-and-assistant
"""
import argparse
import json
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / ".agents" / "skills" / "faceless-shorts" / "styles" / "tall-tale" / "example"


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def next_series_ep(series_dir: pathlib.Path) -> tuple[int, str]:
    ep_file = series_dir / "episodes.json"
    if not ep_file.exists():
        return 1, f"{series_dir.name}-ep01"
    data = json.loads(ep_file.read_text(encoding="utf-8"))
    eps = data.get("episodes", [])
    max_num = max((int(e.get("episode", 0)) for e in eps), default=0)
    nxt = max_num + 1
    return nxt, f"{series_dir.name}-ep{nxt:02d}"


def copy_tree(src: pathlib.Path, dst: pathlib.Path):
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store", "*.pyc"))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--slug", default="", help="Folder slug under projects/ (auto-generated for series if omitted)")
    ap.add_argument("--title", required=True, help="Working episode/video title")
    ap.add_argument("--series", default="", help="Optional series name under series/ (e.g. boss-and-assistant)")
    ap.add_argument("--genre", default="comedy-adventure", help="Genre tag for youtube_package.json")
    a = ap.parse_args()

    series_dir = ROOT / "series" / a.series if a.series else None
    ep_num = None
    if series_dir and series_dir.is_dir() and not a.slug:
        ep_num, slug = next_series_ep(series_dir)
    elif a.slug:
        slug = slugify(a.slug)
    else:
        slug = slugify(a.title)

    proj = ROOT / "projects" / slug
    if proj.exists():
        raise SystemExit(f"Project folder already exists (refusing to overwrite): {proj}")

    for d in ("audio", "data", "renders", "review", "src"):
        (proj / d).mkdir(parents=True, exist_ok=True)

    # Copy upgraded Tall Tale 3D core, entrypoints, vendor, fonts, tools, and HTML harnesses
    copy_tree(TEMPLATE / "src" / "core", proj / "src" / "core")
    for sname in ("main.js", "sheet.js"):
        if (TEMPLATE / "src" / sname).exists():
            shutil.copy2(TEMPLATE / "src" / sname, proj / "src" / sname)
    copy_tree(TEMPLATE / "vendor", proj / "vendor")
    copy_tree(TEMPLATE / "fonts", proj / "fonts")
    copy_tree(TEMPLATE / "tools", proj / "tools")
    for fname in ("index.html", "sheet.html"):
        shutil.copy2(TEMPLATE / fname, proj / fname)

    if series_dir and (series_dir / "cast.js").exists():
        shutil.copy2(series_dir / "cast.js", proj / "src" / "cast.js")

    # Starter script template (safe unhurried 1.00x defaults + 0.22s gaps)
    starter_script = {
        "title": a.title,
        "music": "bounce",
        "speed": 1.00,
        "speed_hi": 0.99,
        "gap": 0.22,
        "lead": 0.25,
        "outro": 0.70,
        "sources": [],
        "cast": {
            "narrator":   {"voice": "am_michael", "voice_hi": "hm_omega", "gemini_voice_hi": "Charon", "speed": 1.02, "speed_hi": 1.00, "col": "#FFFFFF"},
            "boss":       {"voice": "am_fenrir",  "voice_hi": "hm_omega", "gemini_voice_hi": "Fenrir", "speed": 1.00, "speed_hi": 0.99, "col": "#FB7185", "label": "BOSS"},
            "assistant":  {"voice": "bm_george",  "voice_hi": "hm_psi",   "gemini_voice_hi": "Puck",   "speed": 0.98, "speed_hi": 0.98, "col": "#38BDF8", "label": "ASSISTANT"},
            "wife":       {"voice": "bf_emma",    "voice_hi": "hf_alpha", "gemini_voice_hi": "Kore",   "speed": 0.99, "speed_hi": 0.99, "col": "#E879F9", "label": "WIFE"},
            "competitor": {"voice": "am_onyx",    "voice_hi": "hm_omega", "gemini_voice_hi": "Orus",   "speed": 1.00, "speed_hi": 0.99, "col": "#4ADE80", "label": "RIVAL"},
        },
        "lines": [],
        "lines_hi": [],
    }
    (proj / "script.json").write_text(json.dumps(starter_script, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    yt_pkg = {
        "category_id": "27",
        "genre": a.genre,
        "privacy": "public",
        "made_for_kids": False,
        "thumbnail": f"review/thumb_{slug}.jpg",
        "target_queries": [],
        "tags": [],
        "en": {"title": a.title, "description": ""},
        "hi": {"title": a.title, "description": ""},
    }
    (proj / "youtube_package.json").write_text(json.dumps(yt_pkg, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    env_ok = (ROOT / ".env").exists()
    print(f"Created Tall Tale project: {proj}")
    if ep_num is not None:
        print(f"Next series episode: #{ep_num}")
    print(f".env GEMINI_API_KEY file present: {env_ok}")


if __name__ == "__main__":
    main()
