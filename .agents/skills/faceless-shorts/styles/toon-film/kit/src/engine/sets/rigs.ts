// Light rigs (toon-sets skill): one SetLook per kind of light the references use, and SetStage, which owns the
// lights, fog, painted sky and image-based light and applies a SetLook (or a blend of two) each frame.
//
// SetLook has every field of the films' Look (films/starter/looks.ts), so a rig drops into a film's shot list as its
// `look` unchanged; the extras (paint, height fog, practical strength, far tint) are read by SetStage or by a film
// that adopts them. Grades are set against reference/targets.json: blacks near 0.02 (lift 0.015-0.04, not the
// 0.07-0.11 our past looks used), contrast range 0.7-0.95, saturation 0.3-0.6.
import * as THREE from 'three';
import { Grade } from '../core';
import { PaintedSky, PAINT_FAIR, SkyPaint } from './skies';

export type EnvKind = 'day' | 'night' | 'warm';
export interface SkyLook { top: string; horizon: string; bottom: string; clouds: number; cloudCol: string; stars: number; moon: number; bands: number }
export interface SetLook {
  hemiSky: string; hemiGround: string; hemi: number;
  envKind: EnvKind; env: number;
  key: number; keyColor: string; keyDir: THREE.Vector3;
  fog: string; fogDensity: number; clear: string;
  tint: [number, number, number];
  ink: number; bloom: number; bloomThreshold: number;
  grade: Partial<Grade>;
  shadow: [number, number, number];
  sky: SkyLook;
  lamp: number;
  // ---- toon-sets extras
  /** the painted sky's clouds, sun, haze, nebula */
  paint: SkyPaint;
  /** height fog: fog is this many times thicker at the ground than `hfogTop` metres up (1 = plain fog) */
  hfog: number; hfogTop: number;
  /** the far layer's tint: silhouette colour and how deep in the haze it sits (0 crisp .. 1 gone) */
  far: { sil: string; k: number; windows: number };
}

const D = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize();

/** City by day (ref 17, 18): a high, warm, hard sun; saturated blue sky with fair-weather clouds; crisp shadows;
 *  little haze. */
export const HARD_DAY: SetLook = {
  hemiSky: '#bcd8f2', hemiGround: '#8a7a66', hemi: 0.9, envKind: 'day', env: 0.8,
  key: 3.4, keyColor: '#fff0d8', keyDir: D(0.55, 0.75, 0.38),
  fog: '#bcd6ec', fogDensity: 0.0085, clear: '#8ec0ea', tint: [1, 1, 1],
  ink: 0.45, bloom: 0.12, bloomThreshold: 1.25,
  grade: { exposure: 1.0, lift: 0.015, gain: 1.0, sat: 1.12, contrast: 1.08, gamma: 0.95, sharpen: 0.5 },
  shadow: [0, -4, 18],
  sky: { top: '#2f6fd0', horizon: '#a8d0ee', bottom: '#bcd6ec', clouds: 1, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
  paint: { ...PAINT_FAIR, cover: 0.42, swirl: 0.55, sunDir: D(0.55, 0.75, 0.38), haze: '#dbe9f5', hazeK: 0.45 },
  hfog: 1.5, hfogTop: 30,
  far: { sil: '#7d8aa6', k: 0.55, windows: 0 },
};

/** Low golden sun through haze (refs 9, 10, 11): warm key from behind and to the side, cream horizon, lavender cloud
 *  bellies, thick ground haze that swallows the far town. */
export const GOLDEN_HAZE: SetLook = {
  hemiSky: '#d8c8d8', hemiGround: '#6a4a36', hemi: 0.75, envKind: 'day', env: 0.7,
  key: 3.0, keyColor: '#ffd29a', keyDir: D(-0.6, 0.3, -0.75),
  fog: '#e8d2b8', fogDensity: 0.0075, clear: '#efdcc6', tint: [1.04, 0.97, 0.9],
  ink: 0.5, bloom: 0.22, bloomThreshold: 1.1,
  grade: { exposure: 1.0, lift: 0.02, gain: 1.0, sat: 1.15, contrast: 1.12, warm: 0.012, gamma: 0.97, sharpen: 0.75 },
  shadow: [0, -4, 20],
  sky: { top: '#8a9ccc', horizon: '#f4e2c8', bottom: '#e8d2b8', clouds: 1, cloudCol: '#fff0e0', stars: 0, moon: 0, bands: 0 },
  lamp: 0,
  paint: { ...PAINT_FAIR, cover: 0.68, lit: '#fff4e2', body: '#c09cb4', shade: '#56467e', swirl: 0.9, sunDir: D(-0.6, 0.3, -0.75), sunCol: '#ffe2b0', sun: 0.45, haze: '#e8c8a8', hazeK: 0.45 },
  hfog: 2.2, hfogTop: 10,
  far: { sil: '#8a7a80', k: 0.6, windows: 0 },
};

/** A painted blue day (refs 8, 12, 15, 16): a saturated sky full of big swirled clouds, a mid-high sun, warm bounce
 *  in the trench, cool sky fill. */
export const PAINTED_DAY: SetLook = {
  ...HARD_DAY,
  hemiSky: '#a8c4ec', hemiGround: '#a08060', hemi: 0.95, key: 3.0, keyColor: '#fff2dc', keyDir: D(0.45, 0.62, -0.5),
  fog: '#c4d4ea', fogDensity: 0.005, clear: '#7aa6e0',
  grade: { exposure: 1.0, lift: 0.02, gain: 1.0, sat: 1.1, contrast: 1.08, gamma: 0.96, sharpen: 0.75 },
  sky: { top: '#2a5cc8', horizon: '#b8d0ee', bottom: '#c4d4ea', clouds: 1, cloudCol: '#ffffff', stars: 0, moon: 0, bands: 0 },
  paint: { ...PAINT_FAIR, cover: 0.6, lit: '#ffffff', body: '#e2e8f6', shade: '#7f8cc8', swirl: 1.0, scale: 1.3, sunDir: D(0.45, 0.62, -0.5), haze: '#d4e0f0', hazeK: 0.55 },
  hfog: 2, hfogTop: 15,
  far: { sil: '#7a84a8', k: 0.5, windows: 0 },
};

/** Overcast blue dusk with a lantern (refs 13, 14): a cool low key, smeared cloud deck, warm practicals that pool,
 *  wet ground that shines. Practicals (lamp 1) do the warm work. */
export const STORM_DUSK: SetLook = {
  hemiSky: '#6a7aa8', hemiGround: '#2a2630', hemi: 0.9, envKind: 'night', env: 0.9,
  key: 1.6, keyColor: '#b8c6f0', keyDir: D(-0.4, 0.35, -0.85),
  fog: '#5a6688', fogDensity: 0.016, clear: '#4a5678', tint: [0.86, 0.9, 1.04],
  ink: 0.7, bloom: 0.35, bloomThreshold: 1.0,
  grade: { exposure: 1.45, lift: 0.02, gain: 1.0, sat: 1.05, contrast: 1.08, gamma: 0.9, liftTint: [0.9, 0.85, 1.15], sharpen: 0.45 },
  shadow: [0, -2, 14],
  sky: { top: '#2a3458', horizon: '#7a86aa', bottom: '#5a6688', clouds: 1, cloudCol: '#8a94b8', stars: 0, moon: 0, bands: 0 },
  lamp: 1,
  paint: { ...PAINT_FAIR, cover: 0.85, lit: '#aab4d4', body: '#6a7498', shade: '#3a405e', swirl: 0.7, scale: 1.6, sunDir: D(-0.4, 0.2, -0.85), sunCol: '#c8d0f0', sun: 0.3, haze: '#6a7494', hazeK: 0.7 },
  hfog: 2.5, hfogTop: 10,
  far: { sil: '#3a4060', k: 0.55, windows: 0.4 },
};

/** A dark tech interior lit by one overhead practical (ref 1): near-black shade, a warm pool on the back wall, glossy
 *  floor highlights. The key is the practical's direction (straight down, a touch forward). */
export const INT_PRACTICAL: SetLook = {
  hemiSky: '#6a6c7a', hemiGround: '#1a1a20', hemi: 0.75, envKind: 'warm', env: 0.6,
  key: 1.4, keyColor: '#ffe2c0', keyDir: D(0.15, 1, 0.35),
  fog: '#0e0e12', fogDensity: 0.01, clear: '#0e0e12', tint: [1, 0.97, 0.93],
  ink: 0.8, bloom: 0.3, bloomThreshold: 1.05,
  grade: { exposure: 1.3, lift: 0.01, gain: 1.0, sat: 1.0, contrast: 1.1, gamma: 0.92, sharpen: 0.5 },
  shadow: [0, 0, 6],
  sky: { top: '#000000', horizon: '#000000', bottom: '#000000', clouds: 0, cloudCol: '#000000', stars: 0, moon: 0, bands: 0 },
  lamp: 1,
  paint: { ...PAINT_FAIR, cover: 0, sun: 0, hazeK: 0 },
  hfog: 1, hfogTop: 3,
  far: { sil: '#000000', k: 0, windows: 0 },
};

/** A bright, clean interior (ref 5): high soft fill from panels, short contact shadows, pale walls, coloured props. */
export const INT_BRIGHT: SetLook = {
  ...INT_PRACTICAL,
  hemiSky: '#e8eef6', hemiGround: '#8a8a90', hemi: 1.05, envKind: 'day', env: 0.65,
  key: 1.8, keyColor: '#fff6ea', keyDir: D(0.2, 1, 0.45),
  fog: '#d0d6de', fogDensity: 0.006, clear: '#d0d6de', tint: [1, 1, 1],
  ink: 0.6, bloom: 0.15, bloomThreshold: 1.2,
  grade: { exposure: 1.0, lift: 0.02, gain: 1.0, sat: 1.05, contrast: 1.12, gamma: 1.02, sharpen: 0.5 },
};

/** A control room lit by its screens (ref 6): blue fill, near-black above, screens and floor rings bloom. */
export const SCREEN_ROOM: SetLook = {
  ...INT_PRACTICAL,
  hemiSky: '#3a5ac8', hemiGround: '#141a3a', hemi: 0.8, envKind: 'night', env: 0.7,
  key: 1.0, keyColor: '#a8c0ff', keyDir: D(-0.2, 0.9, 0.5),
  fog: '#141c40', fogDensity: 0.012, clear: '#101634', tint: [0.88, 0.94, 1.08],
  ink: 0.75, bloom: 0.45, bloomThreshold: 0.95,
  grade: { exposure: 1.1, lift: 0.02, gain: 1.0, sat: 1.1, contrast: 1.08, liftTint: [0.8, 0.9, 1.25], sharpen: 0.5 },
};

/** Space (refs 2, 4, 7): one hard white sun, almost no fill (a faint earthshine from below), black-navy sky with a
 *  nebula and three star sizes. No fog. */
export const SPACE: SetLook = {
  hemiSky: '#1a1c3a', hemiGround: '#2a5aa0', hemi: 0.25, envKind: 'night', env: 0.35,
  key: 2.6, keyColor: '#ffffff', keyDir: D(0.8, 0.35, 0.45),
  fog: '#05041a', fogDensity: 0, clear: '#05041a', tint: [1, 1, 1.02],
  ink: 0.6, bloom: 0.35, bloomThreshold: 1.0,
  grade: { exposure: 0.95, lift: 0.0, gain: 1.0, sat: 1.15, contrast: 1.05, sharpen: 0.4 },
  shadow: [0, 0, 30],
  sky: { top: '#030218', horizon: '#0a0826', bottom: '#040216', clouds: 0, cloudCol: '#000000', stars: 1, moon: 0, bands: 0 },
  lamp: 1,
  paint: { ...PAINT_FAIR, cover: 0, sun: 1.4, sunCol: '#fff6e8', sunDir: D(0.8, 0.35, 0.45), hazeK: 0, nebula: 0.9, nebA: '#5a2a8a', nebB: '#1a3a7a', starDensity: 1.4 },
  hfog: 1, hfogTop: 1,
  far: { sil: '#000000', k: 0, windows: 0 },
};

export const RIGS = { HARD_DAY, GOLDEN_HAZE, PAINTED_DAY, STORM_DUSK, INT_PRACTICAL, INT_BRIGHT, SCREEN_ROOM, SPACE };

// ---------------------------------------------------------------------------------------- height fog
let HFOG_ON = false;
/** Height fog: fog `look.hfog` times thicker at y 0 than at `look.hfogTop` metres and up (the references' low haze
 *  over a battlefield, a street's far end). installHeightFog() patches three's FogExp2 chunk once; adoptHeightFog(root)
 *  hands every material under root the two shared uniforms below (call it after the world and the cast are built).
 *  A material it never saw keeps plain fog (an unset uniform reads 0 = off). */
export const HFOG = { k: { value: 1 }, top: { value: 10 } };
export function installHeightFog() {
  if (HFOG_ON) return;
  HFOG_ON = true;
  const S = THREE.ShaderChunk as unknown as Record<string, string>;
  S.fog_pars_vertex = S.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying float vFogY;');
  S.fog_vertex = S.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogY = (inverse(viewMatrix) * mvPosition).y;');
  S.fog_pars_fragment = S.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying float vFogY; uniform float uHfogK; uniform float uHfogTop;');
  S.fog_fragment = S.fog_fragment.replace(
    'float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );',
    'float hd = uHfogK > 0.0 ? fogDensity * mix(uHfogK, 1.0, smoothstep(0.0, max(uHfogTop, 0.01), vFogY)) : fogDensity; float fogFactor = 1.0 - exp( - hd * hd * vFogDepth * vFogDepth );',
  );
}
export function adoptHeightFog(root: THREE.Object3D) {
  root.traverse((o) => {
    const ms = (o as THREE.Mesh).material;
    if (!ms) return;
    for (const m of Array.isArray(ms) ? ms : [ms]) {
      if (m.userData.hfog || !(m as THREE.MeshStandardMaterial).fog) continue;
      m.userData.hfog = true;
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = (sh, r) => {
        prev.call(m, sh, r);
        sh.uniforms.uHfogK = HFOG.k;
        sh.uniforms.uHfogTop = HFOG.top;
      };
      m.needsUpdate = true;
    }
  });
}

// ---------------------------------------------------------------------------------------- the stage
const SUN = D(0.5, 0.78, 0.42);
/** Image-based light for the three env kinds (a blurred gradient dome with a sun or lamp glow). */
export function setEnvMaps(renderer: THREE.WebGLRenderer): Record<EnvKind, THREE.Texture> {
  const env = (top: string, horizon: string, ground: string, glows: [THREE.Vector3, string, number, number][]) => {
    const s = new THREE.Scene();
    const dome = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color(top) }, uHor: { value: new THREE.Color(horizon) }, uGround: { value: new THREE.Color(ground) } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uTop, uHor, uGround; varying vec3 vDir;
        void main(){ float y = normalize(vDir).y; vec3 c = y > 0.0 ? mix(uHor, uTop, pow(y, 0.55)) : mix(uHor, uGround, smoothstep(0.0, 0.12, -y)); gl_FragColor = vec4(c, 1.0); }`,
    });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), dome));
    for (const [dir, color, size, i] of glows) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(i) }));
      m.position.copy(dir).setLength(40);
      s.add(m);
    }
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.02).texture;
    pm.dispose();
    return tex;
  };
  return {
    day: env('#3a86d8', '#e2f0f8', '#6a6458', [[SUN, '#fff2d8', 4, 3.0]]),
    night: env('#16204a', '#3a4880', '#1a1a2a', [[D(-0.4, 0.4, -0.8), '#dfe6ff', 2.5, 3.0], [D(1, 0.1, 0.4), '#ffc27a', 2.0, 1.4]]),
    warm: env('#2a1c14', '#6a4228', '#140e0a', [[D(0, 1, 0), '#ffb066', 6, 3.0], [D(1, 0.3, 0.3), '#ffc27a', 4, 2.0], [D(-1, 0.3, -0.4), '#ffb066', 4, 2.0]]),
  };
}

/** Lights, fog, painted sky and env for a scene, driven by SetLooks. A film can use it whole (the setlab film does)
 *  or copy apply() into its own setLook. */
export class SetStage {
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  sky = new PaintedSky();
  env: Record<EnvKind, THREE.Texture>;
  constructor(readonly scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    installHeightFog();
    this.env = setEnvMaps(renderer);
    scene.fog = this.fog;
    scene.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    const k = this.key;
    k.castShadow = true;
    k.shadow.mapSize.set(4096, 4096);
    k.shadow.bias = -0.0003;
    k.shadow.normalBias = 0.025;
    k.shadow.camera.near = 1;
    k.shadow.camera.far = 160;
  }
  apply(look: SetLook, camPos: THREE.Vector3, t: number) {
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    this.scene.environment = this.env[look.envKind];
    this.scene.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 70);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) { sc.left = sc.bottom = -half; sc.right = sc.top = half; sc.updateProjectionMatrix(); }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    HFOG.k.value = look.hfog;
    HFOG.top.value = look.hfogTop;
    const u = this.sky.mat.uniforms;
    const s = look.sky;
    u.uTop.value.set(s.top); u.uHorizon.value.set(s.horizon); u.uBottom.value.set(s.bottom); u.uCloudCol.value.set(s.cloudCol);
    u.uClouds.value = s.clouds; u.uStars.value = s.stars; u.uMoon.value = s.moon; u.uTime.value = t;
    this.sky.paint(look.paint);
    this.sky.mesh.position.copy(camPos);
  }
}

/** Blend two SetLooks k of the way (numbers, colours, vectors, nested objects); the rest switches at halfway. */
export function blendLook<T extends object>(a: T, b: T, k: number): T {
  const A = a as Record<string, unknown>, B = b as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key], y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = x + (y - x) * k;
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => (x[i] as number) + (v - (x[i] as number)) * k);
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) o[key] = blendLook(x as object, y as object, k);
  }
  return o as T;
}
