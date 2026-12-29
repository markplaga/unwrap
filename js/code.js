// Draws a gift's link as a QR code, on this device. Nothing about the gift is sent anywhere to make it.
import qrcode from '../vendor/qrcode.js';
import { tight } from './link.js?v=2';

const QUIET = 4, FINE = 105, MOST = 129; // squares across: past FINE it takes a steady hand, past MOST a phone can't read it off another phone

const build = (home, tail, type, level) => { const q = qrcode(type, level); q.addData(`${home}#`, 'Byte'); q.addData(tail, 'Alphanumeric'); q.make(); return q; };
/* {src, fine}: the picture, and whether its squares are small. null when the gift holds too much for a code. */
export function codeFor(home, hash) {
  const tail = tight(hash); let q; try { q = build(home, tail, 0, 'L'); } catch { return null; }
  const n = q.getModuleCount(); if (n > MOST) return null;
  for (const level of ['H', 'Q', 'M']) { try { q = build(home, tail, (n - 17) / 4, level); break; } catch { /* more repair data won't fit at this size */ } }
  const px = Math.max(6, Math.ceil(1000 / (n + QUIET * 2))), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = (n + QUIET * 2) * px;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + QUIET) * px, (y + QUIET) * px, px, px);
  return { src: c.toDataURL('image/png'), fine: n > FINE, n };
}
