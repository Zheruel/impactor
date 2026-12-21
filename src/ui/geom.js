// 2D polygon toolkit for the typeface, logo and HUD shapes. Points are [x, y], y grows downward.
import { rng } from '../core/util.js';

export const area = (p) => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
const cw = (p) => (area(p) < 0 ? p.slice().reverse() : p);

/** A tapered stroke. path = [[x, y, width], ...]. Width 0 at an end makes a point. */
export function claw(path) {
  const n = path.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const [x, y, w] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
    let d1 = norm(x - a[0], y - a[1]), d2 = norm(b[0] - x, b[1] - y); if (i === 0) d1 = d2; if (i === n - 1) d2 = d1;
    const t = norm(d1[0] + d2[0], d1[1] + d2[1]), c = Math.max(0.72, t[0] * d1[0] + t[1] * d1[1]), h = w / 2 / c;
    if (w <= 0.01) { L.push([x, y]); continue; }
    L.push([x - t[1] * h, y + t[0] * h]); R.push([x + t[1] * h, y - t[0] * h]);
  }
  return cw(L.concat(R.reverse()));
}
const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

const wind = (polys, x, y, sum = false) => {
  let tot = 0; for (const q of polys) {
    const b = q.box; if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    let w = 0; const p = q.pts;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const ax = p[j][0], ay = p[j][1], bx = p[i][0], by = p[i][1];
      if (ay <= y ? by > y : by <= y) { const s = (bx - ax) * (y - ay) - (x - ax) * (by - ay); if (by > ay ? s > 0 : s < 0) w += by > ay ? 1 : -1; }
    }
    if (sum) tot += w; else if (w) return true;
  }
  return tot !== 0;
};
export const bbox = (contours) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const c of contours) for (const [x, y] of c) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; };

/** Union of `add` minus union of `sub`. `compound` treats `add` as finished contours with holes. Returns clean contours: solid outlines clockwise on screen, holes counter-clockwise. */
export function solid(add, sub = [], compound = false) {
  let k = 0;
  const wrap = (p) => { k++; const e = 0.004 * (k % 23) + 0.0031, pts = p.map(([x, y], i) => [x + e + (i % 7) * 0.0007, y - e * 0.7 - (i % 5) * 0.0009]); return { pts, box: bbox([pts]) }; };
  const A = add.map(wrap), B = sub.map(wrap), E = [];
  for (const q of A.concat(B)) for (let i = 0, j = q.pts.length - 1; i < q.pts.length; j = i++) E.push({ a: q.pts[j], b: q.pts[i], t: [0, 1] });
  for (let i = 0; i < E.length; i++) {
    const e = E[i], ax = e.a[0], ay = e.a[1], rx = e.b[0] - ax, ry = e.b[1] - ay;
    const x0 = Math.min(ax, e.b[0]), x1 = Math.max(ax, e.b[0]), y0 = Math.min(ay, e.b[1]), y1 = Math.max(ay, e.b[1]);
    for (let j = i + 1; j < E.length; j++) {
      const f = E[j], cx = f.a[0], cy = f.a[1], dx = f.b[0], dy = f.b[1];
      if ((cx < x0 && dx < x0) || (cx > x1 && dx > x1) || (cy < y0 && dy < y0) || (cy > y1 && dy > y1)) continue;
      const sx = dx - cx, sy = dy - cy, den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) continue;
      const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
      if (t > 1e-7 && t < 1 - 1e-7 && u > -1e-7 && u < 1 + 1e-7) e.t.push(t);
      if (u > 1e-7 && u < 1 - 1e-7 && t > -1e-7 && t < 1 + 1e-7) f.t.push(u);
    }
  }
  const inside = (x, y) => wind(A, x, y, compound) && !(B.length && wind(B, x, y));
  const start = new Map(), key = (p) => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200), segs = [];
  for (const e of E) {
    e.t.sort((p, q) => p - q); const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue;
    const nx = -dy / l * 0.0016, ny = dx / l * 0.0016;
    for (let i = 1; i < e.t.length; i++) {
      const t0 = e.t[i - 1], t1 = e.t[i]; if ((t1 - t0) * l < 1e-5) continue;
      const m = (t0 + t1) / 2, x = e.a[0] + dx * m, y = e.a[1] + dy * m, r = inside(x + nx, y + ny), s = inside(x - nx, y - ny);
      if (r === s) continue;
      let p = [e.a[0] + dx * t0, e.a[1] + dy * t0], q = [e.a[0] + dx * t1, e.a[1] + dy * t1]; if (!r) [p, q] = [q, p];
      const sg = { p, q, used: false }; segs.push(sg); const kk = key(p); start.has(kk) ? start.get(kk).push(sg) : start.set(kk, [sg]);
    }
  }
  const near = (p) => { const x = Math.round(p[0] * 200), y = Math.round(p[1] * 200); for (let r = 0; r < 3; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const c = start.get((x + i) + ',' + (y + j)); if (c) for (const s of c) if (!s.used) return s; } return null; };
  const out = [];
  for (const s0 of segs) {
    if (s0.used) continue; const c = []; let s = s0;
    while (s) { s.used = true; c.push(s.p); s = near(s.q); }
    const t = tidy(c); if (t.length > 2 && Math.abs(area(t)) > 0.6) out.push(t);
  }
  return out;
}
function tidy(c, min = 0.35) {
  let p = c.filter((v, i) => { const q = c[(i + c.length - 1) % c.length]; return Math.hypot(v[0] - q[0], v[1] - q[1]) > min; });
  return p.filter((v, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) / l > 0.06; });
}

/** Knocks small V-shaped chips out of long edges, like broken bone. */
export function chip(contours, seed = 1, { every = 34, depth = 3.4, min = 18 } = {}) {
  const r = rng(seed);
  return contours.map((c) => { const o = []; for (let i = 0; i < c.length; i++) {
    const a = c[i], b = c[(i + 1) % c.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); o.push(a); if (l < min) continue;
    const n = Math.max(1, Math.round(l / every)), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    for (let k = 0; k < n; k++) { if (r() < 0.22) continue; const m = (k + r.range(0.25, 0.75)) / n, w = r.range(1.6, 4.2) / l, d = depth * r.range(0.35, 1), s = r.range(-0.6, 0.6);
      const at = (t, h) => [a[0] + (b[0] - a[0]) * t + nx * h, a[1] + (b[1] - a[1]) * t + ny * h]; if (m - w < 0.04 || m + w > 0.96) continue;
      o.push(at(m - w, 0), at(m + w * s, d), at(m + w, r.range(0, 0.7))); }
  } return o; });
}
/** Splits edges so that warps bend them. */
export const subdivide = (c, max) => { const o = []; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max); for (let k = 0; k < n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };

const f1 = (v) => Math.round(v * 10) / 10;
export const path = (contours) => { let s = ''; for (const c of contours) { s += `M${f1(c[0][0])} ${f1(c[0][1])}`; for (let i = 1; i < c.length; i++) s += `L${f1(c[i][0])} ${f1(c[i][1])}`; s += 'Z'; } return s; };
export const move = (contours, dx, dy, sx = 1, sy = sx) => contours.map((c) => c.map(([x, y]) => [x * sx + dx, y * sy + dy]));

/** Bevel facets: one path string per light level (0 = darkest). Light comes from the upper left. */
export function facets(contours, depth = 6, levels = 5, light = [-0.55, -0.83]) {
  const out = Array.from({ length: levels }, () => '');
  for (const c of contours) {
    const n = c.length, N = [], O = [];
    for (let i = 0; i < n; i++) { const a = c[i], b = c[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]); }
    for (let i = 0; i < n; i++) { const p = N[(i + n - 1) % n], q = N[i], d = 1 + p[0] * q[0] + p[1] * q[1], lim = Math.min(p[2], q[2]) * 1.1 + depth, s = Math.min(depth / Math.max(d, 0.08), lim); O.push([c[i][0] + (p[0] + q[0]) * s, c[i][1] + (p[1] + q[1]) * s]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, k = N[i], v = (-(k[0] * light[0] + k[1] * light[1]) + 1) / 2, L = Math.min(levels - 1, (1 - v) * levels | 0);
      // k points inward, so its opposite faces out: facets facing the light get the top level
      out[levels - 1 - L] += `M${f1(c[i][0])} ${f1(c[i][1])}L${f1(c[j][0])} ${f1(c[j][1])}L${f1(O[j][0])} ${f1(O[j][1])}L${f1(O[i][0])} ${f1(O[i][1])}Z`; }
  }
  return out;
}
/** Branching root / vein, as a list of claw polygons. */
export function root(x, y, ang, len, w, { seed = 1, curl = 0, wig = 0.35, split = 3, depth = 2, seg = 9, spread = 0.9 } = {}) {
  const r = rng(seed), out = [];
  (function grow(x, y, a, len, w, d, curl) {
    const n = Math.max(3, Math.round(len / seg)), p = [[x, y, w]], at = [];
    for (let i = 1; i <= n; i++) { a += curl / n + r.range(-wig, wig) * (i > 1 ? 1 : 0.4); x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; p.push([x, y, i === n ? 0 : w * (1 - i / n) ** 0.8 * r.range(0.88, 1.12)]); at.push([x, y, a, p[i][2]]); }
    out.push(claw(p)); if (d <= 0) return;
    for (let k = 0; k < split; k++) { const q = at[Math.min(at.length - 2, Math.floor((k + r.range(0.3, 1)) / split * at.length))]; if (!q || q[3] < 1.2) continue; const s = k % 2 ? 1 : -1; grow(q[0], q[1], q[2] + s * r.range(0.45, spread), len * r.range(0.28, 0.5), q[3] * 0.72, d - 1, -s * r.range(0.1, 0.7)); }
  })(x, y, ang, len, w, depth, curl);
  return out;
}
/** Closed jagged blob, for rocks and slabs. */
export function rock(cx, cy, rx, ry, n, seed, rough = 0.2) { const r = rng(seed), p = []; for (let i = 0; i < n; i++) { const a = (i + r.range(-0.25, 0.25)) / n * Math.PI * 2, k = 1 - r() * rough; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return p; }
