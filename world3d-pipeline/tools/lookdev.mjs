#!/usr/bin/env node
// Lookdev: export the posed three.js world at chosen times as GLB, then path-trace each with Jolteon
// to check materials, light and shadow against a physically based reference.
//
//   node world3d-pipeline/tools/lookdev.mjs projects/<slug> 5,24,36 [--spp 32]
//
// Output: <proj>/review/lookdev/world_<t>.glb and world_<t>_pt.png (path traced, if Jolteon is built).
// Jolteon has no prebuilt binaries; world3d-pipeline/tools/setup_engines.sh builds it when cargo exists.
// Without it this stage still exports the GLBs (useful in any DCC) and says how to finish.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const proj = path.resolve(process.argv[2] || '.');
const times = (process.argv[3] || '5,24,36').split(',');
const spp = process.argv.includes('--spp') ? process.argv[process.argv.indexOf('--spp') + 1] : '32';
const out = path.join(proj, 'review', 'lookdev');
const dur = JSON.parse(fs.readFileSync(path.join(proj, 'data', 'lines.json'), 'utf8')).duration;

const run = (cmd, args, cwd) => {
  console.log('+', cmd, args.join(' '));
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`${cmd} exited ${r.status}`);
};

run('node', ['render_world.mjs', '--html', 'film.html', '--outDir', out, '--width', '720', '--height', '1280', '--fps', '30',
  '--duration', dur.toFixed(3), '--export', out, '--times', times.join(',')], proj);

const candidates = [path.join(here, '..', 'vendor', 'jolteon', 'target', 'release', 'jolteon'), 'jolteon'];
const jolteon = candidates.find((c) => spawnSync(c, ['--version'], { stdio: 'ignore' }).status === 0);
if (!jolteon) {
  console.log('LOOKDEV: GLBs exported to', out);
  console.log('LOOKDEV: Jolteon not built - skipping path-traced renders. Build it with:');
  console.log('  (needs cargo + ~3 GB free) bash world3d-pipeline/tools/setup_engines.sh');
  process.exit(0);
}
for (const t of times) {
  const glb = path.join(out, `world_${Number(t).toFixed(2)}.glb`);
  run(jolteon, ['render', glb, '--mode', 'pt', '--spp', spp, '--res', '720x1280', '--backend', 'auto', '--out', glb.replace('.glb', '_pt.png')], proj);
}
console.log('LOOKDEV: path-traced references in', out);
