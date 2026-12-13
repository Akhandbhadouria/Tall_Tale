# story.json — a whole World3D film from one spec

`engine/story.js` reads a project's `story.json` and builds the film:
- the cast are bean stickmen (engine/bean.js): big drawn faces, painted-on clothes, hats, acted to the narrator's words;
- the locations follow the script (western town, mine, room, anime village), all built in code, several per film;
- characters use hand props (guns, food, tools) with effects (muzzle flash, ricochets, sparks, hats knocked off);
- the camera follows the script: every narrated action gets the shot that shows it, cut on its word, framed wide enough to read;
- outdoor films open on a tilt-shift miniature, a Lemo-Opuscar device;
- a cyanotype **blueprint** lies in the world and draws the concept while the narrator explains it.

`film.js` only creates `new StoryFilm(hooks)`. Anything bespoke goes in the hooks.

There are three worked examples:
- `projects/ricochet-shot/`: mine + western town, eating, loading, a ricochet shot that knocks a hat off, the planner camera, a blueprint.
- `projects/crooked-scale/` (also in `world3d-pipeline/examples/crooked-scale/`): a balance scale with props on a beam, a swap and a crash, and the explainer. It is entirely story.json.
- `projects/boulder-world3d/`: the hand-directed original, with physics. Use `--template boulder` for that style.

## Timing refs (`at`)
| Ref | Meaning |
|---|---|
| a number | seconds; inside a beat, counted from that line's start |
| `"L3"` or `"L3+0.4"` | the start of narrator line 3, plus 0.4 s |
| `"E3"` | the end of line 3 |
| a word: `"crashed"` or `"crashed+0.3"` | the first spoken word that matches, at or after the beat's line start (from `data/words.json`) |

Always lock actions to words; that is what makes the acting land on the narration.

## Top level
```jsonc
{
  "sets": [                                        // the script's locations, all built in code; the first is where line 0 starts
    { "id": "mine", "preset": "mine", "shafts": [3], "zFrom": -30, "zTo": 24, "width": 5 },
    { "id": "town", "preset": "western", "shops": ["SALOON", "BANK"], "streetHalf": 5.5 },
    { "id": "home", "preset": "room", "width": 9, "depth": 8, "wall": "#7d9a8a" },
    { "id": "farm", "preset": "village", "area": [0, 0] }   // the anime village: painted trees, grass, clouds, poles
  ],
  "climax": 5,                    // line index: adds a strong wind gust there
  "cast":  [ ... ], "props": [ ... ], "beats": [ ... ], "fx": [ ... ],
  "explainer": { ... }, "thumbnail": { ... }
}
```
Pick the presets the script names: a western story gets `western` (false-front shops, boardwalks, barrels, cacti,
telegraph poles, red mesas, a mine portal at local z -58), a mine gets `mine` (rock tunnel, timber frames, rails,
flickering lanterns, a light shaft; bright entrance at `zTo`), an indoor scene gets `room`, the countryside gets `village`.
Each set has its own coordinates (`at`, `to`, `via`, `place` are local to the beat's set) and its own mood
(light, fog, sky), which switches with the camera. A single `"set": {...}` (old style) still works.
- **village:** road along z through x ≈ 0; houses at x ≈ −9; fences at |z| > 6; sheet default `[0.2, 8.5]`.
- **western:** street along z, |x| < 5.5; shop fronts at |x| ≈ 7, porch posts at |x| ≈ 4.7; sheet default `[0, 12]`.
- **mine:** tunnel along z, |x| < 2.5, rails at x = 0; sheet default near the entrance.

## Cast (bean stickmen)
The cast is `BeanStick` (engine/bean.js), drawn from the channel's reference frames: a big white round head with a
thick dark outline and a drawn face (heavy-lidded oval eyes, bold brows, open mouth with teeth and tongue, sweat drops),
a coloured bean-shaped body with the clothes painted on, thin dark stick limbs, small boots, and a hat.
```jsonc
{ "id": "dusty", "set": "mine", "at": [1.0, 3.0], "face": "red" | degrees, "mood": "smug",
  "height": 1.75, "bulk": 1.0, "belly": 0,
  "outfit": { "type": "shirt|plaid|vest|sweater|overalls", "color": "#3fa7a0", "color2": "#8a5a32",
              "belt": true, "buckle": "gold|silver", "suspenders": true, "holster": true, "tie": "#..", "bandana": "#.." },
  "hat": "cowboy|miner|beanie|top|cap|bowler|none", "hatColor": "#efe2c0", "hatBand": "#6b4a2e",
  "hair": "fringe|spiky|bun|pony|none", "hairColor": "#2a2433",
  "mustache": true, "goatee": false, "beard": false, "stubble": false, "bow": false,
  "pose": "sit", "on": "crate" }          // optional opening pose (sitting on a prop)
```
- Give every character a different shirt colour and hat; the hat is what the eye reads first.
- A miner hat has a lamp; a beanie gets a hair fringe; a shot can knock a hat off (see `shoot`).

**3D wardrobe (preferred for new films):** give a character `"style"` instead of `outfit` and it gets real clothes
(engine/wear.js): a jacket or coat shell over the body with lining, lapels, collar, buttons, pockets, cuffs and fabric
texture (twill, tweed, pinstripe, camo, leather, fur, knit, silk...), sleeves on the arm bones, trousers on the leg bones,
boots, gloves, belts, scarves, capes, armour, satchels. Styles follow the 15-style clothing route:
`S01` explorer · `S02` scientist · `S03` detective · `S04` tycoon · `S05` worker · `S06` soldier · `S07` king ·
`S08` villain · `S09` professor · `S10` pilot · `S11` pirate · `S12` ninja · `S13` cowboy · `S14` monk · `S15` tech hero,
plus `PRISONER`, `GUARD`, `WARDEN`. Fields given on the cast entry (`hat`, `hatColor`, `hair`, `mustache`, `glasses`,
`goggles`, `eyepatch`, `scar`, `visor`, `wear: {...}`) override the style's own.
```jsonc
{ "id": "frankie", "style": "PRISONER", "at": [5.6, 31.6], "height": 1.72, "stubble": true }
```

## Props
- Prison kit (engine/prison.js): `shed`, `shedwall` (tip it over with a `rot` key), `stonecell` (barred window),
  `cellbars` (`steel: true` for polished), `hole` (in a wall), `rope`, `bag`; hand props `hacksaw`, `knife`, `spoon`.
- Prison sets: `yard` (walled yard, tower, wire), `cellhouse` (two-tier cell block back to back, gun gallery whose
  floor `height()` lifts guards to 4.2 m, mess hall with tear-gas canisters), `bay` (island, lighthouse, sweeping
  searchlight, animated water, a city across the bay; mood key `sunColor` tints the sun).
- Framing in 9:16: the horizontal field of view is ~0.56 x the vertical one, so a two-shot needs its pair within ~2 m
  at 6-8 m, the camera square-on to the line between them. Give `dolly-in` an `amount` (0.1-0.25), or it runs past the subject.
- For cuts on words instead of one travelling take per set: top-level `"camera": { "cuts": "auto" }`.
- **Kit Sculta props:** `cottage`, `fence`, `cart`, `well`, `crates`, `lever`, `fulcrum`.
- **Procedural set props:** `box`, `crate` (with `text`), `sack`, `ball`, `rock`, `plank`/`beam` (with `pivot`),
  `weight`, `stand`, `post`, `barrel`, `orecart`, `plate` (a steel plate for ricochets), `bottles`, `coin`, `sign` (`text`).
- **Hand props** (held in the fist, pointing along the forearm): `revolver`, `rifle` (two hands), `bullet`, `bread`,
  `apple`, `mug`, `bottle`, `pickaxe`, `lantern`, `moneybag`, `dynamite`, `book`, `letter`. Give them `"hidden": true`:
  they appear when a character grips them.
- Every prop takes `"set"`. `rot` is degrees about y, or `[x, y, z]` degrees.
- To add new Sculta props, put them in `props/*.sculta`, list them in `"extraProps"`, then run `--stage props`.

```jsonc
{ "id": "beam", "kind": "beam", "at": [0.3, 0], "y": 1.13, "size": [2.1, 0.07, 0.18], "pivot": -0.35, "rot": 0,
  "look": [0.35, 0, 0],                         // where insert shots aim, relative to the origin
  "keys": [{ "at": "crashed", "rot": [0, 0, -24], "dur": 0.3, "ease": "drop" },
           { "at": "L7", "to": [1, 2] }, { "at": "L8", "pos": [x, y, z] }, { "at": "L9", "hide": true }] }
{ "id": "plate", "kind": "plate", "set": "town", "at": [5.04, -0.52], "y": 1.35, "rot": -90, "size": [0.8, 0.6] }
```

## Beats: one per narrator line
```jsonc
{ "line": 3, "set": "town",                                  // the location from this line on
  "place": { "red": [-3, 12, "dusty"], "dusty": [1.5, -6, "red"] },   // teleport at the line start: [x, z, face]
  "acts": [ { "who": "red", "do": "load", "prop": "gun", "bullet": "round", "rounds": 3, "at": "loaded-0.3" } ],
  "shot": "auto" }                                           // or omit: the planner shoots what the line says
```
**Actions (`do`):**
- **Moving:** `walk` and `run` (`to`: [x, z] or an id, which stops 0.9 m short; optional `via`, `then` to face something, `look`).
- **Body:** `kick` (front kick at the word), `climb` (hand over hand; lift the root in a `film.js` hook).
- **Standing:** `idle`, `look`, `talk` (`to`), `point` (`target`), `wave`, `nod`, `shake_head`, `think`, `cross`, `proud`, `shrug`, `facepalm`.
- **Big reactions:** `cheer`, `jump`, `laugh`, `shocked`, `sad`, `angry`, `scared`, `hands_up`, `hide`/`duck`, `fall`.
- **Sitting:** `sit` (`on`: a prop id); any upper-body action with `"on": "crate"` stays seated (eat, talk, shocked, drop...).
- **Props:** `push` (`target`), `pull`, `work`, `swing` (a pickaxe), `pick`, `put` (`place`), `crouch`, `carry`, `give` (`to`), `drop`, `throw` (`to`, `arc`).
- **Hand props:** `hold`, `draw` (from the hip), `eat`/`drink` (bites, chewing), `load` (`bullet`: a bullet prop fed
  from the belt, `rounds`), `aim` (`target`), `holster`,
  `shoot` (`target`: a character, prop or [x, y, z]; `via`: ricochet points [[x, y, z], ...]; `hits`: the spoken word for each
  impact, e.g. `["bounced", "knocked+0.1"]`, so the bullet arrives exactly on the word; aiming at a character with a hat knocks the hat off).
  A shot gives a muzzle flash, a glowing bullet with a streak, sparks and dust and a bullet hole at each ricochet, a camera kick.

An action lasts until the character's next action. Every action takes a `face`: `neutral`, `happy`, `smug`, `worried`,
`sad`, `angry` (gritted teeth, anger mark), `shocked` (O mouth), `strain`, `think`, `excited`, `laugh`, `confused`,
`proud`, `scared` (sweat), `cool` (heavy lids), `chew`; or an object such as `{ "smile": .5, "brow": -.3, "sweat": 1 }`.

**The camera follows the script** (engine/cinema.js + the planner in story.js). With no `shot`, every action gets the
shot that SHOWS it, cut on its word, with an angle, lens and move chosen from the action and the emotion:

| action / emotion | shot, angle, move |
|---|---|
| first appearance | `full` or `track` with a `tilt-up` reveal that settles |
| `walk` / `run` | `track` alongside (40 mm) |
| `talk` | `medium`, slow `dolly-in` |
| `load` with a bullet | `macro` on the gun (100 mm, side-on), then `hands` with a `dolly-out` |
| `draw`, `eat`, `drink` | `hands`: hands + face (60 mm) |
| `aim` | `ots` toward the target, long lens, creeping `dolly-in` |
| `shoot` | low `medium` that accelerates in → `follow` the bullet → `ricochet` → `impact` (snap in, settle) |
| `point` at something | `medium` arc → whip pan to an `insert` / `close` on the target |
| `look` at something | `pov` through the character's eyes |
| angry / proud / smug / laughing | low angle (power); scared / sad / hiding: high angle (weakness) |
| shocked | fast `dolly-in` (expo ease) that settles and holds on the face |
| sad | slow `dolly-out`; thinking: slow `dolly-in` |
| sit / fall / jump | `full` with `crane-down` / `crane-up` |
| a new set | `establish` with `crane-down` (outdoor) or `dolly-in`; line 0 outdoors opens on a `tilt` miniature |

**One take per location (default, `"camera": {"cuts": "set"}`):** the camera never cuts inside a set. All its
framings (planner or hand-directed, the oscilloscope included) become ONE continuous move: the camera glides from
framing to framing on an arc, each glide landing on its word; its length grows with the distance (0.8-2.4 s), a long
travel dollies along while the view leads to the new subject, and a jump to a far subject is a whip pan (motion
blur, the camera turns in place). The only cuts are the changes of location (a 2-set story has 1 cut). Framings
held under 1 s fold into their neighbour. `"cuts": "auto"` restores the older behaviour (same-subject takes of up
to ~7 s, `"take": true` to join hand-directed shots).
**Collision-aware takes (cartoon-shorts-kit integration):** every glide of a take is sampled every 0.08 s before
rendering. If the camera would enter a solid, or a wall would hide the subject for 0.3 s or more, that glide becomes
an intentional cut. A line that re-places people (`place`) opens on a cut, so nobody pops on camera. Every shot also
gets a slow two-sine arc drift (±4°), so no frame is dead; turn it off with `"drift": 0` on a shot.
**Checks (`--stage check --seconds 30 --label X`):** the kit's camera checker (cuts budget, still frames, roll),
contact checker (planted feet, clearance), hit scan (cast inside solids, as the camera sees it) and flicker/pop scan
(on `review/preview/X/*.mp4`, captions masked). Intended events go in the project's `checks.json`, each with a `why`
(`hits_planned`, `flaws_planned`, `cuts_intended`). See `kit/engine/skills/csk-integration/SKILL.md`.
**Sound sync:** hits in `sfx.json` (slam, thud, boom, crash, punch, pop...) kick the camera; a `whoosh` on a cut
turns it into a whip pan. Cuts shorter than 0.9 s are merged (the bullet chain is exempt).
**Never in the way:** before rendering, each shot picks ONE swing around its subject that keeps every character,
prop and wall out of the line of sight for the whole shot (no mid-shot jumps); inside walls the lens widens to
hold the framing instead of zooming in.

**earshot SFX (default for new films):** `sfx.json` cues can name a real designed sound from earshot
(github.com/Leonxlnx/earshot, MIT, installed in `.venv-earshot`): `{"word": "kicked", "n": 0, "offset": 0.1,
"sound": "break/crate", "level": -9, "type": "slam"}`. `sound` is an earshot id (`earshot sounds` lists 900+), `es`
is a description in words instead (pick ids: free text guesses can miss), `dur`/`len` set and trim the length (beds
like `waves/rocks` loop), `level` is the peak in dB, and `type` still drives the camera kick. Takes are cached in
`audio/sfx/`. Install: `uv venv .venv-earshot --python 3.12 && uv pip install -p .venv-earshot earshot`.

**Shots (`type`)** when you direct by hand: `tilt`, `establish`, `wide`, `full`, `medium`, `close`, `low`, `high`,
`hands`, `macro` (`prop`), `two`, `group`, `ots` (`on`: [from, to]), `pov` (`on`: [who, what]), `track`, `orbit`,
`insert` (a prop), `follow`, `ricochet`, `impact`, `crane`, `pos` (explicit `pos` + `look`).
**Every shot is fully defined by:**
- position + target: the type, `on`, `az` (degrees around the subject's facing), `side`, `dist`, `size` (metres of
  picture height), `height`, `angle` (`low` / `high` / `eye`);
- trajectory: `move` = `dolly-in`, `dolly-out`, `truck-left`, `truck-right`, `arc-left`, `arc-right`, `pan-left`,
  `pan-right` (a reveal that lands on the subject), `tilt-up`, `tilt-down`, `crane-up`, `crane-down`, `static`;
  `amount` scales it (1 = default; moves are deliberately small: no zooming);
- lens: `lens` in mm (defaults per type: establish 24, full 35, medium 50, close 75, macro 100, ots 85) or `fov`;
- duration: `at` (start, a word) until the next shot; `take: true` joins it to its neighbours;
- easing: `ease` = `sine` (default), `inOut`, `out`, `expoOut`, `in`, `linear`; `settle` (0..1): the move finishes
  by that fraction and the camera holds still (handheld fades) on the expression or reveal;
- transition: `"in": "whip"` whip-pans into the shot with motion blur.

`--stage shots` writes `review/shots.json` with every shot's position, target, move, angle, lens, duration, easing,
transition and its start / middle / end camera, and prints the list. Read it next to the contact sheet.

**Light on the cast:** heads, clothes and hats are physically lit (bright on the sun side, soft shade, a sheen and
sky reflections); cloth colours are lifted toward white so they read (`outfit.light`, default 0.24). Reflections
come from the painted anime sky, never the hot physical sun. **Shapes:** no head or body is a perfect sphere/bean:
`head` = `egg`, `jowly`, `tall`, `wide`, `bean`, `round` (or `{sx, sy, sz, egg, jaw, lean}`), `body` = `bean`,
`pear`, `barrel`, `slim`, `broad`; left out, each character gets its own from its id.
**Sky (anime-clouds skill, engine/clouds.js):** cerulean overhead to green-cream horizon, a sun of three soft glows
and a cream disc, towering painterly cumulus with shoulders behind the hills, flatter clouds higher up, and soft
cloud-shadow bands gliding over the ground.
**Look:** Neutral tone mapping keeps the cartoon colours saturated; each set has a grade (`mood.grade`: sat,
contrast, warm, lift, vig) and a sky (`mood.skyCols`). A thin-lens depth of field focuses on the subject: long
lenses and close subjects soften the background like the reference frames (`grade.dof` scales it).
Sets and props use painted materials with bump (engine/matlib.js: wood grain boards, rock slabs, desert sand with
outlined pebbles, blued / brass / iron metal) and ink outlines that match the characters.

## Explainer (optional): Lemo-Opuscar Tablet Sketch (preferred), Oscilloscope Math or Blueprint
Use an explainer only when the payoff needs a piece of logic; most films have none.
`"style": "tablet"` (engine/tablet.js, Lemo style `ipad-sketch`, grammar only): the frame pinches in to ONE cream
drawing page. Graphite pencil (grain-broken, slight wobble, finished marks never boil) goes down first; flat colour
blocks follow, shifted down-right off the line, ragged, multiplied under the pencil and revealed in back-and-forth
strokes. Coral is the explaining colour (arrows, dims, balloons, ticks), mustard sits under the title's key word
(`titleKey`) and the verdict. The canvas moves like two fingers on glass (one gesture per line, 1–4° turns, a
punch-in on the verdict), a clean stylus rides the mark being made, and the page dissolves back into the 3D world
at the end (`hold` s after the last explainer line). Same items as the blueprint (1200×2000 canvas units), plus:
`fill` (colour block under a `box` / `circle` / filled `line`), `refill` + `refillAt` (re-register the colour when
the thing changes), `stop` (leave a block half coloured), `shadeFill` (a darker second block), `light: true`
(construction pencil) and `{ "type": "blob", "pts": [...], "fill": "#hex", "outline": false }` (a colour block of
any shape). The verdict is written as `status: <from>` struck through, then `<stamp>` on a mustard block, circled.
`"style": "scope"` (default): a tall CRT oscilloscope stands in the set at `at` [x, z] (set-local), facing `face`
degrees (default: the nearest character). Its phosphor screen draws the same items as the blueprint: beam-green
trace with a white-hot core and bloom, dotted graticule, monospace readouts (CH1 / TIME/DIV, RUN -> STOP at the
verdict), serif-italic title, amber only for measurements (`dim`, `arc`, `balloon`, `cross`, `check`, short labels
like θ; force with `"amber": true|false`), and the verdict locked in an amber cursor box. It powers on (dot -> line
-> picture) as the explanation starts and switches off after it; the one-take camera pushes into the screen and
back out to the story. `"style": "blueprint"` keeps the cyanotype sheet lying at `sheet`.
```jsonc
"explainer": { "lines": [6, 7, 8], "sheet": [0.2, 8.5], "title": "The Crooked Scale", "subtitle": "Fig. 1 - ...",
  "items": [ { "at": "trick", "type": "line", "pts": [[480,712],[430,1000]] }, { "line": 7, "at": "twice", "type": "formula", "s": "1.40 ÷ 0.70 = ×2" }, ... ],
  "verdict": { "fields": [["project","market scale"],["owner","bram"],["checked by","mira"]], "field": "status",
               "from": "fair & honest", "stamp": "crooked", "at": "paid" } }
```
The sheet canvas is 1200 × 2000 px with y pointing down. Lay it out like this:

| Area | y range (px) | Contents |
|---|---|---|
| Header | up to ~230 | title and subtitle |
| Formula | ~330 | the big formula |
| Diagram | 380–1150 | the drawing |
| Notes | 1250–1600 | `note` items, numbered and placed automatically |
| Title block | 1700+ | the verdict fields and stamp |

**Item types:**
- **Drawing:** `line` (`pts`, `lw`, `dash`), `circle` (`c`, `r`), `arrow` (`from`, `to`), `box` (`x`, `y`, `w`, `h`), `hatch`, `ground` (`y`), `cross`, `check`, and `stick` (a B1 stick figure: `x`, `y` = the feet, `h`, `pose` = `stand|point|push|cheer|think|shrug`, `flip`, `label`).
- **Words and labels:** `text` (`s`, `x`, `y`, `size`, `align`), `formula` (`s`, `y`), `dim` (`a`, `b`, `off`, `label`), `balloon` (`n`, `x`, `y`, `to`, `label`), `note` (`s`).
- **Counting labels:** inside a `label` or `s`, `{1.40}` counts up from 0 while the item draws.

Items draw in drafting order at their word: outlines first, then detail, dimensions, balloons and notes. `"line": n` makes an item's word search start at line n.

The camera reads the sheet from straight above:
- the whole sheet on the explainer's first line;
- then, for each later line, a frame around what that line draws;
- a cut on the downbeat to the title-block stamp at the verdict.

The stamp gets a camera shake. Add a `silence` cue in `sfx.json` before it (Lemo near-silence).

## fx and thumbnail
```jsonc
"fx": [{ "kind": "shake", "at": "crashed+0.3", "amp": 0.06 }, { "kind": "dust", "at": "crashed+0.3", "pos": [1.7, 0], "n": 90 }],
"thumbnail": { "at": "knocked+0.4", "set": "town", "cam": [x, y, z, lookX, lookY, lookZ, fov], "headline": ["HE SHOT", "THE WALL!"] }
// at: seconds | L5+3.0 | E5 | a spoken word; cam is in the named set's coordinates (omit set for world coordinates)
```
`--stage thumb` makes the thumbnail:
1. it renders the posed world fresh at 1080 × 1920 from the hero `cam`, without captions;
2. it adds a dark gradient at the top and a two-line Inter-Black headline (white, then yellow);
3. it saves the result to `renders/thumb_<slug>.jpg`.

It is never a video frame. Probe candidate cameras with `?cam=` first.

## Hooks (`film.js`)
```js
new StoryFilm({ afterBuild(W, ctx, film) { /* add meshes, physics bindings */ },
                frame(t, W, ctx, film) { /* per-frame extras */ } })
```
The hooks receive `W`, which holds:
- `terrain`;
- `cast[id]`: `.ch` is the BeanStick, `.home` its start position; `W.sets[id]` the locations, `W.shotsFired` the baked shots;
- `props[id]`: `.o` is the 3D object;
- `wind`, `trees`, `bp` (the Blueprint), `director` and `dust`.

## Effects: debris and pop

`fx` also accepts `{"kind": "debris", "at": "kicked+0.55", "pos": [x, z], "type": "brick|plank|stone", "n": 12, "dir": [0,0,1], "speed": 2.2, "up": 2.6, "y": 0.5}`
(outlined chunks that fly, bounce and settle) and `{"kind": "pop", "at": "...", "pos": [x, z], "y": 1.0, "size": 1.2}` (a cartoon
impact star, 0.45 s). Visual rules for sets, materials, light and framing: `kit/engine/skills/visual-quality/SKILL.md`.
