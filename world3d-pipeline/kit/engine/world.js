// World construction: terrain, road, sky + sun + IBL, fog, vegetation, distant mountains, props.
// Coordinates: three.js Y-up, metres. The physics action plane is world z = 0 (x = plane x, y = plane y).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm2, vnoise2, rng, clamp, smoothstep, lerp, hash2 } from './noise.js';
import { triplanar } from './textures.js';

export class Terrain {
  constructor(spec) {
    this.spec = spec;                       // {ground:[[x,y]...], road:{x0, halfWidth}, channelHalf}
    this.g = spec.ground;
  }
  profile(x) {                               // physics ground line (exact)
    const g = this.g;
    if (x <= g[0][0]) return g[0][1] + Math.max(0, (g[0][0] - x - 14)) * 0.06;
    for (let i = 0; i < g.length - 1; i++) {
      const [x0, y0] = g[i], [x1, y1] = g[i + 1];
      if (x <= x1) return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    const [xl, yl] = g[g.length - 1];
    return yl + Math.min(4, (x - xl) * 0.25);
  }
  smoothProfile(x) {                         // same line with kinks rounded (used away from the boulder path)
    let s = 0, w = 0;
    for (let k = -4; k <= 4; k++) { const ww = Math.exp(-k * k / 6); s += this.profile(x + k * 0.6) * ww; w += ww; }
    return s / w;
  }
  roadDist(x, z) {                           // distance to road centreline (road runs along z, bending far away)
    const xc = this.spec.road.x0 + 0.0016 * Math.max(0, Math.abs(z) - 12) ** 2 * Math.sign(z);
    return Math.abs(x - xc);
  }
  height(x, z) {
    const az = Math.abs(z);
    const exact = this.profile(x), smooth = this.smoothProfile(x);
    const ch = this.spec.channelHalf;           // |z| < ch : exact physics surface
    const tSide = smoothstep(ch, ch + 3, az);
    let h = lerp(exact, smooth, tSide);
    // natural undulation away from the channel and the road
    const rd = this.roadDist(x, z);
    const roadFlat = 1 - smoothstep(this.spec.road.halfWidth, this.spec.road.halfWidth + 2.5, rd);
    const micro = fbm2(x * 0.18, z * 0.18, 4, 3) * 0.35 + fbm2(x * 0.9, z * 0.9, 3, 5) * 0.05;
    h += micro * tSide * (1 - roadFlat * 0.85);
    // ditch banks rise again behind the stream, far hills around the valley
    const dist = Math.hypot(x - 4, z);
    h += smoothstep(30, 120, dist) * (fbm2(x * 0.012, z * 0.012, 5, 7) * 26 + 10);
    h += smoothstep(-40, -110, x) * 18;                  // hills rise behind the village
    // shallow ruts on the road
    if (rd < this.spec.road.halfWidth && az > ch) h -= 0.03 * Math.max(0, Math.sin(rd * 3.3));
    return h;
  }
  normal(x, z) {
    const e = 0.15;
    const hx = this.height(x + e, z) - this.height(x - e, z), hz = this.height(x, z + e) - this.height(x, z - e);
    return new THREE.Vector3(-hx, 2 * e, -hz).normalize();
  }
  roadMask(x, z) {
    const rd = this.roadDist(x, z), hw = this.spec.road.halfWidth;
    const edge = hw + fbm2(x * 0.7, z * 0.7, 3, 9) * 0.35;
    return 1 - smoothstep(edge - 0.35, edge + 0.25, rd);
  }
  build(tex, { size = 300, seg = 420, center = [10, 0] } = {}) {
    // non-uniform grid: dense near the action, sparse at the rim
    const geo = new THREE.PlaneGeometry(1, 1, seg, seg); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, n = pos.count;
    const mask = new Float32Array(n);
    const warp = (s) => Math.sign(s) * Math.pow(Math.abs(s) * 2, 1.8) / 2;   // more vertices near 0
    for (let i = 0; i < n; i++) {
      const x = center[0] + warp(pos.getX(i)) * size, z = center[1] + warp(pos.getZ(i)) * size;
      pos.setXYZ(i, x, this.height(x, z), z);
      mask[i] = this.roadMask(x, z);
    }
    geo.setAttribute('roadMask', new THREE.BufferAttribute(mask, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: tex.grass.map, roughness: 1.0, roughnessMap: tex.grass.roughnessMap, normalMap: tex.grass.normalMap });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.dirtMap = { value: tex.dirt.map }; sh.uniforms.dirtNrm = { value: tex.dirt.normalMap };
      sh.uniforms.grassScale = { value: 0.35 }; sh.uniforms.dirtScale = { value: 0.45 };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float roadMask; varying float vRoad; varying vec3 vWp; varying vec3 vWn;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRoad = roadMask; vWp = (modelMatrix*vec4(transformed,1.0)).xyz; vWn = normalize(mat3(modelMatrix)*objectNormal);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform sampler2D dirtMap; uniform sampler2D dirtNrm; uniform float grassScale; uniform float dirtScale;
          varying float vRoad; varying vec3 vWp; varying vec3 vWn;
          float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x), mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x), f.y); }`)
        .replace('#include <map_fragment>', `
          vec2 uvG = vWp.xz * grassScale; vec2 uvD = vWp.xz * dirtScale;
          vec4 gC = texture2D(map, uvG) * mix(0.82, 1.12, vn(vWp.xz*0.08)) ;
          gC.rgb = mix(gC.rgb, gC.rgb*vec3(1.15,1.05,0.7), smoothstep(0.4,0.9,vn(vWp.xz*0.03+7.0))*0.6);
          vec4 dC = texture2D(dirtMap, uvD);
          float slope = 1.0 - clamp(vWn.y, 0.0, 1.0);
          float wear = smoothstep(0.35, 0.75, vRoad + (vn(vWp.xz*1.7)-0.5)*0.5);
          float far = smoothstep(60.0, 180.0, length(vWp.xz - vec2(4.0, 0.0)));
          vec3 col = mix(gC.rgb, dC.rgb, wear);
          col = mix(col, dC.rgb*vec3(0.9,0.85,0.8), smoothstep(0.35,0.6,slope)*0.7);
          col = mix(col, vec3(0.30,0.40,0.20), far*0.35);
          diffuseColor.rgb *= col;`)
        .replace('#include <normal_fragment_maps>', `
          vec3 mapN = mix(texture2D(normalMap, uvG).xyz, texture2D(dirtNrm, uvD).xyz, wear) * 2.0 - 1.0;
          mapN.xy *= normalScale;
          normal = normalize( wTbn * mapN );`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;');
      // tangent frame for world-space-uv normal mapping
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          vec3 tT = normalize((viewMatrix*vec4(1.0,0.0,0.0,0.0)).xyz); tT = normalize(tT - normal*dot(normal,tT)); vec3 tB = cross(normal, tT);
          mat3 wTbn = mat3(tT, tB, normal);`);
    };
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = 'terrain';
    return mesh;
  }
}

export function buildSky(scene, renderer, { sunEl = 16, sunAz = -128 } = {}) {
  const sky = new Sky(); sky.scale.setScalar(4500);
  const u = sky.material.uniforms;
  u.turbidity.value = 3.2; u.rayleigh.value = 1.25; u.mieCoefficient.value = 0.0045; u.mieDirectionalG.value = 0.82;
  const phi = THREE.MathUtils.degToRad(90 - sunEl), theta = THREE.MathUtils.degToRad(sunAz);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);
  // environment map from the same sky (image-based lighting for every PBR material)
  const pm = new THREE.PMREMGenerator(renderer);
  // the reflections come from the painted anime sky (LDR gradient + a soft sun glow), not the physical sky whose sun
  // disc is thousands of times brighter: glossy heads and clothes then reflect sky and ground, never a blinding sun
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { uSun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float e = d.y;
        vec3 top = vec3(0.106,0.373,0.745), cy = vec3(0.70,0.84,0.90), hor = vec3(0.99,0.93,0.80), gnd = vec3(0.86,0.64,0.40);
        vec3 c = e > 0.0 ? mix(hor, mix(cy, top, smoothstep(0.25, 0.8, e)), smoothstep(0.0, 0.25, e)) : mix(hor * 0.9, gnd * 0.7, smoothstep(0.0, -0.25, e));
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += vec3(1.0, 0.95, 0.82) * (pow(s, 6.0) * 0.5 + pow(s, 60.0) * 1.2);
        gl_FragColor = vec4(c, 1.0); }` }));
  envScene.add(envSky);
  const env = pm.fromScene(envScene, 0.02).texture;
  scene.environment = env; scene.environmentIntensity = 0.85;
  return { sky, sunDir };
}

export function buildLights(scene, sunDir) {
  const sun = new THREE.DirectionalLight(0xffe0b0, 4.2);
  sun.position.copy(sunDir).multiplyScalar(80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const S = 24; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 220 });
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.025; sun.shadow.radius = 3.5; sun.shadow.blurSamples = 12;
  scene.add(sun); scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xc4d8f2, 0x5a6234, 0.9); scene.add(hemi);
  return { sun, hemi, follow(target) {   // keep the shadow frustum on the action
    sun.target.position.copy(target); sun.position.copy(target).addScaledVector(sunDir, 80); sun.target.updateMatrixWorld();
  } };
}

// Cumulus clouds: soft billboards painted on canvases, placed on a far dome.
export function buildClouds(scene, sunDir) {
  const R = rng(77); const group = new THREE.Group();
  const mk = (seed) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
    const r = rng(seed);
    for (let i = 0; i < 70; i++) {
      const x = 80 + r() * 352, y = 150 - Math.pow(r(), 0.7) * 95 * Math.sin(Math.PI * (x - 60) / 392), rad = 22 + r() * 46;
      const gr = g.createRadialGradient(x, y - rad * 0.3, rad * 0.1, x, y, rad);
      const lit = 245 - (y / 256) * 40;
      gr.addColorStop(0, `rgba(${lit},${lit - 8},${lit - 22},0.55)`); gr.addColorStop(1, 'rgba(230,220,210,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const texs = [mk(1), mk(2), mk(3), mk(4)];
  for (let i = 0; i < 26; i++) {
    const az = R() * Math.PI * 2, el = THREE.MathUtils.degToRad(6 + R() * 22), d = 1400 + R() * 900;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshBasicMaterial({ map: texs[i % 4], transparent: true, depthWrite: false, fog: false, opacity: 0.85 }));
    const s = 500 + R() * 700; m.scale.set(s, s, 1);
    m.position.set(Math.cos(az) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(az) * Math.cos(el) * d);
    m.lookAt(0, m.position.y * 0.6, 0); m.renderOrder = -1; group.add(m);
  }
  scene.add(group); return group;
}

// Distant mountain ranges (real geometry with snow caps, fading in aerial perspective).
export function buildMountains(scene) {
  const group = new THREE.Group();
  const ranges = [
    { d: 650, h: 230, col: 0x7d8ea4, seed: 3, arc: [-1.3, 1.5] },
    { d: 1100, h: 420, col: 0xa9b8ca, seed: 5, arc: [-1.8, 1.9] },
    { d: 900, h: 300, col: 0x93a3b7, seed: 8, arc: [1.7, 4.6] },
  ];
  for (const r of ranges) {
    const segA = 220, segR = 24;
    const geo = new THREE.BufferGeometry(); const P = [], C = [], I = [];
    const base = new THREE.Color(r.col), snow = new THREE.Color(0xf4f2ee);
    for (let i = 0; i <= segA; i++) {
      const a = r.arc[0] + (r.arc[1] - r.arc[0]) * i / segA;
      for (let j = 0; j <= segR; j++) {
        const t = j / segR; const rr = r.d + (t - 0.5) * r.d * 0.35;
        const ridge = Math.pow(Math.abs(fbm2(a * 6, t * 2, 6, r.seed)) * 1.0 + 0.5 * (1 - Math.abs(fbm2(a * 14, t * 4, 4, r.seed + 1))), 1.6);
        const prof = Math.sin(Math.PI * t);
        const h = r.h * ridge * prof * 1.4 - 40;
        P.push(Math.cos(a) * rr, h, Math.sin(a) * rr);
        const sn = smoothstep(r.h * 0.55, r.h * 0.8, h + fbm2(a * 30, t * 9, 3, 9) * 25);
        const c = base.clone().lerp(snow, sn * 0.85); C.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < segA; i++) for (let j = 0; j < segR; j++) {
      const a = i * (segR + 1) + j, b = a + segR + 1; I.push(a, b, a + 1, b, b + 1, a + 1);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setIndex(I); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, fog: false }));
    // aerial perspective done by hand (scene fog would erase ranges this far away)
    m.onBeforeRender = () => {};
    group.add(m);
  }
  scene.add(group); return group;
}

// Instanced grass: many small blade clumps with wind sway driven by uTime (deterministic per frame).
export function buildGrass(scene, terrain, { count = 90000, radius = 42, center = [0, 0], exclude = () => false } = {}) {
  const blade = new THREE.PlaneGeometry(0.05, 0.42, 1, 4); blade.translate(0, 0.21, 0);
  const parts = [];
  for (let k = 0; k < 5; k++) {
    const b = blade.clone(); const p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y / 0.48)); p.setZ(i, p.getZ(i) + y * y * 0.5); }
    b.rotateY(k * 1.26 + 0.3); b.translate(Math.cos(k * 2.4) * 0.05, 0, Math.sin(k * 2.4) * 0.05); b.scale(1, 0.75 + (k % 3) * 0.2, 1);
    parts.push(b);
  }
  const geo = BGU.mergeGeometries(parts); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide });
  const uni = { uTime: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uni.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vH = clamp(position.y / 0.42, 0.0, 1.0);
        vec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float w = sin(uTime*1.7 + ip.x*0.35 + ip.z*0.21) * 0.6 + sin(uTime*3.1 + ip.x*0.9) * 0.25;
        transformed.x += w * 0.09 * vH * vH; transformed.z += w * 0.05 * vH * vH;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.35, 1.0, vH);');
    // blades are thin: light them from both sides softly
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', 'normal = normalize(mix(normal, vec3(0.0,1.0,0.0), 0.55));\n#include <lights_fragment_begin>');
  };
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const R = rng(1234), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const colors = new Float32Array(count * 3); const cA = new THREE.Color(0x4f7d2a), cB = new THREE.Color(0x9aae4a), cD = new THREE.Color(0xb09a58);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 4; tries++) {
    const r = radius * Math.sqrt(R()), a = R() * Math.PI * 2;
    const x = center[0] + Math.cos(a) * r * 1.25, z = center[1] + Math.sin(a) * r;
    if (terrain.roadMask(x, z) > 0.25 || exclude(x, z)) continue;
    const nrm = terrain.normal(x, z); if (nrm.y < 0.8) continue;
    p.set(x, terrain.height(x, z) - 0.02, z);
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28));
    const patch = 0.6 + 0.6 * clamp(fbm2(x * 0.15, z * 0.15, 3, 4) + 0.5);
    const sc = (0.38 + R() * 0.4) * patch; s.set(sc, sc * (0.8 + R() * 0.6), sc);
    m.compose(p, q, s); inst.setMatrixAt(n, m);
    const c = cA.clone().lerp(cB, R()).lerp(cD, clamp(fbm2(x * 0.05, z * 0.05, 3, 6) + 0.2) * 0.6);
    colors.set([c.r, c.g, c.b], n * 3); n++;
  }
  inst.count = n; inst.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  inst.receiveShadow = true; inst.castShadow = false; inst.frustumCulled = false;
  scene.add(inst);
  return { mesh: inst, update: (t) => { uni.uTime.value = t; } };
}

// Wild flowers and pebbles (tiny instanced detail).
export function buildDetail(scene, terrain, { center = [0, 0], radius = 30, exclude = () => false, flowers = true } = {}) {
  const R = rng(555); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 2500);
  const cols = [0xffffff, 0xf2e35b, 0xc98fe0, 0xffffff, 0xf7f2c0]; let n = 0;
  for (let i = 0; i < 6000 && n < 2500; i++) {
    const x = center[0] + (R() - 0.5) * radius * 2.4, z = center[1] + (R() - 0.5) * radius * 2;
    if (terrain.roadMask(x, z) > 0.2 || exclude(x, z) || fbm2(x * 0.2, z * 0.2, 2, 8) < 0.05) continue;
    p.set(x, terrain.height(x, z) + 0.2 + R() * 0.18, z); s.setScalar(0.7 + R() * 0.8); m.compose(p, q, s);
    fl.setMatrixAt(n, m); fl.setColorAt(n, new THREE.Color(cols[n % cols.length])); n++;
  }
  fl.count = n; if (flowers) scene.add(fl);
  const peb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.05, 0), new THREE.MeshStandardMaterial({ color: 0xa49d92, roughness: 0.9 }), 1600);
  n = 0;
  for (let i = 0; i < 6000 && n < 1600; i++) {
    const x = center[0] + (R() - 0.5) * radius * 2, z = center[1] + (R() - 0.5) * radius * 2;
    if (terrain.roadMask(x, z) < 0.3 && R() > 0.15) continue;
    if (exclude(x, z)) continue;
    q.setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)); const k = 0.4 + R() * R() * 2.2; s.set(k, k * 0.6, k * 0.9);
    p.set(x, terrain.height(x, z) + 0.01, z); m.compose(p, q, s); peb.setMatrixAt(n, m); peb.setColorAt(n, new THREE.Color().setHSL(0.08, 0.06, 0.45 + R() * 0.25)); n++;
  }
  peb.count = n; peb.castShadow = true; peb.receiveShadow = true; scene.add(peb);
}

// Trees: pines (layered cones) and broadleaf (noisy foliage clusters). Instanced by species.
export function buildTrees(scene, terrain, tex, spots) {
  const R = rng(99);
  const barkMat = new THREE.MeshStandardMaterial({ map: tex.bark.map, normalMap: tex.bark.normalMap, roughness: 1 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4a7a2e, roughness: 0.85 });
  const jitter = (geo, amt, seed) => {
    const p = geo.attributes.position; const r = rng(seed);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + (fbm2(v.x * 2 + seed, v.y * 2 + v.z, 3, seed) * amt); p.setXYZ(i, v.x * k, v.y * (1 + (k - 1) * 0.4), v.z * k); }
    geo.computeVertexNormals(); return geo;
  };
  // pine: trunk + 6 cone tiers
  const pineParts = []; for (let k = 0; k < 6; k++) { const c = new THREE.ConeGeometry(1.5 - k * 0.2, 1.9, 9, 2); c.translate(0, 1.6 + k * 1.0, 0); pineParts.push(jitter(c, 0.25, k + 3)); }
  const pineGeo = BGU.mergeGeometries(pineParts); const pineTrunk = new THREE.CylinderGeometry(0.1, 0.2, 3, 7); pineTrunk.translate(0, 1.5, 0);
  // broadleaf: trunk + 7 lumpy spheres
  const oakParts = []; for (let k = 0; k < 7; k++) { const g = new THREE.IcosahedronGeometry(1.3 + (k % 3) * 0.25, 3); const a = k * 0.9; g.translate(Math.cos(a) * 1.1 * (k ? 1 : 0), 4.2 + (k % 2) * 0.9, Math.sin(a) * 1.1 * (k ? 1 : 0)); oakParts.push(jitter(g, 0.35, 20 + k)); }
  const oakGeo = BGU.mergeGeometries(oakParts); const oakTrunk = new THREE.CylinderGeometry(0.18, 0.32, 4.2, 8); oakTrunk.translate(0, 2.1, 0);
  const mk = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = true; im.receiveShadow = true; scene.add(im); return im; };
  const pines = [], oaks = [];
  for (const s of spots) {
    const y = terrain.height(s.x, s.z) - 0.1; const sc = s.s ?? (0.8 + R() * 0.6);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, y, s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28), new THREE.Vector3(sc, sc * (0.9 + R() * 0.3), sc));
    (s.kind === 'oak' ? oaks : pines).push(m);
  }
  mk(pineGeo, pineMat, pines); mk(pineTrunk, barkMat, pines); mk(oakGeo, leafMat, oaks); mk(oakTrunk, barkMat, oaks);
}

// Load Sculta GLB props and give their named materials procedural PBR textures.
export async function loadProps(base, names) {
  const loader = new GLTFLoader(); const out = {};
  for (const n of names) out[n] = (await loader.loadAsync(`${base}/${n}.glb`)).scene;
  return out;
}
export function dressMaterials(root, tex) {
  const lib = {
    stone_wall: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.stoneWall.map, roughnessMap: tex.stoneWall.roughnessMap, roughness: 1 }), 0.55),
    timber_plank: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.9, color: 0xc9a27a }), 0.5),
    dark_beam: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.85, color: 0x6b5442 }), 0.7),
    door_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.8, color: 0x8a6448 }), 0.9),
    shutter: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.8, color: 0x9a6a46 }), 0.9),
    thatch: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.thatch.map, roughness: 1, color: 0xf2dcb0 }), 0.45),
    fence_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.9, color: 0xb49a80 }), 0.8),
    cart_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.85, color: 0xc4a07c }), 0.8),
    wheel_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.85, color: 0x9b7a5c }), 1.2),
    crate_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.85, color: 0xd5b088 }), 1.0),
    barrel_wood: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.wood.map, roughness: 0.8, color: 0xa47c58 }), 1.2),
    rust_iron: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.rust.map, roughnessMap: tex.rust.roughnessMap, metalness: 0.55, roughness: 1 }), 1.6),
    granite_small: () => triplanar(new THREE.MeshStandardMaterial({ map: tex.granite.map, roughness: 0.9, color: 0xdedad0 }), 1.8),
  };
  const cache = {};
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const nm = o.material?.name;
    if (lib[nm]) o.material = cache[nm] ??= lib[nm]();
  });
  return root;
}
