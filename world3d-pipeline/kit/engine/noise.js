// Deterministic noise + RNG (no Math.random anywhere in the film: frames render out of order).
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function hash3(x, y, z, s = 0) { return hash2(x + z * 7919, y - z * 104729, s); }
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function vnoise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = fade(xf), v = fade(yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export function vnoise3(x, y, z, s = 0) {
  const zi = Math.floor(z), zf = fade(z - zi);
  const a = vnoise2(x + zi * 17.13, y - zi * 31.7, s), b = vnoise2(x + (zi + 1) * 17.13, y - (zi + 1) * 31.7, s);
  return a + (b - a) * zf;
}
export function fbm2(x, y, oct = 5, s = 0, lac = 2.0, gain = 0.5) {
  let a = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { a += amp * vnoise2(x * f, y * f, s + i * 13); f *= lac; amp *= gain; }
  return a;
}
export function fbm3(x, y, z, oct = 5, s = 0) {
  let a = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { a += amp * vnoise3(x * f, y * f, z * f, s + i * 7); f *= 2; amp *= 0.5; }
  return a;
}
// tileable 2D noise on a torus (for seamless textures)
export function tnoise(u, v, period, oct = 5, s = 0) {
  let a = 0, amp = 0.5, p = period;
  for (let i = 0; i < oct; i++) {
    const x = u * p, y = v * p;
    const xi = Math.floor(x), yi = Math.floor(y), xf = fade(x - xi), yf = fade(y - yi);
    const w = (k) => ((k % p) + p) % p;
    const h = (ix, iy) => hash2(w(ix), w(iy), s + i * 31);
    const a0 = h(xi, yi), b0 = h(xi + 1, yi), c0 = h(xi, yi + 1), d0 = h(xi + 1, yi + 1);
    a += amp * ((a0 + (b0 - a0) * xf + (c0 - a0) * yf + (a0 - b0 - c0 + d0) * xf * yf) * 2 - 1);
    p *= 2; amp *= 0.5;
  }
  return a;
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeInOut = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
