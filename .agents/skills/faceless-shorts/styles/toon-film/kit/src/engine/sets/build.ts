// What a set recipe returns (toon-sets skill). Recipes build once; the film moves the camera and calls update(t).
import * as THREE from 'three';
import { SetLook } from './rigs';
import { Skyline } from './far';

export interface CamSpot { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number }
export interface SetBuild {
  root: THREE.Group;
  /** where the cast stand (feet), by name */
  marks: Record<string, THREE.Vector3>;
  /** tested framings for 9:16, by name: start every shot from one and move */
  cams: Record<string, CamSpot>;
  /** the rig this set was tuned under, and the others it reads well in */
  look: SetLook;
  looks?: Record<string, SetLook>;
  /** the far silhouettes, so the film retints them per look (SetLook.far) */
  far: Skyline[];
  /** practical lights 0..1 (lamps, screens, windows) */
  practicals(k: number): void;
  /** everything that moves: smoke, screens, sparkles, a planet, flags */
  update(t: number): void;
}

/** A grounded terrain patch: a grid displaced by a height function, UVs in metres. */
export function terrain(w: number, d: number, seg: number, h: (x: number, z: number) => number, cx = 0, cz = 0) {
  const g = new THREE.PlaneGeometry(w, d, seg, Math.round((seg * d) / w));
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + cx, z = p.getZ(i) + cz;
    p.setXYZ(i, x, h(x, z), z);
    uv.setXY(i, x, -z);
  }
  g.computeVertexNormals();
  return g;
}
