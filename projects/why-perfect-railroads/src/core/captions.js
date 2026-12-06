// Captions (reference-matched "storytime" style, measured from the reference Shorts):
//   · one spoken word per caption; a short function word ("a", "the", "of"…) rides with the next word
//   · white fill, black outline + soft drop shadow, as-spoken case, no speaker tags or colours
//   · centre y = 70.5% of frame (1354 px), caps ≈ 60 px (font 77 px Inter 900)
//   · appears ~0.07 s before the word starts (measures ≈ -0.13 s like the references), hard cut in/out, no pop
import { ctx } from './lib.js';
import { T, lineWords } from './timing.js';

export const CAP = { y: 1354, size: 77, maxW: 940, lead: 0.07 };
const GLUE = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'on', 'at', 'my', 'his', 'her', 'its', 'your', 'and', 'or', 'is', 'just', 'so']);
let caps = [];

const bare = (w) => String(w).toLowerCase().replace(/[^a-z0-9']+/g, '');

export function buildCaptions(script) {
  caps = [];
  script.lines.forEach((ln, i) => {
    const ws = lineWords(i); if (!ws.length) return;
    const textWords = ln.text.split(/\s+/).filter(Boolean);
    const spoken = ws.length === textWords.length ? textWords : ws.map((w) => w.w);
    for (let a = 0; a < ws.length; ) {
      let b = a;
      // glue a short function word onto the word after it (never across sentence punctuation)
      if (GLUE.has(bare(spoken[a])) && a + 1 < ws.length && !/[.!?,;:—-]$/.test(spoken[a]) && (spoken[a] + spoken[a + 1]).length <= 14) b = a + 1;
      const words = ws.slice(a, b + 1).map((w, o) => ({ txt: spoken[a + o], s: w.s, e: w.e }));
      caps.push({ line: i, s: Math.max(0, ws[a].s - CAP.lead), text: spoken.slice(a, b + 1).join(' '), words });
      a = b + 1;
    }
  });
  caps.forEach((c, k) => {
    const next = caps[k + 1], lineEnd = T.lines[c.line].end;
    // hold until the next caption; across a real pause, clear shortly after the line ends
    c.e = next ? (next.s - lineEnd > 0.5 && next.line !== c.line ? lineEnd + 0.2 : next.s) : Math.min(T.dur, lineEnd + 0.4);
  });
  return caps;
}
export const captionList = () => caps.map((c) => ({ ...c }));

/** one caption: white, black outline, soft shadow, centred */
export function captionText(text, x = 540, y = CAP.y, { size = CAP.size, col = '#FFFFFF' } = {}) {
  ctx.save();
  ctx.font = `900 ${size}px Inter`; ctx.letterSpacing = '0px';
  const fit = Math.min(1, CAP.maxW / ctx.measureText(text).width);
  ctx.translate(x, y); ctx.scale(fit, fit);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.lineWidth = 11; ctx.strokeStyle = '#0B0A0A'; ctx.strokeText(text, 0, 0);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = col; ctx.fillText(text, 0, 0);
  ctx.restore();
}

export function drawCaption(t, yOverride = null) {
  const c = caps.find((c) => t >= c.s && t < c.e); if (!c) return;
  captionText(c.text, 540, yOverride ?? CAP.y);
}
