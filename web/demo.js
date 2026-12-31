// The same class rules, run in the browser with pretend students, so the page works without a server.
import { Room, csv } from './room.js';
const NAMES = ['Ethan Miller', 'Emma Johnson', 'Noah Davis', 'Olivia Wilson', 'Mason Clark', 'Ava Harris', 'Tyler Brooks', 'Sophia Lewis', 'Jacob Reed', 'Chloe Walker', 'Logan Carter', 'Hannah Young', 'Caleb Foster', 'Grace Bennett', 'Lucas Hayes', 'Madison Cole', 'Owen Parker', 'Lily Morgan', 'Dylan Hughes', 'Zoe Collins', 'Ryan Murphy', 'Natalie Price', 'Austin Bell', 'Megan Ross', 'Connor Gray', 'Abigail Ward'];
const QUESTION = { text: 'What is the worst case of quicksort?', options: ['n', 'n log n', 'n²'], right: 2 };
const rooms = new Map(), frame = document.querySelector('.phone iframe'), tell = (m) => frame.contentWindow?.postMessage(m, location.origin), after = (s, f) => setTimeout(f, s * 1000);
let open = null;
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
  const { room } = o, L = room.live, stage = L ? L.phase + (L.q?.n ?? '') : ''; if (stage === o.stage) return; o.stage = stage; if (!L) return;
  const go = (s, f) => after(s, () => open === o && o.stage === stage && f());
  if (L.phase === 'code') {
    const away = new Set(room.people.length > 8 ? [10, 20].map((i) => (i + room.d.sessions.length * 7) % room.people.length) : []);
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
const id = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(16);
export default {
  demo: true, address: '', choices: [], sample: { course: 'EECE 330', names: NAMES, tint: 0 },
  classes: async () => [...rooms.values()].map((r) => r.summary()),
  async make(course, names, tint) { const r = Room.make(id(), course, names, tint); if (!r.people.length) throw Error('Add at least one name.'); r.edit(r.d.course, r.people.slice(0, 60).map((p) => p.name)); r.d.questions.push({ id: r.d.nextId++, ...QUESTION }); r.people.forEach((p, i) => Object.assign(p.look, { tone: [1, 3, 0, 2, 4, 1, 5, 2, 0, 3, 1, 2, 4][i % 13], hc: [0, 1, 2, 0, 1, 3, 0, 1, 4, 0, 2][i % 11] })); for (const p of r.people) Object.assign(p.look, { 'Emma Johnson': { hair: 1, hc: 1, glasses: 1, coat: 6, tone: 1, wear: 1, head: 1, eyes: 5, brow: 0, nose: 0, mouth: 0 }, 'Hannah Young': { hair: 4, hc: 3 }, 'Tyler Brooks': { hair: 5 } }[p.name]); rooms.set(r.d.id, r); return r.summary(); },
  async run(id, m) { if (m.do === 'delete') return void rooms.delete(id); rooms.get(id).run(m, Date.now()); return rooms.get(id).summary(); },
  attendance: async (id) => rooms.get(id).attendance(),
  csv: (id) => URL.createObjectURL(new Blob([csv(rooms.get(id).attendance())], { type: 'text/csv' })),
  code: (key) => 'QR CLASSROOM DEMO ' + key, link: 'http://192.168.1.20:4200/join',
  open(id, show, online) {
    const room = rooms.get(id), o = open = { room, stage: null, touched: !!room.owner('me') }; let wait = false;
    room.changed = () => { crowd(o); if (!wait) { wait = true; setTimeout(() => { wait = false; if (open === o) { show(room.wallView()); me(); } }, 20); } }; room.acted = (who, act) => show({ act, id: who });
    const roll = setInterval(() => { if (room.live && Date.now() - room.rolledAt >= room.codeMs) { room.roll(Date.now()); room.changed(); } }, 250); online(true); room.changed();
    return () => { clearInterval(roll); room.changed = () => {}; if (open === o) open = null; tell({ view: { s: 'scan', course: 'QR Classroom', tint: 0 } }); };
  },
};
