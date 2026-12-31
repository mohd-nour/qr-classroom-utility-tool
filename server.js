// QR Classroom on your own computer. Run it with "node server.js". There is nothing to install, and nothing is saved.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Hub, site } from './relay.js';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

export function start({ port = 4200, quiet = false, ...timing } = {}) {
  const files = new Map(), load = (dir, base = '') => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name), u = `${base}/${e.name}`; if (e.isDirectory()) load(p, u); else { const raw = fs.readFileSync(p); files.set(u, { raw, type: TYPES[path.extname(p)] ?? 'application/octet-stream', etag: `"${createHash('sha256').update(raw).digest('hex').slice(0, 16)}"` }); } } }; load(WEB);
  const file = async (p) => { const f = files.get(p); return f ? new Response(f.raw, { headers: { 'content-type': f.type, etag: f.etag, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' } }) : new Response('Not found.', { status: 404 }); };
  const hubs = new Map(), hub = (room, req) => { if (!hubs.has(room)) hubs.set(room, new Hub(timing)); return hubs.get(room).fetch(req); };
  const sweep = setInterval(() => { for (const [k, h] of hubs) if (h.empty && Date.now() - h.touched > 60000) hubs.delete(k); }, 30000), zipped = new Map();

  const server = http.createServer(async (req, res) => {
    try {
      let url; try { url = new URL(req.url, `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers.host ?? 'localhost'}`); } catch { return res.writeHead(400).end(); }
      if (url.pathname === '/addresses') return res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(addresses(server.address().port)));
      let body; if (req.method === 'POST') { const parts = []; let size = 0; for await (const d of req) { if ((size += d.length) > 2e6) return res.writeHead(413, { connection: 'close' }).end(); parts.push(d); } body = Buffer.concat(parts); }
      const r = await site(new Request(url, { method: req.method, body, headers: { cookie: req.headers.cookie ?? '', 'content-type': req.headers['content-type'] ?? '' } }), { file, hub });
      const head = Object.fromEntries(r.headers), type = head['content-type'] ?? '';
      if (type.startsWith('text/event-stream')) { // stays open until either side leaves
        res.writeHead(200, head); const reader = r.body.getReader(); res.on('close', () => reader.cancel().catch(() => {}));
        for (;;) { const { done, value } = await reader.read(); if (done) return res.end(); res.write(value); }
      }
      if (head.etag && req.headers['if-none-match'] === head.etag) return res.writeHead(304, head).end();
      let out = Buffer.from(await r.arrayBuffer());
      if (out.length > 800 && /text|svg|json/.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) { const kept = zipped.get(head.etag); out = kept ?? zlib.gzipSync(out); if (head.etag && !kept) zipped.set(head.etag, out); head['content-encoding'] = 'gzip'; }
      res.writeHead(r.status, { ...head, ...(r.status !== 204 && { 'content-length': out.length }) }).end(out);
    } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }
  });

  const close = () => { clearInterval(sweep); for (const h of hubs.values()) h.close(); server.closeAllConnections(); return new Promise((r) => server.close(r)); };
  return new Promise((ok, no) => server.once('error', no).listen(port, () => { const { port } = server.address(); if (!quiet) console.log(`\nQR Classroom is running. Open it on the teacher's computer:\n\n  http://localhost:${port}\n`); ok({ hubs, close, port }); }));
}

// Addresses a phone on the same Wi-Fi can reach, most likely first.
export function addresses(port) {
  const rank = (a) => /virtual|vethernet|wsl|docker|vmware|vbox|hyper|tailscale|zerotier|utun/i.test(a.name) ? 9 : a.ip.startsWith('192.168.') ? 0 : a.ip.startsWith('10.') ? 1 : 2;
  return Object.entries(os.networkInterfaces()).flatMap(([name, l]) => l.filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map((i) => ({ name, ip: i.address }))).sort((a, b) => rank(a) - rank(b)).map((a) => `http://${a.ip}:${port}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await start({ port: +process.env.PORT || 4200 });
