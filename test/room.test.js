import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, csv, FRESH_MS, CODE_MS, TYPE_FRESH_MS } from '../web/room.js';

const T0 = 1_000_000_000_000, look = { hair: 1, hc: 0, glasses: 1, coat: 2, tone: 0, wear: 1, head: 2, eyes: 3, brow: 1, nose: 4, mouth: 5 };
function klass(names = ['Ana', 'Bo', 'Cy', 'Di']) { const r = Room.make('x', 'EECE 330', names); r.run({ do: 'begin' }, T0); return r; }
const join = (r, phone, name, now = T0) => { r.scan(r.key, phone, now); r.phone(phone, { do: 'claim', id: r.people.find((p) => p.name === name).id, look }, now); };
const id = (r, name) => r.people.find((p) => p.name === name).id;
const ask = (r, more) => r.run({ do: 'ask', text: 'Two plus two?', options: ['3', '4'], right: 1, ...more }, T0);

test('the first scan asks for a name, and the phone is remembered after that', () => {
  const r = klass(); r.scan(r.key, 'p1', T0); assert.equal(r.phoneView('p1').s, 'who'); assert.equal(r.phoneView('p1').free.length, 4);
  r.phone('p1', { do: 'claim', id: id(r, 'Bo'), look }, T0); assert.deepEqual([r.phoneView('p1').s, r.phoneView('p1').name, r.phoneView('p1').look], ['you', 'Bo', look]);
  r.run({ do: 'finish' }, T0); r.run({ do: 'begin' }, T0 + 1e6); assert.equal(r.phoneView('p1').s, 'scan'); r.scan(r.key, 'p1', T0 + 1e6); assert.equal(r.phoneView('p1').s, 'you');
});
test('a class saved before faces had parts still opens, and keeps what people chose', () => { const old = JSON.parse(JSON.stringify(klass())); old.students[0].look = { hair: 6, hc: 2, glasses: 2, coat: 3, tone: 4, wear: 0 }; const s = new Room(old).people[0].look; assert.deepEqual([s.hair, s.hc, s.glasses, s.coat, s.tone, s.wear], [6, 2, 2, 3, 4, 0]); assert.ok(Number.isInteger(s.eyes) && Number.isInteger(s.mouth)); });
test('the next class starts with nobody here, and the last one is kept', () => { const r = klass(); join(r, 'p1', 'Ana'); r.run({ do: 'finish' }, T0); r.run({ do: 'begin' }, T0 + 1e6); assert.equal(r.wallView().here.length, 0); assert.deepEqual(r.attendance().rows[0].here, [true, false]); });
test('whoever is on the list and did not scan is away', () => { const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Cy'); const v = r.wallView(); assert.equal(v.here.length, 2); assert.deepEqual(r.attendance().rows.map((x) => x.here[0]), [true, false, true, false]); });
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
  const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Bo'); ask(r); const n = r.live.q.n; assert.equal('right' in r.phoneView('p1').q, false);
  r.phone('p1', { do: 'vote', n, a: 0 }, T0); r.phone('p1', { do: 'vote', n, a: 1 }, T0); r.phone('p2', { do: 'vote', n, a: 0 }, T0); for (const a of [2, -1, 1.5, '1']) r.phone('p2', { do: 'vote', n, a }, T0); r.phone('p2', { do: 'vote', n: n + 1, a: 1 }, T0);
  assert.equal(r.wallView().counts, null); assert.deepEqual(Object.values(r.wallView().votes), [-1, -1], 'the wall hides every answer until the end'); assert.equal(r.wallView().answered, 2); r.run({ do: 'reveal' }, T0); assert.deepEqual(Object.values(r.wallView().votes), [1, 0]); r.phone('p2', { do: 'vote', n, a: 1 }, T0); assert.deepEqual(r.wallView().counts, [1, 1]); assert.deepEqual([r.phoneView('p1').right, r.phoneView('p1').count, r.phoneView('p1').total], [1, 1, 2]);
});
test('a secret vote never shows or stores who chose what', () => {
  const r = klass(); join(r, 'p1', 'Ana'); join(r, 'p2', 'Bo'); ask(r, { secret: true }); const n = r.live.q.n; r.phone('p1', { do: 'vote', n, a: 1 }, T0);
  const v = r.wallView(); assert.equal(v.counts, null); assert.deepEqual(Object.values(v.votes), [-1]); assert.equal(v.answered, 1); assert.equal('votes' in JSON.parse(JSON.stringify(r)).live, false); assert.equal(r.phoneView('p1').a, 1); assert.equal(r.phoneView('p2').a, null);
  r.run({ do: 'reveal' }, T0); assert.deepEqual(r.wallView().counts, [0, 1]); assert.deepEqual(r.wallView().votes, {}); const saved = JSON.parse(JSON.stringify(r)); assert.equal('answers' in saved.sessions[0].votes[0], false); assert.deepEqual(r.live.votes, {});
});
test('marking someone away also removes their vote', () => { const r = klass(); join(r, 'p1', 'Ana'); ask(r); r.phone('p1', { do: 'vote', n: r.live.q.n, a: 1 }, T0); r.run({ do: 'mark', id: id(r, 'Ana'), on: false }, T0); assert.equal(r.wallView().answered, 0); r.run({ do: 'reveal' }, T0); assert.deepEqual(r.wallView().counts, [0, 0]); });
test('a new phone can take the name after the teacher lets the old one go', () => { const r = klass(); join(r, 'old', 'Ana'); r.run({ do: 'forget', id: id(r, 'Ana') }, T0); join(r, 'new', 'Ana'); assert.equal(r.phoneView('new').name, 'Ana'); assert.equal(r.phoneView('old').s, 'scan'); });
test('changing the list keeps phones and attendance', () => { const r = klass(); join(r, 'p1', 'Bo'); r.run({ do: 'edit', course: 'New', names: ['Zed', 'Bo', 'Ana'] }, T0); assert.equal(r.phoneView('p1').name, 'Bo'); assert.deepEqual(r.attendance().rows.map((x) => [x.name, x.here[0]]), [['Zed', false], ['Bo', true], ['Ana', false]]); r.run({ do: 'edit', course: 'New', names: ['Zed', 'Ana'] }, T0); assert.equal(r.phoneView('p1').s, 'scan'); assert.equal(r.wallView().here.length, 0); });
test('two people with the same name both get a place', () => { const r = klass(['Ali', 'Ali']); r.scan(r.key, 'a', T0); r.phone('a', { do: 'claim', id: r.people[0].id }, T0); r.scan(r.key, 'b', T0); assert.deepEqual(r.phoneView('b').free, [[r.people[1].id, 'Ali']]); });
test('bad questions are ignored', () => { const r = klass(); for (const q of [{ text: '' }, { options: ['x'] }, { options: ['x', ''] }, { options: 'no' }]) ask(r, q); assert.equal(r.live.phase, 'code'); ask(r, { right: 7 }); assert.equal(r.live.q.right, null); });
test('an empty class leaves no record', () => { const r = klass(); r.run({ do: 'finish' }, T0); assert.equal(r.attendance().dates.length, 0); });
test('the spreadsheet is safe to open and keeps every name', () => { const r = klass(['=1+1', 'Zoë "Z", Ltd', 'ليا خوري']); join(r, 'p', 'ليا خوري'); const s = csv(r.attendance()); assert.ok(s.startsWith('\ufeff')); assert.match(s, /\n'=1\+1,Away,0 of 1/); assert.match(s, /"Zoë ""Z"", Ltd",Away/); assert.match(s, /ليا خوري,Here,1 of 1/); });
test('a class keeps its hall colour, and refuses one that does not exist', () => { const r = klass(); r.run({ do: 'edit', course: 'X', names: ['Ana'], tint: 3 }, T0); assert.equal(r.summary().tint, 3); r.run({ do: 'edit', course: 'X', names: ['Ana'], tint: 99 }, T0); assert.equal(r.wallView().tint, 3); });
test('the wall gets its own copy of the votes', () => { const r = klass(); join(r, 'p1', 'Ana'); ask(r); const before = r.wallView(); r.phone('p1', { do: 'vote', n: r.live.q.n, a: 1 }, T0); assert.deepEqual(before.votes, {}); });
test('a typed code works longer than a scanned one, but not forever', () => { const r = klass(); r.run({ do: 'by', by: 'link' }, T0); const old = r.key; r.scan(old, 'a', T0 + FRESH_MS); assert.equal(r.phoneView('a').s, 'who'); r.scan(old, 'b', T0 + TYPE_FRESH_MS); assert.equal(r.phoneView('b').s, 'scan'); });
