// Tall Tale 3D Toon Engine v3 (2026 Upgraded Standard):
// - Non-circular organic chubby-cheek Bezier head silhouette + pear-shaped bean torso + calligraphic variable-width ink outlines
// - Soft 3D spherical/cylindrical cel shading + warm sunlit rim highlight
// - True 2-bone articulated limbs: crisp elbow hinges + 2-bone IK knee joints (straight when still, bending ONLY on walk/action)
// - Independent articulation: breathing chest expansion, shoulder tilt, 2.5D torso twist, hip weight transfer,
//   neck-pivoted head turns & chin nods, asymmetric eyebrows, smooth continuous blinks, vowel mouth shapes, expressive hands
// - 1024x1024 square billboard canvas (±512px clearance) so lean/lunge/jump/fallen poses never clip heads or hats
// - Full compatibility with thick sleeves/pants/gloves/boots (BA_LOOK), stick limbs, all legacy hats/patterns/extras/PROPS
import * as THREE from 'three';

export const INK = '#201D2B';
const R2D = Math.PI / 180;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };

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

// ---------- Deterministic Natural Motion & Word-Synced Dialogue Helpers ----------
/** Smooth natural single/double blink curve (0=open, 1=closed) with irregular organic intervals */
export function naturalBlink(t, seed = 0) {
  const period = 2.75 + Math.sin(seed * 7.3) * 0.45;
  const cyc = ((t + seed * 1.37) % period + period) % period;
  const p1 = cyc < 0.14 ? Math.sin((cyc / 0.14) * Math.PI) : 0;
  const dbl = Math.floor((t + seed * 1.37) / period) % 3 === 1 && cyc > 0.22 && cyc < 0.34
    ? Math.sin(((cyc - 0.22) / 0.12) * Math.PI) : 0;
  return Math.max(p1, dbl);
}

/** Layered biological idle: subtle upper chest breath + weight drift + head micro-settle */
export function naturalIdle(t, seed = 0, tempo = 1.0) {
  const s = seed * 3.17;
  const breath = 0.5 + 0.5 * Math.sin(t * 2.2 * tempo + s);
  const swP = ((t * 0.28 + s) % 2 + 2) % 2;
  const swStep = swP < 1 ? smooth(swP) : 1 - smooth(swP - 1);
  const weight = (swStep - 0.5) * 0.7 + Math.sin(t * 1.2 + s) * 0.08;
  const microNod = Math.sin(t * 1.7 + s) * 1.2 + Math.cos(t * 0.8 + s) * 0.9;
  const microTurn = Math.sin(t * 0.68 + s * 1.9) * 0.05;
  return { breath, weight, microNod, microTurn };
}

/** Word-level speech mouth, syllable stress, chin nod, eyebrow emphasis, & beat gesture */
export function speechAct(words, speakerLines, t, isSpk) {
  if (!isSpk) return { talk: 0, mouth: 'auto', stress: 0, nod: 0, brow: 0, beat: 0, beatAlt: 1 };
  const active = words.find((w) => speakerLines.includes(w.line) && t >= w.s - 0.03 && t <= w.e + 0.04);
  if (!active) {
    return { talk: 0, mouth: 'auto', stress: 0.1, nod: Math.sin(t * 2.8) * 1.0, brow: 1.0, beat: 0, beatAlt: 1 };
  }
  const dur = Math.max(0.08, active.e - active.s);
  const u = clamp01((t - active.s) / dur);
  const syllCount = Math.max(1, Math.min(3, Math.round(active.w.replace(/[^a-zA-Z]/g, '').length / 3.2)));
  const env = Math.sin(u * Math.PI);
  const syll = 0.45 + 0.55 * Math.abs(Math.sin(u * Math.PI * syllCount));
  const talk = clamp01(env * syll * 1.15);
  const clean = active.w.toLowerCase();
  const mouth = /[ou]/.test(clean) && !/[aei]/.test(clean) ? 'o' : (clean.includes('!') || /[aA]/.test(clean) ? 'wide' : 'eh');
  const strong = /!/.test(active.w) || clean.length >= 6;
  const stress = (strong ? 1.0 : 0.55) * Math.sin(Math.min(1, u * 1.35) * Math.PI);
  const idx = words.indexOf(active);
  const beatAlt = idx % 2 === 0 ? 1 : -1;
  return {
    talk, mouth, stress,
    nod: stress * 4.2 * (u < 0.5 ? 1 : -0.35),
    brow: stress * 4.8,
    beat: Math.sin(u * Math.PI) * beatAlt * (strong ? 1.0 : 0.6),
    beatAlt,
  };
}

// ---------- Variable-Width Brush & 2-Bone IK Limb Helpers ----------
function sampleCubic(p0, p1, p2, p3, n = 18) {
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

function strokeVariableClosed(g, segs, widthAtFn, col = INK) {
  const pts = [];
  segs.forEach(([p0, p1, p2, p3]) => pts.push(...sampleCubic(p0, p1, p2, p3, 18)));
  const N = pts.length, outer = [], inner = [];
  for (let i = 0; i < N; i++) {
    const prev = pts[(i - 1 + N) % N], cur = pts[i], next = pts[(i + 1) % N];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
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

function strokeVariableOpen(g, pts, widthFn, col = INK) {
  const N = pts.length, left = [], right = [];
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
  const endR = widthFn(1) * 0.5;
  g.arc(pts[N - 1][0], pts[N - 1][1], endR, 0, Math.PI * 2);
  for (let i = N - 1; i >= 0; i--) g.lineTo(right[i][0], right[i][1]);
  g.closePath();
  g.fill();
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

function sampleLine(p0, p1, n = 6) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]);
  }
  return pts;
}

/** Crisp 2-bone jointed limb (upper segment + rounded joint cap + lower segment; supports thick sleeved/trousered colors) */
function drawJointed2Seg(g, p0, p1, p2, w0, w1, w2, fillCol = null) {
  if (fillCol) {
    // Ink border first, then filled inner sleeve/trouser pass
    strokeVariableOpen(g, sampleLine(p0, p1, 6), (u) => mix(w0 + 14, w1 + 14, u), INK);
    g.save(); g.fillStyle = INK; g.beginPath(); g.arc(p1[0], p1[1], (w1 + 14) * 0.52, 0, Math.PI * 2); g.fill(); g.restore();
    strokeVariableOpen(g, sampleLine(p1, p2, 6), (u) => mix(w1 + 14, w2 + 14, u), INK);
    strokeVariableOpen(g, sampleLine(p0, p1, 6), (u) => mix(w0, w1, u), fillCol);
    g.save(); g.fillStyle = fillCol; g.beginPath(); g.arc(p1[0], p1[1], w1 * 0.52, 0, Math.PI * 2); g.fill(); g.restore();
    strokeVariableOpen(g, sampleLine(p1, p2, 6), (u) => mix(w1, w2, u), fillCol);
  } else {
    strokeVariableOpen(g, sampleLine(p0, p1, 6), (u) => mix(w0, w1, u), INK);
    g.save(); g.fillStyle = INK; g.beginPath(); g.arc(p1[0], p1[1], w1 * 0.52, 0, Math.PI * 2); g.fill(); g.restore();
    strokeVariableOpen(g, sampleLine(p1, p2, 6), (u) => mix(w1, w2, u), INK);
  }
}

/** 2-bone inverse kinematics solver for knee joint between hip (hx,hy) and foot (fx,fy) */
function solveKneeIK(hx, hy, fx, fy, L1, L2, bendDir = 1) {
  const dx = fx - hx, dy = fy - hy;
  const maxD = L1 + L2 - 2.5, minD = Math.abs(L1 - L2) + 8;
  const d = Math.max(minD, Math.min(maxD, Math.hypot(dx, dy) || 1));
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const theta = Math.atan2(dy, dx) - bendDir * Math.acos(cosA);
  return [hx + Math.cos(theta) * L1, hy + Math.sin(theta) * L1];
}

/** Draw articulated expressive hand at wrist `(hx, hy)` pointing along `dirRad` */
function drawArticulatedHand(g, hx, hy, dirRad, side, pose = 'open', glove = false, gloveCol = '#F6F4EC', sc = 1) {
  g.save();
  g.translate(hx, hy);
  g.rotate(dirRad);
  g.scale(sc, sc);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const col = glove ? gloveCol : INK;
  g.fillStyle = col;
  g.strokeStyle = INK;

  if (glove) {
    g.lineWidth = 6;
    if (pose === 'point') {
      g.beginPath(); g.ellipse(0, 2, 15, 13, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(side * 4, 4); g.quadraticCurveTo(side * 16, 16, side * 28, 26);
      g.lineWidth = 13; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = col; g.stroke();
    } else if (pose === 'open') {
      g.beginPath(); g.ellipse(0, 3, 15, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      [[-side * 12, 8, -side * 19, 18], [-side * 3, 11, -side * 5, 27], [side * 6, 10, side * 12, 26], [side * 12, 3, side * 22, 13]].forEach(([x0, y0, x1, y1]) => {
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) * 0.55, (y0 + y1) * 0.5, x1, y1);
        g.lineWidth = 11; g.strokeStyle = INK; g.stroke(); g.lineWidth = 5; g.strokeStyle = col; g.stroke();
      });
    } else if (pose === 'calm') {
      g.beginPath(); g.ellipse(side * 5, 3, 21, 11, side * -0.25, 0, Math.PI * 2); g.fill(); g.stroke();
    } else {
      g.beginPath(); g.roundRect(-16, -11, 32, 28, 10); g.fill(); g.stroke();
      g.beginPath(); g.arc(-side * 12, 1, 8, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();
    return;
  }

  if (pose === 'point') {
    g.beginPath(); g.ellipse(0, 2, 13, 11, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8.5; g.beginPath(); g.moveTo(side * 4, 4); g.quadraticCurveTo(side * 16, 16, side * 28, 26); g.stroke();
    g.lineWidth = 7.5; g.beginPath(); g.moveTo(-side * 8, 2); g.lineTo(-side * 14, 12); g.stroke();
  } else if (pose === 'open') {
    g.beginPath(); g.ellipse(0, 3, 13, 12, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7;
    [[-side * 12, 8, -side * 19, 18], [-side * 3, 11, -side * 5, 27], [side * 6, 10, side * 12, 26], [side * 12, 3, side * 22, 13]].forEach(([x0, y0, x1, y1]) => {
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) * 0.55, (y0 + y1) * 0.5, x1, y1); g.stroke();
    });
  } else if (pose === 'calm') {
    g.beginPath(); g.ellipse(side * 5, 3, 19, 9.5, side * -0.25, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(-side * 10, 4); g.lineTo(-side * 20, 12); g.stroke();
  } else if (pose === 'fist') {
    g.beginPath(); g.roundRect(-14, -10, 28, 26, 9); g.fill();
    g.beginPath(); g.arc(-side * 11, 2, 7.5, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath(); g.ellipse(0, 2, 13.5, 12, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

export function drawToon(g, look = {}, st = {}) {
  const L = { body: '#3C5470', head: '#FBFBFD', hat: 'none', neck: 'none', pattern: 'plain', extra: [], rimDir: -1, ...look };
  const S = {
    mood: 'neutral', look: [0, 0], blink: 0, talk: 0, mouthShape: 'auto',
    armL: [10, 8], armR: [10, 8], handL: 'open', handR: 'open', wristL: 0, wristR: 0,
    punchL: 0, punchR: 0, smearL: 0, smearR: 0,
    legs: 'stand', phase: 0, weight: 0, strideL: 0, strideR: 0,
    footLiftL: 0, footLiftR: 0, toeTapL: 0, toeTapR: 0, kneeBendL: 0, kneeBendR: 0,
    breath: 0.5, chestPush: 0, shoulderTilt: 0, torsoTwist: 0,
    lean: 0, bob: 0, squash: 0, headTilt: 0, headTurn: 0, headX: 0, headY: 0, browL: 0, browR: 0, aura: null,
    ...st,
  };

  g.save();
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (S.flip) { g.translate(512, 0); g.scale(-1, 1); }

  const kbLean = S.legs === 'knockback' ? -28 : S.legs === 'lunge' ? 12 : S.legs === 'fallen' ? 46 : 0;
  const leanDeg = (S.lean || 0) + kbLean;
  const shiftX = S.legs === 'fallen' ? -145 : -Math.sin(leanDeg * R2D) * 440;
  g.translate(256 + shiftX, 1000); g.rotate(leanDeg * R2D); g.translate(-256, -1000);

  const sit = S.legs === 'sit', crouch = S.legs === 'crouch', jump = S.legs === 'jump', fallen = S.legs === 'fallen';
  const by = (sit ? 195 : 0) + (crouch ? 115 : 0) + (fallen ? 210 : 0) + (L.kid ? 185 : 0) + (S.bob || 0) + (jump ? -58 : 0);
  const breathChest = S.breath * 6;
  const sq = 1 + (S.squash || 0) - (crouch ? 0.08 : 0) + S.breath * 0.015;
  const weightX = (S.weight || 0) * 14;
  const bx = 256 + weightX;
  const shOff = Math.sin((S.shoulderTilt || 0) * R2D) * 46;
  const top = 334 + by - breathChest, bot = 616 + by * 0.98;
  const bw = 96 + S.breath * 4.5 + (S.chestPush || 0) * 7;
  const hipY = bot - 30;

  if (S.aura === 'fire' || S.mood === 'rage' || S.mood === 'furious') {
    g.save();
    const fl = g.createLinearGradient(bx, 18, bx, bot + 55);
    fl.addColorStop(0, 'rgba(255, 242, 130, 0.92)'); fl.addColorStop(0.5, 'rgba(250, 192, 54, 0.76)'); fl.addColorStop(1, 'rgba(240, 145, 36, 0.48)');
    g.fillStyle = fl; g.strokeStyle = '#D9821E'; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(bx - 78, bot + 45);
    g.quadraticCurveTo(bx - 135, bot - 45, bx - 98, top + 30); g.quadraticCurveTo(bx - 155, top - 65, bx - 104, 150);
    g.quadraticCurveTo(bx - 132, 65, bx - 48, 42); g.quadraticCurveTo(bx, 10, bx + 48, 42);
    g.quadraticCurveTo(bx + 132, 65, bx + 104, 150); g.quadraticCurveTo(bx + 155, top - 65, bx + 98, top + 30);
    g.quadraticCurveTo(bx + 135, bot - 45, bx + 78, bot + 45); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  // ---- 1. True 2-Bone IK Knees + Articulated Boots/Feet ----
  const drawFoot = (fx, fy, side, toePitchDeg = 0) => {
    g.save();
    g.translate(fx, fy - 5);
    g.rotate(side * toePitchDeg * R2D);
    if (L.thick) {
      g.fillStyle = L.bootCol || '#26232C'; g.strokeStyle = INK; g.lineWidth = 7;
      g.beginPath(); g.ellipse(side * 12, -2, 25, 13, side * -0.06, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#FFFFFF'; g.globalAlpha = 0.22;
      g.beginPath(); g.ellipse(side * 6, -6, 11, 4, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    } else {
      strokeVariableOpen(g, [[0, 0], [side * 18, 1], [side * 36, 3]], (u) => 15 - u * 5);
    }
    g.restore();
  };

  const legFill = L.thick ? (L.pantCol || '#2E3A4D') : null;
  const legW = L.thick ? [23, 21, 19] : [16.5, 14.5, 12.2];
  const leg = (sx, side, footLift, stride, toePitch, kneeBend = 0) => {
    let kx, ky, fx, fy;
    const L1 = 206, L2 = 205;
    if (sit) {
      kx = sx + side * 66; ky = hipY + 34; fx = sx + side * 44; fy = 1000;
      drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], ...legW, legFill);
      drawFoot(fx, fy, side, toePitch);
      return;
    } else if (fallen) {
      kx = sx + side * 66; ky = hipY + 95; fx = sx + side * 48 + stride * 20; fy = 995;
      drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], ...legW, legFill);
      drawFoot(fx, fy, side, toePitch);
      return;
    } else if (S.legs === 'walk' || S.legs === 'run') {
      const amp = S.legs === 'run' ? 1.0 : 0.72;
      const a = Math.sin(S.phase + (side > 0 ? Math.PI : 0)) * amp;
      const lift = Math.max(0, -Math.cos(S.phase + (side > 0 ? Math.PI : 0))) * (S.legs === 'run' ? 92 : 52);
      fx = sx + a * 58 + side * 14; fy = 1000 - lift;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (crouch) {
      fx = sx + side * 46 + stride * 24; fy = 1000 - footLift * 48;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (S.legs === 'wide') {
      fx = sx + side * (54 + kneeBend * 14) + stride * 34; fy = 1000 - footLift * 72;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (S.legs === 'lunge') {
      fx = sx + (side < 0 ? -82 : 76) + stride * 20; fy = 1000 - (side > 0 ? 18 : 0) - footLift * 45;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (S.legs === 'kick') {
      if (side > 0) { fx = sx + 195; fy = hipY - 58; [kx, ky] = [sx + 105, hipY - 12]; }
      else { fx = sx - 16; fy = 1000; [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side); }
    } else if (S.legs === 'knockback') {
      fx = sx + side * 62; fy = 900; [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (jump) {
      fx = sx + side * 26 + stride * 32; fy = 942 - footLift * 95;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else {
      const wtBias = side * (S.weight || 0);
      const relaxSpread = (wtBias < 0 ? 14 : 4) + kneeBend * 18;
      fx = sx - weightX * 0.65 + side * (16 + relaxSpread * 0.5) + stride * 48;
      fy = 1000 - footLift * 84;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    }
    drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], ...legW, legFill);
    drawFoot(fx, fy, side, toePitch);
  };
  const hipL = bx - 40 + (S.torsoTwist || 0) * 6;
  const hipR = bx + 40 + (S.torsoTwist || 0) * 6;
  leg(hipL, -1, S.footLiftL || 0, S.strideL || 0, S.toeTapL || 0, S.kneeBendL || 0);
  leg(hipR, 1, S.footLiftR || 0, S.strideR || 0, S.toeTapR || 0, S.kneeBendR || 0);

  // ---- 2. Pear-Bean Torso + Variable-Width Ink Outline ----
  const shTw = (S.torsoTwist || 0) * 14;
  const bodySegs = [
    [[bx - 56 + shTw, top + 14 - shOff * 0.55], [bx - 26 + shTw, top - 10], [bx + 26 + shTw, top - 10], [bx + 56 + shTw, top + 14 + shOff * 0.55]],
    [[bx + 56 + shTw, top + 14 + shOff * 0.55], [bx + 86 + shTw * 0.5, top + 58], [bx + bw + 8, bot - 108], [bx + bw - 2, bot - 42]],
    [[bx + bw - 2, bot - 42], [bx + bw - 8, bot + 14], [bx - bw + 8, bot + 14], [bx - bw + 2, bot - 42]],
    [[bx - bw + 2, bot - 42], [bx - bw - 8, bot - 108], [bx - 86 + shTw * 0.5, top + 58], [bx - 56 + shTw, top + 14 - shOff * 0.55]],
  ];
  const body = new Path2D();
  body.moveTo(bodySegs[0][0][0], bodySegs[0][0][1]);
  bodySegs.forEach(([, p1, p2, p3]) => body.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]));
  body.closePath();

  const bg = g.createLinearGradient(bx - bw, top, bx + bw, top);
  bg.addColorStop(0, tintOf(L.body, 0.32)); bg.addColorStop(0.28, L.body);
  bg.addColorStop(0.75, shadeOf(L.body, 0.85)); bg.addColorStop(1, shadeOf(L.body, 0.66));
  g.fillStyle = bg; g.fill(body);

  const chestBx = bx + shTw * 1.15;
  g.save(); g.clip(body);
  drawPattern(g, L, chestBx, top, bot, bw);
  const specX = L.rimDir < 0 ? bx - 54 : bx + 54;
  g.fillStyle = 'rgba(255, 252, 240, 0.34)';
  g.beginPath(); g.ellipse(specX, (top + bot) / 2 + 10, 17, 120, L.rimDir * 0.08, 0, Math.PI * 2); g.fill();
  g.restore();

  strokeVariableClosed(g, bodySegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - top) / (bot - top)));
    const leftSide = Math.max(0, (bx - x) / bw);
    const bellySwell = Math.sin(ny * Math.PI) * 5.8;
    const botBold = ny > 0.65 ? (ny - 0.65) * 19.0 : 0;
    return 6.5 + leftSide * 4.5 + bellySwell + botBold;
  });

  drawNeckwear(g, L, chestBx, top);

  if (L.belt === 'holster') {
    g.save(); g.strokeStyle = INK; g.lineWidth = 6.5; g.fillStyle = '#5C4434';
    g.beginPath(); g.roundRect(bx - 94, bot - 66, 188, 26, 8); g.fill(); g.stroke();
    g.fillStyle = '#F2C249'; g.beginPath(); g.arc(bx + 24 + shTw * 0.8, bot - 53, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(bx + 24 + shTw * 0.8, bot - 53, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3E2D24'; g.beginPath(); g.roundRect(bx - 82 + shTw * 0.5, bot - 42, 42, 74, 8); g.fill(); g.stroke();
    g.restore();
  }

  // ---- 3. Crisp 2-Segment Articulated Arms + Expressive Hands/Gloves ----
  const hands = {};
  const armFill = L.thick ? (L.sleeveCol || L.body) : null;
  const armW = L.thick ? [21, 19, 17] : [15.5, 13.0, 10.8];
  const arm = (side, [a, e], hold, handPose, wristDeg, punch = 0, smear = 0) => {
    const twistCompress = 1 - Math.abs(S.torsoTwist || 0) * 0.14;
    const sx = bx + side * 66 * twistCompress + shTw * 0.85;
    const sy = top + 48 + (side < 0 ? -shOff : shOff) * 0.65;
    const u = 114, lo = 108 * (1 + punch * 0.65);
    const a1 = a * R2D, a2 = (a + e) * R2D;
    const ex = sx + side * Math.sin(a1) * u, ey = sy + Math.cos(a1) * u;
    const hx = ex + side * Math.sin(a2) * lo, hy = ey + Math.cos(a2) * lo;

    if (smear > 0.05) {
      g.save();
      g.strokeStyle = L.gloveCol || '#FFF7E8'; g.globalAlpha = smear * 0.52; g.lineWidth = 38;
      g.beginPath(); g.moveTo(ex, ey); g.quadraticCurveTo((ex + hx) / 2 - side * 28, ey - 32, hx, hy); g.stroke();
      g.restore();
    }
    drawJointed2Seg(g, [sx, sy], [ex, ey], [hx, hy], ...armW, armFill);

    if (hold) { g.save(); hold(g, hx, hy, side * (a + e + wristDeg) * R2D, side); g.restore(); }

    const dirRad = Math.atan2(hx - ex, hy - ey) * -1 + (wristDeg || 0) * R2D;
    drawArticulatedHand(g, hx, hy, dirRad, side, hold ? 'grip' : handPose, !!(L.gloves || L.thick), L.gloveCol || '#F6F4EC', 1 + punch * 0.22);
    hands[side < 0 ? 'L' : 'R'] = [hx, hy];
  };
  arm(-1, S.armL, S.holdL, S.handL || 'open', S.wristL || 0, S.punchL || 0, S.smearL || 0);
  arm(1, S.armR, S.holdR, S.handR || 'open', S.wristR || 0, S.punchR || 0, S.smearR || 0);

  // ---- 4. Neck-Pivoted Organic Cartoon Head + 2.5D Turns & Facial Acting ----
  const hx = bx + (S.headX || 0) + (S.torsoTwist || 0) * 10;
  const hy = 186 + by * 0.99 - breathChest * 0.7 + (S.headY || 0);
  const rx = 140, ryTop = 128, ryBot = 126;
  const neckY = hy + 114;

  g.save();
  g.translate(hx, neckY); g.rotate((S.headTilt || 0) * R2D); g.scale(1 + (S.squash || 0) * -0.25, sq); g.translate(-hx, -neckY);

  const turn = S.headTurn || 0;
  if (L.hat === 'bun') {
    g.fillStyle = L.hatCol || '#6B4A3A';
    g.beginPath(); g.arc(hx + 12 - turn * 18, hy - ryTop - 8, 46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  }

  const headSegs = [
    [[hx - 128, hy - 44], [hx - 104, hy - ryTop - 4], [hx + 104, hy - ryTop - 4], [hx + 128, hy - 44]],
    [[hx + 128, hy - 44], [hx + rx + 5, hy - 6], [hx + rx + 6, hy + 38], [hx + 124, hy + 76]],
    [[hx + 124, hy + 76], [hx + 94, hy + ryBot + 4], [hx - 94, hy + ryBot + 4], [hx - 124, hy + 76]],
    [[hx - 124, hy + 76], [hx - rx - 6, hy + 38], [hx - rx - 5, hy - 6], [hx - 128, hy - 44]],
  ];
  const head = new Path2D();
  head.moveTo(headSegs[0][0][0], headSegs[0][0][1]);
  headSegs.forEach(([, p1, p2, p3]) => head.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]));
  head.closePath();

  const hg = g.createRadialGradient(hx - 48 + turn * 20, hy - 52, 18, hx + 22, hy + 28, rx * 1.48);
  hg.addColorStop(0, '#FFFFFF'); hg.addColorStop(0.55, L.head); hg.addColorStop(0.84, shadeOf(L.head, 0.92)); hg.addColorStop(1, shadeOf(L.head, 0.82));
  g.fillStyle = hg; g.fill(head);

  g.save(); g.clip(head);
  g.fillStyle = 'rgba(255, 248, 224, 0.65)';
  g.beginPath(); g.ellipse(hx + L.rimDir * 98, hy - 22, 42, 94, L.rimDir * -0.2, 0, Math.PI * 2); g.fill();
  if (S.mood === 'ko' || L.extra.includes('bruise')) {
    const br = g.createRadialGradient(hx - 20, hy + 24, 6, hx - 20, hy + 24, 74);
    br.addColorStop(0, 'rgba(186, 134, 88, 0.62)'); br.addColorStop(1, 'rgba(186, 134, 88, 0)');
    g.fillStyle = br; g.fillRect(hx - 160, hy - 150, 320, 300);
  }
  g.restore();

  strokeVariableClosed(g, headSegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - (hy - ryTop)) / (ryTop + ryBot)));
    const leftSide = Math.max(0, (hx - x) / rx);
    const cheek = Math.abs(x - hx) / rx;
    const jawBold = ny > 0.55 ? (ny - 0.55) * 14.0 : 0;
    return 7.0 + leftSide * 4.5 + cheek * 2.5 + jawBold;
  });

  if (L.hair === 'sideTufts') {
    [-1, 1].forEach((s) => {
      const tuftX = hx + s * (rx - 4) - turn * 18;
      g.fillStyle = L.hairCol || '#5B5968'; g.strokeStyle = INK; g.lineWidth = 8;
      g.beginPath(); g.moveTo(tuftX, hy - 26); g.quadraticCurveTo(tuftX + s * 22, hy - 2, tuftX + s * 2, hy + 34);
      g.quadraticCurveTo(tuftX - s * 10, hy + 6, tuftX, hy - 26); g.fill(); g.stroke();
    });
  } else if (L.hair === 'parted') {
    g.fillStyle = L.hairCol || '#2E2B3E'; g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath(); g.arc(hx + turn * 10, hy - 16, rx + 2, Math.PI * 1.04, Math.PI * 1.96);
    g.quadraticCurveTo(hx + 28 + turn * 20, hy - 86, hx - 122 + turn * 10, hy - 38); g.closePath(); g.fill(); g.stroke();
  }

  drawFace(g, L, S, hx + turn * 32, hy, turn);
  drawHat(g, L, hx + turn * 14, hy, rx - 4, ryTop, turn);
  g.restore();
  g.restore();
  return hands;
}

function drawPattern(g, L, bx, top, bot, bw) {
  const pc = L.patCol || shadeOf(L.body, 0.68);
  g.strokeStyle = INK;
  if (L.pattern === 'check') {
    g.strokeStyle = pc; g.globalAlpha = 0.55; g.lineWidth = 6;
    for (let x = bx - 120; x < bx + 120; x += 34) { g.beginPath(); g.moveTo(x, top - 20); g.lineTo(x, bot + 20); g.stroke(); }
    for (let y = top; y < bot + 20; y += 34) { g.beginPath(); g.moveTo(bx - 130, y); g.lineTo(bx + 130, y); g.stroke(); }
    g.lineWidth = 2; g.globalAlpha = 0.5; g.strokeStyle = L.patCol2 || '#B5372E';
    for (let x = bx - 103; x < bx + 120; x += 68) { g.beginPath(); g.moveTo(x, top - 20); g.lineTo(x, bot + 20); g.stroke(); }
    g.globalAlpha = 1;
  } else if (L.pattern === 'stripes') {
    g.fillStyle = pc; for (let x = bx - 130; x < bx + 130; x += 36) g.fillRect(x, top - 20, 14, bot - top + 40);
  } else if (L.pattern === 'overalls') {
    g.fillStyle = pc || '#3E5FA8'; g.beginPath(); g.roundRect(bx - 62, top + 110, 124, 110, 14); g.fill(); g.fillRect(bx - 130, top + 190, 260, 200);
    g.strokeStyle = shadeOf(g.fillStyle, 0.75); g.lineWidth = 4; g.setLineDash([8, 7]); g.strokeRect(bx - 48, top + 124, 96, 80); g.setLineDash([]);
    g.fillStyle = pc || '#3E5FA8'; g.fillRect(bx - 58, top, 16, 120); g.fillRect(bx + 42, top, 16, 120);
    g.fillStyle = '#F1C24B'; [[-50, 118], [50, 118]].forEach(([dx, dy]) => { g.beginPath(); g.arc(bx + dx, top + dy, 8, 0, 7); g.fill(); });
  } else if (L.pattern === 'apron') {
    const ag = g.createLinearGradient(bx - 76, top, bx + 76, top);
    ag.addColorStop(0, '#FFFFFF'); ag.addColorStop(0.6, L.patCol || '#EDE8DC'); ag.addColorStop(1, shadeOf(L.patCol || '#EDE8DC', 0.85));
    g.fillStyle = ag; g.lineWidth = 5.5;
    g.beginPath(); g.roundRect(bx - 66, top + 82, 132, bot - top - 40, 14); g.fill(); g.stroke();
    g.fillStyle = shadeOf(L.patCol || '#EDE8DC', 0.92); g.beginPath(); g.roundRect(bx - 42, top + 165, 84, 62, 8); g.fill(); g.stroke();
    if (L.pocketPens) { g.fillStyle = '#3B82F6'; g.fillRect(bx + 10, top + 148, 8, 24); g.fillStyle = '#F59E0B'; g.fillRect(bx + 24, top + 145, 8, 27); }
  } else if (L.pattern === 'vest') {
    const vg = g.createLinearGradient(bx - bw, top, bx + bw, top);
    vg.addColorStop(0, tintOf(pc, 0.2)); vg.addColorStop(0.65, pc); vg.addColorStop(1, shadeOf(pc, 0.72));
    g.fillStyle = vg; g.lineWidth = 5.5;
    g.beginPath(); g.moveTo(bx - 125, top - 10); g.lineTo(bx - 12, top + 98); g.lineTo(bx - 12, bot + 20); g.lineTo(bx - 125, bot + 20); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx + 125, top - 10); g.lineTo(bx + 12, top + 98); g.lineTo(bx + 12, bot + 20); g.lineTo(bx + 125, bot + 20); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F4CA50'; [128, 175, 222].forEach((dy) => { g.beginPath(); g.arc(bx + 26, top + dy, 6.5, 0, Math.PI * 2); g.fill(); g.stroke(); });
  } else if (L.pattern === 'stamps' || L.stamps) {
    const n = L.stamps ?? 6; const spots = [[-50, 70, -0.2], [30, 60, 0.15], [-10, 140, 0.05], [50, 150, -0.12], [-60, 180, 0.18], [10, 215, -0.1], [-30, 100, 0.3], [60, 105, 0.08], [20, 175, 0.25], [-45, 240, -0.05]];
    spots.slice(0, n).forEach(([dx, dy, r], i) => {
      g.save(); g.translate(bx + dx, top + dy); g.rotate(r); const cols = ['#D8343F', '#3C6FB6', '#2E8A5A', '#E2B33C', '#8C6FC9'];
      g.fillStyle = '#FFFDF4'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.rect(-22, -27, 44, 54); g.fill(); g.stroke();
      g.fillStyle = cols[i % 5]; g.fillRect(-15, -20, 30, 32); g.fillStyle = '#FFFDF4'; g.font = '900 13px Inter'; g.textAlign = 'center'; g.fillText(i % 2 ? '5¢' : '2¢', 0, 22);
      g.beginPath(); g.arc(0, -6, 8, 0, 7); g.fill(); g.restore();
    });
  } else if (L.pattern === 'royal') {
    g.fillStyle = '#3D314A'; g.fillRect(bx - 115, bot - 88, 230, 26); g.strokeRect(bx - 115, bot - 88, 230, 26);
    g.fillStyle = '#F5C443'; g.lineWidth = 4; g.strokeRect(bx - 16, bot - 90, 32, 30); g.fillRect(bx - 16, bot - 90, 32, 30);
    g.strokeStyle = '#F5C443'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 42, top + 8); g.quadraticCurveTo(bx, top + 108, bx + 42, top + 8); g.stroke();
    g.fillStyle = '#E0483E'; g.strokeStyle = '#F5C443'; g.lineWidth = 5; g.beginPath(); g.arc(bx, top + 96, 18, 0, Math.PI * 2); g.fill(); g.stroke();
  } else if (L.pattern === 'cowboy') {
    g.fillStyle = '#E7C5A8'; g.fillRect(bx - 52, top + 40, 104, 10);
    g.fillStyle = '#FFFDF5'; g.lineWidth = 3.5; [90, 145, 200].forEach((dy) => { g.beginPath(); g.arc(bx, top + dy, 7, 0, Math.PI * 2); g.fill(); g.stroke(); });
  }
}

function drawNeckwear(g, L, bx, top) {
  const c = L.neckCol || '#D8343F';
  g.strokeStyle = INK; g.lineWidth = 6.5;
  if (L.neck === 'bowtie') {
    const y = top + 24, bt = new Path2D();
    bt.moveTo(bx, y); bt.bezierCurveTo(bx - 28, y - 26, bx - 58, y - 22, bx - 56, y); bt.bezierCurveTo(bx - 58, y + 22, bx - 28, y + 26, bx, y);
    bt.bezierCurveTo(bx + 28, y - 26, bx + 58, y - 22, bx + 56, y); bt.bezierCurveTo(bx + 58, y + 22, bx + 28, y + 26, bx, y);
    g.fillStyle = c; g.fill(bt);
    if (L.dots) { g.save(); g.clip(bt); g.fillStyle = '#FFFFFF'; for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) { g.beginPath(); g.arc(bx + i * 18 + (j & 1) * 9, y + j * 15, 4.5, 0, 7); g.fill(); } g.restore(); }
    g.stroke(bt); g.fillStyle = shadeOf(c, 0.78); g.beginPath(); g.roundRect(bx - 12, y - 12, 24, 24, 6); g.fill(); g.stroke();
  } else if (L.neck === 'tie') {
    g.fillStyle = c; g.beginPath(); g.moveTo(bx - 13, top + 12); g.lineTo(bx + 13, top + 12); g.lineTo(bx + 19, top + 135); g.lineTo(bx, top + 166); g.lineTo(bx - 19, top + 135); g.closePath(); g.fill(); g.stroke();
  } else if (L.neck === 'scarf') {
    g.fillStyle = c; g.beginPath(); g.moveTo(bx + 20, top + 20); g.lineTo(bx + 58, top + 130); g.lineTo(bx + 24, top + 138); g.lineTo(bx + 6, top + 26); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx - 70, top + 4); g.quadraticCurveTo(bx, top + 44, bx + 70, top + 4); g.lineTo(bx + 66, top + 34); g.quadraticCurveTo(bx, top + 76, bx - 66, top + 34); g.closePath(); g.fill(); g.stroke();
  } else if (L.neck === 'collar') {
    g.fillStyle = '#FFFFFF'; [-1, 1].forEach((s) => { g.beginPath(); g.moveTo(bx, top + 16); g.lineTo(bx + s * 52, top + 2); g.lineTo(bx + s * 36, top + 42); g.closePath(); g.fill(); g.stroke(); });
  }
}

function drawEye(g, x, y, S, side, L, turn = 0) {
  const [lx, ly] = S.look, m = S.mood, bl = S.blink || 0;
  const persp = 1 - Math.max(0, side * turn) * 0.22;
  g.strokeStyle = INK;
  if (m === 'laugh' || m === 'cry') {
    g.lineWidth = 9.5; g.beginPath(); g.moveTo(x - side * 22 * persp, y - 16); g.lineTo(x + side * 14 * persp, y + 2); g.lineTo(x - side * 22 * persp, y + 18); g.stroke(); return;
  }
  if (m === 'ko') {
    g.lineWidth = 8.5; g.beginPath(); g.moveTo(x - 16 * persp, y - 14); g.lineTo(x + 16 * persp, y + 14); g.moveTo(x + 16 * persp, y - 14); g.lineTo(x - 16 * persp, y + 14); g.stroke(); return;
  }
  if (m === 'dizzy') {
    g.lineWidth = 6; g.beginPath(); for (let a = 0; a < 12; a += 0.3) { const rr = a * 1.5; g.lineTo(x + Math.cos(a * side) * rr * persp, y + Math.sin(a * side) * rr); } g.stroke(); return;
  }
  if (m === 'shock' || m === 'panic' || m === 'rage' || m === 'furious') {
    const rx = 31 * persp, ry = 35;
    const eg = g.createRadialGradient(x, y, 4, x, y, ry);
    eg.addColorStop(0, '#FFFFFF'); eg.addColorStop(0.52, '#FFF6BE'); eg.addColorStop(1, '#F7DC6F');
    g.fillStyle = eg; g.lineWidth = 7; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(205, 165, 50, 0.45)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = (m === 'rage' || m === 'furious') ? '#9E1B1B' : INK;
    g.beginPath(); g.arc(x + lx * 7, y + ly * 6, 5.5, 0, Math.PI * 2); g.fill(); return;
  }
  if (bl > 0.55) {
    g.lineWidth = 8; g.beginPath(); g.moveTo(x - 18 * persp, y + 4); g.quadraticCurveTo(x, y + 10, x + 18 * persp, y + 4); g.stroke(); return;
  }
  const rx = 25 * persp, ry = 22 * (1 - bl * 0.55);
  const eyeShape = new Path2D(); eyeShape.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#FFFFFF'; g.fill(eyeShape);
  const lidLevel = ['deadpan', 'smug', 'angry', 'sly', 'tired', 'proud', 'neutral', 'evil', 'villain'].includes(m) ? 1 : 0.35;
  const lidY = y - ry * 0.15 + (m === 'tired' ? 5 : 0);
  const slant = ['deadpan', 'smug', 'angry', 'sly', 'evil', 'villain'].includes(m) ? side * -9 : 0;
  g.save(); g.clip(eyeShape);
  g.fillStyle = INK; g.beginPath(); g.ellipse(x + lx * 8, y + 6 + ly * 5, 8.5 * persp, 9.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x + lx * 8 - 3, y + 2 + ly * 5, 2.5, 0, Math.PI * 2); g.fill();
  if (lidLevel > 0.5) {
    g.fillStyle = shadeOf(L.head, 0.93); g.beginPath();
    g.moveTo(x - rx - 4, y - ry - 6); g.lineTo(x + rx + 4, y - ry - 6); g.lineTo(x + rx + 4, lidY - slant); g.lineTo(x - rx - 4, lidY + slant);
    g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 6.5; g.beginPath(); g.moveTo(x - rx - 2, lidY + slant); g.lineTo(x + rx + 2, lidY - slant); g.stroke();
  }
  g.restore(); g.strokeStyle = INK; g.lineWidth = 6.5; g.stroke(eyeShape);
}

function drawFace(g, L, S, hx, hy, turn = 0) {
  const m = S.mood;
  const tight = (L.extra.includes('glasses') ? 38 : 44) * (1 - Math.abs(turn) * 0.12);
  const ey = hy + 4;
  const browMap = {
    neutral: [4, -4], deadpan: [2, 14], smug: [2, 14], happy: [10, -4], laugh: [14, -8],
    shock: [22, -4], panic: [24, -14], worried: [12, -16], angry: [-4, 24],
    rage: [-6, 28], furious: [-6, 28], evil: [-6, 26], villain: [-6, 26],
    sad: [10, -18], cry: [14, -14], sly: [2, 16], proud: [8, 2], tired: [-2, 0], dizzy: [14, 0], ko: [10, -12],
  };
  const brow = browMap[m] || [4, 0];
  [-1, 1].forEach((s) => {
    let lift = brow[0] + (s < 0 ? (S.browL || 0) : (S.browR || 0));
    let tilt = brow[1] * s;
    if ((m === 'smug' || m === 'sly') && s > 0) { lift += 8; tilt = -6; }
    const by2 = ey - 40 - lift;
    strokeVariableOpen(g, sampleQuad([hx + s * (tight - 22), by2 + tilt * 0.45], [hx + s * tight, by2 - 6], [hx + s * (tight + 24), by2 - tilt * 0.45]), (t) => 12.5 - t * 4.5);
  });

  drawEye(g, hx - tight, ey, S, -1, L, turn);
  drawEye(g, hx + tight, ey, S, 1, L, turn);

  if (L.extra.includes('headband')) { g.fillStyle = L.bandCol || '#D93829'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(hx - 128, ey - 84, 256, 26, 8); g.fill(); g.stroke(); }
  if (L.extra.includes('scar')) { g.strokeStyle = '#B84B4B'; g.lineWidth = 5; g.beginPath(); g.moveTo(hx + tight - 10, ey - 30); g.lineTo(hx + tight + 14, ey + 28); g.stroke(); }
  if (L.extra.includes('bandaid')) { g.save(); g.translate(hx - 64, ey + 22); g.rotate(-0.35); g.fillStyle = '#E8C59B'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(-24, -10, 48, 20, 6); g.fill(); g.stroke(); g.restore(); }
  if (S.tears || m === 'cry' || m === 'sad') {
    [-1, 1].forEach((s) => {
      const tx = hx + s * tight;
      if (m === 'cry') { g.fillStyle = '#BFEFFF'; g.strokeStyle = '#53A8D8'; g.lineWidth = 4; g.beginPath(); g.moveTo(tx - 16, ey + 14); g.lineTo(tx + 16, ey + 14); g.lineTo(tx + 20, ey + 86); g.lineTo(tx - 20, ey + 86); g.closePath(); g.fill(); g.stroke(); }
      else { g.fillStyle = '#9ADDFB'; g.beginPath(); g.ellipse(tx + s * 6, ey + 38, 7, 15, 0, 0, Math.PI * 2); g.fill(); }
    });
  }
  if (L.extra.includes('glasses')) {
    g.strokeStyle = INK; g.lineWidth = 5.5;
    [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(hx + s * tight, ey, 33, 28, 0, 0, Math.PI * 2); g.stroke(); });
    g.beginPath(); g.moveTo(hx - 6, ey - 3); g.lineTo(hx + 6, ey - 3); g.stroke();
  }
  if (L.extra.includes('monocle')) {
    g.strokeStyle = '#D4A534'; g.lineWidth = 5.5; g.beginPath(); g.ellipse(hx + tight, ey, 34, 29, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(hx + tight + 24, ey + 22); g.quadraticCurveTo(hx + tight + 42, ey + 88, hx + tight + 12, ey + 135); g.stroke();
  }
  if (L.extra.includes('blush') || m === 'laugh' || m === 'proud') { g.fillStyle = 'rgba(240,120,130,0.32)'; [-1, 1].forEach((s) => { g.beginPath(); g.ellipse(hx + s * 76, ey + 38, 22, 12, 0, 0, 7); g.fill(); }); }
  if (L.extra.includes('freckles')) { g.fillStyle = '#C98A64'; [-1, 1].forEach((s) => [[0, 0], [12, 8], [-10, 10]].forEach(([dx, dy]) => { g.beginPath(); g.arc(hx + s * (70 + dx), ey + 34 + dy, 3.5, 0, 7); g.fill(); })); }

  const my = ey + 56, t = S.talk || 0;
  g.strokeStyle = INK; g.lineWidth = 7.5;
  if (m === 'shock' || m === 'panic' || m === 'rage' || m === 'furious') {
    const mw = S.mouthShape === 'o' ? 50 : 68, mh = 42 + t * 14;
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(hx - mw / 2, my - 12, mw, mh, 16); g.fill(); g.stroke();
    g.lineWidth = 4.5; g.beginPath(); g.moveTo(hx - mw / 2 + 4, my - 12 + mh / 2); g.lineTo(hx + mw / 2 - 4, my - 12 + mh / 2);
    [-14, 14].forEach((dx) => { g.moveTo(hx + dx, my - 10); g.lineTo(hx + dx, my - 14 + mh); }); g.stroke();
  } else if (m === 'laugh' || m === 'cry' || m === 'smug' || t > 0.08) {
    const isO = S.mouthShape === 'o' && t > 0.2, isWide = S.mouthShape === 'wide';
    const mw = m === 'laugh' || m === 'cry' ? 42 : isO ? 26 : isWide ? 48 : 40;
    const mh = m === 'cry' ? 44 : m === 'laugh' ? 36 : isO ? (24 + t * 22) : (18 + t * 24);
    const mouth = new Path2D();
    if (m === 'cry') { mouth.moveTo(hx - mw, my + 24); mouth.quadraticCurveTo(hx, my - 22, hx + mw, my + 24); mouth.quadraticCurveTo(hx, my + 38, hx - mw, my + 24); }
    else if (isO) mouth.ellipse(hx, my + mh * 0.25, mw * 0.85, mh * 0.55, 0, 0, Math.PI * 2);
    else { mouth.moveTo(hx - mw, my - 8); mouth.quadraticCurveTo(hx, my - 12, hx + mw, my - 8); mouth.bezierCurveTo(hx + mw + 4, my + mh, hx - mw - 4, my + mh, hx - mw, my - 8); mouth.closePath(); }
    g.fillStyle = '#4B1C2E'; g.fill(mouth);
    g.save(); g.clip(mouth); g.fillStyle = '#E67A8B'; g.beginPath(); g.ellipse(hx, my + mh * 0.72, mw * 0.65, mh * 0.48, 0, 0, Math.PI * 2); g.fill();
    if (!isO) { g.fillStyle = '#FFFFFF'; g.fillRect(hx - mw, my - 16, mw * 2, 16); g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(hx - mw, my); g.lineTo(hx + mw, my); g.stroke(); }
    g.restore(); g.strokeStyle = INK; g.lineWidth = 7.5; g.stroke(mouth);
  } else if (m === 'happy' || m === 'proud') { g.beginPath(); g.moveTo(hx - 24, my); g.quadraticCurveTo(hx, my + 20, hx + 24, my); g.stroke(); }
  else if (m === 'sly' || m === 'evil' || m === 'villain') { g.beginPath(); g.moveTo(hx - 20, my + 4); g.quadraticCurveTo(hx + 6, my + 16, hx + 24, my - 6); g.stroke(); }
  else if (m === 'ko') { g.beginPath(); g.moveTo(hx - 20, my + 4); g.quadraticCurveTo(hx, my - 6, hx + 20, my + 6); g.stroke(); }
  else { g.beginPath(); g.moveTo(hx - 18, my + 2); g.lineTo(hx + 18, my + 2); g.stroke(); }

  if (L.beard === 'longWhite') {
    const bg2 = g.createLinearGradient(hx - 70, my, hx + 70, my + 150); bg2.addColorStop(0, '#FFFFFF'); bg2.addColorStop(1, '#D5D4DF');
    g.fillStyle = bg2; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath();
    g.moveTo(hx - 110, ey + 26); g.quadraticCurveTo(hx - 48, my + 18, hx, my + 18); g.quadraticCurveTo(hx + 48, my + 18, hx + 110, ey + 26);
    g.quadraticCurveTo(hx + 102, my + 135, hx, my + 178); g.quadraticCurveTo(hx - 102, my + 135, hx - 110, ey + 26); g.fill(); g.stroke();
  } else if (L.beard === 'goatee') {
    g.fillStyle = L.hairCol || '#2E2A3A'; g.strokeStyle = INK; g.lineWidth = 6.5;
    g.beginPath(); g.moveTo(hx - 46, my + 18); g.quadraticCurveTo(hx, my + 32, hx + 46, my + 18); g.lineTo(hx, my + 98); g.closePath(); g.fill(); g.stroke();
  }
  if (L.extra.includes('mustache')) {
    const mShift = t * 4; g.fillStyle = L.mustacheCol || '#342B38'; g.strokeStyle = INK; g.lineWidth = 4.5;
    g.beginPath(); g.moveTo(hx, my - 18 - mShift);
    g.bezierCurveTo(hx - 22, my - 34 - mShift, hx - 62, my - 20 - mShift, hx - 64, my + 2 - mShift * 0.5);
    g.bezierCurveTo(hx - 42, my - 6 - mShift, hx - 18, my - 4 - mShift, hx, my - 10 - mShift);
    g.bezierCurveTo(hx + 18, my - 4 - mShift, hx + 42, my - 6 - mShift, hx + 64, my + 2 - mShift * 0.5);
    g.bezierCurveTo(hx + 62, my - 20 - mShift, hx + 22, my - 34 - mShift, hx, my - 18 - mShift); g.fill(); g.stroke();
  }
  if (L.extra.includes('straw')) { g.strokeStyle = INK; g.fillStyle = '#F2CE6B'; g.lineWidth = 4; g.save(); g.translate(hx - 18, my + 2); g.rotate(0.22 + t * 0.28); g.fillRect(-78, -5, 80, 10); g.strokeRect(-78, -5, 80, 10); g.restore(); }
  if (L.extra.includes('pencil')) { g.save(); g.translate(hx + 126, hy - 50); g.rotate(-0.5); g.fillStyle = '#F2C230'; g.fillRect(-8, -60, 16, 120); g.fillStyle = '#E58A9A'; g.fillRect(-8, -70, 16, 14); g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-8, -70, 16, 130); g.restore(); }
  if (S.sweat || m === 'panic' || m === 'worried') {
    const drops = m === 'panic' ? [[-136, -55, -0.7], [-152, 10, -1.2], [138, -52, 0.7], [154, 14, 1.2]] : [[124, -58, 0.35]];
    drops.forEach(([dx, dy, rot]) => {
      g.save(); g.translate(hx + dx, hy + dy); g.rotate(rot);
      const sg = g.createLinearGradient(0, -24, 0, 14); sg.addColorStop(0, '#E0F7FF'); sg.addColorStop(1, '#54BAE8');
      g.fillStyle = sg; g.strokeStyle = INK; g.lineWidth = 4.5; g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(16, 0, 0, 14); g.quadraticCurveTo(-16, 0, 0, -24); g.fill(); g.stroke(); g.restore();
    });
  }
}

function drawHat(g, L, hx, hy, rxTop, ryTop, turn = 0) {
  const c = L.hatCol || '#2E4F8E', top = hy - ryTop;
  g.strokeStyle = INK; g.lineWidth = 10.5;
  const gradHat = (col, x0, x1) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, tintOf(col, 0.32)); gr.addColorStop(0.55, col); gr.addColorStop(1, shadeOf(col, 0.72)); return gr;
  };
  const band = (y, w, col) => { g.fillStyle = col; g.fillRect(hx - w, y - 12, w * 2, 24); g.strokeRect(hx - w, y - 12, w * 2, 24); };
  if (L.hat === 'cap') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx + 6, top + 34, rxTop * 0.98, 62, -0.05, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = shadeOf(c, 0.75); g.beginPath(); g.ellipse(hx - 24, top + 40, rxTop * 0.78, 22, 0.05, 0, Math.PI); g.fill(); g.stroke();
    g.fillStyle = tintOf(c, 0.25); g.beginPath(); g.arc(hx + 6, top - 26, 12, 0, 7); g.fill(); g.stroke();
  } else if (L.hat === 'bowler') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx, top + 26, rxTop * 1.02, 22, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(hx, top + 14, rxTop * 0.66, 80, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    band(top + 4, rxTop * 0.64, L.band || shadeOf(c, 0.6));
  } else if (L.hat === 'boater') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx, top + 30, rxTop * 1.3, 26, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hx - rxTop * 0.66, top - 46, rxTop * 1.32, 76, [16, 16, 4, 4]); g.fill(); g.stroke();
    band(top + 8, rxTop * 0.66, L.band || '#3C6FB6');
  } else if (L.hat === 'beanie') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx, top + 50, rxTop * 0.95, 96, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = shadeOf(c, 0.8); g.beginPath(); g.roundRect(hx - rxTop * 0.98, top + 30, rxTop * 1.96, 40, 18); g.fill(); g.stroke();
    g.fillStyle = L.band || '#F4EFE4'; g.beginPath(); g.arc(hx, top - 52, 22, 0, 7); g.fill(); g.stroke();
  } else if (L.hat === 'visor') {
    g.fillStyle = 'rgba(70,190,120,0.85)'; g.beginPath(); g.moveTo(hx - rxTop, top + 70); g.quadraticCurveTo(hx, top + 10, hx + rxTop, top + 70); g.lineTo(hx + rxTop * 1.15, top + 98); g.quadraticCurveTo(hx, top + 54, hx - rxTop * 1.15, top + 98); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = c; g.beginPath(); g.moveTo(hx - rxTop * 0.96, top + 64); g.quadraticCurveTo(hx, top + 4, hx + rxTop * 0.96, top + 64); g.lineTo(hx + rxTop * 0.9, top + 80); g.quadraticCurveTo(hx, top + 24, hx - rxTop * 0.9, top + 80); g.closePath(); g.fill(); g.stroke();
  } else if (L.hat === 'tophat') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx + turn * 6, top + 24, rxTop * 1.24, 22, turn * 0.04, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hx - rxTop * 0.65, top - 122, rxTop * 1.3, 145, 8); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E'; g.fillRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24); g.strokeRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24);
    g.fillStyle = '#F7D259'; g.fillRect(hx - 16 + turn * 20, top - 10, 32, 32); g.strokeRect(hx - 16 + turn * 20, top - 10, 32, 32);
  } else if (L.hat === 'cowboy') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.3, hx + rxTop * 1.3);
    g.beginPath(); g.ellipse(hx + turn * 10, top + 34, rxTop * 1.48, 20, -0.02 + turn * 0.04, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(hx - rxTop * 0.72, top + 28); g.lineTo(hx - rxTop * 0.52, top - 78); g.quadraticCurveTo(hx, top - 96, hx + rxTop * 0.52, top - 78); g.lineTo(hx + rxTop * 0.72, top + 28); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E'; g.fillRect(hx - rxTop * 0.68, top + 6, rxTop * 1.36, 18); g.strokeRect(hx - rxTop * 0.68, top + 6, rxTop * 1.36, 18);
  } else if (L.hat === 'crown') {
    g.fillStyle = gradHat('#F2C249', hx - rxTop * 0.7, hx + rxTop * 0.7); g.beginPath();
    g.moveTo(hx - 96, top + 28); g.lineTo(hx - 110, top - 76); g.lineTo(hx - 54, top - 28); g.lineTo(hx, top - 88); g.lineTo(hx + 54, top - 28); g.lineTo(hx + 110, top - 76); g.lineTo(hx + 96, top + 28); g.closePath(); g.fill(); g.stroke();
    [[-52, top + 6, '#E0483E'], [0, top - 2, '#3B82F6'], [52, top + 6, '#E0483E']].forEach(([gx, gy, gc]) => { g.fillStyle = gc; g.lineWidth = 4; g.beginPath(); g.arc(hx + gx + turn * 18, gy, 11, 0, Math.PI * 2); g.fill(); g.stroke(); });
  } else if (L.hat === 'helmet') {
    g.fillStyle = L.band || '#D9423A'; g.beginPath(); g.ellipse(hx + 22, top - 56, 56, 32, -0.35, Math.PI * 0.7, Math.PI * 1.9); g.fill(); g.stroke();
    g.fillStyle = gradHat('#9DA3B4', hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx, top + 36, rxTop * 1.08, 86, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#F2C249'; g.fillRect(hx - rxTop * 1.08, top + 20, rxTop * 2.16, 16); g.strokeRect(hx - rxTop * 1.08, top + 20, rxTop * 2.16, 16);
  } else if (L.hat === 'skullcap') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop); g.beginPath(); g.ellipse(hx, top + 36, rxTop * 1.02, 44, 0, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
  } else if (L.hat === 'bow') {
    const fx = hx + rxTop * 0.5, fy = top + 26, c2 = L.hatCol || '#D8343F'; g.fillStyle = c2; g.lineWidth = 6;
    [-1, 1].forEach((s2) => { g.beginPath(); g.moveTo(fx, fy); g.bezierCurveTo(fx + s2 * 30, fy - 46, fx + s2 * 66, fy - 30, fx + s2 * 60, fy); g.bezierCurveTo(fx + s2 * 66, fy + 30, fx + s2 * 30, fy + 40, fx, fy); g.fill(); g.stroke(); });
    g.beginPath(); g.arc(fx, fy, 15, 0, 7); g.fill(); g.stroke();
  } else if (L.hat === 'mailcap') {
    g.fillStyle = c; g.beginPath(); g.roundRect(hx - rxTop * 0.72, top - 40, rxTop * 1.44, 70, [20, 20, 4, 4]); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.ellipse(hx - 10, top + 34, rxTop * 0.82, 18, 0.04, 0, Math.PI); g.fill();
    g.fillStyle = '#E2B33C'; g.beginPath(); g.arc(hx, top - 6, 13, 0, 7); g.fill(); g.lineWidth = 4; g.stroke();
  } else if (L.hat === 'flower') {
    const fx = hx + rxTop * 0.62, fy = top + 40;
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.fillStyle = L.hatCol || '#F29BB5'; g.beginPath(); g.arc(fx + Math.cos(a) * 18, fy + Math.sin(a) * 18, 14, 0, 7); g.fill(); g.lineWidth = 4; g.stroke(); }
    g.fillStyle = '#F6C945'; g.beginPath(); g.arc(fx, fy, 11, 0, 7); g.fill(); g.stroke();
  }
}

export const PROPS = {
  parcels: (g, x, y) => { [[0, 0, 150, 90], [10, -88, 120, 80], [-6, -160, 96, 64]].forEach(([dx, dy, w, h], i) => { g.fillStyle = ['#C8935A', '#B9844E', '#D3A26A'][i]; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.rect(x - w / 2 + dx - 40, y - h + dy, w, h); g.fill(); g.stroke(); g.fillStyle = '#E9D7A5'; g.fillRect(x + dx - 46, y - h + dy, 12, h); g.fillStyle = '#D8343F'; g.fillRect(x + dx + w / 2 - 70, y - h + dy + 10, 18, 22); }); },
  book: (title = 'RULES', open = 0) => (g, x, y) => { g.save(); g.translate(x, y - 70); g.strokeStyle = INK; g.lineWidth = 6;
    if (open > 0.5) { g.fillStyle = '#F4EFE4'; g.beginPath(); g.rect(-110, -70, 110, 140); g.rect(0, -70, 110, 140); g.fill(); g.stroke(); g.fillStyle = '#9B958A'; for (let i = 0; i < 6; i++) { g.fillRect(-96, -50 + i * 20, 82, 6); g.fillRect(14, -50 + i * 20, 82, 6); } }
    else { g.fillStyle = '#8A2E2E'; g.beginPath(); g.roundRect(-80, -100, 160, 200, 8); g.fill(); g.stroke(); g.fillStyle = '#E2B33C'; g.font = '900 30px Inter'; g.textAlign = 'center'; g.fillText(title, 0, -20); g.fillRect(-50, 10, 100, 6); }
    g.restore(); },
  ticket: (g, x, y) => { g.save(); g.translate(x + 10, y - 40); g.rotate(-0.2); g.fillStyle = '#F2D37A'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(-70, -40, 140, 80, 6); g.fill(); g.stroke(); g.fillStyle = INK; g.font = '900 24px Inter'; g.textAlign = 'center'; g.fillText('TICKET', 0, -4); g.font = '900 30px Inter'; g.fillStyle = '#B5372E'; g.fillText('$$$', 0, 30); g.restore(); },
  purse: (g, x, y) => { g.fillStyle = '#7A5236'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y - 30, 44, 34, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#C9A13B'; g.beginPath(); g.moveTo(x - 30, y - 56); g.lineTo(x + 30, y - 56); g.stroke(); g.fillStyle = '#C9C2B5'; g.beginPath(); g.arc(x + 30, y - 6, 4, 0, 7); g.fill(); },
  letters: (g, x, y) => { for (let i = 0; i < 3; i++) { g.save(); g.translate(x - 10 + i * 10, y - 40 - i * 8); g.rotate(-0.3 + i * 0.2); g.fillStyle = i === 1 ? '#F2E6CF' : '#FFFDF4'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.rect(-50, -30, 100, 60); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-50, -30); g.lineTo(0, 6); g.lineTo(50, -30); g.stroke(); g.fillStyle = '#D8343F'; g.fillRect(28, -24, 14, 16); g.restore(); } },
  rubberStamp: (g, x, y) => { g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = '#7A5236'; g.beginPath(); g.roundRect(x - 14, y - 90, 28, 60, 8); g.fill(); g.stroke(); g.fillStyle = '#B5372E'; g.beginPath(); g.roundRect(x - 40, y - 34, 80, 28, 4); g.fill(); g.stroke(); g.fillStyle = '#7A5236'; g.beginPath(); g.arc(x, y - 100, 20, 0, 7); g.fill(); g.stroke(); },
  stamp: (g, x, y) => { g.save(); g.translate(x, y - 40); g.fillStyle = '#FFFDF4'; g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.rect(-24, -30, 48, 60); g.fill(); g.stroke(); g.fillStyle = '#D8343F'; g.fillRect(-16, -22, 32, 36); g.restore(); },
  cash: (n = 1) => (g, x, y) => { for (let i = 0; i < n; i++) bill(g, x - 30, y - 34 - i * 12, 0.06 * (i % 2 ? -1 : 1)); },
  bill: (g, x, y) => bill(g, x - 10, y - 50, -0.5),
  stack: (g, x, y) => { for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#7FBF7A' : '#8FD08A'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(x - 60, y - 40 - i * 16, 120, 18, 4); g.fill(); g.stroke(); } g.fillStyle = '#E9D7A5'; g.fillRect(x - 12, y - 120, 24, 82); g.strokeRect(x - 12, y - 120, 24, 82); },
  paper: (text = 'NEWS') => (g, x, y) => { g.save(); g.translate(x, y - 70); g.rotate(-0.08); g.fillStyle = '#F2EDE0'; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.rect(-70, -90, 140, 180); g.fill(); g.stroke(); g.fillStyle = INK; g.font = '900 30px Inter'; g.textAlign = 'center'; g.fillText(text, 0, -50); g.fillStyle = '#9B958A'; for (let i = 0; i < 6; i++) g.fillRect(-56, -26 + i * 18, i === 2 ? 60 : 112, 7); g.restore(); },
  mirror: (g, x, y) => { g.strokeStyle = '#B8862F'; g.lineWidth = 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 60); g.stroke(); g.fillStyle = '#E6B850'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(x, y - 110, 54, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#BFE6F5'; g.beginPath(); g.arc(x, y - 110, 40, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(x - 14, y - 124, 9, 18, 0.6, 0, 7); g.fill(); },
  cup: (g, x, y) => { g.fillStyle = '#F4EFE4'; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.roundRect(x - 30, y - 70, 60, 70, [4, 4, 14, 14]); g.fill(); g.stroke(); g.beginPath(); g.arc(x + 34, y - 36, 16, -1.4, 1.4); g.stroke(); g.fillStyle = '#7A4A2A'; g.fillRect(x - 24, y - 64, 48, 10); },
  key: (g, x, y) => { g.strokeStyle = INK; g.lineWidth = 5; g.fillStyle = '#E6B850'; g.beginPath(); g.arc(x, y - 60, 22, 0, 7); g.fill(); g.stroke(); g.fillRect(x - 5, y - 40, 10, 50); g.strokeRect(x - 5, y - 40, 10, 50); },
  sign: (text = 'SALE', col = '#F2EDE0') => (g, x, y) => { g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = '#9A6A43'; g.fillRect(x - 6, y - 150, 12, 160); g.strokeRect(x - 6, y - 150, 12, 160); g.fillStyle = col; g.beginPath(); g.roundRect(x - 100, y - 250, 200, 110, 10); g.fill(); g.stroke(); g.fillStyle = INK; g.font = '900 44px Inter'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y - 194); },
  sword: (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a - 0.35); g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = '#DCE3EC'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(-9, -120); g.lineTo(0, -142); g.lineTo(9, -120); g.lineTo(7, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#E2B33C'; g.fillRect(-24, -4, 48, 10); g.strokeRect(-24, -4, 48, 10); g.fillStyle = '#5C3824'; g.fillRect(-6, 6, 12, 24); g.strokeRect(-6, 6, 12, 24); g.restore(); },
  shield: (g, x, y) => { g.save(); g.translate(x, y - 10); g.strokeStyle = INK; g.lineWidth = 7; g.fillStyle = '#3C6FB6'; g.beginPath(); g.moveTo(-48, -55); g.lineTo(48, -55); g.lineTo(44, 15); g.quadraticCurveTo(0, 68, 0, 68); g.quadraticCurveTo(0, 68, -44, 15); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#E2B33C'; g.beginPath(); g.arc(0, -4, 20, 0, 7); g.fill(); g.stroke(); g.restore(); },
  boxingGlove: (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#D93829'; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.ellipse(0, -6, 30, 34, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#FFFFFF'; g.globalAlpha = 0.3; g.beginPath(); g.ellipse(-10, -18, 9, 14, -0.3, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = '#F2EDE0'; g.fillRect(-18, 18, 36, 16); g.strokeRect(-18, 18, 36, 16); g.restore(); },
  spear: (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a - 0.25); g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = '#7A4E2E'; g.fillRect(-5, -155, 10, 210); g.strokeRect(-5, -155, 10, 210); g.fillStyle = '#DCE3EC'; g.beginPath(); g.moveTo(-14, -155); g.lineTo(0, -205); g.lineTo(14, -155); g.closePath(); g.fill(); g.stroke(); g.restore(); },
  torch: (g, x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = '#6E4226'; g.fillRect(-6, -55, 12, 72); g.strokeRect(-6, -55, 12, 72); g.fillStyle = '#FF7A22'; g.beginPath(); g.ellipse(0, -78, 18, 28, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#FFE066'; g.beginPath(); g.ellipse(0, -72, 9, 16, 0, 0, 7); g.fill(); g.restore(); },
};
function bill(g, x, y, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = '#9ED39A'; g.strokeStyle = INK; g.lineWidth = 5;
  g.beginPath(); g.roundRect(-10, -26, 100, 52, 6); g.fill(); g.stroke();
  g.strokeStyle = '#4F8F55'; g.lineWidth = 3; g.beginPath(); g.roundRect(-2, -18, 84, 36, 4); g.stroke();
  g.fillStyle = '#4F8F55'; g.beginPath(); g.arc(40, 0, 11, 0, 7); g.fill(); g.restore();
}

let shadowTex = null;
function blobTex() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(30,20,40,0.75)'); gr.addColorStop(0.6, 'rgba(30,20,40,0.25)'); gr.addColorStop(1, 'rgba(30,20,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); shadowTex = new THREE.CanvasTexture(c); return shadowTex;
}

export class Toon {
  /** height = metres from feet to the top of the head (≈1.75); res = canvas scale (2 = 2048x2048 square plane) */
  constructor(look = {}, { height = 1.75, res = 2, castShadow = true } = {}) {
    this.look = look; this.res = res;
    this.canvas = document.createElement('canvas'); this.canvas.width = 1024 * res; this.canvas.height = 1024 * res;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const H = height / 0.96, Wd = H;
    const geo = new THREE.PlaneGeometry(Wd, H); geo.translate(0, H / 2 - H * (24 / 1024), 0);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = castShadow;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 0.45, Wd * 0.18), new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.55 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.01;
    this.group = new THREE.Group(); this.pivot = new THREE.Group(); this.pivot.add(this.mesh); this.group.add(this.pivot, this.blob);
    this.key = ''; this.H = H; this.set({});
  }
  /** redraws only when state changed */
  set(st = {}) {
    const key = JSON.stringify(st, (k, v) => (typeof v === 'function' ? (v.name || String(v).length) : typeof v === 'number' ? Math.round(v * 100) / 100 : v));
    if (key === this.key) return this;
    this.key = key; this.st = st;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.scale(this.res, this.res); g.translate(256, 0);
    this.hands = drawToon(g, this.look, st);
    this.tex.needsUpdate = true; return this;
  }
  face(cam) { const p = new THREE.Vector3(); this.group.getWorldPosition(p); this.pivot.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z) - this.group.rotation.y; return this; }
  tint(col) { this.mat.color.set(col); return this; }
  restyle(patch) { Object.assign(this.look, patch); this.key = ''; return this; }
  at(x, y, z) { this.group.position.set(x, y, z); return this; }
}
