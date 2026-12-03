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
