// Five gates, all stone or flesh: a carved slab that sinks, tendons across the beast's throat, jaws of stone, a slab the vault is digesting, two sliding monoliths.
import * as THREE from 'three';
import { makeGate } from '../kit.js';
import { GATES } from '../plan.js';
import { merge, horn } from '../../sculpt/parts.js';
import { noise3, smoothstep, lerp, rng } from '../../core/util.js';
import { carve, rbox, smin, cap, reliefDepth } from './carve.js';
/** Like makeGate(), for several parts: [{ o, to: [dx, dy, dz], sx }]. sx: width left when open. */
function parted(ctx, name, s, parts, time) {
  const V = THREE.Vector3, g = { box: new THREE.Box3(new V(s.x - s.w / 2, s.y - 0.5, s.z - s.d / 2), new V(s.x + s.w / 2, s.y + s.h, s.z + s.d / 2)), isOpen: false, k: 0, t: 0, set(open, instant = false) { g.isOpen = open; g.t = open ? 1 : 0; if (instant) { g.k = g.t; place(); } } }; for (const p of parts) p.home = p.o.position.clone();
  const place = () => { const e = g.k * g.k * (3 - 2 * g.k), j = g.k > 0 && g.k < 1 ? Math.sin(g.k * 90) * 0.012 : 0; for (const p of parts) { p.o.position.set(p.home.x + p.to[0] * e + j, p.home.y + p.to[1] * e, p.home.z + p.to[2] * e); if (p.sx) p.o.scale.x = lerp(1, p.sx, e); p.o.updateMatrixWorld(true); } };
  ctx.onUpdate((dt) => { if (g.k === g.t) return; g.k = g.k < g.t ? Math.min(g.t, g.k + dt / time) : Math.max(g.t, g.k - dt / (time * 0.4)); place(); }); ctx.gates[name] = g; return g;
}
export function buildPortals(B, ctx) {
  const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, ctx.mats.get(mat)); m.castShadow = m.receiveShadow = true; const o = new THREE.Group(); o.add(m); o.position.set(x, y, z); ctx.root.add(o); return o; };
  const seams = (x, y, k = 2.4) => { const wy = y + 0.3 * noise3(x * 0.4, 1, 3), row = Math.floor(wy / k), fy = Math.abs(wy / k - row - 0.5), q = x / 2.9 + row * 0.41, fx = Math.abs(q - Math.floor(q) - 0.5); return 0.1 * (1 - Math.min(smoothstep(0, 0.06, 0.5 - fy), smoothstep(0, 0.05, 0.5 - fx))); };
  // the Coil, on a slab that sinks into the causeway
  { const G = GATES.wardIn, f = (x, y, z) => rbox(x, y, z, 0, 4.6, 0, 4.9, 4.75, 0.62, 0.16) + seams(x, y) + 0.05 * noise3(x, y, z) - (Math.abs(z) > 0.3 ? reliefDepth(2, x, y - 0.6, 7.8, 0.3) - 0.12 : 0); makeGate(ctx, 'wardIn', G, put(carve(f, [-5.2, -0.4, -1.1], [5.2, 9.7, 1.1], 0.15), 'stoneMv', G.x, G.y, G.z), { dist: -9.7, time: 3.4 }); }
  // flesh across the throat: two halves that tear apart
  { const G = GATES.wardOut, r = rng(31), P = []; for (const s of [-1, 1]) { const L = []; for (let i = 0; i < 9; i++) { const y = 0.3 + i * 1.08; L.push(horn([[s * 4.7, y + r.range(-0.5, 0.5), 0], [s * 3.2, y + r.range(-0.4, 0.4), 0.25], [s * 1.6, y + r.range(-0.5, 0.5), -0.2], [-s * 0.5, y + r.range(-0.6, 0.6), 0.1]], [0.5, 0.34, 0.26, 0.05], { sides: 8, segs: 14, ridges: 0.14 })); } for (let i = 0; i < 5; i++) { const x = s * (0.5 + i * 0.85); L.push(horn([[x, 9.2, 0.15], [x + r.range(-0.4, 0.4), 6, 0.3], [x + r.range(-0.4, 0.4), 3, 0.2], [x, -0.1, 0.1]], [0.36, 0.16, 0.14, 0.3], { sides: 7, segs: 16, ridges: 0.12 })); }
      const m = new THREE.PlaneGeometry(4.9, 9.2, 14, 22), p = m.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.3 * noise3(p.getX(i) * 1.1, p.getY(i) * 0.8, s)); m.translate(s * 2.4, 4.6, 0); m.computeVertexNormals(); const b = m.clone(); b.index.array.reverse(); b.computeVertexNormals(); L.push(m, b); const o = put(merge(L), 'kfleshM', G.x, G.y, G.z); P.push({ o, to: [s * 4.5, 0, 0], sx: 0.14 }); } parted(ctx, 'wardOut', G, P, 2.6); }
  // jaws of stone: teeth from above and below
  { const G = GATES.hallsOut, half = (up) => { const S = up ? 1 : -1, c = up ? 5.6 : 1.6, h = up ? 2 : 2; const f = (x, y, z) => { let d = rbox(x, y, z, 0, c, 0, 3.9, h, 0.48, 0.2); for (let i = 0; i < 6; i++) { const X = -3 + i * 1.2 + (up ? 0 : 0.1), e = c - S * h; d = smin(d, cap(x, y, z, X, e + S * 0.4, 0, X + 0.05, e - S * (0.75 - 0.12 * Math.abs(i - 2.5)), 0.1, 0.46, 0.07), 0.12); } return d + seams(x, y, 1.9) * 0.8 + 0.05 * noise3(x * 1.2, y * 1.2, z); }; return carve(f, [-4.2, up ? 2.2 : -0.7, -0.9], [4.2, up ? 7.9 : 5, 0.9], 0.13); }; parted(ctx, 'hallsOut', G, [{ o: put(half(true), 'stoneMv', G.x, G.y, G.z), to: [0, 4.9, 0] }, { o: put(half(false), 'stoneMv', G.x, G.y, G.z), to: [0, -4.9, 0] }], 2.6); }
  // a slab in its grooves, tendons over it
  { const G = GATES.cisternOut, f = (x, y, z) => rbox(x, y, z, 0, 2.4, 0, 3.05, 2.5, 0.34, 0.14) + seams(x, y, 1.7) + 0.05 * noise3(x, y, z) - (z > 0.1 ? reliefDepth(0, x, y - 0.3, 4.2, 0.16) : 0), g = put(carve(f, [-3.3, -0.4, -0.7], [3.3, 5.2, 0.8], 0.14), 'stoneMv', G.x, -5.62, G.z), L = []; for (let i = 0; i < 9; i++) { const x = -2.8 + i * 0.7; L.push(horn([[x, 4.8, 0.36], [x * 0.9 + Math.sin(i * 3) * 0.5, 3.4, 0.56], [x * 0.7 + Math.sin(i * 5) * 0.7, 1.7, 0.54], [x * 0.95, 0.05, 0.4]], [0.18, 0.1, 0.08, 0.15], { sides: 7, segs: 16, ridges: 0.12 })); } const m = new THREE.Mesh(merge(L), ctx.mats.get('kfleshM')); g.add(m); makeGate(ctx, 'cisternOut', G, g, { dist: 4.75, time: 3.2 }); }
  // two monoliths, half a beast on each
  { const G = GATES.throneIn, P = []; for (const s of [-1, 1]) { const f = (x, y, z) => { const X = x + s * 2.08; return rbox(x, y, z, 0, 4.6, 0, 2.06, 4.7, 0.6, 0.2) + seams(X + 9, y) + 0.05 * noise3(X, y, z) - (Math.abs(z) > 0.3 ? reliefDepth(1, X, y - 0.5, 7.6, 0.3) - 0.12 : 0); }; P.push({ o: put(carve(f, [-2.4, -0.4, -1.1], [2.4, 9.6, 1.1], 0.15), 'stoneMv', s * 2.08, G.y, G.z), to: [s * 4.05, 0, 0] }); } parted(ctx, 'throneIn', G, P, 4); }
}
