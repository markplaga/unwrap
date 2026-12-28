// The gift itself: a box, a sheet of paper that really folds and unfolds, a silk ribbon that behaves like one, and a tag.
import { T, YAW, PlaneShadow } from './stage.js';
import { loadImage } from './load.js';
import { PAPERS, RIBBONS, paperCanvas } from './papers.js';

export const W = .24, D = .17, H = .11, E = .0826, BK = .07;
const V = (x, y, z) => new T.Vector3(x, y, z), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (x, a, b) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const hsh = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hsh(i, j), hsh(i + 1, j), a), mix(hsh(i, j + 1), hsh(i + 1, j + 1), a), b) * 2 - 1; };
const RAD = Math.PI / 180, C = .0012;

/* ---------- paper: one sheet, rows run around the box, columns run along it ---------- */
class Paper {
  constructor(shader) {
    const n = 12, h = E / n, inner = []; for (let i = 1; i <= n; i++) inner.push(i * h);
    const corner = L => { const a = [0, C, ...inner.filter(q => q < L / 2)], b = a.map(q => L - q).reverse(); return a.concat(b); };
    const rows = []; const add = (kind, L, list, sgn) => list.forEach((t, i) => rows.push({ kind, t, s: sgn(t) }));
    const wall = L => { const a = [0, C]; for (let i = 1; i < 12; i++) a.push(L * i / 12); a.push(L - C, L); return a; };
    // order from the back flap, under the box, up the front, over the top, down the back
    add('K', H, wall(H * .97).reverse(), t => -D - t); add('B', D, corner(D).reverse().slice(1), t => -t); add('F', H, wall(H).slice(1), t => t); add('T', D, corner(D).slice(1), t => H + t); const bk = [C]; for (let i = 1; i <= 8; i++) bk.push(BK * i / 8); add('N', BK, bk, t => H + D + t);
    const cols = []; const e = [C, ...inner]; [...e].reverse().forEach(q => cols.push(-W / 2 - q)); cols.push(-W / 2, -W / 2 + C); for (let i = 1; i < 20; i++) cols.push(-W / 2 + W * i / 20); cols.push(W / 2 - C, W / 2); e.forEach(q => cols.push(W / 2 + q));
    this.rows = rows; this.cols = cols; const R = rows.length, Q = cols.length;
    this.base = new Float32Array(R * 2); this.psi = new Float32Array(R);
    const g = this.geo = new T.BufferGeometry(), uv = new Float32Array(R * Q * 2), idx = [];
    this.pos = new Float32Array(R * Q * 3); g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(R * Q * 3), 3).setUsage(T.DynamicDrawUsage));
    for (let i = 0; i < R; i++) for (let j = 0; j < Q; j++) uv.set([cols[j], rows[i].s], (i * Q + j) * 2); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < Q - 1; j++) {
      const a = i * Q + j, b = a + 1, c = a + Q, d = c + 1, mid = (rows[i].kind === 'T' || rows[i].kind === 'B') ? (rows[i].t + rows[i + 1].t < D ? 1 : -1) * (rows[i].kind === 'B' ? -1 : 1) : 1, side = cols[j] + cols[j + 1] < 0 ? 1 : -1;
      // split each cell along the 45 degree fold so creases stay clean
      if (mid * side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, b, d, a, d, c);
    }
    g.setIndex(idx); this.outer = new T.Mesh(g, shader.outer); this.inner = new T.Mesh(g, shader.inner); this.meshes = [this.outer, this.inner]; this.meshes.forEach(m => { m.frustumCulled = false; }); this.set(0);
  }
  set(p) {
    this.p = p; const { rows, cols, pos, base, psi } = this, R = rows.length, Q = cols.length;
    const qB = ss(p, 0, .20), qT = ss(p, .07, .30), qS = ss(p, .15, .42), a2 = mix(90, 24, ss(p, .26, .62)) * RAD, a1 = mix(90, 9, ss(p, .34, .86)) * RAD, a0 = mix(90, 0, ss(p, .44, 1)) * RAD, k0 = mix(90, 7, ss(p, .50, .95)) * RAD, open = ss(p, .2, .9);
    // centre line of the sheet, walked outward from the bottom edges; psi is measured from "toward the viewer"
    const f0 = rows.findIndex(r => r.kind === 'F') - 1, b1 = rows.findIndex(r => r.kind === 'B') - 1; const st = (s, c) => s < c - C * 1.01 ? 0 : s > c + C * 1.01 ? 1 : .5;
    let z = D / 2 + .0008, y = .0006; base[f0 * 2] = z; base[f0 * 2 + 1] = y; psi[f0] = a0;
    for (let i = f0 + 1; i < R; i++) { const s0 = i === f0 + 1 ? 0 : rows[i - 1].s, m = (s0 + rows[i].s) / 2, ds = rows[i].s - s0; let q = a0 + a1 * (m > H - C && m < H + C ? .5 : m >= H + C ? 1 : 0) + a2 * (m > H + D - C && m < H + D + C ? .5 : m >= H + D + C ? 1 : 0); q -= open * .10 * ss(m, .02, .1) * (1 - ss(m, .1, .2)); z += ds * Math.cos(q); y += ds * Math.sin(q); base[i * 2] = z; base[i * 2 + 1] = y; psi[i] = q; }
    for (let i = f0 - 1; i > b1; i--) { base[i * 2] = D / 2 - rows[i].t; base[i * 2 + 1] = .0006; psi[i] = 0; }
    z = -D / 2 - .0008; y = .0006; for (let i = b1; i >= 0; i--) { const s0 = i === b1 ? 0 : rows[i + 1].t, ds = rows[i].t - s0; z -= ds * Math.cos(k0); y += ds * Math.sin(k0); base[i * 2] = z; base[i * 2 + 1] = y; psi[i] = k0; }
    for (let i = 0; i < R; i++) {
      const r = rows[i], k = r.kind, bz = base[i * 2], by = base[i * 2 + 1], ps = psi[i]; let nz, ny; if (k === 'K') { nz = Math.sin(ps); ny = Math.cos(ps); } else if (k === 'B') { nz = 0; ny = 1; } else { nz = -Math.sin(ps); ny = Math.cos(ps); }
      const L = k === 'T' || k === 'B' ? D : 0, d = L ? Math.min(r.t, L - r.t) : 0, sc = r.t < L / 2 ? 1 : -1;
      for (let j = 0; j < Q; j++) {
        const x = cols[j], sg = x < 0 ? -1 : 1, e = Math.abs(x) - W / 2, o = (i * Q + j) * 3; let px = x, py = by, pz = bz;
        if (e > 0) {
          const q = k === 'B' ? qB : k === 'T' ? qT : k === 'N' ? qT : qS, lim = k === 'B' ? 86 : k === 'T' ? 80 : 76, f = q * lim * RAD, lay = (k === 'B' ? .0013 : k === 'T' ? .0009 : k === 'N' ? .0006 : .0004) * ss(e, 0, .004) * Math.cos(f);
          px = sg * (W / 2 + e * Math.sin(f) + lay); const up = e * Math.cos(f); pz = bz + nz * up; py = by + ny * up;
          if (L && e > d) { // the corner tucks in behind, mirrored across the diagonal
            const w = 1 - q, fz = sc * (D / 2 - e), fy = k === 'T' ? H - d : d; pz = mix(pz, fz, w); py = mix(py, fy, w); px = sg * (Math.abs(px) - (lay - .0002) * w + e * .25 * Math.sin(Math.PI * q) * .5);
          }
        }
        if (open > 0) { const far = Math.hypot(Math.max(0, Math.abs(px) - .1), Math.max(0, Math.abs(pz) - .1)); const w = open * ss(far, 0, .06); py += w * (.0045 * vn(x * 17 + 3, r.s * 15) + .0022 * vn(x * 41, r.s * 37 + 9) + .012 * ss(Math.abs(x), .13, .21) * (.6 + .5 * vn(x * 9, r.s * 8 + 5)) + .004); }
        const floor = k === 'B' ? .0006 : .0014; if (py < floor) py = floor; pos[o] = px; pos[o + 1] = py; pos[o + 2] = pz;
      }
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

/* ---------- a ribbon strip drawn along any path ---------- */
class Strip {
  constructor(n, mat, w = .025, m = 12) {
    this.n = n; this.m = m; this.w = w; const g = this.geo = new T.BufferGeometry(), N = n * (m + 1), idx = []; this.pos = new Float32Array(N * 3); this.uv = new Float32Array(N * 2);
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(this.uv, 2));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1; idx.push(a, c, b, b, c, c + 1); } g.setIndex(idx); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  /* fn(i) -> {p, b, n, w, cup, pleat, ph, shift} */
  fill(fn) {
    const { n, m, pos, uv } = this; let len = 0, last = null;
    for (let i = 0; i < n; i++) { const f = fn(i); if (last) len += f.p.distanceTo(last); (last ||= V(0, 0, 0)).copy(f.p);
      for (let j = 0; j <= m; j++) { const v = j / m * 2 - 1, o = (i * (m + 1) + j) * 3, hw = f.w / 2, k = (f.cup || 0) * (1 - v * v) + (f.pleat || 0) * Math.cos(v * 7.2 + (f.ph || 0)), s = f.shift ? f.shift * Math.abs(v) : 0; pos[o] = f.p.x + f.b.x * v * hw + f.n.x * k + (f.t ? f.t.x * s : 0); pos[o + 1] = f.p.y + f.b.y * v * hw + f.n.y * k + (f.t ? f.t.y * s : 0); pos[o + 2] = f.p.z + f.b.z * v * hw + f.n.z * k + (f.t ? f.t.z * s : 0); uv[(i * (m + 1) + j) * 2] = len / .02; uv[(i * (m + 1) + j) * 2 + 1] = v * .5 + .5; } }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.uv.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
const RW = .024, GAP = .0012;

/* ---------- a length of ribbon with weight ---------- */
class Chain {
  constructor(pts, seg) { this.p = pts.map(q => q.clone()); this.q = pts.map(q => q.clone()); this.seg = seg; this.pin = new Map(); this.awake = true; }
  step(dt, { solid, wind = 0, damp = .985, stiff = .35, ground = .0012, t = 0 }) {
    const { p, q, pin } = this, n = p.length, g = -7.5 * dt * dt;
    for (let i = 0; i < n; i++) { if (pin.has(i)) continue; const a = p[i], b = q[i], vx = (a.x - b.x) * damp, vy = (a.y - b.y) * damp, vz = (a.z - b.z) * damp; b.copy(a); a.x += vx + (wind ? wind * vn(i * .3, t * 2) * dt * dt : 0); a.y += vy + g; a.z += vz + (wind ? wind * vn(i * .3 + 9, t * 2) * dt * dt : 0); }
    for (let k = 0; k < 14; k++) {
      for (const [i, v] of pin) p[i].copy(v);
      for (let i = 0; i < n - 1; i++) this.link(i, i + 1, this.seg, 1, false);
      for (let i = 0; i < n - 2; i++) this.link(i, i + 2, this.seg * 1.94, stiff, true); for (let i = 0; i < n - 4; i++) this.link(i, i + 4, this.seg * 3.4, stiff * .5, true);
      for (let i = 0; i < n; i++) { if (pin.has(i)) continue; const a = p[i], b = q[i]; if (solid && Math.abs(a.x) < W / 2 + solid && Math.abs(a.z) < D / 2 + solid && a.y < H + solid) { const dy = H + solid - a.y, dx = W / 2 + solid - Math.abs(a.x), dz = D / 2 + solid - Math.abs(a.z); if (dy <= dx && dy <= dz) { a.y += dy; b.x += (a.x - b.x) * .25; b.z += (a.z - b.z) * .25; } else if (dx < dz) a.x += Math.sign(a.x) * dx; else a.z += Math.sign(a.z) * dz; } if (a.y < ground) { a.y = ground; b.x += (a.x - b.x) * .4; b.z += (a.z - b.z) * .4; } }
    }
  }
  link(i, j, L, k, onlyShort) { const { p, pin } = this, a = p[i], b = p[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (onlyShort && d >= L) return; const wa = pin.has(i) ? 0 : 1, wb = pin.has(j) ? 0 : 1, s = wa + wb; if (!s) return; const f = (d - L) / d * k / s; if (wa) { a.x += dx * f; a.y += dy * f; a.z += dz * f; } if (wb) { b.x -= dx * f; b.y -= dy * f; b.z -= dz * f; } }
}
/* carry the ribbon's flat side along a path without twisting it */
function dress(strip, chain, b0, { w = RW, notch = 0, cup = .0008, twist = 0, lift = 0, edge = 0 } = {}) { let roll = 0;
  const P = chain.p, n = P.length, b = b0.clone(), t = V(0, 0, 0), nn = V(0, 0, 0), N = strip.n; const sm = i => { const a = P[Math.max(0, i - 1)], c = P[Math.min(n - 1, i + 1)]; return V((a.x + 2 * P[i].x + c.x) / 4, (a.y + 2 * P[i].y + c.y) / 4, (a.z + 2 * P[i].z + c.z) / 4); };
  const S = P.map((_, i) => i === 0 || i === n - 1 ? P[i].clone() : sm(i)), cr = new T.CatmullRomCurve3(S, false, 'catmullrom', .5);
  strip.fill(i => { const u = i / (N - 1), f = u * (n - 1), k = Math.min(n - 2, Math.floor(f)); const pt = v => { const q = cr.getPoint(v); if (lift) q.y += lift * (.0062 * Math.sin(Math.PI * cl(v * 1.75)) ** 2 + .0100 * ss(v, .62, 1) * v); return q; }; const p = pt(u); t.copy(pt(Math.min(1, u + .01))).sub(pt(Math.max(0, u - .01))).normalize(); void k; b.addScaledVector(t, -b.dot(t)).normalize(); const bb = b.clone(); if (twist) bb.applyAxisAngle(t, twist * vn(u * 5, 3)); if (edge) { const h = Math.min(.06, u, 1 - u) + 1e-4, t1 = cr.getPoint(Math.min(1, u + h)), t0 = cr.getPoint(Math.max(0, u - h)), ax = p.x - t0.x, az = p.z - t0.z, cx = t1.x - p.x, cz = t1.z - p.z, tn = Math.atan2(ax * cz - az * cx, ax * cx + az * cz) * cl((Math.hypot(ax, az) + Math.hypot(cx, cz)) * 60) * edge * (1 - ss(p.y, .02, .05)); roll += (cl(tn * 1.5, -1.25, 1.25) - roll) * .35; bb.applyAxisAngle(t, roll); p.y += Math.abs(Math.sin(roll)) * RW * .46; } nn.crossVectors(bb, t).normalize(); return { p, b: bb, n: nn.clone(), t: t.clone(), w: typeof w === 'function' ? w(u) : w, cup, shift: notch && i === N - 1 ? notch : 0 }; });
}

export class Gift {
  constructor(stage) {
    this.stage = stage; this.g = stage.gift; this.r = 0; this.p = 0; this.l = 0; this.phase = 'ribbon'; this.time = 0; this.moving = 2;
    const top = this.top = new PlaneShadow(stage, { res: 512, half: new T.Vector2(W / 2, D / 2), layer: 2 }), front = this.front = new PlaneShadow(stage, { res: 384, half: new T.Vector2(W / 2, H / 2), layer: 3 });
    top.place(V(0, H + .0006, 0), V(1, 0, 0), V(0, 0, -1), V(0, 1, 0)); front.place(V(0, H / 2, D / 2 + .0012), V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)); stage.planes = [stage.ground, top, front];
    this.u = { tTop: { value: top.texture }, tFront: { value: front.texture }, tGround: { value: stage.ground.texture }, closed: { value: 1 }, boxed: { value: 1 } };
    this.nmap = new T.Texture(); loadImage('img/paper-n.webp').then(i => { this.nmap.image = i; this.nmap.needsUpdate = true; this.moving = 2; }).catch(() => {}); this.nmap.wrapS = this.nmap.wrapT = T.RepeatWrapping; this.nmap.repeat.set(1 / .30, 1 / .30); this.nmap.anisotropy = 8;
    this.makeMaterials(); this.build();
  }
  ground(m, paper) { // shading that knows what is resting on it
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 oP; varying vec3 oN;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; oN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 oP; varying vec3 oN; uniform sampler2D tTop,tFront,tGround; uniform float closed,boxed;`).replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { vec3 N0 = normalize(oN); vec3 r = vec3(1.);
          ${paper ? `if (N0.y > .5 && oP.y > .10) r = 1. - texture2D(tTop, vec2(oP.x/.24+.5, .5-oP.z/.17)).rgb;
          else if (N0.z > .5 && oP.z > .08) r = 1. - texture2D(tFront, vec2(oP.x/.24+.5, oP.y/.11)).rgb;
          float side = 1. - smoothstep(.0, .035, oP.y) ; r *= mix(1., mix(1., .58, side*side), step(abs(N0.y), .6));` : `float lift = smoothstep(.0, .012, oP.y - .1106); if (oP.y > .1) r = mix(vec3(.62), vec3(1.), clamp(lift*1.2,0.,1.)); r = mix(r, vec3(1.), .35);`}
          r = mix(vec3(1.), clamp(r, .04, 1.), closed); reflectedLight.directDiffuse *= r; reflectedLight.indirectDiffuse *= r; reflectedLight.directSpecular *= r; reflectedLight.indirectSpecular *= mix(vec3(1.), r, .8); }`); }; m.customProgramCacheKey = () => paper ? 'pp' : 'rb'; return m;
  }
  makeMaterials() {
    const P = (o, paper) => this.ground(new T.MeshPhysicalMaterial(o), paper);
    this.mat = {
      outer: P({ color: 0xffffff, roughness: .62, side: T.FrontSide, normalMap: this.nmap, normalScale: new T.Vector2(.30, .30), specularIntensity: .7 }, true),
      inner: new T.MeshPhysicalMaterial({ color: '#e9e4da', roughness: .85, side: T.BackSide, normalMap: this.nmap, normalScale: new T.Vector2(.6, .6), specularIntensity: .4 }),
      ribbon: this.ground(new T.MeshPhysicalMaterial({ color: '#8c0f1c', roughness: .44, side: T.DoubleSide, anisotropy: .75, anisotropyRotation: Math.PI / 2, sheen: .5, sheenRoughness: .35, specularIntensity: .75, normalMap: this.weave(), normalScale: new T.Vector2(.10, .10) }), false),
      board: new T.MeshPhysicalMaterial({ color: '#e5dccb', roughness: .72, normalMap: this.linen(), normalScale: new T.Vector2(.25, .25), specularIntensity: .5 }), lining: new T.MeshPhysicalMaterial({ color: '#d9cdb8', roughness: .85, specularIntensity: .3 }),
      tissue: new T.MeshPhysicalMaterial({ color: '#f5f1ea', roughness: .8, side: T.DoubleSide, specularIntensity: .3, sheen: .3, sheenRoughness: .6 }), tag: new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .82, specularIntensity: .35 }), tagSide: new T.MeshPhysicalMaterial({ color: '#d8ccb6', roughness: .9 }), string: new T.MeshPhysicalMaterial({ color: '#c9b48e', roughness: .9 }), card: new T.MeshPhysicalMaterial({ color: '#f6f1e6', roughness: .75, specularIntensity: .4, transparent: true }),
    };
  }
  weave() { const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, k = Math.sin((x / n) * Math.PI * 2 * 16); d.data[o] = 128 + 60 * k; d.data[o + 1] = 128 + 14 * Math.sin(y / n * Math.PI * 32 + x); d.data[o + 2] = 235; d.data[o + 3] = 255; } g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.5, 1); t.anisotropy = 4; return t; }
  linen() { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d.data[o] = 128 + 50 * Math.sin(x / n * Math.PI * 2 * 48) * (.5 + hsh(x >> 2, y >> 5)); d.data[o + 1] = 128 + 50 * Math.sin(y / n * Math.PI * 2 * 48) * (.5 + hsh(x >> 5, y >> 2)); d.data[o + 2] = 235; d.data[o + 3] = 255; } g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 2); return t; }

  build() {
    const g = this.g, m = this.mat; this.paper = new Paper(m); g.add(...this.paper.meshes);
    this.core = new T.Mesh(new T.BoxGeometry(W + .0002, H - .0008, D + .0004), new T.MeshStandardMaterial({ color: '#1c1712', roughness: 1, envMapIntensity: .25 })); this.core.position.y = H / 2; g.add(this.core);
    // keepsake box under the paper
    const bx = (w, h, d, x, y, z, mt, par) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mt); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    const box = this.box = new T.Group(); g.add(box); const w = W - .004, d = D - .004, th = .003, bh = .078, lh = .032, top = H - .0015; const iw = w - .005, id = d - .005;
    bx(iw, th, id, 0, .0015 + th / 2, 0, m.lining, box); bx(iw, bh, th, 0, bh / 2 + .001, id / 2 - th / 2, m.board, box); bx(iw, bh, th, 0, bh / 2 + .001, -id / 2 + th / 2, m.board, box); bx(th, bh, id - 2 * th, iw / 2 - th / 2, bh / 2 + .001, 0, m.board, box); bx(th, bh, id - 2 * th, -iw / 2 + th / 2, bh / 2 + .001, 0, m.board, box);
    const lid = this.lid = new T.Group(); lid.position.set(0, top - lh, -d / 2); box.add(lid); bx(w, th, d, 0, lh - th / 2, d / 2, m.board, lid); bx(w, lh - th, th, 0, (lh - th) / 2, d - th / 2, m.board, lid); bx(w, lh - th, th, 0, (lh - th) / 2, th / 2, m.board, lid); bx(th, lh - th, d - 2 * th, w / 2 - th / 2, (lh - th) / 2, d / 2, m.board, lid); bx(th, lh - th, d - 2 * th, -w / 2 + th / 2, (lh - th) / 2, d / 2, m.board, lid); bx(w - .012, .0012, d - .012, 0, lh - th - .0008, d / 2, m.lining, lid);
    // tissue: two soft crumpled leaves
    this.tissue = [-1, 1].map(s => { const q = new T.PlaneGeometry(iw - .010, id * .60, 60, 40); q.rotateX(-Math.PI / 2); const a = q.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i) + s * id * .20, r = (1 - Math.abs(vn(x * 38 + s * 7, z * 34))) ** 3 * .010 + (1 - Math.abs(vn(x * 90, z * 80 + s))) ** 2 * .0035; a.setXYZ(i, x + .003 * vn(x * 60, z * 60), .056 + r + (s > 0 ? .002 : 0) + .005 * ss(Math.abs(x), .06, .11), cl(z + .003 * vn(x * 70 + 4, z * 50), -id / 2 + .006, id / 2 - .006)); } q.computeVertexNormals(); const o = new T.Mesh(q, m.tissue); o.castShadow = o.receiveShadow = true; box.add(o); o.userData.s = s; return o; });
    this.card = new T.Mesh(new T.BoxGeometry(.150, .0011, .100), m.card); this.card.castShadow = true; this.card.position.set(0, .071, .0); box.add(this.card); this.card.visible = false; this.box.visible = false;
    // ribbon: four arms around the box, two loops, a knot, two tails
    this.strips = {}; const S = (k, n, w0, mm) => { const s = new Strip(n, m.ribbon, w0, mm); this.strips[k] = s; g.add(s.mesh); return s; };
    for (const k of ['ax', 'bx', 'az', 'bz']) S(k, 46, RW); S('l1', 64, RW, 14); S('l2', 64, RW, 14); S('knot', 28, .016, 14); S('t1', 60, RW, 10); S('t2', 60, RW, 10);
    // tag on a string
    const tg = this.tag = new T.Group(); g.add(tg); const sh = new T.Shape(), tw = .072, tH = .044, c = .009; sh.moveTo(-tw / 2 + c, -tH / 2); sh.lineTo(tw / 2 - .002, -tH / 2); sh.quadraticCurveTo(tw / 2, -tH / 2, tw / 2, -tH / 2 + .002); sh.lineTo(tw / 2, tH / 2 - .002); sh.quadraticCurveTo(tw / 2, tH / 2, tw / 2 - .002, tH / 2); sh.lineTo(-tw / 2 + c, tH / 2); sh.lineTo(-tw / 2, tH / 2 - c); sh.lineTo(-tw / 2, -tH / 2 + c); sh.closePath(); const ho = new T.Path(); ho.absarc(-tw / 2 + .008, 0, .0022, 0, 7, true); sh.holes.push(ho);
    const eg = new T.ExtrudeGeometry(sh, { depth: .0009, bevelEnabled: false, curveSegments: 16 }), uvA = eg.attributes.uv, ps = eg.attributes.position; for (let i = 0; i < uvA.count; i++) uvA.setXY(i, ps.getX(i) / tw + .5, ps.getY(i) / tH + .5); const tm = this.tagMesh = new T.Mesh(eg, [m.tag, m.tagSide]); tm.castShadow = tm.receiveShadow = true; tg.add(tm);
    const cv = this.tagCanvas = document.createElement('canvas'); cv.width = 1008; cv.height = 616; this.tagTex = new T.CanvasTexture(cv); this.tagTex.colorSpace = T.SRGBColorSpace; this.tagTex.anisotropy = 8; m.tag.map = this.tagTex; this.setTag('', '');
    this.string = new T.Mesh(new T.BufferGeometry(), m.string); this.string.frustumCulled = false; this.string.castShadow = true; g.add(this.string);
    const L1 = [this.paper.outer, ...Object.values(this.strips).map(s => s.mesh), tm, this.string]; L1.forEach(o => o.layers.enable(1)); box.traverse(o => o.isMesh && o.layers.enable(1));
    ['l1', 'l2', 'knot', 't1', 't2'].forEach(k => { this.strips[k].mesh.layers.enable(2); this.strips[k].mesh.layers.enable(3); }); [tm, this.string].forEach(o => { o.layers.enable(2); o.layers.enable(3); }); ['az', 'bz', 'ax', 'bx'].forEach(k => {});
    this.reset();
  }

  reset() {
    this.r = this.p = this.l = this.c = 0; this.phase = 'ribbon'; this.free = null; this.pull = null; this.loose = 0; this.stage.bare = false; this.box.visible = false; this.core.visible = true; this.card.visible = false; this.paper.set(0); this.lid.rotation.x = 0; this.u.closed.value = 1; this.paper.inner.visible = false; this.paper.meshes.forEach(m => { m.castShadow = false; m.receiveShadow = false; });
    for (const k in this.strips) { this.strips[k].mesh.visible = true; this.strips[k].mesh.scale.y = 1; } this.string.visible = this.tag.visible = true;
    const arm = (ax, sg) => { const L = ax === 'x' ? W / 2 : D / 2, G = ax === 'x' ? .0026 : .0018, GT = .0016, pts = [], at = (o, y) => ax === 'x' ? V(sg * o, y, 0) : V(0, y, sg * o), r = .0022, tot = H + L, n = Math.round(tot / .0062); for (let i = 0; i <= n; i++) { let s = tot * i / n; if (s < H - r) pts.push(at(L + G, .0008 + s)); else if (s < H + r) { const a = (s - H + r) / (2 * r) * Math.PI / 2; pts.push(at(L + G - r + r * Math.cos(a), H + GT - r + r * Math.sin(a))); } else pts.push(at(L + G - (s - H), H + GT + (ax === 'x' ? 0 : .0004))); } return new Chain(pts, tot / n); };
    this.arms = { ax: arm('x', 1), bx: arm('x', -1), az: arm('z', 1), bz: arm('z', -1) }; for (const c of Object.values(this.arms)) c.rest = c.p.map(q => q.clone());
    // the tails, lying as they fell when the bow was tied: a small arch out of the knot, then resting, then a curl at the end
    const tail = (sg, N) => { const path = new T.CatmullRomCurve3((sg > 0 ? [[.003, .0066, .004], [.012, .0110, .016], [.026, .0085, .034], [.041, .0034, .050], [.054, .0042, .062], [.066, .0105, .070]] : [[-.003, .0066, .004], [-.009, .0105, .018], [-.018, .0070, .036], [-.027, .0032, .052], [-.036, .0050, .064], [-.043, .0120, .073]]).map(q => V(q[0], H + q[1], q[2]))), pts = path.getSpacedPoints(N - 1), len = path.getLength(); const c = new Chain(pts, len / (N - 1)); c.pin.set(0, pts[0].clone()); c.pin.set(1, pts[1].clone()); c.len = len; return c; };
    this.tails = { t1: tail(1, 27), t2: tail(-1, 27) };
    this.tagPose = { p: V(-.062, H * .50, D / 2 + .0032), rx: -.02, rz: -.10 }; this.drawRibbon(); this.placeTag(); this.moving = 6;
  }

  /* loops of the bow. k: 1 tied, 0 pulled through */
  loop(name, sg, k) {
    const s = this.strips[name], L = .074 * k + .002, Hh = .0275 * (.35 + .65 * k), yaw = sg * -.16 + .10, c = Math.cos(yaw), si = Math.sin(yaw), wob = this.wob || 0;
    s.mesh.visible = k > .04; if (!s.mesh.visible) return;
    const at = u => { const f = u * Math.PI * 2, e = (1 - Math.cos(f)) / 2, a = L * (e ** .86) * (1 + .03 * Math.sin(f * 2 + sg)), up = Hh * Math.sin(f) * (.30 + .70 * Math.sqrt(e)) * (u < .5 ? 1 : .60), y = .0085 + .0125 * e + up - .010 * e * e * (sg > 0 ? 1 : .8) + wob * e * .004, z = (sg > 0 ? .004 : -.003) * e + .006 * Math.sin(f) * e; return V(sg * a * c + z * si, H + Math.max(.0026, y), -sg * a * si + z * c); };
    s.fill(i => { const u = i / (s.n - 1), p = at(u), t = at(Math.min(1, u + .008)).sub(at(Math.max(0, u - .008))).normalize(), e = (1 - Math.cos(u * Math.PI * 2)) / 2; const roll = (sg > 0 ? .50 : .62) * (.35 + .65 * e) + .16 * Math.sin(u * 5 + sg * 2); const b = V(sg * si, Math.sin(roll) * -sg * 0 + .0, c); b.y += -.45 * Math.sin(roll); b.addScaledVector(t, -b.dot(t)).normalize(); const n = V(0, 0, 0).crossVectors(b, t).normalize(), pin = ss(e, 0, .42); return { p, b, n, w: RW * (.40 + .60 * pin), cup: .0016 * pin, pleat: .0021 * (1 - ss(e, .02, .6)), ph: sg * 1.3 }; });
  }
  drawRibbon() {
    const r = this.r, k1 = 1 - ss(r, 0, .72), k2 = 1 - ss(r, .42, .98), kn = 1 - ss(r, .90, 1); this.loop('l1', 1, k1); this.loop('l2', -1, k2);
    const kt = this.strips.knot; kt.mesh.visible = kn > .02; const loosen = 1 + .35 * ss(r, .3, .9); if (kt.mesh.visible) kt.fill(i => { const f = i / (kt.n - 1) * Math.PI * 2 + 2.4, ry = .0072 * loosen * (.3 + .7 * kn), rz = .0098 * loosen, p = V(.0008 * Math.sin(f * 2), H + .0082 * (.3 + .7 * kn) + ry * Math.sin(f), rz * Math.cos(f) + .0005); if (p.y < H + .0014) p.y = H + .0014; const n = V(0, Math.sin(f) / ry, Math.cos(f) / rz).normalize(); return { p, b: V(1, 0, .12).normalize(), n, w: .0165 * (1 + .12 * Math.cos(f * 2)), cup: .0012, pleat: .00085, ph: 1 + .5 * Math.sin(f) }; });
    const a = this.arms, bX = V(0, 0, 1), bZ = V(1, 0, 0), op = this.free ? { twist: .22 * cl(this.loose), cup: .001, edge: cl(this.loose) } : { cup: .0003 }; dress(this.strips.ax, a.ax, bX.clone().negate(), op); dress(this.strips.bx, a.bx, bX, op); dress(this.strips.az, a.az, bZ, op); dress(this.strips.bz, a.bz, bZ.clone().negate(), op);
    for (const [k, sg] of [['t1', 1], ['t2', -1]]) { const c = this.tails[k]; dress(this.strips[k], c, V(.86, 0, -sg * .5).normalize(), { w: u => RW * (this.free ? 1 : .46 + .54 * ss(u, 0, .16)), notch: .009, cup: .0012, twist: .10, edge: this.free === null ? 0 : cl(this.loose) }); }
  }
  placeTag() {
    const t = this.tagPose; this.tag.position.copy(t.p); this.tag.rotation.set(t.rx, 0, t.rz, 'ZXY'); this.tag.updateMatrix(); const hole = V(-.028, 0, .0012).applyMatrix4(this.tag.matrix), st = this.free ? null : V(-.004, H + .010, .010);
    this.string.visible = !!st && this.tag.visible; if (st) { const edge = V(-.050, H + .0022, D / 2 + .0008); this.string.geometry.dispose(); this.string.geometry = new T.TubeGeometry(new T.CatmullRomCurve3([st, V(-.018, H + .0042, .040), V(-.036, H + .0018, D / 2 - .016), edge, V(-.062, H - .014, D / 2 + .0024), hole.clone().add(V(.002, .004, .001)), hole, hole.clone().add(V(0, -.002, -.002))]), 60, .00062, 6); this.string.layers.enable(1); }
  }
  setTag(to, from) {
    const c = this.tagCanvas, g = c.getContext('2d'); g.fillStyle = '#efe6d3'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < 1500; i++) { g.strokeStyle = `rgba(${hsh(i, 1) > .5 ? '120,95,60' : '255,250,240'},${.05 + hsh(i, 2) * .10})`; g.lineWidth = 1 + hsh(i, 7); const x = hsh(i, 3) * c.width, y = hsh(i, 4) * c.height, a = hsh(i, 5) * 6.28, l = 6 + hsh(i, 6) * 22; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.strokeStyle = 'rgba(110,84,52,.55)'; g.lineWidth = 5; g.beginPath(); g.arc(112, 308, 44, 0, 7); g.stroke(); g.fillStyle = '#2c2723'; g.textBaseline = 'middle'; const fit = (s, max, w, x, y) => { let z = max; do { g.font = `${z}px "Gift Hand", "Snell Roundhand", cursive`; z -= 6; } while (g.measureText(s).width > w && z > 40); g.fillText(s, x, y); };
    if (to) { fit(to, 230, 760, 205, from ? 250 : 308); if (from) fit('from ' + from, 112, 640, 300, 470); } else if (from) fit('from ' + from, 170, 760, 200, 308); this.tagTex.needsUpdate = true; this.tag && (this.tag.visible = !!(to || from), this.string && (this.string.visible = this.tag.visible)); this.moving = Math.max(this.moving, 3);
  }
  async setPaper(id) {
    const P = PAPERS[id] || PAPERS.kraft, c = await paperCanvas(PAPERS[id] ? id : 'kraft'), m = this.mat.outer; const tx = (cv, srgb) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / P.size, 1 / P.size); t.offset.set(.5, .5); t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
    m.map?.dispose(); m.metalnessMap?.dispose(); m.map = tx(c.color, true); m.metalnessMap = c.metal ? tx(this.orm(c.metal, P.rough)) : null; m.roughnessMap = m.metalnessMap; m.metalness = c.metal ? 1 : 0; m.roughness = c.metal ? 1 : P.rough; m.needsUpdate = true; this.moving = Math.max(this.moving, 3);
  }
  orm(metal, rough) { const n = metal.width, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.drawImage(metal, 0, 0); const d = g.getImageData(0, 0, n, n); for (let i = 0; i < d.data.length; i += 4) { const k = d.data[i] / 255; d.data[i + 1] = 255 * mix(rough, .30, k); d.data[i + 2] = 255 * k; d.data[i] = 0; } g.putImageData(d, 0, 0); return c; }
  setRibbon(id) { this.mat.ribbon.color.set((RIBBONS[id] || RIBBONS.ivory).c); this.mat.ribbon.sheenColor.set((RIBBONS[id] || RIBBONS.ivory).c).lerp(new T.Color(1, 1, 1), .45); this.moving = Math.max(this.moving, 2); }

  /* pull: a point in gift space the ribbon end should follow, or null */
  setPull(v) { this.pull = v; }
  release() { // the knot has come undone: everything is just ribbon now
    this.free = 0; this.r = 1; const { arms, tails } = this; for (const c of Object.values(tails)) c.pin.clear();
    this.joined = [['az', 't1'], ['bx', 't2']]; for (const k in arms) { const c = arms[k]; c.pin.set(0, c.rest[0].clone()); c.pin.set(1, c.rest[1].clone()); }
    this.kick = 1; this.tagFall = 0; this.phase = 'falling';
  }
  update(dt) {
    dt = Math.min(dt, .034); this.time += dt; let busy = false; const h = 1 / 120, n = Math.max(1, Math.round(dt / h));
    if (this.free === null) {
      const c = this.tails.t1, e = c.p.length - 1;
      if (this.pull) { c.pin.set(e, this.pull.clone()); const reach = this.pull.distanceTo(c.pin.get(0)), want = cl((reach - .085) / .20); this.r += (Math.max(want, this.r - dt * .6) - this.r) * Math.min(1, dt * 12); busy = true; } else { c.pin.delete(e); if (this.r > 0 && this.phase === 'ribbon') { this.r = Math.max(0, this.r - dt * .9); busy = true; this.settle = .8; } }
      if ((this.settle || 0) > 0) { this.settle -= dt; busy = true; }
      this.wob = busy ? Math.sin(this.time * 17) * Math.min(1, this.r * 3) * .5 : 0;
      if (busy) { this.tails.t1.seg = (this.tails.t1.len + .194 * ss(this.r, 0, .72)) / 26; this.tails.t2.seg = (this.tails.t2.len + .09 * ss(this.r, .45, 1)) / 26; for (let i = 0; i < n; i++) for (const k of ['t1', 't2']) this.tails[k].step(h, { solid: .0022, damp: .975, stiff: .4, t: this.time }); if (this.r > .985) { this.release(); this.onundone?.(); } this.drawRibbon(); }
    } else if (this.free < 2.6) {
      busy = true; this.free += dt; this.loose = Math.min(1, this.free * 1.4);
      for (let i = 0; i < n; i++) {
        const t = this.free + i * h, f = t < .40 ? 1.7 : 0; for (const [k, dx, dz] of [['ax', 1, .10], ['bx', -1, .22], ['az', .12, 1], ['bz', -.1, -1]]) { const c = this.arms[k], N = c.p.length; if (f) for (let j = 6; j < N; j++) { const u = (j - 6) / (N - 6), a = .0000125 * 60 * h * 2; c.p[j].x += f * dx * a * u * 9; c.p[j].z += f * dz * a * u * 9; c.p[j].y += a * u * 11 + 7.5 * h * h * .9; } c.step(h, { solid: t < .1 ? 0 : .0016, damp: .978, stiff: .30, wind: 1.6, t, ground: .0014 }); }
        for (const [a, b] of this.joined) { const A = this.arms[a].p, B = this.tails[b].p, m = A[A.length - 1].clone().lerp(B[0], .5); A[A.length - 1].copy(m); B[0].copy(m); this.tails[b].step(h, { solid: .0022, damp: .978, stiff: .30, wind: 1.6, t, ground: .0014 }); const m2 = A[A.length - 1].lerp(B[0], .5); B[0].copy(m2); }
      }
      this.drawRibbon();
      const T0 = cl(this.free / .62), q = T0 * T0, tp = this.tagPose; tp.p.set(mix(-.062, -.088, T0), Math.max(.004, mix(H * .5, .004, q)), mix(D / 2 + .0032, D / 2 + .052, T0)); tp.rx = -Math.PI / 2 * ss(T0, .25, 1); tp.rz = mix(-.10, .22, T0); this.placeTag(); if (this.free > .62 && this.tagFall === 0) { this.tagFall = 1; this.ontap?.(); }
      if (this.free > 1.1 && this.phase === 'falling') { this.phase = 'paper'; this.onphase?.('paper'); } if (this.free >= 2.6) this.asleep = true;
    }
    if (this.wantP !== undefined && Math.abs(this.wantP - this.p) > .0004) { this.p += (this.wantP - this.p) * Math.min(1, dt * 10); this.applyPaper(); busy = true; }
    if (this.wantL !== undefined && Math.abs(this.wantL - this.l) > .0004) { this.l += (this.wantL - this.l) * Math.min(1, dt * 9); this.applyLid(); busy = true; }
    this.moving = busy ? 2 : Math.max(0, this.moving - 1); return busy;
  }
  applyPaper() {
    const p = this.p; this.paper.set(p); const o = p > .002; this.box.visible = o; this.core.visible = !o; this.u.closed.value = 1 - ss(p, 0, .12); this.stage.bare = p > .13; this.paper.inner.visible = o; this.paper.meshes.forEach((m, i) => { m.receiveShadow = o; m.castShadow = o && i === 0; });
    const k = 1 - .86 * ss(p, .2, .8); for (const n in this.strips) this.strips[n].mesh.scale.y = k; for (const n of ['ax', 'bx', 'az', 'bz']) this.strips[n].mesh.visible = p < .66; this.tag.visible = p < .62; this.string.visible = false;
  }
  applyLid() { const l = this.l; this.lid.rotation.x = -l * 112 * RAD; this.lid.position.y = H - .0015 - .032 + .002 * l; this.lid.position.z = -(D - .004) / 2 - .001 * l; }
}
