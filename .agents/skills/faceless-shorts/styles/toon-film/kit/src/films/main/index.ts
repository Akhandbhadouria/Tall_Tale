// Default starter Main composition for new Toon Film projects.
// Inherits the reference-grade engine: tapered ink stick limbs (never limbs:'full'),
// lower-third captions (y: 0.84, stroke: 10), expanded toon.ts wardrobe, and non-striped surface('cavern').
import { FilmDef } from '../../types';
import { starterDay } from '../starter';

export const main: FilmDef = {
  ...starterDay,
  id: 'Main',
  captions: {
    words: 1,
    pairShort: 0,
    pairWords: [],
    y: 0.84,
    stroke: 10,
  },
};
