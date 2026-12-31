import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, csv, FRESH_MS, CODE_MS, TYPE_FRESH_MS } from '../web/room.js';

const T0 = 1_000_000_000_000, look = { hair: 1, hc: 0, glasses: 1, coat: 2, tone: 0, wear: 1, head: 2, eyes: 3, brow: 1, nose: 4, mouth: 5 };
function klass(names = ['Ana', 'Bo', 'Cy', 'Di']) { return Room.make('x', 'EECE 330', names, 0, T0); }
const join = (r, phone, name, now = T0) => { r.scan(r.key, phone, now); r.phone(phone, { do: 'claim', id: r.people.find((p) => p.name === name).id, look }, now); };
const id = (r, name) => r.people.find((p) => p.name === name).id;
const ask = (r, more) => r.run({ do: 'ask', text: 'Two plus two?', options: ['3', '4'], right: 1, ...more }, T0);

test('the first scan asks for a name, and a second one asks nothing', () => {
  const r = klass(); r.scan(r.key, 'p1', T0); assert.equal(r.phoneView('p1').s, 'who'); assert.equal(r.phoneView('p1').free.length, 4);
  r.phone('p1', { do: 'claim', id: id(r, 'Bo'), look }, T0); assert.deepEqual([r.phoneView('p1').s, r.phoneView('p1').name, r.phoneView('p1').look], ['you', 'Bo', look]);
  r.scan(r.key, 'p1', T0); assert.equal(r.phoneView('p1').s, 'you');
});
test('reloading the tab carries on where the class was', () => { const r = klass(); join(r, 'p1', 'Ana'); const old = r.key; r.scan(old, 'p2', T0); ask(r); r.phone('p1', { do: 'vote', n: r.d.q.n, a: 1 }, T0); const s = Room.from(JSON.parse(JSON.stringify(r))); assert.deepEqual(s.phoneView('p1'), r.phoneView('p1')); assert.equal(s.phoneView('p1').a, 1); assert.equal(s.phoneView('p2').s, 'who'); s.scan(old, 'p3', T0 + 1000); assert.equal(s.phoneView('p3').s, 'who'); });
test('when the class is over, nobody can do anything', () => { const r = klass(); join(r, 'p1', 'Ana'); r.run({ do: 'finish' }, T0); assert.deepEqual([r.phoneView('p1').s, r.phoneView('p1').over], ['closed', true]); r.scan(r.key, 'p2', T0); r.run({ do: 'mark', id: 2, on: true }, T0); assert.deepEqual(r.wallView().here, [1]); });
test('whoever is on the list and did not scan is away', () => { const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Cy'); const v = r.wallView(); assert.equal(v.here.length, 2); assert.match(csv(v), /Ana,Here\r\nBo,Away\r\nCy,Here\r\nDi,Away$/); });
test('nobody can take a taken name, or a second name', () => {
  const r = klass(); join(r, 'p1', 'Ana'); r.scan(r.key, 'p2', T0); r.phone('p2', { do: 'claim', id: id(r, 'Ana') }, T0); assert.equal(r.phoneView('p2').s, 'who'); assert.ok(!r.phoneView('p2').free.some(([, n]) => n === 'Ana'));
  r.phone('p1', { do: 'claim', id: id(r, 'Bo') }, T0); r.scan(r.key, 'p1', T0); assert.equal(r.phoneView('p1').name, 'Ana'); assert.equal(r.wallView().here.length, 1);
});
test('a code stops working, and a late scan waits for the teacher', () => {
  const r = klass(), old = r.key; join(r, 'p1', 'Ana'); r.run({ do: 'mark', id: id(r, 'Ana'), on: false }, T0);
  r.scan(old, 'new', T0 + FRESH_MS); assert.equal(r.phoneView('new').s, 'scan'); r.scan('ABCDEF', 'p1', T0); assert.equal(r.phoneView('p1').s, 'scan');
  r.scan(old, 'p1', T0 + FRESH_MS); assert.equal(r.phoneView('p1').s, 'late'); assert.equal(r.wallView().here.length, 0); r.run({ do: 'mark', id: id(r, 'Ana'), on: true }, T0); assert.equal(r.phoneView('p1').s, 'you'); assert.deepEqual(r.wallView().late, []);
});
test('a slow phone has several codes worth of time', () => { const r = klass(), old = r.key; r.roll(T0 + CODE_MS); r.roll(T0 + 2 * CODE_MS); r.scan(old, 'p', T0 + 3 * CODE_MS); assert.equal(r.phoneView('p').s, 'who'); });
test('a phone that never scanned cannot see names or do anything', () => { const r = klass(); r.phone('x', { do: 'claim', id: 1 }, T0); r.phone('x', { do: 'vote', n: 1, a: 0 }, T0); assert.deepEqual(r.phoneView('x'), { course: 'EECE 330', tint: 0, s: 'scan' }); assert.equal(r.wallView().here.length, 0); });
test('votes count once, can change, and stop at the answer', () => {
  const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Bo'); ask(r); const n = r.d.q.n; assert.equal('right' in r.phoneView('p1').q, false);
  r.phone('p1', { do: 'vote', n, a: 0 }, T0); r.phone('p1', { do: 'vote', n, a: 1 }, T0); r.phone('p2', { do: 'vote', n, a: 0 }, T0); for (const a of [2, -1, 1.5, '1']) r.phone('p2', { do: 'vote', n, a }, T0); r.phone('p2', { do: 'vote', n: n + 1, a: 1 }, T0);
  assert.equal(r.wallView().counts, null); assert.deepEqual(Object.values(r.wallView().votes), [-1, -1], 'the wall hides every answer until the end'); assert.equal(r.wallView().answered, 2); r.run({ do: 'reveal' }, T0); assert.deepEqual(Object.values(r.wallView().votes), [1, 0]); r.phone('p2', { do: 'vote', n, a: 1 }, T0); assert.deepEqual(r.wallView().counts, [1, 1]); assert.deepEqual([r.phoneView('p1').right, r.phoneView('p1').count, r.phoneView('p1').total], [1, 1, 2]);
});
test('a secret vote never shows or stores who chose what', () => {
  const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Bo'); ask(r, { secret: true }); const n = r.d.q.n; r.phone('p1', { do: 'vote', n, a: 1 }, T0);
  const v = r.wallView(); assert.equal(v.counts, null); assert.deepEqual(Object.values(v.votes), [-1]); assert.equal(v.answered, 1); assert.equal('votes' in JSON.parse(JSON.stringify(r)), false); assert.ok(Room.from(JSON.parse(JSON.stringify(r)))); assert.equal(r.phoneView('p1').a, 1); assert.equal(r.phoneView('p2').a, null);
  r.run({ do: 'reveal' }, T0); assert.deepEqual(r.wallView().counts, [0, 1]); assert.deepEqual(r.wallView().votes, {}); assert.deepEqual(r.d.votes, {});
});
test('marking someone away also removes their vote', () => { const r = klass(); join(r, 'p1', 'Ana'); ask(r); r.phone('p1', { do: 'vote', n: r.d.q.n, a: 1 }, T0); r.run({ do: 'mark', id: id(r, 'Ana'), on: false }, T0); assert.equal(r.wallView().answered, 0); r.run({ do: 'reveal' }, T0); assert.deepEqual(r.wallView().counts, [0, 0]); });
test('a new phone can take the name after the teacher lets the old one go', () => { const r = klass(); join(r, 'old', 'Ana'); r.run({ do: 'forget', id: id(r, 'Ana') }, T0); join(r, 'new', 'Ana'); assert.equal(r.phoneView('new').name, 'Ana'); assert.equal(r.phoneView('old').s, 'scan'); });
test('a missing name can be added during the class', () => { const r = klass(); r.run({ do: 'add', name: '  Zed  ' }, T0); r.run({ do: 'add', name: ' ' }, T0); assert.deepEqual(r.people.map((p) => p.name), ['Ana', 'Bo', 'Cy', 'Di', 'Zed']); join(r, 'p', 'Zed'); assert.deepEqual(r.wallView().here, [5]); });
test('two people with the same name both get a place', () => { const r = klass(['Ali', 'Ali']); r.scan(r.key, 'a', T0); r.phone('a', { do: 'claim', id: r.people[0].id }, T0); r.scan(r.key, 'b', T0); assert.deepEqual(r.phoneView('b').free, [[r.people[1].id, 'Ali']]); });
test('bad questions are ignored', () => { const r = klass(); for (const q of [{ text: '' }, { options: ['x'] }, { options: ['x', ''] }, { options: 'no' }]) ask(r, q); assert.equal(r.d.phase, 'code'); ask(r, { right: 7 }); assert.equal(r.d.q.right, null); });
test('the spreadsheet is safe to open and keeps every name', () => { const r = klass(['=1+1', 'Zoë "Z", Ltd', 'ليا خوري']); join(r, 'p', 'ليا خوري'); const s = csv(r.wallView()); assert.ok(s.startsWith('\ufeff')); assert.match(s, /\n'=1\+1,Away/); assert.match(s, /"Zoë ""Z"", Ltd",Away/); assert.match(s, /ليا خوري,Here/); });
test('a hall colour that does not exist becomes the first one', () => { assert.equal(Room.make('x', 'X', ['Ana'], 3).wallView().tint, 3); assert.equal(Room.make('x', 'X', ['Ana'], 99).wallView().tint, 0); });
test('the wall gets its own copy of the votes', () => { const r = klass(); join(r, 'p1', 'Ana'); ask(r); const before = r.wallView(); r.phone('p1', { do: 'vote', n: r.d.q.n, a: 1 }, T0); assert.deepEqual(before.votes, {}); });
test('a typed code works longer than a scanned one, but not forever', () => { const r = klass(); r.run({ do: 'by', by: 'link' }, T0); const old = r.key; r.scan(old, 'a', T0 + FRESH_MS); assert.equal(r.phoneView('a').s, 'who'); r.scan(old, 'b', T0 + TYPE_FRESH_MS); assert.equal(r.phoneView('b').s, 'scan'); });
