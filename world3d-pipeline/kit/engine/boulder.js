// Boulder / lever / fulcrum bound to the BoneDry-simulated physics track (data/physics.json).
import * as THREE from 'three';
import { fbm3, clamp } from './noise.js';
import { triplanar } from './textures.js';

function pointInPoly(x, y, poly) { let ins = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; } return ins; }

export class PhysicsTrack {
  constructor(phys) { this.ph = phys; this.fps = phys.fps; this.n = phys.frames; }
  sample(name, tSim) {
    const tr = this.ph.tracks[name]; const f = clamp(tSim * this.fps, 0, this.n - 1); const i = Math.floor(f), u = f - i, j = Math.min(this.n - 1, i + 1);
    const a = tr[i], b = tr[j];
    let da = b[2] - a[2]; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, a: a[2] + da * u };
  }
  comWorld(tSim) { const s = this.sample('boulder', tSim), [cx, cy] = this.ph.boulder.com, c = Math.cos(s.a), sn = Math.sin(s.a); return new THREE.Vector3(c * cx - sn * cy + s.x, sn * cx + c * cy + s.y, 0); }
  // contact impacts: frames where the COM's vertical velocity flips upward hard
  impacts(minDv = 0.8) {
    const out = []; const dt = 1 / this.fps; let vPrev = 0;
    for (let i = 1; i < this.n; i++) {
      const y0 = this.comWorld((i - 1) * dt).y, y1 = this.comWorld(i * dt).y, v = (y1 - y0) / dt;
      if (vPrev < -minDv && v - vPrev > minDv) out.push({ t: i * dt, dv: v - vPrev, p: this.comWorld(i * dt) });
      vPrev = v;
    }
    return out;
  }
}

export function buildBoulder(phys, tex) {
  const poly = phys.boulder.poly;
  let cx = 0, cy = 0; for (const [x, y] of poly) { cx += x; cy += y; } cx /= poly.length; cy /= poly.length;
  let rx = 0, ry = 0; for (const [x, y] of poly) { rx = Math.max(rx, Math.abs(x - cx)); ry = Math.max(ry, Math.abs(y - cy)); }
  const rz = (rx + ry) / 2 * 0.98;
  const geo = new THREE.IcosahedronGeometry(1, 48); const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // lumpy granite: large planes + mid lumps + fine chips (mostly inward so the silhouette never exceeds the collider)
    const big = fbm3(v.x * 1.3, v.y * 1.3, v.z * 1.3, 4, 11), mid = fbm3(v.x * 4, v.y * 4, v.z * 4, 3, 12), fine = fbm3(v.x * 14, v.y * 14, v.z * 14, 2, 13);
    const facet = Math.abs(fbm3(v.x * 2.2, v.y * 2.2, v.z * 2.2, 2, 14));
    let r = 1 + big * 0.09 + mid * 0.035 + fine * 0.01 - facet * 0.05 - 0.03;
    let x = cx + v.x * rx * r, y = cy + v.y * ry * r, z = v.z * rz * r;
    // stay inside the 2-D collider outline (projected): shrink toward the centre if needed
    for (let k = 0; k < 12 && !pointInPoly(x, y, poly); k++) { x = cx + (x - cx) * 0.97; y = cy + (y - cy) * 0.97; }
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  const mat = triplanar(new THREE.MeshStandardMaterial({ map: tex.granite.map, roughnessMap: tex.granite.roughnessMap, roughness: 1, color: 0xf0ece6 }), 0.42);
  // cavity darkening (fake AO from convexity)
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  const group = new THREE.Group(); group.add(mesh); group.name = 'boulder';
  return { group, mesh, centre: new THREE.Vector2(cx, cy), radii: [rx, ry, rz] };
}

// place body from track sample; extraRot rotates about a pivot (plane coords) before the track transform
export function poseBody(group, s, z = 0) { group.position.set(s.x, s.y, z); group.rotation.set(0, 0, s.a); }
