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
const smoothK = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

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

/** 12 Cinematic Camera Rig Techniques returning { pos, at, fov, roll } */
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
    return { pos: camPos, at: tg.clone().add(new THREE.Vector3(0, 0.12, 0)), fov: 36, roll: 0 };
  },
  /** 4. WhipPan — Create energy and surprise */
  whipPan: (pos, targetFrom, targetTo, k, rollAmp = 0.08) => {
    const u = clamp01(k);
    const w = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    return { pos: v3(pos), at: mixV(targetFrom, targetTo, w), fov: 44, roll: Math.sin(u * Math.PI) * rollAmp };
  },
  /** 5. SideTracking — Follow lateral action */
  sideTracking: (from, to, offset = [0, 1.5, 4.2], k, fov = 40) => {
    const s = clamp01(k);
    const sub = mixV(from, to, s);
    return { pos: sub.clone().add(v3(offset)), at: sub.clone().add(new THREE.Vector3(0, 1.05, 0)), fov, roll: 0 };
  },
  /** 6. SCurveTracking — Dynamic Bezier S-curve sweep */
  sCurveTracking: (p0, p1, p2, p3, atFrom, atTo, k, fov = 40) => {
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
    pos.y = Math.min(pos.y, 0.55);
    return { pos, at: tg.clone().add(new THREE.Vector3(0, 0.35 + s * 0.2, 0)), fov, roll: -0.02 };
  },
  /** 8. POV — First-person camera immersion */
  pov: (eyeFrom, eyeTo, lookTarget, k, t = 0, bobAmp = 0.035) => {
    const s = clamp01(k);
    const pos = mixV(eyeFrom, eyeTo, s);
    pos.y += Math.sin(t * 9.5) * bobAmp;
    return { pos, at: v3(lookTarget).add(new THREE.Vector3(Math.sin(t * 4.5) * 0.04, Math.cos(t * 9.5) * bobAmp * 0.6, 0)), fov: 50, roll: Math.sin(t * 4.75) * 0.015 };
  },
  /** 9. PushOut — Reveal the bigger picture */
  pushOut: (closePos, widePos, at, k, fovStart = 33, fovEnd = 46) => {
    const s = smoothK(k);
    return { pos: mixV(closePos, widePos, s), at: v3(at), fov: fovStart + (fovEnd - fovStart) * s, roll: 0 };
  },
  /** 10. ReverseTracking — Back away ahead of forward motion */
  reverseTracking: (charStart, charEnd, aheadDist = 3.1, height = 1.45, k, fov = 42) => {
    const s = clamp01(k);
    const cStart = v3(charStart), cEnd = v3(charEnd);
    const cur = mixV(cStart, cEnd, s);
    const fwd = cEnd.clone().sub(cStart);
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1); else fwd.normalize();
    const pos = cur.clone().add(fwd.multiplyScalar(aheadDist));
    pos.y = height;
    return { pos, at: cur.clone().add(new THREE.Vector3(0, 1.15, 0)), fov, roll: 0 };
  },
  /** 11. TwoShot — Balanced framing for duel or emotional connection */
  twoShot: (posA, posB, k, dist = 3.8, shift = 0.4) => {
    const s = smoothK(k);
    const a = v3(posA), b = v3(posB);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const between = b.clone().sub(a); between.y = 0;
    if (between.lengthSq() < 1e-4) between.set(1, 0, 0);
    const normal = new THREE.Vector3(-between.z, 0, between.x).normalize();
    const pos = mid.clone().add(normal.multiplyScalar(dist - s * 0.35)).add(between.normalize().multiplyScalar((s - 0.5) * shift));
    pos.y = 1.48;
    return { pos, at: mid.clone().add(new THREE.Vector3(0, 1.12, 0)), fov: 38, roll: 0 };
  },
  /** 12. CraneOut — High rising sweep ending on a cinematic reveal */
  craneOut: (lowPos, highWidePos, atStart, atEnd, k, fov = 44) => {
    const s = smoothK(k);
    const p0 = v3(lowPos), p1 = v3(highWidePos);
    const pos = mixV(p0, p1, s);
    pos.y = p0.y + (p1.y - p0.y) * Math.pow(s, 0.72);
    return { pos, at: mixV(atStart, atEnd || atStart, s), fov, roll: 0 };
  },
};

/** Apply a CAM rig + shake + face cutouts + render frame cleanly in one call */
export function shootRig(E, scene, cam, rig, people = [], look = {}, trauma = 0, t = 0) {
  const fov = look.fov ?? rig.fov ?? 40;
  if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  cam.position.copy(rig.pos);
  cam.lookAt(rig.at);
  const sh = shakeOffsets(trauma, t);
  if (rig.roll || sh.roll) cam.rotation.z += (rig.roll || 0) + sh.roll;
  people.forEach((p) => p.face(cam));
  const focus = look.focus ?? cam.position.distanceTo(rig.at);
  E.render(scene, cam, { ...look, focus, shakeX: sh.x, shakeY: sh.y, t });
}
