// Boot: renderer + post chain + data, then hands a context to the project's film.js.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildTextures } from './textures.js';
import { Captions } from './captions.js';
import { DofPass } from './dof.js';

const getJSON = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error('fetch ' + u + ' ' + r.status); return r.json(); };

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.32 }, uGrain: { value: 0.025 }, uTilt: { value: 0 }, uBand: { value: 0.5 }, uSat: { value: 1 },
    uContrast: { value: 1 }, uWarm: { value: 0 }, uLift: { value: 0 }, uWhip: { value: 0 }, uWhipDir: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uTilt, uBand, uSat, uContrast, uWarm, uLift, uWhip, uWhipDir; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.0)*43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      if (uTilt > 0.0) {   // tilt-shift miniature (Lemo-Opuscar): a sharp band, blur growing above and below it
        float b = uTilt * smoothstep(0.06, 0.32, abs(vUv.y - uBand)) * 9.0; vec4 acc = c; float wsum = 1.0;
        for (int i = 0; i < 16; i++) { float a = float(i) * 2.39996; float r = sqrt((float(i) + 0.5) / 16.0);
          vec2 o = vec2(cos(a), sin(a)) * r * b / vec2(720.0, 1280.0); acc += texture2D(tDiffuse, vUv + o); wsum += 1.0; }
        c = acc / wsum; }
      if (uWhip > 0.001) {   // whip pan: a strong horizontal smear
        vec4 acc = vec4(0.0); for (int i = 0; i < 24; i++) { float f = (float(i) / 23.0 - 0.5) * uWhip * 0.16 * uWhipDir; acc += texture2D(tDiffuse, vUv + vec2(f, 0.0)); }
        c = mix(c, acc / 24.0, smoothstep(0.0, 0.25, uWhip)); }
      // grade: contrast around mid grey, warm/cool balance, lifted shadows, saturation
      c.rgb = (c.rgb - 0.5) * uContrast + 0.5;
      c.rgb += vec3(0.6, 0.15, -0.55) * uWarm * 0.06;
      c.rgb = c.rgb + uLift * (1.0 - c.rgb) * 0.1;
      float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)); c.rgb = mix(vec3(lum), c.rgb, uSat);
      vec2 q = vUv - 0.5; q.x *= 0.62; float v = smoothstep(0.85, 0.22, length(q));
      c.rgb *= mix(1.0 - uVig, 1.0, v);
      c.rgb += (h(vUv*vec2(720.0,1280.0)) - 0.5) * uGrain;
      gl_FragColor = c; }`,
};

export async function boot(film) {
  const q = new URLSearchParams(location.search);
  const W = +(q.get('w') || 720), H = +(q.get('h') || 1280), SS = +(q.get('ss') || 1.5);
  document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(SS); renderer.setSize(W, H);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;   // Neutral keeps cartoon colours saturated (AgX greys them)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  Object.assign(renderer.domElement.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px' });
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / H, 0.05, 6000);
  const [lines, words, physics, mechanics] = await Promise.all([getJSON('data/lines.json'), getJSON('data/words.json'), getJSON('data/physics.json').catch(() => null), getJSON('mechanics.json').catch(() => null)]);
  const tex = buildTextures(512);
  const ctx = { THREE, renderer, scene, camera, tex, lines, words, physics, mechanics, W, H };
  await film.build(ctx);
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(SS); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.12, 0.5, 1.25); composer.addPass(bloom);
  const dof = new DofPass(scene, camera, W * SS, H * SS); composer.addPass(dof);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); composer.addPass(grade);
  const caps = q.get('nocap') ? null : new Captions(words, W, H);
  const camOverride = q.get('cam') ? q.get('cam').split(',').map(Number) : null;
  window.__ctx = ctx;
  window.__shots = () => JSON.stringify(ctx.storyFilm?.shotReport ? ctx.storyFilm.shotReport(ctx) : []);
  window.renderAtTime = async (t) => {
    film.frame(t, ctx);
    if (camOverride) {   // ?cam=x,y,z,lookX,lookY,lookZ,fov : hero/thumbnail/lookdev framing of the posed world
      const [x, y, z, lx, ly, lz, fov] = camOverride; camera.position.set(x, y, z); camera.up.set(0, 1, 0);
      camera.lookAt(lx, ly, lz); camera.fov = fov || 40; camera.updateProjectionMatrix();
    }
    grade.uniforms.uTime.value = t;
    const post = ctx.post || {}, G = grade.uniforms; G.uTilt.value = post.tilt ?? 0; G.uBand.value = post.band ?? 0.5; G.uSat.value = post.sat ?? 1;
    G.uContrast.value = post.contrast ?? 1; G.uWarm.value = post.warm ?? 0; G.uLift.value = post.lift ?? 0; G.uVig.value = post.vig ?? 0.32;
    G.uWhip.value = post.whip ?? 0; G.uWhipDir.value = post.whipDir ?? 1;
    dof.focus = post.focus ?? 4; dof.aperture = q.get('nodof') ? 0 : (post.aperture ?? 0);
    composer.render();
    caps?.draw(t);
    return true;
  };
  // Regression probe: pose the world at each t (no draw) and report camera clearance vs terrain and solids.
  // "Inside" uses ray parity per mesh (Sculta props are watertight): a camera point is inside a mesh when rays
  // cast along +x, +y and +z each cross that mesh's surface an odd number of times. A cheap AABB prefilter first.
  window.__qa = (times) => {
    const qw = ctx.qaWorld || {}; const box = new THREE.Box3(); const out = [];
    const ray = new THREE.Raycaster(); const dirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
    for (const t of times) {
      film.frame(t, ctx); camera.updateMatrixWorld(true);
      const p = camera.getWorldPosition(new THREE.Vector3());
      const rec = { t, cam: [p.x, p.y, p.z], fov: camera.fov, inside: [] };
      if (qw.terrain) rec.clear = p.y - qw.terrain.height(p.x, p.z);
      (qw.solids || []).forEach((o, i) => {
        if (!o.visible) return; o.updateMatrixWorld(true); box.setFromObject(o);
        if (!box.containsPoint(p)) return;
        let hit = false;
        o.traverse((m) => {
          if (hit || !m.isMesh || m.isInstancedMesh || !m.visible) return;
          const mats = [].concat(m.material); const sides = mats.map((x) => x.side); mats.forEach((x) => { x.side = THREE.DoubleSide; });
          const odd = dirs.filter((d) => { ray.set(p, d); return ray.intersectObject(m, false).length % 2 === 1; }).length;
          mats.forEach((x, j) => { x.side = sides[j]; });
          if (odd >= 2) hit = (m.name || o.name || ('solid' + i));
        });
        if (hit) rec.inside.push(hit);
      });
      out.push(rec);
    }
    return out;
  };
  // Lookdev export: the posed world at t as binary glTF (camera included), for Jolteon path tracing.
  // Dense instanced vegetation (grass) is dropped: it is shading noise for a lighting/material check.
  window.__exportGLB = async (t) => {
    film.frame(t, ctx); camera.updateMatrixWorld(true);
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const hidden = []; scene.traverse((o) => { if (o.isInstancedMesh && o.count > 4000 && o.visible) { o.visible = false; hidden.push(o); } });
    const swapped = new Map();   // the exporter draws textures via canvas: give byte DataTextures a canvas image
    scene.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k in m) {
      const tx = m[k]; if (!tx?.isDataTexture || swapped.has(tx) || !(tx.image?.data instanceof Uint8ClampedArray || tx.image?.data instanceof Uint8Array)) continue;
      const { width: w, height: h, data } = tx.image; const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data.buffer, data.byteOffset, w * h * 4), w, h), 0, 0);
      swapped.set(tx, tx.image); tx.image = c; } });
    const cam = camera.clone(); cam.name = 'shot_camera'; scene.add(cam);
    try {
      const buf = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true, maxTextureSize: 1024 });
      let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return btoa(s);
    } finally { scene.remove(cam); hidden.forEach((o) => { o.visible = true; }); swapped.forEach((img, tx) => { tx.image = img; }); }
  };
  window.__WORLD_READY__ = true;
}
