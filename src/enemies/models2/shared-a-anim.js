// Animation core of the thrall, gorehound and hexfrill: keyed pose channels, planted feet, hit springs, ground contact for falling bodies.
import * as THREE from 'three';
import { TAU, clamp, damp, lerp } from '../../core/util.js';
import { meshPos } from './shared-a.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V3(0, 1, 0);

// ---------------------------------------------------------------- keyed poses
export const channels = (s) => { const n = s.trim().split(/\s+/); return { n: n.length, id: Object.fromEntries(n.map((k, i) => [k, i])) }; };
/** { action: { channel: [t0, v0, t1, v1, ...] } } -> smooth monotone curves (never overshoot a key). A plain number is a constant. */
export function compile(ch, defs) {
  const out = {};
  for (const [act, tr] of Object.entries(defs)) out[act] = Object.entries(tr).map(([name, k]) => {
    if (ch.id[name] === undefined) throw new Error(`pose channel "${name}" in ${act}`); if (typeof k === 'number') k = [0, k]; const n = k.length / 2, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { let m = 0; if (i > 0 && i < n - 1) { const d0 = (k[i * 2 + 1] - k[i * 2 - 1]) / (k[i * 2] - k[i * 2 - 2]), d1 = (k[i * 2 + 3] - k[i * 2 + 1]) / (k[i * 2 + 2] - k[i * 2]); if (d0 * d1 > 0) m = (2 * d0 * d1) / (d0 + d1); } a[i * 3] = k[i * 2]; a[i * 3 + 1] = k[i * 2 + 1]; a[i * 3 + 2] = m; }
    return { i: ch.id[name], a, n };
  });
  return out;
}
function curve(a, n, t) {
  if (t <= a[0]) return a[1]; for (let i = 1; i < n; i++) { const o = i * 3; if (t <= a[o]) { const h = a[o] - a[o - 3], u = (t - a[o - 3]) / h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[o - 2] + (u3 - 2 * u2 + u) * h * a[o - 1] + (-2 * u3 + 3 * u2) * a[o + 1] + (u3 - u2) * h * a[o + 2]; } } return a[n * 3 - 2];
}
/** Swaps left and right channels (names ending in L / R) and flips the side-to-side ones. */
export function mirrorAct(tr, flip) { const out = {}; for (const [k, v] of Object.entries(tr)) { const n = k.endsWith('L') ? `${k.slice(0, -1)}R` : k.endsWith('R') ? `${k.slice(0, -1)}L` : k; out[n] = flip.includes(k.replace(/[LR]$/, '')) ? (typeof v === 'number' ? -v : v.map((x, i) => (i % 2 ? -x : x))) : v; } return out; }
/** Plays compiled actions, crossfading whenever the action changes. v[channel] is the result. */
export class Mixer {
  constructor(ch, acts, rate = 9) { this.acts = acts; this.v = new Float32Array(ch.n); this.from = new Float32Array(ch.n); this.w = 1; this.cur = null; this.rate = rate; this.last = 0; }
  update(dt, action, t) {
    const a = action && this.acts[action] ? action : null; if (a !== this.cur || (a && t < this.last - 0.3)) { this.from.set(this.v); this.w = 0; this.cur = a; } this.last = t; this.w = Math.min(1, this.w + dt * this.rate); const w = this.w * this.w * (3 - 2 * this.w), v = this.v; for (let i = 0; i < v.length; i++) v[i] = this.from[i] * (1 - w);
    if (a) for (const c of this.acts[a]) v[c.i] += w * curve(c.a, c.n, t); return v;
  }
}
/** Damped spring toward a moving target. */
export class Spring { constructor(k = 90, c = 9) { this.k = k; this.c = c; this.x = 0; this.v = 0; } step(to, dt) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { this.v += ((to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

// ---------------------------------------------------------------- legs
const H = new V3(), T = new V3(), A = new V3(), K = new V3(), D = new V3(), F = new V3(), U = new V3(), P = new V3(), X = new V3(), Y = new V3(), Z = new V3(), S = new V3(), M = new THREE.Matrix4(), q0 = new Q4(), q1 = new Q4(), q2 = new Q4(), qi = new Q4(), eu = new THREE.Euler();
/** Rotation whose Y axis runs along dir and whose X axis stays close to side. */
function frame(dir, side, out) { Y.copy(dir).normalize(); X.copy(side).addScaledVector(Y, -side.dot(Y)).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z); return out.setFromRotationMatrix(M); }
const SIDE = new V3(1, 0, 0);
/**
 * Two legs of three segments (thigh, shin, metatarsus) plus toes, for flat human feet as well as standing on the toes.
 * The ball of each foot lives in body space and slides back at exactly ground speed while it is planted, so feet never skate at any speed, strafe or turn rate.
 * cfg: { legs: [{ thigh, shin, meta, toes, side }], freq(v), duty(v), reach, lift(v), bob(v), bias, push, tuck, splay, knee }
 */
export class Legs {
  constructor(defs, bones, cfg) {
    const pos = Object.fromEntries(defs.map((b) => [b.name, new V3(...b.pos)])); this.cfg = cfg; this.phase = 0; this.move = 0; this.dx = 0; this.dz = 1; this.bob = 0; this.sway = 0; this.v = 0; this.hips = bones.hips; this.duty = 0.6;
    this.legs = cfg.legs.map((l, i) => { const p = [l.thigh, l.shin, l.meta, l.toes].map((n) => pos[n]), d = [0, 1, 2].map((k) => p[k + 1].clone().sub(p[k])); return { b: [l.thigh, l.shin, l.meta, l.toes].map((n) => bones[n]), off: p[0].clone().sub(pos.hips), len: d.map((q) => q.length()), rest: d.map((q) => frame(q, SIDE, new Q4()).clone().invert()), side: l.side, ph: i * 0.5, x: p[3].x, z: p[3].z, hx: p[3].x, hz: p[3].z, ty: p[3].y, y: 0, lx: p[3].x, lz: p[3].z, planted: true, mr: Math.atan2(p[3].z - p[2].z, p[2].y - p[3].y), meta: 0, toe: 0, yaw: 0, gone: false, ex: 0, ey: 0, ez: 0, em: 0, sw: 0, squatK: 1, ab: 0, kn: 0, ft: 0, fk: 0 }; });
    for (const l of this.legs) l.meta = l.mr;
  }
  step(dt, speed, strafe, turn) {
    const c = this.cfg, v = Math.hypot(speed, strafe), one = this.legs[0].gone !== this.legs[1].gone; this.v = v; let off = 0; for (const l of this.legs) if (!l.gone) off = Math.max(off, l.planted ? Math.hypot(l.x - l.hx, l.z - l.hz) + Math.abs(l.yaw) * 0.2 : 1);
    if (v > 0.05) { const k = 1 - Math.exp(-12 * dt); this.dx += (strafe / v - this.dx) * k; this.dz += (speed / v - this.dz) * k; } const active = v > 0.12 || off > (Math.abs(turn) > 0.1 ? 0.15 : 0.08) * (c.size ?? 1); this.move = damp(this.move, clamp(v / 1.2), 9, dt);
    let duty = v > 0.12 ? c.duty(v) : 0.62, f = v > 0.12 ? Math.max(c.freq(v), (v * duty) / c.reach) : 1.5; if (one) { duty = 0.45; f = Math.max(1.7, (v * duty) / c.reach); } const L = v > 0.12 ? (v * duty) / f : 0; this.duty = duty; this.f = f; if (active) this.phase = (this.phase + f * dt) % 1;
    const run = clamp(v / (c.runAt ?? 6)), ct = Math.cos(-turn * dt), st = Math.sin(-turn * dt), push = c.push ?? 0.8;
    for (const l of this.legs) {
      const p = one ? this.phase : (this.phase + l.ph) % 1, tx = l.hx + this.dx * L * 0.5, tz = l.hz + this.dz * L * 0.5 + (c.bias ?? 0) * run;
      if (p < duty || !active) { if (!l.planted) { l.planted = true; l.y = 0; } const mx = l.x - strafe * dt, mz = l.z - speed * dt; l.x = mx * ct + mz * st; l.z = -mx * st + mz * ct; l.yaw = clamp(l.yaw - turn * dt, -0.7, 0.7); const u = active ? p / duty : 0.3, w = this.move * (this.dz > -0.2 ? 1 : 0.4); l.meta = damp(l.meta, l.mr + w * ((c.strike ?? 0.1) * (1 - u * 2.5 > 0 ? 1 - u * 2.5 : 0) - push * (0.55 + 0.45 * run) * Math.max(0, u - 0.45) ** 1.3 * 2.2), 34, dt); l.toe = damp(l.toe, 0, 34, dt); l.sw = 0; }
      else { if (l.planted) { l.planted = false; l.lx = l.x; l.lz = l.z; l.y0 = l.yaw; } const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u); l.sw = u; const mx = l.lx - strafe * dt, mz = l.lz - speed * dt; l.lx = mx * ct + mz * st; l.lz = -mx * st + mz * ct; l.x = lerp(l.lx, tx, e); l.z = lerp(l.lz, tz, e); l.yaw = damp(l.yaw, 0, 14, dt); l.y = Math.sin(Math.PI * u ** 0.75) * c.lift(v); const k = 0.4 + 0.6 * run, h = Math.sin(Math.PI * Math.min(1, u * 1.15)); l.meta = damp(l.meta, l.mr + k * ((c.tuck ?? 0.9) * h + 0.15 * u), 26, dt); l.toe = damp(l.toe, k * ((c.droop ?? 1.1) * Math.sin(Math.PI * clamp(u * 1.3)) - 0.5 * u * u), 26, dt); }
    }
    const b = c.bob(v) * this.move; this.bob = one ? Math.max(0, Math.sin(((this.phase - duty) / (1 - duty)) * Math.PI)) * 0.09 * (c.size ?? 1) * (this.phase > duty ? 1 : 0) * this.move : -Math.cos((this.phase * 2 - duty) * TAU) * b; this.sway = one ? 0 : Math.sin((this.phase - duty * 0.5 + 0.25) * TAU) * this.move;
  }
  /** Rotates the leg bones. Call once hips has its final transform. Per-leg fk 0..1 blends to the angles sw_ ab kn ft (lying bodies, kicks). */
  solve(kneeUp = 0.4) {
    const hp = this.hips.position, hq = this.hips.quaternion; qi.copy(hq).invert(); F.set(0, 0, 1).applyQuaternion(hq); F.y = 0; if (F.lengthSq() < 0.02) F.set(0, 0, 1); F.normalize(); S.crossVectors(UP, F);
    for (const l of this.legs) {
      const w = 1 - l.fk; if (w > 0.002) {
        H.copy(l.off).applyQuaternion(hq).add(hp); T.set(l.x + l.ex, l.ty + l.y + l.ey, l.z + l.ez); const [L1, L2, L3] = l.len, drop = clamp(1 - (H.y - T.y) / (l.stand ??= l.off.y + (this.hips.userData.rest?.y ?? 1) - l.ty)), mp = Math.min(l.meta + l.em + (this.cfg.squat ?? 0) * Math.max(0, drop - 0.12) * l.squatK, 1.5), max = (L1 + L2) * 0.988, min = Math.abs(L1 - L2) + 0.04; P.copy(F).applyAxisAngle(UP, l.yaw + l.side * (this.cfg.splay ?? 0.12)); A.copy(UP).multiplyScalar(Math.cos(mp)).addScaledVector(P, -Math.sin(mp)).multiplyScalar(L3).add(T);
        // Out of reach: the heel comes up first, then the whole foot is dragged.
        for (let i = 0; i < 3; i++) { D.subVectors(A, H); const d = D.length(); if (d > max) A.copy(H).addScaledVector(D, max / d); else if (d < min) A.copy(H).addScaledVector(D, min / (d || 1)); else break; D.subVectors(A, T); A.copy(T).addScaledVector(D, L3 / (D.length() || 1)); }
        D.subVectors(A, H); const d = clamp(D.length(), min, max); D.normalize(); const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)); K.copy(P).addScaledVector(UP, kneeUp).addScaledVector(S, l.side * (this.cfg.knee ?? 0.15)); K.addScaledVector(D, -K.dot(D)).normalize().multiplyScalar(h).addScaledVector(D, a).add(H);
        const side = S2.crossVectors(UP, P).normalize(); D.subVectors(K, H); frame(D, side, q0).multiply(l.rest[0]); l.b[0].quaternion.copy(qi).multiply(q0); q1.copy(q0).invert(); D.subVectors(A, K); frame(D, side, q0).multiply(l.rest[1]); l.b[1].quaternion.copy(q1).multiply(q0); q1.copy(q0).invert(); D.subVectors(T, A); frame(D, side, q0).multiply(l.rest[2]); l.b[2].quaternion.copy(q1).multiply(q0); q1.copy(q0).invert();
        q2.setFromAxisAngle(UP, Math.atan2(F.x, F.z) + l.yaw + l.side * (this.cfg.splay ?? 0.12) * 0.6); q0.setFromAxisAngle(SIDE, l.toe + Math.max(0, l.em) * 0.3); l.b[3].quaternion.copy(q1).multiply(q2).multiply(q0);
      }
      if (l.fk > 0.002) { const k = l.fk, s = l.side; q0.setFromEuler(eu.set(-l.fs, 0, s * l.ab, 'XZY')); l.b[0].quaternion.slerp(q0, k); q0.setFromAxisAngle(SIDE, l.kn); l.b[1].quaternion.slerp(q0, k); q0.setFromAxisAngle(SIDE, l.ft); l.b[2].quaternion.slerp(q0, k); q0.setFromAxisAngle(SIDE, l.toe * 0.4 + 0.2); l.b[3].quaternion.slerp(q0, k); }
    }
  }
}
const S2 = new V3();

// ---------------------------------------------------------------- two-bone reach (arms that push off the ground, grab, crawl)
const rA = new V3(), rB = new V3(), rC = new V3(), rD = new V3(), rP = new V3(), qa = new Q4(), qb = new Q4(), qc = new Q4();
/** Bends bones a -> b so that the start of c lands on target (mesh space), elbow toward pole. w blends over the current pose. */
export function reach(a, b, c, target, pole, w) {
  if (w <= 0.002) return; meshPos(a, rA.set(0, 0, 0), rB); const O = rO.copy(rB); const l1 = b.position.length(), l2 = c.position.length(); rD.subVectors(target, O); const d = clamp(rD.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995); rD.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); rP.copy(pole).addScaledVector(rD, -pole.dot(rD)).normalize(); rC.copy(O).addScaledVector(rD, x).addScaledVector(rP, h);
  parentQ(a, qa); qb.copy(qa).invert(); rA.subVectors(rC, O).applyQuaternion(qb).normalize(); rB.copy(b.position).normalize(); qc.setFromUnitVectors(rB, rA); a.quaternion.slerp(qc, w);
  qa.multiply(a.quaternion); meshPos(b, rB.set(0, 0, 0), rC); qb.copy(qa).invert(); rA.copy(O).addScaledVector(rD, d).sub(rC).applyQuaternion(qb).normalize(); rB.copy(c.position).normalize(); qc.setFromUnitVectors(rB, rA); b.quaternion.slerp(qc, w);
}
const rO = new V3();
/** Rotation of a bone's parent in mesh space. */
export function parentQ(bone, out) { out.identity(); for (let b = bone.parent; b?.isBone; b = b.parent) out.premultiply(b.quaternion); return out; }

// ---------------------------------------------------------------- hits
const kA = new V3(), kB = new V3(), kq = new Q4();
/** Angular springs added on top of the pose. kick() where the shot landed; apply() after the pose, before the legs. */
export class Flinch {
  constructor(rig, names, { k = 190, c = 12, gain = 14 } = {}) { this.rig = rig; this.k = k; this.c = c; this.gain = gain; this.list = new Map(names.map((n) => [n, { b: rig.bones[n], x: new V3(), v: new V3() }])); this.hip = new V3(); this.hv = new V3(); this.buckle = { L: 0, R: 0 }; this.on = false; rig.kick = (bone, pt, dir, amt) => this.kick(bone, pt, dir, amt); }
  kick(bone, pt, dir, amt = 0.5) {
    let b = bone, g = clamp(amt, 0.05, 1.6) * this.gain; for (let i = 0; i < 5 && b?.isBone; i++, b = b.parent) { const s = this.list.get(b.name); if (!s) continue; b.getWorldPosition(kA); kA.subVectors(pt, kA); if (kA.lengthSq() < 0.004) kA.set(0, 0.1, 0); kB.crossVectors(kA.normalize(), dir); b.parent.getWorldQuaternion(kq).invert(); s.v.addScaledVector(kB.applyQuaternion(kq), g); s.v.clampLength(0, 22); g *= 0.6; }
    this.rig.root.getWorldQuaternion(kq).invert(); this.hv.addScaledVector(kA.copy(dir).applyQuaternion(kq), amt * 1.5); this.hv.clampLength(0, 4); const m = /(thigh|shin|meta|toes)([LR])$/.exec(bone.name); if (m) this.buckle[m[2]] = Math.min(1, this.buckle[m[2]] + amt); this.on = true;
  }
  apply(dt) {
    this.buckle.L = damp(this.buckle.L, 0, 4, dt); this.buckle.R = damp(this.buckle.R, 0, 4, dt); if (!this.on) return; let live = false; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (const s of this.list.values()) { if (s.v.lengthSq() + s.x.lengthSq() < 1e-6) continue; for (let i = 0; i < n; i++) { s.v.addScaledVector(s.x, -this.k * h).multiplyScalar(1 - this.c * h); s.x.addScaledVector(s.v, h); } const a = Math.min(s.x.length(), 0.9); if (a < 0.002 && s.v.lengthSq() < 0.01) { s.x.setScalar(0); s.v.setScalar(0); continue; } live = true; s.b.quaternion.premultiply(kq.setFromAxisAngle(kA.copy(s.x).normalize(), a)); }
    for (let i = 0; i < n; i++) { this.hv.addScaledVector(this.hip, -130 * h).multiplyScalar(1 - 12 * h); this.hip.addScaledVector(this.hv, h); } if (this.hip.lengthSq() + this.hv.lengthSq() > 1e-5) live = true; this.on = live;
  }
}

// ---------------------------------------------------------------- bodies on the ground
const cQ = new Q4(), cN = new Q4(), cI = new Q4(), cP = new V3(), cD = new V3(), cX = new V3(), cR = new Q4();
/** Height the hips must have so that the lowest probe just touches the floor. probes: [[bone, localOffset, radius], ...] */
export function restHeight(hips, probes, gone) { let lo = 1e9; for (const [b, o, r] of probes) { if (gone?.(b)) continue; lo = Math.min(lo, meshPos(b, o, cP).y - r); } return hips.position.y - lo; }
/** Lays a chain on the floor: joints below their radius are lifted, and with sag > 0 joints in the air sink until they touch. links: [[bone, tipOffset, radius, maxSag], ...] from the body outward. */
export function drape(links, k, sag) {
  if (k <= 0.002) return; for (const [b, tip, r, lim] of links) {
    meshPos(b, cX.set(0, 0, 0), cP); parentQ(b, cQ); cN.copy(cQ).multiply(b.quaternion); cD.copy(tip).applyQuaternion(cN); const l = cD.length(), now = Math.asin(clamp(cD.y / l, -1, 1)), want = Math.asin(clamp((r - cP.y) / l, -1, 0.97)); let d = want - now; d = d > 0 ? d * k : Math.max(-(lim ?? 0.9), d) * sag * k; if (Math.abs(d) < 1e-3) continue;
    cX.crossVectors(cD, UP); if (cX.lengthSq() < 1e-6) cX.set(1, 0, 0); cX.normalize(); cN.premultiply(cR.setFromAxisAngle(cX, d)); b.quaternion.copy(cI.copy(cQ).invert()).multiply(cN);
  }
}
/** links for drape: names from the body outward plus the tip of the last bone. */
export const links = (rig, names, tip, radii, lims = []) => names.map((n, i) => [rig.bones[n], (i + 1 < names.length ? rig.model[names[i + 1]].clone() : new V3(...tip)).sub(rig.model[n]), radii[i], lims[i]]);

/** Chooses what plays this frame: the death kind, flailing while thrown, getting up after the landing. */
export function director(st, dt, p, up = 0.8) {
  let a = p.action || null, t = p.t || 0; if (a === 'death') { st.dead ||= ['back', 'spin', 'collapse', 'launch'].includes(p.deathKind) ? p.deathKind : 'collapse'; st.a = st.dead; st.t = t; return st; } st.dead = null;
  if (p.airborne) { st.air = (st.air || 0) + dt; st.down = true; st.a = 'flail'; st.t = st.air % 1; return st; } if (st.air) { st.air = 0; st.up = 0; }
  if (st.down) { st.up = (st.up || 0) + dt / up; if (st.up < 1 && (!a || a === 'stagger')) { st.a = 'getup'; st.t = a ? Math.max(st.up, t) : st.up; return st; } st.down = false; }
  st.a = a; st.t = t; return st;
}
