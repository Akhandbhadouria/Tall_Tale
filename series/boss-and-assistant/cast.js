// Locked character appearances & default casting for EVERY "Boss & Assistant" Tall Tale episode.
// Import from any episode's src/shots.js: import { BA_LOOK, BA_CAST, createCast } from '../../../../series/boss-and-assistant/cast.js'
// (or copy/symlink into episode src/ via new_episode helper)

export const BA_LOOK = {
  boss: {
    body: '#8F242E', sleeveCol: '#8F242E', pantCol: '#1D1E26', bootCol: '#14151A',
    pattern: 'vest', patCol: '#4A1219',
    hat: 'tophat', hatCol: '#1C1D24', band: '#EAB308',
    neck: 'tie', neckCol: '#EAB308',
    thick: true, gloves: true, cel: true,
    extra: ['mustache'],
  },
  assistant: {
    body: '#1E3A4C', sleeveCol: '#1E3A4C', pantCol: '#162432', bootCol: '#1B1E28',
    pattern: 'plain',
    hat: 'none',
    neck: 'tie', neckCol: '#38BDF8',
    thick: true, gloves: true, cel: true,
    extra: ['glasses', 'pencil'],
  },
  wife: {
    body: '#6B2158', sleeveCol: '#6B2158', pantCol: '#381533', bootCol: '#241423',
    pattern: 'plain',
    hat: 'bun', hatCol: '#2B1B18',
    neck: 'scarf', neckCol: '#FDE047',
    thick: true, gloves: true, cel: true,
    extra: ['blush', 'glasses'],
  },
  competitor: {
    body: '#1B4332', sleeveCol: '#1B4332', pantCol: '#14261E', bootCol: '#121815',
    pattern: 'stripes', patCol: '#D4AF37',
    hat: 'bowler', hatCol: '#162820', band: '#D4AF37',
    neck: 'bowtie', neckCol: '#D4AF37',
    thick: true, gloves: true, cel: true,
    extra: ['monocle', 'mustache'],
  },
};

export const BA_CAST = {
  narrator:   { voice: 'am_michael', voice_hi: 'hm_omega', gemini_voice_hi: 'Charon', speed: 1.14, speed_hi: 1.10, col: '#FFFFFF' },
  boss:       { voice: 'am_fenrir',  voice_hi: 'hm_omega', gemini_voice_hi: 'Fenrir', speed: 1.12, speed_hi: 1.08, col: '#FB7185', label: 'BOSS' },
  assistant:  { voice: 'bm_george',  voice_hi: 'hm_psi',   gemini_voice_hi: 'Puck',   speed: 1.08, speed_hi: 1.06, col: '#38BDF8', label: 'ASSISTANT' },
  wife:       { voice: 'bf_emma',    voice_hi: 'hf_alpha', gemini_voice_hi: 'Kore',   speed: 1.08, speed_hi: 1.06, col: '#E879F9', label: 'WIFE' },
  competitor: { voice: 'am_onyx',    voice_hi: 'hm_omega', gemini_voice_hi: 'Orus',   speed: 1.10, speed_hi: 1.07, col: '#4ADE80', label: 'RIVAL' },
};

/** Instantiate locked Toon characters using the project's local Toon class */
export function createBossAssistantCast(ToonClass, names = ['boss', 'assistant'], scene = null) {
  const out = {};
  for (const name of names) {
    const base = BA_LOOK[name];
    if (!base) throw new Error(`Unknown recurring character: ${name}`);
    const t = new ToonClass({ ...base, extra: [...base.extra] }, { height: name === 'boss' ? 1.82 : 1.74 });
    if (scene) scene.add(t.group);
    out[name] = t;
  }
  return out;
}
