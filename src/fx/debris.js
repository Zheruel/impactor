// Solid pieces: flesh, bone and rock chunks (instanced), torn body parts and armour (their own meshes), and the parry's glass shards.
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { shard, horn } from '../sculpt/parts.js';
import { rand } from '../core/util.js';
const V = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V(), _p = new V(), _o = new V(), _d = new V(), _t = new V();
export const KIND = { flesh: 0, bone: 1, rock: 2, ember: 3 };
const PER = 56, MAXG = 44;
export class Debris {
  /** hooks: { bounce(piece, x, y, z, normal, speed), trail(piece) } */
  constructor(scene, phys, hooks) {
    this.scene = scene; this.phys = phys; this.hooks = hooks; const flesh = painted({ tex: 'flesh', color: 0xa01a10, space: 'object', scale: 2, rough: 0.3, vertexColors: false }), bone = painted({ tex: 'bone', color: 0xd2bd92, space: 'object', scale: 2.4, vertexColors: false }), rock = painted({ tex: 'stone', color: 0x4a3f3a, space: 'object', scale: 1.2, vertexColors: false }), hot = painted({ tex: 'stone', color: 0x2a1c18, space: 'object', scale: 1.4, vertexColors: false, glow: { color: 0xff4608, amount: 3 } }); this.fleshMat = flesh;
    this.fleshGeo = [[0.09, 0.05, 0.13], [0.15, 0.07, 0.1], [0.08, 0.08, 0.21]].map((s, i) => shard(s, { seed: 31 + i, detail: 2, rough: 0.75, flat: false }));
    const G = [[this.fleshGeo[0], flesh, 0], [this.fleshGeo[1], flesh, 0], [this.fleshGeo[2], flesh, 0], [horn([[-0.17, 0, 0], [0, 0.05, 0.01], [0.17, -0.01, 0]], [0.02, 0.026, 0.006], { segs: 5, sides: 6 }), bone, 1], [shard([0.1, 0.035, 0.07], { seed: 8, rough: 0.5 }), bone, 1], [shard([0.13, 0.09, 0.11], { seed: 3, rough: 0.45 }), rock, 2], [shard([0.08, 0.13, 0.07], { seed: 14, rough: 0.5 }), rock, 2], [shard([0.12, 0.09, 0.1], { seed: 22, rough: 0.5 }), hot, 3]];
    this.sets = G.map(([g, m, kind]) => { const mesh = new THREE.InstancedMesh(g, m, PER); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = kind !== 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(mesh); return { mesh, kind, n: 0 }; }); this.by = [[0, 1, 2], [3, 4], [5, 6], [7]];
    this.max = 190; this.P = Array.from({ length: this.max }, () => ({ on: false, set: 0, kind: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: 1, r: 0.1, t: 0, rest: false, tr: 0, m: null, hits: 0 })); this.pi = 0; this.meshes = 0; this.pool = [];
    // glass
    this.gmax = 130; const gg = new THREE.TetrahedronGeometry(1, 0).scale(0.5, 1.5, 0.12); this.glass = new THREE.InstancedMesh(gg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: {}, vertexShader: 'varying vec3 vP; varying float vK; void main(){ vec4 mv=viewMatrix*instanceMatrix*vec4(position,1.); vP=mv.xyz; vK=position.y; gl_Position=projectionMatrix*mv; }', fragmentShader: 'varying vec3 vP; varying float vK; void main(){ vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); float f=abs(dot(n,normalize(vec3(.4,.7,.6)))); vec3 c=mix(vec3(.0,.10,.09),vec3(.05,1.,.86)*1.1,step(.35,f)); c=mix(c,vec3(.85,1.,.98)*3.,step(.78,f)); gl_FragColor=vec4(c,1.); }' }), this.gmax); this.glass.count = 0; this.glass.frustumCulled = false; this.glass.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.glass); this.gl = Array.from({ length: this.gmax }, () => ({ t: 0, d: 1, p: new V(), v: new V(), r: new V(), w: new V(), s: 1 })); this.gi = 0;
  }
  get active() { let n = 0; for (const p of this.P) if (p.on) n++; return n; }
  _take(p) { this._drop(p); p.on = true; p.rest = false; p.tr = 0; p.hits = 0; p.rx = rand(0, 6); p.ry = rand(0, 6); p.rz = rand(0, 6); p.wx = rand(-13, 13); p.wy = rand(-13, 13); p.wz = rand(-13, 13); return p; }
  _drop(p) { if (p.m) { this.scene.remove(p.m); this.pool.push(p.m); p.m = null; this.meshes--; } p.on = false; }
  /** Generic instanced chunk. */
  chunk(kind, x, y, z, vx, vy, vz, size = 1, life = rand(3.5, 6)) { const p = this._take(this.P[this.pi = (this.pi + 1) % this.max]), b = this.by[kind]; p.set = b[(Math.random() * b.length) | 0]; p.kind = kind; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = size; p.r = 0.07 * size; p.t = life; return p; }
  /** A specific mesh: a severed head, an armour plate. */
  piece(pos, vel, geometry, material, size) { if (this.meshes >= MAXG) { let old = null; for (const q of this.P) if (q.on && q.m && (!old || q.t < old.t)) old = q; if (old) this._drop(old); } const p = this._take(this.P[this.pi = (this.pi + 1) % this.max]); p.kind = material === this.fleshMat ? 0 : -1; const m = p.m = this.pool.pop() || new THREE.Mesh(); m.geometry = geometry; m.material = material; m.scale.setScalar(1); m.castShadow = size > 0.4; m.visible = true; this.scene.add(m); this.meshes++; p.x = pos.x; p.y = pos.y; p.z = pos.z; p.vx = vel.x; p.vy = vel.y; p.vz = vel.z; p.s = 1; p.r = size * 0.5; p.t = rand(4.5, 7.5); return p; }
  shard(x, y, z, vx, vy, vz, size, life) { const g = this.gl[this.gi = (this.gi + 1) % this.gmax]; g.t = g.d = life; g.p.set(x, y, z); g.v.set(vx, vy, vz); g.r.set(rand(0, 6), rand(0, 6), rand(0, 6)); g.w.set(rand(-14, 14), rand(-14, 14), rand(-14, 14)); g.s = size; }
  clear() { for (const p of this.P) this._drop(p); for (const g of this.gl) g.t = 0; }
  /** cam: camera position. Pieces shrink away as they reach it, so nothing solid ever covers the view. */
  update(dt, cam) {
    for (const s of this.sets) s.n = 0;
    for (const p of this.P) { if (!p.on) continue; p.t -= dt; if (p.t <= 0 || p.y < -45) { this._drop(p); continue; }
      if (!p.rest) { p.vy -= 22 * dt; const sp = Math.hypot(p.vx, p.vy, p.vz);
        if (sp > 5 && p.hits < 3) { _o.set(p.x, p.y, p.z); _d.set(p.vx / sp, p.vy / sp, p.vz / sp); const h = this.phys.raycast(_o, _d, sp * dt + p.r); if (h && h.normal.y < 0.6) { const n = h.normal, k = p.vx * n.x + p.vy * n.y + p.vz * n.z; p.vx = (p.vx - 1.35 * k * n.x) * 0.6; p.vy = (p.vy - 1.35 * k * n.y) * 0.6; p.vz = (p.vz - 1.35 * k * n.z) * 0.6; p.hits++; this.hooks.bounce(p, h.point.x, h.point.y, h.point.z, n, sp); } }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rx += p.wx * dt; p.ry += p.wy * dt; p.rz += p.wz * dt; p.tr -= dt; if (p.tr < 0 && sp > 3) { p.tr = 0.035; this.hooks.trail(p, sp); }
        if (p.vy < 0) { const h = this.phys.ground(p.x, p.y + 0.6, p.z, 0.6 + p.r); if (h) { p.y = h.y + p.r * 0.7; if (p.vy < -3) this.hooks.bounce(p, p.x, h.y, p.z, h.normal, -p.vy); p.vy *= -0.34; p.vx *= 0.58; p.vz *= 0.58; p.wx *= 0.5; p.wy *= 0.5; p.wz *= 0.5; if (p.vy < 1.1) { p.rest = true; } } } }
      const k = (p.t < 0.5 ? p.t / 0.5 : 1) * Math.max(0.001, Math.min(1, (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 0.45 - p.r) / 1.7)); if (p.m) { p.m.position.set(p.x, p.y, p.z); p.m.rotation.set(p.rx, p.ry, p.rz); p.m.scale.setScalar(Math.max(0.001, k)); } else { const s = this.sets[p.set]; if (s.n < PER) s.mesh.setMatrixAt(s.n++, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(p.rx, p.ry, p.rz)), _s.setScalar(p.s * k))); } }
    for (const s of this.sets) { s.mesh.count = s.n; s.mesh.visible = s.n > 0 || !this.warmed; if (s.n) { s.mesh.instanceMatrix.clearUpdateRanges(); s.mesh.instanceMatrix.addUpdateRange(0, s.n * 16); s.mesh.instanceMatrix.needsUpdate = true; } }
    let n = 0; for (const g of this.gl) { if (g.t <= 0) continue; g.t -= dt; const k = Math.max(0, g.t / g.d); g.v.multiplyScalar(Math.exp(-2.6 * dt)); g.v.y -= 7 * dt; g.p.addScaledVector(g.v, dt); g.r.addScaledVector(g.w, dt); this.glass.setMatrixAt(n++, _m.compose(g.p, _q.setFromEuler(_e.set(g.r.x, g.r.y, g.r.z)), _s.setScalar(g.s * Math.sqrt(k)))); } this.glass.count = n; this.glass.visible = n > 0 || !this.warmed; if (n) { this.glass.instanceMatrix.clearUpdateRanges(); this.glass.instanceMatrix.addUpdateRange(0, n * 16); this.glass.instanceMatrix.needsUpdate = true; }
  }
}
