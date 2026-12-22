// Props that shatter: urns, pillars, guardian idols. One InstancedMesh per kind, one pool of flying shards.
import * as THREE from 'three';
import { rng, TAU, clamp, noise3 } from '../core/util.js';
import { L, PILLARS, GUARDS, URNS, courtY, floorY } from './layout.js';
import { M4, Soup } from './kit.js';
import { horn } from '../sculpt/parts.js';
import * as F from './forms.js';
import { RELIEF, BLACK } from './masonry.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Column of 1 m height scale: carved drums, unit pillar built 10 m tall and stretched per instance. */
function pillarGeo(seed) { const S = new Soup(), r = rng(seed); let y = 0.3; S.hi = 0.9; while (y < 9.4) { const h = Math.min(r.range(1.5, 2.4), 9.6 - y), b = 1.14 - y * 0.012; S.color(r.pick(BLACK), r.range(0.8, 1.15)); S.drum(r.range(-0.05, 0.05), 0, y, y + h - 0.07, b, b * 0.99, 14, { ao: y < 1 ? 0.5 : 0.85, seed: seed + y, phase: r() }); S.color(0x07090a).drum(0, 0, y + h - 0.07, y + h, b - 0.015, b - 0.015, 14, { cap: false }); y += h; } S.color(BLACK[0]).drum(0, 0, 9.5, 10, 1.45, 1.35, 8, { wob: 0.5, seed, phase: 0.4 }); return S.geometry(); }
function urnGeo() { const pts = [[0.001, 0], [0.26, 0], [0.3, 0.08], [0.2, 0.16], [0.42, 0.42], [0.5, 0.66], [0.42, 0.88], [0.24, 0.98], [0.33, 1.05], [0.28, 1.06], [0.2, 1.0]].map((p) => new THREE.Vector2(...p)), g = new THREE.LatheGeometry(pts, 12).toNonIndexed(); g.computeVertexNormals(); g.deleteAttribute('uv'); return F.colored(g, (x, y, z, c) => c.set(y > 0.55 && y < 0.72 ? 0x7a5a2a : 0x3a2c22).multiplyScalar(0.75 + 0.4 * noise3(x * 5, y * 6, z * 5))); }

export class Breakables {
  constructor(kit, root, props) {
    const C = L.court, r = rng(404); this.root = root; this.props = props; this.items = []; this.col = null; this.live = 0; this.meshes = [];
    const add = (kind, list, geo, mat, size) => { if (!list.length) return; const mesh = kit.instances(mat, `props-${kind}`, geo, list.map((q) => ({ m: (q.m = M4([q.x, courtY(q.x, q.z), C.c + q.z], [0, q.rot ?? r() * TAU, 0], q.s)), k: r.range(0.85, 1.15) })), { cast: true, sway: false }); mesh.frustumCulled = false; this.meshes.push(mesh); list.forEach((q, i) => { const y = courtY(q.x, q.z), o = { kind, pos: new THREE.Vector3(q.x, y, C.c + q.z), radius: q.r, height: q.h, hp: q.hp, maxHp: q.hp, broken: false, size, mesh, i, m: q.m, break: () => this.shatter(o), restore: () => this.restore(o) }; this.items.push(o); }); };
    // Order must match collision.js: pillars, guards, urns.
    add('pillar', PILLARS.map((q) => ({ ...q, s: [1, q.h / 10, 1] })), pillarGeo(3), 'prop', 1.0); add('idol', GUARDS.map((q) => ({ ...q, s: 0.27 })), F.guard(), 'prop', 0.6); add('urn', URNS.map((q) => ({ ...q, s: [1, q.h / 1.06, 1] })), urnGeo(), 'prop', 0.26);
    this.items.forEach((o, i) => (o.range = props[i]));
    // Shards.
    const N = 170, g = new THREE.IcosahedronGeometry(0.5, 0); g.deleteAttribute('uv'); g.applyMatrix4(M4([0, 0, 0], [0.3, 0.2, 0], [1, 0.62, 0.8])); this.N = N; this.next = 0; this.shards = kit.instances('prop', 'props-shards', F.colored(g, (x, y, z, c) => c.set(0x2a2f30)), Array.from({ length: N }, () => ({ m: ZERO })), { cast: false }); this.shards.frustumCulled = false; this.shards.visible = false; this.S = Array.from({ length: N }, () => ({ on: 0, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, wa: 0, wb: 0, s: 1, f: 0 }));
  }
  /** Called once the collision mesh exists: broken things sink their triangles under the floor, so physics needs no rebuild. */
  bind(collision) { this.col = collision.attributes.position; this.keep = this.col.array.slice(); return this; }
  shatter(o) {
    if (o.broken) return null; o.broken = true; o.hp = 0; o.mesh.setMatrixAt(o.i, ZERO); o.mesh.instanceMatrix.needsUpdate = true; if (this.col && o.range) { const a = this.col.array; for (let i = 0; i < o.range[1]; i++) a[(o.range[0] + i) * 3 + 1] = o.pos.y - 0.6; this.col.needsUpdate = true; }
    const n = o.kind === 'pillar' ? 34 : o.kind === 'idol' ? 22 : 8; for (let i = 0; i < n; i++) { const q = this.S[this.next]; this.next = (this.next + 1) % this.N; const a = Math.random() * TAU, h = Math.random(), sp = 1.5 + Math.random() * (o.kind === 'urn' ? 3 : 5); Object.assign(q, { on: 1, t: 0, x: o.pos.x + Math.cos(a) * o.radius * 0.6, y: o.pos.y + h * o.height * 0.9 + 0.2, z: o.pos.z + Math.sin(a) * o.radius * 0.6, vx: Math.cos(a) * sp, vy: 1 + Math.random() * 5, vz: Math.sin(a) * sp, a: a, b: h * 6, wa: (Math.random() - 0.5) * 9, wb: (Math.random() - 0.5) * 9, s: o.size * (0.6 + Math.random() * 1.5) }); q.f = floorY(q.x, q.z) ?? o.pos.y; }
    this.live = 1; this.shards.visible = true; return { kind: o.kind, pos: o.pos, height: o.height, size: o.size };
  }
  restore(o) { if (!o.broken) return; o.broken = false; o.hp = o.maxHp; o.mesh.setMatrixAt(o.i, o.m); o.mesh.instanceMatrix.needsUpdate = true; if (this.col && o.range) { this.col.array.set(this.keep.subarray(o.range[0] * 3, (o.range[0] + o.range[1]) * 3), o.range[0] * 3); this.col.needsUpdate = true; } }
  restoreAll() { for (const o of this.items) this.restore(o); for (let i = 0; i < this.N; i++) { this.S[i].on = 0; this.shards.setMatrixAt(i, ZERO); } this.shards.instanceMatrix.needsUpdate = true; this.live = 0; this.shards.visible = false; }
  update(dt) {
    if (!this.live) return; let any = 0; for (let i = 0; i < this.N; i++) { const q = this.S[i]; if (!q.on) continue; any = 1; q.t += dt; const rest = q.s * 0.22; if (q.on === 1) { q.vy -= 19 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; q.f = floorY(q.x, q.z) ?? q.f; if (q.y < q.f + rest) { q.y = q.f + rest; if (q.vy < -2) { q.vy *= -0.3; q.vx *= 0.55; q.vz *= 0.55; q.wa *= 0.5; q.wb *= 0.5; } else { q.on = 2; q.t = 0; } } }
      const k = q.on === 2 ? clamp(1 - (q.t - 7) / 2) : 1; if (k <= 0) { q.on = 0; this.shards.setMatrixAt(i, ZERO); continue; } _q.setFromEuler(_e.set(q.a, q.b, 0)); this.shards.setMatrixAt(i, _m.compose(_p.set(q.x, q.y - (1 - k) * 0.4, q.z), _q, _s.setScalar(q.s * k))); }
    this.shards.instanceMatrix.needsUpdate = true; this.live = any; this.shards.visible = !!any;
  }
}
