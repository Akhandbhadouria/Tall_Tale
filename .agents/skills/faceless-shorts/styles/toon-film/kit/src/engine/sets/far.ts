// The far layer (toon-sets skill): what sits between the set and the sky. Every reference exterior has one: a ruined
// town with a spire and smoke (refs 8, 9), a smoking city (16), a tower behind the street (17), a tree silhouette
// with a muzzle flash (15). Colour only (layer 1): no ink lines on far things, and the haze tints them towards the
// sky so the top third of the frame is softer than the bottom (the QC's haze check).
import * as THREE from 'three';
import { rng } from '../util';

export type SkylineKind = 'city' | 'ruins' | 'industrial' | 'forest' | 'hills' | 'mesa';

/** A silhouette band on a cylinder arc around a centre: drawn once on a canvas (towers, spires, chimneys, broken walls,
 *  trees), with a few lit windows for night. setTint(sil, haze, k) recolours it per look: k = how far into the haze. */
export class Skyline {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  constructor(o: { kind: SkylineKind; radius: number; height: number; arc?: [number, number]; seed: number; centre?: THREE.Vector3; windows?: number; base?: number }) {
    const r = rng(o.seed);
    const W = 4096, H = 512;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d')!;
    c.fillStyle = '#ffffff';
    const lit: [number, number][] = [];
    const ground = H * 0.97;
    let x = 0;
    while (x < W) {
      const k = r();
      if (o.kind === 'forest' || o.kind === 'hills') {
        const w = o.kind === 'forest' ? 18 + r() * 30 : 200 + r() * 400;
        const h = o.kind === 'forest' ? H * (0.25 + r() * 0.35) : H * (0.15 + r() * 0.25);
        c.beginPath(); c.moveTo(x - w * 0.2, ground);
        if (o.kind === 'forest') { c.lineTo(x + w / 2, ground - h); c.lineTo(x + w * 1.2, ground); }
        else c.quadraticCurveTo(x + w / 2, ground - h * 2, x + w * 1.2, ground);
        c.fill(); x += w * 0.7; continue;
      }
      if (o.kind === 'mesa') {
        // desert buttes (canyon country): steep talus sides, a flat cap with a small notch, gaps of open plain between
        const w = 140 + r() * 380, h = H * (0.18 + r() * 0.42), sl = w * (0.12 + r() * 0.1);
        c.beginPath(); c.moveTo(x, ground);
        c.lineTo(x + sl * 0.6, ground - h * 0.55); c.lineTo(x + sl, ground - h);
        const n = 5;
        for (let i = 1; i < n; i++) c.lineTo(x + sl + ((w - 2 * sl) * i) / n, ground - h * (0.97 + 0.03 * r()) + (i === 2 && k < 0.5 ? h * 0.12 : 0));
        c.lineTo(x + w - sl, ground - h); c.lineTo(x + w - sl * 0.6, ground - h * 0.5); c.lineTo(x + w, ground);
        c.fill(); x += w + r() * 260; continue;
      }
      const w = 30 + r() * (o.kind === 'city' ? 120 : 90);
      let h = H * (o.kind === 'city' ? 0.2 + Math.pow(r(), 2) * 0.7 : 0.1 + r() * 0.3);
      if (o.kind === 'ruins') {
        // broken walls: jagged tops, holes; now and then a church with a spire or a bare chimney
        c.beginPath(); c.moveTo(x, ground);
        for (let i = 0; i <= 6; i++) c.lineTo(x + (w * i) / 6, ground - h * (0.6 + 0.4 * r()));
        c.lineTo(x + w, ground); c.fill();
        if (k < 0.12) { const sw = 26, sh = H * 0.72; c.fillRect(x + w / 2 - sw / 2, ground - sh * 0.7, sw, sh * 0.7); c.beginPath(); c.moveTo(x + w / 2 - sw * 0.7, ground - sh * 0.7); c.lineTo(x + w / 2, ground - sh); c.lineTo(x + w / 2 + sw * 0.7, ground - sh * 0.7); c.fill(); }
        else if (k < 0.2) c.fillRect(x + w * 0.4, ground - h * 1.8, 10, h * 1.8);
        c.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 3; i++) c.fillRect(x + r() * w, ground - h * (0.3 + r() * 0.4), 6 + r() * 10, 8 + r() * 12);
        c.globalCompositeOperation = 'source-over';
      } else if (o.kind === 'industrial') {
        c.fillRect(x, ground - h, w, h);
        if (k < 0.35) c.fillRect(x + w * 0.3, ground - h * 2.1, 12 + r() * 10, h * 2.1);
        if (k > 0.8) { c.beginPath(); c.moveTo(x, ground - h); c.lineTo(x + w / 2, ground - h * 1.25); c.lineTo(x + w, ground - h); c.fill(); }
      } else {
        if (k < 0.08) h = H * 0.92; // a landmark tower
        c.fillRect(x, ground - h, w, h);
        if (r() < 0.4) c.fillRect(x + w * 0.4, ground - h - 30, 4, 30); // an antenna
        if (r() < 0.3) c.fillRect(x + w * 0.15, ground - h - 12, w * 0.7, 12); // a setback
      }
      for (let i = 0; i < (o.windows ?? 0) * 8; i++) lit.push([x + r() * w, ground - r() * h * 0.9]);
      x += w * (0.75 + r() * 0.5);
    }
    c.fillRect(0, ground, W, H - ground);
    const sil = new THREE.CanvasTexture(cv);
    sil.wrapS = THREE.RepeatWrapping;
    const wc = document.createElement('canvas');
    wc.width = W; wc.height = H;
    const w2 = wc.getContext('2d')!;
    w2.fillStyle = '#ffffff';
    for (const [px, py] of lit) w2.fillRect(px, py, 4, 6);
    const win = new THREE.CanvasTexture(wc);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { tSil: { value: sil }, tWin: { value: win }, uSil: { value: new THREE.Color('#5a5868') }, uHaze: { value: new THREE.Color('#c8d0dc') }, uK: { value: 0.5 }, uWin: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D tSil, tWin; uniform vec3 uSil, uHaze; uniform float uK, uWin; varying vec2 vUv;
        void main(){ float a = texture2D(tSil, vUv).a; if (a < 0.02) discard;
          // haze thickens towards the ground line (the low air is thicker): a vertical fade inside the band
          vec3 c = mix(uSil, uHaze, clamp(uK + (1.0 - vUv.y) * 0.25, 0.0, 1.0));
          c += vec3(2.2, 1.4, 0.6) * texture2D(tWin, vUv).r * uWin;
          gl_FragColor = vec4(c, a); }`,
    });
    const [a0, a1] = o.arc ?? [0, Math.PI * 2];
    const g = new THREE.CylinderGeometry(o.radius, o.radius, o.height, 128, 1, true, a0, a1 - a0);
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mat.side = THREE.BackSide;
    this.mesh.position.copy(o.centre ?? new THREE.Vector3()).setY((o.base ?? 0) + o.height / 2);
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 0;
    this.mesh.frustumCulled = false;
  }
  setTint(sil: string, haze: string, k: number, windows = 0) {
    const u = this.mat.uniforms;
    u.uSil.value.set(sil); u.uHaze.value.set(haze); u.uK.value = k; u.uWin.value = windows;
  }
}

// ---------------------------------------------------------------------------------------- smoke
let PUFF: THREE.Texture | null = null;
function puffTex() {
  if (PUFF) return PUFF;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const r = rng(5);
  for (let i = 0; i < 14; i++) {
    const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 50, rad = 18 + r() * 26;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }
  PUFF = new THREE.CanvasTexture(cv);
  return PUFF;
}

/** A rising smoke column (refs 8, 9, 16): puffs born at the base, rising, bending downwind, growing and thinning,
 *  lit on the sun side. Deterministic in t. Colour only. */
export class SmokeColumn {
  readonly group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  constructor(private o: { at: THREE.Vector3; height: number; width: number; wind: THREE.Vector3; color?: string; count?: number; seed: number; rate?: number }) {
    const n = o.count ?? 36;
    const r = rng(o.seed);
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: puffTex(), color: o.color ?? '#5a5258', transparent: true, depthWrite: false, fog: true, rotation: r() * 6.28 });
      const s = new THREE.Sprite(m);
      s.layers.set(1);
      s.userData.ph = i / n + r() * 0.02;
      s.userData.j = new THREE.Vector3(r() - 0.5, 0, r() - 0.5);
      this.group.add(s);
      this.sprites.push(s);
    }
    this.update(0);
  }
  update(t: number) {
    const { o } = this;
    for (const s of this.sprites) {
      const age = (t * (o.rate ?? 0.05) + s.userData.ph) % 1;
      const y = age * o.height;
      const bend = Math.pow(age, 1.6);
      s.position.copy(o.at).addScaledVector(o.wind, bend * o.height).add((s.userData.j as THREE.Vector3).clone().multiplyScalar(o.width * 0.5 * (0.4 + age))).setY(o.at.y + y);
      const size = o.width * (0.5 + 1.8 * age);
      s.scale.set(size, size, 1);
      (s.material as THREE.SpriteMaterial).opacity = Math.min(1, age * 8) * (1 - age) * 0.9;
    }
  }
}

/** Twinkling points (ref 4's glitter, dust in a sunbeam, sparks in a cockpit): additive, colour only. */
export class Sparkles {
  readonly points: THREE.Points;
  constructor(o: { box: THREE.Box3; count: number; size: number; color?: string; seed: number }) {
    const r = rng(o.seed);
    const pos = new Float32Array(o.count * 3);
    const ph = new Float32Array(o.count);
    for (let i = 0; i < o.count; i++) {
      pos[i * 3] = THREE.MathUtils.lerp(o.box.min.x, o.box.max.x, r());
      pos[i * 3 + 1] = THREE.MathUtils.lerp(o.box.min.y, o.box.max.y, r());
      pos[i * 3 + 2] = THREE.MathUtils.lerp(o.box.min.z, o.box.max.z, r());
      ph[i] = r() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uSize: { value: o.size }, uCol: { value: new THREE.Color(o.color ?? '#ffffff') } },
      vertexShader: /* glsl */ `attribute float ph; uniform float uT, uSize; varying float vA;
        void main(){ vec4 mv = modelViewMatrix * vec4(position + vec3(sin(uT * 0.3 + ph), sin(uT * 0.2 + ph * 1.3), 0.0) * 0.05, 1.0);
          vA = pow(0.5 + 0.5 * sin(uT * (2.0 + mod(ph, 3.0)) + ph), 3.0);
          gl_PointSize = uSize * (0.4 + vA) * 300.0 / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `uniform vec3 uCol; varying float vA;
        void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q);
          float star = max(smoothstep(0.5, 0.0, d) * 0.4, max(smoothstep(0.06, 0.0, abs(q.x)) , smoothstep(0.06, 0.0, abs(q.y))) * smoothstep(0.5, 0.1, d));
          gl_FragColor = vec4(uCol * star * vA * 2.0, 1.0); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.layers.set(1);
    this.points.frustumCulled = false;
  }
  update(t: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uT.value = t;
  }
}
