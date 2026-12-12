# World3D — code-built 3D films

A separate, reusable pipeline that makes a **genuine 3D animated film**: every frame is a real three.js
scene (terrain, props, characters, physics bodies, sky, lights, shadows) seen through a moving 3D camera.
Reference images are measured, never shown. Nothing here changes the Cinema 2.5D, Toon Film or Tall Tale
pipelines; it only reads `tools/render_cinema25d.py` (`do_words`) and the repo's `node_modules/three`.

Worked example: `projects/boulder-world3d/` — *The Idiot Who Moved a Giant Boulder*.

## Story films (default): any topic -> story.json -> film

`new_world3d.py <slug> --title ... --topic ...` scaffolds a **story project**. Its `film.js` is the generic runtime
`engine/story.js` (`StoryFilm`), and you direct the whole film in `story.json` (spec: [`STORY.md`](STORY.md)):
- sets: the script's locations (western town, mine, room, anime village), several per film;
- props, including hand props (guns, food, tools);
- the bean-stickman cast (`engine/bean.js`);
- beats, meaning acts and faces locked to spoken words;
- shots: planned automatically from each line's actions, kept clear of occluders;
- fx;
- the Lemo-Opuscar blueprint explainer;
- the thumbnail.

Examples: `examples/ricochet-shot/` (the current default look, rendered in `projects/ricochet-shot/`) and `examples/crooked-scale/` (village, older cast spec). `--template boulder` gives the
hand-directed boulder film with BoneDry physics instead. `--stage thumb` renders the bespoke thumbnail.

## Look (v2 defaults)

- **Cast: bean stickmen** (`engine/bean.js` `BeanStick`): big white round heads with a thick ink outline and a drawn
  face (lidded oval eyes, bold brows, teeth and tongue, sweat drops), a coloured bean body with painted-on clothes,
  thin ink limbs, boots, hats and facial hair. Same skeleton, IK and acting API as `Character`. The boulder film still
  uses `StickFigure` (`engine/character.js`).
- **Locations** (`engine/sets.js`): western town, mine tunnel, interior room, each with its own light and fog mood.
- **Camera** (`engine/cinema.js`, planner in `engine/story.js`): lenses in mm, dolly / truck / arc / pan / tilt /
  crane / whip / POV / macro moves, easing with settle holds, continuous multi-framing takes, angles from emotion,
  sfx-synced kicks and whips, one clearance swing per shot; `--stage shots` writes the shot list.
- **Look** (`engine/dof.js`, `engine/matlib.js`, `engine/boot.js`): Neutral tone mapping, per-set grade and sky
  colours matched to the channel's reference frames, thin-lens depth of field, whip-pan blur, procedural wood /
  rock / sand / metal materials with bump maps, ink outlines on sets and props, detailed hand props.
- **Nature: anime-scenes skill** (`engine/animeNature.js`, engine bundled read-only into `engine/anime.bundle.js` from
  `kit/anime-src/entry.ts` with esbuild): its painted trees stood up as camera-facing cards with layered wind, toon
  grass in its palette with flowers and gust sheen, painterly cumulus cards, a cerulean-to-cream sky, layered hazy
  hills, utility poles with galloping wires. One `AnimeWind` field drives grass, trees, flowers and wires.
- **Lemo-Opuscar devices** (`TREATMENT.md` first): tilt-shift miniature opening (`tilt: 1` on a shot drives the
  grade pass's blur band + saturation, people in stepped time) and the **Blueprint** sheet (`engine/blueprint.js`):
  a cyanotype sheet in the world that draws itself in drafting order with live dimensions, balloons, notes and a
  title-block verdict stamp. Fonts: OFL Caveat + Noto Sans in `engine/fonts/`.

## Workflow

| # | Step | What runs | Output |
|---|------|-----------|--------|
| 1 | Reference images | any image model, 2–4 stills of the location | `references/*.png` |
| 2 | Environment analysis | `--stage refs` (`tools/analyze_refs.py`) + written notes | `references/analysis.json`, palette swatch |
| 3 | 3D world construction | Sculta props (`--stage props`), procedural terrain/sky/vegetation/PBR textures in `kit/engine/world.js`, `textures.js` | `assets/props/*.glb` |
| 4 | Physics | BoneDry `simulate_2d` (`--stage physics`, `tools/mechanics.py`) | `data/physics.json`, `mechanics/pry_contact.png` |
| 5 | Character animation | `kit/engine/character.js` (bone rig, face rig, 2-bone IK) + `motion.js` (planted-foot gait, blended action timelines) driven from `film.js` | — |
| 6 | Camera direction | `kit/engine/camera.js` Director: per-line shots with dolly / orbit / crane / tracking, handheld noise, impact shakes | — |
| 7 | Lighting | Sky + PMREM IBL, shadowed sun that follows the action, fog, AgX tone map, bloom + grade | — |
| 8 | Rendering | headless Chrome (ANGLE Metal GPU) via CDP, deterministic `renderAtTime(t)`, parallel workers | `renders/<slug>.mp4` |
| 9 | Visual validation | `--stage sheet` / `probe` (look), `--stage qa` (locked regression checks), `--stage lookdev` (Jolteon path-traced reference) | `review/` |

Audio follows the house standard: Kokoro `am_michael` narrator, `speed 1.14` / narrator `1.22`, gap `0.10`,
lead `0.12`, outro `0.60`, one-word captions at `y 0.84`, mix at −14.2 LUFS with SFX cues.

## Commands

```bash
bash world3d-pipeline/tools/setup_engines.sh                       # clone Sculta/BoneDry/Jolteon at pinned commits
.venv/bin/python world3d-pipeline/tools/new_world3d.py my-story --title "My Story"
P=projects/my-story; R=world3d-pipeline/tools/render_world3d.py
.venv/bin/python $R $P --stage refs       # after dropping stills in references/
.venv/bin/python $R $P --stage props
.venv/bin/python $R $P --stage physics
.venv/bin/python $R $P --stage audio && .venv/bin/python $R $P --stage words && .venv/bin/python $R $P --stage mix
.venv/bin/python $R $P --stage probe --times 3,12.5,24      # quick look while directing film.js
.venv/bin/python $R $P --stage sheet --step 2               # mandatory QA sheet
.venv/bin/python $R $P --stage qa                           # regression checks must pass
.venv/bin/python $R $P --stage render --workers 2           # -> renders/my-story.mp4
.venv/bin/python $R $P --stage lookdev --times 5,24         # optional: GLB export + Jolteon path trace
```

After editing anything in `kit/engine`, run `--stage sync` to copy it into the project.

## Engines — what each one is actually used for

- **Sculta** (`vendor/sculta`, WASM via Node): Sculta-Pipe DSL → strict, watertight GLB props
  (`kit/props/*.sculta`: cottage, fence, cart, well, crates, lever pipe, fulcrum stone). Material names in
  the DSL are re-dressed with the engine's PBR sets at load time. DSL notes: `#` comments, list
  comprehensions only over `range(...)`.
- **BoneDry** (`vendor/bonedry`, WASM): XPBD rigid-body physics in the action plane. Findings that shaped
  `mechanics.py`: `part_edge` ground only collides with circles, so ground is a chain of static slabs;
  `joint` must follow `rig_2d`; `actuate` does not drive joints inside `simulate_2d`, so a person's effort
  is a weighted contact body (mass = effort N / g) pressing the lever end. The film binds the boulder,
  lever and hand to the simulated tracks frame by frame, and the terrain is built from the same ground
  profile so contact in 3D is exact.
- **Jolteon** (`vendor/jolteon`, Rust): physically based path tracer used as a lookdev oracle.
  `--stage lookdev` exports the posed scene (camera included) to GLB at chosen times and path-traces it.
  It has no prebuilt binaries; `setup_engines.sh` builds it when `cargo` is present (needs ~3 GB free).
  Without it the stage still exports the GLBs and says how to finish.

## Regression checks (`tests/regress.py`)

Each check locks a fix made during QA so it cannot silently come back:

- `props.built` — every Sculta source has a strict-built GLB
- `physics.penetration / travel / settled / road_cleared` — no ground penetration, a real move, at rest at the
  end (the film once froze the boulder mid-roll), clear of the road
- `timing.*` — lines ordered and non-overlapping, words inside the film, mix length = film length
- `camera.above_terrain / outside_solids` — sampled every 0.25 s in the real scene: camera ≥ 0.25 m above
  ground and never inside a prop, character or the boulder (ray-parity test on watertight meshes). This
  caught cameras inside cottages, crates, the lead character and the boulder during development.
- `render.format / duration / loudness` — 720x1280, 30 fps, H.264 + AAC, −14.2 LUFS ± 1

## Determinism

`film.frame(t)` is a pure function of time: seeded noise only, physics pre-simulated, no wall clock. Frames
render out of order across workers and any single frame can be re-rendered exactly (`--stage probe`).
