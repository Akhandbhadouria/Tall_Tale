// The outro's one light: a starry night stage, a warm spotlight on the cast, the button glowing red. Built on the
// starter's NIGHT (films/starter/looks.ts), with the cast at full colour and a brighter grade.
import { Grade } from '../../engine/core';
import { Look, NIGHT } from '../starter/looks';
import { KEY_DIR } from './world';

export const STAGE: Look = {
  ...NIGHT,
  hemiSky: '#8a7ad8', hemiGround: '#3a2a3a', hemi: 0.9, env: 0.8,
  key: 1.4, keyColor: '#fff0dc', keyDir: KEY_DIR,
  fog: '#241c3a', fogDensity: 0.02, clear: '#1c1630', tint: [1, 0.98, 0.96],
  ink: 0.85, bloom: 0.55, bloomThreshold: 1.0,
  grade: { exposure: 0.95, lift: 0.08, gain: 0.95, sat: 1.15, contrast: 1.02, liftTint: [0.95, 0.88, 1.1] },
  shadow: [0, 0, 6],
  sky: { top: '#0e0b26', horizon: '#3a2a6a', bottom: '#241c3a', clouds: 0.0, cloudCol: '#2a2050', stars: 1, moon: 0, bands: 0 },
  lamp: 1,
};
export const STAGE_TRIM: Partial<Grade> = { exposure: 1.3, gamma: 0.9, lift: 0.9, contrast: 1.0, sat: 1 };
