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

## Props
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

**The camera follows the script.** With no `shot`, the planner cuts on each action's word to the shot that SHOWS it:

| action | shots |
|---|---|
| `walk` / `run` | `track` alongside |
| `load`, `draw`, `eat`, `drink` | `hands`: the hands and the face together |
| `aim` | `ots` from the shooter to the target (long lens when far) |
| `shoot` | `medium` on the shooter → `follow` the bullet → `ricochet` (behind the target looking back at the plate) → `impact` |
| `throw` | `medium` → `follow` the prop |
| `point` at something | `medium` → `insert`/`close` on what is pointed at |
| reactions (laugh, shocked, sad...) | `close` |
| sit, hide, fall, swing, push | `full` (the whole body) |
| a prop key in the line | `insert` on the prop |
| a new set | `establish` (outdoor sets open line 0 with a `tilt` miniature) |

Cuts closer than 0.7 s are merged (the bullet chain is exempt). Framing is by what must be seen: `close` ≈ 1.5 m of
picture height, `medium` 2.6 m, `full` 3.8 m, `wide` 6.5 m (scaled with the character's height); `size` overrides.

**Shots (`type`)** when you direct by hand: `tilt`, `establish`, `wide`, `full`, `medium`, `close`, `low`, `high`,
`hands`, `two`, `group`, `ots` (`on`: [from, to]), `track`, `orbit`, `insert` (a prop), `follow`, `ricochet`,
`impact`, `crane` (the last shot), `pos` (explicit `pos` + `look`).
Modifiers: `move` (`push` default, `pull`, `left`, `right`, `orbit`, `rise`, `fall`), `side` (1 / −1), `az` (degrees
around the subject's facing), `dist`, `size`, `fov`, `at`.

The camera swings around the subject by itself whenever a character, prop or wall would block it (`"clear": false`
turns that off), and it stays inside the tunnel / room walls.

## Explainer: the Lemo-Opuscar Blueprint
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
