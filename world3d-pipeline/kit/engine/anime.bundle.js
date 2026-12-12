// vendor/codeframes-anime-scenes/engine/anime/tree/paintTree2.ts
var W = 720;
var H = 1280;
var S = 2;
var SEED = 0;
function rng(seed) {
  let a = seed + SEED * 7919 >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
var mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
var norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
var sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
var hx = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255];
};
var lerpC = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
var css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
var STUDY = { id: "study", cx: 333, cy: 548, rx: 312, ryT: 300, ryB: 272, rz: 230, taper: 0.28, fork: 852, leader: 0.522, limbs: 3, bark: "grey", leaf: "green", bunches: 8, open: true };
var SP = STUDY;
var CX = 333;
var RX = 312;
var RYT = 300;
var RYB = 272;
var RZ = 230;
var F = 852;
var FX = 341;
var TW = 1;
var LS = 1;
var DENS = 1;
var RAMPS = {
  green: ["#22314c", "#1f4053", "#234c5a", "#295851", "#2f6548", "#386f42", "#407a3c", "#4d8a40", "#5e9a49"],
  lime: ["#1f3446", "#20474f", "#275a54", "#30694d", "#3d7a45", "#4f8c42", "#64a046", "#7eb44e", "#9ac85c"],
  deep: ["#1a2638", "#1a3341", "#1d3f46", "#214a44", "#27553f", "#2e603b", "#376b38", "#427a3b", "#518942"],
  teal: ["#1f2b40", "#21394a", "#254a52", "#2b5a58", "#336a5c", "#3d7a5e", "#4a8a62", "#5a9a6a", "#6caa76"],
  olive: ["#2b3040", "#353f40", "#444e3f", "#53603f", "#636e40", "#737c44", "#838a4a", "#959854", "#a9a862"],
  gold: ["#2a3342", "#2f4648", "#3a5a46", "#4c6c40", "#687c3c", "#8a903c", "#aaa242", "#c6b44e", "#dcc45e"],
  autumn: ["#2c2534", "#3c2c32", "#52362e", "#6a422c", "#82502c", "#9a6030", "#b07436", "#c48a42", "#d6a052"],
  rust: ["#2c2432", "#3e2a30", "#56302c", "#6e3a2a", "#86462a", "#9c542c", "#b06432", "#c2783c", "#d28e4a"],
  faded: ["#2e2c36", "#3c3a3a", "#4f4a3e", "#625a44", "#746a4a", "#857a52", "#968a5c", "#a79a68", "#b8aa78"],
  pine: ["#18253a", "#1b313c", "#1f3d40", "#244a42", "#2a5644", "#326246", "#3c6e4a", "#477b4e", "#548856"]
};
var RSTOPS = [0, 0.15, 0.28, 0.4, 0.5, 0.58, 0.66, 0.76, 0.88];
var mkRamp = (n) => RAMPS[n].map((c, i) => [RSTOPS[i], hx(c)]);
var RAMP = mkRamp("green");
var RAMP2 = RAMP;
function leafColour(v, alt = false) {
  const R = alt ? RAMP2 : RAMP;
  let c = R[0][1];
  for (let i = 1; i < R.length; i++) c = lerpC(c, R[i][1], sstep(R[i][0] - 0.025, R[i][0] + 0.025, v));
  return c;
}
var isAlt = (x, y) => !!SP.accent && vnoise3(x / 58 + SEED * 3.1 + 7, y / 52 + 2.3) * 0.75 + vnoise3(x / 23, y / 21 + SEED) * 0.25 < 0.2 + SP.accent[1] * 0.62;
var FARMIX = hx("#47707a");
var MOT_L = "rgba(150,200,110,0.16)";
var MOT_D = "rgba(30,70,50,0.16)";
var rgbaOf = (c) => {
  const [r, g, b] = hx(c);
  return (a) => `rgba(${r},${g},${b},${a})`;
};
var bark = (stops, body, lo, hi, chipLo, crack) => ({
  stops,
  body,
  lo,
  hi,
  chip: [chipLo, hi],
  knot: [lo, body],
  mkL: rgbaOf(stops[0])(0.55),
  mkD: rgbaOf(stops[2])(0.45),
  crack: rgbaOf(crack),
  lip: rgbaOf(stops[0])
});
var BARKS = {
  // the study tree's own colours, exactly
  grey: {
    stops: ["#c4c1ba", "#aaa7a2", "#8a8a92", "#3a4060", "#232840"],
    body: "#1e233a",
    lo: "#3c4360",
    hi: "#b4b1ad",
    chip: ["#7b8098", "#dedad2"],
    knot: ["#4a4e66", "#262b44"],
    mkL: "rgba(236,233,226,0.55)",
    mkD: "rgba(110,108,122,0.45)",
    crack: (a) => `rgba(52,56,82,${a})`,
    lip: (a) => `rgba(228,225,218,${a})`
  },
  brown: bark(["#b89e84", "#9c826a", "#7c6656", "#4a3636", "#2e2228"], "#2a2026", "#4c3a38", "#a88c72", "#7a6252", "#3a2a2a"),
  birch: bark(["#f1f0ea", "#e2e0d9", "#c9c7c1", "#5c5a68", "#363544"], "#2a2a38", "#55556a", "#e4e2da", "#a8a6a2", "#2c2c36"),
  dark: bark(["#a07e68", "#846652", "#684e42", "#3c2c2e", "#261c22"], "#241a20", "#3e2e2e", "#94765e", "#6e5444", "#2a1e20")
};
var BK = BARKS.grey;
function useSpecies(sp) {
  SP = sp;
  RX = sp.rx;
  RYT = sp.ryT;
  RYB = sp.ryB;
  RZ = sp.rz ?? Math.min(240, sp.rx * 0.74);
  F = sp.fork;
  FX = 341 + (sp.lean ?? 0);
  CX = sp.cx ?? 333 + (sp.lean ?? 0);
  C[0] = CX;
  C[1] = sp.cy;
  TW = sp.tw ?? 1;
  LS = sp.ls ?? 1;
  DENS = sp.dens ?? 1;
  RAMP = mkRamp(sp.leaf);
  RAMP2 = sp.accent ? mkRamp(sp.accent[0]) : RAMP;
  const top = RAMP[8][1], dk = RAMP[2][1];
  FARMIX = lerpC(RAMP[3][1], [150, 180, 190], 0.3);
  MOT_L = css(lerpC(top, [255, 255, 200], 0.3), 0.16);
  MOT_D = css(lerpC(dk, RAMP[4][1], 0.4), 0.16);
  BK = BARKS[sp.bark];
}
var trunkOff = (f) => (SP.lean ?? 0) * Math.pow(f, 1.6) + (SP.curve ?? 0) * Math.sin(Math.PI * f) * (1 - 0.4 * f);
var SUN = norm([-0.55, -0.7, 0.55]);
var C = [333, 548, 0];
var lobe = (a) => 1 + (SP.rag ?? 1) * (0.08 * Math.sin(a * 3 + 1.2 + SEED * 1.7) + 0.06 * Math.sin(a * 5 + 0.4 + SEED * 2.3) + 0.05 * Math.sin(a * 7 + 2.1 + SEED * 0.9));
function tierFrac(p) {
  const th = (RYT + RYB) / SP.tiers, ph = (p[1] - (C[1] - RYT) - 0.5 * th * Math.abs(p[0] - C[0]) / RX) / th + 0.45 * (vnoise3(p[0] / 38 + SEED, p[1] / 70) - 0.5) + 0.12 * Math.sin(p[0] * 0.02 + p[1] * 4e-3);
  return ph - Math.floor(ph);
}
function envD(p) {
  const WF = SEED ? 0.8 + 0.38 * h01(SEED, 1.1) : 1, HF = SEED ? 0.85 + 0.3 * h01(2.2, SEED) : 1;
  const dy = (p[1] - C[1]) / (p[1] < C[1] ? RYT * HF : RYB);
  if (SP.shape === "cone") {
    const u = Math.min(1, Math.max(0, (dy + 1) / 2)), wf = 0.05 + 0.95 * Math.pow(u, 0.9);
    const dx2 = (p[0] - C[0]) / (RX * WF * wf), dz2 = p[2] / (RZ * wf);
    return Math.hypot(dx2, dz2, dy > 0 ? dy ** 3 : 0) / lobe(Math.atan2(dy, dx2)) + (dy < -1 ? 1 : 0);
  }
  const dx = (p[0] - C[0]) / (RX * WF * (p[0] > C[0] ? 0.93 : 1.03) * (1 - (SP.taper ?? 0.28) * Math.max(0, -dy) ** 2)), dz = p[2] / RZ;
  return Math.hypot(dx, dy, dz) / lobe(Math.atan2(dy, dx));
}
var LAST_A = [];
var CLUSTER_W = 4;
var PIVOTS = /* @__PURE__ */ new Map();
function grow() {
  const r = rng(2024), items = [];
  const A = [];
  const YM = Math.max(RYT, RYB), nA = Math.round(1500 * DENS * Math.min(1.6, Math.max(0.45, RX * (RYT + RYB) * RZ / (312 * 572 * 230))));
  let tries = 0;
  while (A.length < nA && tries++ < 4e5) {
    const p = [C[0] + (r() * 2 - 1) * RX * (SEED ? 1.22 : 1.09), C[1] + (r() * 2 - 1) * YM * (SEED ? 1.1 : 1.067) - (SEED ? 10 : 0), (r() * 2 - 1) * RZ * 1.04];
    if (envD(p) > 0.98) continue;
    if (SP.tiers && tierFrac(p) > 0.7) continue;
    if (SP.open !== false && p[1] > C[1] + 0.63 * RYB && Math.abs(p[0] - FX - 4) < 55 * TW + (p[1] - C[1] - 0.63 * RYB) * 0.6 && r() < 0.8) continue;
    A.push(p);
  }
  LAST_A = A.map((p) => [p[0], p[1], p[2]]);
  const N = [];
  N.push({ p: [341, 1064, 0], parent: -1, kids: 0, w: 0 });
  if (!SP.stems) for (let y = 1050; y >= F - 2; y -= 14) {
    const f = (1064 - y) / (1064 - F);
    N.push({ p: [341 + (1064 - y) * 4e-3 + trunkOff(f), y, 0], parent: N.length - 1, kids: 0, w: 0 });
  }
  for (let i = 1; i < N.length; i++) N[i - 1].kids++;
  const forkI = N.length - 1;
  const limb = (from, to, kinks) => {
    let prev = from;
    const a = N[from].p, steps = Math.round(Math.hypot(to[0] - a[0], to[1] - a[1]) / 7.5);
    const ids = [];
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, kink = Math.sin(t * Math.PI * kinks) * 6;
      N.push({ p: [a[0] + (to[0] - a[0]) * t + kink, a[1] + (to[1] - a[1]) * t, a[2] + (to[2] - a[2]) * t], parent: prev, kids: 0, w: 0 });
      N[prev].kids++;
      prev = N.length - 1;
      ids.push(prev);
    }
    return ids;
  };
  const J = (i, amt) => SEED ? (h01(SEED * 3.17 + i, 5.3) - 0.5) * 2 * amt : 0;
  const ld = SP.leader ?? 0.522, nl = SP.limbs ?? 3, kx = RX / 312, ky = RYB / 272;
  if (SP.stems) {
    for (let i = 0; i < SP.stems; i++) {
      const u = SP.stems > 1 ? i / (SP.stems - 1) - 0.5 : 0;
      limb(forkI, [C[0] + u * RX * 1.1 + J(i, 20), C[1] + RYB * (0.25 + 0.35 * Math.abs(u)) + J(i + 5, 12), (h01(i, SEED + 1) - 0.5) * 60], 1);
    }
  } else {
    const leader = limb(forkI, [C[0] + 1 + J(1, 14), C[1] + ld * (ld < 0 ? RYT : RYB) + J(2, 20), -6], ld < 0 ? 0.5 : 1);
    if (nl >= 1) limb(forkI, [C[0] + 105 * kx + J(3, 26), C[1] + 164 * ky + J(4, 24), -12], 2);
    if (nl >= 2) limb(leader[Math.round(leader.length * 0.3)], [C[0] - 78 * kx + J(5, 26), C[1] + 164 * ky + J(6, 24), 14], 1.5);
    if (nl >= 3) limb(leader[Math.round(leader.length * 0.75)], [C[0] + 51 * kx, C[1] + 102 * ky, -16], 1);
  }
  const DI = 80, DK = 13, STEP = 7.5;
  const alive = A.map(() => true);
  const best = A.map(() => -1), bestD = A.map(() => 1e9);
  let checked = 0;
  for (let iter = 0; iter < 400; iter++) {
    for (let ai = 0; ai < A.length; ai++) if (alive[ai]) {
      for (let ni = checked; ni < N.length; ni++) {
        const d = Math.hypot(A[ai][0] - N[ni].p[0], A[ai][1] - N[ni].p[1], A[ai][2] - N[ni].p[2]);
        if (d < bestD[ai]) {
          bestD[ai] = d;
          best[ai] = ni;
        }
      }
    }
    checked = N.length;
    const pull = /* @__PURE__ */ new Map();
    for (let ai = 0; ai < A.length; ai++) if (alive[ai] && bestD[ai] < DI) {
      const n = N[best[ai]].p, d = norm([A[ai][0] - n[0], A[ai][1] - n[1], A[ai][2] - n[2]]);
      pull.set(best[ai], add(pull.get(best[ai]) ?? [0, 0, 0], d));
    }
    if (pull.size === 0) break;
    for (const [ni, v] of pull) {
      const d = norm(add(norm(v), [(r() - 0.5) * 0.45, (r() - 0.5) * 0.35 - 0.08, (r() - 0.5) * 0.3]));
      const np = add(N[ni].p, mul(d, STEP));
      N.push({ p: np, parent: ni, kids: 0, w: 0, it: iter });
      N[ni].kids++;
    }
    for (let ai = 0; ai < A.length; ai++) if (alive[ai]) {
      for (let ni = checked; ni < N.length; ni++) if (Math.hypot(A[ai][0] - N[ni].p[0], A[ai][1] - N[ni].p[1], A[ai][2] - N[ni].p[2]) < DK) {
        alive[ai] = false;
        break;
      }
    }
  }
  const wq = N.map(() => 0);
  for (let i = N.length - 1; i >= 0; i--) {
    const n = N[i];
    if (n.kids === 0) wq[i] = Math.max(wq[i], Math.pow(0.55, 2.4));
    n.w = Math.pow(wq[i], 1 / 2.4);
    if (n.parent >= 0) wq[n.parent] += Math.pow(n.w, 2.4);
  }
  const fork = forkI;
  const scale = 18 * TW / Math.max(1, N[fork].w);
  PIVOTS = /* @__PURE__ */ new Map();
  const clusterOf = (i) => {
    let j = i;
    if (N[j].w * scale >= CLUSTER_W) return -1;
    while (N[j].parent > fork && N[N[j].parent].w * scale < CLUSTER_W) j = N[j].parent;
    if (!PIVOTS.has(j)) PIVOTS.set(j, N[Math.max(0, N[j].parent)].p);
    return j;
  };
  for (let i = fork + 1; i < N.length; i++) {
    const n = N[i], pa = N[n.parent];
    const w1 = Math.max(0.4, n.w * scale * (n.kids === 0 ? 0.3 : 1)), w0 = Math.max(0.6, pa.w * scale);
    const cl = clusterOf(i);
    const cap = (y) => (y > F - 72 ? 19 : 15) * Math.max(0.5, TW);
    items.push({ kind: "seg", a: pa.p, b: n.p, w0: Math.min(w0, cap(pa.p[1])), w1: Math.min(w1, cap(n.p[1])), depth: w0 > 5 ? 0 : w0 > 2.5 ? 1 : 3, z: (n.p[2] + pa.p[2]) / 2, cl, it: n.it ?? -1 });
    if (n.w * scale < 2.2 && n.p[1] < (SP.stems ? 1060 : F - 24)) {
      const dx = n.p[0] - pa.p[0], dy = n.p[1] - pa.p[1], ang = Math.atan2(dy, dx);
      const rim = sstep(0.82, 0.98, envD(n.p));
      const cnt = Math.round((n.kids === 0 ? 6 : 4) * (1 + rim * 1.2));
      for (let k = 0; k < cnt; k++) {
        const t = r(), bx = pa.p[0] + dx * t, by = pa.p[1] + dy * t;
        const la = ang + (r() < 0.5 ? 1 : -1) * (0.3 + r() * 1.3), s = (3.4 + r() * 3.2) * (1 - rim * 0.42) * LS, off = s * (0.4 + r() * 1.3);
        const lf = leafAt(bx + Math.cos(la) * off + (r() - 0.5) * 4, by + Math.sin(la) * off + (r() - 0.5) * 4, n.p[2] + (r() - 0.5) * 10, s, la + (r() - 0.5) * 1.2, Math.sin(la) < 0 ? 1 : -1);
        lf.cl = cl < 0 ? clusterOf(n.parent) : cl;
        items.push(lf);
      }
    }
  }
  return items;
  function leafAt(x, y, z, s, ang, upper) {
    const P = [x, y, z], e = envD(P);
    const gN = norm([(x - C[0]) / RX, (y - C[1]) / (RYB * 0.993), z / RZ]);
    const nz = vnoise3(x / 34, y / 30) * 0.65 + vnoise3(x / 13, y / 12) * 0.35;
    const tv = (sstep(0.4, 0.62, nz) - 0.5) * 0.2;
    let v = 0.5 + 0.3 * dot(gN, SUN) + tv * 1.5 - sstep(0, -0.5, z / RZ) * 0.14 + upper * 0.05 + (r() - 0.5) * 0.05;
    v -= (1 - Math.min(1, e)) * 0.34 * sstep(0.15, -0.45, z / RZ);
    v -= sstep(C[1] + 0.34 * RYB, C[1] + 0.93 * RYB, y) * 0.08;
    v -= sstep(0.82, 1.02, e) * 0.16;
    v -= sstep(C[0] + 0.087 * RX, C[0] + 1.02 * RX, x) * 0.08;
    if (SP.tiers) v += 0.4 * (0.32 - tierFrac(P));
    return { kind: "leaf", x, y, z, s, ang, v, lit: v > 0.64 && z > -30 };
  }
}
function vnoise3(x, y) {
  const h = (i, j) => {
    let t = Math.imul(i * 374761393 + j * 668265263, 1274126177);
    t ^= t >>> 15;
    return (t >>> 0) % 1e4 / 1e4;
  };
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return h(xi, yi) * (1 - u) * (1 - v) + h(xi + 1, yi) * u * (1 - v) + h(xi, yi + 1) * (1 - u) * v + h(xi + 1, yi + 1) * u * v;
}
var h01 = (x, y) => {
  const t = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return t - Math.floor(t);
};
function leafPath(g, x, y, s, a) {
  const hv = h01(x, y), hv2 = h01(y, x);
  const nd = SP.needle ? 1 : 0;
  const c = Math.cos(a), sn = Math.sin(a), L = s * (0.85 + hv2 * 0.35) * (1 + 0.5 * nd), Wd = s * (nd ? 0.3 : 0.74);
  const up = hv < 0.25 ? 1.35 : 1, dn = hv < 0.25 ? 0.75 : 1;
  const p = (u, v) => [x + u * c - v * sn, y + u * sn + v * c];
  const [tx, ty] = p(L, 0), [bx, by] = p(-L * 0.8, 0), [ux, uy] = p(-L * 0.1, -Wd * 1.4 * up), [dx, dy] = p(-L * 0.1, Wd * 1.4 * dn);
  g.beginPath();
  g.moveTo(bx, by);
  if (hv >= 0.25 && hv < 0.42) {
    const [m1x, m1y] = p(-L * 0.2, -Wd * 0.75), [nx, ny] = p(L * 0.15, -Wd * 0.18), [m2x, m2y] = p(L * 0.55, -Wd * 0.55);
    g.quadraticCurveTo(m1x, m1y - 0, ...p(-L * 0.05, -Wd * 0.62));
    g.lineTo(nx, ny);
    g.quadraticCurveTo(m2x, m2y, tx, ty);
  } else g.quadraticCurveTo(ux, uy, tx, ty);
  if (hv >= 0.42 && hv < 0.54) {
    const [vx, vy] = p(L * 0.62, Wd * 0.08), [t2x, t2y] = p(L * 0.82, Wd * 0.5);
    g.lineTo(vx, vy);
    g.lineTo(t2x, t2y);
  }
  g.quadraticCurveTo(dx, dy, bx, by);
  g.closePath();
}
function drawSeg(g, s, litBand = false) {
  const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const quad = (w0, w1, o0, o1) => {
    g.beginPath();
    g.moveTo(s.a[0] + nx * (o0 - w0 / 2), s.a[1] + ny * (o0 - w0 / 2));
    g.lineTo(s.b[0] + nx * (o1 - w1 / 2), s.b[1] + ny * (o1 - w1 / 2));
    g.lineTo(s.b[0] + nx * (o1 + w1 / 2), s.b[1] + ny * (o1 + w1 / 2));
    g.lineTo(s.a[0] + nx * (o0 + w0 / 2), s.a[1] + ny * (o0 + w0 / 2));
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(s.a[0] + nx * o0, s.a[1] + ny * o0, w0 / 2, 0, Math.PI * 2);
    g.fill();
  };
  const quadNoCap = (w0, w1, o0, o1) => {
    g.beginPath();
    g.moveTo(s.a[0] + nx * (o0 - w0 / 2), s.a[1] + ny * (o0 - w0 / 2));
    g.lineTo(s.b[0] + nx * (o1 - w1 / 2), s.b[1] + ny * (o1 - w1 / 2));
    g.lineTo(s.b[0] + nx * (o1 + w1 / 2), s.b[1] + ny * (o1 + w1 / 2));
    g.lineTo(s.a[0] + nx * (o0 + w0 / 2), s.a[1] + ny * (o0 + w0 / 2));
    g.closePath();
    g.fill();
  };
  if (!litBand) {
    const wa = s.w0 * (0.88 + 0.24 * h01(s.a[0], s.a[1])), wb = s.w1 * (0.88 + 0.24 * h01(s.b[0], s.b[1]));
    g.fillStyle = BK.body;
    quad(wa, wb, 0, 0);
    g.beginPath();
    g.arc(s.b[0], s.b[1], wb / 2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  const litSide = nx < 0 ? 1 : -1;
  const lowK = sstep(F - 107, F + 18, (s.a[1] + s.b[1]) / 2);
  if (s.w0 > 1.8) {
    const k = 0.16 + 0.5 * lowK, off = litSide * (0.32 - 0.12 * lowK);
    g.strokeStyle = css(lerpC(hx(BK.lo), hx(BK.hi), lowK), 0.9);
    g.lineCap = "round";
    g.lineWidth = (s.w0 + s.w1) / 2 * k;
    g.beginPath();
    g.moveTo(s.a[0] + nx * s.w0 * off, s.a[1] + ny * s.w0 * off);
    g.lineTo(s.b[0] + nx * s.w1 * off, s.b[1] + ny * s.w1 * off);
    g.stroke();
  }
  const ux = dx / L, uy = dy / L, wm = (s.w0 + s.w1) / 2;
  if (wm > 5 && h01(s.a[0] + 3.1, s.a[1]) < 0.16) {
    const t = 0.2 + 0.6 * h01(s.a[1], s.a[0] + 1.7), px = s.a[0] + dx * t, py = s.a[1] + dy * t, sd = nx < 0 ? 1 : -1;
    const ex = px + nx * sd * wm * 0.5, ey = py + ny * sd * wm * 0.5;
    g.strokeStyle = BK.body;
    g.lineWidth = Math.max(0.8, wm * 0.14);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(ex, ey);
    g.lineTo(ex - nx * sd * wm * 0.45 + ux * 1.5, ey - ny * sd * wm * 0.45 + uy * 1.5);
    g.stroke();
    g.strokeStyle = css(lerpC(hx(BK.chip[0]), hx(BK.chip[1]), lowK), 0.75);
    g.lineWidth = Math.max(0.6, wm * 0.08);
    g.beginPath();
    g.moveTo(ex - ux * 1.2, ey - uy * 1.2);
    g.lineTo(ex - nx * sd * wm * 0.3 - ux * 0.6, ey - ny * sd * wm * 0.3 - uy * 0.6);
    g.stroke();
  }
  if (wm > 4.5 && h01(s.a[1] + 0.5, s.a[0] + 7) < 0.16) {
    const side = h01(s.b[0], s.a[1]) < 0.5 ? 1 : -1, ang = Math.atan2(uy, ux) + side * (0.7 + 0.4 * h01(s.b[1], 2));
    const len = 5 + 6 * h01(s.a[0], 9), px = (s.a[0] + s.b[0]) / 2, py = (s.a[1] + s.b[1]) / 2;
    const qx = px + Math.cos(ang) * len, qy = py + Math.sin(ang) * len, w0 = wm * 0.42, w1 = wm * 0.3, cx = -Math.sin(ang), cy = Math.cos(ang);
    g.fillStyle = BK.body;
    g.beginPath();
    g.moveTo(px + cx * w0 / 2, py + cy * w0 / 2);
    g.lineTo(qx + cx * w1 / 2, qy + cy * w1 / 2);
    g.lineTo(qx - cx * w1 / 2, qy - cy * w1 / 2);
    g.lineTo(px - cx * w0 / 2, py - cy * w0 / 2);
    g.closePath();
    g.fill();
    g.fillStyle = css(lerpC(hx(BK.chip[0]), hx(BK.stops[0]), lowK));
    g.beginPath();
    g.ellipse(qx, qy, w1 * 0.32, w1 * 0.55, ang, 0, Math.PI * 2);
    g.fill();
  }
}
function trunkBlend(g) {
  if (SP.stems) return;
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  const t = c.getContext("2d");
  t.scale(S, S);
  trunk(t, true);
  t.setTransform(1, 0, 0, 1, 0, 0);
  t.globalCompositeOperation = "destination-in";
  const k = (1066 - F) / 214;
  const fade = t.createLinearGradient(0, (1066 - 274 * k) * S, 0, (1066 - 220 * k) * S);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  t.fillStyle = fade;
  t.fillRect(0, 0, W * S, H * S);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(c, 0, 0);
  g.restore();
}
function trunk(g, extend = false) {
  if (SP.stems) return;
  const k = (1066 - F) / 214, straight = !(SP.lean || SP.curve), GI = SP.girth;
  if (straight && k === 1 && TW === 1 && !GI) {
    trunkBase(g, extend);
    return;
  }
  const c = document.createElement("canvas");
  c.width = W * S;
  c.height = H * S;
  const t = c.getContext("2d");
  t.scale(S, S);
  t.translate(337, 1066);
  t.scale(GI ? 1 : TW, k);
  t.translate(-337, -1066);
  trunkBase(t, extend);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (straight && !GI) g.drawImage(c, 0, 0);
  else {
    const y0 = Math.max(0, Math.floor((F - 90) * S));
    for (let y = y0; y < 1072 * S; y += 2) {
      const f = Math.min(1, Math.max(0, (1066 - y / S) / (1066 - F)));
      const gw = GI ? 1 + (GI - 1) * Math.pow(1 - f, 0.7) + GI * 0.5 * Math.pow(1 - f, 6) : 1;
      g.drawImage(c, 0, y, W * S, 2, (trunkOff(f) + 337 - 337 * gw) * S, y, W * S * gw, 2);
    }
  }
  g.restore();
}
function trunkBase(g, extend = false) {
  const pts = [[337, 1066], [336, 1046], [336, 1010], [337, 950], [340, 900], [342, 852]];
  if (extend) pts.push([341, 822], [339.6, 792]);
  const wAt = (i) => i === 0 ? 38 : 29 - i * 1.9;
  const left = [], right = [];
  const dent = (y, y0, depth) => depth * Math.max(0, 1 - Math.abs(y - y0) / 7);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(1, Math.round(Math.abs(y1 - y0) / 4));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, w = wAt(i) + (wAt(i + 1) - wAt(i)) * t;
      const wl = (vnoise3(y / 11, 3.7) - 0.5) * 2.2 + dent(y, 968, 2.6), wr = (vnoise3(y / 9, 8.1) - 0.5) * 2.4 + dent(y, 905, 3.2);
      left.push([x - w / 2 + wl, y]);
      right.push([x + w / 2 - wr, y]);
    }
  }
  left.push([pts[pts.length - 1][0] - wAt(pts.length - 1) / 2, pts[pts.length - 1][1]]);
  right.push([pts[pts.length - 1][0] + wAt(pts.length - 1) / 2, pts[pts.length - 1][1]]);
  const tg = g.createLinearGradient(318, 0, 351, 0);
  BK.stops.forEach((c, i) => tg.addColorStop([0, 0.4, 0.66, 0.78, 1][i], c));
  g.beginPath();
  g.moveTo(...left[0]);
  for (const p of left) g.lineTo(...p);
  for (const p of [...right].reverse()) g.lineTo(...p);
  g.closePath();
  g.fillStyle = tg;
  g.fill();
  if (SP.bark === "birch") {
    g.save();
    g.clip();
    const rb = rng(31 + SEED);
    for (let i = 0; i < 46; i++) {
      const y = 800 + rb() * 262, x = 318 + rb() * 34, len = 3 + rb() * 9;
      g.fillStyle = `rgba(40,38,48,${0.45 + rb() * 0.4})`;
      g.beginPath();
      g.ellipse(x, y, len / 2, 0.6 + rb() * 1.1, (rb() - 0.5) * 0.15, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const y = 840 + rb() * 220, x = 318 + rb() * 30;
      g.fillStyle = "rgba(34,32,40,0.75)";
      g.beginPath();
      g.ellipse(x, y, 3 + rb() * 5, 2 + rb() * 3, rb(), 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  const r = rng(9);
  for (let i = 0; i < 16; i++) {
    const y = 870 + r() * 180, x = 329 + r() * 13;
    g.strokeStyle = r() < 0.5 ? BK.mkL : BK.mkD;
    g.lineWidth = 0.8 + r();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2, y + 8 + r() * 22);
    g.stroke();
  }
  g.fillStyle = "rgba(200,160,160,0.12)";
  g.fillRect(330, 990, 6, 60);
  const edgeAt = (y) => {
    let bi = 0;
    for (let i = 0; i < left.length; i++) if (Math.abs(left[i][1] - y) < Math.abs(left[bi][1] - y)) bi = i;
    return [left[bi][0], right[bi][0]];
  };
  for (let i = 0; i < 7; i++) {
    const y = 870 + r() * 175, [lx, rx] = edgeAt(y), len = 2 + r() * 6, x = lx + len / 2 + 2 + r() * Math.max(1, rx - lx - len - 4);
    const tilt = (r() - 0.5) * 3;
    g.strokeStyle = BK.crack(0.3 + r() * 0.3);
    g.lineWidth = 0.7 + r() * 0.8;
    g.beginPath();
    g.moveTo(x - len / 2, y - tilt / 2);
    g.quadraticCurveTo(x, y + 1.2 + r(), x + len / 2, y + tilt / 2);
    g.stroke();
    if (r() < 0.4) {
      g.strokeStyle = BK.lip(0.45);
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(x - len / 2, y - tilt / 2 - 1);
      g.quadraticCurveTo(x, y + 0.2, x + len / 2, y + tilt / 2 - 1.2);
      g.stroke();
    }
  }
  g.fillStyle = BK.crack(0.6);
  g.beginPath();
  g.ellipse(328.2, 968, 1.6, 5.5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = BK.knot[0];
  g.beginPath();
  g.ellipse(332, 1003, 2.6, 4.2, 0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = BK.knot[1];
  g.beginPath();
  g.ellipse(332.4, 1003.6, 1.3, 2.6, 0.1, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = BK.lip(0.8);
  g.lineWidth = 0.9;
  g.beginPath();
  g.ellipse(332, 1003, 3.4, 5, 0.1, Math.PI * 0.95, Math.PI * 1.6);
  g.stroke();
  for (let i = 0; i < 6; i++) {
    const y = 880 + r() * 160, x = edgeAt(y)[0] + 2.5 + r() * 5;
    g.fillStyle = BK.lip(0.7);
    g.beginPath();
    g.ellipse(x, y, 0.8 + r(), 1.6 + r() * 2, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (!extend) {
    g.fillStyle = BK.knot[1];
    g.beginPath();
    g.moveTo(330, 938);
    g.lineTo(322, 926);
    g.lineTo(325.5, 923.5);
    g.lineTo(331, 930);
    g.closePath();
    g.fill();
    g.fillStyle = BK.stops[1];
    g.beginPath();
    g.ellipse(323.6, 924.6, 1.5, 2.4, 0.6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = BK.mkD;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(330, 931);
    g.lineTo(325, 924.5);
    g.stroke();
  }
}
function foreBunches(g, only = -1) {
  const r = rng(515);
  let bi = -1;
  const B = [
    // x, y, radius, leaves, twig angle
    [296, 706, 26, 46, -2.4],
    [394, 730, 24, 40, -0.7],
    [346, 652, 22, 34, -1.6],
    [248, 754, 21, 32, -2.7],
    [450, 688, 22, 34, -0.4],
    [318, 786, 15, 20, -2.2],
    [412, 792, 14, 18, -0.9],
    [212, 668, 18, 26, -2.9]
  ];
  for (const [cx1, cy1, R0, n, ta] of B.slice(0, SP.bunches ?? 8)) {
    bi++;
    const cx0 = C[0] + (cx1 - 333) / 312 * RX, cy0 = C[1] + (cy1 - 548) / 272 * RYB, R = R0 * LS;
    const cx = cx0 + (SEED ? (h01(SEED + cx1, 1.3) - 0.5) * 30 : 0), cy = cy0 + (SEED ? (h01(cy1, SEED + 2.1) - 0.5) * 24 : 0);
    const alt = isAlt(cx0, cy0);
    const tx0 = cx - Math.cos(ta) * R * 1.1, ty0 = cy - Math.sin(ta) * R * 1.1, tx1 = cx + Math.cos(ta) * R * 0.6, ty1 = cy + Math.sin(ta) * R * 0.6;
    const L = [];
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * R, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.8;
      const lx = (x - cx) / R, ly = (y - cy) / R;
      const v = 0.36 - 0.16 * ly - 0.08 * lx + (r() - 0.5) * 0.08 + (ly < -0.35 && lx < 0.3 ? 0.12 : 0);
      L.push([x, y, 4.6 + r() * 3.2, a + (r() - 0.5) * 1.4, v]);
    }
    if (only >= 0 && bi !== only) continue;
    BUNCH = { cx, cy, R, px: tx0, py: ty0 };
    g.strokeStyle = BK.body;
    g.lineWidth = 1.6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(tx0, ty0);
    g.quadraticCurveTo((tx0 + tx1) / 2 + 3, (ty0 + ty1) / 2 + 2, tx1, ty1);
    g.stroke();
    for (const [x, y, s, a, v] of L) {
      g.fillStyle = css(leafColour(Math.min(v - 0.14, 0.3), alt));
      leafPath(g, x + 0.8, y + 1.2, s * 1.45 * LS, a);
      g.fill();
    }
    L.sort((p, q) => p[4] - q[4]);
    for (const [x, y, s, a, v] of L) {
      g.fillStyle = css(leafColour(v, alt));
      leafPath(g, x, y, s * LS, a);
      g.fill();
    }
  }
}
function farLeaves() {
  const rf = rng(4242), out = [];
  const n = Math.round(2600 * DENS * Math.min(1.5, Math.max(0.5, RX * (RYT + RYB) / (312 * 572))));
  const yLow = C[1] + 0.69 * RYB;
  for (let i = 0; i < n; i++) {
    const x = C[0] + (rf() * 2 - 1) * RX * 1.058, y = C[1] + (rf() * 2 - 1) * RYT * 0.967, e = envD([x, y, 0]);
    if (e > 0.9 || y > (SP.stems ? 1058 : F - 22)) continue;
    if (SP.open !== false && y > yLow && Math.abs(x - FX - 1) < 30 * TW + (y - yLow) * 0.9 && rf() < 0.75) continue;
    if (SP.tiers && tierFrac([x, y, 0]) > 0.74) continue;
    const v = 0.24 + 0.12 * rf() + 0.08 * sstep(0.6, 0.2, (y - (C[1] - RYT)) / (RYT + RYB));
    out.push([x, y, (3.5 + rf() * 3) * LS, rf() * 6.28, css(lerpC(leafColour(v), FARMIX, 0.22))]);
  }
  return out;
}
function speckList() {
  const rs = rng(808), out = [];
  for (let i = 0; i < 380 * DENS; i++) {
    const x = C[0] + (rs() * 2 - 1) * RX * 0.962, y = C[1] - RYT * 0.993 + rs() * (RYT * 0.993 + RYB * 0.816), e = envD([x, y, 0]);
    if (e > 0.92 || e < 0.25 || rs() > 0.35 + 0.5 * sstep(0.5, 0.9, e)) continue;
    out.push([x, y, 1.4 + rs() * 2.6, rs() * 3]);
  }
  return out;
}
function mottleList(r, n = 2600) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = C[0] - RX * 1.026 + r() * RX * 2.052, y = C[1] - RYT * 1.093 + r() * (RYT * 1.093 + RYB * 0.993), s = 3 + r() * 7;
    const light = r() < 0.5;
    out.push([x, y, s, r() * 3, light]);
  }
  return out;
}
var lowLimbs = (items) => items.filter((it) => it.kind === "seg" && it.w0 > 4.2 * Math.max(0.6, TW) && Math.max(it.a[1], it.b[1]) > C[1] + 0.34 * RYB && it.z > -25);
function buildTree(seed = 0, sp = STUDY) {
  SEED = seed;
  useSpecies(sp);
  const tree = document.createElement("canvas");
  tree.width = W * S;
  tree.height = H * S;
  const g = tree.getContext("2d");
  g.scale(S, S);
  trunk(g);
  const items = grow();
  items.sort((p, q) => p.z - q.z);
  const r = rng(77);
  for (const [x, y, s, a, col] of farLeaves()) {
    g.fillStyle = col;
    leafPath(g, x, y, s, a);
    g.fill();
  }
  for (const it of items) if (it.kind === "leaf") {
    g.fillStyle = css(leafColour(Math.min(it.v - 0.12, 0.34), isAlt(it.x, it.y)));
    leafPath(g, it.x + 1, it.y + 1.5, it.s * (1.75 - 0.7 * sstep(0.8, 1, envD([it.x, it.y, it.z]))), it.ang);
    g.fill();
  }
  const litC = document.createElement("canvas");
  litC.width = W * S;
  litC.height = H * S;
  const lg = litC.getContext("2d");
  lg.scale(S, S);
  for (const it of items) {
    if (it.kind === "seg") {
      if (it.w0 > 3.2 || it.w0 > 1.4 && it.z < -20) drawSeg(g, it);
      continue;
    }
    const alt = isAlt(it.x, it.y);
    g.fillStyle = css(leafColour(it.v + (r() - 0.5) * 0.03, alt));
    leafPath(g, it.x, it.y, it.s, it.ang);
    g.fill();
    if (it.lit) {
      lg.fillStyle = css(leafColour(it.v + 0.02, alt));
      for (let k = 0; k < 2; k++) {
        leafPath(lg, it.x + (r() - 0.5) * 4, it.y + (r() - 0.5) * 3, it.s * (1 + r() * 0.2), it.ang + (r() - 0.5) * 0.6);
        lg.fill();
      }
    }
  }
  lg.globalCompositeOperation = "source-atop";
  for (const [x, y, s, a, light] of mottleList(r)) {
    lg.fillStyle = light ? MOT_L : MOT_D;
    lg.beginPath();
    lg.ellipse(x, y, s, s * 0.7, a, 0, Math.PI * 2);
    lg.fill();
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.filter = "blur(0.6px)";
  g.drawImage(litC, 0, 0);
  g.restore();
  const tg2 = tree.getContext("2d");
  tg2.save();
  tg2.globalCompositeOperation = "destination-out";
  tg2.fillStyle = "#000";
  for (const [x, y, s, a] of speckList()) {
    leafPath(tg2, x, y, s, a);
    tg2.fill();
  }
  tg2.restore();
  const low = lowLimbs(items);
  for (const it of low) drawSeg(g, it);
  for (const it of low) drawSeg(g, it, true);
  trunkBlend(g);
  foreBunches(g);
  SEED = 0;
  useSpecies(STUDY);
  return tree;
}
var BUNCH = { cx: 0, cy: 0, R: 0, px: 0, py: 0 };

// vendor/codeframes-anime-scenes/engine/anime/tree/species.ts
var SPECIES = {
  // the study tree (tree_1): round dome, grey-lavender bark, summer green
  oak: STUDY,
  // tall oval, fresh yellow-green, brown bark
  linden: { id: "linden", cy: 520, rx: 238, ryT: 345, ryB: 270, taper: 0.16, fork: 870, tw: 0.85, bark: "brown", leaf: "lime", ls: 0.95 },
  // narrow column (poplar / cypress-like), dark green
  poplar: { id: "poplar", cy: 500, rx: 132, ryT: 410, ryB: 340, rz: 120, taper: 0.06, rag: 0.7, fork: 930, tw: 0.7, leader: -0.25, limbs: 1, bark: "grey", leaf: "deep", ls: 0.85, bunches: 3 },
  // wide, low, spreading crown on a short thick trunk
  spread: { id: "spread", cx: 350, cy: 640, rx: 330, ryT: 178, ryB: 150, rz: 200, taper: 0.6, fork: 862, tw: 1.25, bark: "grey", leaf: "green", accent: ["olive", 0.18] },
  // slender white birch, small light leaves, a few yellowing clumps
  birch: { id: "birch", cy: 480, rx: 200, ryT: 340, ryB: 285, taper: 0.22, rag: 1.3, fork: 880, tw: 0.5, bark: "birch", leaf: "lime", accent: ["gold", 0.16], ls: 0.78, bunches: 5 },
  // conifer: pointed, drooping tiers of needle sprays, dark red-brown bark
  pine: { id: "pine", cy: 560, rx: 205, ryT: 460, ryB: 400, rz: 170, shape: "cone", tiers: 8, rag: 0.8, fork: 985, tw: 0.75, leader: -0.95, limbs: 0, bark: "dark", leaf: "pine", needle: true, bunches: 0, open: false },
  // soft cone (young fir / broadleaf cone), no tiers
  fir: { id: "fir", cy: 545, rx: 232, ryT: 440, ryB: 345, rz: 180, shape: "cone", rag: 1.1, fork: 935, tw: 0.75, leader: -0.7, limbs: 1, bark: "brown", leaf: "deep", bunches: 3, open: false },
  // autumn: orange-brown crown, some clumps still olive
  autumn: { id: "autumn", cy: 560, rx: 285, ryT: 280, ryB: 250, fork: 860, bark: "brown", leaf: "autumn", accent: ["olive", 0.28] },
  // faded, drying tree: dusty brown-olive, thinner crown
  faded: { id: "faded", cy: 575, rx: 262, ryT: 262, ryB: 238, rag: 1.25, fork: 868, tw: 0.9, bark: "brown", leaf: "faded", accent: ["olive", 0.35], dens: 0.72, bunches: 5 },
  // green with yellow flowering / sun-bleached clumps
  gold: { id: "gold", cy: 520, rx: 250, ryT: 330, ryB: 265, taper: 0.2, fork: 870, tw: 0.85, bark: "grey", leaf: "green", accent: ["gold", 0.32] },
  // leaning tree with a curved trunk, crown pushed to one side
  lean: { id: "lean", cy: 470, rx: 245, ryT: 215, ryB: 200, taper: 0.35, rag: 1.2, fork: 820, lean: 72, curve: -32, tw: 0.78, bark: "grey", leaf: "green", bunches: 5 },
  // dense blue-green round crown
  teal: { id: "teal", cy: 560, rx: 278, ryT: 285, ryB: 245, fork: 862, bark: "grey", leaf: "teal" },
  // small red-orange maple
  rust: { id: "rust", cy: 600, rx: 245, ryT: 245, ryB: 215, fork: 880, tw: 0.8, bark: "brown", leaf: "rust", accent: ["autumn", 0.4], bunches: 6 },
  // the ancient hero tree: thick gnarled trunk, wide layered crown set a little left of the trunk (an overhanging
  // surface roots are added by the scene)
  hero: { id: "hero", cx: 337, cy: 560, rx: 322, ryT: 300, ryB: 240, rz: 260, taper: 0.4, rag: 1.15, fork: 830, curve: -10, tw: 1.4, girth: 2.7, leader: 0.4, limbs: 4, bark: "brown", leaf: "green", accent: ["olive", 0.22], dens: 1.35, bunches: 13, open: true },
  // shrubs: stems from the ground, no trunk
  shrub: { id: "shrub", cy: 952, rx: 250, ryT: 125, ryB: 108, rz: 150, rag: 1.4, fork: 1066, tw: 0.4, stems: 5, bark: "brown", leaf: "green", accent: ["olive", 0.25], ls: 0.85, bunches: 0, open: false },
  shrubDry: { id: "shrubDry", cy: 975, rx: 190, ryT: 95, ryB: 86, rz: 120, rag: 1.5, fork: 1066, tw: 0.35, stems: 4, bark: "brown", leaf: "olive", accent: ["faded", 0.3], ls: 0.8, bunches: 0, open: false }
};
var SPECIES_IDS = Object.keys(SPECIES);

// vendor/codeframes-anime-scenes/engine/anime/hillside/wind.ts
var W2 = 1920;
var H2 = 1080;
var HOR = Math.round(H2 * 0.64);
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
function noise1(x) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return hash(i) * (1 - u) + hash(i + 1) * u;
}
var GUSTS = [
  [1.6, 0.08, 0.6, 1.2],
  [4.1, 0.75, 0.45, 1.3],
  [5.7, 1.05, 0.4, 1.4],
  [7.5, 1.2, 0.35, 1.5],
  [9.3, 0.95, 0.4, 1.4],
  [10.9, 0.7, 0.5, 1.3],
  [12.8, 0.45, 0.6, 1.4],
  [14.6, 0.55, 0.55, 1.5],
  [16.6, 0.45, 0.6, 1.5],
  [18.8, 0.26, 0.7, 1.6],
  [21, 0.1, 0.8, 1.6]
];
function gust(x, t, lagA, lagD) {
  const tt = t - x / W2 * 0.8;
  let g = 0;
  for (const [t0, a, att, dec] of GUSTS) {
    const u = tt - t0, at = att + lagA, dc = dec + lagD;
    if (u < 0 || u > at + dc * 6) continue;
    g += a * (u < at ? u / at * (u / at) * (3 - 2 * u / at) : Math.exp(-(u - at) / dc));
  }
  return g;
}
var base = (x, t) => 0.22 + 0.04 * Math.sin(t * 0.7 - x * 2e-3);
function wind(x, t) {
  return (base(x, t) + gust(x, t, 0, 0)) * (1 + 0.12 * noise1(t * 2.2 + x * 6e-3));
}
function windLag(x, t, lagA, lagD) {
  return base(x, t) + gust(x, t, lagA, lagD);
}

// vendor/codeframes-anime-scenes/engine/anime/hillside/grass.ts
function rng2(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// vendor/codeframes-anime-scenes/engine/anime/hillside/clouds.ts
var mk = (w, h) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};
function cumulus(g, cx, base2, sx, hz, seed, tall, sun) {
  const r = rng2(seed), P = [];
  const wide = tall < 0.9 ? 1.45 : 1;
  for (let i = 0; i < 22; i++) {
    const u = (r() * 2 - 1) * 0.58;
    P.push([cx + u * 210 * sx * wide, base2 - (16 + r() * 12) * sx, (24 + r() * 20) * sx * (1 - 0.3 * Math.abs(u))]);
  }
  for (let i = 0; i < 13; i++) {
    const u = (r() * 2 - 1) * 0.6;
    P.push([cx + u * 160 * sx * wide, base2 - (45 + r() * 45 * tall) * sx, (28 + r() * 30) * sx * (1 - 0.35 * Math.abs(u))]);
  }
  for (let i = 0; i < (tall < 0.9 ? 0 : 6); i++) {
    const u = (r() * 2 - 1) * 0.42;
    P.push([cx + u * 120 * sx - 18 * sx, base2 - (95 + r() * 60 * tall) * sx * tall, (26 + r() * 26) * sx]);
  }
  const big = P.slice(22);
  for (let i = 0; i < 70; i++) {
    const [x, y, rad] = big[r() * big.length | 0], a = -Math.PI * (0.05 + r() * 0.9);
    P.push([x + Math.cos(a) * rad * 0.92, y + Math.sin(a) * rad * 0.92, rad * (0.16 + r() * 0.22)]);
  }
  const bw = 560 * sx * wide, bh = 340 * sx * tall, q = mk(bw, bh + 20), k = q.getContext("2d");
  const ox = cx - bw / 2, oy = base2 - bh;
  let lx = sun.x - cx, ly = -260;
  const ll = Math.hypot(lx, ly);
  lx /= ll;
  ly /= ll;
  const disc = (c, x, y, rad) => {
    c.moveTo(x - ox + rad, y - oy);
    c.arc(x - ox, y - oy, rad, 0, Math.PI * 2);
  };
  k.fillStyle = "#fff";
  k.beginPath();
  for (const [x, y, rad] of P) disc(k, x, y, rad);
  k.fill();
  k.clearRect(0, bh - 6 * sx, bw, 40 * sx + 6);
  k.globalCompositeOperation = "source-atop";
  const cxl = bw / 2, cyl = bh * 0.55, R = Math.max(bw, bh) * 0.5;
  const vg = k.createLinearGradient(cxl + lx * R * 0.7, cyl + ly * R * 0.7, cxl - lx * R * 0.5, cyl - ly * R * 0.4);
  vg.addColorStop(0, "#fff6e2");
  vg.addColorStop(0.45, "#f8f6f3");
  vg.addColorStop(0.8, "#d7d9e9");
  vg.addColorStop(1, "#adb4d2");
  k.fillStyle = vg;
  k.fillRect(0, 0, bw, bh + 20);
  const wt = k.createLinearGradient(0, 0, 0, bh * 0.55);
  wt.addColorStop(0, "rgba(255,230,186,0.42)");
  wt.addColorStop(1, "rgba(255,230,186,0)");
  k.fillStyle = wt;
  k.fillRect(0, 0, bw, bh + 20);
  const sh = mk(bw, bh + 20), sk = sh.getContext("2d"), lit = mk(bw, bh + 20), lk = lit.getContext("2d");
  for (const [x, y, rad] of [...big].sort((a, b) => b[1] - a[1])) {
    sk.globalCompositeOperation = "source-over";
    sk.fillStyle = "rgba(128,136,180,0.18)";
    sk.beginPath();
    disc(sk, x - lx * rad * 0.25, y - ly * rad * 0.25 + rad * 0.15, rad);
    sk.fill();
    sk.globalCompositeOperation = "destination-out";
    sk.beginPath();
    disc(sk, x, y, rad * 0.98);
    sk.fill();
    lk.globalCompositeOperation = "source-over";
    lk.fillStyle = "rgba(255,247,228,0.55)";
    lk.beginPath();
    disc(lk, x, y, rad);
    lk.fill();
    lk.globalCompositeOperation = "destination-out";
    lk.beginPath();
    disc(lk, x - lx * rad * 0.5, y - ly * rad * 0.5, rad * 1.05);
    lk.fill();
  }
  k.filter = `blur(${(3 * sx).toFixed(1)}px)`;
  k.drawImage(sh, 0, 0);
  k.filter = `blur(${(4 * sx).toFixed(1)}px)`;
  k.drawImage(lit, 0, 0);
  k.filter = "none";
  const bg = k.createLinearGradient(0, bh - 60 * sx, 0, bh);
  bg.addColorStop(0, "rgba(130,138,182,0)");
  bg.addColorStop(1, "rgba(118,126,172,0.55)");
  k.fillStyle = bg;
  k.fillRect(0, 0, bw, bh + 20);
  for (let i = 0; i < 420 * sx; i++) {
    const x = r() * bw, y = r() * bh, side = ((x - cxl) * lx + (y - cyl) * ly) / R;
    k.fillStyle = side > -0.1 ? `rgba(255,249,236,${0.08 + r() * 0.14})` : `rgba(128,138,182,${0.06 + r() * 0.12})`;
    k.beginPath();
    k.ellipse(x, y, (6 + r() * 14) * sx, (2 + r() * 4) * sx, (r() - 0.5) * 0.7, 0, Math.PI * 2);
    k.fill();
  }
  if (hz > 0) {
    k.fillStyle = `rgba(206,226,240,${hz})`;
    k.fillRect(0, 0, bw, bh + 20);
  }
  k.globalCompositeOperation = "source-over";
  const wc = mk(bw, bh + 20), wk = wc.getContext("2d");
  wk.filter = `blur(${(2.6 * sx).toFixed(1)}px)`;
  for (let i = 0; i < (tall < 0.9 ? 4 : 9); i++) {
    const y = bh - (10 + r() * 44) * sx, xc = bw * (0.32 + r() * 0.4), len = (35 + r() * 70) * sx;
    wk.fillStyle = `rgba(${r() < 0.5 ? "246,244,240" : "214,218,236"},${0.1 + r() * 0.12})`;
    wk.beginPath();
    wk.ellipse(xc, y, len, (2 + r() * 3.5) * sx, (r() - 0.5) * 0.06, 0, Math.PI * 2);
    wk.fill();
  }
  k.drawImage(wc, 0, 0);
  const fc = mk(bw, bh + 20), fk = fc.getContext("2d");
  fk.filter = `blur(${(3.2 * sx).toFixed(1)}px)`;
  for (let i = 0; i < (tall < 0.9 ? 8 : 16); i++) {
    const [x, y, rad] = big[r() * big.length | 0], len = rad * (1 + r() * 1.4);
    fk.fillStyle = `rgba(255,246,232,${0.1 + r() * 0.1})`;
    fk.beginPath();
    fk.ellipse(x - ox + len * 0.5, y - oy - rad * (0.55 + r() * 0.3), len, (2 + r() * 3) * sx, -0.08 + r() * 0.06, 0, Math.PI * 2);
    fk.fill();
  }
  k.globalCompositeOperation = "source-over";
  k.drawImage(fc, 0, 0);
  const soft = mk(bw, bh + 20), so = soft.getContext("2d");
  so.filter = `blur(${(2.2 * sx).toFixed(1)}px)`;
  so.drawImage(q, 0, 0);
  k.globalCompositeOperation = "destination-in";
  k.drawImage(soft, 0, 0);
  g.save();
  g.globalAlpha = 0.22;
  g.drawImage(soft, ox, oy);
  g.restore();
  k.globalCompositeOperation = "destination-out";
  const fb = k.createLinearGradient(0, bh - 10 * sx, 0, bh + 2);
  fb.addColorStop(0, "rgba(0,0,0,0)");
  fb.addColorStop(1, "rgba(0,0,0,1)");
  k.fillStyle = fb;
  k.fillRect(0, bh - 10 * sx, bw, 40 * sx);
  g.save();
  g.filter = `blur(${(0.7 + 1.6 * hz).toFixed(1)}px)`;
  g.drawImage(q, ox, oy);
  g.restore();
}

// vendor/codeframes-anime-scenes/engine/anime/hillside/trees.ts
function leafColours(id) {
  const sp = SPECIES[id], main = RAMPS[sp.leaf];
  const out = [main[5], main[6], main[7], main[8], main[7]];
  if (sp.accent) {
    const a = RAMPS[sp.accent[0]];
    out.push(a[6], a[8]);
  }
  return out;
}
export {
  RAMPS,
  SPECIES,
  buildTree,
  cumulus,
  leafColours,
  rng2 as rng,
  wind,
  windLag
};
