// ============================================================================
// cinema25d / vfx.js  (v2 — Atmospheric Lighting, Explosions, Dust & Car VFX)
// ============================================================================

function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (1664525 * s + 1013904223) >>> 0) / 4294967296);
}

function drawLanternGlow(ctx, x, y, r, t, phase = 0, intensity = 0.55) {
  const flk = 1 + 0.08 * Math.sin(t * 9.5 + phase) + 0.05 * Math.sin(t * 21.3 + phase * 2);
  const rad = r * flk;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
  g.addColorStop(0.0, `rgba(255, 240, 185, ${0.65 * intensity * flk})`);
  g.addColorStop(0.35, `rgba(255, 182, 78, ${0.32 * intensity * flk})`);
  g.addColorStop(1.0, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawDustMotes(ctx, bounds, count, t, seed = 101, color = '255,232,180') {
  const rnd = seeded(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < count; i++) {
    const bx = bounds.x + rnd() * bounds.w;
    const by = bounds.y + rnd() * bounds.h;
    const sp = 0.25 + rnd() * 0.7;
    const ph = rnd() * Math.PI * 2;
    const sz = 1.6 + rnd() * 3.4;
    const x = bx + Math.sin(t * sp + ph) * 24;
    const y = by + ((t * 14 * sp + ph * 20) % bounds.h) * 0.22 - bounds.h * 0.11;
    const a = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.2 + ph));
    ctx.fillStyle = `rgba(${color}, ${a.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(x, y, sz, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawSunbeam(ctx, W, H, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const pulse = 0.85 + 0.15 * Math.sin(t * 1.4);
  const g = ctx.createLinearGradient(W * 0.28, H * 0.18, W * 0.48, H * 0.68);
  g.addColorStop(0, `rgba(255, 238, 195, ${0.22 * pulse})`);
  g.addColorStop(0.55, `rgba(255, 224, 165, ${0.11 * pulse})`);
  g.addColorStop(1, 'rgba(255, 210, 140, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(W * 0.18, H * 0.19); ctx.lineTo(W * 0.41, H * 0.19);
  ctx.lineTo(W * 0.64, H * 0.69); ctx.lineTo(W * 0.22, H * 0.69);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawShotgunBlast(ctx, muzzleX, muzzleY, wallX, wallY, age) {
  if (age < 0) return;
  const rnd = seeded(7741);
  if (age < 0.42) {
    const k = Math.exp(-age * 9.5);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const mg = ctx.createRadialGradient(muzzleX, muzzleY, 4, muzzleX, muzzleY, 210 * (1 + age * 2));
    mg.addColorStop(0, `rgba(255, 255, 235, ${0.95 * k})`);
    mg.addColorStop(0.35, `rgba(255, 200, 95, ${0.65 * k})`);
    mg.addColorStop(1, 'rgba(255, 130, 30, 0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(muzzleX, muzzleY, 220 * (1 + age * 2), 0, Math.PI * 2); ctx.fill();
    const wg = ctx.createRadialGradient(wallX, wallY, 8, wallX, wallY, 340 * (0.7 + age * 2.2));
    wg.addColorStop(0, `rgba(255, 252, 220, ${0.95 * k})`);
    wg.addColorStop(0.4, `rgba(255, 192, 68, ${0.62 * k})`);
    wg.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(wallX, wallY, 340 * (0.7 + age * 2.2), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (age < 2.2) {
    const a = Math.max(0, (1 - age / 2.2) * 0.34);
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const ox = muzzleX + (25 + i * 28) * Math.min(1, age * 1.4) + (rnd() - 0.5) * 35;
      const oy = muzzleY - age * (35 + i * 12) + (rnd() - 0.5) * 28;
      const rr = 28 + age * (48 + i * 12);
      const sg = ctx.createRadialGradient(ox, oy, 4, ox, oy, rr);
      sg.addColorStop(0, `rgba(235, 220, 198, ${a})`);
      sg.addColorStop(1, 'rgba(220, 200, 175, 0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(ox, oy, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  if (age < 2.6) {
    for (let i = 0; i < 36; i++) {
      const ang = (rnd() - 0.5) * 2.6 + Math.PI;
      const spd = 190 + rnd() * 440;
      const isNugget = i < 14;
      const vx = Math.cos(ang) * spd;
      const vy = Math.sin(ang) * spd - 120 * rnd();
      const px = wallX + vx * age;
      const py = wallY + vy * age + 420 * age * age;
      const fade = Math.max(0, 1 - age / (isNugget ? 2.1 : 1.2));
      if (fade <= 0.02) continue;
      if (isNugget) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(age * (4 + rnd() * 7) * (i % 2 ? 1 : -1));
        ctx.globalAlpha = Math.min(1, fade * 1.4);
        const s = 9 + rnd() * 14;
        const ng = ctx.createLinearGradient(-s, -s, s, s);
        ng.addColorStop(0, '#fff4b0'); ng.addColorStop(0.45, '#f2b82e'); ng.addColorStop(1, '#9c6210');
        ctx.fillStyle = ng; ctx.strokeStyle = '#3a2206'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.3); ctx.lineTo(-s * 0.2, -s); ctx.lineTo(s * 0.9, -s * 0.5);
        ctx.lineTo(s, s * 0.45); ctx.lineTo(0, s * 0.95); ctx.lineTo(-s * 0.85, s * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.strokeStyle = `rgba(255, 225, 130, ${fade.toFixed(3)})`;
        ctx.lineWidth = 2.8 + rnd() * 2.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx * 0.045, py - (vy + 840 * age) * 0.045); ctx.stroke();
        ctx.restore();
      }
    }
  }
}

function drawKettleSteam(ctx, spoutX, spoutY, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 8; i++) {
    const u = (t * 0.45 + i / 8) % 1;
    const sx = spoutX + Math.sin(u * 5 + i) * (10 + u * 26) + u * 18;
    const sy = spoutY - u * 165;
    const r = 10 + u * 34;
    const a = Math.sin(u * Math.PI) * 0.22;
    const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
    g.addColorStop(0, `rgba(245, 240, 232, ${a.toFixed(3)})`);
    g.addColorStop(1, 'rgba(245, 240, 232, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGoldShimmers(ctx, pts, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  pts.forEach(([x, y, ph], i) => {
    const s = Math.pow(Math.max(0, Math.sin(t * 3.2 + ph)), 5);
    if (s < 0.05) return;
    const r = (12 + (i % 4) * 7) * s;
    ctx.strokeStyle = `rgba(255, 250, 200, ${(0.9 * s).toFixed(3)})`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
  });
  ctx.restore();
}

function drawPickaxeSparks(ctx, x, y, age) {
  if (age < 0 || age > 0.85) return;
  const rnd = seeded(9182);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  if (age < 0.22) {
    const k = Math.exp(-age * 14);
    const g = ctx.createRadialGradient(x, y, 2, x, y, 165);
    g.addColorStop(0, `rgba(255, 250, 210, ${0.9 * k})`);
    g.addColorStop(0.5, `rgba(255, 190, 75, ${0.45 * k})`);
    g.addColorStop(1, 'rgba(255, 140, 30, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 165, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 24; i++) {
    const ang = Math.PI * 0.55 + (rnd() - 0.5) * 1.9;
    const spd = 160 + rnd() * 380;
    const vx = Math.cos(ang) * spd;
    const vy = Math.sin(ang) * spd - 160 * rnd();
    const px = x + vx * age;
    const py = y + vy * age + 520 * age * age;
    const a = Math.max(0, 1 - age / 0.82);
    ctx.strokeStyle = `rgba(255, 224, 125, ${a.toFixed(3)})`;
    ctx.lineWidth = 2.6 + rnd() * 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - vx * 0.04, py - (vy + 1040 * age) * 0.04); ctx.stroke();
  }
  ctx.restore();
}

function drawFootDust(ctx, puffs, t) {
  ctx.save();
  for (const p of puffs) {
    const age = t - p.t0;
    if (age < 0 || age > 0.85) continue;
    const u = age / 0.85;
    const r = (p.r || 12) + u * 34;
    const a = (1 - u) * (p.a || 0.35);
    const g = ctx.createRadialGradient(p.x - u * 22, p.y - u * 18, 2, p.x - u * 22, p.y - u * 18, r);
    g.addColorStop(0, `rgba(215, 185, 142, ${a.toFixed(3)})`);
    g.addColorStop(1, 'rgba(215, 185, 142, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x - u * 22, p.y - u * 18, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Massive Dynamite Cavern Explosion (L20)!
function drawBigExplosion(ctx, cx, cy, age, W, H) {
  if (age < 0) return;
  const rnd = seeded(4421);
  // 1) Blinding white-orange core flash
  if (age < 0.7) {
    const k = Math.exp(-age * 4.5);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const r = 180 + age * 1450;
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
    g.addColorStop(0, `rgba(255, 255, 240, ${0.98 * k})`);
    g.addColorStop(0.35, `rgba(255, 175, 55, ${0.82 * k})`);
    g.addColorStop(0.7, `rgba(235, 80, 20, ${0.42 * k})`);
    g.addColorStop(1, 'rgba(180, 30, 10, 0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // 2) Billowing warm smoke clouds & flying rock chunks
  if (age < 2.2) {
    const u = age / 2.2;
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = (80 + rnd() * 520) * Math.pow(u, 0.65);
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist - u * 120;
      const rr = 90 + rnd() * 190 * (0.5 + u);
      const a = Math.sin(Math.min(1, u * 1.4) * Math.PI) * 0.55;
      const sg = ctx.createRadialGradient(px, py, 10, px, py, rr);
      sg.addColorStop(0, `rgba(195, 155, 115, ${a.toFixed(3)})`);
      sg.addColorStop(1, 'rgba(140, 105, 75, 0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

// Swirling clearing dust curtain (L21: "And when the dust finally cleared...")
function drawDustCurtain(ctx, W, H, clearU, t) {
  const alpha = Math.max(0, 1 - clearU);
  if (alpha <= 0.01) return;
  const rnd = seeded(6612);
  ctx.save();
  ctx.fillStyle = `rgba(176, 140, 104, ${(alpha * 0.62).toFixed(3)})`;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) {
    const bx = rnd() * W + Math.sin(t * 0.8 + i) * 60 + clearU * (i % 2 ? 260 : -260);
    const by = rnd() * H - clearU * 140;
    const r = 220 + rnd() * 240;
    const g = ctx.createRadialGradient(bx, by, 10, bx, by, r);
    g.addColorStop(0, `rgba(218, 185, 145, ${(alpha * 0.55).toFixed(3)})`);
    g.addColorStop(1, 'rgba(190, 155, 115, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawVignette(ctx, W, H, strength = 0.35) {
  ctx.save();
  const g = ctx.createRadialGradient(W * 0.5, H * 0.48, W * 0.35, W * 0.5, H * 0.5, H * 0.68);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(10,6,3,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}
