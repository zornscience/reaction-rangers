#!/usr/bin/env node
// Zero-dependency static preview for the built game.
//
// It serves dist/ under a nested path on purpose, to prove the build does not
// depend on living at the site root. Anything outside that path is a 404.
//
//   node scripts/serve.mjs            loopback only (this computer)
//   node scripts/serve.mjs --lan      also reachable from devices on the same network
//   node scripts/serve.mjs --port 5000 --base /any/nested/path/

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const root = resolve(fileURLToPath(new URL('..', import.meta.url)), option('--dir', 'dist'));
const port = Number(option('--port', process.env.PORT ?? 4173));
const lan = flag('--lan');
const host = lan ? '0.0.0.0' : '127.0.0.1';
let base = option('--base', '/zornscience/reaction-rangers/');
if (!base.startsWith('/')) base = '/' + base;
if (!base.endsWith('/')) base += '/';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}

const server = createServer(async (req, res) => {
  const stamp = new Date().toISOString().slice(11, 19);
  const log = (status) => console.log(`${stamp} ${status} ${req.method} ${req.url}`);
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      log(405);
      return send(res, 405, 'Method not allowed');
    }
    const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pathname === base.slice(0, -1)) {
      log(301);
      return send(res, 301, '', { Location: base });
    }
    if (!pathname.startsWith(base)) {
      log(404);
      return send(res, 404, `Not found. The game is at ${base}`, { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    let rel = pathname.slice(base.length);
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const file = normalize(join(root, rel));
    if (file !== root && !file.startsWith(root + sep)) {
      log(403);
      return send(res, 403, 'Forbidden');
    }
    const info = await stat(file).catch(() => null);
    if (!info || !info.isFile()) {
      log(404);
      return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    }
    const body = await readFile(file);
    log(200);
    send(res, 200, req.method === 'HEAD' ? '' : body, {
      'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': body.length,
    });
  } catch (err) {
    log(500);
    send(res, 500, 'Server error');
    console.error(err);
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Try: node scripts/serve.mjs --port ${port + 1}`);
  } else {
    console.error(err.message);
  }
  process.exit(1);
});

const indexOk = await stat(join(root, 'index.html')).catch(() => null);
if (!indexOk) {
  console.error('No build found in dist/. Run "npm run build" first (or "npm run play").');
  process.exit(1);
}

server.listen(port, host, () => {
  console.log('Static preview of dist/');
  console.log(`  This computer:  http://127.0.0.1:${port}${base}`);
  if (lan) {
    const addresses = Object.values(networkInterfaces())
      .flat()
      .filter((n) => n && n.family === 'IPv4' && !n.internal)
      .map((n) => n.address);
    if (addresses.length === 0) {
      console.log('  Same Wi-Fi:     no network address found. Is this computer connected?');
    }
    for (const address of addresses) console.log(`  Same Wi-Fi:     http://${address}:${port}${base}`);
    console.log('  Anyone on this network can open that address while this is running.');
  } else {
    console.log('  Loopback only. For a phone on the same Wi-Fi: npm run preview:lan');
  }
  console.log('  Press Ctrl+C to stop.');
});
