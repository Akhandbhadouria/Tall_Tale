---
name: visual-quality
description: The World3D look — outlined toon cast inside painted PBR 3D sets, warm high-key light, readable vertical framing and cartoon impact FX. Use for every World3D film (it is on by default), when a film looks grey, flat, noisy or small-in-frame, or when adding new sets, props or effects to the engine.
---

# Visual quality: outlined toon cast in painted 3D worlds

This skill was derived by reverse-engineering a reference Short frame by frame (`projects/alcatraz/review/visual/REPORT.md`)
and validated in five preview iterations (`projects/alcatraz/review/preview/v0 … v5b`). Each iteration changed one system
and was checked side by side with the reference. The systems below are **engine defaults**: a new film gets them
without asking. Opt out per film only with a reason.

## 1. Design rules (what the eye must read at phone size)

1. **Characters are cartoons, the world is solid.** The cast uses flat toon shading with a thick navy ink outline. Sets,
   props and ground are physically lit (PBR), with painted, low-noise textures. Never invert this: a toon world loses
   depth, and a PBR cast loses the cartoon read.
2. **Cream heads, bold faces.** Heads are `#f6efdf`, toon-lit with a high ramp floor (`toonLo 0.84`), so they never go
   grey. Brows are thick and move a lot. Surprise turns the eyes into big googly whites (`wideEyes > 0.35`).
3. **One warm palette per set.** Brick red / orange / tan, warm sand `#caa57c`, cream plaster. Keep saturation moderate
   (grade `sat ≈ 1.0–1.05`). The warmth comes from the materials, not from the grade.
4. **Low-frequency variation, quiet high frequency.** Large soft blotches and per-brick colour shifts give the life.
   Fine grain and noise stay faint, because at 720 p they read as video noise.
5. **Cast fills the frame.** In 9:16, characters fill **40–90 % of frame height** in dialogue. A wide shot is allowed
   only as a short establishing beat. The horizontal FOV is ≈ 0.56 × the vertical FOV, so two-shots must be staged tight
   (≤ 1.5 m apart at 5 m).
6. **Cheat to camera.** Characters who talk to each other stand side by side, angled ~30° toward the lens
   (`place: {a: [x, z, 28], b: [x, z, -32]}`), not facing each other in profile. Never hold a line on the back of a
   head.
7. **Every action has an effect.** A kick, impact or hit gets a pop burst, debris of the right material, dust and a
   shake. Effects are short (0.3–0.6 s) and land on the word.

## 2. Implementation (engine modules)

| System | Module | Default | Notes |
|---|---|---|---|
| Toon cast + ink outlines | `toon.js` `inkify()` | on for every cast member (`story.js`) | `c.toon:false` or `look.toon:false` to opt out; `c.outline` / `look.outline` = px at 1920 tall (default 8) |
| Outlined props | `toon.js` `inkify(o,{toon:false})` | on for story props | `pr.outline:false` or `look.propOutline:false`; `pr.outlinePx` |
| Instanced outlines | `inkify(…,{instanced:true})` | debris, rubble | the outline shares the source `instanceMatrix` |
| Painted sand | `paint.js` `sandGround()` | yard ground | `base`, `seed`, `pebbles`, `vertexColors` |
| Cobbles | `paint.js` `cobbles()` | wall-foot walk | `palette: warm|grey`, `rows` |
| Bricks | `paint.js` `bricks()` | yard wall, buttresses, tower | `palette: red|tan|grey`, `holes`, `cracks`, `soot`, `mortar` |
| World-scale UVs | `paint.js` `planarUV(geo, size)` | all painted boxes | textures keep their real size on any box |
| Yard dressing | `prison.js` `yardDressing()` | on | crates, barrels, sandbags, bench, pump, bucket, brick rubble, planks; `o.dressing:false` |
| Contact shadows | `story.js` blob per cast member | on | `look.contact:false`; `c.blob` = opacity (0.42) |
| Soft sun shadows | `world.js` | PCF, radius 3.5, 12 samples, 4096 map | three r180+ removed PCFSoft; softness comes from `radius` |
| Debris | `vfx.js` `Debris` | fx `debris` | `type: brick|plank|stone`, `n`, `dir`, `speed`, `up`, `y` |
| Impact pop | `vfx.js` `Pops` | fx `pop` | `size`, `y`; billboard star + speed lines, 0.45 s |
| Dust / sparks / shake | `vfx.js`, `story.js` | fx `dust`, `sparks`, `shake` | as before |

**Outline shader.** BackSide shell, extruded in clip space along a smoothed normal (`onormal`). The width is in
screen pixels: `px · clamp(near / depth, 0.3, 1)` at a 1920-tall frame, so lines are constant on close-ups and thin
gracefully with distance. `near` is 9 for the cast and 14 for props. Flat cards and decals (thinner than 4 mm) and
transparent meshes get no shell. Use `userData.noOutline` / `keep` for interiors.

**Toon conversion.** `toonMat()` keeps map, emissive and transparency, and softens bump/normal (×0.35 / ×0.4). Metal
(> 0.5), glass, transmission and `userData.keepPBR` stay PBR, so reflections stay on metal, glass and water only.

## 3. Material presets

| Preset | Call | Use |
|---|---|---|
| Warm yard sand | `sandGround({ base: 0xcaa57c })` | courtyards, streets, desert |
| Red brick wall | `bricks({ palette: 'red', holes: 5, cracks: 4 })` + `planarUV(geo, 1.0)` | walls, towers (1 m tile = 4 × 12 bricks) |
| Clean brick | `bricks({ palette: 'red', holes: 0, cracks: 2, seed: 8 })` | buttresses, close walls |
| Tan / grey brick | `palette: 'tan' | 'grey'` | warehouses, industrial |
| Limestone block | `ashlar(0xd3bc96, { bh: 150, bw: 300 })` + `planarUV(geo, 1.3)` | cells, small buildings |
| Capstone | `ashlar(0xd2b892, { bh: 200, bw: 340 })` + `planarUV(geo, 1.4)` | copings, kerbs, sills |
| Cobble walk | `cobbles({ seed: 5 })` on a plane with `planarUV(geo, 2.2)` | wall foot, streets |
| Institutional paint | `paint(0xeee2c6, 0x6d9070)` | cream over sage interiors |

Ground and walls must not be the same value. Keep walls darker and more saturated (brick) than the ground (sand),
so the cast's silhouette sits on a clean mid-tone.

## 4. Light and grade presets (set `mood`)

- **Warm noon (exteriors):** `sunEl 40`, `sun 3.4`, `sunColor 0xfff1dc`, `hemi 1.9`, `hemiSky 0xdde8f6`, `hemiGround 0xc9a070`
  (sand bounce), `exposure 1.2`, grade `{sat 1.02, contrast 1.04, warm 0.04, lift 0.1, vig 0.16}`.
- **Warm interior:** `sun 1.25`, `hemi 1.4`, `hemiSky 0xfff4e2`, `hemiGround 0x8a7a62`, `exposure 1.16`,
  grade `{sat 1.04, contrast 1.06, warm 0.1, lift 0.06, vig 0.26}`.
- **Dusk (bay):** keep the set's own dusk mood. Do not brighten a story beat that is meant to be dark.
- A low sun (< 20°) gives long grey shadows that swallow the cast. Use it only for dusk beats.

## 5. Camera guidelines (9:16)

- Dialogue: `fov 38–48`, camera 4–7 m from the pair, eye height 1.6–2.1 m, `dolly-in` with `amount 0.1–0.2`
  (never without `amount`).
- Establishing: at most one per set, ≤ 2 s, then cut in on a word.
- Action: frame the effect and the actor together; the pop sits at the contact point, 1 m up.
- Use `camera.cuts: "auto"` so cuts happen on words. Real 3D moves only (dolly, arc, crane), never digital zoom.
- Check every new shot with `--stage probe --times …` before the sheet.

## 6. Render settings

- Final: `720x1280 @ 30`, supersampling `ss 1.5`, NeutralToneMapping, bloom 0.12, DOF, grade pass, PCF shadows (radius 3.5).
- Preview: `--stage preview --seconds 10 --width 480 --height 854 --label vN --ref <reference.mp4> --ref-from <s>` renders at
  `ss 2` and writes `review/preview/vN/<slug>_vN.mp4` and `_sheet.jpg`, with our frames above and the reference below.
  Keep every version; never overwrite a label.

## 7. QA checklist (before `--stage render`)

1. [ ] Heads are cream (not grey) in every set; outlines are visible on every character and prop.
2. [ ] Cast ≥ 40 % of frame height in every dialogue shot; no line held on the back of a head.
3. [ ] Ground, walls and cast are three distinct values; no muddy or noisy surfaces.
4. [ ] Each character has a grounded contact shadow; no floating feet.
5. [ ] Each narrated action shows an effect (pop / debris / dust / shake) on its word.
6. [ ] Reflections appear only on metal, glass and water.
7. [ ] The page log shows no shader errors (`PAGE` lines from render_world.mjs).
8. [ ] The preview sheet is compared with the reference row, and the sheet (`--stage sheet --step 2`) and `--stage qa` pass.
