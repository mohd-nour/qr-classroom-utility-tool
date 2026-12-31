// QR Classroom. Run it with "node server.js". There is nothing to install and no database.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { randomBytes, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Room, csv } from './web/room.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), WEB = path.join(HERE, 'web');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.txt': 'text/plain; charset=utf-8' };
const YEAR = 34560000; // 400 days, the longest a browser keeps a cookie
const CLASS_ID = /^[a-f0-9]{16}$/, CODE = /^\/[A-HJ-NP-Z2-9]{6}$/;
const hash = (s) => createHash('sha256').update(s).digest('hex');
// The browser runs only the scripts this server sent, and no other site may put these pages in a frame.
const guard = (script) => ({ 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'SAMEORIGIN', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin', 'content-security-policy': `default-src 'self'; script-src 'self'${script}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'` });
const GUESSES = 200, CLASSES = 30, LINES = 4; // wrong codes a minute and new classes an hour from one address, and live connections for one device

export function start({ port = 4200, data = path.join(HERE, 'data'), publicUrl = '', now = Date.now, quiet = false } = {}) {
  fs.mkdirSync(data, { recursive: true });

  /* ---- classes, one small file each ---- */
  const rooms = new Map(), owners = new Map(), lastRoom = new Map(); // lastRoom: which class a phone scanned last
  const walls = new Map(), phones = new Map(); // open connections, by class
  const file = (id) => path.join(data, id + '.json'), dirty = new Map();
  const write = (id) => {
    clearTimeout(dirty.get(id)); dirty.delete(id); const room = rooms.get(id); if (!room) return;
    const tmp = file(id) + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ owner: owners.get(id), room }), { mode: 0o600 }); fs.renameSync(tmp, file(id));
  };
  const add = (room, owner) => {
    const id = room.d.id; rooms.set(id, room); owners.set(id, owner); walls.set(id, new Set()); phones.set(id, new Set());
    let waiting = false;
    room.changed = () => { if (!dirty.has(id)) dirty.set(id, setTimeout(write, 400, id)); if (!waiting) { waiting = true; setTimeout(() => { waiting = false; show(id); }, 30); } };
    room.acted = (who, kind) => walls.get(id).forEach((c) => send(c.res, { act: kind, id: who }));
  };
  for (const f of fs.readdirSync(data)) if (f.endsWith('.json')) {
    try { const { owner, room } = JSON.parse(fs.readFileSync(path.join(data, f), 'utf8')); if (room.live) room.live.votes ??= {}; add(new Room(room), owner); } catch (e) { console.error(`Could not read ${f}:`, e.message); }
  }

  /* ---- live updates: each screen gets what it should show, only when that changes ---- */
  let count = Date.now(); const numbered = (v) => ({ ...v, t: ++count });
  const send = (res, o) => res.write(`data: ${typeof o === 'string' ? o : JSON.stringify(o)}\n\n`);
  function show(id) {
    const room = rooms.get(id); if (!room) return;
    if (walls.get(id).size) {
      const { people, questions, ...rest } = room.wallView(), slow = JSON.stringify({ people, questions }), quick = JSON.stringify(rest);
      for (const c of walls.get(id)) { if (c.slow !== slow) { c.slow = slow; c.quick = quick; send(c.res, { ...rest, people, questions }); } else if (c.quick !== quick) { c.quick = quick; send(c.res, quick); } }
    }
    for (const c of phones.get(id)) { const v = JSON.stringify(room.phoneView(c.phone)); if (v !== c.last) { c.last = v; send(c.res, numbered(JSON.parse(v))); } }
  }
  function listen(req, res, set, c) {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' }); res.write('retry: 2000\n\n');
    const same = [...set].filter((o) => o.who === c.who); if (same.length >= LINES) { set.delete(same[0]); same[0].res.end(); }
    c.res = res; set.add(c); req.on('close', () => set.delete(c));
  }
  const beat = setInterval(() => { for (const all of [walls, phones]) for (const set of all.values()) for (const c of set) c.res.write(':\n\n'); }, 20000);
  // Codes only change, and only work, while a teacher's screen is open.
  const roller = setInterval(() => { const t = now(); for (const [id, room] of rooms) if (room.live && walls.get(id).size && t - room.rolledAt >= room.codeMs - 50) { room.roll(t); show(id); } }, 250);

  // Counts tries from one address, so nobody can guess codes or fill the disk.
  const tries = new Map(), tried = (key) => { const e = tries.get(key); return e && e.until > now() ? e : null; }, over = (key, limit) => (tried(key)?.n ?? 0) >= limit, count1 = (key, ms) => { const e = tried(key); if (e) e.n++; else tries.set(key, { n: 1, until: now() + ms }); };
  const sweep = setInterval(() => { const t = now(); for (const [k, e] of tries) if (e.until <= t) tries.delete(k); }, 5000);
  const from = (req) => { const ip = address(req); return ip.includes(':') && !ip.startsWith('::ffff:') ? ip.split(':').slice(0, 4).join(':') : ip; }; // one home or phone has a whole block of IPv6 addresses
  const address = (req) => (publicUrl && String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1).trim()) || req.socket.remoteAddress || ''; // behind a proxy, the proxy names the visitor last

  /* ---- pages ---- */
  const files = new Map();
  const load = (dir, base = '') => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name), u = `${base}/${e.name}`; if (e.isDirectory()) load(p, u); else { const raw = fs.readFileSync(p), type = TYPES[path.extname(p)] ?? 'application/octet-stream'; files.set(u, { raw, type, gz: /text|svg/.test(type) ? zlib.gzipSync(raw, { level: 9 }) : null, tag: `"${hash(raw).slice(0, 16)}"` }); } } };
  load(WEB);
  const home = files.get('/index.html').raw.toString().replace('<html lang="en">', '<html lang="en" data-live>');
  const only = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => ` 'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join('');
  const homeGuard = guard(only(home));
  const student = files.get('/student.html').raw.toString().replace('<script src="face.js"></script><script src="student.js"></script>', () => `<script>const BOOT=/*boot*/null</script><script>${files.get('/face.js').raw}</script><script>${files.get('/student.js').raw}</script>`); // one request instead of three
  const page = (req, res, html, headers = {}) => {
    const zip = /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), body = zip ? zlib.gzipSync(html) : Buffer.from(html);
    res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store', 'content-length': body.length, ...(html === home ? homeGuard : guard(only(html))), ...(zip && { 'content-encoding': 'gzip' }), ...headers }).end(body);
  };
  const json = (res, o, code = 200, headers = {}) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers }).end(JSON.stringify(o));
  const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split(/; */).map((c) => c.split('=')).filter((c) => /^[A-Za-z0-9_-]{22}$/.test(c[1] ?? '')));
  const secure = (req) => req.headers['x-forwarded-proto'] === 'https' || publicUrl.startsWith('https:');
  const setCookie = (req, name, value) => ({ 'set-cookie': `${name}=${value}; Path=/; Max-Age=${YEAR}; HttpOnly; SameSite=Lax${secure(req) ? '; Secure' : ''}` });
  const busy = (res) => json(res, { error: 'Too many tries. Wait a minute.' }, 429, { 'retry-after': '60' });
  const newId = () => randomBytes(16).toString('base64url');
  const body = (req) => new Promise((ok, no) => {
    if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) return no(Object.assign(Error('Send JSON.'), { code: 415 }));
    let size = 0; const parts = []; req.on('data', (d) => { size += d.length; if (size > 65536) { no(Object.assign(Error('Too long.'), { code: 413 })); req.destroy(); } else parts.push(d); });
    req.on('end', () => { try { const o = JSON.parse(Buffer.concat(parts)); if (!o || typeof o !== 'object') throw 0; ok(o); } catch { no(Object.assign(Error('That is not JSON.'), { code: 400 })); } }); req.on('error', no);
  });
  const roomOf = (phone) => rooms.get(lastRoom.get(phone)) ?? [...rooms.values()].find((r) => r.live && r.owner(phone)) ?? null;
  const phoneView = (phone) => roomOf(phone)?.phoneView(phone) ?? { s: 'scan' };

  const scan = (key, phone, req) => { // false when this address has guessed wrong too often
    const who = 'code ' + from(req); if (over(who, GUESSES) && ![...rooms.values()].some((r) => r.owner(phone))) return false; let found = false; // devices with a name are never locked out
    for (const [id, room] of rooms) if (room.keys.has(key)) { found = true; if (room.fresh(key, now()) || room.owner(phone)) lastRoom.set(phone, id); room.scan(key, phone, now()); }
    if (!found) count1(who, 60000); return true;
  };

  const SWITCH = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>QR Classroom</title><link rel="stylesheet" href="/app.css"><body><main style="display:grid;place-content:center;justify-items:center;gap:1.6rem;height:100%;padding:2rem;text-align:center"><h1>Open another teacher’s classes?</h1><p>This computer already has classes of its own. If you switch, they will no longer show here.</p><form method="post" class="end"><a class="btn" href="/">Keep my classes</a><button class="btn dark">Switch</button></form></main></body></html>';

  const server = http.createServer(async (req, res) => {
    try {
      let p; try { p = new URL(req.url, 'http://x').pathname; } catch { return json(res, { error: 'That address does not work.' }, 400); }
      const get = req.method === 'GET', post = req.method === 'POST', ck = cookies(req), device = ck.phone && hash(ck.phone); // only a fingerprint of a device's key is kept

      /* a student's phone or laptop: a scanned code opens /CODE, and the link opens /join, where the code is typed */
      if (get && (p === '/join' || CODE.test(p))) {
        const secret = ck.phone ?? newId(), phone = hash(secret); const stop = p !== '/join' && !scan(p.slice(1), phone, req);
        return page(req, res, student.replace('/*boot*/null', () => JSON.stringify(numbered(stop ? { s: 'scan', busy: true } : phoneView(phone))).replace(/</g, '\\u003c')), setCookie(req, 'phone', secret));
      }
      if (p === '/in' && post) {
        if (!device) return json(res, { s: 'scan' }); const m = await body(req);
        if (m.do === 'code') { if (!scan(String(m.code).toUpperCase(), device, req)) return busy(res); const v = phoneView(device); return json(res, numbered({ ...v, ...(v.s === 'scan' && { wrong: true }) })); }
        const room = roomOf(device);
        room?.phone(device, m, now()); return json(res, numbered(phoneView(device)));
      }
      if (get && p === '/in/live') {
        const room = device && roomOf(device); if (!room) return res.writeHead(204).end();
        const c = { phone: device, who: device, last: JSON.stringify(room.phoneView(device)) }; listen(req, res, phones.get(room.d.id), c); return send(res, numbered(JSON.parse(c.last)));
      }

      /* the teacher */
      if (get && p === '/') return page(req, res, home, ck.teacher ? {} : setCookie(req, 'teacher', newId()));
      if (/^\/t\/[A-Za-z0-9_-]{22}$/.test(p) && (get || post)) { // a link must not quietly swap a teacher's own classes for someone else's
        const me = ck.teacher && hash(ck.teacher), mine = ck.teacher !== p.slice(3) && [...owners.values()].includes(me), ours = !req.headers.origin || URL.canParse(req.headers.origin) && new URL(req.headers.origin).host === req.headers.host;
        if (post && (!ours || req.headers['sec-fetch-site'] === 'cross-site')) return json(res, { error: 'Open the link itself.' }, 403);
        if (get && mine) return page(req, res, SWITCH, { 'referrer-policy': 'same-origin' }); // so the button says which site it came from
        return res.writeHead(303, { location: '/', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store', ...setCookie(req, 'teacher', p.slice(3)) }).end();
      }
      if (p.startsWith('/api/')) {
        if (!ck.teacher) return json(res, { error: 'Open the home page first.' }, 401);
        const me = hash(ck.teacher), mine = [...rooms.values()].filter((r) => owners.get(r.d.id) === me), [, , what, id, part] = p.split('/');
        if (get && what === 'classes') return json(res, mine.map((r) => r.summary()));
        if (get && what === 'link') return json(res, { path: '/t/' + ck.teacher, urls: publicUrl ? [publicUrl] : addresses(server.address().port) });
        if (post && what === 'class' && !id) {
          const m = await body(req), who = 'class ' + from(req); if (over(who, CLASSES)) return busy(res); if (mine.length >= 60 || rooms.size >= 5000) return json(res, { error: 'There is no room for another class.' }, 409);
          const room = Room.make(randomBytes(8).toString('hex'), m.course, m.names, m.tint); if (!room.people.length) return json(res, { error: 'Add at least one name.' }, 400);
          count1(who, 3600000); add(room, me); write(room.d.id); return json(res, room.summary(), 201);
        }
        const room = what === 'class' && CLASS_ID.test(id ?? '') && owners.get(id) === me ? rooms.get(id) : null;
        if (!room) return json(res, { error: 'That class is not here.' }, 404);
        if (get && part === 'live') { const c = { who: me }; listen(req, res, walls.get(id), c); if (room.live && now() - room.rolledAt >= room.codeMs) room.roll(now()); return show(id); }
        if (get && part === 'attendance') return json(res, room.attendance());
        if (get && part === 'attendance.csv') return res.writeHead(200, { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="attendance.csv"; filename*=UTF-8''${encodeURIComponent(room.d.course + ' attendance.csv')}` }).end(csv(room.attendance()));
        if (post && !part) {
          const m = await body(req);
          if (m.do === 'delete') { for (const s of [walls, phones]) { s.get(id).forEach((c) => c.res.end()); s.delete(id); } clearTimeout(dirty.get(id)); dirty.delete(id); rooms.delete(id); owners.delete(id); fs.rmSync(file(id), { force: true }); return json(res, {}); }
          room.run(m, now()); return json(res, room.summary());
        }
      }

      /* files */
      const f = get && files.get(p);
      if (f) {
        const head = { 'cache-control': 'no-cache', etag: f.tag }; if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, head).end();
        const zip = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''), out = zip ? f.gz : f.raw;
        return res.writeHead(200, { ...head, 'content-type': f.type, 'content-length': out.length, 'x-content-type-options': 'nosniff', ...(zip && { 'content-encoding': 'gzip' }) }).end(out);
      }
      if (get && !path.extname(p)) return res.writeHead(303, { location: '/join' }).end(); // a mistyped code
      json(res, { error: 'Not found.' }, 404);
    } catch (e) {
      if (!e.code || typeof e.code !== 'number') console.error(e);
      if (!res.headersSent) json(res, { error: typeof e.code === 'number' ? e.message : 'Something went wrong.' }, typeof e.code === 'number' ? e.code : 500); else res.end();
    }
  });

  const close = () => { clearInterval(beat); clearInterval(roller); clearInterval(sweep); for (const id of [...dirty.keys()]) write(id); server.closeAllConnections(); return new Promise((r) => server.close(r)); };
  return new Promise((ok, no) => server.once('error', no).listen(port, () => { if (!quiet) banner(server.address().port, publicUrl); ok({ server, rooms, close, port: server.address().port }); }));
}

// Addresses a phone on the same Wi-Fi can reach, most likely first.
export function addresses(port) {
  const rank = (a) => /virtual|vethernet|wsl|docker|vmware|vbox|hyper|tailscale|zerotier|utun/i.test(a.name) ? 9 : a.ip.startsWith('192.168.') ? 0 : a.ip.startsWith('10.') ? 1 : 2;
  return Object.entries(os.networkInterfaces()).flatMap(([name, l]) => l.filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map((i) => ({ name, ip: i.address }))).sort((a, b) => rank(a) - rank(b)).map((a) => `http://${a.ip}:${port}`);
}
const banner = (port, url) => console.log(`\nQR Classroom is running.\n\n  On this computer:  http://localhost:${port}\n  Students join at:  ${url || addresses(port)[0] || '(connect to Wi-Fi first)'}\n`);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { close } = await start({ port: +process.env.PORT || 4200, data: process.env.DATA_DIR || undefined, publicUrl: (process.env.PUBLIC_URL ?? '').replace(/\/+$/, '') });
  for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await close(); process.exit(0); });
}
