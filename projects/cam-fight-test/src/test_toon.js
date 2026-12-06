// ISOLATED CHARACTER STYLE & FLUID ANIMATION RIG v3 (projects/cam-fight-test only)
// - Non-circular organic chubby-cheek Bezier head + pear-bean torso + variable-width brush ink outlines
// - Independent articulation: breathing chest/ribs, hip weight shift, shoulder tilt, 2.5D torso twist,
//   neck-pivoted head turns & chin nods, independent asymmetric eyebrows, smooth blinks, vowel mouth shapes,
//   articulated hands (open, point, fist, calm, grip), ankle/knee stride & toe tap.
// - Deterministic word-synced procedural speech/gesture/blink helpers (100% pure in time t).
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
/** Smooth natural double/single blink curve (0=open, 1=closed) with irregular organic intervals */
export function naturalBlink(t, seed = 0) {
  const period = 2.75 + (Math.sin(seed * 7.3) * 0.45);
  const cyc = ((t + seed * 1.37) % period + period) % period;
  // Main quick blink (0.14s) + occasional quick second blink every other cycle
  const p1 = cyc < 0.14 ? Math.sin((cyc / 0.14) * Math.PI) : 0;
  const dbl = Math.floor((t + seed * 1.37) / period) % 3 === 1 && cyc > 0.22 && cyc < 0.34
    ? Math.sin(((cyc - 0.22) / 0.12) * Math.PI) : 0;
  return Math.max(p1, dbl);
}

/** Layered biological idle: slow deep breath + asymmetric weight sway + head micro-settle */
export function naturalIdle(t, seed = 0, tempo = 1.0) {
  const s = seed * 3.17;
  const breath = 0.5 + 0.5 * Math.sin(t * 2.2 * tempo + s);
  // Quintic-smoothed sway between left & right foot every ~3.4s
  const swP = ((t * 0.31 + s) % 2 + 2) % 2;
  const swStep = swP < 1 ? smooth(swP) : 1 - smooth(swP - 1);
  const weight = (swStep - 0.5) * 1.1 + Math.sin(t * 1.35 + s) * 0.12;
  const microNod = Math.sin(t * 1.9 + s) * 1.4 + Math.cos(t * 0.87 + s) * 1.1;
  const microTurn = Math.sin(t * 0.72 + s * 1.9) * 0.06;
  return { breath, weight, microNod, microTurn };
}

/** Word-level speech mouth, syllable stress, chin nod, eyebrow emphasis, & beat gesture */
export function speechAct(words, speakerLines, t, isSpk) {
  if (!isSpk) return { talk: 0, mouth: 'auto', stress: 0, nod: 0, brow: 0, beat: 0, beatAlt: 1 };
  const active = words.find((w) => speakerLines.includes(w.line) && t >= w.s - 0.03 && t <= w.e + 0.04);
  if (!active) {
    // Soft phrase anticipation between words when speaker holds floor
    return { talk: 0, mouth: 'auto', stress: 0.15, nod: Math.sin(t * 3.1) * 1.2, brow: 1.5, beat: Math.sin(t * 2.8) * 0.25, beatAlt: 1 };
  }
  const dur = Math.max(0.08, active.e - active.s);
  const u = clamp01((t - active.s) / dur);
  const syllCount = Math.max(1, Math.min(3, Math.round(active.w.replace(/[^a-zA-Z]/g, '').length / 3.2)));
  const env = Math.sin(u * Math.PI);
  const syll = 0.45 + 0.55 * Math.abs(Math.sin(u * Math.PI * syllCount));
  const talk = clamp01(env * syll * 1.15);

  const clean = active.w.toLowerCase();
  const mouth = /[ou]/.test(clean) && !/[aei]/.test(clean) ? 'o'
    : clean.includes('!') || /[aA]/.test(clean) ? 'wide'
    : 'eh';
  const strong = /!/.test(active.w) || clean.length >= 6 || /^(step|crown|blade|three|one|two|clang|haha|physics|pure|right|now|breathe|boot)$/.test(clean);
  const stress = (strong ? 1.0 : 0.55) * Math.sin(Math.min(1, u * 1.35) * Math.PI);
  const idx = words.indexOf(active);
  const beatAlt = idx % 2 === 0 ? 1 : -1;
  const nod = stress * 4.5 * (u < 0.5 ? 1 : -0.35);
  const brow = stress * 5.0;
  const beat = Math.sin(u * Math.PI) * beatAlt * (strong ? 1.0 : 0.65);
  return { talk, mouth, stress, nod, brow, beat, beatAlt };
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

function sampleLine(p0, p1, n = 6) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t]);
  }
  return pts;
}

/** Draw a crisp 2-bone jointed limb (upper segment + rounded joint cap + lower segment) */
function drawJointed2Seg(g, p0, p1, p2, w0, w1, w2) {
  strokeVariableOpen(g, sampleLine(p0, p1, 6), (u) => mix(w0, w1, u));
  g.save();
  g.fillStyle = INK;
  g.beginPath();
  g.arc(p1[0], p1[1], w1 * 0.52, 0, Math.PI * 2);
  g.fill();
  g.restore();
  strokeVariableOpen(g, sampleLine(p1, p2, 6), (u) => mix(w1, w2, u));
}

/** 2-bone inverse kinematics solver for knee joint between hip (hx,hy) and foot (fx,fy) */
function solveKneeIK(hx, hy, fx, fy, L1, L2, bendDir = 1) {
  const dx = fx - hx, dy = fy - hy;
  const maxD = L1 + L2 - 2.5;
  const minD = Math.abs(L1 - L2) + 8;
  const rawD = Math.hypot(dx, dy) || 1;
  const d = Math.max(minD, Math.min(maxD, rawD));
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const alpha = Math.acos(cosA);
  const base = Math.atan2(dy, dx);
  // bendDir = -1 bends clockwise (outward left for side=-1? wait: down is +PI/2; +angle turns clockwise toward -X! -angle turns CCW toward +X!)
  // Wait: +PI/2 + alpha has x = cos(PI/2 + alpha) < 0 (-X left); +PI/2 - alpha has x = cos(PI/2 - alpha) > 0 (+X right).
  // So angle = base - bendDir * alpha bends knee toward +X when bendDir=+1 and -X when bendDir=-1!
  const theta = base - bendDir * alpha;
  return [hx + Math.cos(theta) * L1, hy + Math.sin(theta) * L1];
}

function sampleQuad(p0, p1, p2, n = 14) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return pts;
}

/** Draw articulated expressive hand at wrist `(hx, hy)` pointing along `dirRad` */
function drawArticulatedHand(g, hx, hy, dirRad, side, pose = 'open') {
  g.save();
  g.translate(hx, hy);
  g.rotate(dirRad);
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.lineJoin = 'round';

  if (pose === 'point') {
    // Curled fist palm + crisp extended index finger + thumb
    g.beginPath(); g.ellipse(0, 2, 13, 11, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 8.5;
    g.beginPath(); g.moveTo(side * 4, 4); g.quadraticCurveTo(side * 16, 16, side * 28, 26); g.stroke();
    g.lineWidth = 7.5;
    g.beginPath(); g.moveTo(-side * 8, 2); g.lineTo(-side * 14, 12); g.stroke();
  } else if (pose === 'open') {
    // Expressive spread cartoon hand (palm + thumb + 3 curved spread fingers)
    g.beginPath(); g.ellipse(0, 3, 13, 12, 0, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7;
    [[-side * 12, 8, -side * 19, 18], [-side * 3, 11, -side * 5, 27], [side * 6, 10, side * 12, 26], [side * 12, 3, side * 22, 13]].forEach(([x0, y0, x1, y1]) => {
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) * 0.55, (y0 + y1) * 0.5, x1, y1); g.stroke();
    });
  } else if (pose === 'calm') {
    // Flat reassuring palm facing downward/outward
    g.beginPath(); g.ellipse(side * 5, 3, 19, 9.5, side * -0.25, 0, Math.PI * 2); g.fill();
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(-side * 10, 4); g.lineTo(-side * 20, 12); g.stroke();
  } else if (pose === 'fist') {
    // Bold punch/victory fist with visible thumb bulge
    g.beginPath(); g.roundRect(-14, -10, 28, 26, 9); g.fill();
    g.beginPath(); g.arc(-side * 11, 2, 7.5, 0, Math.PI * 2); g.fill();
  } else {
    // 'grip' / 'dot' holding prop
    g.beginPath(); g.ellipse(0, 2, 13.5, 12, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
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
    mouthShape: 'auto',
    armL: [10, 8],
    armR: [10, 8],
    handL: 'open',
    handR: 'open',
    wristL: 0,
    wristR: 0,
    legs: 'stand',
    phase: 0,
    weight: 0,       // -1=left foot load, +1=right foot load
    strideL: 0,      // -1..+1 forward/back foot x
    strideR: 0,
    footLiftL: 0,    // 0..1 heel/toe tap lift
    footLiftR: 0,
    toeTapL: 0,      // deg toe pitch
    toeTapR: 0,
    breath: 0.5,     // 0..1 ribcage expand
    chestPush: 0,    // proud puff out
    shoulderTilt: 0, // deg left/right shoulder rock
    torsoTwist: 0,   // -1..+1 pseudo-3D chest turn
    lean: 0,
    bob: 0,
    squash: 0,
    headTilt: 0,
    headTurn: 0,     // -1..+1 2.5D head turn
    headX: 0,
    headY: 0,
    browL: 0,        // asymmetric eyebrow lift px
    browR: 0,
    aura: null,
    ...st,
  };

  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (S.flip) { g.translate(512, 0); g.scale(-1, 1); }

  const kbLean = S.legs === 'knockback' ? -28 : S.legs === 'lunge' ? 12 : S.legs === 'fallen' ? 46 : 0;
  const leanDeg = (S.lean || 0) + kbLean;
  const shiftX = S.legs === 'fallen' ? -145 : -Math.sin(leanDeg * R2D) * 440;
  g.translate(256 + shiftX, 1000);
  g.rotate(leanDeg * R2D);
  g.translate(-256, -1000);

  const sit = S.legs === 'sit', crouch = S.legs === 'crouch', jump = S.legs === 'jump', fallen = S.legs === 'fallen';
  // Breathing lifts upper chest/shoulders only — hips & knees stay rock-solid unless bob/crouch/walk!
  const by = (sit ? 195 : 0) + (crouch ? 115 : 0) + (fallen ? 210 : 0) + (L.kid ? 185 : 0) + (S.bob || 0) + (jump ? -58 : 0);
  const breathChest = S.breath * 6;
  const sq = 1 + (S.squash || 0) - (crouch ? 0.08 : 0) + S.breath * 0.015;
  const weightX = (S.weight || 0) * 14;
  const bx = 256 + weightX;
  const shOff = Math.sin((S.shoulderTilt || 0) * R2D) * 46;
  const top = 334 + by - breathChest, bot = 616 + by * 0.98;
  const bw = 96 + S.breath * 4.5 + (S.chestPush || 0) * 7;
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

  // ---- 1. True 2-Bone IK Knee-Bending Legs + Articulated L-Feet ----
  const drawFoot = (fx, fy, side, toePitchDeg = 0) => {
    g.save();
    g.translate(fx, fy - 5);
    g.rotate(side * toePitchDeg * R2D);
    strokeVariableOpen(g, [[0, 0], [side * 18, 1], [side * 36, 3]], (u) => 15 - u * 5);
    g.restore();
  };

  const leg = (sx, side, footLift, stride, toePitch, kneeBend = 0) => {
    let kx, ky, fx, fy;
    const L1 = 206, L2 = 205; // exact standing length so stand legs stay clean & straight; bends sharply ONLY on walk/crouch/lift/lunge!
    if (sit) {
      kx = sx + side * 66; ky = hipY + 34; fx = sx + side * 44; fy = 1000;
      drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], 16.5, 14.5, 12.5);
      drawFoot(fx, fy, side, toePitch);
      return;
    } else if (fallen) {
      kx = sx + side * 66; ky = hipY + 95; fx = sx + side * 48 + stride * 20; fy = 995;
      drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], 16.5, 14.5, 12.5);
      drawFoot(fx, fy, side, toePitch);
      return;
    } else if (S.legs === 'walk' || S.legs === 'run') {
      const amp = S.legs === 'run' ? 1.0 : 0.72;
      const a = Math.sin(S.phase + (side > 0 ? Math.PI : 0)) * amp;
      const lift = Math.max(0, -Math.cos(S.phase + (side > 0 ? Math.PI : 0))) * (S.legs === 'run' ? 92 : 52);
      fx = sx + a * 58 + side * 14;
      fy = 1000 - lift;
      // Walking/running knees bend forward in stride direction + slightly outward
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (crouch) {
      fx = sx + side * 46 + stride * 24;
      fy = 1000 - footLift * 48;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (S.legs === 'wide') {
      fx = sx + side * (54 + kneeBend * 14) + stride * 34;
      fy = 1000 - footLift * 72;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (S.legs === 'lunge') {
      fx = sx + (side < 0 ? -82 : 76) + stride * 20;
      fy = 1000 - (side > 0 ? 18 : 0) - footLift * 45;
      // Front leg knee lunges forward toward -X when facing left (side < 0), back leg straightens smoothly
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else if (jump) {
      const flail = (stride || 0) * 32;
      fx = sx + side * 26 + flail;
      fy = 942 - footLift * 95;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    } else {
      const wtBias = side * (S.weight || 0);
      const relaxSpread = (wtBias < 0 ? 16 : 4) + kneeBend * 18;
      fx = sx - weightX * 0.65 + side * (16 + relaxSpread * 0.5) + stride * 48;
      fy = 1000 - footLift * 84;
      [kx, ky] = solveKneeIK(sx, hipY, fx, fy - 5, L1, L2, side);
    }
    drawJointed2Seg(g, [sx, hipY], [kx, ky], [fx, fy - 5], 16.5, 14.5, 12.2);
    drawFoot(fx, fy, side, toePitch);
  };
  const hipL = bx - 40 + (S.torsoTwist || 0) * 6;
  const hipR = bx + 40 + (S.torsoTwist || 0) * 6;
  leg(hipL, -1, S.footLiftL || 0, S.strideL || 0, S.toeTapL || 0, S.kneeBendL || 0);
  leg(hipR, 1, S.footLiftR || 0, S.strideR || 0, S.toeTapR || 0, S.kneeBendR || 0);

  // ---- 2. Pear-Bean Torso with Independent Shoulder Tilt, Breath Expansion & 2.5D Twist ----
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
  bg.addColorStop(0, tintOf(L.body, 0.34));
  bg.addColorStop(0.28, L.body);
  bg.addColorStop(0.75, shadeOf(L.body, 0.85));
  bg.addColorStop(1, shadeOf(L.body, 0.66));
  g.fillStyle = bg;
  g.fill(body);

  const chestBx = bx + shTw * 1.15;
  g.save();
  g.clip(body);
  drawRefPattern(g, L, chestBx, top, bot, bw);
  const specX = L.rimDir < 0 ? bx - 54 : bx + 54;
  g.fillStyle = 'rgba(255, 252, 240, 0.36)';
  g.beginPath();
  g.ellipse(specX, (top + bot) / 2 + 10, 17, 120, L.rimDir * 0.08, 0, Math.PI * 2);
  g.fill();
  g.restore();

  strokeVariableClosed(g, bodySegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - top) / (bot - top)));
    const leftSide = Math.max(0, (bx - x) / bw);
    const bellySwell = Math.sin(ny * Math.PI) * 6.0;
    const botBold = ny > 0.65 ? (ny - 0.65) * 20.0 : 0;
    return 6.5 + leftSide * 4.5 + bellySwell + botBold;
  });

  drawRefNeckwear(g, L, chestBx, top, bot);

  if (L.belt === 'holster') {
    g.save();
    g.strokeStyle = INK; g.lineWidth = 6.5;
    g.fillStyle = '#5C4434';
    g.beginPath(); g.roundRect(bx - 94, bot - 66, 188, 26, 8); g.fill(); g.stroke();
    g.fillStyle = '#F2C249';
    g.beginPath(); g.arc(bx + 24 + shTw * 0.8, bot - 53, 16, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(bx + 24 + shTw * 0.8, bot - 53, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3E2D24';
    g.beginPath(); g.roundRect(bx - 82 + shTw * 0.5, bot - 42, 42, 74, 8); g.fill(); g.stroke();
    g.restore();
  }

  // ---- 3. Moving Shoulder Hinges + Crisp 2-Segment Elbow Arms + Expressive Hands ----
  const hands = {};
  const arm = (side, [a, e], hold, handPose, wristDeg) => {
    const twistCompress = 1 - Math.abs(S.torsoTwist || 0) * 0.14;
    const sx = bx + side * 66 * twistCompress + shTw * 0.85;
    const sy = top + 48 + (side < 0 ? -shOff : shOff) * 0.65 - S.breath * 4;
    const u = 114, lo = 108;
    const a1 = a * R2D, a2 = (a + e) * R2D;
    const ex = sx + side * Math.sin(a1) * u, ey = sy + Math.cos(a1) * u;
    const hx = ex + side * Math.sin(a2) * lo, hy = ey + Math.cos(a2) * lo;

    drawJointed2Seg(g, [sx, sy], [ex, ey], [hx, hy], 15.5, 13.0, 10.8);

    if (hold) { g.save(); hold(g, hx, hy, side * (a + e + wristDeg) * R2D, side); g.restore(); }

    const dirRad = Math.atan2(hx - ex, hy - ey) * -1 + (wristDeg || 0) * R2D;
    drawArticulatedHand(g, hx, hy, dirRad, side, hold ? 'grip' : handPose);
    hands[side < 0 ? 'L' : 'R'] = [hx, hy];
  };
  arm(-1, S.armL, S.holdL, S.handL || 'open', S.wristL || 0);
  arm(1, S.armR, S.holdR, S.handR || 'open', S.wristR || 0);

  // ---- 4. Neck-Pivoted Organic Cartoon Head + 2.5D Head Turns & Facial Expressions ----
  const hx = bx + (S.headX || 0) + (S.torsoTwist || 0) * 10;
  const hy = 186 + by * 0.99 - breathChest * 0.7 + (S.headY || 0);
  const rx = 140, ryTop = 128, ryBot = 126;
  const neckY = hy + 114;

  g.save();
  g.translate(hx, neckY);
  g.rotate((S.headTilt || 0) * R2D);
  g.scale(1 + (S.squash || 0) * -0.25, sq);
  g.translate(-hx, -neckY);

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

  strokeVariableClosed(g, headSegs, (x, y) => {
    const ny = Math.min(1, Math.max(0, (y - (hy - ryTop)) / (ryTop + ryBot)));
    const leftSide = Math.max(0, (hx - x) / rx);
    const cheek = Math.abs(x - hx) / rx;
    const jawBold = ny > 0.55 ? (ny - 0.55) * 14.0 : 0;
    return 7.0 + leftSide * 4.5 + cheek * 2.5 + jawBold;
  });

  // 2.5D head-turn parallax on ears/side tufts/hair
  if (L.hair === 'sideTufts') {
    [-1, 1].forEach((s) => {
      const tuftX = hx + s * (rx - 4) - turn * 18;
      g.fillStyle = L.hairCol || '#5B5968';
      g.strokeStyle = INK; g.lineWidth = 8;
      g.beginPath();
      g.moveTo(tuftX, hy - 26);
      g.quadraticCurveTo(tuftX + s * 22, hy - 2, tuftX + s * 2, hy + 34);
      g.quadraticCurveTo(tuftX - s * 10, hy + 6, tuftX, hy - 26);
      g.fill(); g.stroke();
    });
  } else if (L.hair === 'parted') {
    g.fillStyle = L.hairCol || '#2E2B3E';
    g.strokeStyle = INK; g.lineWidth = 8;
    g.beginPath();
    g.arc(hx + turn * 10, hy - 16, rx + 2, Math.PI * 1.04, Math.PI * 1.96);
    g.quadraticCurveTo(hx + 28 + turn * 20, hy - 86, hx - 122 + turn * 10, hy - 38);
    g.closePath();
    g.fill(); g.stroke();
  }

  const faceHx = hx + turn * 32;
  drawRefFace(g, L, S, faceHx, hy, turn);
  drawRefHat(g, L, hx + turn * 14, hy, rx - 4, ryTop, turn);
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

function drawRefEye(g, x, y, S, side, L, turn = 0) {
  const [lx, ly] = S.look;
  const m = S.mood;
  const bl = S.blink || 0;
  // Perspective horizontal squeeze when head turns away
  const persp = 1 - Math.max(0, side * turn) * 0.22;
  g.strokeStyle = INK;

  if (m === 'laugh' || m === 'cry') {
    g.lineWidth = 9.5;
    const s = side;
    g.beginPath(); g.moveTo(x - s * 22 * persp, y - 16); g.lineTo(x + s * 14 * persp, y + 2); g.lineTo(x - s * 22 * persp, y + 18); g.stroke();
    return;
  }

  if (m === 'ko') {
    g.lineWidth = 8.5;
    g.beginPath(); g.moveTo(x - 16 * persp, y - 14); g.lineTo(x + 16 * persp, y + 14); g.moveTo(x + 16 * persp, y - 14); g.lineTo(x - 16 * persp, y + 14); g.stroke();
    return;
  }

  if (m === 'shock' || m === 'panic' || m === 'rage') {
    const rx = 31 * persp, ry = 35;
    const eg = g.createRadialGradient(x, y, 4, x, y, ry);
    eg.addColorStop(0, '#FFFFFF'); eg.addColorStop(0.52, '#FFF6BE'); eg.addColorStop(1, '#F7DC6F');
    g.fillStyle = eg; g.lineWidth = 7;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(205, 165, 50, 0.45)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + lx * 7, y + ly * 6, 5.5, 0, Math.PI * 2); g.fill();
    return;
  }

  if (bl > 0.55) {
    g.lineWidth = 8; g.beginPath(); g.moveTo(x - 18 * persp, y + 4); g.quadraticCurveTo(x, y + 10, x + 18 * persp, y + 4); g.stroke();
    return;
  }

  const rx = 25 * persp, ry = 22 * (1 - bl * 0.55);
  const eyeShape = new Path2D();
  eyeShape.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#FFFFFF'; g.fill(eyeShape);

  const lidLevel = (m === 'deadpan' || m === 'smug' || m === 'angry' || m === 'sly' || m === 'tired' || m === 'proud' || m === 'neutral') ? 1 : 0.35;
  const lidY = y - ry * 0.15 + (m === 'tired' ? 5 : 0);
  const slant = (m === 'deadpan' || m === 'smug' || m === 'angry' || m === 'sly') ? side * -9 : 0;

  g.save();
  g.clip(eyeShape);
  g.fillStyle = INK;
  g.beginPath(); g.ellipse(x + lx * 8, y + 6 + ly * 5, 8.5 * persp, 9.5, 0, 0, Math.PI * 2); g.fill();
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

function drawRefFace(g, L, S, hx, hy, turn = 0) {
  const m = S.mood;
  const baseTight = L.extra.includes('glasses') ? 38 : 44;
  const tight = baseTight * (1 - Math.abs(turn) * 0.12);
  const ey = hy + 4;

  const browMap = {
    neutral: [4, -4], deadpan: [2, 14], smug: [2, 14], happy: [10, -4], laugh: [14, -8],
    shock: [22, -4], panic: [24, -14], worried: [12, -16], angry: [-4, 24],
    rage: [-6, 28], sad: [10, -18], cry: [14, -14], sly: [2, 16], proud: [8, 2], ko: [10, -12],
  };
  const brow = browMap[m] || [4, 0];
  [-1, 1].forEach((s) => {
    let lift = brow[0] + (s < 0 ? (S.browL || 0) : (S.browR || 0));
    let tilt = brow[1] * s;
    if ((m === 'smug' || m === 'sly') && s > 0) { lift += 8; tilt = -6; }
    const by2 = ey - 40 - lift;
    const pts = sampleQuad(
      [hx + s * (tight - 22), by2 + tilt * 0.45],
      [hx + s * tight, by2 - 6],
      [hx + s * (tight + 24), by2 - tilt * 0.45]
    );
    strokeVariableOpen(g, pts, (t) => 12.5 - t * 4.5);
  });

  drawRefEye(g, hx - tight, ey, S, -1, L, turn);
  drawRefEye(g, hx + tight, ey, S, 1, L, turn);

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
    const mw = (S.mouthShape === 'o' ? 50 : 68), mh = 42 + t * 14;
    g.fillStyle = '#FFFFFF';
    g.beginPath(); g.roundRect(hx - mw / 2, my - 12, mw, mh, 16); g.fill(); g.stroke();
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(hx - mw / 2 + 4, my - 12 + mh / 2); g.lineTo(hx + mw / 2 - 4, my - 12 + mh / 2);
    [-14, 14].forEach((dx) => { g.moveTo(hx + dx, my - 10); g.lineTo(hx + dx, my - 14 + mh); });
    g.stroke();
  } else if (m === 'laugh' || m === 'cry' || m === 'smug' || t > 0.08) {
    const isO = S.mouthShape === 'o' && t > 0.2;
    const isWide = S.mouthShape === 'wide';
    const mw = m === 'laugh' || m === 'cry' ? 42 : isO ? 26 : isWide ? 48 : 40;
    const mh = m === 'cry' ? 44 : m === 'laugh' ? 36 : isO ? (24 + t * 22) : (18 + t * 24);
    const mouth = new Path2D();
    if (m === 'cry') {
      mouth.moveTo(hx - mw, my + 24); mouth.quadraticCurveTo(hx, my - 22, hx + mw, my + 24); mouth.quadraticCurveTo(hx, my + 38, hx - mw, my + 24);
    } else if (isO) {
      mouth.ellipse(hx, my + mh * 0.25, mw * 0.85, mh * 0.55, 0, 0, Math.PI * 2);
    } else {
      mouth.moveTo(hx - mw, my - 8); mouth.quadraticCurveTo(hx, my - 12, hx + mw, my - 8);
      mouth.bezierCurveTo(hx + mw + 4, my + mh, hx - mw - 4, my + mh, hx - mw, my - 8);
      mouth.closePath();
    }
    g.fillStyle = '#4B1C2E'; g.fill(mouth);
    g.save(); g.clip(mouth);
    g.fillStyle = '#E67A8B'; g.beginPath(); g.ellipse(hx, my + mh * 0.72, mw * 0.65, mh * 0.48, 0, 0, Math.PI * 2); g.fill();
    if (!isO) {
      g.fillStyle = '#FFFFFF'; g.fillRect(hx - mw, my - 16, mw * 2, 16);
      g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(hx - mw, my); g.lineTo(hx + mw, my); g.stroke();
    }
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
    const mShift = t * 4;
    g.fillStyle = L.mustacheCol || '#342B38'; g.strokeStyle = INK; g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(hx, my - 18 - mShift);
    g.bezierCurveTo(hx - 22, my - 34 - mShift, hx - 62, my - 20 - mShift, hx - 64, my + 2 - mShift * 0.5);
    g.bezierCurveTo(hx - 42, my - 6 - mShift, hx - 18, my - 4 - mShift, hx, my - 10 - mShift);
    g.bezierCurveTo(hx + 18, my - 4 - mShift, hx + 42, my - 6 - mShift, hx + 64, my + 2 - mShift * 0.5);
    g.bezierCurveTo(hx + 62, my - 20 - mShift, hx + 22, my - 34 - mShift, hx, my - 18 - mShift);
    g.fill(); g.stroke();
  }
  if (L.extra.includes('straw')) {
    g.strokeStyle = INK; g.fillStyle = '#F2CE6B'; g.lineWidth = 4;
    g.save(); g.translate(hx - 18, my + 2); g.rotate(0.22 + t * 0.28);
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

function drawRefHat(g, L, hx, hy, rxTop, ryTop, turn = 0) {
  const c = L.hatCol || '#2E4F8E', top = hy - ryTop;
  g.strokeStyle = INK; g.lineWidth = 10.5;
  const gradHat = (col, x0, x1) => {
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, tintOf(col, 0.32)); gr.addColorStop(0.55, col); gr.addColorStop(1, shadeOf(col, 0.72));
    return gr;
  };
  if (L.hat === 'tophat') {
    g.fillStyle = gradHat(c, hx - rxTop, hx + rxTop);
    g.beginPath(); g.ellipse(hx + turn * 6, top + 24, rxTop * 1.24, 22, turn * 0.04, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(hx - rxTop * 0.65, top - 122, rxTop * 1.3, 145, 8); g.fill(); g.stroke();
    g.fillStyle = L.band || '#D9A73E';
    g.fillRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24); g.strokeRect(hx - rxTop * 0.65, top - 6, rxTop * 1.3, 24);
    g.fillStyle = '#F7D259';
    g.fillRect(hx - 16 + turn * 20, top - 10, 32, 32); g.strokeRect(hx - 16 + turn * 20, top - 10, 32, 32);
  } else if (L.hat === 'cowboy') {
    g.fillStyle = gradHat(c, hx - rxTop * 1.3, hx + rxTop * 1.3);
    g.beginPath(); g.ellipse(hx + turn * 10, top + 34, rxTop * 1.48, 20, -0.02 + turn * 0.04, 0, Math.PI * 2); g.fill(); g.stroke();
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
      g.fillStyle = gc; g.lineWidth = 4; g.beginPath(); g.arc(hx + gx + turn * 18, gy, 11, 0, Math.PI * 2); g.fill(); g.stroke();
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
    // 1024x1024 square canvas (x=256 mapped to 512) gives ±512px horizontal clearance so wide lean/flip/fallen NEVER crops!
    this.canvas.width = 1024 * res; this.canvas.height = 1024 * res;
    this.g = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const H = height / 0.96, Wd = H;
    const geo = new THREE.PlaneGeometry(Wd, H);
    geo.translate(0, H / 2 - H * (24 / 1024), 0);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    const shC = document.createElement('canvas'); shC.width = shC.height = 64; const sg = shC.getContext('2d');
    const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(20,16,28,0.65)'); gr.addColorStop(1, 'rgba(20,16,28,0)');
    sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(Wd * 0.45, Wd * 0.18), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shC), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.012;
    this.group = new THREE.Group();
    this.pivot = new THREE.Group();
    this.pivot.add(this.mesh);
    this.group.add(this.pivot, this.blob);
    this.set({});
  }
  tint(col) { this.mat.color.set(col); return this; }
  set(st = {}) {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.scale(this.res, this.res);
    g.translate(256, 0);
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
