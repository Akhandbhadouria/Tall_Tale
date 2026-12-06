// A character's shadow, drawn from the character's own canvas (so it moves with every pose) and laid on the ground
// away from the sun. It's the film's main prop: it can be stolen (gone), peel up off the floor (rise), slide off on its
// own (put at another spot), and shrink into the machine's nozzle (scale).
// On layer 1, like the rig's contact blob: drawn in the colour pass only, so the ink pass never outlines it.
import * as THREE from 'three';
import { Actor } from '../../engine/cast';
import { lerp } from '../../engine/util';
import { SHADE_DIR, SHADE_LEN } from './world';

export interface ShadeOpts {
  /** 0 flat on the ground (a cast shadow), 1 standing up like a person */
  rise?: number;
  /** 0..1 how dark (default 0.62) */
  alpha?: number;
  /** extra scale on the whole shadow (shrinking into the nozzle) */
  scale?: number;
  /** turn it off the sun's line, radians (a shadow that walks off its own way) */
  yaw?: number;
  /** the camera's position: as it rises, the shadow turns to face it (else it stands edge-on, a sliver) */
  cam?: THREE.Vector3;
}

export class Shade {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private group = new THREE.Group();

  constructor(actor: Actor) {
    const g = (actor.mesh.geometry as THREE.PlaneGeometry).clone();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: actor.colorMat.uniforms.map.value as THREE.Texture }, uA: { value: 0.7 }, uCol: { value: new THREE.Color('#1c1430') } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `uniform sampler2D map; uniform float uA; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          // a soft edge: four taps round the drawing's alpha
          // bias -16: always the full-size level. Lying flat, the ground plane is seen at a grazing angle and three picked
          // a small mip level, whose alpha came back empty (round 1: every shadow was invisible)
          vec2 d = vec2(0.0016, 0.0008); // round 4: crisper (0.003 blurred the limbs away)
          float a = 0.25 * (texture2D(map, vUv + d, -16.0).a + texture2D(map, vUv - d, -16.0).a + texture2D(map, vUv + vec2(d.x, -d.y), -16.0).a + texture2D(map, vUv - vec2(d.x, -d.y), -16.0).a);
          if (a < 0.02) discard;
          gl_FragColor = vec4(uCol, a * uA);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.layers.set(1);
    this.mesh.renderOrder = 2;
    this.group.add(this.mesh);
    this.group.visible = false;
  }

  get object() {
    return this.group;
  }

  /** Lay the shadow with its feet at p. */
  put(p: THREE.Vector3, o: ShadeOpts = {}) {
    const rise = o.rise ?? 0;
    this.group.visible = true;
    this.group.position.set(p.x, p.y + 0.015, p.z);
    let yaw = Math.atan2(-SHADE_DIR.x, -SHADE_DIR.z) + (o.yaw ?? 0);
    if (o.cam && rise > 0) {
      // standing, the plane's face points along (sin yaw, cos yaw): turn on the short arc to face the camera
      let d = Math.atan2(o.cam.x - p.x, o.cam.z - p.z) - yaw;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      yaw += d * Math.min(1, rise * 1.3);
    }
    // lying: the figure's up (+y) along the shadow's direction; standing: upright, facing the same way
    this.group.rotation.set(0, 0, 0);
    this.group.rotateY(yaw);
    this.mesh.rotation.set(-Math.PI / 2 * (1 - rise), 0, 0);
    const s = o.scale ?? 1;
    // a cast shadow is longer than the figure (a low afternoon sun); it shortens as it stands up
    this.mesh.scale.set(s, s * lerp(SHADE_LEN, 1, rise), s);
    this.mat.uniforms.uA.value = Math.min(1, (o.alpha ?? 0.7) * lerp(1, 1.35, rise));
  }

  hide() {
    this.group.visible = false;
  }
}
