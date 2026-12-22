// The landmark of the arena: a 57 m enthroned tyrant king straddling the north gate, and the world-tree that grew through him.
// Static geometry in world space. Attribute bake.y marks what turns molten when the heart wakes (eyes, throat, chest).
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { horn, spike } from '../sculpt/parts.js';
import { rng, fbm3, noise3, ridge3, clamp, smoothstep, lerp } from '../core/util.js';
import { L } from './layout.js';
import { M4 } from './kit.js';
import { still, colored } from './forms.js';

const OZ = L.court.z1, STONE = new THREE.Color(0x2b3132), DEEP = new THREE.Color(0x0b0e0f), IVORY = new THREE.Color(0x5d594a), BARK = new THREE.Color(0x2a211a), BARK_D = new THREE.Color(0x0d0a08), MOSS = new THREE.Color(0x1d3a1c);
/** Adds bake = (0, heat(x,y,z)). */
function heat(g, fn) { const p = g.attributes.position, b = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) b[i * 2 + 1] = fn(p.getX(i), p.getY(i), p.getZ(i)); g.setAttribute('bake', new THREE.BufferAttribute(b, 2)); return g; }
const ell = (x, y, z, c, r) => Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]);

/** Local space: origin on the threshold of the north gate, +Z toward the player. */
function king() {
  const s = new Sculpt({ cell: 0.52 }), r = 'root';
  // Throne: two carved blocks, a seat slab over the passage.
  s.box(r, [11.6, 6.4, -6.5], [5.2, 6.8, 6.4], 0.3, { k: 0.1 }).box(r, [-11.6, 6.4, -6.5], [5.2, 6.8, 6.4], 0.3, { k: 0.1 }).box(r, [0, 10.7, -5.2], [16.6, 2.5, 6.6], 0.35, { k: 0.2 });
  // Trunk of the body: narrow waist, deep keeled chest, hunched shoulders.
  s.ellipsoid(r, [0, 15.6, -4], [7.6, 3.8, 5.4], { k: 1.2 }).limb(r, [0, 16, -4.4], [0, 23.5, -5], 5.2, 5.0, { k: 1.4 }).ellipsoid(r, [0, 26.4, -3.9], [7.8, 5.6, 5.2], { k: 1.6 }).ellipsoid(r, [0, 25.4, -0.6], [3.2, 5.4, 2.8], { k: 1.2 });
  s.sym((x) => { const down = x > 0; // the right-hand side (his left) has slumped
    s.limb(r, [x * 4.8, 15.2, -2.6], [x * 10.2, 14.9, 6.2], 3.7, 2.9, { k: 0.8 }).ellipsoid(r, [x * 10.3, 14.5, 6.8], [2.9, 2.7, 2.9], { k: 0.6 }).limb(r, [x * 10.3, 13.6, 6.6], [x * 10.4, 3.4, 3.4], 2.7, 2.0, { k: 0.5 }).limb(r, [x * 10.3, 11, 6.2], [x * 10.35, 7, 3.6], 2.4, 2.3, { k: 0.8 });
    s.ellipsoid(r, [x * 10.3, 1.7, 4.6], [3.4, 2.3, 4.0], { k: 0.8 }); for (const a of [-1, 0, 1]) { s.limb(r, [x * 10.3 + a * 1.8, 1.7, 7.0], [x * 10.3 + a * 2.5, 1.1, 9.6], 1.2, 0.85, { k: 0.4 }); s.attach('skin', r, horn([[x * 10.3 + a * 2.5, 1.3, 9.5], [x * 10.3 + a * 2.7, 1.5, 10.7], [x * 10.3 + a * 2.8, 0.05, 11.7]], [0.72, 0.5, 0.02], { sides: 7, segs: 7 }), { color: IVORY }); }
    const sh = down ? 28.2 : 29.8, el = down ? [x * 13.4, 18.8, -1.4] : [x * 13.0, 20.6, 0.4];
    s.ellipsoid(r, [x * 8.8, sh, -3.8], [3.9, 3.4, 3.9], { k: 1.0 }).limb(r, [x * 10.2, sh - 0.6, -3.6], el, 2.5, 1.9, { k: 0.6 }).limb(r, el, [x * 10.6, 17.9, 7.4], 2.0, 1.35, { k: 0.5 }).ellipsoid(r, [x * 10.5, 17.9, 8.6], [2.0, 1.0, 1.9], { k: 0.4 });
    for (let i = 0; i < 4; i++) { const X = x * (8.8 + i * 1.15), b = [X, 17.7, 9.6], t = [X * 1.01, 15.2 - (i % 2) * 0.5, 11.0 - Math.abs(i - 1.5) * 0.3]; s.limb(r, [x * (9.4 + i * 0.75), 18.1, 8.6], b, 0.72, 0.6, { k: 0.3 }).limb(r, b, t, 0.6, 0.42, { k: 0.2 }); s.attach('skin', r, horn([t, [t[0], t[1] - 1.6, t[2] + 0.25], [t[0], t[1] - 3.1, t[2] - 0.5]], [0.46, 0.34, 0.01], { sides: 6, segs: 6 }), { color: IVORY }); }
    for (let i = 0; i < 3; i++) s.attach('skin', r, horn([[x * (8.2 + i * 1.7), sh + 2.6 - i * 0.9, -4 - i * 0.3], [x * (9.4 + i * 2.2), sh + 5.6 - i * 1.0, -5.2], [x * (9.0 + i * 3.0), sh + 8.6 - i * 1.7, -4.2 + i]], [1.15 - i * 0.15, 0.85, 0.03], { sides: 7, segs: 9, ridges: 0.08 }), { color: 0x2e2c27 }); });
  // Neck and skull: bowed, jaws wide open for the water.
  s.limb(r, [0, 29.4, -4], [0, 34.6, -1.4], 3.7, 2.9, { k: 1.2 }).ellipsoid(r, [0, 37.4, 0], [3.7, 3.2, 3.9], { k: 0.9 }).box(r, [0, 36.7, 4.9], [2.05, 1.35, 4.0], 0.6, { k: 0.8, rot: [0.16, 0, 0] }).ellipsoid(r, [0, 37.6, 4.2], [0.8, 0.9, 3.8], { k: 0.6, rot: [0.16, 0, 0] });
  s.limb(r, [0, 34.4, 0.4], [0, 31.4, 5.0], 2.5, 1.5, { k: 0.7 }).limb(r, [0, 31.4, 5.0], [0, 30.7, 6.6], 1.5, 1.05, { k: 0.4 });
  s.sym((x) => { s.limb(r, [x * 1.3, 38.7, 4.6], [x * 3.5, 39.7, 0.6], 0.75, 1.05, { k: 0.45 }).limb(r, [x * 3.5, 39.7, 0.6], [x * 4.0, 38.0, -2.4], 1.0, 0.8, { k: 0.5 }).limb(r, [x * 2.6, 36.2, 3.4], [x * 4.3, 35.6, 0.4], 0.7, 0.95, { k: 0.5 }); s.ellipsoid(r, [x * 2.55, 37.9, 2.95], [0.95, 0.7, 1.1], { carve: true, k: 0.25, rot: [0, x * 0.6, x * 0.4] }).ellipsoid(r, [x * 0.8, 36.9, 8.9], [0.4, 0.45, 0.9], { carve: true, k: 0.2 }); });
  s.box(r, [0, 33.9, 5.3], [1.45, 1.15, 4.0], 0.4, { carve: true, k: 0.4, rot: [0.42, 0, 0] });
  // The wound in the chest where the tree went in.
  s.ellipsoid(r, [0.4, 25.2, 2.3], [2.0, 4.3, 2.6], { carve: true, k: 0.7, rot: [0, 0, 0.14] }).ellipsoid(r, [0, 20.4, 1.2], [1.1, 2.6, 1.6], { carve: true, k: 0.6 });
  s.displace((x, y, z) => { const ax = Math.abs(x), chest = y > 20 && y < 31 && z > -2 ? 1 : 0, ribs = chest * smoothstep(1.6, 2.6, ax) * smoothstep(7.6, 6.4, ax); const strata = -0.10 * smoothstep(0.8, 1, Math.sin(y * 1.9 + ax * 0.5)) * (1 - ribs); return ribs * (0.42 * Math.sin(y * 2.5 + ax * 1.1) - 0.1) + strata + fbm3(x * 0.42, y * 0.42, z * 0.42, 4) * 0.34 - 0.5 * smoothstep(0.87, 0.97, ridge3(x * 0.14, y * 0.14, z * 0.14, 3)); }, 0.9);
  for (let i = 0; i < 9; i++) for (const x of [-1, 1]) { const t = i / 8, z = 8.5 - t * 6.0, X = x * lerp(1.25, 2.0, t), y = 36.1 - (8.5 - z) * -0.16; s.attach('skin', r, spike([X, y - 0.3, z], [X * 1.02, y - [2.3, 1.7, 2.7, 1.6, 2.1, 1.4, 1.7, 1.2, 1][i], z - 0.2], 0.36), { color: IVORY }); if (i < 7) s.attach('skin', r, spike([X * 0.8, 31.9 + t * 2.0, 6.6 - t * 5.2], [X * 0.86, 33.3 + t * 2.0 + (i % 2) * 0.4, 6.9 - t * 5.2], 0.3), { color: IVORY }); }
  // Crown: one horn closes into a ring, the other is snapped off.
  const ring = [[-2.8, 39.6, -0.6], [-7.6, 41.4, -2.2], [-10.6, 46.6, -2.8], [-9.4, 52.6, -2.6], [-4.6, 56.6, -2.2], [0.6, 57.2, -1.8]], stub = [[2.8, 39.6, -0.6], [7.4, 41.2, -2.2], [10.2, 45.6, -2.8], [10.4, 49.6, -2.8]];
  s.attach('skin', r, horn(ring, [2.0, 2.15, 1.9, 1.45, 0.85, 0.03], { sides: 10, segs: 44, ridges: 0.09 }), { color: 0x35322b }); s.attach('skin', r, horn(stub, [2.0, 2.15, 1.95, 1.4], { sides: 10, segs: 24, ridges: 0.09 }), { color: 0x35322b });
  for (const x of [-1, 1]) { s.attach('skin', r, horn([[x * 3.2, 38.6, -1.8], [x * 5.8, 38.4, -4], [x * 7.0, 36.2, -4.4]], [0.95, 0.7, 0.03], { sides: 7, segs: 9, ridges: 0.08 }), { color: 0x2e2c27 }); s.attach('skin', r, horn([[x * 1.3, 40, -1], [x * 2.0, 43, -2.6], [x * 1.7, 45.6, -2.4]], [0.75, 0.55, 0.02], { sides: 7, segs: 8 }), { color: 0x2e2c27 }); }
  const g = still(s, (i, c) => { c.copy(STONE).lerp(DEEP, clamp((1 - i.ao) * 1.35 + 0.18 - fbm3(i.x * 0.22, i.y * 0.22, i.z * 0.22, 3) * 0.55)); c.lerp(MOSS, clamp(smoothstep(0.35, 0.85, i.ny) * 0.75 + 0.35 * smoothstep(0.35, 0.7, noise3(i.x * 0.3, i.y * 0.12, i.z * 0.3)))); return c; });
  return heat(g, (x, y, z) => { const ax = Math.abs(x); let h = clamp(1.7 - ell(x, y, z, [0.4, 25.2, 1.3], [2.1, 4.4, 2.9]) * 1.45) * 1.25; h = Math.max(h, clamp(1.6 - ell(ax, y, z, [2.35, 37.9, 2.6], [0.95, 0.72, 1.1]) * 1.3) * 1.9, clamp(1.7 - ell(x, y, z, [0, 33.9, 3.9], [1.7, 1.7, 3.8]) * 1.4) * 0.9 * step(z, 8), clamp(1.4 - ell(x, y, z, [0, 20.4, 0.8], [1.2, 2.8, 1.9]) * 1.2) * 0.8); return h; });
}
const step = (a, b) => (a < b ? 1 : 0);

/** The world-tree: two trunks around the idol that join above his head. Leans west. Returns { trunk, tips }. */
function worldTree() {
  const s = new Sculpt({ cell: 1.05 }), b = 'root', T = (p, k = 1.4) => { for (let i = 0; i < p.length - 1; i++) s.limb(b, p[i].slice(0, 3), p[i + 1].slice(0, 3), p[i][3], p[i + 1][3], { k }); };
  T([[-24, -4, -15, 5.4], [-21.5, 12, -16, 4.4], [-28.5, 30, -17, 4.0], [-29, 50, -17, 3.8], [-23, 69, -16, 3.6], [-13, 82, -15.5, 3.5], [-5, 89, -15, 3.6]]); T([[20.5, -4, -14, 3.5], [19, 12, -15, 2.8], [25.5, 28, -16.5, 2.6], [25.4, 48, -16.5, 2.5], [18.5, 67, -16, 2.5], [9, 80, -15.5, 2.6], [0.6, 87, -15, 3.0]]);
  for (const [x, z, k] of [[-33, -17, 1], [-31, -8, 0.8], [28, -17, 0.8], [26, -8, 0.6]]) T([[x * 0.68, 14 * k, -15, 2.4 * k], [x * 0.86, 5 * k, (z - 15) / 2, 1.9 * k], [x * 1.08, -2, z, 1.4 * k]], 1.6);
  const tips = [], limb = (x, y, z, r, mx = 0.5, my = 0.5) => { const a = [-2.2 + Math.sign(x) * 1.4, 87, -15], m = [lerp(a[0], x, mx), lerp(a[1], y, my) + 2, lerp(a[2], z, 0.45)]; T([[...a, r], [...m, r * 0.72], [x, y, z, r * 0.34]], 1); tips.push([x, y, z], [lerp(m[0], x, 0.55), lerp(m[1], y, 0.55) + 1, lerp(m[2], z, 0.55)]); const R = rng(Math.round(x * 7 + z)); for (let i = 0; i < 2; i++) { const t = R.range(0.3, 0.75), o = [lerp(m[0], x, t), lerp(m[1], y, t), lerp(m[2], z, t)], e = [o[0] + R.range(-9, 9), o[1] + R.range(3, 9), o[2] + R.range(-8, 8)]; T([[...o, r * 0.36], [...e, r * 0.15]], 0.6); tips.push(e); } };
  limb(-46, 86, 2, 2.4, 0.5, 0.75); limb(-40, 104, -18, 2.2); limb(-26, 102, 14, 2.1); limb(-10, 116, -8, 2.2); limb(9, 110, 8, 1.9); limb(31, 100, -12, 1.9); limb(35, 86, 6, 1.6, 0.5, 0.7); limb(13, 104, -28, 1.7); limb(-30, 88, -34, 1.9, 0.5, 0.7); limb(-15, 98, 24, 1.8, 0.5, 0.8);
  s.displace((x, y, z) => { const a = Math.atan2(z + 15, x - Math.sign(x) * 22); return 0.42 * Math.sin(a * 7 + y * 0.22 + noise3(x * 0.12, y * 0.06, z * 0.12) * 5) + 0.35 * noise3(x * 0.4, y * 0.16, z * 0.4); }, 0.8);
  return { tips, trunk: still(s, (i, c) => c.copy(BARK).lerp(BARK_D, clamp((1 - i.ao) * 1.1 + 0.35 - fbm3(i.x * 0.3, i.y * 0.08, i.z * 0.3, 3) * 0.7)).lerp(MOSS, clamp(smoothstep(0.2, 0.9, i.ny) * 0.8 + 0.3 * smoothstep(0.2, 0.6, noise3(i.x * 0.16, i.y * 0.1, i.z * 0.16))))) };
}
/** Root tube with bark noise. pts: [x,y,z] world-local, r0 -> r1. */
export function root(pts, r0, r1, seed = 1, { sides = 8, segs = 26 } = {}) {
  const g = horn(pts, (t) => lerp(r0, r1, t) * (1 + 0.14 * Math.sin(t * 23 + seed)), { sides, segs }), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const d = fbm3(p.getX(i) * 0.5 + seed, p.getY(i) * 0.5, p.getZ(i) * 0.5, 3) * r0 * 0.34; p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } g.computeVertexNormals();
  return colored(g, (x, y, z, c) => c.copy(BARK).lerp(BARK_D, clamp(0.45 - noise3(x * 0.6, y * 0.4, z * 0.6) * 0.5)).lerp(MOSS, 0.55 * smoothstep(0, 0.5, noise3(x * 0.3 + 4, y * 0.3, z * 0.3))));
}

/** The great root arches, relative to the threshold: [points, r0, r1, sides, segments]. */
const ARCHES = [[[[-25, 26, -15], [-30, 37, 2], [-37, 32, 20], [-42.4, 17, 33], [-45, 2, 41]], 2.1, 1.5, 10, 40], [[[-24, 14, -15], [-29, 21, -4], [-35, 17.5, 5], [-38.6, 6, 8], [-41, -1, 10]], 1.3, 0.8, 8, 28], [[[23.5, 22, -15], [27, 30.5, -3], [32.4, 29.6, 8], [37, 24, 16]], 1.45, 0.5, 9, 28]];
/** Placement of the king: scaled up, pushed back a little so the lane in front of his feet stays wide. */
export const KING = { k: 1.2, z: OZ - 1.2 };
/** Adds everything to the kit. Returns { tips } branch ends and { hang } points under the arches, both in world space. */
export function buildColossus(kit) {
  const at = M4([0, 0, OZ]), on = M4([0, 0, KING.z], [0, 0, 0], KING.k); kit.add('idol', 'king', king(), on); const tree = worldTree(); kit.add('worldtree', 'worldtree', tree.trunk, at);
  // Roots that hold him down (in his own space).
  for (const [p, a, b] of [[[[-19, 31, -13], [-12, 33, -4], [-7.4, 28.6, 1.6], [-6.4, 21, 1.4], [-7.6, 15.6, 3.6], [-5.4, 10, 1.8]], 1.0, 0.5], [[[16.6, 29, -13], [9.6, 32.4, -3.4], [4.6, 29, 2.0], [2.2, 24, 1.8], [4.6, 18.6, 1.6], [6.6, 15, 4]], 0.85, 0.35], [[[-19, 22, -13], [-17.4, 20, -1], [-13.6, 14, 4.6], [-14.4, 6, 4.2], [-15.4, -0.5, 5.4]], 1.0, 0.7], [[[16.4, 20, -13], [16.4, 16, -1], [14.0, 9, 4.6], [14.6, -0.4, 3.6]], 0.8, 0.5]]) kit.add('root', 'kingroots', root(p, a, b, a * 31), on);
  const hang = []; ARCHES.forEach(([p, a, b, sides, segs], q) => { kit.add('root', 'arches', root(p, a, b, q * 2 + 3, { sides, segs }), at); const c = new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))); for (let i = 0; i < 11; i++) { const t = 0.2 + i * 0.065, v = c.getPoint(t); hang.push([v.x, v.y - lerp(a, b, t) * 0.7, v.z + OZ, q]); } });
  kit.add('root', 'arches', root([[-32, 34.4, 9], [-25, 29, 15], [-23.4, 22, 19], [-25, 16.4, 21]], 0.55, 0.12, 9, { sides: 6, segs: 18 }), at); kit.add('root', 'arches', root([[-38, 30.6, 22], [-33, 25, 27], [-32, 19, 28.4]], 0.5, 0.1, 11, { sides: 6, segs: 14 }), at);
  // Low roots along the walls.
  for (const [p, a, b] of [[[[-24, 4, -2], [-27, 1.6, 1.0], [-32, 0.3, 2.8], [-38.6, 0.2, 10.4], [-40.8, 0.1, 17]], 0.9, 0.3], [[[21, 4, -1], [25, 1.3, 1.0], [30.6, 0.2, 2.8], [36, 0.1, 7.4]], 0.7, 0.25]]) kit.add('root', 'arches', root(p, a, b, a * 17), at);
  return { tips: tree.tips.map((t) => [t[0], t[1], t[2] + OZ]), hang };
}
