// Everything a student needs. It is small and has no libraries, because it has to arrive on a bad connection. The 3D figure comes afterwards, if it can.
const $ = (s) => document.querySelector(s), HAIR = ['Short', 'Long', 'Bun', 'Curly', 'Scarf', 'Cap', 'Ponytail', 'Quiff', 'None'], TONES = ['#ffdcc6', '#f4c19c', '#dfa278', '#bd7d50', '#8d5936', '#5f3b28'],
  HAIRC = ['#211c20', '#412b23', '#7a4a2c', '#e0ae58', '#b24c28', '#b5b2b8'], SCARVES = ['#2b3566', '#eadcc8', '#b8475f', '#2c9384', '#8763d6', '#2c2833'], CLOTH = ['#f8f5f0', '#2b2933', '#a5a6b3', '#2c3a72', '#3f7dea', '#2ea67d', '#f8c53a', '#f4873a', '#e5484f', '#8f66dc'], PANTS = ['#4b5160', '#34323e', '#6d7280', '#3d4a6b'];
let look = { hair: 1, hc: 0, glasses: 1, coat: 4, tone: 2, wear: 1, head: 1, eyes: 0, brow: 0, nose: 0, mouth: 0 };

// The same person as in the hall, drawn flat.
function draw(l, joy, id = '') {
  const n = l.hair, h = HAIRC[l.hc], s = SCARVES[l.hc], c = CLOTH[l.coat], t = TONES[l.tone], w = l.wear, white = l.coat ? '#fbfaf7' : w === 3 ? CLOTH[4] : CLOTH[3], brow = n === 4 || n === 5 ? '#3a2a26' : l.hc === 3 ? '#b98638' : h;
  const o = (x, y, a, b = a, f = h, r = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${r ? ` transform="rotate(${r} ${x} ${y})"` : ''}/>`, p = (d, f = h, e = '') => `<path d="${d}" fill="${f}" ${e}/>`, both = (f) => f(-1) + f(1), light = (d) => p(d, `url(#g${id})`), body = 'M82 150q18-8 36 0c10 10 17 44 23 75q1 11-11 12H70q-12-1-11-12c6-31 13-65 23-75z', [hw, , jaw] = FACE.heads[l.head], f = FACE.spots, K = 63 / .46, skull = `M100 33c${35 + jaw * 10} 0 63 28 63 62 0 ${30 + jaw * 30}-${22 - jaw * 60} 62-63 62s-63-${32 - jaw * 30}-63-62c0-34 28-62 63-62z`;
  const worn = (x) => `<g transform="translate(${100 - 100 * hw * 1.06} 0) scale(${hw * 1.06} 1)">${x}</g>`;
  const cap = 'M35 96C30 58 56 26 100 26s70 32 65 70c-7-10-12-18-16-29-34 8-62 2-78-9-8 13-22 24-36 38z', tight = 'M36 92C32 54 60 27 100 27s68 27 64 65c-8-26-32-38-64-38S44 66 36 92z';
  const curls = () => { let q = ''; for (let i = 0; i < 13; i++) { const a = Math.PI * (1.12 - i * .1033); q += o(100 + Math.cos(a) * 62, 88 - Math.sin(a) * 60, 21); } return q + o(72, 48, 19) + o(100, 42, 20) + o(128, 48, 19); };
  const behind = ['', p('M30 100c0-46 30-76 70-76s70 30 70 76c0 30 6 48-4 64-24 14-108 14-132 0-10-16-4-34-4-64z'), o(100, 18, 25, 21) + o(100, 33, 13, 5, s), '', '', '', o(170, 104, 17, 42, h, -14) + o(160, 66, 7, 9, s), '', ''][n];
  const front = [p(cap), p('M36 104C30 58 60 27 100 27s70 31 64 77c-8-14-20-30-40-46-22 20-72 22-88 46z'), p(tight), curls(), `<path d="M100 22c-42 0-74 32-74 74 0 34 14 60 34 74h80c20-14 34-40 34-74 0-42-32-74-74-74zm0 29c27 0 46 20 46 46s-19 48-46 48-46-22-46-48 19-46 46-46z" fill="${s}" fill-rule="evenodd"/>`, p('M34 78C36 44 62 22 100 22s64 22 66 56q-66-18-132 0z', s) + p('M48 74q52-24 104 0q16 13-4 13-48-13-96 0-20 0-4-13z', s, 'stroke="#0002" stroke-width="1.5"') + o(100, 22, 6, 4, s), p(tight), p('M36 88C30 52 48 34 64 28 78 2 126-6 142 22c18 10 26 34 22 66-5-16-10-24-18-30-28 4-64 4-92 0-8 6-13 14-18 30z'), ''][n];
  const arm = (k) => `<g class="${k < 0 ? 'al' : 'ar'}"><g transform="rotate(${k * -13} ${100 + k * 31} 162)">${o(100 + k * 31, 230, 12.5, 12.5, t)}${w ? `<rect x="${91.5 + k * 31}" y="155" width="17" height="68" rx="8.500" fill="${c}"/>` : `<rect x="${94 + k * 31}" y="160" width="12" height="64" rx="6" fill="${t}"/><path d="M${90 + k * 31} 165a10 10 0 0 1 20 0l2 24h-24z" fill="${c}"/>`}</g></g>`;
  const wear = [p('M80 152q20 13 40 0l3 4q-23 16-46 0z', '#0002'), o(100, 157, 29, 11, c) + o(100, 154, 19, 6, '#0003'), p('M50 186h100v16H50z', white), p('M90 146h20l5 92H85z', white)][w];
  const ring = (k) => l.glasses === 1 ? `<circle cx="${100 + k * 21}" cy="94" r="16"/>` : `<rect x="${100 + k * 21 - 17}" y="81" width="34" height="27" rx="8"/>`, part = (list, [x, y, size], k = 1) => FACE.svg(list, 100 + k * x * K, 95 - y * K, size * K / 100, brow, k), nose = [[4.600, 4, 103], [3.600, 8.500, 101], [7, 4, 103], [3, 5, 102], [2.300, 2, 105]][l.nose];
  return `<svg viewBox="14 -8 172 296" role="img" aria-label="Your character"><defs><radialGradient id="g${id}" cx=".36" cy=".26" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a1430" stop-opacity=".2"/></radialGradient><clipPath id="k${id}"><path d="${body}"/></clipPath></defs>${o(100, 281, 58, 7, '#1a143026')}${worn(behind)}${both((k) => `<rect x="${100 + k * 16 - 11}" y="226" width="22" height="46" rx="7" fill="${PANTS[(l.coat * 3 + w) % 4]}"/>` + o(100 + k * 17, 273, 14, 8, '#3d3a45'))}
${both(arm)}${p(body, c)}<g clip-path="url(#k${id})">${wear}</g>${light(body)}${worn(`${both((k) => o(100 + k * 62, 98, 8, 12, t))}${p(skull, t)}${light(skull)}${o(100, nose[2], nose[0], nose[1], '#c8442c47')}${both((k) => part(FACE.eyes[l.eyes], f.eyes, k))}${both((k) => part(FACE.brows[l.brow], f.brow, k))}${part((joy ? FACE.joys : FACE.mouths)[l.mouth], f.mouth)}${front}${l.glasses ? `<g fill="none" stroke="${l.glasses === 1 ? '#2a2230' : '#6d3a22'}" stroke-width="4.500">${both(ring)}<path d="M95 93q5-4 10 0"/></g>` : ''}`)}</svg>`;
}

/* ---- reading the selfie: we know where the face is, because the oval put it there ---- */
const SW = 180, SH = 320; // same shape as the guide: 90 by 160, face oval centred on 45,66
function readFace(px) {
  const lab = (px, i) => { const f = (v) => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, r = f(px[i]), g = f(px[i + 1]), b = f(px[i + 2]), q = (t) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116, y = q(.2126 * r + .7152 * g + .0722 * b); return [116 * y - 16, 500 * (q((.4124 * r + .3576 * g + .1805 * b) / .9505) - y), 200 * (y - q((.0193 * r + .1192 * g + .9505 * b) / 1.089))]; };
  const L = []; for (let i = 0; i < SW * SH; i++) L.push(lab(px, i * 4));
  const zone = (x, y, w, h) => { const o = []; for (let b = Math.round(y * 2); b < (y + h) * 2; b++) for (let a = Math.round(x * 2); a < (x + w) * 2; a++) if (a >= 0 && b >= 0 && a < SW && b < SH) o.push(L[b * SW + a]); return o; };
  const mid = (z) => [0, 1, 2].map((k) => z.map((p) => p[k]).sort((a, b) => a - b)[z.length >> 1]), gap = (a, b) => Math.hypot((a[0] - b[0]) * .8, a[1] - b[1], a[2] - b[2]);
  // The outline of the hair is read against the background, not against the skin, so it works the same for every skin tone.
  const walls = [[0, 2, 14, 10], [76, 2, 14, 10], [30, 1, 30, 7], [0, 18, 7, 16], [83, 18, 7, 16], [0, 40, 6, 16], [84, 40, 6, 16], [0, 62, 6, 16], [84, 62, 6, 16], [0, 84, 5, 12], [85, 84, 5, 12]].map((z) => ({ x: z[0] + z[2] / 2, y: z[1] + z[3] / 2, c: mid(zone(...z)) }));
  const crown = mid(zone(39, 33, 12, 4)), brow = mid(zone(38, 44, 14, 5)), skin = mid([...zone(31, 70, 6, 8), ...zone(53, 70, 6, 8)]);
  const like = (x, y, w, h) => { const z = zone(x, y, w, h), near = walls.filter((k) => Math.abs(k.x - x - w / 2) < 32 && Math.abs(k.y - y - h / 2) < 24).map((k) => k.c); return z.filter((p) => { const d = gap(p, crown), b = Math.min(...near.map((k) => gap(p, k))); return d < 24 && b > 5 && d < b && d < gap(p, skin); }).length / z.length; };
  const out = { ...look }, seen = { bare: gap(crown, brow) };
  const low = seen.low = Math.max(like(15, 86, 7, 16), like(68, 86, 7, 16)), side = seen.side = (like(14, 42, 6, 16) + like(70, 42, 6, 16)) / 2, wide = seen.wide = (like(20, 24, 9, 9) + like(61, 24, 9, 9)) / 2, high = seen.high = like(39, 14, 12, 9);
  const near = (list, c, k = 1) => { const d = list.map((x) => { const n = parseInt(x.slice(1), 16), v = lab([n >> 16, n >> 8 & 255, n & 255], 0); return Math.hypot(v[0] - c[0], k * (v[1] - c[1]), k * (v[2] - c[2])); }); return d.indexOf(Math.min(...d)); }; out.hc = near(HAIRC, crown); out.tone = near(TONES, skin, .3);
  out.hair = low > .42 ? 1 : side > .42 && wide > .3 ? 3 : high > .4 && wide < .35 ? 2 : seen.bare < 5 && side < .2 ? 8 : 0;
  // glasses: a rim makes sharp lines on the cheek just under the eyes and across the nose
  const edge = (x, y, w, h) => { let s = 0, n = 0; for (let a = Math.round(x * 2); a < (x + w) * 2; a++) { let m = 0; for (let b = Math.round(y * 2); b < (y + h) * 2; b++) m = Math.max(m, Math.abs(L[(b + 1) * SW + a][0] - L[(b - 1) * SW + a][0])); s += m; n++; } return s / n; };
  const plain = Math.max(2, Math.min((edge(29, 76, 9, 6) + edge(52, 76, 9, 6)) / 2, edge(36, 46, 18, 5))), rim = (edge(28, 66, 10, 7) + edge(52, 66, 10, 7)) / 2, nose = edge(42.5, 56, 5, 9); seen.rim = rim / plain; seen.nose = nose / plain; seen.na = nose;
  out.glasses = nose > 6 && nose / plain > 2.6 && rim / plain > 1.2 ? 1 : 0;
  out.coat = near(CLOTH, mid(zone(24, 128, 42, 24)));
  out.seen = seen; return out;
}
// Reads the same crop the person saw. The picture is never sent and never kept.
function fromPicture(src, w, h) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH; const g = c.getContext('2d', { willReadFrequently: true }), k = Math.max(SW / w, SH / h); g.drawImage(src, (SW - w * k) / 2, (SH - h * k) / 2, w * k, h * k); const l = readFace(g.getImageData(0, 0, SW, SH).data); c.width = 0; return l;
}

/* ---- taking the picture ---- */
let stream = null;
const video = $('video'), stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = video.srcObject = null; };
const became = (l) => { delete l.seen; look = l; $('#hi').textContent = 'Is this you?'; go('you'); paint('pop'); send({ do: 'look', look }); };
$('#selfie').onclick = async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 } } });
    video.srcObject = stream; await video.play(); go('cam');
  } catch { stop(); $('#file').click(); } // browsers only allow the live camera on https, so use the phone's own camera
};
$('#back').onclick = () => { stop(); go('you'); };
$('#shoot').onclick = () => { const l = fromPicture(video, video.videoWidth, video.videoHeight); stop(); became(l); };

// A photo from the phone's own camera had no oval, so it is lined up afterwards.
const sheet = $('.fit canvas'), pen = sheet.getContext('2d'), fit = { pic: null, x: 0, y: 0, z: 1 }, fingers = new Map();
const place = (g, W, H) => {
  const { pic, x, y, z } = fit, k = Math.max(W / pic.width, H / pic.height) * z, w = pic.width * k, h = pic.height * k;
  g.drawImage(pic, 0, 0, W, H); g.drawImage(pic, (W - w) / 2 + x * W, (H - h) / 2 + y * H, w, h);
};
const redraw = () => { sheet.width = sheet.clientWidth; sheet.height = sheet.clientHeight; if (fit.pic) place(pen, sheet.width, sheet.height); };
$('#file').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { fit.pic = await createImageBitmap(f, { resizeWidth: 720 }); } catch { return; }
  Object.assign(fit, { x: 0, y: 0, z: 1 }); $('#zoom').value = 100; go('fit'); redraw();
};
sheet.onpointerdown = (e) => { sheet.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); };
sheet.onpointerup = sheet.onpointercancel = (e) => fingers.delete(e.pointerId);
sheet.onpointermove = (e) => {
  const was = fingers.get(e.pointerId); if (!was) return; const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], is = [e.clientX, e.clientY];
  if (other) zoomTo(fit.z * Math.hypot(is[0] - other[0], is[1] - other[1]) / Math.max(1, Math.hypot(was[0] - other[0], was[1] - other[1])));
  else { fit.x += (is[0] - was[0]) / sheet.clientWidth; fit.y += (is[1] - was[1]) / sheet.clientHeight; }
  fingers.set(e.pointerId, is); redraw();
};
const zoomTo = (z) => { z = Math.min(3, Math.max(.5, z)); fit.x *= z / fit.z; fit.y *= z / fit.z; fit.z = z; $('#zoom').value = z * 100; };
$('#zoom').oninput = (e) => { zoomTo(e.target.value / 100); redraw(); };
$('#use').onclick = () => {
  // the oval is drawn to cover the screen, so read the same 90 by 160 window it covers
  const W = sheet.width, H = sheet.height, l = fromPicture(sheet, W, H); fit.pic.close(); fit.pic = null; became(l);
};
addEventListener('resize', () => document.body.dataset.s === 'fit' && redraw());

/* ---- the page ---- */
const demo = typeof BOOT === 'undefined', PARTS = { Skin: [['tone', TONES]], Face: [['eyes', 8], ['brow', 6], ['mouth', 6], ['nose', ['Button', 'Long', 'Wide', 'Pointed', 'Tiny']], ['head', ['Round', 'Long', 'Square', 'Pointed']]], Hair: [['hair', HAIR], ['hc', HAIRC]], Glasses: [['glasses', ['None', 'Round', 'Square']]], Top: [['wear', ['T-shirt', 'Hoodie', 'Sweater', 'Jacket']], ['coat', CLOTH]] };
let part = 'Hair', solid = null, asked = false;
const FIG = { you: '#fig', end: '#fig2', scan: '#fig3' }, drawn = (k, i) => FACE.svg(FACE[{ eyes: 'eyes', brow: 'brows', mouth: 'mouths' }[k]][i], 0, 0, .9, '#454b55');
const go = (s) => { document.body.dataset.s = s; if (solid && FIG[s]) solid.put($(FIG[s]), s !== 'you'); if (s === 'you' || s === 'end') round(); };
// Once the page works, the flat figure is swapped for the one in the hall. On a slow or costly connection it stays flat.
const round = async () => {
  const net = navigator.connection; if (asked || net?.saveData || /2g/.test(net?.effectiveType)) return; asked = true;
  try { solid = (await import('./me.js')).stage(look); paint(); go(document.body.dataset.s); } catch { solid = null; }
};
const paint = (cls) => {
  if (solid) { solid.wear(look); if (cls) solid.play(cls); return choices(); }
  for (const f of ['#fig', '#fig2', '#fig3']) { $(f).innerHTML = draw(look, f !== '#fig', f.slice(4)); $(f).className = 'fig'; void $(f).offsetWidth; if (cls) $(f).classList.add(cls); }
  choices();
};
// Swatches for colours, words for shapes. A scarf and a cap have colours of their own.
const choices = () => {
  const box = $('#pick'), key = part + (part === 'Hair' && (look.hair === 4 || look.hair === 5)); if (box.dataset.k !== key) { box.dataset.k = key; box.innerHTML = PARTS[part].map(([k, list]) => `<div class="row" data-k="${k}">${(k === 'hc' && key.endsWith('true') ? SCARVES : +list ? Array(list).fill(k) : list).map((v, i) => v === k ? `<button class="f" aria-label="${{ eyes: 'Eyes', brow: 'Eyebrows', mouth: 'Mouth' }[k]} ${i + 1}"><svg viewBox="-60 -50 120 100">${drawn(k, i)}</svg></button>` : v[0] === '#' ? `<button class="c" style="--k:${v}" aria-label="${{ tone: 'Skin', hc: 'Hair colour', coat: 'Top colour' }[k]} ${i + 1}"></button>` : `<button>${v}</button>`).join('')}</div>`).join(''); }
  for (const r of box.children) [...r.children].forEach((b, i) => b.setAttribute('aria-pressed', i === look[r.dataset.k])); for (const b of $('#tabs').children) b.setAttribute('aria-pressed', b.textContent === part);
};
$('#tabs').innerHTML = Object.keys(PARTS).map((k) => `<button>${k}</button>`).join(''); $('#tabs').onclick = (e) => { if (PARTS[e.target.textContent]) { part = e.target.textContent; choices(); } };
$('#pick').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; look = { ...look, [b.parentNode.dataset.k]: [...b.parentNode.children].indexOf(b) }; paint('pop'); send({ do: 'look', look }); };
$('#find').oninput = () => { const q = $('#find').value.trim().toLowerCase(); for (const b of $('#names').children) b.hidden = !b.textContent.toLowerCase().includes(q); };
$('#wave').onclick = () => { paint('wave'); send({ do: 'act', kind: 'wave' }); };
$('#fig').onclick = () => { paint('hop'); send({ do: 'act', kind: 'jump' }); };
$('#scan').onclick = () => send({ do: 'scan' });
$('#names').onclick = (e) => { const b = e.target.closest('button'); if (b) { choose(+b.dataset.i); send({ do: 'claim', id: +b.dataset.i }); } };
$('#opts').onclick = (e) => { const b = e.target.closest('button'); if (b && now.q) { mine = { n: now.q.n, a: [...$('#opts').children].indexOf(b) }; marked(); send({ do: 'vote', ...mine }); } };
const choose = (id) => { for (const b of $('#names').children) b.setAttribute('aria-pressed', +b.dataset.i === id); };

// The code can be typed too. The sixth letter sends it.
const desk = matchMedia('(pointer:fine)').matches;
$('#code').oninput = (e) => { const c = e.target; c.value = c.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); if (c.value.length === 6) { c.disabled = true; send({ do: 'code', code: c.value }); } };
addEventListener('keydown', (e) => { const b = document.body.dataset.s === 'ask' && !e.ctrlKey && !e.metaKey && !e.altKey && $('#opts').children['abcd'.indexOf(e.key.toLowerCase())]; if (b) b.click(); });

let now = {}, mine = {}, shown = '';
const marked = () => {
  const a = mine.n === now.q?.n ? mine.a : null; [...$('#opts').children].forEach((b, i) => b.setAttribute('aria-pressed', i === a));
  $('#qn').textContent = now.secret ? (a === null ? 'Secret vote. Nobody sees your answer, not even your teacher.' : 'Only you can see this. You can still change it.') : a === null ? 'Tap your answer.' : 'You can change it until the answer is shown.';
};
// Everything on the page follows from one small description of what this phone should show.
function show(v) {
  if (v.t < now.t) return; const was = now; now = v; document.body.dataset.tint = v.tint ?? 0; document.querySelectorAll('.top').forEach((c) => c.textContent = v.course ?? 'QR Classroom');
  const mineToo = waiting.look?.look ?? v.look; if (mineToo && JSON.stringify(mineToo) !== JSON.stringify(look)) { look = mineToo; paint(); }
  const key = v.s + (v.q?.n ?? ''), fresh = key !== shown; shown = key;
  const byHand = v.by === 'link' || !demo && desk; document.body.classList.toggle('typing', byHand);
  if (v.s === 'scan' || v.s === 'late') {
    $('#sh').textContent = v.busy ? 'Too many tries' : v.wrong ? 'That code didn’t work' : v.s === 'late' ? 'That code has changed' : byHand ? 'Type the code on the board' : 'Scan the code on the wall';
    $('#sn').textContent = v.busy ? 'Wait a minute, then try again.' : v.s === 'late' ? `${byHand ? 'Type' : 'Scan'} the one showing now, or wait for your teacher to let you in.` : v.wrong ? `${byHand ? 'Type' : 'Scan'} the one showing now.` : byHand ? 'Six letters and numbers. Your teacher’s screen shows it.' : demo ? 'This is a student’s phone. Try it.' : 'Open your phone’s camera and point it at the code.';
    $('#scan').hidden = !demo || byHand; if (fresh || v.wrong || v.busy) { $('#code').value = ''; if (byHand && !demo) setTimeout(() => $('#code').focus(), 260); } $('#code').disabled = false;
  }
  if (v.s === 'closed') { $('#wh').textContent = v.over ? 'Class is over' : 'Waiting for your teacher'; $('#wn').textContent = v.over ? 'You can close this page.' : 'Keep this page open. It carries on when the teacher’s screen is back.'; }
  if (v.s === 'who') {
    const left = new Map(v.free), rows = $('#names');
    if (fresh) { rows.replaceChildren(); $('#find').value = ''; $('#find').hidden = left.size < 13; } for (const b of [...rows.children]) if (!left.delete(+b.dataset.i)) b.remove(); // rows stay put, so the list does not jump under a finger
    for (const [i, name] of left) { const b = document.createElement('button'); b.dataset.i = i; b.textContent = name; rows.append(b); }
  }
  if (v.s === 'you' && (fresh || v.name !== was.name)) $('#hi').textContent = 'You’re in, ' + v.name.split(' ')[0];
  if (v.s === 'ask') {
    if (fresh) { $('.ask').classList.toggle('long', v.q.text.length + v.q.options.join('').length > 90); $('.ask').scrollTop = 0; $('#q').textContent = v.q.text; $('#opts').replaceChildren(...v.q.options.map((o, i) => { const b = document.createElement('button'), l = document.createElement('i'); l.textContent = 'ABCD'[i]; b.append(l, o); return b; })); if (mine.n !== v.q.n) mine = { n: v.q.n, a: v.a }; }
    marked();
  }
  if (v.s === 'answer' && fresh) {
    const poll = v.right === null, won = !poll && mine.n === v.q.n && mine.a === v.right;
    $('#eh').textContent = poll ? 'Thanks for voting' : (won ? 'Yes, it’s ' : 'It’s ') + v.q.options[v.right]; $('#en').textContent = poll ? 'The result is on the wall.' : `${v.count} of ${v.total} got it.`; paint(won ? 'hop' : '');
  }
  if (v.s === 'photo' && fresh) { $('#eh').textContent = 'You’re in the photo'; $('#en').textContent = 'The class photo is your attendance.'; paint('hop'); }
  const at = document.body.dataset.s; if (['cam', 'fit'].includes(at) && v.s === 'you') return; // don't close the camera on someone
  if (at === 'cam') stop();
  go({ scan: 'scan', late: 'scan', closed: 'wait', who: 'who', you: 'you', ask: 'ask', answer: 'end', photo: 'end' }[v.s]);
}

/* ---- talking to the class ----
   Choices are kept on the phone until the class has them, so a dead spot costs nothing. Only the newest of each kind matters. */
let waiting = {}, busy = false, tries = 0, timer = 0, send, online = true;
if (demo) {
  send = (m) => { if (m.do === 'look') now.look = m.look; parent.postMessage({ phone: m }, location.origin); };
  addEventListener('message', (e) => { if (e.origin === location.origin && e.source === parent) { if (e.data.view) show(e.data.view); if (e.data.press !== undefined) choose(e.data.press); } });
  paint(); show({ s: 'scan' }); parent.postMessage({ phone: { do: 'ready' } }, location.origin);
} else {
  const at = `/live/${BOOT.room}/`, slot = 'waiting ' + BOOT.room;
  const keep = () => { try { sessionStorage[slot] = JSON.stringify(waiting); } catch {} };
  const net = () => { const any = Object.keys(waiting).length > 0; $('#net').hidden = online || !(any || tries > 1); $('#net').textContent = waiting.vote ? 'No signal. Your answer is saved and will send itself.' : any ? 'No signal. Saved, and it will send itself.' : 'No signal. Trying again.'; };
  const flush = async () => {
    if (busy) return; const kind = Object.keys(waiting)[0]; if (!kind) return; busy = true; clearTimeout(timer); const m = waiting[kind];
    try {
      const r = await fetch(at + 'in', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(m), signal: AbortSignal.timeout?.(12000) });
      if (r.status >= 500) throw 0; if (waiting[kind] === m) delete waiting[kind]; keep(); tries = 0; online = true; busy = false; if (r.ok) show(await r.json()); else if (r.status === 429) show({ ...now, s: 'scan', busy: true }); net(); flush();
    } catch { busy = false; online = false; tries++; net(); timer = setTimeout(flush, Math.min(8000, 700 * 2 ** tries)); }
  };
  send = (m) => { if (m.do === 'act' && !online) return; waiting[m.do] = m; keep(); flush(); };
  let line = null; const connect = () => {
    line?.close(); if (now.over) return;
    line = new EventSource(at + 'phone');
    line.onmessage = (e) => { online = true; tries = 0; show(JSON.parse(e.data)); if (now.over) line.close(); net(); flush(); };
    line.onerror = () => { online = false; tries++; net(); if (line.readyState === 2 && !now.over) setTimeout(connect, 4000); };
  };
  try { waiting = JSON.parse(sessionStorage[slot] || '{}'); } catch {}
  history.replaceState(null, '', '/' + BOOT.room); // the code in the address has done its job
  paint(); show(BOOT.view); if (BOOT.code) send({ do: 'code', code: BOOT.code }); connect(); flush();
  addEventListener('online', () => { flush(); connect(); }); addEventListener('pageshow', (e) => e.persisted && connect());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !now.over && line?.readyState !== 1) connect(); });
}
