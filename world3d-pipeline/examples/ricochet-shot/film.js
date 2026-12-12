// World3D story film: everything is driven by story.json (set, cast, beats, shots, blueprint explainer).
// Bespoke extras go in the hooks: afterBuild(W, ctx, film) once, frame(t, W, ctx, film) every frame.
import { StoryFilm } from './engine/story.js';

const film = new StoryFilm({
  // afterBuild(W, ctx, film) {},
  // frame(t, W, ctx, film) {},
});
export const build = (ctx) => film.build(ctx);
export const frame = (t, ctx) => film.frame(t, ctx);
