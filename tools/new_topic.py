#!/usr/bin/env python3
"""Bootstrap a new topic project under projects/<slug>/ with all starter templates.

Usage:
  .venv/bin/python3 tools/new_topic.py dyatlov-pass --title "Dyatlov Pass" --genre mystery
"""
import argparse
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEW_DOC = ROOT / ".agents" / "skills" / "cinematic-film" / "scripts" / "new_project.py"


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug", help="folder name under projects/")
    ap.add_argument("--title", required=True)
    ap.add_argument("--genre", default="mystery",
                    choices=["mystery", "horror", "thriller", "real-world case study", "ancient war stories"])
    a = ap.parse_args()

    slug = slugify(a.slug)
    dst = ROOT / "projects" / slug
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.executable, str(NEW_DOC), str(dst), "--title", a.title], check=True)

    (dst / "script_hi.json").write_text(json.dumps({"title": a.title, "takes": []}, indent=1, ensure_ascii=False) + "\n")
    (dst / "youtube_package.json").write_text(json.dumps({
        "category_id": "27",
        "genre": a.genre,
        "thumbnail": "out/thumbnail.jpg",
        "target_queries": [],
        "tags": [],
        "en": {"title": a.title, "description": ""},
        "hi": {"title": a.title, "description": ""},
    }, indent=1, ensure_ascii=False) + "\n")
    print(f"Initialized topic project at {dst}")


if __name__ == "__main__":
    main()
