// Procedural, seamless PBR texture sets drawn on canvases at load time (albedo + normal + roughness).
import * as THREE from 'three';
import { tnoise, clamp, hash2 } from './noise.js';

function makeSet(size, fn, { normalStrength = 2.0, repeat = 1 } = {}) {
  const N = size;
  const albedo = new Uint8ClampedArray(N * N * 4), rough = new Uint8ClampedArray(N * N * 4);
  const height = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = fn(x / N, y / N);          // {r,g,b (0..1), h (0..1), ro (0..1)}
    const i = y * N + x;
    albedo[i * 4] = o.r * 255; albedo[i * 4 + 1] = o.g * 255; albedo[i * 4 + 2] = o.b * 255; albedo[i * 4 + 3] = 255;
    const rv = (o.ro ?? 0.85) * 255;
    rough[i * 4] = rv; rough[i * 4 + 1] = rv; rough[i * 4 + 2] = rv; rough[i * 4 + 3] = 255;
    height[i] = o.h ?? 0.5;
  }
  const nrm = new Uint8ClampedArray(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hL = height[y * N + ((x - 1 + N) % N)], hR = height[y * N + ((x + 1) % N)];
    const hD = height[((y - 1 + N) % N) * N + x], hU = height[((y + 1) % N) * N + x];
    let nx = (hL - hR) * normalStrength, ny = (hD - hU) * normalStrength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * N + x) * 4;
    nrm[i] = (nx * 0.5 + 0.5) * 255; nrm[i + 1] = (ny * 0.5 + 0.5) * 255; nrm[i + 2] = (nz * 0.5 + 0.5) * 255; nrm[i + 3] = 255;
  }
  const tex = (arr, srgb) => {
    const t = new THREE.DataTexture(arr, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
  };
  return { map: tex(albedo, true), normalMap: tex(nrm, false), roughnessMap: tex(rough, false) };
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const srgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };  // hex in sRGB-ish perceptual space

export function buildTextures(S = 512) {
  const T = {};
  // speckled grey granite with lichen + moss (reference: ref_2_materials.png)
  T.granite = makeSet(S, (u, v) => {
    const base = tnoise(u, v, 4, 5, 1), grain = tnoise(u, v, 64, 2, 2), sp = hash2(Math.floor(u * S), Math.floor(v * S), 9);
    const crack = Math.abs(tnoise(u, v, 6, 4, 3)); const crackM = clamp(1 - crack / 0.035);
    const moss = clamp((tnoise(u, v, 5, 5, 4) - 0.18) * 3.0), lichen = clamp((tnoise(u, v, 9, 4, 5) - 0.32) * 4);
    let c = mix3(srgb('#8d8a84'), srgb('#b9b6ae'), clamp(0.5 + base * 0.8));
    c = mix3(c, sp > 0.93 ? srgb('#3c3a38') : sp > 0.86 ? srgb('#d8d4ca') : c, 0.55 + grain * 0.2);
    c = mix3(c, srgb('#5e6b3a'), moss * 0.75); c = mix3(c, srgb('#b8a24e'), lichen * 0.55);
    c = mix3(c, srgb('#3a3631'), crackM * 0.8);
    return { r: c[0], g: c[1], b: c[2], h: 0.5 + base * 0.35 + grain * 0.06 - crackM * 0.4 + moss * 0.05, ro: 0.78 + moss * 0.15 - lichen * 0.05 };
  }, { normalStrength: 6 });
  // packed road dirt with ruts, pebbles
  T.dirt = makeSet(S, (u, v) => {
    const n = tnoise(u, v, 8, 5, 11), f = tnoise(u, v, 48, 3, 12), peb = hash2(Math.floor(u * 160), Math.floor(v * 160), 13);
    const pebM = peb > 0.965 ? 1 : 0;
    let c = mix3(srgb('#8a6e4c'), srgb('#c2a47a'), clamp(0.55 + n * 0.9 + f * 0.25));
    c = mix3(c, srgb('#a9a198'), pebM * 0.85);
    return { r: c[0], g: c[1], b: c[2], h: 0.5 + n * 0.25 + f * 0.12 + pebM * 0.35, ro: 0.95 - pebM * 0.2 };
  }, { normalStrength: 5 });
  // grass ground (under instanced blades)
  T.grass = makeSet(S, (u, v) => {
    const n = tnoise(u, v, 6, 5, 21), f = tnoise(u, v, 96, 2, 22), dry = clamp((tnoise(u, v, 3, 4, 23) + 0.1) * 2.2);
    let c = mix3(srgb('#3f6b25'), srgb('#6f9a3a'), clamp(0.5 + n * 0.9 + f * 0.4));
    c = mix3(c, srgb('#a49650'), dry * 0.35);
    return { r: c[0], g: c[1], b: c[2], h: 0.5 + f * 0.3 + n * 0.1, ro: 0.92 };
  }, { normalStrength: 3 });
  // dry rubble stone wall (cottages, well)
  T.stoneWall = makeSet(S, (u, v) => {
    const rows = 7, row = Math.floor(v * rows), off = (row % 2) * 0.5, cols = 5;
    const cu = (u * cols + off + hash2(row, 0, 31) * 0.3), col = Math.floor(cu);
    const fx = cu - col, fy = v * rows - row;
    const edge = Math.min(fx, 1 - fx, fy * 0.8, (1 - fy) * 0.8);
    const mortar = clamp(1 - edge / 0.06);
    const tone = hash2(col, row, 33), n = tnoise(u, v, 16, 4, 34);
    let c = mix3(srgb('#8b8378'), srgb('#c7bcab'), clamp(tone * 0.8 + n * 0.3 + 0.1));
    c = mix3(c, srgb('#5d564c'), mortar * 0.8);
    return { r: c[0], g: c[1], b: c[2], h: (1 - mortar) * (0.6 + n * 0.2), ro: 0.9 };
  }, { normalStrength: 8 });
  // planks / wood grain
  T.wood = makeSet(S, (u, v) => {
    const plank = Math.floor(v * 6), fy = v * 6 - plank;
    const g = Math.sin((u * 40 + tnoise(u, v, 4, 3, 41 + plank) * 6) * Math.PI) * 0.5 + 0.5;
    const seam = clamp(1 - Math.min(fy, 1 - fy) / 0.05);
    const tone = hash2(plank, 1, 42);
    let c = mix3(srgb('#6b4a2e'), srgb('#9c7550'), clamp(g * 0.45 + tone * 0.5));
    c = mix3(c, srgb('#2e1f14'), seam * 0.7);
    return { r: c[0], g: c[1], b: c[2], h: 0.5 + g * 0.12 - seam * 0.4, ro: 0.82 };
  }, { normalStrength: 4 });
  // thatch straw
  T.thatch = makeSet(S, (u, v) => {
    const s = tnoise(u * 0.25, v * 6, 16, 3, 51), n = tnoise(u, v, 6, 4, 52);
    const strand = Math.sin((u * 220 + s * 30) * Math.PI) * 0.5 + 0.5;
    let c = mix3(srgb('#7d6337'), srgb('#c9a865'), clamp(strand * 0.6 + n * 0.5 + 0.2));
    return { r: c[0], g: c[1], b: c[2], h: strand * 0.6 + n * 0.3, ro: 0.97 };
  }, { normalStrength: 5 });
  // tree bark
  T.bark = makeSet(256, (u, v) => {
    const n = tnoise(u * 3, v * 0.5, 8, 4, 61), r = Math.abs(tnoise(u * 3, v * 0.4, 10, 3, 62));
    let c = mix3(srgb('#3b2c20'), srgb('#6d5741'), clamp(0.5 + n));
    return { r: c[0], g: c[1], b: c[2], h: r, ro: 0.95 };
  }, { normalStrength: 6 });
  // rusty iron
  T.rust = makeSet(256, (u, v) => {
    const n = tnoise(u, v, 8, 5, 71), sp = tnoise(u, v, 40, 2, 72);
    const metal = clamp((n + 0.35) * 2.5);
    let c = mix3(srgb('#5a2e17'), srgb('#9a5a2c'), clamp(0.5 + sp));
    c = mix3(c, srgb('#55524e'), 1 - metal);
    return { r: c[0], g: c[1], b: c[2], h: 0.5 + sp * 0.2, ro: 0.55 + metal * 0.35 };
  }, { normalStrength: 3 });
  // cloth weave (shirts / trousers): tinted by material colour
  T.cloth = makeSet(256, (u, v) => {
    const w = (Math.sin(u * 256 * Math.PI) * Math.sin(v * 256 * Math.PI)) * 0.5 + 0.5, n = tnoise(u, v, 8, 3, 81);
    const k = 0.82 + w * 0.12 + n * 0.08;
    return { r: k, g: k, b: k, h: w * 0.5 + n * 0.1, ro: 0.95 };
  }, { normalStrength: 1.5 });
  // skin micro-variation
  T.skin = makeSet(256, (u, v) => {
    const n = tnoise(u, v, 12, 4, 91), p = tnoise(u, v, 64, 2, 92);
    const k = 0.94 + n * 0.06;
    return { r: k, g: k * 0.985, b: k * 0.98, h: 0.5 + p * 0.15, ro: 0.62 + n * 0.08 };
  }, { normalStrength: 0.8 });
  return T;
}

// Triplanar world-space mapping for MeshStandardMaterial (for terrain-free meshes without good UVs).
export function triplanar(mat, scale = 1.0) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.triScale = { value: scale };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTriPos; varying vec3 vTriNrm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTriPos = (modelMatrix * vec4(transformed,1.0)).xyz; vTriNrm = normalize(mat3(modelMatrix) * objectNormal);');
    const tri = (name) => `vec4 tri_${name}(sampler2D t){ vec3 b = pow(abs(vTriNrm), vec3(4.0)); b /= (b.x+b.y+b.z);
      return texture2D(t, vTriPos.zy*triScale)*b.x + texture2D(t, vTriPos.xz*triScale)*b.y + texture2D(t, vTriPos.xy*triScale)*b.z; }`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float triScale; varying vec3 vTriPos; varying vec3 vTriNrm;\n' + tri('s'))
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= tri_s(map);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;\n#ifdef USE_ROUGHNESSMAP\n roughnessFactor *= tri_s(roughnessMap).g;\n#endif');
  };
  mat.customProgramCacheKey = () => 'tri' + scale;
  return mat;
}
