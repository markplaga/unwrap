// Wrapping papers and ribbons. Every pattern is drawn to a repeating tile at print scale.
import { loadImage } from './load.js';
const TAU = Math.PI * 2;
const rng = s => () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0, (s ^ s >>> 14) >>> 0) / 4294967296);
const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };

/* draw fn at a point and at its wrapped copies so the tile repeats without a seam */
function wrap(g, n, x, y, r, fn) {
  for (const dx of [0, -n, n]) for (const dy of [0, -n, n]) {
    if (x + dx < -r || x + dx > n + r || y + dy < -r || y + dy > n + r) continue;
    g.save(); g.translate(x + dx, y + dy); fn(g); g.restore();
  }
}
function fibres(g, n, count, colours, seed, len = 26) {
  const r = rng(seed); g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const a = r() * TAU, l = len * (.3 + r()), b = (r() - .5) * 1.4, c = colours[r() * colours.length | 0];
    wrap(g, n, r() * n, r() * n, 60, k => { k.strokeStyle = c; k.lineWidth = .6 + r() * 0; k.rotate(a); k.beginPath(); k.moveTo(0, 0); k.quadraticCurveTo(l * .5, l * b * .4, l, 0); k.stroke(); });
  }
}
function sprig(g, s, seed, leaf, berry) {
  const r = rng(seed); g.lineWidth = s * .018; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, s * .5); g.bezierCurveTo(s * .05, s * .2, -s * .06, -s * .1, s * .02, -s * .48); g.stroke();
  for (let i = 0; i < 9; i++) {
    const t = i / 9, y = s * (.36 - t * .82), sd = i % 2 ? 1 : -1, l = s * (.25 - t * .12);
    g.save(); g.translate(s * .012 * Math.sin(t * 6), y); g.rotate(sd * (1.02 - t * .35)); g.beginPath(); g.moveTo(0, 0);
    if (leaf === 'line') { g.quadraticCurveTo(l * .16, -l * .55, 0, -l); g.quadraticCurveTo(-l * .16, -l * .55, 0, 0); g.stroke(); }
    else { g.quadraticCurveTo(l * .26, -l * .55, 0, -l); g.quadraticCurveTo(-l * .22, -l * .5, 0, 0); g.fill(); }
    g.restore();
    if (berry && i % 3 === 1) { g.beginPath(); g.arc(-sd * s * .13, y - s * .05, s * .022, 0, TAU); g.fill(); g.beginPath(); g.moveTo(0, y); g.lineTo(-sd * s * .12, y - s * .045); g.stroke(); }
  }
}
function flower(g, s, petals) {
  for (let i = 0; i < petals; i++) { g.save(); g.rotate(i / petals * TAU); g.beginPath(); g.moveTo(0, -s * .16); g.bezierCurveTo(s * .3, -s * .42, s * .2, -s * .98, 0, -s * .92); g.bezierCurveTo(-s * .2, -s * .98, -s * .3, -s * .42, 0, -s * .16); g.fill(); g.restore(); }
  g.beginPath(); g.arc(0, 0, s * .11, 0, TAU); g.fill();
}

// size: how many metres one tile covers
export const PAPERS = {
  kraft: { name: 'Kraft', size: .16, rough: .78, draw(g, n) { g.fillStyle = '#b08b62'; g.fillRect(0, 0, n, n); fibres(g, n, 2600, ['rgba(94,66,40,.20)', 'rgba(226,196,156,.22)', 'rgba(120,86,54,.18)'], 3, 34); fibres(g, n, 90, ['rgba(70,46,26,.42)'], 9, 12); } },
  ivory: { name: 'Sprig', size: .15, rough: .62, draw(g, n) { g.fillStyle = '#ece5d6'; g.fillRect(0, 0, n, n); g.strokeStyle = g.fillStyle = '#7d8a6b'; const r = rng(5); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + (j % 2) * .5 + .25) * n / 4, y = (j + .5) * n / 4; const a = (r() - .5) * .9 + (i % 2 ? Math.PI : 0); wrap(g, n, x, y, n / 6, k => { k.rotate(a); sprig(k, n / 5.4, i * 7 + j, 'fill', true); }); } } },
  marble: { name: 'Marbled', size: .22, rough: .42, image: 'img/marble.webp' },
  indigo: { name: 'Indigo', size: .148, rough: .66, draw(g, n) {
    g.fillStyle = '#1d2f52'; g.fillRect(0, 0, n, n); g.strokeStyle = '#d9dccf'; g.lineWidth = n / 330; g.lineCap = 'round';
    const cols = 4, w = n / cols, rows = 5, h = n / rows; // asanoha: a hemp-leaf lattice
    for (let r = -1; r <= rows * 2; r++) for (let c = -1; c <= cols; c++) {
      const x = c * w + (r & 1 ? w / 2 : 0), y = r * h / 2 * 1; if (r > rows * 2) continue;
      const P = [[x + w / 2, y], [x + w / 4 * 1, y + h / 2 * .5], [x, y]]; void P;
      for (const s of [1, -1]) { const ax = x, ay = y, bx = x + w, by = y, cx = x + w / 2, cy = y + s * h / 2, mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3; g.beginPath(); for (const [px, py] of [[ax, ay], [bx, by], [cx, cy]]) { g.moveTo(px, py); g.lineTo(mx, my); } g.moveTo(ax, ay); g.lineTo(cx, cy); g.moveTo(bx, by); g.lineTo(cx, cy); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
    }
  } },
  forest: { name: 'Forest', size: .15, rough: .58, foil: '#d8b06a', draw(g, n, m) { g.fillStyle = '#17362a'; g.fillRect(0, 0, n, n); const go = (k, c) => { k.strokeStyle = k.fillStyle = c; const r = rng(11); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = (i + (j % 2) * .5 + .25) * n / 3, y = (j + .5) * n / 4, a = (r() - .5) * 1.1 + (j % 2 ? .5 : -.5); wrap(k, n, x, y, n / 5, q => { q.rotate(a); sprig(q, n / 4.4, i + j * 5, 'line', true); }); } }; go(g, '#c9a462'); go(m, '#fff'); } },
  crimson: { name: 'Bloom', size: .13, rough: .6, draw(g, n) { g.fillStyle = '#8e1b22'; g.fillRect(0, 0, n, n); g.fillStyle = '#ecd9bf'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = (i + (j % 2) * .5 + .25) * n / 4, y = (j + .5) * n / 4; wrap(g, n, x, y, n / 8, k => flower(k, n / 13, 8)); wrap(g, n, x + n / 8, y, n / 20, k => { k.beginPath(); k.arc(0, 0, n / 130, 0, TAU); k.fill(); }); } } },
  midnight: { name: 'Midnight', size: .12, rough: .5, foil: '#d9b878', draw(g, n, m) { g.fillStyle = '#141a2b'; g.fillRect(0, 0, n, n); for (const [k, c] of [[g, '#c7a366'], [m, '#fff']]) { k.fillStyle = c; for (let i = 0; i < 8; i++) { k.fillRect(i * n / 8 + n / 16, 0, n / 170, n); k.fillRect(i * n / 8 + n / 16 + n / 62, 0, n / 400, n); } } } },
  blush: { name: 'Blush', size: .11, rough: .74, draw(g, n) { g.fillStyle = '#dcb7a8'; g.fillRect(0, 0, n, n); const r = rng(21); for (let i = 0; i < n; i += 3) { g.fillStyle = `rgba(255,240,230,${.05 + r() * .13})`; g.fillRect(i, 0, 1 + r(), n); g.fillStyle = `rgba(120,70,56,${.03 + r() * .09})`; g.fillRect(0, i, n, 1 + r()); } } },
};
export const RIBBONS = {
  ivory: { name: 'Ivory', c: '#efe6d6' }, crimson: { name: 'Crimson', c: '#8c0f1c' }, gold: { name: 'Gold', c: '#a9803f' }, forest: { name: 'Forest', c: '#1b4030' },
  navy: { name: 'Navy', c: '#16223f' }, rose: { name: 'Rose', c: '#c98a86' }, plum: { name: 'Plum', c: '#4a1e35' }, black: { name: 'Black', c: '#121113' },
};
export const MATCH = { kraft: 'crimson', ivory: 'forest', marble: 'navy', indigo: 'ivory', forest: 'ivory', crimson: 'ivory', midnight: 'gold', blush: 'plum' };

const cache = {};
export async function paperCanvas(id, n = 1024) {
  const key = id + n; if (cache[key]) return cache[key];
  const p = PAPERS[id], c = canvas(n), m = p.foil ? canvas(n) : null, g = c.getContext('2d');
  if (p.image) { const i = await loadImage(p.image); g.drawImage(i, 0, 0, n, n); }
  else { const mg = m && m.getContext('2d'); if (mg) { mg.fillStyle = '#000'; mg.fillRect(0, 0, n, n); } p.draw(g, n, mg); }
  return cache[key] = { color: c, metal: m };
}
