// Shared helpers for the three small demons (raptor, spitter, ptero): effect masks, keyed poses, biped legs, rig assembly.
import * as THREE from 'three';
import { horn } from '../../sculpt/parts.js';
import { Sculpt } from '../../sculpt/sdf.js';
import { painted, clonePainted, glowMat, PAL } from '../../render/materials.js';
import { TAU, clamp, damp, rng, fbm3 } from '../../core/util.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

// ---------------------------------------------------------------- materials
/** Chains an extra shader patch and uniforms onto a painted() material. Survives clonePainted. */
export function extend(mat, key, uniforms, patch) {
  // Material.clone() JSON-serialises userData, textures included: hide it from JSON so spawning stays cheap and silent.
  Object.defineProperty(mat.userData, 'toJSON', { value: () => ({}), configurable: true });
  Object.assign(mat.userData.u, uniforms); const k0 = mat.customProgramCacheKey, o = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => `${k0()}-${key}`; mat.onBeforeCompile = (s, r) => { o(s, r); patch(s); }; return mat;
}
/** Per-vertex effect masks from attribute aFx = (telegraph, ember, gloss), driven by uTele and uEmber colours. */
export const withFx = (mat) => extend(mat, 'fx', { uTele: { value: new THREE.Color(0, 0, 0) }, uEmber: { value: new THREE.Color(0, 0, 0) } }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aFx, aTexP; attribute vec4 aTexQ; varying vec3 vFx;');
  // Fibre-aligned texturing: every limb gets its own texture frame so strands run along the muscle.
  s.vertexShader = s.vertexShader.replace(/}\s*$/, ` vFx = aFx; { vec4 q = normalize(aTexQ); vPP = aTexP; vPN = normal + 2.*cross(q.xyz, cross(q.xyz, normal) + q.w*normal);
    vec3 a = q.xyz*2.; float x=q.x*a.x, y=q.y*a.y, z=q.z*a.z, xy=q.x*a.y, xz=q.x*a.z, yz=q.y*a.z, wx=q.w*a.x, wy=q.w*a.y, wz=q.w*a.z;
    vPM = vPM * transpose(mat3(1.-y-z, xy+wz, xz-wy, xy-wz, 1.-x-z, yz+wx, xz+wy, yz-wx, 1.-x-y)); } }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vFx; uniform vec3 uTele, uEmber;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .2, vFx.z);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uTele * vFx.x * (.35 + 1.1*pTone) + uEmber * vFx.y * (.12 + 2.2*pTone*pTone);');
});

// ---------------------------------------------------------------- geometry assembly
/** Sculpt wrapper that also records aFx masks. part(slot, bone, geometry, { color, fx: [tele, ember, gloss] | fn(x,y,z)->[..] }). */
export class Assembly {
  constructor(bones, cell, blend) { this.s = new Sculpt({ bones, cell, blend }); this.list = []; this.cached = null; }
  part(slot, bone, geometry, { color = 0xffffff, fx = null } = {}) { this.list.push({ slot, bone, geometry, color, fx }); return this; }
  /** paint(info, color, fx) for the main skin. extra: more parts for this build only (variants reuse the skin mesh). */
  build(paint, extra = []) {
    const s = this.s, parts = [...this.list, ...extra]; s.parts = [];
    if (!this.cached) { const mask = [], f = [0, 0, 0]; const m = s._mesh((i, c) => { f[0] = f[1] = f[2] = 0; const r = paint(i, c, f); mask.push(f[0], f[1], f[2]); return r; }, 'skin'); this.cached = { m, mask }; }
    s._mesh = () => this.cached.m; for (const p of parts) s.attach(p.slot, p.bone, p.geometry, { color: p.color });
    const b = s.build({ slot: 'skin' }), n = b.geometry.attributes.position.count, fx = new Float32Array(n * 3); fx.set(this.cached.mask);
    let o = this.cached.mask.length / 3; const order = parts.map((p, i) => i).sort((x, y) => b.slots.indexOf(parts[x].slot) - b.slots.indexOf(parts[y].slot) || x - y);
    for (const i of order) { const p = parts[i], P = p.geometry.attributes.position, own = p.geometry.attributes.aFx; for (let v = 0; v < P.count; v++, o++) { const e = own ? [own.getX(v), own.getY(v), own.getZ(v)] : typeof p.fx === 'function' ? p.fx(P.getX(v), P.getY(v), P.getZ(v)) : p.fx; if (e) fx.set(e, o * 3); } }
    b.geometry.setAttribute('aFx', new THREE.BufferAttribute(fx, 3)); fibres(b); return b;
  }
}
/** Per-bone texture frames: bone axis -> texture X, continuous across joints, blended by skin weight. */
function fibres(b) {
  const g = b.geometry, r = fibreFrames(b.boneDefs, g.attributes.position.array, g.attributes.skinIndex.array, g.attributes.skinWeight.array);
  g.setAttribute('aTexP', new THREE.BufferAttribute(r.tp, 3)); g.setAttribute('aTexQ', new THREE.BufferAttribute(r.tq, 4));
}
/** defs: bone list. P, si, sw: flat vertex arrays. Returns { tp, tq }. */
export function fibreFrames(defs, P, si, sw) {
  const ix = Object.fromEntries(defs.map((d, i) => [d.name, i])), Q = [], O = [], ax = new V3(1, 0, 0), kid = {}; for (const d of defs) if (d.parent && !kid[d.parent]) kid[d.parent] = d;
  defs.forEach((d, i) => { const p = d.parent ? ix[d.parent] : -1, c = d.axis ? new V3(...d.axis) : kid[d.name] ? new V3(...kid[d.name].pos).sub(new V3(...d.pos)) : null; Q[i] = c && c.lengthSq() > 1e-9 ? new Q4().setFromUnitVectors(c.normalize(), ax) : p >= 0 ? Q[p].clone() : new Q4(); if (p >= 0 && Q[i].dot(Q[p]) < 0) Q[i].set(-Q[i].x, -Q[i].y, -Q[i].z, -Q[i].w);
    const at = new V3(...d.pos), to = p >= 0 ? at.clone().applyQuaternion(Q[p]).add(O[p]) : at.clone(); O[i] = to.sub(at.clone().applyQuaternion(Q[i])); });
  const n = P.length / 3, tp = new Float32Array(n * 3), tq = new Float32Array(n * 4), v = new V3();
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k]; if (!w) continue; const j = si[i * 4 + k]; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyQuaternion(Q[j]).add(O[j]); tp[i * 3] += v.x * w; tp[i * 3 + 1] += v.y * w; tp[i * 3 + 2] += v.z * w; tq[i * 4] += Q[j].x * w; tq[i * 4 + 1] += Q[j].y * w; tq[i * 4 + 2] += Q[j].z * w; tq[i * 4 + 3] += Q[j].w * w; }
  return { tp, tq };
}
/** Fine-detail rigid piece (skull, jaw) sculpted at its own resolution. Returns geometry with color and aFx, ready for Assembly.part. */
export function finePiece(cell, fn, paint, disp) {
  const s = new Sculpt({ cell }); fn(s); if (disp) s.displace(disp[0], disp[1]); const mask = [], f = [0, 0, 0];
  const g = s.build({ skinned: false, paint: (i, c) => { f[0] = f[1] = f[2] = 0; const r = paint(i, c, f); mask.push(f[0], f[1], f[2]); return r; } }).geometry;
  g.setAttribute('aFx', new THREE.Float32BufferAttribute(mask, 3)); return g;
}
/** Mirror across X keeping sculpted normals, colors and aFx. */
export function flipX(g) { g = g.clone(); for (const k of ['position', 'normal']) { const a = g.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); } const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } return g; }
/** Faceted volcanic-glass spike. broken 0..1 = how much of the tip has snapped off (leaves a slanted, jagged stump). */
export function obsidian(base, dir, len, r, { broken = 0, seed = 1, flat = 0.55, lean = 0.12 } = {}) {
  const R = rng(seed), d = new V3(...dir).normalize(), side = new V3(1, 0, 0), fw = new V3().crossVectors(side, d).normalize(); side.crossVectors(d, fw); const n = 5, rings = [], a0 = R() * TAU;
  const top = 1 - broken, ts = broken > 0 ? [0, 0.35 * top, top] : [0, 0.32, 0.68, 1];
  for (const t of ts) { const ring = [], rr = r * (t < 0.01 ? 1 : (1 - t) ** 0.8 * (1.05 + R.range(-0.12, 0.12))); const bend = lean * len * t * t;
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + R.range(-0.16, 0.16), c = Math.cos(a) * rr, s = Math.sin(a) * rr * flat; const h = t * len + (broken && t === top ? (Math.cos(a * 1 + seed) * 0.8 + R.range(-0.6, 0.6)) * rr * 1.5 : 0); ring.push(new V3(...base).addScaledVector(d, h).addScaledVector(fw, c - bend).addScaledVector(side, s)); } rings.push(ring); }
  const pos = [], tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = rings[k], B = rings[k + 1]; tri(A[i], A[j], B[i]); tri(A[j], B[j], B[i]); }
  if (broken) { const T = rings[rings.length - 1], c = new V3(); T.forEach((p) => c.addScaledVector(p, 1 / n)); c.addScaledVector(d, -r * 0.25); for (let i = 0; i < n; i++) tri(T[i], T[(i + 1) % n], c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i));
  // Make sure faces point outward whatever the handedness of the frame.
  const N = g.attributes.normal, c0 = new V3(...base).addScaledVector(d, len * 0.3), e = new V3(pos[0], pos[1], pos[2]).sub(c0); e.addScaledVector(d, -e.dot(d)); if (e.x * N.getX(0) + e.y * N.getY(0) + e.z * N.getZ(0) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; }
  return g;
}
/** Claw or fang: curved cone with few sides. */
export const claw = (pts, r, o = {}) => horn(pts, [r, r * 0.8, r * 0.45, 0.001], { sides: 5, segs: 5, ...o });

// ---------------------------------------------------------------- keyed poses
/** names -> { n, id: {name: index} } */
export const channels = (names) => ({ n: names.length, id: Object.fromEntries(names.map((k, i) => [k, i])) });
/** { action: { channel: [t0,v0, t1,v1, ...] } } -> compiled monotone splines (no overshoot, smooth through keys). */
export function compile(ch, defs) {
  const out = {};
  for (const [act, tr] of Object.entries(defs)) out[act] = Object.entries(tr).map(([name, k]) => {
    if (ch.id[name] === undefined) throw new Error(`pose channel "${name}"`); const n = k.length / 2, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let m = 0; if (i > 0 && i < n - 1) { const d0 = (k[i * 2 + 1] - k[i * 2 - 1]) / (k[i * 2] - k[i * 2 - 2]), d1 = (k[i * 2 + 3] - k[i * 2 + 1]) / (k[i * 2 + 2] - k[i * 2]); if (d0 * d1 > 0) m = (2 * d0 * d1) / (d0 + d1); } a[i * 3] = k[i * 2]; a[i * 3 + 1] = k[i * 2 + 1]; a[i * 3 + 2] = m; }
    return { i: ch.id[name], a, n };
  });
  return out;
}
function curve(a, n, t) {
  if (t <= a[0]) return a[1]; for (let i = 1; i < n; i++) { const o = i * 3; if (t <= a[o]) { const h = a[o] - a[o - 3], u = (t - a[o - 3]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[o - 2] + (u3 - 2 * u2 + u) * h * a[o - 1] + (-2 * u3 + 3 * u2) * a[o + 1] + (u3 - u2) * h * a[o + 2]; } }
  return a[n * 3 - 2];
}
/** Plays compiled actions with a crossfade whenever the action changes. mix.v[channel] is the result. */
export class Mixer {
  constructor(ch, acts, fade = 9) { this.ch = ch; this.acts = acts; this.v = new Float32Array(ch.n); this.from = new Float32Array(ch.n); this.w = 1; this.cur = null; this.rate = fade; this.lastT = 0; }
  update(dt, action, t) {
    const a = action && this.acts[action] ? action : null;
    if (a !== this.cur || (a && t < this.lastT - 0.3)) { this.from.set(this.v); this.w = 0; this.cur = a; } this.lastT = t;
    this.w = Math.min(1, this.w + dt * this.rate); const w = this.w * this.w * (3 - 2 * this.w), v = this.v, f = this.from, k = 1 - w;
    for (let i = 0; i < v.length; i++) v[i] = f[i] * k; if (!a) return v;
    const tr = this.acts[a]; for (let i = 0; i < tr.length; i++) v[tr[i].i] += w * curve(tr[i].a, tr[i].n, t); return v;
  }
}

// ---------------------------------------------------------------- legs
const H = new V3(), T = new V3(), A = new V3(), K = new V3(), D = new V3(), F = new V3(), U = new V3(), P = new V3(), X = new V3(), Yv = new V3(), Z = new V3(), M = new THREE.Matrix4(), q0 = new Q4(), q1 = new Q4(), q2 = new Q4(), qp = new Q4(), eu = new THREE.Euler(), AX = new V3(1, 0, 0);
/** q -> target, turning at most lim radians. */
function ease(q, to, lim) { const a = 2 * Math.acos(Math.min(1, Math.abs(q.dot(to)))); if (a > lim && lim < 3) q.slerp(to, lim / a); else q.copy(to); }
/** Quaternion whose Y axis runs along dir and whose X axis stays close to side. */
function frame(dir, side, out) { Yv.copy(dir).normalize(); X.copy(side).addScaledVector(Yv, -side.dot(Yv)).normalize(); Z.crossVectors(X, Yv); M.makeBasis(X, Yv, Z); return out.setFromRotationMatrix(M); }

/**
 * Three-segment digitigrade legs with planted feet. Feet are tracked in body space and slide back at exactly ground speed while planted,
 * so they never skate, at any speed, strafe or turn rate. A phase clock lifts and replants them.
 * cfg: { hips: name, legs: [{ thigh, shin, meta, toes, side }], freq(v), sweep(v), lift(v), home: [x, z] }
 */
export class Biped {
  constructor(built, bones, cfg) {
    const pos = Object.fromEntries(built.boneDefs.map((b) => [b.name, b.pos])); this.cfg = cfg; this.phase = 0; this.move = 0; this.dirX = 0; this.dirZ = 1; this.bob = 0; this.sway = 0; this.air = 0; this.v = 0;
    this.hips = bones[cfg.hips]; const hp = pos[cfg.hips];
    this.legs = cfg.legs.map((l, i) => {
      const p = [l.thigh, l.shin, l.meta, l.toes].map((n) => new V3(...pos[n])); const side = new V3(1, 0, 0), dirs = [0, 1, 2].map((k) => p[k + 1].clone().sub(p[k]));
      return { b: [bones[l.thigh], bones[l.shin], bones[l.meta], bones[l.toes]], off: p[0].clone().sub(new V3(...hp)), len: dirs.map((d) => d.length()), rest: dirs.map((d) => frame(d, side, new Q4()).clone().invert()), local: p[3].clone().sub(new V3(...hp)), toeY: p[3].y,
        side: l.side, ph: i * 0.5, x: p[3].x, z: p[3].z, hx: p[3].x, hz: p[3].z, y: 0, lx: p[3].x, lz: p[3].z, planted: true, meta: 0.6, toe: 0, yaw: 0, ez: 0, ey: 0, ex: 0, ax: 0, ay: 0, az: 0, atoe: 0, ameta: 0.9 };
    });
    this.metaRest = Math.atan2(-(pos[cfg.legs[0].meta][2] - pos[cfg.legs[0].toes][2]), pos[cfg.legs[0].meta][1] - pos[cfg.legs[0].toes][1]);
  }
  /** Advances the gait. air 0..1 hands the feet over to body-relative targets (leg.ax/ay/az offsets). */
  step(dt, speed, strafe, turn, air) {
    const c = this.cfg, v = Math.hypot(speed, strafe), was = this.air; this.air = air; this.v = v; this.dt = dt; let off = 0;
    for (const l of this.legs) off = Math.max(off, l.planted ? Math.hypot(l.x - l.hx, l.z - l.hz) : 1);
    if (v > 0.05) { const k = 1 - Math.exp(-12 * dt); this.dirX += (strafe / v - this.dirX) * k; this.dirZ += (speed / v - this.dirZ) * k; }
    const active = v > 0.12 || off > (Math.abs(turn) > 0.1 ? 0.16 : 0.09); this.move = damp(this.move, clamp(v / 1.5), 10, dt);
    const f = v > 0.12 ? c.freq(v) : 1.6, S = v > 0.12 ? c.sweep(v) : 0, duty = v > 0.12 ? clamp((S * f) / v, 0.2, 0.64) : 0.6; this.duty = duty; if (active) this.phase = (this.phase + f * dt) % 1;
    const ct = Math.cos(-turn * dt), st = Math.sin(-turn * dt);
    for (const l of this.legs) {
      if (air > 0.6) { l.x = l.lx = l.hx; l.z = l.lz = l.hz; l.y = 0; l.planted = true; l.meta = this.metaRest; l.toe = 0; continue; }
      const p = (this.phase + l.ph) % 1; const tx = l.hx + this.dirX * S * 0.5, tz = l.hz + this.dirZ * S * 0.5 + (c.bias ? c.bias(v) : 0);
      if (p < duty || !active) {
        if (!l.planted) { l.planted = true; l.y = 0; }
        const mx = l.x - strafe * dt, mz = l.z - speed * dt; l.x = mx * ct + mz * st; l.z = -mx * st + mz * ct; const u = active ? p / duty : 0.4; const run = clamp(v / 6); l.meta = damp(l.meta, this.metaRest + run * (0.3 - u * 0.75), 30, dt); l.toe = damp(l.toe, run * Math.max(0, u - 0.72) * 2.2, 30, dt); l.y = 0;
      } else {
        if (l.planted) { l.planted = false; l.lx = l.x; l.lz = l.z; } const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u), h = Math.sin(Math.PI * Math.pow(u, 0.8));
        const mx = l.lx - strafe * dt, mz = l.lz - speed * dt; l.lx = mx * ct + mz * st; l.lz = -mx * st + mz * ct; l.x = l.lx + (tx - l.lx) * e; l.z = l.lz + (tz - l.lz) * e; l.y = h * c.lift(v);
        const run = clamp(0.35 + v / 8); l.meta = damp(l.meta, this.metaRest + run * (1.15 * Math.sin(Math.PI * Math.min(1, u * 1.25)) + 0.2 * u), 28, dt); l.toe = damp(l.toe, run * (1.5 * Math.sin(Math.PI * clamp(u * 1.15)) - 0.45 * u * u), 28, dt);
      }
    }
    // Body follows the feet: low at mid-stance, airborne between steps.
    const g = this.move, a = c.bob ? c.bob(v) : 0.03; this.bob = -Math.cos((this.phase * 2 - duty) * TAU) * a * g; this.sway = Math.sin((this.phase - duty * 0.5 + 0.25) * TAU) * g; if (was > 0.6 && air <= 0.6) this.phase = 0;
  }
  /** Places all leg bones. Call after the hips bone has its final local transform (hips must be a root bone). */
  solve() {
    const hp = this.hips.position, hq = this.hips.quaternion, air = this.air; qp.copy(hq).invert(); F.set(0, 0, 1).applyQuaternion(hq); U.set(0, 1, 0).applyQuaternion(hq).lerp(Yv.set(0, 1, 0), 1 - air).normalize();
    P.copy(F); P.y *= air; P.normalize(); // knee direction
    const lim = this.dt ? (55 + this.v * 5) * this.dt : 9; // joint speed limit (rad this frame): hides the rare snap when a kill or hit catches a leg mid-swing
    for (const l of this.legs) {
      H.copy(l.off).applyQuaternion(hq).add(hp); T.set(l.x + l.ex, l.toeY + l.y + l.ey, l.z + l.ez);
      if (air > 0) { A.set(l.local.x + l.ax, l.local.y + l.ay, l.local.z + l.az).applyQuaternion(hq).add(hp); T.lerp(A, air); }
      const mp = l.meta + (l.ameta - l.meta) * air, L1 = l.len[0], L2 = l.len[1], L3 = l.len[2], max = (L1 + L2) * 0.985, min = Math.abs(L1 - L2) + 0.06;
      const grd = 1 - air, capT = H.y - 0.44 * (L1 + L2) + air * 9; if (T.y > capT) T.y = Math.max(l.toeY, capT); // crouched: swing low instead of folding through the hip
      A.copy(U).multiplyScalar(Math.cos(mp)).addScaledVector(P, -Math.sin(mp)).multiplyScalar(L3).add(T);
      const capA = H.y - 0.4 * (L1 + L2) + air * 9; if (grd > 0 && A.y > capA) { const dy = clamp(capA - T.y, -0.3 * L3, L3), hz = Math.sqrt(L3 * L3 - dy * dy); A.copy(T).addScaledVector(P, -hz); A.y = T.y + dy; }
      for (let i = 0; i < 3; i++) { D.subVectors(A, H); const d = D.length(); if (d > max) A.copy(H).addScaledVector(D, max / d); else if (d < min) A.copy(H).addScaledVector(D, min / d); else break; D.subVectors(A, T); A.copy(T).addScaledVector(D, L3 / D.length()); }
      D.subVectors(A, H); const d = clamp(D.length(), min, max); D.normalize(); const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      K.copy(P).addScaledVector(U, 0.55).addScaledVector(AX, l.side * 0.22); K.addScaledVector(D, -K.dot(D)).normalize(); K.multiplyScalar(h).addScaledVector(D, a).add(H);
      const side = F; side.crossVectors(U, P).normalize(); // body-left axis
      D.subVectors(K, H); frame(D, side, q0).multiply(l.rest[0]); ease(l.b[0].quaternion, q2.copy(qp).multiply(q0), lim); q1.copy(q0).invert();
      D.subVectors(A, K); frame(D, side, q0).multiply(l.rest[1]); ease(l.b[1].quaternion, q2.copy(q1).multiply(q0), lim); q1.copy(q0).invert();
      D.subVectors(T, A); frame(D, side, q0).multiply(l.rest[2]); ease(l.b[2].quaternion, q2.copy(q1).multiply(q0), lim); q1.copy(q0).invert();
      q2.setFromEuler(eu.set(l.toe + (l.atoe - l.toe) * air, l.yaw, 0)); q0.identity().slerp(hq, air).multiply(q2); l.b[3].quaternion.copy(q1).multiply(q0);
    }
  }
}

// ---------------------------------------------------------------- rigs
/** glowMat whose geometry swells with distance, so eyes stay visible as burning points across the arena. */
export function eyeMat(color, intensity) {
  const m = glowMat(color, intensity); m.customProgramCacheKey = () => 'small-eyes';
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normal * clamp(length((modelViewMatrix * vec4(0., 1., 0., 1.)).xyz) * .0013 - .004, 0., .03);'); }; return m;
}
/** Builds sockets, hit spheres, cloned materials and dispose() around an instantiated Sculpt. */
export function assembleRig({ built, mats, eye, scale = 1, tint = null, skins = {}, hits, sockets, marks, radius, height, gibs }) {
  const m = {}, list = []; for (const k in mats) { m[k] = clonePainted(mats[k]); if (tint?.[k]) m[k].color.set(tint[k]); list.push(m[k]); }
  const eyes = eyeMat(eye[0], eye[1]); m.glow = eyes; const r = built.instantiate(m); r.mesh.scale.setScalar(scale);
  const pos = Object.fromEntries(built.boneDefs.map((b) => [b.name, b.pos])), sk = {};
  for (const k in sockets) { const [bone, p, rot] = sockets[k], o = new THREE.Object3D(); o.position.set(p[0] - pos[bone][0], p[1] - pos[bone][1], p[2] - pos[bone][2]); if (rot) o.rotation.set(...rot); r.bones[bone].add(o); sk[k] = o; }
  for (const k in skins) { const s = new THREE.SkinnedMesh(skins[k], m[k]); r.mesh.updateMatrixWorld(true); s.bind(r.mesh.skeleton, r.mesh.bindMatrix); s.boundingSphere = r.mesh.boundingSphere.clone(); s.castShadow = true; r.mesh.add(s); }
  return { root: r.root, mesh: r.mesh, bones: r.bones, mats: list, m, radius: radius * scale, height: height * scale, scale, eyes, sockets: sk, marks, gibs,
    hits: hits.map(([bone, p, rad, part]) => ({ bone: r.bones[bone], offset: new V3(p[0] - pos[bone][0], p[1] - pos[bone][1], p[2] - pos[bone][2]), r: rad * scale, part })),
    dispose() { for (const x of list) x.dispose(); eyes.dispose(); r.mesh.skeleton.dispose(); r.root.removeFromParent(); } };
}
/** Skinned sheet between bones. rows: [[{ p, w: [[boneIndex, weight], ...], m: [x, y] }, ...], ...]. m lands in attribute aMem for the shader. */
export function sheet(rows, boneDefs) {
  const ix = Object.fromEntries(boneDefs.map((b, i) => [b.name, i])), nc = rows[0].length, n = rows.length * nc, pos = new Float32Array(n * 3), mem = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), idx = []; let o = 0;
  for (const row of rows) for (const v of row) { pos.set(v.p, o * 3); mem.set(v.m, o * 2); let t = 0; v.w.slice(0, 4).forEach(([b, w], k) => { si[o * 4 + k] = ix[b]; sw[o * 4 + k] = w; t += w; }); for (let k = 0; k < 4; k++) sw[o * 4 + k] /= t; o++; }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = i * nc + j, b = a + 1, c = a + nc, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aMem', new THREE.BufferAttribute(mem, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
/** Torn chunk of meat with a bone stub, for gibs. */
export function meatChunk(size, seed, { bone = true, hide = 0x2a0f10 } = {}) {
  const R = rng(seed), s = new Sculpt({ cell: size * 0.24 }); s.ellipsoid('root', [0, 0, 0], [size * R.range(0.7, 1), size * R.range(0.5, 0.7), size * R.range(0.6, 0.9)], { k: size * 0.4 });
  for (let i = 0; i < 4; i++) s.ball('root', [R.range(-1, 1) * size * 0.6, R.range(-1, 1) * size * 0.4, R.range(-1, 1) * size * 0.6], size * R.range(0.3, 0.5), { k: size * 0.3 });
  s.displace((x, y, z) => fbm3(x * 5 / size, y * 5 / size, z * 5 / size, 2) * size * 0.18, size * 0.18);
  if (bone) s.attach('skin', 'root', horn([[-size * 1.35, size * 0.1, 0], [0, 0, 0.0], [size * 1.25, -size * 0.12, size * 0.1]], [size * 0.2, size * 0.13, size * 0.19], { sides: 6, segs: 5 }), { color: 0xd8bd8e });
  return s.build({ skinned: false, paint: (i, c) => { const n = fbm3(i.x * 4 / size + seed, i.y * 4 / size, i.z * 4 / size, 2); return c.set(n > 0.1 ? 0xa0160e : n > -0.12 ? 0x5e0c0a : hide); } }).geometry;
}
/** Lifts a hanging tail so it drags along the floor instead of sinking into it. pitch0 = pitch of its parent, y0 = height of its root, k = strength. */
export function tailFloor(links, lens, rests, y0, pitch0, floor, k) {
  let a = pitch0, y = y0; if (k <= 0) return;
  for (let i = 0; i < links.length; i++) { const r = links[i].rotation; a += r.x; const need = Math.asin(clamp((floor - y) / lens[i], -1, 0.6)) - rests[i]; if (a < need) { const d = (need - a) * k; links[i].rotation.x += d; a += d; } y += lens[i] * Math.sin(a + rests[i]); }
}
/** Lengths and rest pitches of a tail chain (bone names in order, plus a tip point) for tailFloor. */
export function tailInfo(defs, names, tip) { const P = names.map((n) => defs.find((d) => d.name === n).pos); P.push(tip); const lens = [], rests = []; for (let i = 0; i < names.length; i++) { const dy = P[i + 1][1] - P[i][1], dz = P[i][2] - P[i + 1][2]; lens.push(Math.hypot(dy, dz)); rests.push(Math.atan2(dy, dz)); } return { lens, rests }; }
let gm = null;
/** Shared, uncloned materials for gibs. */
export const gibMats = () => (gm ??= { meat: painted({ tex: 'flesh', space: 'object', scale: 1.6, rough: 0.45, rim: 0.8 }), bone: painted({ tex: 'bone', space: 'object', scale: 1.6, rough: 0.7, rim: 0.7 }) });
export const centred = (g) => { g = g.clone(); g.computeBoundingSphere(); const c = g.boundingSphere.center; g.translate(-c.x, -c.y, -c.z); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
export const PARRY = new THREE.Color(PAL.parry);
