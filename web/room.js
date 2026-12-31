// The rules of a class. The server runs this for real classes, and the demo page runs it in the browser.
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
  static make(id, course, list, tint) {
    const room = new Room({ id, course: '', students: [], questions: [], sessions: [], live: null, nextId: 1, asked: 0 });
    room.edit(course, list, tint);
    return room;
  }

  constructor(data) {
    this.d = data; for (const s of data.students) s.look = cleanLook({ ...newLook(), wear: 0, ...s.look }) ?? newLook();
    this.keys = new Map(); // every code shown in this class, and until when it works
    this.key = ''; this.rolledAt = 0;
    this.guests = new Set(); // phones that scanned a working code but have no name yet
    this.lastAct = new Map();
    this.changed = () => {}; this.acted = () => {};
  }

  /* ---- looking things up ---- */
  get people() { return this.d.students.filter((s) => !s.gone); }
  get live() { return this.d.live; }
  get session() { return this.live ? this.d.sessions.at(-1) : null; }
  student(id) { return this.people.find((s) => s.id === id); }
  owner(phone) { return this.people.find((s) => s.phone === phone); }
  isHere(id) { return !!this.session && id in this.session.here; }

  // What is written to disk. In a secret vote, who chose what is never written.
  toJSON() {
    const live = this.live && { ...this.live };
    if (live?.secret) delete live.votes;
    return { ...this.d, live };
  }

  /* ---- the class list ---- */
  edit(course, list, tint) {
    this.d.course = text(course, 24) || 'My class'; if (Number.isInteger(tint) && tint >= 0 && tint < HALLS) this.d.tint = tint;
    const left = [...this.d.students], next = [];
    for (const name of names(list)) { // the same name keeps its phone, its character and its attendance
      const i = left.findIndex((s) => s.name === name);
      const s = i < 0 ? { id: this.d.nextId++, name, look: newLook(), phone: null } : left.splice(i, 1)[0];
      delete s.gone; next.push(s);
    }
    for (const s of left) { s.gone = true; s.phone = null; if (this.session) this.leave(s.id); }
    this.d.students = [...next, ...left];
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
    if (!this.live || !this.keys.has(key)) return;
    const s = this.owner(phone), ok = this.fresh(key, now);
    if (!s) { if (ok && this.guests.size < 400) this.guests.add(phone); }
    else if (!this.isHere(s.id)) { if (ok) this.arrive(s.id, now); else this.live.late[s.id] = now; }
    this.changed();
  }
  arrive(id, now) { this.session.here[id] = now; delete this.live.late[id]; }
  leave(id) { delete this.session.here[id]; delete this.live.late[id]; if (this.live.votes) delete this.live.votes[id]; }

  /* ---- what a phone can do ---- */
  phone(phone, m, now) {
    const s = this.owner(phone);
    if (m.do === 'claim' && !s && this.guests.has(phone) && this.live) {
      const free = this.student(m.id);
      if (free && !free.phone) { free.phone = phone; free.look = cleanLook(m.look) ?? free.look; this.guests.delete(phone); this.arrive(free.id, now); }
    }
    if (!s || !this.isHere(s.id)) return this.changed();
    if (m.do === 'look') s.look = cleanLook(m.look) ?? s.look;
    if (m.do === 'vote' && this.live.phase === 'ask' && m.n === this.live.q.n && Number.isInteger(m.a) && m.a >= 0 && m.a < this.live.q.options.length) this.live.votes[s.id] = m.a;
    if (m.do === 'act' && ['wave', 'jump'].includes(m.kind) && now - (this.lastAct.get(phone) ?? 0) > 700) { this.lastAct.set(phone, now); this.acted(s.id, m.kind); return; }
    this.changed();
  }

  /* ---- what the teacher can do ---- */
  run(m, now) {
    const L = this.live;
    if (m.do === 'edit') this.edit(m.course, m.names, m.tint);
    if (m.do === 'begin') {
      if (L && now - this.session.at > 12 * 3600e3) this.finish();
      if (!this.live) { this.d.sessions.push({ at: now, here: {}, votes: [] }); this.d.live = { phase: 'code', late: {}, q: null, secret: false, votes: {} }; this.keys.clear(); this.guests.clear(); }
      this.roll(now);
    }
    if (m.do === 'forget') { const s = this.student(m.id); if (s) s.phone = null; }
    if (m.do === 'by') { this.d.by = m.by === 'link' ? 'link' : 'code'; if (L) this.roll(now); }
    if (m.do === 'drop') this.d.questions = this.d.questions.filter((q) => q.id !== m.id);
    if (L) {
      if (m.do === 'mark' && this.student(m.id)) { if (m.on) this.arrive(m.id, now); else this.leave(m.id); }
      if (m.do === 'ask') this.ask(m);
      if (m.do === 'reveal' && L.phase === 'ask') this.reveal();
      if (m.do === 'photo' && L.phase !== 'ask') L.phase = 'photo';
      if (m.do === 'code' && L.phase !== 'ask') L.phase = 'code';
      if (m.do === 'finish') this.finish();
    }
    this.changed();
  }
  ask(m) {
    const options = (Array.isArray(m.options) ? m.options : []).map((o) => text(o, 60)).slice(0, 4), q = { text: text(m.text, 160), options, right: Number.isInteger(m.right) && options[m.right] ? m.right : null };
    if (!q.text || options.length < 2 || options.some((o) => !o) || this.live.phase === 'ask') return;
    const known = this.d.questions.find((k) => k.text === q.text);
    if (known) Object.assign(known, q); else this.d.questions.push({ id: this.d.nextId++, ...q });
    this.d.questions = this.d.questions.slice(-60);
    Object.assign(this.live, { phase: 'ask', q: { ...q, n: ++this.d.asked }, secret: !!m.secret, votes: {}, counts: null });
  }
  reveal() {
    const L = this.live, { n, ...q } = L.q; L.counts = this.counts(); L.answered = Object.keys(L.votes).length; L.phase = 'reveal';
    this.session.votes.push({ ...q, secret: L.secret, counts: L.counts, ...(!L.secret && { answers: { ...L.votes } }) });
    if (L.secret) L.votes = {}; // forgotten for good
  }
  counts() { return this.live.q.options.map((_, i) => Object.values(this.live.votes).filter((v) => v === i).length); }
  finish() {
    const s = this.session; if (!Object.keys(s.here).length && !s.votes.length) this.d.sessions.pop();
    this.d.live = null; this.keys.clear(); this.guests.clear(); this.key = '';
  }

  /* ---- what each screen shows ---- */
  phoneView(phone) {
    const s = this.owner(phone), L = this.live, v = { course: this.d.course, tint: this.d.tint ?? 0, ...(this.byLink && { by: 'link' }) };
    if (!L) return { ...v, s: 'closed' };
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
    const L = this.live, base = { id: this.d.id, course: this.d.course, tint: this.d.tint ?? 0, by: this.byLink ? 'link' : 'code', people: this.people.map(({ id, name, look, phone }) => ({ id, name, look, phone: !!phone })), questions: this.d.questions };
    if (!L) return { ...base, phase: null, here: [], late: [], votes: {}, q: null };
    const open = L.phase === 'ask', cards = open ? Object.fromEntries(Object.keys(L.votes).map((id) => [id, -1])) : { ...L.votes }; // until the answer is shown, the wall only learns who answered, so nobody copies the crowd
    return { ...base, at: this.session.at, key: this.key, phase: L.phase, here: Object.entries(this.session.here).sort((a, b) => a[1] - b[1]).map(([id]) => +id), late: Object.keys(L.late).map(Number), q: L.q, secret: L.secret, votes: cards, counts: open ? null : L.counts ?? null, answered: open ? Object.keys(L.votes).length : L.answered ?? 0 };
  }

  /* ---- records ---- */
  summary() { return { id: this.d.id, course: this.d.course, tint: this.d.tint ?? 0, names: this.people.map((s) => s.name), looks: this.people.map((s) => s.look), at: this.d.sessions.at(-1)?.at, classes: this.d.sessions.length, live: !!this.live }; }
  attendance() {
    const S = this.d.sessions;
    return { course: this.d.course, dates: S.map((s) => s.at), tint: this.d.tint ?? 0, rows: this.people.map((p) => ({ name: p.name, look: p.look, here: S.map((s) => p.id in s.here) })) };
  }
}

// Opens in Excel, Numbers and Google Sheets, with Arabic and accented names intact.
export function csv({ dates, rows }) {
  const cell = (v) => { const s = String(v), safe = /^[=+\-@\t]/.test(s) ? "'" + s : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const day = (t) => new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  return '\ufeff' + [['Name', ...dates.map(day), 'Classes attended'], ...rows.map((r) => [r.name, ...r.here.map((h) => h ? 'Here' : 'Away'), `${r.here.filter(Boolean).length} of ${dates.length}`])].map((r) => r.map(cell).join(',')).join('\r\n');
}
