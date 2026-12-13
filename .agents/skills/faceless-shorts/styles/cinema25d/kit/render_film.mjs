#!/usr/bin/env node
/**
 * cinema25d / render_film.mjs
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
const userDir = `/tmp/c25d_${process.pid}_${Date.now()}`;
const chrome = spawn(chromeBin, [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu-sandbox',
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
  await cdp.send('Page.navigate', { url: `file://${htmlPath}` });

  for (let i = 0; i < 150; i++) {
    const r = await cdp.send('Runtime.evaluate', { expression: 'Boolean(window.__CINEMA_READY__)' });
    if (r?.result?.value === true) break;
    await new Promise((r) => setTimeout(r, 100));
  }

  const t0 = Date.now();
  let count = 0;
  const totalToRender = Math.floor((toFrame - fromFrame) / step) + 1;
  for (let f = fromFrame; f <= toFrame; f += step) {
    const sec = f / fps;
    await cdp.send('Runtime.evaluate', { expression: `window.renderAtTime(${sec.toFixed(6)})` });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality });
    const fname = path.join(outDir, `f_${String(f).padStart(5, '0')}.jpg`);
    fs.writeFileSync(fname, Buffer.from(shot.data, 'base64'));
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
  setTimeout(() => { try { fs.rmSync(userDir, { recursive: true, force: true }); } catch {} }, 100);
}
