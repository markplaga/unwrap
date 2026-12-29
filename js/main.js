import { Stage, SCENES, T } from './stage.js';
import { Gift } from './gift.js';
import { PAPERS, RIBBONS, MATCH, paperCanvas } from './papers.js';
import { checkUrl, pack, unpack, ordinary } from './link.js?v=2';
import * as snd from './sound.js';

const $ = id => document.getElementById(id), body = document.body, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const framed = window.top !== window; // inside another page's viewer, such as claude.ai
const HOME = framed ? (document.querySelector('meta[name="gift-home"]')?.content || '') : location.href.split('#')[0];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('unwrap-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('unwrap-' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const pickOf = (o, k, d) => Object.hasOwn(o, k) ? k : d;

let stage, gift, room, data = null, draft = null, view = 'load', tween = null, cam = { x: 0, y: -.02, zoom: 1 }, camTo = { ...cam };
const showCard = () => { fillCard(data); $('card').hidden = false; $('act').hidden = true; void $('card').offsetWidth; $('card').classList.add('on'); say('The card is out.'); setTimeout(() => $('card').focus({ preventScroll: true }), 700); };
const say = t => { $('live').textContent = t; };

/* ---------- views ---------- */
function setView(v) {
  if (v !== 'open') room?.stop?.();
  view = v; body.dataset.view = v; $('wrap').hidden = v !== 'wrap'; $('give').hidden = v !== 'give'; if (v !== 'open') { $('card').hidden = true; $('card').classList.remove('on'); $('act').hidden = true; }
  $('tools').hidden = v !== 'open'; layout(true);
}
function layout(jump) {
  if (!stage) return; const r = $('stage').getBoundingClientRect(), a = r.width / r.height; const dpr = Math.min(devicePixelRatio || 1, quality);
  camTo = view === 'open' ? (a < 1 ? { x: 0, y: -.03, zoom: a < .62 ? 1 : 1 + (a - .62) * .9 } : { x: 0, y: -.12, zoom: 1.12 }) : { x: 0, y: -.125, zoom: a < 1 ? 1.62 : Math.min(1.75, 1.25 + .35 / a) };
  if (jump) cam = { ...camTo }; Object.assign(stage.view, cam); stage.resize(Math.max(2, r.width), Math.max(2, r.height), dpr); gift && (gift.moving = 3);
}
let quality = 2.5;
addEventListener('resize', () => layout(true)); visualViewport?.addEventListener('resize', () => layout(true));

/* ---------- receiving ---------- */
const HINT = { ribbon: 'Pull the ribbon', paper: 'Open the paper', lid: 'Lift the lid' };
function hint(p) { const b = $('act'); b.hidden = false; b.textContent = HINT[p]; b.dataset.p = p; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }
const words = g => g.to && g.from ? `${g.to}, ${g.from} left something here for you` : g.to ? `${g.to}, this is for you` : g.from ? `${g.from} left something here for you` : 'Something here is for you';
let greeted = 0;
async function present(g, quick) {
  data = g; draft = null; tween = null; gift.reset(); gift.wantP = gift.wantL = undefined; setView('open'); const v = $('veil'), h = $('hello');
  const first = greeted; greeted = 0; if (!first) { v.style.transition = 'none'; v.classList.remove('off'); h.classList.remove('on'); void v.offsetWidth; v.style.transition = ''; }
  h.textContent = words(g);
  setTimeout(() => h.classList.add('on'), 60); const t0 = first || performance.now(); await dress(g, true);
  const wait = Math.max(0, (quick ? 1100 : calm ? 900 : 2300) - (performance.now() - t0)); await new Promise(r => setTimeout(r, wait));
  if (view !== 'open' || data !== g) return; h.classList.remove('on'); if (!calm) { cam = { ...camTo, zoom: camTo.zoom * 1.10 }; } setTimeout(() => v.classList.add('off'), 350); setTimeout(() => { if (view === 'open' && gift.phase === 'ribbon' && gift.r === 0) hint('ribbon'); }, 2100);
}
const dress = async (g, instant) => { gift.setRibbon(g.ribbon); gift.setTag(g.to || '', g.from || ''); await Promise.all([gift.setPaper(g.paper), stage.setScene(pickOf(SCENES, g.scene, 'evening'), instant)]); };

function auto(ms, fn, end) { tween = { t: 0, ms: calm ? Math.min(ms, 600) : ms, fn, end }; }
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
function advance() { // one tap does the whole step
  snd.wake(); const p = gift.phase; if (tween || view !== 'open') return; $('act').hidden = true;
  if (p === 'ribbon') { const c = gift.tails.t1.p, a = c[c.length - 1].clone(), b = new T.Vector3(.150, .10, .30); auto(1500, t => { const e = ease(t); gift.setPull(a.clone().lerp(b, e).add(new T.Vector3(0, .05 * Math.sin(Math.PI * e), 0))); }, () => { if (gift.phase === 'ribbon') gift.release(); }); }
  else if (p === 'paper') { const s = gift.p; auto(2600 * (1 - s) + 200, t => { gift.wantP = s + (1 - s) * ease(t); }, () => { gift.phase = 'lid'; hint('lid'); snd.thud(.8); }); }
  else if (p === 'lid') { const s = gift.l; auto(1300 * (1 - s) + 150, t => { gift.wantL = s + (1 - s) * ease(t); }, () => { gift.phase = 'card'; snd.thud(.7); setTimeout(() => view === 'open' && gift.phase === 'card' && showCard(), 450); }); }
}
$('act').onclick = advance;

/* the hand: drag does it by feel, a tap does it for you */
let hold = null; const cv = $('c');
const toGift = v => stage.gift.worldToLocal(v.clone());
function planePoint(x, y, through) { const n = new T.Vector3(0, .35, 1).normalize(), pl = new T.Plane().setFromNormalAndCoplanarPoint(n, through), o = new T.Vector3(); return stage.ray(x, y).intersectPlane(pl, o); }
cv.addEventListener('pointerdown', e => {
  if (view !== 'open' || tween) return; snd.wake(); const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; cv.setPointerCapture(e.pointerId); hold = { x, y, x0: x, y0: y, id: e.pointerId, t: performance.now(), far: 0, p: gift.p, l: gift.l };
  if (gift.phase === 'ribbon') { const c = gift.tails.t1.p, end = stage.gift.localToWorld(c[c.length - 1].clone()); hold.end = end; hold.from = planePoint(x, y, end); }
});
cv.addEventListener('pointermove', e => {
  if (!hold || e.pointerId !== hold.id) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, dx = x - hold.x0, dy = y - hold.y0; hold.far = Math.max(hold.far, Math.hypot(dx, dy)); const unit = Math.min(stage.w, stage.h, 520);
  if (hold.far < 6) return; $('act').hidden = true;
  if (gift.phase === 'ribbon' && hold.from) { const q = planePoint(x, y, hold.end); if (q) { const w = hold.end.clone().add(q.sub(hold.from).multiplyScalar(1.15)); w.y = Math.max(.012, w.y); w.z += Math.min(.12, hold.far / unit * .22); gift.setPull(toGift(w)); } }
  else if (gift.phase === 'paper') gift.wantP = Math.min(1, Math.max(hold.p, hold.p + Math.hypot(dx, dy) / unit * 1.15));
  else if (gift.phase === 'lid') gift.wantL = Math.min(1, Math.max(0, hold.l - dy / unit * 1.9));
  hold.x = x; hold.y = y;
});
function drop(e) {
  if (!hold || e.pointerId !== hold.id) return; const h = hold; hold = null; if (h.far < 8) { if (e.type !== 'pointerup') return; if (room?.on && gift.phase === 'ribbon') { const c = stage.project(stage.gift.position); if (Math.hypot(h.x0 - c.x, h.y0 - c.y) > Math.min(stage.w, stage.h) * .48) { room.move(h.x0, h.y0); return; } } advance(); return; }
  if (gift.phase === 'ribbon') { gift.setPull(null); setTimeout(() => gift.phase === 'ribbon' && !hold && !tween && hint('ribbon'), 900); }
  else if (gift.phase === 'paper') { if (gift.wantP > .22) advance(); else { gift.wantP = 0; hint('paper'); } }
  else if (gift.phase === 'lid') { if (gift.wantL > .25) advance(); else { gift.wantL = 0; hint('lid'); } }
}
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

function fillCard(g) {
  $('cTo').textContent = g.to ? `${g.to},` : ''; $('cTitle').textContent = g.title || ''; $('cNote').textContent = g.note || ''; $('cFrom').textContent = g.from || ''; $('cOpen').href = g.url;
  const w = $('cWhere'), b = document.createElement('b'), s = document.createElement('small'); b.textContent = g.host; s.textContent = g.url; w.replaceChildren('It takes you to ', b, s);
  if (g.odd || g.plain) w.append(g.odd ? 'This address uses unusual letters. Check that you trust who sent it.' : "This site doesn't use a secure connection.");
  const tr = g.trail || []; $('cTrail').textContent = tr.length ? `Passed along by ${[...tr, g.from].filter(Boolean).join(', then ')}` : '';
}
$('again').onclick = () => present(data, true);
$('pass').onclick = () => { const g = data, trail = [...(g.trail || []), g.from].filter(Boolean); openWrap({ url: g.url, title: g.title, note: '', to: '', from: g.to || '', scene: g.scene, paper: g.paper, ribbon: g.ribbon, trail }, 'Pass it on'); };
// a clean sheet: nothing from the gift they were given comes along
const blank = () => ({ url: '', to: '', from: '', title: '', note: '', scene: 'evening', paper: 'forest', ribbon: 'ivory', trail: [] });
$('own').onclick = () => openWrap(blank(), 'Wrap your own gift');
$('sound').onclick = () => { snd.wake(); const v = !snd.soundOn(); snd.setSound(v); $('sound').textContent = v ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', v); };

/* ---------- wrapping ---------- */
const form = ['url', 'to', 'from', 'title', 'note'];
function openWrap(d, title) {
  draft = d; data = null; tween = null; gift.reset(); gift.wantP = gift.wantL = undefined; $('wTitle').textContent = title || 'Wrap a link'; form.forEach(k => { $(k).value = d[k] || ''; }); setView('wrap'); $('veil').classList.add('off'); $('hello').classList.remove('on'); $('wrap').scrollTop = 0; mark(); dress(d, false); checkField(false);
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}
function mark() { for (const [row, k] of [['scenes', 'scene'], ['papers', 'paper'], ['ribbons', 'ribbon']]) for (const b of $(row).children) b.setAttribute('aria-pressed', b.dataset.k === draft[k]); }
function save() { if (!draft?.trail?.length) store.set('draft', draft); }
function checkField(loud) { const c = checkUrl($('url').value), m = $('urlMsg'); m.classList.toggle('bad', !c.ok && loud); m.textContent = c.ok ? `Goes to ${c.host}` : loud ? c.why || 'Paste the link you want to give.' : ''; return c; }
form.forEach(k => $(k).addEventListener('input', () => { draft[k] = $(k).value; if (k === 'to' || k === 'from') gift.setTag($('to').value.trim(), $('from').value.trim()); if (k === 'url') checkField(false); save(); }));
$('url').addEventListener('blur', () => $('url').value && checkField(true));
function choices() {
  const btn = (row, k, id, name, paint) => { const b = document.createElement('button'), i = document.createElement('i'); b.type = 'button'; b.dataset.k = id; paint(i); b.append(i, name); b.onclick = () => { draft[k] = id; if (k === 'paper') { gift.setPaper(id); if (!draft.own) { draft.ribbon = MATCH[id]; gift.setRibbon(draft.ribbon); } } else if (k === 'ribbon') { draft.own = true; gift.setRibbon(id); } else stage.setScene(id); mark(); save(); b.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }; $(row).append(b); };
  for (const id in SCENES) btn('scenes', 'scene', id, SCENES[id].name, i => { i.style.backgroundImage = `url(img/${id}-t.jpg)`; });
  for (const id in PAPERS) btn('papers', 'paper', id, PAPERS[id].name, i => paperCanvas(id, 1024).then(({ color }) => { const c = document.createElement('canvas'); c.width = c.height = 152; const f = .045 / PAPERS[id].size * 1024 * 1.6; c.getContext('2d').drawImage(color, 0, 0, f, f, 0, 0, 152, 152); i.style.backgroundImage = `url(${c.toDataURL('image/jpeg', .85)})`; }));
  for (const id in RIBBONS) btn('ribbons', 'ribbon', id, RIBBONS[id].name, i => { i.style.background = `linear-gradient(135deg,color-mix(in srgb,${RIBBONS[id].c},#fff 28%),${RIBBONS[id].c} 45%,color-mix(in srgb,${RIBBONS[id].c},#000 26%))`; });
}
$('wrap').onsubmit = e => {
  e.preventDefault(); const c = checkField(true); if (!c.ok) { $('url').focus(); $('url').scrollIntoView({ block: 'center' }); return; }
  document.activeElement?.blur(); const g = { ...draft, url: c.url }; g.hash = pack(g); draft.hash = g.hash; $('gLink').value = HOME ? `${HOME}#${g.hash}` : `#${g.hash}`; $('gTitle').textContent = g.to?.trim() ? `${g.to.trim()}'s gift is ready` : "It's ready to give"; $('gMsg').textContent = ''; $('send').hidden = framed || !navigator.share; $('send').parentElement.classList.toggle('one', $('send').hidden); setView('give'); $('give').scrollTop = 0;
};
$('copy').onclick = async () => { const i = $('gLink'); try { await navigator.clipboard.writeText(i.value); $('gMsg').textContent = 'Copied. Paste it wherever you talk to them.'; } catch { i.focus(); i.select(); i.setSelectionRange(0, 99999); let ok = false; try { ok = document.execCommand('copy'); } catch { /* selected for them instead */ } $('gMsg').textContent = ok ? 'Copied. Paste it wherever you talk to them.' : 'The link is selected. Press and hold it to copy.'; } };
$('send').onclick = async () => { const to = draft.to?.trim(); try { await navigator.share({ title: 'Something for you', text: to ? `${to}, this is for you.` : 'This is for you.', url: $('gLink').value }); $('gMsg').textContent = ''; } catch (e) { if (e.name !== 'AbortError') $('copy').click(); } };
/* the code: someone beside you scans it and the wrapped gift opens on their phone */
let awake = null;
$('qr').onclick = async () => {
  const b = $('qr'), d = $('code'); b.disabled = true; $('gMsg').textContent = '';
  try {
    const c = (await import('./code.js?v=2')).codeFor(HOME, draft.hash); if (view !== 'give') return;
    if (!c) { $('gMsg').textContent = 'This gift holds too much to fit in a code. A shorter note may help, or send the link instead.'; return; }
    const to = draft.to?.trim(); $('qTitle').textContent = to ? `${to}, this is for you` : 'This is for you'; $('qImg').src = c.src; $('qText').textContent = c.fine ? 'Point a phone camera here, close and steady. A shorter note makes a code that scans faster.' : 'Point a phone camera here to open it.';
    d.showModal ? d.showModal() : d.setAttribute('open', ''); navigator.wakeLock?.request('screen').then(l => { if (d.open) awake = l; else l.release(); }).catch(() => {});
  } catch { $('gMsg').textContent = "The code didn't load. Try again, or send the link."; } finally { b.disabled = false; }
};
const shut = () => { const d = $('code'); d.close ? d.close() : d.removeAttribute('open'); };
$('qDone').onclick = shut; $('code').onclick = e => { if (e.target === $('code')) shut(); };
$('code').addEventListener('close', () => { awake?.release().catch(() => {}); awake = null; });
$('gLink').onclick = e => e.target.select();
$('back').onclick = () => setView('wrap');
let peeked = null;
$('peek').onclick = () => { peeked = draft; const g = unpack(draft.hash); present(g, true); $('again').dataset.back = '1'; $('pass').textContent = 'Back to sending'; $('own').hidden = true; };
const passIt = $('pass').onclick; $('pass').onclick = () => { if (peeked) { draft = peeked; peeked = null; $('pass').textContent = 'Pass it on'; $('own').hidden = false; const d = draft; data = null; gift.reset(); gift.wantP = gift.wantL = undefined; dress(d, true); setView('give'); return; } passIt(); };

/* ---------- the clock ---------- */
let last = 0, slow = 0, n = 0, prev = { x: 0, y: 0, z: 0 };
function frame(now, xr) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (document.hidden) return;
  if (tween) { const k = tween; k.t += dt * 1000; k.fn(Math.min(1, k.t / k.ms)); if (gift.phase === 'falling') tween = null; else if (k.t >= k.ms && (gift.phase !== 'ribbon' || k.t > k.ms + 700)) { tween = null; k.end?.(); } }
  const p0 = gift.p, busy = gift.update(dt), t1 = gift.tails.t1.p, e = t1[t1.length - 1], v = e.distanceTo(prev.v ||= e.clone()) / dt; prev.v.copy(e);
  snd.silk(gift.phase === 'ribbon' && (hold || tween) || gift.phase === 'falling' && gift.free < .9 ? Math.min(1, v * .9) : 0); snd.rustle(Math.min(1, Math.abs(gift.p - p0) / dt * 1.6));
  const f = calm ? 1 : 1 - Math.exp(-dt * 1.7); for (const k in cam) cam[k] += (camTo[k] - cam[k]) * f; if (!room?.on) { Object.assign(stage.view, cam); stage.frame(); }
  room?.update?.(dt, xr); if (window.unwrap?.skip) return; stage.render(dt, calm ? 0 : now / 1000, busy, xr);
  if (++n > 30 && quality > 1.25) { slow += dt > .030 ? 1 : -.5; slow = Math.max(0, slow); if (slow > 24) { slow = 0; quality = Math.max(1.25, quality - .5); layout(true); } }
}

/* ---------- start ---------- */
const arrived = () => { const o = ordinary(location.hash); if (o) history.replaceState(null, '', `${location.pathname}${location.search}#${o}`); return unpack(location.hash); };
async function start() {
  const g = arrived(); if (g) body.dataset.view = 'open';
  if (g) { $('hello').textContent = words(g); $('hello').classList.add('on'); greeted = performance.now(); }
  try { stage = new Stage(cv); } catch { if (g) { data = g; showCard(); $('card').style.background = '#17130f'; } else { $('veil').classList.remove('off'); $('hello').textContent = "This browser can't show the gift."; $('hello').classList.add('on'); } return; }
  await Promise.race([document.fonts.load('60px "Gift Hand"'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
  gift = new Gift(stage); choices(); gift.onphase = p => { if (view === 'open' && p === 'paper') hint('paper'); }; gift.ontap = () => snd.thud(1.7); gift.onundone = () => { say('The ribbon is undone.'); };
  if (new URLSearchParams(location.search).has('test')) window.unwrap = { stage, gift, T, frame, advance, present, pause: v => stage.renderer.setAnimationLoop(v ? null : frame), quick(sec) { this.skip = true; for (let i = 0; i < sec * 30; i++) frame(last + 33.4); this.skip = false; }, go(sec) { this.skip = true; for (let i = 0; i < sec * 30; i++) frame(last + 33.4); this.skip = false; stage.dirty(); const g = stage.renderer.getContext(), px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); for (let i = 0; i < 7; i++) { for (const p of stage.planes) p.step(stage.gift, false); sync(); } frame(last + 1); sync(); }, get view() { return view; } };
  if (g) present(g); else { const d = store.get('draft'); openWrap({ ...blank(), ...(d || {}), scene: pickOf(SCENES, d?.scene, 'evening'), paper: pickOf(PAPERS, d?.paper, 'forest'), ribbon: pickOf(RIBBONS, d?.ribbon, 'ivory'), trail: [] }); }
  if (window.unwrap) { last = 1000; } else stage.renderer.setAnimationLoop(frame);
  import('./room.js').then(m => { room = m.setup({ stage, gift, $, framed, layout, isOpen: () => view === 'open', advance }); }).catch(() => {});
}
addEventListener('hashchange', () => { const g = arrived(); if (g && gift) { if ($('code').open) shut(); peeked = null; $('own').hidden = false; $('pass').textContent = 'Pass it on'; present(g); } });
start();
