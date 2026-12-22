// Static level collision (BVH) plus dynamic gate boxes. Capsules for the player, rays for everything else.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
const _ray = new THREE.Ray(), _box = new THREE.Box3(), _seg = new THREE.Line3(), _tp = new THREE.Vector3(), _cp = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), UP = new THREE.Vector3(0, 1, 0);

export class Physics {
  constructor(geometry) { this.geo = geometry; this.bvh = new MeshBVH(geometry, { maxLeafTris: 6 }); this.gates = []; }
  setGates(gates) { this.gates = Object.values(gates); }
  /** True if a step would go into (or further into) a closed gate. Stepping out of one is always allowed. */
  gateBlocks(x, z, nx, nz, r) { for (const g of this.gates) if (!g.isOpen) { const b = g.box; if (nx < b.min.x - r || nx > b.max.x + r || nz < b.min.z - r || nz > b.max.z + r) continue; const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, thinX = b.max.x - b.min.x < b.max.z - b.min.z; if (thinX ? Math.abs(nx - cx) <= Math.abs(x - cx) : Math.abs(nz - cz) <= Math.abs(z - cz)) return true; } return false; }
  /** Moves a capsule (pos = feet). Mutates pos and vel. Returns { grounded, wall }. */
  move(pos, vel, r, h, dt, wasGrounded) {
    const steps = Math.max(1, Math.ceil((vel.length() * dt) / (r * 0.4))), sdt = dt / steps; let grounded = false, wall = false;
    for (let s = 0; s < steps; s++) {
      pos.addScaledVector(vel, sdt); _seg.start.set(pos.x, pos.y + r, pos.z); _seg.end.set(pos.x, pos.y + h - r, pos.z);
      _box.makeEmpty().expandByPoint(_seg.start).expandByPoint(_seg.end); _box.min.addScalar(-r); _box.max.addScalar(r);
      this.bvh.shapecast({ intersectsBounds: (b) => b.intersectsBox(_box), intersectsTriangle: (t) => { const dist = t.closestPointToSegment(_seg, _tp, _cp); if (dist < r) { const dep = r - dist; _d.subVectors(_cp, _tp); if (_d.lengthSq() < 1e-10) t.getNormal(_d); else _d.normalize(); if (_d.y > 0.35 && _d.y < 0.98) { _seg.start.y += dep / Math.max(_d.y, 0.5); _seg.end.y += dep / Math.max(_d.y, 0.5); } else { _seg.start.addScaledVector(_d, dep); _seg.end.addScaledVector(_d, dep); }
        if (_d.y > 0.6) grounded = true; else if (_d.y < 0.35) { wall = true; const vn = vel.dot(_d); if (vn < 0) vel.addScaledVector(_d, -vn); } } return false; } });
      pos.set(_seg.start.x, _seg.start.y - r, _seg.start.z);
      for (const g of this.gates) if (!g.isOpen) { const b = g.box, cx = Math.max(b.min.x, Math.min(pos.x, b.max.x)), cz = Math.max(b.min.z, Math.min(pos.z, b.max.z)); if (pos.y > b.max.y || pos.y + h < b.min.y) continue; let dx = pos.x - cx, dz = pos.z - cz; const dd = Math.hypot(dx, dz);
        if (dd < r) { if (dd < 1e-4) { const pz = pos.z - (b.min.z + b.max.z) / 2, px = pos.x - (b.min.x + b.max.x) / 2; if (b.max.x - b.min.x > b.max.z - b.min.z) pos.z = pz >= 0 ? b.max.z + r : b.min.z - r; else pos.x = px >= 0 ? b.max.x + r : b.min.x - r; } else { pos.x += (dx / dd) * (r - dd); pos.z += (dz / dd) * (r - dd); dx /= dd; dz /= dd; const vn = vel.x * dx + vel.z * dz; if (vn < 0) { vel.x -= vn * dx; vel.z -= vn * dz; } } wall = true; } }
    }
    if (!grounded && wasGrounded && vel.y <= 0.01) { const g = this.ground(pos.x, pos.y + 0.5, pos.z, 1.0); if (g && g.normal.y > 0.6) { pos.y = g.y; grounded = true; } }
    if (grounded && vel.y < 0) vel.y = 0;
    return { grounded, wall };
  }
  /** Is there a steep face of the level between two points? Ignores gates. */
  wallBetween(x0, y0, z0, x1, y1, z1) { _d.set(x1 - x0, y1 - y0, z1 - z0); const L = _d.length(); _ray.origin.set(x0, y0, z0); _ray.direction.copy(_d).divideScalar(L); const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, L); return !!h && Math.abs(h.face.normal.y) < 0.6; }
  /** First hit along a ray: { dist, point, normal } or null. Includes closed gates. Reuses nothing: safe to keep. */
  raycast(o, d, max = 200) {
    _ray.origin.copy(o); _ray.direction.copy(d); let h = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, max), out = null;
    if (h && h.distance <= max) { const n = h.face.normal.clone(); if (n.dot(d) > 0) n.negate(); out = { dist: h.distance, point: h.point.clone(), normal: n }; }
    for (const g of this.gates) if (!g.isOpen && _ray.intersectBox(g.box, _v)) { const k = _v.distanceTo(o); if (k <= max && (!out || k < out.dist)) { const n = _d.subVectors(o, _v).setY(0); if (Math.abs(n.x) > Math.abs(n.z)) n.set(Math.sign(n.x), 0, 0); else n.set(0, 0, Math.sign(n.z) || 1); out = { dist: k, point: _v.clone(), normal: n.clone() }; } }
    return out;
  }
  ground(x, y, z, max = 40) { _ray.origin.set(x, y, z); _ray.direction.copy(DOWN); const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, max); if (!h) return null; const n = h.face.normal; return { y: h.point.y, normal: n.y < 0 ? n.clone().negate() : n.clone() }; }
  /** Unobstructed line between two points. */
  clear(a, b) { _v.subVectors(b, a); const l = _v.length(); if (l < 0.01) return true; const dir = _v.divideScalar(l).clone(); return !this.raycast(a, dir, l - 0.05); }
  /** Lowest walkable floor under a column that is not buried in rock. For the nav grid. */
  floor(x, z, top, bottom) {
    _ray.origin.set(x, top, z); _ray.direction.copy(DOWN); const hits = this.bvh.raycast(_ray, THREE.DoubleSide, 0, top - bottom).sort((a, b) => b.distance - a.distance);
    for (const h of hits) { if (Math.abs(h.face.normal.y) < 0.72) continue; if (h.face.normal.y < 0) continue; _ray.origin.set(x, h.point.y + 0.05, z); _ray.direction.copy(UP); const u = this.bvh.raycastFirst(_ray, THREE.DoubleSide, 0, 60); if (u && (u.face.normal.y > 0.01 || u.distance < 2.1)) continue; return h.point.y; }
    return null;
  }
}
