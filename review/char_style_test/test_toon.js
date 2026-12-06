// ISOLATED CHARACTER STYLE TEST v2 (zero changes to main/core project files)
// Matches reference screenshots carefully:
// 1. Non-circular organic chubby-cheek / subtly jawed Bezier head silhouette (NOT a compass circle)
// 2. Pear-shaped bean torso (narrower shoulders -> broader hips/belly)
// 3. True variable-width calligraphic ink outlines (thicker 15-17px on belly/cheeks/jaw/edges, tapering to 7-9px on top/lit spans)
// 4. Soft 3D spherical face & cylindrical torso gradients + warm directional sunlight rim glaze
import * as THREE from '../../projects/mary-celeste-1872/shorts/part2/vendor/three.module.js';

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

  const leg = (sx, side) => {
    let kx, ky, fx, fy;
    if (sit) {
      kx = sx + side * 48; ky = hipY + 34; fx = sx + side * 42; fy = 1000;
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
  g.fillStyle = bg;
  g.fill(body);

  g.save();
  g.clip(body);
  drawRefPattern(g, L, bx, top, bot, bw);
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
  const arm = (side, [a, e], hold) => {
    const sx = bx + side * 66, sy = top + 48;
    const u = 114, lo = 108;
    const a1 = a * R2D, a2 = (a + e) * R2D;
    const ex = sx + side * Math.sin(a1) * u, ey = sy + Math.cos(a1) * u;
    const hx = ex + side * Math.sin(a2) * lo, hy = ey + Math.cos(a2) * lo;

    const pts = sampleQuad([sx, sy], [ex, ey], [hx, hy]);
    strokeVariableOpen(g, pts, (t) => 15.5 - t * 4.0);

    if (hold) { g.save(); hold(g, hx, hy, side * (a + e) * R2D, side); g.restore(); }

    g.fillStyle = INK;
    g.beginPath(); g.arc(hx, hy, 12.5, 0, Math.PI * 2); g.fill();
    hands[side < 0 ? 'L' : 'R'] = [hx, hy];
  };
  arm(-1, S.armL, S.holdL);
  arm(1, S.armR, S.holdR);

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
  }

  drawRefFace(g, L, S, hx, hy);
  drawRefHat(g, L, hx, hy, rx - 4, ryTop);
  g.restore();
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
  } else if (L.pattern === 'cowboy') {
    g.fillStyle = '#E7C5A8'; g.fillRect(bx - 52, top + 40, 104, 10);
    g.fillStyle = '#FFFDF5'; g.lineWidth = 3.5;
    [90, 145, 200].forEach((dy) => { g.beginPath(); g.arc(bx, top + dy, 7, 0, Math.PI * 2); g.fill(); g.stroke(); });
  }
}

function drawRefNeckwear(g, L, bx, top) {
  const c = L.neckCol || '#D8343F';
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

function drawRefEye(g, x, y, S, side, L) {
  const [lx, ly] = S.look;
  const m = S.mood;
  const bl = S.blink || 0;
  g.strokeStyle = INK;

  if (m === 'laugh' || m === 'cry') {
    g.lineWidth = 9.5;
    const s = side;
    g.beginPath(); g.moveTo(x - s * 22, y - 16); g.lineTo(x + s * 14, y + 2); g.lineTo(x - s * 22, y + 18); g.stroke();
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

  const lidLevel = (m === 'deadpan' || m === 'smug' || m === 'angry' || m === 'sly' || m === 'tired' || m === 'proud' || m === 'neutral') ? 1 : 0.35;
  const lidY = y - ry * 0.15 + (m === 'tired' ? 5 : 0);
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
    neutral: [4, -4], deadpan: [2, 14], smug: [2, 14], happy: [10, -4], laugh: [14, -8],
    shock: [22, -4], panic: [24, -14], worried: [12, -16], angry: [-4, 24],
    rage: [-6, 28], sad: [10, -18], cry: [14, -14], sly: [2, 16], proud: [8, 2], ko: [10, -12],
  };
  const brow = browMap[m] || [4, 0];
  [-1, 1].forEach((s) => {
    let lift = brow[0], tilt = brow[1] * s;
    if ((m === 'smug' || m === 'sly') && s > 0) { lift = 10; tilt = -6; }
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
  } else if (m === 'deadpan') {
    g.beginPath(); g.moveTo(hx - 18, my + 2); g.lineTo(hx + 18, my + 2); g.stroke();
  } else if (m === 'happy' || m === 'proud') {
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
    g.fillStyle = L.mustacheCol || '#342B38'; g.strokeStyle = INK; g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(hx, my - 18);
    g.bezierCurveTo(hx - 22, my - 34, hx - 62, my - 20, hx - 64, my + 2);
    g.bezierCurveTo(hx - 42, my - 6, hx - 18, my - 4, hx, my - 10);
    g.bezierCurveTo(hx + 18, my - 4, hx + 42, my - 6, hx + 64, my + 2);
    g.bezierCurveTo(hx + 62, my - 20, hx + 22, my - 34, hx, my - 18);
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
    g.beginPath(); g.roundRect(hx - rxTop * 0.65, top - 122, rxTop * 1.3, 145, 8); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E';
    g.fillRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24); g.strokeRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24);
    g.fillStyle = '#F7D259';
    g.fillRect(hx - 16, top - 10, 32, 32); g.strokeRect(hx - 16, top - 10, 32, 32);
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
  } else if (L.hat === 'skullcap') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx, top + 36, rxTop * 1.02, 44, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  }
}

export class TestToon {
  constructor(look = {}, { height = 1.75, res = 2 } = {}) {
    this.look = look; this.res = res;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512 * res; this.canvas.height = 1024 * res;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const H = height / 0.96, Wd = H / 2;
    const geo = new THREE.PlaneGeometry(Wd, H);
    geo.translate(0, H / 2 - H * (24 / 1024), 0);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    this.group = new THREE.Group();
    this.pivot = new THREE.Group();
    this.pivot.add(this.mesh);
    this.group.add(this.pivot);
    this.set({});
  }
  set(st = {}) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.scale(this.res, this.res);
    drawTestToon(g, this.look, st);
    this.tex.needsUpdate = true;
    return this;
  }
  face(cam) {
    const p = new THREE.Vector3();
    this.group.getWorldPosition(p);
    this.pivot.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z) - this.group.rotation.y;
    return this;
  }
  at(x, y, z) { this.group.position.set(x, y, z); return this; }
}
