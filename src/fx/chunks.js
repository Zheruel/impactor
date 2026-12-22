// Solid scraps: meat, gut, organs, ribs, bone splinters, stone, wood, clods. Every piece is shaped in the vertex shader from its own seed, so no two are alike. One draw call per material.
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { rand } from '../core/util.js';
const V = THREE.Vector3, _m = new THREE.Matrix4(), _p = new V(), _s = new V(1, 1, 1), _o = new V(), _d = new V(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), _x = new V(), _y = new V();
/** meat: torn lump. gut: soft tube. organ: smooth dark lobe. bone: broken shaft. rib. splinter. stone. wood. clod: wet earth. */
export const C = { meat: 0, gut: 1, organ: 2, bone: 3, rib: 4, splinter: 5, stone: 6, wood: 7, clod: 8 };
const SET = [0, 0, 0, 1, 1, 1, 2, 3, 4], RINGS = 15, SIDES = 11;
const GLSL = /* glsl */`attribute vec4 iSh, iSk; float cw(vec3 p){ return sin(p.x*1.7+sin(p.y*2.3)*1.3)*.5+sin(p.y*2.9+p.z*1.9+sin(p.x*3.1))*.3+sin(p.z*5.3+p.x*4.1+p.y*3.7)*.2; }
vec3 cAt(float t, float an){ float k = iSk.x, sd = iSk.y*57., u = t+.5, L = iSh.x, R = iSh.y, cap = sqrt(max(1.-pow(abs(t)*2.,k==1.||k==3.||k==4.?14.:2.4),0.)), r = R*cap; vec3 dir = vec3(0.,cos(an),sin(an)); vec3 np = vec3(t*L/R*1.3+sd,dir.yz*1.5+sd*.7);
  if (k<.5) r *= 1.+iSh.w*(cw(np)*.75+cw(np*2.7)*.4); else if (k<1.5) r *= .82+.2*sin(u*17.+sd)+.08*cw(np*3.); else if (k<2.5) r *= 1.+.22*cw(np*.8); else if (k<3.5) r *= .62+.5*pow(abs(t)*2.,3.)*step(t,0.)+(t>.32?cw(np*3.)*.5-.1:0.); else if (k<4.5) r *= .95-.45*u+(u>.86?cw(np*4.)*.35:0.); else if (k<5.5) r *= pow(1.-u,.7)*(1.+.35*sign(sin(an*2.+sd)))+.05; else if (k<6.5) { r *= 1.+.55*(floor(cw(np*.9)*3.+.5)/3.)+.12*cw(np*3.); } else if (k<7.5) r *= (.5+.5*pow(1.-abs(t)*1.7,.5+iSk.y))*(1.+.4*sign(cw(vec3(sd,dir.yz*3.)))); else r *= 1.+iSh.w*cw(np*1.4)*.8;
  vec3 c = vec3(t*L, iSh.z*L*(t*t*2.-.25), 0.); if (k>.5&&k<1.5) c += vec3(sin(u*11.+sd)*.12, sin(u*8.+sd*2.)*.2, cos(u*9.5+sd*3.)*.24)*L; return c+vec3(k<.5||k>5.5&&k<6.5?cw(np*1.9)*R*.35*cap:0.,dir.y*r*iSk.z,dir.z*r); }`;
function shape(m) {
  const obc = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => `chunk-${key()}`;
  m.onBeforeCompile = (s, r) => { obc(s, r); s.vertexShader = s.vertexShader.replace('void main() {', `${GLSL}\nvoid main() { float ct = position.x, ca = position.y; vec3 cP = cAt(ct,ca), cN = normalize(cross(cAt(ct,ca+.09)-cP, cAt(min(ct+.03,.5),ca)-cAt(max(ct-.03,-.5),ca))+vec3(ct*1e-4,0.,0.)); if (abs(ct)>.495) cN = vec3(sign(ct),0.,0.);`)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = cN;').replace('#include <begin_vertex>', 'vec3 transformed = cP;').replace('vPP = position; vPN = normal;', 'vPP = cP + iSk.y*7.; vPN = cN;').replace('vPP += instanceMatrix[3].xyz * .37;', ''); }; return m;
}
export class Chunks {
  /** hooks: { bounce(p, x, y, z, normal, speed), trail(p, speed) } */
  constructor(scene, phys, hooks) {
    this.phys = phys; this.hooks = hooks; const pos = [], idx = []; for (let j = 0; j <= RINGS; j++) for (let i = 0; i < SIDES; i++) { const u = j / RINGS; pos.push(0.5 * Math.sin((u - 0.5) * Math.PI), (i / SIDES) * 6.28318, 0); }
    for (let j = 0; j < RINGS; j++) for (let i = 0; i < SIDES; i++) { const a = j * SIDES + i, b = j * SIDES + ((i + 1) % SIDES); idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); }
    const M = [painted({ tex: 'flesh', space: 'object', scale: 3.2, bump: 1.5, vertexColors: false, native: 1, film: 0.75, rough: 0.6 }), painted({ tex: 'bone', space: 'object', scale: 4, vertexColors: false, native: 1, film: 0.7, rough: 0.6 }), painted({ tex: 'rock', space: 'object', scale: 1.6, vertexColors: false, native: 1, film: 0.5, wear: 0 }), painted({ tex: 'bark', space: 'object', scale: 3, vertexColors: false, native: 1, film: 0.3 }), painted({ tex: 'mud', space: 'object', scale: 2.4, vertexColors: false, native: 1, film: 0.8, rough: 0.7 })];
    this.sets = M.map((m, s) => { const max = [96, 60, 60, 30, 60][s], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; const sh = at('iSh'), sk = at('iSk'), mesh = new THREE.InstancedMesh(g, shape(m), max); mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); return { mesh, sh, sk, n: 0, max }; });
    this.max = 230; this.i = 0; this.P = Array.from({ length: this.max }, () => ({ on: false, kind: 0, set: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, q: new THREE.Quaternion(), w: new V(), l: 0.1, r: 0.05, bend: 0, rough: 0.5, seed: 0, flat: 1, cr: 1, cg: 1, cb: 1, t: 0, rest: false, tr: 0, hits: 0 }));
  }
  get active() { let n = 0; for (const p of this.P) if (p.on) n++; return n; }
  /** size scales the usual dimensions of the kind (meat lump about 12 cm). */
  add(kind, x, y, z, vx, vy, vz, size = 1, life = rand(9, 16)) {
    let p = null; for (let k = 0; k < 24; k++) { const q = this.P[(this.i = (this.i + 1) % this.max)]; if (!q.on) { p = q; break; } } p ||= this.P[(this.i = (this.i + 1) % this.max)];
    p.on = true; p.kind = kind; p.set = SET[kind]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.q.set(rand(-1, 1), rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(); p.w.set(rand(-14, 14), rand(-14, 14), rand(-14, 14)); p.t = life; p.rest = false; p.tr = rand(0, 0.05); p.hits = 0; p.seed = Math.random(); p.flat = 1; p.bend = 0; p.rough = rand(0.35, 0.8); let c = rand(0.28, 0.62), g = 0.62, b = 0.6; const s = size * rand(0.7, 1.35);
    if (kind === C.meat) { p.l = 0.15 * s * rand(0.8, 1.7); p.r = 0.052 * s; p.flat = rand(0.45, 1); p.bend = rand(-0.5, 0.5); if (Math.random() < 0.18) { c = 0.75; g = 1.5; b = 1.1; } } else if (kind === C.gut) { p.l = 0.34 * s * rand(0.7, 1.5); p.r = 0.02 * s; p.bend = rand(-0.8, 0.8); c = rand(0.5, 0.8); g = 0.95; b = 0.95; } else if (kind === C.organ) { p.l = 0.17 * s; p.r = 0.06 * s; p.flat = rand(0.5, 0.85); p.bend = rand(0.1, 0.5); c = rand(0.14, 0.3); g = 0.6; b = 0.75; }
    else if (kind === C.bone) { p.l = 0.22 * s; p.r = 0.026 * s; p.bend = rand(-0.15, 0.15); c = rand(0.25, 0.5); g = 0.72; b = 0.58; } else if (kind === C.rib) { p.l = 0.3 * s; p.r = 0.017 * s; p.flat = rand(0.45, 0.65); p.bend = rand(0.45, 0.9); c = rand(0.25, 0.5); g = 0.7; b = 0.56; } else if (kind === C.splinter) { p.l = 0.11 * s; p.r = 0.014 * s; p.flat = 0.6; c = rand(0.3, 0.55); g = 0.7; b = 0.56; }
    else if (kind === C.stone) { p.l = 0.13 * s; p.r = 0.052 * s; p.flat = rand(0.6, 1); c = rand(0.5, 1.1); g = b = 1; } else if (kind === C.wood) { p.l = 0.3 * s * rand(0.6, 1.6); p.r = 0.018 * s; p.flat = rand(0.4, 0.8); c = rand(0.8, 2.2); g = b = 1; } else { p.l = 0.12 * s; p.r = 0.05 * s; c = rand(0.7, 1.1); g = b = 1; }
    p.cr = c; p.cg = c * g; p.cb = c * b; return p;
  }
  clear() { for (const p of this.P) p.on = false; }
  update(dt, cam) {
    for (const s of this.sets) s.n = 0; let rays = 26;
    for (const p of this.P) {
      if (!p.on) continue; p.t -= dt; if (p.t <= 0 || p.y < -60) { p.on = false; continue; } const R = Math.max(p.r * p.flat, 0.01);
      if (!p.rest) {
        p.vy -= 15 * dt; const sp = Math.hypot(p.vx, p.vy, p.vz); if (sp > 6 && p.hits < 2 && rays > 0) { rays--; _o.set(p.x, p.y, p.z); _d.set(p.vx / sp, p.vy / sp, p.vz / sp); const h = this.phys.raycast(_o, _d, sp * dt + p.r); if (h && h.normal.y < 0.6) { const n = h.normal, k = p.vx * n.x + p.vy * n.y + p.vz * n.z; p.vx = (p.vx - 1.3 * k * n.x) * 0.5; p.vy = (p.vy - 1.3 * k * n.y) * 0.5; p.vz = (p.vz - 1.3 * k * n.z) * 0.5; p.hits++; this.hooks.bounce(p, h.point.x, h.point.y, h.point.z, n, sp); } }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const wl = p.w.length(); if (wl > 0.01) p.q.premultiply(_w.setFromAxisAngle(_x.copy(p.w).divideScalar(wl), wl * dt)); p.tr -= dt; if (p.tr < 0 && sp > 2.5) { p.tr = 0.03; this.hooks.trail(p, sp); }
        if (p.vy < 0 && rays > 0) { rays--; const h = this.phys.ground(p.x, p.y + 0.5, p.z, 0.5 + R + 0.02); if (h) { p.y = h.y + R * 0.75; if (p.vy < -2.2) { this.hooks.bounce(p, p.x, h.y, p.z, h.normal, -p.vy); p.hits++; } const e = p.set === 0 || p.set === 4 ? 0.16 : 0.36, f = p.set === 0 ? 0.42 : 0.6; p.vy *= -e; p.vx *= f; p.vz *= f; p.w.multiplyScalar(0.5); _x.set(1, 0, 0).applyQuaternion(p.q); _y.copy(_x).addScaledVector(h.normal, -_x.dot(h.normal)); if (_y.lengthSq() > 1e-3) { _w.setFromUnitVectors(_x, _y.normalize()); p.q.premultiply(_q.identity().slerp(_w, 0.6)); } if (p.vy < 0.7 && Math.hypot(p.vx, p.vz) < 0.6) { p.rest = true; p.q.premultiply(_q.identity().slerp(_w, 0.9)); } } }
      }
      const s = this.sets[p.set]; if (s.n >= s.max) continue; const near = Math.min(1, Math.max(0.001, (Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 0.35) / 0.8)), i = s.n++, sink = p.t < 1.2 ? 1 - p.t / 1.2 : 0; s.mesh.setMatrixAt(i, _m.compose(_p.set(p.x, p.y - sink * (R + p.r) * 1.6, p.z), p.q, _s.setScalar(near))); s.sh.setXYZW(i, p.l, p.r, p.bend, p.rough); s.sk.setXYZW(i, p.kind, p.seed, p.flat, 0); const c = s.mesh.instanceColor.array; c[i * 3] = p.cr; c[i * 3 + 1] = p.cg; c[i * 3 + 2] = p.cb;
    }
    for (const s of this.sets) { s.mesh.count = s.n; s.mesh.visible = s.n > 0 || !this.warmed; if (s.n) for (const [a, k] of [[s.mesh.instanceMatrix, 16], [s.mesh.instanceColor, 3], [s.sh, 4], [s.sk, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * k); a.needsUpdate = true; } }
  }
}
