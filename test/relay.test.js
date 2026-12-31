import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../server.js';
import worker, { Classroom } from '../worker.js';
import fs from 'node:fs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = async (f, what = 'it') => { for (let i = 0; i < (process.env.TEST_URL ? 3000 : 400); i++) { const v = await f(); if (v) return v; await sleep(10); } throw Error('waited too long for ' + what); };
function browser(base, send = fetch) { // keeps cookies, like a phone or the teacher's browser
  const jar = {}, cookie = () => Object.entries(jar).map((c) => c.join('=')).join('; ');
  const go = async (p, m, headers = {}) => { const r = await send(new Request(base + p, { headers: { cookie: cookie(), ...(m && { 'content-type': 'application/json' }), ...headers }, ...(m && { method: 'POST', body: typeof m === 'string' ? m : JSON.stringify(m) }) })); for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; } return r; };
  const live = async (p, hear) => { const c = new AbortController(), r = await send(new Request(base + p, { headers: { cookie: cookie() }, signal: c.signal })), got = [], reader = r.status === 200 && r.body.getReader(), o = { got, status: r.status, ended: false, last: () => got.at(-1), close: () => { reader.cancel?.().catch(() => {}); c.abort(); } }; (async () => { let s = ''; const d = new TextDecoder(); try { for (;;) { const { done, value } = await reader.read(); if (done) break; s += d.decode(value, { stream: true }); let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.startsWith('data: ')) { const v = JSON.parse(l.slice(6)); got.push(v); hear?.(v); } } } } catch {} o.ended = true; })(); return o; };
  return { jar, go, live, boot: async (p) => JSON.parse(/const BOOT=(\{.*?\})<\/script>/.exec(await (await go(p)).text())[1]) };
}

// Runs web/live.js, the real code of the teacher's tab, against a relay.
let tabs = 0;
async function teacher(base, send, store = {}) {
  const t = {};
  const b = browser(base, send); await b.go('/'); const lines = [], ok = [];
  class Events { constructor(p) { this.readyState = 0; if (t.shut) return; b.live(p, (v) => this.readyState !== 2 && this.onmessage?.({ data: JSON.stringify(v) })).then((l) => { this.l = l; if (l.status !== 200) { this.readyState = 2; this.onerror?.(); } else this.readyState = 1; }); lines.push(this); } close() { this.readyState = 2; this.l?.close(); } }
  const world = { location: { hostname: 'x', origin: base }, document: { hidden: false, addEventListener() {}, removeEventListener() {} }, navigator: { sendBeacon: (p, blob) => blob.text().then((x) => b.go(p, x)) }, addEventListener: (k, f) => { if (k === 'pagehide') t.hide = f; }, removeEventListener() {}, sessionStorage: store, Blob, EventSource: Events, fetch: async (p, o = {}) => { if (t.shut) throw Error('closed'); return b.go(p, o.body); } };
  const key = '__tab' + ++tabs; globalThis[key] = world; const src = fs.readFileSync(new URL('../web/live.js', import.meta.url), 'utf8').replace("'./room.js'", JSON.stringify(new URL('../web/room.js', import.meta.url).href));
  const api = (await import('data:text/javascript,' + encodeURIComponent(`const { ${Object.keys(world).join(', ')} } = globalThis.${key};\n` + src))).default;
  let v = null; const acts = []; Object.defineProperties(t, Object.getOwnPropertyDescriptors({ b, api, store, lines, acts, ok, close() { t.hide(); t.shut = true; lines.at(-1).close(); }, get v() { return v; }, get id() { return api.link.split('/').at(-1); }, get key() { return api.view().key; }, open: () => api.open((x) => { if (x.act || x.moved) acts.push(x); else v = x; }, (x) => ok.push(x)) }));
  t.start = async (names = ['Ana', 'Bo', 'Cy']) => { await api.make('EECE 330', names, 0); t.open(); await wait(() => v && ok.includes(true), 'the teacher'); return t; }; return t;
}
const join = async (t, base, i = 0, send) => { const p = browser(base, send), { view } = await p.boot(`/${t.id}/${t.key}`); assert.equal(view.s, 'who'); p.in = async (m) => (await p.go(`/live/${t.id}/in`, m)).json(); p.v = await p.in({ do: 'claim', id: view.free[i][0] }); return p; };
const quiet = (hub) => wait(() => hub.empty && hub.beat === null, 'the class to stop'); // a class that is over must not keep running
const server = async (c, o) => { if (process.env.TEST_URL) return { base: process.env.TEST_URL }; // the same tests against a copy that is already running
  const app = await start({ port: 0, quiet: true, ...o }); c.after(() => app.close()); return { app, base: `http://localhost:${app.port}` }; };
const lesson = async (c, names, o) => { const { app, base } = await server(c, o), t = await (await teacher(base)).start(names); c.after(() => t.acts.some((a) => a.moved) || t.api.finish()); return { app, base, t }; };

async function whole(c, base, send) {
  const t = await (await teacher(base, send)).start(), id = t.id, ana = await join(t, base, 0, send); assert.equal(ana.v.s, 'you'); const line = await ana.live(`/live/${id}/phone`); await wait(() => line.last()?.s === 'you'); await wait(() => t.v.here.length === 1);
  t.api.run({ do: 'ask', text: 'Ok?', options: ['Yes', 'No'], right: 0 }); const q = await wait(() => line.last().s === 'ask' && line.last()); assert.ok(!('right' in q.q)); assert.equal((await ana.in({ do: 'vote', n: q.q.n, a: 0 })).a, 0); await wait(() => t.v.answered === 1); assert.equal(t.v.counts, null);
  await ana.in({ do: 'act', kind: 'wave' }); await wait(() => t.acts.some((a) => a.act === 'wave')); t.api.run({ do: 'reveal' }); await wait(() => line.last().s === 'answer'); assert.deepEqual(api(t).counts, [1, 0]);
  t.api.finish(); await wait(() => line.last().over && line.ended, 'the goodbye'); assert.equal(line.last().s, 'closed'); assert.equal((await ana.boot('/' + id)).view.over, true); assert.equal('room' in t.store, false, 'the tab forgets the class');
}
const api = (t) => t.api.view();
test('a whole class, from the first scan to the goodbye', async (c) => { const { app, base } = await server(c); await whole(c, base); if (app) for (const h of app.hubs.values()) await quiet(h); });
test('the same class on the Cloudflare version', async (c) => {
  const rooms = new Map(), env = { ASSETS: { fetch: async (u) => { try { return new Response(fs.readFileSync(new URL('../web' + new URL(u).pathname, import.meta.url))); } catch { return new Response('', { status: 404 }); } } }, CLASSROOM: { idFromName: (n) => n, get: (n) => { if (!rooms.has(n)) rooms.set(n, new Classroom()); return rooms.get(n); } } };
  await whole(c, 'https://class.example', (req) => { const cookie = req.headers.get('cookie'); return worker.fetch(new Request(req, { headers: { ...Object.fromEntries(req.headers), cookie } }), env); }); assert.equal(rooms.size, 1); for (const r of rooms.values()) await quiet(r.hub);
});
test('reloading the teacher\'s tab loses nobody, and phones wait for it', async (c) => {
  const { base, t } = await lesson(c, undefined, { grace: 80, patience: 200 }), ana = await join(t, base), line = await ana.live(`/live/${t.id}/phone`); t.api.run({ do: 'ask', text: 'Ok?', options: ['Yes', 'No'], right: 0 }); await wait(() => line.last()?.s === 'ask'); await wait(() => t.store.room?.includes('"ask"'));
  t.close(); await wait(() => line.last().s === 'closed', 'the phone to notice'); assert.equal((await ana.go(`/live/${t.id}/in`, { do: 'vote', n: 1, a: 1 })).status, 503, 'the phone is told to try again');
  const again = await teacher(base, undefined, t.store); Object.assign(again.b.jar, t.b.jar); assert.equal(again.api.resume(), true); again.open(); await wait(() => line.last().s === 'ask', 'the class to come back'); assert.equal((await ana.in({ do: 'vote', n: 1, a: 1 })).a, 1); await wait(() => again.v?.answered === 1); again.api.finish(); line.close();
});
test('an answer sent while the teacher\'s tab reloads is handed back at once', async (c) => {
  const { base, t } = await lesson(c), id = t.id, ana = await join(t, base), host = await t.b.live(`/live/${id}/host`); await wait(() => host.last()?.phones); const t0 = Date.now(), vote = ana.go(`/live/${id}/in`, { do: 'hi' }); await wait(() => host.last()?.m); await t.b.go(`/live/${id}/send`, { away: true }); assert.equal((await vote).status, 503); assert.ok(Date.now() - t0 < 2000);
});
test('old lines are renewed, and a class nobody is in goes quiet', { skip: !!process.env.TEST_URL }, async (c) => {
  const { app, base, t } = await lesson(c, undefined, { pulse: 40, life: 200 }), ana = await join(t, base), line = await ana.live(`/live/${t.id}/phone`), hub = app.hubs.get(t.id); await wait(() => line.ended, 'the old line to end'); await wait(() => t.lines.length > 2, 'the teacher to renew');
  assert.equal((await ana.in({ do: 'hi' })).s, 'you'); assert.equal(t.acts.some((a) => a.moved), false); t.shut = true; t.lines.at(-1).close(); await wait(() => hub.empty && hub.beat === null, 'the class to go quiet');
});
test('nobody can take over a class, and a second tab replaces the first', async (c) => {
  const { base, t } = await lesson(c), thief = browser(base); assert.equal((await thief.go(`/live/${t.id}/send`, {})).status, 401); await thief.go('/'); assert.equal((await thief.go(`/live/${t.id}/send`, { bye: true })).status, 409); assert.equal((await thief.live(`/live/${t.id}/host`)).status, 409);
  const second = await t.b.live(`/live/${t.id}/host`); await wait(() => t.acts.some((a) => a.moved)); await wait(() => second.got[0]?.phones); second.close();
});
test('odd requests are refused without breaking anything', async (c) => {
  const { base, t } = await lesson(c, ['</script><script>alert(1)</script>', 'Bo']), x = browser(base), html = await (await x.go(`/${t.id}/${t.key}`)).text(); assert.ok(!html.includes('</script><script>alert')); assert.ok(html.includes('alert(1)'));
  const inn = `/live/${t.id}/in`; assert.equal((await x.go(inn, '{')).status, 400); assert.equal((await x.go(inn, '[]')).status, 400); assert.equal((await x.go(inn, {}, { 'content-type': 'text/plain' })).status, 400); assert.equal((await x.go(inn, { do: 'code', code: 'x'.repeat(5000) })).status, 400); assert.equal((await x.go(inn)).status, 405);
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/data/x.json', '/room.json', '/%00.js', '/toolong', `/live/${t.id}/hello`]) assert.ok([400, 404].includes((await x.go(p)).status), p);
  for (const m of [{ do: 'mark', id: 1, on: true }, { do: 'finish' }, { do: 'nope' }, { do: 'claim', id: 'x' }, { do: 'code', code: {} }]) assert.equal((await x.go(inn, m)).status, 200); assert.equal(t.v.here.length, 0); assert.equal(t.v.phase, 'code');
  for (const p of ['/', '/' + t.id]) { const h = (await fetch(base + p)).headers, csp = h.get('content-security-policy'); if (p !== '/') assert.match(csp, /script-src 'self' 'sha256-/); assert.ok(!/script-src[^;]*unsafe/.test(csp)); assert.equal(h.get('x-content-type-options'), 'nosniff'); assert.match(h.get('set-cookie'), /HttpOnly/); }
});
test('a laptop opens the link and types the code', async (c) => {
  const { base, t } = await lesson(c), first = t.key, ana = browser(base); t.api.run({ do: 'by', by: 'link' }); assert.notEqual(t.key, first); assert.equal((await ana.boot('/' + t.id.toLowerCase())).view.s, 'scan');
  const say = async (m) => (await ana.go(`/live/${t.id}/in`, m)).json(); let v = await say({ do: 'code', code: 'ZZZZZZ' }); assert.deepEqual([v.s, v.wrong], ['scan', true]); assert.equal((await say({ do: 'claim', id: 1 })).s, 'scan'); assert.equal(t.api.view().here.length, 0, 'the link alone counts nobody');
  v = await say({ do: 'code', code: t.key.toLowerCase() }); assert.equal(v.s, 'who'); assert.equal((await say({ do: 'claim', id: v.free[0][0] })).s, 'you');
});
test('a link opened before the class waits, and one device cannot flood it', async (c) => {
  const { base, t } = await lesson(c), x = browser(base); assert.deepEqual((await x.boot('/ZZZZZ')).view, { s: 'closed' }); assert.equal((await x.boot('/ZZZZZ/ABCDEF')).code, 'ABCDEF', 'the phone keeps the code and sends it again');
  const all = await Promise.all(Array.from({ length: 70 }, () => x.go(`/live/${t.id}/in`, { do: 'code', code: 'ZZZZZZ' }))); assert.equal(all.filter((r) => r.status === 429).length, 10); assert.equal((await join(t, base)).v.s, 'you', 'others are not held up');
});
test('120 phones scan and vote at the same moment', async (c) => {
  const names = Array.from({ length: 120 }, (_, i) => 'Student ' + (i + 1)), { base, t } = await lesson(c, names), k = t.key, phones = names.map(() => browser(base)), t0 = performance.now();
  const boots = await Promise.all(phones.map((p) => p.boot(`/${t.id}/${k}`))); assert.ok(boots.every((b) => b.view.s === 'who')); const lines = await Promise.all(phones.map((p) => p.live(`/live/${t.id}/phone`))); await Promise.all(phones.map((p, i) => p.go(`/live/${t.id}/in`, { do: 'claim', id: boots[i].view.free[i][0] }))); await wait(() => t.v.here.length === 120);
  t.api.run({ do: 'ask', text: 'Ok?', options: ['Yes', 'No'], right: 0 }); await wait(() => lines.every((l) => l.last()?.s === 'ask')); await Promise.all(phones.map((p, i) => p.go(`/live/${t.id}/in`, { do: 'vote', n: 1, a: i % 3 ? 0 : 1 }))); await wait(() => t.v.answered === 120); assert.ok(Object.values(t.v.votes).every((a) => a === -1)); t.api.run({ do: 'reveal' }); await wait(() => lines.every((l) => l.last().s === 'answer')); assert.deepEqual(t.api.view().counts, [80, 40]);
  const took = performance.now() - t0; console.log(`120 phones: ${Math.round(took)} ms`); assert.ok(took < 15000); lines.forEach((l) => l.close());
});
