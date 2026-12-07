// Painterly skies and space (toon-sets skill). The references never show a bare gradient: day skies carry big
// swirled clouds with sun-lit rims and shaded bellies (refs 8, 12, 15, 16), dusk is an overcast smear (13, 14), space
// has three star sizes, a nebula and a planet with a glowing limb (2, 4, 7).
//
// PaintedSky is a drop-in for engine/sky.ts's Sky: it has every uniform Sky has (a film's setLook keeps working) plus
// its own (set with .paint(p)). Layer 1, colour only, follows the camera: put `sky.mesh.position.copy(cam.pos)` in
// setLook as with Sky. Everything moves with uTime (set it every frame).
import * as THREE from 'three';

export interface SkyPaint {
  /** 0..1: how much of the sky the painted clouds cover (0.35 fair weather, 0.6 broken, 0.85 overcast) */
  cover: number;
  /** cloud colours: lit rim (sun side), body, shaded belly */
  lit: string; body: string; shade: string;
  /** the swirl: 0 soft cumulus, 1 the references' strong brushed swirls */
  swirl: number;
  /** cloud scale: bigger = fewer, larger clouds (1 default) */
  scale: number;
  /** where the sun is (a direction) and its disc/glow colour and strength (0 = no sun in the sky) */
  sunDir: THREE.Vector3; sunCol: string; sun: number;
  /** the horizon haze band: colour and strength (it swallows the far set's silhouettes softly) */
  haze: string; hazeK: number;
  /** space: nebula strength and two colours, plus how dense the three-size starfield is (uses uStars for strength) */
  nebula: number; nebA: string; nebB: string; starDensity: number;
  /** wind: cloud drift speed (sky units a second) */
  wind: number;
}

export const PAINT_FAIR: SkyPaint = {
  cover: 0.5, lit: '#ffffff', body: '#e6ecf6', shade: '#8f9cc4', swirl: 0.8, scale: 1, sunDir: new THREE.Vector3(0.5, 0.6, -0.6).normalize(),
  sunCol: '#fff3dc', sun: 0.8, haze: '#dfe9f2', hazeK: 0.6, nebula: 0, nebA: '#6a2a9a', nebB: '#1a3a8a', starDensity: 0, wind: 0.01,
};

export class PaintedSky {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(p: Partial<SkyPaint> = {}) {
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        // Sky's own (so a film's setLook drives this sky unchanged)
        uTop: { value: new THREE.Color('#2f86d0') }, uHorizon: { value: new THREE.Color('#9ccfe6') }, uBottom: { value: new THREE.Color('#b4d8ea') },
        uClouds: { value: 1 }, uCloudCol: { value: new THREE.Color('#ffffff') }, uStars: { value: 0 }, uMoon: { value: 0 },
        uBands: { value: 0 }, uRanges: { value: 0 }, uBandCol: { value: new THREE.Color() },
        uMoonDir: { value: new THREE.Vector3(-0.45, 0.42, -0.78).normalize() }, uTime: { value: 0 },
        // the painterly extras
        uCover: { value: 0.5 }, uLit: { value: new THREE.Color() }, uBody: { value: new THREE.Color() }, uShade: { value: new THREE.Color() },
        uSwirl: { value: 0.8 }, uScale: { value: 1 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSun: { value: 0 },
        uHaze: { value: new THREE.Color() }, uHazeK: { value: 0.5 }, uNebula: { value: 0 }, uNebA: { value: new THREE.Color() }, uNebB: { value: new THREE.Color() },
        uStarDensity: { value: 0 }, uWind: { value: 0.01 },
      },
      vertexShader: /* glsl */ `varying vec3 vDir;
        void main() { vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop, uHorizon, uBottom, uCloudCol, uBandCol, uMoonDir, uLit, uBody, uShade, uSunDir, uSunCol, uHaze, uNebA, uNebB;
        uniform float uClouds, uStars, uMoon, uBands, uRanges, uTime, uCover, uSwirl, uScale, uSun, uHazeK, uNebula, uStarDensity, uWind;
        varying vec3 vDir;
        float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p) { float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { s += a * vn(p); p = m * p; a *= 0.5; } return s; }
        // the painted cloud field: fbm, domain-warped twice (the swirl), with brushed streaks along the warp
        float field(vec2 uv) {
          vec2 q = vec2(fbm(uv), fbm(uv + vec2(5.2, 1.3)));
          vec2 r = vec2(fbm(uv + 3.0 * q * uSwirl + vec2(1.7, 9.2)), fbm(uv + 3.0 * q * uSwirl + vec2(8.3, 2.8)));
          float n = fbm(uv + 2.6 * r * uSwirl);
          float streak = vn(vec2(dot(uv, normalize(r - 0.5 + 1e-3)) * 9.0, 0.0) + uv * 0.3) - 0.5;
          return n + streak * 0.06 * uSwirl;
        }
        vec3 stars(vec3 d, float scale, float thresh, float size, float seed) {
          vec2 g = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0))) * scale;
          vec2 id = floor(g); vec2 f = fract(g) - 0.5 - (vec2(h21(id + seed), h21(id + seed + 3.7)) - 0.5) * 0.7;
          float r = h21(id + seed * 1.3);
          float tw = 0.7 + 0.3 * sin(uTime * (2.0 + 4.0 * h21(id + 9.1)) + r * 40.0);
          float s = step(thresh, r) * smoothstep(size, 0.0, length(f)) * tw;
          vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), h21(id + 2.2));
          return tint * s;
        }
        void main() {
          vec3 d = normalize(vDir);
          float y = d.y;
          vec3 c = y > 0.0 ? mix(uHorizon, uTop, pow(clamp(y, 0.0, 1.0), 0.45)) : mix(uHorizon, uBottom, clamp(-y * 4.0, 0.0, 1.0));
          // the sun's glow behind everything (sky side only)
          float sd = max(dot(d, normalize(uSunDir)), 0.0);
          c += uSunCol * (pow(sd, 8.0) * 0.25 + pow(sd, 64.0) * 0.5) * uSun;
          // space: a nebula and three sizes of stars (uStars sets the strength, uStarDensity the count)
          if (uNebula > 0.0) {
            vec2 nu = vec2(atan(d.x, d.z) * 1.3, d.y * 2.2);
            float n1 = fbm(nu * 1.6 + 2.0 * vec2(fbm(nu * 2.0), fbm(nu * 2.0 + 4.1)));
            float n2 = fbm(nu * 3.1 + 7.3);
            float band = exp(-pow((d.y - 0.15 * sin(atan(d.x, d.z) * 1.5)) * 2.4, 2.0));
            c += (uNebA * smoothstep(0.45, 0.85, n1) + uNebB * smoothstep(0.5, 0.9, n2) * 0.7) * band * uNebula;
          }
          if (uStars > 0.0) {
            float k = uStarDensity > 0.0 ? uStarDensity : 1.0;
            vec3 st = stars(d, 160.0, 1.0 - 0.10 * k, 0.12, 1.0) * 0.9 + stars(d, 70.0, 1.0 - 0.05 * k, 0.16, 7.0) * 1.5 + stars(d, 26.0, 1.0 - 0.03 * k, 0.09, 13.0) * 3.5;
            c += st * uStars * smoothstep(-0.05, 0.15, y + (uNebula > 0.0 ? 1.0 : 0.0));
          }
          // painted clouds (uClouds scales them, so Sky's day/night switch still fades them)
          if (uClouds > 0.0 && uCover > 0.0 && y > -0.02) {
            vec2 uv = d.xz / (max(y, 0.0) + 0.16) * 1.5 / uScale + vec2(uTime * uWind, uTime * uWind * 0.3);
            float n = field(uv);
            vec2 sun2 = normalize(uSunDir.xz + 1e-4) * 0.06;
            float nl = field(uv + sun2);
            float thr = mix(0.74, 0.3, uCover); // fbm sits ~0.25..0.75: cover 0.5 -> about half the sky
            float body = smoothstep(thr - 0.04, thr + 0.1, n);
            float lit = clamp((n - nl) * 7.0 + 0.5, 0.0, 1.0); // facing the sun: n falls off towards it
            float belly = smoothstep(thr + 0.08, thr + 0.3, n);           // thick cores go darker
            vec3 cc = mix(uBody, uLit, lit);
            cc = mix(cc, uShade, belly * (1.0 - lit) * 0.85);
            cc = mix(cc, uSunCol * 1.05, pow(sd, 10.0) * lit * 0.6 * uSun); // rims near the sun burn
            float k = body * smoothstep(-0.02, 0.18, y) * uClouds;
            c = mix(c, cc * mix(vec3(1.0), uCloudCol, 0.25), k);
          }
          // the moon (Sky's, simplified: a cream disc and a halo)
          if (uMoon > 0.0) {
            float a = dot(d, normalize(uMoonDir));
            float disc = smoothstep(0.99800, 0.99822, a);
            c = mix(c, vec3(1.02, 0.98, 0.86), disc * min(uMoon, 1.0)) + vec3(0.55, 0.6, 0.95) * (pow(max(a, 0.0), 260.0) * 0.32 + pow(max(a, 0.0), 26.0) * 0.14) * uMoon * (1.0 - disc);
          }
          // haze at the horizon: what melts the far skyline (match uHaze to the look's fog)
          c = mix(c, uHaze, uHazeK * exp(-abs(y) * 9.0));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 32), this.mat);
    this.mesh.layers.set(1);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
    this.paint({ ...PAINT_FAIR, ...p });
  }

  /** Set the painterly extras (blend two with blendPaint inside a join). */
  paint(p: SkyPaint) {
    const u = this.mat.uniforms;
    u.uCover.value = p.cover; u.uLit.value.set(p.lit); u.uBody.value.set(p.body); u.uShade.value.set(p.shade);
    u.uSwirl.value = p.swirl; u.uScale.value = p.scale; u.uSunDir.value.copy(p.sunDir).normalize(); u.uSunCol.value.set(p.sunCol); u.uSun.value = p.sun;
    u.uHaze.value.set(p.haze); u.uHazeK.value = p.hazeK; u.uNebula.value = p.nebula; u.uNebA.value.set(p.nebA); u.uNebB.value.set(p.nebB);
    u.uStarDensity.value = p.starDensity; u.uWind.value = p.wind;
  }
}

// ---------------------------------------------------------------------------------------- planets
/** A planet seen from orbit (refs 2, 7): procedural oceans, land (green to tan with latitude), ice caps, a cloud layer
 *  that drifts, a soft terminator, and an atmosphere limb that glows on the sun side. Colour only (layer 1): put it far
 *  out (100-280 m) and scale it; it never takes ink. update(t) turns it and moves the clouds. */
export class Planet {
  readonly group = new THREE.Group();
  readonly mat: THREE.ShaderMaterial;
  readonly atmo: THREE.ShaderMaterial;
  constructor(o: { radius: number; sunDir: THREE.Vector3; ocean?: string; land?: string; desert?: string; atmo?: string; seed?: number }) {
    const sun = o.sunDir.clone().normalize();
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: sun }, uOcean: { value: new THREE.Color(o.ocean ?? '#1a4fa8') }, uLand: { value: new THREE.Color(o.land ?? '#4e7a3a') },
        uDesert: { value: new THREE.Color(o.desert ?? '#c8b27a') }, uT: { value: 0 }, uSeed: { value: o.seed ?? 3 },
      },
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vP; varying vec3 vW;
        void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun, uOcean, uLand, uDesert; uniform float uT, uSeed; varying vec3 vN; varying vec3 vP; varying vec3 vW;
        float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
        float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * vn(p); p = p * 2.03 + 0.7; a *= 0.5; } return s; }
        void main() {
          vec3 p = vP + uSeed;
          float h = fbm(p * 4.2 + 0.7 * vec3(fbm(p * 6.0), fbm(p * 6.0 + 4.0), 0.0));
          float land = smoothstep(0.585, 0.6, h);
          float lat = abs(vP.y);
          vec3 c = mix(uOcean * (0.75 + 0.5 * smoothstep(0.3, 0.52, h)), mix(uLand * (0.8 + 0.4 * fbm(p * 24.0)), uDesert, smoothstep(0.45, 0.75, fbm(p * 9.0)) * (1.0 - lat)), land);
          c = mix(c, vec3(0.95, 0.97, 1.0), smoothstep(0.78, 0.86, lat + 0.05 * fbm(p * 8.0))); // ice
          vec3 cp = vP; float a = uT * 0.02; cp.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * cp.xz;
          vec3 wq = vec3(fbm(cp * 7.0), fbm(cp * 7.0 + 3.3), fbm(cp * 7.0 + 6.1));
          float cl = smoothstep(0.5, 0.72, fbm(cp * 8.0 + uSeed * 2.0 + wq * 1.6)) * 0.9 + smoothstep(0.62, 0.7, fbm(cp * 22.0 + wq)) * 0.2;
          c = mix(c, vec3(1.0), cl * 0.92);
          float l = dot(normalize(vN), uSun);
          float lit = smoothstep(-0.12, 0.25, l);
          vec3 V = normalize(cameraPosition - vW);
          float spec = pow(max(dot(reflect(-uSun, normalize(vN)), V), 0.0), 40.0) * (1.0 - land) * (1.0 - cl) * 0.6;
          vec3 col = c * (0.03 + 0.85 * lit) + spec;
          col += vec3(1.0, 0.55, 0.3) * 0.12 * exp(-pow(l * 6.0, 2.0)); // a warm terminator
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.atmo = new THREE.ShaderMaterial({
      uniforms: { uSun: { value: sun }, uCol: { value: new THREE.Color(o.atmo ?? '#5fa8ff') } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
      vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vW;
        void main(){ vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `uniform vec3 uSun, uCol; varying vec3 vN; varying vec3 vW;
        void main(){ vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          float f = 1.0 - max(dot(N, V), 0.0);
          float rim = pow(f, 5.0) * 1.4 + pow(f, 2.0) * 0.12; // a thin bright limb, a faint veil over the disc
          float lit = smoothstep(-0.3, 0.35, dot(N, uSun));
          gl_FragColor = vec4(uCol * rim * (0.1 + 1.1 * lit), 1.0); }`,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(o.radius, 128, 64), this.mat);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(o.radius * 1.035, 96, 48), this.atmo);
    for (const m of [body, shell]) { m.layers.set(1); m.frustumCulled = false; this.group.add(m); }
  }
  update(t: number) {
    this.mat.uniforms.uT.value = t;
    this.group.children[0].rotation.y = t * 0.004;
  }
}
