// Hybrid toon look for the cast (and outlines for props), from the visual reverse-engineering in
// engine/skills/visual-quality/SKILL.md:
//   * toon shading: an almost flat colour with one soft terminator band and a slightly cool shadow (no sheen,
//     no clearcoat, no env reflections) so heads stay cream and clothes stay clean;
//   * ink outlines of the same on-screen width on every part: a back-face shell pushed out along *smoothed*
//     normals in clip space (so boxes and capsules get no gaps), thinning with distance so a far crowd is not blobs.
// Environments stay physically based (matlib / prison / sets); only the cast and outlined props use this.
import * as THREE from 'three';

export const INK = 0x1c1c34;
// shared by every outline material: the drawing-buffer height (set by boot.js) so widths are given at 1920 px
export const OUTLINE_U = { uScale: { value: 1 }, uAspect: { value: 9 / 16 } };

const RAMPS = new Map();
// a soft 3-step ramp: shade (lo, slightly cool), a half-tone, full light. Linear filtering softens the steps.
export function toonRamp(lo = 0.74, cool = [0.95, 0.95, 1.06]) {
  const key = lo + ':' + cool; if (RAMPS.has(key)) return RAMPS.get(key);
  const mid = (lo + 1) / 2, px = [lo, lo, mid, 1, 1].map((v, i) => [v * (i < 2 ? cool[0] : 1), v * (i < 2 ? cool[1] : 1), v * (i < 2 ? cool[2] : 1)]);
  const d = new Uint8Array(px.length * 4); px.forEach((c, i) => { d.set([...c.map((x) => Math.min(255, Math.round(x * 255))), 255], i * 4); });
  const t = new THREE.DataTexture(d, px.length, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  RAMPS.set(key, t); return t;
}

const CONV = new Map();
// physically based material -> toon material (colour, maps, side and blending kept; bump softened)
export function toonMat(m, o = {}) {
  if (CONV.has(m)) return CONV.get(m);
  const t = new THREE.MeshToonMaterial({
    color: o.color ?? m.color, map: m.map ?? null, gradientMap: toonRamp(o.lo ?? 0.74), side: m.side,
    transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, depthWrite: m.depthWrite,
    polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits,
    bumpMap: m.bumpMap ?? null, bumpScale: (m.bumpScale ?? 1) * 0.35, normalMap: m.normalMap ?? null,
    emissive: m.emissive ?? 0x000000, emissiveMap: m.emissiveMap ?? null, emissiveIntensity: m.emissiveIntensity ?? 1,
  });
  if (m.normalMap) t.normalScale = m.normalScale.clone().multiplyScalar(0.4);
  t.name = (m.name || '') + ':toon'; CONV.set(m, t); return t;
}

// averaged per-position normals in an extra attribute, so the outline shell never splits at hard edges
export function smoothNormals(geo) {
  if (geo.attributes.onormal) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal; if (!p) return geo;
  if (!n) geo.computeVertexNormals();
  const N = geo.attributes.normal, acc = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = acc.get(k) || [0, 0, 0]; a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); acc.set(k, a); }
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const a = acc.get(key(i)), l = Math.hypot(a[0], a[1], a[2]) || 1; out[i * 3] = a[0] / l; out[i * 3 + 1] = a[1] / l; out[i * 3 + 2] = a[2] / l; }
  geo.setAttribute('onormal', new THREE.BufferAttribute(out, 3)); return geo;
}

const OUTM = new Map();
// px: width at a 1920-px-tall frame for something ~near (full width within `near` metres, thinning beyond)
export function outlineMat(px = 8, color = INK, near = 7) {
  const key = px + ':' + color + ':' + near; if (OUTM.has(key)) return OUTM.get(key);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, toneMapped: false,
    uniforms: { uPx: { value: px }, uNear: { value: near }, uColor: { value: new THREE.Color(color) }, ...OUTLINE_U },
    vertexShader: `attribute vec3 onormal; uniform float uPx, uNear, uScale, uAspect;
      void main(){
        vec4 lp = vec4(position, 1.0); vec3 ln = onormal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp; ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 clip = projectionMatrix * modelViewMatrix * lp;
        vec3 vn = normalize(normalMatrix * ln);
        vec2 d = (projectionMatrix * vec4(vn, 0.0)).xy; d.x *= uAspect; float l = length(d);
        d = l > 1e-5 ? d / l : vec2(0.0); d.x /= uAspect;
        float px = uPx * uScale * clamp(uNear / max(clip.w, 0.01), 0.3, 1.0);
        clip.xy += d * px * 2.0 / (1920.0 * uScale) * clip.w;
        clip.z += 0.00002 * clip.w;
        gl_Position = clip; }`,
    fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
  });
  m.userData.isOutline = true; OUTM.set(key, m); return m;
}

const isInk = (m) => m && m.isMeshBasicMaterial && m.color && m.color.getHex() < 0x404050;
// toon-shade a character (or any group) and give every visible part one consistent ink outline
//   o.px      outline width at 1920 px (default 5)
//   o.toon    convert PBR materials to toon (default true); metal (>0.5), glass (transmission) and see-through stay PBR
//   o.minR    skip outlines on parts smaller than this radius in metres (buttons, rivets)
//   o.head    colour override for the head material (cream)
export function inkify(root, o = {}) {
  const px = o.px ?? 8, minR = o.minR ?? 0.012, meshes = [];
  root.updateMatrixWorld(true);
  root.traverse((m) => { if (m.isMesh && !m.userData.isOutline && (!m.isInstancedMesh || o.instanced)) meshes.push(m); });
  const ws = new THREE.Vector3();
  for (const m of meshes) {
    const mat = m.material; if (Array.isArray(mat)) continue;
    // the old scaled-hull outlines: replaced by the shell below
    if (mat.side === THREE.BackSide && isInk(mat) && !m.userData.keep) { m.visible = false; m.userData.oldHull = true; continue; }
    if (o.toon !== false && (mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) && !(mat.metalness > 0.5) && !(mat.transmission > 0) && !(mat.transparent && mat.opacity < 0.9) && !mat.userData.keepPBR) {
      m.material = toonMat(mat, { lo: m.userData.toonLo ?? o.lo, color: m.userData.toonColor });
    }
    if (m.userData.noOutline || isInk(mat) || m.material.transparent) continue;
    const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    m.getWorldScale(ws); const r = g.boundingSphere.radius * Math.max(ws.x, ws.y, ws.z); if (r < minR) continue;
    if (!g.boundingBox) g.computeBoundingBox(); const bs = g.boundingBox.getSize(new THREE.Vector3()); if (Math.min(bs.x * ws.x, bs.y * ws.y, bs.z * ws.z) < 0.004) continue;   // flat cards and decals
    smoothNormals(g);
    const om = outlineMat(m.userData.outlinePx ?? px, o.color ?? INK, o.near ?? 7);
    const sh = m.isInstancedMesh ? Object.assign(new THREE.InstancedMesh(g, om, m.count), { instanceMatrix: m.instanceMatrix }) : new THREE.Mesh(g, om);
    sh.userData.isOutline = true; sh.castShadow = false; sh.receiveShadow = false; sh.raycast = () => {}; sh.frustumCulled = m.frustumCulled;
    m.add(sh);
  }
  return root;
}
