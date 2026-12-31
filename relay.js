// Passes messages between the teacher's tab, which holds the class, and the students' devices. It keeps nothing.
// It uses only what browsers, Node.js and Cloudflare all have, so server.js and worker.js share it.
const LETTERS = '[A-HJ-NP-Z2-9]', STUDENT = new RegExp(`^/(${LETTERS}{5})(?:/(${LETTERS}{6}))?/?$`, 'i'), LIVE = new RegExp(`^/live/(${LETTERS}{5})/(host|send|phone|in)$`);
const PHONES = 400, LINES = 4, RATE = 60; // devices in one class, open connections for one device, and messages from one device in ten seconds
const enc = new TextEncoder();

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const none = (status) => new Response(null, { status, headers: { 'cache-control': 'no-store' } });
async function read(req, max) { // a JSON object, or nothing
  if (!/^application\/json\b/.test(req.headers.get('content-type') ?? '')) return null;
  const s = await req.text(); if (s.length > max) return null;
  try { const o = JSON.parse(s); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; }
}

// One open screen. Messages go down it as they happen.
class Line {
  constructor(ended, signal) { this.ended = ended; this.open = true; this.born = Date.now(); this.body = new ReadableStream({ start: (c) => { this.c = c; }, cancel: () => this.end() }); this.raw('retry: 2000\n\n'); signal?.addEventListener('abort', () => this.end()); }
  raw(s) { if (!this.open) return; try { if (this.c.desiredSize < -500) throw 0; this.c.enqueue(enc.encode(s)); } catch { this.end(); } } // a screen that stopped reading is let go
  send(o) { this.raw(`data: ${JSON.stringify(o)}\n\n`); }
  end() { if (!this.open) return; this.open = false; try { this.c.close(); } catch {} this.ended(this); }
  get response() { return new Response(this.body, { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } }); }
}

/* ---- one class ---- */
export class Hub {
  constructor({ patience = 8000, grace = 8000, pulse = 5000, life = 600000 } = {}) { Object.assign(this, { patience, grace, pulse, life, teacher: '', host: null, over: false, phones: new Map(), asked: new Map(), sent: new Map(), n: 0, beat: null, touched: Date.now() }); }
  get empty() { return !this.host && !this.phones.size; }

  async fetch(req) {
    const { pathname, searchParams } = new URL(req.url), who = searchParams.get('who'), todo = pathname.slice(1); this.touched = Date.now();
    if (todo === 'host' || todo === 'send') { // the first browser to open a class is its teacher
      if (this.over || this.teacher && this.teacher !== who) return json({ error: 'That class belongs to someone else.' }, 409); this.teacher = who;
      return todo === 'host' ? this.hosts(req.signal) : this.deliver(await read(req, 2e6));
    }
    if (todo === 'phone') return this.listens(who, req.signal);
    if (todo === 'hello') { const code = searchParams.get('code'), r = await this.ask(who, code ? { do: 'code', code } : { do: 'hi' }, 1500); return r ? json(r) : none(503); }
    const m = await read(req, 4000); if (!m) return json({ error: 'Send a small JSON object.' }, 400);
    if (!this.allowed(who)) return json({ error: 'Too many tries. Wait a moment.' }, 429);
    const r = await this.ask(who, m, this.patience); return r ? json(r) : none(503); // the device keeps it and tries again
  }

  hosts(signal) {
    this.host?.send({ moved: true }); const old = this.host; this.host = null; old?.end(); this.drop(); clearTimeout(this.gone);
    const line = this.host = new Line(() => { if (this.host !== line) return; this.host = null; this.drop(); this.rest(); this.gone = setTimeout(() => { if (!this.host && !this.over) this.all({ s: 'closed' }); }, this.grace); }, signal);
    line.send({ phones: [...this.phones.keys()] }); this.wake(); return line.response;
  }
  listens(who, signal) {
    if (this.over) return none(204); const mine = this.phones.get(who) ?? new Set(); if (!mine.size && this.phones.size >= PHONES) return none(503);
    if (mine.size >= LINES) [...mine][0].end();
    const line = new Line(() => { mine.delete(line); if (!mine.size && this.phones.get(who) === mine) this.phones.delete(who); this.rest(); }, signal); mine.add(line); this.phones.set(who, mine); this.wake();
    if (this.host) this.host.send({ who, m: { do: 'hi' }, fresh: true }); else line.send({ s: 'closed' });
    return line.response;
  }
  ask(who, m, ms) { // hands a message to the teacher's tab and waits for its answer
    if (this.over) return { s: 'closed', over: true }; if (!this.host) return null;
    return new Promise((ok) => { const re = ++this.n, done = (v) => { clearTimeout(t); this.asked.delete(re); ok(v); }, t = setTimeout(done, ms, null); this.asked.set(re, { who, done }); this.host.send({ re, who, m }); });
  }
  drop() { for (const a of [...this.asked.values()]) a.done(null); } // whatever the tab had not answered is sent again
  deliver(o) {
    if (!o) return json({ error: 'Send JSON.' }, 400); if (o.away) { this.host?.end(); return none(204); } // the teacher's tab is closing or being reloaded
    for (const [re, v] of Object.entries(o.re ?? {})) this.asked.get(+re)?.done(v);
    for (const [ids, v] of o.to ?? []) for (const id of ids) this.phones.get(id)?.forEach((l) => l.send(v));
    if (o.bye) { this.over = true; for (const a of [...this.asked.values()]) a.done({ s: 'closed', over: true }); this.all({ s: 'closed', over: true }, true); this.host?.end(); }
    return none(204);
  }
  all(v, last) { for (const set of [...this.phones.values()]) for (const l of [...set]) { l.send(v); if (last) l.end(); } }
  allowed(who) { const t = Date.now(); let e = this.sent.get(who); if (!e || e.until < t) { if (this.sent.size > 2000) this.sent.clear(); this.sent.set(who, e = { n: 0, until: t + 10000 }); } return ++e.n <= RATE; }

  // A quiet line is closed by some networks, so each one carries a small sign of life. An old line is ended and opens again by itself, so one whose screen is long gone cannot keep a class running.
  // The teacher's line gets one often, because a closed screen is noticed only after a few. Phones get every third, to spare their batteries.
  wake() {
    let n = 0;
    this.beat ??= setInterval(() => {
      const t = Date.now(), h = this.host; n++; if (h) { if (t - h.born > this.life + this.pulse * 3) h.end(); else h.send(t - h.born > this.life ? { again: true } : { beat: 1 }); }
      for (const set of [...this.phones.values()]) for (const l of [...set]) if (t - l.born > this.life) l.end(); else if (n % 3 === 0) l.raw(':\n\n');
    }, this.pulse);
  }
  rest() { if (this.empty) { clearInterval(this.beat); this.beat = null; } }
  close() { clearTimeout(this.gone); this.over = true; this.all({ s: 'closed' }, true); this.host?.end(); }
}

/* ---- the pages ---- */
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''), sha = (s) => crypto.subtle.digest('SHA-256', enc.encode(s));
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))), newId = () => b64(crypto.getRandomValues(new Uint8Array(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
// The browser runs only the scripts that came with the page, and no other site may put these pages in a frame.
async function page(html, headers) {
  const own = await Promise.all([...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(async (m) => ` 'sha256-${b64(await sha(m[1]))}'`));
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'SAMEORIGIN', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-resource-policy': 'same-origin',
    'content-security-policy': `default-src 'self'; script-src 'self'${own.join('')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'`, ...headers } });
}

// file(path) gives a file from web/ as a Response. hub(room, request) hands a request to that class.
export async function site(req, { file, hub }) {
  const url = new URL(req.url), p = url.pathname, get = req.method === 'GET';
  const old = /(?:^|; *)me=([A-Za-z0-9_-]{22})(?:;|$)/.exec(req.headers.get('cookie') ?? '')?.[1], me = old ?? newId();
  const cookie = old ? {} : { 'set-cookie': `me=${me}; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}` };
  const ask = async (room, what, init) => hub(room, new Request(`http://hub/${what}${what.includes('?') ? '&' : '?'}who=${hex(await sha(me)).slice(0, 32)}`, { ...init, signal: req.signal })); // only a fingerprint of a device's cookie goes any further
  const text = async (name) => (await file(name)).text();

  if (get && p === '/') return page((await text('/index.html')).replace('<html lang="en">', '<html lang="en" data-live>'), cookie);

  const s = get && STUDENT.exec(p);
  if (s) { // the code in the address is handed over at once, so a slow device is not late
    const room = s[1].toUpperCase(), code = s[2]?.toUpperCase(), [html, face, student, r] = await Promise.all([text('/student.html'), text('/face.js'), text('/student.js'), ask(room, 'hello' + (code ? '?code=' + code : ''))]);
    const boot = JSON.stringify({ room, view: r.ok ? await r.json() : { s: 'closed' }, ...(code && !r.ok && { code }) }).replace(/</g, '\\u003c');
    return page(html.replace('<script src="face.js"></script><script src="student.js"></script>', () => `<script>const BOOT=${boot}</script><script>${face}</script><script>${student}</script>`), cookie); // one request instead of three
  }

  const l = LIVE.exec(p);
  if (l) {
    const post = l[2] === 'send' || l[2] === 'in'; if (req.method !== (post ? 'POST' : 'GET')) return none(405); if (!old) return json({ error: 'Open the page first.' }, 401);
    return ask(l[1], l[2], post ? { method: 'POST', headers: { 'content-type': req.headers.get('content-type') ?? '' }, body: await req.text() } : {});
  }
  if (get && /\.\w+$/.test(p)) return file(p);
  return new Response('That link does not work. Check it with your teacher.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
