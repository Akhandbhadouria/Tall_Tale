// Captions: 2–3 word phrases with active-word karaoke highlight, speaker color tags, and emotion-aware dynamics.
import { ctx, seg, lerp, eob } from './lib.js';
import { T, lineWords } from './timing.js';

export const CAP = { y: 1415, size: 66, maxW: 920 };
let caps = [];

function autoChunks(ws) {
  const out = [];
  for (let i = 0; i < ws.length; ) {
    let end = i, txt = ws[i];
    while (end + 1 < ws.length && end - i < 2 && !/[.!?;:]$/.test(ws[end]) && (txt + ' ' + ws[end + 1]).length <= 18) {
      end++; txt += ' ' + ws[end];
    }
    out.push([i, end]);
    i = end + 1;
  }
  return out;
}

export function buildCaptions(script) {
  caps = [];
  const cast = script.cast || T.cast || {};
  script.lines.forEach((ln, i) => {
    const ws = lineWords(i); if (!ws.length) return;
    const spk = ln.speaker || T.lines[i]?.speaker || 'narrator';
    const col = spk !== 'narrator' ? (ln.col || cast[spk]?.col || '#93C5FD') : '#FFFFFF';
    const tag = spk !== 'narrator' ? (ln.label || cast[spk]?.label || spk.toUpperCase()) : '';
    const emo = ln.emotion || T.lines[i]?.emotion || 'neutral';
    const capY = ln.capY ?? CAP.y;
    const textWords = ln.text.split(/\s+/).filter(Boolean);
    const spoken = ws.length === textWords.length ? textWords : ws.map((w) => w.w);
    if (ln.caps) {
      const nm = (w) => String(w).toLowerCase().replace(/[^a-z0-9']+/g, '');
      let from = 0;
      ln.caps.split('|').map((c) => c.trim()).filter(Boolean).forEach((c, j) => {
        const first = nm(c.split(/\s+/)[0]);
        let idx = j === 0 ? 0 : ws.findIndex((w, k) => k > from && nm(w.w) === first);
        if (idx < 0) idx = Math.min(ws.length - 1, from + 1);
        from = idx;
        const wc = c.split(/\s+/).length;
        const wlist = ws.slice(idx, idx + wc).map((w, o) => ({ txt: c.split(/\s+/)[o] || w.w, s: w.s, e: w.e }));
        caps.push({ line: i, s: ws[idx].s - 0.03, text: c.replace(/\*/g, ''), words: wlist, col, tag, emo, capY });
      });
    } else autoChunks(spoken).forEach(([a, b]) => {
      const wlist = ws.slice(a, b + 1).map((w, o) => ({ txt: spoken[a + o], s: w.s, e: w.e }));
      caps.push({ line: i, s: ws[a].s - 0.03, text: spoken.slice(a, b + 1).join(' '), words: wlist, col, tag, emo, capY });
    });
  });
  caps.forEach((c, k) => {
    const next = caps[k + 1], lineEnd = T.lines[c.line].end;
    c.e = next ? (next.s - lineEnd > 0.6 && next.line !== c.line ? lineEnd + 0.25 : next.s) : T.dur;
  });
  return caps;
}
export const captionList = () => caps.map((c) => ({ ...c, words: c.words || [{ txt: c.text }] }));

/** draw one caption phrase with optional active-word highlight + speaker badge */
export function captionText(text, x = 540, y = CAP.y, sc = 1, col = '#FFFFFF', tag = '', opts = {}) {
  const { words = null, activeIdx = -1, hiCol = '#FACC15', size = CAP.size, alpha = 1, jitterX = 0, jitterY = 0 } = opts;
  if (tag) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.font = '900 22px Inter';
    const tw = ctx.measureText(tag).width + 28;
    ctx.translate(x + jitterX, y - 56 + jitterY); ctx.scale(sc, sc);
    ctx.fillStyle = col; ctx.strokeStyle = '#0B0B10'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.roundRect(-tw / 2, -16, tw, 32, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0B0B10'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, 0, 1);
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `900 ${size}px Inter`; ctx.letterSpacing = '0px';
  const totalW = ctx.measureText(text).width;
  const fit = Math.min(1, CAP.maxW / totalW);
  ctx.translate(x + jitterX, y + jitterY); ctx.scale(sc * fit, sc * fit);
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (!words || activeIdx < 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(text, 2, 6);
    ctx.lineWidth = 12; ctx.strokeStyle = '#0B0B10'; ctx.strokeText(text, 0, 0);
    ctx.fillStyle = col; ctx.fillText(text, 0, 0);
  } else {
    ctx.textAlign = 'left';
    const spW = Math.max(ctx.measureText(' ').width, size * 0.42);
    const widths = words.map((w) => ctx.measureText(w.txt).width);
    const stepW = widths.map((w, idx) => w * (idx === activeIdx ? 1.12 : 1.0));
    const full = stepW.reduce((a, b) => a + b, 0) + spW * Math.max(0, words.length - 1);
    let cx = -full / 2;
    words.forEach((w, idx) => {
      const isHot = idx === activeIdx;
      const wSc = isHot ? 1.12 : 1.0;
      ctx.save();
      ctx.translate(cx + stepW[idx] / 2, 0); ctx.scale(wSc, wSc);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillText(w.txt, 2, 6);
      ctx.lineWidth = 12; ctx.strokeStyle = '#0B0B10'; ctx.strokeText(w.txt, 0, 0);
      ctx.fillStyle = isHot ? hiCol : col; ctx.fillText(w.txt, 0, 0);
      ctx.restore();
      cx += stepW[idx] + spW;
    });
  }
  ctx.restore();
}

export function drawCaption(t, yOverride = null) {
  const c = caps.find((c) => t >= c.s && t < c.e); if (!c) return;
  const lt = t - c.s;
  const emo = c.emo || 'neutral';
  const intense = emo === 'angry' || emo === 'rage' || emo === 'furious' || emo === 'shocked' || emo === 'shock';
  const whisper = emo === 'whisper';
  const upbeat = emo === 'funny' || emo === 'happy';
  const sc = lt < 0.1 ? lerp(upbeat ? 0.8 : 0.86, 1, eob(seg(lt, 0, 0.1))) : 1;
  const size = intense ? 74 : whisper ? 56 : CAP.size;
  const alpha = whisper ? 0.78 : 1;
  const hiCol = intense ? '#FF4D4D' : '#FACC15';
  const jx = intense ? Math.sin(t * 70) * 2.5 : 0;
  const jy = intense ? Math.cos(t * 85) * 2.5 : (upbeat && lt < 0.15 ? -Math.sin((lt / 0.15) * Math.PI) * 8 : 0);
  const activeIdx = (c.words || []).findIndex((w) => t >= w.s - 0.03 && t <= w.e + 0.04);
  captionText(c.text, 540, yOverride ?? c.capY ?? CAP.y, sc, c.col || '#FFFFFF', c.tag || '', {
    words: c.words, activeIdx, hiCol, size, alpha, jitterX: jx, jitterY: jy,
  });
}
