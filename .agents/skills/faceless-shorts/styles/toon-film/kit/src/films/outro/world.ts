// The subscribe outro's set: a small round stage under the stars, a giant red SUBSCRIBE button behind the cast,
// a cursor hand that clicks it (it turns grey: SUBSCRIBED + a bell), confetti and two firework bursts.
// Everything that moves is a pure function of t (Remotion renders frames in any order, on several workers).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTexture, paint, planeUVs } from '../../engine/paint';
import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, remap, rng } from '../../engine/util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const R = rng(77);

/** The button: centre of its base, on top of a pedestal behind the cast, so its label reads above the kid's head. */
export const PEDESTAL = 0.85;
export const BUTTON = V(-0.15, PEDESTAL, -1.55);
export const BTN = { w: 2.3, h: 0.85, d: 0.6 };
/** Where the chief steps aside to (arms crossed) so the click shot sees the whole label. */
export const CHIEF_ASIDE = V(0.95, 0, 0.4);
/** Where the kid stands (front left) and where the chief ends up (just behind him, to his right). */
export const KID = V(-0.38, 0, 0.55);
export const CHIEF = V(0.0, 0, 0.28);
export const CHIEF_IN = V(2.3, 0, 0.28);
export const KEY_DIR = V(0.25, 0.85, 0.55).normalize();

const INK = '#201D2B';

function label(text: string, bg: string, fg: string, bell: boolean) {
  return canvasTexture(1024, 352, (c) => {
    c.clearRect(0, 0, 1024, 352);
    c.fillStyle = fg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${bell ? 124 : 178}px Inter, "Arial Black", sans-serif`;
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,0.18)';
    c.lineWidth = 10;
    const x = bell ? 438 : 512;
    c.strokeText(text, x, 186);
    c.fillText(text, x, 180);
    if (bell) {
      // a bell drawn with paths (no emoji font in the headless browser)
      c.save();
      c.translate(912, 176);
      c.scale(0.9, 0.9);
      c.fillStyle = '#F2C14E';
      c.strokeStyle = INK;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(-58, 46);
      c.quadraticCurveTo(-46, 30, -44, -6);
      c.bezierCurveTo(-42, -66, 42, -66, 44, -6);
      c.quadraticCurveTo(46, 30, 58, 46);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, 56, 14, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, -62, 9, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }
  });
}

function cursorTex() {
  return canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.translate(40, 20);
    c.lineJoin = 'round';
    const hand = new Path2D();
    // a pointing hand: the index finger up (its tip is the hotspot, top left of the texture)
    hand.moveTo(40, 0);
    hand.quadraticCurveTo(62, 0, 62, 22);
    hand.lineTo(62, 92);
    hand.quadraticCurveTo(84, 80, 98, 96);
    hand.quadraticCurveTo(120, 86, 132, 104);
    hand.quadraticCurveTo(154, 96, 162, 118);
    hand.lineTo(164, 168);
    hand.quadraticCurveTo(160, 214, 116, 222);
    hand.lineTo(66, 222);
    hand.quadraticCurveTo(36, 214, 18, 176);
    hand.lineTo(-6, 132);
    hand.quadraticCurveTo(-10, 112, 10, 112);
    hand.lineTo(18, 120);
    hand.lineTo(18, 22);
    hand.quadraticCurveTo(18, 0, 40, 0);
    c.fillStyle = '#ffffff';
    c.fill(hand);
    c.strokeStyle = INK;
    c.lineWidth = 11;
    c.stroke(hand);
    c.lineWidth = 6;
    c.beginPath();
    for (const x of [96, 130]) {
      c.moveTo(x - 2, 104);
      c.lineTo(x - 2, 136);
    }
    c.stroke();
  });
}

export interface World {
  update(t: number, cam: THREE.Camera, T: { click: number }): void;
  spot: THREE.SpotLight;
}

export function buildWorld(scene: THREE.Scene): World {
  const root = new THREE.Group();
  scene.add(root);

  // ---- the floor: a dark ground to the horizon, a round wooden stage with a gold rim
  const groundG = new THREE.PlaneGeometry(200, 200);
  planeUVs(groundG, 200, 200);
  groundG.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundG, new THREE.MeshStandardMaterial({ color: '#2a2338', roughness: 0.95 }));
  ground.receiveShadow = true;
  root.add(ground);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.75, 0.16, 64), paint('wood', { base: '#7a4e34', seed: 5, grime: 0 }));
  stage.position.y = -0.08 + 0.005;
  stage.receiveShadow = true;
  root.add(stage);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.66, 0.06, 10, 96), new THREE.MeshStandardMaterial({ color: '#e0b040', metalness: 0.6, roughness: 0.35 }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.0;
  root.add(rim);
  // a few footlight bulbs round the front edge
  const bulbM = new THREE.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffcf70', emissiveIntensity: 2.2 });
  for (let i = 0; i < 13; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 12);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), bulbM);
    b.position.set(-Math.cos(a) * 3.55, 0.06, Math.sin(a) * 3.55);
    root.add(b);
  }

  // ---- the button: a red rounded slab on a dark base, its label on the front face
  const btn = new THREE.Group();
  btn.position.copy(BUTTON);
  root.add(btn);
  const ped = new THREE.Mesh(new RoundedBoxGeometry(BTN.w + 0.1, PEDESTAL, BTN.d + 0.2, 4, 0.05), new THREE.MeshStandardMaterial({ color: '#3a3346', roughness: 0.7 }));
  ped.position.set(0, -PEDESTAL / 2, 0);
  ped.castShadow = ped.receiveShadow = true;
  btn.add(ped);
  const base = new THREE.Mesh(new RoundedBoxGeometry(BTN.w + 0.3, 0.22, BTN.d + 0.3, 4, 0.08), new THREE.MeshStandardMaterial({ color: '#2c2734', roughness: 0.6 }));
  base.position.y = 0.11;
  base.castShadow = base.receiveShadow = true;
  btn.add(base);
  const cap = new THREE.Group(); // pressed: squashes about its bottom
  cap.position.y = 0.2;
  btn.add(cap);
  const capM = new THREE.MeshStandardMaterial({ color: '#e5322b', roughness: 0.32, metalness: 0.05 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(BTN.w, BTN.h, BTN.d, 6, 0.2), capM);
  body.position.y = BTN.h / 2;
  body.castShadow = body.receiveShadow = true;
  cap.add(body);
  const lblOn = new THREE.MeshBasicMaterial({ map: label('SUBSCRIBE', '#e5322b', '#ffffff', false), transparent: true, depthWrite: false });
  const lblOff = new THREE.MeshBasicMaterial({ map: label('SUBSCRIBED', '#55525e', '#ffffff', true), transparent: true, depthWrite: false });
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(BTN.w * 0.9, (BTN.w * 0.9 * 352) / 1024), lblOn);
  lbl.position.set(0, BTN.h / 2, BTN.d / 2 + 0.006);
  cap.add(lbl);

  // ---- the cursor: a white pointing hand, always on top
  const curM = new THREE.MeshBasicMaterial({ map: cursorTex(), transparent: true, depthTest: false, depthWrite: false });
  const cursor = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), curM);
  cursor.renderOrder = 10;
  cursor.geometry.translate(0.31 - 0.2, -0.31 + 0.08, 0); // the fingertip at the origin
  root.add(cursor);

  // ---- confetti: 320 paper squares from two cannons either side of the button
  const N = 320;
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  const pal = ['#f2c14e', '#e5322b', '#3b82f6', '#3fbf8a', '#ff7ab6', '#ffffff', '#9b7bff'];
  const seeds = Array.from({ length: N }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    conf.setColorAt(i, new THREE.Color(pal[i % pal.length]));
    return {
      o: BUTTON.clone().add(V(side * (BTN.w / 2 + 0.1), BTN.h + 0.3, 0.2)),
      v: V(-side * (0.4 + R() * 2.0), 3.2 + R() * 2.6, 0.6 + R() * 1.8),
      spin: V(R() * 14 - 7, R() * 14 - 7, R() * 14 - 7),
      fl: R() * 6,
      delay: R() * 0.25,
    };
  });
  conf.frustumCulled = false;
  root.add(conf);

  // ---- two firework bursts high behind the stage
  const FN = 70;
  const fwM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd76a').multiplyScalar(2.2) });
  const bursts = [
    { c: V(-2.6, 4.6, -5), at: 0.25, col: '#ffd76a' },
    { c: V(2.8, 5.2, -6), at: 0.6, col: '#ff8ac6' },
  ].map((b) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), fwM.clone(), FN);
    (m.material as THREE.MeshBasicMaterial).color = new THREE.Color(b.col).multiplyScalar(2.4);
    m.frustumCulled = false;
    root.add(m);
    const dirs = Array.from({ length: FN }, () => V(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize().multiplyScalar(1.6 + R() * 0.6));
    return { ...b, m, dirs };
  });

  const spot = new THREE.SpotLight('#ffe6c0', 40, 18, 0.55, 0.6, 2);
  spot.position.set(0.6, 6.5, 4.5);
  spot.target.position.set(-0.1, 0.8, -0.5);
  spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048);
  scene.add(spot, spot.target);

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S1 = V(1, 1, 1);
  const S0 = V(0, 0, 0);

  return {
    spot,
    update(t, cam, T) {
      const tc = T.click;
      // the press: down 0.08 s, back up with a little overshoot; the label turns at the bottom of the press
      const down = remap(t, tc - 0.06, tc + 0.02);
      const up = remap(t, tc + 0.05, tc + 0.3);
      cap.scale.y = 1 - 0.22 * down + 0.22 * easeOutBack(up);
      const pressed = t >= tc;
      lbl.material = pressed ? lblOff : lblOn;
      capM.color.set(pressed ? '#55525e' : '#e5322b');
      capM.emissive.set(pressed ? '#000000' : '#2a0000');

      // the cursor: flies in from the lower right, taps, drifts away and fades
      const a = tc - 0.75;
      if (t < a || t > tc + 0.9) cursor.visible = false;
      else {
        cursor.visible = true;
        const target = BUTTON.clone().add(V(0.35, 0.2 + BTN.h * 0.4, BTN.d / 2 + 0.05));
        const from = target.clone().add(V(1.5, -1.0, 0.9));
        const away = target.clone().add(V(0.9, -0.45, 0.5));
        const k = easeInOutCubic(remap(t, a, tc - 0.08));
        const p = t < tc + 0.25 ? from.clone().lerp(target, k) : target.clone().lerp(away, easeInOutCubic(remap(t, tc + 0.25, tc + 0.9)));
        cursor.position.copy(p);
        cursor.quaternion.copy(cam.quaternion);
        const tap = 1 - 0.18 * Math.sin(Math.PI * clamp01(remap(t, tc - 0.08, tc + 0.1)));
        cursor.scale.setScalar(tap);
        curM.opacity = 1 - remap(t, tc + 0.6, tc + 0.9);
      }

      // confetti
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        const dt = t - tc - 0.05 - s.delay;
        if (dt <= 0) {
          M.compose(s.o, Q, S0);
        } else {
          const k = (1 - Math.exp(-1.6 * dt)) / 1.6; // air drag on the launch speed
          const p = s.o.clone().addScaledVector(s.v, k);
          p.y -= 0.85 * dt; // then a slow flutter down
          p.x += Math.sin(dt * 5 + s.fl) * 0.06;
          if (p.y < 0.03) p.y = 0.03;
          E.set(s.spin.x * dt, s.spin.y * dt, s.spin.z * dt);
          Q.setFromEuler(E);
          M.compose(p, Q, S1);
        }
        conf.setMatrixAt(i, M);
      }
      conf.instanceMatrix.needsUpdate = true;
      Q.identity();

      // fireworks: sparks fly out, sag and shrink
      for (const b of bursts) {
        const dt = t - tc - b.at;
        for (let i = 0; i < FN; i++) {
          if (dt <= 0 || dt > 1.4) M.compose(b.c, Q, S0);
          else {
            const p = b.c.clone().addScaledVector(b.dirs[i], easeOutCubic(dt / 0.9) * 1.1);
            p.y -= 0.6 * dt * dt;
            const sc = 1.2 * (1 - remap(dt, 0.5, 1.4));
            M.compose(p, Q, V(sc, sc, sc));
          }
          b.m.setMatrixAt(i, M);
        }
        b.m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
