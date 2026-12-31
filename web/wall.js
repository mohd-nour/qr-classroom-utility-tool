// The class: everyone who scans the code walks up the aisle and takes a seat, and the hall grows to fit them.
import * as T from './vendor/three.js';
import { clamp, lerp, Spring, blinkAt } from './util.js';
import { person, ANSWERS } from './people.js';
import { hall, plan, crowd, lights, daylight, HUES, RISE, DEEP, AISLE, slopeOf } from './hall.js';
const V = (x, y, z) => new T.Vector3(x, y, z), $ = (s) => document.querySelector(s);
await document.fonts.load('800 40px Gabarito').catch(() => {});

/* ---------- the cards people hold up ---------- */
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshStandardMaterial({ map: t, roughness: .5 }); };
const card = (color, letter) => picture(216, 208, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 216, 208); g.fillStyle = color; g.beginPath(); g.roundRect(13, 13, 190, 182, 22); g.fill(); g.fillStyle = '#fff'; g.font = '800 168px Gabarito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letter, 108, 112); });
const cards = ANSWERS.map((c, i) => card(c, 'ABCD'[i])), blank = card('#7b8594', '?');

/* ---------- the room ---------- */
const ren = new T.WebGLRenderer({ canvas: $('#wall'), antialias: true }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.toneMapping = T.NeutralToneMapping;
const env = daylight(ren), scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 2, 1, 200), sun = lights(scene, env);

/* ---------- sound, off until someone asks for it ---------- */
let ac = null, sound = false; const scale = [523, 587, 659, 784, 880, 1047, 1175, 1319];
function tone(f, s, d, v, type, bend = 1) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * bend, s); if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f, s + .05); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .004); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); }
// A wooden bar with a soft mallet: the note, and a short bright knock two octaves above it.
function note(f, t = 0, d = .16, v = .09, type) { if (!sound || document.hidden) return; const s = ac.currentTime + t; if (type) return tone(f, s, d, v, type); tone(f, s, d + .22, v * 1.3, 'sine'); tone(f * 4, s, .07, v * .4, 'sine'); }
export function blip(kind) { if (!sound || document.hidden) return; const s = ac.currentTime; if (kind === 'tick') tone(1480, s, .045, .022, 'sine'); if (kind === 'pop') tone(620, s, .11, .08, 'sine', .55); if (kind === 'open') [523, 784, 1047, 1319].forEach((f, k) => note(f, k * .065, .25, .06)); }
export function setSound(on) { sound = on; if (on) { ac ??= new AudioContext(); ac.resume(); note(784); note(1047, .09); } }

/* ---------- the class ---------- */
const NOBODY = { course: '', phase: null, people: [], here: [], late: [], votes: {}, q: null, counts: null, answered: 0, tint: 0 };
const SHOW = 2.2; // seconds the letters stay up before the cheering
let S = NOBODY, pop = 0, t = 0, clock = 0, landed = 0, shot = false, shake = false, ticks = 0, called = [], calledFor = 0, hover = null, onAway = () => {}, onShot = () => {}, resting = true;
let room = null, area = { l: 0, r: 0, b: 0 }, W = innerWidth, H = innerHeight;
const P = new Map();
function make(who) {
  const p = person({ ...who.look }, who.id); p.root.visible = false; scene.add(p.root); const tag = document.createElement('div'); tag.className = 'name'; tag.textContent = who.name; document.body.append(tag);
  Object.assign(p, { id: who.id, name: who.name, tag, seat: null, sit01: 0, s: 'off', arm: new Spring(0, 190, 12), gaze: new Spring(0, 90, 13), nod: new Spring(0, 90, 13), sq: new Spring(1, 420, 12), turn: new Spring(0, 120, 17), vy: 0, jy: 0, wave: 0, tagT: 0, seed: who.id * 1.7, tall: .95 + (who.id * 37 % 13) / 110, worn: JSON.stringify(who.look) }); P.set(who.id, p); return p;
}
const jump = (p, v = 4.2) => { if (p.jy <= 0 && p.s === 'on') { p.vy = v; p.sq.v = .9; } };
const join = (p, now) => {
  if (!p.seat) { const taken = new Set([...P.values()].map((q) => q.seat)); p.seat = room.plan.seats.find((s) => !taken.has(s)); } if (p.s === 'leave') { p.s = 'walk'; return; }
  p.root.visible = true; p.jy = p.d = 0; p.arm.set(0); p.sit(false); p.t = 0; if (now) sit(p); else { p.s = 'walk'; p.turn.set(Math.PI); }
};
const sit = (p) => { p.s = 'on'; p.t = 1; p.sit(true); p.turn.set(p.seat.face); p.root.position.set(p.seat.x, p.seat.y, p.seat.z); };
const leave = (p) => { if (p.s === 'off' || p.s === 'leave') return; if (p.s === 'on') p.d = lengthOf(p); p.s = 'leave'; p.wave = 0; p.arm.to = 0; p.sit(false); };

// The way to a seat: across the floor, up the stairs, then along the row behind the others.
const START = 6.5;
const lengthOf = (p) => START + p.seat.r * Math.hypot(DEEP, RISE) + Math.abs((room.plan.X + .1 + AISLE / 2) - Math.abs(p.seat.x));
function along(p, d) {
  const { X, bend } = room.plan, { r, x } = p.seat, side = x > .01 ? 1 : -1, ax = X + .1 + AISLE / 2, z0 = bend * ax * ax, climb = r * Math.hypot(DEEP, RISE);
  if (d < START) return { x: side * ax, y: 0, z: z0 + .5 + START - d, turn: Math.PI };
  if (d < START + climb) { const k = (d - START) / climb * r; return { x: side * ax, y: k * RISE, z: z0 + .5 - k * DEEP - clamp(k * 2) * .6, turn: Math.PI }; }
  const q = side * (ax - (d - START - climb)); return { x: q, y: r * RISE, z: bend * q * q - r * DEEP - .78, turn: side < 0 ? Math.PI / 2 : -Math.PI / 2 };
}
const endCall = () => { called = []; calledFor = 0; };

// Builds the hall for this many names, in the shape of the space there is.
function arrange() {
  const p = plan(S.people.length, Math.max(200, W - area.l - area.r) / Math.max(200, H - area.b)), key = p.key + S.tint; if (room?.key === key) return; const rows = room?.rows ?? 0;
  if (room) { scene.remove(room.group); room.dispose(); } room = hall(p, S.tint, 1); room.key = key; scene.add(room.group); let i = 0; for (const q of P.values()) q.seat = null; for (const id of S.here) { const q = P.get(id); if (q && q.s !== 'off') { q.seat = p.seats[i++]; if (q.s !== 'leave') sit(q); } } for (const q of P.values()) if (!q.seat && q.s !== 'off') { q.s = 'off'; q.root.visible = false; }
  room.grow(Math.max(2, Math.min(rows, p.rows))); room.settle(); grow(); if (!rows) room.settle();
}
function grow() { // one row more than is needed, and every row for the photo
  let last = 0, on = 0; for (const p of P.values()) if (p.seat && p.s !== 'off') { on++; last = Math.max(last, p.seat.r); } const ready = room.plan.seats.filter((s) => s.r <= last).length; const want = S.phase === 'photo' ? room.plan.rows : last + 1 + (ready - on < 2 ? 1 : 0); if (want > room.rows || S.phase === 'photo') room.grow(want); sun(room.plan.X, room.rows);
}
// Shows a new description of the class, and acts out the difference.
export function update(v, first = false) {
  const was = S; S = v.phase ? { ...S, ...v } : NOBODY; const ids = new Set(S.people.map((x) => x.id));
  for (const [id, p] of P) if (!ids.has(id)) { scene.remove(p.root); p.tag.remove(); P.delete(id); }
  for (const x of S.people) if (!P.has(x.id)) make(x); if (S.phase) arrange(); if (S.phase && (resting || first)) { if (room.rows > 2 && !S.here.length) { room.grow(2); room.settle(); } settle(); }
  const crowd = S.people.length > 45; for (const x of S.people) {
    const p = P.get(x.id), look = JSON.stringify(x.look); if (p.crowd !== crowd) { p.crowd = crowd; for (const m of [p.specs, p.armL.children[0], p.armR.children[0], p.legL.children[0], p.legR.children[0]]) m.castShadow = !crowd; }
    if (p.worn !== look) { p.worn = look; p.wear(x.look); p.sq.v = .7; note(880, 0, .08); } if (p.name !== x.name) p.tag.textContent = p.name = x.name;
  }
  const now = new Set(S.here), many = S.here.length - was.here.length > 12; if (!S.here.length) landed = 0;
  for (const p of P.values()) { const on = now.has(p.id), there = p.s !== 'off' && p.s !== 'leave'; if (on && !there) join(p, first || many); if (!on && there) { leave(p); called = called.filter((c) => c !== p.id); note(330, 0, .25); } }
  if (S.phase !== was.phase || S.q?.n !== was.q?.n) phase(was); if (S.phase) grow(); if (first && S.phase) { room.settle(); settle(); } resting = !S.phase;
  if (S.phase === 'ask') for (const id of S.here) { const p = P.get(id), a = S.votes[id], before = S.q?.n === was.q?.n ? was.votes[id] : undefined; if (a === before) continue; if (a === undefined) { p.arm.to = 0; continue; } p.card.material = blank; if (!first) { p.arm.v *= .5; jump(p, 2.4); note(scale[id % 8], 0, .12, .05); } p.arm.to = 1; }
}
function phase(was) {
  shot = false; ticks = 0; clock = 0; endCall(); for (const p of P.values()) { p.arm.to = 0; p.party = p.show = p.flip = 0; } pop = 0;
  if (S.phase === 'ask') { note(659); note(880, .12); }
  if (S.phase === 'reveal') { // the cards turn over; then a right answer is celebrated, and an opinion keeps its cards up. A secret vote gives nothing away
    const turn = !S.secret && was.phase === 'ask', wait = turn ? SHOW : 0; if (turn) for (const id of S.here) if (S.votes[id] >= 0) { const p = P.get(id); p.arm.to = 1; p.flip = 1 + Math.random(); p.show = S.q.right === null ? 0 : SHOW + Math.random() * .2; }
    if (S.q.right === null) { note(659); note(523, .14, .3); if (!S.secret && !turn) for (const id of S.here) if (S.votes[id] >= 0) { const p = P.get(id); p.card.material = cards[S.votes[id]]; p.arm.to = 1; } }
    else if (!S.counts?.[S.q.right]) { note(392); note(330, .16, .35); } // nobody got it, so nobody cheers
    else { for (const id of S.here) P.get(id).party = S.secret || S.votes[id] === S.q.right ? wait + .1 + Math.random() * .5 : 0; if (was.phase === 'ask') pop = wait + .01; }
  }
}
export function act({ act: kind, id }) { const p = P.get(id); if (!p || p.s !== 'on') return; if (kind === 'wave') { p.wave = 1.9; note(988, 0, .14); } else { jump(p, 5); note(659, 0, .14); } }
const spots = Object.assign(document.createElement('div'), { id: 'spots' }); document.body.append(spots);
const above = (p, h) => { const c = tmp.copy(p.root.position); c.y += h; c.project(cam); return [(c.x + 1) * W / 2, (1 - c.y) * H / 2]; };
export function spotCheck() { // three people, seated far enough apart that their names do not touch
  const all = S.here.filter((id) => P.get(id)?.s === 'on').map((id) => [id, ...above(P.get(id), 1)]).sort(() => Math.random() - .5), far = (k) => (a) => called.length < 3 && called.every((id) => { const b = all.find((x) => x[0] === id); return Math.abs(a[1] - b[1]) > W * .16 * k || Math.abs(a[2] - b[2]) > H * .17 * k; }) && called.push(a[0]);
  called = []; all.forEach(far(1)); all.forEach(far(.55)); calledFor = called.length ? 20 : 0; called.forEach((id, k) => { const p = P.get(id); p.wave = 20; jump(p, 3.6); note(scale[k * 2 + 1], k * .1); }); return called.length; }
export function options(o) { if (o.area) { area = o.area; if (S.phase) { arrange(); frame(); } } onAway = o.onAway ?? onAway; onShot = o.onShot ?? onShot; }

/* ---------- movement ---------- */
const COLORS = ['#ffffff', ...ANSWERS, '#8f66dc'].map((c) => new T.Color(c)), conf = new T.InstancedMesh(new T.PlaneGeometry(.17, .24), new T.MeshBasicMaterial({ side: T.DoubleSide }), 320), bits = Array.from({ length: 320 }, (_, i) => { conf.setColorAt(i, COLORS[i % 6]); return { p: V(0, -9, 0), v: V(0, 0, 0), r: Math.random() * 6 }; }); conf.frustumCulled = false; scene.add(conf);
const confetti = () => bits.forEach((b) => { const { X } = room.plan, k = crowd(room.rows); b.p.set((Math.random() - .5) * (X * 2 + 3), k.y + 2 + Math.random() * 4, 2 - Math.random() * (k.z + 1.5)); b.v.set((Math.random() - .5) * 2, -.6 - Math.random(), Math.random() - .5); });
function pose(p, dt) {
  const walking = p.s === 'walk' || p.s === 'leave', w = walking ? Math.sin(p.d * 3.4) : 0, desk = p.s === 'on' ? 1 - clamp(p.jy * 3) : 0; p.rest = lerp(p.rest ?? desk, desk, 1 - Math.exp(-dt * 12)); p.sq.to = 1; p.sq.step(dt); p.arm.step(dt);
  if (p.vy || p.jy > 0) { p.jy += p.vy * dt; p.vy -= 15 * dt; if (p.jy <= 0) { p.jy = p.vy = 0; p.sq.v = .9; } }
  if (p.party > 0 && (p.party -= dt) <= 0) { jump(p, 3.2 + Math.random() * 1.2); p.party = clock < 8 ? .75 + Math.random() * .3 : 0; } if (p.wave > 0) p.wave -= dt;
  if (p.show > 0 && (p.show -= dt) <= 0) p.arm.to = 0; if (p.flip > 0) { p.flip -= dt * 3; if (p.flip < .5 && S.votes[p.id] >= 0) p.card.material = cards[S.votes[p.id]]; }
  const up = clamp(p.arm.v, 0, 1.2); p.cheer = lerp(p.cheer ?? 0, S.phase === 'reveal' && p.party > 0 && !(p.show > 0) ? 1 : 0, 1 - Math.exp(-dt * 10)); const wv = p.wave > 0 ? clamp(p.wave * 4) : 0, sw = Math.sin(t * 12) * .3;
  p.body.position.y = p.jy + clamp(up) * .15 + (walking ? Math.abs(w) * .08 : 0); p.body.scale.set(2 - p.sq.v, p.sq.v * p.tall * (1 + Math.sin(t * 2 + p.seed) * .007), 2 - p.sq.v); p.body.rotation.x = walking ? .1 : 0;
  // both hands hold the card in front of the chest
  p.legL.rotation.x = w * .85; p.legR.rotation.x = -w * .85; const hold = clamp(up), low = p.rest * (1 - Math.max(p.cheer, wv));
  p.armL.rotation.set(lerp(-w * .8 - .95 * p.rest * (1 - p.cheer), -1.2, hold), 0, lerp(lerp(-.2, .12, p.rest) - p.cheer * 2.45, -.1, hold)); p.armL.position.z = p.armR.position.z = hold * .17; p.armR.rotation.set(lerp(w * .8 - .95 * low, -1.2, hold), 0, lerp(lerp(.2, -.12, low) + Math.max(p.cheer * 2.35, wv * (2.2 + sw)), .1, hold));
  p.gaze.step(dt); p.nod.step(dt);
  p.head.rotation.set(up * -.04 + p.nod.v, walking ? 0 : (Math.sin(t * .5 + p.seed * 2) * .12 + p.gaze.v) * (1 - p.cheer), walking ? w * .05 : Math.sin(t * .7 + p.seed) * .04 + wv * .09);
  p.card.visible = up > .06; p.card.position.set(0, lerp(.45, .74, up), .54); p.card.scale.setScalar(clamp(up * 1.2, .01, 1)); if (p.flip > 0 && p.flip < 1) p.card.scale.x *= Math.max(.02, Math.abs(Math.cos(p.flip * Math.PI))); p.card.rotation.set(-.16, 0, Math.sin(t * 1.8 + p.seed) * .03);
  p.mood(p.cheer > .3 || wv > .2 || p.jy > .05 || p.s === 'hop' || S.phase === 'photo' && p.s === 'on' || p.s === 'on' && Math.sin(t * .21 + p.seed * 3) > .3, blinkAt(t, p.seed));
}
function move(p, dt) {
  const r = p.root, speed = 6.4 + (p.seat?.r ?? 0) * .55;
  if (p.s === 'walk' || p.s === 'leave') {
    const back = p.s === 'leave', end = lengthOf(p); p.d += dt * speed * (back ? -1.25 : 1);
    if (p.d >= end) { p.s = 'hop'; p.t = 0; p.from = r.position.clone(); p.sq.v = .84; }
    else if (p.d <= 0) { p.s = 'off'; p.seat = null; r.visible = false; return; }
    else { const a = along(p, p.d); r.position.set(a.x, a.y, a.z); p.turn.to = back ? a.turn - Math.PI : a.turn; if (back && Math.abs(p.turn.to - p.turn.v) > Math.PI) p.turn.to += Math.PI * 2; }
  } else if (p.s === 'hop') {
    p.t = Math.min(1, p.t + dt / .42); p.turn.to = p.seat.face; r.position.set(lerp(p.from.x, p.seat.x, p.t), p.seat.y + Math.sin(p.t * Math.PI) * 1.05, lerp(p.from.z, p.seat.z, p.t));
    if (p.t >= 1) { const turn = p.turn.v, d = p.turn.d; sit(p); p.turn.v = turn; p.turn.d = d; p.turn.to = p.seat.face; p.sq.v = .76; p.tagT = 1.9; note(scale[landed++ % 8] * (landed > 8 ? 1.5 : 1), 0, .13, .06); if (S.phase === 'ask' && S.votes[p.id] !== undefined) p.arm.to = 1; }
  }
  p.turn.step(dt); r.rotation.y = p.turn.v; if (p.tagT > 0) p.tagT -= dt;
}

/* ---------- the view ---------- */
const view = Object.fromEntries(['z', 'y', 'ly', 'lz', 'sx', 'sy'].map((k) => [k, new Spring(0, 11, 6.4)])), tmp = V(0, 0, 0), slope = Math.tan(12 * Math.PI / 180);
function frame() { // keeps the class in the part of the screen that nothing covers
  if (!room || !S.phase) return; const close = S.phase === 'photo', l = area.l, r = area.r, b = area.b, fw = W - l - r, fh = H - b, k = crowd(room.rows), wide = room.plan.X * 2 + (close ? .8 : AISLE * 1.5), units = Math.max(wide * H / fw, (k.tall + (close ? .9 : 1.35)) * H / fh), far = units / 2 / slope + room.plan.bend * room.plan.X ** 2 + .8;
  view.z.to = far * Math.cos(slopeOf) - k.z * .25; view.y.to = k.y / 2 + far * Math.sin(slopeOf); view.ly.to = k.y / 2 + .2; view.lz.to = -k.z / 2; view.sx.to = W / 2 - (l + fw / 2); view.sy.to = H / 2 - fh * .53;
}
const settle = () => { frame(); for (const k in view) view[k].set(view[k].to); };
let sharp = Math.min(devicePixelRatio, 2), slow = 0;
const size = () => { W = innerWidth; H = innerHeight; ren.setPixelRatio(sharp); ren.setSize(W, H, false); if (S.phase) arrange(); frame(); }; addEventListener('resize', size); size();
const mouse = new T.Vector2(-9, -9), ray = new T.Raycaster(); addEventListener('pointermove', (e) => mouse.set(e.clientX, e.clientY));
$('#wall').onclick = (e) => { mouse.set(e.clientX, e.clientY); point(); const p = P.get(hover); if (!p) return; if (called.includes(hover)) onAway(hover); else { jump(p, 4.4); note(scale[hover % 8]); } };
function point() { hover = null; if (document.elementFromPoint(mouse.x, mouse.y)?.id !== 'wall') return; ray.setFromCamera(new T.Vector2(mouse.x / W * 2 - 1, 1 - mouse.y / H * 2), cam); let best = 1e9; for (const p of P.values()) if (p.s === 'on') { const c = p.root.getWorldPosition(tmp); c.y += 1.2; if (ray.ray.distanceToPoint(c) < .58) { const z = c.distanceTo(cam.position); if (z < best) { best = z; hover = p.id; } } } $('#wall').style.cursor = hover === null ? '' : 'pointer'; }

// Nobody sits perfectly still: someone always looks around, nods, hops or waves. People near the pointer look at it.
let restless = 0, moved = -9; addEventListener('pointermove', () => moved = t);
function fidget(dt) {
  const seated = [...P.values()].filter((p) => p.s === 'on'), near = t - moved < 2.5 && hover !== undefined; if (!seated.length) return;
  for (const p of seated) { if (p.idle > 0 && (p.idle -= dt) <= 0) p.gaze.to = p.nod.to = 0; if (!near) { if (p.looking) { p.looking = false; p.gaze.to = p.nod.to = 0; } continue; }
    const [x, y] = above(p, 1.3), dx = mouse.x - x, dy = mouse.y - y, k = clamp(1.6 - Math.hypot(dx, dy) / (W * .13)); if (k > 0) { p.looking = true; p.gaze.to = clamp(dx / (W * .06), -1, 1) * .75 * k; p.nod.to = clamp(dy / (H * .12), -1, 1) * .3 * k; } else if (p.looking) { p.looking = false; p.gaze.to = p.nod.to = 0; } }
  if ((restless -= dt) > 0 || S.phase === 'photo' || called.length) return; restless = clamp(14 / seated.length, .35, 2.2) * (.6 + Math.random() * .8); const p = seated[Math.random() * seated.length | 0]; if (p.looking) return; const what = Math.random();
  if (what < .55) { p.gaze.to = (Math.random() < .5 ? -1 : 1) * (.5 + Math.random() * .35); p.idle = .8 + Math.random() * 1.4; } else if (what < .8) { p.nod.v = .02; p.nod.d = 3.2; } else if (what < .93 || p.arm.to) jump(p, 2.1); else p.wave = 1.1;
}
function tick(dt) {
  t += dt; clock += dt; if (pop > 0 && (pop -= dt) <= 0) { confetti(); [523, 659, 784, 1047].forEach((n, k) => note(n, k * .1, .3)); } room.move(dt); frame(); fidget(dt); for (const k in view) view[k].step(dt);
  for (const p of P.values()) { if (p.s !== 'off') { move(p, dt); pose(p, dt); } }
  bits.forEach((b) => { if (b.p.y > .03) { b.v.y = Math.max(b.v.y - 3 * dt, -2.6); b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(t * 3 + b.r) * dt * .6; b.r += dt * 4; } });
  if (calledFor > 0 && (calledFor -= dt) <= 0) endCall();
  if (S.phase === 'photo' && !shot) { const n = Math.floor((clock - .7) / .95); if (clock > .7 && n < 3 && ticks <= n) { ticks = n + 1; const c = $('.count3'); c.textContent = 3 - n; c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick'); note(659, 0, .15); } if (clock > 3.7) shot = shake = true; }
}
function snap() { // copy the class out of the picture that was just drawn
  const out = document.createElement('canvas'), k = ren.getPixelRatio(), fw = W - area.l - area.r, fh = H - area.b, w = Math.min(fw, fh * 1.6), h = Math.min(fh, w / 1.35), x = area.l + (fw - w) / 2, y = clamp((fh - h) * .8, 0, H - h);
  out.width = w * k; out.height = h * k; out.getContext('2d').drawImage(ren.domElement, x * k, y * k, w * k, h * k, 0, 0, out.width, out.height); onShot(out);
  const f = $('.flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); note(1568, 0, .05, .1, 'square'); note(1175, .07, .05, .1, 'square');
}

/* ---------- small pictures for the other screens, made in the same hall ---------- */
const mini = new T.Scene(), eye = new T.PerspectiveCamera(24, 1.6, .5, 100), jobs = [], heads = new Map(), miniSun = lights(mini, env, 1024); let model = null;
function develop({ to, w, h, people, tint, look }) {
  const k = Math.min(2, devicePixelRatio), pw = Math.min(ren.domElement.width, w * k) | 0, ph = Math.min(ren.domElement.height, h * k) | 0, group = new T.Group(); let place = null; mini.add(group); eye.aspect = w / h;
  if (look) { mini.background = new T.Color(HUES[tint]?.wall ?? '#ddd'); model ??= person({ ...look }); model.wear(look); model.mood(true); group.add(model.root); miniSun(1, 1); eye.position.set(.2, 1.44, 3.3); eye.lookAt(0, 1.33, 0); }
  else {
    mini.background = null; const pl = plan(people.length, w / h), c = crowd(pl.rows), far = Math.max((pl.X * 2 + 1.4) / eye.aspect, c.tall + 1.3) / 2 / slope + 1.4; place = hall(pl, tint, pl.rows); group.add(place.group); miniSun(pl.X, pl.rows);
    people.forEach((x, i) => { const p = person({ ...x }, i), s = pl.seats[(i * 7 + 3) % pl.n] ?? pl.seats[i], q = pl.n % 7 ? s : pl.seats[i]; p.root.position.set(q.x, q.y, q.z); p.root.rotation.y = q.face; p.sit(true); p.mood(i * 7 % 5 < 3); p.head.rotation.set(0, Math.sin(i * 3.1) * .22, Math.sin(i * 1.7) * .06); p.armL.rotation.set(-.95, 0, .12); p.armR.rotation.set(-.95, 0, -.12); group.add(p.root); });
    eye.position.set(0, c.y / 2 + far * Math.sin(slopeOf), far * Math.cos(slopeOf) - c.z * .25); eye.lookAt(0, c.y / 2 + .25, -c.z / 2); eye.updateProjectionMatrix(); eye.updateMatrixWorld();
    mini.updateMatrixWorld(); const top = place.clock.getWorldPosition(tmp); top.y += .7; place.clock.visible = top.project(eye).y < 1; // no half clocks
  }
  eye.updateProjectionMatrix(); const r = ren.getPixelRatio(); ren.setViewport(0, 0, pw / r, ph / r); ren.setScissor(0, 0, pw / r, ph / r); ren.setScissorTest(true); ren.render(mini, eye); ren.setScissorTest(false); ren.setViewport(0, 0, W, H);
  to.width = pw; to.height = ph; to.getContext('2d').drawImage(ren.domElement, 0, ren.domElement.height - ph, pw, ph, 0, 0, pw, ph); place?.dispose(); mini.remove(group); to.classList.add('ready');
}
export const portrait = (to, w, h, people, tint) => { const old = jobs.findIndex((j) => j.to === to); if (old >= 0) jobs.splice(old, 1); jobs.push({ to, w, h, people, tint }); };
export function headshot(to, look, tint) { const key = JSON.stringify(look) + tint; let c = heads.get(key); if (c === undefined) { heads.set(key, c = document.createElement('canvas')); jobs.push({ to: c, w: 56, h: 56, look, tint, also: [to] }); return; } const job = jobs.find((j) => j.to === c); if (job) job.also.push(to); else copy(c, to); }
const copy = (from, to) => { to.width = from.width; to.height = from.height; to.getContext('2d').drawImage(from, 0, 0); to.classList.add('ready'); };

/* ---------- drawing ---------- */
const mm = new T.Matrix4(), qq = new T.Quaternion(), ee = new T.Euler(), one = V(1, 1, 1), zero = V(0, 0, 0);
function paint() {
  const until = performance.now() + 9; while (jobs.length && performance.now() < until) { const j = jobs.shift(); develop(j); j.also?.forEach((to) => copy(j.to, to)); }
  if (!S.phase) return;
  cam.aspect = W / H; cam.setViewOffset(W, H, view.sx.v, view.sy.v, W, H); cam.position.set(0, view.y.v, view.z.v); cam.lookAt(0, view.ly.v, view.lz.v);
  bits.forEach((b, i) => conf.setMatrixAt(i, mm.compose(b.p, qq.setFromEuler(b.p.y > .03 ? ee.set(b.r, b.r * .7, 0) : ee.set(-Math.PI / 2, 0, b.r)), b.p.y < -5 || S.phase === 'code' ? zero : one))); conf.instanceMatrix.needsUpdate = true;
  ren.render(scene, cam); if (shake) { shake = false; snap(); } point(); const covered = shot;
  spots.classList.toggle('on', called.length > 0 && !covered); if (called.length) spots.style.maskImage = called.map((id) => { const [x, y] = above(P.get(id), .95), [, top] = above(P.get(id), 1.95), R = (y - top) * .98; return `radial-gradient(circle at ${x}px ${y}px, transparent ${R}px, #000 ${R + 3}px)`; }).join();
  const shown = []; for (const p of [...P.values()].sort((a, b) => b.tagT - a.tagT)) {
    const call = called.includes(p.id), over = hover === p.id, txt = call && over ? 'Mark as away' : p.name; if (p.txt !== txt + call) { p.txt = txt + call; p.tag.textContent = txt; p.tag.classList.toggle('call', call); }
    let [x, y] = above(p, (call ? 2.55 : 2.1) + p.jy); if (call) { const half = p.tag.offsetWidth / 2 + 12; x = clamp(x, half, W - half); } const clear = !shown.some((q) => Math.abs(q[0] - x) < W * .085 && Math.abs(q[1] - y) < 34);
    const vis = p.s !== 'off' && (call || over || p.tagT > 0 && S.phase === 'code' && clear) && !covered; if (vis) shown.push([x, y]); if (vis !== p.vis) { p.vis = vis; p.tag.classList.toggle('on', vis); }
    if (vis) p.tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
}
let last = performance.now(); const loop = (now) => {
  const gap = now - last; let d = Math.min(.05, gap / 1000); last = now; slow = S.phase && gap > 21 && gap < 200 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45 && sharp > .75) { slow = 0; sharp *= .82; size(); } // slower computers get a softer picture instead of a jerky one
  if (S.phase) while (d > 0) { tick(Math.min(d, 1 / 100)); d -= 1 / 100; } paint(); requestAnimationFrame(loop);
};
setInterval(() => room?.tell(), 20000);
requestAnimationFrame(loop);
export const debug = { skip(s) { for (let k = 0; k < s; k += 1 / 60) tick(1 / 60); paint(); }, get state() { return S; }, info: () => ren.info.render, get sharp() { return sharp; } };
