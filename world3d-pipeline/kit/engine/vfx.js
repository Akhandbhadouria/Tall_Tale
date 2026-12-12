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
