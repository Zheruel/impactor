// Damped springs for position and rotation. Every viewmodel motion goes through these, so actions layer and interrupt without pops.
import * as THREE from 'three';
const STEP = 1 / 240, dq = new THREE.Quaternion(), ax = new THREE.Vector3();
/** Chases a target pose. w = stiffness (rad/s), z = damping ratio (< 1 overshoots). First peak lands at about pi / (w * sqrt(1 - z*z)) seconds. */
export class PoseSpring {
  constructor() { this.p = new THREE.Vector3(); this.v = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.o = new THREE.Vector3(); }
  set(p, q) { this.p.copy(p); this.q.copy(q); this.v.set(0, 0, 0); this.o.set(0, 0, 0); return this; }
  step(dt, tp, tq, w, z) {
    const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n, k = w * w, c = 2 * z * w, f = 1 / (1 + c * h);
    for (let i = 0; i < n; i++) {
      const { p, v, q, o } = this; v.x = (v.x + (tp.x - p.x) * k * h) * f; v.y = (v.y + (tp.y - p.y) * k * h) * f; v.z = (v.z + (tp.z - p.z) * k * h) * f; p.addScaledVector(v, h);
      dq.copy(q).conjugate().premultiply(tq); if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; } const s = Math.hypot(dq.x, dq.y, dq.z), a = s > 1e-6 ? (2 * Math.atan2(s, dq.w)) / s : 2;
      o.x = (o.x + dq.x * a * k * h) * f; o.y = (o.y + dq.y * a * k * h) * f; o.z = (o.z + dq.z * a * k * h) * f; const l = o.length() * h; if (l > 1e-7) { ax.copy(o).normalize(); q.premultiply(dq.setFromAxisAngle(ax, l)).normalize(); }
    }
  }
}
/** Additive kick: a vector spring that rests at zero (or a small target). Push it with kick(x,y,z) in units per second. */
export class Kick {
  constructor(w, z) { this.w = w; this.z = z; this.x = new THREE.Vector3(); this.v = new THREE.Vector3(); }
  kick(x, y, z) { this.v.x += x; this.v.y += y; this.v.z += z; }
  step(dt, tx = 0, ty = 0, tz = 0) { const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n, k = this.w * this.w, f = 1 / (1 + 2 * this.z * this.w * h), { x, v } = this; for (let i = 0; i < n; i++) { v.x = (v.x + (tx - x.x) * k * h) * f; v.y = (v.y + (ty - x.y) * k * h) * f; v.z = (v.z + (tz - x.z) * k * h) * f; x.addScaledVector(v, h); } }
}
/** Scalar spring. */
export class Spring1 {
  constructor(w, z, x = 0) { this.w = w; this.z = z; this.x = x; this.v = 0; this.t = x; }
  step(dt) { const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n, f = 1 / (1 + 2 * this.z * this.w * h); for (let i = 0; i < n; i++) { this.v = (this.v + (this.t - this.x) * this.w * this.w * h) * f; this.x += this.v * h; } return this.x; }
}
