// Collects static geometry per zone and material, bakes warm bounce light from lava and fires into vertices, and emits a few merged meshes.
import * as THREE from 'three';
import { rng, clamp } from '../core/util.js';

const _c = new THREE.Color(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export const M4 = (pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) => new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale));

/** Flat-shaded triangle soup writer with colour, baked weights and uv. Faces are counter-clockwise from outside. */
export class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.b = []; this.col = [1, 1, 1]; this.mag = 0; this.hi = 0.98; }
  color(hex, k = 1) { _c.set(hex); this.col = [_c.r * k, _c.g * k, _c.b * k]; return this; }
  _v(a, nx, ny, nz, u, v, k = 1) { this.p.push(a[0], a[1], a[2]); this.n.push(nx, ny, nz); this.c.push(this.col[0] * k, this.col[1] * k, this.col[2] * k); this.u.push(u, v); this.b.push(0, this.mag); }
  tri(a, b, c, uv = null, k = null) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const U = uv || [[0, 0], [0, 0], [0, 0]], K = k || [1, 1, 1]; this._v(a, x, y, z, ...U[0], K[0]); this._v(b, x, y, z, ...U[1], K[1]); this._v(c, x, y, z, ...U[2], K[2]); }
  /** uv = [u0,v0,u1,v1] mapped a=(u0,v0) b=(u1,v0) c=(u1,v1) d=(u0,v1). k = per-corner brightness. */
  quad(a, b, c, d, uv = null, k = [1, 1, 1, 1]) { const U = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : [[0, 0], [0, 0], [0, 0], [0, 0]]; this.tri(a, b, c, [U[0], U[1], U[2]], [k[0], k[1], k[2]]); this.tri(a, c, d, [U[0], U[2], U[3]], [k[0], k[2], k[3]]); }
  /** Bevelled block. m = Matrix4 placing a box centred on x,z with its base at y=0. No bottom. ao darkens the foot. */
  block(w, h, d, bev, m, ao = 0.55) {
    const X = w / 2, Z = d / 2, b = Math.min(bev, w * 0.3, d * 0.3, h * 0.4), T = (x, y, z) => { _v.set(x, y, z).applyMatrix4(m); return [_v.x, _v.y, _v.z]; }, K = [ao, ao, 1, 1];
    const R = [[-X + b, Z], [X - b, Z], [X, Z - b], [X, -Z + b], [X - b, -Z], [-X + b, -Z], [-X, -Z + b], [-X, Z - b]], q = (i, y) => T(R[i % 8][0], y, R[i % 8][1]);
    const sx = (X - b) / X, sz = (Z - b) / Z, t = (i) => T(R[i % 8][0] * sx, h, R[i % 8][1] * sz);
    for (let i = 0; i < 8; i++) { this.quad(q(i, 0), q(i + 1, 0), q(i + 1, h - b), q(i, h - b), null, K); this.quad(q(i, h - b), q(i + 1, h - b), t(i + 1), t(i), null, [this.hi, this.hi, this.hi, this.hi]); }
    for (let i = 1; i < 7; i++) this.tri(t(0), t(i), t(i + 1)); return this;
  }
  /** Tapered n-gon drum between two rings. */
  drum(x, z, y0, y1, r0, r1, n = 14, { uv = null, uvRep = 1, cap = true, phase = 0, wob = 0, ao = 1, seed = 1 } = {}) {
    const R = rng(seed), P = (i, y, r) => { const a = phase + (i / n) * Math.PI * 2; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; }; const top = Array.from({ length: n }, () => y1 - R() * wob); top.push(top[0]);
    for (let i = 0; i < n; i++) { const u = uv ? [uv[0] + (uv[2] - uv[0]) * (((i / n) * uvRep) % 1), uv[1], uv[0] + (uv[2] - uv[0]) * ((((i / n) * uvRep) % 1) + uvRep / n), uv[3]] : null; this.quad(P(i, y0, r0), P(i + 1, y0, r0), P(i + 1, top[i + 1], r1), P(i, top[i], r1), u, [ao, ao, 1, 1]); if (cap) this.tri(P(i, top[i], r1), P(i + 1, top[i + 1], r1), [x, y1 - wob * 0.6, z]); }
    return this;
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('bake', new THREE.Float32BufferAttribute(this.b, 2)); return g; }
}

export class Kit {
  constructor(root) { this.root = root; this.buckets = new Map(); this.fires = []; this.lava = []; this.chunks = []; this.mats = {}; this.soups = new Map(); this.tris = 0; }
  /** Fire: warm light for baking and for the pool of real point lights. */
  fire(x, y, z, size = 1, { light = 1, r = 11, flame = true, i = 1 } = {}) { this.fires.push({ x, y, z, size, light, r, i, flame }); }
  lavaRect(x0, x1, z0, z1, y, i = 1) { this.lava.push({ x0, x1, z0, z1, y, i }); }
  lavaRing(x, z, r0, r1, y, i = 1) { this.lava.push({ x, z, r0, r1, y, i }); }
  /** Shared soup for a material + chunk. */
  soup(mat, chunk) { const k = `${mat}@${chunk}`; if (!this.soups.has(k)) { const s = new Soup(); this.soups.set(k, s); this.add(mat, chunk, s); } return this.soups.get(k); }
  /** geo: BufferGeometry or Soup. matrix optional. color multiplies: hex or fn(x,y,z,nx,ny,nz,out Color) in world space. */
  add(mat, chunk, geo, matrix = null, color = null) { const k = `${mat}@${chunk}`; if (!this.buckets.has(k)) this.buckets.set(k, { mat, chunk, list: [] }); this.buckets.get(k).list.push({ geo, matrix, color }); return this; }

  bakeAt(x, y, z, nx, ny, nz, L = this.lava, F = this.fires) {
    let s = 0;
    for (const l of L) {
      let dx, dz, d; if (l.r1 !== undefined) { const ex = x - l.x, ez = z - l.z, r = Math.hypot(ex, ez) || 1e-3; const o = r > l.r1 ? r - l.r1 : r < l.r0 ? r - l.r0 : 0; d = Math.abs(o); dx = (-ex / r) * Math.sign(o); dz = (-ez / r) * Math.sign(o); }
      else { dx = Math.max(l.x0 - x, 0) || Math.min(l.x1 - x, 0); dz = Math.max(l.z0 - z, 0) || Math.min(l.z1 - z, 0); d = Math.hypot(dx, dz); if (d > 0) { dx /= d; dz /= d; } }
      const h = y - l.y; if (h > 26 || d > 14) continue; const up = Math.max(h, 0), face = clamp(0.42 - 0.5 * ny + (d > 0.01 ? 0.45 * (nx * dx + nz * dz) : 0.1), 0.02, 1.1); s += l.i * face * Math.exp(-up / 3.4) * Math.exp(-d / 3.0) * 1.25;
    }
    for (const f of F) { const dx = f.x - x, dy = f.y + 0.7 * f.size - y, dz = f.z - z, d = Math.hypot(dx, dy, dz); if (d > f.r) continue; const a = 1 - d / f.r, nl = (nx * dx + ny * dy + nz * dz) / (d + 1e-3); s += 0.62 * f.i * a * a * (0.16 + 0.84 * Math.max(0, nl)) * 1.5 / (1 + d * 0.12); }
    return Math.min(s, 2.2);
  }

  /** Merge everything. opts by chunk name: { cast, far } (far = hide beyond this many metres from the player). */
  finish(chunkOpts = {}) {
    for (const { mat, chunk, list } of this.buckets.values()) {
      let nv = 0, ni = 0; const src = list.map((e) => { const g = e.geo instanceof Soup ? e.geo.geometry() : e.geo; const n = g.attributes.position.count; nv += n; ni += g.index ? g.index.count : n; return { ...e, g, n }; }); if (!nv) continue;
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), B = new Float32Array(nv * 2), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let U = null; if (src.some((e) => e.g.attributes.uv)) U = new Float32Array(nv * 2);
      let o = 0, io = 0;
      for (const e of src) {
        const p = e.g.attributes.position.array, n = e.g.attributes.normal.array, c = e.g.attributes.color?.array, u = e.g.attributes.uv?.array, b = e.g.attributes.bake?.array, m = e.matrix; if (m) _nm.getNormalMatrix(m); const hex = e.color !== null && typeof e.color !== 'function'; if (hex) _c.set(e.color);
        for (let i = 0; i < e.n; i++) { const k = (o + i) * 3, i3 = i * 3; _v.set(p[i3], p[i3 + 1], p[i3 + 2]); _n.set(n[i3], n[i3 + 1], n[i3 + 2]); if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
          P[k] = _v.x; P[k + 1] = _v.y; P[k + 2] = _v.z; N[k] = _n.x; N[k + 1] = _n.y; N[k + 2] = _n.z; if (e.color !== null && !hex) { _c.set(0xffffff); e.color(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, _c); }
          const r = e.color !== null; C[k] = (c ? c[i3] : 1) * (r ? _c.r : 1); C[k + 1] = (c ? c[i3 + 1] : 1) * (r ? _c.g : 1); C[k + 2] = (c ? c[i3 + 2] : 1) * (r ? _c.b : 1); if (U && u) { U[(o + i) * 2] = u[i * 2]; U[(o + i) * 2 + 1] = u[i * 2 + 1]; } if (b) { B[(o + i) * 2] = b[i * 2]; B[(o + i) * 2 + 1] = b[i * 2 + 1]; } }
        if (e.g.index) { const ix = e.g.index.array, flip = m && m.determinant() < 0; for (let i = 0; i < ix.length; i += 3) { I[io++] = ix[i] + o; I[io++] = ix[i + (flip ? 2 : 1)] + o; I[io++] = ix[i + (flip ? 1 : 2)] + o; } } else for (let i = 0; i < e.n; i++) I[io++] = o + i; o += e.n;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.computeBoundingBox(); const bb = g.boundingBox.clone().expandByScalar(14), L = this.lava.filter((l) => (l.r1 !== undefined ? bb.intersectsSphere(new THREE.Sphere(new THREE.Vector3(l.x, l.y, l.z), l.r1)) : bb.intersectsBox(new THREE.Box3(new THREE.Vector3(l.x0, l.y - 3, l.z0), new THREE.Vector3(l.x1, l.y + 3, l.z1))))), F = this.fires.filter((f) => bb.containsPoint(_v.set(f.x, f.y, f.z)));
      if (L.length || F.length) for (let i = 0; i < nv; i++) { const k = i * 3; B[i * 2] += this.bakeAt(P[k], P[k + 1], P[k + 2], N[k], N[k + 1], N[k + 2], L, F); }
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('bake', new THREE.BufferAttribute(B, 2)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere();
      const opt = chunkOpts[chunk] || {}, mesh = new THREE.Mesh(g, this.mats[mat]); mesh.name = `${mat}@${chunk}`; mesh.castShadow = opt.cast !== false; mesh.receiveShadow = true; this._static(mesh, opt); this.tris += ni / 3;
    }
    this.buckets.clear(); this.soups.clear();
  }
  _static(mesh, opt) { mesh.matrixAutoUpdate = false; mesh.updateMatrix(); this.root.add(mesh); if (opt.far) mesh.userData.far = opt.far; this.chunks.push({ mesh, far: opt.far ?? 0, sphere: mesh.isInstancedMesh ? mesh.boundingSphere : mesh.geometry.boundingSphere }); }
  /** items: [{ m: Matrix4, c?: hex, k?: brightness }]. Baked light is sampled once per instance. */
  instances(mat, chunk, geo, items, { cast = true, far = 0, sway = false, base = 0.6 } = {}) {
    if (!items.length) return null; const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox; if (!g.boundingSphere) g.computeBoundingSphere();
    const mesh = new THREE.InstancedMesh(g, typeof mat === 'string' ? this.mats[mat] : mat, items.length), B = new Float32Array(items.length * 2), hasOwn = !!geo.attributes.bake;
    items.forEach((it, i) => { mesh.setMatrixAt(i, it.m); mesh.setColorAt(i, _c.set(it.c ?? 0xffffff).multiplyScalar(it.k ?? 1)); _v.setFromMatrixPosition(it.m); B[i * 2] = this.bakeAt(_v.x, _v.y + base, _v.z, 0, 0, 1) * 0.7; B[i * 2 + 1] = 0; });
    if (!hasOwn && !sway) g.setAttribute('bake', new THREE.InstancedBufferAttribute(B, 2)); mesh.computeBoundingSphere(); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.name = `${typeof mat === 'string' ? mat : 'inst'}@${chunk}`; this.tris += ((g.index ? g.index.count : g.attributes.position.count) / 3) * items.length; this._static(mesh, { far }); return mesh;
  }
  /** Hide small detail far from the player. */
  cull(p) { for (const c of this.chunks) if (c.far) { const s = c.sphere, d = Math.hypot(s.center.x - p.x, s.center.z - p.z) - s.radius; c.mesh.visible = d < c.far; } }
}
