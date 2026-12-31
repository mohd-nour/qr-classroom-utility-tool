import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { start } from '../server.js';

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'qr-classroom-')), run = (o) => start({ port: 0, quiet: true, ...o });
const wait = async (f, what = 'it') => { for (let i = 0; i < 200; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 15)); } throw Error('waited too long for ' + what); };
function browser(base) { // keeps cookies, like a phone or a teacher's browser
  const jar = {}; const go = async (p, m, headers = {}) => { const r = await fetch(base + p, { redirect: 'manual', headers: { cookie: Object.entries(jar).map((c) => c.join('=')).join('; '), ...(m && { 'content-type': 'application/json' }), ...headers }, ...(m && { method: 'POST', body: JSON.stringify(m) }) }); for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; } return r; };
  const live = async (p) => { const c = new AbortController(), r = await fetch(base + p, { headers: { cookie: Object.entries(jar).map((x) => x.join('=')).join('; ') }, signal: c.signal }), got = []; (async () => { let s = ''; try { for await (const d of r.body.pipeThrough(new TextDecoderStream())) { s += d; let i; while ((i = s.indexOf('\n\n')) >= 0) { const l = s.slice(0, i); s = s.slice(i + 2); if (l.startsWith('data: ')) got.push(JSON.parse(l.slice(6))); } } } catch {} })(); return { got, last: () => got.at(-1), close: () => c.abort() }; };
  return { jar, go, live, boot: async (p) => JSON.parse(/const BOOT=(\{.*?\})<\/script>/.exec(await (await go(p)).text())[1]) };
}
async function lesson(app, names = ['Ana', 'Bo', 'Cy']) { const base = `http://localhost:${app.port}`, t = browser(base); await t.go('/'); const { id } = await (await t.go('/api/class', { course: 'EECE 330', names })).json(); await t.go('/api/class/' + id, { do: 'begin' }); const wall = await t.live(`/api/class/${id}/live`), v = await wait(() => wall.last()); return { base, t, id, wall, key: () => wall.got.findLast((g) => g.key).key, v }; }

test('a whole lesson over the network', async () => {
  const data = dir(); let app = await run({ data }); const { base, t, id, wall, key } = await lesson(app), ana = browser(base);
  let v = await ana.boot('/' + key()); assert.equal(v.s, 'who'); const line = await ana.live('/in/live'); v = await (await ana.go('/in', { do: 'claim', id: v.free[0][0] })).json(); assert.equal(v.s, 'you'); await wait(() => wall.last().here.length === 1);
  await t.go('/api/class/' + id, { do: 'ask', text: 'Ok?', options: ['Yes', 'No'], right: 0, secret: true }); const q = await wait(() => line.last()?.s === 'ask' && line.last()); await ana.go('/in', { do: 'vote', n: q.q.n, a: 0 }); await wait(() => wall.last().answered === 1);
  assert.ok(!JSON.stringify(wall.last()).includes('"votes":{"1":0}')); await new Promise((r) => setTimeout(r, 500)); assert.ok(!JSON.parse(fs.readFileSync(path.join(data, id + '.json'))).room.live.votes);
  await ana.go('/in', { do: 'act', kind: 'wave' }); await wait(() => wall.got.some((g) => g.act === 'wave')); await t.go('/api/class/' + id, { do: 'reveal' }); await wait(() => line.last().s === 'answer');
  line.close(); wall.close(); await app.close(); app = await run({ data }); const again = browser(`http://localhost:${app.port}`); Object.assign(again.jar, ana.jar); assert.equal((await again.boot('/join')).s, 'answer', 'a restart in the middle of a class loses nobody'); await app.close();
});
test('one teacher cannot reach another teacher\'s class', async () => {
  const app = await run({ data: dir() }), { base, id, t, wall } = await lesson(app), other = browser(base); assert.equal((await other.go('/api/classes')).status, 401); await other.go('/'); assert.deepEqual(await (await other.go('/api/classes')).json(), []);
  for (const p of ['', '/live', '/attendance', '/attendance.csv']) assert.equal((await other.go(`/api/class/${id}${p}`)).status, 404); assert.equal((await other.go('/api/class/' + id, { do: 'delete' })).status, 404); assert.equal(app.rooms.size, 1);
  const { path: p } = await (await t.go('/api/link')).json(), laptop = browser(base); await laptop.go(p); assert.equal((await (await laptop.go('/api/classes')).json()).length, 1); wall.close(); await app.close();
});
test('odd requests are refused without breaking anything', async () => {
  const app = await run({ data: dir() }), { base, t, id, wall } = await lesson(app, ['</script><script>alert(1)</script>', 'Bo']), x = browser(base);
  assert.equal((await fetch(base + '/in', { method: 'POST', headers: { cookie: 'phone=' + 'a'.repeat(22), 'content-type': 'text/plain' }, body: '{}' })).status, 415); await x.go('/join'); assert.equal((await fetch(base + '/in', { method: 'POST', headers: { cookie: 'phone=' + 'a'.repeat(22), 'content-type': 'application/json' }, body: '{' })).status, 400);
  for (const p of ['/../server.js', '/%2e%2e/server.js', '/..%2fserver.js', '/data/x.json', '/room.json', '/%00.js']) { const r = await x.go(p); assert.ok([303, 404].includes(r.status), p + r.status); } const key = wall.got.findLast((g) => g.key).key, html = await (await x.go('/' + key)).text(); assert.ok(!html.includes('</script><script>alert')); assert.ok(html.includes('alert(1)'));
  assert.equal((await t.go('/api/class', { course: 'x', names: [] })).status, 400); for (const m of [{ do: 'mark', id: 'x' }, { do: 'nope' }, { do: 'ask' }, []]) assert.ok((await t.go('/api/class/' + id, m)).status < 500); wall.close(); await app.close();
});
test('codes change while the wall is open, and stop when it is closed', async () => {
  let shift = 0; const app = await run({ data: dir(), now: () => Date.now() + shift }), { wall, key, base } = await lesson(app), first = key(); shift = 9000; await wait(() => key() !== first, 'a new code'); assert.equal((await browser(base).boot('/' + first)).s, 'who'); shift = 60000; await wait(() => key() !== first); assert.equal((await browser(base).boot('/' + first)).s, 'scan');
  wall.close(); await new Promise((r) => setTimeout(r, 60)); shift += 60000; const k = key(); await new Promise((r) => setTimeout(r, 400)); assert.equal((await browser(base).boot('/' + k)).s, 'scan'); await app.close();
});
test('120 phones scan and vote at the same moment', async () => {
  const app = await run({ data: dir() }), names = Array.from({ length: 120 }, (_, i) => 'Student ' + (i + 1)), { base, t, id, wall, key } = await lesson(app, names), k = key(), phones = names.map(() => browser(base));
  const t0 = performance.now(), boots = await Promise.all(phones.map((p) => p.boot('/' + k))), lines = await Promise.all(phones.map((p) => p.live('/in/live'))); await Promise.all(phones.map((p, i) => p.go('/in', { do: 'claim', id: boots[i].free[i][0] }))); await wait(() => wall.last().here.length === 120);
  await t.go('/api/class/' + id, { do: 'ask', text: 'Ok?', options: ['Yes', 'No'], right: 0 }); await wait(() => lines.every((l) => l.last()?.s === 'ask')); await Promise.all(phones.map((p, i) => p.go('/in', { do: 'vote', n: 1, a: i % 3 ? 0 : 1 }))); await wait(() => wall.last().answered === 120); assert.equal(wall.last().counts, null); assert.ok(Object.values(wall.last().votes).every((a) => a === -1)); await t.go('/api/class/' + id, { do: 'reveal' }); await wait(() => wall.last().phase === 'reveal'); assert.deepEqual(wall.last().counts, [80, 40]);
  const took = performance.now() - t0; console.log(`120 phones: ${Math.round(took)} ms`); assert.ok(took < 15000); lines.forEach((l) => l.close()); wall.close(); await app.close();
});
test('a laptop opens the link, types the code, and is remembered at the next class', async (c) => {
  const app = await run({ data: dir() }); c.after(() => app.close()); const { base, t, id, wall, key } = await lesson(app), ana = browser(base), first = key(); await t.go('/api/class/' + id, { do: 'by', by: 'link' }); await wait(() => key() !== first); assert.equal(wall.last().by, 'link');
  assert.equal((await ana.boot('/join')).s, 'scan'); const type = async (code) => (await ana.go('/in', { do: 'code', code })).json();
  let v = await type('ZZZZZZ'); assert.deepEqual([v.s, v.wrong], ['scan', true]); assert.equal((await ana.go('/in', { do: 'claim', id: 1 })).status, 200); assert.equal(Object.keys(wall.last().here).length, 0); // the link alone counts nobody
  v = await type(key().toLowerCase()); assert.equal(v.s, 'who'); v = await (await ana.go('/in', { do: 'claim', id: v.free[0][0] })).json(); assert.equal(v.s, 'you');
  await t.go('/api/class/' + id, { do: 'finish' }); await t.go('/api/class/' + id, { do: 'begin' }); assert.equal((await ana.boot('/join')).s, 'scan'); const next = await wait(() => wall.last().phase && wall.last().key !== undefined && key()); await wait(async () => (await type(key())).s === 'you'); assert.ok(next); wall.close();
});
test('guessing codes is stopped, and devices that have a name are not locked out', async (c) => {
  let shift = 0; const app = await run({ data: dir(), now: () => Date.now() + shift }); c.after(() => app.close()); const { base, wall, key } = await lesson(app), ana = browser(base), v = await ana.boot('/' + key()); await ana.go('/in', { do: 'claim', id: v.free[0][0] });
  const thief = browser(base); await thief.boot('/join'); const type = async (b, code) => (await b.go('/in', { do: 'code', code })).status; let last; for (let i = 0; i < 201; i++) last = await type(thief, 'ZZZZZZ'); assert.equal(last, 429); assert.equal(await type(thief, key()), 429); assert.equal((await browser(base).boot('/' + key())).busy, true); assert.equal(await type(ana, key()), 200);
  shift = 61000; assert.equal(await type(thief, 'ZZZZZZ'), 200); wall.close();
});
test('a link cannot quietly swap a teacher\'s classes for someone else\'s', async (c) => {
  const app = await run({ data: dir() }); c.after(() => app.close()); const { base, t, wall } = await lesson(app), other = '/t/' + 'b'.repeat(22), before = t.jar.teacher; let r = await t.go(other); assert.equal(r.status, 200); assert.match(await r.text(), /Keep my classes/); assert.equal(t.jar.teacher, before);
  assert.equal((await t.go(other, {}, { origin: 'https://evil.example' })).status, 403); assert.equal((await t.go(other, {}, { origin: 'null' })).status, 403); assert.equal(t.jar.teacher, before); r = await t.go(other, {}, { origin: base }); assert.equal(r.status, 303); assert.equal(t.jar.teacher, 'b'.repeat(22)); wall.close();
});
test('pages only run their own scripts, and saved classes hold no device keys', async (c) => {
  const data = dir(), app = await run({ data }); c.after(() => app.close()); const { base, id, wall, key } = await lesson(app), ana = browser(base), v = await ana.boot('/' + key()); await ana.go('/in', { do: 'claim', id: v.free[0][0] });
  for (const p of ['/', '/join']) { const h = (await fetch(base + p)).headers, csp = h.get('content-security-policy'); assert.match(csp, /script-src 'self' 'sha256-/); assert.ok(!/script-src[^;]*unsafe/.test(csp)); assert.equal(h.get('x-content-type-options'), 'nosniff'); }
  await wait(() => fs.readFileSync(path.join(data, id + '.json'), 'utf8').includes('"here":{"1"'), 'the file'); assert.ok(!fs.readFileSync(path.join(data, id + '.json'), 'utf8').includes(ana.jar.phone)); assert.equal((await fetch(base + '//')).status, 400); wall.close();
});
