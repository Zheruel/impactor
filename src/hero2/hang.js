// Things that hang: torn cloth on a small bone grid, and chains. Pure functions of time, so a film can jump to any moment.
import * as THREE from 'three';
import { noise3, fbm3, clamp, lerp } from '../core/util.js';
const V3 = THREE.Vector3, v = new V3(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new V3(1, 1, 1), UP = new V3(0, 1, 0);

/** panels: [{ bone, top: [[x,y,z], ...] model space along the upper edge, len: metres, out: [x,z] push away from the body, rows, nu, nv, tear, seed }] */
export class Cloth {
  constructor(panels, material) {
    this.p = panels; const P = [], N = [], C = [], I = [], W = [], X = [], bones = [], root = new THREE.Group(); let base = 0;
    for (const p of panels) { p.cols = p.top.length; p.base = base; p.w = new Float32Array(p.cols * p.rows * 3); const nu = p.nu, nv = p.nv, o = P.length / 3; p.colLen = p.top.map((_, i) => p.len * (0.82 + 0.3 * noise3(i * 1.7, p.seed, 4)));
      for (let r = 0; r < p.rows; r++) for (let k = 0; k < p.cols; k++) { const h = new THREE.Bone(), t = p.top[k]; h.position.set(t[0], t[1] - (p.colLen[k] * r) / (p.rows - 1), t[2]); root.add(h); bones.push(h); } base += p.rows * p.cols;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = (i / nu) * (p.cols - 1), w = (j / nv) * (p.rows - 1), i0 = Math.min(p.cols - 2, u | 0), j0 = Math.min(p.rows - 2, w | 0), f = u - i0, g = w - j0, at = (k, r) => p.base + r * p.cols + k, L = lerp(p.colLen[i0], p.colLen[i0 + 1], f), t0 = p.top[i0], t1 = p.top[i0 + 1], fold = Math.sin(u * 7.3 + p.seed + 1.3 * noise3(u * 1.3, j * 0.05, 3)) * 0.03 * (0.35 + 0.65 * (j / nv)) + noise3(u * 3, j * 0.3, p.seed) * 0.012;
        P.push(lerp(t0[0], t1[0], f) + fold * 0.6 * (p.out[1] ? 0.3 : 1), lerp(t0[1], t1[1], f) - (L * j) / nv, lerp(t0[2], t1[2], f) + fold * (p.out[1] ? 1 : 0.4)); N.push(0, 0, 1); const n = fbm3(u * 2.2, j * 0.22, p.seed, 3), k = (0.8 + n * 0.9) * (1 - 0.45 * (j / nv)); const h = j / nv, e = Math.min(i, nu - i) / nu, rip = noise3(i * 0.55 + p.seed * 7, 0.4, 2) * 0.62 + noise3(i * 1.3, 0.2, p.seed) * 0.3, hole = noise3(i * 0.42, j * 0.3, p.seed + 30) - 0.5 + (h > 0.55 ? -9 : h * 0.1); C.push((p.color?.[0] ?? 0.043) * k, (p.color?.[1] ?? 0.034) * k, (p.color?.[2] ?? 0.027) * k, clamp(0.5 + Math.min((1 - p.tear * (0.42 + rip) - h) * 7, h > 0.25 ? -hole * 6 : 1, 0.4 + e * 12 + noise3(j * 0.5, i, p.seed) * 0.5 - h * 0.5))); I.push(at(i0, j0), at(i0 + 1, j0), at(i0, j0 + 1), at(i0 + 1, j0 + 1)); W.push((1 - f) * (1 - g), f * (1 - g), (1 - f) * g, f * g); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const e = o + j * (nu + 1) + i, A = (z) => C[z * 4 + 3]; if (A(e) + A(e + 1) + A(e + nu + 1) + A(e + nu + 2) < 0.02) continue; X.push(e, e + nu + 1, e + 1, e + 1, e + nu + 1, e + nu + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(X); g.computeVertexNormals();
    this.mesh = new THREE.SkinnedMesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.add(root); root.updateMatrixWorld(true); this.mesh.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(bones)); this.bones = bones; this.tris = X.length / 3;
    for (const p of panels) { p.rest = []; for (let r = 0; r < p.rows; r++) for (let k = 0; k < p.cols; k++) p.rest.push(this.frame(p, r, k, (x, y) => bones[p.base + y * p.cols + x].position).clone().invert()); }
  }
  frame(p, r, k, at) { const k0 = Math.max(0, k - 1), k1 = Math.min(p.cols - 1, k + 1), r0 = Math.max(0, r - 1), r1 = Math.min(p.rows - 1, r + 1); a.copy(at(k1, r)).sub(at(k0, r)).normalize(); b.copy(at(k, r0)).sub(at(k, r1)).normalize(); c.crossVectors(a, b).normalize(); a.crossVectors(b, c); return q.setFromRotationMatrix(m.makeBasis(a, b, c)); }
  /** matrixOf(bone name) -> Matrix4 from bind model space to the current pose, in the mesh's parent space. wind: Vector3 metres of push at the hem. flow: 1 = streaming in a gale. */
  update(time, matrixOf, wind, flutter = 1, limit = null) {
    for (const p of this.p) { const M = matrixOf(p.bone); for (let k = 0; k < p.cols; k++) { d.set(...p.top[k]).applyMatrix4(M); const L = p.colLen[k] / (p.rows - 1), ox = p.out[0], oz = p.out[1]; v.copy(d);
        for (let r = 0; r < p.rows; r++) { const f = r / (p.rows - 1), B = this.bones[p.base + r * p.cols + k]; if (r) { const w = Math.sin(time * 1.55 - f * 2.4 + k * 0.7 + p.seed) * 0.5 + Math.sin(time * 2.9 - f * 4.1 + k * 1.5 + p.seed * 2) * 0.28, w2 = Math.sin(time * 1.1 - f * 2 + k * 0.5 + p.seed * 3); a.set(ox * 0.12 * (1 - f) + (wind.x + w2 * 0.045 * flutter) * f * 1.3, -1, oz * 0.12 * (1 - f) + (wind.z + w * 0.12 * flutter) * f * 1.3); a.y += wind.y * f; a.normalize(); v.addScaledVector(a, L); if (limit) limit(v, p); } B.position.copy(v); } }
      for (let r = 0; r < p.rows; r++) for (let k = 0; k < p.cols; k++) { const i = r * p.cols + k; this.bones[p.base + i].quaternion.copy(this.frame(p, r, k, (x, y) => this.bones[p.base + y * p.cols + x].position)).multiply(p.rest[i]); } }
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
}

/** One draw call for any number of chains. begin(), then drape / hang / line, then end(). Positions in the parent's space. */
export class Chains {
  constructor(geometry, material, max = 200, size = 1) { this.mesh = new THREE.InstancedMesh(geometry, material, max); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.max = max; this.n = 0; this.size = size; this.pitch = 0.0345 * size; }
  begin() { this.n = 0; }
  link(p, t, twist) { if (this.n >= this.max) return; q.setFromUnitVectors(UP, t); m.compose(p, q.multiply(this._t ||= new THREE.Quaternion()).multiply(this._r ||= new THREE.Quaternion()), s1.setScalar(this.size)); this._r.setFromAxisAngle(UP, twist); m.makeRotationFromQuaternion(q.setFromUnitVectors(UP, t).multiply(this._r)); m.scale(s1.setScalar(this.size)); m.setPosition(p); this.mesh.setMatrixAt(this.n++, m); }
  /** fn(t 0..1, out). Links are spaced evenly along it. */
  along(fn, len) { const N = Math.max(2, Math.round(len / this.pitch)); fn(0, a); for (let i = 0; i < N; i++) { fn((i + 0.5) / N, b); fn(Math.min(1, (i + 1) / N), c); d.subVectors(c, a).normalize(); this.link(b, d, (i % 2 ? 1.35 : -0.25) + noise3(i * 1.3, len * 9) * 0.35); a.copy(c); } }
  drape(p0, p1, sag, side = null, len = null) { this.along((t, o) => { o.lerpVectors(p0, p1, t); const k = 4 * t * (1 - t); o.y -= sag * k; if (side) o.addScaledVector(side, k); }, len ?? p0.distanceTo(p1) + (sag * sag * 2.6) / Math.max(0.05, p0.distanceTo(p1))); }
  hang(p, len, sway) { this.along((t, o) => { o.copy(p); o.y -= len * t; o.addScaledVector(sway, t * t); }, len); }
  end() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; }
}
void clamp;
