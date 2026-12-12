import type {FilmDef} from '../../types';
import {DirectedFilm} from './directed';
import plan from './directions.json';
import words from './words.json';
export const main:FilmDef={id:'Main',duration:plan.duration,words,captions:{words:1,pairShort:0,pairWords:[],y:.84,stroke:10},create:(canvas,opts)=>new DirectedFilm(canvas,opts)};
