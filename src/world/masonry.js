// Stonework generators: block walls, flagstones, relief panels, steps. They write into Kit soups.
import * as THREE from 'three';
import { rng, TAU, clamp, fbm3 } from '../core/util.js';
import { cell } from './shaders.js';
import { M4 } from './kit.js';

/** Wet black temple stone of the arena. */
export const BLACK = [0x353d3c, 0x2a3130, 0x414846, 0x232928, 0x393e38];
export const TONES = [0x7c7466, 0x6c675a, 0x8a8070, 0x5f5a50, 0x766a5a], DARK = [0x2c2628, 0x342c2e, 0x241f22, 0x3a3030], OBS = [0x1a161c, 0x201b22, 0x141116, 0x261e24];
/** Atlas cells by name. */
export const RELIEF = { disc: cell(0, 0, 2, 2), ammonite: cell(2, 0), jaws: cell(3, 0), claws: cell(2, 1), meteor: cell(3, 1), teeth: cell(0, 2, 4, 0.5, 0.001), saga: cell(0, 2.5, 4, 0.5, 0.001), worship: cell(0, 3), ribs: cell(1, 3), eye: cell(2, 3), script: cell(3, 3) };
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Local frame on a vertical wall face from a to b (xz). The face looks to the LEFT of a->b seen from above... n = (dz, -dx) flipped so that quads are CCW from the front. */
function frame(ax, az, bx, bz) { const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; return { L, nx: -uz, nz: ux, at: (s, y, o = 0) => [ax + ux * s - uz * o, y, az + uz * s + ux * o] }; }
/** Block wall whose front is visible when a is on the viewer's left and b on the right. */
export function blockWall(kit, chunk, [ax, az], [bx, bz], y0, y1, { seed = 1, row = 1.35, len = 2.5, out = 0.16, mat = 'stone', tones = TONES, bev = 0.07, ao = 3, hi = 1, top = null } = {}) {
  const S = kit.soup(mat, chunk), r = rng(seed * 31 + 7), F = frame(ax, az, bx, bz), rows = Math.max(1, Math.round((y1 - y0) / row)), h = (y1 - y0) / rows;
  if (!top) { S.color(0x0a0809); S.quad(F.at(0, y0, -0.12), F.at(F.L, y0, -0.12), F.at(F.L, y1, -0.12), F.at(0, y1, -0.12)); }
  for (let j = 0; j < rows; j++) { let s = 0; const Y = y0 + j * h; while (s < F.L - 0.05) { let w = len * r.range(0.65, 1.4); if (F.L - s - w < len * 0.45) w = F.L - s; if (top) { const q = F.at(s + w / 2, 0); if (Y + h * 0.5 > top(q[0], q[2])) { s += w; continue; } } const o = r() < 0.08 ? -0.05 : r() * r() * out, g = 0.018, b = bev, k = clamp(0.62 + (Y - y0) / ao * 0.38, 0.62, 1) * r.range(0.82, 1.14);
      S.color(r.pick(tones), k); const p = (u, v, d) => F.at(s + u, Y + v, d), chip = r() < 0.16 ? r.range(0.15, 0.45) : 0;
      if (top) { S.color(0x060707); S.quad(F.at(s, Y, -0.12), F.at(s + w, Y, -0.12), F.at(s + w, Y + h, -0.12), F.at(s, Y + h, -0.12)); S.color(r.pick(tones), k); }
      const A = p(g + b, g + b, o), B = p(w - g - b, g + b, o), C = p(w - g - b - chip, h - g - b, o), C2 = p(w - g - b, h - g - b - chip, o), D = p(g + b, h - g - b, o); if (chip) { S.quad(A, B, C2, C); S.tri(A, C, D); S.tri(C, C2, p(w - g - b, h - g - b, -0.1)); } else S.quad(A, B, C, D);
      const a = p(g, g, -0.12), bb = p(w - g, g, -0.12), c = p(w - g, h - g, -0.12), d = p(g, h - g, -0.12); S.quad(a, bb, B, A, null, [0.5, 0.5, 0.8, 0.8]); S.quad(D, C, c, d, null, [hi, hi, hi * 0.88, hi * 0.88]); S.quad(a, A, D, d); if (!chip) S.quad(B, bb, c, C); s += w; } }
}
/** Carved panel (or long frieze) standing proud of a wall. */
export function panel(kit, chunk, [ax, az], [bx, bz], y0, y1, uv, { out = 0.22, mat = 'relief', color = 0x74625a, frameW = 0, rep = 1 } = {}) {
  const S = kit.soup(mat, chunk), F = frame(ax, az, bx, bz); S.color(color); const n = Math.max(1, Math.round(rep));
  for (let i = 0; i < n; i++) { const s0 = (F.L * i) / n, s1 = (F.L * (i + 1)) / n, fr = Math.min(1, rep); const U = rep < 1 ? [uv[0], uv[1], uv[0] + (uv[2] - uv[0]) * fr, uv[3]] : uv; S.quad(F.at(s0, y0, out), F.at(s1, y0, out), F.at(s1, y1, out), F.at(s0, y1, out), U); }
  const flat = [0.1505, 0.0205, 0.1506, 0.0206]; for (const [p, q] of [[[0, y0], [F.L, y0]], [[F.L, y0], [F.L, y1]], [[F.L, y1], [0, y1]], [[0, y1], [0, y0]]]) S.quad(F.at(p[0], p[1], -0.1), F.at(q[0], q[1], -0.1), F.at(q[0], q[1], out), F.at(p[0], p[1], out), flat);
}
/** Free-standing block with relief on chosen sides: faces { S, N, E, W: uv }. Base at y. */
export function carvedBlock(kit, chunk, x, y, z, w, h, d, faces = {}, { rot = 0, color = 0x6a5850, bev = 0.1, mat = 'stone', rmat = 'relief', inset = 0.12, seed = 1 } = {}) {
  const S = kit.soup(mat, chunk), m = M4([x, y, z], [0, rot, 0]); S.color(color, rng(seed)() * 0.2 + 0.9); S.block(w, h, d, bev, m); const c = Math.cos(rot), s = Math.sin(rot), P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], X = w / 2 + 0.005, Z = d / 2 + 0.005;
  const sides = { S: [P(-X + inset, Z), P(X - inset, Z)], E: [P(X, Z - inset), P(X, -Z + inset)], N: [P(X - inset, -Z), P(-X + inset, -Z)], W: [P(-X, -Z + inset), P(-X, Z - inset)] };
  for (const k in faces) panel(kit, chunk, sides[k][0], sides[k][1], y + inset, y + h - inset - bev, faces[k], { out: 0.05, mat: rmat, color });
}
/** Rectangular paving. inside(x,z) keeps a stone; y(x,z) gives the height; magma(x,z) the crack strength of the bed below. */
export function flags(kit, chunk, x0, x1, z0, z1, { seed = 1, size = 2.1, y = () => 0, inside = () => true, tones = TONES, mat = 'floor', jit = 0.035, gap = 0.05, mag = 0, bright = 0.62 } = {}) {
  const S = kit.soup(mat, chunk), r = rng(seed * 13 + 3), rows = Math.round(Math.abs(z1 - z0) / size), dz = (z1 - z0) / rows;
  for (let j = 0; j < rows; j++) { let x = x0; const za = z0 + j * dz, zb = za + dz; while (x < x1 - 0.05) { let w = size * r.range(0.7, 1.5); if (x1 - x - w < size * 0.5) w = x1 - x; const cx = x + w / 2, cz = (za + zb) / 2; if (inside(cx, cz)) stone(S, r, [[x + gap, Math.max(za, zb) - gap], [x + w - gap, Math.max(za, zb) - gap], [x + w - gap, Math.min(za, zb) + gap], [x + gap, Math.min(za, zb) + gap]], y, jit, tones, bright, mag); x += w; } }
}
export function stone(S, r, P, y, jit, tones, bright, mag) {
  const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, dy = r.range(-jit, jit * 0.6), tx = r.range(-1, 1) * jit * 0.35, tz = r.range(-1, 1) * jit * 0.35, H = (p) => y(p[0], p[1]) + dy + (p[0] - cx) * tx + (p[1] - cz) * tz, sh = 0.07; S.color(r.pick(tones), bright * r.range(0.78, 1.16)); S.mag = mag;
  const T = P.map((p) => { const dx = cx - p[0], dz = cz - p[1], l = Math.hypot(dx, dz) || 1, q = [p[0] + (dx / l) * sh, p[1] + (dz / l) * sh]; return [q[0], H(q), q[1]]; }), B = P.map((p) => [p[0], H(p) - 0.16, p[1]]), n = P.length;
  for (let i = 1; i < n - 1; i++) S.tri(T[0], T[i], T[i + 1]); for (let i = 0; i < n; i++) { const k = (i + 1) % n; S.quad(B[i], B[k], T[k], T[i], null, [0.5, 0.5, S.hi * 0.94, S.hi * 0.94]); } S.mag = 0;
}
/** Paving in concentric rings around (0, cz). */
export function ringFlags(kit, chunk, cz, r0, r1, { seed = 1, size = 2.1, y = () => 0, inside = () => true, tones = TONES, mat = 'floor', jit = 0.035, gap = 0.05, mag = 0, bright = 0.62 } = {}) {
  const S = kit.soup(mat, chunk), r = rng(seed * 17 + 5), n = Math.max(1, Math.round((r1 - r0) / size)), dr = (r1 - r0) / n;
  for (let j = 0; j < n; j++) { const a0 = r0 + j * dr, a1 = a0 + dr, m = Math.max(5, Math.round((TAU * (a0 + a1)) / 2 / (size * 1.25))); let ph = r() * TAU; for (let i = 0; i < m; i++) { const g0 = gap / Math.max(a0, 0.5), g1 = gap / a1, u = ph + (i / m) * TAU, v = ph + ((i + 1) / m) * TAU, mid = (u + v) / 2, c = [Math.sin(mid) * (a0 + a1) / 2, cz + Math.cos(mid) * (a0 + a1) / 2]; if (!inside(c[0], c[1])) continue; const p = (a, R) => [Math.sin(a) * R, cz + Math.cos(a) * R]; const P = [p(u + g1, a1 - gap), p(mid, a1 - gap), p(v - g1, a1 - gap)]; if (a0 > 0.2) P.push(p(v - g0, a0 + gap), p(mid, a0 + gap), p(u + g0, a0 + gap)); else P.push(p(mid, 0.02)); stone(S, r, P, y, jit, tones, bright, mag); } }
}
/** Sheet of ground under paving (or bare rock) sampled from a height function, optionally with magma cracks. */
export function sheet(kit, chunk, mat, x0, x1, z0, z1, step, y, paint, magma = () => 0, skip = null) {
  const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round(Math.abs(z1 - z0) / step)), p = [], n = [], c = [], b = [], idx = [], id = [], C = new THREE.Color(), e = 0.2;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; if (skip && skip(x, z)) { id.push(-1); continue; } id.push(p.length / 3); const h = y(x, z), gx = (y(x + e, z) - y(x - e, z)) / (2 * e), gz = (y(x, z + e) - y(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); p.push(x, h, z); n.push(-gx / l, 1 / l, -gz / l); paint(x, z, h, C); c.push(C.r, C.g, C.b); b.push(0, magma(x, z)); }
  const w = nx + 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[j * w + i], d = id[j * w + i + 1], f = id[(j + 1) * w + i], g = id[(j + 1) * w + i + 1]; if (a < 0 || d < 0 || f < 0 || g < 0) continue; if (z1 > z0) idx.push(a, f, d, d, f, g); else idx.push(a, d, f, d, g, f); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('bake', new THREE.Float32BufferAttribute(b, 2)); g.setIndex(idx); kit.add(mat, chunk, g); return g;
}
/** Natural rock face along a polyline (play space on the right, flip = left): ledged, leaning back, topped with a mossy lip. */
export function cliff(kit, chunk, pts, top, bottom, { flip = false, step = 1.15, rows = 10, seed = 1, lip = 9, paint } = {}) {
  const P = []; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) P.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } P.push(pts[pts.length - 1]);
  const N = P.map((_, i) => { let x = 0, z = 0; for (let k = -2; k <= 2; k++) { const a = P[clamp(i + k - 1, 0, P.length - 1)], b = P[clamp(i + k + 1, 0, P.length - 1)]; x += b[1] - a[1]; z += a[0] - b[0]; } const l = Math.hypot(x, z) || 1, s = flip ? -1 : 1; return [(x / l) * s, (z / l) * s]; });
  const p = [], c = [], idx = [], C = new THREE.Color(), R = rows + 3, sd = seed * 7.7;
  P.forEach(([x, z], i) => { const [nx, nz] = N[i], H = top(x, z), y0 = bottom(x, z), LP = typeof lip === 'function' ? lip(x, z) : lip, sq = clamp(LP / 7, 0.3, 1); for (let j = 0; j < R; j++) { let y, o; if (j <= rows) { const t = j / rows; y = y0 + (H - y0) * t; const led = Math.floor(t * 5 + fbm3(x * 0.12, 1, z * 0.12, 2) * 1.2) * 0.42; o = Math.max(0, led + t * t * 0.9 + (fbm3(x * 0.33 + sd, y * 0.5, z * 0.33, 4) + 0.35) * 1.9 * (0.4 + t)); } else { const q = (j - rows) / 2; o = 1.9 * sq + q * LP; y = H + fbm3(x * 0.2 + q, 7, z * 0.2, 2) * 0.8 - q * q * 1.2 + 0.35; } if (j <= rows) o *= sq;
      const jx = j <= rows ? fbm3(x * 0.6, y * 0.6, z * 0.6 + sd, 2) * 0.35 : 0; p.push(x + nx * o - nz * jx, y, z + nz * o + nx * jx); paint(x, y, z, j <= rows ? j / rows : 1.2, C); c.push(C.r, C.g, C.b); } });
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; if (flip) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); kit.add('rock', chunk, g); return { P, N };
}
/** Stone brazier: tripod of claws under a wide bowl. Adds its flame and light. y = floor. */
export function brazier(kit, chunk, x, y, z, s = 1, light = {}) {
  const S = kit.soup('stone', chunk).color(0x3a2e2c); S.drum(x, z, y, y + 0.28 * s, 0.55 * s, 0.5 * s, 8); S.drum(x, z, y + 0.28 * s, y + 0.95 * s, 0.24 * s, 0.2 * s, 8, { cap: false }); S.drum(x, z, y + 0.9 * s, y + 1.4 * s, 0.3 * s, 0.78 * s, 10, { cap: false }); S.color(0x55423a).drum(x, z, y + 1.4 * s, y + 1.52 * s, 0.82 * s, 0.8 * s, 10, { cap: false }); S.color(0xff8030, 2).drum(x, z, y + 1.3 * s, y + 1.36 * s, 0.7 * s, 0.7 * s, 10);
  kit.fire(x, y + 1.36 * s, z, 1.05 * s, light);
}
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; export { sub3 };
