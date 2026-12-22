// Mesh writer for plants. Vertex layout shared by every flora mesh: position, normal, uv, aC (4 x 0..1) and, for static pieces, aS (corruption, sway in metres).
//   wood  aC = tone, moss, flesh, bone        uv = around, along (metres * 0.36)
//   leaf  aC = light (inner shade), random, flutter / droop, own wilt      uv = atlas
import * as THREE from 'three';
import { RECT as BASE } from './atlas.js';
/** Cuts of larger pictures: single tresses of the hanging moss, short sprigs of the creeper. */
const cutOf = (n, u, v, w, h) => { const [a, b, c, d] = BASE[n]; return [a + c * u, b + d * v, c * w, d * h]; };
const RECT = { ...BASE, tressA: cutOf('beard', 0.03, 0.17, 0.19, 0.8), tressB: cutOf('beard', 0.24, 0.17, 0.17, 0.82), tressC: cutOf('beard', 0.56, 0.17, 0.17, 0.8), tressD: cutOf('beard', 0.74, 0.17, 0.2, 0.8), sprigA: cutOf('creeper', 0, 0.78, 1, 0.215), sprigB: cutOf('creeper', 0, 0.44, 1, 0.2) };
const V = THREE.Vector3, P = new V(), T = new V(), N = new V(), B = new V(), D = new V(), F = new V(), Q = new THREE.Quaternion(), UP = new V(0, 1, 0), RT = new V(1, 0, 0);
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const norm3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const p3 = (p) => (p.isVector3 ? [p.x, p.y, p.z] : p);
/** Point on a Catmull-Rom curve through pts, t 0..1. */
export function curve(pts, t) { const n = pts.length, f = Math.min(Math.max(t, 0), 0.99999) * (n - 1), k = Math.floor(f), s = f - k, a = pts[Math.max(0, k - 1)], b = pts[k], c = pts[k + 1], d = pts[Math.min(n - 1, k + 2)], o = [0, 0, 0]; for (let j = 0; j < 3; j++) o[j] = 0.5 * (2 * b[j] + (c[j] - a[j]) * s + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * s * s + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * s * s * s); return o; }
export class Geo {
  constructor(stat = false) { this.p = []; this.n = []; this.u = []; this.c = []; this.s = stat ? [] : null; this.i = []; this.corrupt = 0; this.sway = 0; }
  get count() { return this.p.length / 3; }
  v(x, y, z, a, b, c, u, w, c0, c1, c2, c3, sway = this.sway) { this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(u, w); this.c.push(c0, c1, c2, c3); if (this.s) this.s.push(this.corrupt, sway); return this.p.length / 3 - 1; }
  /** Round piece along a curve. radius: number, array or t => r. shape(angle, t) scales it. col(t, angle) -> [tone, moss, flesh]. sway(t): metres it swings. */
  tube(pts, radius, { sides = 6, segs = 8, shape = null, col = null, flat = 1, up = null, uv = 0.36, cap = false, sway = null, v0 = 0 } = {}) {
    const R = typeof radius === 'function' ? radius : Array.isArray(radius) ? (t) => { const f = t * (radius.length - 1), k = Math.min(Math.floor(f), radius.length - 2); return radius[k] + (radius[k + 1] - radius[k]) * (f - k); } : () => radius;
    const base = this.count, w = sides + 1, around = Math.max(1, Math.round(R(0.35) * 6.28 * uv)); let len = v0, prev = null; const set = (o, t) => { const q = curve(pts, t); return o.set(q[0], q[1], q[2]); };
    set(P, 0); set(T, 0.02).sub(P).normalize(); N.copy(up || (Math.abs(T.y) > 0.9 ? RT : UP)).addScaledVector(T, -N.dot(T)).normalize(); F.copy(T);
    for (let s = 0; s <= segs; s++) { const t = s / segs; set(P, t); set(D, Math.min(1, t + 0.02)); set(T, Math.max(0, t - 0.02)); T.subVectors(D, T).normalize(); Q.setFromUnitVectors(F, T); N.applyQuaternion(Q).addScaledVector(T, -N.dot(T)).normalize(); F.copy(T); B.crossVectors(T, N); if (prev) len += Math.hypot(P.x - prev[0], P.y - prev[1], P.z - prev[2]); prev = [P.x, P.y, P.z]; const r0 = R(t), sw = sway ? sway(t) : this.sway;
      for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), r = r0 * (shape ? shape(j === sides ? 0 : a, t) : 1), k = col ? col(t, a) : [1, 0, 0]; this.v(P.x + N.x * c * r + B.x * e * r * flat, P.y + N.y * c * r + B.y * e * r * flat, P.z + N.z * c * r + B.z * e * r * flat, N.x * c + B.x * e, N.y * c + B.y * e, N.z * c + B.z * e, (j / sides) * around, len * uv, k[0], k[1], k[2], k[3] || 0, sw); } }
    for (let s = 0; s < segs; s++) for (let j = 0; j < sides; j++) { const a = base + s * w + j; this.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    if (cap) { const o = base + segs * w, k = col ? col(1, 0) : [1, 0, 0], q = curve(pts, 1), c = this.v(q[0], q[1], q[2], T.x, T.y, T.z, 0, 0, k[0] * 1.2, 0, k[2], 0); for (let j = 0; j < sides; j++) this.i.push(o + j, o + j + 1, c); }
    if (shape) this.smooth(base, w, segs); return this;
  }
  /** True normals for a displaced ring grid, welded across the seam. */
  smooth(base, w, segs) { const p = this.p, n = this.n, end = base + w * (segs + 1); for (let i = base * 3; i < end * 3; i++) n[i] = 0;
    const tri = (x, y, z) => { x *= 3; y *= 3; z *= 3; const ax = p[y] - p[x], ay = p[y + 1] - p[x + 1], az = p[y + 2] - p[x + 2], bx = p[z] - p[x], by = p[z + 1] - p[x + 1], bz = p[z + 2] - p[x + 2], a = ay * bz - az * by, b = az * bx - ax * bz, c = ax * by - ay * bx; for (const v of [x, y, z]) { n[v] += a; n[v + 1] += b; n[v + 2] += c; } };
    for (let s = 0; s < segs; s++) for (let j = 0; j < w - 1; j++) { const a = base + s * w + j; tri(a, a + 1, a + w); tri(a + 1, a + w + 1, a + w); }
    for (let s = 0; s <= segs; s++) { const i = (base + s * w) * 3, j = (base + s * w + w - 1) * 3; for (let k = 0; k < 3; k++) n[i + k] = n[j + k] = n[i + k] + n[j + k]; } for (let i = base; i < end; i++) { const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1; n[i * 3] /= l; n[i * 3 + 1] /= l; n[i * 3 + 2] /= l; } }
  /** Leaf blade that follows a curve: base at pts[0]. rect: atlas name. width in metres (full). side: unit vector across. fold: V shape of the blade. o.light, o.rnd, o.flut (at the tip), o.wilt; soft: normal to lean toward. */
  blade(rect, pts, width, { segs = 4, side = null, fold = 0.18, light = 1, light0 = null, rnd = 0.5, flut = 0.5, wilt = 0, soft = null, softK = 0.7, wide = true, v0 = 0, v1 = 1, mirror = false, sway = null } = {}) {
    const [ru, rv, rw, rh] = RECT[rect], base = this.count, n = wide ? 3 : 2; let S = side;
    for (let s = 0; s <= segs; s++) { const t = s / segs, p = curve(pts, t), a = curve(pts, Math.max(0, t - 0.03)), b = curve(pts, Math.min(1, t + 0.03)), d = norm3([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!S) S = norm3(Math.abs(d[1]) > 0.98 ? [1, 0, 0] : [-d[2], 0, d[0]]); let q = norm3(cross3(S, d)); if (!soft && q[1] < 0 && !side) { q = q.map((x) => -x); } const nn = soft ? norm3(lerp3(q[0] * soft[0] + q[1] * soft[1] + q[2] * soft[2] < 0 ? q.map((x) => -x) : q, soft, softK)) : q, l = light0 === null ? light : light0 + (light - light0) * t, h = width / 2;
      for (let j = 0; j < n; j++) { const e = n === 3 ? j - 1 : j * 2 - 1, lift = Math.abs(e) * fold * h * (n === 3 ? 1 : 0), x = e * h, m = norm3([nn[0] - S[0] * e * fold, nn[1] - S[1] * e * fold, nn[2] - S[2] * e * fold]); this.v(p[0] + S[0] * x + q[0] * lift, p[1] + S[1] * x + q[1] * lift, p[2] + S[2] * x + q[2] * lift, m[0], m[1], m[2], ru + rw * (0.5 + (mirror ? -e : e) * 0.5), rv + rh * (v0 + (v1 - v0) * t), l, rnd, flut * t * (0.6 + 0.4 * Math.abs(e)), wilt, sway ? sway(t) : this.sway); } }
    for (let s = 0; s < segs; s++) for (let j = 0; j < n - 1; j++) { const a = base + s * n + j; this.i.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } return this;
  }
  /** Flat card: centre c, half axes x and y (y points to the leaf tip). */
  card(rect, c, x, y, nrm, { light = 1, rnd = 0.5, flut = 0.5, wilt = 0, mirror = false, base = 0 } = {}) { const [ru, rv, rw, rh] = RECT[rect], o = this.count; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.v(c[0] + x[0] * a + y[0] * b, c[1] + x[1] * a + y[1] * b, c[2] + x[2] * a + y[2] * b, nrm[0], nrm[1], nrm[2], ru + rw * (0.5 + 0.5 * (mirror ? -a : a)), rv + rh * (0.5 + 0.5 * b), light, rnd, flut * (b > 0 ? 1 : base), wilt); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this; }
  done() { const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k), c = new Uint8Array(this.c.length); for (let i = 0; i < c.length; i++) c[i] = Math.max(0, Math.min(255, this.c[i] * 127.5)); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('uv', f(this.u, 2)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4, true)); if (this.s) g.setAttribute('aS', f(this.s, 2)); g.setIndex(new THREE.BufferAttribute(this.count > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  rect(n) { return RECT[n]; }
  get tris() { return this.i.length / 3; }
}
