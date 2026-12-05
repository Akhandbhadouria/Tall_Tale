// Tall Tale Motion Graphics & Whip-Blur Transition Kit (9:16 1080x1920 overlay canvas)
// Reusable inserts inspired by high-retention 2.5D animated shorts:
//   drawWhipBlur(prog, dir, streakCol)
//   drawCutawayPoster(title, sub, opts)
//   drawRadarCard(title, stats, k, opts)
//   drawUiMonitor(url, heading, rows, k, opts)
//   drawThoughtBubble(x, y, r, k, drawInner)
//   drawPopupStat(text, x, y, k, bg, fg)
import { ctx, W, H, clamp, lerp, eo, eob } from './lib.js';

function rrect(g, x, y, w, h, r) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
}

/** Fast directional / radial speed-streak whip-blur transition across the first ~0.15s of a cut (prog: 0..1) */
export function drawWhipBlur(prog, dir = 'left', streakCol = '#FFF7EA') {
  if (prog <= 0 || prog >= 1) return;
  const strength = Math.sin(prog * Math.PI);
  const fade = 1 - prog;
  ctx.save();
  ctx.globalAlpha = fade * 0.68;
  // Subtle directional wash + high-speed ink/light smears
  const gx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const gy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const g = ctx.createRadialGradient(W * 0.5, H * 0.45, 80, W * 0.5, H * 0.45, 1150);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(12,16,28,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = streakCol;
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const seed = Math.sin(i * 78.233) * 43758.5453;
    const f = seed - Math.floor(seed);
    ctx.globalAlpha = fade * (0.14 + f * 0.34) * strength * 1.4;
    ctx.lineWidth = 4 + f * 18;
    if (dir === 'radial') {
      const ang = (i / 24) * Math.PI * 2 + prog * 0.25;
      const r0 = 180 + f * 160;
      const r1 = 980;
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + Math.cos(ang) * r0, H * 0.45 + Math.sin(ang) * r0);
      ctx.lineTo(W * 0.5 + Math.cos(ang) * r1, H * 0.45 + Math.sin(ang) * r1);
      ctx.stroke();
    } else {
      const len = 260 + f * 620;
      const x = ((f * W * 1.4) + gx * prog * 900 + W * 2) % (W + 400) - 200;
      const y = ((i / 24) * H + gy * prog * 900 + H) % H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (gx || 0.2) * len, y + gy * len);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** High-contrast 3-color graphic cutaway poster (kills 3D visual fatigue on punchlines) */
export function drawCutawayPoster(title, sub, opts = {}) {
  const { bg = '#13161E', accent = '#D93829', fg = '#FFFDF7', k = 1, drawArt = null } = opts;
  const sc = eo(clamp(k));
  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal halftone grid
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.14;
  for (let y = 120; y < H - 100; y += 54) {
    for (let x = 60; x < W - 40; x += 54) {
      ctx.beginPath(); ctx.arc(x + ((y / 54) % 2) * 24, y, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Dramatic tilted accent stripe
  ctx.save();
  ctx.translate(W / 2, H * 0.44);
  ctx.rotate(-0.08);
  ctx.fillStyle = accent;
  ctx.fillRect(-700, -190 * sc, 1400, 380 * sc);
  ctx.restore();

  if (drawArt) {
    ctx.save();
    drawArt(ctx, sc);
    ctx.restore();
  }

  // Headline + sub-banner
  if (title) {
    ctx.save();
    ctx.translate(W / 2, opts.titleY ?? 285);
    ctx.scale(lerp(0.84, 1, eob(clamp(k))), lerp(0.84, 1, eob(clamp(k))));
    ctx.font = '900 84px Inter';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#090A0E'; ctx.fillText(title, 4, 8);
    ctx.fillStyle = fg; ctx.fillText(title, 0, 0);
    ctx.restore();
  }
  if (sub) {
    ctx.save();
    ctx.font = '900 32px Inter';
    const tw = ctx.measureText(sub).width + 58;
    const by = opts.subY ?? 378;
    ctx.fillStyle = fg; ctx.strokeStyle = '#090A0E'; ctx.lineWidth = 6;
    rrect(ctx, W / 2 - tw / 2, by - 28, tw, 56, 28); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#090A0E'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sub, W / 2, by + 1);
    ctx.restore();
  }
  ctx.restore();
}

/** Animated spider/radar dossier stat card */
export function drawRadarCard(title, stats, k, opts = {}) {
  const { x = 540, y = 690, w = 820, h = 620, col = '#2DE2E6', fill = 'rgba(45,226,230,0.28)' } = opts;
  const s = eo(clamp(k));
  const cardTop = y - h / 2, cardLeft = x - w / 2;
  ctx.save();
  ctx.translate(x, y); ctx.scale(lerp(0.88, 1, eob(s)), lerp(0.88, 1, eob(s))); ctx.translate(-x, -y);

  // Dark slate dossier card
  ctx.fillStyle = 'rgba(18,24,38,0.94)'; ctx.strokeStyle = '#12151C'; ctx.lineWidth = 8;
  rrect(ctx, cardLeft, cardTop, w, h, 34); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  rrect(ctx, cardLeft + 10, cardTop + 10, w - 20, h - 20, 26); ctx.stroke();

  // Header
  ctx.fillStyle = '#F7F9FC'; ctx.font = '900 34px Inter'; ctx.textAlign = 'center';
  ctx.fillText(title, x, cardTop + 56);

  const cx = x, cy = y + 26, R = Math.min(w, h) * 0.28;
  const n = stats.length;
  // Concentric spider rings
  for (let ring = 1; ring <= 4; ring++) {
    const rr = (R * ring) / 4;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = ring === 4 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2; ctx.stroke();
  }
  // Spokes + labels
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const cos = Math.cos(a), sin = Math.sin(a);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cos * R, cy + sin * R);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2; ctx.stroke();

    const lx = cx + cos * (R + 62), ly = cy + sin * (R + 46);
    ctx.fillStyle = '#D7E3F4'; ctx.font = '900 24px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(stats[i].label, lx, ly);
    if (stats[i].sub) {
      ctx.fillStyle = col; ctx.font = '800 20px Inter';
      ctx.fillText(stats[i].sub, lx, ly + 25);
    }
  }
  // Animated data polygon
  const prog = eob(clamp(s * 1.15));
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const rv = R * clamp(stats[i].val) * prog;
    const px = cx + Math.cos(a) * rv, py = cy + Math.sin(a) * rv;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.stroke();
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    const rv = R * clamp(stats[i].val) * prog;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rv, cy + Math.sin(a) * rv, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

/** Curved browser/archive manifest UI window with progressive check/alert rows */
export function drawUiMonitor(url, heading, rows, k, opts = {}) {
  const { x = 540, y = 660, w = 860, h = 620, tilt = -0.025 } = opts;
  const s = eo(clamp(k));
  const left = -w / 2, top = -h / 2;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  ctx.scale(lerp(0.86, 1, eob(s)), lerp(0.86, 1, eob(s)));

  // Soft monitor bezel + window
  ctx.fillStyle = '#181C26'; ctx.strokeStyle = '#090B10'; ctx.lineWidth = 10;
  rrect(ctx, left - 18, top - 18, w + 36, h + 36, 36); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  rrect(ctx, left, top, w, h, 24); ctx.fill();

  // Top browser bar
  ctx.fillStyle = '#E2E8F0';
  rrect(ctx, left, top, w, 74, [24, 24, 0, 0]); ctx.fill();
  ['#EF4444', '#F59E0B', '#10B981'].forEach((c, idx) => {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(left + 38 + idx * 28, top + 37, 9, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#FFFFFF'; rrect(ctx, left + 132, top + 16, w - 160, 42, 16); ctx.fill();
  ctx.fillStyle = '#475569'; ctx.font = '700 22px Inter'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(url, left + 154, top + 38);

  // Heading
  ctx.fillStyle = '#0F172A'; ctx.font = '900 38px Inter';
  ctx.fillText(heading, left + 40, top + 128);
  ctx.fillStyle = '#CBD5E1'; ctx.fillRect(left + 40, top + 158, w - 80, 3);

  // Progressive checklist / alert rows
  rows.forEach((r, idx) => {
    const rk = clamp((s * rows.length - idx * 0.65) * 1.4);
    if (rk <= 0.01) return;
    const ry = top + 190 + idx * 102;
    ctx.save();
    ctx.globalAlpha = rk;
    ctx.translate((1 - rk) * 32, 0);
    const bad = r.status === 'missing';
    ctx.fillStyle = bad ? '#FEF2F2' : '#F1F5F9';
    ctx.strokeStyle = bad ? '#DC2626' : '#CBD5E1'; ctx.lineWidth = 3;
    rrect(ctx, left + 40, ry, w - 80, 82, 18); ctx.fill(); ctx.stroke();

    ctx.fillStyle = bad ? '#DC2626' : '#059669';
    ctx.beginPath(); ctx.arc(left + 84, ry + 41, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.font = '900 24px Inter'; ctx.textAlign = 'center';
    ctx.fillText(bad ? '!' : '✓', left + 84, ry + 42);

    ctx.textAlign = 'left'; ctx.fillStyle = '#0F172A'; ctx.font = '900 29px Inter';
    ctx.fillText(r.label, left + 122, ry + 32);
    if (r.tag) {
      ctx.fillStyle = bad ? '#B91C1C' : '#475569'; ctx.font = '700 21px Inter';
      ctx.fillText(r.tag, left + 122, ry + 60);
    }
    ctx.restore();
  });
  ctx.restore();
}

/** Puffy cel-shaded thought/callout bubble */
export function drawThoughtBubble(x, y, r, k, drawInner) {
  const sc = eob(clamp(k));
  if (sc <= 0.01) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#181A24'; ctx.lineWidth = 7;
  // Trailing bubbles down-left
  ctx.beginPath(); ctx.arc(-r * 0.72, r * 0.92, r * 0.14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(-r * 0.95, r * 1.18, r * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Cloud lobes
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.arc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.44, r * 0.44, a - 0.8, a + 0.8);
  }
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  if (drawInner) drawInner(ctx, r);
  ctx.restore();
}

/** Bouncy pop-in callout stat pill */
export function drawPopupStat(text, x, y, k, bg = '#E2574C', fg = '#FFFFFF') {
  const sc = eob(clamp(k));
  if (sc <= 0.01) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.font = '900 32px Inter';
  const tw = ctx.measureText(text).width + 52;
  ctx.fillStyle = bg; ctx.strokeStyle = '#12131A'; ctx.lineWidth = 6.5;
  rrect(ctx, -tw / 2, -31, tw, 62, 31); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

/** Fight VFX: spiky comic hit burst + shockwave ring + impact text (prog 0..1) */
export function drawHitBurst(x, y, prog, text = 'BAM!', col = '#FACC15') {
  if (prog <= 0 || prog >= 1) return;
  const sc = prog < 0.25 ? eo(prog / 0.25) * 1.15 : lerp(1.15, 0.9, (prog - 0.25) / 0.75);
  const alpha = prog < 0.65 ? 1 : 1 - (prog - 0.65) / 0.35;
  ctx.save();
  ctx.globalAlpha = clamp(alpha);
  // Expanding shockwave ring
  ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 10 * (1 - prog);
  ctx.beginPath(); ctx.arc(x, y, 40 + prog * 280, 0, Math.PI * 2); ctx.stroke();

  // Spiky comic burst star
  ctx.translate(x, y); ctx.scale(sc, sc); ctx.rotate(prog * 0.18);
  ctx.fillStyle = col; ctx.strokeStyle = '#12131A'; ctx.lineWidth = 8;
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rad = i % 2 === 0 ? 155 + (i % 4) * 18 : 72;
    const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (text) {
    ctx.rotate(-0.12);
    ctx.font = '900 54px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#12131A'; ctx.lineWidth = 12; ctx.strokeText(text, 0, 2);
    ctx.fillStyle = '#FFFFFF'; ctx.fillText(text, 0, 2);
  }
  ctx.restore();
}

/** Razor-sharp curved blade/punch swipe smear arc across screen (prog 0..1) */
export function drawSlashArc(x0, y0, x1, y1, prog, col = '#FFFFFF') {
  if (prog <= 0 || prog >= 1) return;
  const alpha = Math.sin(prog * Math.PI);
  const mx = (x0 + x1) / 2 - (y1 - y0) * 0.22;
  const my = (y0 + y1) / 2 + (x1 - x0) * 0.22;
  ctx.save();
  ctx.globalAlpha = clamp(alpha * 1.1);
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  ctx.lineWidth = 34 * Math.sin(prog * Math.PI);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 12 * Math.sin(prog * Math.PI);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke();
  ctx.restore();
}

/** Radial anime/cartoon speed lines framing fast fights, dashes, or shout beats */
export function drawActionLines(t, intensity = 1, col = '#FFFFFF') {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  const step = Math.floor(t * 24);
  for (let i = 0; i < 32; i++) {
    const s = Math.sin((i + step * 0.37) * 91.7) * 43758.5453;
    const f = s - Math.floor(s);
    const a = (i / 32) * Math.PI * 2 + f * 0.14;
    const r0 = 380 + f * 180, r1 = 1150;
    ctx.globalAlpha = clamp((0.18 + f * 0.42) * intensity);
    ctx.lineWidth = 3 + f * 11;
    ctx.beginPath();
    ctx.moveTo(W * 0.5 + Math.cos(a) * r0, H * 0.45 + Math.sin(a) * r0);
    ctx.lineTo(W * 0.5 + Math.cos(a) * r1, H * 0.45 + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Floating comic emotion VFX synced to character head screen coordinates */
export function drawEmotionFX(x, y, mood, t) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(t * 14) * 0.1;
  if (mood === 'rage' || mood === 'angry' || mood === 'furious') {
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = '#EF4444'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.moveTo(sx * 10, sy * 22); ctx.quadraticCurveTo(sx * 10, sy * 10, sx * 22, sy * 10); ctx.stroke();
    });
  } else if (mood === 'shock' || mood === 'panic' || mood === 'surprised') {
    ctx.scale(pulse, pulse);
    ctx.font = '900 72px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#12131A'; ctx.lineWidth = 10; ctx.strokeText('!!', 0, 0);
    ctx.fillStyle = '#FACC15'; ctx.fillText('!!', 0, 0);
  } else if (mood === 'ko' || mood === 'dizzy') {
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 65, sy = Math.sin(a) * 20;
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#12131A'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  } else if (mood === 'sad' || mood === 'cry') {
    ctx.fillStyle = '#475569'; ctx.strokeStyle = '#12131A'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(-22, 0, 26, 0, Math.PI * 2); ctx.arc(10, -10, 32, 0, Math.PI * 2); ctx.arc(38, 2, 22, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#60A5FA'; ctx.lineWidth = 5;
    for (let i = -2; i <= 2; i++) {
      const dropY = ((t * 140 + i * 23) % 50);
      ctx.beginPath(); ctx.moveTo(i * 15, 24 + dropY); ctx.lineTo(i * 15 - 4, 38 + dropY); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Tail-pointed comic speech bubble for character dialogue */
export function drawSpeechBubble(x, y, tailX, tailY, text, k, opts = {}) {
  const sc = eob(clamp(k));
  if (sc <= 0.01) return;
  const { bg = '#FFFFFF', fg = '#12131A', border = '#12131A', maxW = 540 } = opts;
  ctx.save();
  ctx.font = '900 34px Inter';
  const words = text.split(/\s+/), lines = [];
  let cur = '';
  words.forEach((w) => {
    const tst = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(tst).width > maxW - 56 && cur) { lines.push(cur); cur = w; }
    else cur = tst;
  });
  if (cur) lines.push(cur);
  const bw = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 64);
  const bh = Math.max(82, lines.length * 42 + 38);

  // Tail first, then bubble body
  ctx.fillStyle = bg; ctx.strokeStyle = border; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 16, y + bh / 2 - 6); ctx.lineTo(tailX, tailY); ctx.lineTo(x + 18, y + bh / 2 - 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.translate(x, y); ctx.scale(sc, sc);
  rrect(ctx, -bw / 2, -bh / 2, bw, bh, 28); ctx.fill(); ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const y0 = -((lines.length - 1) * 42) / 2;
  lines.forEach((l, i) => ctx.fillText(l, 0, y0 + i * 42));
  ctx.restore();
}

/** Scene wipe / cinematic framing overlays: 'cinematicBars' | 'iris' | 'vsSlash' */
export function drawSceneWipe(prog, style = 'cinematicBars', opts = {}) {
  const k = clamp(prog);
  ctx.save();
  if (style === 'cinematicBars') {
    const bh = 165 * eo(k);
    ctx.fillStyle = '#07080C';
    ctx.fillRect(0, 0, W, bh);
    ctx.fillRect(0, H - bh, W, bh);
  } else if (style === 'iris') {
    const r = lerp(1200, 0, eo(k));
    ctx.fillStyle = '#07080C';
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(opts.x ?? W / 2, opts.y ?? H * 0.45, Math.max(1, r), 0, Math.PI * 2, true); ctx.fill('evenodd');
  } else if (style === 'vsSlash') {
    ctx.strokeStyle = opts.col || '#FACC15'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(W, H * (0.28 + (1 - k) * 0.2)); ctx.lineTo(0, H * (0.62 - (1 - k) * 0.2)); ctx.stroke();
  }
  ctx.restore();
}

/** 2026 Glassmorphic Bento Card (frosted dark gradient, specular border rim, neon accent tag) */
export function drawGlassCard(x, y, w, h, title, lines = [], k = 1, opts = {}) {
  const s = eo(clamp(k));
  if (s <= 0.01) return;
  const { accent = '#38BDF8', tag = '', icon = '' } = opts;
  const left = -w / 2, top = -h / 2;
  ctx.save();
  ctx.translate(x, y); ctx.scale(lerp(0.9, 1, eob(s)), lerp(0.9, 1, eob(s)));
  const bg = ctx.createLinearGradient(left, top, left + w, top + h);
  bg.addColorStop(0, 'rgba(16, 22, 36, 0.88)');
  bg.addColorStop(1, 'rgba(9, 13, 24, 0.94)');
  ctx.fillStyle = bg;
  rrect(ctx, left, top, w, h, 30); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
  rrect(ctx, left, top, w, h, 30); ctx.stroke();
  // Specular top accent stripe
  ctx.fillStyle = accent;
  rrect(ctx, left + 28, top + 20, 74, 8, 4); ctx.fill();
  if (tag) {
    ctx.font = '800 21px Inter'; ctx.fillStyle = accent; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, left + w - 28, top + 34);
  }
  ctx.textAlign = 'left'; ctx.fillStyle = '#F8FAFC'; ctx.font = '900 36px Inter';
  ctx.fillText(`${icon ? icon + ' ' : ''}${title}`, left + 28, top + 74);
  lines.forEach((ln, idx) => {
    ctx.fillStyle = '#CBD5E1'; ctx.font = '700 26px Inter';
    ctx.fillText(ln, left + 28, top + 122 + idx * 38);
  });
  ctx.restore();
}

/** Atmospheric depth particles ('embers' | 'dust' | 'rain' | 'snow') */
export function drawParticles(t, mode = 'dust', count = 28) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const s = Math.sin(i * 127.1) * 43758.5453;
    const f = s - Math.floor(s);
    const f2 = (Math.sin(i * 311.7) * 43758.5453) % 1;
    const x = ((f * W) + (mode === 'rain' ? -t * 140 : Math.sin(t * 1.4 + i) * 35) + W) % W;
    const speed = mode === 'rain' ? 1400 : mode === 'embers' ? -180 : 55;
    const y = ((Math.abs(f2) * H) + t * speed + H * 10) % H;
    ctx.globalAlpha = 0.25 + f * 0.45;
    if (mode === 'rain') {
      ctx.strokeStyle = '#93C5FD'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 36); ctx.stroke();
    } else if (mode === 'embers') {
      ctx.fillStyle = i % 2 ? '#FB923C' : '#FACC15';
      ctx.beginPath(); ctx.arc(x, y, 2.5 + f * 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = mode === 'snow' ? '#FFFFFF' : '#FDE68A';
      ctx.beginPath(); ctx.arc(x, y, 2 + f * 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
