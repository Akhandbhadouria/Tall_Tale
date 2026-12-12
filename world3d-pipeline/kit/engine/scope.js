// Oscilloscope: Lemo-Opuscar's Oscilloscope Math style (.agents/skills/lemo-opuscar/library/styles/oscilloscope-math)
// used as a device inside the 3D world: a tall CRT instrument standing in the set whose phosphor screen draws the
// story's concept. Light, not ink: a beam-green trace with a white-hot core and bloom, a dotted graticule, pale-green
// monospace readouts, amber for measurements only (cursors, angles, dimensions, the verdict). It powers on (dot ->
// line -> picture) when the explanation starts and switches off (picture -> line -> dot) when it ends.
// Same drawing API as Blueprint, so story.js draws the same explainer items on either device.
import * as THREE from 'three';
import { rng, clamp } from './noise.js';
import { Blueprint } from './blueprint.js';
import { ink, metal, INK as INKC } from './matlib.js';

const BEAM = '#4dff88', TEXT = '#8dffb0', HOT = '#e6ffec', AMBER = '#ffb547', SCREEN = '#010402';
const MONO = 'Menlo, "DejaVu Sans Mono", ui-monospace, monospace', SERIF = 'Georgia, "Times New Roman", serif';

export class Scope extends Blueprint {
  constructor(scene, { px = [1200, 2000], screen = [1.08, 1.8], center = new THREE.Vector3(), heading = 0 } = {}) {
    // Blueprint's constructor builds a lying sheet; we only borrow its drawing code, so build our own device here
    super(scene, { px, size: screen, center, device: true });
    this.isScope = true; this.channel = 'beam'; this.power = 0;
    this.bg = this.paintScreen();
    this.Lc = document.createElement('canvas'); this.Lc.width = this.W; this.Lc.height = this.H; this.L = this.Lc.getContext('2d');   // beam light
    this.Tc = document.createElement('canvas'); this.Tc.width = this.W; this.Tc.height = this.H; this.T = this.Tc.getContext('2d');   // text light
    this.out = this.g;   // the composited screen (this.cv -> this.tex)
    // ---- the screen: CRT power on/off squashes the picture into a line, then a dot ----
    const uni = this.uni = { uOn: { value: 0 } };
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, color: 0xffffff });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uOn = uni.uOn;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uOn;')
        .replace('#include <map_fragment>', `
          float sx = max(0.004, smoothstep(0.0, 0.32, uOn)), sy = max(0.0035, smoothstep(0.3, 1.0, uOn));
          vec2 q = (vMapUv - 0.5) / vec2(sx, sy) + 0.5;
          vec4 sampledDiffuseColor = texture2D(map, clamp(q, 0.0, 1.0));
          float inside = step(abs(vMapUv.x - 0.5), sx * 0.5) * step(abs(vMapUv.y - 0.5), sy * 0.5);
          float boost = clamp(0.06 / sy, 1.0, 4.0) * smoothstep(0.0, 0.04, uOn);
          vec3 off = vec3(0.02, 0.035, 0.026);
          diffuseColor.rgb = mix(off, sampledDiffuseColor.rgb * boost, inside * step(0.001, uOn));`);
    };
    const [sw, sh] = screen;
    const G = this.group = new THREE.Group(); G.position.copy(center); G.rotation.y = heading;
    const lift = this.lift = 0.62;   // screen bottom above the ground
    this.screenC = new THREE.Vector3(0, lift + sh / 2 + 0.14, 0);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat); scr.position.copy(this.screenC); scr.position.z = 0.02; G.add(scr); this.mesh = scr;
    // a faintly curved glass over it: it catches the sky (a reflection) without hiding the trace
    const gl = new THREE.PlaneGeometry(sw * 1.02, sh * 1.02, 12, 18), gp = gl.attributes.position;
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i) / sw, y = gp.getY(i) / sh; gp.setZ(i, 0.035 * (1 - 4 * x * x) * (1 - 4 * y * y)); }
    gl.computeVertexNormals();
    const glass = new THREE.Mesh(gl, new THREE.MeshStandardMaterial({ color: 0x0c1810, transparent: true, opacity: 0.07, roughness: 0.55, metalness: 0, envMapIntensity: 1.4, depthWrite: false }));
    glass.position.copy(scr.position); glass.position.z += 0.012; glass.userData.noDepth = true; G.add(glass);
    // ---- the cabinet: enamelled steel, a bezel, knobs, BNC inputs, a handle, feet ----
    const body = new THREE.MeshPhysicalMaterial({ color: 0x5d6b63, roughness: 0.48, clearcoat: 0.5, clearcoatRoughness: 0.35, envMapIntensity: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1d2320, roughness: 0.55 });
    const W = sw + 0.42, Hh = sh + 1.0, D = 0.85, by = lift - 0.24;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(W, Hh, D, 1, 1, 1), body); cab.position.set(0, by + Hh / 2, -D / 2 - 0.02); G.add(cab); ink(cab, 0.03);
    for (const [w, h, x, y] of [[sw + 0.16, 0.08, 0, sh / 2 + 0.04], [sw + 0.16, 0.08, 0, -sh / 2 - 0.04], [0.08, sh, sw / 2 + 0.04, 0], [0.08, sh, -sw / 2 - 0.04, 0]]) {   // bezel frame
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.07), dark); b.position.set(x, this.screenC.y + y, 0.01); G.add(b); }
    const hood = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.26, 0.08, 0.22), dark); hood.position.set(0, this.screenC.y + sh / 2 + 0.12, 0.08); G.add(hood); ink(hood, 0.02);
    // control panel below the screen
    const panelY = lift - 0.06;
    const pan = new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, 0.34, 0.04), new THREE.MeshStandardMaterial({ map: this.panelTex(), roughness: 0.6 })); pan.position.set(0, panelY, 0.0); G.add(pan);
    const knobM = new THREE.MeshPhysicalMaterial({ color: 0x232826, roughness: 0.35, clearcoat: 0.6 }), capM = metal('silver');
    [-0.48, -0.24, 0.0, 0.24].forEach((x, i) => {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.05, 24).rotateX(Math.PI / 2), knobM); k.position.set(x, panelY + 0.02, 0.05); G.add(k); ink(k, 0.012);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 20).rotateX(Math.PI / 2), capM); c.position.set(x, panelY + 0.02, 0.078); G.add(c);
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.004), new THREE.MeshBasicMaterial({ color: 0xf2f2e8 })); tick.position.set(x + 0.022 * Math.sin(i * 1.3), panelY + 0.02 + 0.022 * Math.cos(i * 1.3), 0.086); tick.rotation.z = -i * 1.3; G.add(tick);
    });
    for (const x of [0.43, 0.56]) {   // BNC inputs
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 16).rotateX(Math.PI / 2), metal('silver')); b.position.set(x, panelY - 0.02, 0.05); G.add(b);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 10).rotateX(Math.PI / 2), metal('brass')); pin.position.set(x, panelY - 0.02, 0.07); G.add(pin);
    }
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), new THREE.MeshBasicMaterial({ color: 0x1a3020 })); this.lamp.position.set(0.5, panelY + 0.1, 0.03); G.add(this.lamp);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 8, 24, Math.PI), metal('steel')); handle.position.set(0, by + Hh + 0.0, -D / 2); G.add(handle);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.1, 12), dark); f.position.set(sx * (W / 2 - 0.12), 0.05, -D / 2 - 0.02 + sz * (D / 2 - 0.12)); G.add(f); }
    // a stand under it (a stack of two crates' worth of timber) so the screen sits at eye level
    const stand = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, Math.max(0.02, by), D * 0.9), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 }));
    stand.position.set(0, Math.max(0.01, by / 2), -D / 2); G.add(stand); ink(stand, 0.02);
    G.traverse((m) => { if (m.isMesh && m !== scr && m !== glass) { m.castShadow = true; m.receiveShadow = true; } });
    this.solid = cab;
    // the screen lights what is in front of it
    this.glow = new THREE.PointLight(0x4dff88, 0, 5, 1.6); this.glow.position.set(0, this.screenC.y - 0.9, 1.1); G.add(this.glow);
    scene.add(G); G.updateMatrixWorld(true);
  }
  paintScreen() {   // near-black glass, faint green ambient falloff, vignette, dither; the graticule baked on
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; const g = c.getContext('2d');
    g.fillStyle = SCREEN; g.fillRect(0, 0, this.W, this.H);
    const amb = g.createRadialGradient(this.W / 2, this.H / 2, 60, this.W / 2, this.H / 2, this.H * 0.62);
    amb.addColorStop(0, 'rgba(11,36,18,0.95)'); amb.addColorStop(1, 'rgba(1,4,2,0)'); g.fillStyle = amb; g.fillRect(0, 0, this.W, this.H);
    // graticule: 10 x 16 divisions of 115 px, dotted minor lines, solid centre axes with 0.2-division ticks
    const div = 115, x0 = this.W / 2 - div * 5, y0 = this.H / 2 - div * 8;
    g.fillStyle = 'rgba(141,255,176,0.22)';
    for (let i = 0; i <= 10; i++) for (let y = y0; y <= y0 + div * 16; y += div / 5) g.fillRect(x0 + i * div - 1.5, y - 1.5, 3, 3);
    for (let j = 0; j <= 16; j++) for (let x = x0; x <= x0 + div * 10; x += div / 5) g.fillRect(x - 1.5, y0 + j * div - 1.5, 3, 3);
    g.strokeStyle = 'rgba(141,255,176,0.34)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(this.W / 2, y0); g.lineTo(this.W / 2, y0 + div * 16); g.moveTo(x0, this.H / 2); g.lineTo(x0 + div * 10, this.H / 2); g.stroke();
    for (let y = y0; y <= y0 + div * 16; y += div / 5) { g.beginPath(); g.moveTo(this.W / 2 - 9, y); g.lineTo(this.W / 2 + 9, y); g.stroke(); }
    for (let x = x0; x <= x0 + div * 10; x += div / 5) { g.beginPath(); g.moveTo(x, this.H / 2 - 9); g.lineTo(x, this.H / 2 + 9); g.stroke(); }
    g.strokeRect(x0, y0, div * 10, div * 16);
    const vg = g.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.3, this.W / 2, this.H / 2, this.H * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = vg; g.fillRect(0, 0, this.W, this.H);
    const r = rng(23); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '40,90,60'},${0.05 + r() * 0.06})`; g.fillRect(r() * this.W, r() * this.H, 1.4, 1.4); }
    return c;
  }
  panelTex() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 220; const g = c.getContext('2d');
    g.fillStyle = '#4b5852'; g.fillRect(0, 0, 1024, 220);
    g.fillStyle = '#e9eee0'; g.font = `600 26px ${MONO}`; g.textAlign = 'center';
    [['VOLTS/DIV', 228], ['TIME/DIV', 376], ['POSITION', 512], ['TRIGGER', 660], ['CH1', 820], ['CH2', 902]].forEach(([s, x]) => g.fillText(s, x, 40));
    g.font = `600 22px ${MONO}`; g.textAlign = 'left'; g.fillText('POWER', 880, 200);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  async loadFonts() { /* system monospace + serif */ }
  // ---- drawing (Blueprint's geometry, phosphor light) ----
  col() { return this.channel === 'amber' ? AMBER : BEAM; }
  begin() {
    for (const c of [this.L, this.T]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.W, this.H); c.lineCap = 'round'; c.lineJoin = 'round'; }
    this.g = this.L; this.g.strokeStyle = this.col(); this.g.fillStyle = this.col();
  }
  nib(x, y) {   // the writing point of the beam: white-hot with a halo
    const g = this.L, gr = g.createRadialGradient(x, y, 0, x, y, 22); gr.addColorStop(0, 'rgba(240,255,244,1)'); gr.addColorStop(0.25, this.channel === 'amber' ? 'rgba(255,190,90,0.8)' : 'rgba(120,255,160,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.setTransform(this.L.getTransform()); g.fillStyle = gr; g.fillRect(x - 22, y - 22, 44, 44); g.restore();
  }
  line(pts, p, w = 3.2, dash = null) {
    const g = this.L; g.save(); g.strokeStyle = this.col(); g.fillStyle = this.col();
    this.g = g; super.line(pts, p, Math.max(2.2, w * 0.9), dash);
    if (clamp(p) > 0 && !dash) { g.globalAlpha = 0.75; g.strokeStyle = HOT; super.line(pts, p, Math.max(0.9, w * 0.3), null); }
    g.restore();
  }
  arrow(a, b, p, w = 4, head = 22) { const g = this.L; g.save(); g.fillStyle = this.col(); g.strokeStyle = this.col(); this.g = g; super.arrow(a, b, p, w, head); g.restore(); }
  hatch(x0, y0, x1, y1, p, sp = 12, w = 1.4) { const g = this.L; g.save(); g.globalAlpha = 0.45; g.strokeStyle = this.col(); this.g = g; super.hatch(x0, y0, x1, y1, p, sp * 1.4, w); g.restore(); }
  text(s, x, y, p, { size = 40, font, align = 'left', weight = '' } = {}) {
    p = clamp(p); if (p <= 0) return;
    const title = size >= 64, g = this.T;
    const f = title ? `italic 600 ${size}px ${SERIF}` : `${weight || 600} ${Math.round(size * 0.82)}px ${MONO}`;
    const n = Math.ceil(s.length * p);
    g.save(); g.setTransform(this.L.getTransform()); g.font = f; g.textBaseline = 'alphabetic'; g.fillStyle = this.channel === 'amber' ? AMBER : (title ? HOT : TEXT);
    const full = g.measureText(s).width, part = s.slice(0, n), x0 = align === 'center' ? x - full / 2 : align === 'right' ? x - full : x;
    g.fillText(part, x0, y); g.restore();
    if (p < 0.995) this.nib(x0 + g.measureText(part).width, y - size * 0.3);
  }
  textRot(s, x, y, ang, p, size) { if (ang > Math.PI / 2 || ang < -Math.PI / 2) ang += Math.PI; const tr = this.L.getTransform(); this.L.translate(x, y); this.L.rotate(ang); this.text(s, 0, size * 0.35, p, { size }); this.L.setTransform(tr); }
  stamp(s, x, y, ang, p, size = 150) {   // the verdict: an amber readout locked in a cursor box (no rubber stamp on a CRT)
    if (p <= 0) return;
    const was = this.channel; this.channel = 'amber';
    const g = this.T, sz = Math.min(size, 96) * 0.8; g.save(); g.font = `700 ${sz}px ${MONO}`; const w = g.measureText(s).width; g.restore();
    const fl = p < 0.35 ? (Math.floor(p * 40) % 2) : 1;   // the box strobes in, then holds
    if (fl) {
      this.line([[x - w / 2 - 40, y - sz * 0.8], [x + w / 2 + 40, y - sz * 0.8], [x + w / 2 + 40, y + sz * 0.55], [x - w / 2 - 40, y + sz * 0.55], [x - w / 2 - 40, y - sz * 0.8]], 1, 4);
      for (const s2 of [-1, 1]) this.line([[x + s2 * (w / 2 + 70), y - sz * 0.13 - 30], [x + s2 * (w / 2 + 70), y - sz * 0.13 + 30]], 1, 3);
      this.text(s, x, y, 1, { size: sz / 0.82, align: 'center', weight: 700 });
    }
    this.channel = was;
  }
  // world position of a screen pixel; view(): a camera square-on to the screen
  toWorld(u, v) {
    const [sw, sh] = this.size;
    return new THREE.Vector3((u / this.W - 0.5) * sw, this.screenC.y + (0.5 - v / this.H) * sh, 0.03).applyMatrix4(this.group.matrixWorld);
  }
  normal() { return new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion); }
  view(u, v, h) {   // h: the Blueprint's camera height for a 4 m sheet -> distance for this screen
    const P = this.toWorld(u, v), d = Math.max(1.3, h * this.size[1] / 4.0 * 1.4);
    return { pos: P.clone().addScaledVector(this.normal(), d).add(new THREE.Vector3(0, 0.02 * d, 0)), look: P, fov: 40, handheld: 0.05, focus: d };
  }
  hud(t, { stop = false } = {}) {   // instrument readouts fixed to the glass: live values, RUN/STOP
    const was = this.channel; this.channel = 'beam';
    const ms = (2 + Math.sin(t * 0.7) * 0.004).toFixed(2);
    this.text('CH1  2.00 V/DIV', 70, 96, 1, { size: 30 }); this.text(`TIME ${ms} ms/DIV`, 1130, 96, 1, { size: 30, align: 'right' });
    this.text(stop ? 'STOP' : 'RUN', 1130, 1950, 1, { size: 34, align: 'right', weight: 700 });
    this.channel = was;
  }
  commit(on = 1) {
    on = clamp(on);
    this.uni.uOn.value = on; this.glow.intensity = 2.2 * on; this.lamp.material.color.set(on > 0.01 ? 0x9dff6a : 0x1a3020);
    if (on <= 0) return;
    const g = this.out; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.globalAlpha = 1;
    g.drawImage(this.bg, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.filter = 'blur(16px)'; g.globalAlpha = 0.9; g.drawImage(this.Lc, 0, 0);   // phosphor bloom, strong on the beam
    g.filter = 'blur(5px)'; g.globalAlpha = 0.9; g.drawImage(this.Lc, 0, 0);
    g.filter = 'blur(3px)'; g.globalAlpha = 0.35; g.drawImage(this.Tc, 0, 0);   // text blooms faintly so it stays crisp
    g.filter = 'none'; g.globalAlpha = 1; g.drawImage(this.Lc, 0, 0); g.drawImage(this.Tc, 0, 0);
    g.globalCompositeOperation = 'source-over';
    this.g = this.L;
    this.tex.needsUpdate = true;
  }
}
