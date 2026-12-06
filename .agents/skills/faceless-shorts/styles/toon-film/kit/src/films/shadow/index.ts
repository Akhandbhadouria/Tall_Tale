// "The Shadow Thief": an original story in the RicksClips format (teardown/), our own cast, town and palette (PILES.md).
// No voice yet (the user asked for the picture first): words.json is paced at the reference's 225 words a minute by
// scripts/paced_words.py; a real take (scripts/words.py) replaces it and every shot follows.
import { FilmDef, Word } from '../../types';
import { DURATION, Film } from './film';
import words from './words.json';

export const shadow: FilmDef = {
  id: 'Shadow',
  duration: DURATION,
  words: words as Word[],
  // captions: the reference's timing (one word, 0.14 s ahead, 70.5% down); our font is Inter Black, not their grotesque
  captions: { words: 1, pairShort: 2, pairWords: ['the', 'and'], y: 0.705, lead: 0.14, font: 'Inter', weight: 900, size: 76, stroke: 7 },
  create: (canvas, o) => Film.create(canvas, o),
};
