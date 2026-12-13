---
name: csk-integration
description: How World3D uses the cartoon-shorts-kit (github.com/WinkLore/cartoon-shorts-kit) without replacing its own engine — the kit's checkers (camera, contacts, hits, flicker), its planted-feet and swing rules, its face-change-inside-a-blink rule, and the collision-aware continuous camera built to pass them. Use when checking a World3D film for pops, teleports, sliding feet, cast inside walls, dead or jerky camera, or flicker; when tuning the camera to cut less; or when porting more kit parts.
---

# cartoon-shorts-kit inside World3D

The kit is a Remotion + react-three-fiber project with flat 2D "card" characters. World3D is plain three.js with 3D
BeanStick characters, painted PBR sets and its own director. The two engines are **not merged**: the kit stays a
vendored, untouched clone (`vendor/cartoon-shorts-kit`, MIT, gitignored), and only its pure, engine-free parts are
ported as adapters. World3D keeps its sets, materials, clothes, cast and camera vocabulary.

## Setup (once per machine)

```bash
git clone https://github.com/WinkLore/cartoon-shorts-kit vendor/cartoon-shorts-kit
```

```bash
cd vendor/cartoon-shorts-kit && npm install && node scripts/fetch_assets.mjs && npm run check
```

The flicker scan and hit scan run with the repo's `.venv` python (numpy, Pillow).

## What was taken, and where it lives

| Kit part | World3D adapter | Why |
| --- | --- | --- |
| `checkers/camera_check.ts` | `kit/engine/csk/camcheck.js` (esbuild, types stripped) | Measures cuts against a budget (12/min), dead frames (< 0.5 px/f), roll, field of view, screen speed per shot. |
| `checkers/contacts.ts` core | `kit/engine/csk/contacts.js` | Planted feet (sink, slide per frame) and clearance between bodies. |
| `checkers/hit_scan.py`, `flaw_scan.py` | run in place from the vendor folder | Cast inside solids as the camera sees them; flicker and pop events on the rendered video. |
| `cam_dump.cjs` format | `boot.js` `window.__dump`, `render_world.mjs --dump` | Per-frame camera, feet, bodies, declared cuts and HIT lines, without rendering pixels. |
| `motion.ts` swing `sin(π·q^0.8)` | `motion.js` `gait` | The foot leaves the ground early; it now also reaches its mark before it drops, so it never skids on landing. |
| planted feet during acts | `motion.js` `planted()` | Acts that give no feet keep both feet where the act began while the body leans and lunges. |
| `faceChange` | `motion.js` `blendStates` | A big eye change happens inside a quick blink; the mouth lands after the eyes. |
| camera rules (no dead frames, cut budget) | `camera.js` drift, `story.js` `joinTakes` | A slow two-sine arc on every shot, and one take per set that cuts only where a glide would hit a wall. |

## What was not taken, and why

- **Card characters, `skeleton.ts`, `ink.ts` outlines:** World3D's 3D BeanStick cast with clothes and its inverted-hull
  outlines are richer. The kit's cards always face the camera, which is why its shots look from behind and flat.
- **`sea.ts`, `light.ts`, sky:** World3D's water, sky and lighting already match the target reference better; the kit's
  sets read grey and bland next to it. Kept as reference only.
- **`rope.ts` and `cloth.ts`:** no rope or flag appears in Alcatraz's first 30 s. They are the next candidates for the
  escape-rope beat (catenary plus sway shader) and a yard flag.
- **Remotion timeline:** World3D renders through its own CDP frame loop; one scene graph, one director, one timeline.

## The check loop

1. `render_world3d.py <proj> --stage preview --seconds 30 --width 480 --height 854 --label iN`
2. `render_world3d.py <proj> --stage check --seconds 30 --label iN --width 480 --height 854`
3. Read `review/check/iN/csk_report.txt` and `flaw_report.txt`. Open the `flaws/flaw_XX.jpg` sheets and look at them.
4. Fix the engine or the story, re-run, and keep every version (labels are never reused).

The camera, hit and contact checks need no pixels (`--dump`), so they take about 2 minutes. The flicker scan needs the preview.

## Intended events: `checks.json` in the project

Some events are meant to happen: a wall kicked down, a hole bursting open, a blueprint page panning, a story time-jump.
List them in `projects/<slug>/checks.json`, each with a `why`. The report prints them, so they stay visible:

```json
{
 "hits_planned": [{"who": "frankie", "t": [16.8, 17.4], "piece": ["solid10", "solid13"], "why": "crawls out through the hole"}],
 "flaws_planned": [{"t": [6.3, 8.0], "why": "shed wall kicked down: burst, planks, dust"}],
 "cuts_intended": {"max": 8, "why": "five places and two time-jumps in 30 s"}
}
```

Never use these entries to hide a defect. Mark an event planned only after you have looked at its frames.

## Lessons from Alcatraz (i1 → i3)

- **A `place` in the middle of a take is an on-camera teleport.** Either cut on that line (now automatic) or walk them.
- **Placing on the cut frame:** `place` keys sit at `base − 1e-5`, so the move lands on the same frame as the cut.
- **A glide that is clear of walls can still show only bricks.** The occlusion test (a wall between the camera and the
  subject for 0.3 s or more) halved the flicker and pop events (68 → 35 with the same planned list).
- **Stance feet:** blends must use the character's scale `k` everywhere, or feet toggle by a few mm per frame.
- **Residual slides of 5–10 mm/f** come from the sole rolling heel to toe (the dump measures the lowest point of a
  pitched 3D foot), not from skating. The kit's cards have flat feet, so its 4 mm limit is strict for 3D feet.
- **Run `node --check` on every edited engine file.** A syntax error in an ES module makes the page hang silently
  ("world never became ready").
