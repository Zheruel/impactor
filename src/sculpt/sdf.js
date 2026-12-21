// SDF sculptor: smooth-blended primitives -> surface-nets mesh with smooth normals, AO, painted vertex colors and automatic skin weights.
// See docs/CONTRACT.md for usage. All coordinates are model space in the bind pose: +Y up, +Z forward, +X = the model's own left.
import * as THREE from 'three';
import { clamp } from '../core/util.js';

const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _c = new THREE.Color();
const V = (p) => (Array.isArray(p) ? p : [p.x, p.y, p.z]);

export class Sculpt {
  /** bones: [{ name, parent?: name|null, pos: [x,y,z] model space }]. cell: voxel size in metres. blend: skin weight falloff in metres. */
  constructor({ bones = [{ name: 'root', pos: [0, 0, 0] }], cell = 0.04, blend = null } = {}) {
    this.boneDefs = bones; this.boneIndex = Object.fromEntries(bones.map((b, i) => [b.name, i]));
    this.cell = cell; this.blend = blend ?? cell * 2; this.prims = []; this.parts = []; this.disp = null; this.dispMax = 0;
  }
  bonePos(name) { return this.boneDefs[this._b(name)].pos; }
  _b(name) { const i = this.boneIndex[name]; if (i === undefined) throw new Error(`Sculpt: unknown bone "${name}"`); return i; }
  _rot(rot) { if (!rot) return null; _m.makeRotationFromEuler(_e.set(rot[0], rot[1], rot[2])).transpose(); const e = _m.elements; return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]; }
  _add(type, bone, c, r, d, o = {}) {
    this.prims.push({ type, bone: this._b(bone), cx: c[0], cy: c[1], cz: c[2], br: r, d, k: o.k ?? this.cell * 3, sub: !!o.carve, rot: this._rot(o.rot), tag: o.tag ?? null, w: o.weight ?? 1 });
    return this;
  }
  /** Common opts for every primitive: { k: smooth-blend radius (m), carve: true to subtract, rot: [x,y,z] euler, tag: string passed to paint(), weight: skin influence } */
  ball(bone, c, r, o) { c = V(c); return this._add(0, bone, c, r, [r], o); }
  ellipsoid(bone, c, r, o) { c = V(c); return this._add(1, bone, c, Math.max(...r), r, o); }
  /** Round cone from a to b with radii ra, rb. The workhorse for limbs, necks, tails, muscles. */
  limb(bone, a, b, ra, rb, o) {
    a = V(a); b = V(b); const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; const l2 = bx * bx + by * by + bz * bz, rr = ra - rb;
    if (l2 <= rr * rr) return ra >= rb ? this.ball(bone, a, ra, o) : this.ball(bone, b, rb, o);
    return this._add(2, bone, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], Math.sqrt(l2) / 2 + Math.max(ra, rb), [a[0], a[1], a[2], bx, by, bz, ra, rb, l2, rr, l2 - rr * rr, 1 / l2], o);
  }
  /** Rounded box. half = half extents, r = corner radius (included in half). */
  box(bone, c, half, r = 0, o) { c = V(c); return this._add(3, bone, c, Math.hypot(...half), [half[0] - r, half[1] - r, half[2] - r, r], o); }
  /** Chain of round cones. pts: [{ p:[x,y,z], r, bone }]. Segment i uses pts[i].bone. */
  chain(pts, o) { for (let i = 0; i < pts.length - 1; i++) this.limb(pts[i].bone, pts[i].p, pts[i + 1].p, pts[i].r, pts[i + 1].r, o); return this; }
  /** Calls fn(+1, 'L') then fn(-1, 'R'). Multiply x by the sign, suffix bone names with the letter. */
  sym(fn) { fn(1, 'L'); fn(-1, 'R'); return this; }
  /** Surface displacement: fn(x,y,z) in metres, positive = outward. max = its largest absolute value. */
  displace(fn, max) { this.disp = fn; this.dispMax = max; return this; }
  /** Rigidly attach a normal BufferGeometry (model space) to a bone. slot = material slot name. color = THREE.Color|hex, or fn(x,y,z)->Color. */
  attach(slot, bone, geometry, { color = 0xffffff } = {}) { this.parts.push({ slot, bone: this._b(bone), geometry, color }); return this; }

  _prim(p, x, y, z) {
    const d = p.d;
    if (p.type === 2) {
      const px = x - d[0], py = y - d[1], pz = z - d[2]; const yy = px * d[3] + py * d[4] + pz * d[5], zz = yy - d[8];
      const qx = px * d[8] - d[3] * yy, qy = py * d[8] - d[4] * yy, qz = pz * d[8] - d[5] * yy; const x2 = qx * qx + qy * qy + qz * qz;
      const y2 = yy * yy * d[8], z2 = zz * zz * d[8], k = Math.sign(d[9]) * d[9] * d[9] * x2;
      if (Math.sign(zz) * d[10] * z2 > k) return Math.sqrt(x2 + z2) * d[11] - d[7];
      if (Math.sign(yy) * d[10] * y2 < k) return Math.sqrt(x2 + y2) * d[11] - d[6];
      return (Math.sqrt(x2 * d[10] * d[11]) + yy * d[9]) * d[11] - d[6];
    }
    let lx = x - p.cx, ly = y - p.cy, lz = z - p.cz;
    if (p.type === 0) return Math.sqrt(lx * lx + ly * ly + lz * lz) - d[0];
    if (p.rot) { const r = p.rot, a = r[0] * lx + r[3] * ly + r[6] * lz, b = r[1] * lx + r[4] * ly + r[7] * lz; lz = r[2] * lx + r[5] * ly + r[8] * lz; lx = a; ly = b; }
    if (p.type === 1) { const a = lx / d[0], b = ly / d[1], c = lz / d[2]; const k0 = Math.sqrt(a * a + b * b + c * c); if (k0 < 1e-6) return -Math.min(d[0], d[1], d[2]); const e = a / d[0], f = b / d[1], g = c / d[2]; return k0 * (k0 - 1) / Math.sqrt(e * e + f * f + g * g); }
    const qx = Math.abs(lx) - d[0], qy = Math.abs(ly) - d[1], qz = Math.abs(lz) - d[2]; const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - d[3];
  }
  _eval(list, x, y, z, disp = true) {
    let d = 1e3;
    for (let i = 0; i < list.length; i++) {
      const p = list[i], q = this._prim(p, x, y, z), k = p.k;
      if (p.sub) { const h = k > 0 ? Math.max(k - Math.abs(-q - d), 0) / k : 0; d = Math.max(d, -q) + h * h * k * 0.25; }
      else { const h = k > 0 ? Math.max(k - Math.abs(d - q), 0) / k : 0; d = Math.min(d, q) - h * h * k * 0.25; }
    }
    return disp && this.disp ? d - this.disp(x, y, z) : d;
  }

  _mesh(paint, slot) {
    const c = this.cell, P = this.prims; if (!P.length) return null;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const pad = c * 3 + this.dispMax;
    for (const p of P) if (!p.sub) { const q = [p.cx, p.cy, p.cz]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q[i] - p.br - pad - p.k * 0.25); hi[i] = Math.max(hi[i], q[i] + p.br + pad + p.k * 0.25); } }
    const B = 8, nb = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / c / B)), [nx, ny, nz] = nb.map((n) => n * B);
    const g = new Float32Array(nx * ny * nz); const half = c * B * 0.5, hd = half * 1.7321 + c * 1.8 + this.dispMax;
    const lists = new Array(nb[0] * nb[1] * nb[2]);
    for (let bz = 0; bz < nb[2]; bz++) for (let by = 0; by < nb[1]; by++) for (let bx = 0; bx < nb[0]; bx++) {
      const mx = lo[0] + (bx * B + B / 2) * c, my = lo[1] + (by * B + B / 2) * c, mz = lo[2] + (bz * B + B / 2) * c; const list = [];
      for (const p of P) { const dc = Math.hypot(mx - p.cx, my - p.cy, mz - p.cz) - p.br; if (dc < hd + p.k + c) list.push(p); }
      let fill = 1, live = false;
      if (list.length) { const d = this._eval(list, mx, my, mz, false); fill = d > 0 ? 1 : -1; live = Math.abs(d) < hd * 1.35 + c; }
      const bi = bx + nb[0] * (by + nb[1] * bz); if (live) lists[bi] = list;
      for (let k = 0; k < B; k++) for (let j = 0; j < B; j++) { let o = bx * B + nx * (by * B + j + ny * (bz * B + k));
        for (let i = 0; i < B; i++, o++) g[o] = live ? this._eval(list, lo[0] + (bx * B + i) * c, lo[1] + (by * B + j) * c, lo[2] + (bz * B + k) * c) : fill; }
    }
    const pos = [], idx = [], cellV = new Int32Array(nx * ny * nz).fill(-1), vl = [];
    const sx = 1, sy = nx, sz = nx * ny; const cor = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
    const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = i + nx * (j + ny * k); let m = 0; for (let q = 0; q < 8; q++) if (g[o + cor[q]] < 0) m |= 1 << q;
      if (m === 0 || m === 255) continue;
      let n = 0, ax = 0, ay = 0, az = 0;
      for (let e = 0; e < 24; e += 2) { const a = E[e], b = E[e + 1]; if (((m >> a) & 1) === ((m >> b) & 1)) continue; const ga = g[o + cor[a]], gb = g[o + cor[b]], t = ga / (ga - gb);
        ax += (a & 1) + t * ((b & 1) - (a & 1)); ay += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); az += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
      cellV[o] = pos.length / 3; pos.push(lo[0] + (i + ax / n) * c, lo[1] + (j + ay / n) * c, lo[2] + (k + az / n) * c);
      const L = lists[(i >> 3) + nb[0] * ((j >> 3) + nb[1] * (k >> 3))] || lists[((i + 1) >> 3) + nb[0] * (((j + 1) >> 3) + nb[1] * ((k + 1) >> 3))]; vl.push(L || P);
    }
    const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (flip) idx.push(a, d, b, a, e, d); else idx.push(a, b, d, a, d, e); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = i + nx * (j + ny * k), s = g[o] < 0;
      if (s !== g[o + sx] < 0) quad(cellV[o - sy - sz], cellV[o - sz], cellV[o], cellV[o - sy], !s);
      if (s !== g[o + sy] < 0) quad(cellV[o - sx - sz], cellV[o - sx], cellV[o], cellV[o - sz], !s);
      if (s !== g[o + sz] < 0) quad(cellV[o - sx - sy], cellV[o - sy], cellV[o], cellV[o - sx], !s);
    }
    const nv = pos.length / 3, nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), e = c * 0.6;
    const bw = new Float64Array(this.boneDefs.length), info = {};
    for (let v = 0; v < nv; v++) {
      const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], L = vl[v];
      let gx = this._eval(L, x + e, y, z) - this._eval(L, x - e, y, z), gy = this._eval(L, x, y + e, z) - this._eval(L, x, y - e, z), gz = this._eval(L, x, y, z + e) - this._eval(L, x, y, z - e);
      const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; nrm.set([gx, gy, gz], v * 3);
      let ao = 0; for (let q = 1; q <= 3; q++) { const h = c * 2 * q; ao += Math.max(0, h - this._eval(L, x + gx * h, y + gy * h, z + gz * h, false)) / h / q; } ao = clamp(1 - ao * 0.75, 0.12, 1);
      bw.fill(0); let best = 1e9, bp = L[0], tot = 0;
      for (const p of L) { if (p.sub) continue; const q = Math.max(0, this._prim(p, x, y, z)); if (q < best) { best = q; bp = p; } }
      for (const p of L) { if (p.sub) continue; const w = p.w * Math.exp(-(Math.max(0, this._prim(p, x, y, z)) - best) / this.blend); bw[p.bone] += w; }
      for (let q = 0; q < 4; q++) { let bi = 0, bb = 0; for (let b = 0; b < bw.length; b++) if (bw[b] > bb) { bb = bw[b]; bi = b; } si[v * 4 + q] = bi; sw[v * 4 + q] = bb; tot += bb; bw[bi] = 0; }
      for (let q = 0; q < 4; q++) sw[v * 4 + q] /= tot || 1;
      Object.assign(info, { x, y, z, nx: gx, ny: gy, nz: gz, ao, tag: bp.tag, bone: this.boneDefs[bp.bone].name });
      const cc = paint ? paint(info, _c) || _c : _c.set(0xffffff); const a2 = 0.35 + 0.65 * ao; col[v * 3] = cc.r * a2; col[v * 3 + 1] = cc.g * a2; col[v * 3 + 2] = cc.b * a2;
    }
    return { slot, pos: new Float32Array(pos), nrm, col, si, sw, idx };
  }

  /**
   * paint(info, outColor) -> Color. info: { x,y,z, nx,ny,nz, ao, tag, bone }. AO is multiplied in for you.
   * Returns { geometry, slots: [slotName per group], boneDefs, instantiate(materialsBySlot) }.
   */
  build({ paint, slot = 'skin', skinned = true } = {}) {
    const chunks = []; const main = this._mesh(paint, slot); if (main) chunks.push(main);
    for (const p of this.parts) {
      let q = p.geometry.index ? p.geometry : p.geometry; if (!q.attributes.normal) q.computeVertexNormals();
      const n = q.attributes.position.count, pos = new Float32Array(q.attributes.position.array), nrm = new Float32Array(q.attributes.normal.array), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      const own = q.attributes.color; for (let i = 0; i < n; i++) { si[i * 4] = p.bone; sw[i * 4] = 1; if (typeof p.color === 'function') { const r = p.color(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); _c.set(r); } else _c.set(p.color); if (own) { _c.r *= own.getX(i); _c.g *= own.getY(i); _c.b *= own.getZ(i); } col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
      chunks.push({ slot: p.slot, pos, nrm, col, si, sw, idx: q.index ? Array.from(q.index.array) : Array.from({ length: n }, (_, i) => i) });
    }
    const slots = [...new Set(chunks.map((k) => k.slot))]; chunks.sort((a, b) => slots.indexOf(a.slot) - slots.indexOf(b.slot));
    const nv = chunks.reduce((s, k) => s + k.pos.length / 3, 0), ni = chunks.reduce((s, k) => s + k.idx.length, 0);
    const G = new THREE.BufferGeometry(), pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), idx = new Uint32Array(ni);
    let vo = 0, io = 0, cur = null, start = 0;
    for (const k of chunks) { if (k.slot !== cur) { if (cur) G.addGroup(start, io - start, slots.indexOf(cur)); cur = k.slot; start = io; }
      pos.set(k.pos, vo * 3); nrm.set(k.nrm, vo * 3); col.set(k.col, vo * 3); si.set(k.si, vo * 4); sw.set(k.sw, vo * 4); for (let i = 0; i < k.idx.length; i++) idx[io + i] = k.idx[i] + vo; vo += k.pos.length / 3; io += k.idx.length; }
    G.addGroup(start, io - start, slots.indexOf(cur));
    G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (skinned) { G.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    G.setIndex(new THREE.BufferAttribute(idx, 1)); G.computeBoundingSphere(); G.computeBoundingBox();
    const defs = this.boneDefs;
    /** Shares geometry, makes a fresh skeleton. materials: { slotName: Material }. Returns { root, mesh, bones }. */
    const instantiate = (materials) => {
      const mats = slots.map((s) => { if (!materials[s]) throw new Error(`Sculpt: no material for slot "${s}"`); return materials[s]; });
      const root = new THREE.Group(); let mesh; const bones = {};
      if (!skinned) mesh = new THREE.Mesh(G, mats);
      else {
        mesh = new THREE.SkinnedMesh(G, mats); const list = defs.map((b) => { const o = new THREE.Bone(); o.name = b.name; bones[b.name] = o; return o; });
        defs.forEach((b, i) => { const par = b.parent ? defs[this.boneIndex[b.parent]] : null, o = list[i]; o.position.set(b.pos[0] - (par ? par.pos[0] : 0), b.pos[1] - (par ? par.pos[1] : 0), b.pos[2] - (par ? par.pos[2] : 0)); if (par) bones[b.parent].add(o); else mesh.add(o); o.userData.rest = o.position.clone(); });
        mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.frustumCulled = true; mesh.boundingSphere = G.boundingSphere.clone(); mesh.boundingSphere.radius *= 1.35;
      }
      mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); return { root, mesh, bones };
    };
    return { geometry: G, slots, boneDefs: defs, instantiate };
  }
}
