// Deterministic particle VFX (pure functions of time, safe for out-of-order frame rendering).
import * as THREE from 'three';
import { rng, clamp, fbm2 } from './noise.js';

function softSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}

export class Dust {
  // events: [{t, p:Vector3, n, speed, up, size, life, color}]
  constructor(scene, max = 6000) {
    this.events = []; this.max = max;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: softSprite() }, scale: { value: 1 } },
      vertexShader: `attribute float size; attribute vec4 color; varying vec4 vC; uniform float scale;
        void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_PointSize = size*scale/(-mv.z); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a*t.a); if(gl_FragColor.a<0.004) discard; }` });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.renderOrder = 5; scene.add(this.points);
    this.mat = mat;
  }
  burst(t, p, o = {}) { this.events.push({ t, p: p.clone(), n: o.n ?? 120, speed: o.speed ?? 2.5, up: o.up ?? 1.2, size: o.size ?? 0.9, life: o.life ?? 2.6, color: new THREE.Color(o.color ?? 0xb59a78), dir: o.dir || null, seed: this.events.length * 97 + 13 }); }
  update(t, viewportH) {
    this.mat.uniforms.scale.value = viewportH * 0.9;
    let k = 0;
    for (const e of this.events) {
      const age = t - e.t; if (age < 0 || age > e.life) continue;
      const R = rng(e.seed);
      for (let i = 0; i < e.n && k < this.max; i++) {
        const a = R() * Math.PI * 2, sp = e.speed * (0.25 + R() * 0.9), upv = e.up * (0.2 + R());
        let vx = Math.cos(a) * sp, vz = Math.sin(a) * sp; if (e.dir) { vx += e.dir.x * e.speed; vz += e.dir.z * e.speed; }
        const delay = R() * 0.25, ag = Math.max(0, age - delay); if (age < delay) continue;
        const drag = (1 - Math.exp(-2.2 * ag)) / 2.2;           // exponential air drag
        const x = e.p.x + vx * drag + 0.25 * ag, z = e.p.z + vz * drag;
        const y = e.p.y + upv * drag - 0.15 * ag * ag + 0.1 * ag + R() * 0.2;
        const life = ag / (e.life - delay);
        this.pos.set([x, Math.max(e.p.y - 0.2, y), z], k * 3);
        const al = clamp(Math.min(ag * 6, 1) * (1 - life) * 0.55);
        const sh = 0.85 + R() * 0.3; this.col.set([e.color.r * sh, e.color.g * sh, e.color.b * sh, al], k * 4);
        this.size[k] = e.size * (0.6 + R() * 0.8) * (1 + ag * 1.6);
        k++;
      }
    }
    this.points.geometry.setDrawRange(0, k);
    for (const a of ['position', 'color', 'size']) this.points.geometry.attributes[a].needsUpdate = true;
  }
}

// Sun-lit dust motes floating around the action (gives volume to the light).
export class Motes {
  constructor(scene, center, n = 500, R = 7) {
    const r = rng(4242); this.base = []; this.n = n; this.center = center;
    for (let i = 0; i < n; i++) this.base.push([(r() - 0.5) * 2 * R, r() * 3.2, (r() - 0.5) * 2 * R, r() * 100]);
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.018, color: 0xffe9c4, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, map: softSprite() }));
    this.points.frustumCulled = false; scene.add(this.points);
  }
  update(t) {
    for (let i = 0; i < this.n; i++) {
      const [x, y, z, s] = this.base[i];
      this.pos.set([this.center.x + x + Math.sin(t * 0.3 + s) * 0.4 + t * 0.05, this.center.y + y + Math.sin(t * 0.21 + s * 2) * 0.25, this.center.z + z + Math.cos(t * 0.27 + s) * 0.4], i * 3);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
}

// Hot sparks (ricochets, impacts): additive streak points with gravity, pure function of time.
export class Sparks {
  constructor(scene, max = 1500) {
    this.events = []; this.max = max;
    const g = new THREE.BufferGeometry(); this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: softSprite() }));
    this.points.frustumCulled = false; this.points.renderOrder = 6; scene.add(this.points);
  }
  burst(t, p, n = new THREE.Vector3(0, 1, 0), o = {}) { this.events.push({ t, p: p.clone(), n: n.clone().normalize(), k: o.n ?? 60, speed: o.speed ?? 5, life: o.life ?? 0.6, seed: this.events.length * 31 + 7, color: new THREE.Color(o.color ?? 0xffc060) }); }
  update(t) {
    let k = 0;
    for (const e of this.events) {
      const age = t - e.t; if (age < 0 || age > e.life) continue;
      const R = rng(e.seed);
      for (let i = 0; i < e.k && k < this.max; i++) {
        const d = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().addScaledVector(e.n, 1.3).normalize();
        const sp = e.speed * (0.35 + R()), a = age * (0.7 + R() * 0.5);
        const fade = Math.max(0, 1 - age / (e.life * (0.5 + R() * 0.5)));
        this.pos.set([e.p.x + d.x * sp * a, e.p.y + d.y * sp * a - 4.9 * a * a, e.p.z + d.z * sp * a], k * 3);
        this.col.set([e.color.r * fade * 1.6, e.color.g * fade * 1.4, e.color.b * fade], k * 3); k++;
      }
    }
    this.points.geometry.setDrawRange(0, k); this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// Debris: solid, outlined chunks (bricks, planks, stones) thrown ballistically, bouncing once and settling on the
// ground. A pure function of time like the rest. burst(t, p, {n, kind: brick|plank|stone, dir, speed, up, ground})
import { inkify } from './toon.js';
const DEB = { brick: { geo: () => new THREE.BoxGeometry(0.2, 0.065, 0.095), cols: [0x9b4a2c, 0xb35b3a, 0x8e3a22, 0xc4633a, 0xd4b48c] },
  plank: { geo: () => new THREE.BoxGeometry(0.42, 0.025, 0.1), cols: [0xa07a50, 0x8a6440, 0xb88e5e] },
  stone: { geo: () => new THREE.DodecahedronGeometry(0.045, 0), cols: [0xd3bc96, 0xc2a880, 0xb89c74, 0xe0cca8] } };
export class Debris {
  constructor(scene, max = 90) {
    this.events = []; this.sets = {}; this.max = max; this.scene = scene;
    for (const k in DEB) {
      const m = new THREE.InstancedMesh(DEB[k].geo(), new THREE.MeshStandardMaterial({ roughness: 0.85 }), max);
      m.castShadow = true; m.frustumCulled = false; for (let i = 0; i < max; i++) { m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); m.setColorAt(i, new THREE.Color(DEB[k].cols[i % DEB[k].cols.length])); }
      const G = new THREE.Group(); G.add(m); scene.add(G); inkify(G, { toon: true, px: 5, near: 10, instanced: true, minR: 0 });
      G.traverse((o) => { o.frustumCulled = false; }); this.sets[k] = m;
    }
  }
  burst(t, p, o = {}) { this.events.push({ t, p: p.clone(), n: o.n ?? 18, kind: o.kind ?? 'brick', dir: o.dir ? new THREE.Vector3(...o.dir).normalize() : null, speed: o.speed ?? 3.2, up: o.up ?? 3.5, g0: o.ground ?? p.y, seed: this.events.length * 53 + 11 }); }
  update(t) {
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    const used = {}; for (const k in this.sets) used[k] = 0;
    for (const e of this.events) {
      const age = t - e.t; if (age < 0) continue; const R = rng(e.seed), m = this.sets[e.kind];
      for (let i = 0; i < e.n && used[e.kind] < this.max; i++) {
        const a = R() * Math.PI * 2, sp = e.speed * (0.4 + R() * 0.8);
        let vx = Math.cos(a) * sp * 0.6, vz = Math.sin(a) * sp * 0.6; if (e.dir) { vx += e.dir.x * sp; vz += e.dir.z * sp; }
        const vy = e.up * (0.5 + R() * 0.7), spin = [(R() - 0.5) * 16, (R() - 0.5) * 16, (R() - 0.5) * 16], s0 = 0.7 + R() * 0.6, y0 = e.p.y + R() * 0.4;
        // flight until it lands (y = ground), one damped bounce, then rest
        const tl = (vy + Math.sqrt(vy * vy + 2 * 9.8 * Math.max(0, y0 - e.g0))) / 9.8; let x, y, z, rt;
        if (age < tl) { x = vx * age; z = vz * age; y = y0 + vy * age - 4.9 * age * age; rt = age; }
        else { const b = age - tl, vb = vy * 0.3, tb = 2 * vb / 9.8, bb = Math.min(b, tb), slide = 1 - Math.exp(-3 * b);
          x = vx * tl + vx * 0.25 * slide; z = vz * tl + vz * 0.25 * slide; y = e.g0 + Math.max(0, vb * bb - 4.9 * bb * bb); rt = tl + Math.min(b, 0.6) * 0.5; }
        P.set(e.p.x + x, y + 0.03, e.p.z + z); e3.set(spin[0] * rt, spin[1] * rt, spin[2] * rt); if (age > tl + 0.6) e3.x = e3.z = 0;
        S.setScalar(s0); m.setMatrixAt(used[e.kind]++, M.compose(P, q.setFromEuler(e3), S));
      }
    }
    for (const k in this.sets) { const m = this.sets[k]; for (let i = used[k]; i < this.max; i++) m.setMatrixAt(i, M.makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; }
  }
}

// Cartoon impact burst ("pop"): a jagged white star with an ink rim and radiating speed lines, a camera-facing
// billboard that punches in (0.08 s) and fades (0.35 s). pop(t, p, {size, color})
export class Pops {
  constructor(scene) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), R = rng(77);
    g.translate(128, 128); g.lineCap = 'round';
    g.strokeStyle = '#1c1c34'; g.lineWidth = 7; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + R() * 0.2, r0 = 70 + R() * 10, r1 = 112 + R() * 12; g.beginPath(); g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.stroke(); }
    g.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, r = i % 2 ? 34 : 62 + R() * 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    g.fillStyle = '#fff6dc'; g.fill(); g.lineWidth = 6; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.tex = t; this.events = []; this.scene = scene; this.pool = [];
  }
  pop(t, p, o = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 9; s.visible = false; this.scene.add(s); this.events.push({ t, p: p.clone(), size: o.size ?? 1.1, s }); }
  update(t) {
    for (const e of this.events) { const a = t - e.t, on = a >= 0 && a < 0.45; e.s.visible = on; if (!on) continue;
      const k = Math.min(1, a / 0.08), f = 1 - Math.max(0, (a - 0.12) / 0.33); e.s.position.copy(e.p); e.s.scale.setScalar(e.size * (0.4 + 0.75 * k + 0.15 * (1 - f))); e.s.material.opacity = f; e.s.material.rotation = a * 0.6; }
  }
}
