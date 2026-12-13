// @ts-nocheck
// shadow-thief round 8: the cast redrawn in the user's own character style, ported from
// review/char_style_test/test_toon.js (an organic pebble head, a pear torso, brush outlines that swell and taper, soft
// 3D shading, lidded/glow eyes). Changes from the test: the arms take elbow and hand points from our poses (cast.ts),
// the face shifts with the head's turn, pink cheeks, shock lines, a coin in hand, and a lab coat pattern for Ida.
export const INK = '#201D2B';
const R2D = Math.PI / 180;

export function shadeOf(hex, k = 0.78) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}

export function tintOf(hex, amt = 0.28) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + (255 - v) * amt)));
  return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}

// ---------- Variable-Width Brush Outline Helpers ----------
function sampleCubic(p0, p1, p2, p3, n = 20) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return pts;
}

/** Stroke a closed loop of cubic Bezier segments with smoothly varying ink width per sample */
function strokeVariableClosed(g, segs, widthAtFn, col = INK) {
  const pts = [];
  segs.forEach(([p0, p1, p2, p3]) => pts.push(...sampleCubic(p0, p1, p2, p3, 18)));
  const N = pts.length;
  const outer = [], inner = [];
  for (let i = 0; i < N; i++) {
    const prev = pts[(i - 1 + N) % N], cur = pts[i], next = pts[(i + 1) % N];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    // Right/outward normal assuming clockwise winding
    const nx = dy, ny = -dx;
    const hw = widthAtFn(cur[0], cur[1], i / N) * 0.5;
    outer.push([cur[0] + nx * hw, cur[1] + ny * hw]);
    inner.push([cur[0] - nx * hw, cur[1] - ny * hw]);
  }
  g.save();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(outer[0][0], outer[0][1]);
  for (let i = 1; i < N; i++) g.lineTo(outer[i][0], outer[i][1]);
  g.closePath();
  g.moveTo(inner[N - 1][0], inner[N - 1][1]);
  for (let i = N - 2; i >= 0; i--) g.lineTo(inner[i][0], inner[i][1]);
  g.closePath();
  g.fill('evenodd');
  g.restore();
}

/** Stroke an open curve (limbs, eyebrows) with variable brush thickness along t=0..1 */
function strokeVariableOpen(g, pts, widthFn, col = INK) {
  const N = pts.length;
  const left = [], right = [];
  for (let i = 0; i < N; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(N - 1, i + 1)];
    let dx = p1[0] - p0[0], dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const nx = -dy, ny = dx;
    const hw = widthFn(i / (N - 1)) * 0.5;
    left.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    right.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
  }
  g.save();
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < N; i++) g.lineTo(left[i][0], left[i][1]);
  // Round end cap at tip
  const endR = widthFn(1) * 0.5;
  g.arc(pts[N - 1][0], pts[N - 1][1], endR, 0, Math.PI * 2);
  for (let i = N - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  g.fill();
  // Round cap at start & end explicitly
  const startR = widthFn(0) * 0.5;
  g.beginPath(); g.arc(pts[0][0], pts[0][1], startR, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(pts[N - 1][0], pts[N - 1][1], endR, 0, Math.PI * 2); g.fill();
  g.restore();
}

function sampleQuad(p0, p1, p2, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return pts;
}

export function drawTestToon(g, look = {}, st = {}) {
  const L = {
    body: '#3C5470',
    head: '#FBFBFD',
    hat: 'none',
    neck: 'none',
    pattern: 'plain',
    extra: [],
    rimDir: -1,
    ...look,
  };
  const S = {
    mood: 'neutral',
    look: [0, 0],
    blink: 0,
    talk: 0,
    armL: [10, 8],
    armR: [10, 8],
    legs: 'stand',
    phase: 0,
    lean: 0,
    bob: 0,
    squash: 0,
    headTilt: 0,
    aura: null,
    ...st,
  };

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (S.flip) { g.translate(512, 0); g.scale(-1, 1); }

  const kbLean = S.legs === 'knockback' ? -28 : S.legs === 'lunge' ? 12 : S.legs === 'fallen' ? -68 : 0;
  const leanDeg = (S.lean || 0) + kbLean;
  const shiftX = -Math.sin(leanDeg * R2D) * 480;
  g.translate(256 + shiftX, 1000);
  g.rotate(leanDeg * R2D);
  g.translate(-256, -1000);

  const sit = S.legs === 'sit', crouch = S.legs === 'crouch', jump = S.legs === 'jump';
  const by = (sit ? 195 : 0) + (crouch ? 115 : 0) + (L.kid ? 185 : 0) + (S.bob || 0) + (jump ? -58 : 0);
  const sq = 1 + (S.squash || 0) - (crouch ? 0.08 : 0);
  const bx = 256, top = 334 + by, bot = 616 + by * 0.98, bw = 96;
  const hipY = bot - 30;

  // Optional fiery energy aura behind character
  if (S.aura === 'fire' || S.mood === 'rage') {
    g.save();
    const fl = g.createLinearGradient(bx, 18, bx, bot + 55);
    fl.addColorStop(0, 'rgba(255, 242, 130, 0.92)');
    fl.addColorStop(0.5, 'rgba(250, 192, 54, 0.76)');
    fl.addColorStop(1, 'rgba(240, 145, 36, 0.48)');
    g.fillStyle = fl; g.strokeStyle = '#D9821E'; g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(bx - 78, bot + 45);
    g.quadraticCurveTo(bx - 135, bot - 45, bx - 98, top + 30);
    g.quadraticCurveTo(bx - 155, top - 65, bx - 104, 150);
    g.quadraticCurveTo(bx - 132, 65, bx - 48, 42);
    g.quadraticCurveTo(bx, 10, bx + 48, 42);
    g.quadraticCurveTo(bx + 132, 65, bx + 104, 150);
    g.quadraticCurveTo(bx + 155, top - 65, bx + 98, top + 30);
    g.quadraticCurveTo(bx + 135, bot - 45, bx + 78, bot + 45);
    g.closePath();
    g.fill(); g.stroke();
    [[-126, top + 75, 0.95], [126, top + 65, 0.95], [-116, 175, 0.85], [118, 170, 0.85], [-48, 36, 0.75], [48, 36, 0.75]].forEach(([dx, fy, sc], i) => {
      g.save(); g.translate(bx + dx, fy); g.scale(sc * (i % 2 ? -1 : 1), sc);
      g.fillStyle = 'rgba(255, 224, 92, 0.94)'; g.strokeStyle = '#B86A14'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-22, 6, -18, -28, 0, -48); g.bezierCurveTo(22, -24, 24, 10, 0, 26); g.fill(); g.stroke();
      g.restore();
    });
    g.restore();
  }

  // ---- 1. Brush-Tapered Stick Legs + Sharp Articulated L-Feet ----
  const drawFoot = (fx, fy, side) => {
    strokeVariableOpen(g, [[fx, fy - 5], [fx + side * 18, fy - 4], [fx + side * 36, fy - 2]], (u) => 15 - u * 5);
  };

  // limbs 'full' (Dec 2026 option): trouser tubes and shoes instead of ink sticks, skin arms and mitten hands
  const full = L.limbs === 'full';
  const skin = L.skin || L.head;
  const fullLeg = (pts, fx, fy, side) => {
    const col = L.trouserCol || '#3B4A5E';
    const lit = side * (L.rimDir || -1) > 0;
    strokeVariableOpen(g, pts, (u) => 50 - u * 8);
    strokeVariableOpen(g, pts, (u) => 37 - u * 8, lit ? tintOf(col, 0.14) : shadeOf(col, 0.86));
    const sc = L.shoeCol || '#2A1E18';
    g.save(); g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = sc;
    g.beginPath(); g.moveTo(fx - side * 20, fy - 4);
    g.quadraticCurveTo(fx - side * 20, fy - 30, fx + side * 6, fy - 30);
    g.quadraticCurveTo(fx + side * 46, fy - 26, fx + side * 50, fy - 6);
    g.lineTo(fx + side * 50, fy + 2); g.lineTo(fx - side * 20, fy + 2); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.ellipse(fx + side * 20, fy - 20, 10, 4, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const leg = (sx, side) => {
    let kx, ky, fx, fy;
    if (sit) {
      kx = sx + side * 48; ky = hipY + 34; fx = sx + side * 42; fy = 1000;
      if (full) { fullLeg(sampleQuad([sx, hipY], [kx, ky], [fx, fy - 5]), fx, fy, side); return; }
      strokeVariableOpen(g, [[sx, hipY], [kx, ky], [fx, fy - 5]], (u) => 16 - Math.sin(u * Math.PI) * 3);
      drawFoot(fx, fy, side);
      return;
    } else if (S.legs === 'walk' || S.legs === 'run') {
      const amp = S.legs === 'run' ? 1.0 : 0.6;
      const a = Math.sin(S.phase + (side > 0 ? Math.PI : 0)) * amp;
      const lift = Math.max(0, -Math.cos(S.phase + (side > 0 ? Math.PI : 0))) * (S.legs === 'run' ? 68 : 34);
      kx = sx + a * 26 + side * 8; ky = hipY + 195 - lift * 0.55;
      fx = sx + a * 38 + side * 12; fy = 1000 - lift;
    } else if (crouch) {
      kx = sx + side * 56; ky = hipY + 125; fx = sx + side * 30; fy = 1000;
    } else if (S.legs === 'wide') {
      kx = sx + side * 34; ky = hipY + 195; fx = sx + side * 54; fy = 1000;
    } else if (jump) {
      kx = sx + side * 42; ky = hipY + 165; fx = sx + side * 20; fy = 942;
    } else {
      kx = sx + side * 10; ky = hipY + 195; fx = sx + side * 12; fy = 1000;
    }
    const pts = sampleQuad([sx, hipY], [kx, ky], [fx, fy - 5]);
    if (full) { fullLeg(pts, fx, fy, side); return; }
    strokeVariableOpen(g, pts, (u) => 16.5 - u * 3.5);
    drawFoot(fx, fy, side);
  };
  leg(bx - 42, -1);
  leg(bx + 42, 1);

  // ---- 2. Pear-Bean Torso with Variable-Width Calligraphic Outline ----
  // Narrower upper shoulders (~58px) swelling gently to wider belly/hips (~96px) -> soft rounded bottom
  const bodySegs = [
    [[bx - 56, top + 14], [bx - 28, top - 10], [bx + 28, top - 10], [bx + 56, top + 14]],
    [[bx + 56, top + 14], [bx + 86, top + 58], [bx + bw + 8, bot - 108], [bx + bw - 2, bot - 42]],
    [[bx + bw - 2, bot - 42], [bx + bw - 8, bot + 14], [bx - bw + 8, bot + 14], [bx - bw + 2, bot - 42]],
    [[bx - bw + 2, bot - 42], [bx - bw - 8, bot - 108], [bx - 86, top + 58], [bx - 56, top + 14]],
  ];
  const body = new Path2D();
  body.moveTo(bodySegs[0][0][0], bodySegs[0][0][1]);
  bodySegs.forEach(([, p1, p2, p3]) => body.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]));
  body.closePath();

  const bg = g.createLinearGradient(bx - bw, top, bx + bw, top);
  bg.addColorStop(0, tintOf(L.body, 0.34));
  bg.addColorStop(0.28, L.body);
  bg.addColorStop(0.75, shadeOf(L.body, 0.85));
  bg.addColorStop(1, shadeOf(L.body, 0.66));
  if (L.hem) drawCoatHem(g, L, bg, bx, bot, bw);
  g.fillStyle = bg;
  g.fill(body);

  g.save();
  g.clip(body);
  drawRefPattern(g, L, bx, top, bot, bw);
  drawRefExtras(g, L, bx, top, bot);
  const specX = L.rimDir < 0 ? bx - 54 : bx + 54;
  g.fillStyle = 'rgba(255, 252, 240, 0.36)';
  g.beginPath();
  g.ellipse(specX, (top + bot) / 2 + 10, 17, 120, L.rimDir * 0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Variable-width outline on body: crisp thin (~6.5px) at top-right shoulder/collar, swelling boldly (~17.5px) along left belly & heavy bottom curve!
  strokeVariableClosed(g, bodySegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - top) / (bot - top))); // 0=shoulders, 1=bottom
    const leftSide = Math.max(0, (bx - x) / bw); // 1 at far left, 0 at center/right
    const bellySwell = Math.sin(ny * Math.PI) * 6.0;
    const botBold = ny > 0.65 ? (ny - 0.65) * 20.0 : 0;
    return 6.5 + leftSide * 4.5 + bellySwell + botBold;
  });

  drawRefNeckwear(g, L, bx, top, bot);
  if (L.aiguillette) drawAiguillette(g, bx, top);

  if (L.belt === 'holster') {
    g.save();
    g.strokeStyle = INK; g.lineWidth = 6.5;
    g.fillStyle = '#5C4434';
    g.beginPath(); g.roundRect(bx - 94, bot - 66, 188, 26, 8); g.fill(); g.stroke();
    g.fillStyle = '#F2C249';
    g.beginPath(); g.arc(bx + 24, bot - 53, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(bx + 24, bot - 53, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3E2D24';
    g.beginPath(); g.roundRect(bx - 82, bot - 42, 42, 74, 8); g.fill(); g.stroke();
    g.restore();
  }

  // ---- 3. Brush-Tapered Stick Arms + Clean Ink-Dot Hands ----
  const hands = {};
  const arm = (side, pts) => {
    const sx = bx + side * 66, sy = top + 48;
    // shadow-thief: elbow and hand come from our own poses (cast.ts), in this drawing's coordinates
    const [ex, ey, hx, hy] = pts;
    const P = sampleQuad([sx, sy], [bx + ex, ey + by], [bx + hx, hy + by]);
    if (full) {
      strokeVariableOpen(g, P, (t) => 34 - t * 6);
      strokeVariableOpen(g, P, (t) => 22 - t * 5, skin);
    } else strokeVariableOpen(g, P, (t) => 15.5 - t * 4.0);
    drawSleeve(g, L, side, [sx, sy], [bx + ex, ey + by], [bx + hx, hy + by]);
    if (full) {
      g.save(); g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = 5.5;
      g.beginPath(); g.arc(bx + hx, hy + by, 19, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.arc(bx + hx - side * 13, hy + by - 9, 8, 0, Math.PI * 2); g.fill(); g.stroke(); // the thumb
      g.restore();
    } else {
      g.fillStyle = INK;
      g.beginPath(); g.arc(bx + hx, hy + by, 12.5, 0, Math.PI * 2); g.fill();
    }
    hands[side < 0 ? 'L' : 'R'] = [bx + hx, hy + by];
  };
  arm(-1, S.armL);
  arm(1, S.armR);
  if (L.epaulettes) drawEpaulettes(g, L, bx, top);
  if (S.coin) {
    const [cx, cy] = hands.R;
    g.fillStyle = '#F2C14E'; g.strokeStyle = INK; g.lineWidth = 5;
    g.beginPath(); g.ellipse(cx + 6, cy - 22, 20, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(cx, cy - 30, 6, 8, 0, 0, Math.PI * 2); g.fill();
  }

  // ---- 4. Subtle Non-Circular Organic Cartoon Head + Strong Variable-Width Ink Outline ----
  // Full smooth brow/temples (no pinched triangle!), gently broader lower cheeks (+5% organic fullness), subtle soft jaw curve
  const hx = 256, hy = 186 + by * 0.99;
  const rx = 140, ryTop = 128, ryBot = 126;
  g.save();
  g.translate(hx, hy);
  g.rotate((S.headTilt || 0) * R2D);
  g.scale(1 + (S.squash || 0) * -0.25, sq);
  g.translate(-hx, -hy);

  if (L.hat === 'bun') {
    g.fillStyle = L.hatCol || '#6B4A3A';
    g.beginPath(); g.arc(hx + 12, hy - ryTop - 8, 46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  }

  // Smooth organic pebble-oval (wide full forehead ±132, plump mid-lower cheek ±143, soft rounded jaw — zero triangle/circle look!)
  const headSegs = [
    // Full rounded top crown
    [[hx - 128, hy - 44], [hx - 104, hy - ryTop - 4], [hx + 104, hy - ryTop - 4], [hx + 128, hy - 44]],
    // Right temple smoothly down to slightly fuller lower cheek
    [[hx + 128, hy - 44], [hx + rx + 5, hy - 6], [hx + rx + 6, hy + 38], [hx + 124, hy + 76]],
    // Softly broad rounded jaw/chin across bottom
    [[hx + 124, hy + 76], [hx + 94, hy + ryBot + 4], [hx - 94, hy + ryBot + 4], [hx - 124, hy + 76]],
    // Plump left lower cheek back up to left temple
    [[hx - 124, hy + 76], [hx - rx - 6, hy + 38], [hx - rx - 5, hy - 6], [hx - 128, hy - 44]],
  ];
  const head = new Path2D();
  head.moveTo(headSegs[0][0][0], headSegs[0][0][1]);
  headSegs.forEach(([, p1, p2, p3]) => head.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]));
  head.closePath();

  const hg = g.createRadialGradient(hx - 48, hy - 52, 18, hx + 22, hy + 28, rx * 1.48);
  hg.addColorStop(0, '#FFFFFF');
  hg.addColorStop(0.55, L.head);
  hg.addColorStop(0.84, shadeOf(L.head, 0.92));
  hg.addColorStop(1, shadeOf(L.head, 0.82));
  g.fillStyle = hg;
  g.fill(head);

  g.save();
  g.clip(head);
  g.fillStyle = 'rgba(255, 248, 224, 0.65)';
  g.beginPath();
  g.ellipse(hx + L.rimDir * 98, hy - 22, 42, 94, L.rimDir * -0.2, 0, Math.PI * 2);
  g.fill();
  if (S.mood === 'ko' || L.extra.includes('bruise')) {
    const br = g.createRadialGradient(hx - 20, hy + 24, 6, hx - 20, hy + 24, 74);
    br.addColorStop(0, 'rgba(186, 134, 88, 0.62)');
    br.addColorStop(1, 'rgba(186, 134, 88, 0)');
    g.fillStyle = br;
    g.fillRect(hx - 160, hy - 150, 320, 300);
  }
  g.restore();

  // Variable-width outline on head: crisp thin ~7px at sunlit top-right crown -> bold 16-18px along left cheek & heavy jaw!
  strokeVariableClosed(g, headSegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - (hy - ryTop)) / (ryTop + ryBot))); // 0=top, 1=chin
    const leftSide = Math.max(0, (hx - x) / rx);
    const cheek = Math.abs(x - hx) / rx;
    const jawBold = ny > 0.55 ? (ny - 0.55) * 14.0 : 0;
    return 7.0 + leftSide * 4.5 + cheek * 2.5 + jawBold;
  });

  // Side hair tufts contoured cleanly onto cheek sides
  if (L.hair === 'sideTufts') {
    [-1, 1].forEach((s) => {
      g.fillStyle = L.hairCol || '#5B5968';
      g.strokeStyle = INK; g.lineWidth = 8;
      g.beginPath();
      g.moveTo(hx + s * (rx - 4), hy - 26);
      g.quadraticCurveTo(hx + s * (rx + 18), hy - 2, hx + s * (rx - 2), hy + 34);
      g.quadraticCurveTo(hx + s * (rx - 14), hy + 6, hx + s * (rx - 4), hy - 26);
      g.fill(); g.stroke();
    });
  } else if (L.hair === 'parted') {
    g.fillStyle = L.hairCol || '#2E2B3E';
    g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath();
    g.arc(hx, hy - 16, rx + 2, Math.PI * 1.04, Math.PI * 1.96);
    g.quadraticCurveTo(hx + 28, hy - 86, hx - 122, hy - 38);
    g.closePath();
    g.fill(); g.stroke();
  } else if (L.hair === 'bangs') {
    g.fillStyle = L.hairCol || '#2E211C';
    g.strokeStyle = INK; g.lineWidth = 7;
    g.beginPath();
    g.moveTo(hx - rx + 2, hy - 48);
    g.quadraticCurveTo(hx - 98, hy - 12, hx - 74, hy - 44);
    g.quadraticCurveTo(hx - 46, hy - 8, hx - 18, hy - 42);
    g.quadraticCurveTo(hx + 12, hy - 8, hx + 42, hy - 44);
    g.quadraticCurveTo(hx + 76, hy - 10, hx + 102, hy - 42);
    g.quadraticCurveTo(hx + rx - 6, hy - 20, hx + rx - 2, hy - 54);
    g.arc(hx, hy - 16, rx + 2, -0.25, Math.PI + 0.25, true);
    g.closePath();
    g.fill(); g.stroke();
  }

  drawRefFace(g, L, S, hx + (S.turn || 0) * 30, hy);
  if (L.blush && S.mood !== 'shock' && S.mood !== 'panic') {
    g.fillStyle = 'rgba(240, 120, 140, 0.32)';
    [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(hx + (S.turn || 0) * 30 + s * 74, hy + 46, 22, 13, 0, 0, Math.PI * 2); g.fill(); });
  }
  drawRefHat(g, L, hx, hy, rx - 4, ryTop);
  g.restore();
  const em = S.emanata || 0;
  if (em > 0 && (S.mood === 'shock' || S.mood === 'angry' || S.mood === 'panic')) {
    g.strokeStyle = INK;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9, r0 = 168, r1 = r0 + 46 * em;
      strokeVariableOpen(g, [[hx + Math.cos(a) * r0, hy + Math.sin(a) * r0], [hx + Math.cos(a) * r1, hy + Math.sin(a) * r1]], (t) => 10 - t * 4);
    }
  }
  g.restore();
  return hands;
}

function drawRefPattern(g, L, bx, top, bot, bw) {
  const pc = L.patCol || shadeOf(L.body, 0.68);
  g.strokeStyle = INK;
  if (L.pattern === 'apron') {
    const ag = g.createLinearGradient(bx - 76, top, bx + 76, top);
    ag.addColorStop(0, '#FFFFFF'); ag.addColorStop(0.6, L.patCol || '#EDE8DC'); ag.addColorStop(1, shadeOf(L.patCol || '#EDE8DC', 0.85));
    g.fillStyle = ag; g.lineWidth = 5.5;
    g.beginPath(); g.roundRect(bx - 66, top + 82, 132, bot - top - 40, 14); g.fill(); g.stroke();
    g.fillStyle = shadeOf(L.patCol || '#EDE8DC', 0.92);
    g.beginPath(); g.roundRect(bx - 42, top + 165, 84, 62, 8); g.fill(); g.stroke();
    if (L.pocketPens) {
      g.fillStyle = '#3B82F6'; g.fillRect(bx + 10, top + 148, 8, 24);
      g.fillStyle = '#F59E0B'; g.fillRect(bx + 24, top + 145, 8, 27);
    }
  } else if (L.pattern === 'labcoat') {
    g.fillStyle = L.patCol || '#3F8A86'; g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(bx - 40, top - 4); g.lineTo(bx, top + 92); g.lineTo(bx + 40, top - 4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx, top + 92); g.lineTo(bx, bot + 20); g.stroke();
    g.fillStyle = '#FFFFFF';
    [135, 190, 245].forEach((dy) => { g.beginPath(); g.arc(bx - 14, top + dy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
    g.fillStyle = shadeOf(L.body, 0.94); g.beginPath(); g.roundRect(bx + 22, top + 118, 44, 40, 6); g.fill(); g.stroke();
    g.fillStyle = '#E77A64'; g.fillRect(bx + 32, top + 100, 7, 24);
    g.fillStyle = '#3F8A86'; g.fillRect(bx + 46, top + 104, 7, 20);
  } else if (L.pattern === 'vest') {
    const vg = g.createLinearGradient(bx - bw, top, bx + bw, top);
    vg.addColorStop(0, tintOf(pc, 0.2)); vg.addColorStop(0.65, pc); vg.addColorStop(1, shadeOf(pc, 0.72));
    g.fillStyle = vg; g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(bx - 125, top - 10); g.lineTo(bx - 12, top + 98); g.lineTo(bx - 12, bot + 20); g.lineTo(bx - 125, bot + 20); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx + 125, top - 10); g.lineTo(bx + 12, top + 98); g.lineTo(bx + 12, bot + 20); g.lineTo(bx + 125, bot + 20); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F4CA50';
    [128, 175, 222].forEach((dy) => { g.beginPath(); g.arc(bx + 26, top + dy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
  } else if (L.pattern === 'royal') {
    g.fillStyle = '#3D314A'; g.fillRect(bx - 115, bot - 88, 230, 26); g.strokeRect(bx - 115, bot - 88, 230, 26);
    g.fillStyle = '#F5C443'; g.lineWidth = 4; g.strokeRect(bx - 16, bot - 90, 32, 30); g.fillRect(bx - 16, bot - 90, 32, 30);
    g.strokeStyle = '#F5C443'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(bx - 42, top + 8); g.quadraticCurveTo(bx, top + 108, bx + 42, top + 8); g.stroke();
    g.fillStyle = '#E0483E'; g.strokeStyle = '#F5C443'; g.lineWidth = 5;
    g.beginPath(); g.arc(bx, top + 96, 18, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.pattern === 'shirt') {
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx + 2, top + 30); g.lineTo(bx + 2, bot + 20); g.stroke();
    g.fillStyle = tintOf(L.body, 0.55);
    [70, 125, 180, 235].forEach((dy) => { g.beginPath(); g.arc(bx + 12, top + dy, 5, 0, Math.PI * 2); g.fill(); g.stroke(); });
    pocket(g, bx - 58, top + 92, 40, 44, shadeOf(L.body, 0.9), true);
  } else if (L.pattern === 'tunic') {
    g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx, top + 20); g.lineTo(bx, bot + 20); g.stroke();
    g.fillStyle = L.btnCol || '#E9C25A';
    [62, 112, 162, 212].forEach((dy) => { g.beginPath(); g.arc(bx, top + dy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
    [-1, 1].forEach((s) => pocket(g, bx + s * 50, top + 92, 42, 46, shadeOf(L.body, 0.88), true, L.btnCol || '#E9C25A'));
    if (L.belt === 'leather') belt(g, bx, bot - 92, '#4A3326', '#E9C25A');
  } else if (L.pattern === 'greatcoat') {
    const lc = pc;
    g.fillStyle = lc; g.lineWidth = 5;
    g.beginPath(); g.moveTo(bx - 58, top + 6); g.lineTo(bx - 6, top + 18); g.lineTo(bx - 10, top + 150); g.lineTo(bx - 78, top + 66); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx + 58, top + 6); g.lineTo(bx + 6, top + 18); g.lineTo(bx + 10, top + 150); g.lineTo(bx + 78, top + 66); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(bx + 8, top + 150); g.lineTo(bx + 8, bot + 20); g.stroke();
    g.fillStyle = L.btnCol || '#F2C14E';
    [-30, 38].forEach((dx) => [170, 214].forEach((dy) => { g.beginPath(); g.arc(bx + dx, top + dy, 8, 0, Math.PI * 2); g.fill(); g.stroke(); }));
    belt(g, bx, bot - 70, shadeOf(L.body, 0.55), L.btnCol || '#F2C14E');
  } else if (L.pattern === 'stripes') {
    g.fillStyle = pc;
    for (let y = top + 28; y < bot + 20; y += 40) g.fillRect(bx - 140, y, 280, 16);
  } else if (L.pattern === 'print') {
    // a shweshwe-style print: small white dots and diamonds on indigo, with a bright waist wrap
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let r = 0, y = top + 10; y < bot + 20; y += 26, r++) {
      for (let x = bx - 130 + (r % 2) * 13; x < bx + 130; x += 26) {
        if ((r + Math.round(x / 26)) % 3 === 0) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.closePath(); g.fill(); }
        else { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
      }
    }
    g.fillStyle = pc; g.lineWidth = 5;
    g.fillRect(bx - 140, bot - 112, 280, 26); g.strokeRect(bx - 140, bot - 112, 280, 26);
    // the wrap's knot: two loops and two tails
    [[-0.5, -1], [0.5, 1]].forEach(([r, s]) => { g.beginPath(); g.ellipse(bx + 40 + s * 16, bot - 99, 17, 10, r, 0, Math.PI * 2); g.fill(); g.stroke(); });
    [[-8, 26], [10, 34]].forEach(([dx, len]) => { g.beginPath(); g.roundRect(bx + 36 + dx, bot - 94, 10, len, 4); g.fill(); g.stroke(); });
    g.beginPath(); g.arc(bx + 40, bot - 99, 8, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.pattern === 'overalls') {
    const og = g.createLinearGradient(bx - 70, top, bx + 70, top);
    og.addColorStop(0, tintOf(pc, 0.22)); og.addColorStop(0.6, pc); og.addColorStop(1, shadeOf(pc, 0.78));
    g.fillStyle = og; g.lineWidth = 5.5;
    g.beginPath(); g.roundRect(bx - 56, top + 92, 112, bot - top, 12); g.fill(); g.stroke();
    g.fillRect(bx - 140, bot - 70, 280, 120); g.beginPath(); g.moveTo(bx - 140, bot - 70); g.lineTo(bx - 56, bot - 70); g.moveTo(bx + 56, bot - 70); g.lineTo(bx + 140, bot - 70); g.stroke();
    [-1, 1].forEach((s) => {
      g.beginPath(); g.moveTo(bx + s * 70, top - 6); g.lineTo(bx + s * 88, top - 2); g.lineTo(bx + s * 54, top + 100); g.lineTo(bx + s * 38, top + 96); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#E9C25A'; g.beginPath(); g.arc(bx + s * 44, top + 106, 7, 0, Math.PI * 2); g.fill(); g.stroke(); g.fillStyle = og;
    });
    pocket(g, bx, top + 150, 56, 44, shadeOf(pc, 0.86), false);
    g.setLineDash([7, 7]); g.lineWidth = 2.5; g.strokeStyle = tintOf(pc, 0.45);
    g.strokeRect(bx - 50, top + 98, 100, 200); g.setLineDash([]); g.strokeStyle = INK;
  } else if (L.pattern === 'cowboy') {
    g.fillStyle = '#E7C5A8'; g.fillRect(bx - 52, top + 40, 104, 10);
    g.fillStyle = '#FFFDF5'; g.lineWidth = 3.5;
    [90, 145, 200].forEach((dy) => { g.beginPath(); g.arc(bx, top + dy, 7, 0, Math.PI * 2); g.fill(); g.stroke(); });
  } else if (L.pattern === 'plaid_suspenders') {
    // Red flannel plaid + tan leather suspenders with brass buttons (reference miner look)
    g.fillStyle = 'rgba(72, 16, 14, 0.45)';
    for (let x = bx - 120; x <= bx + 120; x += 36) g.fillRect(x, top - 10, 10, bot - top + 40);
    for (let y = top + 16; y <= bot + 20; y += 38) g.fillRect(bx - 130, y, 260, 10);
    g.strokeStyle = 'rgba(28, 12, 14, 0.35)'; g.lineWidth = 2.5;
    for (let x = bx - 102; x <= bx + 120; x += 36) { g.beginPath(); g.moveTo(x, top); g.lineTo(x, bot + 20); g.stroke(); }
    belt(g, bx, bot - 54, '#5A3A22', '#E8B848');
    g.strokeStyle = INK; g.lineWidth = 5;
    [-46, 46].forEach((dx) => {
      g.fillStyle = '#C8924C';
      g.fillRect(bx + dx - 11, top - 8, 22, bot - top - 40);
      g.strokeRect(bx + dx - 11, top - 8, 22, bot - top - 40);
      g.fillStyle = '#F2C652';
      g.beginPath(); g.arc(bx + dx, bot - 58, 7, 0, Math.PI * 2); g.fill(); g.stroke();
    });
  } else if (L.pattern === 'hoodie') {
    // Teal pullover hoodie with kangaroo pocket & yellow collar/drawstring
    g.strokeStyle = INK; g.lineWidth = 5.5;
    g.fillStyle = shadeOf(L.body, 0.88);
    g.beginPath(); g.roundRect(bx - 56, bot - 118, 112, 74, 18); g.fill(); g.stroke();
    g.fillStyle = L.patCol || '#E6B63A';
    g.beginPath(); g.ellipse(bx, top + 10, 56, 20, 0, 0, Math.PI); g.fill(); g.stroke();
    g.strokeStyle = '#FFF2C2'; g.lineWidth = 4.5;
    [-18, 18].forEach((dx) => { g.beginPath(); g.moveTo(bx + dx, top + 24); g.lineTo(bx + dx * 1.1, top + 74); g.stroke(); });
  } else if (L.pattern === 'double_breasted') {
    // Spotless white double-breasted suit/vest with 2 columns of 3 charcoal buttons + optional lapel rose
    g.strokeStyle = INK; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx, top + 68); g.lineTo(bx, bot + 20); g.stroke();
    g.fillStyle = tintOf(L.body, 0.35);
    [-1, 1].forEach((s) => {
      g.beginPath(); g.moveTo(bx, top + 72); g.lineTo(bx + s * 56, top + 6); g.lineTo(bx + s * 66, top + 66); g.closePath(); g.fill(); g.stroke();
    });
    g.fillStyle = '#25212C';
    [-32, 32].forEach((dx) => [118, 174, 230].forEach((dy) => {
      g.beginPath(); g.arc(bx + dx, top + dy, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    }));
    if (L.lapelRose) {
      g.fillStyle = '#2E9A4E'; g.lineWidth = 3.5;
      g.beginPath(); g.ellipse(bx + 44, top + 72, 16, 8, 0.55, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#D92B38';
      g.beginPath(); g.arc(bx + 36, top + 58, 16, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#7A121C'; g.lineWidth = 3;
      g.beginPath(); g.arc(bx + 36, top + 58, 7, 0.3, Math.PI * 1.7); g.stroke();
    }
  } else if (L.pattern === 'waistcoat_chain') {
    // Victorian burgundy waistcoat with white V-shirt & gold pocket-watch chain
    g.fillStyle = '#FFFFFF'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(bx - 38, top - 6); g.lineTo(bx, top + 76); g.lineTo(bx + 38, top - 6); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx, top + 76); g.lineTo(bx, bot + 20); g.stroke();
    g.fillStyle = '#E8BE48';
    [106, 152, 198, 240].forEach((dy) => { g.beginPath(); g.arc(bx, top + dy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
    g.strokeStyle = INK; g.lineWidth = 8.5;
    g.beginPath(); g.moveTo(bx, top + 154); g.quadraticCurveTo(bx - 38, top + 216, bx - 76, top + 178); g.stroke();
    g.strokeStyle = '#F2C64E'; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx, top + 154); g.quadraticCurveTo(bx - 38, top + 216, bx - 76, top + 178); g.stroke();
  }
}

function drawRefNeckwear(g, L, bx, top) {
  const c = L.neckCol || '#D8343F';
  g.strokeStyle = INK; g.lineWidth = 6.5;
  drawRefCollar(g, L, bx, top);
  g.strokeStyle = INK; g.lineWidth = 6.5;
  if (L.neck === 'bowtie') {
    const y = top + 24, bt = new Path2D();
    bt.moveTo(bx, y); bt.bezierCurveTo(bx - 28, y - 26, bx - 58, y - 22, bx - 56, y); bt.bezierCurveTo(bx - 58, y + 22, bx - 28, y + 26, bx, y);
    bt.bezierCurveTo(bx + 28, y - 26, bx + 58, y - 22, bx + 56, y); bt.bezierCurveTo(bx + 58, y + 22, bx + 28, y + 26, bx, y);
    g.fillStyle = c; g.fill(bt); g.stroke(bt);
    g.fillStyle = shadeOf(c, 0.78); g.beginPath(); g.roundRect(bx - 12, y - 12, 24, 24, 6); g.fill(); g.stroke();
  } else if (L.neck === 'tie') {
    g.fillStyle = c;
    g.beginPath(); g.moveTo(bx - 13, top + 12); g.lineTo(bx + 13, top + 12); g.lineTo(bx + 19, top + 135); g.lineTo(bx, top + 166); g.lineTo(bx - 19, top + 135); g.closePath();
    g.fill(); g.stroke();
  } else if (L.neck === 'collar') {
    g.fillStyle = '#FFFFFF';
    [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(bx, top + 16); g.lineTo(bx + s * 52, top + 2); g.lineTo(bx + s * 36, top + 42); g.closePath(); g.fill(); g.stroke(); });
  }
}

// ---------- Outfit pieces (dressed cast: sleeves, coats, collars, sashes, braid) ----------
function quadAt(a, b, c, t) {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
}

function pocket(g, cx, y, w, h, col, flap, btn) {
  g.save(); g.strokeStyle = INK; g.lineWidth = 4.5; g.fillStyle = col;
  g.beginPath(); g.roundRect(cx - w / 2, y, w, h, 6); g.fill(); g.stroke();
  if (flap) {
    g.fillStyle = shadeOf(col, 0.9);
    g.beginPath(); g.moveTo(cx - w / 2 - 3, y - 4); g.lineTo(cx + w / 2 + 3, y - 4); g.lineTo(cx + w / 2 + 3, y + 12); g.lineTo(cx, y + 20); g.lineTo(cx - w / 2 - 3, y + 12); g.closePath(); g.fill(); g.stroke();
    if (btn) { g.fillStyle = btn; g.beginPath(); g.arc(cx, y + 12, 5, 0, Math.PI * 2); g.fill(); g.stroke(); }
  }
  g.restore();
}

function belt(g, bx, y, col, buckle) {
  g.save(); g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = col;
  g.fillRect(bx - 140, y, 280, 24); g.beginPath(); g.moveTo(bx - 140, y); g.lineTo(bx + 140, y); g.moveTo(bx - 140, y + 24); g.lineTo(bx + 140, y + 24); g.stroke();
  g.fillStyle = buckle; g.beginPath(); g.roundRect(bx - 17, y - 5, 34, 34, 5); g.fill(); g.stroke();
  g.fillStyle = col; g.beginPath(); g.roundRect(bx - 7, y + 5, 14, 14, 3); g.fill();
  g.restore();
}

function leopardSpots(g, x0, y0, x1, y1, step = 30) {
  for (let r = 0, y = y0; y < y1; y += step * 0.8, r++) {
    for (let x = x0 + (r % 2) * step * 0.5; x < x1; x += step) {
      const j = Math.sin(x * 12.9 + y * 78.2) * 5;
      g.fillStyle = '#4A2E1A';
      [[-6, -2], [5, -5], [6, 5], [-4, 6]].forEach(([dx, dy]) => { g.beginPath(); g.ellipse(x + dx + j, y + dy, 4.2, 3.2, dx * 0.1, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = '#B9782C'; g.beginPath(); g.arc(x + j, y, 3.4, 0, Math.PI * 2); g.fill();
    }
  }
}

/** A cloth sleeve over the ink arm: 'short' to mid upper arm, 'rolled' to the elbow with a rolled cuff, 'long' to the wrist. */
function drawSleeve(g, L, side, a, b, c) {
  const tEnd = { short: 0.3, rolled: 0.5, long: 0.8 }[L.sleeve];
  if (!tEnd) return;
  const col = L.sleeveCol || L.body;
  const lit = side * (L.rimDir || -1) > 0;
  const fill = lit ? tintOf(col, 0.16) : shadeOf(col, 0.86);
  const SP = [];
  for (let i = 0; i <= 12; i++) SP.push(quadAt(a, b, c, (tEnd * i) / 12));
  strokeVariableOpen(g, SP, (t) => 46 - t * 6);
  strokeVariableOpen(g, SP, (t) => 33 - t * 6, fill);
  const cuff = L.cuffCol || (L.sleeve === 'rolled' ? tintOf(col, 0.32) : shadeOf(col, 0.78));
  const CP = [quadAt(a, b, c, tEnd - 0.07), quadAt(a, b, c, tEnd)];
  strokeVariableOpen(g, CP, () => (L.sleeve === 'rolled' ? 50 : 44));
  strokeVariableOpen(g, CP, () => (L.sleeve === 'rolled' ? 37 : 31), cuff);
}

/** A long coat's skirt over the top of the legs. */
function drawCoatHem(g, L, fill, bx, bot, bw) {
  const h = L.hem;
  const hp = new Path2D();
  hp.moveTo(bx - bw + 4, bot - 60); hp.lineTo(bx - bw - 16, bot + h);
  hp.quadraticCurveTo(bx, bot + h + 14, bx + bw + 16, bot + h); hp.lineTo(bx + bw - 4, bot - 60); hp.closePath();
  g.save(); g.fillStyle = fill; g.fill(hp); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(hp);
  g.lineWidth = 5; g.beginPath(); g.moveTo(bx + 8, bot); g.lineTo(bx + 8, bot + h + 6); g.stroke();
  g.restore();
}

/** Things printed or worn over the torso cloth: a leopard-skin sash, white paint splats. Drawn clipped to the body. */
function drawRefExtras(g, L, bx, top, bot) {
  if (L.sash === 'leopard') {
    g.save(); g.translate(bx, (top + bot) / 2 - 20); g.rotate(0.92);
    const sw = 25;
    g.beginPath(); g.rect(-280, -sw, 560, sw * 2); g.fillStyle = '#E3B04B'; g.fill();
    g.save(); g.clip(); leopardSpots(g, -280, -sw, 280, sw, 26); g.restore();
    g.strokeStyle = INK; g.lineWidth = 5.5; g.beginPath(); g.moveTo(-280, -sw); g.lineTo(280, -sw); g.moveTo(-280, sw); g.lineTo(280, sw); g.stroke();
    g.restore();
  }
  if (L.splat) {
    const col = L.splatCol || '#FFFFFF';
    [[-62, 150, 15], [44, 215, 11], [74, 118, 8], [-22, 268, 13], [12, 96, 7], [-78, 236, 7], [58, 282, 10]].forEach(([dx, dy, r], i) => {
      const x = bx + dx, y = top + dy;
      g.fillStyle = col;
      g.beginPath(); g.ellipse(x, y, r * 1.15, r, i * 0.7, 0, Math.PI * 2); g.fill();
      [0.6, 2.2, 4.1].forEach((a, k) => { g.beginPath(); g.arc(x + Math.cos(a + i) * r * 1.8, y + Math.sin(a + i) * r * 1.6, r * (0.28 - k * 0.05), 0, Math.PI * 2); g.fill(); });
      if (i % 3 === 0) { g.beginPath(); g.roundRect(x - r * 0.22, y, r * 0.44, r * 2.2, r * 0.22); g.fill(); }
    });
  }
}

function drawRefCollar(g, L, bx, top) {
  g.save(); g.strokeStyle = INK; g.lineWidth = 5.5;
  if (L.pattern === 'shirt' || L.pattern === 'overalls' || L.pattern === 'stripes' && L.collar) {
    g.fillStyle = L.collarCol || tintOf(L.body, 0.45);
    [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(bx, top + 22); g.lineTo(bx + s * 56, top + 2); g.lineTo(bx + s * 42, top + 46); g.closePath(); g.fill(); g.stroke(); });
  } else if (L.pattern === 'tunic') {
    g.fillStyle = L.collarCol || shadeOf(L.body, 0.8);
    g.beginPath(); g.roundRect(bx - 54, top - 4, 108, 30, 10); g.fill(); g.stroke();
    g.fillStyle = L.btnCol || '#E9C25A';
    [-1, 1].forEach((s) => { g.beginPath(); g.roundRect(bx + s * 36 - 9, top + 2, 18, 18, 3); g.fill(); g.stroke(); });
  } else if (L.pattern === 'greatcoat') {
    g.fillStyle = L.collarCol || shadeOf(L.body, 0.75);
    [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(bx + s * 4, top + 20); g.lineTo(bx + s * 70, top - 4); g.lineTo(bx + s * 62, top + 52); g.closePath(); g.fill(); g.stroke(); });
  }
  g.restore();
}

function drawAiguillette(g, bx, top) {
  const rope = (w, col) => {
    g.strokeStyle = col; g.lineWidth = w;
    g.beginPath(); g.moveTo(bx - 62, top + 40); g.quadraticCurveTo(bx - 70, top + 150, bx - 20, top + 132); g.stroke();
    g.beginPath(); g.moveTo(bx - 62, top + 40); g.quadraticCurveTo(bx - 50, top + 110, bx - 22, top + 92); g.stroke();
  };
  g.save(); rope(11, INK); rope(6, '#F2C14E'); g.restore();
}

function drawEpaulettes(g, L, bx, top) {
  const col = L.epCol || '#F2C14E';
  g.save(); g.strokeStyle = INK;
  [-1, 1].forEach((s) => {
    g.save(); g.translate(bx + s * 64, top + 36); g.rotate(s * 0.42);
    g.fillStyle = shadeOf(col, 0.88); g.lineWidth = 3.5;
    for (let x = -22; x <= 22; x += 8) { g.beginPath(); g.roundRect(x - 3, 8, 6, 22, 3); g.fill(); g.stroke(); }
    g.fillStyle = col; g.lineWidth = 5;
    g.beginPath(); g.roundRect(-30, -13, 60, 26, 12); g.fill(); g.stroke();
    g.restore();
  });
  g.restore();
}

function drawRefEye(g, x, y, S, side, L) {
  const [lx, ly] = S.look;
  const m = S.mood;
  const bl = S.blink || 0;
  g.strokeStyle = INK;

  if (m === 'laugh' || m === 'cry' || m === 'wince') {
    g.lineWidth = 9.5;
    const s = side;
    g.beginPath(); g.moveTo(x - s * 22, y - 16); g.lineTo(x + s * 14, y + 2); g.lineTo(x - s * 22, y + 18); g.stroke();
    return;
  }

  if (m === 'wink' && side > 0) {
    g.lineWidth = 8.5;
    g.beginPath(); g.moveTo(x - 18, y + 4); g.quadraticCurveTo(x, y - 10, x + 18, y + 4); g.stroke();
    return;
  }

  if (m === 'ko') {
    g.lineWidth = 8.5;
    g.beginPath(); g.moveTo(x - 16, y - 14); g.lineTo(x + 16, y + 14); g.moveTo(x + 16, y - 14); g.lineTo(x - 16, y + 14); g.stroke();
    return;
  }

  if (m === 'shock' || m === 'panic' || m === 'rage') {
    const rx = 31, ry = 35;
    const eg = g.createRadialGradient(x, y, 4, x, y, ry);
    eg.addColorStop(0, '#FFFFFF'); eg.addColorStop(0.52, '#FFF6BE'); eg.addColorStop(1, '#F7DC6F');
    g.fillStyle = eg; g.lineWidth = 7;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(205, 165, 50, 0.45)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + lx * 7, y + ly * 6, 5.5, 0, Math.PI * 2); g.fill();
    return;
  }

  if (bl > 0.6) {
    g.lineWidth = 8; g.beginPath(); g.moveTo(x - 18, y + 4); g.quadraticCurveTo(x, y + 10, x + 18, y + 4); g.stroke();
    return;
  }

  const rx = 25, ry = 22;
  const eyeShape = new Path2D();
  eyeShape.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#FFFFFF'; g.fill(eyeShape);

  const lidLevel = (m === 'deadpan' || m === 'skeptical' || m === 'smug' || m === 'angry' || m === 'sly' || m === 'tired' || m === 'proud' || m === 'neutral') ? 1 : 0.35;
  const lidY = y - ry * 0.15 + (m === 'tired' || m === 'skeptical' ? 6 : 0);
  const slant = (m === 'deadpan' || m === 'smug' || m === 'angry' || m === 'sly') ? side * -9 : 0;

  g.save();
  g.clip(eyeShape);
  g.fillStyle = INK;
  g.beginPath(); g.ellipse(x + lx * 8, y + 6 + ly * 5, 8.5, 9.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x + lx * 8 - 3, y + 2 + ly * 5, 2.5, 0, Math.PI * 2); g.fill();

  if (lidLevel > 0.5) {
    g.fillStyle = shadeOf(L.head, 0.93);
    g.beginPath();
    g.moveTo(x - rx - 4, y - ry - 6); g.lineTo(x + rx + 4, y - ry - 6);
    g.lineTo(x + rx + 4, lidY - slant); g.lineTo(x - rx - 4, lidY + slant);
    g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(x - rx - 2, lidY + slant); g.lineTo(x + rx + 2, lidY - slant); g.stroke();
  }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 6.5; g.stroke(eyeShape);
}

function drawRefFace(g, L, S, hx, hy) {
  const m = S.mood;
  const tight = L.extra.includes('glasses') ? 38 : 44;
  const ey = hy + 4;

  // Calligraphic brush-tapered eyebrows (thicker inner brow, tapered outer tip!)
  const browMap = {
    neutral: [4, -4], deadpan: [2, 14], skeptical: [4, 2], smug: [2, 14], happy: [10, -4], laugh: [14, -8],
    wink: [8, -2], wince: [-6, 22], shock: [22, -4], panic: [24, -14], worried: [12, -16], angry: [-4, 24],
    rage: [-6, 28], sad: [10, -18], cry: [14, -14], sly: [2, 16], proud: [8, 2], ko: [10, -12],
  };
  const brow = browMap[m] || [4, 0];
  [-1, 1].forEach((s) => {
    let lift = brow[0], tilt = brow[1] * s;
    if ((m === 'smug' || m === 'sly' || m === 'skeptical') && s > 0) { lift = 12; tilt = -8; }
    const by2 = ey - 40 - lift;
    const pts = sampleQuad(
      [hx + s * (tight - 22), by2 + tilt * 0.45],
      [hx + s * tight, by2 - 6],
      [hx + s * (tight + 24), by2 - tilt * 0.45]
    );
    strokeVariableOpen(g, pts, (t) => 12.5 - t * 4.5);
  });

  drawRefEye(g, hx - tight, ey, S, -1, L);
  drawRefEye(g, hx + tight, ey, S, 1, L);

  if (S.tears || m === 'cry' || m === 'sad') {
    [-1, 1].forEach((s) => {
      const tx = hx + s * tight;
      if (m === 'cry') {
        g.fillStyle = '#BFEFFF'; g.strokeStyle = '#53A8D8'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(tx - 16, ey + 14); g.lineTo(tx + 16, ey + 14); g.lineTo(tx + 20, ey + 86); g.lineTo(tx - 20, ey + 86); g.closePath();
        g.fill(); g.stroke();
      } else {
        g.fillStyle = '#9ADDFB'; g.beginPath(); g.ellipse(tx + s * 6, ey + 38, 7, 15, 0, 0, Math.PI * 2); g.fill();
      }
    });
  }

  if (L.extra.includes('glasses')) {
    g.strokeStyle = INK; g.lineWidth = 5.5;
    [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(hx + s * tight, ey, 33, 28, 0, 0, Math.PI * 2); g.stroke(); });
    g.beginPath(); g.moveTo(hx - 6, ey - 3); g.lineTo(hx + 6, ey - 3); g.stroke();
  }
  if (L.extra.includes('monocle')) {
    g.strokeStyle = '#D4A534'; g.lineWidth = 5.5;
    g.beginPath(); g.ellipse(hx + tight, ey, 34, 29, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(hx + tight + 24, ey + 22); g.quadraticCurveTo(hx + tight + 42, ey + 88, hx + tight + 12, ey + 135); g.stroke();
  }

  const my = ey + 56, t = S.talk || 0;
  g.strokeStyle = INK; g.lineWidth = 7.5;

  if (m === 'shock' || m === 'panic' || m === 'rage') {
    const mw = 68, mh = 42 + t * 8;
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.roundRect(hx - mw / 2, my - 12, mw, mh, 16); g.fill(); g.stroke();
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(hx - mw / 2 + 4, my - 12 + mh / 2); g.lineTo(hx + mw / 2 - 4, my - 12 + mh / 2);
    [-14, 14].forEach((dx) => { g.moveTo(hx + dx, my - 10); g.lineTo(hx + dx, my - 14 + mh); });
    g.stroke();
  } else if (m === 'wince') {
    if (t > 0.12) {
      g.fillStyle = '#4B1C2E';
      g.beginPath(); g.ellipse(hx, my + 8, 28, 22 + t * 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      g.beginPath(); g.moveTo(hx - 26, my + 12); g.quadraticCurveTo(hx, my - 12, hx + 26, my + 12); g.stroke();
    }
  } else if (m === 'laugh' || m === 'cry' || m === 'smug' || t > 0.15) {
    const mw = m === 'laugh' || m === 'cry' ? 42 : 44;
    const mh = m === 'cry' ? 44 : m === 'laugh' ? 36 : 26 + t * 18;
    const mouth = new Path2D();
    if (m === 'cry') {
      mouth.moveTo(hx - mw, my + 24); mouth.quadraticCurveTo(hx, my - 22, hx + mw, my + 24); mouth.quadraticCurveTo(hx, my + 38, hx - mw, my + 24);
    } else {
      mouth.moveTo(hx - mw, my - 8); mouth.quadraticCurveTo(hx, my - 12, hx + mw, my - 8);
      mouth.bezierCurveTo(hx + mw + 4, my + mh, hx - mw - 4, my + mh, hx - mw, my - 8);
    }
    mouth.closePath();
    g.fillStyle = '#4B1C2E'; g.fill(mouth);
    g.save(); g.clip(mouth);
    g.fillStyle = '#E67A8B'; g.beginPath(); g.ellipse(hx, my + mh * 0.72, mw * 0.65, mh * 0.48, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#FFFFFF'; g.fillRect(hx - mw, my - 16, mw * 2, 16);
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(hx - mw, my); g.lineTo(hx + mw, my); g.stroke();
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 7.5; g.stroke(mouth);
  } else if (m === 'deadpan' || m === 'skeptical') {
    g.beginPath(); g.moveTo(hx - 18, my + 2); g.lineTo(hx + 18, my + 2); g.stroke();
  } else if (m === 'happy' || m === 'proud' || m === 'wink') {
    g.beginPath(); g.moveTo(hx - 24, my); g.quadraticCurveTo(hx, my + 20, hx + 24, my); g.stroke();
  } else if (m === 'sly') {
    g.beginPath(); g.moveTo(hx - 20, my + 4); g.quadraticCurveTo(hx + 6, my + 16, hx + 24, my - 6); g.stroke();
  } else if (m === 'ko') {
    g.beginPath(); g.moveTo(hx - 20, my + 4); g.quadraticCurveTo(hx, my - 6, hx + 20, my + 6); g.stroke();
  } else {
    g.beginPath(); g.moveTo(hx - 18, my + 2); g.lineTo(hx + 18, my + 2); g.stroke();
  }

  if (L.beard === 'longWhite') {
    const bg2 = g.createLinearGradient(hx - 70, my, hx + 70, my + 150);
    bg2.addColorStop(0, '#FFFFFF'); bg2.addColorStop(1, '#D5D4DF');
    g.fillStyle = bg2; g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath();
    g.moveTo(hx - 110, ey + 26); g.quadraticCurveTo(hx - 48, my + 18, hx, my + 18); g.quadraticCurveTo(hx + 48, my + 18, hx + 110, ey + 26);
    g.quadraticCurveTo(hx + 102, my + 135, hx, my + 178); g.quadraticCurveTo(hx - 102, my + 135, hx - 110, ey + 26);
    g.fill(); g.stroke();
    g.strokeStyle = 'rgba(33,30,44,0.22)'; g.lineWidth = 4;
    [-36, 0, 36].forEach((dx) => { g.beginPath(); g.moveTo(hx + dx, my + 45); g.lineTo(hx + dx * 0.5, my + 145); g.stroke(); });
  } else if (L.beard === 'goatee') {
    g.fillStyle = L.hairCol || '#2E2A3A'; g.strokeStyle = INK; g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(hx - 46, my + 18); g.quadraticCurveTo(hx, my + 32, hx + 46, my + 18); g.lineTo(hx, my + 98); g.closePath();
    g.fill(); g.stroke();
  }
  if (L.extra.includes('mustache')) {
    g.fillStyle = L.mustacheCol || '#342B38'; g.strokeStyle = INK; g.lineWidth = L.handlebar ? 6 : 4.5;
    g.beginPath();
    if (L.handlebar) {
      g.moveTo(hx, my - 22);
      g.bezierCurveTo(hx - 30, my - 44, hx - 76, my - 28, hx - 86, my - 6);
      g.bezierCurveTo(hx - 98, my + 14, hx - 74, my + 24, hx - 66, my + 8);
      g.bezierCurveTo(hx - 46, my + 12, hx - 20, my + 4, hx, my - 6);
      g.bezierCurveTo(hx + 20, my + 4, hx + 46, my + 12, hx + 66, my + 8);
      g.bezierCurveTo(hx + 74, my + 24, hx + 98, my + 14, hx + 86, my - 6);
      g.bezierCurveTo(hx + 76, my - 28, hx + 30, my - 44, hx, my - 22);
    } else {
      g.moveTo(hx, my - 18);
      g.bezierCurveTo(hx - 22, my - 34, hx - 62, my - 20, hx - 64, my + 2);
      g.bezierCurveTo(hx - 42, my - 6, hx - 18, my - 4, hx, my - 10);
      g.bezierCurveTo(hx + 18, my - 4, hx + 42, my - 6, hx + 64, my + 2);
      g.bezierCurveTo(hx + 62, my - 20, hx + 22, my - 34, hx, my - 18);
    }
    g.fill(); g.stroke();
  }
  if (L.extra.includes('straw')) {
    g.strokeStyle = INK; g.fillStyle = '#F2CE6B'; g.lineWidth = 4;
    g.save(); g.translate(hx - 18, my + 2); g.rotate(0.22);
    g.fillRect(-78, -5, 80, 10); g.strokeRect(-78, -5, 80, 10);
    g.restore();
  }

  if (S.sweat || m === 'panic' || m === 'worried') {
    const drops = m === 'panic'
      ? [[-136, -55, -0.7], [-152, 10, -1.2], [138, -52, 0.7], [154, 14, 1.2]]
      : [[124, -58, 0.35]];
    drops.forEach(([dx, dy, rot]) => {
      g.save(); g.translate(hx + dx, hy + dy); g.rotate(rot);
      const sg = g.createLinearGradient(0, -24, 0, 14);
      sg.addColorStop(0, '#E0F7FF'); sg.addColorStop(1, '#54BAE8');
      g.fillStyle = sg; g.strokeStyle = INK; g.lineWidth = 4.5;
      g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(16, 0, 0, 14); g.quadraticCurveTo(-16, 0, 0, -24);
      g.fill(); g.stroke(); g.restore();
    });
  }
}

function drawRefHat(g, L, hx, hy, rxTop, ryTop) {
  const c = L.hatCol || '#2E4F8E', top = hy - ryTop;
  g.strokeStyle = INK; g.lineWidth = 10.5;
  const gradHat = (col, x0, x1) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, tintOf(col, 0.32)); gr.addColorStop(0.55, col); gr.addColorStop(1, shadeOf(col, 0.72));
    return gr;
  };
  if (L.hat === 'tophat') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 24, rxTop * 1.24, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hx - rxTop * 0.68, top - 134, rxTop * 1.36, 157, 8); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E';
    g.fillRect(hx - rxTop * 0.68, top - 6, rxTop * 1.36, 24); g.strokeRect(hx - rxTop * 0.68, top - 6, rxTop * 1.36, 24);
    if (!L.noBuckle) {
      g.fillStyle = '#F7D259';
      g.fillRect(hx - 16, top - 10, 32, 32); g.strokeRect(hx - 16, top - 10, 32, 32);
    }
  } else if (L.hat === 'minerhat') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.45, hx + rxTop * 1.45);
    g.beginPath(); g.ellipse(hx, top + 34, rxTop * 1.46, 26, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(hx - rxTop * 0.78, top + 30);
    g.bezierCurveTo(hx - rxTop * 0.74, top - 78, hx - 22, top - 92, hx, top - 88);
    g.bezierCurveTo(hx + 22, top - 92, hx + rxTop * 0.74, top - 78, hx + rxTop * 0.78, top + 30);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#4B311E';
    g.fillRect(hx - rxTop * 0.76, top + 6, rxTop * 1.52, 20); g.strokeRect(hx - rxTop * 0.76, top + 6, rxTop * 1.52, 20);
    g.fillStyle = '#52443A'; g.lineWidth = 7;
    g.beginPath(); g.arc(hx, top - 20, 30, 0, Math.PI * 2); g.fill(); g.stroke();
    const lg = g.createRadialGradient(hx - 4, top - 24, 3, hx, top - 20, 24);
    lg.addColorStop(0, '#FFFFFF'); lg.addColorStop(0.55, '#FFF29C'); lg.addColorStop(1, '#F2B830');
    g.fillStyle = lg; g.lineWidth = 4.5;
    g.beginPath(); g.arc(hx, top - 20, 21, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.hat === 'beanie') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 34, rxTop * 1.02, 92, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 4.5; g.strokeStyle = 'rgba(32,29,43,0.45)';
    for (let dx = -88; dx <= 88; dx += 22) {
      g.beginPath(); g.moveTo(hx + dx * 0.45, top - 52); g.quadraticCurveTo(hx + dx, top - 10, hx + dx * 1.05, top + 16); g.stroke();
    }
    g.strokeStyle = INK; g.lineWidth = 9.5; g.fillStyle = shadeOf(c, 0.92);
    g.beginPath(); g.roundRect(hx - rxTop * 1.04, top + 8, rxTop * 2.08, 34, 14); g.fill(); g.stroke();
    g.lineWidth = 4; g.strokeStyle = 'rgba(32,29,43,0.4)';
    for (let dx = -110; dx <= 110; dx += 20) { g.beginPath(); g.moveTo(hx + dx, top + 10); g.lineTo(hx + dx, top + 40); g.stroke(); }
  } else if (L.hat === 'bowler') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.25, hx + rxTop * 1.25);
    g.beginPath(); g.ellipse(hx, top + 30, rxTop * 1.22, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(hx, top + 24, rxTop * 0.88, 92, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#1A1722';
    g.fillRect(hx - rxTop * 0.86, top + 2, rxTop * 1.72, 18); g.strokeRect(hx - rxTop * 0.86, top + 2, rxTop * 1.72, 18);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.ellipse(hx - 36, top - 28, 22, 10, -0.4, 0, Math.PI * 2); g.fill();
  } else if (L.hat === 'visor') {
    g.fillStyle = gradHat('#2C2836', hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 30, rxTop * 0.98, 52, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(46, 178, 94, 0.84)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(hx - rxTop * 1.05, top + 24); g.quadraticCurveTo(hx, top + 72, hx + rxTop * 1.05, top + 24); g.quadraticCurveTo(hx, top + 10, hx - rxTop * 1.05, top + 24); g.fill(); g.stroke();
  } else if (L.hat === 'cowboy') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.3, hx + rxTop * 1.3);
    g.beginPath(); g.ellipse(hx, top + 34, rxTop * 1.48, 20, -0.02, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(hx - rxTop * 0.72, top + 28); g.lineTo(hx - rxTop * 0.52, top - 78);
    g.quadraticCurveTo(hx, top - 96, hx + rxTop * 0.52, top - 78); g.lineTo(hx + rxTop * 0.72, top + 28);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E';
    g.fillRect(hx - rxTop * 0.68, top + 6, rxTop * 1.36, 18); g.strokeRect(hx - rxTop * 0.68, top + 6, rxTop * 1.36, 18);
  } else if (L.hat === 'crown') {
    g.fillStyle = gradHat('#F2C249', hx - rxTop * 0.7, hx + rxTop * 0.7);
    g.beginPath();
    g.moveTo(hx - 96, top + 28); g.lineTo(hx - 110, top - 76); g.lineTo(hx - 54, top - 28);
    g.lineTo(hx, top - 88); g.lineTo(hx + 54, top - 28); g.lineTo(hx + 110, top - 76); g.lineTo(hx + 96, top + 28);
    g.closePath(); g.fill(); g.stroke();
    [[-52, top + 6, '#E0483E'], [0, top - 2, '#3B82F6'], [52, top + 6, '#E0483E']].forEach(([gx, gy, gc]) => {
      g.fillStyle = gc; g.lineWidth = 4; g.beginPath(); g.arc(hx + gx, gy, 11, 0, Math.PI * 2); g.fill(); g.stroke();
    });
  } else if (L.hat === 'helmet') {
    g.fillStyle = L.band || '#D9423A';
    g.beginPath(); g.ellipse(hx + 22, top - 56, 56, 32, -0.35, Math.PI * 0.7, Math.PI * 1.9); g.fill(); g.stroke();
    g.fillStyle = gradHat('#9DA3B4', hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 36, rxTop * 1.08, 86, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F2C249';
    g.fillRect(hx - rxTop * 1.08, top + 20, rxTop * 2.16, 16); g.strokeRect(hx - rxTop * 1.08, top + 20, rxTop * 2.16, 16);
  } else if (L.hat === 'peaked') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.1, hx + rxTop * 1.1);
    g.beginPath(); g.ellipse(hx, top - 12, rxTop * 1.06, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = L.band || shadeOf(c, 0.6);
    g.beginPath(); g.roundRect(hx - rxTop * 0.8, top - 6, rxTop * 1.6, 40, 6); g.fill(); g.stroke();
    g.fillStyle = '#2A2630';
    g.beginPath(); g.moveTo(hx - rxTop * 0.74, top + 32); g.quadraticCurveTo(hx, top + 72, hx + rxTop * 0.74, top + 32); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(hx - 30, top + 44, 30, 6, 0.1, 0, Math.PI * 2); g.fill();
    star(g, hx, top + 13, 15, L.badge || '#F2C14E');
  } else if (L.hat === 'bushhat') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.5, hx + rxTop * 1.5);
    g.beginPath(); g.ellipse(hx, top + 26, rxTop * 1.5, 26, -0.03, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    g.moveTo(hx - rxTop * 0.78, top + 24); g.bezierCurveTo(hx - rxTop * 0.82, top - 66, hx - 20, top - 70, hx, top - 52);
    g.bezierCurveTo(hx + 20, top - 70, hx + rxTop * 0.82, top - 66, hx + rxTop * 0.78, top + 24); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#4A3326';
    g.beginPath(); g.moveTo(hx - rxTop * 0.8, top - 2); g.lineTo(hx + rxTop * 0.8, top - 2); g.lineTo(hx + rxTop * 0.79, top + 20); g.lineTo(hx - rxTop * 0.79, top + 20); g.closePath(); g.fill(); g.stroke();
    if (L.feather !== false) {
      g.fillStyle = '#F4F2EC'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(hx + rxTop * 0.62, top + 6); g.quadraticCurveTo(hx + rxTop * 0.98, top - 50, hx + rxTop * 0.74, top - 92); g.quadraticCurveTo(hx + rxTop * 0.66, top - 40, hx + rxTop * 0.5, top + 4); g.closePath(); g.fill(); g.stroke();
    }
  } else if (L.hat === 'headwrap') {
    const wrap = new Path2D();
    wrap.moveTo(hx - rxTop * 1.04, top + 34);
    wrap.bezierCurveTo(hx - rxTop * 1.2, top - 60, hx - 40, top - 120, hx + 30, top - 104);
    wrap.bezierCurveTo(hx + rxTop * 1.0, top - 92, hx + rxTop * 1.18, top - 30, hx + rxTop * 1.04, top + 34);
    wrap.quadraticCurveTo(hx, top + 8, hx - rxTop * 1.04, top + 34); wrap.closePath();
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.fill(wrap);
    g.save(); g.clip(wrap); g.fillStyle = L.wrapDot || '#FFF3D6';
    for (let r = 0, y = top - 110; y < top + 40; y += 24, r++) for (let x = hx - 150 + (r % 2) * 12; x < hx + 150; x += 24) { g.beginPath(); g.arc(x, y, 3.6, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = shadeOf(c, 0.7); g.lineWidth = 4;
    [[-60, -40], [-10, -70], [50, -50]].forEach(([dx, dy]) => { g.beginPath(); g.moveTo(hx + dx - 60, top + dy + 50); g.quadraticCurveTo(hx + dx, top + dy - 10, hx + dx + 70, top + dy + 30); g.stroke(); });
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 9; g.stroke(wrap);
    g.fillStyle = gradHat(c, hx + 20, hx + 140); g.lineWidth = 7;
    [[-0.6, 34], [0.5, 30]].forEach(([rot, r]) => { g.beginPath(); g.ellipse(hx + 70 + rot * 40, top - 108, r * 1.5, r * 0.8, rot, 0, Math.PI * 2); g.fill(); g.stroke(); });
    g.beginPath(); g.arc(hx + 70, top - 104, 16, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.hat === 'pillbox') {
    const pb = new Path2D();
    pb.moveTo(hx - 92, top + 26); pb.lineTo(hx - 84, top - 62); pb.ellipse(hx, top - 62, 84, 20, 0, Math.PI, 0); pb.lineTo(hx + 92, top + 26);
    pb.ellipse(hx, top + 26, 92, 22, 0, 0, Math.PI); pb.closePath();
    g.fillStyle = '#E3B04B'; g.fill(pb);
    g.save(); g.clip(pb); leopardSpots(g, hx - 100, top - 90, hx + 100, top + 50, 30);
    g.fillStyle = 'rgba(255,240,200,0.35)'; g.beginPath(); g.ellipse(hx - 46, top - 20, 16, 40, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.stroke(pb);
    g.beginPath(); g.ellipse(hx, top - 62, 84, 20, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = L.band || '#C8383A'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(hx - 94, top + 8, 188, 22, 8); g.fill(); g.stroke();
    [-60, -20, 20, 60].forEach((dx, i) => { g.fillStyle = i % 2 ? '#F4F2EC' : '#3B82F6'; g.beginPath(); g.arc(hx + dx, top + 19, 6, 0, Math.PI * 2); g.fill(); g.lineWidth = 3; g.stroke(); });
  } else if (L.hat === 'schoolcap') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 34, rxTop * 0.98, 82, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(hx, top - 46); g.lineTo(hx, top + 30); g.moveTo(hx - 70, top - 30); g.quadraticCurveTo(hx - 48, top, hx - 52, top + 32); g.moveTo(hx + 70, top - 30); g.quadraticCurveTo(hx + 48, top, hx + 52, top + 32); g.stroke();
    g.lineWidth = 9; g.fillStyle = shadeOf(c, 0.75);
    g.beginPath(); g.moveTo(hx - rxTop * 0.7, top + 32); g.quadraticCurveTo(hx + 10, top + 74, hx + rxTop * 0.86, top + 30); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#F2C14E'; g.lineWidth = 5; g.beginPath(); g.arc(hx, top - 48, 11, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.hat === 'skullcap') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 36, rxTop * 1.02, 44, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  }
}


function star(g, x, y, r, col) {
  g.save(); g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 3.5;
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.stroke(); g.restore();
}
