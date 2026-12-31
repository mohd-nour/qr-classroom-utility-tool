// The same class rules with pretend students and a pretend phone, so the page can be tried with nothing behind it.
import { Room } from './room.js';
const NAMES = ['Ethan Miller', 'Emma Johnson', 'Noah Davis', 'Olivia Wilson', 'Mason Clark', 'Ava Harris', 'Tyler Brooks', 'Sophia Lewis', 'Jacob Reed', 'Chloe Walker', 'Logan Carter', 'Hannah Young', 'Caleb Foster', 'Grace Bennett', 'Lucas Hayes', 'Madison Cole', 'Owen Parker', 'Lily Morgan', 'Dylan Hughes', 'Zoe Collins', 'Ryan Murphy', 'Natalie Price', 'Austin Bell', 'Megan Ross', 'Connor Gray', 'Abigail Ward'];
const QUESTION = { text: 'What is the worst case of quicksort?', options: ['n', 'n log n', 'n²'], right: 2 };
const frame = document.querySelector('.phone iframe'), tell = (m) => frame.contentWindow?.postMessage(m, location.origin), after = (s, f) => setTimeout(f, s * 1000);
let room = null, open = null;
const me = () => { if (open) tell({ view: open.room.phoneView('me') }); };

addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.source !== frame.contentWindow || !e.data.phone) return; const m = e.data.phone;
  if (m.do === 'ready') return me();
  if (!open) return; const { room } = open; open.touched = true;
  if (m.do === 'scan') room.scan(room.key, 'me', Date.now());
  else if (m.do === 'code') { room.scan(m.code, 'me', Date.now()); const v = room.phoneView('me'); if (v.s === 'scan') return tell({ view: { ...v, wrong: true } }); } else room.phone('me', m, Date.now()); me();
});

// Everyone else in the room: they arrive one by one, and take a moment to answer.
function crowd(o) {
  const { room } = o, L = room.d, stage = L.phase + (L.q?.n ?? ''); if (stage === o.stage) return; o.stage = stage;
  const go = (s, f) => after(s, () => open === o && o.stage === stage && f());
  if (L.phase === 'code') {
    const away = new Set(room.people.length > 8 ? [10].map((i) => i % room.people.length) : []);
    const others = room.people.filter((p, i) => !room.isHere(p.id) && !away.has(i) && p.phone !== 'me').sort(() => Math.random() - .5);
    if (!room.owner('me') || others.length > 6) others.forEach((p, k) => go(1.2 + k * .5 + Math.random() * .3, () => {
      if (p.phone === 'me' || !room.owner('me') && !room.people.some((q) => !q.phone && q !== p)) return; // always leaves a name for the visitor
      if (!p.phone) p.phone = 'pretend' + p.id; room.scan(room.key, p.phone, Date.now());
    }));
    if (!room.owner('me')) { // the phone shows how it is done, unless someone is already using it
      go(3.6, () => { if (!o.touched) { room.scan(room.key, 'me', Date.now()); me(); } });
      const mine = room.people.find((p) => p.name === 'Emma Johnson'); if (mine) { mine.phone ??= 'held'; go(3.5, () => { if (mine.phone === 'held') mine.phone = null; }); go(5.6, () => !o.touched && tell({ press: mine.id })); go(6.6, () => !o.touched && room.phone('me', { do: 'claim', id: mine.id }, Date.now())); }
    }
  }
  if (L.phase === 'ask') room.people.filter((p) => room.isHere(p.id) && p.phone !== 'me').sort(() => Math.random() - .5).forEach((p, k) => go(1.8 + k * .33 + Math.random() * .2, () => { const n = L.q.options.length, a = L.q.right !== null && Math.random() < .6 ? L.q.right : Math.floor(Math.random() * n); room.phone(p.phone ?? '', { do: 'vote', n: L.q.n, a }, Date.now()); }));
}
export default {
  demo: true, sample: { course: 'EECE 330', names: NAMES },
  async make(course, names, tint) {
    room = Room.make('DEMO', course, names, tint); room.d.questions.push(QUESTION);
    room.people.forEach((p, i) => Object.assign(p.look, { tone: [1, 3, 0, 2, 4, 1, 5, 2, 0, 3, 1, 2, 4][i % 13], hc: [0, 1, 2, 0, 1, 3, 0, 1, 4, 0, 2][i % 11] }, { 'Emma Johnson': { hair: 1, hc: 1, glasses: 1, coat: 6, tone: 1, wear: 1, head: 1, eyes: 5, brow: 0, nose: 0, mouth: 0 }, 'Hannah Young': { hair: 4, hc: 3 }, 'Tyler Brooks': { hair: 5 } }[p.name]));
  },
  resume: () => false,
  run(m) { room.run(m, Date.now()); },
  view: () => room.wallView(),
  link: 'https://class.example/KTRMB', code: (key) => 'QR CLASSROOM DEMO ' + key,
  open(show, online) {
    const mine = room, o = open = { room, stage: null, touched: false }; let wait = false;
    room.changed = () => { crowd(o); if (!wait) { wait = true; setTimeout(() => { wait = false; if (open === o) { show(mine.wallView()); me(); } }, 20); } }; room.acted = (who, act) => show({ act, id: who });
    o.roll = setInterval(() => { if (Date.now() - mine.rolledAt >= mine.codeMs) { mine.roll(Date.now()); mine.changed(); } }, 250); online(true); room.changed();
  },
  finish() { clearInterval(open.roll); room.changed = () => {}; room = open = null; tell({ view: { s: 'scan', course: 'QR Classroom', tint: 0 } }); },
};
