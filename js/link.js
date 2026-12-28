// A gift travels entirely inside its own link. Nothing is stored anywhere else.
export const LIMITS = { to: 40, from: 40, title: 80, note: 400, url: 1800 };
const SEP = '\u001f', KEYS = ['url', 'to', 'from', 'title', 'note', 'scene', 'paper', 'ribbon', 'trail'];
const tidy = (s, n) => String(s ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().slice(0, n);

/* Only ordinary web addresses. Returns {ok, url, host, warn} or {ok:false, why}. */
export function checkUrl(raw) {
  let s = String(raw ?? '').trim(); if (!s) return { ok: false, why: '' };
  if (/\s/.test(s)) return { ok: false, why: 'That has a space in it. Paste just the link.' };
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s) || /^[a-z0-9.-]+\.[a-z]{2,}:\d/i.test(s)) s = 'https://' + s;
  let u; try { u = new URL(s); } catch { return { ok: false, why: "That doesn't look like a link yet." }; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, why: 'Only web links can go in the box.' };
  if (u.username || u.password) return { ok: false, why: 'That link has a sign-in inside it. Use one without.' };
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.startsWith('[') || /\.(local|localhost|internal|test|invalid)$/.test(h) || h.endsWith('.')) return { ok: false, why: "That address isn't on the public web." };
  if (u.href.length > LIMITS.url) return { ok: false, why: 'That link is too long to wrap.' };
  return { ok: true, url: u.href, host: h.replace(/^www\./, ''), odd: h.split('.').some(p => p.startsWith('xn--')), plain: u.protocol === 'http:' };
}

export function pack(g) {
  const v = KEYS.map(k => k === 'url' ? g.url.replace(/^https:\/\//, '') : k === 'trail' ? (g.trail || []).slice(-8).map(n => tidy(n, 40)).join('\u001e') : tidy(g[k], LIMITS[k] || 20)); if (/^http:\/\//.test(g.url)) v[0] = g.url;
  while (v.length && !v[v.length - 1]) v.pop();
  const b = new TextEncoder().encode(v.join(SEP)); let s = ''; for (const c of b) s += String.fromCharCode(c);
  return 'gift-' + btoa(s).replace(/=+$/, '').replace(/\+/g, '-0').replace(/\//g, '-1'); // letters, digits and hyphens only, so any app keeps it whole
}
export function unpack(hash) {
  const m = /^#?gift-([A-Za-z0-9-]{4,6000})$/.exec(hash || ''); if (!m) return null;
  try {
    const s = atob(m[1].replace(/-0/g, '+').replace(/-1/g, '/')), v = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, c => c.charCodeAt(0))).split(SEP), g = {}; KEYS.forEach((k, i) => { g[k] = v[i] || ''; });
    const u = checkUrl(/^http:\/\//.test(g.url) ? g.url : 'https://' + g.url); if (!u.ok) return null;
    for (const k of ['to', 'from', 'title', 'note']) g[k] = tidy(g[k], LIMITS[k]); g.trail = g.trail ? g.trail.split('\u001e').map(n => tidy(n, 40)).filter(Boolean).slice(-8) : [];
    return { ...g, url: u.url, host: u.host, odd: u.odd, plain: u.plain };
  } catch { return null; }
}
