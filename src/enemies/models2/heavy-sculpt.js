// Sculpting for the heavy creatures (warhorn, anky, behemoth, rex): a multi-resolution mesher on top of Sculpt, forged plates that fit the body, straps, ropes, chains, timber.
import * as THREE from 'three';
import { Sculpt } from '../../sculpt/sdf.js';
import { horn } from '../../sculpt/parts.js';
import { clamp, lerp, smoothstep, noise3, fbm3, rng } from '../../core/util.js';
const V3 = THREE.Vector3, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vec = { sub, add, len, norm, cross, dot, mix: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)] };
/** Smooth curve through points, returned as n + 1 samples. */
export const spline = (pts, n) => new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal').getPoints(n).map((p) => p.toArray());

/** Rigid move plus scale used while sculpting: p -> pivot + move + R * (p - pivot) * scale. */
export function xform({ pivot = [0, 0, 0], rot = [0, 0, 0], scale = 1, move = [0, 0, 0] } = {}) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), v = new V3(), m = new THREE.Matrix4().compose(new V3(...add(pivot, move)), q, new V3(scale, scale, scale)).multiply(new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]));
  const im = m.clone().invert(); return { q, scale, pt: (p) => v.set(...p).applyMatrix4(m).toArray(), dir: (d) => v.set(...d).applyQuaternion(q).toArray(), geo: (g) => g.applyMatrix4(m), inv: (p) => v.set(...p).applyMatrix4(im).toArray() };
}

export class Flesh extends Sculpt {
  /** Everything added inside fn is scaled about `pivot`, rotated and moved: xf = { pivot, rot, scale, move }. Nests. Apply the same to geometry with xf.geo and to points with xf.pt. */
  under(xf, fn) { const old = this._X || []; this._X = [xf, ...old]; fn(); this._X = old; return this; }
  _pt(p) { p = Array.isArray(p) ? p : p.toArray(); if (this._X) for (const X of this._X) p = X.pt(p); return p; }
  _sc() { let k = 1; if (this._X) for (const X of this._X) k *= X.scale; return k; }
  limb(bone, a, b, ra, rb, o = {}) { a = this._pt(Array.isArray(a) ? a : a.toArray()); b = this._pt(Array.isArray(b) ? b : b.toArray()); const k = this._sc(), X = this._X; this._X = null; super.limb(bone, a, b, ra * k, rb * k, { ...o, k: (o.k ?? this.cell * 3) * k }); this._X = X; return this; }
  _add(type, bone, c, r, d, o = {}) {
    if (type !== 2 && (this._X || o.rot)) { const s = this._sc(); c = this._pt(c); r *= s; d = d.map((q) => q * s); o = { ...o, k: (o.k ?? this.cell * 3) * s }; if (type !== 0) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))); for (const X of this._X || []) q.premultiply(X.q); const e = new THREE.Euler().setFromQuaternion(q.invert()); o.rot = [e.x, e.y, e.z]; } } // Sculpt turns primitives by the inverse of rot; here rot means what it says
    return super._add(type, bone, c, r, d, o);
  }
  /** Primitives within R of a point, optionally filtered. A cheap field for fitting plates. */
  near(c, R, keep) { return this.prims.filter((p) => (!keep || keep(p)) && Math.hypot(c[0] - p.cx, c[1] - p.cy, c[2] - p.cz) - p.br < R); }
  dist(p, list = this.prims) { return this._eval(list, p[0], p[1], p[2], false); }
  normal(p, list = this.prims, e = 0.01) { return norm([this._eval(list, p[0] + e, p[1], p[2], false) - this._eval(list, p[0] - e, p[1], p[2], false), this._eval(list, p[0], p[1] + e, p[2], false) - this._eval(list, p[0], p[1] - e, p[2], false), this._eval(list, p[0], p[1], p[2] + e, false) - this._eval(list, p[0], p[1], p[2] - e, false)]); }
  /** Nearest point on the surface, lifted by gap. */
  snap(p, gap = 0, list = this.prims) { for (let i = 0; i < 6; i++) { const d = this.dist(p, list) - gap; if (Math.abs(d) < 0.002) break; p = add(p, this.normal(p, list), -d * 0.95); } return p; }
  /** March from o along d until the surface is `gap` away. Returns the travelled distance (or max). */
  ray(o, d, max = 4, gap = 0, list = this.prims) { let t = 0; for (let i = 0; i < 60 && t < max; i++) { const q = this.dist([o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t], list) - gap; if (q < 0.003) return t; t += Math.max(q * 0.92, 0.003); } return max; }
  /** Skin weights at any point, so straps and covers move with the hide under them. */
  weights(x, y, z, si, sw, o, list = this.prims) {
    const bw = (this._bw ||= new Float64Array(this.boneDefs.length)); bw.fill(0); let best = 1e9; for (const p of list) { if (p.sub) continue; const q = Math.max(0, this._prim(p, x, y, z)); if (q < best) best = q; }
    for (const p of list) { if (p.sub) continue; bw[p.bone] += p.w * Math.exp(-(Math.max(0, this._prim(p, x, y, z)) - best) / this.blend); }
    let tot = 0; for (let q = 0; q < 4; q++) { let bi = 0, bb = 0; for (let b = 0; b < bw.length; b++) if (bw[b] > bb) { bb = bw[b]; bi = b; } si[o + q] = bi; sw[o + q] = bb; tot += bb; bw[bi] = 0; } for (let q = 0; q < 4; q++) sw[o + q] /= tot || 1;
  }

  /**
   * Mesh the field. cell: base voxel. detail: [{ cell, box: [lo, hi], f(x,y,z) signed distance, negative inside }] regions meshed finer; both resolutions sample the same field, so the seam does not show.
   * disp(x,y,z,i) metres along the normal, evaluated on vertices only. Returns { n, pos, nrm, ao, dis, si, sw, idx, tag[], bone[] }.
   */
  skin({ cell, detail = [], disp = null }) {
    const lap = cell * 1.6, zones = [{ cell, g: detail.length ? (x, y, z) => { let m = -1e9; for (const d of detail) m = Math.max(m, -d.f(x, y, z) - lap); return m; } : null }, ...detail.map((d) => ({ cell: d.cell, g: d.f, box: d.box }))];
    const parts = zones.map((z) => this._zone(z, disp)); if (parts.length === 1) return parts[0];
    const n = parts.reduce((s, p) => s + p.n, 0), out = { n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), ao: new Float32Array(n), dis: new Float32Array(n), si: new Uint16Array(n * 4), sw: new Float32Array(n * 4), idx: [], tag: [], bone: [] }; let o = 0;
    for (const p of parts) { out.pos.set(p.pos, o * 3); out.nrm.set(p.nrm, o * 3); out.ao.set(p.ao, o); out.dis.set(p.dis, o); out.si.set(p.si, o * 4); out.sw.set(p.sw, o * 4); for (const i of p.idx) out.idx.push(i + o); for (const t of p.tag) out.tag.push(t); for (const t of p.bone) out.bone.push(t); o += p.n; } return out;
  }
  _zone({ cell: c, g: keep, box }, disp) {
    const P = this.prims, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pad = c * 3; for (const p of P) if (!p.sub) { const q = [p.cx, p.cy, p.cz]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - p.br - pad); hi[i] = Math.max(hi[i], q[i] + p.br + pad); } }
    if (box) for (let i = 0; i < 3; i++) { lo[i] = Math.max(lo[i], box[0][i] - pad); hi[i] = Math.min(hi[i], box[1][i] + pad); }
    const B = 5, nb = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / c / B)), [nx, ny, nz] = nb.map((n) => n * B), g = new Float32Array(nx * ny * nz), half = c * B * 0.5, hd = half * 1.7321 + c * 1.6, lists = new Array(nb[0] * nb[1] * nb[2]);
    for (let bz = 0; bz < nb[2]; bz++) { const mz = lo[2] + (bz * B + B / 2) * c, slab = P.filter((p) => Math.abs(mz - p.cz) - p.br < hd + p.k + c); for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const mx = lo[0] + (bx * B + B / 2) * c, my = lo[1] + (by * B + B / 2) * c, list = []; for (const p of slab) if (Math.hypot(mx - p.cx, my - p.cy, mz - p.cz) - p.br < hd + p.k + c && this._prim(p, mx, my, mz) < hd * 1.15 + p.k + c) list.push(p);
      let fill = 1, live = false; if (list.length) { const d = this._eval(list, mx, my, mz, false); fill = d > 0 ? 1 : -1; live = Math.abs(d) < hd * 1.4 + c; } if (live && keep && keep(mx, my, mz) > hd + c * 2) live = false; const bi = bx + nb[0] * (by + nb[1] * bz); if (live) lists[bi] = list;
      for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) { let o = bx * B + nx * (by * B + j + ny * (bz * B + k)); for (let i = 0; i < B; i++, o++) g[o] = live ? this._eval(list, lo[0] + (bx * B + i) * c, lo[1] + (by * B + j) * c, lo[2] + (bz * B + k) * c, false) : fill; }
    } }
    const pos = [], vl = [], cellV = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny, cor = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    const L3 = (i, j, k) => lists[((i / B) | 0) + nb[0] * (((j / B) | 0) + nb[1] * ((k / B) | 0))];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const L = L3(i, j, k) || L3(i + 1, j + 1, k + 1); if (!L) continue; const o = i + nx * (j + ny * k); let m = 0; for (let q = 0; q < 8; q++) if (g[o + cor[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue; let n = 0, ax = 0, ay = 0, az = 0;
      for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; const ga = g[o + cor[a]], gb = g[o + cor[b]], t = ga / (ga - gb); ax += (a & 1) + t * ((b & 1) - (a & 1)); ay += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); az += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
      cellV[o] = vl.length; pos.push(lo[0] + (i + ax / n) * c, lo[1] + (j + ay / n) * c, lo[2] + (k + az / n) * c); vl.push(L);
    }
    let idx = []; const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (keep && keep((pos[a * 3] + pos[d * 3]) / 2, (pos[a * 3 + 1] + pos[d * 3 + 1]) / 2, (pos[a * 3 + 2] + pos[d * 3 + 2]) / 2) > 0) return; if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = i + nx * (j + ny * k); if (cellV[o] < 0 && cellV[o - sx] < 0 && cellV[o - sy] < 0) continue; const s = g[o] < 0; if (s !== g[o + sx] < 0) quad(cellV[o - sy - sz], cellV[o - sz], cellV[o], cellV[o - sy], !s); if (s !== g[o + sy] < 0) quad(cellV[o - sx - sz], cellV[o - sx], cellV[o], cellV[o - sz], !s); if (s !== g[o + sz] < 0) quad(cellV[o - sx - sy], cellV[o - sy], cellV[o], cellV[o - sx], !s); }
    const map = new Int32Array(vl.length).fill(-1); let nv = 0; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) map[v] = nv++; idx[i] = map[v]; }
    const out = { n: nv, pos: new Float32Array(nv * 3), nrm: new Float32Array(nv * 3), ao: new Float32Array(nv), dis: new Float32Array(nv), si: new Uint16Array(nv * 4), sw: new Float32Array(nv * 4), idx, tag: new Array(nv), bone: new Array(nv) }, e = c * 0.55, info = {};
    for (let q = 0; q < vl.length; q++) { const v = map[q]; if (v < 0) continue; const L = vl[q]; let x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
      let gx = this._eval(L, x + e, y, z, false) - this._eval(L, x - e, y, z, false), gy = this._eval(L, x, y + e, z, false) - this._eval(L, x, y - e, z, false), gz = this._eval(L, x, y, z + e, false) - this._eval(L, x, y, z - e, false); let l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
      const d0 = clamp(this._eval(L, x, y, z, false), -c * 0.4, c * 0.4); x -= gx * d0; y -= gy * d0; z -= gz * d0; let ao = 0; for (let h = 1; h <= 3; h++) { const s = c * 1.8 * h; ao += Math.max(0, s - this._eval(L, x + gx * s, y + gy * s, z + gz * s, false)) / s / h; } ao = clamp(1 - ao * 0.75, 0.12, 1);
      let best = 1e9, bp = L[0]; for (const p of L) { if (p.sub) continue; const w = this._prim(p, x, y, z); if (w < best) { best = w; bp = p; } } this.weights(x, y, z, out.si, out.sw, v * 4, L); info.nx = gx; info.ny = gy; info.nz = gz; info.ao = ao; info.tag = bp.tag; info.bone = this.boneDefs[bp.bone].name;
      if (disp) { const h = c * 0.5, d = disp(x, y, z, info), dx = (disp(x + h, y, z, info) - d) / h, dy = (disp(x, y + h, z, info) - d) / h, dz = (disp(x, y, z + h, info) - d) / h, k = dx * gx + dy * gy + dz * gz; x += gx * d; y += gy * d; z += gz * d; gx -= dx - gx * k; gy -= dy - gy * k; gz -= dz - gz * k; l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; out.dis[v] = d; }
      out.pos[v * 3] = x; out.pos[v * 3 + 1] = y; out.pos[v * 3 + 2] = z; out.nrm[v * 3] = gx; out.nrm[v * 3 + 1] = gy; out.nrm[v * 3 + 2] = gz; out.ao[v] = ao; out.tag[v] = info.tag; out.bone[v] = info.bone; }
    return out;
  }
}

// ---------------------------------------------------------------- noise for hides
/** Skin folds: thin creases across `s` (a coordinate that runs along the limb), wandering with position. 0 on the bulge, 1 deep in the crease. */
export const crease = (s, x, y, z, freq, wander = 0.35) => { const q = s * freq + wander * 2.2 * noise3(x * 2.1, y * 2.1, z * 2.1) + 0.6 * wander * noise3(x * 6.3 + 5, y * 6.3, z * 6.3), f = Math.abs(q - Math.round(q)) * 2; return (1 - f) ** 4; };
/** Rounded warts and feature scales, 0..1. */
export function warts(x, y, z, f, thr = 0.35) { x *= f; y *= f; z *= f; const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let b = 0; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = xi + i, c = yi + j, d = zi + k, r = noise3(a * 0.73 + 0.31, c * 0.77 + 0.17, d * 0.71 + 0.43); if (r < thr - 0.35) continue; const px = a + 0.5 + r * 0.4, py = c + 0.5 + noise3(a * 0.61 + 9.2, c * 0.83, d * 0.57) * 0.4, pz = d + 0.5 + noise3(a * 0.53, c * 0.67 + 4.1, d * 0.91) * 0.4, q = Math.hypot(x - px, y - py, z - pz) / (0.32 + 0.22 * r); if (q < 1) b = Math.max(b, (1 - q * q) * (0.6 + 0.4 * r)); } return b; }

// ---------------------------------------------------------------- geometry helpers
export function geo(pos, idx, col = null, nrm = null) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); else g.computeVertexNormals(); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
/** Indexed merge that keeps vertex sharing. */
export function join(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; } const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3).fill(1), idx = new Uint32Array(ni); let v = 0, i = 0;
  for (const g of list) { const n = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); pos.set(g.attributes.position.array, v * 3); nrm.set(g.attributes.normal.array, v * 3); if (g.attributes.color) col.set(g.attributes.color.array, v * 3); if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.array[k] + v; else for (let k = 0; k < n; k++) idx[i++] = v + k; v += n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
/** Colour every vertex: fn(x, y, z, nx, ny, nz) -> [r, g, b] (linear albedo). */
export function tone(g, fn) { const p = g.attributes.position, n = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = typeof fn === 'function' ? fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)) : fn; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
/** Hammered meteoric iron on the native-colour iron surface: near black, pitted, brown bloom in the hollows, moss where rain sits, mud toward the ground. */
export const ironTone = (seed = 0, { rust = 0.5, mud = 0, dark = 1, mudY = 0.6 } = {}) => (x, y, z, nx, ny = 0) => {
  const a = fbm3(x * 2.6 + seed, y * 2.6, z * 2.6, 3), b = noise3(x * 9 + seed, y * 9, z * 9), r = 0.62 * smoothstep(0.42 - rust * 0.45, 0.72 - rust * 0.3, a + b * 0.4), pit = smoothstep(0.1, 0.45, noise3(x * 6.5, y * 6.5 + seed, z * 6.5)), d = (0.66 + 0.4 * noise3(x * 4, y * 4 + seed, z * 4)) * (1 - 0.45 * pit) * dark, g = 0.55 * smoothstep(0.55, 1.0, ny * 0.6 + a * 0.9);
  const R = lerp(lerp(d, 1.45 * dark, r), 0.72, g), G = lerp(lerp(d * 0.99, 0.82 * dark, r), 1.02, g), B = lerp(lerp(d * 1.05, 0.5 * dark, r), 0.4, g), m = mud * smoothstep(mudY, mudY * 0.3, y + a * 0.3); return [lerp(R, 1.15, m), lerp(G, 0.9, m), lerp(B, 0.62, m)];
};
const mulTone = (c, f = 3) => (seed = 0, k = 1) => (x, y, z, nx, ny = 0) => { const n = (0.6 + 0.55 * fbm3(x * f + seed, y * f, z * f, 3) + 0.25 * noise3(x * 13, y * 13 + seed, z * 13)) * k, g = 0.55 * smoothstep(0.5, 0.95, ny * 0.6 + noise3(x * 2.4, y * 2.4, z * 2.4 + seed) * 0.8); return [lerp(c[0] * n, 0.8, g), lerp(c[1] * n, 1.1, g), lerp(c[2] * n, 0.42, g)]; };
/** Other old materials as multipliers for the iron slot, so a plate of any stuff stays one mesh with one material. */
export const boneMul = mulTone([3.1, 2.55, 1.8]), hideMul = mulTone([1.5, 1.08, 0.78], 5), stoneMul = mulTone([2.4, 2.25, 1.95], 2.2), fleshMul = (seed = 0) => (x, y, z) => { const n = 0.6 + 0.8 * noise3(x * 8 + seed, y * 8, z * 8); return [1.5 * n, 0.36 * n, 0.32 * n]; };
/** Spikes: every other one is a tusk. */
export const spikeTone = (seed, o) => (seed & 1 ? boneMul(seed) : ironTone(seed, o));
/** Low domed rivet heads at [point, normal] pairs. */
export function rivets(list, r = 0.03, sides = 6) {
  const pos = [], idx = [], nrm = []; for (const [p, n] of list) { const t = norm(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0])), b = cross(n, t), o = pos.length / 3; for (let k = 0; k < 2; k++) for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.2832, rr = r * [1, 0.68][k], h = r * [-0.15, 0.48][k], c = Math.cos(a), s = Math.sin(a); pos.push(...add(add(add(p, t, c * rr), b, s * rr), n, h)); nrm.push(...norm(add([t[0] * c + b[0] * s, t[1] * c + b[1] * s, t[2] * c + b[2] * s], n, [0.35, 1.2][k]))); } pos.push(...add(p, n, r * 0.62)); nrm.push(...n); for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; idx.push(o + i, o + j, o + sides + i, o + j, o + sides + j, o + sides + i, o + sides + i, o + sides + j, o + 2 * sides); } }
  return geo(pos, idx, null, nrm);
}
/**
 * A forged plate that fits the body: a grid of rays marched onto the sculpt, stiffened so it bridges hollows, dented, with a rolled rim and real thickness.
 * at(u, v) -> [origin, dir], u and v in -1..1. gap = clearance over the hide. round = corner cut 0..1. Returns { geometry, grid(u, v) -> [point, normal], center, foot: [points], tone }.
 */
export function fitPlate(F, at, { gap = 0.05, th = 0.03, nu = 9, nv = 7, round = 0.25, dent = 0.02, rim = 0.016, stiff = 3, seed = 1, field = null, shape = null, tone: tn = ironTone(seed), rivet = 0.026, bottom = true, flare = 0, kind = 'iron', grow = 2 } = {}) {
  if (kind === 'fossil') tn = hideMul(seed); else if (kind === 'stone') { tn = stoneMul(seed); th *= 1.7; rim = 0; dent *= 1.3; } const U = nu + 1, W = nv + 1, T = new Float32Array(U * W), O = [], D = [], list = field || F.prims;
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { let u = (i / nu) * 2 - 1, v = (j / nv) * 2 - 1; const u0 = u, v0 = v; if (shape) [u, v] = shape(u, v); else { u = u0 * (1 - round * 0.5 * Math.abs(v0) ** 5); v = v0 * (1 - round * 0.5 * Math.abs(u0) ** 5); } if (!i || !j || i === nu || j === nv) { const q = 1 - 0.3 * Math.max(0, noise3(u0 * 2.6 + seed * 1.7, v0 * 2.6, seed)) - 0.05 * Math.abs(noise3(u0 * 9, v0 * 9, seed)); u *= q; v *= q; } const [o, d] = at(u, v), k = j * U + i; O[k] = o; D[k] = norm(d); T[k] = F.ray(o, D[k], 6, gap, list); }
  for (let s = 0; s < stiff; s++) { const S = T.slice(); for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) { let a = 0, n = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= U || y >= W) continue; a += S[y * U + x]; n++; } T[j * U + i] = Math.min(S[j * U + i], lerp(S[j * U + i], a / n, 0.8)); } }
  const P = T.map ? Array.from(T, (t, k) => add(O[k], D[k], t)) : [], N = [];
  const nrmAt = (Q, i, j) => { const a = Q[j * U + Math.min(U - 1, i + 1)], b = Q[j * U + Math.max(0, i - 1)], c = Q[Math.min(W - 1, j + 1) * U + i], d = Q[Math.max(0, j - 1) * U + i]; let n = norm(cross(sub(a, b), sub(c, d))); const k = j * U + i; if (dot(n, D[k]) > 0) n = [-n[0], -n[1], -n[2]]; return n; };
  for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) N.push(nrmAt(P, i, j)); const top = P.map((p, k) => { const i = k % U, j = (k / U) | 0, e = Math.min(i, nu - i) / nu, f = Math.min(j, nv - j) / nv, ed = Math.min(e * (nu / 2), f * (nv / 2)), q = noise3(p[0] * 3.1 + seed * 7, p[1] * 3.1, p[2] * 3.1), w = noise3(p[0] * 8 + seed, p[1] * 8, p[2] * 8); return add(p, N[k], th + (ed < 0.5 ? rim : 0) + (ed < 0.5 ? flare : 0) - dent * Math.max(0, q) * 2 - dent * 0.55 * w); });
  const TN = []; for (let j = 0; j < W; j++) for (let i = 0; i < U; i++) TN.push(nrmAt(top, i, j)); const pos = [], nrm = [], idx = []; let wind = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * U + i; wind += dot(cross(sub(top[k + 1], top[k]), sub(top[k + U], top[k])), N[k]); } const flip = wind < 0; const tri = (a, b, c, f) => (f ? idx.push(a, c, b) : idx.push(a, b, c));
  top.forEach((p, k) => { pos.push(...p); nrm.push(...TN[k]); }); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * U + i; tri(a, a + 1, a + U, flip); tri(a + 1, a + U + 1, a + U, flip); }
  const bot = top.map((p, k) => add(p, N[k], -th)); if (bottom) { const o = pos.length / 3; bot.forEach((p, k) => { pos.push(...p); nrm.push(-N[k][0], -N[k][1], -N[k][2]); }); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * U + i; tri(a, a + 1, a + U, !flip); tri(a + 1, a + U + 1, a + U, !flip); } }
  const ring = []; for (let i = 0; i < nu; i++) ring.push(i); for (let j = 0; j < nv; j++) ring.push(j * U + nu); for (let i = nu; i > 0; i--) ring.push(nv * U + i); for (let j = nv; j > 0; j--) ring.push(j * U); const mid = ring.reduce((s, k) => add(s, top[k], 1 / ring.length), [0, 0, 0]);
  { const o = pos.length / 3, m = ring.length; ring.forEach((k, r) => { const a = top[ring[(r + m - 1) % m]], b = top[ring[(r + 1) % m]]; let n = norm(cross(sub(b, a), N[k])); if (dot(n, sub(top[k], mid)) < 0) n = [-n[0], -n[1], -n[2]]; pos.push(...top[k], ...bot[k]); nrm.push(...n, ...n); }); for (let r = 0; r < m; r++) { const a = o + r * 2, b = o + ((r + 1) % m) * 2; tri(a, a + 1, b, flip); tri(b, a + 1, b + 1, flip); } }
  const g = geo(pos, idx, null, nrm), grid = (u, v) => { const x = clamp((u + 1) / 2) * nu, y = clamp((v + 1) / 2) * nv, i = Math.min(nu - 1, x | 0), j = Math.min(nv - 1, y | 0), a = x - i, b = y - j, k = j * U + i, m = (A) => add(add(add([0, 0, 0], A[k], (1 - a) * (1 - b)), A[k + 1], a * (1 - b)), add(add([0, 0, 0], A[k + U], (1 - a) * b), A[k + U + 1], a * b)); return [m(top), norm(m(TN))]; };
  // Lashed on with sinew over the rim, never riveted. Fossil plates are old bone scutes sewn to hide. Raw growth creeps up from the flesh.
  const out = [tone(g, tn)], su = len(sub(grid(1, 0)[0], grid(-1, 0)[0])), sv = len(sub(grid(0, 1)[0], grid(0, -1)[0])), over = (u, v, k) => { const [a] = grid(u, v), [b] = grid(u * 0.6, v * 0.6), [, n] = grid(u * 0.9, v * 0.9); return add(add(a, norm(sub(a, b)), k), n, -(th + gap * 0.7)); };
  if (rivet > 0) { const cord = []; [[-0.5, -1], [0.45, -1], [1, -0.4], [1, 0.5], [0.5, 1], [-0.4, 1], [-1, 0.45], [-1, -0.5]].forEach(([u, v], i) => { if ((i * 5 + seed) % 4 === 0) return; const [a, n] = grid(u * 0.7, v * 0.7), [b, m] = grid(u, v); cord.push(horn([add(a, n, -rivet * 0.1), add(b, m, rivet * 0.45), over(u, v, rivet * 0.5)], [rivet * 0.5, rivet * 0.55, rivet * 0.4], { sides: 4, segs: 2, capStart: false })); }); if (cord.length) out.push(tone(join(cord), (x, y, z) => { const n = 0.7 + 0.5 * noise3(x * 25, y * 25, z * 25); return [2.5 * n, 1.75 * n, 1.05 * n]; })); }
  if (kind === 'fossil') [[-0.5, -0.5], [0.12, -0.56], [0.62, -0.28], [-0.62, 0.12], [0.02, 0.06], [0.58, 0.42], [-0.3, 0.62]].forEach(([u, v], i) => { const [p, n] = grid(u + 0.08 * noise3(i, seed), v), [q] = grid(u, v + 0.2), k = 0.8 + 0.35 * noise3(i * 3.1, seed * 1.3), c = 1.75 + 0.55 * noise3(seed, i * 2.2); out.push(scute(p, n, sub(q, p), su * 0.215 * k, sv * 0.205 * k, Math.min(su, sv) * 0.065, seed * 9 + i, 6, [c * 1.15, c, c * 0.74])); });
  for (let i = 0; i < grow; i++) { const e = (seed * 3 + i * 5) % 8, [u, v] = [[-0.7, 1], [1, 0.2], [0.2, -1], [-1, -0.3], [0.7, 1], [1, -0.7], [-0.6, -1], [-1, 0.6]][e], w = 0.3 * noise3(seed, i * 4.4), f = Math.min(su, sv), [a, na] = grid(u, v), [b, nb] = grid(u * 0.62 + w * v, v * 0.62 + w * u), [c, nc] = grid(u * 0.28 - w * v, v * 0.28 + w * u), q = Math.min(f * 0.03, 0.035); out.push(tone(horn([add(add(a, norm(sub(a, b)), q * 1.5), na, -q * 1.6), add(a, na, q * 0.35), add(b, nb, q * 0.2), add(c, nc, -q * 0.3)], [q * 0.7, q * 1.15, q * 0.8, q * 0.15], { sides: 5, segs: 6, flat: 0.7, capStart: false }), fleshMul(seed + i))); }
  const geometry = join(out); geometry.computeBoundingBox(); // far copy: every second grid line, no underside, no rivets
  const fi = [], ii = [], jj = []; for (let i = 0; i < nu; i += 2) ii.push(i); ii.push(nu); for (let j = 0; j < nv; j += 2) jj.push(j); jj.push(nv); const fp = [], fn = []; for (const j of jj) for (const i of ii) { fp.push(...top[j * U + i]); fn.push(...TN[j * U + i]); } const fu = ii.length, w0 = fp.length / 3; for (let j = 0; j < jj.length - 1; j++) for (let i = 0; i < fu - 1; i++) { const a = j * fu + i; const q = flip ? [a, a + fu, a + 1, a + 1, a + fu, a + fu + 1] : [a, a + 1, a + fu, a + 1, a + fu + 1, a + fu]; fi.push(...q); }
  { const R2 = [...ii.map((i) => i), ...jj.slice(1).map((j) => j * U + nu), ...ii.slice(0, -1).reverse().map((i) => nv * U + i), ...jj.slice(1, -1).reverse().map((j) => j * U)], m = R2.length; R2.forEach((k) => { let n = norm(sub(top[k], mid)); n = norm(add(n, N[k], -dot(n, N[k]))); fp.push(...top[k], ...bot[k]); fn.push(...n, ...n); }); for (let r = 0; r < m; r++) { const a = w0 + r * 2, b = w0 + ((r + 1) % m) * 2; if (flip) fi.push(a, b, a + 1, b, b + 1, a + 1); else fi.push(a, a + 1, b, b, a + 1, b + 1); } }
  const far = tone(geo(fp, fi, null, fn), tn); return { geometry, far, grid, center: geometry.boundingBox.getCenter(new V3()).toArray(), foot: P };
}
/** Rays from a tube around the segment A -> B: u sweeps the angle a0..a1 (0 = `up`, positive toward +X-ish side), v runs along the segment s0..s1. */
export const around = (A, B, up, R, [a0, a1], [s0, s1]) => { const ax = norm(sub(B, A)), U = norm(add(up, ax, -dot(up, ax))), W = cross(ax, U); return (u, v) => { const a = lerp(a0, a1, (u + 1) / 2), s = lerp(s0, s1, (v + 1) / 2), c = add(A, sub(B, A), s), d = add([U[0] * Math.cos(a), U[1] * Math.cos(a), U[2] * Math.cos(a)], W, -Math.sin(a)); return [add(c, d, R), [-d[0], -d[1], -d[2]]]; }; };
/** Flat strap (leather or iron band) lying on the body along a path. loop closes it. bones come from the hide under it unless you attach it to one. */
export function strap(F, path, { w = 0.08, th = 0.014, gap = 0.008, n = 24, loop = false, field = null, color = null, seed = 1, sag = 0 } = {}) {
  const pts = loop ? new THREE.CatmullRomCurve3(path.map((p) => new V3(...p)), true, 'centripetal').getPoints(n).map((p) => p.toArray()) : spline(path, n); if (loop) pts.pop(); const L = field || F.prims, m = pts.length, Q = pts.map((p, i) => { const q = F.snap(p, gap, L); return sag ? add(q, [0, -sag * Math.sin((i / (m - 1)) * Math.PI), 0]) : q; });
  const pos = [], nrm = [], idx = []; for (let i = 0; i < m; i++) { const a = Q[loop ? (i + m - 1) % m : Math.max(0, i - 1)], b = Q[loop ? (i + 1) % m : Math.min(m - 1, i + 1)], t = norm(sub(b, a)); let N = F.normal(Q[i], L, 0.03); N = norm(add(N, t, -dot(N, t))); const s = cross(t, N), ww = w * (0.46 + 0.2 * noise3(i * 0.55, seed * 2.3 + w * 9) + 0.08 * noise3(i * 2.1, seed)); const c = [[-ww, 0], [-ww * 0.9, th], [ww * 0.9, th], [ww, 0]]; for (const [x, y] of c) pos.push(...add(add(Q[i], s, x), N, y)); for (const [x, y] of [[-1, 0.2], [-0.35, 1], [0.35, 1], [1, 0.2]]) nrm.push(...norm(add([s[0] * x, s[1] * x, s[2] * x], N, y))); }
  const e = loop ? m : m - 1; for (let i = 0; i < e; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = ((i + 1) % m) * 4 + j; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  { const [a, b, c] = idx, p = (i) => pos.slice(i * 3, i * 3 + 3), f = cross(sub(p(b), p(a)), sub(p(c), p(a))); if (dot(f, nrm.slice(a * 3, a * 3 + 3)) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } }
  const g = geo(pos, idx, null, nrm); g.userData.path = Q; return color ? tone(g, color) : g;
}
/** Chain links along a path. Returns [{ geometry, t }] so links can go on different bones; join them when it is stiff. */
export function links(path, { link = 0.12, th = 0.02, seg = 7, tube = 4, seed = 1, slack = 0 } = {}) {
  const P = path.map((p) => new V3(...p)); if (slack) { const a = P[0], b = P[P.length - 1]; P.splice(0, P.length, ...Array.from({ length: 9 }, (_, i) => { const t = i / 8, q = a.clone().lerp(b, t); q.y -= slack * 4 * t * (1 - t); return q; })); } const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / (link * 0.78))), out = [], X = new V3(1, 0, 0), q = new THREE.Quaternion(), r = new THREE.Quaternion(), R = rng(seed);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, g = new THREE.TorusGeometry(link * 0.36, th, tube, seg).deleteAttribute('uv'); g.scale(1.5, 0.92, 1); q.setFromUnitVectors(X, c.getTangentAt(t)); r.setFromAxisAngle(X, (i % 2 ? Math.PI / 2 : 0) + (R() - 0.5) * 0.5); g.applyMatrix4(new THREE.Matrix4().compose(c.getPointAt(t), q.multiply(r), new V3(1, 1, 1))); out.push({ geometry: g, t, p: c.getPointAt(t).toArray() }); } return out;
}
/** Hewn timber from a to b: chamfered, slightly bowed, worn ends. w, h = section; up = which way h points. */
export function beam(a, b, w, h, { up = [0, 1, 0], segs = 3, seed = 1, wear = 0.012, tn = woodTone(seed) } = {}) {
  const d = norm(sub(b, a)), U0 = Math.abs(dot(d, up)) > 0.95 ? [0, 0, 1] : up, S = norm(cross(U0, d)), U = cross(d, S), c = 0.16, sec = [[-1 + c, -1], [1 - c, -1], [1, -1 + c], [1, 1 - c], [1 - c, 1], [-1 + c, 1], [-1, 1 - c], [-1, -1 + c]], pos = [], idx = [], L = len(sub(b, a));
  for (let i = 0; i <= segs; i++) { const t = i / segs, p = add(a, d, L * t), e = i === 0 || i === segs ? 0.94 : 1; sec.forEach(([x, y], j) => { const n1 = noise3(t * 4 + seed * 3.1, j * 1.7) * wear, n2 = noise3(t * 4 + seed, j * 1.3 + 9) * wear; pos.push(...add(add(p, S, (x * w * 0.5 + n1) * e), U, (y * h * 0.5 + n2) * e)); }); }
  for (let i = 0; i < segs; i++) for (let j = 0; j < 8; j++) { const p = i * 8 + j, q = i * 8 + ((j + 1) % 8); idx.push(p, q, p + 8, q, q + 8, p + 8); } const g0 = geo(pos, idx).toNonIndexed(); g0.computeVertexNormals(); const cp = [], ci = []; for (const [k, s] of [[0, 1], [segs, 0]]) { const o = cp.length / 3; for (let j = 0; j < 8; j++) cp.push(...pos.slice((k * 8 + j) * 3, (k * 8 + j) * 3 + 3)); for (let j = 1; j < 7; j++) s ? ci.push(o, o + j + 1, o + j) : ci.push(o, o + j, o + j + 1); }
  const ends = tone(geo(cp, ci), (x, y, z) => { const q = tn(x, y, z, 0, 0, 0); return [q[0] * 0.62, q[1] * 0.6, q[2] * 0.58]; }); return join([tone(g0, tn), ends]);
}
/** Weathered grey-brown timber, darker where wet, charred with `burn`. */
export const woodTone = (seed = 0, { base = [0.088, 0.066, 0.045], burn = 0 } = {}) => { const k = 0.8 + 0.45 * ((seed * 0.618) % 1); return (x, y, z) => { const n = 0.75 + 0.5 * fbm3(x * 6 + seed, y * 6, z * 6, 2) + 0.25 * noise3(x * 1.3, y * 1.3 + seed, z * 1.3), b = burn * smoothstep(-0.1, 0.35, noise3(x * 1.1 + seed, y * 1.1, z * 1.1)); return [base[0] * n * k * (1 - 0.8 * b), base[1] * n * k * (1 - 0.8 * b), base[2] * n * k * (1 - 0.75 * b)]; }; };
/** Twisted rope or cable along a path. */
export const rope = (path, r = 0.025, { segs = 12, sides = 5, col = [0.11, 0.085, 0.055] } = {}) => tone(horn(path, () => r, { segs, sides, twist: segs * 0.7, ridges: 0.12 }), (x, y, z) => { const n = 0.7 + 0.6 * noise3(x * 22, y * 22, z * 22); return [col[0] * n, col[1] * n, col[2] * n]; });
/** Tooth or claw: curved cone from root to tip, grimy root, stained body, worn tip. blunt 0..1. */
export function fang(root, dir, L, r, { bend = [0, 0, 0], sides = 6, segs = 3, flat = 0.7, blunt = 0.12, seed = 1, cols = [[0.09, 0.055, 0.03], [0.34, 0.27, 0.16], [0.42, 0.36, 0.25]] } = {}) {
  const d = norm(dir), a = add(root, d, -L * 0.22), m = add(add(root, d, L * 0.45), bend, 0.4), b = add(add(root, d, L), bend), g = horn([a, m, b], (t) => r * (t < 0.2 ? 0.92 + t * 0.4 : lerp(1, blunt, ((t - 0.2) / 0.8) ** 1.25)), { sides, segs, flat, capStart: false }), n = noise3(seed * 7.7, 3.1);
  return tone(g, (x, y, z) => { const t = clamp(dot(sub([x, y, z], a), d) / (L * 1.22)), k = 0.85 + 0.35 * n + 0.2 * noise3(x * 30, y * 30, z * 30), A = t < 0.45 ? cols[0] : cols[1], B = t < 0.45 ? cols[1] : cols[2], q = smoothstep(t < 0.45 ? 0.1 : 0.45, t < 0.45 ? 0.45 : 0.9, t); return [lerp(A[0], B[0], q) * k, lerp(A[1], B[1], q) * k, lerp(A[2], B[2], q) * k]; });
}
/** Big keratin horn: growth rings near the base, long splits, chipped, pale worn tip or a snapped end. radii along the length. */
export function keratin(pts, radii, { sides = 10, segs = 18, rings = 0.1, ringTo = 0.55, flat = 1, seed = 1, base = [0.13, 0.1, 0.07], mid = [0.2, 0.165, 0.12], tip = [0.05, 0.042, 0.036], snapped = false } = {}) {
  const g = horn(pts, radii, { sides, segs, flat }), p = g.attributes.position, c = new THREE.CatmullRomCurve3(pts.map((q) => new V3(...q))), col = new Float32Array(p.count * 3), v = new V3(), R = rng(seed);
  for (let i = 0; i < p.count; i++) { const r = i >= (segs + 1) * sides ? (i === (segs + 1) * sides ? 0 : segs) : (i / sides) | 0, t = r / segs, o = c.getPointAt(t); v.fromBufferAttribute(p, i).sub(o); const a = (i % sides) / sides * 6.28, ring = (r % 2 ? -1 : 1) * rings * smoothstep(ringTo, 0.05, t) * (0.6 + 0.8 * R()), gr = noise3(Math.cos(a) * 3 + seed, Math.sin(a) * 3, t * 2.5) * 0.09 + noise3(Math.cos(a) * 6, Math.sin(a) * 6 + seed, t * 9) * 0.06; v.multiplyScalar(1 + ring + gr); if (snapped && r >= segs - 1) v.addScaledVector(c.getTangentAt(1), (R() - 0.5) * 0.1); p.setXYZ(i, o.x + v.x, o.y + v.y, o.z + v.z);
    const k = (r % 2 ? 0.68 : 1.05) * (0.8 + 0.5 * noise3(Math.cos(a) * 5 + seed, Math.sin(a) * 5, t * 4) + 0.15), q = smoothstep(0, 0.3, t), w = smoothstep(0.55, 0.95, t); for (let j = 0; j < 3; j++) col[i * 3 + j] = (snapped && r === segs ? mid[j] * 1.5 : lerp(lerp(base[j], mid[j], q), tip[j], w)) * k; }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
/** Eyeball looking along dir: dark sclera rim, dull iris, slit pupil. */
export function eyeball(c, dir, r, { iris = [0.16, 0.085, 0.02], seg = 12, slit = 0.3 } = {}) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)).deleteAttribute('uv').deleteAttribute('normal'); const p = g.attributes.position; g.computeVertexNormals(); const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...dir).normalize()), col = [];
  g.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, a = Math.hypot(x, y); if (z > 0 && Math.abs(x) < slit * 0.45 * (1 - (y / 0.62) ** 2) && Math.abs(y) < 0.62) col.push(0.003, 0.003, 0.003); else if (z > 0 && a < 0.72) { const k = 1.1 - a * 0.6; col.push(iris[0] * k, iris[1] * k, iris[2] * k); } else col.push(0.03, 0.014, 0.01); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.applyQuaternion(q); g.translate(...c); return g;
}
/** Ragged hide or cloth hanging from a line: top edge points, drop, folds. Two sided. */
export function drape(top, drop, { nu = 12, nv = 6, fold = 0.04, out = [0, 0, 1], rag = 0.3, seed = 1, tn = null, th = 0.012 } = {}) {
  const T = spline(top, nu), pos = [], idx = [], O = norm(out); for (const s of [1, -1]) for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, r = 1 - rag * Math.max(0, noise3(u * 9 + seed, 2.2) + 0.25) * (v > 0.99 ? 1 : v), f = fold * v * (Math.sin(u * 19 + seed) + noise3(u * 7, v * 2 + seed) * 1.6) + 0.05 * Math.sin(v * 3) * drop[1] * -0.3; pos.push(...add(add(T[i], drop, v * r), O, f + s * th * 0.5)); }
  const U = nu + 1, off = U * (nv + 1); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * U + i; idx.push(a, a + U, a + 1, a + 1, a + U, a + U + 1); const b = a + off; idx.push(b, b + 1, b + U, b + 1, b + U + 1, b + U); }
  const g = geo(pos, idx); { const n = g.attributes.normal, m = n.getX(0) * O[0] + n.getY(0) * O[1] + n.getZ(0) * O[2]; let s = 0; for (let i = 0; i < off; i++) s += n.getX(i) * O[0] + n.getY(i) * O[1] + n.getZ(i) * O[2]; if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); } void m; }
  return tn ? tone(g, tn) : g;
}
/** Leather and raw hide colours for the `skin` scan. */
export const leatherTone = (seed = 0, base = [0.075, 0.045, 0.026], amt = 0.6) => (x, y, z) => { const n = 1 + amt * fbm3(x * 5 + seed, y * 5, z * 5, 3) * 1.4; return [base[0] * n, base[1] * n, base[2] * n]; };
/** A small rigid sculpt as plain geometry: fn(F) adds primitives to bone 'root'. paint(i) -> [r, g, b], AO is multiplied in. */
export function carve(fn, cell, paint, disp = null) { const F = new Flesh({ cell }); fn(F); const s = F.skin({ cell, disp }), col = new Float32Array(s.n * 3), i = {}; for (let k = 0; k < s.n; k++) { i.x = s.pos[k * 3]; i.y = s.pos[k * 3 + 1]; i.z = s.pos[k * 3 + 2]; i.nx = s.nrm[k * 3]; i.ny = s.nrm[k * 3 + 1]; i.nz = s.nrm[k * 3 + 2]; i.d = s.dis[k]; i.tag = s.tag[k]; const c = paint(i), a = 0.35 + 0.65 * s.ao[k]; for (let j = 0; j < 3; j++) col[k * 3 + j] = c[j] * a; } return geo(s.pos, s.idx, col, s.nrm); }
/** Bony scute: a low keeled dome sunk in the hide at p, facing n, keel along d. */
export function scute(p, n, d, w, l, h, seed = 1, sides = 8, col = [0.15, 0.125, 0.09]) {
  n = norm(n); const f = norm(add(d, n, -dot(d, n))), s = cross(n, f), pos = [], idx = [], c = [], R = rng(seed), P = (x, y, z) => pos.push(...add(add(add(p, s, x), f, y), n, z)), k0 = 0.75 + R() * 0.5;
  for (const [k, z, b] of [[1, -0.25, 0.35], [0.94, 0.14, 0.6], [0.5, 0.62, 0.95]]) for (let i = 0; i < sides; i++) { const a = (i / sides) * 6.2832, j = 1 + 0.16 * noise3(i * 1.7 + seed, seed * 3.1); P(Math.sin(a) * w * k * j * (k < 0.6 ? 0.45 : 1), Math.cos(a) * l * k * j - (k < 0.6 ? l * 0.12 : 0), h * z); c.push(col[0] * b * k0, col[1] * b * k0, col[2] * b * k0); }
  P(0, l * 0.12, h * 0.9); P(0, -l * 0.42, h * (0.95 + R() * 0.2)); for (let i = 0; i < 2; i++) c.push(col[0] * 1.35 * k0, col[1] * 1.35 * k0, col[2] * 1.35 * k0); const q = sides * 3;
  for (let r = 0; r < 2; r++) for (let i = 0; i < sides; i++) { const a = r * sides + i, b = r * sides + ((i + 1) % sides); idx.push(a, a + sides, b, b, a + sides, b + sides); } for (let i = 0; i < sides; i++) { const a = 2 * sides + i, b = 2 * sides + ((i + 1) % sides), t = Math.cos(((i + 0.5) / sides) * 6.2832) > 0 ? q : q + 1; idx.push(a, t, b); } idx.push(2 * sides + (sides >> 2), q, q + 1, 2 * sides + sides - (sides >> 2), q + 1, q);
  const g = geo(pos, idx, c), nn = g.attributes.normal; if (nn.getX(q) * n[0] + nn.getY(q) * n[1] + nn.getZ(q) * n[2] < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); } return g;
}
