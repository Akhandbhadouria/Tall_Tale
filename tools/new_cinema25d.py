#!/usr/bin/env python3
"""Bootstrap a new Cinema 2.5D project (the default Tall_Tale video creation pipeline).

Based on the standalone cinema25d-pipeline architecture:
  - Painted AI clean background plates (assets/plate_1.jpg..plate_N.jpg)
  - Articulated expressive character & vehicle rigs (rigs.js)
  - Atmospheric & impact VFX (vfx.js)
  - Script-synchronized 2.5D multi-layer camera choreography (film.html, 720x1280 @ 30fps)
  - Zero-dependency headless Chrome CDP renderer (render_film.mjs)
  - Same Kokoro TTS narrator voice, -14.2 LUFS mix, and YouTube SEO package as Tall Tale

Usage:
  .venv/bin/python tools/new_cinema25d.py --title "The Gold Mine Scam" [--slug gold-mine-scam] [--series boss-and-assistant]

Then run:
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage audio
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage words
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage check
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage mix
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage sheet --step 2
  .venv/bin/python tools/render_cinema25d.py projects/<slug> --stage render --workers 2
"""
import argparse
import json
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
KIT = ROOT / ".agents" / "skills" / "faceless-shorts" / "styles" / "cinema25d" / "kit"
sys.path.insert(0, str(ROOT / "tools"))
import new_tall_tale as tt  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--slug", default="", help="Folder slug under projects/ (auto for a series if omitted)")
    ap.add_argument("--title", required=True, help="Working title")
    ap.add_argument("--series", default="", help="Optional series under series/ (e.g. boss-and-assistant)")
    ap.add_argument("--genre", default="comedy-adventure", help="Genre tag for youtube_package.json")
    ap.add_argument("--projects-dir", type=pathlib.Path, default=ROOT / "projects", help="Parent directory for the new project")
    a = ap.parse_args()

    series_dir = ROOT / "series" / a.series if a.series else None
    ep_num = None
    if series_dir and series_dir.is_dir() and not a.slug:
        ep_num, slug = tt.next_series_ep(series_dir)
    else:
        slug = tt.slugify(a.slug or a.title)

    proj = a.projects_dir.resolve() / slug
    if proj.exists():
        raise SystemExit(f"Project folder already exists (refusing to overwrite): {proj}")
    if not KIT.is_dir():
        raise SystemExit(f"Cinema 2.5D kit missing at: {KIT}")

    shutil.copytree(KIT, proj, ignore=shutil.ignore_patterns("__pycache__", ".DS_Store"))
    for d in ("assets", "audio", "data", "frames", "renders", "review"):
        (proj / d).mkdir(parents=True, exist_ok=True)

    (proj / "script.json").write_text(
        json.dumps(tt.starter_script(a.title), indent=1, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    (proj / "youtube_package.json").write_text(
        json.dumps(tt.yt_package(a.title, slug, a.genre), indent=1, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    (proj / "sfx.json").write_text("[]\n", encoding="utf-8")
    (proj / "REVISIONS.md").write_text(
        f"# {a.title}: Cinema 2.5D revision log\n\n"
        "Each round: visual or timing issues spotted on `review/<slug>_sheet.jpg`, fixes applied in `film.html`/`rigs.js`/`vfx.js`, and verification result.\n",
        encoding="utf-8",
    )

    print(f"Created Cinema 2.5D project: {proj}")
    if ep_num is not None:
        print(f"Next series episode: #{ep_num}")
    print(f"Next: write lines in {proj / 'script.json'}, then run tools/render_cinema25d.py {proj} --stage audio")


if __name__ == "__main__":
    main()
