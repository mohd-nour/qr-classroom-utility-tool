// A real class. This tab holds it, and the relay carries messages to and from the students' devices. Closing the tab ends it.
import { Room } from './room.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', short = () => [...crypto.getRandomValues(new Uint8Array(5))].map((n) => LETTERS[n % 32]).join('');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), origin = (local && (await fetch('/addresses').then((r) => r.ok ? r.json() : [], () => []))[0]) || location.origin; // phones cannot open "localhost"
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let room = null, stop = null;
const post = (id, m) => fetch(`/live/${id}/send`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m), signal: AbortSignal.timeout(12000) });
const keep = () => { try { if (room && !room.over) sessionStorage.room = JSON.stringify(room); else delete sessionStorage.room; } catch {} };

export default {
  demo: false,
  async make(course, names, tint) {
    for (let i = 0; i < 5; i++) {
      room = Room.make(short(), course, names, tint); const r = await post(room.d.id, {}).catch(() => null); if (r?.ok) return;
      if (r?.status !== 409) { room = null; throw Error(r?.status === 401 ? 'Reload the page, then start the class.' : 'No connection. Try again in a moment.'); } // 409: another class has that name
    }
  },
  resume() { try { const d = JSON.parse(sessionStorage.room); room = Room.from(d); room.roll(Date.now()); return true; } catch { return false; } },
  run(m) { room.run(m, Date.now()); },
  view: () => room.wallView(),
  get link() { return `${origin}/${room.d.id}`; },
  code(key) { return `${this.link}/${key}`.toUpperCase(); },

  open(show, online) {
    const me = room, phones = new Set(), last = new Map(); let line = null, heard = Date.now(), re = {}, sending = false, drawing = false, saving = 0, count = Date.now(), done = false;
    // Every device is told what to show, only when that changes, and devices that show the same thing share one copy.
    const flush = async () => {
      if (sending || done) return; const groups = new Map(), sent = [];
      for (const who of phones) { const v = JSON.stringify(me.phoneView(who)); if (last.get(who) === v) continue; last.set(who, v); sent.push(who); if (!groups.has(v)) groups.set(v, []); groups.get(v).push(who); }
      const answers = Object.entries(re); if (!groups.size && !answers.length && !me.over) return; re = {}; sending = true; const t = ++count;
      const ok = await post(me.d.id, { to: me.over ? [] : [...groups].map(([v, ids]) => [ids, { ...JSON.parse(v), t }]), re: Object.fromEntries(answers.map(([k, v]) => [k, { ...v, t }])), ...(me.over && { bye: true }) }).then((r) => r.ok, () => false);
      if (!ok) { for (const who of sent) last.delete(who); await pause(900); } else if (me.over) { done = true; line?.close(); }
      sending = false; flush();
    };
    me.changed = () => {
      queueMicrotask(flush); if (!drawing) { drawing = true; setTimeout(() => { drawing = false; if (!done && !me.over) show(me.wallView()); }, 30); }
      if (!saving) saving = setTimeout(() => { saving = 0; if (room === me) keep(); }, 300);
    };
    me.acted = (id, act) => { show({ act, id }); queueMicrotask(flush); };
    const hear = ({ data }) => {
      heard = Date.now(); online(true); const o = JSON.parse(data);
      if (o.moved) { stop(); room = null; delete sessionStorage.room; return show({ moved: true }); }
      if (o.again) return connect();
      if (o.phones) { last.clear(); for (const who of o.phones) phones.add(who); }
      if (o.m && phones.size < 1500) {
        const { who, m } = o, extra = {}; phones.add(who); if (o.fresh) last.delete(who);
        if (m.do === 'code') { me.scan(String(m.code).toUpperCase(), who, Date.now()); if (me.phoneView(who).s === 'scan') extra.wrong = true; } else if (m.do !== 'hi') me.phone(who, m, Date.now());
        if (o.re) re[o.re] = { ...me.phoneView(who), ...extra };
      }
      flush();
    };
    const connect = () => { line?.close(); heard = Date.now(); line = new EventSource(`/live/${me.d.id}/host`); line.onmessage = hear; line.onerror = () => { online(false); if (line.readyState === 2 && !done) setTimeout(() => !done && line.readyState === 2 && connect(), 3000); }; };
    const tick = () => { if (Date.now() - me.rolledAt >= me.codeMs) { me.roll(Date.now()); me.changed(); } if (Date.now() - heard > 20000) { online(false); connect(); } }, clock = setInterval(tick, 250), seen = () => !document.hidden && (tick(), awake());
    let lamp = null; const awake = () => navigator.wakeLock?.request('screen').then((l) => { if (done) l.release(); else lamp = l; }, () => {}); // the class lives on this computer, so it should not fall asleep
    const ask = (e) => { if (!me.over && Object.keys(me.d.here).length) e.preventDefault(); }; // closing the tab ends the class
    const leave = () => { keep(); if (!me.over) navigator.sendBeacon?.(`/live/${me.d.id}/send`, new Blob(['{"away":true}'], { type: 'application/json' })); }; // so nobody waits to be told
    document.addEventListener('visibilitychange', seen); addEventListener('beforeunload', ask); addEventListener('pagehide', leave); awake(); connect(); me.changed();
    stop = () => { done = true; line?.close(); lamp?.release().catch(() => {}); clearInterval(clock); document.removeEventListener('visibilitychange', seen); removeEventListener('beforeunload', ask); removeEventListener('pagehide', leave); };
  },
  // Says goodbye to every device, then forgets the class.
  finish() { const end = stop; room.run({ do: 'finish' }, Date.now()); room = null; keep(); setTimeout(end, 4000); },
};
