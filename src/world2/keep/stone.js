// Masonry: every stone is modelled. A wall is laid course by course from separate blocks with rounded, chipped edges, open joints and their own tone, on any surface (flat, round, vaulted).
// Two versions of each stretch are written: a detailed one near the player and a light one beyond (see Mason.cull). Geometry is packed: 20 bytes per vertex.
import * as THREE from 'three';
import { rng, noise3, clamp, smoothstep } from '../../core/util.js';
import { sortCells, throughDoors } from './snug.js';
const CELL = 22, BOTH = [0, 1], FLAT = [2]; // level of detail bins: 0 near, 1 far, 2 the same at any distance
const MIX = { stone: 'stoneD', stoneM: 'stone', paving: 'paving' }; // the odd replacement block
class Buf {
  constructor() { this.cap = 2048; this.n = 0; this.p = new Float32Array(this.cap * 3); this.nr = new Int8Array(this.cap * 4); this.c = new Uint8Array(this.cap * 4); this.ic = 6144; this.i = 0; this.idx = new Uint32Array(this.ic); }
  room(v, i) { if (this.n + v > this.cap) { this.cap = Math.max(this.cap * 2, this.n + v); const g = (A, k, T) => { const q = new T(this.cap * k); q.set(A); return q; }; this.p = g(this.p, 3, Float32Array); this.nr = g(this.nr, 4, Int8Array); this.c = g(this.c, 4, Uint8Array); } if (this.i + i > this.ic) { this.ic = Math.max(this.ic * 2, this.i + i); const q = new Uint32Array(this.ic); q.set(this.idx); this.idx = q; } }
  v(x, y, z, nx, ny, nz, r, g, b, a) { const n = this.n++, o = n * 3, q = n * 4; this.p[o] = x; this.p[o + 1] = y; this.p[o + 2] = z; this.nr[q] = nx * 127; this.nr[q + 1] = ny * 127; this.nr[q + 2] = nz * 127; this.c[q] = r > 1 ? 255 : r * 255; this.c[q + 1] = g > 1 ? 255 : g * 255; this.c[q + 2] = b > 1 ? 255 : b * 255; this.c[q + 3] = a; return n; }
  t(a, b, c) { this.idx[this.i++] = a; this.idx[this.i++] = b; this.idx[this.i++] = c; }
  sphere() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.subarray(0, this.n * 3), 3)); g.computeBoundingSphere(); return g.boundingSphere; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, this.n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nr.slice(0, this.n * 4), 4, true)); g.setAttribute('color', new THREE.BufferAttribute(this.c.slice(0, this.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(this.n > 65535 ? this.idx.slice(0, this.i) : new Uint16Array(this.idx.subarray(0, this.i)), 1)); g.computeBoundingSphere(); return g; }
}
/** A chunk cut into pieces of about 7 m, so the parts beside and behind the camera are not drawn. */
function pieces(b, whole) {
  if (whole || b.i < 1200) return [b.geometry()]; const { index, cells } = sortCells(b.idx, b.i, b.p, CELL / 3), out = [], to = new Int32Array(b.n).fill(-1), mark = new Int32Array(b.n).fill(-1); let q = null, id = 0;
  const end = () => { out.push(q.geometry()); q = null; }; for (const c of cells) { if (!q) { q = new Buf(); id++; } q.room(c.n * 3, c.n * 3); for (let t = c.start; t < c.start + c.n * 3; t++) { const v = index[t]; if (mark[v] !== id) { mark[v] = id; to[v] = q.n; const o = q.n * 3, w = q.n * 4; for (let k = 0; k < 3; k++) q.p[o + k] = b.p[v * 3 + k]; for (let k = 0; k < 4; k++) { q.nr[w + k] = b.nr[v * 4 + k]; q.c[w + k] = b.c[v * 4 + k]; } q.n++; } q.idx[q.i++] = to[v]; } end(); } return out;
}
// scratch for one block face
const MX = 40, GX = new Float64Array(MX * MX), GY = new Float64Array(MX * MX), GZ = new Float64Array(MX * MX), GK = new Float64Array(MX * MX), us = new Float64Array(MX), vs = new Float64Array(MX), ud = new Int8Array(MX), vd = new Int8Array(MX), P = [0, 0, 0], T = [1, 1, 1];

/** Straight wall from (ax, az) to (bx, bz): the visible side is on the right when walking from a to b. lean: metres it steps back per metre of height. */
export const flat = (ax, az, bx, bz, y0 = 0, lean = 0) => { const l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, nx = -dz, nz = dx, m = (u, v, d, o) => { const q = d - v * lean; o[0] = ax + dx * u + nx * q; o[1] = y0 + v; o[2] = az + dz * u + nz * q; }; m.len = l; return m; };
/** Round wall seen from outside (or from inside with inward = true). u runs along the circumference from angle a0 (0 = +x, grows toward +z). lean as above. */
export const round = (cx, cz, r, y0 = 0, { a0 = 0, inward = false, lean = 0 } = {}) => { const s = inward ? 1 : -1; const m = (u, v, d, o) => { const a = a0 + (s * u) / r, R = inward ? r - d + v * lean : r + d - v * lean; o[0] = cx + Math.cos(a) * R; o[1] = y0 + v; o[2] = cz + Math.sin(a) * R; }; m.len = Math.PI * 2 * r; m.at = (a) => (((a - a0) * s) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) * r; return m; };
/** Horizontal paving: u along +x, v along -z, facing up. y(x, z) optional. */
export const floorMap = (x0, z0, y) => { const f = typeof y === 'function' ? y : null; return (u, v, d, o) => { o[0] = x0 + u; o[2] = z0 - v; o[1] = (f ? f(x0 + u, z0 - v) : y) + d; }; };
/** Surface swept along a profile: pts [[a, y], ...] in the plane across `axis` ('x' or 'z'); u follows the profile, v runs along the axis from s0 (dir +1 / -1). Faces the inside of the curve when flip is false. */
export function sweep(pts, axis, s0, dir = 1, flip = false) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const n = pts.length, sg = flip ? -1 : 1;
  const m = (u, v, d, o) => { let i = 1; const q = clamp(u, 0, L[n - 1]); while (i < n - 1 && L[i] < q) i++; const a = pts[i - 1], b = pts[i], l = L[i] - L[i - 1], t = (u - L[i - 1]) / l, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, A = a[0] + tx * t * l - ty * d * sg, Y = a[1] + ty * t * l + tx * d * sg, S = s0 + dir * v; if (axis === 'z') { o[0] = A; o[2] = S; } else { o[2] = A; o[0] = S; } o[1] = Y; };
  m.len = L[n - 1]; m.L = L; return m;
}
/** Arch profile from (a0, y) up and over to (a1, y). point: 0 round, 1 sharply pointed. */
export function archPts(a0, a1, y, { point = 0.5, n = 16, rise = null } = {}) {
  const w = Math.abs(a1 - a0), s = Math.sign(a1 - a0), r = (w / 2) * (1 + point), h = Math.sqrt(r * r - (r - w / 2) ** 2), k = rise ? rise / h : 1, out = [], th = Math.acos((r - w / 2) / r); for (let i = 0; i <= n; i++) { const t = (i / n) * th; out.push([a0 + s * (r - Math.cos(t) * r), y + Math.sin(t) * r * k]); } for (let i = n - 1; i >= 0; i--) { const t = (i / n) * th; out.push([a1 - s * (r - Math.cos(t) * r), y + Math.sin(t) * r * k]); } return out;
}
/** Half width of an opening h metres above its foot: spring = height where the curve starts. */
const holeHalf = (H, h) => { if (h < 0 || h > H.h) return 0; const w = H.w / 2; if (H.kind === 'rect' || h <= H.spring) return w; const r = w * (1 + (H.point ?? 0.5)), rise = Math.sqrt(r * r - (r - w) ** 2), y = ((h - H.spring) / (H.h - H.spring)) * rise; return Math.max(0, Math.sqrt(Math.max(0, r * r - y * y)) - (r - w)); };

export class Mason {
  constructor(ctx) { this.ctx = ctx; this.bins = new Map(); this.chunks = []; this.paint = null; this.zone = 'ward'; this.occ = null; this.blocks = 0; this.near = 26; this.nooks = []; }
  buf(mat, x, z, lod) { const k = `${this.zone}|${mat}|${Math.floor(x / CELL)},${Math.floor(z / CELL)}|${lod}`; let b = this.bins.get(k); if (!b) { this.bins.set(k, (b = new Buf())); b.zone = this.zone; b.mat = mat; b.lod = lod; b.key = k.slice(0, -2); } return b; }

  /** One stone face on a map, between u0..u1 and v0..v1. */
  face(map, u0, u1, v0, v1, o) {
    const w = u1 - u0, h = v1 - v0; if (w < 0.05 || h < 0.05) return; const r = o.r, mat = o.mat, bev = Math.min(o.bevel ?? 0.05, w * 0.22, h * 0.22), gap = o.gap ?? 0.014, out = (o.out ?? 0.045) * (r() * 2 - 1) + (o.lift ?? 0), tu = (r() - 0.5) * (o.tilt ?? 0.03), tv = (r() - 0.5) * (o.tilt ?? 0.03), rough = o.rough ?? 0.028, seed = r() * 90, off = (r() * 255) | 0;
    map((u0 + u1) / 2, (v0 + v1) / 2, 0, P); const cx = P[0], cy = P[1], cz = P[2]; this.blocks++;
    // tone: every stone comes from a different bed of the quarry
    const tone = (o.tone ?? 0.62) * (0.78 + 0.44 * r()) * (r() < 0.08 ? 0.62 : 1), warm = (r() - 0.5) * 0.12; const cr = tone * (1 + warm), cg = tone, cb = tone * (1 - warm * 0.9);
    // broken corners and edges: planes that cut across the face
    const cuts = []; const nc = o.chips ?? 0.32; for (let i = 0; i < 4; i++) if (r() < nc) cuts.push([i & 1 ? 1 : 0, i & 2 ? 1 : 0, r.range(0.12, 0.42) * Math.min(1, w), r.range(0.1, 0.36) * Math.min(1, h * 1.3), r.range(0.05, 0.16)]); if (r() < nc * 0.8) cuts.push([r.range(0.15, 0.85), r() < 0.7 ? 1 : 0, r.range(0.12, 0.3), r.range(0.05, 0.16), r.range(0.05, 0.13)]);
    const wu = o.wave ?? 0.02;
    for (const lod of o.lod0 ? FLAT : BOTH) {
      const hi = lod === 0; let nu, nv; if (hi) { const s = o.step ?? 0.36; nu = Math.max(1, Math.min(9, Math.round(w / s))); nv = Math.max(1, Math.min(7, Math.round(h / s))); } else { nu = o.curve ? Math.max(1, Math.round(w / o.curve)) : 1; nv = 1; }
      let a = 0, b = 0; const put = (A, D, k, x0, x1, n) => { A[0] = x0 + gap; D[0] = 0; let q = 1; if (hi) { A[q] = x0 + gap; D[q++] = 1; } for (let i = 0; i <= n; i++) { A[q] = x0 + gap + bev + ((x1 - x0 - 2 * (gap + bev)) * i) / n; D[q++] = 2; } if (hi) { A[q] = x1 - gap; D[q++] = 1; } A[q] = x1 - gap; D[q++] = 0; return q; };
      a = put(us, ud, 0, u0, u1, nu); b = put(vs, vd, 0, v0, v1, nv);
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
        let u = us[i], v = vs[j]; const e = Math.min(ud[i], vd[j]); let d = out + tu * (u - (u0 + u1) / 2) + tv * (v - (v0 + v1) / 2), k = e === 0 ? 0.2 : e === 1 ? 0.62 : 1; let cut = 0;
        if (e === 2 || !hi) { if (hi) d += noise3(u * 2.1 + seed, v * 2.1, seed) * rough + noise3(u * 6.3 + seed, v * 6.3, seed) * rough * 0.4; } if (e === 1) d -= bev * 0.55;
        if (hi && e > 0) for (const c of cuts) { const q = 1 - Math.abs(u - (u0 + c[0] * w)) / c[2] - Math.abs(v - (v0 + c[1] * h)) / c[3]; if (q > 0) { const z = Math.min(q, 0.7) * c[4] * 1.5; if (z > cut) cut = z; } } if (cut > 0) { d -= cut; k = Math.max(k * 0.95, 0.55) * 1.12; }
        if (e < 2) { const s = hi ? wu : wu * 0.5; if (i <= 1 || i >= a - 2) u += noise3(v * 1.9, seed, 3) * s * 1.6; if (j <= 1 || j >= b - 2) v += noise3(u * 1.9, seed, 7) * s * 1.6; } if (e === 0) d -= o.deep ?? 0.13;
        map(u, v, d, P); const q = j * MX + i; GX[q] = P[0]; GY[q] = P[1]; GZ[q] = P[2]; GK[q] = k;
      }
      const B = this.buf(mat, cx, cz, lod); B.room(a * b, (a - 1) * (b - 1) * 6); const base = B.n;
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) {
        const q = j * MX + i, l = i > 0 ? q - 1 : q, R = i < a - 1 ? q + 1 : q, dn = j > 0 ? q - MX : q, up = j < b - 1 ? q + MX : q; let ax = GX[R] - GX[l], ay = GY[R] - GY[l], az = GZ[R] - GZ[l], bx = GX[up] - GX[dn], by = GY[up] - GY[dn], bz = GZ[up] - GZ[dn]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        T[0] = cr; T[1] = cg; T[2] = cb; if (this.paint) this.paint(GX[q], GY[q], GZ[q], ny / ln, T); const k = GK[q]; B.v(GX[q], GY[q], GZ[q], nx / ln, ny / ln, nz / ln, T[0] * k, T[1] * k, T[2] * k, off);
      }
      for (let j = 0; j < b - 1; j++) for (let i = 0; i < a - 1; i++) { const q = base + j * a + i; B.t(q, q + 1, q + a + 1); B.t(q, q + a + 1, q + a); }
    }
  }
  /**
   * Lay a wall. map from flat / round / sweep / floorMap; len x height metres.
   *  top: height or fn(u) for broken tops. holes: [{ u, w, h, spring, kind: 'arch' | 'rect', v0 }]. course / block: [min, max] stone sizes. occ: true writes light blockers for every stone.
   *  gone: fn(u, v) -> true leaves a stone out. backing: false skips the dark core behind the joints. hiTop: detail only below this height.
   */
  wall(map, len, height, o = {}) {
    const r = rng(o.seed ?? Math.round(len * 31 + height * 7)), courses = rng(o.courseSeed ?? 5), [c0, c1] = o.course ?? [0.55, 0.95], [b0, b1] = o.block ?? [0.8, 1.9], u00 = o.u0 ?? 0, top = typeof o.top === 'function' ? o.top : null, holes = o.holes || [], F = { mat: 'stone', ...o, r }, bond = o.bond ?? 0; let v = o.v0 ?? 0, row = 0;
    const rows = []; while (v < height - 0.12) { let h = courses.range(c0, c1); if (height - v - h < c0 * 0.6) h = height - v; rows.push([v, h]); v += h; }
    const plain = o.mat === 'paving' || o.occ || o.mix === 0 || o.relief === false, sd = ((o.seed ?? len) * 1.37) % 50, big = o.big ?? (o.mat === 'paving' || o.occ || o.curve ? 0 : 0.13), cut = (spans, a, b) => { const n = []; for (const s of spans) { if (b <= s[0] || a >= s[1]) { n.push(s); continue; } if (a - s[0] > 0.12) n.push([s[0], a]); if (s[1] - b > 0.12) n.push([b, s[1]]); } return n; }; let taken = [];
    for (; row < rows.length; row++) {
      const h = rows[row][1], mid = rows[row][0] + h * 0.5, next = rows[row + 1], held = taken; v = rows[row][0]; taken = []; let spans = [[u00, u00 + len]]; for (const t of held) spans = cut(spans, t[0], t[1]);
      for (const H of holes) { const q = holeHalf(H, mid - (H.v0 ?? 0)); if (q > 0) spans = cut(spans, H.u - q, H.u + q); }
      for (const s of spans) { let u = s[0], first = true; while (u < s[1] - 0.02) { let w = r.range(b0, b1) * (first && row % 2 ? 0.6 : 1); first = false; if (s[1] - u - w < b0 * 0.55) w = s[1] - u; if (w > b1 * 1.35) w = (s[1] - u) / 2; const um = u + w / 2; let hh = h; if (top) { const t = top(um); if (mid > t) { u += w; continue; } } if (o.gone && o.gone(um, mid, r)) { u += w; continue; }
        if (big && next && w > 0.7 && r() < big && next[0] + next[1] / 2 < (top ? top(um) : 1e9) && !(o.gone && o.gone(um, next[0] + next[1] / 2, r)) && !holes.some((H) => Math.abs(H.u - um) < holeHalf(H, next[0] + next[1] / 2 - (H.v0 ?? 0)) + w / 2 + 0.05)) { hh = h + next[1]; taken.push([u, u + w]); }
        const reg = plain ? 0 : smoothstep(0.2, 0.42, noise3(um * 0.1 + sd, mid * 0.14, sd * 1.7)), odd = plain ? 1 : r(); F.lift = (o.lift ?? 0) + (odd < 0.035 ? 0.09 : odd < 0.065 ? -0.17 : 0); // older repairs in other stone; blocks that slipped out or in
        F.mat = o.mix !== 0 && r() < (o.mix ?? 0.1) + 0.72 * reg ? MIX[o.mat ?? 'stone'] || o.mat : o.mat ?? 'stone'; F.lod0 = o.hiTop !== undefined && v > o.hiTop ? 1 : o.lod0 ?? 0; this.face(map, u, u + w, v, v + hh, F); if (o.occ && this.occ) this.quadOcc(map, u, u + w, v, v + hh, o.occDepth ?? 0.05); if (o.backing !== false) this.back(map, u, u + w, v, v + hh, o); u += w; } }
    }
    return this;
  }
  quadOcc(map, u0, u1, v0, v1, d) { const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], e = [0, 0, 0]; map(u0, v0, -d, a); map(u1, v0, -d, b); map(u1, v1, -d, c); map(u0, v1, -d, e); this.occ.quad(a, b, c, e); }
  /**
   * Cyclopean facing: big fitted stones of 1.5 to 5 m with stepped, slanted joints. No courses. Same maps, holes, top and gone as wall().
   * The surface is a grid of small cells (u x v metres) shared out between stones: rectangles of random size first, then leftovers and corners are given to a neighbour, which makes the notches; the grid itself is bent, which makes the slants.
   * It is watertight, so nothing is needed behind it. size: [min cells wide, max wide, max high]. deep: joint depth. edge: width of the worn edge. moss: green in the joints 0..1.
   */
  mega(map, len, height, o = {}) {
    const r = rng(o.seed ?? Math.round(len * 31 + height * 7 + 1)), nu = Math.max(1, Math.round(len / (o.u ?? 1))), nv = Math.max(1, Math.round(height / (o.v ?? 0.85))), du = len / nu, dv = height / nv, own = new Int32Array(nu * nv).fill(-1), top = typeof o.top === 'function' ? o.top : null, holes = o.holes || [], sd = r() * 60;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u = (i + 0.5) * du, v = (j + 0.5) * dv; if ((top && v > top(u)) || holes.some((H) => Math.abs(H.u - u) < H.w / 2 && v > (H.v0 ?? 0) && v < (H.v0 ?? 0) + H.h) || (o.gone && o.gone(u, v, r))) own[i + nu * j] = -2; }
    const [w0, w1, h1] = o.size ?? [2, 5, 3], S = []; const free = (i, j) => i < nu && j < nv && own[i + nu * j] === -1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (!free(i, j)) continue; const W = r.int ? r.int(w0, w1) : w0 + Math.floor(r() * (w1 - w0 + 1)), H = 1 + Math.floor(Math.pow(r(), 0.7) * h1); let w = 1; while (w < W && free(i + w, j)) w++; if (free(i + w, j) && !free(i + w + 1, j) && w < w1) w++; let h = 1; for (; h < H; h++) { let ok = true; for (let k = 0; k < w && ok; k++) ok = free(i + k, j + h); if (!ok) break; } const id = S.length; for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) own[i + a + nu * (j + b)] = id; S.push({ n: w * h }); }
    const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]], at = (i, j) => (i < 0 || j < 0 || i >= nu || j >= nv ? -3 : own[i + nu * j]);
    const count = (i, j, id) => { let c = 0; for (const [a, b] of NB) if (at(i + a, j + b) === id) c++; return c; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const id = own[i + nu * j]; if (id < 0) continue; const small = S[id].n <= 2, corner = !small && S[id].n > 3 && count(i, j, id) === 2 && r() < (o.notch ?? 0.16); if (!small && !corner) continue; if (corner && !((at(i - 1, j) === id) !== (at(i + 1, j) === id) && (at(i, j - 1) === id) !== (at(i, j + 1) === id))) continue; const k0 = (r() * 4) | 0; for (let q = 0; q < 4; q++) { const [a, b] = NB[(k0 + q) % 4], n = at(i + a, j + b); if (n < 0 || n === id || S[n].n > 13) continue; own[i + nu * j] = n; S[n].n++; S[id].n--; break; } }
    // bent grid
    const vu = new Float32Array((nu + 1) * (nv + 1)), vv = new Float32Array((nu + 1) * (nv + 1)), jt = o.jitter ?? 1; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = i + (nu + 1) * j; vu[q] = i * du + (i && i < nu ? du * jt * (0.34 * noise3(i * 0.55 + sd, j * 0.9, 1) + 0.12 * (r() - 0.5)) : 0); vv[q] = j * dv + (j && j < nv ? dv * jt * (0.34 * noise3(i * 0.62, j * 0.7 + sd, 5) + 0.14 * (r() - 0.5)) : 0); }
    const cells = S.map(() => []); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const id = own[i + nu * j]; if (id >= 0) cells[id].push(i, j); }
    const deep = o.deep ?? 0.16, edge = o.edge ?? 0.1, puff = o.puff ?? 0.05, rough = o.rough ?? 0.035, mossK = o.moss ?? 0.8, out = o.out ?? 0.07, tilt = o.tilt ?? 0.035, base = o.mat ?? 'stone', LW = nu * 3 + 1, stamp = this.stamp && this.stamp.length >= LW * (nv * 3 + 1) ? this.stamp : (this.stamp = new Int32Array(LW * (nv * 3 + 1))), mark = this.mark && this.mark.length >= stamp.length ? this.mark : (this.mark = new Int32Array(stamp.length)); this.gen ||= 1;
    for (let id = 0; id < S.length; id++) {
      const C = cells[id]; if (!C.length) continue; let cu = 0, cv = 0; for (let q = 0; q < C.length; q += 2) { cu += C[q] + 0.5; cv += C[q + 1] + 0.5; } cu *= (du * 2) / C.length; cv *= (dv * 2) / C.length; map(cu, cv, 0, P); const cx = P[0], cz = P[2]; this.blocks++;
      const lift = out * (r() * 2 - 1) + (o.lift ?? 0) + (r() < 0.05 ? -0.12 : 0), tu = (r() - 0.5) * tilt, tv = (r() - 0.5) * tilt, seed = r() * 90, off = (r() * 255) | 0, tone = (o.tone ?? 0.62) * (0.8 + 0.4 * r()) * (r() < 0.07 ? 0.7 : 1), warm = (r() - 0.5) * 0.1, cr = tone * (1 + warm), cb = tone * (1 - warm), reg = noise3(cu * 0.1 + sd, cv * 0.14, sd), mat = o.mix !== 0 && r() < (o.mix ?? 0.06) + 0.6 * smoothstep(0.25, 0.45, reg) ? MIX[base] || base : base, flatOnly = o.lod0 || (o.hiTop !== undefined && cv > o.hiTop);
      for (const lod of flatOnly ? FLAT : BOTH) {
        const hi = lod === 0, B = this.buf(mat, cx, cz, lod), nc = C.length / 2; B.room(nc * (hi ? 16 : 8), nc * (hi ? 54 : 12)); const g = ++this.gen, first = B.n; let i0 = B.i;
        const vert = (i, j, s, t, dark) => { // s, t: 0..3 along the cell
          const k = (i * 3 + s) + LW * (j * 3 + t); if (hi && mark[k] === g) return stamp[k];
          const L = at(i - 1, j) !== id, R = at(i + 1, j) !== id, D = at(i, j - 1) !== id, U = at(i, j + 1) !== id, a = i + (nu + 1) * j, b = a + nu + 1, wob = hi ? 1 + 0.7 * noise3(i * 1.7 + s * 0.6 + seed, j * 1.7 + t * 0.6, seed) : 1, eu = (edge * wob) / du, ev = (edge * wob) / dv; let fs = s / 3, ft = t / 3;
          if (hi) { if (s === 1) fs = L ? eu : 0.33; else if (s === 2) fs = R ? 1 - eu : 0.67; if (t === 1) ft = D ? ev : 0.33; else if (t === 2) ft = U ? 1 - ev : 0.67; } else if (!dark) { if (s === 0 && L) fs = eu * 0.5; else if (s === 3 && R) fs = 1 - eu * 0.5; if (t === 0 && D) ft = ev * 0.5; else if (t === 3 && U) ft = 1 - ev * 0.5; }
          const u = (vu[a] * (1 - fs) + vu[a + 1] * fs) * (1 - ft) + (vu[b] * (1 - fs) + vu[b + 1] * fs) * ft, v = (vv[a] * (1 - fs) + vv[a + 1] * fs) * (1 - ft) + (vv[b] * (1 - fs) + vv[b + 1] * fs) * ft;
          // how far from the outline of this stone: 0 on the joint, 1 on the shoulder, 2 inside
          let e = 2; if (hi) { const el = L ? (s < 2 ? s : 2) : 2, er = R ? (s > 1 ? 3 - s : 2) : 2, ed = D ? (t < 2 ? t : 2) : 2, eU = U ? (t > 1 ? 3 - t : 2) : 2; e = Math.min(el, er, ed, eU); if (e === 1 && Math.min(el, er) === 1 && Math.min(ed, eU) === 1) e = 0.55; const sx = s === 0 ? -1 : s === 3 ? 1 : 0, ty = t === 0 ? -1 : t === 3 ? 1 : 0; if (e === 2 && sx && ty && at(i + sx, j + ty) !== id) e = 0; } else if (dark) e = 0;
          let d = lift + tu * (u - cu) + tv * (v - cv), q = 1; if (e === 0) { d = -deep; q = 0.3; } else if (e < 1.5) { d -= e < 0.9 ? 0.055 : 0.018; q = e < 0.9 ? 0.72 : 0.92; } else d += puff; if (hi && e > 0) d += noise3(u * 1.1 + seed, v * 1.1, seed) * rough * 1.6 + noise3(u * 3.1 + seed, v * 3.1, seed) * rough;
          if (o.relief) d += o.relief(u, v) * (e === 0 ? 0.6 : 1);
          map(u, v, d, P); T[0] = cr; T[1] = tone; T[2] = cb; const X = P[0], Y = P[1], Z = P[2]; map(u, v, d + 1, P); const nx = P[0] - X, ny = P[1] - Y, nz = P[2] - Z, ln = Math.hypot(nx, ny, nz) || 1; if (this.paint) this.paint(X, Y, Z, ny / ln, T);
          if (mossK) { const g2 = mossK * smoothstep(-0.12, 0.3, noise3(X * 0.21 + 9, Y * 0.21, Z * 0.21) + (e < 1 ? 0.24 : e < 1.5 ? 0.12 : -0.05)); if (g2 > 0) { const w = g2 * (e < 1.5 ? 0.95 : 0.55), G = 0.3 * T[0] + 0.55 * T[1] + 0.15 * T[2]; T[0] += (G * 0.62 - T[0]) * w; T[1] += (G * 0.98 - T[1]) * w; T[2] += (G * 0.3 - T[2]) * w; if (e === 0) q += 0.25 * g2; } }
          const n = B.v(X, Y, Z, nx / ln, ny / ln, nz / ln, T[0] * q, T[1] * q, T[2] * q, off); if (hi) { mark[k] = g; stamp[k] = n; } return n; };
        const flip = o.flip;
        for (let c = 0; c < C.length; c += 2) { const i = C[c], j = C[c + 1]; if (hi) for (let t = 0; t < 3; t++) for (let s = 0; s < 3; s++) { const a = vert(i, j, s, t), b = vert(i, j, s + 1, t), cc = vert(i, j, s + 1, t + 1), d = vert(i, j, s, t + 1); if (flip) { B.t(a, cc, b); B.t(a, d, cc); } else if ((s + t) & 1) { B.t(a, b, d); B.t(b, cc, d); } else { B.t(a, b, cc); B.t(a, cc, d); } } else for (const dark of at(i - 1, j) !== id || at(i + 1, j) !== id || at(i, j - 1) !== id || at(i, j + 1) !== id ? [true, false] : [false]) { const a = vert(i, j, 0, 0, dark), b = vert(i, j, 3, 0, dark), cc = vert(i, j, 3, 3, dark), d = vert(i, j, 0, 3, dark); if (flip) { B.t(a, cc, b); B.t(a, d, cc); } else { B.t(a, b, cc); B.t(a, cc, d); } } }
        if (hi) { // smooth normals inside one stone, sharp between stones
          const n = B.n - first, N = this.nrm && this.nrm.length >= n * 3 ? this.nrm : (this.nrm = new Float32Array(Math.max(4096, n * 3))); N.fill(0, 0, n * 3); const p = B.p, ix = B.idx; for (let q = i0; q < B.i; q += 3) { const a = ix[q] * 3, b = ix[q + 1] * 3, c = ix[q + 2] * 3, ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2], bx = p[c] - p[a], by = p[c + 1] - p[a + 1], bz = p[c + 2] - p[a + 2], X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx; for (const w of [a, b, c]) { const k = w - first * 3; N[k] += X; N[k + 1] += Y; N[k + 2] += Z; } }
          for (let q = 0; q < n; q++) { const l = Math.hypot(N[q * 3], N[q * 3 + 1], N[q * 3 + 2]) || 1, k = (first + q) * 4; B.nr[k] = (N[q * 3] / l) * 127; B.nr[k + 1] = (N[q * 3 + 1] / l) * 127; B.nr[k + 2] = (N[q * 3 + 2] / l) * 127; }
        }
      }
      if (o.occ && this.occ) for (let c = 0; c < C.length; c += 2) this.quadOcc(map, C[c] * du, (C[c] + 1) * du, C[c + 1] * dv, (C[c + 1] + 1) * dv, o.occDepth ?? 0.05);
      if (this.nooks && !o.noNook && r() < 0.5) { const q = ((r() * C.length) / 2) | 0, i = C[q * 2], j = C[q * 2 + 1], a = i + (nu + 1) * j; map(vu[a], vv[a], -deep * 0.5, P); const x = P[0], y = P[1], z = P[2]; map(vu[a], vv[a], 1, P); this.nooks.push([x, y, z, P[0] - x, P[1] - y, P[2] - z, this.zone]); }
    }
    return this;
  }
  /** Dark mortar behind the joints. */
  back(map, u0, u1, v0, v1, o) { const n = o.curve ? Math.max(1, Math.round((u1 - u0) / o.curve)) : 1, d = -(o.deep ?? 0.13) + 0.02; map((u0 + u1) / 2, (v0 + v1) / 2, d, P); const cx = P[0], cz = P[2]; for (const lod of o.lod0 || (o.hiTop !== undefined && v0 > o.hiTop) ? FLAT : BOTH) { const B = this.buf(o.mat ?? 'stone', cx, cz, lod); B.room((n + 1) * 2, n * 6); const s = B.n; for (let i = 0; i <= n; i++) for (const v of [v0, v1]) { const u = u0 + ((u1 - u0) * i) / n; map(u, v, d, P); const x = P[0], y = P[1], z = P[2]; map(u, v, d + 1, P); B.v(x, y, z, P[0] - x, P[1] - y, P[2] - z, 0.085, 0.08, 0.072, 7); } for (let i = 0; i < n; i++) { const q = s + i * 2; B.t(q, q + 2, q + 3); B.t(q, q + 3, q + 1); } } }

  /** Free stone: a rounded, chipped box. m: Matrix4 (box centred on its origin), size sx x sy x sz. n: subdivisions per face. skip: bit mask of hidden faces (1 -x, 2 +x, 4 -y, 8 +y, 16 -z, 32 +z). warp(x,y,z) optional. */
  box(m, sx, sy, sz, o = {}) {
    const r = o.r || (this.r ||= rng(99)), hx = sx / 2, hy = sy / 2, hz = sz / 2, bev = Math.min(o.bevel ?? 0.05, hx * 0.5, hy * 0.5, hz * 0.5), rough = o.rough ?? 0.025, seed = r() * 90, off = (r() * 255) | 0, e = m.elements, mat = o.mat ?? 'stone', skip = o.skip ?? 0, zx = e[12], zz = e[14];
    const tone = (o.tone ?? 0.62) * (0.8 + 0.4 * r()), warm = (r() - 0.5) * 0.12, cr = tone * (1 + warm), cg = tone, cb = tone * (1 - warm); this.blocks++;
    const cuts = []; const nc = o.chips ?? 0.4; for (let i = 0; i < 8; i++) if (r() < nc) { const a = i & 1 ? 1 : -1, b = i & 2 ? 1 : -1, c = i & 4 ? 1 : -1; let x = a * r.range(0.4, 1), y = b * r.range(0.4, 1), z = c * r.range(0.4, 1); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; cuts.push([x, y, z, Math.abs(x) * hx + Math.abs(y) * hy + Math.abs(z) * hz - r.range(0.06, 0.2) * Math.min(1, Math.min(sx, sy, sz) * 1.6) * (o.chip ?? 1)]); }
    for (const lod of o.lod0 ? FLAT : BOTH) {
      const hi = lod === 0, s = o.step ?? 0.4, B = this.buf(mat, zx, zz, lod);
      for (let f = 0; f < 6; f++) { if (skip & (1 << f)) continue; const ax = f >> 1, sg = f & 1 ? 1 : -1, A = [hx, hy, hz], iu = (ax + 1) % 3, iv = (ax + 2) % 3, hu = A[iu], hv = A[iv], nu = hi ? Math.max(1, Math.min(8, Math.round((hu * 2) / s))) : 1, nv = hi ? Math.max(1, Math.min(8, Math.round((hv * 2) / s))) : 1, cu = hi ? nu + 3 : 2, cv = hi ? nv + 3 : 2; B.room(cu * cv, (cu - 1) * (cv - 1) * 6); const base = B.n;
        for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) {
          const cU = hi ? (i === 0 ? -hu : i === cu - 1 ? hu : -hu + bev + ((2 * (hu - bev)) * (i - 1)) / nu) : i ? hu : -hu, cV = hi ? (j === 0 ? -hv : j === cv - 1 ? hv : -hv + bev + ((2 * (hv - bev)) * (j - 1)) / nv) : j ? hv : -hv; const p = [0, 0, 0]; p[ax] = sg * A[ax]; p[iu] = cU; p[iv] = cV; let [x, y, z] = p, nx = 0, ny = 0, nz = 0, k = 1;
          if (hi) { const qx = clamp(x, -hx + bev, hx - bev), qy = clamp(y, -hy + bev, hy - bev), qz = clamp(z, -hz + bev, hz - bev); nx = x - qx; ny = y - qy; nz = z - qz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const d = bev + noise3(x * 2.2 + seed, y * 2.2, z * 2.2) * rough + noise3(x * 6 + seed, y * 6, z * 6) * rough * 0.4; x = qx + nx * d; y = qy + ny * d; z = qz + nz * d; if (l < bev * 1.6 && (i === 0 || j === 0 || i === cu - 1 || j === cv - 1)) k = 0.92; }
          else { p.fill(0); p[ax] = sg; [nx, ny, nz] = p; }
          for (const c of cuts) { const t = x * c[0] + y * c[1] + z * c[2] - c[3]; if (t > 0) { x -= c[0] * t; y -= c[1] * t; z -= c[2] * t; if (hi) { nx = c[0]; ny = c[1]; nz = c[2]; k = 1.12; } } }
          if (o.warp) { P[0] = x; P[1] = y; P[2] = z; o.warp(P); x = P[0]; y = P[1]; z = P[2]; }
          const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; let a = e[0] * nx + e[4] * ny + e[8] * nz, b = e[1] * nx + e[5] * ny + e[9] * nz, c = e[2] * nx + e[6] * ny + e[10] * nz; const l = Math.hypot(a, b, c) || 1; T[0] = cr; T[1] = cg; T[2] = cb; if (this.paint) this.paint(X, Y, Z, b / l, T); if (o.foot !== undefined) k *= 0.45 + 0.55 * smoothstep(0, 0.4, Y - o.foot); B.v(X, Y, Z, a / l, b / l, c / l, T[0] * k, T[1] * k, T[2] * k, off);
        }
        for (let j = 0; j < cv - 1; j++) for (let i = 0; i < cu - 1; i++) { const q = base + j * cu + i; if (sg > 0) { B.t(q, q + 1, q + cu + 1); B.t(q, q + cu + 1, q + cu); } else { B.t(q, q + cu + 1, q + 1); B.t(q, q + cu, q + cu + 1); } } }
    }
    return this;
  }
  /** Smooth grid surface: fn(i / nu, j / nv, out[x, y, z]) with colours col(x, y, z, out[r, g, b, a?]). Used for terrain, vault plaster, cloth, sheets of flesh. step2: coarser far version. */
  sheet(mat, nu, nv, fn, col, { flip = false, far = 2 } = {}) {
    for (let lod = 0; lod < 2; lod++) { const a = lod ? Math.max(1, Math.round(nu / far)) : nu, b = lod ? Math.max(1, Math.round(nv / far)) : nv, X = new Float32Array((a + 1) * (b + 1) * 3), C = [1, 1, 1, 255]; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { fn(i / a, j / b, P); X.set(P, (j * (a + 1) + i) * 3); } fn(0.5, 0.5, P); const B = this.buf(mat, P[0], P[2], lod); B.room((a + 1) * (b + 1), a * b * 6); const base = B.n, w = a + 1;
      for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const q = (j * w + i) * 3, l = (j * w + Math.max(0, i - 1)) * 3, R = (j * w + Math.min(a, i + 1)) * 3, d = (Math.max(0, j - 1) * w + i) * 3, u = (Math.min(b, j + 1) * w + i) * 3; const ax = X[R] - X[l], ay = X[R + 1] - X[l + 1], az = X[R + 2] - X[l + 2], bx = X[u] - X[d], by = X[u + 1] - X[d + 1], bz = X[u + 2] - X[d + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const ln = (Math.hypot(nx, ny, nz) || 1) * (flip ? -1 : 1); C[0] = C[1] = C[2] = 0.6; C[3] = 255; col?.(X[q], X[q + 1], X[q + 2], C, nx / ln, ny / ln, nz / ln); B.v(X[q], X[q + 1], X[q + 2], nx / ln, ny / ln, nz / ln, C[0], C[1], C[2], C[3]); }
      for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const q = base + j * w + i; if (flip) { B.t(q, q + w + 1, q + 1); B.t(q, q + w, q + w + 1); } else { B.t(q, q + 1, q + w + 1); B.t(q, q + w + 1, q + w); } } }
    return this;
  }
  /** Tube along points with radius fn(t, angle): bones, ribs, roots, tendons, chains of flesh, ropes. pts: [[x,y,z], ...]. */
  tube(mat, pts, rad, { sides = 8, segs = 14, flat: fl = 1, color = [0.6, 0.6, 0.6], rough = 0, seed = 1, far = 2, cap = true, paint = null, up = [0, 1, 0] } = {}) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), mid = c.getPointAt(0.5);
    for (let lod = 0; lod < 2; lod++) { const S = lod ? Math.max(2, Math.round(segs / far)) : segs, N = lod ? Math.max(4, Math.round(sides / 1.6)) : sides, B = this.buf(mat, mid.x, mid.z, lod); B.room((S + 1) * (N + 1) + 2, S * N * 6 + N * 6); const base = B.n, X = new Float32Array((S + 1) * (N + 1) * 3), s = new THREE.Vector3(), t = new THREE.Vector3(), d0 = c.getTangentAt(0); s.set(...up).cross(d0); if (s.lengthSq() < 0.02) s.set(d0.z, d0.x, 0.3); // the frame is carried along the curve, so it never flips
      for (let i = 0; i <= S; i++) { const f = i / S, p = c.getPointAt(f), d = c.getTangentAt(f); s.addScaledVector(d, -s.dot(d)).normalize(); t.crossVectors(d, s); for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2, R = (typeof rad === 'function' ? rad(f, a) : rad) * (1 + (rough ? noise3(p.x * 1.3 + Math.cos(a) * 1.4 + seed, p.y * 1.3 + Math.sin(a) * 1.4, p.z * 1.3) * rough : 0)), x = Math.cos(a) * R, y = Math.sin(a) * R * fl; X.set([p.x + s.x * x + t.x * y, p.y + s.y * x + t.y * y, p.z + s.z * x + t.z * y], (i * (N + 1) + j) * 3); } }
      const w = N + 1; for (let i = 0; i <= S; i++) for (let j = 0; j <= N; j++) { const q = (i * w + j) * 3, l = (i * w + ((j + N - 1) % N)) * 3, R = (i * w + ((j + 1) % N)) * 3, d = (Math.max(0, i - 1) * w + j) * 3, U = (Math.min(S, i + 1) * w + j) * 3; const ax = X[R] - X[l], ay = X[R + 1] - X[l + 1], az = X[R + 2] - X[l + 2], bx = X[U] - X[d], by = X[U + 1] - X[d + 1], bz = X[U + 2] - X[d + 2]; const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, ln = Math.hypot(nx, ny, nz) || 1; T[0] = color[0]; T[1] = color[1]; T[2] = color[2]; if (paint) paint(i / S, X[q], X[q + 1], X[q + 2], ny / ln, T); if (this.paint) this.paint(X[q], X[q + 1], X[q + 2], ny / ln, T); B.v(X[q], X[q + 1], X[q + 2], nx / ln, ny / ln, nz / ln, T[0], T[1], T[2], (seed * 37) & 255); }
      for (let i = 0; i < S; i++) for (let j = 0; j < N; j++) { const q = base + i * w + j; B.t(q, q + 1, q + w + 1); B.t(q, q + w + 1, q + w); }
      if (cap) for (const e of [0, S]) { const p = c.getPointAt(e / S), d = c.getTangentAt(e / S).multiplyScalar(e ? 1 : -1), k = B.v(p.x + d.x * 0.02, p.y + d.y * 0.02, p.z + d.z * 0.02, d.x, d.y, d.z, color[0], color[1], color[2], 9); for (let j = 0; j < N; j++) { const q = base + e * w + j; e ? B.t(k, q, q + 1) : B.t(k, q + 1, q); } } }
    return this;
  }
  /** Copy any indexed geometry in (scans, sculpts). Same mesh for both distances unless lod is given. */
  geo(mat, g, m, { color = [0.6, 0.6, 0.6], lod = null, far = true } = {}) {
    const p = g.attributes.position, n = g.attributes.normal, gc = g.attributes.color, e = m.elements, nm = new THREE.Matrix3().getNormalMatrix(m).elements, off = ((e[12] * 7 + e[14] * 13) & 255) >>> 0;
    for (const l of lod !== null ? [lod] : far ? FLAT : [0]) { const B = this.buf(mat, e[12], e[14], l), ix = g.index; B.room(p.count, ix.count); const base = B.n; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i); const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; let u = nm[0] * a + nm[3] * b + nm[6] * c, v = nm[1] * a + nm[4] * b + nm[7] * c, w = nm[2] * a + nm[5] * b + nm[8] * c; const L = Math.hypot(u, v, w) || 1; T[0] = color[0] * (gc ? gc.getX(i) : 1); T[1] = color[1] * (gc ? gc.getY(i) : 1); T[2] = color[2] * (gc ? gc.getZ(i) : 1); if (this.paint) this.paint(X, Y, Z, v / L, T); B.v(X, Y, Z, u / L, v / L, w / L, T[0], T[1], T[2], off); } const flip = m.determinant() < 0; for (let i = 0; i < ix.count; i += 3) flip ? B.t(base + ix.getX(i), base + ix.getX(i + 2), base + ix.getX(i + 1)) : B.t(base + ix.getX(i), base + ix.getX(i + 1), base + ix.getX(i + 2)); }
    return this;
  }
  /** Turn everything into meshes: one BatchedMesh per material, one entry per chunk and detail level, so the whole keep is a handful of draw calls. Shadows come from the light blockers, not from these. */
  finish(root, mats) {
    const pair = new Map(), by = new Map(); let bytes = 0; for (const b of this.bins.values()) { if (!b.i) continue; let q = by.get(b.mat); if (!q) by.set(b.mat, (q = { v: 0, i: 0, l: [] })); q.v += b.n; q.i += b.i; q.l.push(b); bytes += b.n * 20; } this.meshes = [];
    for (const [mat, q] of by) {
      const M = mats.get(mat); let n = 0, vs = 0; for (const b of q.l) { b.parts = pieces(b, M.transparent); n += b.parts.length; for (const g of b.parts) vs += g.attributes.position.count; }
      const m = new THREE.BatchedMesh(n, vs, q.i, M); m.name = `keep:${mat}`; m.castShadow = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; m.perObjectFrustumCulled = true; m.sortObjects = true;
      for (const b of q.l) { const ids = b.parts.map((g) => { const id = m.addInstance(m.addGeometry(g)); m.setVisibleAt(id, false); return id; }), s = b.sphere(); b.parts = null; let c = pair.get(b.key); if (!c) pair.set(b.key, (c = { zone: b.zone, mesh: m, x: 0, z: 0, r: 0, id: [null, null, null], on: false, hi: false })); c.id[b.lod] = ids; if (s.radius > c.r) { c.x = s.center.x; c.z = s.center.z; c.r = s.radius; } }
      throughDoors(m); root.add(m); this.meshes.push(m);
    }
    this.chunks = [...pair.values()]; this.bins.clear(); this.bytes = bytes; return this;
  }
  _set(c, on, hi) { const d = c.id; this._put(c.mesh, d[0], on && (hi || !d[1])); this._put(c.mesh, d[1], on && !hi); this._put(c.mesh, d[2], on); }
  _put(m, ids, on) { if (ids) for (let i = 0; i < ids.length; i++) m.setVisibleAt(ids[i], on); }
  /** Pick the detailed or the light version per chunk; hide whole zones that cannot be seen. */
  cull(p, show, far = 260, seen = null) { for (let i = 0; i < this.chunks.length; i++) { const c = this.chunks[i], d = Math.hypot(c.x - p.x, c.z - p.z) - c.r, on = show(c.zone) && d < far && (!seen || seen(c)), hi = d < this.near - CELL * 0.35 && c.id[0] !== null; if (on !== c.on || hi !== c.hi) { c.on = on; c.hi = hi; this._set(c, on, hi); } } }
  /** Light versions everywhere while a mirror image is drawn; call again with false afterwards. */
  coarse(yes) { for (let i = 0; i < this.chunks.length; i++) { const c = this.chunks[i]; if (c.on && c.hi && c.id[1]) this._set(c, true, !yes); } }
}
