// Monoliths of the crater that shatter. Same interface as the old src/world/breakables.js: { kind, pos, radius, height, hp, maxHp, broken, break(), restore() }.
import * as THREE from 'three';
import { Mason } from './stone.js';
import { mat4 } from '../kit.js';
import { rng, TAU, clamp, smoothstep } from '../../core/util.js';
import { PILLARS, C } from './layout.js';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
export class Pillars {
  constructor(B, ctx) {
    this.items = []; this.live = false; const N = this.N = 200, r = rng(909); this.ctx = ctx;
    for (const q of PILLARS) {
      const grp = new THREE.Group(), stump = new THREE.Group(), n0 = ctx.col.n; ctx.col.cyl(q.x, C.y - 0.2, q.z, q.r + 0.1, q.h + 0.2, 10); const n1 = ctx.col.n, W = q.r * 2.05, lean = [r.range(-0.05, 0.05), r.range(-0.05, 0.05)], ry = r.range(-0.6, 0.6), cut = q.h > 7 ? [0.52, 0.83, 1] : [0.64, 1]; for (const [g, top] of [[grp, 0], [stump, 1]]) {
        const M = new Mason(ctx); M.zone = 'p'; M.paint = B.paintThrone; const st = (y, h, w, k) => M.box(mat4(q.x + (y + h / 2) * lean[1], C.y + y + h / 2, q.z - (y + h / 2) * lean[0], -lean[0], ry + k * 0.11, -lean[1]), w, h, w * 0.76, { mat: k & 1 ? 'stoneD' : 'stoneM', tone: 0.42, bevel: 0.3, rough: 0.16, step: 0.55, chips: 0.8, chip: 3, foot: k ? undefined : C.y - 0.1, r: rng(Math.round(q.x * 7 + q.z * 3) + k), warp: (p) => { const t = p[1] / h + 0.5; p[0] *= 1 - 0.1 * t; p[2] *= 1 - 0.1 * t; if (!top && k === cut.length - 1) p[1] -= smoothstep(0.35, 1, t) * h * (0.1 + 0.32 * clamp(0.5 + (p[0] / w) * Math.cos(q.x) + (p[2] / w) * Math.sin(q.x))); } });
        if (!top) cut.forEach((c, k) => { const y = k ? cut[k - 1] * q.h - 0.04 : -0.4; st(y, c * q.h - y, W * (1 - 0.1 * k), k); }); else { st(-0.4, 1.5, W, 0); M.box(mat4(q.x + 0.3, C.y + 1.15, q.z, 0.3, ry, 0.25), W * 0.7, 0.9, W * 0.62, { mat: 'stoneD', tone: 0.42, bevel: 0.15, chips: 0.9, chip: 2.4 }); }
        M.finish(g, ctx.mats); M.cull({ x: q.x, z: q.z }, () => true); g.userData.M = M; ctx.root.add(g); } stump.visible = false;
      const o = { kind: 'pillar', pos: new THREE.Vector3(q.x, C.y, q.z), radius: q.r, height: q.h, hp: 320, maxHp: 320, broken: false, size: 1, grp, stump, range: [n0, n1 - n0], break: () => this.shatter(o), restore: () => this.restore(o) }; this.items.push(o);
      const pr = new THREE.Mesh(new THREE.CylinderGeometry(q.r - 0.05, q.r - 0.05, q.h, 10), B.shadowMat); pr.position.set(q.x, C.y + q.h / 2, q.z); pr.castShadow = true; grp.add(pr);
    }
    const g = new THREE.BoxGeometry(1, 0.7, 0.85, 2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); const k = 1 - 0.16 * (Math.abs(_p.x) > 0.4) * (Math.abs(_p.y) > 0.3) * (Math.abs(_p.z) > 0.4) - 0.1 * r(); p.setXYZ(i, _p.x * k, _p.y * k, _p.z * k); } const f = g.toNonIndexed(); f.computeVertexNormals(); f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(f.attributes.position.count * 3).fill(0.8), 3));
    this.shards = new THREE.InstancedMesh(f, ctx.mats.get('stoneMv'), N); this.shards.frustumCulled = false; this.shards.castShadow = true; this.shards.receiveShadow = true; this.shards.visible = false; this.shards.name = 'keep:shards'; for (let i = 0; i < N; i++) this.shards.setMatrixAt(i, ZERO); ctx.root.add(this.shards); this.next = 0; this.S = Array.from({ length: N }, () => ({ on: 0, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, wa: 0, wb: 0, s: 1 }));
  }
  /** The finished collision geometry: broken pillars sink their triangles below the floor, so the physics tree needs no rebuild. */
  bind(col) { this.col = col.attributes.position; this.keep = new Map(this.items.map((o) => [o, this.col.array.slice(o.range[0] * 3, (o.range[0] + o.range[1]) * 3)])); return this; }
  shatter(o) {
    if (o.broken) return null; o.broken = true; o.hp = 0; o.grp.visible = false; o.stump.visible = true; if (this.col) { const a = this.col.array; for (let i = 0; i < o.range[1]; i++) a[(o.range[0] + i) * 3 + 1] = o.pos.y - 0.8; this.col.needsUpdate = true; }
    for (let i = 0; i < 38; i++) { const q = this.S[this.next]; this.next = (this.next + 1) % this.N; const a = Math.random() * TAU, sp = 1.2 + Math.random() * 4.5, c = Math.cos(a), s = Math.sin(a); q.on = 1; q.t = 0; q.x = o.pos.x + c * o.radius * 0.7; q.y = o.pos.y + 0.8 + Math.random() * o.height; q.z = o.pos.z + s * o.radius * 0.7; q.vx = c * sp; q.vy = Math.random() * 4; q.vz = s * sp; q.a = a; q.b = a * 2; q.wa = (Math.random() - 0.5) * 7; q.wb = (Math.random() - 0.5) * 7; q.s = 0.35 + Math.random() * 0.75; }
    this.live = true; this.shards.visible = true; return { kind: o.kind, pos: o.pos, height: o.height, size: o.size };
  }
  restore(o) { if (!o.broken) return; o.broken = false; o.hp = o.maxHp; o.grp.visible = true; o.stump.visible = false; if (this.col) { this.col.array.set(this.keep.get(o), o.range[0] * 3); this.col.needsUpdate = true; } if (this.items.every((q) => !q.broken)) { for (let i = 0; i < this.N; i++) { this.S[i].on = 0; this.shards.setMatrixAt(i, ZERO); } this.shards.instanceMatrix.needsUpdate = true; this.live = false; this.shards.visible = false; } }
  update(dt, p, on) {
    for (const o of this.items) { const g = o.broken ? o.stump : o.grp; g.visible = on; if (on) g.userData.M.cull(p, YES); } if (!this.live) return; let any = false;
    for (let i = 0; i < this.N; i++) { const q = this.S[i]; if (!q.on) continue; any = true; q.t += dt; if (q.on === 1) { q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.a += q.wa * dt; q.b += q.wb * dt; const f = C.y + q.s * 0.3; if (q.y < f) { q.y = f; if (q.vy < -2.5) { q.vy *= -0.25; q.vx *= 0.5; q.vz *= 0.5; q.wa *= 0.4; q.wb *= 0.4; } else { q.on = 2; q.t = 0; } } } const k = q.on === 2 ? clamp(1 - (q.t - 12) / 3) : 1; if (k <= 0) { q.on = 0; this.shards.setMatrixAt(i, ZERO); continue; } this.shards.setMatrixAt(i, _m.compose(_p.set(q.x, q.y - (1 - k) * 0.5, q.z), _q.setFromEuler(_e.set(q.a, q.b, 0)), _s.setScalar(q.s * k))); }
    this.shards.instanceMatrix.needsUpdate = true; this.live = any; this.shards.visible = any && on;
  }
}
const YES = () => true;
