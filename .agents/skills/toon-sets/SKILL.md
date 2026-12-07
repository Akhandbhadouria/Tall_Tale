---
name: toon-sets
description: Build the environment behind a Toon Film shot (sets, skies, far layers, light rigs, set animation) to the reference channel's standard. Use it for scene-specific 3D backgrounds in the Remotion + three.js toon kit, including a new location for a script, a look per story beat, a set that reads empty, flat, blurry or generic, and the background QC gate. Characters, wardrobe and character animation are out of scope (see the toon-film STYLE.md and src/engine/toon.ts).
---

# Toon Sets: reference-grade backgrounds for Toon Films

This skill makes the **world** behind the cast. It does not make the cast. It is a reverse-engineering of 18 reference
frames from three viral 3D storytime Shorts (a space-station toilet, a WWI trench "strangest tree", a city street
"spike effect"). Their measured numbers are in `reference/targets.json`, and what they share is in
`reference/ANALYSIS.md`. Three parts carry the look into code:

| Part | Where | What it is |
|---|---|---|
| Components | `kit/src/engine/sets/` | surfaces, painted skies, a planet, props, screens, far layers, light rigs, height fog |
| Recipes | `kit/src/engine/sets/recipes/` + `RECIPES.md` | four built locations (trench, station, street, orbit), plus how to compose new ones |
| QC gate | `tools/qc_sets.py` | measures a still against the references and names each fault in plain words |

**This is the default for every Toon Film** (AGENTS.md, letsgo Step 5). The kit's template film (`films/main`) is
already wired: `PaintedSky`, height fog, `Look.paint/hfog/far`, `World.far/update`, reference-band grades.
**Worked example in a real film:** `projects/the-bridge-trap-v3` (`src/films/main/world.ts` `buildCanyon()`,
`looks.ts`), the bridge story rebuilt on these parts: cliff walls, plateaus, river, two dressed yards, mesa far layer.

The test bench is the `SetLab` film (`kit/src/films/setlab/`). Every recipe, tested camera and rig is in it. It
passes the gate 11/11.

> **Scope:** environments only, meaning ground, walls, architecture, props, sky, far layer, weather, light, fog,
> grade, and the things that move in a set. Characters, faces, wardrobe and acting live in toon-film `STYLE.md` and
> `toon.ts`. Leave room for the cast: every recipe has `marks`, the places where feet go.

Paths: `kit` = `.agents/skills/faceless-shorts/styles/toon-film/kit`. Inside a project, the same files are in
`projects/<slug>/src/engine/sets/`, because `tools/new_toon_film.py` copies `kit/src`.

---

## 1. The look, reverse-engineered (the rules)

Each rule is a number or a mechanism, not an adjective. The QC gate checks the ones marked ✔.

1. **Real materials at toy scale.** Every surface is a painted texture (`surface()`) with colour, bump and
   roughness, and UVs in metres. Never use a flat colour on anything bigger than a hand. Every box is bevelled
   (`rbox`, r 0.02–0.35), because bevels catch the light and are half the "3D toy" read. Proportions are real-world
   metres (a door is 2.0 m, a trench is 1.7–1.9 m deep, a storey is 3.2 m). The cartoon is in the shapes, not the
   scale. ✔ acutance, local_contrast
2. **One hard key, near-black shadows.** One directional sun or practical does the modelling. Shadow maps are
   4096. Blacks sit at p3 ≈ 0.02, so the grade `lift` is 0.015–0.04, never the 0.07–0.11 past looks used. Fill comes
   from the hemisphere light and the PMREM env, never a second key. ✔ range
3. **Practicals glow.** Lamps, screens, windows, trim lines and portholes are emissive, with a `PointLight`
   (decay 2) where the glow should pool. Bloom thresholds are tuned so only practicals and the sun bloom. Each
   recipe's `practicals(k)` scales them all at once from `look.lamp`.
4. **Three depth layers, haze on the far one.** Near is a dressed edge of set inside 2 m (a post, a sandbag, a
   kerb, a shelf). Mid is the action. Far is a `Skyline` silhouette, smoke or a planet, colour-only (layer 1, no
   ink), tinted towards the fog by `look.far.k`. Height fog (`hfog`) keeps the low air thicker. ✔ haze_contrast
   (`--kind ext`)
5. **Painterly skies.** `PaintedSky` gives domain-warped clouds with sun-lit rims and shaded bellies, a sun glow,
   a horizon haze band, and in space, three sizes of stars and a nebula. A sky is never a flat gradient. Coverage
   follows mood: 0.35 fair, 0.6 broken, 0.85 storm.
6. **A wide, low, moving lens.** Vertical fov is 55–75 for establishing frames and 45–55 for close and medium
   shots. The eye height is low (0.75–1.5 m), looking slightly up at big things. The camera never sits still: at
   least a slow push plus a gimbal drift (see SetLab `frame()`).
7. **Dense story props.** Each place has 6–15 props that say what the place is (S.A.A. crates, a periscope, a
   FLUSH LOG, a speed sign). They cluster at the edges and leave the middle for the cast. No ninth of the frame is
   empty. ✔ edge, dead_cells, edge_max_cell
8. **In-world text.** Signs, decals, labels and screens carry the story's key nouns (`sign`, `decal`, `Screen`).
   This is the channel's "in-world signs for key nouns" rule, and it is also detail.
9. **Glossy and wet accents.** Puddles (`puddle()`, roughness 0.04), checker floors, metal and glass reflect the
   env and the practicals. Every set has at least one reflective surface.
10. **The set moves.** Smoke rises, screens tick, clouds drift, sparkles twinkle, the planet turns, lamps flicker.
    Everything moves through `update(t)`, deterministic in `t`.
11. **Grade bands.** Saturation is 0.3–0.6 (the median is 0.385). Contrast and range are 0.7–0.95. `sharpen` is
    0.4–0.75: the final-pass unsharp mask recovers the crisp texture read the references have at 1080 px. ✔ sat,
    acutance

**Hard rules for code:**
- **Never use `Math.random`.** Use `rng(seed)` everywhere, including canvas painters. Renders must be identical
  frame by frame and run by run.
- Seeded scatter (`scatter`, a Poisson-disc spread) plus per-instance tint, scale and rotation. Never place the
  same prop at a regular interval, because the gate's `repeat` check catches tiling.
- Sky, far silhouettes, smoke and sparkles go on **layer 1** (colour only). Solid set goes on layer 0 (ink).
- Close any open end of a set. A floor or wall that stops in view shows a white line of sky. End it with a
  traverse, a filler strip or a wall (see trench `END`).
- Signs face the camera (+z by default). Check that nothing shows its back.

## 2. The workflow: from a script to a finished set

1. **Read the script beat by beat.** For every location write one line: *where*, *when (era)*, *time of day or
   mood*, and *the 3–5 story nouns* that must be visible.
2. **Pick or compose a recipe** with the adaptation table (section 3). If a built recipe fits, reuse it with a new
   seed and new sign text. Otherwise compose one from components (section 4, `RECIPES.md`). A new recipe returns a
   `SetBuild`.
3. **Pick a rig per beat** (section 3, "mood → rig"). The channel default runs day → sunset → night, so blend
   between rigs with `blendLook(a, b, k)` across the turn.
4. **Frame from the tested cams** (`build.cams`). Start every shot from one and move it. Add new cams only after
   checking them in SetLab.
5. **Dress the story.** Add the 3–5 story nouns as props and signs, near the marks, readable at 540 px wide.
6. **Look at it in SetLab** before it goes in a film. Add `[recipe, cam, look]` to `SEGMENTS` and render stills
   (section 6).
7. **Run the QC gate** and do one fix round per failure, using the "fix" column of section 6. Then use it in the
   film.

## 3. Adapting to the script

**Location → recipe, rig, far layer**

| Script says | Recipe | Home rig | Far `Skyline` kind |
|---|---|---|---|
| trench, front line, no man's land, WWI/WWII field, dugout | `buildTrench` | `GOLDEN_HAZE` / `PAINTED_DAY` | `ruins` + `hills`, smoke columns |
| spaceship, station module, cockpit, airlock, hygiene bay, lab | `buildStation` | `INT_PRACTICAL` | none (porthole Earth) |
| orbit, spacewalk, launch, satellite, planet | `buildOrbit` | `SPACE` | `Planet` |
| city street, crossing, downtown, shopfront, traffic | `buildStreet` | `HARD_DAY` | `city` + a landmark |
| mission control, newsroom, war room, control room | compose: carpet + Screens | `SCREEN_ROOM` | none |
| village, farm, countryside, road | compose: terrain + grass + `poleLine` | `PAINTED_DAY` | `forest` / `hills` |
| factory, port, rail yard | compose: concrete + pipes + crates | `HARD_DAY` / `STORM_DUSK` | `industrial` + smoke |
| camp, tent, bivouac, sniper nest | compose: canvas + sandbags + crates | `GOLDEN_HAZE` | `forest` |
| police station, office, hospital front | compose: street `building()` + `sign({bulbs})` | `HARD_DAY` | `city` |
| canyon, gorge, cliff, desert, quarry, bridge over a river | compose like bridge-trap-v3 `buildCanyon()`: displaced `cliff` walls, `terrain` plateaus, glossy river | `HARD_DAY` / sunset | `mesa` + `hills` |

**Mood or beat → rig**

| Beat | Rig | Why |
|---|---|---|
| normal life, the setup, the hook in daylight | `HARD_DAY` / `PAINTED_DAY` | hard key, saturated sky, crisp |
| nostalgia, the calm before, a reveal at the end of the day | `GOLDEN_HAZE` | low warm sun, cream haze, lilac clouds |
| threat, rain, the turn, the shock | `STORM_DUSK` | heavy cover, cold low key, lamps on |
| inside, at night, a secret | `INT_PRACTICAL` | dark shell, pools of practical light |
| inside, procedural, clinical | `INT_BRIGHT` | an even overhead, bright floor |
| tension in front of screens | `SCREEN_ROOM` | the screens as the key, cool blue room |
| space, awe, isolation | `SPACE` | one hard sun, black sky, nebula |

**Lessons from the bridge rebuild:** mud puddles read as black holes behind the cast (use dry `concrete` for yards);
`strata` is a soil cutaway, so use `cliff` for rock walls; a dense set at the busy limit goes over when the blacks
deepen (enlarge cobbles or tiles with `scale`); `sharpen` 0 on tilt-shift miniatures; keep the cast's ground flat.

**Era dressing:** the era goes in props and text, not in the grade. WWI means burlap, timber, wire and stencilled
crates. Modern means signage, traffic heads and screens. Future means quilt panels, perforated metal and LED trim.
The rig follows the time of day.

## 4. Components (API reference)

All of these are exported from `engine/sets` (`import { … } from '../../engine/sets'`).

**Surfaces** (`surfaces.ts`): `surface(kind, opts)` returns a `MeshStandardMaterial` with colour, bump and
roughness.
- Kinds: `metal checker mud strata cliff carpet quilt perforated concrete asphalt canvas bark wicker`, plus paint.ts kinds
  `brick plaster cobbles tiles wood stone burlap grass slabs`.
- Opts: `base seed rough bump grime tint rotate scale wet alt metalness roughK`. `scale` < 1 gives a finer pattern.
  `wet` makes everything glossier. `grime` darkens the bottom.
- `puddle(tint)` is a mirror-glossy water material. Use it on mud, in craters and in gutters.

**Skies** (`skies.ts`):
- `PaintedSky` is a drop-in for the film's `Sky`, with the same uniforms plus `.paint(SkyPaint)`.
- `SkyPaint` fields: `cover lit body shade swirl scale sunDir sunCol sun haze hazeK nebula nebA nebB starDensity wind`.
- `Planet({radius, sunDir, seed})` gives land, ice, drifting clouds, a terminator and a fresnel limb.
  `update(t)` turns it.

**Props** (`props.ts`):
- Geometry and placement:
  - `rbox(w,h,d,mat,parent,x,y,z,r)` is a bevelled box.
  - `mesh(geo,mat,parent,x,y,z)` adds a mesh.
  - `projectUVs(geo)` gives box-projected UVs in metres.
  - `scatter({seed,n,x,z,min,scale,keep})` returns Poisson `Spot`s, each with `p rot s tint r`.
- Built props:
  - `sandbagWall({from,to,courses,seed,ragged})` is an instanced running bond of six deformed bag shapes.
  - Also `crate(size,seed,label)`, `barrel(seed,color)`, `duckboards(at,len,w,seed)`, `pipe(pts,r,mat)`.
  - Lines: `wire(a,b,sag,mat)`, `poleLine({from,dir,count,spacing,wires})`, `barbedWire(from,to,seed)`.
- Text:
  - `sign(text,{w,h,ink,bg,border,glow,bulbs,depth})` is a framed sign. `bulbs` gives a marquee border.
  - `decal(text,w,h,ink)` is stencilled text on a surface.
  - `labelTex(...)` returns the canvas texture both use.

**Screens** (`screens.ts`): `new Screen({kind,w,h,color,lines,value,glow,draw})`.
- Kinds: `alert clock wave map text feed`. It redraws each frame from `t`, with scanlines, a bezel and an emissive
  surface.
- Call `screen.update(t)` in the set's `update`.
- Helpers: `met(t)` gives a mission clock, `sevenSeg()` draws seven-segment digits.

**Far layer** (`far.ts`):
- `Skyline({kind,radius,height,arc,seed,centre,windows,base})` is a silhouette band (kinds `city ruins industrial
  forest hills mesa`); `setTint(sil, haze, k,
  windows)` recolours it.
- `SmokeColumn({at,height,width,wind,color,seed,rate})` rises, bends and thins.
- `Sparkles({box,count,size,color,seed})` gives dust, glitter or sparks.
- Each one's `update(t)` goes in the set's `update`.

**Rigs** (`rigs.ts`):
- `SetLook` = the film `Look` + `paint` + `hfog/hfogTop` + `far`.
- Presets: `HARD_DAY GOLDEN_HAZE PAINTED_DAY STORM_DUSK INT_PRACTICAL INT_BRIGHT SCREEN_ROOM SPACE` (all in `RIGS`).
- `SetStage(scene, renderer)` owns the hemi, key, fog, painted sky and env, and `apply(look, camPos, t)` sets them
  every frame.
- `adoptHeightFog(root)` must run once after the set is built.
- `blendLook(a,b,k)` blends two looks.

**Build helpers** (`build.ts`):
- `SetBuild {root, marks, cams, look, looks, far, practicals(k), update(t)}` is the contract every recipe returns.
- `CamSpot {pos,tgt,fov}` is one tested framing.
- `terrain(w,d,seg,h(x,z))` is displaced ground with UVs in metres.

**Core** (`engine/core.ts`): `Grade.sharpen` (0 by default, so old films are unchanged) is the final-pass unsharp
mask. Set rigs use 0.4–0.75.

## 5. Using a set in a film

The SetLab film (`kit/src/films/setlab/index.ts`) is the smallest working example. In a project's `film.ts`:

```ts
import { buildTrench, SetStage, adoptHeightFog, blendLook, GOLDEN_HAZE, STORM_DUSK } from '../../engine/sets';

// build once
const stage = new SetStage(scene, core.renderer);   // replaces the film's own Sky, hemi, key and fog
const set = buildTrench(scene, 7);
adoptHeightFog(scene);                              // after the set (and the cast) are in the scene

// every frame
const look = blendLook(GOLDEN_HAZE, STORM_DUSK, beatK);   // a look per story beat
set.practicals(look.lamp);
set.update(t);
for (const f of set.far) f.setTint(look.far.sil, look.fog, look.far.k, look.far.windows);
stage.apply(look, camera.position, t);
core.collect(scene);                                // Core keeps one material swap list: collect before view()
core.view(scene, 1, { clear: new THREE.Color(look.clear), ink: look.ink, bloom: look.bloom, bloomThreshold: look.bloomThreshold, ... });
core.finish({ ...DEFAULT_GRADE, ...look.grade });   // carries sharpen
```

- A `SetLook` has every field a film `Look` has, so it can be a shot's `look` directly. A film that keeps its own
  lights can use only the set (`build…`) plus `PaintedSky` in place of `Sky`.
- Place the cast on `set.marks`. Start each shot from `set.cams[name]` and move it (push, crane, orbit). Keep the
  channel's 12–19 cuts a minute.
- Keep the cast's tint and ink as the toon-film STYLE says. This skill does not touch them.

## 6. Quality control (the gate)

Render stills from the kit, without captions:

```bash
node scripts/stills.mjs 60 150 240 --id SetLab --nocaps --out out/setlab
```

Then run the gate (from the repo root):

```bash
.venv/bin/python .agents/skills/toon-sets/tools/qc_sets.py .agents/skills/faceless-shorts/styles/toon-film/kit/out/setlab
```

- Add `--kind ext` for exteriors (this adds the haze check), `--json out.json` to save the numbers, and `--crop
  x0,y0,x1,y1` for a screenshot. The exit code is 1 if any frame fails.
- For a film, render its stills (with `--nocaps`, or let the gate mask the caption band at 62–78 %) and point the
  gate at them.
- Each metric is measured at 540×960 with the top 6 % and the caption band masked. The bounds come from the 18
  references (min/max ± 10 % of the spread).

| Metric | Fails when | Means | Fix |
|---|---|---|---|
| `range` (p97−p3) | too low | flat light, lifted blacks | lower `grade.lift` (≤ 0.04), raise `key`, lower `hemi` |
| `local_contrast` | too low | no modelling, no texture tone | stronger key angle, more `bump`, darker grime, raise `contrast` |
| `edge` | outside the band | too bare or too busy | add or remove story props, change surface `scale` |
| `dead_cells` | > 1 | a ninth of the frame is a flat fill | dress it: a prop, sign, texture, deeper cloud `shade`, a far silhouette, or reframe |
| `edge_max_cell` | too high | one area is noise (wire mesh, fine tiles) | coarser `scale`, fewer scatter items, move the camera |
| `acutance` | too low | blurry textures, soft frame | `grade.sharpen` 0.5–0.75, a bigger texture canvas, check DOF `aperture` |
| `sat` | outside 0.3–0.6ish | neon or grey | `grade.sat`, the base colours in the painters |
| `repeat` | too high | a visible tile or a copy-pasted row | `scatter` jitter, `rotate`, a larger `tile`, per-instance tint |
| `haze_contrast` (`--kind ext`) | > 1.0 | the far layer is as crisp as the near | raise `far.k`, `fogDensity` or `hfog` |

`--kind ext` assumes the top third of the frame is the distance. Use it on level or downward exterior frames only.
An upward shot with near things high in frame (SetLab's street `kerbLow`, where the traffic sign is up top) scores
about 1.06 whatever the fog does, so judge its haze by eye.

**Eye checks the numbers can't do** (look at the contact sheet: `python scripts/sheet.py out/setlab out/sheet.jpg`):
- no white seams or open ends of a set, and no z-fighting (a porthole, a decal);
- signs read and face the camera, and the text is the story's nouns;
- the cast's marks are clear, with props on the edges and not over the faces;
- nothing floats or sinks (posts at ground height), and proportions are believable;
- the sky has shaped clouds, and the far layer is softer than the near;
- each frame has at least one glow and one reflection.

Fix round: one round per failing frame, then re-run the gate. Log what changed in the project's `TREATMENT.md`
(lemo-opuscar), next to the shot.

## 7. Known limits

- The far layer is a painted cylinder. Keep cameras inside its radius, and don't orbit wider than its `arc`.
- `PaintedSky` follows the camera, so its parallax is zero, by design (the sky is infinitely far). Parallax comes
  from the near, mid and far set layers. Push and crane moves show it best.
- Hazy golden skies sit near the `dead_cells` limit. If a hazy frame fails, deepen the cloud `shade` and `body`
  first (that fixed SetLab f0150), then reframe.
- The QC numbers are aimed at these references' look (lit 3D toon storytime). They are not general image-quality
  scores.
- The reference frames themselves are not stored in the repo, only their measurements (`reference/targets.json`)
  and descriptions (`reference/ANALYSIS.md`). To recalibrate on new references, run `qc_sets.py <folder>
  --calibrate`.
