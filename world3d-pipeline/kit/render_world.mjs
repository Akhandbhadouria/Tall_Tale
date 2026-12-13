#!/usr/bin/env node
/**
 * world3d / render_world.mjs (adapted from the cinema25d CDP renderer: GPU WebGL2, awaited frames, page errors surfaced)
 * Cross-platform zero-dependency headless Chrome/Chromium CDP frame renderer for film.html.
 * Works on macOS (Google Chrome / Chromium) and Linux (/usr/bin/chromium / google-chrome).
 *
 * Usage:
 *   node render_film.mjs --html film.html --outDir frames --width 720 --height 1280 --fps 30 --duration 80.30
 *   node render_film.mjs --html film.html --outDir review/sheet_frames --step 60 --from 0 --to 2340
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import http from 'node:http';

const args = process.argv.slice(2);
const opt = (name, d) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : d;
};

const htmlPath = path.resolve(opt('--html', 'film.html'));
const outDir = path.resolve(opt('--outDir', 'frames'));
const width = Number(opt('--width', '720'));
const height = Number(opt('--height', '1280'));
const fps = Number(opt('--fps', '30'));
const duration = Number(opt('--duration', '60'));
const step = Number(opt('--step', '1'));
const quality = Number(opt('--quality', '92'));
const totalFrames = Math.max(1, Math.round(duration * fps));
const fromFrame = Number(opt('--from', '0'));
const toFrame = Number(opt('--to', String(totalFrames - 1)));

function findChrome() {
  const candidates = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome/Chromium not found. Install Google Chrome or set CHROME=/path/to/chrome.');
}

fs.mkdirSync(outDir, { recursive: true });

// Serve the repository root over localhost so the page can fetch GLBs / JSON (file:// fetch is blocked).
function findRoot(p) { let d = path.dirname(p); while (d !== path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', 'three'))) return d; d = path.dirname(d); } throw new Error('repo root with node_modules/three not found'); }
const root = path.resolve(opt('--root', findRoot(htmlPath)));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(root, u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const pageQuery = opt('--query', '');   // e.g. w=1080&h=1920&cam=...&nocap=1
const pageUrl = `http://127.0.0.1:${server.address().port}/${path.relative(root, htmlPath).split(path.sep).join('/')}` + (pageQuery ? '?' + pageQuery : '');

class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 1;
    this.pending = new Map();
    this.buf = Buffer.alloc(0);
  }
  connect() {
    return new Promise((resolve, reject) => {
      const u = new URL(this.wsUrl);
      const sock = net.createConnection(Number(u.port), u.hostname);
      this.sock = sock;
      const key = crypto.randomBytes(16).toString('base64');
      sock.on('connect', () => {
        sock.write(
          `GET ${u.pathname}${u.search} HTTP/1.1\r\n` +
          `Host: ${u.host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`
        );
      });
      let upgraded = false;
      sock.on('data', (chunk) => {
        this.buf = Buffer.concat([this.buf, chunk]);
        if (!upgraded) {
          const idx = this.buf.indexOf('\r\n\r\n');
          if (idx < 0) return;
          upgraded = true;
          this.buf = this.buf.subarray(idx + 4);
          resolve();
        }
        this._parseFrames();
      });
      sock.on('error', reject);
    });
  }
  _parseFrames() {
    while (this.buf.length >= 2) {
      const b0 = this.buf[0];
      const b1 = this.buf[1];
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        len = Number(this.buf.readBigUInt64BE(2));
        off = 10;
      }
      if (this.buf.length < off + len) return;
      const payload = this.buf.subarray(off, off + len);
      this.buf = this.buf.subarray(off + len);
      if ((b0 & 0x0f) === 1) {
        const msg = JSON.parse(payload.toString('utf8'));
        if (msg.id && this.pending.has(msg.id)) {
          const { res, rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        }
      }
    }
  }
  send(method, params = {}) {
    return new Promise((res, rej) => {
      const id = this.id++;
      this.pending.set(id, { res, rej });
      const data = Buffer.from(JSON.stringify({ id, method, params }));
      const mask = crypto.randomBytes(4);
      let hdr;
      if (data.length < 126) {
        hdr = Buffer.alloc(2);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | data.length;
      } else if (data.length < 65536) {
        hdr = Buffer.alloc(4);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | 126;
        hdr.writeUInt16BE(data.length, 2);
      } else {
        hdr = Buffer.alloc(10);
        hdr[0] = 0x81;
        hdr[1] = 0x80 | 127;
        hdr.writeBigUInt64BE(BigInt(data.length), 2);
      }
      const masked = Buffer.alloc(data.length);
      for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i % 4];
      this.sock.write(Buffer.concat([hdr, mask, masked]));
    });
  }
  close() {
    try { this.sock.end(); } catch {}
  }
}

async function waitPort(port) {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json`);
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Chromium DevTools port timeout');
}

const chromeBin = findChrome();
const port = 9300 + Math.floor(Math.random() * 500);
const userDir = `/tmp/w3d_${process.pid}_${Date.now()}`;
const chrome = spawn(chromeBin, [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu-sandbox',
  '--use-angle=metal',
  '--ignore-gpu-blocklist',
  '--enable-unsafe-swiftshader',
  '--allow-file-access-from-files',
  '--disable-web-security',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${userDir}`,
  `--window-size=${width},${height}`,
  'about:blank',
], { stdio: 'ignore' });

try {
  const targets = await waitPort(port);
  const page = targets.find((t) => t.type === 'page') || targets[0];
  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.connect();

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width, height, deviceScaleFactor: 1, mobile: false,
  });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url: pageUrl });

  let ready = false;
  for (let i = 0; i < 1200; i++) {
    const r = await cdp.send('Runtime.evaluate', { expression: 'window.__WORLD_ERROR__ || (window.__WORLD_READY__ ? "READY" : "")', returnByValue: true });
    const v = r?.result?.value;
    if (v === 'READY') { ready = true; break; }
    if (v) throw new Error('film page error: ' + v);
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!ready) {   // print what the page logged before giving up (a silent hang is otherwise impossible to diagnose)
    const lg = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify((window.__logs || []).slice(-20))', returnByValue: true }).catch(() => null);
    for (const l of JSON.parse(lg?.result?.value || '[]')) console.log('PAGE', l);
    // a module that fails to load (bad import, syntax error) never fires window.onerror: import it again to get the reason
    const src = await cdp.send('Runtime.evaluate', { expression: `Promise.all([...document.querySelectorAll('script[type=module]')].map((s) => s.src ? import(s.src).then(() => 'ok ' + s.src, (e) => 'FAIL ' + s.src + ': ' + e) : 'inline')).then((r) => r.join(' | '))`, awaitPromise: true, returnByValue: true }).catch(() => null);
    console.log('PAGE modules:', src?.result?.value);
    const eng = await cdp.send('Runtime.evaluate', { expression: `import('./engine/boot.js').then(() => 'engine ok', (e) => 'engine FAIL: ' + e)`, awaitPromise: true, returnByValue: true }).catch(() => null);
    console.log('PAGE', eng?.result?.value);
    throw new Error('world never became ready (120 s)');
  }

  const exportDir = opt('--export', '');
  if (exportDir) {   // lookdev mode: dump the posed world at each --times as GLB
    fs.mkdirSync(exportDir, { recursive: true });
    for (const t of opt('--times', '').split(',').map(Number)) {
      const ev = await cdp.send('Runtime.evaluate', { expression: `window.__exportGLB(${t})`, awaitPromise: true, returnByValue: true });
      if (ev?.exceptionDetails) throw new Error('__exportGLB failed: ' + JSON.stringify(ev.exceptionDetails).slice(0, 800));
      const f = path.join(exportDir, `world_${t.toFixed(2)}.glb`); fs.writeFileSync(f, Buffer.from(ev.result.value, 'base64')); console.log('GLB', f);
    }
  }
  const shotsOut = opt('--shots', '');
  if (shotsOut) {   // the shot list: position, target, move, lens, duration and easing of every shot
    const ev = await cdp.send('Runtime.evaluate', { expression: 'window.__shots()', returnByValue: true });
    if (ev?.exceptionDetails) throw new Error('__shots failed: ' + JSON.stringify(ev.exceptionDetails).slice(0, 800));
    fs.writeFileSync(shotsOut, ev.result.value); console.log('SHOTS', shotsOut);
  }
  const dumpOut = opt('--dump', '');
  if (dumpOut) {   // cartoon-shorts-kit checkers: camera, soles and body columns of every frame (window.__dump)
    const [d0, d1] = opt('--dump-range', '0,1e9').split(',').map(Number), fps = Number(opt('--fps', '30'));
    const ev = await cdp.send('Runtime.evaluate', { expression: `window.__dump(${fps}, ${d0}, ${d1})`, returnByValue: true });
    if (ev?.exceptionDetails) throw new Error('__dump failed: ' + JSON.stringify(ev.exceptionDetails).slice(0, 800));
    fs.writeFileSync(dumpOut, ev.result.value); console.log('DUMP', dumpOut);
  }
  const qaOut = opt('--qa', '');
  if (qaOut) {   // regression probe mode: no screenshots, dump camera/scene invariants as JSON
    const times = opt('--times', '').split(',').map(Number);
    const ev = await cdp.send('Runtime.evaluate', { expression: `JSON.stringify(window.__qa(${JSON.stringify(times)}))`, returnByValue: true });
    if (ev?.exceptionDetails) throw new Error('__qa failed: ' + JSON.stringify(ev.exceptionDetails).slice(0, 800));
    fs.writeFileSync(qaOut, ev.result.value); console.log('QA', qaOut);
  }
  const t0 = Date.now();
  let count = 0;
  const list = opt('--list', '') ? opt('--list', '').split(',').map(Number) : null;
  const frameList = (qaOut || exportDir || shotsOut || dumpOut) ? [] : list || Array.from({ length: Math.floor((toFrame - fromFrame) / step) + 1 }, (_, i) => fromFrame + i * step);
  const totalToRender = frameList.length;
  for (const f of frameList) {
    const sec = f / fps;
    const ev = await cdp.send('Runtime.evaluate', { expression: `window.renderAtTime(${sec.toFixed(6)})`, awaitPromise: true, returnByValue: true });
    if (ev?.exceptionDetails) throw new Error('renderAtTime failed at ' + sec + ': ' + JSON.stringify(ev.exceptionDetails).slice(0, 800));
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
    const fname = path.join(outDir, `f_${String(f).padStart(5, '0')}.jpg`);
    fs.writeFileSync(fname, Buffer.from(shot.data, 'base64'));
    if (count === 0) {   // page warnings/errors (shader compile errors, missing assets) after the first frame
      const lg = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify((window.__logs || []).slice(0, 12))', returnByValue: true });
      for (const l of JSON.parse(lg?.result?.value || '[]')) console.log('PAGE', l);
    }
    count++;
    if (count % 60 === 0 || count === totalToRender) {
      const dt = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Captured ${count}/${totalToRender} (t=${sec.toFixed(2)}s) in ${dt}s`);
    }
  }
  cdp.close();
  console.log('DONE');
} finally {
  try { chrome.kill('SIGKILL'); } catch {}
  try { server.close(); } catch {}
  setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {} }, 100);
}
