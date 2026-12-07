# Reference teardown: environments only (18 frames, Dec 2026)

Eighteen 9:16 frames from three stories of one reference channel (a space-station toilet story, a WWI "strangest
tree" story, a city story). Characters are ignored here. The frames themselves are not stored in the repo; the numbers
below were measured on them by `tools/qc_sets.py --calibrate` (crop to the video, 540x960, captions masked) and
live in `targets.json`.

## Per frame

| # | place | what makes the set work |
|---|---|---|
| 1 | station toilet (int) | dark riveted wall panels with bevelled seams and a slanted ceiling beam; one warm overhead pool on the back wall; checkerboard floor with a glossy grazing-angle reflection and hairline cracks; a drain grate strip; a porthole with Earth in it; a dense shelf (cups, toothbrush, towel); a checklist taped to the wall. Near-black shadows, specular highlights. |
| 2 | ship in orbit (ext) | deep navy-violet space, three star sizes, a faint nebula cloud; small Earth with an atmosphere rim; hard white sun from one side, dark hull side; rows of emissive warm windows; a glowing orange trim line; the ship's name painted on the hull; solar panels with cell lines. |
| 3 | comms panel (close) | macro on a console: a red alert screen that blooms, a 7-segment frequency readout, a live waveform, labelled knobs (VOL, FREQ) with rim light, toggle switches in a row, LEDs. Shallow depth of field, red/amber practicals against a dark plum body. |
| 4 | glass cockpit from above | god's-eye angle down into a faceted glass nose; seats with orange stripes; a dense field of sparkles (stars + glitter particles) over everything; cool blue fill, warm strip lights inside. |
| 5 | galley (int) | pale grey wall tiles with dark seams; a quilted diamond wall pad; a perforated floor; coloured stowage bags strapped up high; a live monitor showing another location; an in-world sign ("HEAD" with a pictogram); a porthole; soft even light but strong contact shadows under feet and furniture. |
| 6 | mission control (int) | a wall-sized world map screen with a glowing sine-wave ground track; a row of amber LED clocks with labels; consoles with name plates (CAPCOM); speckled carpet; glowing yellow floor rings; a bin with paper. Cool blue grade, screens are the light. |
| 7 | Earth from orbit | the planet fills the lower 60 %: clouds, green land, a bright blue atmosphere limb; the ship small on the curve; deep starfield above with a purple nebula smear. |
| 8 | the giant tree | a huge fibrous trunk with deep vertical bark grooves and wood chips flying; a painterly sky (big swirled clouds, warm low sun breaking through); a cratered mud field with water pools reflecting the sky; smoke columns and a ruined town on the horizon. |
| 9 | no-man's-land wide | sepia mud plain with craters whose rims hold pale water; telegraph poles receding with sagging wires; a smoke column; a ruined church on the horizon; low sun haze washing the far half; barbed wire and a ladder in the mid ground. |
| 10 | sniper post | soft pillowy sandbags filling the foreground; canvas bell tents, crates, a brazier, barrels in the mid ground; a warm low sun from behind-left; lavender clouds. |
| 11 | dugout cutaway | a cross-section: soil strata (dark crust, cracked clay, pebbly layers), a timber room with a bare bulb, plank walls, bunks, maps pinned up; the earth above fills half the frame. |
| 12 | trench walkway | duckboard floor running away, sandbag parapet, timber revetment, tall periscopes; a saturated blue sky with painterly clouds; warm bounce inside the trench, cool sky above. |
| 13 | dusk gun line | overcast blue dusk, a diagonal telephone wire, a field gun and sandbag ring lit by a warm lantern, cool ground; smoke drifting. |
| 14 | gun in the mud | wet mud with long specular streaks, shell casings scattered, a big spoked wheel, backlit smoke behind; cold palette. |
| 15 | trench with dummy head | burlap sandbags with stitching, a woven wicker revetment, bright hazy sky; the tree silhouette far away with a muzzle flash; wire field. |
| 16 | trench with crates | white sandbags, ammo crates as steps, a ladder; swirly blue sky; a smoking city skyline far left; the tree far right. |
| 17 | city crossing | brick and stucco buildings with window rows, a striped awning, traffic lights on a mast arm, street signs, a speed sign, a tower in the distance; crisp sun shadows across the crosswalk; saturated blue sky. |
| 18 | police department | a low angle up a teal brick facade: cornice lettering, a flag, a marquee banner ringed with bulbs, a fire escape, recessed soffit lights, big storefront windows reflecting the street. |

## What they share (the rules this skill turns into code)

1. **Real materials, toy proportions.** Every surface has a texture with a bump and a roughness that changes across it
   (gloss tiles, wet mud, dry plaster). Nothing is a flat fill. Edges are bevelled so they catch a highlight
   (sandbags pillow, panels have chamfers). Proportions are chunky: thick sills, big rivets, fat bolts.
2. **One key light, hard enough to cast shapes.** Sun or one practical sets the direction; shadows are crisp near
   their caster and fall to near-black (`p3` median 0.02: deeper blacks than our past renders, which lifted them to
   0.07-0.11). A soft coloured fill (sky blue by day, plum at night) keeps the shade readable, never grey.
3. **Practicals glow and bloom.** Screens, bulbs, windows and lamps are emissive above the bloom threshold and they
   light what's near them (a point light per practical, decay 2).
4. **Three depth layers, always.** A foreground element near the lens (sandbags, a console edge, a wheel), the
   action in the middle, a far layer with a silhouette (a skyline, a spire, smoke, a planet). Exteriors hand the far
   layer to the haze: the top third is softer and less saturated than the bottom (`haze_contrast` median 0.65).
5. **Painterly skies.** Big swirled clouds with lit rims and shaded bellies, never a bare gradient; space has three
   star sizes and a nebula.
6. **Wide lens, strong perspective.** Low and high angles at 18-28 mm equivalent (vertical fov 55-75 on 9:16);
   lines (duckboards, wires, poles, kerbs) run into the frame. Close-ups drop to 35-50 mm with shallow focus.
7. **Dense, story-specific dressing.** Each place carries 6-15 props that only belong there (a checklist, a
   CAPCOM plate, shell casings, a marquee). Detail: edge share median 11.6 % (6-21 %) with no flat ninth of the frame.
8. **In-world text.** Signs, labels, screens, decals name things (HEAD, CAPCOM, COMM 1, LODESTAR, DAYS SINCE LAST).
9. **Wet and glossy floors.** Checker tiles, mud pools and puddles reflect the sky or the lights: a cheap, strong
   depth cue.
10. **Motion in the set.** Smoke columns rise, wood chips fly, stars sparkle, screens animate, clouds drift.
11. **Grade.** Saturation 0.23-0.87 (median 0.39), contrast range p3→p97 at least 0.61 (median 0.81), the warm/cool
    split chosen per beat (warm key + cool shade by day, cool key + warm practicals at night).

## Measured gap: our past renders vs the references (qc_sets.py, 27 frames of 3 films)

| | refs | ours | fails |
|---|---|---|---|
| contrast range | 0.61-1.00 | 0.27-0.84 | 6 frames: lifted blacks, flat light |
| edge (detail) | 5.9-20.5 % | 1.7-22 % | 6 frames under 5 %: bare walls and ground |
| acutance | 1.47-3.03 | 0.56-2.9 | 5 frames: soft textures, too much DOF |
| dead ninths | 0 | up to 4 | 4 frames: empty sky or wall with no cloud, texture or prop |

These four are what the skill's rules, components and QC gate target first.
