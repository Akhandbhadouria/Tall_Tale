// The project's film (toon-film template). words.json and timing.json are written by
// tools/render_toon_film.py --stage words from the project's voice; YOURS: rename nothing, rewrite film.ts/world.ts/looks.ts.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const main: FilmDef = {
  id: 'Main',
  duration: DURATION,
  words: words as Word[],
  // captions: the reference's timing (one word, 0.14 s ahead, 70.5% down), short words paired (hold about 0.35 s)
  captions: { words: 1, pairShort: 2, pairWords: ['the', 'and'], y: 0.705, lead: 0.14, font: 'Inter', weight: 900, size: 76, stroke: 7 },
  create: (canvas, o) => Film.create(canvas, o, 'day'),
};
