// Anime nature for the 3D world, built on the anime-scenes skill (.claude/skills/anime-scenes, bundled read-only
// into anime.bundle.js): its painted trees (buildTree) stood up as camera-facing cards, its painterly cumulus as sky
// cards, its grass palettes and wind rules re-made as 3D toon blades, and its utility poles with galloping wires.
// One wind field drives everything (calm ~0.22, gusts that rise fast, fade slowly and travel downwind), and every
// motion keeps the skill's pace: grass whip <= 6 rad/s, tree sway 1.1-1.9 rad/s, wires 1.1-1.5 rad/s.
import * as THREE from 'three';
import { buildTree, SPECIES } from './anime.bundle.js';
import { cumulus } from './clouds.js';
import { rng, clamp, fbm2 } from './noise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------- wind ----------------
export class AnimeWind {
  // gusts: [{t0, amp, dur}] at world x = x0, travelling +x at speed m/s
  constructor(gusts = [], { x0 = -40, speed = 14 } = {}) {
    this.g = gusts.slice(0, 4); while (this.g.length < 4) this.g.push({ t0: -999, amp: 0, dur: 1 });
    this.x0 = x0; this.speed = speed;
    this.uniforms = { uTime: { value: 0 }, uGust: { value: this.g.map((q) => V(q.t0, q.amp, q.dur)) }, uWX: { value: new THREE.Vector2(x0, speed) } };
  }
  at(x, t) {
    let w = 0.22 + 0.06 * Math.sin(t * 0.7 + x * 0.05);
    for (const q of this.g) { const s = (t - q.t0 - (x - this.x0) / this.speed) / q.dur; if (s > 0) w += q.amp * smooth(0, 0.15, s) * Math.exp(-Math.max(0, s - 0.15) * 3); }
    return w;
  }
  set(t) { this.uniforms.uTime.value = t; }
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WIND_GLSL = `
uniform float uTime; uniform vec3 uGust[4]; uniform vec2 uWX;
float windAt(float x, float t){
  float w = 0.22 + 0.06*sin(t*0.7 + x*0.05);
  for (int i=0;i<4;i++){ float s = (t - uGust[i].x - (x - uWX.x)/uWX.y)/uGust[i].z;
    if (s > 0.0) w += uGust[i].y * smoothstep(0.0,0.15,s) * exp(-max(0.0,s-0.15)*3.0); }
  return w;
}`;
const hookWind = (sh, wind) => { Object.assign(sh.uniforms, wind.uniforms); };

// ---------------- sky ----------------
export function buildAnimeSky(scene, sunDir) {
  // anime-clouds "Sky": rich cerulean overhead (#1b5fbe) -> #4c98dc -> warm cyan #9fd3e6 -> #cdeae2 -> pale
  // green-cream at the horizon (#e8f2dc); the sun = three screen-blended glows + a cream disc (glow kept modest).
  const C = (h) => new THREE.Color(h);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uSun: { value: sunDir.clone().normalize() }, uTop: { value: C(0x1b5fbe) }, uMid: { value: C(0x4c98dc) }, uCy: { value: C(0x9fd3e6) },
      uPale: { value: C(0xcdeae2) }, uHor: { value: C(0xe8f2dc) }, uSunVis: { value: 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `uniform vec3 uSun, uTop, uMid, uCy, uPale, uHor; uniform float uSunVis; varying vec3 vD;
      vec3 scr(vec3 c, vec3 g){ return 1.0 - (1.0 - c) * (1.0 - g); }
      void main(){ vec3 d = normalize(vD); float e = clamp(d.y, -0.2, 1.0);
        float f = 1.0 - smoothstep(0.0, 0.62, e);          // 0 overhead .. 1 at the horizon (the canvas's y / HOR)
        vec3 c = mix(uTop, uMid, smoothstep(0.0, 0.35, f));
        c = mix(c, uCy, smoothstep(0.35, 0.7, f)); c = mix(c, uPale, smoothstep(0.7, 0.9, f)); c = mix(c, uHor, smoothstep(0.9, 1.0, f));
        if (e < 0.0) c = mix(uHor, vec3(0.74,0.80,0.72), smoothstep(0.0,-0.2,e));
        float ang = acos(clamp(dot(d, normalize(uSun)), -1.0, 1.0));
        vec3 sc = vec3(1.0, 0.957, 0.824);
        c = scr(c, sc * 0.24 * (1.0 - smoothstep(0.0, 0.29, ang)) * uSunVis);
        c = scr(c, sc * 0.45 * (1.0 - smoothstep(0.0, 0.12, ang)) * uSunVis);
        c = scr(c, sc * 0.85 * (1.0 - smoothstep(0.0, 0.045, ang)) * uSunVis);
        c = mix(c, vec3(1.0, 0.992, 0.949), (1.0 - smoothstep(0.014, 0.017, ang)) * uSunVis);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(4200, 64, 32), mat); m.frustumCulled = false; m.renderOrder = -10;
  scene.add(m); return m;
}

// ---------------- clouds ----------------
function cloudCanvas(seed, sx, tall, hz) {
  const wide = tall < 0.9 ? 1.45 : 1, w = Math.ceil(600 * sx * wide), h = Math.ceil(380 * sx * Math.max(0.8, tall) + 80);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  cumulus(c.getContext('2d'), w / 2, h - 50, sx, hz, seed, tall, { x: w * 0.15, y: -300 });   // anime-clouds cumulus (clouds.js)
  return c;
}
export function buildAnimeClouds(scene, sunDir, list, wind) {
  // list: [{az (deg), el (deg), size (m), sx, tall, hz, seed}] -> painted cumulus cards on a 2 km ring, facing the centre
  const cards = [];
  for (const q of list) {
    const cv = cloudCanvas(q.seed, q.sx ?? 1.2, q.tall ?? 1, q.hz ?? 0);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const H = q.size * cv.height / cv.width;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(q.size, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    mesh.renderOrder = -5; scene.add(mesh); cards.push({ mesh, q, H });
  }
  const place = (t) => {
    for (const { mesh, q, H } of cards) {
      const az = THREE.MathUtils.degToRad(q.az + t * 0.03), el = THREE.MathUtils.degToRad(q.el), R = q.dist ?? 2200;
      mesh.position.set(Math.sin(az) * Math.cos(el) * R, Math.sin(el) * R + H * 0.35, Math.cos(az) * Math.cos(el) * R);
      mesh.lookAt(0, mesh.position.y, 0);
    }
  };
  place(0);
  return { cards, update: (t) => place(t) };
}

// ---------------- trees: painted by the anime engine, stood up as cards ----------------
const TREE_UNITS = { w: 720, h: 1280, baseX: 337, baseY: 1066, height: 818 };
function treeTexture(species, seed, px = 560) {
  const src = buildTree(seed, SPECIES[species]);
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * TREE_UNITS.h / TREE_UNITS.w);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.generateMipmaps = true;
  return tex;
}
// species classes (anime-trees "Wind v2"): whippy bend high and fast, heavy late and stiff, conifers only at the top
const WCLASS = { poplar: [1.45, 1.9, 1.6], birch: [1.45, 1.9, 1.6], lean: [1.45, 1.9, 1.6], oak: [0.8, 1.2, 2.6], spread: [0.8, 1.2, 2.6], linden: [0.8, 1.2, 2.6], gold: [0.8, 1.2, 2.6], autumn: [0.8, 1.2, 2.6], rust: [0.8, 1.2, 2.6], pine: [0.9, 1.4, 3.4], fir: [0.9, 1.4, 3.4], teal: [0.9, 1.4, 3.4], faded: [0.9, 1.4, 3.4] };

export function buildAnimeTrees(scene, terrain, spots, wind, { variants = 2 } = {}) {
  // spots: [{x, z, species?, kind?: 'oak'|'pine', s?}] ; one painted texture per [species, seed] pair, reused
  const R = rng(77), texCache = new Map(), meshes = [];
  const LEAFY = ['oak', 'oak', 'linden', 'linden', 'spread', 'birch', 'poplar', 'gold', 'lean', 'faded'], CONIF = ['pine', 'pine', 'fir', 'fir', 'teal'];
  const geo = new THREE.PlaneGeometry(1, 1); geo.translate(0.5 - TREE_UNITS.baseX / TREE_UNITS.w, 0.5 - (1 - TREE_UNITS.baseY / TREE_UNITS.h), 0);
  const contactTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(20,30,45,0.55)'); gr.addColorStop(1, 'rgba(20,30,45,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const contactMat = new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const sp of spots) {
    const species = sp.species || (sp.kind === 'pine' ? CONIF : LEAFY)[(R() * (sp.kind === 'pine' ? CONIF : LEAFY).length) | 0];
    const seed = (R() * variants) | 0, key = species + ':' + seed;
    if (!texCache.has(key)) texCache.set(key, treeTexture(species, seed + 1));
    const tex = texCache.get(key);
    const hgt = (species === 'pine' || species === 'fir' || species === 'teal' ? 11 : species === 'poplar' ? 12 : species === 'spread' ? 8 : 9.5) * (sp.s ?? (0.8 + R() * 0.45));
    const wdt = hgt * TREE_UNITS.w / TREE_UNITS.height, ht = hgt * TREE_UNITS.h / TREE_UNITS.height;
    const [amp, speed, pw] = WCLASS[species] || [0.9, 1.4, 2.6];
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide });
    const ph = R() * 6.28;
    mat.onBeforeCompile = (sh) => {
      hookWind(sh, wind);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WIND_GLSL)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 wp0 = modelMatrix * vec4(0.0,0.0,0.0,1.0);
          float f = clamp((uv.y - ${(1 - TREE_UNITS.baseY / TREE_UNITS.h).toFixed(4)}) / ${(TREE_UNITS.height / TREE_UNITS.h).toFixed(4)}, 0.0, 1.0);
          float ws = windAt(wp0.x, uTime - 0.5);                          // trunk inertia: the lagged wind
          float lean = ${amp.toFixed(2)} * 0.018 * ws * pow(f, ${pw.toFixed(2)});
          float sway = ${amp.toFixed(2)} * 0.006 * (0.6 + ws) * sin(uTime*${speed.toFixed(2)} + ${ph.toFixed(2)} + position.y*2.5) * pow(f, 1.6);
          float rip = 0.0025 * (0.5 + ws) * sin(uTime*3.7 + position.x*21.0 + position.y*17.0 + ${ph.toFixed(2)}) * f;
          transformed.x += lean + sway + rip; transformed.y -= abs(lean) * 0.25 * f;`);
    };
    const m = new THREE.Mesh(geo, mat); m.scale.set(wdt, ht, 1);
    m.position.set(sp.x, terrain.height(sp.x, sp.z) - 0.08, sp.z);
    m.castShadow = true;
    m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.42 });
    scene.add(m); meshes.push(m);
    const cs = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), contactMat);   // contact shadow under every trunk
    cs.scale.set(hgt * 0.45, 1, hgt * 0.3); cs.position.set(sp.x, terrain.height(sp.x, sp.z) + 0.03, sp.z); scene.add(cs);
  }
  return {
    meshes, textures: texCache.size,
    update: (t, camera) => {   // cylindrical billboards: each card turns about its trunk to face the camera
      for (const m of meshes) m.rotation.set(0, Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z), 0);
    },
  };
}

// ---------------- grass: the anime palettes and wind as 3D toon blades ----------------
const DARK = ['#2c6a2e', '#357634', '#2a5f33', '#3f7e35', '#4a7a36'];
const TIP = ['#b2da74', '#cde58a', '#dcdc7a', '#a3d06a', '#e8da8a', '#c9c27a'];
export function toonRamp(steps = [0.55, 0.8, 1.0]) {
  const d = new Uint8Array(steps.length * 4); steps.forEach((v, i) => d.set([v * 255, v * 255, v * 255, 255], i * 4));
  const t = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
export function buildAnimeGrass(scene, terrain, wind, { sunDir = V(-0.5, 0.3, -0.6), count = 70000, radius = 44, center = [0, 0], exclude = () => false, seed = 1234, hMin = 0.22, hMax = 0.62 } = {}) {
  // a tuft = 3 curved, tapered blades; colour runs from a dark base to a lit (late-summer, a little straw) tip
  const blade = (h, lean, rot, off) => {
    const g = new THREE.PlaneGeometry(0.045, h, 1, 5); g.translate(0, h / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h; p.setX(i, p.getX(i) * (1 - y * 0.92)); p.setZ(i, p.getZ(i) + y * y * lean * h); }
    g.rotateY(rot); g.translate(off[0], 0, off[1]); return g;
  };
  const parts = [blade(1, 0.35, 0.2, [0, 0]), blade(0.8, 0.5, 2.3, [0.03, 0.02]), blade(0.65, 0.42, 4.2, [-0.03, 0.025])];
  const geo = mergeGeos(parts);
  const hAttr = new Float32Array(geo.attributes.position.count); for (let i = 0; i < hAttr.length; i++) hAttr[i] = geo.attributes.position.getY(i);
  geo.setAttribute('aH', new THREE.BufferAttribute(hAttr, 1));
  const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);       // painted blades: lit as one sheet
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp([0.62, 0.86, 1.0]), side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    hookWind(sh, wind);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WIND_GLSL + '\nattribute float aH; attribute vec3 aBase; varying float vH; varying vec3 vBase; varying float vGust;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = aH; vBase = aBase;
        vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float wv = windAt(ip.x, uTime); float gk = max(0.0, wv - 0.3); vGust = gk;
        float flex = 0.2 + 0.25*fract(sin(dot(ip.xz, vec2(12.9898,78.233)))*43758.5);
        float a = clamp(0.18 + (wv*0.8 + (0.18 + 0.25*gk)*sin(uTime*5.6 + ip.x*0.9 + ip.z*0.7)) * flex * 2.2, -0.35, 1.3);
        transformed.x += sin(a) * aH * aH * 0.9; transformed.y -= (1.0 - cos(a)) * aH * aH * 0.6;`)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n transformedNormal = normalize((viewMatrix * vec4(uGN, 0.0)).xyz);');
    sh.uniforms.uGN = { value: V().copy(sunDir).normalize().add(V(0, 1.2, 0)).normalize() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uGN;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; varying vec3 vBase; varying float vGust;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tipC = mix(diffuseColor.rgb, vec3(0.965,0.918,0.675), min(0.5, vGust*0.45));
        diffuseColor.rgb = mix(vBase, tipC, smoothstep(0.0, 1.0, pow(vH, 0.8)));`);
  };
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const base = new Float32Array(count * 3), tip = new Float32Array(count * 3);
  const R = rng(seed), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(), p = V(), up = V(0, 1, 0), c = new THREE.Color();
  const flowers = []; let k = 0;
  for (let tries = 0; k < count && tries < count * 4; tries++) {
    const r = radius * Math.sqrt(R()), a = R() * Math.PI * 2;
    const x = center[0] + Math.cos(a) * r * 1.25, z = center[1] + Math.sin(a) * r;
    const road = terrain.roadMask(x, z); if (road > 0.78 + 0.42 * R() - 0.55 || exclude(x, z)) continue;   // ragged road edge
    const nrm = terrain.normal(x, z); if (nrm.y < 0.78) continue;
    const clump = 0.55 + 0.45 * Math.abs(Math.sin(x * 0.6 + z * 0.4 + seed)) * (0.7 + 0.6 * clamp(fbm2(x * 0.12, z * 0.12, 3, 4) + 0.5));
    const h = (hMin + (hMax - hMin) * R()) * clump;
    p.set(x, terrain.height(x, z) - 0.02, z);
    q.setFromUnitVectors(up, nrm).multiply(new THREE.Quaternion().setFromAxisAngle(up, R() * 6.28));
    s.set(1, h, 1); m.compose(p, q, s); inst.setMatrixAt(k, m);
    c.set(DARK[(R() * DARK.length) | 0]).convertSRGBToLinear(); base.set([c.r, c.g, c.b], k * 3);
    c.set(TIP[(R() * TIP.length) | 0]).convertSRGBToLinear(); tip.set([c.r, c.g, c.b], k * 3);
    const fq = R(); if (fq < 0.035 && road < 0.1) flowers.push([x, z, h, fq < 0.021 ? '#f4c84a' : '#f6f3ea']);   // 3.5% flowers (kind 3)
    k++;
  }
  inst.count = k; inst.instanceColor = new THREE.InstancedBufferAttribute(tip, 3);
  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  inst.receiveShadow = true; inst.castShadow = false; inst.frustumCulled = false; scene.add(inst);
  // flowers: five-petal heads with an orange eye on a stalk, bobbing in the same wind
  const fl = buildFlowers(scene, terrain, flowers, wind);
  return { mesh: inst, flowers: fl, count: k };
}
function buildFlowers(scene, terrain, list, wind) {
  const petals = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const g = new THREE.CircleGeometry(0.022, 8); g.scale(1, 0.6, 1); g.translate(0.024, 0, 0); g.rotateZ(a); petals.push(g); }
  const eye = new THREE.CircleGeometry(0.011, 8); eye.translate(0, 0, 0.001);
  const head = mergeGeos([...petals]); head.rotateX(-Math.PI / 2 + 0.5);
  const eyeG = eye.clone(); eyeG.rotateX(-Math.PI / 2 + 0.5);
  const mk = (geo, colFn) => {
    const mat = new THREE.MeshLambertMaterial({ color: 0xdcdcdc, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => { hookWind(sh, wind); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + WIND_GLSL).replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float wv = windAt(ip.x, uTime);
      transformed.x += (wv*0.25 + 0.04*sin(uTime*4.0 + ip.z*3.0)) / max(0.2, instanceMatrix[1][1]);`); };
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); const m4 = new THREE.Matrix4(); const c = new THREE.Color();
    list.forEach(([x, z, h, col], i) => { m4.makeTranslation(x, terrain.height(x, z) + h * 0.85, z); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(colFn(col))); });
    im.count = list.length; im.frustumCulled = false; scene.add(im); return im;
  };
  return [mk(head, (col) => col), mk(eyeG, () => '#e8902e')];
}

// ---------------- utility poles with galloping wires (anime-poles) ----------------
export function buildAnimePoles(scene, terrain, wind, { x = 4.8, z0 = -63, z1 = 63, step = 18, height = 8.2, sunSide = -1 } = {}) {
  const wood = new THREE.MeshToonMaterial({ color: 0x5a5a63, gradientMap: toonRamp([0.5, 0.78, 1.0]) });
  const pale = new THREE.MeshToonMaterial({ color: 0xe8e4d8, gradientMap: toonRamp([0.6, 0.85, 1.0]) });
  const poles = [];
  for (let z = z0; z <= z1 + 1e-3; z += step) {
    const g = new THREE.Group(); const y0 = terrain.height(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, height, 10), wood); pole.position.y = height / 2; g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 2.2), wood); arm.position.y = height - 0.45; g.add(arm);
    const tips = [];
    for (const dz of [-0.95, 0, 0.95]) {
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.2, 8), pale); ins.position.set(0, height - 0.28, dz); g.add(ins);
      tips.push(V(0, height - 0.17, dz));
    }
    g.position.set(x, y0 - 0.05, z); g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(g); poles.push({ g, tips, ph: z * 0.37 });
  }
  // wires: one span per pole pair and insulator, a cubic whose control points sag and slide on their own phases
  const N = 24, wires = [];
  const wmat = new THREE.LineBasicMaterial({ color: 0x23252c });
  for (let i = 0; i + 1 < poles.length; i++) for (let w = 0; w < 3; w++) {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 3), 3));
    const line = new THREE.Line(geo, wmat); line.frustumCulled = false; scene.add(line);
    wires.push({ line, a: poles[i], b: poles[i + 1], w, ph: i * 1.7 + w * 0.9 });
  }
  const A = V(), B = V(), P = V();
  const update = (t) => {
    for (const p of poles) { const G = wind.at(p.g.position.x, t); p.g.rotation.x = 0.006 * (G - 0.22) * Math.sin(t * 0.9 + p.ph) + 0.003 * Math.sin(t * 0.6 + p.ph); p.g.updateMatrixWorld(true); }
    for (const W of wires) {
      A.copy(W.a.tips[W.w]).applyMatrix4(W.a.g.matrixWorld); B.copy(W.b.tips[W.w]).applyMatrix4(W.b.g.matrixWorld);
      const G = wind.at(A.x, t), pos = W.line.geometry.attributes.position;
      const sag = 0.55 + 0.05 * Math.sin(t * 1.2 + W.ph), sw = (0.06 + 0.12 * Math.max(0, G - 0.22));
      for (let k = 0; k <= N; k++) {
        const u = k / N, e = 4 * u * (1 - u);
        P.lerpVectors(A, B, u); P.y -= sag * e;
        P.x += sw * e * Math.sin(t * 1.3 + W.ph + u * 3.1) + sw * 0.6 * e;             // a slow wave runs along the span, pushed downwind
        P.y += sw * 0.35 * e * Math.sin(t * 1.1 + W.ph * 1.3 + u * 4.0);
        pos.setXYZ(k, P.x, P.y, P.z);
      }
      pos.needsUpdate = true;
    }
  };
  update(0);
  return { poles, wires, update };
}

// minimal geometry merge (same attributes, indexed)
function mergeGeos(list) {
  const out = new THREE.BufferGeometry(); const names = ['position', 'normal', 'uv'];
  let vtx = 0; const idx = [], data = Object.fromEntries(names.map((n) => [n, []]));
  for (const g of list) {
    for (const n of names) data[n].push(...g.attributes[n].array);
    const gi = g.index ? g.index.array : [...Array(g.attributes.position.count).keys()];
    for (const i of gi) idx.push(i + vtx); vtx += g.attributes.position.count;
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
  out.setIndex(idx); return out;
}

// ---------------- far hills: layered, hazy, bluer with distance (anime-scenes "far hills") ----------------
export function buildAnimeHills(scene, { center = [0, 0] } = {}) {
  const ranges = [
    { d: 520, h: 95, near: '#6f9a74', far: '#a9c4c9', seed: 4, arc: [-2.2, 2.4] },
    { d: 820, h: 170, near: '#7f9fb4', far: '#b7cbdc', seed: 7, arc: [-2.6, 2.8] },
    { d: 1250, h: 300, near: '#97aecb', far: '#c6d4e6', seed: 11, arc: [-3.14, 3.14] },
  ];
  const group = new THREE.Group();
  ranges.forEach((r, ri) => {
    const segA = 260, segR = 12, P = [], C = [], I = [];
    const cn = new THREE.Color(r.near), cf = new THREE.Color(r.far), top = new THREE.Color('#eef2ea');
    for (let i = 0; i <= segA; i++) {
      const a = r.arc[0] + (r.arc[1] - r.arc[0]) * i / segA;
      const crest = r.h * (0.55 + 0.45 * (0.5 + 0.5 * fbm2(a * 2.2, ri * 3.1, 4, r.seed))) ;
      for (let j = 0; j <= segR; j++) {
        const t = j / segR, rr = r.d + (t - 0.5) * r.d * 0.25;
        const h = crest * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.8) - 30;
        P.push(center[0] + Math.cos(a) * rr, h, center[1] + Math.sin(a) * rr);
        const k = clamp(h / Math.max(1, crest));
        const c = cf.clone().lerp(cn, 0.35 + 0.4 * (1 - t)).lerp(top, Math.pow(k, 3) * 0.25); C.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < segA; i++) for (let j = 0; j < segR; j++) { const a = i * (segR + 1) + j, b = a + segR + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); m.renderOrder = -4 + ri * -0.1;
    group.add(m);
  });
  scene.add(group); return group;
}
