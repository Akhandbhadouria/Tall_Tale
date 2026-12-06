#!/usr/bin/env python3
"""Bootstrap a new Toon Film project: the Shadow Thief process (Remotion + three.js kit, the user's toon cast, painted
3D sets, a flying camera with joins, one-word captions, a look per story beat), with the SAME voice and YouTube package
as Tall Tale (script.json and youtube_package.json come from tools/new_tall_tale.py's own builders).

  .venv/bin/python tools/new_toon_film.py --title "The Shadow Thief" [--slug shadow-thief-2] [--series boss-and-assistant]

Makes projects/<slug>/ from .agents/skills/faceless-shorts/styles/toon-film/kit:
  src/ scripts/ public/ tools/ (build_dual_audio.py, mix.py)  the kit, films/main is the project's film (a template that
                                                               cuts once per script line until you write the story's shots)
  node_modules -> the kit's shared node_modules (a link: no 740 MB install per project)
  script.json, youtube_package.json                            same as new_tall_tale.py
  audio/ data/ renders/ review/                                same folders as Tall Tale
Then: tools/render_toon_film.py projects/<slug> --stage audio, words, sheet, ... (see that file).
"""
import argparse
import json
import os
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
KIT = ROOT / ".agents" / "skills" / "faceless-shorts" / "styles" / "toon-film" / "kit"
sys.path.insert(0, str(ROOT / "tools"))
import new_tall_tale as tt  # noqa: E402  (same voice settings + YouTube package as Tall Tale)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--slug", default="", help="Folder slug under projects/ (auto for a series if omitted)")
    ap.add_argument("--title", required=True, help="Working title")
    ap.add_argument("--series", default="", help="Optional series under series/ (e.g. boss-and-assistant)")
    ap.add_argument("--genre", default="comedy-adventure", help="Genre tag for youtube_package.json")
    a = ap.parse_args()

    series_dir = ROOT / "series" / a.series if a.series else None
    ep_num = None
    if series_dir and series_dir.is_dir() and not a.slug:
        ep_num, slug = tt.next_series_ep(series_dir)
    else:
        slug = tt.slugify(a.slug or a.title)

    proj = ROOT / "projects" / slug
    if proj.exists():
        raise SystemExit(f"Project folder already exists (refusing to overwrite): {proj}")
    if not (KIT / "node_modules").is_dir():
        raise SystemExit(f"The kit has no node_modules: run `npm install` once in {KIT}")

    shutil.copytree(KIT, proj, ignore=shutil.ignore_patterns("node_modules", "out", "__pycache__", ".DS_Store"))
    os.symlink(os.path.relpath(KIT / "node_modules", proj), proj / "node_modules", target_is_directory=True)   # relative: survives moving the repo
    for d in ("audio", "data", "renders", "review"):
        (proj / d).mkdir(parents=True, exist_ok=True)

    (proj / "script.json").write_text(json.dumps(tt.starter_script(a.title), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    (proj / "youtube_package.json").write_text(json.dumps(tt.yt_package(a.title, slug, a.genre), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    # sound effects on words, for tools/mix.py (resolved to data/cues.json by --stage words):
    # [{"word": "pulled", "n": 0, "type": "whoosh", "gain": 1.0}]  types: whoosh slide pop plop thud slam zip ding ...
    (proj / "sfx.json").write_text("[]\n", encoding="utf-8")
    (proj / "REVISIONS.md").write_text(f"# {a.title}: revision log\n\nEach round: the gap found against the reference numbers "
                                       "(.agents/skills/faceless-shorts/styles/toon-film/reference/), the fix, the numbers before and after.\n",
                                       encoding="utf-8")

    print(f"Created Toon Film project: {proj}")
    if ep_num is not None:
        print(f"Next series episode: #{ep_num}")
    print(f".env GEMINI_API_KEY file present: {(ROOT / '.env').exists()}")


if __name__ == "__main__":
    main()
