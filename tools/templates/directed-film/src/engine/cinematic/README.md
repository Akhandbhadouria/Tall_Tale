# Script-driven cinematic camera

Install the engine's dependencies in this directory with `npm ci --legacy-peer-deps`. The host project supplies Three.js. The worked example is [the timed-scene camera controller](../../films/main/directed.ts).

1. Mark lines or actions with seconds on the **edited** narration timeline. Each beat needs a subject, an eye offset in world metres, and a vertical field of view in degrees.
2. Supply a stage resolver that returns each subject's animated feet position, height including hats, and width including gestures. For a group, return its combined envelope. Use the same animation function to resolve and draw the actor.
3. Supply terrain height and clearance-expanded world-space boxes for solid obstacles. Include scenery that can enter the camera corridor. The engine can shorten a camera arm in front of a blocker. If framing and collision constraints conflict, reposition a beat.
4. Create one `CinematicCamera` per timeline. Bind once to the Three.js perspective camera. On each Remotion frame call `controller.apply(rig.evaluate(frame, fps, camera.aspect))`. Dispose the controller with the film.

| Motion | Beat control |
|---|---|
| Dolly and lateral tracking | Vary the eye's depth or lateral offset. A centripetal Catmull–Rom curve joins these offsets. |
| Follow | Resolve a moving subject by ID at the requested time. |
| Orbit and crane | Animate azimuth in degrees and vertical crane displacement in metres. |
| Pan and tilt | Offset the optical target horizontally or vertically with `aim`, or transfer attention between subjects. |
| Dialogue drift and handheld | Set small metre amplitudes with `drift` or `handheld`. Both default to zero. |

The safe region reserves 9.5% of the width on each side and 11% at the top and bottom. The lens is limited to 36–65 degrees. During an attention transfer the engine frames an interpolated subject envelope. To keep two people visible simultaneously, resolve them as one group.

Three.js supplies projection and splines, Camera Controls applies eye/target poses, GSAP supplies seekable easing, and Remotion supplies the frame clock. Beat descriptions and the rendered review pass follow the shot-planning and visual-review approaches in [Video Shotcraft](https://github.com/Vincentwei1021/video-shotcraft) and [Blender Skills](https://github.com/arjun988/blender-skills).
