// The rules of one class. They run in the teacher's own tab, and the class is gone when the tab is closed.
export const CODE_MS = 8000; // a new code this often
export const FRESH_MS = 32000; // and each one works this long, so a slow phone still gets in
export const TYPE_MS = 30000, TYPE_FRESH_MS = 90000; // codes that are typed, not scanned, stay up longer
export const MAX_NAMES = 120;
export const LOOK = { hair: 9, hc: 6, glasses: 3, coat: 10, tone: 6, wear: 4, head: 4, eyes: 8, brow: 6, nose: 5, mouth: 6 };
export const HALLS = 6; // colours a class can choose from
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const pick = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, ''); // never half an emoji
const names = (list) => (Array.isArray(list) ? list : []).map((n) => text(n, 40)).filter(Boolean).slice(0, MAX_NAMES);
export const newLook = () => ({ hair: [0, 1, 2, 3, 6, 7][pick(6)], // a scarf or a cap is something people choose for themselves
  hc: pick(3), glasses: pick(4) ? 0 : 1 + pick(2), coat: pick(10), tone: 2, wear: pick(4), head: pick(4), eyes: pick(8), brow: pick(6), nose: pick(5), mouth: pick(6) }); // the same skin for everyone until they choose their own
const cleanLook = (l) => l && Object.keys(LOOK).every((k) => Number.isInteger(l[k]) && l[k] >= 0 && l[k] < LOOK[k])
  ? Object.fromEntries(Object.keys(LOOK).map((k) => [k, l[k]])) : null;

export class Room {
  static make(id, course, list, tint, now = Date.now()) {
    const students = names(list).map((name, i) => ({ id: i + 1, name, look: newLook(), phone: null }));
    const room = new Room({ id, course: text(course, 24) || 'My class', tint: Number.isInteger(tint) && tint >= 0 && tint < HALLS ? tint : 0, by: 'code', at: now, students, here: {}, late: {}, questions: [], phase: 'code', q: null, secret: false, votes: {}, counts: null, answered: 0, asked: 0 });
    room.roll(now); return room;
  }

  // Reloading the tab picks the class up where it was.
  static from({ keys, guests, ...data }) { data.votes ??= {}; const room = new Room(data); room.keys = new Map(keys); room.guests = new Set(guests); return room; }

  constructor(data) {
    this.d = data; this.over = false;
    this.keys = new Map(); // every code shown in this class, and until when it works
    this.key = ''; this.rolledAt = 0;
    this.guests = new Set(); // phones that scanned a working code but have no name yet
    this.lastAct = new Map();
    this.changed = () => {}; this.acted = () => {};
  }

  /* ---- looking things up ---- */
  get people() { return this.d.students; }
  student(id) { return this.people.find((s) => s.id === id); }
  owner(phone) { return this.people.find((s) => s.phone === phone); }
  isHere(id) { return id in this.d.here; }

  // What the tab keeps in case it is reloaded. In a secret vote, who chose what is never written.
  toJSON() { const { votes, ...d } = this.d; return { ...d, ...(!(d.secret && d.phase === 'ask') && { votes }), keys: [...this.keys], guests: [...this.guests] }; }

  add(name) { // someone the list forgot
    const n = text(name, 40); if (n && this.people.length < MAX_NAMES) this.people.push({ id: Math.max(0, ...this.people.map((s) => s.id)) + 1, name: n, look: newLook(), phone: null });
  }

  /* ---- codes ---- */
  get byLink() { return this.d.by === 'link'; } // students open a link and type the code, instead of scanning it
  get codeMs() { return this.byLink ? TYPE_MS : CODE_MS; }
  roll(now) {
    this.key = Array.from({ length: 6 }, () => LETTERS[pick(LETTERS.length)]).join('');
    this.rolledAt = now; this.keys.set(this.key, now + (this.byLink ? TYPE_FRESH_MS : FRESH_MS));
  }
  fresh(key, now) { return now < (this.keys.get(key) ?? 0); }

  // A phone opened the address inside a code, or someone typed the code in.
  scan(key, phone, now) {
    if (this.over || !this.keys.has(key)) return;
    const s = this.owner(phone), ok = this.fresh(key, now);
    if (!s) { if (ok && this.guests.size < 400) this.guests.add(phone); }
    else if (!this.isHere(s.id)) { if (ok) this.arrive(s.id, now); else this.d.late[s.id] = now; }
    this.changed();
  }
  arrive(id, now) { this.d.here[id] = now; delete this.d.late[id]; }
  leave(id) { delete this.d.here[id]; delete this.d.late[id]; delete this.d.votes[id]; }

  /* ---- what a phone can do ---- */
  phone(phone, m, now) {
    if (this.over) return; const s = this.owner(phone), d = this.d;
    if (m.do === 'claim' && !s && this.guests.has(phone)) {
      const free = this.student(m.id);
      if (free && !free.phone) { free.phone = phone; free.look = cleanLook(m.look) ?? free.look; this.guests.delete(phone); this.arrive(free.id, now); }
    }
    if (!s || !this.isHere(s.id)) return this.changed();
    if (m.do === 'look') s.look = cleanLook(m.look) ?? s.look;
    if (m.do === 'vote' && d.phase === 'ask' && m.n === d.q.n && Number.isInteger(m.a) && m.a >= 0 && m.a < d.q.options.length) d.votes[s.id] = m.a;
    if (m.do === 'act' && ['wave', 'jump'].includes(m.kind) && now - (this.lastAct.get(phone) ?? 0) > 700) { this.lastAct.set(phone, now); this.acted(s.id, m.kind); return; }
    this.changed();
  }

  /* ---- what the teacher can do ---- */
  run(m, now) {
    const d = this.d; if (this.over) return;
    if (m.do === 'forget') { const s = this.student(m.id); if (s) s.phone = null; }
    if (m.do === 'by') { d.by = m.by === 'link' ? 'link' : 'code'; this.roll(now); }
    if (m.do === 'add') this.add(m.name);
    if (m.do === 'mark' && this.student(m.id)) { if (m.on) this.arrive(m.id, now); else this.leave(m.id); }
    if (m.do === 'ask') this.ask(m);
    if (m.do === 'reveal' && d.phase === 'ask') this.reveal();
    if (m.do === 'photo' && d.phase !== 'ask') d.phase = 'photo';
    if (m.do === 'code' && d.phase !== 'ask') d.phase = 'code';
    if (m.do === 'finish') this.over = true;
    this.changed();
  }
  ask(m) {
    const options = (Array.isArray(m.options) ? m.options : []).map((o) => text(o, 60)).slice(0, 4), q = { text: text(m.text, 160), options, right: Number.isInteger(m.right) && options[m.right] ? m.right : null };
    if (!q.text || options.length < 2 || options.some((o) => !o) || this.d.phase === 'ask') return;
    this.d.questions = [...this.d.questions.filter((k) => k.text !== q.text), q].slice(-60);
    Object.assign(this.d, { phase: 'ask', q: { ...q, n: ++this.d.asked }, secret: !!m.secret, votes: {}, counts: null });
  }
  reveal() {
    const d = this.d; d.counts = d.q.options.map((_, i) => Object.values(d.votes).filter((v) => v === i).length); d.answered = Object.keys(d.votes).length; d.phase = 'reveal';
    if (d.secret) d.votes = {}; // forgotten for good
  }

  /* ---- what each screen shows ---- */
  phoneView(phone) {
    const s = this.owner(phone), L = this.d, v = { course: L.course, tint: L.tint, ...(this.byLink && { by: 'link' }) };
    if (this.over) return { ...v, s: 'closed', over: true };
    if (!s) return this.guests.has(phone) ? { ...v, s: 'who', free: this.people.filter((p) => !p.phone).map((p) => [p.id, p.name]) } : { ...v, s: 'scan' };
    Object.assign(v, { name: s.name, look: s.look });
    if (!this.isHere(s.id)) return { ...v, s: s.id in L.late ? 'late' : 'scan' };
    if (L.phase === 'code') return { ...v, s: 'you' };
    const { right, ...q } = L.q ?? {};
    if (L.phase === 'ask') return { ...v, s: 'ask', q, secret: L.secret, a: L.votes[s.id] ?? null };
    if (L.phase === 'photo') return { ...v, s: 'photo' };
    return { ...v, s: 'answer', q, right, count: right === null ? null : L.counts[right], total: L.answered };
  }
  wallView() {
    const d = this.d, open = d.phase === 'ask', cards = open ? Object.fromEntries(Object.keys(d.votes).map((id) => [id, -1])) : { ...d.votes }; // until the answer is shown, the wall only learns who answered, so nobody copies the crowd
    return { id: d.id, course: d.course, tint: d.tint, by: d.by, at: d.at, key: this.key, phase: d.phase, people: this.people.map(({ id, name, look, phone }) => ({ id, name, look, phone: !!phone })), questions: d.questions, here: Object.entries(d.here).sort((a, b) => a[1] - b[1]).map(([id]) => +id), late: Object.keys(d.late).map(Number), q: d.q, secret: d.secret, votes: cards, counts: open ? null : d.counts, answered: open ? Object.keys(d.votes).length : d.answered };
  }
}

// Opens in Excel, Numbers and Google Sheets, with Arabic and accented names intact.
export function csv({ at, people, here }) {
  const cell = (v) => { const s = String(v), safe = /^[=+\-@\t]/.test(s) ? "'" + s : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const day = new Date(at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }), came = new Set(here);
  return '\ufeff' + [['Name', day], ...people.map((p) => [p.name, came.has(p.id) ? 'Here' : 'Away'])].map((r) => r.map(cell).join(',')).join('\r\n');
}
