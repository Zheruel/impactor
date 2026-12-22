// Hard-surface kit for the viewmodel: bevelled extrusions, turned parts, sweeps and lofts with exact normals and an "edge" value that is 1 on every machined
// edge and fades to 0 two millimetres onto the faces. The shader rubs those edges bright. Raw part: { p, n, e, i } (positions, normals, edge, indices), metres.
import * as THREE from 'three';
const raw = () => ({ p: [], n: [], e: [], i: [] });
const T2 = (a, b) => [b[0] - a[0], b[1] - a[1]];

/** Fillet the corners of a 2D polyline. Points are [x, y, radius?]; r is the default radius. n = segments per fillet. */
export function fillet(pts, r = 0.0012, n = 3, closed = true) {
  const out = [], N = pts.length;
  for (let k = 0; k < N; k++) {
    const c = pts[k], R = c[2] ?? r; if (R <= 0 || (!closed && (k === 0 || k === N - 1))) { out.push([c[0], c[1]]); continue; }
    const a = pts[(k + N - 1) % N], b = pts[(k + 1) % N]; let u = T2(c, a), v = T2(c, b); const lu = Math.hypot(...u) || 1e-9, lv = Math.hypot(...v) || 1e-9; u = [u[0] / lu, u[1] / lu]; v = [v[0] / lv, v[1] / lv];
    const co = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])), half = Math.acos(co) / 2; if (half > 1.55) { out.push([c[0], c[1]]); continue; }
    const t = Math.min(R / Math.tan(half), lu * 0.48, lv * 0.48), rr = t * Math.tan(half), h = rr / Math.sin(half); let m = [u[0] + v[0], u[1] + v[1]]; const lm = Math.hypot(...m) || 1e-9; m = [m[0] / lm, m[1] / lm]; const ce = [c[0] + m[0] * h, c[1] + m[1] * h];
    const p0 = [c[0] + u[0] * t, c[1] + u[1] * t], p1 = [c[0] + v[0] * t, c[1] + v[1] * t], a0 = Math.atan2(p0[1] - ce[1], p0[0] - ce[0]); let da = Math.atan2(p1[1] - ce[1], p1[0] - ce[0]) - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    for (let s = 0; s <= n; s++) { const q = a0 + (da * s) / n; out.push([ce[0] + Math.cos(q) * rr, ce[1] + Math.sin(q) * rr]); }
  }
  return out.filter((q, k) => { const o = out[(k + 1) % out.length]; return (!closed && k === out.length - 1) || Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-6; });
}
export const circle = (r, n = 20, cx = 0, cy = 0, a0 = 0) => Array.from({ length: n }, (_, k) => { const a = a0 + (k / n) * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]; });
export const rect = (w, h, r = 0.0015, cx = 0, cy = 0) => [[cx - w / 2, cy - h / 2, r], [cx + w / 2, cy - h / 2, r], [cx + w / 2, cy + h / 2, r], [cx - w / 2, cy + h / 2, r]];
/** Vertex normals of a 2D polyline. Long edges win, so flats stay flat right up to their fillets. side = +1 left of travel. */
function norm2(P, closed, side) {
  const N = P.length, E = P.map((p, k) => { const q = P[(k + 1) % N], d = T2(p, q), l = Math.hypot(...d) || 1e-9; return [(-d[1] / l) * side, (d[0] / l) * side, l]; });
  return P.map((_, k) => { const a = E[(k + N - 1) % N], b = E[k]; const wa = !closed && k === 0 ? 0 : a[2] ** 2, wb = !closed && k === N - 1 ? 0 : b[2] ** 2; const x = a[0] * wa + b[0] * wb, y = a[1] * wa + b[1] * wb, l = Math.hypot(x, y) || 1; const d = 1 + a[0] * b[0] + a[1] * b[1], mx = (a[0] + b[0]) / Math.max(d, 0.35), my = (a[1] + b[1]) / Math.max(d, 0.35); return { n: [x / l, y / l], m: closed || (k && k < N - 1) ? [mx, my] : [x / l, y / l] }; });
}
const area = (P) => { let a = 0; for (let k = 0; k < P.length; k++) { const q = P[(k + 1) % P.length]; a += P[k][0] * q[1] - q[0] * P[k][1]; } return a / 2; };

/** Extrude a closed outline along Z, centred, with rounded edges. b = bevel radius, s = bevel segments, w = wear width, holes = more outlines, top = leave out the back (parts that lie on something). */
export function prism(outline, d, { b = 0.001, s = 1, w = 0.0018, holes = [], r = 0.0012, fn = 2, open = false, top = false } = {}) {
  const g = raw(), loops = [outline, ...holes].map((o, k) => { let P = fillet(o, r, fn); if (area(P) > 0 !== (k === 0)) P.reverse(); return { P, N: norm2(P, true, -1) }; });
  const h = d / 2, prof = []; b = Math.min(b, h * 0.9); const mid = h - b - w > w * 0.4;
  if (!open) prof.push([b + w, h, 1, 0]); for (let q = s; q >= 0; q--) { const a = (q / s) * Math.PI / 2; prof.push([b * (1 - Math.cos(a)), h - b + Math.sin(a) * b, Math.sin(a), 1]); } if (mid) prof.push([0, h - b - w, 0, 0]);
  const all = top ? [...prof, [0, -h, 0, 0]] : [...prof, ...prof.slice().reverse().map(([o, z, a, e]) => [o, -z, -a, e])];
  const caps = [[], []];
  for (const L of loops) { const n = L.P.length, base = g.p.length / 3;
    all.forEach(([o, z, a, e]) => { const c = Math.sqrt(1 - a * a); L.P.forEach((p, k) => { const { n: q, m } = L.N[k]; g.p.push(p[0] - m[0] * o, p[1] - m[1] * o, z); g.n.push(q[0] * c, q[1] * c, a); g.e.push(e); }); });
    for (let j = 0; j < all.length - 1; j++) for (let k = 0; k < n; k++) { const a = base + j * n + k, c = base + j * n + ((k + 1) % n); g.i.push(a, a + n, c, c, a + n, c + n); }
    caps[0].push(base); caps[1].push(base + (all.length - 1) * n); }
  if (!open) for (const c of top ? [0] : [0, 1]) { const V = loops.map((L, q) => L.P.map((_, k) => { const o = (caps[c][q] + k) * 3; return new THREE.Vector2(g.p[o], g.p[o + 1]); })); const map = loops.flatMap((L, q) => L.P.map((_, k) => caps[c][q] + k)); for (const t of THREE.ShapeUtils.triangulateShape(V[0], V.slice(1))) g.i.push(map[t[0]], map[t[1]], map[t[2]]); }
  return g;
}
/** Turned part around the forward axis (-Z). profile = [[radius, forward, fillet?], ...] walked so that the solid is on the inner side: rear to front on the outside, then back inside a bore. */
export function turn(profile, { seg = 20, r = 0.0008, n = 1, w = 0.0016, a0 = 0, sweep = Math.PI * 2 } = {}) {
  const g = raw(), P0 = []; const N = profile.length;
  const F = []; profile.forEach((c, k) => { const f = k && k < N - 1 && (c[2] ?? r) > 0 ? fillet([profile[k - 1], [c[0], c[1], c[2] ?? r], profile[k + 1]], 0, n, false).slice(1, -1) : [[c[0], c[1]]]; f.forEach((q) => F.push([q[0], q[1], k && k < N - 1 && (c[2] ?? r) > 0 ? 1 : 0])); });
  F.forEach((q, k) => { P0.push(q); const o = F[k + 1]; if (!o) return; const l = Math.hypot(o[0] - q[0], o[1] - q[1]); if (l > w * 3) for (const t of [w / l, 1 - w / l]) if ((t < 0.5 ? q : o)[2]) P0.push([q[0] + (o[0] - q[0]) * t, q[1] + (o[1] - q[1]) * t, 0]); });
  const NN = norm2(P0, false, -1), full = sweep > 6.28, m = full ? seg : seg + 1;
  P0.forEach((q, k) => { for (let j = 0; j < m; j++) { const a = a0 + (j / seg) * sweep, c = Math.cos(a), s = Math.sin(a); g.p.push(c * q[0], s * q[0], -q[1]); g.n.push(c * NN[k].n[0], s * NN[k].n[0], -NN[k].n[1]); g.e.push(q[2]); } });
  for (let k = 0; k < P0.length - 1; k++) for (let j = 0; j < seg; j++) { const a = k * m + j, b = k * m + ((j + 1) % m); g.i.push(a, a + m, b, b, a + m, b + m); }
  return g;
}
/** Sweep a 2D section along a 3D path. sec = outline (metres), scale(t) -> number or [sx, sy]. up = initial direction of the section's +Y. */
export function sweep(path, sec, { segs = 16, up = [0, 1, 0], scale = null, closed = false, twist = 0, r = 0.0008, fn = 2, edge = 1, caps = true, tension = 0.5 } = {}) {
  const g = raw(), C = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', tension); let S = fillet(sec, r, fn); if (area(S) < 0) S.reverse(); const N2 = norm2(S, true, -1), n = S.length, U = new THREE.Vector3(...up), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), c = new THREE.Vector3(), m = closed ? segs : segs + 1;
  const Ed = S.map((p, k) => { const q = S[(k + 1) % n], o = S[(k + n - 1) % n]; return Math.min(Math.hypot(...T2(p, q)), Math.hypot(...T2(o, p))) < 0.0016 ? edge : 0; });
  for (let j = 0; j < m; j++) { const t = j / segs; C.getPointAt(t, c); C.getTangentAt(t, Z); X.crossVectors(U, Z).normalize(); Y.crossVectors(Z, X).normalize(); U.copy(Y); const k = scale ? scale(t) : 1, sx = k[0] ?? k, sy = k[1] ?? k, a = twist * t, ca = Math.cos(a), sa = Math.sin(a);
    S.forEach((p, q) => { const x0 = p[0] * sx, y0 = p[1] * sy, x = x0 * ca - y0 * sa, y = x0 * sa + y0 * ca; let nx0 = N2[q].n[0] / sx, ny0 = N2[q].n[1] / sy; const l = Math.hypot(nx0, ny0); nx0 /= l; ny0 /= l; const nx = nx0 * ca - ny0 * sa, ny = nx0 * sa + ny0 * ca; g.p.push(c.x + X.x * x + Y.x * y, c.y + X.y * x + Y.y * y, c.z + X.z * x + Y.z * y); g.n.push(X.x * nx + Y.x * ny, X.y * nx + Y.y * ny, X.z * nx + Y.z * ny); g.e.push(Ed[q]); }); }
  for (let j = 0; j < segs; j++) for (let k = 0; k < n; k++) { const a = j * n + k, b = j * n + ((k + 1) % n), o = ((j + 1) % m) * n, a1 = o + k, b1 = o + ((k + 1) % n); g.i.push(a, a1, b, b, a1, b1); }
  if (!closed && caps) for (const t of [0, 1]) { C.getPointAt(t, c); C.getTangentAt(t, Z); if (!t) Z.negate(); const o = g.p.length / 3, s = t * segs * n; for (let k = 0; k < n; k++) { g.p.push(g.p[(s + k) * 3], g.p[(s + k) * 3 + 1], g.p[(s + k) * 3 + 2]); g.n.push(Z.x, Z.y, Z.z); g.e.push(edge); } g.p.push(c.x, c.y, c.z); g.n.push(Z.x, Z.y, Z.z); g.e.push(0); for (let k = 0; k < n; k++) g.i.push(o + k, o + ((k + 1) % n), o + n); }
  return g;
}
/** Skin a list of rings (each an array of [x,y,z] with equal counts) and compute smooth normals. edge(j, k) optional. */
export function loft(rings, { caps = true, edge = null } = {}) {
  const g = raw(), n = rings[0].length; rings.forEach((R, j) => R.forEach((p, k) => { g.p.push(...p); g.n.push(0, 0, 0); g.e.push(edge ? edge(j, k) : 0); }));
  for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < n; k++) { const a = j * n + k, b = j * n + ((k + 1) % n); g.i.push(a, b, a + n, b, b + n, a + n); }
  if (caps) for (const j of [0, rings.length - 1]) { const o = g.p.length / 3, c = [0, 0, 0]; rings[j].forEach((p) => { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }); g.p.push(...c); g.n.push(0, 0, 0); g.e.push(0); for (let k = 0; k < n; k++) j ? g.i.push(o, j * n + k, j * n + ((k + 1) % n)) : g.i.push(o, ((k + 1) % n), k); }
  smooth(g); return g;
}
export function smooth(g) { const { p, n, i } = g; n.fill(0); for (let t = 0; t < i.length; t += 3) { const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const o of [a, b, c]) { n[o] += x; n[o + 1] += y; n[o + 2] += z; } } for (let k = 0; k < n.length; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; } return g; }

const _m = new THREE.Matrix4(), _n = new THREE.Matrix3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
/** Move a raw part (mutates). rot = euler XYZ radians, or a Matrix4 as the only argument. */
export function at(g, pos = [0, 0, 0], rot = [0, 0, 0], sc = 1) {
  const M = pos.isMatrix4 ? pos : _m.compose(_v.set(...pos), _q.setFromEuler(_e.set(...rot)), _s.set(...(typeof sc === 'number' ? [sc, sc, sc] : sc))); _n.getNormalMatrix(M);
  for (let k = 0; k < g.p.length; k += 3) { _v.set(g.p[k], g.p[k + 1], g.p[k + 2]).applyMatrix4(M); g.p[k] = _v.x; g.p[k + 1] = _v.y; g.p[k + 2] = _v.z; _v.set(g.n[k], g.n[k + 1], g.n[k + 2]).applyMatrix3(_n).normalize(); g.n[k] = _v.x; g.n[k + 1] = _v.y; g.n[k + 2] = _v.z; } return g;
}
/** Deform: fn(x, y, z) -> [x, y, z]. Normals are pushed through the numeric Jacobian. */
export function warp(g, fn) { const h = 1e-4, J = new THREE.Matrix3(); for (let k = 0; k < g.p.length; k += 3) { const x = g.p[k], y = g.p[k + 1], z = g.p[k + 2], o = fn(x, y, z), a = fn(x + h, y, z), b = fn(x, y + h, z), c = fn(x, y, z + h); J.set((a[0] - o[0]) / h, (b[0] - o[0]) / h, (c[0] - o[0]) / h, (a[1] - o[1]) / h, (b[1] - o[1]) / h, (c[1] - o[1]) / h, (a[2] - o[2]) / h, (b[2] - o[2]) / h, (c[2] - o[2]) / h).invert().transpose(); _v.set(g.n[k], g.n[k + 1], g.n[k + 2]).applyMatrix3(J).normalize(); g.p[k] = o[0]; g.p[k + 1] = o[1]; g.p[k + 2] = o[2]; g.n[k] = _v.x; g.n[k + 1] = _v.y; g.n[k + 2] = _v.z; } return g; }
/** Make every triangle face the way its vertex normals point (parts are built with either winding). Needed before smooth(). */
export function orient(g) { const { p, n, i } = g; for (let t = 0; t < i.length; t += 3) { const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; if ((uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const q = i[t + 1]; i[t + 1] = i[t + 2]; i[t + 2] = q; } } return g; }
export function mirror(g) { const o = { p: g.p.slice(), n: g.n.slice(), e: g.e.slice(), i: g.i.slice() }; for (let k = 0; k < o.p.length; k += 3) { o.p[k] *= -1; o.n[k] *= -1; } return o; }
export function join(...L) { const o = raw(); for (const g of L.flat()) { const b = o.p.length / 3; for (const v of g.p) o.p.push(v); for (const v of g.n) o.n.push(v); for (const v of g.e) o.e.push(v); for (const v of g.i) o.i.push(v + b); } return o; }
/** Split every edge longer than L until none is left, so a flat plate can be bent. */
export function refine(g, L) {
  for (let pass = 0; pass < 7; pass++) { const mid = new Map(), out = []; let any = false; const { p, n, e } = g;
    const M = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) <= L) return -1; let m = mid.get(k); if (m === undefined) { m = p.length / 3; mid.set(k, m); for (let q = 0; q < 3; q++) p.push((p[a * 3 + q] + p[b * 3 + q]) / 2); const x = n[a * 3] + n[b * 3], y = n[a * 3 + 1] + n[b * 3 + 1], z = n[a * 3 + 2] + n[b * 3 + 2], l = Math.hypot(x, y, z) || 1; n.push(x / l, y / l, z / l); e.push((e[a] + e[b]) / 2); } any = true; return m; };
    for (let t = 0; t < g.i.length; t += 3) { let a = g.i[t], b = g.i[t + 1], c = g.i[t + 2], ab = M(a, b), bc = M(b, c), ca = M(c, a); const k = (ab >= 0) + (bc >= 0) + (ca >= 0); if (!k) { out.push(a, b, c); continue; } if (k === 3) { out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); continue; }
      while (k === 1 ? ab < 0 : ca >= 0) [a, b, c, ab, bc, ca] = [b, c, a, bc, ca, ab]; if (k === 1) out.push(a, ab, c, ab, b, c); else out.push(ab, b, bc, a, ab, bc, a, bc, c); }
    g.i = out; if (!any) break; } return g;
}
/** Side-view outline ([forward, up]) extruded across the gun: centre x, thickness. */
export const side = (pts, x, thick, o) => at(prism(pts, thick, o), [x, 0, 0], [0, Math.PI / 2, 0]);

/** Slotted screw head facing +Z, two half moons over a dark floor. */
export function screw(r = 0.004, h = 0.0014, slot = 0.4) {
  const g = 0.16, a = Math.asin(g), n = 6, moon = (o) => Array.from({ length: n + 1 }, (_, k) => { const q = o + a + (k / n) * (Math.PI - 2 * a); return [Math.cos(q) * r, Math.sin(q) * r, 0]; });
  return at(join(at(prism(moon(0), h, { b: h * 0.45, s: 1, w: 0.0004, top: true }), [0, 0, h / 2]), at(prism(moon(Math.PI), h, { b: h * 0.45, s: 1, w: 0.0004, top: true }), [0, 0, h / 2]), at(prism(circle(r * 0.98, 8), h * 0.5, { b: 0.0001, s: 1, w: 0.0003, top: true }), [0, 0, h * 0.1])), [0, 0, 0], [0, 0, slot]);
}
/** Hand-peened rivet facing +Z. */
export const rivet = (r = 0.004, h = 0.55, seg = 8) => at(turn([[r * 1.02, -r * 0.3, 0], [r * 0.9, r * h * 0.55, 0], [r * 0.45, r * h * 0.96, 0], [0, r * h, 0]].map((q) => [q[0], q[1], 0]), { seg, r: 0 }), [0, 0, 0], [0, Math.PI, 0]);

/** Collects raw parts per material and turns them into BufferGeometry. spec: { c: [r,g,b] linear albedo, m: metalness, r: roughness, w: how easily edges wear 0..1, k: kind (see mats.js) }. */
export class Assembly {
  constructor(skin = false) { this.sets = {}; this.skin = skin; }
  add(mat, g, spec = {}) { (this.sets[mat] ||= []).push([Array.isArray(g) ? join(g) : g, spec]); return this; }
  geometry(mat, tint = null) {
    const L = this.sets[mat]; if (!L) return null; let nv = 0, ni = 0; for (const [g] of L) { nv += g.p.length / 3; ni += g.i.length; }
    const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3), a = new Float32Array(nv * 4), si = this.skin ? new Uint16Array(nv * 4) : null, sw = this.skin ? new Float32Array(nv * 4) : null, idx = new Uint32Array(ni); let v = 0, q = 0;
    for (const [g, s] of L) { const col = s.c || [0.1, 0.1, 0.1], N = g.p.length / 3; p.set(g.p, v * 3); n.set(g.n, v * 3);
      for (let k = 0; k < N; k++) { const o = v + k, cc = typeof col === 'function' ? col(g.p[k * 3], g.p[k * 3 + 1], g.p[k * 3 + 2]) : col; c[o * 3] = cc[0]; c[o * 3 + 1] = cc[1]; c[o * 3 + 2] = cc[2]; a[o * 4] = s.m ?? 0; a[o * 4 + 1] = s.r ?? 0.5; a[o * 4 + 2] = g.e[k] * (s.w ?? 1); a[o * 4 + 3] = s.k ?? 0; if (si) { si[o * 4] = s.b ?? 0; sw[o * 4] = 1; } }
      for (let t = 0; t < g.i.length; t += 3) { let A = g.i[t], B = g.i[t + 1], C = g.i[t + 2]; const ax = g.p[A * 3], ay = g.p[A * 3 + 1], az = g.p[A * 3 + 2], ux = g.p[B * 3] - ax, uy = g.p[B * 3 + 1] - ay, uz = g.p[B * 3 + 2] - az, vx = g.p[C * 3] - ax, vy = g.p[C * 3 + 1] - ay, vz = g.p[C * 3 + 2] - az, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (x * x + y * y + z * z < 1e-24) continue; const d = x * (g.n[A * 3] + g.n[B * 3] + g.n[C * 3]) + y * (g.n[A * 3 + 1] + g.n[B * 3 + 1] + g.n[C * 3 + 1]) + z * (g.n[A * 3 + 2] + g.n[B * 3 + 2] + g.n[C * 3 + 2]); if (d < 0) { const w = B; B = C; C = w; } idx[q++] = A + v; idx[q++] = B + v; idx[q++] = C + v; }
      v += N; }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(n, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setAttribute('aux', new THREE.BufferAttribute(a, 4)); G.setIndex(new THREE.BufferAttribute(idx.slice(0, q), 1)); if (si) { G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); } G.computeBoundingSphere(); return G;
  }
}
/** Ambient occlusion volume: rasterises closed geometry into a grid, blurs the occupancy, and returns a 3D texture the shader reads with the rest-pose position. */
export function occlusion(geos, cell = 0.003, pad = 0.012) {
  const box = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox); } box.expandByScalar(pad); const lo = box.min, sz = box.getSize(new THREE.Vector3()), nx = Math.ceil(sz.x / cell), ny = Math.ceil(sz.y / cell), nz = Math.ceil(sz.z / cell), hit = new Map();
  for (const g of geos) { const p = g.attributes.position.array, ix = g.index.array;
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; const ay = (p[a + 1] - lo.y) / cell - 0.5, az = (p[a + 2] - lo.z) / cell - 0.5, by = (p[b + 1] - lo.y) / cell - 0.5, bz = (p[b + 2] - lo.z) / cell - 0.5, cy = (p[c + 1] - lo.y) / cell - 0.5, cz = (p[c + 2] - lo.z) / cell - 0.5; const D = (by - ay) * (cz - az) - (bz - az) * (cy - ay); if (Math.abs(D) < 1e-9) continue;
      for (let k = Math.max(0, Math.ceil(Math.min(az, bz, cz))); k <= Math.min(nz - 1, Math.floor(Math.max(az, bz, cz))); k++) for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= Math.min(ny - 1, Math.floor(Math.max(ay, by, cy))); j++) { const u = ((j - ay) * (cz - az) - (k - az) * (cy - ay)) / D, v = ((by - ay) * (k - az) - (bz - az) * (j - ay)) / D; if (u < 0 || v < 0 || u + v > 1) continue; const x = (p[a] + (p[b] - p[a]) * u + (p[c] - p[a]) * v - lo.x) / cell, o = j + k * ny; let l = hit.get(o); if (!l) hit.set(o, (l = [])); l.push([x, D > 0 ? 1 : -1]); } } }
  let A = new Float32Array(nx * ny * nz), B = new Float32Array(nx * ny * nz);
  for (const [o, l] of hit) { l.sort((a, b) => a[0] - b[0]); const row = (o % ny) * nx + Math.floor(o / ny) * nx * ny; let w = 0; const sg = l[0][1]; for (let q = 0; q < l.length - 1; q++) { w += l[q][1] * sg; if (w > 0) for (let i = Math.max(0, Math.floor(l[q][0])); i < Math.min(nx, l[q + 1][0]); i++) A[row + i] = Math.min(1, A[row + i] + Math.min(i + 1, l[q + 1][0]) - Math.max(i, l[q][0])); } }
  const blur = (R) => { for (const [st, n, s1, n1, s2, n2] of [[1, nx, nx, ny, nx * ny, nz], [nx, ny, 1, nx, nx * ny, nz], [nx * ny, nz, 1, nx, nx, ny]]) { for (let b = 0; b < n2; b++) for (let a = 0; a < n1; a++) { const o = a * s1 + b * s2; let s = 0; for (let i = 0; i <= R; i++) s += A[o + Math.min(i, n - 1) * st]; for (let i = 0; i < n; i++) { B[o + i * st] = s / (2 * R + 1); s += (i + R + 1 < n ? A[o + (i + R + 1) * st] : 0) - (i - R >= 0 ? A[o + (i - R) * st] : 0); } } [A, B] = [B, A]; } };
  blur(1); blur(1); const out = new Uint8Array(nx * ny * nz * 2); for (let i = 0; i < A.length; i++) out[i * 2] = A[i] * 255; blur(3); blur(3); for (let i = 0; i < A.length; i++) out[i * 2 + 1] = A[i] * 255;
  const t = new THREE.Data3DTexture(out, nx, ny, nz); t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return { tex: t, lo: lo.clone(), inv: new THREE.Vector3(1 / (nx * cell), 1 / (ny * cell), 1 / (nz * cell)) };
}
