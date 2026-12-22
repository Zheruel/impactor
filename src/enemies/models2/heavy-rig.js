// Shared rig parts for the heavy creatures: geometry assembly with levels of detail, materials, leg and arm IK, planted gait, authored curves, hanging and rattling parts, armour that comes off.
import * as THREE from 'three';
import { painted, clonePainted, PAL } from '../../render/materials.js';
import { Gore, meatMat } from '../gore.js';
import { clamp, lerp, damp, fbm3, noise3, smoothstep } from '../../core/util.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4;

// ---------------------------------------------------------------- geometry
/** One skinned geometry from the hide and rigid or strapped-on parts. parts: [{ slot, bone (null = follows the hide), geometry, tele 0..1 }]. Groups follow the order of `slots`. */
function compose(F, slots, skin, col, parts) {
  const chunks = slots.map(() => []); if (skin) chunks[0].push({ skin }); for (const p of parts) { const s = slots.indexOf(p.slot); if (s < 0) throw new Error(`no slot ${p.slot}`); chunks[s].push(p); }
  let nv = 0, ni = 0; for (const c of chunks) for (const p of c) { nv += p.skin ? p.skin.n : p.geometry.attributes.position.count; ni += p.skin ? p.skin.idx.length : p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), color = new Float32Array(nv * 3), si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), te = new Float32Array(nv), idx = new Uint32Array(ni), G = new THREE.BufferGeometry(); let v = 0, i = 0;
  chunks.forEach((c, s) => { const start = i; for (const p of c) {
    if (p.skin) { const k = p.skin; pos.set(k.pos, v * 3); nrm.set(k.nrm, v * 3); color.set(col, v * 3); si.set(k.si, v * 4); sw.set(k.sw, v * 4); for (const q of k.idx) idx[i++] = q + v; v += k.n; continue; }
    const g = p.geometry, a = g.attributes, n = a.position.count; if (!a.normal) g.computeVertexNormals(); pos.set(a.position.array, v * 3); nrm.set(g.attributes.normal.array, v * 3); if (a.color) color.set(a.color.array, v * 3); else color.fill(1, v * 3, (v + n) * 3); if (p.tele) for (let q = 0; q < n; q++) te[v + q] = typeof p.tele === 'function' ? p.tele(a.position.getX(q), a.position.getY(q), a.position.getZ(q)) : p.tele;
    if (p.bone) { const b = F._b(p.bone); for (let q = 0; q < n; q++) { si[(v + q) * 4] = b; sw[(v + q) * 4] = 1; } } else for (let q = 0; q < n; q++) F.weights(a.position.getX(q), a.position.getY(q), a.position.getZ(q), si, sw, (v + q) * 4, p.field);
    if (g.index) for (let q = 0; q < g.index.count; q++) idx[i++] = g.index.array[q] + v; else for (let q = 0; q < n; q++) idx[i++] = v + q; v += n; } if (i > start) G.addGroup(start, i - start, s); });
  const at = (n, a, k) => G.setAttribute(n, new THREE.BufferAttribute(a, k)); at('position', pos, 3); at('normal', nrm, 3); at('color', color, 3); at('skinIndex', si, 4); at('skinWeight', sw, 4); at('aTele', te, 1); G.setIndex(new THREE.BufferAttribute(idx, 1)); G.computeBoundingSphere(); G.computeBoundingBox(); return G;
}
/** Distance from every hide vertex to the nearest armour plate footprint, as 0..1 cover (1 = right under the iron). */
function cover(skin, feet, reach) {
  const out = new Float32Array(skin.n), r2 = reach * reach; for (const f of feet) { let c = [0, 0, 0], R = 0; for (const p of f) for (let k = 0; k < 3; k++) c[k] += p[k] / f.length; for (const p of f) R = Math.max(R, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])); R = (R + reach) ** 2;
    for (let i = 0; i < skin.n; i++) { const x = skin.pos[i * 3], y = skin.pos[i * 3 + 1], z = skin.pos[i * 3 + 2]; if ((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2 > R) continue; let m = r2; for (const p of f) { const d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (d < m) m = d; } out[i] = Math.max(out[i], 1 - Math.sqrt(m) / reach); } } return out;
}
/**
 * Builds every level of detail once. F: Flesh with all primitives. levels: [{ cell, detail }] for F.skin. attach(q, put): adds hard parts for quality q (0 near .. 2 far) with put(slot, bone, geometry, tele).
 * paint(i, c, variant): i = { x, y, z, nx, ny, nz, ao, d (displacement), tag, bone, under }. feet: plates (their footprints get raw skin). Returns { lods(variant) -> [geometry] }.
 */
export function model({ F, slots, levels, disp, paint, attach, feet = [], reach = 0.16 }) {
  const base = levels.map((L, q) => { const skin = F.skin({ ...L, disp }), parts = []; attach(q, (slot, bone, geometry, tele = 0, field = null) => parts.push({ slot, bone, geometry, tele, field })); return { skin, parts, under: null }; }), made = new Map(); const first = [];
  return { F, lods(v) { let L = made.get(v); if (L) return L; const c = new THREE.Color(), i = {}; L = base.map((b, q) => { const s = b.skin, under = cover(s, feet.filter((f) => !f.only || f.only.includes(v)).map((f) => f.foot || f), reach), col = new Float32Array(s.n * 3); for (let k = 0; k < s.n; k++) { i.x = s.pos[k * 3]; i.y = s.pos[k * 3 + 1]; i.z = s.pos[k * 3 + 2]; i.nx = s.nrm[k * 3]; i.ny = s.nrm[k * 3 + 1]; i.nz = s.nrm[k * 3 + 2]; i.ao = s.ao[k]; i.d = s.dis[k]; i.tag = s.tag[k]; i.bone = s.bone[k]; i.under = under[k]; paint(i, c, v); const a = 0.35 + 0.65 * i.ao; col[k * 3] = Math.max(0.004, c.r * a); col[k * 3 + 1] = Math.max(0.004, c.g * a); col[k * 3 + 2] = Math.max(0.004, c.b * a); }
    if (!first[q]) { first[q] = compose(F, slots, s, col, b.parts); return first[q]; } const g = new THREE.BufferGeometry(), f = first[q]; for (const n in f.attributes) if (n !== 'color') g.setAttribute(n, f.attributes[n]); const all = f.attributes.color.array.slice(); all.set(col, 0); g.setAttribute('color', new THREE.BufferAttribute(all, 3)); g.setIndex(f.index); for (const x of f.groups) g.addGroup(x.start, x.count, x.materialIndex); g.boundingSphere = f.boundingSphere; g.boundingBox = f.boundingBox; return g; }); made.set(v, L); return L; } };
}

// ---------------------------------------------------------------- materials
/** Lets marked vertices (attribute aTele) heat up in the parry colour. Live uniform uTele 0..1. */
export function parryGlow(m) {
  const u = m.userData.u, base = m.onBeforeCompile, key = m.customProgramCacheKey; u.uTele = { value: 0 }; m.customProgramCacheKey = () => `${key()}-tele`;
  m.onBeforeCompile = (s, r) => { base(s, r); Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aTele; varying float vTele;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vTele = aTele;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vTele; uniform float uTele;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if (uTele * vTele > .001) { float fr = pow(1. - saturate(dot(normalize(normal), normalize(vViewPosition))), 1.5); totalEmissiveRadiance += vec3(.0357,1.,.745) * uTele * vTele * (.03 + .4*pow(1.-pCav, 2.) + .8*fr + .16*pTone); }`); }; return m;
}
const eyePatch = (s) => { s.uniforms.uEye = s.__e; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform float uEye;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * uEye;'); };
/** Wet eye: dull iris from vertex colour with a faint shine of its own (uEye). */
export function eyeMat(shine = 0.9) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0 }), e = { value: shine }; m.userData.eye = e; m.onBeforeCompile = (s) => { s.__e = e; eyePatch(s); }; m.customProgramCacheKey = () => 'heavy-eye'; return m; }
let M = null;
/** Shared master materials for hard parts. Instances get clones, loose debris uses these directly. */
export const masters = () => (M ||= {
  bone: parryGlow(painted({ tex: 'bone', space: 'object', scale: 1.4, rough: 0.66, bump: 0.9, film: 0.12, wear: 0.2, native: 0.1 })), iron: parryGlow(painted({ tex: 'iron', space: 'object', scale: 0.9, rough: 1.12, metal: 0.28, bump: 1.4, wear: 0.08 })),
  leather: painted({ tex: 'skin', space: 'object', scale: 1.6, rough: 0.78, bump: 1.1, native: 0.08, film: 0.2, wear: 0.25 }), stone: painted({ tex: 'rock', space: 'object', scale: 0.7, rough: 0.92, bump: 1.3, native: 0.12, contrast: 1.2, film: 0.3, wear: 0.1 }),
});

// ---------------------------------------------------------------- authored motion
/** Curves for named channels. table = { action: { channel: [t0, v0, t1, v1, ...] } }. Monotone cubic, so keys flow through instead of stopping. No allocation when sampled. */
export class Acts {
  constructor(names, table) {
    this.names = names; this.C = Object.fromEntries(names.map((n, i) => [n, i])); const n = names.length; this.v = new Float32Array(n); this.o = new Float32Array(n); this.out = new Float32Array(n); this.act = null; this.lt = 0; this.t = 0; this.first = true; this.T = {}; this.cur = null; this.cut = false;
    for (const a in table) { const L = (this.T[a] = new Array(n).fill(null)); for (const k in table[a]) { const i = this.C[k]; if (i === undefined) throw new Error(`channel ${k}`); const f = table[a][k], m = f.length / 2, T = new Float32Array(m), V = new Float32Array(m), S = new Float32Array(m); for (let j = 0; j < m; j++) { T[j] = f[j * 2]; V[j] = f[j * 2 + 1]; } for (let j = 1; j < m - 1; j++) { const a0 = (V[j] - V[j - 1]) / (T[j] - T[j - 1]), a1 = (V[j + 1] - V[j]) / (T[j + 1] - T[j]); S[j] = a0 * a1 <= 0 ? 0 : (2 * a0 * a1) / (a0 + a1); } L[i] = { T, V, S, m }; } }
  }
  static at(c, t) { const { T, V, S, m } = c; if (t <= T[0]) return V[0]; if (t >= T[m - 1]) return V[m - 1]; let j = 1; while (T[j] < t) j++; const h = T[j] - T[j - 1], u = (t - T[j - 1]) / h, w = 1 - u; return V[j - 1] * (1 + 2 * u) * w * w + S[j - 1] * h * u * w * w + V[j] * u * u * (3 - 2 * u) - S[j] * h * u * u * w; }
  /** Evaluate the frame. When the action changes, the old pose decays into the new curve at `rate` per second. */
  step(action, t, dt, rate = 8) { const L = (this.cur = action ? this.T[action] || null : null), { v, o, out } = this, n = v.length; this.cut = action !== this.act || (action && t < this.lt - 0.2); this.act = action; this.lt = this.t = t; for (let i = 0; i < n; i++) v[i] = L && L[i] ? Acts.at(L[i], t) : 0; const k = Math.exp(-rate * dt); if (this.cut && !this.first) for (let i = 0; i < n; i++) o[i] = out[i] - v[i]; this.first = false; for (let i = 0; i < n; i++) { o[i] *= k; out[i] = v[i] + o[i]; } return out; }
  /** A channel as it was `d` earlier (share of the action), for tails and other followers. */
  late(i, d) { const c = this.cur?.[i]; return (c ? Acts.at(c, this.t - d) : 0) + this.o[i]; }
}
export class Spring { constructor(k = 60, c = 9) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { const n = dt > 0.018 ? 3 : 2, h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

const _M = new M4(), _p = new V3(), _s = new V3(), _a = new V3(), _b = new V3(), _d = new V3(), _n = new V3(), _k = new V3(), _pl = new V3(), _nn = new V3(), _qp = new Q4(), _q1 = new Q4(), _q2 = new Q4(), _qi = new Q4();
/** Matrix of a bone in model space, from its current local transforms. */
export function modelMat(bone, out) { bone.updateMatrix(); out.copy(bone.matrix); let p = bone.parent; while (p && p.isBone) { p.updateMatrix(); out.premultiply(p.matrix); p = p.parent; } return out; }
const basis = (dir, nrm, out) => { _d.copy(dir).normalize(); _n.copy(nrm).addScaledVector(_d, -_d.dot(nrm)).normalize(); _k.crossVectors(_n, _d); _M.makeBasis(_n, _d, _k); return out.setFromRotationMatrix(_M); };
/** Two-bone IK in model space: a -> b -> end. The bind pose sets lengths and the side the joint bends to. */
export class Limb {
  constructor(bones, a, b, end) { this.a = bones[a]; this.b = bones[b]; const A = this.a.userData.model, B = this.b.userData.model, C = Array.isArray(end) ? new V3(...end) : bones[end].userData.model; this.l1 = A.distanceTo(B); this.l2 = B.distanceTo(C); const d1 = B.clone().sub(A), d2 = C.clone().sub(B), n = new V3().crossVectors(d1, d2); if (n.lengthSq() < 1e-8) n.set(1, 0, 0); n.normalize(); const ac = C.clone().sub(A).normalize(); this.pole0 = d1.clone().addScaledVector(ac, -ac.dot(d1)).normalize(); this.r1 = basis(d1, n, new Q4()).invert(); this.r2 = basis(d2, n, new Q4()).invert(); this.joint = new V3(); this.root = new V3(); this.end = new V3(); this.qa = new Q4(); this.qb = new Q4(); }
  /** T: target (model space). pole: extra bend direction added to the bind one, in the parent's frame. Leaves this.qb = model rotation of the lower bone. */
  solve(T, px = 0, py = 0, pz = 0, slack = 0.998) {
    const { a, b, l1, l2 } = this; modelMat(a.parent, _M); _M.decompose(_p, _qp, _s); const P = this.root.copy(a.position).applyMatrix4(_M), D = _b.copy(T).sub(P); let d = D.length(); const mx = (l1 + l2) * slack, mn = Math.abs(l1 - l2) + 0.04 * (l1 + l2); if (d > mx) d = mx; else if (d < mn) d = mn; D.normalize();
    _pl.copy(this.pole0); _pl.x += px; _pl.y += py; _pl.z += pz; _pl.applyQuaternion(_qp); _pl.addScaledVector(D, -D.dot(_pl)); if (_pl.lengthSq() < 1e-6) _pl.set(0, 0, 1); _pl.normalize(); const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), K = this.joint.copy(P).addScaledVector(D, k).addScaledVector(_pl, h); this.end.copy(P).addScaledVector(D, d);
    const d1 = _s.copy(K).sub(P), d2 = _p.copy(this.end).sub(K); _nn.crossVectors(d1, d2); if (_nn.lengthSq() < 1e-8) _nn.set(1, 0, 0); _nn.normalize(); basis(d1, _nn, _q1).multiply(this.r1); basis(d2, _nn, _q2).multiply(this.r2); this.qa.copy(_q1); this.qb.copy(_q2); a.quaternion.copy(_qi.copy(_qp).invert()).multiply(_q1); b.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2);
  }
}
/** Leg: two-bone IK plus metatarsal and foot. The foot stays where the gait put it whatever the body does. */
export class Leg {
  constructor(bones, [hip, knee, ankle, foot]) { this.ik = new Limb(bones, hip, knee, ankle); this.m = bones[ankle]; this.f = bones[foot]; this.off = this.f.userData.model.clone().sub(this.m.userData.model); this.t = new V3(); }
  solve(foot, qm, qf, px = 0, py = 0, pz = 0) { this.t.copy(this.off).applyQuaternion(qm).negate().add(foot); this.ik.solve(this.t, px, py, pz); this.m.quaternion.copy(_qi.copy(this.ik.qb).invert()).multiply(qm); this.f.quaternion.copy(_qi.copy(qm).invert()).multiply(qf); }
}
/** Feet that stay glued to the ground at any mix of forward, strafe and turn speed. feet: [{ x, z, off }]. A foot marked `gone` is skipped. */
export class Gait {
  constructor(feet, { duty = [0.64, 0.45], stride = () => 2, lift = () => 0.4, idle = 0.7, tol = 0.25, vmax = 10 } = {}) { Object.assign(this, { duty, stride, lift, idle, tol, vmax }); this.phase = 0; this.move = 0; this.freq = 0; this.d = duty[0]; this.len = 1; this.landed = 0; this.f = feet.map((f) => ({ hx: f.x, hz: f.z, off: f.off, x: f.x, z: f.z, y: 0, yaw: 0, u: -1, sx: f.x, sz: f.z, sy: 0, hit: false, tr: 0, w: 1 })); }
  update(dt, vx, vz, w) {
    const F = this.f; let r = 0, far = false, air = false; for (const f of F) { r += Math.hypot(f.hx, f.hz) / F.length; if (Math.hypot(f.x - f.hx, f.z - f.hz) > this.tol || Math.abs(f.yaw) > 0.22) far = true; if (f.u >= 0) air = true; } const v = Math.hypot(vx, vz) + Math.abs(w) * r, mv = v > 0.08, k = clamp(v / this.vmax); this.d = lerp(this.duty[0], this.duty[1], k); this.len = this.stride(v); const fr = mv ? Math.max(v / this.len, 0.35) : far || air ? this.idle : 0; this.freq += (fr - this.freq) * (1 - Math.exp(-8 * dt)); if (!fr) this.freq = 0; this.move += ((mv ? clamp(v / 1.2) : 0) - this.move) * (1 - Math.exp(-4 * dt)); this.phase = (this.phase + this.freq * dt) % 1; this.landed = 0; const Ts = (this.d / Math.max(mv ? this.freq : 1, 0.3)) * 0.5, L = this.lift(v);
    for (const f of F) { const ph = (this.phase + f.off) % 1; f.hit = false;
      if (ph > this.d && this.freq > 0) { if (f.u < 0) { f.sx = f.x; f.sz = f.z; f.sy = f.yaw; } const u = (f.u = (ph - this.d) / (1 - this.d)), e = u * u * (3 - 2 * u); f.x = lerp(f.sx, f.hx + (mv ? (vx + w * f.hz) * Ts : 0), e); f.z = lerp(f.sz, f.hz + (mv ? (vz - w * f.hx) * Ts : 0), e); f.yaw = lerp(f.sy, mv ? w * Ts : 0, e); f.y = L * Math.sin(Math.PI * Math.pow(u, 0.75)) * (mv ? 1 : 0.6); }
      else { if (f.u >= 0) { f.u = -1; f.hit = true; this.landed++; } f.y = 0; const x = f.x; f.x -= (vx + w * f.z) * dt; f.z -= (vz - w * x) * dt; f.yaw -= w * dt; } f.w = f.u >= 0 ? 0 : 1; f.tr = clamp((f.hz - f.z) / Math.max(this.len * this.d * 0.5, 0.3), -1, 1); }
  }
}
/** A part that hangs or rattles: a pendulum spring driven by gravity and by how its parent is thrown around. give 1 = free chain, 0.1 = bolted plate that shudders. */
export class Dangle {
  constructor(bone, { give = 1, k = 60, c = 5, max = 1.2, lx = 1, lz = 1 } = {}) { Object.assign(this, { bone, give, k, c, max, lx, lz }); this.p = new V3(); this.v = new V3(); this.x = this.z = this.vx = this.vz = 0; this.n = 0; }
  update(dt, ax, az) {
    if (dt < 1e-4) return; const b = this.bone; modelMat(b.parent, _M); _M.decompose(_p, _qp, _s); _a.copy(b.position).applyMatrix4(_M); if (this.n < 2) { if (this.n) this.v.copy(_a).sub(this.p).divideScalar(dt); this.p.copy(_a); this.n++; return; } _b.copy(_a).sub(this.p).divideScalar(dt); this.p.copy(_a); _d.copy(_b).sub(this.v).divideScalar(dt).clampLength(0, 45); this.v.copy(_b); _d.negate(); _d.y -= 9.8; _d.x -= ax; _d.z -= az; const l = Math.max(_d.length(), 6); _d.divideScalar(l).applyQuaternion(_qi.copy(_qp).invert());
    const tx = Math.asin(clamp(-_d.z, -1, 1)) * this.give * this.lx, tz = Math.asin(clamp(_d.x, -1, 1)) * this.give * this.lz, h = dt / 2; for (let i = 0; i < 2; i++) { this.vx += ((tx - this.x) * this.k - this.vx * this.c) * h; this.vz += ((tz - this.z) * this.k - this.vz * this.c) * h; this.x = clamp(this.x + this.vx * h, -this.max, this.max); this.z = clamp(this.z + this.vz * h, -this.max, this.max); } b.rotation.set(this.x, 0, this.z);
  }
}

// ---------------------------------------------------------------- rig
const big = [];
/** Cut face for thick necks and thighs: torn hide rim, bundles of muscle, fat, a snapped bone. The shared stump is a hollow ring that looks wrong this large. Unit radius, opens along +Y. */
function bigStump(seed) {
  if (big[seed]) return big[seed]; const rings = 13, seg = 40, p = [], c = [], idx = []; for (let j = 0; j <= rings; j++) for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.28318, u = j / rings, t = noise3(Math.cos(a) * 4 + seed * 9, Math.sin(a) * 4, 3), w = noise3(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6, 7); let r, y; if (u < 0.24) { r = 1.05 - u * 0.1; y = -0.4 + u * 2 + t * 0.2 * (u / 0.24); } else { r = 1 - (u - 0.24) / 0.76; y = 0.02 - 0.1 * Math.sin(u * 3); }
    r *= 1 + w * 0.09; const x = Math.cos(a) * r, z = Math.sin(a) * r, n = noise3(x * 4.2 + seed, 1, z * 4.2), m = noise3(x * 10, 2, z * 10 + seed), cr = 1 - Math.abs(n) * 2; if (u >= 0.24) y += n * 0.16 + m * 0.07; const bone = Math.hypot(x - 0.06, z + 0.1) < 0.2 && u > 0.3; if (bone) y += 0.24 + m * 0.3; const fat = u > 0.14 && u < 0.36 ? 0.5 + t * 0.5 : 0, d = bone ? 2.1 : clamp(0.62 + n * 0.5 - Math.max(0, cr - 0.6) * 0.7, 0.18, 1.1); p.push(x, y, z); c.push(bone ? d : lerp(d, 1.5, fat), bone ? d * 2.1 : lerp(d * 0.8, 2.3, fat), bone ? d * 1.9 : lerp(d * 0.76, 1.7, fat)); }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg); idx.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return (big[seed] = g);
}
/** Object3D fixed to a bone at a model-space point. */
export const socket = (B, bone, p, rot = null) => { const o = new THREE.Object3D(); o.position.set(...p).sub(B[bone].userData.model); if (rot) o.rotation.set(...rot); B[bone].add(o); return o; };
export const hit = (B, bone, p, r, part, region = null) => ({ bone: B[bone], offset: new V3(...p).sub(B[bone].userData.model), r, part, region });
/**
 * Live creature. cfg: { model, defs, slots, mats: { slot: master }, variant, scale, regions, plates: [{ name, region, hp, bone, geometry, center }], build(rig, B) -> { hits, sockets, finish, body(dt, p), limbs(dt, p), dangles, flinch }, tint, eye, radius, height, marks, gibs }.
 * Plates live inside the one skinned mesh (their own bone each) until they come off, so a fully armoured creature still draws in a handful of calls. armor[i].mesh is the loose piece: clone() gives a visible copy, hiding or removing it takes the plate off the body.
 */
export function assemble(cfg) {
  const { defs, slots, variant = 0, scale = 1 } = cfg, lods = cfg.model.lods(variant), mats = {}, live = [], idx = Object.fromEntries(defs.map((d, i) => [d.name, i])); for (const s of slots) { if (s === 'eye') mats.eye = eyeMat(cfg.eye ?? 0.9); else { mats[s] = clonePainted(cfg.mats[s]); live.push(mats[s]); if (cfg.tint?.[s]) mats[s].color.setRGB(...cfg.tint[s]); } }
  const root = new THREE.Group(), mesh = new THREE.SkinnedMesh(lods[0], slots.map((s) => mats[s])), B = {}, list = defs.map((d) => { const o = new THREE.Bone(); o.name = d.name; o.userData.model = new V3(...d.pos); return (B[d.name] = o); });
  defs.forEach((d, i) => { const q = d.parent ? defs[idx[d.parent]].pos : [0, 0, 0]; list[i].position.set(d.pos[0] - q[0], d.pos[1] - q[1], d.pos[2] - q[2]); list[i].userData.rest = list[i].position.clone(); (d.parent ? B[d.parent] : mesh).add(list[i]); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); const bs = lods[0].boundingSphere.clone(); bs.radius *= 1.35; mesh.boundingSphere = bs; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); mesh.scale.setScalar(scale);
  // Torso plates cover zones that never tear off: give those zones a name the damage code can look up.
  const regions = { ...cfg.regions }; for (const p of cfg.plates || []) if (p.region && !regions[p.region]) regions[p.region] = { bones: [`${p.region}#`], hp: Infinity, r: 0, solid: true };
  const gore = new Gore({ mesh, bones: B, mats: [mats[slots[0]]], regions, scale });
  const armor = (cfg.plates || []).filter((p) => !p.only || p.only.includes(variant)).map((p) => { const b = B[`pl_${p.name}`], pm = cfg.mats[p.mat || 'iron'], m = new THREE.Mesh(p.loose, pm); m.position.set(...p.center).sub(b.userData.model); m.layers.disableAll(); m.castShadow = true; m.clone = () => { const c = new THREE.Mesh(p.loose, pm); c.castShadow = c.receiveShadow = true; return c; }; b.add(m); return { name: p.name, hp: p.hp, region: p.region, mesh: m, off: false, bone: b, gone: false }; });
  const have = new Set(armor.map((a) => a.name)), never = (cfg.plates || []).filter((p) => !have.has(p.name)).map((p) => B[`pl_${p.name}`]);
  const rig = { kind: cfg.kind, root, mesh, bones: B, mats: live, m: mats, gore, armor, radius: cfg.radius * scale, height: cfg.height * scale, scale, variant, marks: cfg.marks, gibs: cfg.gibs, eyes: mats.eye, lod: 0, limp: 0 };
  const inv = new M4(), sever = gore.sever.bind(gore); gore.sever = (name) => {
    const r = regions[name]; if (!r || r.solid || gore.cut.has(name)) return null; root.updateMatrixWorld(true); const on = armor.filter((a) => !a.gone && !a.off && r.bones.includes(a.bone.parent.name)), out = sever(name); if (!out) return null;
    if (out.stump && r.r >= 0.33) out.stump.geometry = bigStump(name.length % 2); for (const a of on) { a.off = true; if (out.mesh) { const c = a.mesh.clone(); out.mesh.updateMatrixWorld(true); c.applyMatrix4(inv.copy(out.mesh.matrixWorld).invert().multiply(a.mesh.matrixWorld)); out.mesh.add(c); } } rig.onCut?.(name); return out; };
  /** Knock one plate off by hand. Returns { name, mesh (visible, posed in world space), geometry, material, position, quaternion } or null. */
  rig.knock = (name) => { const a = armor.find((q) => q.name === name && !q.off && !q.gone); if (!a) return null; a.mesh.updateWorldMatrix(true, false); const c = a.mesh.clone(); a.mesh.matrixWorld.decompose(c.position, c.quaternion, c.scale); a.off = true; a.mesh.visible = false; return { name, mesh: c, geometry: c.geometry, material: c.material, position: c.position, quaternion: c.quaternion }; };
  rig.setLod = (n) => { n = Math.max(0, Math.min(lods.length - 1, n | 0)); if (n !== rig.lod) { rig.lod = n; mesh.geometry = lods[n]; } };
  const parts = cfg.build(rig, B); rig.hits = parts.hits; rig.sockets = parts.sockets; rig.finish = parts.finish; const dang = parts.dangles || [], fl = (parts.flinch || []).map(([b, x, y, z]) => ({ b: B[b], g: [x, y, z], s: [new Spring(70, 9), new Spring(70, 9), new Spring(70, 9)] })), plateD = armor.map((a) => new Dangle(a.bone, { give: 0.1, k: 420, c: 13, max: 0.09 })); let h0 = 0, sp0 = 0, st0 = 0, ax = 0, az = 0; const _e = new THREE.Euler(), _q = new Q4();
  /** Shove the body: used on hits. side -1 | 1, k about 0.1..1.5. */
  rig.kick = (side, k) => { for (const f of fl) { f.s[0].v += f.g[0] * k; f.s[1].v += f.g[1] * k * side; f.s[2].v += f.g[2] * k * side; } }; rig.hurtAt = (part, pt, dir, k = 0.5) => rig.kick(dir ? Math.sign(dir.x * Math.cos(root.rotation.y) - dir.z * Math.sin(root.rotation.y)) || 1 : 1, k);
  rig.update = (dt, p) => {
    dt = Math.min(dt, 0.05); const hurt = p.hurt || 0; if (hurt > h0 + 0.04) rig.kick(p.hurtSide || 1, 0.35 + (hurt - h0)); h0 = hurt; const sp = (p.speed || 0) / scale, st = (p.strafe || 0) / scale; if (dt > 1e-4) { ax = damp(ax, clamp((st - st0) / dt, -30, 30), 20, dt); az = damp(az, clamp((sp - sp0) / dt, -30, 30), 20, dt); } sp0 = sp; st0 = st; rig.limp = p.limp || 0;
    parts.body(dt, p); for (const f of fl) { const [a, b, c] = f.s; a.to(0, dt); b.to(0, dt); c.to(0, dt); if (Math.abs(a.x) + Math.abs(b.x) + Math.abs(c.x) > 1e-3) f.b.quaternion.multiply(_q.setFromEuler(_e.set(clamp(a.x, -0.5, 0.5), clamp(b.x, -0.5, 0.5), clamp(c.x, -0.5, 0.5)))); } parts.limbs(dt, p);
    if (rig.lod < 2) { for (const d of dang) d.update(dt, ax, az); for (const d of plateD) d.update(dt, ax, az); } for (const a of armor) if (a.gone || a.off || !a.mesh.visible || a.mesh.parent !== a.bone) { if (!a.gone) { a.gone = a.off = true; a.bone.scale.setScalar(1e-4); } } gore.after();
  };
  for (const b of never) b.scale.setScalar(1e-4);
  rig.dispose = () => { gore.dispose(); for (const k in mats) mats[k].dispose(); mesh.skeleton.dispose(); }; rig.update(0.016, { time: 0 }); return rig;
}
/** Splits a fitted plate into the piece drawn on the body (model space) and the loose copy centred on itself. pivot = where its straps hold it. */
export function platePart(defs, name, bone, fit, pivot, { hp, region, only = null, extra = [], join, mat = 'iron' }) { const g = extra.length ? join([fit.geometry, ...extra]) : fit.geometry, far = extra.length ? join([fit.far, ...extra.filter((e) => !e.userData.small)]) : fit.far; g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V3()).toArray(), loose = g.clone().translate(-c[0], -c[1], -c[2]); loose.computeBoundingSphere(); defs.find((d) => d.name === `pl_${name}`).pos = pivot || c; return { name, bone, hp, region, only, mat, geometry: g, far, loose, center: c, foot: fit.foot }; }

// ---------------------------------------------------------------- gibs
/** Chunks for a creature that bursts: raw meat, a rib, a scrap of plate. */
export function gibSet(chunk, extra = []) { const m = meatMat(); return [...extra, ...chunk.map(([g, size]) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V3()); g.translate(-c.x, -c.y, -c.z); return { geometry: g, material: m, size }; })]; }
/** Last coat on every hide: mud from the ground up, moss in the hollows of the back, raw hell growth in the ring where armour sits on flesh. */
export const dirt = (c, i, y0, y1, amt, col = [0.062, 0.05, 0.036]) => {
  const n = fbm3(i.x * 3.1, i.y * 3.1, i.z * 3.1, 3), k = amt * smoothstep(y1, y0, i.y + n * (y1 - y0) * 0.9), mx = (r, g, b, t) => { c.r = lerp(c.r, r, t); c.g = lerp(c.g, g, t); c.b = lerp(c.b, b, t); }; mx(col[0] * (0.8 + 0.5 * n), col[1] * (0.8 + 0.5 * n), col[2] * (0.8 + 0.5 * n), k);
  const f = 5 / y1, m = noise3(i.x * f, i.y * f, i.z * f + 4) + 0.5 * n; mx(0.04, 0.056, 0.017, 0.62 * smoothstep(0.35, 0.8, i.ny) * smoothstep(0.12, 0.42, m) * (/head|jaw/.test(i.bone) ? 0.4 : 1));
  if (i.under > 0.05) { const ring = smoothstep(0.08, 0.3, i.under) * smoothstep(0.95, 0.6, i.under), v = 1 - Math.min(1, Math.abs(noise3(i.x * f * 1.3 + 2, i.y * f * 1.3, i.z * f * 1.3)) * 6), w = smoothstep(0, 0.35, noise3(i.x * f * 0.5, i.y * f * 0.5 + 8, i.z * f * 0.5)); mx(0.05, 0.02, 0.018, ring * w * 0.5); mx(0.2, 0.034, 0.026, ring * w * v * 0.85); } return k; };
export { PAL };
