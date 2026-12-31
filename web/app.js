// The teacher's screens: the class list, and the panel beside the hall.
import * as wall from './wall.js';
import { ease, lerp, qr } from './util.js';
import { newLook, csv, TYPE_MS, MAX_NAMES } from './room.js';
import { HUES } from './hall.js';
const $ = (s) => document.querySelector(s), live = document.documentElement.hasAttribute('data-live'), api = (await import(live ? './live.js' : './demo.js')).default;
const el = (tag, props = {}, ...kids) => { const { aria, ...p } = props, n = Object.assign(document.createElement(tag), p); for (const k in aria) n.setAttribute('aria-' + k, aria[k]); n.append(...kids.filter((k) => k != null)); return n; };
const ICONS = { play: 'M8 5.500v13l11-6.500z', link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1', copy: 'M9 9h11v11H9zM15 9V4H4v11h5', left: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', down: 'M12 4v11m-5-4.500 5 5 5-5M5 20h14', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', check: 'M5 12.500l4.500 4.500L19 7.500', ask: 'M20 12a8 8 0 1 1-3.100-6.300M9.600 9.500a2.500 2.500 0 1 1 3.700 2.200c-.9.500-1.300 1-1.300 1.900M12 16.600v.01', photo: 'M4 8.500A1.500 1.500 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM12 16a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z', spot: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 12v.01', list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500v.01M4.500 12v.01M4.500 17.500v.01', code: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.500v2.500M20 14v.01M20 20h-3M14 20v.01', back: 'M9 7l-5 5 5 5M4 12h11a5 5 0 0 1 0 10', on: 'M4 9.500v5h3.500L12 18V6L7.500 9.500zM15.500 9.500a3.600 3.600 0 0 1 0 5M18 7a7.200 7.200 0 0 1 0 10', off: 'M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 9.800l4.500 4.500M20.500 9.800L16 14.300' };
const icon = (k) => { const t = document.createElement('template'); t.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`; return t.content.firstChild; };
for (const b of document.querySelectorAll('[data-i]')) b.prepend(icon(b.dataset.i));

let V = {}, busy = false, mode = '', peek = false, on = false;
const run = (m) => busy && api.run(m), say = (text) => { const s = $('#say'); s.textContent = text; s.hidden = !text; clearTimeout(say.t); if (text) say.t = setTimeout(() => s.hidden = true, 6000); };
const page = (name, tint = 0) => { document.body.dataset.page = name; document.body.dataset.tint = tint; };
document.body.classList.toggle('demo', api.demo);

/* ---- the start page ---- */
function zoom(pic, tint) { // the picture grows until it is the hall
  const a = pic.getBoundingClientRect(), copy = el('canvas', { width: pic.width, height: pic.height }), z = el('div', { className: 'zoom' }, copy); z.dataset.tint = tint; copy.getContext('2d').drawImage(pic, 0, 0); document.body.append(z);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, at = (l, t, w, h, r) => ({ left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px', borderRadius: r + 'px' }); wall.blip('open');
  z.animate([at(a.left, a.top, a.width, a.height, 40), at(0, 0, innerWidth, innerHeight, 0)], { duration: calm ? 1 : 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished.then(() => z.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' }).finished).then(() => z.remove());
}
let tint = 0, looks = []; const limit = api.demo ? 60 : MAX_NAMES, lines = () => $('#names').value.split('\n').map((l) => l.trim()).filter(Boolean);
HUES.forEach((h, i) => { const b = el('button', { type: 'button', title: h.name, onclick: () => { tint = i; painted(); }, aria: { label: h.name } }); b.dataset.tint = i; $('#tints').append(b); });
const painted = () => { [...$('#tints').children].forEach((b, i) => b.setAttribute('aria-pressed', i === tint)); page('start', tint); preview(); };
const preview = () => { const names = lines().slice(0, 120), box = $('#start figure'), seats = names.length === 1 ? '1 seat' : `${names.length} seats`; while (looks.length < names.length) looks.push({ ...newLook(), ...(api.demo && { tone: looks.length * 5 % 6 }) }); $('#start figcaption').textContent = names.length ? `A hall with ${seats}` : 'The hall grows with your list'; if (box.clientWidth) wall.portrait($('#preview'), box.clientWidth, box.clientHeight, looks.slice(0, names.length), tint); };
const many = () => { const n = lines().length; $('#many').textContent = n > limit ? `${n}, and there is room for ${limit}` : n || ''; $('#begin').disabled = !n || n > limit; clearTimeout(many.t); many.t = setTimeout(preview, 250); };
function start() { wall.update({ phase: null }); $('.print').classList.remove('on'); $('#offline').hidden = true; painted(); many(); }
$('#names').oninput = many; addEventListener('resize', () => document.body.dataset.page === 'start' && many());
$('#start form').onsubmit = async (e) => { e.preventDefault(); const names = lines(); if (!names.length || names.length > limit || $('#begin').disabled) return; $('#begin').disabled = true; try { await api.make($('#course').value, names, tint); zoom($('#preview'), tint); open(); } catch (err) { say(err.message); } many(); };

/* ---- a class ---- */
function open() {
  let first = true; busy = true; mode = ''; peek = false; V = {}; saved = false;
  api.open((v) => {
    if (v.act) return wall.act(v); if (v.moved) { busy = false; start(); return say('This class is open in another tab.'); } if (!busy) return; const was = V; V = v;
    if (first) { page('class', V.tint); space(); } if (V.phase !== was.phase) { peek = false; if (mode !== 'list') mode = ''; $('.print').classList.remove('on'); }
    wall.update(V, first); code(api.code(V.key)); typed(); first = false; panel();
  }, (ok) => { $('#offline').hidden = ok || !busy; });
}
// Nothing is kept after this, so it asks first, and offers the attendance.
let saved = false; const end = () => { busy = false; mode = ''; api.finish(); start(); };
const sure = (b, text, then) => { if (b.dataset.sure) return then(); const was = b.innerHTML; b.dataset.sure = 1; b.textContent = text; setTimeout(() => { delete b.dataset.sure; b.innerHTML = was; }, 3500); };
const space = () => { const small = innerWidth <= 900, p = $('.panel').getBoundingClientRect(), f = $('.phone').getBoundingClientRect(), l = small ? 0 : p.right, r = f.width ? innerWidth - f.left : 0; document.body.style.setProperty('--l', l + 'px'); document.body.style.setProperty('--r', r + 'px'); wall.options({ area: { l, r, b: small ? innerHeight - p.top : 0 } }); };
addEventListener('resize', space); new ResizeObserver(() => busy && space()).observe($('.panel'));
$('#leave').onclick = (e) => sure(e.currentTarget, 'End class?', end); $('#full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
const sounds = () => document.querySelectorAll('[data-snd]').forEach((b) => { b.replaceChildren(icon(on ? 'on' : 'off')); b.setAttribute('aria-pressed', on); b.onclick = () => { on = !on; sounds(); wall.setSound(on); }; }); sounds();
let over = null; const TAP = '.btn, .chip, .seg button, .who, #tints button, #options button, .sw'; // every button ticks when the pointer reaches it, and pops when it is pressed
addEventListener('pointerover', (e) => { const b = e.target.closest?.(TAP); if (b && b !== over) wall.blip('tick'); over = b; }); addEventListener('click', (e) => { const b = e.target.closest?.(TAP); if (b && !b.matches('[data-snd]')) wall.blip('pop'); });

const BUTTONS = {
  ask: ['Ask a question', 'ask', () => { question(); }], again: ['Ask another question', 'ask', () => { question(); }], reveal: [() => V.q?.right === null ? 'Show the result' : 'Show the answer', 'check', () => run({ do: 'reveal' })],
  photo: ['Class photo', 'photo', () => run({ do: 'photo' })], peek: [() => peek ? 'Question' : 'Show code', 'code', () => { peek = !peek; panel(); }], list: ['Class list', 'list', () => { mode = 'list'; panel(); }], spot: ['Spot check', 'spot', () => { if (!wall.spotCheck()) say('Nobody is here yet.'); }],
  save: ['Save photo', 'down', async () => { const c = $('.print'); if (!c.classList.contains('on')) return; const a = el('a', { href: URL.createObjectURL(await print()), download: `${V.course} class photo.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); }], csv: ['Save attendance', 'list', () => { const a = el('a', { href: URL.createObjectURL(new Blob([csv(V)], { type: 'text/csv' })), download: `${V.course} attendance.csv` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); saved = true; }],
  finish: ['Finish class', 'check', (e) => saved ? end() : sure(e.currentTarget, 'Finish without saving?', end)], back: ['Back to class', 'left', () => run({ do: 'code' })], done: ['Done', 'check', () => { mode = ''; panel(); }],
};
const PHASES = { code: ['ask', 'photo', 'spot', 'list'], ask: ['reveal', 'peek', 'list'], reveal: ['again', 'photo', 'peek', 'list'], photo: ['csv', 'save', 'finish', 'back'] };
const meter = (box, n, of, text) => { box.querySelector('.count b').textContent = n; box.querySelector('.count span').textContent = text; box.querySelector('.meter i').style.transform = `scaleX(${of ? n / of : 0})`; };

// Fills in the panel for whatever is happening now.
function panel() {
  if (!V.phase) return; const shown = mode || (V.phase === 'photo' ? 'shot' : V.phase === 'code' || peek ? 'join' : 'vote'), n = V.here.length, all = V.people.length, away = V.people.filter((p) => !V.here.includes(p.id)); $('#title').textContent = V.course;
  for (const k of ['join', 'vote', 'shot', 'list', 'question']) $('#' + k).hidden = k !== shown;
  meter($('#join'), n, all, `of ${all} here`); $('#late').replaceChildren(...V.late.map((id) => el('li', {}, el('span', { textContent: `${V.people.find((p) => p.id === id)?.name} scanned too late` }), el('button', { className: 'btn', textContent: 'Let in', onclick: () => run({ do: 'mark', id, on: true }) }))));
  if (V.q) votes(); if (shown === 'shot') { meter($('#shot'), n, all, `of ${all} here`); $('#shot h4').textContent = away.length ? 'Away' : 'Everyone is here'; $('#shot ul').replaceChildren(...away.map((p) => { const pic = el('canvas'); wall.headshot(pic, p.look, V.tint); return el('li', {}, el('div', { className: 'who' }, pic, el('span', { textContent: p.name }))); })); }
  if (mode === 'list') list();
  const box = $('#acts'), want = mode === 'list' ? ['done'] : PHASES[V.phase], key = want.join(); box.hidden = mode === 'question'; if (box.dataset.k !== key) { box.dataset.k = key; box.className = want.length === 3 ? 'two' : ''; box.replaceChildren(...want.map((k, i) => el('button', { className: 'btn' + (i ? '' : ' dark'), onclick: BUTTONS[k][2] }, icon(BUTTONS[k][1]), el('span')))); }
  want.forEach((k, i) => { const l = BUTTONS[k][0]; box.children[i].lastChild.textContent = typeof l === 'function' ? l() : l; });
}
function votes() {
  const q = V.q, box = $('#vote'), open = V.phase === 'ask', total = open ? V.here.length : Math.max(V.answered, V.here.length), key = q.n + q.text; if (box.dataset.k !== key) { box.dataset.k = key; const len = q.text.length + Math.max(...q.options.map((o) => o.length)); box.querySelector('h3').textContent = q.text; box.querySelector('h3').style.setProperty('--f', len > 130 ? '1.35rem' : len > 80 ? '1.6rem' : len > 40 ? '1.95rem' : '2.3rem'); box.querySelector('ol').replaceChildren(...q.options.map((o, i) => el('li', {}, el('i', { textContent: 'ABCD'[i] }), el('span', { textContent: o, style: o.length > 34 ? 'font-size:.8em' : '' }), el('b')))); }
  [...box.querySelectorAll('ol li')].forEach((li, i) => { const c = V.counts?.[i]; li.lastChild.textContent = c ?? ''; li.style.setProperty('--p', c && V.answered ? c / V.answered : 0); li.className = open || q.right === null ? '' : i === q.right ? 'yes' : 'no'; });
  meter(box, V.answered, total, `of ${total} answered${V.secret ? ', in secret' : ''}`);
  // who has not answered yet; a secret vote shows who answered, never what, and forgets even that at the end
  const here = new Set(V.here), left = open || !V.secret ? V.people.filter((p) => here.has(p.id) && V.votes[p.id] === undefined) : [], h = box.querySelector('h4'), ul = box.querySelector('ul'); if (ul.dataset.k !== key) { ul.dataset.k = key; waiting.clear(); }
  h.textContent = left.length ? open ? 'Not answered yet' : 'Did not answer' : open && here.size ? 'Everyone answered' : ''; const rows = left.map((p) => { const look = JSON.stringify(p.look) + p.name; let row = waiting.get(p.id); if (row?.look !== look) { const pic = el('canvas'); wall.headshot(pic, p.look, V.tint); row = { look, li: el('li', { title: p.name }, pic, el('span', {}, p.name, p.phone ? null : el('small', { textContent: 'No device' }))) }; waiting.set(p.id, row); } return row.li; });
  if (rows.length !== ul.children.length || rows.some((li, i) => li !== ul.children[i])) ul.replaceChildren(...rows);
}
const waiting = new Map();
function list() {
  const here = new Set(V.here), late = new Set(V.late), ul = $('#list ul'), n = V.people.length - here.size; $('#list h3').textContent = `${here.size} here, ${n} ${V.phase === 'code' ? 'not yet' : 'away'}`;
  const keys = V.people.map((p) => p.id).join(); if (ul.dataset.keys !== keys) { ul.dataset.keys = keys; ul.replaceChildren(...V.people.map((p) => { const b = el('button', { className: 'who', onclick: () => run({ do: 'mark', id: p.id, on: b.getAttribute('aria-pressed') !== 'true' }) }, el('canvas'), el('span'), icon('check')), f = el('button', { className: 'forget', textContent: 'New device' }); f.onclick = () => { if (!f.dataset.sure) { f.dataset.sure = 1; f.textContent = 'Sure?'; setTimeout(() => { delete f.dataset.sure; f.textContent = 'New device'; }, 3000); } else run({ do: 'forget', id: p.id }); }; return el('li', {}, b, f); })); }
  V.people.forEach((p, i) => { const [b, f] = ul.children[i].children, look = JSON.stringify(p.look); b.setAttribute('aria-pressed', here.has(p.id)); if (b.dataset.look !== look) { b.dataset.look = look; wall.headshot(b.firstChild, p.look, V.tint); } const text = p.name + (late.has(p.id) ? '|' : ''); if (b.dataset.t !== text) { b.dataset.t = text; b.children[1].replaceChildren(p.name, late.has(p.id) ? el('small', { textContent: 'Scanned too late' }) : ''); } f.hidden = !p.phone; f.ariaLabel = `${p.name} has a new device`; });
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && busy && mode) { mode = ''; panel(); } }); for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => { mode = ''; panel(); };

/* ---- the code, which melts into the next one ---- */
let mods = [], from = [], since = 0, codeText = '';
function code(text) { if (text === codeText) return; codeText = text; const next = text ? qr(text).flat().map(Number) : []; from = next.length === mods.length ? mods : next; mods = next; since = performance.now(); if (text) drawCode(); }
function drawCode() {
  const c = $('#qr'), n = Math.sqrt(mods.length), k = c.width / (n + 2), e = ease((performance.now() - since) / 380), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#211d2b';
  for (let i = 0; i < mods.length; i++) { const v = lerp(from[i], mods[i], e); if (v < .02) continue; const s = k * v + (v > .98 ? .7 : 0); g.fillRect((i % n + 1.5) * k - s / 2, ((i / n | 0) + 1.5) * k - s / 2, s, s); } if (e < 1) requestAnimationFrame(drawCode);
}
$('#qr').width = $('#qr').height = 1080;

/* ---- or a link to open on a laptop, and the code in letters ---- */
function typed() {
  const link = V.by === 'link', box = $('#letters'); $('#qr').hidden = link; $('#link').hidden = !link; for (const b of $('#by').children) b.setAttribute('aria-pressed', b.dataset.by === V.by);
  const url = api.link.replace(/^https?:\/\//, ''); $('#url').textContent = url; $('#url').style.setProperty('--n', url.length); $('#copy').hidden = api.demo; if (box.dataset.k === V.key) return; box.dataset.k = V.key;
  box.replaceChildren(...[...V.key ?? ''].map((c) => el('span', { textContent: c }))); const bar = $('.tick i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `tick ${TYPE_MS}ms linear forwards`;
}
$('#by').onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.by !== V.by) run({ do: 'by', by: b.dataset.by }); };
$('#copy').onclick = async () => { try { await navigator.clipboard.writeText(api.link); say('Link copied. It works for this class only.'); } catch { prompt('Send this link to your students. It works for this class only.', api.link); } };

/* ---- the class photo ---- */
wall.options({ onAway: (id) => run({ do: 'mark', id, on: false }), onShot: (c) => { const f = $('.print'), old = f.querySelector('canvas'); old.width = c.width; old.height = c.height; old.getContext('2d').drawImage(c, 0, 0); f.querySelector('b').textContent = V.course; f.querySelector('span').textContent = new Date(V.at ?? Date.now()).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); f.classList.add('on'); } });
function print() { // the photo and its caption as one picture
  const c = $('.print canvas'), m = Math.round(c.width * .026), foot = Math.round(c.width * .068), o = document.createElement('canvas'), g = o.getContext('2d'), size = foot * .42; o.width = c.width + m * 2; o.height = c.height + m + foot;
  g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, m, m); g.fillStyle = '#454b55'; g.textBaseline = 'middle'; g.font = `700 ${size}px Gabarito, system-ui`; g.fillText($('.print b').textContent, m, c.height + m + foot / 2); g.textAlign = 'right'; g.font = `500 ${size}px Gabarito, system-ui`; g.fillText($('.print span').textContent, o.width - m, c.height + m + foot / 2); return new Promise((r) => o.toBlob(r, 'image/png'));
}

/* ---- questions ---- */
let right = null; const inputs = [...document.querySelectorAll('#options input')], letters = [...document.querySelectorAll('#options button')];
const mark = (i) => { right = i; letters.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); ready(); };
const ready = () => { const t = inputs.map((i) => i.value.trim()), used = t.findLastIndex(Boolean) + 1; $('#ask').disabled = !$('#text').value.trim() || used < 2 || t.slice(0, used).some((x) => !x) || right !== null && !t[right]; };
const fill = (q) => { $('#text').value = q?.text ?? ''; inputs.forEach((i, k) => i.value = q?.options[k] ?? ''); mark(q?.right ?? null); };
function question() {
  const old = [...V.questions].reverse(); $('#old').hidden = !old.length; $('#old').replaceChildren(...old.slice(0, 12).map((q) => el('button', { type: 'button', className: 'chip', textContent: q.text, onclick: () => fill(q) })));
  fill(api.demo && V.phase === 'code' ? old[0] : null); mode = 'question'; panel(); $('#text').focus({ preventScroll: true });
}
letters.forEach((b, i) => b.onclick = () => mark(right === i ? null : i)); for (const i of [$('#text'), ...inputs]) i.oninput = ready;
$('#secret').onclick = (e) => { const b = e.currentTarget; b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); };
$('#question').onsubmit = (e) => { e.preventDefault(); if ($('#ask').disabled) return; mode = ''; run({ do: 'ask', text: $('#text').value, options: inputs.map((i) => i.value.trim()).filter(Boolean), right, secret: $('#secret').getAttribute('aria-checked') === 'true' }); };

$('#newname').onsubmit = (e) => { e.preventDefault(); const i = e.target.firstElementChild; if (i.value.trim()) run({ do: 'add', name: i.value }); i.value = ''; };

if (api.sample) { $('#course').value = api.sample.course; $('#names').value = api.sample.names.join('\n'); }
if (api.resume()) open(); else start();
export { wall, api, run };
if (api.demo || /^(localhost|127\.)/.test(location.hostname)) window.classroom = { wall, api };
