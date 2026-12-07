# Toon Sets: recipes

There are two kinds of recipe here. **Built recipes** are in `kit/src/engine/sets/recipes/`: call one with a seed to
get a `SetBuild`. **Composition recipes** are blueprints for locations that aren't built yet. Write them as a new
`recipes/<name>.ts` that returns a `SetBuild`, add it to `engine/sets/index.ts`, and check it in SetLab before using
it in a film.

## Built recipes

### `buildTrench(scene, seed = 7)`: WWI front line (refs 8–15)
- **Layout:**
  - The trench runs along -z from the origin to `END = -60`.
  - The parapet top is `TOP = 1.7`, the half-width is 0.9, and the floor is duckboards.
  - On each side is a cratered mud field: 90 craters, with puddles in them.
- **Dressing:**
  - Timber and wicker revetments with posts, and sandbag parapets.
  - Crates labelled S.A.A. and RATIONS, a barrel, a ladder, periscopes, and a lantern with a PointLight.
  - A "PICCADILLY CIRCUS" trench sign, barbed wire, a pole line, bark stumps, and 160 debris pieces.
  - A sandbag traverse closes the far end.
- **Far:** a `ruins` skyline with a spire and chimneys, `hills`, and three smoke columns.
- **Marks:** `trench`, `trenchFar`, `parapet`, `field`.
- **Cams:**
  - `trenchLow` looks down the duckboards (fov 62).
  - `overTop` looks over the parapet at the field (fov 60).
  - `wideHigh` is the plain with the trench as a line (fov 55).
- **Looks:** `golden` (GOLDEN_HAZE, home), `day` (PAINTED_DAY), `dusk` (STORM_DUSK, lantern on).
- **Moves:** the smoke columns.

### `buildStation(scene, seed = 3)`: station module (refs 1–6)
- **Layout:**
  - A 4 × 2.7 m box from z 3 to −4, with riveted metal walls and a checker floor.
  - A hatch to a blue-lit corridor, chamfered beams, and a grate strip.
- **Dressing:**
  - A porthole with a painted Earth.
  - A shelf with cups, a toothbrush and a towel, a mirror cabinet, and an h2o wave `Screen`.
  - A FLUSH LOG checklist, a status `Screen` with a MET clock, conduit, a handrail, stowage bags, a locker, an
    extinguisher, a hazard band, a vent, and a "MODULE 4 - HYGIENE" label.
- **Light:**
  - An overhead panel with a SpotLight.
  - A porthole fill and an under-shelf LED strip.
  - All scaled by `practicals(look.lamp)`.
- **Marks:** `centre`, `hatch`, `shelf`.
- **Cams:**
  - `corner` is low and wide, with the hatch and porthole both in frame (fov 64).
  - `shelf` is a dressing close-up (fov 50).
- **Looks:** `dark` (INT_PRACTICAL, home), `bright` (INT_BRIGHT).
- **Moves:** the screens (the MET clock ticks, the wave scrolls).

### `buildStreet(scene, seed = 11)`: city street (refs 16–18)
- **Layout:**
  - An asphalt road along -z with painted markings, and a cross street at z = −14.
  - Pavements and kerbs on both sides.
- **Buildings:**
  - Brick and plaster `building()`s with window reveals, sills and cornices.
  - Storefronts with striped awnings and lit signs.
- **Dressing:**
  - A mast arm with traffic heads and a "5th AVE" street sign.
  - A SPEED LIMIT sign, street lamps, and low-poly trees.
- **Far:** a `city` skyline with a landmark tower.
- **Marks:** `kerb`, `crossing`, `pavement`.
- **Cams:**
  - `kerbLow` is the street running to the tower (fov 66).
  - `facadeUp` looks up a facade against the sky (fov 66).
- **Looks:** `day` (HARD_DAY, home), `dusk` (STORM_DUSK: windows and lamps on).

### `buildOrbit(scene, seed = 5)`: low orbit (refs 2, 4, 7)
- **Planet:** a `Planet` with radius 220 under the hull, tilted so the equator faces the camera.
- **Hull:** a bevelled hull with 16 lit windows, an orange trim line, a "LODESTAR" decal, solar wings and tanks. It
  is a set piece: swap in the story's vehicle.
- **Effects:** sparkles near the lens, and the SPACE rig (a nebula and three sizes of stars).
- **Cams:**
  - `hullWide` puts the limb low in frame (fov 52).
  - `planetCurve` shows the hull small over the curve (fov 60).
- **Moves:** the planet turns, the clouds drift, the hull yaws slowly, and the sparkles twinkle.

## Composition recipes (blueprints)

Each blueprint lists the shell, the 6–15 story props, the far layer, the light and what moves, plus the tested
framing to start from. Keep every rule in SKILL.md section 1.

### Mission control (refs: the toilet story's ground control)
- **Shell:**
  - A 12 × 8 m room with a `carpet` floor (scale 0.8), and walls of `quilt` or `perforated` panels.
  - A dark ceiling with recessed light strips.
- **Props:**
  - 2–3 tiered desk rows, made of `rbox` with bevel 0.03 and laminate `wood`.
  - Consoles with a small `Screen('text')` each, and chairs.
  - A front wall: a big `Screen('map')` flanked by a `Screen('clock')` (MET) and a `Screen('alert')`.
  - Cables, mugs, a flag and a mission patch `decal`.
- **Light:** `SCREEN_ROOM`. The wall screens are the key (a RectAreaLight or a PointLight row at the wall), the
  desks get small cool pools, and `lamp` 1.
- **Moves:** every screen ticks. The alert screen blinks on the beat of the shock.
- **Cams:** from behind the last row, looking down at the wall (fov 60, eye 1.6 m), and a desk close-up (fov 48).

### Dugout cutaway (a WWI shelter)
- **Shell:**
  - A cut through the ground with a `strata` face (earth layers), a timber-propped ceiling, and a plank floor.
  - The open side faces the camera (a cutaway). The top layer shows the field surface with sandbags.
- **Props:** bunks, a table with a candle, maps, a field telephone, a stove pipe through the roof, and crates as
  seats.
- **Light:** `INT_PRACTICAL` with a candle and lantern PointLight (decay 2, warm). The outside rig sits above the cut
  (GOLDEN_HAZE or STORM_DUSK).
- **Moves:** candle flicker (`lamp` × `1 + 0.08*noise1(t*7)`), and dust `Sparkles` in the lamp beam.

### Sniper camp, bivouac or tent line
- **Shell:** `terrain` with `grass` and `mud` patches, and `canvas` tents (a cone or ridge geometry with a
  `surface('canvas')`).
- **Props:** a low `sandbagWall`, crates, a rifle rack, a camp fire with a `SmokeColumn` and a PointLight,
  scattered logs (`bark`), and a camouflage net (a `wire` grid).
- **Far:** `forest` skyline, tinted deep into the haze.
- **Light:** `GOLDEN_HAZE` (dawn) or `STORM_DUSK` with the fire as the practical.

### Police station or civic front
- **Shell:** the street recipe's `building()` with a `stone` or `brick` facade, steps (`rbox`), and columns.
- **Props:** `sign('POLICE', {bulbs: true, glow: 1.5})` over the door, a blue lamp, parked cars as rounded boxes, a
  bench, a noticeboard `decal`, and bins.
- **Light:** `HARD_DAY`, or `STORM_DUSK` at night with the sign as the hero glow.

### Factory, port or rail yard
- **Shell:** a `concrete` yard with `asphalt` lanes, and corrugated `metal` sheds (metal at scale 0.6, rotate).
- **Props:** `pipe` runs, stacked containers made of bevelled boxes in 3 tints, a crane gantry, oil `barrel`s,
  pallets, and rails as two thin boxes on sleepers placed with `scatter`.
- **Far:** an `industrial` skyline and 2 `SmokeColumn`s (dark, rate 0.04).
- **Light:** `HARD_DAY`, or `STORM_DUSK` with sodium lamps (`#ffb050`).

### Village road or countryside
- **Shell:** `terrain` with gentle hills (`h = 0.6*sin(x*0.07)+...`), a `cobbles` or dirt road, and `grass` fields.
- **Props:** a `poleLine` along the road, fences (a `scatter` of posts plus `wire`), a well, a cart, hay
  (`wicker` / `burlap`), and 2–3 houses (`plaster` + `wood`).
- **Far:** `hills` + `forest`.
- **Light:** `PAINTED_DAY`.
- **Moves:** clouds (`wind` 0.02), and smoke from one chimney.

## Writing a new recipe: checklist
- [ ] Return a `SetBuild` with `marks`, at least 2 `cams` (one wide, one close), a home `look`, `far`, `practicals`,
      and `update`.
- [ ] All placement goes through `rng(seed)` / `scatter`. No `Math.random`.
- [ ] Every surface is a `surface()`. Every box is an `rbox`. UVs are in metres.
- [ ] 6–15 story props, with key nouns on signs, decals or screens.
- [ ] Near, mid and far layers, with the far layer on layer 1 and tinted by `look.far`.
- [ ] At least one emissive practical, and one glossy or wet surface.
- [ ] Something moves in `update(t)`.
- [ ] Closed ends (no open floor or wall edges in any cam).
- [ ] Added to SetLab `SEGMENTS`, stills rendered, `qc_sets.py` passing (with `--kind ext` for exteriors).
