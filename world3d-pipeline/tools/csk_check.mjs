#!/usr/bin/env node
// Cartoon-shorts-kit checkers on a World3D film, without rendering pictures.
//   node tools/csk_check.mjs <dump.json> <outdir> [--width 720 --height 1280 --max-cuts N]
// <dump.json> comes from `render_world.mjs --dump` (window.__dump in engine/boot.js): the camera, the declared cuts,
// every character's soles and body column, and HIT lines (a set piece inside a body column) for every frame.
// Runs, exactly as the kit does:
//   CAMERA    kit camera_check (engine/csk/camcheck.js): undeclared jumps (teleports), cut count, still frames, roll, field, pace
//   CONTACTS  kit contacts (engine/csk/contacts.js): PLANTED soles (no sinking, no sliding while planted), CLEAR air between bodies
//   HITS      kit checkers/hit_scan.py with a cam_dump-format camera: set pieces inside a body the LENS actually sees
// Writes <outdir>/csk_report.txt, csk_summary.json, cam.json, hits.log. Exit 1 on any FAIL. It only warns; it fixes nothing.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { checkCamera } from '../kit/engine/csk/camcheck.js';
import { checkContacts, capsuleAir } from '../kit/engine/csk/contacts.js';

const here = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const [dumpPath, outDir] = args; fs.mkdirSync(outDir, { recursive: true });
const D = JSON.parse(fs.readFileSync(dumpPath, 'utf8')), N = D.frames.length, fps = D.fps, Wd = +opt('--width', 720), Ht = +opt('--height', 1280);
const lines = [], verdict = {}; const say = (s) => { lines.push(s); console.log(s); };

// ---------- camera ----------
// project checks.json: planned hits / flashes and an intended cut budget, each with a why (shown in the report)
const proj = opt('--project', process.cwd()), cfgP = path.join(proj, 'checks.json'), cfg = fs.existsSync(cfgP) ? JSON.parse(fs.readFileSync(cfgP, 'utf8')) : {};
const secs = N / fps, maxCuts = +opt('--max-cuts', Math.max(2, Math.ceil(12 * secs / 60), Math.round((cfg.cuts_intended?.max ?? 0) * secs / 30)));
if (cfg.cuts_intended) say(`INTENDED cut budget ${maxCuts} (kit default ${Math.max(2, Math.ceil(12 * secs / 60))}): ${cfg.cuts_intended.why}`);
// whip pans are declared fast sweeps (the kit's `sweeps`): the frames the director marks as whipping
const sweeps = []; D.frames.forEach((r, F) => { if (!r.whip) return; const l = sweeps[sweeps.length - 1]; if (l && l.f1 === F - 1) l.f1 = F; else sweeps.push({ f0: F - 1, f1: F }); });
const cam = checkCamera({ sweeps, frames: N - 1, height: 1920, shot: (F) => { const c = D.frames[Math.min(N - 1, F)].cam; return { pos: c.pos, target: c.target, fov: c.fov }; },
  cuts: D.cuts, limits: { maxCuts, maxStillPct: 12 } });
say(`CAMERA (kit camera_check; ${N} f = ${secs.toFixed(1)} s; cut budget ${maxCuts})`); cam.lines.forEach((l) => say('  ' + l)); verdict.camera = cam.pass;

// ---------- contacts: planted soles and air between bodies ----------
const ids = [...new Set(D.frames.flatMap((r) => r.cast.map((c) => c.id)))];
const runs = (id) => { const out = []; let a = null; D.frames.forEach((r, F) => { const on = r.cast.some((c) => c.id === id); if (on && a === null) a = F; if (!on && a !== null) { out.push([a, F - 1]); a = null; } }); if (a !== null) out.push([a, N - 1]); return out; };
const pick = (F, id) => D.frames[F].cast.find((c) => c.id === id);
const feet = [], clear = [];
// a character re-placed between lines moves while the camera is cut away: split every span at the declared cuts
const splitAtCuts = ([a, b]) => { const out = []; let s = a; for (const c of D.cuts) if (c > s && c <= b) { out.push([s, c - 1]); s = c; } out.push([s, b]); return out.filter(([x, y]) => y - x >= 2); };
for (const id of ids) for (const [a, b] of runs(id).flatMap(splitAtCuts)) for (const s of ['R', 'L']) {
  if (!pick(a, id)?.feet?.[s]) continue;
  feet.push({ name: `${id} ${s === 'R' ? 'right' : 'left'} foot f${a}-${b}`, from: a, to: b, ground: 0, tol: 0.012, maxSlide: 0.004, foot: (F) => pick(F, id)?.feet?.[s] ?? [0, 1, 0] });
}
for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
  const A = ids[i], B = ids[j], both = D.frames.map((r, F) => (pick(F, A) && pick(F, B) ? F : -1)).filter((F) => F >= 0); if (!both.length) continue;
  const near = both.filter((F) => Math.hypot(pick(F, A).root[0] - pick(F, B).root[0], pick(F, A).root[2] - pick(F, B).root[2]) < 3); if (!near.length) continue;
  clear.push({ name: `${A} ↔ ${B}`, from: near[0], to: near[near.length - 1], minAir: 0.05, air: (F) => (pick(F, A) && pick(F, B) ? capsuleAir(pick(F, A).body, pick(F, B).body) : Infinity) });
}
const con = checkContacts({ frames: N, feet, clear });
say('CONTACTS (kit contacts: PLANTED tol 1.2 cm, slide ≤ 4 mm/f; CLEAR ≥ 5 cm)'); con.lines.forEach((l) => say('  ' + l)); verdict.contacts = con.pass;

// ---------- collisions the lens sees: kit hit_scan.py with a cam_dump camera ----------
const camJson = D.frames.map((r) => { const p = r.cam.pos, t = r.cam.target, f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], l = Math.hypot(...f) || 1, fw = f.map((x) => x / l);
  let rt = [-fw[2], 0, fw[0]]; const rl = Math.hypot(...rt) || 1; rt = rt.map((x) => x / rl); const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
  const tv = Math.tan((r.cam.fov * Math.PI) / 360); return { f: r.f, sf: r.sf, pos: p, fw, rt, up, tv, th: (tv * Wd) / Ht }; });
// planned contacts (project checks.json, next to the dump's project): skipped, and listed so they stay visible
const planned = cfg.hits_planned || [], isPlanned = (h) => { const m = /^HIT f(\d+) (\S+) .* <- (\S+)/.exec(h); if (!m) return false; const t = +m[1] / fps;
  return planned.some((p) => p.who === m[2] && t >= p.t[0] && t <= p.t[1] && (!p.piece || [].concat(p.piece).some((x) => m[3].includes(x)))); };
const hits = (D.hits || []).filter((h) => !isPlanned(h)); if (planned.length) say(`PLANNED contacts skipped: ${(D.hits || []).length - hits.length} HIT lines (${planned.map((p) => p.who + ' ' + p.t.join('-') + 's: ' + p.why).join('; ')})`);
fs.writeFileSync(path.join(outDir, 'cam.json'), JSON.stringify(camJson)); fs.writeFileSync(path.join(outDir, 'hits.log'), hits.join('\n') + '\n');
const hs = spawnSync('python3', [path.join(here, '..', '..', 'vendor', 'cartoon-shorts-kit', 'checkers', 'hit_scan.py'), path.join(outDir, 'hits.log'), '--cam', path.join(outDir, 'cam.json'), '--min-run', '3'], { encoding: 'utf8' });
say(`HITS (kit hit_scan.py: ${hits.length} HIT lines after planned ones)`); (hs.stdout + hs.stderr).trim().split('\n').slice(-14).forEach((l) => say('  ' + l)); verdict.hits = hs.status === 0;

const pass = Object.values(verdict).every(Boolean); say(`RESULT: ${pass ? 'PASS' : 'FAIL'}  ${JSON.stringify(verdict)}`);
fs.writeFileSync(path.join(outDir, 'csk_report.txt'), lines.join('\n') + '\n'); fs.writeFileSync(path.join(outDir, 'csk_summary.json'), JSON.stringify({ verdict, cuts: D.cuts, frames: N }, null, 1));
process.exit(pass ? 0 : 1);
