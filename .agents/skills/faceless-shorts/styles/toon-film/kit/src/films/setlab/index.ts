// SetLab: the toon-sets skill's test bench. Every recipe, every tested camera, every rig it supports, 3 s each with a
// slow push, no cast, no captions. Render stills of it and run the QC gate:
//   node scripts/stills.mjs 45 135 ... --id SetLab --nocaps --out out/setlab
//   ../../../../../../.venv/bin/python ../../../../toon-sets/tools/qc_sets.py out/setlab
// A new recipe: add it to SEGMENTS below and look at it here before using it in a film.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, Grade } from '../../engine/core';
import { easeInOutSine, noise1 } from '../../engine/util';
import { FilmDef, FilmEngine } from '../../types';
import { adoptHeightFog, buildOrbit, buildStation, buildStreet, buildTrench, SetBuild, SetLook, SetStage } from '../../engine/sets';

type Recipe = 'trench' | 'station' | 'street' | 'orbit';
const BUILD: Record<Recipe, (s: THREE.Scene) => SetBuild> = { trench: buildTrench, station: buildStation, street: buildStreet, orbit: buildOrbit };
/** [recipe, camera, look name (from the build's looks, or '' for its home look)] */
export const SEGMENTS: [Recipe, string, string][] = [
  ['trench', 'trenchLow', 'golden'], ['trench', 'overTop', 'golden'], ['trench', 'wideHigh', 'day'], ['trench', 'trenchLow', 'dusk'],
  ['station', 'corner', 'dark'], ['station', 'shelf', 'dark'], ['station', 'corner', 'bright'],
  ['street', 'kerbLow', 'day'], ['street', 'facadeUp', 'day'],
  ['orbit', 'hullWide', ''], ['orbit', 'planetCurve', ''],
];
const SEG = 3;

class SetLab implements FilmEngine {
  core: Core;
  sets = new Map<Recipe, { scene: THREE.Scene; stage: SetStage; build: SetBuild }>();
  constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }) {
    this.core = new Core(canvas, o);
  }
  private get(r: Recipe) {
    let s = this.sets.get(r);
    if (!s) {
      const scene = new THREE.Scene();
      const stage = new SetStage(scene, this.core.renderer);
      const build = BUILD[r](scene);
      adoptHeightFog(scene);
      s = { scene, stage, build };
      this.sets.set(r, s);
    }
    return s;
  }
  frame(t: number) {
    const i = Math.min(SEGMENTS.length - 1, Math.floor(t / SEG));
    const [r, camName, lookName] = SEGMENTS[i];
    const { scene, stage, build } = this.get(r);
    const look: SetLook = (lookName && build.looks?.[lookName]) || build.look;
    const k = easeInOutSine((t - i * SEG) / SEG);
    const c = build.cams[camName];
    // a slow push in (8 % of the way to the aim point) with a gimbal drift: the references' camera never sits still
    const pos = c.pos.clone().lerp(c.tgt, 0.08 * k).add(new THREE.Vector3(noise1(t * 0.6, 1) * 0.04, noise1(t * 0.5, 2) * 0.03, 0));
    const cam = this.core.camera;
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    cam.position.copy(pos);
    cam.lookAt(c.tgt);
    cam.updateMatrixWorld();
    build.practicals(look.lamp);
    build.update(t);
    for (const f of build.far) f.setTint(look.far.sil, look.fog, look.far.k, look.far.windows);
    stage.apply(look, pos, t);
    scene.updateMatrixWorld();
    this.core.collect(scene);
    this.core.begin();
    this.core.view(scene, 1, { clear: new THREE.Color(look.clear), ink: look.ink, inkFar: 60, bloom: look.bloom, bloomThreshold: look.bloomThreshold, focus: pos.distanceTo(c.tgt), aperture: 0 });
    const g: Grade = { ...DEFAULT_GRADE, ...look.grade };
    this.core.finish(g);
  }
  dispose() {
    this.core.dispose();
  }
}

export const setlab: FilmDef = {
  id: 'SetLab',
  duration: SEGMENTS.length * SEG,
  words: [],
  create: (canvas, o) => new SetLab(canvas, o),
};
