'use strict';
/* МОХНОЛАПЫ — мир: шум, текстуры, коллизии (SDF), геометрия острова */
const MH = window.MH = {};
(() => {
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  let seed = 20270101;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, per) => {
    const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const w = v => per ? ((v % per) + per) % per : v;
    return mix(mix(hash(w(xi), w(yi)), hash(w(xi + 1), w(yi)), fx), mix(hash(w(xi), w(yi + 1)), hash(w(xi + 1), w(yi + 1)), fx), fy);
  };
  const fbm = (x, y, per, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, per); x *= 2; y *= 2; if (per) per *= 2; a *= .5; } return s; };

  /* ---------- текстуры: 16 слоёв 128x128, нарисованы кодом ---------- */
  const TS = 128, L = { grass: 0, dirt: 1, rock: 2, bark: 3, leaf: 4, plank: 5, brick: 6, moss: 7, crystal: 8, fur: 9, bone: 10, rot: 11, white: 12, eye: 13, blades: 14, sand: 15, wallp: 16, carpet: 17, tile: 18, paint: 19, panel: 20, locker: 21, board: 22, pool: 23 }, LAYERS = 24;
  function makeTextures() {
    const d = new Uint8Array(TS * TS * 4 * LAYERS);
    const put = (l, fn) => { for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const c = fn(x / TS, y / TS, x, y), o = (l * TS * TS + y * TS + x) * 4; d[o] = clamp(c[0], 0, 255); d[o + 1] = clamp(c[1], 0, 255); d[o + 2] = clamp(c[2], 0, 255); d[o + 3] = c.length > 3 ? c[3] : 255; } };
    const sh = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mx = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
    const grain = (x, y) => .93 + .14 * hash(x, y + 999);
    put(L.grass, (u, v, x, y) => { const n = fbm(u * 6, v * 6, 6), b = noise(u * 64, v * 16, 64); return sh(mx([52, 82, 44], [120, 148, 70], n), (.65 + .6 * b) * grain(x, y)); });
    put(L.dirt, (u, v, x, y) => { const n = fbm(u * 8, v * 8, 8), p = noise(u * 20 + 7, v * 20, 20); return sh(mx([82, 60, 44], [138, 106, 76], n), (p > .78 ? 1.25 : .9) * grain(x, y)); });
    put(L.rock, (u, v, x, y) => { const n = fbm(u * 5, v * 5, 5, 5), c = Math.abs(fbm(u * 4 + 9, v * 4, 4) - .48); return sh(mx([88, 94, 108], [158, 160, 162], n), (c < .007 ? .68 : c < .016 ? .88 : 1) * (.85 + .3 * noise(u * 22, v * 22, 22)) * grain(x, y)); });
    put(L.bark, (u, v, x, y) => { const w = noise(u * 4, v * 3, 4) * .7, r = noise(u * 16 + w, v * 3, 16), c = Math.abs(r - .5); return sh(mx([66, 48, 40], [136, 104, 78], r), (c < .06 ? .5 : 1.05) * grain(x, y)); });
    put(L.leaf, (u, v, x, y) => {
      let best = -1, k = .35; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = Math.floor(u * 10) + i, cy = Math.floor(v * 10) + j, wx = (cx + 10) % 10, wy = (cy + 10) % 10; const ox = cx + .5 + (hash(wx, wy) - .5) * .8, oy = cy + .5 + (hash(wy + 40, wx) - .5) * .8, a = hash(wx + 9, wy + 3) * 6.28; const dx = u * 10 - ox, dy = v * 10 - oy, p = dx * Math.cos(a) + dy * Math.sin(a), q = -dx * Math.sin(a) + dy * Math.cos(a), e = (p / .8) ** 2 + (q / .38) ** 2, z = hash(wx + 77, wy); if (e < 1 && z > best) { best = z; k = (.62 + .5 * z) * (Math.abs(q) < .05 ? 1.3 : 1) * (e > .75 ? .75 : 1); } }
      return sh([88, 136, 84], k * grain(x, y));
    });
    put(L.plank, (u, v, x, y) => { const p = Math.floor(v * 4), f = v * 4 - p, g = fbm(u * 3 + p * 7, v * 40, 0, 3), off = (p % 2) * .5, e = Math.abs(((u + off) % 1) - .5); let k = f < .05 || f > .96 ? .35 : .8 + .45 * g; if (e < .012) k *= .4; if (Math.abs(e - .05) < .012 && Math.abs(f - .5) < .06) k = .3; return sh([150, 108, 68], k * (.9 + hash(p, 5) * .2) * grain(x, y)); });
    put(L.brick, (u, v, x, y) => { const r = Math.floor(v * 4), f = v * 4 - r, uu = u * 2 + (r % 2) * .5, c = Math.floor(uu), g = uu - c, ed = Math.min(f, 1 - f, (Math.min(g, 1 - g)) * 2); let col = mx([104, 108, 116], [156, 156, 150], fbm(u * 6, v * 6, 6)); col = sh(col, ed < .05 ? .4 : ed < .1 ? 1.15 : .9 + hash(c % 2, r) * .2); const m = fbm(u * 5 + 3, v * 5, 5); if (m > .56) col = mx(col, [74, 110, 66], clamp((m - .56) * 8, 0, .8)); return sh(col, grain(x, y)); });
    put(L.moss, (u, v, x, y) => { const n = fbm(u * 7, v * 7, 7), m = fbm(u * 4 + 5, v * 4, 4); return sh(mx(mx([92, 98, 108], [140, 144, 146], n), mx([48, 84, 52], [104, 140, 70], n), sstep(.4, .55, m)), grain(x, y)); });
    put(L.crystal, (u, v, x, y) => { const a = Math.abs((u * 3 + v * 2) % 1 - .5), b = Math.abs((u * 2 - v * 3 + 9) % 1 - .5); return sh([255, 216, 150], .55 + .5 * (a < .06 || b < .06 ? 1 : noise(u * 6, v * 6, 6) * .7)); });
    put(L.fur, (u, v, x, y) => { const s = noise(u * 48 + noise(u * 6, v * 6, 6) * 3, v * 9, 0), n = fbm(u * 5, v * 5, 5); return sh([210, 210, 210], .45 + .55 * s + .25 * n - .1); });
    put(L.bone, (u, v, x, y) => { const n = fbm(u * 6, v * 6, 6), c = Math.abs(fbm(u * 3 + 2, v * 3, 3) - .47); return sh([228, 220, 200], (c < .012 ? .5 : .78 + .35 * n) * grain(x, y)); });
    put(L.rot, (u, v, x, y) => { const r = noise(u * 12, v * 4, 12), n = fbm(u * 5, v * 5, 5); return sh(mx([92, 62, 66], [150, 120, 96], r), (Math.abs(r - .5) < .07 ? .4 : 1) * (.7 + .5 * n) * grain(x, y)); });
    put(L.white, (u, v, x, y) => sh([255, 255, 255], grain(x, y)));
    put(L.eye, (u, v, x, y) => { const c = Math.abs(fbm(u * 8, v * 8, 8) - .5); return c < .02 ? [190, 60, 70] : sh([236, 226, 214], grain(x, y)); });
    put(L.blades, (u, v, x, y) => { let k = 0; for (let i = 0; i < 11; i++) { const bx = (i + .5) / 11, h = .45 + .5 * hash(i, 31), t = 1 - v; if (t < h) { const c = bx + (hash(i, 8) - .5) * .25 * t * t, w = .035 * (1 - t / h) + .004; if (Math.abs(u - c) < w) k = .55 + .7 * t + hash(i, 3) * .2; } } return k ? [96 * k, 138 * k, 66 * k, 255] : [70, 100, 50, 0]; });
    put(L.sand, (u, v, x, y) => { const w = Math.sin((v * 8 + fbm(u * 4, v * 4, 4) * 2) * 6.283) * .06; return sh(mx([168, 150, 116], [208, 190, 150], fbm(u * 8, v * 8, 8)), (1 + w) * grain(x, y)); });
    put(L.wallp, (u, v, x, y) => { const s = (u * 8) % 1, m = Math.abs(((v * 8 + Math.floor(u * 8) * .5) % 1) - .5), a = Math.abs(s - .5), st = fbm(u * 4, v * 4, 4); return sh(mx([196, 176, 92], [222, 204, 122], st), (s < .06 ? .82 : 1) * (a < .12 && m < .2 - a ? .86 : 1) * grain(x, y)); });
    put(L.carpet, (u, v, x, y) => sh(mx([138, 122, 74], [170, 152, 98], fbm(u * 6, v * 6, 6)), (.8 + .35 * hash(x, y)) * (noise(u * 9 + 3, v * 9, 9) > .8 ? .82 : 1)));
    put(L.tile, (u, v, x, y) => { const i = Math.floor(u * 4), j = Math.floor(v * 4), e = Math.min(u * 4 - i, 1 - u * 4 + i, v * 4 - j, 1 - v * 4 + j); return sh((i + j) % 2 ? [206, 208, 200] : [122, 150, 158], (e < .025 ? .6 : .94 + .1 * hash(i, j)) * grain(x, y)); });
    put(L.paint, (u, v, x, y) => { const h = v % 1, n = fbm(u * 5, v * 5, 5); return sh(h > .5 && h < .53 ? [60, 92, 86] : h <= .5 ? [112, 164, 146] : [226, 222, 202], (.9 + .18 * n) * grain(x, y)); });
    put(L.panel, (u, v, x, y) => { const a = (u * 2) % 1, b = (v * 2) % 1, e = Math.min(a, 1 - a, b, 1 - b); return sh([214, 210, 190], (e < .03 ? .55 : hash(x >> 1, y >> 1) > .9 ? .78 : 1) * grain(x, y)); });
    put(L.locker, (u, v, x, y) => { const a = (u * 4) % 1, c = Math.floor(u * 4), e = Math.min(a, 1 - a); return sh([72, 112, 168], (e < .05 || v < .02 || v > .98 ? .4 : (v > .12 && v < .26 && (v * 40) % 1 < .4 && a > .25 && a < .75) ? .5 : a > .78 && a < .86 && v > .48 && v < .56 ? 1.9 : .9 + .15 * hash(c, 3)) * grain(x, y)); });
    put(L.board, (u, v, x, y) => { const e = Math.min(u, 1 - u, v, 1 - v), w = Math.abs(v - .3 - .04 * Math.sin(u * 40) * Math.sin(u * 13)) < .012 || Math.abs(v - .5 - .03 * Math.sin(u * 52)) < .012 && u < .7; return e < .03 ? [134, 96, 60] : w && u > .1 && u < .9 ? [206, 216, 206] : sh([42, 88, 68], .9 + .25 * fbm(u * 5, v * 5, 5)); });
    put(L.pool, (u, v, x, y) => { const i = Math.floor(u * 8), j = Math.floor(v * 8), e = Math.min(u * 8 - i, 1 - u * 8 + i, v * 8 - j, 1 - v * 8 + j); return sh(mx([92, 176, 190], [168, 222, 222], hash(i % 8, j % 8)), (e < .06 ? .55 : 1) * (.85 + .25 * fbm(u * 3, v * 3, 3)) * grain(x, y)); });
    return d;
  }

  /* ---------- рельеф ---------- */
  const SIZE = 120, N = 96, CELL = SIZE / N, H = new Float32Array((N + 1) * (N + 1));
  const CAMP = [0, 16], MOUNT = [-22, -18], TEMPLE = [24, -10];
  const rawH = (x, z) => {
    const r = Math.hypot(x, z); let h = 1.1 + (fbm(x * .045 + 50, z * .045 + 50, 0, 4) - .3) * 7;
    const m = Math.hypot(x - MOUNT[0], z - MOUNT[1]); h += 5 * sstep(17, 11, m) + 5 * sstep(8.5, 5, m);
    h = mix(h, 1.6, sstep(12, 7, Math.hypot(x - CAMP[0], z - CAMP[1]))); h = mix(h, 2.4, sstep(13, 9, Math.hypot(x - TEMPLE[0], z - TEMPLE[1])));
    h = Math.max(h, .7); return mix(h, -4, sstep(42, 55, r + (noise(x * .1 + 9, z * .1 + 9) - .5) * 8));
  };
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawH(i * CELL - SIZE / 2, j * CELL - SIZE / 2);
  let gnx = 0, gny = 1, gnz = 0;
  const ground = (x, z) => {
    const gx = clamp((x + SIZE / 2) / CELL, 0, N - .001), gz = clamp((z + SIZE / 2) / CELL, 0, N - .001), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, o = j * (N + 1) + i;
    const a = H[o], b = H[o + 1], c = H[o + N + 1], d = H[o + N + 2]; let h, dx, dz;
    if (fx + fz < 1) { dx = b - a; dz = c - a; h = a + dx * fx + dz * fz; } else { dx = d - c; dz = d - b; h = d - dx * (1 - fx) - dz * (1 - fz); }
    dx /= CELL; dz /= CELL; const l = 1 / Math.sqrt(1 + dx * dx + dz * dz); gnx = -dx * l; gny = l; gnz = -dz * l; return h;
  };

  /* ---------- коллизии: поле расстояний с сеткой ---------- */
  const q = { d: 9, x: 0, y: 1, z: 0, tag: 0, p: null }, dyn = [];
  class Field {
    constructor() { this.g = new Map(); this.n = 0; }
    key(i, j) { return i * 4096 + j; }
    add(p, x0, x1, z0, z1) { const C = 3, E = 1.2; p.id = ++this.n; for (let i = Math.floor((x0 - E) / C); i <= Math.floor((x1 + E) / C); i++) for (let j = Math.floor((z0 - E) / C); j <= Math.floor((z1 + E) / C); j++) { const k = this.key(i + 2000, j + 2000); let a = this.g.get(k); if (!a) this.g.set(k, a = []); a.push(p); } }
    box(c, h, yaw = 0, tag = 0) { const cs = Math.cos(yaw), sn = Math.sin(yaw), ex = Math.abs(cs) * h[0] + Math.abs(sn) * h[2], ez = Math.abs(sn) * h[0] + Math.abs(cs) * h[2]; this.add({ t: 0, c, h, cs, sn, tag }, c[0] - ex, c[0] + ex, c[2] - ez, c[2] + ez); }
    cap(a, b, r, tag = 0) { this.add({ t: 1, a, b, r, tag, ab: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l: 1 / Math.max(1e-6, (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) }, Math.min(a[0], b[0]) - r, Math.max(a[0], b[0]) + r, Math.min(a[2], b[2]) - r, Math.max(a[2], b[2]) + r); }
    near(x, y, z) {
      const a = this.g.get(this.key(Math.floor(x / 3) + 2000, Math.floor(z / 3) + 2000)); if (!a) return;
      this.list(a, x, y, z);
    }
    list(a, x, y, z) {
      for (let i = 0; i < a.length; i++) {
        const p = a[i]; if (p.off) continue; let d, nx, ny, nz;
        if (p.t) { const px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2], t = clamp((px * p.ab[0] + py * p.ab[1] + pz * p.ab[2]) * p.l, 0, 1); nx = px - p.ab[0] * t; ny = py - p.ab[1] * t; nz = pz - p.ab[2] * t; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1e-6; d = l - p.r; if (d >= q.d) continue; nx /= l; ny /= l; nz /= l; }
        else {
          const wx = x - p.c[0], ly = y - p.c[1], wz = z - p.c[2], lx = wx * p.cs - wz * p.sn, lz = wx * p.sn + wz * p.cs; const ax = Math.abs(lx) - p.h[0], ay = Math.abs(ly) - p.h[1], az = Math.abs(lz) - p.h[2]; let ux, uz;
          if (ax < 0 && ay < 0 && az < 0) { d = Math.max(ax, ay, az); if (d >= q.d) continue; ux = ny = uz = 0; if (d === ax) ux = Math.sign(lx) || 1; else if (d === ay) ny = Math.sign(ly) || 1; else uz = Math.sign(lz) || 1; }
          else { const mx = Math.max(ax, 0), my = Math.max(ay, 0), mz = Math.max(az, 0); d = Math.sqrt(mx * mx + my * my + mz * mz); if (d >= q.d) continue; const k = 1 / (d || 1); ux = mx * k * Math.sign(lx); ny = my * k * Math.sign(ly); uz = mz * k * Math.sign(lz); }
          nx = ux * p.cs + uz * p.sn; nz = -ux * p.sn + uz * p.cs;
        }
        q.d = d; q.x = nx; q.y = ny; q.z = nz; q.tag = p.tag; q.p = p;
      }
    }
  }
  const solid = new Field(), shade = new Field();
  const query = (x, y, z) => { const h = ground(x, z); q.d = Math.min((y - h) * gny, 1.1); q.x = gnx; q.y = gny; q.z = gnz; q.tag = 0; q.p = null; solid.near(x, y, z); if (dyn.length && x > 180) solid.list(dyn, x, y, z); return q; };
  const visible = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); let t = .3; while (t < l - .3) { query(a[0] + dx / l * t, a[1] + dy / l * t, a[2] + dz / l * t); if (q.d < .03) return false; t += Math.max(.12, q.d); } return true; };

  /* ---------- сборка геометрии ---------- */
  const F = 13; let out = [];
  const LAMPS = [], SPOTS = [], BOUNCE = 1, SLICK = 2;
  const V = (p, n, u, v, l, o = {}) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, l, o.l2 === undefined ? l : o.l2, o.w || 0, o.e || 0, o.ao === undefined ? 1 : o.ao);
  const quad = (a, b, c, d, n, uv, l, o) => { V(a, n, uv[0], uv[1], l, o); V(b, n, uv[2], uv[1], l, o); V(c, n, uv[2], uv[3], l, o); V(a, n, uv[0], uv[1], l, o); V(c, n, uv[2], uv[3], l, o); V(d, n, uv[0], uv[3], l, o); };
  function box(c, h, yaw, l, o = {}) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw), S = o.s || .5, W = (x, y, z) => [c[0] + x * cs + z * sn, c[1] + y, c[2] - x * sn + z * cs], R = (x, y, z) => [x * cs + z * sn, y, -x * sn + z * cs];
    const [a, b, e] = h, f = o.f === undefined ? rnd() * 4 : o.f;
    for (const s of [1, -1]) {
      quad(W(-a, b * s, -e), W(a, b * s, -e), W(a, b * s, e), W(-a, b * s, e), R(0, s, 0), [f, f, f + 2 * a * S, f + 2 * e * S], l, o);
      quad(W(-a, -b, e * s), W(a, -b, e * s), W(a, b, e * s), W(-a, b, e * s), R(0, 0, s), [f, f, f + 2 * a * S, f + 2 * b * S], l, o);
      quad(W(a * s, -b, -e), W(a * s, -b, e), W(a * s, b, e), W(a * s, b, -e), R(s, 0, 0), [f, f, f + 2 * e * S, f + 2 * b * S], l, o);
    }
    if (!o.ghost) solid.box(c, h, yaw);
  }
  function tube(a, b, r0, r1, l, seg = 9, o = {}) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d); d.forEach((v, i) => d[i] = v / len); const t = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
    let x = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]]; const xl = Math.hypot(...x); x = x.map(v => v / xl); const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]];
    const P = (c, r, k) => { const A = k / seg * 6.2832, n = [0, 1, 2].map(i => x[i] * Math.cos(A) + y[i] * Math.sin(A)); return [[c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n]; }, ur = Math.max(1, Math.round(r0 * 4));
    for (let k = 0; k < seg; k++) { const A = P(a, r0, k), B = P(a, r0, k + 1), C = P(b, r1, k + 1), D = P(b, r1, k), u0 = k / seg * ur, u1 = (k + 1) / seg * ur, v0 = o.v0 || 0, v1 = v0 + len * .4; V(A[0], A[1], u0, v0, l, o); V(B[0], B[1], u1, v0, l, o); V(C[0], C[1], u1, v1, l, o); V(A[0], A[1], u0, v0, l, o); V(C[0], C[1], u1, v1, l, o); V(D[0], D[1], u0, v1, l, o); if (o.cap) { V(D[0], d, .5 + D[1][0] * .4, .5 + D[1][2] * .4, l, o); V(C[0], d, .5 + C[1][0] * .4, .5 + C[1][2] * .4, l, o); V(b, d, .5, .5, l, o); } }
    if (!o.ghost) solid.cap(a, b, (r0 + r1) / 2);
  }
  const ico = (() => { const sub = f => f.flatMap(([a, b, c]) => { const m = (p, r) => { const v = p.map((x, i) => x + r[i]), l = Math.hypot(...v); return v.map(x => x / l); }, ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]; }); const o = []; for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) o.push([[x, 0, 0], [0, y, 0], [0, 0, z]]); const a = sub(o), b = sub(a); return [o, a, b]; })();
  function blob(c, r, l, disp, det, o = {}) {
    const k = rnd() * 50; for (const f of ico[det]) { const fc = [0, 1, 2].map(i => Math.abs(f[0][i] + f[1][i] + f[2][i])), ax = fc[1] >= fc[0] && fc[1] >= fc[2] ? 1 : fc[0] > fc[2] ? 0 : 2; for (const p of f) { const m = 1 + (noise(p[0] * 2.3 + k + 9, p[1] * 2.3 + p[2] * 1.9 + k + 9) - .5) * disp, n = p; V([c[0] + p[0] * r[0] * m, c[1] + p[1] * r[1] * m, c[2] + p[2] * r[2] * m], n, (ax === 0 ? p[2] : p[0]) * r[0] * .45 + k, (ax === 1 ? p[2] : p[1]) * r[0] * .45, l, Object.assign({}, o, o.leaf ? { ao: .45 + .55 * sstep(-.9, .8, p[1]) } : null)); } }
  }
  function rock(x, z, r, l) { const y = ground(x, z) + r * .25; blob([x, y, z], [r, r, r], l, .25, 2); solid.cap([x, y, z], [x, y + .001, z], r * .98); return y + r; }
  function platform(c, r, l = L.plank) { box(c, [r, .09, r], 0, l); for (const s of [1, -1]) { box([c[0] + s * (r - .15), c[1] - .2, c[2]], [.1, .12, r], 0, L.bark); } }
  function bridge(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = Math.ceil(Math.hypot(d[0], d[2]) / .62), yaw = Math.atan2(d[0], d[2]), sx = Math.cos(yaw), sz = -Math.sin(yaw); let prev = null;
    for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + d[0] * t, a[1] + d[1] * t - Math.sin(t * 3.1416) * .8, a[2] + d[2] * t]; box(p, [.75, .05, .26], yaw + (rnd() - .5) * .08, L.plank); if (prev) for (const s of [.78, -.78]) tube([prev[0] + sx * s, prev[1] + .75, prev[2] + sz * s], [p[0] + sx * s, p[1] + .75, p[2] + sz * s], .03, .03, L.bark, 5); if (i % 3 === 0) for (const s of [.78, -.78]) tube([p[0] + sx * s, p[1], p[2] + sz * s], [p[0] + sx * s, p[1] + .8, p[2] + sz * s], .03, .03, L.bark, 5); prev = p; }
  }
  function lantern(x, y, z, h = 1.7) { if (h) tube([x, y - .2, z], [x, y + h, z], .07, .05, L.bark, 6); const c = [x, y + h + .16, z]; box(c, [.12, .15, .12], .4, L.crystal, { e: 1.25, ghost: true }); box([x, y + h + .35, z], [.17, .03, .17], .4, L.bark, { ghost: true }); LAMPS.push([x, y + h + .1, z, 6]); }
  const TREES = [], PLAT = [];
  function tree(x, z, h, r, plat) {
    const y = ground(x, z), lean = [(rnd() - .5) * .8, (rnd() - .5) * .8], top = [x + lean[0], y + h, z + lean[1]], at = t => [x + lean[0] * t, y + h * t, z + lean[1] * t];
    tube([x, y - .5, z], at(.5), r * 1.15, r * .85, L.bark, 11); tube(at(.5), top, r * .85, r * .5, L.bark, 9);
    for (let i = 0; i < 5; i++) { const a = i * 1.257 + rnd() * .5; tube([x + Math.cos(a) * r * .5, y + .7, z + Math.sin(a) * r * .5], [x + Math.cos(a) * r * 2.4, ground(x + Math.cos(a) * r * 2.4, z + Math.sin(a) * r * 2.4) - .1, z + Math.sin(a) * r * 2.4], r * .32, r * .14, L.bark, 6); }
    const leaf = (c, s) => { blob(c, [s, s * .72, s], L.leaf, .7, 1, { leaf: 1 }); shade.cap(c, [c[0], c[1] + .01, c[2]], s * .85); };
    const nb = 4 + (rnd() * 3 | 0); for (let i = 0; i < nb; i++) { const t = .38 + .5 * i / nb, a = i * 2.4 + rnd(), p = at(t), L2 = 2 + rnd() * 1.8, e = [p[0] + Math.cos(a) * L2, p[1] + .5 + rnd() * .9, p[2] + Math.sin(a) * L2]; tube(p, e, r * .34, r * .2, L.bark, 7); if (t > .5) leaf([e[0], e[1] + .7, e[2]], 1.3 + rnd() * .7); }
    leaf([top[0], top[1] + .7, top[2]], 2.5 + rnd() * .8); leaf([top[0] + 1.3, top[1], top[2] - .9], 1.8); leaf([top[0] - 1.2, top[1] + .1, top[2] + 1], 1.9);
    TREES.push([x, z, r]); if (plat) { const c = [x + lean[0] * plat / h, y + plat, z + lean[1] * plat / h]; platform(c, 1.9); return c; }
  }
  function mushroom(x, z, s) { const y = ground(x, z); tube([x, y - .1, z], [x + .05, y + s * .8, z], s * .2, s * .14, L.bone, 8); const c = [x + .05, y + s * .8, z]; blob(c, [s * .75, s * .42, s * .75], L.crystal, .1, 2, { e: .5, l2: L.crystal }); solid.cap([c[0], c[1] - s * .2, c[2]], [c[0], c[1] - s * .19, c[2]], s * .6, BOUNCE); LAMPS.push([x, y + s * .7, z, 2.2, 1]); }

  function build() {
    /* земля */
    const P = (i, j) => [i * CELL - SIZE / 2, H[j * (N + 1) + i], j * CELL - SIZE / 2];
    const nAt = (i, j) => { const h = (a, b) => H[clamp(b, 0, N) * (N + 1) + clamp(a, 0, N)], x = h(i - 1, j) - h(i + 1, j), z = h(i, j - 1) - h(i, j + 1), y = 2 * CELL, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const T of [[[i, j], [i + 1, j], [i, j + 1]], [[i + 1, j + 1], [i, j + 1], [i + 1, j]]]) {
      const ps = T.map(t => P(...t)), ns = T.map(t => nAt(...t)), my = Math.min(...ns.map(n => n[1])), lo = Math.min(...ps.map(p => p[1])); if (Math.max(...ps.map(p => p[1])) < -2.5) continue;
      const l2 = my < .82 ? L.rock : lo < 1 ? L.sand : L.dirt, ax = my < .6 ? (Math.abs(ns[0][0]) > Math.abs(ns[0][2]) ? 1 : 2) : 0;
      ps.forEach((p, k) => { const w = l2 === L.rock ? sstep(.92, .74, ns[k][1]) : l2 === L.sand ? sstep(1.25, .7, p[1]) : sstep(.5, .62, fbm(p[0] * .16 + 30, p[2] * .16, 0, 3)) * .9 + sstep(8, 4, Math.hypot(p[0] - CAMP[0], p[2] - CAMP[1])) * .7; const uv = ax === 1 ? [p[2], p[1]] : ax === 2 ? [p[0], p[1]] : [p[0], p[2]]; V(p, ns[k], uv[0] * .4, uv[1] * .4, L.grass, { l2, w: clamp(w, 0, 1) }); });
    }
    /* лагерь */
    const cy = ground(...CAMP), C = (x, z) => [CAMP[0] + x, ground(CAMP[0] + x, CAMP[1] + z), CAMP[1] + z];
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; blob([CAMP[0] + Math.cos(a) * .6, cy + .05, CAMP[1] - 3 + Math.sin(a) * .6], [.17, .14, .17], L.rock, .3, 1); }
    for (let i = 0; i < 4; i++) { const a = i * .785; tube([Math.cos(a) * .4, cy + .05, 13 + Math.sin(a) * .4], [-Math.cos(a) * .1, cy + .45, 13 - Math.sin(a) * .1], .06, .05, L.bark, 6); } LAMPS.push([0, cy + .7, 13, 8]);
    for (const a of [.7, 2.4, 3.9]) { const x = Math.cos(a) * 2.2, z = 13 + Math.sin(a) * 2.2, tx = -Math.sin(a) * .8, tz = Math.cos(a) * .8; tube([x - tx, cy + .22, z - tz], [x + tx, cy + .22, z + tz], .24, .22, L.bark, 9, { cap: 1 }); }
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 4], [5, 4]]) { const p = C(x, z); lantern(p[0], p[1], p[2]); }
    /* учебная башня */
    { const b = C(-7.5, 1); for (const sx of [-1, 1]) for (const sz of [-1, 1]) tube([b[0] + sx * 1.3, b[1] - .3, b[2] + sz * 1.3], [b[0] + sx * 1.3, b[1] + 6.3, b[2] + sz * 1.3], .16, .13, L.bark, 7); for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; box([b[0] + s * .65, b[1] + 1.2 + i * 1.25, b[2]], [.72, .08, 1.4], 0, L.plank); } platform([b[0], b[1] + 6.2, b[2]], 1.7); SPOTS.push([b[0], b[1] + 7, b[2]]); lantern(b[0] + 1.4, b[1] + 6.3, b[2] + 1.4, .9); }
    /* деревня на деревьях */
    const pl = [[-12, 4], [-17, -4], [-8, -9], [3, -6], [12, 1], [13, 11]].map(([x, z], i) => tree(x, z, 10.5 + rnd() * 2, .62, 5 + (i % 3) * .7));
    for (let i = 0; i < 5; i++) { const a = pl[i], b = pl[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), u = [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; bridge([a[0] + u[0] * 2, a[1] + .05, a[2] + u[1] * 2], [b[0] - u[0] * 2, b[1] + .05, b[2] - u[1] * 2]); }
    PLAT.push(...pl); pl.forEach((p, i) => { if (i % 2 === 0) SPOTS.push([p[0] + 1.1, p[1] + .7, p[2] + 1.1]); lantern(p[0] - 1.6, p[1] + .05, p[2] + 1.6, .8); });
    /* храм */
    { const [x, z] = TEMPLE, y = ground(x, z); box([x, y + .15, z], [5.5, .3, 5.5], .3, L.brick); box([x, y + .55, z], [4.4, .25, 4.4], .3, L.brick); const R = (a, b) => [x + a * Math.cos(.3) + b * Math.sin(.3), z - a * Math.sin(.3) + b * Math.cos(.3)];
      const hs = [4, 4, 2.3, 4, 4, 3.1, 4, 4]; [[-3.4, -3.4], [0, -3.4], [3.4, -3.4], [3.4, 0], [3.4, 3.4], [0, 3.4], [-3.4, 3.4], [-3.4, 0]].forEach(([a, b], i) => { const p = R(a, b); box([p[0], y + .8 + hs[i] / 2, p[1]], [.42, hs[i] / 2, .42], .3, L.brick); box([p[0], y + .9, p[1]], [.58, .14, .58], .3, L.brick); if (hs[i] === 4) box([p[0], y + 4.9, p[1]], [.58, .12, .58], .3, L.brick); });
      for (const [a, b, w, d] of [[-1.7, -3.4, 2.3, .5], [3.4, 1.7, .5, 2.3], [-3.4, 1.7, .5, 2.3]]) { const p = R(a, b); box([p[0], y + 5.22, p[1]], [w, .22, d], .3, L.brick); }
      box([x, y + 1.3, z], [.9, .5, .9], .3, L.brick); SPOTS.push([x, y + 2.4, z]); const t = R(-1.7, -3.4); SPOTS.push([t[0], y + 6.1, t[1]]); for (const [a, b] of [[-2, -2], [2, 2]]) { const p = R(a, b); lantern(p[0], y + .8, p[1], .9); } }
    /* гора: уступы */
    { const [x, z] = MOUNT; for (let i = 0; i < 15; i++) { const a = .6 + i * .5, r = 13.5 - i * .62, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; box([px, ground(px, pz) + .15, pz], [.9, .4, .7], -a, L.brick); } const y = ground(x, z); SPOTS.push([x, y + 1, z]); lantern(x + 1.4, y, z + .6); for (const a of [0, 2.1, 4.2]) rock(x + Math.cos(a) * 3, z + Math.sin(a) * 3, .8, L.moss); }
    /* лес, камни, грибы, трава */
    const free = (x, z, d) => Math.hypot(x - CAMP[0], z - CAMP[1]) > 8 + d && Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) > 8 + d && Math.hypot(x - MOUNT[0], z - MOUNT[1]) > 15 && TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > 3.6 + d) && ground(x, z) > .9 && gny > .8;
    for (let i = 0, k = 0; i < 900 && k < 38; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 43, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!free(x, z, 0)) continue; const h = 6.5 + rnd() * 5; tree(x, z, h, .32 + rnd() * .3); k++; }
    for (let i = 0, k = 0; i < 300 && k < 26; i++) { const x = (rnd() - .5) * 84, z = (rnd() - .5) * 84; if (!free(x, z, -2)) continue; const t = rock(x, z, .6 + rnd() * 1.1, rnd() < .6 ? L.moss : L.rock); if (k % 8 === 0) SPOTS.push([x, t + .6, z]); k++; }
    for (let i = 0, k = 0; i < 300 && k < 20; i++) { const x = (rnd() - .5) * 80, z = (rnd() - .5) * 80; if (!free(x, z, -2.2)) continue; mushroom(x, z, .8 + rnd() * .9); k++; }
    for (let i = 0; i < 2600; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 46, x = Math.cos(a) * r, z = Math.sin(a) * r, y = ground(x, z); if (y < 1.2 || gny < .84 || Math.hypot(x - CAMP[0], z - CAMP[1]) < 4.5 || Math.hypot(x - TEMPLE[0], z - TEMPLE[1]) < 7.5) continue; const s = .25 + rnd() * .3, b = rnd() * 3.14; for (const e of [0, 1.57]) { const c = Math.cos(b + e) * s, d = Math.sin(b + e) * s; quad([x - c, y - .03, z - d], [x + c, y - .03, z + d], [x + c, y + s * 1.3, z + d], [x - c, y + s * 1.3, z - d], [0, 1, 0], [0, 1, 1, 0.02], L.blades, { ao: .85 }); } }
    const cut = {}, sec = (k, fn) => { const a = out.length / F; fn(); cut[k] = [a, out.length / F - a]; }; cut.island = [0, out.length / F]; sec('mine', buildMine); sec('lobby', buildLobby); sec('school', buildSchool); sec('back', buildBack); sec('castle', buildCastle); sec('water', buildWater); sec('hall', buildHall); sec('vote', buildVote); sec('bigmine', buildBigMine); sec('deep', buildDeep);
    const r = bake(); r.cut = cut; return r;
  }
  /* ---------- шахта: отдельное подземелье в стороне от острова ---------- */
  const MINE = { x: 82, y: 10, z: -18, c: 4, h: 3.5, start: [84, 11, -16], open: [], lake: [116, 10, 16], lr: 1.3 }, ORES = [];
  const MAP = ['..##.....', '#.##.###.', '#....#...', '###.##.##', '....#....', '.##...##.', '.#..#.#..', '.#.##...#', '...#..#..'];
  /* ход из пещеры в шахту: буква «П», построена и у пещеры, и у шахты; посередине игра незаметно меняет карту */
  const TUN = [21, 0, -71.3];
  function buildTunnel(mine) {
    const o = mine ? TUN : [0, 0, 0], B = (c, h, l = L.rock, e) => { const k = out.length; box(c, h, 0, l, { ...e, ghost: true, f: hash(c[0] * 9, c[2] * 9 + c[1]) * 4 }); for (let i = k; i < out.length; i += F) { out[i] += o[0]; out[i + 2] += o[2]; } if (!e) solid.box([c[0] + o[0], c[1], c[2] + o[2]], h); }, W = (x, z, hx, hz) => B([x, 11.25, z], [hx, 1.25, hz]);
    B([57.9, 9.85, 52], [2.1, .15, 5.3], L.dirt); B([57.78, 12.65, 52], [1.98, .15, 5.3]); W(55.95, 52, .15, 5.3); W(58.05, 52, .15, 3.1); W(57.9, 46.95, 1.8, .15); W(57.9, 57.05, 1.8, .15); W(58.95, 49.05, .75, .15); W(58.95, 54.95, .75, .15);
    for (const z of [49.8, 54.2]) { for (const s of [-1, 1]) B([57 + s * .8, 11.25, z], [.09, 1.25, .09], L.plank); B([57, 12.38, z], [.9, .11, .1], L.plank); }
    for (const z of [48, 56]) { B([57, 12.35, z], [.08, .12, .08], L.crystal, { e: 1.2, ghost: true }); LAMPS.push([57 + o[0], 12.1, z + o[2], 4, 0, 1]); }
    if (!mine) { W(59.9, 56, .1, .9); B([59.85, 13.25, 48], [.15, .75, 1.5]); W(59.85, 46.8, .15, .3); W(59.85, 49.2, .15, .3); return; }
    W(59.9, 48, .1, .9); B([60.5, 9.85, 56], [.5, .15, 1.05], L.dirt); B([60.2, 12.65, 56], [.5, .15, 1.05]); W(60.2, 54.95, .5, .15); W(60.2, 57.05, .5, .15); W(60.85, 54.2, .15, .9); W(60.85, 57.1, .15, .2); B([60.85, 13, 55.3], [.15, .5, 2]);
  }
  function buildMine() {
    buildTunnel(1);
    /* озеро в дальнем углу: берег из камней, воду рисует игра */
    for (let i = 0; i < 14; i++) { const a = i * .4488, r = .17 + .06 * hash(i, 5), p = [MINE.lake[0] + Math.cos(a) * 1.42, MINE.y + .06, MINE.lake[2] + Math.sin(a) * 1.42]; blob(p, [r, r, r], L.moss, .25, 1); solid.cap(p, [p[0], p[1] + .01, p[2]], r * .9); }
    machBox(MACH[1]);
    const { x: X, y: Y, z: Z, c: C, h: HT } = MINE, op = (i, j) => MAP[j] && MAP[j][i] === '.';
    const wob = p => { const k = (noise(p[0] * .9 + p[1] * .7 + 20, p[2] * .9 + p[1] * .5 + 20) - .5) * .5; return k; };
    const face = (o, u, v, n, l) => { const S = 5; for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) { const P = (i, j) => { const p = [0, 1, 2].map(k => o[k] + u[k] * i / S + v[k] * j / S), e = i * j * (S - i) * (S - j) ? 1 : 0, w = n[1] === 1 && Math.hypot(p[0] - MINE.lake[0], p[2] - MINE.lake[2]) < 2.4 ? -.05 * e : wob(p) * .9 * e; return p.map((q, k) => q + n[k] * w); }, U = (i, j) => [i / S * 2, j / S * 2]; const A = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b], [a + 1, b + 1], [a, b + 1]]; for (const [i, j] of A) { const t = U(i, j); V(P(i, j), n, t[0], t[1], l); } } };
    solid.box([X + 18, Y - .5, Z + 18], [19, .5, 19]); solid.box([X + 18, Y + HT + .5, Z + 18], [19, .5, 19]);
    for (const [cx, cz, hx, hz] of [[X - .5, -17.6, .5, 1.4], [X - .5, 2.3, .5, 16.7], [X + 36.5, Z + 18, .5, 19], [X + 18, Z - .5, 19, .5], [X + 18, Z + 36.5, 19, .5]]) solid.box([cx, Y + 2, cz], [hx, 2.5, hz]);
    for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) {
      const x = X + i * C, z = Z + j * C; if (!op(i, j)) { solid.box([x + 2, Y + HT / 2, z + 2], [2, HT / 2 + .2, 2]); continue; }
      MINE.open.push([x + 2, Y, z + 2]); face([x, Y, z], [C, 0, 0], [0, 0, C], [0, 1, 0], L.dirt); face([x, Y + HT, z], [C, 0, 0], [0, 0, C], [0, -1, 0], L.rock);
      const W = [[i - 1, j, [x, Y, z], [0, 0, C], [1, 0, 0]], [i + 1, j, [x + C, Y, z], [0, 0, C], [-1, 0, 0]], [i, j - 1, [x, Y, z], [C, 0, 0], [0, 0, 1]], [i, j + 1, [x, Y, z + C], [C, 0, 0], [0, 0, -1]]];
      for (const [a, b, o, u, n] of W) if (!op(a, b)) { if (a >= 0 || j) face(o, u, [0, HT, 0], n, L.rock); if (rnd() < .5) { const s = .2 + rnd() * .6, hgt = .6 + rnd() * 1.6; ORES.push({ p: [o[0] + u[0] * s + n[0] * .12, Y + hgt, o[2] + u[2] * s + n[2] * .12], n, rich: rnd() < .22, hp: 3, t: 0, r: rnd() * 6 }); } }
      if ((i + j) % 2 === 0) { const wx = op(i - 1, j) || op(i + 1, j); for (const s of [1.72, -1.72]) box([x + 2 + (wx ? 0 : s), Y + HT / 2, z + 2 + (wx ? s : 0)], [.13, HT / 2, .13], 0, L.plank); box([x + 2, Y + HT - .22, z + 2], wx ? [.15, .14, 1.9] : [1.9, .14, .15], 0, L.plank); if ((i * 3 + j) % 4 < 2) { const c = [x + 2, Y + HT - .62, z + 2]; box(c, [.1, .13, .1], .4, L.crystal, { e: 1.2, ghost: true }); LAMPS.push([c[0], c[1] - .1, c[2], 5]); } }
      const rail = op(i + 1, j) && i + j < 15; if (rail) for (let k = 0; k < 6; k++) box([x + 2 + k * .67, Y + .05, z + 2], [.09, .04, .62], 0, L.plank, { ghost: true }); if (rail) for (const s of [.42, -.42]) box([x + 4, Y + .13, z + 2 + s], [2, .04, .035], 0, L.rock, { ghost: true });
    }
    for (let k = ORES.length; k--;) { const p = ORES[k].p; if (p[0] < X + .3 && p[2] > -16.7 && p[2] < -13.9) ORES.splice(k, 1); }
    { const c = [X + 10, Y + .62, Z + 10]; box(c, [.7, .36, .5], 0, L.plank); box([c[0], c[1] + .34, c[2]], [.55, .12, .38], 0, L.crystal, { e: .35 }); for (const a of [-.45, .45]) for (const b of [-.42, .42]) tube([c[0] + a, Y + .22, c[2] + b - .04], [c[0] + a, Y + .22, c[2] + b + .04], .17, .17, L.rock, 10, { cap: 1 }); }
  }
  /* ---------- лобби «Дупло»: комната внутри огромного дерева ---------- */
  const LOBBY = { x: 100, y: 10, z: 48, portals: [['hunt', .9], ['rand', .3], ['water', -.3], ['walk', -.9]].map(([k, a]) => [k, Math.PI + a]) };
  const MACH = [{ p: [LOBBY.x + Math.sin(1.28) * 4.9, 10, LOBBY.z + Math.cos(1.28) * 4.9], a: 1.28 + Math.PI, m: 'lobby' }, { p: [82.75, 10, -17.25], a: .785, m: 'mine' }];
  const machBox = m => { box([m.p[0], m.p[1] + .45, m.p[2]], [.44, .45, .36], m.a, L.brick); { const c = Math.cos(m.a), s = Math.sin(m.a); box([m.p[0] + .62 * c + .24 * s, m.p[1] + .21, m.p[2] - .62 * s + .24 * c], [.17, .21, .14], m.a, L.brick); } LAMPS.push([m.p[0] + Math.sin(m.a) * .8, m.p[1] + .8, m.p[2] + Math.cos(m.a) * .8, 2.4, 1]); };
  function buildLobby() {
    machBox(MACH[0]);
    const { x: X, y: Y, z: Z } = LOBBY, R = 6, HT = 4.8, at = (a, r, y) => [X + Math.sin(a) * r, Y + y, Z + Math.cos(a) * r];
    solid.box([X, Y - .5, Z], [8, .5, 8]); solid.box([X, Y + HT + .5, Z], [8, .5, 8]);
    for (let i = 0; i < 12; i++) if (i !== 9) solid.box(at(i * .5236, R + .5, HT / 2), [1.9, HT / 2 + .3, .5], i * .5236); solid.box([X - R - .5, Y + 3.95, Z], [.5, 1.05, 1.9]); buildCave(); /* на западе проём в пещеру */
    for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832, r = .47 + .06 * hash(i, 4); for (let k = Math.abs(a - 4.712) < .26 ? 3 : 0; k < 5; k++) tube(at(a, R + .22, k * HT / 5 - .02), at(a, R + .22, (k + 1) * HT / 5 + .02), r, r, L.bark, 8, { ghost: true, v0: i * .37 + k * HT / 5 * .4 }); }
    for (let j = -7; j < 7; j++) for (let i = -7; i < 7; i++) { if (Math.hypot(i + .5, j + .5) > 7.2) continue; const x = X + i, z = Z + j, q4 = y => [[x, y, z], [x + 1, y, z], [x + 1, y, z + 1], [x, y, z + 1]]; quad(...q4(Y), [0, 1, 0], [x * .5, z * .5, x * .5 + .5, z * .5 + .5], L.plank); quad(...q4(Y + HT), [0, -1, 0], [x * .4, z * .4, x * .4 + .4, z * .4 + .4], L.bark); }
    for (let i = 0; i < 6; i++) { const a = i * .5236; tube(at(a, 6, HT - .2), at(a + Math.PI, 6, HT - .2), .15, .15, L.plank, 7); }
    box([X, Y + .12, Z], [.8, .12, .8], .4, L.plank); blob([X, Y + .3, Z], [.35, .16, .35], L.moss, .2, 2); { const c = [X, Y + HT - 1.1, Z]; tube([X, Y + HT - .3, Z], [X, Y + HT - .85, Z], .03, .03, L.bark, 5, { ghost: true }); box(c, [.28, .26, .28], .4, L.crystal, { e: 1.1, ghost: true }); LAMPS.push([c[0], c[1] - .3, c[2], 8]); }
    for (const [, a] of LOBBY.portals) { const s = .95 / 5.2; for (const d of [-s, s]) tube(at(a + d, 5.25, 0), at(a + d, 5.25, 2.5), .14, .12, L.brick, 8); tube(at(a - s * 1.2, 5.25, 2.5), at(a + s * 1.2, 5.25, 2.5), .14, .14, L.brick, 8); LAMPS.push([...at(a, 4.7, 1.3), 2.6, 1]); }
    for (let i = 0; i < 6; i++) { const a = -1.15 + i * .42; box(at(a, 5.25, .75 + i * .55), [.75, .07, .5], a, L.plank); if (i % 2) { const p = at(a, 5.5, .75 + i * .55 + .2); box(p, [.09, .13, .09], a, L.crystal, { e: 1.2, ghost: true }); LAMPS.push([p[0] - Math.sin(a) * .4, p[1] + .1, p[2] - Math.cos(a) * .4, 4]); } }
    { const p = at(.1, 4.4, 0); tube([p[0], Y, p[2]], [p[0], Y + .6, p[2]], .2, .14, L.bone, 8); blob([p[0], Y + .6, p[2]], [.7, .34, .7], L.crystal, .1, 2, { e: .5 }); solid.cap([p[0], Y + .4, p[2]], [p[0], Y + .41, p[2]], .52, BOUNCE); LAMPS.push([p[0], Y + .5, p[2], 2.2, 1]); }
  }
  /* ---------- пещера за лобби: через монстров к шахте ---------- */
  const CAVE = { x: 60, z: 37.5, c: 3, h: 4, open: [], door: 92, wall: 64.7, mine: [63.6, 10, 48], hole: (i, j, a) => i === 0 && j === 3 && a === -1 };
  function buildCave() {
    buildTunnel(0);
    const at = hall(CAVE, ['###########', '##...##..##', '#..#.....##', ',.....#.....', '#..#.....##', '##...##..##', '###########'], L.dirt, L.rock, L.rock, [.4, 1.3]), Y = 10, [mx, , mz] = CAVE.mine;
    for (const s of [-1, 1]) box([mx - .2, Y + 1.3, mz + s * 1.15], [.16, 1.3, .16], 0, L.plank); box([mx - .2, Y + 2.72, mz], [.2, .16, 1.45], 0, L.plank); LAMPS.push([mx + .7, Y + 2.2, mz, 6]);
    for (let k = 0; k < 16; k++) box([mx + .5 + k * .67, Y + .05, mz], [.09, .04, .62], 0, L.plank, { ghost: true }); for (const s of [.42, -.42]) box([mx + 5.5, Y + .13, mz + s], [5.3, .04, .035], 0, L.rock, { ghost: true });
    for (const [i, j] of [[9.6, 3], [7.5, 2], [7.5, 4], [4, 3], [3, 1], [3, 5], [1, 2], [1, 4]]) { const p = at(i, j, CAVE.h - .3); box(p, [.13, .16, .13], .4, L.crystal, { e: 1.2, ghost: true }); LAMPS.push([p[0], p[1] - .2, p[2], 5, j % 2 ? 0 : 1]); }
    for (const [i, j, r] of [[2.3, 1.2, .35], [8.3, 4.8, .4], [1.3, 4.2, .3]]) { const p = at(i, j, r * .5); blob(p, [r, r, r], L.rock, .25, 2); solid.cap(p, [p[0], p[1] + .01, p[2]], r * .95); }
  }
  /* ---------- под озером: шахта-бублик. Квадрат 40×40 м повторён 3×3, игра незаметно возвращает игрока в средний ---------- */
  const DEEP = { x: 320, z: -60, y: 10, c: 4, n: 10, h: 6, per: 40, ores: [], open: [], map: [] };
  {
    const n = DEEP.n, M = Array.from({ length: n }, () => Array(n).fill(0)), seen = new Set(), W = v => (v + n) % n; let k = 0; const R = () => hash(++k, 77), D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const go = (i, j) => { seen.add(i + ',' + j); M[j][i] = 1; for (const [a, b] of D.map(d => [R(), d]).sort((p, q) => p[0] - q[0]).map(p => p[1])) { const x = W(i + 2 * a), z = W(j + 2 * b); if (!seen.has(x + ',' + z)) { M[W(j + b)][W(i + a)] = 1; go(x, z); } } }; go(2, 2);
    /* лишние проходы, но без прямой видимости сквозь весь квадрат */
    const full = () => M.some(r => r.every(c => c)) || M[0].some((_, i) => M.every(r => r[i])); for (let t = 0; t < 14; t++) { const i = R() * n | 0, j = R() * n | 0; if (M[j][i] || i % 2 === j % 2) continue; M[j][i] = 1; if (full()) M[j][i] = 0; }
    /* глухой ряд перегородил бы бублик: открываем в нём проходы */
    for (let a = 1; a < n; a += 2) for (const col of [0, 1]) { const at = (b, c) => col ? M[b][W(c)] : M[W(c)][b], set = (b, v) => { if (col) M[b][a] = v; else M[a][b] = v; }; if (Array.from({ length: n }, (_, b) => at(b, a)).some(c => c)) continue; for (let b = 0, k = 0; b < n && k < 2; b += 2) if (at(b, a - 1) && at(b, a + 1)) { set(b, 1); if (full()) set(b, 0); else k++; } }
    DEEP.map = M;
  }
  function buildDeep() {
    const { x: X, y: Y, z: Z, c: C, n: N, h: HT, map: M } = DEEP, T = N * 3, op = (i, j) => M[(j + N) % N][(i + N) % N], S = 3, H2 = T * C / 2;
    solid.box([X + H2, Y - .5, Z + H2], [H2, .5, H2]); solid.box([X + H2, Y + HT + .5, Z + H2], [H2, .5, H2]);
    const face = (o, u, v, n, l, s) => { const P = (i, j) => { const e = i * j * (S - i) * (S - j) ? (hash(s * 31 + i * 7 + j, 5) - .5) * .5 : 0; return [0, 1, 2].map(k => o[k] + u[k] * i / S + v[k] * j / S + n[k] * e); }; for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) for (const [i, j] of [[a, b], [a + 1, b], [a + 1, b + 1], [a, b], [a + 1, b + 1], [a, b + 1]]) V(P(i, j), n, i / S * 2, j / S * 2, l); };
    for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
      const x = X + i * C, z = Z + j * C, bi = i % N, bj = j % N, id = bj * N + bi, mid = i >= N && i < 2 * N && j >= N && j < 2 * N; if (!op(i, j)) { solid.box([x + 2, Y + HT / 2, z + 2], [2, HT / 2 + .2, 2]); continue; }
      if (mid) DEEP.open.push([x + 2, Y, z + 2]); face([x, Y, z], [C, 0, 0], [0, 0, C], [0, 1, 0], L.sand, id * 6); face([x, Y + HT, z], [C, 0, 0], [0, 0, C], [0, -1, 0], L.moss, id * 6 + 1);
      [[i - 1, j, [x, Y, z], [0, 0, C], [1, 0, 0]], [i + 1, j, [x + C, Y, z], [0, 0, C], [-1, 0, 0]], [i, j - 1, [x, Y, z], [C, 0, 0], [0, 0, 1]], [i, j + 1, [x, Y, z + C], [C, 0, 0], [0, 0, -1]]].forEach(([a, b, o, u, n], k) => {
        if (op(a, b)) return; face(o, u, [0, HT, 0], n, L.rock, id * 6 + 2 + k); if (mid) for (let e = 0; e < 2; e++) if (hash(id * 9 + k * 2 + e, 11) < .55) { const s = .15 + hash(id * 9 + k, 13 + e) * .7, y = .6 + e * 2.3 + hash(id * 9 + k, 17 + e) * 1.9; DEEP.ores.push({ b: [o[0] + u[0] * s + n[0] * .12, Y + y, o[2] + u[2] * s + n[2] * .12], p: [0, -99, 0], n, rich: true, g: 'gem', key: '', on: false, hp: 0, t: 0, r: hash(id, k + 20) * 6, i: DEEP.ores.length }); } });
      /* водоросли и светящиеся кристаллы */
      for (let k = 0; k < 4; k++) if (hash(id * 5 + k, 31) < .6) { const px = x + .5 + hash(id * 5 + k, 32) * 3, pz = z + .5 + hash(id * 5 + k, 33) * 3, s = .35, t = .8 + hash(id * 5 + k, 34) * 2.2; for (const e of [0, 1.57]) { const c = Math.cos(k + e) * s, d = Math.sin(k + e) * s; quad([px - c, Y - .05, pz - d], [px + c, Y - .05, pz + d], [px + c, Y + t, pz + d], [px - c, Y + t, pz - d], [0, 1, 0], [0, 1, 1, .02], L.blades, { ao: .9 }); } }
      if (hash(id, 41) < .4) { const c = [x + 2, hash(id, 42) < .5 ? Y + .25 : Y + HT - .3, z + 2]; box(c, [.16, .24, .16], .5, L.crystal, { e: 1.2, ghost: true }); LAMPS.push([c[0], c[1] + (c[1] > Y + 2 ? -.3 : .3), c[2], 6, bi % 2]); }
    }
  }
  /* ---------- карты-помещения: сетка клеток ---------- */
  const MAPS = {
    island: { name: 'Остров' }, mine: { name: 'Шахта', open: MINE.open, start: MINE.start, amb: [0, 0, 0] }, deep: { name: 'Глубина', open: DEEP.open, start: [370, 12.5, -10], amb: [.07, .21, .27] }, lobby: { name: 'Лобби', open: CAVE.open, amb: [.03, .025, .02] },
    school: { name: 'Школа', x: 140, z: -24, c: 3, h: 3.6, open: [], start: [160, 11, -6], amb: [.34, .36, .38] },
    back: { name: 'Бэкрумс', x: 140, z: 30, c: 3, h: 3, open: [], start: [162, 11, 52], amb: [.30, .27, .15] },
    castle: { name: 'Замок', x: 200, z: -40, c: 3, h: 9, open: [], start: [224, 11, -8], amb: [.07, .08, .15] },
    water: { name: 'Вода', x: 200, z: 20, w: 56, l: 460, h: 8, lvl: 10.4, top: 10.75, start: [228, 11.4, 22], amb: [.16, .30, .34] }
  };
  /* комната голосования и большая шахта — только для «Кто монстр?» */
  MAPS.vote = { name: 'Комната голосования', x: 240, z: -158, c: 3, h: 5.4, open: [], start: [249, 11, -127.5], amb: [.30, .25, .36] };
  MAPS.vote.scr = [0, 1, 2, 3].map(i => ({ g: 0, i, p: [243.06, 11.42, -126.2 - (i - 1.5) * -3.55 - 3.3], a: Math.PI / 2 })).concat([0, 1, 2].map(i => ({ g: 1, i, p: [254.94, 11.42, -129.5 + (i - 1) * 4.4], a: -Math.PI / 2 })));
  /* соседняя комната: монстры на подиумах */
  MAPS.vote.stands = [[244.4, -143.4, 1], [244.4, -147.4, 1], [244.4, -151.4, 1], [247, -153.5, 0], [251, -153.5, 0], [253.6, -151.4, -1], [253.6, -147.4, -1], [253.6, -143.4, -1]].map(([x, z, k]) => ({ p: [x, 10.2, z], a: k * Math.PI / 2 }));
  MAPS.bigmine = { name: 'Большая шахта', x: 140, z: -170, c: 4, h: 4, wob: 3, open: [], start: [182, 11, -136], amb: [.05, .045, .05] };
  /* зал: за чертой z = line опасно, перед ней — сцены с монстрами */
  MAPS.hall = { name: 'Зал', x: 260, z: -20, c: 3, h: 9, open: [], high: [], line: -2, start: [278, 11, -6], scenes: [-3.5, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.5].map(i => [278 + i * 3.72, 10.3, -15.1]), amb: [.30, .31, .36] };
  function hall(M, map, fl, ce, wa, vs) {
    const Y = 10, { x: X, z: Z, c: C, h: HT } = M, w = map[0].length, n = map.length, op = (i, j) => map[j] && map[j][i] && map[j][i] !== '#', S = M.wob || 2;
    const face = (o, u, v, nn, l, k, kv) => { const nv = HT > 5 && kv ? 4 : S; for (let a = 0; a < S; a++) for (let b = 0; b < nv; b++) { const P = (i, j) => [0, 1, 2].map(q => o[q] + u[q] * i / S + v[q] * j / nv + (M.wob && i * j * (S - i) * (nv - j) ? nn[q] * (noise((o[0] + u[0] * i / S + v[0] * j / nv) * .9 + (o[1] + v[1] * j / nv) * .7 + 20, (o[2] + u[2] * i / S + v[2] * j / nv) * .9 + (o[1] + v[1] * j / nv) * .5 + 20) - .5) * .7 : 0)), U = i => (o[0] + o[2]) * k + C * k * i / S; if (kv) quad(P(a, b), P(a + 1, b), P(a + 1, b + 1), P(a, b + 1), nn, [U(a), kv * b / nv, U(a + 1), kv * (b + 1) / nv], l); else { const p = P(a, b), r = P(a + 1, b + 1); quad(p, P(a + 1, b), r, P(a, b + 1), nn, [p[0] * k, p[2] * k, r[0] * k, r[2] * k], l); } } };
    solid.box([X + w * C / 2, Y - .5, Z + n * C / 2], [w * C / 2, .5, n * C / 2]); solid.box([X + w * C / 2, Y + HT + .5, Z + n * C / 2], [w * C / 2, .5, n * C / 2]);
    for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) {
      const x = X + i * C, z = Z + j * C; if (!op(i, j)) { if ([-1, 0, 1].some(a => [-1, 0, 1].some(b => op(i + a, j + b)))) solid.box([x + C / 2, Y + HT / 2, z + C / 2], [C / 2, HT / 2 + .2, C / 2]); continue; }
      if (map[j][i] === '.') M.open.push([x + C / 2, Y, z + C / 2]); face([x, Y, z], [C, 0, 0], [0, 0, C], [0, 1, 0], fl, .4); face([x, Y + HT, z], [C, 0, 0], [0, 0, C], [0, -1, 0], ce, .4);
      for (const [a, b, o, u, nn] of [[i - 1, j, [x, Y, z], [0, 0, C], [1, 0, 0]], [i + 1, j, [x + C, Y, z], [0, 0, C], [-1, 0, 0]], [i, j - 1, [x, Y, z], [C, 0, 0], [0, 0, 1]], [i, j + 1, [x, Y, z + C], [C, 0, 0], [0, 0, -1]]]) if (!op(a, b) && !(M.hole && M.hole(i, j, a))) face(o, u, [0, HT, 0], nn, wa, vs[0], vs[1]);
    }
    return (i, j, y = 0) => [X + (i + .5) * C, Y + y, Z + (j + .5) * C];
  }
  const tubeLight = (p, a, r, e = 1.1) => { box(p, a ? [.14, .04, .75] : [.75, .04, .14], 0, L.white, { e, ghost: true }); LAMPS.push([p[0], p[1] - .2, p[2], r]); };
  function buildSchool() {
    const M = MAPS.school, at = hall(M, ['#############', '#...#...#...#', '#...#...#...#', '#...#...#...#', '##.###.###.##', '#...........#', '#...........#', '##.###.###.##', '#...#.......#', '#...#.......#', '#...#.......#', '#...#.......#', '#############'], L.tile, L.panel, L.paint, [.4, 1]), T = M.h - .06;
    for (const [i, j] of [[2, 2], [6, 2], [10, 2], [2, 9], [2, 5], [6, 5], [10, 5], [6, 9], [10, 9]]) tubeLight(at(i, j, T), j === 2 || j === 9, 5);
    const desk = p => { box([p[0], p[1] + .55, p[2]], [.55, .03, .32], 0, L.plank); for (const a of [-.48, .48]) for (const b of [-.26, .26]) box([p[0] + a, p[1] + .27, p[2] + b], [.025, .27, .025], 0, L.rock); box([p[0], p[1] + .32, p[2] + .62], [.24, .03, .22], 0, L.plank); box([p[0], p[1] + .58, p[2] + .83], [.24, .2, .025], 0, L.plank); for (const a of [-.2, .2]) box([p[0] + a, p[1] + .16, p[2] + .62], [.02, .16, .18], 0, L.rock); };
    for (const [ci, cj] of [[2, 2], [6, 2], [10, 2]]) { const c = at(ci, cj); for (const a of [-2.6, 0, 2.6]) for (const b of [-.6, 1.5]) desk([c[0] + a, c[1], c[2] + b]); box([c[0], 11.75, c[2] - 4.44], [2.2, .7, .05], 0, L.board, { s: .227 }); box([c[0] + 1.6, 10.45, c[2] - 3.1], [.8, .45, .4], 0, L.plank); }
    for (const i of [1, 3, 4, 5, 7, 8, 9, 11]) { const c = at(i, 5); if (i !== 2 && i !== 6 && i !== 10) box([c[0], 11.0, c[2] - 1.28], [1.2, 1, .22], 0, L.locker, { s: .416 }); }
    { const c = at(2, 9.5); for (const a of [-3, -1, 1, 3]) for (const y of [0, 1, 2]) { box([c[0] + a, 10.5 + y * .85, c[2] + .6], [.3, .03, 2.6], 0, L.plank); } for (const a of [-3, -1, 1, 3]) for (const b of [-2, .6, 3.2]) box([c[0] + a, 11.15, c[2] + b], [.3, 1.15, .04], 0, L.plank); }
    { const c = at(8, 9.5); for (let i = 0; i < 7; i++) tube([c[0] + 9.3, 10.4 + i * .45, c[2] - 3], [c[0] + 9.3, 10.4 + i * .45, c[2] + 3], .05, .05, L.plank, 6); for (const a of [-4, 0, 4]) tube([c[0] + a, 10.5, c[2] + 1], [c[0] + a, 13.5, c[2] + 1], .07, .07, L.bark, 7); box([c[0] - 2, 10.25, c[2] - 3.5], [1.2, .25, .7], 0, L.carpet); box([c[0] + 2, 10.5, c[2] - 3.5], [.8, .5, .6], 0, L.plank); box([c[0] + 4.2, 10.8, c[2] - 3.5], [.8, .8, .6], 0, L.plank); }
  }
  function buildBack() {
    const M = MAPS.back, n = 15, g = [...Array(n)].map((_, j) => [...Array(n)].map((_, i) => !i || !j || i === n - 1 || j === n - 1 ? '#' : '.'));
    for (let k = 0; k < 34; k++) { let i = 1 + (rnd() * (n - 2) | 0), j = 1 + (rnd() * (n - 2) | 0), a = rnd() < .5, l = 1 + (rnd() * 3 | 0); while (l--) { if (i > 0 && j > 0 && i < n - 1 && j < n - 1 && Math.abs(i - 7) + Math.abs(j - 7) > 1) g[j][i] = '#'; if (a) i++; else j++; } }
    const seen = new Set(['7_7']), st = [[7, 7]]; while (st.length) { const [i, j] = st.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (i + a) + '_' + (j + b); if (g[j + b][i + a] === '.' && !seen.has(k)) { seen.add(k); st.push([i + a, j + b]); } } }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (g[j][i] === '.' && !seen.has(i + '_' + j)) g[j][i] = '#';
    const at = hall(M, g.map(r => r.join('')), L.carpet, L.panel, L.wallp, [.4, 1.2]); M.start = at(7, 7, 1);
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (g[j][i] === '.') { const p = at(i, j, M.h - .03); if ((i + j) % 2 === 0) { box(p, [.6, .03, .6], 0, L.white, { e: hash(i, j) > .15 ? .95 : .1, ghost: true }); if (hash(i, j) > .15) LAMPS.push([p[0], p[1] - .3, p[2], 3.4]); } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[j + b][i + a] === '#') box([p[0] + a * 1.47, 10.08, p[2] + b * 1.47], a ? [.03, .08, 1.5] : [1.5, .08, .03], 0, L.bone, { ghost: true }); if (hash(i + 9, j) > .88) box([p[0] + .8, 10.35, p[2] + .7], [.4, .35, .4], hash(i, j) * 3, L.plank); }
  }
  function buildCastle() {
    const M = MAPS.castle, at = hall(M, ['################', '#..#........#..#', '#..............#', '#..#........#..#', '##.##......##.##', '#..............#', '#..#........#..#', '#..#........#..#', '#..............#', '##.##......##.##', '#..#........#..#', '#..............#', '#..#........#..#', '################'], L.brick, L.plank, L.brick, [.4, 4]);
    for (const i of [5, 10]) for (const j of [2, 5, 8, 11]) { const p = at(i, j); tube(p, [p[0], 19, p[2]], .45, .4, L.brick, 10); box([p[0], 10.2, p[2]], [.62, .2, .62], 0, L.brick); box([p[0], 18.7, p[2]], [.62, .2, .62], 0, L.brick); const s = i === 5 ? 1 : -1; box([p[0] + s * .55, 12.4, p[2]], [.09, .14, .09], .4, L.crystal, { e: 1.3, ghost: true }); LAMPS.push([p[0] + s * .8, 12.5, p[2], 5]); }
    for (const s of [0, 1]) { const i = s ? 11.4 : 3.6, d = s ? -1 : 1, a = at(i, 1), b = at(i, 12), x = a[0]; box([x, 14.2, (a[2] + b[2]) / 2], [1.1, .14, 18], 0, L.plank); for (let k = 0; k < 13; k++) box([x + d * 1.05, 14.75, a[2] + k * 2.75], [.06, .45, .06], 0, L.bark); tube([x + d * 1.05, 15.2, a[2] - 1], [x + d * 1.05, 15.2, b[2] + 1], .07, .07, L.bark, 6); for (let k = 0; k < 9; k++) { const p = at(s ? 9.4 : 5.6, 12.1 - k * .36); box([p[0] - d * k * .12, 10.3 + k * .5, p[2]], [.6, .12, .5], 0, L.brick); } }
    for (const j of [3.5, 9.5]) { const p = at(7.5, j, 6.6); tube([p[0], 19, p[2]], [p[0], p[1] + .2, p[2]], .05, .05, L.bark, 5); for (let k = 0; k < 10; k++) { const a = k * .628, e = a + .628, P = q => [p[0] + Math.cos(q) * 1.3, p[1], p[2] + Math.sin(q) * 1.3]; tube(P(a), P(e), .07, .07, L.bark, 6); const c = P(a); box([c[0], c[1] + .17, c[2]], [.05, .1, .05], 0, L.crystal, { e: 1.4, ghost: true }); } for (const a of [0, 1.57]) tube([p[0] - Math.cos(a) * 1.3, p[1], p[2] - Math.sin(a) * 1.3], [p[0] + Math.cos(a) * 1.3, p[1], p[2] + Math.sin(a) * 1.3], .05, .05, L.bark, 5); LAMPS.push([p[0], p[1] - .2, p[2], 9]); }
    { const p = at(7.5, 1); box([p[0], 10.25, p[2]], [2.2, .25, 1.3], 0, L.brick); box([p[0], 10.85, p[2] - .3], [.6, .35, .5], 0, L.plank); box([p[0], 11.9, p[2] - .85], [.6, 1.1, .1], 0, L.plank); for (const s of [-1, 1]) { box([p[0] + s * .68, 11.25, p[2] - .3], [.1, .35, .5], 0, L.plank); blob([p[0] + s * .6, 13.1, p[2] - .85], [.14, .14, .14], L.crystal, 0, 1, { e: .8 }); } }
    for (const [i, j] of [[1.5, 1], [13.5, 1], [1.5, 12], [13.5, 12], [1, 6.5], [14, 6.5]]) { const p = at(i, j); for (const [a, b, y] of [[0, 0, 0], [.8, .2, 0], [.35, .1, .7]]) box([p[0] + a, 10.35 + y, p[2] + b], [.34, .34, .34], a * 2, L.plank); LAMPS.push([p[0], 12, p[2] + 1, 4]); box([p[0], 12.2, p[2] + 1], [.08, .12, .08], .4, L.crystal, { e: 1.2, ghost: true }); tube([p[0], 19, p[2] + 1], [p[0], 12.3, p[2] + 1], .02, .02, L.bark, 4, { ghost: true }); }
  }
  function buildVote() {
    const M = MAPS.vote, at = hall(M, ['######', '#....#', '#....#', '#....#', '#....#', '#....#', '##..##', '#....#', '#....#', '#....#', '#....#', '#....#', '######'], L.plank, L.bark, L.brick, [.4, 2]), [X, Y, Z] = [249, 10, -129.5], H = M.h;
    for (const s of [-1, 1]) { const zs = s < 0 ? [-7.3, -3.55, 0, 3.55, 7.3] : [-7.1, -2.2, 2.2, 7.1]; for (const z of zs) { const p = [X + s * 5.8, Y, Z + z]; tube([p[0], Y, p[2]], [p[0], Y + H, p[2]], .2, .15, L.bark, 10); for (const y of [.12, 4.1]) blob([p[0], Y + y, p[2]], [.3, .16, .3], L.moss, .2, 2); const c = [p[0] - s * .24, Y + 2.95, p[2]]; box(c, [.07, .13, .07], .78, L.crystal, { e: 1.3, ghost: true }); LAMPS.push([c[0] - s * .5, c[1], c[2], 3.4, s > 0 ? 1 : 0]); } }
    for (const z of [-5.4, -1.8, 1.8, 5.4]) { box([X, Y + H - .16, Z + z], [6, .16, .2], 0, L.plank); for (const s of [-1, 1]) tube([X + s * 5.9, Y + H - 1.3, Z + z], [X + s * 4.6, Y + H - .2, Z + z], .09, .09, L.plank, 6); }
    for (const s of [-1, 1]) { box([X + s * 5.92, Y + .16, Z], [.08, .16, 7.5], 0, L.plank); if (s > 0) box([X, Y + .16, Z + 7.42], [6, .16, .08], 0, L.plank); else for (const k of [-1, 1]) box([X + k * 4.5, Y + .16, Z - 7.42], [1.5, .16, .08], 0, L.plank); }
    /* люстра из кристаллов */
    for (let i = 0; i < 8; i++) { const a = i * .785, e = a + .785, P = q => [X + Math.cos(q) * 1.15, Y + 4.15, Z + Math.sin(q) * 1.15], c = P(a); tube(c, P(e), .05, .05, L.bark, 6); tube([X, Y + H, Z], c, .015, .015, L.bark, 4, { ghost: true }); blob([c[0], c[1] - .16, c[2]], [.08, .17, .08], L.crystal, 0, 1, { e: 1.5 }); } blob([X, Y + 3.95, Z], [.2, .32, .2], L.crystal, 0, 2, { e: 1.5 }); LAMPS.push([X, Y + 3.7, Z, 9]);
    /* арка в комнату монстров, над ней табло */
    box([X, Y + 3.95, Z - 9], [3, 1.45, 1.5], 0, L.brick); for (const z of [-7.45, -10.55]) { for (const s of [-1, 1]) tube([X + s * 2.95, Y, Z + z], [X + s * 2.95, Y + 2.6, Z + z], .2, .16, L.bark, 10); tube([X - 3.1, Y + 2.55, Z + z], [X + 3.1, Y + 2.55, Z + z], .17, .17, L.bark, 9); } for (const s of [-1, 1]) LAMPS.push([X + s * 1.5, Y + 2, Z - 9, 3.2, 1]);
    { const B = Z - 18; for (const { p, a } of M.stands) { const n = [Math.sin(a), Math.cos(a)]; tube([p[0], Y, p[2]], [p[0], Y + .2, p[2]], 1.05, .98, L.brick, 20, { cap: 1 }); solid.box([p[0], Y + .1, p[2]], [.8, .1, .8]); tube([p[0], Y + .2, p[2]], [p[0], Y + .215, p[2]], .9, .9, L.plank, 20, { cap: 1, ghost: true }); box([p[0] + n[0] * 1.35, Y + .34, p[2] + n[1] * 1.35], [.06, .34, .06], 0, L.bark); box([p[0] + n[0] * 1.35, Y + .7, p[2] + n[1] * 1.35], [.17, .03, .17], 0, L.plank, { ghost: true }); LAMPS.push([p[0] + n[0] * 1.5, Y + 2.7, p[2] + n[1] * 1.5, 3.8]); }
      for (const z of [-5.4, -1.8, 1.8, 5.4]) box([X, Y + H - .16, B + z], [6, .16, .2], 0, L.plank); for (const [x, z] of [[-5.8, -5.5], [5.8, -5.5], [-5.8, 2.1], [5.8, 2.1], [-5.8, -1.9], [5.8, -1.9], [0, -7.3]]) { tube([X + x, Y, B + z], [X + x, Y + H, B + z], .2, .15, L.bark, 10); blob([X + x, Y + .12, B + z], [.3, .16, .3], L.moss, .2, 2); }
      tube([X, Y + H, B + .5], [X, Y + 4.3, B + .5], .02, .02, L.bark, 4, { ghost: true }); blob([X, Y + 4, B + .5], [.28, .4, .28], L.crystal, 0, 2, { e: 1.5 }); LAMPS.push([X, Y + 3.6, B + .5, 9]); }
    /* уголки с грибами */
    for (const [a, b, k] of [[-1, 1, 0], [1, 1, 1], [-1, -1, 1], [1, -1, 0]]) for (let i = 0; i < 4; i++) { const x = X + a * (5.35 - .42 * (i % 2)), z = Z + b * (7.0 - .3 * i), h = .35 + .22 * ((i * 2 + k) % 4); tube([x, Y, z], [x, Y + h, z], .06, .045, L.bone, 7); blob([x, Y + h, z], [.2, .12, .2], L.crystal, .1, 2, { e: .8 }); if (!i) LAMPS.push([x - a * .4, Y + .8, z - b * .4, 2.6, 1]); }
  }
  function buildBigMine() {
    const M = MAPS.bigmine, W = 21, N = 17, g = [...Array(N)].map(() => Array(W).fill('#')), D = [[1, 0], [-1, 0], [0, 1], [0, -1]], st = [[1, 1]]; g[1][1] = '.';
    while (st.length) { const [i, j] = st[st.length - 1], o = D.map((d, k) => [hash(i * 31 + k, j * 17 + 5), d]).sort((a, b) => a[0] - b[0]).map(x => x[1]).find(([a, b]) => g[j + 2 * b] && g[j + 2 * b][i + 2 * a] === '#'); if (!o) { st.pop(); continue; } g[j + o[1]][i + o[0]] = g[j + 2 * o[1]][i + 2 * o[0]] = '.'; st.push([i + 2 * o[0], j + 2 * o[1]]); }
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < W - 1; i++) if (g[j][i] === '#' && (i + j) % 2 && hash(i + 70, j + 9) < .38) g[j][i] = '.'; /* обходы, чтобы не загнали в тупик */
    for (const [a, b, r] of [[10, 8, 2], [4, 4, 1], [16, 4, 1], [4, 12, 1], [16, 12, 1]]) for (let j = b - 1; j <= b + 1; j++) for (let i = a - r; i <= a + r; i++) g[j][i] = '.';
    const at = hall(M, g.map(r => r.join('')), L.dirt, L.rock, L.rock, [.5, 2]), op = (i, j) => g[j][i] === '.', Y = 10, T = M.h;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < W - 1; i++) if (op(i, j)) {
      const p = at(i, j), wx = op(i - 1, j) && op(i + 1, j), wz = op(i, j - 1) && op(i, j + 1), tight = wx !== wz;
      if (tight && (i + j) % 2) { const s0 = wx ? [0, 1.75] : [1.75, 0]; for (const s of [-1, 1]) box([p[0] + s * s0[0], Y + T / 2, p[2] + s * s0[1]], [.13, T / 2, .13], 0, L.plank); box([p[0], Y + T - .2, p[2]], wx ? [.15, .14, 1.95] : [1.95, .14, .15], 0, L.plank); if (hash(i, j + 3) < .6) { const c = [p[0], Y + T - .62, p[2]]; box(c, [.1, .14, .1], .4, L.crystal, { e: 1.2, ghost: true }); LAMPS.push([c[0], c[1] - .1, c[2], 5.5]); } }
      if (j === 8 || i === 10) { const a = j === 8; for (let k = -2; k < 3; k++) box([p[0] + (a ? k * .8 : 0), Y + .04, p[2] + (a ? 0 : k * .8)], a ? [.09, .04, .62] : [.62, .04, .09], 0, L.plank, { ghost: true }); for (const s of [.42, -.42]) box([p[0] + (a ? 0 : s), Y + .12, p[2] + (a ? s : 0)], a ? [2, .04, .035] : [.035, .04, 2], 0, L.rock, { ghost: true }); }
      const wall = D.find(([a, b]) => !op(i + a, j + b)); if (wall && hash(i * 3, j * 5) < .3) { const k = hash(i, j * 7) < .5 ? 1 : 0, c = [p[0] + wall[0] * 1.8, Y + .15, p[2] + wall[1] * 1.8]; for (let q = 0; q < 4; q++) { const h = .3 + .5 * hash(i + q, j * 3), x = c[0] + (wall[1] ? (q - 1.5) * .22 : 0), z = c[2] + (wall[0] ? (q - 1.5) * .22 : 0); tube([x, Y, z], [x - wall[0] * .15 + (q - 1.5) * .05, Y + h, z - wall[1] * .15], .1, .015, L.crystal, 6, { e: 1, ghost: true }); } LAMPS.push([c[0] - wall[0] * .5, Y + .6, c[2] - wall[1] * .5, 3.2, k]); }
      else if (hash(i * 7, j) < .14 && !(i === 10 && j === 8)) { const r = .35 + .3 * hash(i, j), q = [p[0] + 1.1, Y + r * .5, p[2] + 1.1]; blob(q, [r, r, r], L.rock, .25, 2); solid.cap(q, [q[0], q[1] + .01, q[2]], r * .95); }
    }
    for (const [i, j] of [[9, 8], [4, 4], [16, 12]]) { const c = at(i, j, .62); c[2] += j === 8 ? 0 : 1; box(c, [.7, .36, .5], 0, L.plank); box([c[0], c[1] + .34, c[2]], [.55, .12, .38], 0, L.crystal, { e: .5 }); for (const a of [-.45, .45]) for (const b of [-.42, .42]) tube([c[0] + a, Y + .22, c[2] + b - .04], [c[0] + a, Y + .22, c[2] + b + .04], .17, .17, L.rock, 10, { cap: 1 }); }
    for (const [i, j] of [[10, 8], [4, 4], [16, 4], [4, 12], [16, 12]]) { const c = at(i, j, T - .7); tube([c[0], Y + T, c[2]], [c[0], c[1], c[2]], .02, .02, L.bark, 4, { ghost: true }); box(c, [.2, .22, .2], .4, L.crystal, { e: 1.3, ghost: true }); LAMPS.push([c[0], c[1] - .2, c[2], 8]); }
  }
  function buildWater() {
    const { x: X, z: Z, w: W, l: N, h: HT } = MAPS.water, Y = 10, H2 = N / 2, W2 = W / 2, C = X + W2; for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const x = X + i * 2, z = Z + j * 2, q4 = y => [[x, y, z], [x + 2, y, z], [x + 2, y, z + 2], [x, y, z + 2]], uv = [x * .3, z * .3, x * .3 + .6, z * .3 + .6]; quad(...q4(Y), [0, 1, 0], uv, L.pool); quad(...q4(Y + HT), [0, -1, 0], uv, L.panel); }
    const wall = (o, u, n, m) => { for (let a = 0; a < m; a++) for (let b = 0; b < 4; b++) { const P = (i, j) => [o[0] + u[0] * i, Y + j * 2, o[2] + u[2] * i]; quad(P(a, b), P(a + 1, b), P(a + 1, b + 1), P(a, b + 1), n, [a * .6, b * .6, a * .6 + .6, b * .6 + .6], L.pool); } }; wall([X, 0, Z], [0, 0, 2], [1, 0, 0], H2); wall([X + W, 0, Z], [0, 0, 2], [-1, 0, 0], H2); wall([X, 0, Z], [2, 0, 0], [0, 0, 1], W2); wall([X, 0, Z + N], [2, 0, 0], [0, 0, -1], W2);
    for (const [c, h] of [[[C, Y - .5, Z + H2], [W2 + 1, .5, H2 + 1]], [[C, Y + HT + .5, Z + H2], [W2 + 1, .5, H2 + 1]], [[X - .5, Y + 4, Z + H2], [.5, 5, H2 + 1]], [[X + W + .5, Y + 4, Z + H2], [.5, 5, H2 + 1]], [[C, Y + 4, Z - .5], [W2 + 1, 5, .5]], [[C, Y + 4, Z + N + .5], [W2 + 1, 5, .5]]]) solid.box(c, h, 0, c[1] > Y ? SLICK : 0); /* за скользкие стены бассейна не ухватиться */
    for (const z of [2, N - 2]) { box([C, Y + .375, Z + z], [W2, .375, 2], 0, L.brick); for (const s of [1.5, W2 - 4, W2 + 4, W - 1.5]) { box([X + s, Y + 1.9, Z + z], [.1, .16, .1], .4, L.crystal, { e: 1.3, ghost: true }); tube([X + s, Y + .7, Z + z], [X + s, Y + 1.75, Z + z], .06, .05, L.bark, 6); LAMPS.push([X + s, Y + 2, Z + z, 6]); } }
    { const z = Z + N - .6; for (const s of [-1, 1]) box([C + s * 1.1, Y + 1.9, z], [.18, 1.2, .2], 0, L.brick); box([C, Y + 3.25, z], [1.45, .18, .25], 0, L.brick); } for (let j = 0; j * 8 < N - 8; j++) for (const s of [-1, 1]) { const p = [C + s * (W2 - .1), Y + 4.2, Z + 6 + j * 8]; box(p, [.06, .5, .9], 0, L.crystal, { e: .7, ghost: true }); LAMPS.push([p[0] - s * .6, p[1], p[2], 5, 1]); }
  }
  function buildHall() {
    const M = MAPS.hall, s = '#,,,,,,,,,,#', d = '#..........#', e = '############', at = hall(M, [e, s, s, s, s, s, d, d, d, d, d, d, d, e], L.tile, L.panel, L.brick, [.4, 4]), Y = 10;
    for (const i of [1.5, 5.5, 9.5]) for (const j of [3.5, 7, 10.5]) tubeLight(at(i, j, M.h - .06), j !== 7, 8);
    /* сцены */
    for (const [x, y, z] of M.scenes) { box([x, Y + .15, z], [1.75, .15, 1.6], 0, L.plank); box([x, Y + .15, z + 1.63], [1.75, .06, .03], 0, L.crystal, { e: 1.1, ghost: true }); box([x, Y + .36, z + 2.3], [.07, .36, .07], 0, L.bark); box([x, Y + .74, z + 2.3], [.2, .03, .2], 0, L.white, { ghost: true }); for (const k of [-1, 1]) LAMPS.push([x + k, Y + 3.4, z + 2.2, 5]); }
    for (let i = 0; i < 8; i++) { const x = 278 + (i - 3.5) * 4.1; box([x, Y + 2.6, -16.6], [.16, 2.6, .35], 0, L.bark); }
    /* опасная половина: ящики, контейнеры, столбы, помост и перекладины */
    const cr = (x, z, r, y = 0, w = 0) => { box([x, Y + y + r, z], [r, r, r], w, L.plank, { s: .8 }); return Y + y + 2 * r; };
    for (const [x, z] of [[271, 3.5], [285, 3.5], [271, 12], [285, 12]]) { box([x, Y + 4.5, z], [.55, 4.5, .55], 0, L.brick); box([x, Y + .2, z], [.8, .2, .8], 0, L.brick); }
    for (const [x, z, w, k] of [[266.5, 7.5, .1, 1], [289.5, 8.5, -.12, 1], [278, 8, 1.57, 2]]) for (let i = 0; i < k; i++) { box([x, Y + 1.2 + i * 2.4, z], [1.2 - i * .15, 1.2, 2.7 - i * .5], w, L.locker, { s: .4 }); M.high.push([x, Y + 2.4 * k + .5, z]); }
    for (const [x, z] of [[266, 1.5], [290, 1.5], [275, 4.5], [281.5, 4.5], [274.5, 12.5], [281.5, 12.5]]) { cr(x, z, .6, 0, .2); cr(x + 1.3, z + .1, .6, 0, -.1); const h = cr(x + .6, z, .5, 1.2, .5); M.high.push([x + .6, h + .5, z]); }
    for (const [x, z] of [[269, 4.5], [287, 5.5], [278, 2], [272.5, 8], [283.5, 8.5]]) cr(x, z, .4, 0, x);
    { const y = Y + 3.4; box([278, y, 17.6], [13, .12, 1.4], 0, L.plank); for (let i = 0; i < 6; i++) box([265.5 + i * 5, Y + 1.65, 16.5], [.14, 1.65, .14], 0, L.bark); tube([265, y + 1, 16.3], [275.5, y + 1, 16.3], .06, .06, L.bark, 6); tube([280.5, y + 1, 16.3], [291, y + 1, 16.3], .06, .06, L.bark, 6); for (let i = 0; i < 6; i++) box([265 + 5 * i, y + .5, 16.3], [.06, .5, .06], 0, L.bark); for (let i = 0; i < 7; i++) box([278, Y + .2 + i * .48, 12.9 + i * .48], [1.3, .2, .3], 0, L.plank); M.high.push([267, y + .6, 17.6], [289, y + .6, 17.6]); }
    for (const x of [271, 285]) for (let i = 0; i < 5; i++) tube([x, Y + 1.6 + i * .8, 3.9], [x, Y + 1.6 + i * .8, 11.6], .06, .06, L.bark, 6);
    for (const p of [[267, 13.2, 8], [289, 13.2, 8], [278, 15.8, 3], [278, 14.5, 15.5]]) LAMPS.push([...p, 5]);
    M.open = M.open.filter(p => [0, 1, 2, 3].every(i => query(p[0] + (i & 1 ? .4 : -.4), Y + .8, p[2] + (i & 2 ? .4 : -.4)).d > .3));
  }
  const MOON = (() => { const v = [.42, .78, .46], l = Math.hypot(...v); return v.map(x => x / l); })();
  function bake() {
    /* на вершину: ao, тень луны, свет фонарей */
    const n = out.length / F, src = out, v = new Float32Array(n * 16), memo = new Map(); out = null;
    for (let i = 0; i < n; i++) {
      const s = i * F, o = i * 16; for (let k = 0; k < 12; k++) v[o + k] = src[s + k]; const x = src[s], y = src[s + 1], z = src[s + 2], nx = src[s + 3], ny = src[s + 4], nz = src[s + 5];
      const key = (x * 50 | 0) + '_' + (y * 50 | 0) + '_' + (z * 50 | 0) + '_' + (nx * 4 | 0) + (ny * 4 | 0) + (nz * 4 | 0); let m = memo.get(key);
      if (!m) {
        let ao = 1; for (const t of [.12, .35, .8]) { query(x + nx * t, y + ny * t, z + nz * t); ao -= clamp(t - q.d, 0, t) * .42 / t; }
        let sh = x < 70 && nx * MOON[0] + ny * MOON[1] + nz * MOON[2] > 0 ? 1 : 0, t = .25; while (sh > .05 && t < 15) { const px = x + nx * .06 + MOON[0] * t, py = y + ny * .06 + MOON[1] * t, pz = z + nz * .06 + MOON[2] * t; query(px, py, pz); let d = q.d; q.d = 1.1; shade.near(px, py, pz); const ds = q.d; sh = Math.min(sh, clamp(d * 9 / Math.sqrt(t) + .02, 0, 1)); if (ds < .1) sh = Math.min(sh, .25); t += clamp(Math.min(d, ds + .2), .2, 1); }
        let lw = 0, lg = 0; const tun = y < 12.9 && (x < 59.99 && x > 55 && z > 46 && z < 58 || x < 80.99 && x > 76 && z > -25.5 && z < -13.5); for (const l of LAMPS) { if (tun && !l[5]) continue; const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < l[3] * l[3] * 2) { const d = Math.sqrt(d2) + .01, a = clamp(1 - d / (l[3] * 1.4), 0, 1); const k = a * a * (.35 + .65 * Math.max(0, (dx * nx + dy * ny + dz * nz) / d)) * 1.6; if (l[4]) lg += k; else lw += k; } }
        memo.set(key, m = [Math.max(.12, ao), sh, Math.min(lw, 1.8), Math.min(lg, 1.3)]);
      }
      v[o + 11] = src[s + 11]; v[o + 12] = m[0] * src[s + 12]; v[o + 13] = m[1]; v[o + 14] = m[2]; v[o + 15] = m[3];
    }
    return { data: v, count: n };
  }
  Object.assign(MH, { clamp, mix, sstep, rnd: Math.random, noise, fbm, L, TS, makeTextures, ground, query, q, visible, build, CAMP, SPOTS, PLAT, LOBBY, CAVE, MACH, MAPS, LAYERS, dyn, TUN, MINE, DEEP, ORES, MOUNT, TEMPLE, LAMPS, MOON, BOUNCE, SLICK, ico });
})();
