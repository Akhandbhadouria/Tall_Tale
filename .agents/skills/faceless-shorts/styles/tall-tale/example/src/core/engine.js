// Renderer + cartoon-film look + 12 Cinematic Camera Rig moves + Action Impact Shader
//   const E = makeEngine(canvas)   ·   E.render(scene, camera, { bloom, focus, aperture, maxblur, grade, flash, chromatic, shake })
//   CAM: pan, pushIn, ots, whipPan, sideTracking, sCurveTracking, lowAngle, pov, pushOut, reverseTracking, twoShot, craneOut
//   shootRig(E, scene, cam, rig, people, look, trauma, t)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const W = 1080, H = 1920;
/** render quality from the URL: ?res=0.6 renders 3D at 60% size (upscaled), ?aa=0 turns MSAA off, ?shadow=1024 */
const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
export const RES = +(Q.get('res') || 1), AA = +(Q.get('aa') ?? 4), SHADOW = +(Q.get('shadow') || 2048);

const GRADE = {
  uniforms: {
    tDiffuse: { value: null },
    uVig: { value: 0.35 }, uGrain: { value: 0.025 }, uTime: { value: 0 },
    uWarm: { value: 0.04 }, uSat: { value: 1.12 },
    uFlash: { value: 0 }, uChromatic: { value: 0 },
    uShakeX: { value: 0 }, uShakeY: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig, uGrain, uTime, uWarm, uSat, uFlash, uChromatic, uShakeX, uShakeY; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 7.13) * 43758.5453); }
    void main(){
      vec2 uv = clamp(vUv + vec2(uShakeX, uShakeY), 0.001, 0.999);
      vec2 d = uv - 0.5;
      float ca = uChromatic * 0.014 * length(d);
      vec4 c = vec4(
        texture2D(tDiffuse, clamp(uv + d * ca, 0.001, 0.999)).r,
        texture2D(tDiffuse, uv).g,
        texture2D(tDiffuse, clamp(uv - d * ca, 0.001, 0.999)).b,
        1.0
      );
      d.x *= 0.5625;
      c.rgb *= 1.0 - uVig * smoothstep(0.25, 0.75, length(d) * 1.4);
      c.rgb += (h(uv * 1000.0) - 0.5) * uGrain;
      c.r += uWarm * 0.5; c.b -= uWarm * 0.5;
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = mix(c.rgb, vec3(1.0), clamp(uFlash, 0.0, 1.0));
      gl_FragColor = c;
    }`,
};

export const LOOK_PRESETS = {
  sunny:      { bloom: 0.30, aperture: 0.0012, maxblur: 0.005, warm: 0.03,  sat: 1.14, vignette: 0.18 },
  action:     { bloom: 0.38, aperture: 0.0007, maxblur: 0.004, warm: 0.04,  sat: 1.20, vignette: 0.28 },
  battleDark: { bloom: 0.45, aperture: 0.0010, maxblur: 0.006, warm: -0.02, sat: 1.16, vignette: 0.42 },
  suspense:   { bloom: 0.26, aperture: 0.0014, maxblur: 0.006, warm: -0.05, sat: 0.96, vignette: 0.38 },
  comedy:     { bloom: 0.32, aperture: 0.0010, maxblur: 0.004, warm: 0.06,  sat: 1.18, vignette: 0.14 },
  flashback:  { bloom: 0.40, aperture: 0.0018, maxblur: 0.007, warm: 0.14,  sat: 0.78, vignette: 0.36 },
  // DEFAULT "storytime" grade (reference Shorts measure brightness ~0.40, saturation ~0.45-0.58, slightly warm).
  // Pair with warm, practically lit sets (visible lamps) — avoid dark neon worlds.
  story:      { bloom: 0.18, bloomThreshold: 0.9, aperture: 0.0008, maxblur: 0.003, warm: 0.05, sat: 0.98, vignette: 0.20, grain: 0.006, exposure: 1.22 },
  storyAlarm: { bloom: 0.18, bloomThreshold: 0.9, aperture: 0.0008, maxblur: 0.003, warm: 0.02, sat: 0.98, vignette: 0.26, grain: 0.006, exposure: 1.22 },
  storySunny: { bloom: 0.18, bloomThreshold: 0.9, aperture: 0.0008, maxblur: 0.003, warm: 0.08, sat: 0.98, vignette: 0.16, grain: 0.006, exposure: 1.14 },
};

export function makeEngine(canvas, { w = W, h = H, samples = 4, shadowSize = 2048 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h, false); renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer), envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
  renderer.userData = { shadowSize };
  const composer = new EffectComposer(renderer, rt); composer.setSize(w, h);
  const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); composer.addPass(rp);
  const bokeh = new BokehPass(rp.scene, rp.camera, { focus: 3, aperture: 0.002, maxblur: 0.008 }); composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.35, 0.6, 0.85); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GRADE); composer.addPass(grade);
  return {
    renderer, envMap, composer,
    /** look = { bloom, bloomThreshold, focus (m), aperture (0 = all sharp), maxblur, exposure, vignette, grain, warm, sat, flash, chromatic, shakeX, shakeY, t } */
    render(scene, camera, look = {}) {
      rp.scene = scene; rp.camera = camera; bokeh.scene = scene; bokeh.camera = camera;
      bokeh.enabled = (look.aperture ?? 0.0015) > 0;
      bokeh.uniforms.focus.value = look.focus ?? 3; bokeh.uniforms.aperture.value = look.aperture ?? 0.0015; bokeh.uniforms.maxblur.value = look.maxblur ?? 0.006;
      bloom.strength = look.bloom ?? 0.3; bloom.threshold = look.bloomThreshold ?? 0.85; bloom.radius = 0.6;
      renderer.toneMappingExposure = look.exposure ?? 1.0;
      grade.uniforms.uVig.value = look.vignette ?? 0.18;
      grade.uniforms.uGrain.value = look.grain ?? 0.008;
      grade.uniforms.uSat.value = look.sat ?? 1.12;
      grade.uniforms.uWarm.value = look.warm ?? 0.02;
      grade.uniforms.uFlash.value = look.flash ?? 0;
      grade.uniforms.uChromatic.value = look.chromatic ?? 0;
      grade.uniforms.uShakeX.value = look.shakeX ?? 0;
      grade.uniforms.uShakeY.value = look.shakeY ?? 0;
      grade.uniforms.uTime.value = look.t ?? 0;
      composer.render();
    },
  };
}

/** the default light rig: warm key with soft shadow, cool fill, rim, sky/ground bounce. Returns { key, rim, group } */
export function lightRig(scene, { key = '#FFE2C2', keyI = 3.2, keyPos = [2.5, 4, 3], rimCol = '#BFD8FF', rimI = 2.2, sky = '#FFF4E6', ground = '#8C6E55', hemiI = 0.9, shadowBox = 3, target = [0, 1, 0] } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const k = new THREE.DirectionalLight(key, keyI); k.position.set(...keyPos); k.target.position.set(...target); k.castShadow = true;
  k.shadow.mapSize.set(SHADOW, SHADOW); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.02; k.shadow.radius = 6;
  Object.assign(k.shadow.camera, { left: -shadowBox, right: shadowBox, top: shadowBox, bottom: -shadowBox, near: 0.1, far: 20 }); k.shadow.camera.updateProjectionMatrix();
  g.add(k, k.target);
  const r = new THREE.DirectionalLight(rimCol, rimI); r.position.set(-3, 3, -3); g.add(r);
  g.add(new THREE.HemisphereLight(sky, ground, hemiI));
  return { key: k, rim: r, group: g };
}

export function camera(fov = 38) { return new THREE.PerspectiveCamera(fov, W / H, 0.05, 800); }

const v3 = (p) => (p instanceof THREE.Vector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2]));
const mixV = (a, b, k) => v3(a).lerp(v3(b), k);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const quint = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const smoothK = quint;

/** Minimum camera distance in 9:16 portrait so characters spanning `spreadWidth` stay unclipped */
export function safePortraitDist(spreadWidth = 1.6, fovDeg = 46, margin = 0.72) {
  const halfNeed = spreadWidth * 0.5 + margin;
  const tanHalfH = Math.tan((fovDeg * 0.5 * Math.PI) / 180) * (W / H);
  return halfNeed / Math.max(0.05, tanHalfH);
}

/** Deterministic handheld / combat trauma shake (trauma 0..1) */
export function shakeOffsets(trauma = 0, t = 0) {
  if (trauma <= 0.001) return { x: 0, y: 0, roll: 0 };
  const m = trauma * trauma;
  return {
    x: (Math.sin(t * 63.7) * 0.6 + Math.cos(t * 97.1) * 0.4) * 0.022 * m,
    y: (Math.cos(t * 71.3) * 0.6 + Math.sin(t * 113.5) * 0.4) * 0.022 * m,
    roll: Math.sin(t * 47.9) * 0.06 * m,
  };
}

/** Cinematic Camera Rig Techniques returning { pos, at, fov, roll } */
export const CAM = {
  /** 1. Pan — Introduce the world */
  pan: (pos, targetFrom, targetTo, k, fov = 42) => ({
    pos: v3(pos), at: mixV(targetFrom, targetTo, smoothK(k)), fov, roll: 0,
  }),
  /** 2. PushIn — Emphasize emotion */
  pushIn: (from, to, at, k, fovStart = 42, fovEnd = 33) => {
    const s = smoothK(k);
    return { pos: mixV(from, to, s), at: v3(at), fov: fovStart + (fovEnd - fovStart) * s, roll: 0 };
  },
  /** 3. OTS — Over-The-Shoulder character interaction */
  ots: (shoulderPos, subjectPos, k, drift = 0.22, side = 1) => {
    const s = smoothK(k);
    const sp = v3(shoulderPos), tg = v3(subjectPos);
    const dir = tg.clone().sub(sp).normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const camPos = sp.clone().sub(dir.clone().multiplyScalar(0.85)).add(right.multiplyScalar(side * (0.48 + s * drift)));
    camPos.y += 0.35;
    return { pos: camPos, at: tg.clone().add(new THREE.Vector3(0, 0.12, 0)), fov: 38, roll: 0 };
  },
  /** 4. WhipPan — Create energy and surprise */
  whipPan: (pos, targetFrom, targetTo, k, rollAmp = 0.08, fov = 45) => {
    const u = clamp01(k);
    const w = quint(u);
    return { pos: v3(pos), at: mixV(targetFrom, targetTo, w), fov, roll: Math.sin(u * Math.PI) * rollAmp };
  },
  /** 5. SideTracking — Follow lateral action */
  sideTracking: (from, to, offset = [0, 1.5, 4.2], k, fov = 42) => {
    const s = smoothK(k);
    const sub = mixV(from, to, s);
    return { pos: sub.clone().add(v3(offset)), at: sub.clone().add(new THREE.Vector3(0, 1.05, 0)), fov, roll: 0 };
  },
  /** 6. SCurveTracking — Dynamic Bezier S-curve sweep */
  sCurveTracking: (p0, p1, p2, p3, atFrom, atTo, k, fov = 42) => {
    const u = smoothK(k), inv = 1 - u;
    const pos = v3(p0).multiplyScalar(inv * inv * inv)
      .add(v3(p1).multiplyScalar(3 * inv * inv * u))
      .add(v3(p2).multiplyScalar(3 * inv * u * u))
      .add(v3(p3).multiplyScalar(u * u * u));
    return { pos, at: mixV(atFrom, atTo, u), fov, roll: Math.sin(u * Math.PI * 2) * 0.025 };
  },
  /** 7. LowAngle — Amplify dramatic action looking upward */
  lowAngle: (basePos, targetPos, k, push = 0.75, fov = 46) => {
    const s = smoothK(k);
    const bp = v3(basePos), tg = v3(targetPos);
    const dir = tg.clone().sub(bp).normalize();
    const pos = bp.clone().add(dir.multiplyScalar(push * s));
    pos.y = Math.min(pos.y, 0.65);
    return { pos, at: tg.clone().add(new THREE.Vector3(0, 0.35 + s * 0.2, 0)), fov, roll: -0.02 };
  },
  /** 8. POV — First-person camera immersion */
  pov: (eyeFrom, eyeTo, lookTarget, k, t = 0, bobAmp = 0.02) => {
    const s = smoothK(k);
    const pos = mixV(eyeFrom, eyeTo, s);
    pos.y += Math.sin(t * 7.5) * bobAmp;
    return { pos, at: v3(lookTarget).add(new THREE.Vector3(Math.sin(t * 3.5) * 0.03, Math.cos(t * 7.5) * bobAmp * 0.5, 0)), fov: 50, roll: Math.sin(t * 3.5) * 0.01 };
  },
  /** 9. PushOut — Reveal the bigger picture */
  pushOut: (closePos, widePos, at, k, fovStart = 36, fovEnd = 48) => {
    const s = smoothK(k);
    return { pos: mixV(closePos, widePos, s), at: v3(at), fov: fovStart + (fovEnd - fovStart) * s, roll: 0 };
  },
  /** 10. ReverseTracking — Back away ahead of forward motion */
  reverseTracking: (charStart, charEnd, aheadDist = 3.4, height = 1.45, k, fov = 44) => {
    const s = smoothK(k);
    const cStart = v3(charStart), cEnd = v3(charEnd);
    const cur = mixV(cStart, cEnd, s);
    const fwd = cEnd.clone().sub(cStart);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); else fwd.normalize();
    const pos = cur.clone().add(fwd.multiplyScalar(aheadDist));
    pos.y = height;
    return { pos, at: cur.clone().add(new THREE.Vector3(0, 1.15, 0)), fov, roll: 0 };
  },
  /** 11. TwoShot — Portrait-safe framing keeping both subjects unclipped */
  twoShot: (posA, posB, k, dist = 3.8, shift = 0.35, fov = 46) => {
    const s = smoothK(k);
    const a = v3(posA), b = v3(posB);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const between = b.clone().sub(a); between.y = 0;
    const spread = between.length();
    const safeD = Math.max(dist, safePortraitDist(spread, fov, 0.72));
    if (spread < 1e-4) between.set(1, 0, 0);
    const normal = new THREE.Vector3(-between.z, 0, between.x).normalize();
    const pos = mid.clone().add(normal.multiplyScalar(safeD - s * 0.25)).add(between.normalize().multiplyScalar((s - 0.5) * shift));
    pos.y = 1.48;
    return { pos, at: mid.clone().add(new THREE.Vector3(0, 1.15, 0)), fov, roll: 0 };
  },
  /** 12. CraneOut — High rising sweep ending on a cinematic reveal */
  craneOut: (lowPos, highWidePos, atStart, atEnd, k, fov = 46) => {
    const s = smoothK(k);
    const p0 = v3(lowPos), p1 = v3(highWidePos);
    const pos = mixV(p0, p1, s);
    pos.y = p0.y + (p1.y - p0.y) * Math.pow(s, 0.76);
    return { pos, at: mixV(atStart, atEnd || atStart, s), fov, roll: 0 };
  },
  /** 13. CrashZoom — Fast eased dive from wide establishing into dramatic low-angle close-up */
  crashZoom: (from, to, at, k, fovStart = 52, fovEnd = 38, roll = -0.04) => {
    const u = clamp01(k);
    const cz = (1 - Math.pow(1 - clamp01(u / 0.52), 3)) * 0.88 + u * 0.12;
    return { pos: mixV(from, to, cz), at: v3(at), fov: fovStart + (fovEnd - fovStart) * cz, roll: roll * cz };
  },
  /** 14. OrbitalSweep — Smooth 130°+ orbital rotation around action without occluding subjects */
  orbitalSweep: (center, radStart = 4.05, radEnd = 3.85, angStart = -Math.PI * 0.36, angEnd = Math.PI * 0.36, height = 1.54, k = 0, fov = 52) => {
    const u = smoothK(k);
    const ang = angStart + (angEnd - angStart) * u;
    const rad = radStart + (radEnd - radStart) * Math.sin(clamp01(k) * Math.PI);
    const c = v3(center);
    return {
      pos: new THREE.Vector3(c.x + Math.sin(ang) * rad, height + Math.sin(clamp01(k) * Math.PI) * 0.28, c.z + Math.cos(ang) * rad),
      at: new THREE.Vector3(c.x, 1.16, c.z),
      fov,
      roll: Math.sin(clamp01(k) * Math.PI) * 0.04,
    };
  },
  /** 15. DiveThrough — Smooth forward push passing through a foreground archway/frame */
  diveThrough: (posStart, posEnd, at, k, fovStart = 50, fovEnd = 46) => {
    const s = smoothK(k);
    return { pos: mixV(posStart, posEnd, s), at: v3(at), fov: fovStart + (fovEnd - fovStart) * s, roll: 0 };
  },
};

// ---------- Shadow-Thief Style Script-Locked Camera Helpers ----------
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const remap = (t, a, b) => clamp01((t - a) / Math.max(1e-5, b - a));
export const easeInOutCubic = (u) => { const x = clamp01(u); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeInOutSine = (u) => -(Math.cos(Math.PI * clamp01(u)) - 1) / 2;
export const easeSnap = (u) => 1 - Math.pow(1 - clamp01(u), 3);

export function noise1(t, seed = 0) {
  const x = t + seed * 17.31, i = Math.floor(x), f = x - i;
  const h = (n) => { const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const u = f * f * (3 - 2 * f);
  return h(i) * (1 - u) + h(i + 1) * u;
}

/** Word-time bounded linear/eased move from p0 to p1 across [a, b] */
export function move(t, a, b, p0, p1, ease = easeInOutCubic) {
  return v3(p0).lerp(v3(p1), ease(remap(t, a, b)));
}

/** Word-time bounded quadratic Bezier swoop from p0 through c to p1 across [a, b] */
export function bez(t, a, b, p0, c, p1, ease = easeInOutCubic) {
  const f = ease(remap(t, a, b)), inv = 1 - f;
  return v3(p0).multiplyScalar(inv * inv).addScaledVector(v3(c), 2 * f * inv).addScaledVector(v3(p1), f * f);
}

/** Word-locked FOV snap zoom (220ms default punch onto key story word `t0`) */
export function snap(t, t0, f0, f1, dur = 0.22) {
  return f0 + (f1 - f0) * easeSnap(remap(t, t0, t0 + dur));
}

/** Subtle organic gimbal drift so no frame sits dead-static */
export function drift(p, t, k = 1) {
  return v3(p).add(V(noise1(t * 0.6, 11) * 0.03 * k, noise1(t * 0.5, 12) * 0.02 * k, noise1(t * 0.55, 13) * 0.03 * k));
}

/** Distance-invariant organic handheld wobble (2–6 Hz aim + subtle roll, scaled cleanly by focus distance) */
export function handheld(rig, t, k = 0.85) {
  const tgt = v3(rig.at || rig.tgt), pos = v3(rig.pos);
  const d = Math.max(0.5, pos.distanceTo(tgt));
  const a = 0.0055 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = tgt.clone().sub(pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  const nextTgt = tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d);
  return {
    ...rig,
    pos,
    at: nextTgt,
    roll: (rig.roll || 0) + noise1(t * 1.2, 25) * 0.0045 * k,
  };
}

/** Continuous multi-waypoint Catmull-Rom path synced to monotone-cubic script word timestamps [{ t, pos, tgt, fov, roll }] */
export function keyPath(keys) {
  const n = keys.length;
  const cp = new THREE.CatmullRomCurve3(keys.map((k) => v3(k.pos)), false, 'centripetal');
  const ct = new THREE.CatmullRomCurve3(keys.map((k) => v3(k.tgt || k.at)), false, 'centripetal');
  const xs = keys.map((k) => k.t);
  const ys = keys.map((_, i) => i / Math.max(1, n - 1));
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / Math.max(1e-4, xs[i + 1] - xs[i]));
  const m = [d[0] || 0];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2] || 0);
  const u = (t) => {
    if (t <= xs[0]) return 0;
    if (t >= xs[n - 1]) return 1;
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const h = Math.max(1e-4, xs[i + 1] - xs[i]), s = (t - xs[i]) / h;
    return (2 * s * s * s - 3 * s * s + 1) * ys[i] + (s * s * s - 2 * s * s + s) * h * m[i] +
           (-2 * s * s * s + 3 * s * s) * ys[i + 1] + (s * s * s - s * s) * h * m[i + 1];
  };
  const lerpAttr = (t, key, def) => {
    if (t <= xs[0]) return keys[0][key] ?? def;
    if (t >= xs[n - 1]) return keys[n - 1][key] ?? def;
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const k = easeInOutCubic((t - xs[i]) / Math.max(1e-4, xs[i + 1] - xs[i]));
    return (keys[i][key] ?? def) + ((keys[i + 1][key] ?? def) - (keys[i][key] ?? def)) * k;
  };
  return (t) => {
    const k = clamp01(u(t));
    return { pos: cp.getPoint(k), at: ct.getPoint(k), fov: lerpAttr(t, 'fov', 45), roll: lerpAttr(t, 'roll', 0) };
  };
}

/** Blend two LOOK_PRESETS objects cleanly inside a joined camera move */
export function blendLook(a = {}, b = {}, k = 0) {
  const s = clamp01(k);
  const keys = ['bloom', 'aperture', 'maxblur', 'warm', 'sat', 'vignette', 'exposure', 'grain', 'flash', 'chromatic'];
  const out = { ...(s < 0.5 ? a : b) };
  for (const key of keys) {
    if (typeof a[key] === 'number' && typeof b[key] === 'number') out[key] = a[key] + (b[key] - a[key]) * s;
  }
  return out;
}

/** Join two Shot objects smoothly into ONE unbroken camera move centered on word timestamp `at` over `blend` seconds.
 *  Shots using joinShots should expose `cam(t)` and `act(lt, d, t, blit, rig, look)` (with `draw` delegating to `act`). */
export function joinShots(S, idPrefix, at, blend = 0.9, lift = 0, turn = false) {
  const idx = S.findIndex((x) => x.id.startsWith(idPrefix));
  if (idx < 0 || idx + 1 >= S.length) throw new Error(`joinShots: "${idPrefix}" needs a following shot`);
  const A = S[idx], B = S[idx + 1];
  const half = blend * 0.5;
  const runPart = (P, t, ltFallback, dFallback, blit, rig, lk) => {
    if (P.act) return P.act(t - P.at, dFallback, t, blit, rig, lk);
    return P.draw(ltFallback, dFallback, t, blit);
  };
  const merged = {
    ...A,
    id: `${A.id} + ${B.id}`,
    cam(t) {
      if (t <= at - half) return A.cam(t);
      if (t >= at + half) return B.cam(t);
      const k = easeInOutCubic(remap(t, at - half, at + half));
      const ca = A.cam(t), cb = B.cam(t);
      const pa = v3(ca.pos), pb = v3(cb.pos), ta = v3(ca.at || ca.tgt), tb = v3(cb.at || cb.tgt);
      const pos = pa.clone().lerp(pb, k);
      pos.y += lift * Math.sin(Math.PI * k);
      let tgt = ta.clone().lerp(tb, k);
      const da = ta.clone().sub(pa), db = tb.clone().sub(pb);
      if (turn && da.angleTo(db) > 1.75) {
        const la = da.length(), lb = db.length(), ya = Math.atan2(da.x, da.z);
        let dy = Math.atan2(db.x, db.z) - ya;
        while (dy > Math.PI) dy -= 2 * Math.PI;
        while (dy < -Math.PI) dy += 2 * Math.PI;
        const yaw = ya + dy * k, pitch = Math.asin(da.y / Math.max(0.01, la)) * (1 - k) + Math.asin(db.y / Math.max(0.01, lb)) * k;
        tgt = pos.clone().add(V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(la + (lb - la) * k));
      }
      return {
        pos, at: tgt,
        fov: (ca.fov ?? 45) + ((cb.fov ?? 45) - (ca.fov ?? 45)) * k,
        roll: (ca.roll ?? 0) + ((cb.roll ?? 0) - (ca.roll ?? 0)) * k,
        hand: (ca.hand ?? 0.6) + ((cb.hand ?? 0.6) - (ca.hand ?? 0.6)) * k,
      };
    },
    act(lt, d, t, blit, rigOverride, lookOverride) {
      const rig = rigOverride || merged.cam(t);
      const k = t <= at - half ? 0 : t >= at + half ? 1 : easeInOutCubic(remap(t, at - half, at + half));
      const lk = lookOverride || blendLook(A.look || {}, B.look || {}, k);
      if (t < at) return runPart(A, t, lt, B.at - A.at, blit, rig, lk);
      return runPart(B, t, t - B.at, Math.max(0.1, (A.at + d) - B.at), blit, rig, lk);
    },
    draw(lt, d, t, blit) {
      return merged.act(lt, d, t, blit);
    },
  };
  S.splice(idx, 2, merged);
}

/** Apply a CAM rig + optional organic handheld + trauma shake + face cutouts + render frame */
export function shootRig(E, scene, cam, rig, people = [], look = {}, trauma = 0, t = 0) {
  const r = look.hand ? handheld(rig, t, look.hand) : rig;
  const tgt = v3(r.at || r.tgt);
  const fov = look.fov ?? r.fov ?? 40;
  if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  cam.position.copy(v3(r.pos));
  cam.lookAt(tgt);
  const sh = shakeOffsets(trauma, t);
  if (r.roll || sh.roll) cam.rotation.z += (r.roll || 0) + sh.roll;
  people.forEach((p) => p.face(cam));
  const focus = look.focus ?? cam.position.distanceTo(tgt);
  E.render(scene, cam, { ...look, focus, shakeX: sh.x, shakeY: sh.y, t });
}
