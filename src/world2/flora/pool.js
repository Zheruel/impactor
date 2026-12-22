// Drawing thousands of plants cheaply. Trees: BatchedMesh, one draw for all bark and one for all leaves. Small plants: one instanced draw per plant model and detail level, refilled only when the view changes.
import * as THREE from 'three';
import { leafMaterial, woodMaterial, depthMaterial, groundTable, RINGS, SPOKES, W } from './mats.js';
import { SPEC } from './plants.js';
import { PLANT } from './sizes.js';
const CELL = 12, _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _s = new THREE.Sphere(), _v4 = new THREE.Vector4(), _d = new THREE.Vector3();
/** Draws only in the shadow pass. */
const shadowOnly = (mesh, before) => { mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.onBeforeRender = () => { if (mesh.isBatchedMesh) mesh._multiDrawCount = 0; else mesh.geometry.instanceCount = 0; }; if (before) mesh.onBeforeShadow = before; };

/** Plants: half width of a cross-fade, as a part of the distance where the detail changes. Trees: slack around that distance, so a step back does not swap again. */
const BAND = 0.055, FADE = 0.5; // FADE: seconds a tree takes to change its detail
export class Trees {
  constructor(root) { this.root = root; this.list = []; this.protos = new Map(); this.last = new THREE.Vector3(1e9, 0, 0); this.lod = [20, 40, 72]; }
  /** ground: (x, z) => height or null, or null when unknown. R: trunk radius. */
  add(proto, m, corrupt, seed, heat, size, ground = null, R = 1) { this.list.push({ proto, m, corrupt, seed, heat, size, ground, R }); this.protos.set(proto, null); }
  /** Heights of the ground on rings round each tree. sample: used for trees placed without their own ground. */
  _feet(sample) {
    const K = SPOKES * RINGS, rows = this.list.map((t) => { if (/fallen|palm/.test(t.proto.kind)) return null; const e = t.m.elements, s = t.R * 1.5, q = new Float32Array(K + 1), g = t.ground || ((x, z) => sample(x, z, e[13])); let hit = 0; q[K] = s;
      for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) { const a = (j / SPOKES) * Math.PI * 2, y = g(e[12] + Math.cos(a) * s * (i + 1), e[14] + Math.sin(a) * s * (i + 1)), k = i * SPOKES + j, lim = s * (i + 1) * 1.1 + 0.4; if (y === null || y === undefined || Number.isNaN(y)) { q[k] = i ? q[k - SPOKES] : 0; continue; } hit++; q[k] = Math.max(-lim, Math.min(lim, y - e[13] - 0.1)); }
      return hit ? q : null; });
    W.tGr.value = groundTable(rows);
  }
  /** One BatchedMesh from [{ lods, key }] and instances. */
  _batch(name, geos, count, mat, depth) { let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count; } const B = new THREE.BatchedMesh(count, nv, ni, mat); B.name = name; B.sortObjects = false; B.frustumCulled = false; if (depth) B.customDepthMaterial = depth; this.root.add(B); const id = new Map(); for (const g of geos) id.set(g, B.addGeometry(g)); return { B, id }; }
  finish(impostors, sample = () => null) {
    const n = this.list.length; if (!n) return; this._feet(sample); const P = [...this.protos.keys()], wm = woodMaterial('BATCH', { stiff: 0.00022, glow: 1 }), lm = leafMaterial('BATCH', { stiff: 0.00022, flut: 0.05, loss: 0.93 }), wd = depthMaterial('BATCH', false, wm), ld = depthMaterial('BATCH', true, lm);
    const uniq = (a) => [...new Set(a.filter(Boolean))], meat = (t) => t.proto.flesh && t.corrupt > 0.32, fl = this.list.filter(meat), lf = this.list.filter((t) => t.proto.leaf);
    // every tree has two places in each batch: the detail level shown and the one it fades to
    this.wood = this._batch('flora:wood', uniq(P.flatMap((p) => [...p.wood, ...(p.flesh || [])])), n * 2 + fl.length, wm); this.leaf = lf.length ? this._batch('flora:leaves', uniq(P.flatMap((p) => p.leaf || [])), lf.length * 2, lm) : null; this.wood.B.receiveShadow = true; if (this.leaf) { this.leaf.B.receiveShadow = true; this.leaf.B.sortObjects = true; this.leaf.B.renderOrder = 1.2; }
    this.sWood = this._batch('flora:wood shadow', P.map((p) => p.wood[2]), n, wm, wd); this.sLeaf = lf.length ? this._batch('flora:leaf shadow', uniq(P.map((p) => p.leaf?.[2])), lf.length, lm, ld) : null; for (const s of [this.sWood, this.sLeaf]) if (s) shadowOnly(s.B);
    this.n = n; this.lv = new Int8Array(n).fill(-1); this.nx = new Int8Array(n).fill(-1); this.t = new Float32Array(n); this.act = []; this.all = false; this.x = new Float32Array(n); this.z = new Float32Array(n); this.k = new Float32Array(n); this.ids = []; this.col = [];
    const put = (S, g, c, m) => { const i = S.B.addInstance(S.id.get(g)); S.B.setMatrixAt(i, m); S.B.setColorAt(i, c); return i; };
    this.list.forEach((t, i) => {
      const e = t.m.elements, p = t.proto, c = new THREE.Vector4(t.corrupt, t.seed, i + Math.min(1, t.heat) * 0.98, 1), w = (S, g) => put(S, g, c, t.m); this.x[i] = e[12]; this.z[i] = e[14]; this.k[i] = t.size; this.col.push(c);
      this.ids.push({ w: [w(this.wood, p.wood[0]), w(this.wood, p.wood[0])], wg: p.wood.map((g) => this.wood.id.get(g)), l: p.leaf ? [w(this.leaf, p.leaf[0]), w(this.leaf, p.leaf[0])] : null, lg: p.leaf?.map((g) => this.leaf.id.get(g)), f: meat(t) ? w(this.wood, p.flesh[0]) : -1, fg: p.flesh?.map((g) => this.wood.id.get(g)), sw: w(this.sWood, p.wood[2]), sl: p.leaf ? w(this.sLeaf, p.leaf[2]) : -1, imp: impostors?.add(t) ?? -1 }); });
    this.impostors = impostors; this.mats = [wm, lm]; this.list = null;
  }
  /** Shows detail level l (or nothing) in place s of tree i, at dither strength f. */
  _show(i, s, l, f) { const o = this.ids[i], c = this.col[i], on = l < 3 && f > 0, W = this.wood.B; c.w = f; W.setVisibleAt(o.w[s], on); if (on) { W.setGeometryIdAt(o.w[s], o.wg[l]); W.setColorAt(o.w[s], c); } if (o.l) { const F = this.leaf.B; F.setVisibleAt(o.l[s], on); if (on) { F.setGeometryIdAt(o.l[s], o.lg[l]); F.setColorAt(o.l[s], c); } } }
  /** Tree i at detail l, on its way to m (-1: none) with progress t. The new level comes in first, then the old one leaves, so no hole opens. */
  _set(i, l, m, t) { const a = m < 0 ? 1 : Math.min(1, 2 - 2 * t), b = m < 0 ? 0 : Math.min(1, 2 * t), o = this.ids[i], W = this.wood.B, c = this.col[i]; this._show(i, 0, l, a); this._show(i, 1, m < 0 ? 3 : m, b); if (this.impostors && o.imp >= 0) this.impostors.show(o.imp, l === 3 ? a : m === 3 ? b : 0);
    if (o.f >= 0) { const near = m >= 0 && m < l ? m : l, on = near < 2, f = l < 2 && (m < 2 || m < 0) ? 1 : l < 2 ? a : b; W.setVisibleAt(o.f, on); if (on) { c.w = f; W.setGeometryIdAt(o.f, o.fg[l < 2 ? l : near]); W.setColorAt(o.f, c); } } const sh = l < 2 || (m >= 0 && m < 2); this.sWood.B.setVisibleAt(o.sw, sh); if (o.sl >= 0) this.sLeaf.B.setVisibleAt(o.sl, sh); }
  /** Detail follows the distance; the change itself runs on time, so a standing player never sees a half faded tree. Jumps (start, teleport) change at once. */
  update(p, force, dt = 0) {
    if (!this.n) return; const A = this.act, I = this.impostors; let m = 0;
    for (let k = 0; k < A.length; k++) { const i = A[k]; if (this.nx[i] < 0) continue; this.t[i] += dt / FADE; if (this.t[i] >= 1) { this.lv[i] = this.nx[i]; this.nx[i] = -1; this._set(i, this.lv[i], -1, 0); this.all = true; } else { this._set(i, this.lv[i], this.nx[i], this.t[i]); A[m++] = i; } } A.length = m;
    const mv = (p.x - this.last.x) ** 2 + (p.z - this.last.z) ** 2; if (force || this.all || mv >= 0.2) { const jump = force || mv > 64, L = this.lod; this.all = false; this.last.copy(p);
      for (let i = 0; i < this.n; i++) { const dx = this.x[i] - p.x, dz = this.z[i] - p.z, d = Math.sqrt(dx * dx + dz * dz), k = this.k[i], c = jump ? -1 : this.lv[i], far = I && this.ids[i].imp >= 0; let l = 3; for (let j = 0; j < 3; j++) if (d < (j < 2 || far ? L[j] * k : 260) * (c < 0 ? 1 : c <= j ? 1 + BAND : 1 - BAND)) { l = j; break; }
        if (jump) { if (l !== this.lv[i] || this.nx[i] >= 0) { this.lv[i] = l; this.nx[i] = -1; this._set(i, l, -1, 0); } } else if (l !== c && this.nx[i] < 0) { this.nx[i] = l; this.t[i] = 0; A.push(i); } } }
    I?.flush();
  }
}

/** Dither strength for _put: a number passed as an argument would be boxed on the heap for every plant. */
const _k = new Float32Array(1);
/** Marks the first n instances for upload; r: a range object kept for reuse, so nothing is allocated per frame. */
const touch = (a, r, n) => { r.start = 0; r.count = n * a.itemSize; a.updateRanges.length = 0; a.updateRanges.push(r); a.needsUpdate = true; };
/** All instances of one plant model. Sorted into cells of 12 m; each update copies what the camera can see into the instance buffers. */
class Kind {
  constructor(root, name, lods, count, mat, depth) { this.name = name; this.far = PLANT[name].far; this.near = SPEC[name].near; this.r = Math.max(PLANT[name].w * 0.62, PLANT[name].h) + 0.4; this.list = []; this.cells = null;
    this.mesh = [...lods, ...(depth ? [lods[1]] : [])].map((g, l) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.boundingSphere = g.boundingSphere; q.instanceCount = 0; const m = new THREE.Mesh(q, mat); m.name = `flora:${name}${l}`; m.renderOrder = [1, 1.1, 1.3, 0][l]; m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.n = 0; if (l === 3) { m.customDepthMaterial = depth; shadowOnly(m, () => { q.instanceCount = m.userData.n; }); m.name += ' shadow'; } root.add(m); return m; }); }
  add(x, y, z, s, yaw, corrupt, seed, nx, nz, far) { this.list.push(x, y, z, s, yaw, corrupt, seed, far, nx, nz); }
  finish() { const S = 10, n = this.list.length / S, L = this.list, map = new Map(); for (let i = 0; i < n; i++) { const k = `${Math.floor(L[i * S] / CELL)},${Math.floor(L[i * S + 2] / CELL)}`; let c = map.get(k); if (!c) map.set(k, (c = [])); c.push(i); }
    this.d = new Float32Array(n * S); this.cells = new Float32Array(map.size * 6); this.nc = map.size; this.ord = new Uint16Array(map.size); this.dist = new Float32Array(map.size); let o = 0, k = 0; for (const c of map.values()) { let y0 = 1e9, y1 = -1e9, x = 0, z = 0, sm = 0; const a = o; for (const i of c) { for (let j = 0; j < S; j++) this.d[o * S + j] = L[i * S + j]; x += L[i * S]; z += L[i * S + 2]; y0 = Math.min(y0, L[i * S + 1]); y1 = Math.max(y1, L[i * S + 1]); sm = Math.max(sm, L[i * S + 3]); o++; } this.cells.set([Math.floor(L[c[0] * S] / CELL) * CELL + CELL / 2, (y0 + y1) / 2, Math.floor(L[c[0] * S + 2] / CELL) * CELL + CELL / 2, CELL * 0.71 + (y1 - y0) / 2 + this.r * sm, a, o - a], k++ * 6); }
    this.n = n; this.list = null; const cap = [Math.min(n, 700), Math.min(n, 2600), Math.min(n, 9000), Math.min(n, 400)]; this.mesh.forEach((m, l) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 4), 4), c = new THREE.InstancedBufferAttribute(new Float32Array(cap[l] * 2), 2); for (const t of [a, b, c]) t.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('iA', a); m.geometry.setAttribute('iB', b); m.geometry.setAttribute('iN', c); m.userData = { n: 0, cap: cap[l], a, b, c, ra: { start: 0, count: 0 }, rb: { start: 0, count: 0 }, rc: { start: 0, count: 0 } }; }); }
  update(p, frustum, scale) { const { d, cells, mesh } = this, far = this.far * scale, [n0, n1] = this.near, S = 10; for (let l = 0; l < mesh.length; l++) mesh[l].userData.n = 0;
    let m = 0; const { ord, dist } = this; for (let k = 0; k < this.nc; k++) { const o = k * 6, ex = cells[o] - p.x, ez = cells[o + 2] - p.z, dd = Math.sqrt(ex * ex + ez * ez) - cells[o + 3]; /* no Math.hypot here: it allocates */ if (dd > far * 1.5) continue; let i = m++; while (i > 0 && dist[ord[i - 1]] > dd) { ord[i] = ord[i - 1]; i--; } ord[i] = k; dist[k] = dd; } // nearest first, so hidden leaves are never shaded
    for (let e = 0; e < m; e++) { const k = ord[e], o = k * 6, x = cells[o], y = cells[o + 1], z = cells[o + 2], r = cells[o + 3], dd = dist[k]; _s.center.set(x, y, z); _s.radius = r + 1.5; const vis = frustum.intersectsSphere(_s), sh = mesh.length > 3 && dd < 30; if (!vis && !sh) continue;
      for (let i = cells[o + 4], e = i + cells[o + 5]; i < e; i++) { const j = i * S, dx = d[j] - p.x, dy = d[j + 1] - p.y, dz = d[j + 2] - p.z, D = Math.sqrt(dx * dx + dy * dy + dz * dz), sc = d[j + 3], fr = far * d[j + 7] * Math.min(1.5, Math.max(0.6, sc)); if (D > fr) continue; const q = D / Math.max(0.5, sc), fade = Math.min(1, (fr - D) / (fr * 0.18));
        if (vis) { const e0 = q < n0 * (1 + BAND) ? n0 : n1, a = e0 === n0 ? 0 : 1, b = n1 > n0 && a === 0 ? 1 : 2, t = (q - e0 * (1 - BAND)) / (e0 * 2 * BAND); _k[0] = fade; if (t <= 0) this._put(mesh[a], j); else if (t >= 1) this._put(mesh[2], j); else { _k[0] = Math.min(1, 2 - 2 * t); this._put(mesh[a], j); _k[0] = Math.min(1, 2 * t); this._put(mesh[b], j); } } if (sh && D < 30) { _k[0] = 1; this._put(mesh[3], j); } } }
    for (let l = 0; l < mesh.length; l++) { const m = mesh[l], u = m.userData; if (l < 3) m.geometry.instanceCount = u.n; if (!u.n) continue; touch(u.a, u.ra, u.n); touch(u.b, u.rb, u.n); touch(u.c, u.rc, u.n); } }
  /** Copies plant j into the buffers of mesh m, at the strength in _k. */
  _put(m, j) { const u = m.userData, i = u.n; if (i >= u.cap) return; const d = this.d, A = u.a.array, B = u.b.array, N = u.c.array; A[i * 4] = d[j]; A[i * 4 + 1] = d[j + 1]; A[i * 4 + 2] = d[j + 2]; A[i * 4 + 3] = d[j + 3]; B[i * 4] = d[j + 4]; B[i * 4 + 1] = d[j + 5]; B[i * 4 + 2] = d[j + 6]; B[i * 4 + 3] = _k[0]; N[i * 2] = d[j + 8]; N[i * 2 + 1] = d[j + 9]; u.n++; }
}
export class Plants {
  constructor(root) { this.root = root; this.kinds = new Map(); this.pos = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.scale = 1; this.mats = {}; this.fov = 0; }
  kind(name, variant, make) { const k = `${name}${variant}`; let K = this.kinds.get(k); if (!K) { const s = SPEC[name], key = `${s.stiff || 0.02}`, m = (this.mats[key] ||= (() => { const mat = leafMaterial('POOL', { stiff: s.stiff || 0.02, flut: 0.028, droop: 0.95, loss: 0.28 }); return { mat, dep: depthMaterial('POOL', true, mat) }; })()); K = new Kind(this.root, name, make(), 0, m.mat, s.shadow ? m.dep : null); this.kinds.set(k, K); } return K; }
  finish() { for (const K of this.kinds.values()) K.finish(); this.all = [...this.kinds.values()]; this.pos.set(1e9, 0, 0); }
  update(p, cam, force) { if (!this.all) return; cam.getWorldDirection(_d); if (!force && this.fov === cam.fov && this.pos.distanceToSquared(cam.position) < 0.12 && _d.dot(this.dir) > 0.9995) return; this.pos.copy(cam.position); this.dir.copy(_d); this.fov = cam.fov; cam.updateMatrixWorld(); _m.copy(cam.projectionMatrix); _m.elements[0] *= 0.93; _m.elements[5] *= 0.93; _m.multiply(_d4.copy(cam.matrixWorld).invert()); _f.setFromProjectionMatrix(_m); for (let i = 0; i < this.all.length; i++) this.all[i].update(cam.position, _f, this.scale); }
  get count() { let n = 0; for (const K of this.kinds.values()) n += K.n || 0; return n; }
}
const _d4 = new THREE.Matrix4();
/** Static pieces with their own shape (vines, roots, flesh): merged per 40 m chunk. */
export class Statics {
  constructor(root) { this.root = root; this.bins = new Map(); this.meshes = []; }
  add(kind, g, far = 110, shadow = false) { if (!g.count) return; let x = 0, z = 0; const n = g.count; for (let i = 0; i < n; i++) { x += g.p[i * 3]; z += g.p[i * 3 + 2]; } const k = `${kind}|${Math.floor(x / n / 40)}|${Math.floor(z / n / 40)}|${far}|${+shadow}`; let b = this.bins.get(k); if (!b) this.bins.set(k, (b = { kind, far, shadow, list: [] })); b.list.push(g); }
  finish(mats) { for (const b of this.bins.values()) { const G = b.list[0].constructor, m = new G(true); for (const g of b.list) { const o = m.count; for (const k of ['p', 'n', 'u', 'c', 's']) { const s = g[k], d = m[k]; for (let i = 0; i < s.length; i++) d.push(s[i]); } for (let i = 0; i < g.i.length; i++) m.i.push(g.i[i] + o); } const q = m.done(), M = mats[b.kind], mesh = new THREE.Mesh(q, M.mat); mesh.name = `flora:static ${b.kind}`; mesh.castShadow = b.shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = M.dep; mesh.matrixAutoUpdate = false; q.boundingSphere.radius += 1; this.root.add(mesh); this.meshes.push({ mesh, far: b.far, x: q.boundingSphere.center.x, z: q.boundingSphere.center.z, r: q.boundingSphere.radius }); } this.bins.clear(); }
  update(p) { for (let i = 0; i < this.meshes.length; i++) { const o = this.meshes[i], R = o.far + o.r; o.mesh.visible = (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < R * R; } }
}
