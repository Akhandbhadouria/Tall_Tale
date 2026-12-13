// Ported unchanged (TypeScript types stripped by esbuild) from cartoon-shorts-kit checkers/camera_check.ts (MIT, see vendor/cartoon-shorts-kit/LICENSE).
// It only WARNS: PASS / FAIL with the worst number. Used by tools/csk_check.mjs on the frames dumped by window.__dump.
const CAMERA_DEFAULTS = { maxCuts: 12, jumpMetres: 3, jumpDegrees: 20, stillPx: 0.5, maxStillPct: 8, maxRoll: 18, maxRollStep: 2, maxFov: 112 };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(a[0], a[1], a[2]);
const dir = (t) => {
  const d = sub(t.target, t.pos), l = len(d) || 1;
  return [d[0] / l, d[1] / l, d[2] / l];
};
const ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
const ok = (b) => b ? "PASS" : "FAIL", n1 = (x) => x.toFixed(1);
function screenMotion(a, b, height = 1920) {
  const pxDeg = height / b.fov, turn = ang(dir(a), dir(b)) * pxDeg;
  const d = len(sub(b.target, b.pos)), v = dir(b), p = sub(b.pos, a.pos), fr = p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
  const per = len([p[0] - fr * v[0], p[1] - fr * v[1], p[2] - fr * v[2]]);
  const lateral = per / Math.max(0.3, d) * (180 / Math.PI) * pxDeg * 0.5, zoom = (Math.abs(b.fov - a.fov) / b.fov + Math.abs(fr) / Math.max(0.3, d)) * (height / 4);
  return turn + lateral + zoom;
}
function checkCamera(spec) {
  const L = { ...CAMERA_DEFAULTS, ...spec.limits }, N = spec.frames, H = spec.height ?? 1920, cuts = spec.cuts ?? [], sweeps = spec.sweeps ?? [];
  const T = [];
  for (let F = 0; F <= N; F++) T.push(spec.shot(F));
  const out = [], verdicts = [], line = (s, pass) => {
    out.push(pass === void 0 ? s : `${s} \u2192 ${ok(pass)}`);
    if (pass !== void 0) verdicts.push(pass);
  };
  const nan = T.findIndex((t) => ![...t.pos, ...t.target, t.fov, t.roll ?? 0].every(Number.isFinite));
  line(`NaN: ${nan < 0 ? "none" : `at f${nan}`}`, nan < 0);
  if (nan >= 0) return { lines: out, pass: false };
  const inSweep = (F) => sweeps.some((s) => F > s.f0 && F <= s.f1);
  const jumps = [];
  for (let F = 1; F < N; F++) {
    if (inSweep(F)) continue;
    const a = T[F - 1], b = T[F];
    if (len(sub(b.pos, a.pos)) > L.jumpMetres || ang(dir(a), dir(b)) > L.jumpDegrees) jumps.push(F);
  }
  const same = jumps.length === cuts.length && jumps.every((f) => cuts.includes(f));
  line(`CUTS: ${jumps.length} jumps measured (${jumps.join(" ") || "-"}); declared ${cuts.length} (${cuts.join(" ") || "-"}); limit ${L.maxCuts}`, jumps.length <= L.maxCuts && same);
  const px = [];
  for (let F = 1; F < N; F++) if (!jumps.includes(F)) px.push(screenMotion(T[F - 1], T[F], H));
  const still = px.filter((x) => x < L.stillPx).length, pct = 100 * still / Math.max(1, px.length), sorted = [...px].sort((a, b) => a - b);
  line(`STILL: ${n1(pct)} % of frames < ${L.stillPx} px/f (limit ${L.maxStillPct} %); median ${n1(sorted[sorted.length >> 1] ?? 0)} px/f, p90 ${n1(sorted[Math.floor(sorted.length * 0.9)] ?? 0)}`, pct <= L.maxStillPct);
  let run = 0, worst = 0, where = 0;
  for (let F = 1; F < N; F++) {
    if (jumps.includes(F)) {
      run = 0;
      continue;
    }
    if (screenMotion(T[F - 1], T[F], H) < L.stillPx) {
      run++;
      if (run > worst) {
        worst = run;
        where = F;
      }
    } else run = 0;
  }
  line(`   longest still run: ${worst} f${worst ? ` (ends at f${where})` : ""}`);
  let rMax = 0, dMax = 0, dF = 0;
  for (let F = 0; F < N; F++) {
    const r = T[F].roll ?? 0;
    rMax = Math.max(rMax, Math.abs(r));
    if (F && !jumps.includes(F)) {
      const d = Math.abs(r - (T[F - 1].roll ?? 0));
      if (d > dMax) {
        dMax = d;
        dF = F;
      }
    }
  }
  line(`ROLL: max ${n1(rMax)}\xB0 (\u2264 ${L.maxRoll}) \xB7 fastest change ${dMax.toFixed(2)}\xB0/f at f${dF} (\u2264 ${L.maxRollStep})`, rMax <= L.maxRoll && dMax <= L.maxRollStep);
  const fovMax = Math.max(...T.slice(0, N).map((t) => t.fov)), fovMin = Math.min(...T.slice(0, N).map((t) => t.fov));
  line(`FIELD: ${n1(fovMin)}\xB0-${n1(fovMax)}\xB0 vertical (limit ${L.maxFov})`, fovMax <= L.maxFov + 0.01);
  if (L.wideFov && L.minWidePct !== void 0) {
    const [a, b] = L.wideFov, w = 100 * T.slice(0, N).filter((t) => t.fov >= a && t.fov <= b).length / N;
    line(`WIDE: ${n1(w)} % of frames with a ${a}-${b}\xB0 lens (goal \u2265 ${L.minWidePct} %)`, w >= L.minWidePct);
  }
  if (L.loop) {
    const gap = len(sub(T[N].pos, T[0].pos)) + ang(dir(T[N]), dir(T[0])) / 100;
    line(`LOOP: camera(${N}) vs camera(0) differ by ${gap.toFixed(4)}`, gap < 1e-3);
  }
  const edges = [0, ...jumps, N], pace = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const v = [];
    for (let F = edges[i] + 1; F < edges[i + 1]; F++) v.push(screenMotion(T[F - 1], T[F], H));
    v.sort((a, b) => a - b);
    pace.push(`f${edges[i]}-${edges[i + 1]}: ${n1(v[v.length >> 1] ?? 0)}`);
  }
  line(`PACE (median px/f per shot): ${pace.join(" \xB7 ")}`);
  return { lines: out, pass: verdicts.every(Boolean) };
}
export {
  CAMERA_DEFAULTS,
  checkCamera,
  screenMotion
};
