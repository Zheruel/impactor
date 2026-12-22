// Severed limbs, heads, armour plates: rigid boxes with real tumbling, friction, wall hits, a trail of blood, smears where they slide and a pool where they stop.
import * as THREE from 'three';
import { detachMaterials } from '../enemies/gore.js';
const V = THREE.Vector3, _r = new V(), _v = new V(), _j = new V(), _t = new V(), _n = new V(), _d = new V(), _a = new V(), _q = new THREE.Quaternion(), _iq = new THREE.Quaternion(), CORNER = [];
for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) CORNER.push(new V(x, y, z));
export const MAX = 28, LIFE = 25, SINK = 1.8;
export class Limbs {
  /** hooks: { hit(limb, point, normal, speed), smear(limb, from, to, normal), drip(limb, speed), rest(limb, point, normal) } */
  constructor(scene, phys, hooks) { this.scene = scene; this.phys = phys; this.hooks = hooks; this.L = Array.from({ length: MAX }, () => ({ mesh: null, vel: new V(), ang: new V(), h: new V(), I: new V(), r: 0.2, t: 0, rest: false, still: 0, dry: false, tr: 0, sl: new V(), sliding: false, stump: new V(), end: new V(), gy: 0, n: new V(0, 1, 0), seen: false, y0: 0, hits: 0 })); }
  get count() { let n = 0; for (const l of this.L) if (l.mesh) n++; return n; }
  /** result: what Gore.sever() returned (or { mesh, radius, point, dry }). spin: radians per second, or a vector. */
  add(result, vel, spin = 8) {
    const m = result?.mesh; if (!m) return null; let l = null; for (const q of this.L) { if (!q.mesh) { l = q; break; } if (!l || q.t > l.t) l = q; } if (l.mesh) this.drop(l); if (Array.isArray(m.material)) detachMaterials(m); this.scene.add(m); l.mesh = m; m.visible = true; m.castShadow = true; m.frustumCulled = true;
    const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); g.boundingBox.getSize(l.h).multiply(m.scale).multiplyScalar(0.5 * 0.82); l.h.x = Math.max(l.h.x, 0.02); l.h.y = Math.max(l.h.y, 0.02); l.h.z = Math.max(l.h.z, 0.02); g.boundingBox.getCenter(l.end).multiply(m.scale); l.off = l.end.lengthSq() > 1e-4; l.c = (l.c || new V()).copy(l.end); if (l.off) m.position.add(_v.copy(l.c).applyQuaternion(m.quaternion));
    const { x, y, z } = l.h; l.I.set(3 / (y * y + z * z), 3 / (x * x + z * z), 3 / (x * x + y * y)); l.r = l.h.length(); l.vel.copy(vel); if (spin.isVector3) l.ang.copy(spin); else l.ang.set(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).normalize().multiplyScalar(spin); l.t = 0; l.rest = false; l.still = 0; l.dry = !!result.dry; l.tr = 0; l.sliding = false; l.hits = 0; l.pos = (l.pos || new V()).copy(m.position); if (result.point) l.stump.copy(result.point).sub(m.position).applyQuaternion(_q.copy(m.quaternion).invert()); else l.stump.set(0, 0, 0); if (l.stump.length() > l.r * 1.3) l.stump.setLength(l.r); return l;
  }
  drop(l) { this.scene.remove(l.mesh); l.mesh = null; }
  clear() { for (const l of this.L) if (l.mesh) this.drop(l); }
  /** Angular response: I^-1 v in world space for a body turned by q. */
  _inv(l, q, v) { return v.applyQuaternion(_iq.copy(q).invert()).multiply(l.I).applyQuaternion(q); }
  update(dt, cam) {
    for (const l of this.L) {
      const m = l.mesh; if (!m) continue; l.t += dt; if (l.t > LIFE + SINK || l.pos.y < -60) { this.drop(l); continue; } const p = l.pos, far = p.distanceTo(cam); m.castShadow = far < 16; m.visible = far < 70; if (l.t > LIFE) { const u = (l.t - LIFE) / SINK; m.position.y = l.y0 - u * u * (Math.min(l.h.x, l.h.y, l.h.z) * 2 + 0.1) * 1.4; continue; } if (l.rest) continue;
      const steps = dt > 0.012 ? 2 : 1, h = dt / steps, q = m.quaternion; for (let s = 0; s < steps && !l.rest; s++) {
        l.vel.y -= 17 * h; const sp = l.vel.length(); if (sp > 3) { _d.copy(l.vel).divideScalar(sp); const w = this.phys.raycast(p, _d, sp * h + l.r * 0.55); if (w && w.normal.y < 0.55) { const k = l.vel.dot(w.normal); if (k < 0) { l.vel.addScaledVector(w.normal, -1.28 * k).multiplyScalar(0.62); l.ang.multiplyScalar(0.7).add(_a.crossVectors(w.normal, l.vel).multiplyScalar(0.5 / Math.max(l.r, 0.15))); if (l.hits++ < 5) this.hooks.hit(l, w.point, w.normal, sp); } } }
        p.addScaledVector(l.vel, h); const wl = l.ang.length(); if (wl > 1e-4) q.premultiply(_q.setFromAxisAngle(_a.copy(l.ang).divideScalar(wl), wl * h)).normalize();
        if (l.vel.y < 1) { const g = this.phys.ground(p.x, p.y + l.r + 0.3, p.z, l.r * 2 + 0.5); l.seen = !!g; if (g) { l.gy = g.y; l.n.copy(g.normal); if (l.n.y < 0.3) l.n.set(0, 1, 0); } } else l.seen = false; if (!l.seen) continue;
        let deep = 0, touch = 0, hard = 0; for (const c of CORNER) { _r.copy(c).multiply(l.h).applyQuaternion(q); const d = (p.x + _r.x) * l.n.x + (p.y + _r.y - l.gy) * l.n.y + (p.z + _r.z) * l.n.z - (p.x * l.n.x + p.z * l.n.z); if (d > 0.004) continue; touch++; deep = Math.min(deep, d); _v.crossVectors(l.ang, _r).add(l.vel); const vn = _v.dot(l.n); if (vn >= 0) continue; hard = Math.max(hard, -vn); const e = -vn > 1.6 ? 0.22 : 0;
          _t.crossVectors(_r, l.n); this._inv(l, q, _t); _t.cross(_r); const kn = 1 + _t.dot(l.n), jn = (-(1 + e) * vn) / kn; _j.copy(l.n).multiplyScalar(jn); _v.addScaledVector(l.n, -vn); const vt = _v.length(); if (vt > 1e-3) _j.addScaledVector(_v, -Math.min(0.62 * jn, vt * 0.4) / vt); l.vel.add(_j); _t.crossVectors(_r, _j); l.ang.add(this._inv(l, q, _t)); }
        if (touch) { p.addScaledVector(l.n, -deep * 0.8); l.ang.multiplyScalar(Math.exp(-3.2 * h)); l.vel.multiplyScalar(Math.exp(-1.1 * h)); if (hard > 2.4 && l.hits++ < 6) { _a.set(p.x, l.gy, p.z); this.hooks.hit(l, _a, l.n, hard); }
          const slide = Math.hypot(l.vel.x, l.vel.z); if (slide > 0.7 && !l.dry) { _a.set(p.x, l.gy, p.z); if (!l.sliding) { l.sliding = true; l.sl.copy(_a); } else if (l.sl.distanceTo(_a) > 0.32) { this.hooks.smear(l, l.sl, _a, l.n); l.sl.copy(_a); } } else l.sliding = false;
          if (l.vel.lengthSq() < 0.12 && l.ang.lengthSq() < 0.7) { l.still += h; if (l.still > 0.22) { l.rest = true; l.y0 = 0; _a.set(p.x, l.gy, p.z); this.hooks.rest(l, _a, l.n); } } else l.still = 0; } else l.sliding = false;
      }
      l.tr -= dt; if (l.tr < 0 && !l.dry) { l.tr = 0.018; if (l.vel.lengthSq() > 4) this.hooks.drip(l, l.vel.length()); } m.position.copy(p); if (l.off) m.position.sub(_v.copy(l.c).applyQuaternion(q)); if (l.rest) l.y0 = m.position.y;
    }
  }
}
