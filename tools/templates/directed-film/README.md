# Script-directed Toon Film

Write a UTF-8 text file using [SCENES.txt](SCENES.txt). Supply every field once. Use consecutive numbers, contiguous times starting at zero, and seconds or MM:SS. Write multiple dialogue turns on separate lines. Use “None” in silent fields. Scene times describe the story; the channel outro follows the story when enabled.

From the workspace root:

```sh
.venv/bin/python tools/new_toon_film.py --title "Porch Key" --scene-script path/to/SCENES.txt
.venv/bin/python tools/render_toon_film.py projects/porch-key --stage all
```

The project keeps its own SCENES.txt. Edit it there. The audio and all stages compile edits before synthesis. The script stage alone recompiles the plan for visual iteration. For an existing **unmodified starter**, copying SCENES.example.txt to SCENES.txt and running the script stage switches Main to the directed template. For a hand-authored film, use a separate project because activating the template replaces the Main entry point.

| Direction | Pipeline behavior |
|---|---|
| Number, title, start, end | Validate the time span and construct one absolute frame clock. |
| Purpose | Preserve the story beat in the editable direction plan and camera cue. |
| Narration and dialogue | Preserve speech text and speaker order. Named speakers have editable script.json voice profiles. Schedule real speech and aligned captions inside each scene. Report the scene number when speech exceeds its slot. |
| Environment | Default exterior is a contemporary residential street with dark-framed glazing, cedar cladding, entry canopies and rooftop solar. Rain and storm animate weather. “Open meadow”, “open forest” and “no buildings” hide houses. The five nature modules share the scene clock. “No trees”, “no bushes”, “no grass”, “no poles” and “no clouds” hide individual painted layers. |
| Actions and expressions | Use named characters, walking/running left or right, standing, sitting, crouching, pointing, raising hands and crossing arms. Faces support worry, surprise, panic, anger and happiness. Eye direction accepts left/right. Dialogue drives mouth movement after word alignment. |
| Camera | A named speaker is a tracking target. The continuous 3D path supports dolly, pullback, orbit, crane, pan, tilt, high/low angles, handheld and drift. Use “slow” or “brisk”; wide, medium and close specify framing. For explicit moves use `start=(x,y,z)`, `end=(x,y,z)`, `aim=(x,y,z)` in world metres relative to the target. Example: “Follow Mira, start=(0,2,8), crane up, end=(2,3,6).” |
| Lighting | Warm, cool, sunset, night, dim and bright cues drive light color and intensity. Left/right drives key direction. Light blends across scene boundaries. |
| SFX/VFX | Chirps, chimes, wind, sparkle, whoosh, footsteps and alarm map to mixer cues. Smoke, dust, sparks and rain have particle presets. Explicit impact directions add a brief burst and thud. Camera obstacle avoidance is independent. |
| Transition | Adjacent camera beats share one spline. Glide and slow transitions extend the handoff. Hold/drift gives quiet beats subtle motion. |

The compiler retains the original wording in directions.json. The automatic renderer implements the vocabulary above. Use the generated project's directed.ts and set modules for bespoke locations, props, interactions, expression choreography or exact effect timing beyond these presets. Editing those TypeScript files survives script recompilation.

The five nature modules are supplied by Code Frames under its included MIT license. Camera Controls, GSAP, Three.js and Remotion drive the camera and frame clock. The first directed scaffold installs pinned camera dependencies with npm; subsequent projects share that installation. See [camera integration](src/engine/cinematic/README.md).

Residential sets include a wind-animated close lawn, modern homes, and a balcony apartment building. “Apartment” or “flats” also places a multi-unit building in the central lot. For building interactions write, for example, “Mira opens the front door, then lowers the blinds, then switches on the porch light.” Each cue drives the building nearest the camera subject at scene start and keeps its state into subsequent scenes. In the Studio preview, click a door, window pane, or porch fixture to toggle it. The video export follows the script. “No grass” hides the blade geometry and the painted grass tufts.
