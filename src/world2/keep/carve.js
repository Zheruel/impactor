// Carving: solid shapes from distance functions (surface nets, normals, occlusion in the vertex colours) and flat beast figures for reliefs. All designs are our own.
import * as THREE from 'three';
import { noise3, smoothstep, lerp, clamp } from '../../core/util.js';
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, cx, cy, cz, a, b, c) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k = Math.sqrt(X * X + Y * Y + Z * Z); if (k < 1e-4) return -Math.min(a, b, c); const p = X / a, q = Y / b, r = Z / c; return (k * (k - 1)) / Math.sqrt(p * p + q * q + r * r); };
export const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)), X = x - ax - dx * t, Y = y - ay - dy * t, Z = z - az - dz * t; return Math.sqrt(X * X + Y * Y + Z * Z) - lerp(ra, rb, t); };
export const rbox = (x, y, z, cx, cy, cz, a, b, c, r) => { const X = Math.abs(x - cx) - a + r, Y = Math.abs(y - cy) - b + r, Z = Math.abs(z - cz) - c + r, p = Math.max(X, 0), q = Math.max(Y, 0), s = Math.max(Z, 0); return Math.sqrt(p * p + q * q + s * s) + Math.min(Math.max(X, Y, Z), 0) - r; };

/** Mesh of fn(x, y, z) < 0 inside the box lo..hi. cell: size of a face. tint(x, y, z, ao) -> grey level. */
export function carve(fn, lo, hi, cell, tint = null) {
  const B = 6, nb = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / B)), [nx, ny, nz] = nb.map((n) => n * B + 1), g = new Float32Array(nx * ny * nz), hd = cell * B * 0.9;
  for (let c = 0; c < nb[2]; c++) for (let b = 0; b < nb[1]; b++) for (let a = 0; a < nb[0]; a++) { const m = fn(lo[0] + (a + 0.5) * B * cell, lo[1] + (b + 0.5) * B * cell, lo[2] + (c + 0.5) * B * cell), far = Math.abs(m) > hd * 1.5, K = c === nb[2] - 1 ? B + 1 : B, J = b === nb[1] - 1 ? B + 1 : B, I = a === nb[0] - 1 ? B + 1 : B; for (let k = 0; k < K; k++) for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const X = a * B + i, Y = b * B + j, Z = c * B + k; g[X + nx * (Y + ny * Z)] = far ? m : fn(lo[0] + X * cell, lo[1] + Y * cell, lo[2] + Z * cell); } }
  const pos = [], idx = [], id = new Int32Array(nx * ny * nz).fill(-1), S = [1, nx, nx * ny], C = Array.from({ length: 8 }, (_, q) => (q & 1) * S[0] + ((q >> 1) & 1) * S[1] + (q >> 2) * S[2]), E = []; for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) if (!(a & d)) E.push(a, a | d);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const o = i + nx * (j + ny * k); let m = 0; for (let q = 0; q < 8; q++) if (g[o + C[q]] < 0) m |= 1 << q; if (!m || m === 255) continue; let n = 0, x = 0, y = 0, z = 0; for (let e = 0; e < E.length; e += 2) { const a = E[e], b = E[e + 1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; const A = g[o + C[a]], t = A / (A - g[o + C[b]]); x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; } id[o] = pos.length / 3; pos.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell); }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = i + nx * (j + ny * k), s = g[o] < 0; if (s !== g[o + 1] < 0) quad(id[o - S[1] - S[2]], id[o - S[2]], id[o], id[o - S[1]], !s); if (s !== g[o + S[1]] < 0) quad(id[o - 1 - S[2]], id[o - 1], id[o], id[o - S[2]], !s); if (s !== g[o + S[2]] < 0) quad(id[o - 1 - S[1]], id[o - S[1]], id[o], id[o - 1], !s); }
  const n = pos.length / 3, N = new Float32Array(n * 3), col = new Float32Array(n * 3), e = cell * 0.5; for (let v = 0; v < n; v++) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let a = fn(x + e, y, z) - fn(x - e, y, z), b = fn(x, y + e, z) - fn(x, y - e, z), c = fn(x, y, z + e) - fn(x, y, z - e); const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; N[v * 3] = a; N[v * 3 + 1] = b; N[v * 3 + 2] = c; let ao = 0; for (let q = 1; q <= 3; q++) { const h = q * 0.55; ao += Math.max(0, h - fn(x + a * h, y + b * h, z + c * h)) / h / q; } ao = clamp(1.05 - ao * 0.62, 0.16, 1); const t = tint ? tint(x, y, z, ao, b) : ao; col[v * 3] = col[v * 3 + 1] = col[v * 3 + 2] = t; }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setIndex(idx); return G;
}

/** Joints between the blocks a big carving is built from: 0 on the joint, 1 away from it. */
const joints = (x, y, z) => { const wy = y + 0.45 * noise3(x * 0.22, 3, z * 0.22), row = Math.floor(wy / 2.9), fy = Math.abs(wy / 2.9 - row - 0.5), q = (Math.abs(z) > 99 ? x : x * 0.8 + z * 0.62) / 3.7 + row * 0.37 + 0.12 * noise3(y * 0.4, row, 1), fx = Math.abs(q - Math.floor(q) - 0.5); return Math.min(smoothstep(0, 0.055, 0.5 - fy), smoothstep(0, 0.045, 0.5 - fx)); };
/** The mouth: half width and height of the opening, z metres in front of the doorway. A funnel: 15 m wide at the lips, 9.4 m at the throat. */
export const mouthW = (z) => lerp(4.75, 7.5, smoothstep(0.5, 12, z)), mouthH = (z) => lerp(9.3, 14.2, smoothstep(0.5, 12, z));
/** Teeth, mirrored: root x, root y, z, tip x, tip y, thickness. Upper row, then lower. */
export const FANGS = [[1.15, 14.6, 14.3, 1.05, 11.6, 0.62], [3.3, 14.8, 14.5, 3.1, 8.3, 1.08], [5.3, 14.4, 13.8, 4.9, 10.6, 0.8], [7.1, 13.2, 12.2, 6.3, 8.4, 0.92], [7.3, 12.6, 9.7, 6.5, 9.4, 0.7], [6.9, 11.8, 7.2, 6, 8.2, 0.7], [6.1, 10.8, 4.8, 5.4, 8, 0.55],
  [6.5, 0.4, 16.6, 5.9, 5.6, 1.05], [7.7, 0.6, 14, 7, 4, 0.8], [8, 0.6, 11.4, 7.1, 5, 0.85], [7.8, 0.6, 8.8, 6.9, 3.4, 0.66], [7.2, 0.6, 6.4, 6.3, 4, 0.66], [6.4, 0.5, 4.2, 5.7, 2.6, 0.5]];
/**
 * The Gate Beast. Origin: middle of the doorway on the floor, +z looks out at the visitor. Jaws wide open, the road runs in between them.
 * Broad flat skull, two pairs of brow ridges, deep eye pits, four nose slits, a fan of back-swept plates, cheeks that run down into jaw bars beside the road.
 */
export function beastHead(x0, y, z) {
  const x = Math.abs(x0); if (x > 17 || y > 33 || z > 20 || z < -9) return Math.max(x - 16, y - 32, z - 19, -8 - z);
  const f = clamp(z / 14.5, -0.3, 1.1); let d = ell(x, y, z, 0, 14.6, 0.5, 13, 9.6, 8.6);
  { const w = lerp(10.4, 7.9, f), t = lerp(23, 18.4, f) - 0.045 * x * x * lerp(0.5, 1, f), b = 10; d = smin(d, rbox(x, y, z, 0, (t + b) / 2, 7.4, w, (t - b) / 2, 7.6, 2.4), 1.8); }
  d = smin(d, ell(x, y, z, 3, 18.2, 13.4, 3.1, 1.8, 2.4), 1.2); // nose
  d = smin(d, cap(x, y, z, 3.6, 20, 11, 8.6, 24.2, 3.6, 1, 1.6), 1); d = smin(d, cap(x, y, z, 8.6, 24.2, 3.6, 12.4, 23, -1.5, 1.6, 1.9), 1); // outer brow
  d = smin(d, cap(x, y, z, 1.1, 19.6, 12.4, 2.2, 25.4, 1.5, 0.7, 1.35), 0.9); // inner ridge
  for (let i = 0; i < 4; i++) { const a = 1.9 + i * 3.1, h = 31.4 - i * 2.2; d = smin(d, cap(x, y, z, a, 23.4 - i * 0.8, 1.5 - i * 0.6, a * 1.24, h, -5.2 - i * 0.3, 1.7, 0.4), 0.8); } // plates
  d = smin(d, cap(x, y, z, 11.9, 15, 1, 11, 1.4, 3.2, 3.3, 3), 1.8); d = smin(d, cap(x, y, z, 10.8, 1, 2.5, 9.3, 0.8, 14, 2.5, 1.9), 1.6); d = smin(d, cap(x, y, z, 9.2, 0.7, 14, 6.7, 0.5, 17.4, 1.8, 1), 0.9); // cheek, jaw bar
  d = smin(d, cap(x, y, z, 11.6, 12, 5, 8.6, 14.2, 13.6, 1.4, 1), 1); // lip roll
  d = smax(d, -ell(x, y, z, 10.3, 20, 6.6, 2.5, 1.7, 2.4), 0.8); d = smin(d, ell(x, y, z, 9, 19.6, 6.2, 1.5, 1.1, 1.4), 0.3); // eye pit and the ball in it
  for (const [a, b] of [[1.8, 18.8], [3.9, 18.6]]) d = smax(d, -ell(x, y, z, a, b, 15.6, 0.5, 0.95, 1.8), 0.3);
  d += 0.1 * Math.sin(z * 2.1 + Math.abs(noise3(x * 0.5, y * 0.5, 2)) * 3) * smoothstep(16, 19, y) * smoothstep(-1, 4, z); // folded hide on the snout
  if (y > 18) { const q = noise3(x * 0.65, y * 0.65, z * 0.65); d -= 0.2 * smoothstep(0.05, 0.35, Math.abs(q)); } // plated crown
  { const w = mouthW(z), h = mouthH(z); d = smax(d, -rbox(x, y, z, 0, h / 2 - 1.5, 4, w, h / 2 + 1.5, 22, 3), 0.9); } // the way in
  const J = joints(x0, y, z); d += 0.16 * (1 - J); d += 0.12 * noise3(x0 * 0.45, y * 0.45, z * 0.45) + 0.05 * noise3(x0 * 1.4, y * 1.4, z * 1.4); { const c = noise3(x0 * 0.3 + 7, y * 0.3, z * 0.3); if (c > 0.42) d += (c - 0.42) * 1.6; } // broken pieces
  return d;
}
export const beastTint = (x, y, z, ao) => ao * (0.4 + 0.6 * joints(x, y, z)) * (0.98 + 0.24 * noise3(x * 0.35, y * 0.35, z * 0.35));

// ------------------------------------------------------------------------------------------------ flat figures: distance in panel units, y 0..1, x around 0
const c2 = (x, y, ax, ay, bx, by, ra, rb) => cap(x, y, 0, ax, ay, 0, bx, by, 0, ra, rb), ring = (x, y, cx, cy, r, w) => Math.abs(Math.hypot(x - cx, y - cy) - r) - w;
const spiral = (x, y, cx, cy, R, w, s = 1) => { const r = Math.hypot(x - cx, y - cy), a = Math.atan2((y - cy) * s, x - cx) / 6.2832; if (r > R) return r - R; const p = R / 3, q = r / p - a; return Math.abs(q - Math.round(q)) * p - w; };
export const FIGURES = [
  /** The Walker: long neck bent back over a high shoulder, sail of spines, spiral in the belly. */
  (x, y) => { let d = ell(x, y, 0, 0.05, 0.42, 0, 0.36, 0.17, 1); for (const [a, b] of [[-0.18, 0.02], [-0.02, -0.03], [0.24, 0.03], [0.36, -0.02]]) d = smin(d, c2(x, y, a, 0.36, a + b, 0.05, 0.062, 0.04), 0.05); d = smin(d, c2(x, y, -0.22, 0.48, -0.46, 0.7, 0.085, 0.055), 0.07); d = smin(d, c2(x, y, -0.46, 0.7, -0.4, 0.88, 0.055, 0.045), 0.05); d = smin(d, c2(x, y, -0.41, 0.88, -0.58, 0.85, 0.055, 0.025), 0.04); d = smin(d, c2(x, y, 0.36, 0.44, 0.62, 0.3, 0.07, 0.03), 0.06); d = smin(d, c2(x, y, 0.62, 0.3, 0.74, 0.42, 0.03, 0.012), 0.03); for (let i = 0; i < 6; i++) d = Math.min(d, c2(x, y, -0.16 + i * 0.09, 0.54, -0.12 + i * 0.1, 0.72 + 0.09 * Math.sin(i * 0.63), 0.024, 0.012)); return Math.max(d, -spiral(x, y, 0.05, 0.42, 0.135, 0.011)); },
  /** The Eater: upright, jaws wide open to the sky, a sun in its throat, clawed arms. */
  (x, y) => { let d = c2(x, y, 0.2, 0.42, -0.06, 0.58, 0.14, 0.11); d = smin(d, c2(x, y, -0.06, 0.58, -0.2, 0.7, 0.1, 0.08), 0.06); d = smin(d, c2(x, y, -0.2, 0.71, -0.58, 0.93, 0.075, 0.028), 0.05); d = smin(d, c2(x, y, -0.2, 0.67, -0.56, 0.6, 0.06, 0.024), 0.05); for (let i = 0; i < 5; i++) { d = Math.min(d, c2(x, y, -0.29 - i * 0.062, 0.745 + i * 0.036, -0.31 - i * 0.06, 0.69 + i * 0.044, 0.017, 0.004)); d = Math.min(d, c2(x, y, -0.29 - i * 0.06, 0.66 - i * 0.011, -0.3 - i * 0.058, 0.705 - i * 0.004, 0.014, 0.004)); } d = smin(d, c2(x, y, 0.2, 0.4, 0.05, 0.22, 0.1, 0.06), 0.05); d = smin(d, c2(x, y, 0.05, 0.22, 0.16, 0.05, 0.055, 0.035), 0.03); d = smin(d, c2(x, y, 0.16, 0.05, 0, 0.035, 0.034, 0.018), 0.02); d = smin(d, c2(x, y, 0.26, 0.38, 0.6, 0.24, 0.1, 0.045), 0.05); d = smin(d, c2(x, y, 0.6, 0.24, 0.8, 0.4, 0.045, 0.012), 0.03); d = smin(d, c2(x, y, -0.04, 0.5, -0.2, 0.42, 0.035, 0.022), 0.03); d = Math.min(d, ring(x, y, -0.52, 0.77, 0.055, 0.014), Math.hypot(x + 0.52, y - 0.77) - 0.022); return Math.max(d, -ring(x, y, -0.2, 0.72, 0.026, 0.008), -spiral(x, y, 0.2, 0.42, 0.09, 0.009, -1)); },
  /** The Coil: a many-ribbed swimmer rolled around itself. */
  (x, y) => { const s = spiral(x, y, 0, 0.5, 0.42, 0.05), r = Math.hypot(x, y - 0.5), a = Math.atan2(y - 0.5, x); let d = s; if (r > 0.12 && r < 0.44) d = Math.max(d, 0.006 - Math.abs(Math.sin(a * 13 + r * 9)) * 0.03); d = smin(d, c2(x, y, 0.42, 0.52, 0.64, 0.66, 0.065, 0.03), 0.04); d = Math.min(d, c2(x, y, 0.44, 0.47, 0.62, 0.44, 0.03, 0.012)); for (let i = 0; i < 9; i++) { const q = 1.2 + i * 0.5; d = Math.min(d, c2(x, y, Math.cos(q) * 0.44, 0.5 + Math.sin(q) * 0.44, Math.cos(q + 0.12) * 0.52, 0.5 + Math.sin(q + 0.12) * 0.52, 0.02, 0.006)); } return Math.max(d, -ring(x, y, 0.47, 0.56, 0.018, 0.007)); },
];
/** Depth of a carved figure at (u, v) metres from the panel's middle foot. h: panel height in metres. The ground around the figure is cut back. */
export const reliefDepth = (fig, u, v, h, deep = 0.24) => { const d = FIGURES[fig](u / h, v / h) * h; return deep * smoothstep(0.1, -0.1, d) + deep * 0.35 * smoothstep(-0.1, -0.55, d); };
