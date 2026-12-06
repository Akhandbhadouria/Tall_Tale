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


def starter_script(title: str) -> dict:
    """The starter script.json (voice settings). Shared by new_tall_tale.py and new_toon_film.py."""
    # Starter script template — "storytime" pace (2026-12 default, matched to reference Shorts at a middle ground):
    # ~180-190 wpm measured while talking, 0.10 s gaps, brisk Gemini Hindi; Kokoro speed gains taper above ~1.1
    starter_script = {
        "title": title,
        "music": "tension",
        "speed": 1.14,
        "speed_hi": 1.05,
        "gap": 0.10,
        "lead": 0.12,
        "outro": 0.60,
        "hi_pace": "brisk lively storytelling pace with no dragging, crisp and clear",
        "sources": [],
        "cast": {
            "narrator":   {"voice": "am_michael", "voice_hi": "hm_omega", "gemini_voice_hi": "Charon", "speed": 1.26, "speed_hi": 1.08, "col": "#FFFFFF"},
            "boss":       {"voice": "am_fenrir",  "voice_hi": "hm_omega", "gemini_voice_hi": "Fenrir", "speed": 1.22, "speed_hi": 1.06, "col": "#FB7185", "label": "BOSS"},
            "assistant":  {"voice": "bm_george",  "voice_hi": "hm_psi",   "gemini_voice_hi": "Puck",   "speed": 1.17, "speed_hi": 1.04, "col": "#38BDF8", "label": "ASSISTANT"},
            "wife":       {"voice": "bf_emma",    "voice_hi": "hf_alpha", "gemini_voice_hi": "Kore",   "speed": 1.18, "speed_hi": 1.04, "col": "#E879F9", "label": "WIFE"},
            "competitor": {"voice": "am_onyx",    "voice_hi": "hm_omega", "gemini_voice_hi": "Orus",   "speed": 1.20, "speed_hi": 1.05, "col": "#4ADE80", "label": "RIVAL"},
        },
        "lines": [],
        # narrator-only English is the default (single audio track). Add "lines_hi" only for an opt-in bilingual video.
    }
    return starter_script


def yt_package(title: str, slug: str, genre: str) -> dict:
    """The starter youtube_package.json. Shared by new_tall_tale.py and new_toon_film.py."""
    yt_pkg = {
        "category_id": "27",
        "genre": genre,
        "privacy": "public",
        "made_for_kids": False,
        "thumbnail": f"review/thumb_{slug}.jpg",
        "target_queries": [],
        "tags": [],
        "en": {"title": title, "description": ""},
        "hi": {"title": title, "description": ""},
    }
    return yt_pkg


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
    # Starter shot list already using the storytime camera grammar (core/director.js); rewrite per episode
    if (TEMPLATE / "src" / "shots_starter.js").exists():
        shutil.copy2(TEMPLATE / "src" / "shots_starter.js", proj / "src" / "shots.js")
    copy_tree(TEMPLATE / "vendor", proj / "vendor")
    copy_tree(TEMPLATE / "fonts", proj / "fonts")
    copy_tree(TEMPLATE / "tools", proj / "tools")
    for fname in ("index.html", "sheet.html"):
        shutil.copy2(TEMPLATE / fname, proj / fname)

    if series_dir and (series_dir / "cast.js").exists():
        shutil.copy2(series_dir / "cast.js", proj / "src" / "cast.js")

    starter_script_ = starter_script(a.title)
    (proj / "script.json").write_text(json.dumps(starter_script_, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    yt_pkg = yt_package(a.title, slug, a.genre)
    (proj / "youtube_package.json").write_text(json.dumps(yt_pkg, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    env_ok = (ROOT / ".env").exists()
    print(f"Created Tall Tale project: {proj}")
    if ep_num is not None:
        print(f"Next series episode: #{ep_num}")
    print(f".env GEMINI_API_KEY file present: {env_ok}")


if __name__ == "__main__":
    main()
