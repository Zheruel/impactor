// Shared core of the thrall, gorehound and hexfrill: adaptive sculpt mesher with three LODs, one multi-surface hide material, detail geometry, rig assembly.
// The animation core lives in shared-a-anim.js.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { Sculpt } from '../../sculpt/sdf.js';
import { painted, clonePainted, PAL } from '../../render/materials.js';
import { surface } from '../../render/surfaces.js';
import { Gore } from '../gore.js';
import { TAU, clamp, noise3, rng, smoothstep } from '../../core/util.js';
await MeshoptSimplifier.ready;

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, _c = new THREE.Color();
/** Surface kinds, chosen per vertex. SKIN uses the material's own scan; cards are alpha-cut sheets with u across and v along. */
export const SKIN = 0, BONE = 1, CLOTH = 2, IRON = 3, FLESH = 4, EYE = 5, MEMBRANE = 6, HAIR = 7, QUILL = 8, RAG = 9, SCUTE = 10;

// ---------------------------------------------------------------- mesher
/** Sculpt with a faster mesher that can sample different parts of ONE field at different resolutions. Overlapping pieces share surface, normals and weights, so seams do not show. */
export class Field extends Sculpt {
  constructor(o) { super({ cell: 0.02, ...o }); this.ao = o.ao ?? 0.022; }
  _base(L, x, y, z) {
    let d = 1e3; for (let i = 0; i < L.length; i++) { const p = L[i], q = this._prim(p, x, y, z), k = p.k; if (p.sub) { const h = k > 0 ? Math.max(k - Math.abs(-q - d), 0) / k : 0; d = Math.max(d, -q) + h * h * k * 0.25; } else { const h = k > 0 ? Math.max(k - Math.abs(d - q), 0) / k : 0; d = Math.min(d, q) - h * h * k * 0.25; } } return d;
  }
  _full(L, x, y, z) { const d = this._base(L, x, y, z); return this.disp && d < this.dispMax * 4 && d > -this.dispMax * 4 ? d - this.disp(x, y, z) : d; }
  /** Mesh the part of the field inside [lo, hi]. keep(x,y,z) > 0 selects triangles by centroid. */
  mesh({ cell: c, lo, hi, keep = null }) {
    const B = 8, P = this.prims, nb = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / c / B) + 1), [nx, ny, nz] = nb.map((n) => n * B); const g = new Float32Array(nx * ny * nz), hb = c * B * 0.5 * 1.7321 + c, dm = this.dispMax, lists = new Array(nb[0] * nb[1] * nb[2]), sub = [];
    for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const x0 = lo[0] + bx * B * c, y0 = lo[1] + by * B * c, z0 = lo[2] + bz * B * c, h = c * (B - 1) * 0.5, mx = x0 + h, my = y0 + h, mz = z0 + h, L = [], full = [];
      for (const p of P) { if (Math.hypot(mx - p.cx, my - p.cy, mz - p.cz) - p.br > hb + p.k + dm + 0.05) continue; const q = this._prim(p, mx, my, mz); if (q < (hb + dm) * 1.3 + p.k + 0.045) full.push(p); if (q < (hb + dm) * 1.25 + p.k) L.push(p); }
      let fill = 1, live = false; if (L.length) { const d = this._base(L, mx, my, mz); fill = d > 0 ? 1 : -1; live = Math.abs(d) < (hb + dm) * 1.3; } if (live) lists[bx + nb[0] * (by + nb[1] * bz)] = full;
      for (let s = 0; s < 8; s++) {
        const i0 = (s & 1) * 4, j0 = ((s >> 1) & 1) * 4, k0 = (s >> 2) * 4; let near = false, f = fill;
        if (live) { const d = this._base(L, x0 + (i0 + 1.5) * c, y0 + (j0 + 1.5) * c, z0 + (k0 + 1.5) * c); f = d > 0 ? 1 : -1; near = Math.abs(d) < (c * 2.6 + c + dm) * 1.35; }
        if (near) sub.push(bx * B + i0, by * B + j0, bz * B + k0);
        for (let k = k0; k < k0 + 4; k++) for (let j = j0; j < j0 + 4; j++) { let o = bx * B + i0 + nx * (by * B + j + ny * (bz * B + k)); for (let i = i0; i < i0 + 4; i++, o++) g[o] = near ? this._full(L, x0 + i * c, y0 + j * c, z0 + k * c) : f; }
      }
    }
    const pos = [], idx = [], vl = [], cellV = new Int32Array(nx * ny * nz).fill(-1), sy = nx, sz = nx * ny, cor = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    for (let s = 0; s < sub.length; s += 3) for (let k = sub[s + 2]; k < Math.min(sub[s + 2] + 4, nz - 1); k++) for (let j = sub[s + 1]; j < Math.min(sub[s + 1] + 4, ny - 1); j++) for (let i = sub[s]; i < Math.min(sub[s] + 4, nx - 1); i++) {
      const o = i + nx * (j + ny * k); let m = 0; for (let q = 0; q < 8; q++) if (g[o + cor[q]] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      let n = 0, ax = 0, ay = 0, az = 0; for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; const ga = g[o + cor[a]], gb = g[o + cor[b]], t = ga / (ga - gb); ax += (a & 1) + t * ((b & 1) - (a & 1)); ay += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); az += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
      cellV[o] = pos.length / 3; pos.push(lo[0] + (i + ax / n) * c, lo[1] + (j + ay / n) * c, lo[2] + (k + az / n) * c); vl.push(lists[(i >> 3) + nb[0] * ((j >> 3) + nb[1] * (k >> 3))]);
    }
    const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (keep) { const x = (pos[a * 3] + pos[d * 3]) / 2, y = (pos[a * 3 + 1] + pos[d * 3 + 1]) / 2, z = (pos[a * 3 + 2] + pos[d * 3 + 2]) / 2; if (keep(x, y, z) <= 0) return; } if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
    for (let s = 0; s < sub.length; s += 3) for (let k = Math.max(1, sub[s + 2]); k < sub[s + 2] + 4; k++) for (let j = Math.max(1, sub[s + 1]); j < sub[s + 1] + 4; j++) for (let i = Math.max(1, sub[s]); i < sub[s] + 4; i++) {
      const o = i + nx * (j + ny * k), v = g[o] < 0; if (i < nx - 1 && v !== g[o + 1] < 0) quad(cellV[o - sy - sz], cellV[o - sz], cellV[o], cellV[o - sy], !v); if (j < ny - 1 && v !== g[o + sy] < 0) quad(cellV[o - 1 - sz], cellV[o - 1], cellV[o], cellV[o - sz], !v); if (k < nz - 1 && v !== g[o + sz] < 0) quad(cellV[o - 1 - sy], cellV[o - sy], cellV[o], cellV[o - 1], !v);
    }
    // Attributes, only for vertices that survived the crop.
    const map = new Int32Array(pos.length / 3).fill(-1); let nv = 0; for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) map[v] = nv++; idx[i] = map[v]; }
    const p2 = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), ao = new Float32Array(nv), prim = new Uint16Array(nv), si = new Uint8Array(nv * 4), sw = new Float32Array(nv * 4), e = c * 0.55, bw = new Float64Array(this.boneDefs.length), ds = new Float64Array(P.length), id = new Map(P.map((p, i) => [p, i]));
    for (let v0 = 0; v0 < map.length; v0++) {
      const v = map[v0]; if (v < 0) continue; let x = pos[v0 * 3], y = pos[v0 * 3 + 1], z = pos[v0 * 3 + 2]; const L = vl[v0] || P;
      const a = this._full(L, x + e, y - e, z - e), b = this._full(L, x - e, y - e, z + e), d = this._full(L, x - e, y + e, z - e), f = this._full(L, x + e, y + e, z + e); let gx = a - b - d + f, gy = -a - b + d + f, gz = -a + b - d + f; const l = Math.hypot(gx, gy, gz) || 1, gl = l / (4 * e), off = clamp((a + b + d + f) / 4 / Math.max(gl, 0.5), -c * 0.6, c * 0.6); gx /= l; gy /= l; gz /= l;
      x -= gx * off; y -= gy * off; z -= gz * off; p2[v * 3] = x; p2[v * 3 + 1] = y; p2[v * 3 + 2] = z; nrm[v * 3] = gx; nrm[v * 3 + 1] = gy; nrm[v * 3 + 2] = gz;
      let s = 0; for (let q = 1; q <= 3; q++) { const h = this.ao * q; s += Math.max(0, h - this._base(L, x + gx * h, y + gy * h, z + gz * h)) / h / q; } ao[v] = clamp(1 - s * 0.72, 0.1, 1);
      bw.fill(0); let best = 1e9, bp = L[0]; for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.sub) continue; const q = (ds[i] = Math.max(0, this._prim(p, x, y, z))); if (q < best) { best = q; bp = p; } }
      for (let i = 0; i < L.length; i++) { const p = L[i]; if (!p.sub) bw[p.bone] += p.w * Math.exp(-(ds[i] - best) / this.blend); } const own = this.owner?.(x, y, z); if (own) { let t = 0; for (let i = 0; i < bw.length; i++) { t += bw[i]; bw[i] *= 1 - own[1]; } bw[this._bi(own[0])] += t * own[1]; } prim[v] = id.get(bp); let tot = 0;
      for (let q = 0; q < 4; q++) { let bi = 0, bb = 0; for (let i = 0; i < bw.length; i++) if (bw[i] > bb) { bb = bw[i]; bi = i; } if (bb < 0.02) bb = 0; si[v * 4 + q] = bi; sw[v * 4 + q] = bb; tot += bb; bw[bi] = 0; } for (let q = 0; q < 4; q++) sw[v * 4 + q] /= tot || 1;
    }
    return { pos: p2, nrm, ao, prim, si, sw, idx: new Uint32Array(idx), n: nv };
  }
  /** Set field.owner = (x,y,z) => [boneName, 0..1] | null to hand a spot to one bone (upper jaw against lower jaw). */
  _bi(n) { return this.boneDefs.findIndex((b) => b.name === n); }
  /** Skin weights at a point: [[boneName, weight], ...]. */
  weights(x, y, z) { const w = new Map(); let best = 1e9; const d = this.prims.map((p) => { if (p.sub) return 1e9; const q = Math.max(0, this._prim(p, x, y, z)); if (q < best) best = q; return q; }); this.prims.forEach((p, i) => { if (d[i] < 1e8) { const n = this.boneDefs[p.bone].name; w.set(n, (w.get(n) || 0) + p.w * Math.exp(-(d[i] - best) / this.blend)); } }); return [...w].sort((a, b) => b[1] - a[1]).slice(0, 4); }
  /** Moves a point onto the surface, off metres outside it. push: only move points that are closer than off. */
  snap(p, off = 0, push = false) { const e = 0.003, q = [...p]; for (let i = 0; i < 6; i++) { const d = this._full(this.prims, ...q), f = off - d; if (push && f < 0) break; if (Math.abs(f) < 3e-4) break; const g = [0, 1, 2].map((k) => { const a = [...q], b = [...q]; a[k] += e; b[k] -= e; return this._base(this.prims, ...a) - this._base(this.prims, ...b); }), l = Math.hypot(...g) || 1; for (let k = 0; k < 3; k++) q[k] += (g[k] / l) * f; } return q; }
  /** Strap, bandage or torn cloth lying on the body: a strip along pts, wrapped onto the surface. v runs v0..v1 (below 0.75 the end does not fray). Returns { geometry, w }. */
  wrap(pts, width, { off = 0.004, segs = 16, across = 3, side = null, v0 = 0, v1 = 0.7, push = false, wave = 0, seed = 1, closed = false } = {}) {
    const C = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed), pos = [], uv = [], idx = [], ws = [], P = new V3(), T = new V3(), S = new V3(); const W = typeof width === 'function' ? width : () => width;
    for (let i = 0; i <= segs; i++) { const t = i / segs; C.getPointAt(t, P); C.getTangentAt(t, T); const c = this.snap([P.x, P.y, P.z], off, push), e = 0.004, n = [0, 1, 2].map((k) => { const a = [...c], b = [...c]; a[k] += e; b[k] -= e; return this._base(this.prims, ...a) - this._base(this.prims, ...b); }); if (side) S.set(...side); else S.set(...n).cross(T); S.addScaledVector(T, -S.dot(T)).normalize();
      for (let j = 0; j <= across; j++) { const u = j / across, x = (u - 0.5) * W(t), o = off + wave * noise3(t * 9 + seed, u * 3, seed); const q = this.snap([c[0] + S.x * x, c[1] + S.y * x, c[2] + S.z * x], o, push); pos.push(...q); uv.push(u, v0 + (v1 - v0) * t); ws.push(this.weights(...q)); } }
    for (let i = 0; i < segs; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); let k = 0; const N = ws.length; return { geometry: g, w: () => ws[k++ % N] };
  }
  /** Bounds of the solid prims. */
  bounds(pad = 0.03) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of this.prims) if (!p.sub) { const q = [p.cx, p.cy, p.cz]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - p.br - pad); hi[i] = Math.max(hi[i], q[i] + p.br + pad); } } return [lo, hi]; }
  /**
   * pieces: [{ cell, tris: [lod0, lod1, lod2], box?: [lo, hi] }]. Entries with a box are fine patches, the entry without one takes everything else.
   * Returns the shared surface { pos, nrm, ao, prim, si, sw, lods: [idx, idx, idx] }.
   */
  surface(pieces) {
    const [lo, hi] = this.bounds(this.dispMax + 0.02), boxes = pieces.filter((p) => p.box).map((p) => p.box), out = { chunks: [] }, inside = (b, x, y, z) => Math.min(x - b[0][0], b[1][0] - x, y - b[0][1], b[1][1] - y, z - b[0][2], b[1][2] - z);
    for (const p of pieces) {
      const c = p.cell; let m; if (p.box) { const b = p.box; m = this.mesh({ cell: c, lo: b[0].map((v) => v - c * 4), hi: b[1].map((v) => v + c * 4), keep: (x, y, z) => inside(b, x, y, z) + c * 1.2 }); }
      else m = this.mesh({ cell: c, lo, hi, keep: boxes.length ? (x, y, z) => { let d = -1; for (const b of boxes) d = Math.max(d, inside(b, x, y, z)); return c * 0.7 - d; } : null });
      if (!m.idx.length) continue; const lods = []; let src = m.idx; p.tris.forEach((t, i) => { const tgt = Math.min(src.length, t * 3), w = i === 0 ? 0.012 : i === 1 ? 0.008 : 0.004; src = tgt < src.length ? MeshoptSimplifier.simplifyWithAttributes(src, m.pos, 3, m.nrm, 3, [w, w, w].map((q) => q * (p.sharp ?? 1) * 40), null, tgt, 1, i === 2 ? ['Prune'] : [])[0] : src; lods.push(src); });
      out.chunks.push({ ...m, lods });
    }
    return out;
  }
}

// ---------------------------------------------------------------- vertex packing
/** kind, a, b travel in the integer part of the vertex colour so that severed limbs (which only copy position, normal and colour) keep their surfaces. a, b in 0..1: wetness + telegraph mask, or card u + v. */
const pack = (col, o, c, kind, a, b) => { col[o] = clamp(c.r, 0, 0.98) + kind; col[o + 1] = clamp(c.g, 0, 0.98) + Math.round(clamp(a) * 255); col[o + 2] = clamp(c.b, 0, 0.98) + Math.round(clamp(b) * 255); };

/**
 * Collects the sculpted surface and loose parts of one creature and turns them into three LOD geometries per variant.
 * part(bone, geometry, { color: hex | (x,y,z,nx,ny,nz,c) => void, kind, wet, tele, lod, w: [[bone, weight]..] | (x,y,z) => [[bone, weight]..] }): lod = last LOD that shows it. A geometry with a `uv` attribute is a card (or an eye).
 */
export class Kit {
  constructor(bones) { this.bones = bones; this.ix = Object.fromEntries(bones.map((b, i) => [b.name, i])); this.pos = Object.fromEntries(bones.map((b) => [b.name, b.pos])); }
  /** surf from Field.surface, paint(info, color, f) with f = { kind, wet, tele }, warp(info, p) moves vertices for a variant. */
  build(field, surf, parts, { paint, warp = null }) {
    const lods = [0, 1, 2].map((lod) => {
      const pos = [], nrm = [], col = [], si = [], sw = [], idx = [], info = {}, f = {}, q = [0, 0, 0];
      for (const ch of surf.chunks) {
        const map = new Map(); for (const v of ch.lods[lod]) { let k = map.get(v); if (k === undefined) { k = pos.length / 3; map.set(v, k); const j = v * 3, p = field.prims[ch.prim[v]]; Object.assign(info, { x: ch.pos[j], y: ch.pos[j + 1], z: ch.pos[j + 2], nx: ch.nrm[j], ny: ch.nrm[j + 1], nz: ch.nrm[j + 2], ao: ch.ao[v], tag: p.tag, bone: this.bones[p.bone].name });
          f.kind = SKIN; f.wet = 0; f.tele = 0; paint(info, _c, f); const a = 0.3 + 0.7 * info.ao; _c.multiplyScalar(a); q[0] = info.x; q[1] = info.y; q[2] = info.z; warp?.(info, q); pos.push(q[0], q[1], q[2]); nrm.push(info.nx, info.ny, info.nz); const o = col.length; col.push(0, 0, 0); pack(col, o, _c, f.kind, f.wet, f.tele); for (let n = 0; n < 4; n++) { si.push(ch.si[v * 4 + n]); sw.push(ch.sw[v * 4 + n]); } } idx.push(k); }
      }
      for (const p of parts) {
        if (lod > (p.lod ?? 2) || lod < (p.from ?? 0)) continue; const g = p.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color, o0 = pos.length / 3;
        for (let v = 0; v < P.count; v++) {
          const x = P.getX(v), y = P.getY(v), z = P.getZ(v); pos.push(x, y, z); nrm.push(N.getX(v), N.getY(v), N.getZ(v)); if (typeof p.color === 'function') p.color(x, y, z, N.getX(v), N.getY(v), N.getZ(v), _c, U?.getX(v), U?.getY(v)); else _c.set(p.color ?? 0xffffff); if (C) _c.setRGB(_c.r * C.getX(v), _c.g * C.getY(v), _c.b * C.getZ(v));
          const o = col.length; col.push(0, 0, 0); if (U) pack(col, o, _c, p.kind, U.getX(v), U.getY(v)); else pack(col, o, _c, p.kind ?? BONE, p.wetAt ? p.wetAt(x, y, z) : p.wet ?? 0, p.teleAt ? p.teleAt(x, y, z) : p.tele ?? 0);
          const w = typeof p.w === 'function' ? p.w(x, y, z, U?.getX(v), U?.getY(v)) : p.w; if (w) { let t = 0; for (const e of w) t += e[1]; const s = [...w].sort((a, b) => b[1] - a[1]); for (let n = 0; n < 4; n++) { si.push(s[n] ? this.ix[s[n][0]] : 0); sw.push(s[n] ? s[n][1] / t : 0); } } else { si.push(this.ix[p.bone], 0, 0, 0); sw.push(1, 0, 0, 0); }
        }
        if (g.index) for (const i of g.index.array) idx.push(i + o0); else for (let i = 0; i < P.count; i++) idx.push(i + o0);
      }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); G.setIndex(idx); G.computeBoundingSphere(); return G;
    });
    lods[1].boundingSphere = lods[2].boundingSphere = lods[0].boundingSphere; return { bones: this.bones, pos: this.pos, lods, tris: lods.map((g) => g.index.count / 3) };
  }
}

// ---------------------------------------------------------------- material
/**
 * The creature hide: painted() with wounds, plus per-vertex surface kinds. Extra live uniforms on userData.u: uTele (telegraph light), uEyes (ember), uTrans (light through membranes), uSway (cards: x, z push in metres), uOff (loose limbs: bind-space offset).
 */
export function hideMat({ tex = 'skin', scale = 2.4, bump = 1.2, contrast = 1.15, rough = 0.85, film = 0.3, boneScale = 5, scuteScale = 4, trans = 0.5, iris = [0.16, 0.1, 0.05], slit = 0.35 } = {}) {
  const m = painted({ tex, scale, bump, contrast, rough, film, native: 0, space: 'object', gore: true, rim: 0.45, opts: { side: THREE.DoubleSide, shadowSide: THREE.BackSide } }), B = surface('bone'), I = surface('iron'), H = surface('hide'), F = surface('flesh'), u = m.userData.u;
  Object.assign(u, { tBoneN: { value: B.n }, tIronA: { value: I.a }, tIronN: { value: I.n }, tHideA: { value: H.a }, tHideN: { value: H.n }, uMB: { value: B.meanV }, uMI: { value: I.meanV }, uMH: { value: H.meanV }, uMF: { value: F.meanV }, uKS: { value: new V3(boneScale, 3.2, scuteScale) }, uTele: { value: new THREE.Color(0, 0, 0) }, uEyes: { value: new THREE.Color(0, 0, 0) }, uIris: { value: new THREE.Color(...iris) }, uSlit: { value: slit }, uTrans: { value: trans }, uOff: { value: new V3() } });
  const key = m.customProgramCacheKey(), base = m.onBeforeCompile; m.customProgramCacheKey = () => `${key}-hideA`;
  m.onBeforeCompile = (s, r) => {
    base(s, r); const must = (t, a, b) => { if (!t.includes(a)) console.warn('hideMat: anchor missing', a.slice(0, 40)); return t.replace(a, b); };
    s.vertexShader = must(s.vertexShader, '#include <common>', '#include <common>\n varying vec4 vKA; varying vec4 vKB; varying vec3 vKX; uniform vec3 uOff;');
    s.vertexShader = must(s.vertexShader, '#include <color_vertex>', `#include <color_vertex>
      { vec3 kq = floor(color); vColor.rgb = color - kq; float k = kq.x; vKX = vec3(kq.yz / 255., k > 6.5 && k < 9.5 ? k - 7. : -1.);
        vKA = vec4(k == 1. ? 1. : 0., k == 2. || k == 9. ? 1. : 0., k == 3. ? 1. : 0., k == 4. ? 1. : 0.); vKB = vec4(k == 5. ? 1. : 0., k == 6. ? 1. : 0., k > 6.5 && k < 9.5 ? 1. : 0., k == 10. ? 1. : 0.); }`);
    s.vertexShader = must(s.vertexShader, 'vPP = position; vPN = normal;', 'vPP = position + uOff; vPN = normal;');
    let f = s.fragmentShader;
    f = must(f, '#include <common>', `#include <common>
      varying vec4 vKA; varying vec4 vKB; varying vec3 vKX; uniform sampler2D tBoneN, tIronA, tIronN, tHideA, tHideN; uniform vec3 uMB, uMI, uMH, uMF, uKS, uTele, uEyes, uIris; uniform float uSlit, uTrans; float pEye, pGl, pVein;
      float hs1(float n){ return fract(sin(n*127.1)*43758.5453); }
      float cardCut(float ty, vec2 q, vec3 p, float holeT){ // > 0 keeps the pixel
        vec2 fw = max(fwidth(q), vec2(1e-4)); float seed = floor(p.x*13.+p.y*7.);
        if (ty < .5) { float c = floor(q.x*3.1), s = (q.x + sin(q.y*4.+c*2.1)*.05*q.y + sin(q.y*9.+q.x*14.)*.018)*13., id = floor(s), h = hs1(id+seed), h2 = hs1(c+seed*1.7+5.), x = abs(fract(s)-.5+(h-.5)*.5); float w = mix(.17+.3*h,.5,smoothstep(.35,1.2,fw.x*13.))*(1.-q.y*q.y*.6); return min(w-x, (.35+.65*h2)*(.72+.28*h)-q.y); }
        if (ty < 1.5) { float x = q.x-.5, ax = abs(x), rib = .035*(1.-q.y*.6)+fw.x*.6; float bv = q.y*26.-ax*16., id = floor(bv)+(x>0.?50.:0.), h = hs1(id+7.); float len = .47*smoothstep(0.,.22,q.y+.05)*sqrt(max(0.,1.-q.y))*(h < .22 ? .3 : .7+.3*h); float gap = abs(fract(bv)-.5); return max(rib-ax, min(len-ax, mix(.44,.6,smoothstep(.5,1.5,fw.y*26.))-gap)); }
        float wd = q.x*9.+sin(q.y*11.)*.25, t0 = hs1(floor(wd)+seed), t1 = hs1(floor(wd)+1.+seed), tr = mix(t0, t1, smoothstep(.55,1.,fract(wd))), id = floor(q.x*46.+sin(q.y*30.)*.3), th = hs1(id+seed); float a = .74+.2*tr - q.y; a = max(a, min(.34-abs(fract(q.x*46.+sin(q.y*30.)*.3)-.5), a+.14*th*th)); // broad tears, then loose threads
        float e = min(q.x, 1.-q.x) - .035 - .03*sin(q.y*17.+seed) - .02*hs1(floor(q.y*60.)+(q.x>.5?9.:0.)); return min(min(a, e), holeT - .055 - .16*smoothstep(.45,.9,q.y)*tr); }`);
    f = must(f, 'vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w, sign(pn));', `
          if (vKB.z > .5 && cardCut(vKX.z, vKX.xy, vPP, texture2D(tA, vPP.xy*3.1+vPP.z*2.).g) < 0.) discard;
          if (vKB.y > .5) { float hq = texture2D(tA, vPP.xy*2.3+vPP.z).g*3.8 + texture2D(tA, vPP.xy*6.).g*.6; if (hq < vKX.x*1.5-.12) discard; }
          pVein = 1.; if (vKB.y > .01) { vec2 q = vec2(abs(vPP.x)-.02, vPP.y-2.); float rd = length(q), an = atan(q.y, q.x)+.09*sin(rd*19.+vPP.x*6.)+.035*sin(rd*53.); float a1 = abs(fract(an*2.6+.3)-.5)/2.6*rd, a2 = abs(fract(an*6.1+.22*sin(rd*31.))-.5)/6.1*rd; pVein = mix(1., max(smoothstep(.0065,.001,a1), .75*smoothstep(.004,.0005,a2)*smoothstep(.17,.3,rd)), vKB.y); }
          vec3 sgn = sign(pn); float kS = clamp(1.-vKA.x-vKA.y-vKA.z-vKA.w-vKB.w, 0., 1.); vec3 a = vec3(0.); vec4 n = vec4(0.); pEye = smoothstep(.5,.9,vKB.x); pGl = max(vKB.z, vKB.x) > .3 ? 0. : vKB.y > .3 ? .45 : vKX.x;
          if (kS > .01) { a += tri(tA, P, w)*kS; n += triN(tN, P, w, sgn)*kS; }
          if (vKA.x > .01) { a += tri(tBone, vPP*uKS.x, w)/uMB*uMean*vKA.x; vec4 q = triN(tBoneN, vPP*uKS.x, w, sgn); n += vec4(q.xyz*.8, q.w*.8)*vKA.x; }
          if (vKA.z > .01) { a += tri(tIronA, vPP*uKS.y, w)/uMI*uMean*vKA.z; n += triN(tIronN, vPP*uKS.y, w, sgn)*vKA.z; }
          if (vKA.w > .01) { a += tri(tIn, vPP*4.5, w)/uMF*uMean*vKA.w; vec4 q = triN(tInN, vPP*4.5, w, sgn); n += vec4(q.xyz*1.2, .35)*vKA.w; }
          if (vKB.w > .01) { a += tri(tHideA, vPP*uKS.z, w)/uMH*uMean*vKB.w; n += triN(tHideN, vPP*uKS.z, w, sgn)*vKB.w; }
          if (vKA.y > .01) { vec2 q = (w.x > w.y && w.x > w.z ? vPP.zy : w.y > w.z ? vPP.xz : vPP.xy)*330.; q += sin(q.yx*.043)*2.2; vec2 c = floor(q), h = cos((fract(q)-.5)*3.1416); float ov = mod(c.x+c.y,2.), fd = smoothstep(1.1,.25,max(fwidth(q.x),fwidth(q.y))), th = mix(hs1(c.x),hs1(c.y+31.),ov); vec3 st = tri(tA, P*.8, w); float t = mix(1., .45+.75*mix(h.x,h.y,ov)*(.75+.5*th), fd); a += st*t*vKA.y; n += vec4(triN(tN, P*.7, w, sgn).xyz*.9 + vec3(q.x-c.x-.5,q.y-c.y-.5,0.)*fd*.5, .93)*vKA.y; }`);
    f = must(f, 'float wr = uRubK * smoothstep', 'float wr = max(uRubK, vKA.z*.9+vKA.x*.25) * smoothstep');
    f = must(f, '#include <roughnessmap_fragment>', `
      if (vKB.z > .5 && pIn > .4) discard;
      { float cl = max(vKA.y, vKB.z); pWet = mix(pWet, max(pWet, .98), pGl); pWet *= 1.-cl*.6; pCav = mix(pCav, max(pCav,.5), vKA.y); }
      float ember = 0.; if (pEye > .01) { float r = length(vKX.xy-.5)*2.; vec2 q = (vKX.xy-.5)*2.; float ir = smoothstep(.62,.54,r), pu = smoothstep(.06,.0, length(q*vec2(1./uSlit,1.))-.42), lim = smoothstep(.5,.62,r)*smoothstep(.8,.62,r); float st = .7+.5*sin(atan(q.y,q.x)*23.+r*9.);
        vec3 ec = mix(vColor.rgb*(.7+.3*pTone), uIris*st, ir); ec = mix(ec, vec3(.004), max(pu*ir, lim*.6)); diffuseColor.rgb = mix(diffuseColor.rgb, ec, pEye); ember = pEye*ir*(1.-pu)*st*smoothstep(.62,.2,r); pDn *= 1.-pEye; pRgh = mix(pRgh, .05, pEye); pWet = mix(pWet, 1., pEye); pCav = mix(pCav,1.,pEye); }
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .07, pEye);`);
    f = must(f, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, .8, vKA.z*(1.-pIn));');
    f = must(f, '#include <opaque_fragment>', '{ float pk = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)); if (!(pk < 5.)) outgoingLight = pk > 5. ? outgoingLight*(5./pk) : vec3(0.); if (!(outgoingLight.r + outgoingLight.g + outgoingLight.b < 16.)) outgoingLight = vec3(0.); } // slivers far away must not flare\n #include <opaque_fragment>');
    f = must(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uEyes*ember; if (vKB.x+vKB.z < .1) totalEmissiveRadiance += uTele*vKX.y*mix(pVein, 1., smoothstep(.55,.8,vKX.y))*(.25+.9*pTone*pTone);');
    f = must(f, '{ vec3 V = normalize(vViewPosition); float nv', '{ if (vKB.y > .01) { float tl = max(0., -dot(normal, normalize(mat3(viewMatrix)*uSunDir))); outgoingLight += diffuseColor.rgb*vec3(1.08,.78,.62)*uTrans*vKB.y*(1.-.55*pVein)*(.18+1.5*tl)*(.35+.65*pTone); }\n vec3 V = normalize(vViewPosition); float nv');
    s.fragmentShader = f;
  };
  return m;
}

// ---------------------------------------------------------------- detail geometry
const v3 = (p) => (p.isVector3 ? p.clone() : new V3(...p));
/** Tapered curved tube: teeth, claws, ribs, horns, cords. pts: points, radii: matching radii. flat squashes the section, up fixes which way is flat. */
export function tube(pts, radii, { sides = 6, segs = 6, flat = 1, up = null, cap = true, lump = 0, seed = 1 } = {}) {
  const C = new THREE.CatmullRomCurve3(pts.map(v3)), pos = [], idx = [], T = new V3(), N = new V3(), B = new V3(), Pt = new V3(), prev = new V3(); const U = up ? v3(up) : new V3(0.31, 0.9, 0.2);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, f = t * (radii.length - 1), k = Math.min(Math.floor(f), radii.length - 2), r = radii[k] + (radii[k + 1] - radii[k]) * (f - k); C.getPointAt(t, Pt); C.getTangentAt(t, T); if (i === 0 || up) N.copy(U); else N.copy(prev); N.addScaledVector(T, -N.dot(T)).normalize(); prev.copy(N); B.crossVectors(T, N);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, q = r * (1 + (lump ? lump * noise3(i * 0.9 + seed * 7, j * 1.3, seed) : 0)), c = Math.cos(a) * q * flat, s = Math.sin(a) * q; pos.push(Pt.x + N.x * c + B.x * s, Pt.y + N.y * c + B.y * s, Pt.z + N.z * c + B.z * s); }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; idx.push(a, b, c, b, d, c); }
  if (cap) for (const e of [0, 1]) { C.getPointAt(e, Pt); const k = pos.length / 3, o = e * segs * sides; pos.push(Pt.x, Pt.y, Pt.z); for (let j = 0; j < sides; j++) { const a = o + j, b = o + ((j + 1) % sides); if (e) idx.push(a, b, k); else idx.push(b, a, k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Eyeball whose uv marks iris and pupil around the gaze direction. */
export function eyeball(c, r, gaze, sides = 10) {
  const g = new THREE.SphereGeometry(r, sides, Math.max(5, (sides * 0.7) | 0)), d = v3(gaze).normalize(), q = new Q4().setFromUnitVectors(new V3(0, 1, 0), d); g.applyQuaternion(q); const P = g.attributes.position, uv = [], rt = new V3(0, 1, 0).cross(d).normalize(), up = new V3().crossVectors(d, rt), p = new V3();
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).divideScalar(r); const fr = p.dot(d) > -0.1 ? 1 : 3; uv.push(clamp(0.5 + p.dot(rt) * 0.5 * fr), clamp(0.5 + p.dot(up) * 0.5 * fr)); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.translate(...(c.isVector3 ? c.toArray() : c)); return g;
}
/** Bent strip along a path. width(t) in metres, side = direction across. u runs across, v along (0 root .. 1 tip). */
export function strip(pts, width, side, { segs = 4, across = 1, curl = 0, twist = 0 } = {}) {
  const C = new THREE.CatmullRomCurve3(pts.map(v3)), pos = [], uv = [], idx = [], nr = [], T = new V3(), S0 = v3(side).normalize(), S = new V3(), N = new V3(), P = new V3(), W = typeof width === 'function' ? width : () => width;
  for (let i = 0; i <= segs; i++) { const t = i / segs; C.getPointAt(t, P); C.getTangentAt(t, T); S.copy(S0).addScaledVector(T, -S0.dot(T)).normalize(); if (twist) S.applyAxisAngle(T, twist * t); N.crossVectors(S, T).normalize(); const w = W(t); for (let j = 0; j <= across; j++) { const u = j / across, x = (u - 0.5) * w, h = curl * w * (0.25 - (u - 0.5) ** 2) * 2; pos.push(P.x + S.x * x + N.x * h, P.y + S.y * x + N.y * h, P.z + S.z * x + N.z * h); uv.push(u, t); nr.push(N.x + S.x * (u - 0.5) * curl * 2, N.y + S.y * (u - 0.5) * curl * 2, N.z + S.z * (u - 0.5) * curl * 2); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/** Beaten metal or bone plate: a lumpy, bent, chipped slab. Lies around `at`, facing `n`. outline: radius(angle). */
export function slab(at, n, up, size, { thick = 0.008, bend = 0.3, seed = 1, chip = 0.12, rings = 3, sides = 12, sq = 0 } = {}) {
  const N = v3(n).normalize(), U = v3(up).addScaledVector(N, -v3(up).dot(N)).normalize(), S = new V3().crossVectors(U, N), pos = [], idx = [], O = v3(at), R = Array.from({ length: sides }, (_, j) => { const a = (j / sides) * TAU, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return (sq ? 1 / Math.max(c, s) ** sq : 1) * (1 + chip * noise3(Math.cos(a) * 2 + seed * 3, Math.sin(a) * 2, seed) * 1.6); }), L = rings + 1;
  for (const f of [0, 1]) for (let i = 0; i <= rings; i++) for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, k = (i / rings) * R[j] * (f ? 0.96 : 1), x = Math.cos(a) * k * size[0], y = Math.sin(a) * k * size[1], h = -bend * (x * x) / size[0] - bend * 0.35 * (y * y) / size[1] + noise3(x * 14 + seed, y * 14, seed) * thick * 0.7 - f * thick; pos.push(O.x + S.x * x + U.x * y + N.x * h, O.y + S.y * x + U.y * y + N.y * h, O.z + S.z * x + U.z * y + N.z * h); }
  for (const f of [0, 1]) for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const o = f * L * sides, a = o + i * sides + j, b = o + i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; if (f) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  for (let j = 0; j < sides; j++) { const a = rings * sides + j, b = rings * sides + ((j + 1) % sides), c = a + L * sides, d = b + L * sides; idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return mergeVertices(g, 1e-5);
}
/** Low rivet dome. */
export const rivet = (at, n, r) => { const g = new THREE.SphereGeometry(r, 6, 2, 0, TAU, 0, Math.PI * 0.5); g.deleteAttribute('uv'); g.applyQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), v3(n).normalize())); return g.translate(...at); };
/** Small lumpy solid for gibs. */
export function lump(size, seed, stretch = [1, 0.7, 0.8]) { const g = mergeVertices(new THREE.IcosahedronGeometry(1, 2).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = size * (1 + 0.45 * noise3(x * 1.6 + seed, y * 1.6, z * 1.6) + 0.18 * noise3(x * 5 + seed, y * 5, z * 5)); P.setXYZ(i, x * k * stretch[0], y * k * stretch[1], z * k * stretch[2]); } g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(P.count * 3).fill(0.85), 3)); g.computeBoundingSphere(); return g; }

// ---------------------------------------------------------------- rig
const PARRY = new THREE.Color(PAL.parry), _v = new V3(), _w = new V3(), _q = new Q4(), _m = new THREE.Matrix4();
/**
 * Builds a live creature around one LOD set. cfg: { mat, tint, scale, eye: [r,g,b], hits: [[bone, point, r, part]], regions, sockets: { name: [bone, point, rot] }, marks, radius, height, finish: { bone, at, height, dist }, gibs }.
 * One skinned mesh, one draw call. setLod swaps its geometry; the skeleton, the wounds and the severed regions stay.
 */
export function makeRig(A, cfg) {
  const scale = cfg.scale ?? 1, m = clonePainted(cfg.mat), u = m.userData.u, root = new THREE.Group(), mesh = new THREE.SkinnedMesh(A.lods[0], m), bones = {}, model = {};
  u.uOff.value = new V3(); u.uEyes.value.setRGB(...(cfg.eye || [0.9, 0.25, 0.05])); if (cfg.iris) u.uIris.value.setRGB(...cfg.iris); if (cfg.tint) m.color.set(cfg.tint);
  const list = A.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; bones[b.name] = o; model[b.name] = new V3(...b.pos); return o; });
  A.bones.forEach((b, i) => { list[i].position.copy(model[b.name]); if (b.parent) list[i].position.sub(model[b.parent]); (b.parent ? bones[b.parent] : mesh).add(list[i]); list[i].userData.rest = list[i].position.clone(); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.boundingSphere = A.lods[0].boundingSphere.clone(); mesh.boundingSphere.radius *= 1.5; mesh.scale.setScalar(scale); root.add(mesh);
  const at = (bone, p) => new V3(...p).sub(model[bone]), sockets = {}; for (const k in cfg.sockets || {}) { const [bone, p, rot] = cfg.sockets[k], o = new THREE.Object3D(); o.position.copy(at(bone, p)); if (rot) o.rotation.set(...rot); bones[bone].add(o); sockets[k] = o; }
  const gore = new Gore({ mesh, bones, mats: [m], regions: cfg.regions, scale }), hits = cfg.hits.map(([bone, p, r, part]) => ({ bone: bones[bone], name: bone, offset: at(bone, p), r: r * scale, part, region: gore.of[bone] || null, off: false }));
  const point = new THREE.Object3D(); point.position.copy(at(cfg.finish.bone, cfg.finish.at)); bones[cfg.finish.bone].add(point);
  const rig = { root, mesh, bones, model, mats: [m], u, radius: cfg.radius * scale, height: cfg.height * scale, scale, hits, sockets, marks: cfg.marks, gibs: cfg.gibs, gore, finish: { point, height: cfg.finish.height * scale, dist: cfg.finish.dist }, eyes: { color: u.uEyes.value }, lod: 0, tris: A.tris, regions: cfg.regions };
  rig.setLod = (n) => { n = clamp(n | 0, 0, 2); if (n !== rig.lod) { rig.lod = n; mesh.geometry = A.lods[n]; } };
  rig.telegraph = (k) => u.uTele.value.copy(PARRY).multiplyScalar(k);
  // Loose limbs keep their wounds and their place on the scan: hand out a private copy of the hide with a bind-space offset.
  const sever = gore.sever.bind(gore); gore.sever = (name) => {
    const r = cfg.regions[name], eyes = r && ['head', 'neck'].some((b) => r.bones.includes(b)); const out = sever(name); if (!out) return out; for (const h of hits) if (gore.gone(h.bone)) h.off = true; rig.onSever?.(name);
    if (out.mesh) { const c = clonePainted(m), k = c.userData.u; k.uW.value = u.uW.value.map((w) => w.clone()); k.uEyes.value.multiplyScalar(eyes ? 0.12 : 1); k.uTele.value.setScalar(0); _m.copy(bones[r.bones[0]].matrixWorld).multiply(mesh.skeleton.boneInverses[list.indexOf(bones[r.bones[0]])]).invert(); k.uOff.value = out.mesh.position.clone().applyMatrix4(_m); c.userData = { loose: true, dissolve: k.uDissolve }; out.mesh.material = out.mesh.material.map((q) => (q === m ? c : q)); } return out;
  };
  /** Old game API: opens a wound at a world point on the nearest hit sphere and kicks the skeleton. */
  let last = null; rig.nearest = (pt, part) => { let b = null, d = 1e9; for (const h of hits) { if (h.off) continue; const q = h.bone.localToWorld(_w.copy(h.offset)).distanceTo(pt) - h.r + (part && h.part !== part ? 0.25 : 0); if (q < d) { d = q; b = h; } } return b; };
  rig.hurtAt = (part, pt, dir, amount = 0.5) => { const h = (last = rig.nearest(pt, part)); if (!h) return; gore.wound(h.bone, pt, (cfg.woundR ?? 0.06) * scale * (0.7 + 0.7 * Math.sqrt(amount))); if (dir) rig.kick?.(h.bone, pt, dir, amount); };
  /** Old game API: 'head' | 'limb' | 'tail' or a region name. */
  rig.sever = (part) => { let k = part; if (!cfg.regions[k]) { const open = Object.keys(cfg.regions).filter((n) => !gore.cut.has(n)); k = part === 'limb' ? (last?.region && /arm|leg/.test(last.region) && open.includes(last.region) ? last.region : open.find((n) => /arm/.test(n)) ?? open.find((n) => /leg/.test(n))) : null; } if (!k) return null; const o = gore.sever(k); return o?.mesh ? { geometry: o.mesh.geometry, material: o.mesh.material, position: o.mesh.position, quaternion: o.mesh.quaternion, size: o.radius, part: k } : null; };
  rig.dispose = () => { gore.dispose(); m.dispose(); mesh.skeleton.dispose(); root.removeFromParent(); };
  return rig;
}
/** Position of a bone-local point in mesh space, without touching world matrices. */
export function meshPos(bone, off, out) { out.copy(off); for (let b = bone; b?.isBone; b = b.parent) out.applyQuaternion(b.quaternion).add(b.position); return out; }
export { V3, Q4, rng, smoothstep };
