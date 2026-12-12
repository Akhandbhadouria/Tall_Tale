#!/usr/bin/env python3
"""Scaffold a new World3D film project (code-built 3D world, stick-figure cast, anime-scenes nature,
Lemo-Opuscar blueprint explainer; bean-stickman cast, script-driven locations, action-synced camera -
the look of projects/ricochet-shot, for any topic).

    .venv/bin/python world3d-pipeline/tools/new_world3d.py <slug> --title "My Story" [--topic "..."] [--template story|boulder]

Creates projects/<slug>/ with:
  story.json       the film: set, cast, props, beats (acts + shots per narrator line), explainer, thumbnail
                   (spec: world3d-pipeline/STORY.md; full example: world3d-pipeline/examples/ricochet-shot/)
  script.json      narrator-only script (house pacing: speed 1.14, narrator 1.22, gap .10, lead .12, outro .60)
  sfx.json         SFX cue list (-> data/cues.json at the words stage)
  TREATMENT.md     Lemo-Opuscar treatment to fill in before writing the script
  film.js          the generic story runtime (engine/story.js); hooks for anything bespoke
  references/ props/ tools/ ...
--template boulder copies the hand-directed boulder film instead (physics + bespoke choreography).
Existing projects are never touched; an existing <slug> folder is refused.
"""
import argparse, json, pathlib, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
KIT = ROOT / "world3d-pipeline" / "kit"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug"); ap.add_argument("--title", default=None); ap.add_argument("--topic", default="")
    ap.add_argument("--template", default="story", choices=["story", "boulder"])
    a = ap.parse_args()
    proj = ROOT / "projects" / a.slug
    if proj.exists():
        raise SystemExit(f"{proj} already exists - pick a new slug (existing projects are never overwritten)")
    for d in ("references", "props", "data", "audio", "assets", "review", "renders", "tools"):
        (proj / d).mkdir(parents=True)
    tpl = KIT / "templates" / a.template
    for f in tpl.iterdir():
        shutil.copy2(f, proj / f.name)
    for f in ("build_dual_audio.py", "mix.py"):
        shutil.copy2(KIT / "tools" / f, proj / "tools" / f)
    script = json.loads((proj / "script.json").read_text())
    script["title"] = a.title or a.slug.replace("-", " ").title()
    if a.template == "story":
        script["topic"] = a.topic
    (proj / "script.json").write_text(json.dumps(script, indent=1))
    tr = proj / "TREATMENT.md"
    if tr.exists():
        tr.write_text(tr.read_text().replace("<Title>", script["title"], 1))
    subprocess.run([sys.executable, str(ROOT / "world3d-pipeline" / "tools" / "render_world3d.py"), str(proj), "--stage", "sync"], check=True)
    print(f"NEW: {proj}\nnext: TREATMENT.md -> script.json + sfx.json -> --stage props,audio,words,mix -> story.json -> probe/sheet -> qa -> render -> thumb\n"
          f"  (see world3d-pipeline/STORY.md)")


if __name__ == "__main__":
    main()
