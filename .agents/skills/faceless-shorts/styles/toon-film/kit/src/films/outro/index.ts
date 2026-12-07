// The subscribe outro (tools/build_outro.py renders it once; tools/render_toon_film.py appends it to every film).
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const outro: FilmDef = {
  id: 'Outro',
  duration: DURATION,
  words: words as Word[],
  captions: { words: 1, pairShort: 2, pairWords: ['the', 'and', 'to'], y: 0.705, lead: 0.14, font: 'Inter', weight: 900, size: 76, stroke: 7 },
  create: (canvas, o) => Film.create(canvas, o),
};
