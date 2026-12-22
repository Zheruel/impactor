// What the heavy creatures wear and carry: megaliths, roots, long bones, ferns, leaves caught in the hide, raw hell growth. Nothing here is a smith's work.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { vec, tone, join, geo, crease, boneMul } from './heavy-sculpt.js';
import { horn } from '../../sculpt/parts.js';
import { clamp, lerp, smoothstep, noise3, fbm3, rng } from '../../core/util.js';
const { add, sub, norm, cross, dot } = vec, V3 = THREE.Vector3;
/** Wet old stone: moss and lichen on top, black soot near `soot` = [point, radius], hairline cracks. */
export const stoneTone = (seed = 0, { soot = null, moss = 1, dark = 1 } = {}) => (x, y, z, nx = 0, ny = 0) => {
  const a = fbm3(x * 1.4 + seed, y * 1.4, z * 1.4, 3), b = noise3(x * 7, y * 7 + seed, z * 7), k = (0.68 + 0.6 * a + 0.22 * b) * dark, cr = crease(x * 0.6 + y + seed, x, y, z, 2.6), c = [0.112 * k, 0.106 * k, 0.093 * k], mx = (r, g, q, t) => { c[0] = lerp(c[0], r, t); c[1] = lerp(c[1], g, t); c[2] = lerp(c[2], q, t); };
  mx(0.2, 0.2, 0.165, 0.55 * smoothstep(0.28, 0.42, noise3(x * 3.3 + 7, y * 3.3, z * 3.3 + seed))); mx(0.02, 0.018, 0.015, 0.7 * smoothstep(0.55, 0.95, cr)); mx(0.042 + 0.02 * b, 0.066 + 0.024 * b, 0.016, moss * 0.92 * smoothstep(0.32, 0.72, ny * 0.62 + a * 0.9 + b * 0.2)); if (soot) mx(0.014, 0.012, 0.011, 0.86 * smoothstep(soot[1], soot[1] * 0.35, Math.hypot(x - soot[0][0], (y - soot[0][1]) * 0.8, z - soot[0][2]) + a * 0.3)); return c;
};
const CUT = { 4: [-1, -0.82, 0, 0.82, 1], 3: [-1, -0.72, 0.72, 1], 2: [-1, 0, 1] };
/** Fitted boulder block, worn at the edges. c centre, h half sizes. */
export function megalith(c, h, seed = 1, { rot = [0, 0, 0], n = 4, tn = stoneTone(seed), rough = 0.05 } = {}) {
  const g = mergeVertices(new THREE.BoxGeometry(2, 2, 2, n, n, n).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, L = CUT[n], m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...c), v = new V3(), at = (q) => L[Math.round(((q + 1) / 2) * n)];
  for (let i = 0; i < p.count; i++) { const q = [at(p.getX(i)), at(p.getY(i)), at(p.getZ(i))], k = Math.pow(q.reduce((s, a) => s + Math.abs(a) ** 9, 0), -1 / 9), big = [0, 1, 2].map((a) => noise3(q[0] * 1.1 + seed * 5.3 + a * 9, q[1] * 1.1, q[2] * 1.1 + seed) * rough * 1.5); v.set(q[0] * k * h[0] + big[0], q[1] * k * h[1] + big[1] * 0.7, q[2] * k * h[2] + big[2]).applyMatrix4(m); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return tone(g, tn);
}
/** Root or vine through points: knotted, tapering, bark brown, green where moss sits. raw 0..1 turns it to wet sinew. */
export function root(pts, r0, r1 = r0 * 0.4, { sides = 6, segs = 14, seed = 1, raw = 0, dark = 1 } = {}) {
  const g = horn(pts, (t) => lerp(r0, r1, t) * (1 + 0.35 * noise3(t * 7, seed * 3.7)), { sides, segs, flat: 0.8, ridges: 0.12 }); return tone(g, (x, y, z, nx, ny) => { const n = (0.65 + 0.6 * noise3(x * 5 + seed, y * 5, z * 5) + 0.3 * noise3(x * 19, y * 9, z * 19)) * dark, m = smoothstep(0.3, 0.8, ny * 0.6 + noise3(x * 2 + seed, y * 2, z * 2)) * (1 - raw), w = raw * smoothstep(-0.35, 0.2, noise3(x * 4, y * 4 + seed, z * 4)); let c = [0.088 * n, 0.066 * n, 0.046 * n]; c = [lerp(c[0], 0.045, m), lerp(c[1], 0.066, m), lerp(c[2], 0.018, m)]; return [lerp(c[0], 0.17 * n, w), lerp(c[1], 0.034 * n, w), lerp(c[2], 0.028 * n, w)]; });
}
/** Old limb bone with swollen ends. mul: colours for the iron slot instead of the bone slot. */
export function longbone(a, b, r, { sides = 9, segs = 14, bow = [0, 0, 0], seed = 1, mul = false } = {}) {
  const mid = add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], bow), g = horn([a, add(add(a, sub(mid, a), 0.5), bow, 0.2), mid, add(add(b, sub(mid, b), 0.5), bow, 0.2), b], (t) => { const e = Math.min(t, 1 - t); return r * (e < 0.03 ? 1.05 : lerp(1.5, 0.82, smoothstep(0.04, 0.22, e))) * (1 + 0.12 * noise3(t * 6, seed)); }, { sides, segs, flat: 0.86 }), M = boneMul(seed);
  return tone(g, mul ? M : (x, y, z, nx, ny) => { const n = 0.62 + 0.5 * fbm3(x * 2.5 + seed, y * 2.5, z * 2.5, 3) + 0.2 * noise3(x * 14, y * 5, z * 14), m = 0.8 * smoothstep(0.35, 0.75, ny * 0.6 + noise3(x * 2.2, y * 2.2 + seed, z * 2.2)); return [lerp(0.19 * n, 0.045, m), lerp(0.16 * n, 0.062, m), lerp(0.115 * n, 0.018, m)]; });
}
const blade = (pos, idx, col, nrm, P, up, c) => { for (const s of [1, -1]) { const o = pos.length / 3; for (const [q, k] of P) { pos.push(...q); nrm.push(...up); col.push(c[0] * k, c[1] * k, c[2] * k); } for (let i = 1; i < P.length - 1; i++) s > 0 ? idx.push(o, o + i, o + i + 1) : idx.push(o, o + i + 1, o + i); } };
/** Small fern growing out of a crack at p, facing n. burnt 0..1. */
export function fern(p, n, s, seed = 1, { fronds = 7, pairs = 7, burnt = 0 } = {}) {
  const pos = [], idx = [], col = [], nrm = [], R = rng(seed * 31 + 5), N = norm(add(n, [0, 0.7, 0])), T = norm(Math.abs(N[1]) < 0.9 ? cross(N, [0, 1, 0]) : cross(N, [1, 0, 0])), B = cross(N, T);
  for (let f = 0; f < fronds; f++) { const a = (f / fronds) * 6.283 + R() * 0.5, d = add([T[0] * Math.cos(a), T[1] * Math.cos(a), T[2] * Math.cos(a)], B, Math.sin(a)), L = s * (0.7 + R() * 0.5), sd = norm(cross(N, d)), at = (t) => add(add(add(p, d, L * t * 0.9), N, L * (0.75 * t - 0.62 * t * t)), [0, -1, 0], L * 0.25 * t * t), g = 0.7 + R() * 0.6, c = [lerp(0.032, 0.05, burnt) * g, lerp(0.075, 0.03, burnt) * g, lerp(0.016, 0.018, burnt) * g];
    for (let i = 0; i < pairs; i++) { const t = (i + 0.6) / pairs, q = at(t), q2 = at(Math.min(1, t + 0.75 / pairs)), w = L * 0.24 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.16)); for (const x of [1, -1]) blade(pos, idx, col, nrm, [[q, 0.55], [add(add(q2, sd, x * w), N, -w * 0.2), 1.25], [q2, 0.8]], N, c); } }
  return geo(pos, idx, col, nrm);
}
const LEAF = [[0.034, 0.06, 0.014], [0.05, 0.062, 0.018], [0.085, 0.055, 0.02], [0.055, 0.032, 0.017], [0.1, 0.082, 0.026]];
/** One wet leaf lying at p on normal n. */
export function leaf(p, n, s, seed) {
  const R = rng(seed * 17 + 3), T0 = norm(cross(n, [R() - 0.5, R() - 0.5, R() - 0.5])), T = norm(T0), B = cross(n, T), pos = [], idx = [], col = [], nrm = [], c = LEAF[(R() * LEAF.length) | 0], q = (x, y, z) => add(add(add(p, T, x * s), B, y * s), n, z * s + 0.008);
  blade(pos, idx, col, nrm, [[q(-1, 0, 0), 0.6], [q(-0.1, -0.42, 0.14), 1], [q(1, 0, 0.1), 0.8], [q(-0.1, 0.42, 0.14), 1.1]], norm(n), c); return geo(pos, idx, col, nrm);
}
/** Leaves stuck to the top of a body. area = [x half width, z from, z to]. */
export function litter(F, field, n, s, area, seed = 1) {
  const R = rng(seed), out = []; for (let i = 0; i < n * 3 && out.length < n; i++) { const x = (R() * 2 - 1) * area[0], z = lerp(area[1], area[2], R()), h = F.ray([x, 12, z], [0, -1, 0], 12, 0, field); if (h > 11.5) continue; const p = [x, 12 - h, z], N = F.normal(p, field, 0.03); if (N[1] < 0.25) continue; out.push(leaf(p, N, s * (0.6 + R() * 0.8), seed * 50 + i)); } return join(out);
}
/** Glowing coals and crust in one lump, for the unlit "eye" slot. */
export const hot = (k = 1, cut = 0) => (x, y, z) => { const n = smoothstep(-0.16 + cut, 0.36 + cut, noise3(x * 7, y * 7, z * 7) + 0.4 * noise3(x * 19, y * 19, z * 19)); return [lerp(0.03, 9 * k, n), lerp(0.018, 1.75 * k, n), lerp(0.015, 0.17 * k, n)]; };
export { clamp, dot };
