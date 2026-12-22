// Trunks of the big trees: the round part, the buttress fins that run down from it and out over the ground as roots, and everything that clings to the bark.
import { cross3, curve, norm3 } from './geo.js';
import { clamp, noise3, smoothstep } from '../../core/util.js';
export const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

/** Radius of a trunk at angle a and height y. flare: how much of the root flare the round part carries itself (the rest is fins). */
export function trunkSurface(seed, r, H, D, rid, bare = 0.86, flare = 1) {
  const o = seed * 5.7, twist = Math.sin(seed * 3.1) * 0.05;
  const R0 = (y) => { const t = clamp(y / H, 0, 1); return r * (t < 0.6 ? 1 - t * 0.62 : Math.max(0.05, 0.628 - (t - 0.6) * 1.75)); };
  return { R0, at(a, y) {
    const Y = Math.max(0, y); let e = 0;
    for (const g of rid) { const d = wrap(a - g.a - twist * Y / r), out = flare * r * Math.max(0, D.spread * g.k - bare) * Math.exp(-Y / (r * 1.25)), hi = r * 0.24 * Math.exp(-Y / (r * 6.5)), w = 0.15 + 0.12 * (1 - Math.exp(-Y / (r * 1.4))), q = d / w; e += (out + hi) * Math.exp(-q * q) + out * 0.13 * Math.exp(-q * q * 0.1); }
    const R = R0(Y), c = Math.cos(a), s = Math.sin(a);
    return R * (1 + 0.05 * Math.cos(a * 7 + o + Y * 0.12) + 0.09 * noise3(c * 2.1 + o, Y * 0.35, s * 2.1) + 0.045 * noise3(c * 6 + o, Y * 0.8, s * 6)) + e; } };
}
export const onTrunk = (S, a, y, lift = 0) => { const R = S.at(a, y) + lift; return [Math.cos(a) * R, y, Math.sin(a) * R]; };
export const nTrunk = (S, a, y) => { const e = 0.05, p = onTrunk(S, a, y), q = onTrunk(S, a + e, y), u = onTrunk(S, a, y + 0.2); return norm3(cross3([u[0] - p[0], u[1] - p[1], u[2] - p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]])); };

/** The trunk as its nearest mesh really runs: straight between rows of vertices. What clings to the bark uses this, so nothing sinks in. */
export function meshed(S, top, segs) { return { R0: S.R0, at(a, y) { if (y <= 0) return S.at(a, y); const f = Math.min(segs - 0.001, Math.sqrt(Math.min(1, y / top)) * segs), i = Math.floor(f), y0 = top * (i / segs) ** 2, y1 = top * ((i + 1) / segs) ** 2, k = (y - y0) / (y1 - y0), a0 = S.at(a, y0); return a0 + (S.at(a, y1) - a0) * Math.min(1, k); } }; }
/** Buttress fins. Each is a line of stations [x, crest height, z, half width]: a thin wall that falls steeply from the trunk, then runs on as a root, bends and forks.
 *  high: where the main walls leave the trunk, in trunk radii. The wall is down to knee height at the solid root flare (spread), so what blocks the player is what looks like a wall. */
export function buttresses(q, r, D, rid, { high = 4.0, reach = [2.4, 4], thin = 0.15, forks = 2, between = true } = {}) {
  const out = [];
  const run = (x, y, z, ang, len, h0, w0, order) => { // a root on the ground, from a point on another
    const n = 9, P = [[x, y, z, w0]]; let a = ang; const bend = q.range(-0.5, 0.5), ph = q() * 6;
    for (let i = 1; i <= n; i++) { const t = i / n; a += bend / n + 0.2 * Math.sin(t * 6 + ph) * (0.5 + t) + q.range(-0.1, 0.1); x += Math.cos(a) * len / n; z += Math.sin(a) * len / n; const h = h0 * Math.pow(1 - t, 0.5) * (1 + 0.14 * Math.sin(t * 11 + ph)); P.push([x, Math.max(y * (1 - t * 3), h) - (t > 0.85 ? (t - 0.85) * 1.2 : 0), z, w0 * (1 - 0.85 * t)]); }
    out.push({ P, order }); if (order < forks) { const k = P[3 + (q() * 3 | 0)]; run(k[0], k[1] * 0.92, k[2], a + q.sign() * q.range(0.5, 1), len * q.range(0.4, 0.62), k[1] * 0.8, k[3] * 0.72, order + 1); }
  };
  const fin = (a0, top, k, w0, len, turn, order = 0) => {
    const n = 20, P = [], d0 = r * 0.5, foot = r * D.spread * k * 1.2, end = foot + len, ph = q() * 6, wig = q.range(0.6, 1.1), rr = r * 0.2 * (0.7 + 0.3 * w0 / (thin * r)); let forkAt = null;
    for (let i = 0; i <= n; i++) { const t = i / n, d = d0 + (end - d0) * Math.pow(t, 1.35), u = clamp((d - r * 0.84) / (foot - r * 0.84), 0, 1), g = clamp((d - foot) / len, 0, 1), far = clamp((d - r) / (end - r), 0, 1);
      const a = a0 + turn * smoothstep(0.2, 0.95, far) + (Math.sin(d / r * 2.3 + ph) * 0.13 + Math.sin(d / r * 5.1 + ph * 2) * 0.04) * wig * smoothstep(0.05, 0.75, far), y = top * Math.pow(1 - u, 2.05) + lerp(rr, Math.min(rr, 0.36), smoothstep(foot * (order ? 0.6 : 0.8), foot * (order ? 0.85 : 1), d)) * Math.pow(1 - g, 0.5) * (1 + 0.14 * Math.sin(d / r * 4.4 + ph)) - (g > 0.85 ? (g - 0.85) * 1.2 : 0);
      P.push([Math.cos(a) * d, y, Math.sin(a) * d, w0 * (1 - 0.25 * u) * (1 - 0.86 * g)]); if (!forkAt && d > foot * 0.86) forkAt = [P.at(-1), a]; }
    out.push({ P, order, t0: Math.pow((r * 0.4) / (end - d0), 1 / 1.35) }); if (order < forks && forkAt) for (const s of order ? [q.sign()] : [-1, 1]) { const [p, a] = forkAt; run(p[0], p[1] * 0.9, p[2], a + s * q.range(0.45, 0.85), len * q.range(0.5, 0.85), Math.min(rr, 0.36) * 0.85, p[3] * 0.72, order + 1); }
  };
  rid.forEach((g, i) => {
    const nx = rid[(i + 1) % rid.length], gap = ((nx.a - g.a) % TAU + TAU) % TAU;
    fin(g.a, r * high * q.range(0.6, 1.4), g.k, r * thin, r * q.range(...reach), q.range(-0.3, 0.3)); // the main wall
    fin(g.a + q.range(0.15, 0.24), r * high * q.range(0.45, 0.75), Math.min(0.68, g.k * q.range(0.62, 0.7)), r * thin * 0.75, r * reach[0] * q.range(0.85, 1.15), q.range(0.15, 0.5), 1); // a fold beside it that parts from it further out
    if (between) fin(g.a + gap * q.range(0.45, 0.62), r * high * q.range(0.18, 0.4), g.k * 0.62, r * thin * 0.62, r * reach[0] * q.range(0.5, 0.95), q.range(-0.4, 0.4), 1);
  });
  return out;
}
const PROFILE = [[[-1.4, 0], [-1.12, 0.36], [-0.94, 0.68], [-0.66, 0.9], [0, 1], [0.66, 0.9], [0.94, 0.68], [1.12, 0.36], [1.4, 0]], [[-1.35, 0], [-0.95, 0.66], [0, 1.02], [0.95, 0.66], [1.35, 0]], [[-1.4, 0], [0, 1.05], [1.4, 0]]];
/** Station of a fin at t 0..1, with its direction on the ground. */
export function station(f, t) { const p = curve(f.P, t), a = curve(f.P, Math.max(0, t - 0.04)), b = curve(f.P, Math.min(1, t + 0.04)), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, i = t * (f.P.length - 1), k = Math.min(f.P.length - 2, i | 0), w = f.P[k][3] + (f.P[k + 1][3] - f.P[k][3]) * (i - k); return { p, w, dx: (b[0] - a[0]) / l, dz: (b[2] - a[2]) / l, steep: (a[1] - b[1]) / l }; }
/** Point on the side of a fin: side -1..1 (0 = crest). Returns { p, n }. */
export function finSide(f, t, side, lift = 0.02) { const s = station(f, t), k = Math.abs(side), prof = PROFILE[0], j = 4 - k * 4, i = Math.min(3, j | 0), a = prof[i], b = prof[i + 1], m = j - i, o = -(a[0] + (b[0] - a[0]) * m) * Math.sign(side), h = a[1] + (b[1] - a[1]) * m, yb = base(s.p[1]), n = norm3([-s.dz * side * 1.3 + s.dx * s.steep * 0.5, 1.05 - k * 0.8, s.dx * side * 1.3 + s.dz * s.steep * 0.5]); return { p: [s.p[0] - s.dz * o * s.w + n[0] * lift, yb + (s.p[1] - yb) * h + n[1] * lift, s.p[2] + s.dx * o * s.w + n[2] * lift], n }; }
const base = (y) => -0.16 - 0.3 * clamp(y, 0, 1);
/** Skins the fins into g. lv: detail level. tone(y): darkening in the folds. */
export function skinFins(g, fins, lv, { r, seed = 0, moss = 0.75, keep = [9, 1, 0], segs = [19, 10, 6] } = {}) {
  for (const f of fins) {
    if (f.order > keep[lv]) continue; const prof = PROFILE[Math.min(2, lv + (f.order ? 1 : 0))], W = prof.length, N = Math.max(3, Math.round(segs[lv] * [1, f.P.length < 12 ? 0.6 : 0.75, 0.42][Math.min(2, f.order)])), o = g.count; let U = 0, V = f.order * 0.9, prev = null; // the grain runs down the wall, then along the root
    for (let i = 0; i <= N; i++) { const t = f.t0 ? f.t0 + (1 - f.t0) * Math.pow(i / N, 1.15) : i / N, s = station(f, t), [x, y, z] = s.p, yb = base(y); const st = 1.45 * smoothstep(0.2, 4.5, y), sn = Math.sin(st), cs = Math.cos(st); if (prev) { const d = Math.hypot(x - prev[0], z - prev[2]); U += sn * d; V += cs * d; } prev = s.p; const dc = Math.hypot(x, z), inner = smoothstep(r * 2.6, r * 0.9, dc), join = smoothstep(r * 1.5, r * 0.95, dc); // the crest takes the look of the bark where it leaves the trunk
      prof.forEach(([a, b], j) => { const nz = lv ? 0 : noise3(x * 1.7 + a * 3 + seed, (yb + (y - yb) * b) * 1.4, z * 1.7), h = yb + (y - yb) * b, w = a * s.w * (1 + 0.3 * nz) + (lv ? 0 : 0.35 * s.w * noise3(x * 0.8, h * 0.7 + 7, z * 0.8)), px = x - s.dz * w, pz = z + s.dx * w; 
        g.v(px, h, pz, 0, 1, 0, (U + (h - Math.abs(a) * s.w) * cs) * 0.36, (V - h * sn) * 0.36, lerp(clamp(0.5 + 0.72 * b - inner * (1 - b) * 0.25 + 0.16 * nz, 0.2, 1.3), 0.9, join * b), clamp(lerp(moss * (0.62 + 0.6 * b), moss * 0.95, join) + nz * 0.4, 0, 1), 0, 0); }); }
    const at = g.i.length; for (let i = 0; i < N; i++) for (let j = 0; j < W - 1; j++) { const a = o + i * W + j; g.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    g.smooth(o, W, N); const c = (o + Math.min(N, 2) * W + (W >> 1)) * 3; if (g.n[c + 1] < 0) { for (let i = o * 3; i < g.n.length; i++) g.n[i] = -g.n[i]; for (let i = at; i < g.i.length; i += 3) { const k = g.i[i + 1]; g.i[i + 1] = g.i[i + 2]; g.i[i + 2] = k; } }
    for (let i = 0; i <= N; i++) for (const j of [0, W - 1]) { const e = (o + i * W + j) * 3, k = (o + i * W + (j ? W - 2 : 1)) * 3; for (let m = 0; m < 3; m++) g.n[e + m] = g.n[k + m]; } // the hidden lower edge is not a seam
  }
}
/** A sheet of leaves pressed on the trunk, following its shape. */
export function patch(g, S, rect, a, y, w, h, roll, { segs = 2, light = 0.9, rnd = 0.5, lift = 0.05, curl = 0.1, mirror = false } = {}) {
  const o = g.count, c = Math.cos(roll), s = Math.sin(roll), R = Math.max(0.4, S.at(a, y));
  for (let j = 0; j <= segs; j++) for (let i = 0; i <= segs; i++) { const u = (i / segs) * 2 - 1, v = (j / segs) * 2 - 1, x = (u * w * c - v * h * s) / 2, k = (u * w * s + v * h * c) / 2, b = a + x / R, e = Math.max(Math.abs(u), Math.abs(v)), p = onTrunk(S, b, y + k, lift + curl * e * e * (0.4 + 0.6 * Math.abs(Math.sin(u * 9 + rnd * 40 + v * 5)))), n = [Math.cos(b), 0.7, Math.sin(b)]; g.vRect(rect, p[0], p[1], p[2], norm3([n[0] - Math.sin(b) * u * 0.35, n[1], n[2] + Math.cos(b) * u * 0.35]), mirror ? 1 - i / segs : i / segs, j / segs, light * (0.8 + 0.2 * (1 - e)), rnd); }
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) { const b = o + j * (segs + 1) + i; g.i.push(b, b + 1, b + segs + 1, b + 1, b + segs + 2, b + segs + 1); }
}
