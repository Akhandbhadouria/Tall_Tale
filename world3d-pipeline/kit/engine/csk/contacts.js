// Ported unchanged (TypeScript types stripped by esbuild) from cartoon-shorts-kit checkers/contacts.ts (MIT, see vendor/cartoon-shorts-kit/LICENSE).
// It only WARNS: PASS / FAIL with the worst number. Used by tools/csk_check.mjs on the frames dumped by window.__dump.
const capsuleAir = (a, b) => a.y1 < b.y0 || b.y1 < a.y0 ? Infinity : Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
const ok = (b) => b ? "PASS" : "FAIL", cm = (m) => `${(m * 100).toFixed(1)} cm`, mm = (m) => `${(m * 1e3).toFixed(1)} mm`;
const span = (s, N) => [s.from ?? 0, Math.min(N - 1, s.to ?? N - 1)];
function checkContacts(spec) {
  const out = [], verdicts = [], N = spec.frames;
  for (const t of spec.touches ?? []) {
    const [a, b] = span(t, N), r = t.radius ?? 0, gapMax = t.maxGap ?? 0.01, biteMax = t.maxBite ?? 3e-3;
    let worstGap = -Infinity, gapF = a, worstBite = 0, biteF = a;
    for (let F = a; F <= b; F++) {
      const d = t.surface(t.point(F)) - r;
      if (d > worstGap) {
        worstGap = d;
        gapF = F;
      }
      if (-d > worstBite) {
        worstBite = -d;
        biteF = F;
      }
    }
    const pass = worstGap <= gapMax && worstBite <= biteMax;
    verdicts.push(pass);
    out.push(`TOUCH ${t.name} (f${a}-${b}): widest gap ${cm(worstGap)} at f${gapF} (\u2264 ${cm(gapMax)}) \xB7 deepest bite ${mm(worstBite)} at f${biteF} (\u2264 ${mm(biteMax)}) \u2192 ${ok(pass)}`);
  }
  for (const p of spec.feet ?? []) {
    const [a, b] = span(p, N), g = p.ground ?? 0, tol = p.tol ?? 5e-3, slideMax = p.maxSlide ?? 2e-3;
    let sink = 0, sinkF = a, slide = 0, slideF = a, planted = 0, prev = null;
    for (let F = a; F <= b; F++) {
      const q = p.foot(F), dy = q[1] - g;
      if (-dy > sink) {
        sink = -dy;
        sinkF = F;
      }
      const on = Math.abs(dy) <= tol;
      if (on) planted++;
      if (on && prev) {
        const s = Math.hypot(q[0] - prev[0], q[2] - prev[2]);
        if (s > slide) {
          slide = s;
          slideF = F;
        }
      }
      prev = on ? q : null;
    }
    const pass = sink <= tol && slide <= slideMax;
    verdicts.push(pass);
    out.push(`PLANTED ${p.name} (f${a}-${b}): on the ground ${planted} f \xB7 fastest slide ${mm(slide)}/f at f${slideF} (\u2264 ${mm(slideMax)}) \xB7 sinks ${mm(sink)} at f${sinkF} (\u2264 ${mm(tol)}) \u2192 ${ok(pass)}`);
  }
  for (const c of spec.clear ?? []) {
    const [a, b] = span(c, N), min = c.minAir ?? 0.03;
    let worst = Infinity, wf = a;
    for (let F = a; F <= b; F++) {
      const d = c.air(F);
      if (d < worst) {
        worst = d;
        wf = F;
      }
    }
    const pass = worst >= min;
    verdicts.push(pass);
    out.push(`CLEAR ${c.name} (f${a}-${b}): least air ${Number.isFinite(worst) ? cm(worst) : "\u221E"} at f${wf} (\u2265 ${cm(min)}) \u2192 ${ok(pass)}`);
  }
  return { lines: out, pass: verdicts.every(Boolean) };
}
export {
  capsuleAir,
  checkContacts
};
