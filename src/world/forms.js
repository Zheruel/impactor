// Sculpted shapes used by the level: idols, skulls, fossil bones, trees, leaves, chains. All static geometry with colours painted in.
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { horn, spike, shard, place } from '../sculpt/parts.js';
import { rng, fbm3, noise3, ridge3, clamp, smoothstep, lerp, TAU } from '../core/util.js';

const still = (s, paint) => { const g = s.build({ paint, skinned: false }).geometry; g.clearGroups(); return g; };
const BONE = new THREE.Color(0xd8c7a2), BONE_D = new THREE.Color(0x5a4430), STONE = new THREE.Color(0x857a68), STONE_D = new THREE.Color(0x2c2a24), GOLD = new THREE.Color(0xc8893a), CHAR = new THREE.Color(0x181214);
const bonePaint = (sc = 1) => (i, c) => { const n = fbm3(i.x * 0.9 / sc, i.y * 0.9 / sc, i.z * 0.9 / sc, 3); return c.copy(BONE).lerp(BONE_D, clamp(0.28 - n * 0.7 + (1 - i.ao) * 0.9)); };

/** Colossal horned skull that crowns the temple gate. Faces +Z, about 11 m wide, teeth reach down to y = -1.6. */
export function greatSkull() {
  const s = new Sculpt({ cell: 0.23 }), r = 'root';
  s.ellipsoid(r, [0, 4.6, -1.6], [3.5, 2.9, 3.2], { k: 0.9 }).ellipsoid(r, [0, 3.2, 2.2], [2.3, 1.9, 4.0], { k: 1 }).box(r, [0, 2.3, 3.6], [1.9, 1.2, 2.9], 0.7, { k: 0.8 }).ellipsoid(r, [0, 4.4, 3.2], [1.0, 0.8, 3.0], { k: 0.8 });
  s.sym((x) => { s.limb(r, [x * 1.1, 5.0, 3.4], [x * 3.1, 6.4, 0.2], 0.55, 0.85, { k: 0.5 }).limb(r, [x * 3.1, 6.4, 0.2], [x * 3.7, 5.2, -2.2], 0.8, 0.7, { k: 0.5 }).limb(r, [x * 2.2, 2.6, 2.6], [x * 4.3, 2.3, -0.4], 0.6, 0.72, { k: 0.5 }).limb(r, [x * 4.3, 2.3, -0.4], [x * 3.9, 4.6, -2.2], 0.72, 0.6, { k: 0.5 }).limb(r, [x * 3.4, 2.0, -1.2], [x * 3.0, 0.4, -1.6], 0.8, 0.5, { k: 0.5 });
    s.limb(r, [x * 1.7, 1.5, 0.6], [x * 1.35, 1.3, 6.1], 0.55, 0.5, { k: 0.4 }); s.ellipsoid(r, [x * 2.55, 4.4, 1.35], [1.15, 0.95, 1.35], { carve: true, k: 0.35, rot: [0, x * 0.5, x * 0.35] }).ellipsoid(r, [x * 1.9, 3.1, 3.7], [0.75, 0.65, 0.95], { carve: true, k: 0.3 }).ellipsoid(r, [x * 0.72, 3.5, 6.2], [0.42, 0.62, 0.9], { carve: true, k: 0.25, rot: [0.4, 0, 0] }).ellipsoid(r, [x * 3.3, 3.6, -0.8], [0.9, 0.7, 0.7], { carve: true, k: 0.3 }); });
  s.ellipsoid(r, [0, -0.4, 1.4], [1.35, 2.2, 5], { carve: true, k: 0.4 }); s.displace((x, y, z) => fbm3(x * 0.8, y * 0.8, z * 0.8, 4) * 0.16 - 0.16 * smoothstep(0.86, 0.97, ridge3(x * 0.5, y * 0.5, z * 0.5, 2)), 0.32);
  const g = [0x9c7c58]; s.sym((x) => { for (const [p, w] of [[[[2.6, 6.8, -0.9], [5.4, 8.6, -1.2], [7.2, 11.4, 0.4], [6.7, 14.0, 2.2]], 0.95], [[[3.6, 5.2, -1.8], [6.6, 5.4, -1.8], [8.6, 7.2, -0.4], [8.9, 9.2, 1.4]], 0.72], [[[1.0, 6.9, -1.2], [1.9, 9.2, -2.2], [2.3, 11.2, -1.8]], 0.5], [[[4.2, 2.4, -0.6], [6.2, 1.4, 0.4], [6.9, 2.0, 2.0]], 0.5]]) s.attach('skin', r, horn(p.map((q) => [q[0] * x, q[1], q[2]]), [w, w * 0.78, w * 0.5, 0.03], { sides: 9, segs: 18, ridges: 0.09 }), { color: g[0] });
    for (let i = 0; i < 8; i++) { const t = i / 7, z = 6.3 - t * 6.2, l = [2.1, 2.9, 2.3, 3.0, 2.2, 2.5, 1.8, 1.4][i], X = x * lerp(1.15, 1.85, t); s.attach('skin', r, horn([[X, 1.6, z], [X * 1.08, 1.4 - l * 0.55, z + 0.12], [X * 0.98, 1.4 - l, z - 0.45]], [0.36, 0.3, 0.02], { sides: 7, segs: 6 }), { color: 0xe8d2a8 }); } });
  for (const x of [-0.42, 0.42]) s.attach('skin', r, horn([[x, 1.7, 6.6], [x * 1.1, 0.6, 6.95], [x, -0.6, 6.5]], [0.34, 0.27, 0.02], { sides: 7, segs: 6 }), { color: 0xe8d2a8 }); return still(s, bonePaint(1.6));
}

/** Enthroned tyrant idol, 19 m tall with horns, holding a fire bowl at (0, 7.6, 4.1). Faces +Z. */
export function idol() {
  const s = new Sculpt({ cell: 0.32 }), r = 'root';
  s.box(r, [0, 0.9, 0.4], [5.0, 0.9, 5.2], 0.12, { k: 0.05 }).box(r, [0, 2.4, -0.6], [4.3, 0.8, 3.8], 0.12, { k: 0.05 });
  s.limb(r, [0, 4.6, -0.4], [0, 10.4, -0.8], 2.7, 2.35, { k: 0.6 }).ellipsoid(r, [0, 10.0, 0.1], [2.9, 2.0, 1.9], { k: 0.4 }).limb(r, [0, 10.8, -0.7], [0, 13.6, 0.3], 1.9, 1.5, { k: 0.5 });
  s.sym((x) => { s.ellipsoid(r, [x * 2.9, 4.9, 0.7], [1.6, 2.0, 2.7], { k: 0.25 }).limb(r, [x * 3.1, 4.6, 2.9], [x * 3.1, 2.4, 3.3], 0.95, 0.8, { k: 0.2 }).box(r, [x * 3.1, 2.1, 4.1], [1.05, 0.5, 1.5], 0.2, { k: 0.15 }); for (let i = -1; i <= 1; i++) s.limb(r, [x * 3.1 + i * 0.7, 2.0, 5.2], [x * 3.1 + i * 0.85, 1.7, 6.3], 0.42, 0.16, { k: 0.08 });
    s.ellipsoid(r, [x * 3.0, 10.6, -0.2], [1.25, 1.35, 1.4], { k: 0.25 }).limb(r, [x * 3.3, 10.2, 0.2], [x * 2.9, 7.6, 1.8], 0.85, 0.7, { k: 0.2 }).limb(r, [x * 2.9, 7.6, 1.8], [x * 1.4, 7.0, 3.9], 0.72, 0.5, { k: 0.15 }); for (let i = 0; i < 3; i++) s.limb(r, [x * (1.35 - i * 0.2), 6.85 + i * 0.35, 4.0], [x * (0.9 - i * 0.2), 6.7 + i * 0.35, 5.2 - i * 0.1], 0.28, 0.1, { k: 0.06 });
    s.limb(r, [x * 0.75, 15.5, 2.7], [x * 1.6, 15.7, 0.7], 0.42, 0.55, { k: 0.15 }).ellipsoid(r, [x * 1.35, 14.75, 1.95], [0.5, 0.42, 0.6], { carve: true, k: 0.12 }).ellipsoid(r, [x * 0.42, 14.3, 4.75], [0.18, 0.26, 0.4], { carve: true, k: 0.1 }); });
  s.ellipsoid(r, [0, 14.5, 0.8], [1.75, 1.45, 1.9], { k: 0.4 }).box(r, [0, 14.2, 3.1], [1.05, 0.75, 1.8], 0.35, { k: 0.3 }).limb(r, [0, 12.9, 1.2], [0, 11.9, 3.7], 1.0, 0.62, { k: 0.25 }).box(r, [0, 12.75, 3.3], [0.62, 0.5, 1.7], 0.2, { carve: true, k: 0.2, rot: [0.24, 0, 0] });
  s.ellipsoid(r, [0, 7.0, 4.1], [1.75, 0.95, 1.55], { k: 0.12 }).ellipsoid(r, [0, 7.8, 4.1], [1.4, 0.85, 1.2], { carve: true, k: 0.05 });
  // Carved strata, belly plates and scale rows.
  s.displace((x, y, z) => { const belly = Math.abs(x) < 1.7 && z > 0.6 && y > 4 && y < 12 ? 1 : 0; const band = y > 3.2 && y < 13.5 ? 1 : 0.3; return -0.09 * belly * smoothstep(0.6, 1, Math.sin(y * 5.2)) - 0.06 * band * (1 - belly) * smoothstep(0.82, 1, Math.sin(y * 2.6 + Math.abs(x) * 1.4)) + fbm3(x * 0.8, y * 0.8, z * 0.8, 3) * 0.09 - 0.14 * smoothstep(0.88, 0.97, ridge3(x * 0.32, y * 0.32, z * 0.32, 2)); }, 0.3);
  s.sym((x) => { for (const [p, w] of [[[[1.3, 15.6, 0.3], [3.2, 16.6, -0.3], [4.3, 18.4, 0.2], [3.7, 20.4, 1.2]], 0.62], [[[1.7, 14.6, -0.2], [3.3, 14.5, -0.4], [4.2, 13.3, 0.6]], 0.42]]) s.attach('skin', r, horn(p.map((q) => [q[0] * x, q[1], q[2]]), [w, w * 0.8, 0.03], { sides: 8, segs: 14, ridges: 0.1 }), { color: 0x9a7a58 });
    for (let i = 0; i < 6; i++) { const z = 4.6 - i * 0.5, X = x * (0.72 + i * 0.05); s.attach('skin', r, spike([X, 13.6, z], [X * 1.05, 12.75 - (i % 2) * 0.25, z + 0.05], 0.17), { color: 0xd8bd8e }); s.attach('skin', r, spike([X * 0.72, 12.0 + i * 0.2, z - 0.85], [X * 0.78, 12.75 + i * 0.18, z - 0.7], 0.14), { color: 0xd8bd8e }); } });
  // Eclipse halo behind the head: a disc of rays.
  for (let i = 0; i < 15; i++) { const a = -0.62 + (i / 14) * (Math.PI + 1.24), l = i % 2 ? 1.7 : 2.7; s.attach('skin', r, horn([[Math.cos(a) * 3.1, 13.6 + Math.sin(a) * 3.1, -1.6], [Math.cos(a + 0.05) * (3.1 + l * 0.5), 13.6 + Math.sin(a + 0.05) * (3.1 + l * 0.5), -1.6], [Math.cos(a + 0.16) * (3.1 + l), 13.6 + Math.sin(a + 0.16) * (3.1 + l), -1.5]], [0.5, 0.34, 0.03], { sides: 5, segs: 5, flat: 0.5 }), { color: 0x7a5a3c }); }
  { const t = new THREE.TorusGeometry(3.0, 0.42, 6, 30); t.deleteAttribute('uv'); place(t, [0, 13.6, -1.6]); s.attach('skin', r, t, { color: 0x7a5a3c }); }
  return still(s, (i, c) => { c.copy(STONE).lerp(STONE_D, clamp((1 - i.ao) * 1.3 + 0.25 - fbm3(i.x * 0.5, i.y * 0.5, i.z * 0.5, 3) * 0.5)); if (i.y > 6 && i.y < 8.4 && i.z > 2.8 && Math.abs(i.x) < 1.9) c.lerp(GOLD, 0.55); if (i.ny > 0.6 && i.y < 12) c.multiplyScalar(1.15); c.lerp(new THREE.Color(0x5a0e08), clamp(0.6 * smoothstep(13.4, 11.2, i.y) * smoothstep(1.4, 0.2, Math.abs(i.x)) * smoothstep(0.5, 1.6, i.z) * smoothstep(0.35, 0.65, noise3(i.x * 3, i.y * 0.25, 4) * 0.5 + 0.5))); return c; });
}

/** Small predator skull for walls and heaps. Faces +Z, about 1.15 m wide. */
export function smallSkull() {
  const s = new Sculpt({ cell: 0.15 }), r = 'root'; s.ellipsoid(r, [0, 0.1, -0.1], [0.44, 0.4, 0.42], { k: 0.12 }).box(r, [0, -0.06, 0.42], [0.24, 0.18, 0.42], 0.12, { k: 0.16 });
  s.sym((x) => { s.limb(r, [x * 0.2, 0.25, 0.5], [x * 0.45, 0.32, 0.05], 0.08, 0.11, { k: 0.06 }).limb(r, [x * 0.26, -0.12, 0.4], [x * 0.52, -0.12, -0.05], 0.08, 0.1, { k: 0.06 }); s.ball(r, [x * 0.33, 0.12, 0.27], 0.17, { carve: true, k: 0.05 }).ball(r, [x * 0.12, 0.02, 0.86], 0.075, { carve: true, k: 0.03 }); s.attach('skin', r, spike([x * 0.38, 0.36, -0.05], [x * 0.62, 0.72, -0.2], 0.1, { sides: 5, segs: 3 }), { color: 0x9c7c58 }); });
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.085, z = 0.84 - Math.abs(i - 2.5) * 0.1; s.attach('skin', r, spike([x * 1.25, -0.18, z], [x * 1.3, -0.42 - (i % 2) * 0.05, z], 0.05, { sides: 4, segs: 1 }), { color: 0xe8d2a8 }); } return still(s, bonePaint(0.4));
}
/** Fossil vertebra with a tall neural spine, 4.6 m long along Z. Rib sockets at (+-1.3, -0.3). */
export function vertebra() {
  const s = new Sculpt({ cell: 0.32 }), r = 'root'; s.limb(r, [0, 0, -1.7], [0, 0, 1.7], 1.25, 1.35, { k: 0.4 }).ellipsoid(r, [0, 0, 0], [1.05, 1.05, 1.2], { k: 0.6 }).box(r, [0, 3.0, -0.5], [0.24, 2.6, 0.85], 0.2, { k: 0.7, rot: [-0.22, 0, 0] }).ellipsoid(r, [0, 5.4, -1.1], [0.42, 0.5, 0.95], { k: 0.4 });
  s.sym((x) => s.limb(r, [x * 0.6, 0.5, 0], [x * 2.5, 1.1, -0.5], 0.62, 0.34, { k: 0.5 }).ellipsoid(r, [x * 1.45, 0, 0.9], [0.45, 0.55, 0.55], { carve: true, k: 0.3 })); s.displace((x, y, z) => fbm3(x, y, z, 3) * 0.12, 0.12); return still(s, bonePaint(1.4));
}
/** One rib of the colossus as a tapered flat tube. Path in the XY plane from the spine down to the canal. broken cuts it short. */
export function rib(seed, { broken = 0, sweep = 0 } = {}) {
  const r = rng(seed), k = 1 - broken, full = [[1.2, 19.9, 0], [6.4, 20.6, -0.3], [11.0, 16.6, -0.5], [12.3, 10.4, -0.2], [11.0, 4.0, 0.4], [8.7, -2.9, 1.0]]; const cv = new THREE.CatmullRomCurve3(full.map((p) => new THREE.Vector3(p[0], p[1], p[2] + sweep * (1 - p[1] / 20))));
  const pts = []; for (let i = 0; i <= 7; i++) pts.push(cv.getPointAt((i / 7) * k)); const g = horn(pts, (t) => { const u = t * k; return (0.95 - 0.35 * u + 0.22 * Math.sin(u * 9 + seed)) * (broken && t > 0.94 ? 0.6 : 1); }, { sides: 9, segs: broken ? 16 : 26, flat: 0.62 });
  const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = fbm3(x * 0.7 + seed, y * 0.35, z * 0.7, 3); p.setXYZ(i, x + n.getX(i) * d * 0.22, y + n.getY(i) * d * 0.22, z + n.getZ(i) * d * 0.22); c.copy(BONE).lerp(BONE_D, clamp(0.3 - d * 0.9 + smoothstep(4, -2, y) * 0.75)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** Ribbed ammonite shell, radius 1, lying in the XY plane. */
export function ammonite() {
  const pts = [], T = 2.6 * TAU, n = 78, pos = [], idx = [], sides = 7, col = [], c = new THREE.Color(), b = Math.log(8) / T; for (let i = 0; i <= n; i++) { const t = (i / n) * T, r = 0.76 * Math.exp(-b * t), w = r * 0.31 * (1 + 0.1 * (i % 2 ? 1 : -1)); pts.push([r, t, w]); }
  pts.forEach(([r, t, w], i) => { for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, R = r + Math.cos(a) * w; pos.push(Math.cos(t) * R, Math.sin(t) * R, Math.sin(a) * w * 0.9); c.copy(BONE).lerp(BONE_D, i % 2 ? 0.1 : 0.6).multiplyScalar(0.75 + 0.35 * Math.cos(a)); col.push(c.r, c.g, c.b); } if (i < n) for (let j = 0; j < sides; j++) { const a = i * sides + j, d = i * sides + ((j + 1) % sides); idx.push(a, a + sides, d, d, a + sides, d + sides); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Buttressed giant. Returns { trunk, tips:[[x,y,z]], h }. About 12 m wide at the roots. */
export function tree(seed, { h = 36, r = 1.9, cell = 0.56 } = {}) {
  const R = rng(seed), s = new Sculpt({ cell }), b = 'root', lx = R.range(-2.5, 2.5), lz = R.range(-2, 2), tips = [];
  s.limb(b, [0, -1, 0], [lx * 0.3, h * 0.45, lz * 0.3], r, r * 0.72, { k: 0.8 }).limb(b, [lx * 0.3, h * 0.45, lz * 0.3], [lx, h, lz], r * 0.72, r * 0.42, { k: 0.6 });
  const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.25, 0.25), L = R.range(3.6, 6.2) * (r / 1.9), y = R.range(5, 9.5), c = Math.cos(a), q = Math.sin(a); s.limb(b, [c * r * 0.55, y, q * r * 0.55], [c * L * 0.55, 1.6, q * L * 0.55], 0.5, 0.52, { k: 0.75 }).limb(b, [c * L * 0.55, 1.7, q * L * 0.55], [c * L, -0.6, q * L], 0.55, 0.4, { k: 0.5 }).limb(b, [c * r * 0.4, y * 0.55, q * r * 0.4], [c * L * 0.5, 0.2, q * L * 0.5], 0.7, 0.55, { k: 0.7 }); }
  for (let i = 0; i < 6; i++) { const a = R() * TAU, t = R.range(0.62, 0.98), y = h * t, L = R.range(5, 10), bx = lx * t, bz = lz * t, e = [bx + Math.cos(a) * L, y + R.range(2, 6), bz + Math.sin(a) * L]; s.limb(b, [bx, y, bz], [lerp(bx, e[0], 0.5), y + R.range(0.2, 1.6), lerp(bz, e[2], 0.5)], 0.62, 0.45, { k: 0.5 }).limb(b, [lerp(bx, e[0], 0.5), y + 1, lerp(bz, e[2], 0.5)], e, 0.45, 0.3, { k: 0.4 }); tips.push(e); }
  s.displace((x, y, z) => { const a = Math.atan2(z, x); return 0.16 * Math.sin(a * 9 + y * 0.35 + noise3(x * 0.3, y * 0.15, z * 0.3) * 4) * smoothstep(0.4, 2, Math.hypot(x, z)) + 0.15 * noise3(x * 0.8, y * 0.4, z * 0.8); }, 0.32);
  const D = new THREE.Color(0x3a281c), Lc = new THREE.Color(0x8a684a), MO = new THREE.Color(0x4c6a22); return { h, tips, trunk: still(s, (i, c) => c.copy(D).lerp(Lc, clamp(0.45 + fbm3(i.x, i.y * 0.25, i.z, 3) * 0.8)).lerp(MO, clamp(smoothstep(7, 0, i.y) * 0.6 + smoothstep(0.2, 0.8, i.ny) * 0.6))) };
}
/** Blasted trunk lying along +Z from its shattered stump (z=0) to the crown end. Charred toward the blast. */
export function log(seed, len = 22, r = 1.25) {
  const R = rng(seed), s = new Sculpt({ cell: len > 15 ? 0.55 : 0.36 }), b = 'root'; s.limb(b, [0, 0, 0], [R.range(-0.6, 0.6), R.range(-0.2, 0.4), len], r, r * 0.55, { k: 0.4 }); for (let i = 0; i < 7; i++) { const a = R() * TAU, L = R.range(1.8, 4); s.limb(b, [Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, 0.5], [Math.cos(a) * L, Math.sin(a) * L * 0.8, -R.range(0.4, 2.4)], 0.42, 0.14, { k: 0.4 }); }
  for (let i = 0; i < 5; i++) { const a = R.range(-0.2, Math.PI + 0.2), z = R.range(0.35, 0.95) * len, L = R.range(1.6, 4.5); s.limb(b, [0, 0, z], [Math.cos(a) * L, Math.sin(a) * L, z + L * 0.8], 0.34, 0.1, { k: 0.25 }); }
  s.displace((x, y, z) => 0.13 * Math.sin(Math.atan2(y, x) * 8 + z * 0.3) + 0.12 * noise3(x, y, z * 0.4), 0.26); const Lc = new THREE.Color(0x7a5c3c); return still(s, (i, c) => c.copy(CHAR).lerp(Lc, clamp(i.z / len * 0.9 + noise3(i.x, i.y, i.z * 0.5) * 0.4)));
}
/** Cheap trunk for the far jungle. */
export function farTree(seed) { const R = rng(seed), g = horn([[0, -2, 0], [0.4, 12, 0.2], [R.range(-2, 2), 26, 0], [R.range(-4, 4), 38, R.range(-2, 2)]], (t) => 1.3 + 2.6 * Math.pow(1 - t, 9) - t * 0.75, { sides: 7, segs: 9 }); return colored(g, (x, y, z, c) => c.set(0x5a4430).multiplyScalar(0.8 + 0.4 * noise3(x, y * 0.3, z))); }
export function colored(g, fn) { const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color(); for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c); a.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

/** Leaf card strip bent along its length. cell: atlas quadrant. bake.y carries sway weight. */
function strip(out, [cx, cy], base, dir, up, w, l, droop, segs = 4, bright = 1) {
  const side = new THREE.Vector3().crossVectors(dir, up).normalize(), D = dir.clone().normalize(), p = base.clone(), o = out.p.length / 3, u0 = cx * 0.5 + 0.004, u1 = u0 + 0.492, v0 = 0.5 - cy * 0.5 + 0.004, dv = 0.492, st = l / segs, n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) { const t = i / segs; n.crossVectors(side, D).normalize(); if (n.y < 0) n.negate(); n.y += 0.6; n.normalize(); for (const s of [-1, 1]) { out.p.push(p.x + side.x * w * 0.5 * s, p.y + side.y * w * 0.5 * s, p.z + side.z * w * 0.5 * s); out.n.push(n.x, n.y, n.z); out.u.push(s < 0 ? u0 : u1, v0 + dv * t); out.b.push(0, t * t * l * 0.05 + (out.sw || 0)); const k = bright * (0.55 + 0.6 * t); out.c.push(k, k, k); } p.addScaledVector(D, st); D.y -= droop / segs; D.normalize(); }
  for (let i = 0; i < segs; i++) { const a = o + i * 2; out.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}
const card = () => ({ p: [], n: [], u: [], b: [], c: [], i: [] });
const cardGeo = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setAttribute('bake', new THREE.Float32BufferAttribute(o.b, 2)); g.setIndex(o.i); return g; };
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
/** Giant fern, fronds about 3 m long. */
export function fern(seed, n = 11) { const R = rng(seed), o = card(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.25, 0.25), e = R.range(0.7, 1.5); strip(o, [0, 0], V(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), V(Math.cos(a), e, Math.sin(a)).normalize(), UP, R.range(1.1, 1.5), R.range(2.4, 3.6), R.range(1.5, 2.3), 4, R.range(0.8, 1.15)); } return cardGeo(o); }
/** Cycad: short trunk with a crown of blades. Crown only; the trunk is separate bark. */
export function grass() { const o = card(); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; strip(o, [0, 1], V(0, -0.08, 0), V(Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12).normalize(), V(-Math.sin(a), 0, Math.cos(a)), 1.5, 1.35, 0.15, 2, 1.1); } return cardGeo(o); }
/** Bare corrupted crown: crooked black twigs with red veins. Uses the whole dead-branch texture. */
export function deadCrown(seed, n = 9) { const R = rng(seed), o = card(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R(), e = R.range(0.1, 1.3), d = V(Math.cos(a), e, Math.sin(a)).normalize(); strip(o, [0, 0], d.clone().multiplyScalar(0.2), d, V(R.range(-0.4, 0.4), 1, R.range(-0.4, 0.4)), R.range(5, 8), R.range(6, 9), 0.2, 2, 1); } for (let i = 0; i < o.u.length; i += 2) { o.u[i] = (o.u[i] - 0.004) / 0.492; o.u[i + 1] = (o.u[i + 1] - 0.504) / 0.492; } return cardGeo(o); }
export function palmCrown(seed) { const R = rng(seed), o = card(); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + R.range(-0.2, 0.2), e = i % 2 ? 0.5 : 1.3; strip(o, [0, 0], V(0, 0, 0), V(Math.cos(a), e, Math.sin(a)).normalize(), UP, 1.7, R.range(4, 5.4), 2.1, 5); } return cardGeo(o); }
/** Canopy cloud of leaf sprays, radius about 6 m. */
export function canopy(seed, n = 26) { const R = rng(seed), o = card(); o.sw = 0.25; for (let i = 0; i < n; i++) { const a = R() * TAU, e = R.range(-0.5, 0.9), d = V(Math.cos(a), e, Math.sin(a)).normalize(), k = R.range(0.5, 3.2); strip(o, [1, 0], d.clone().multiplyScalar(k), d, Math.abs(d.y) > 0.8 ? V(1, 0, 0) : V(R.range(-0.6, 0.6), 1, R.range(-0.6, 0.6)), R.range(4.5, 7), R.range(4.5, 7), 0.7, 2, R.range(0.6, 1.1)); } return cardGeo(o); }
/** Curtain of hanging moss, 1 x 1, origin at the top. */
export function mossCurtain() { const o = card(); const st = (x, z, dx, dz) => { const b = o.p.length / 3; for (let i = 0; i <= 3; i++) for (const s of [-0.5, 0.5]) { const t = i / 3; o.p.push(x + dx * s, -t, z + dz * s); o.n.push(0, 0.75, 0.66); o.u.push(s < 0 ? 0.504 : 0.996, 0.496 - t * 0.49); o.b.push(0, t * 0.5); const k = 1 - t * 0.35; o.c.push(k, k, k); } for (let i = 0; i < 3; i++) { const a = b + i * 2; o.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }; st(0, 0, 1, 0); st(0, 0.1, 0.6, 0.75); return cardGeo(o); }

/** Ragged hanging vines, about 1 x 1, origin at the top: thin strands of uneven length that taper to nothing. */
export function vines(seed, n = 15) {
  const R = rng(seed), o = card(); for (let k = 0; k < n; k++) { const x = (k + 0.5) / n - 0.5 + R.range(-0.06, 0.06), z = R.range(-0.16, 0.16), a = R.range(-0.9, 0.9), len = R.range(0.35, 1) * (k % 3 === 1 ? 1 : 0.75), w = R.range(0.05, 0.13), u0 = 0.504 + R() * 0.38, b = o.p.length / 3, segs = 3, bend = R.range(-0.08, 0.08); for (let i = 0; i <= segs; i++) for (const s of [-0.5, 0.5]) { const t = i / segs, W = w * (1 - 0.72 * t * t); o.p.push(x + Math.cos(a) * W * s + bend * t * t, -t * len, z + Math.sin(a) * W * s); o.n.push(0, 0.6, 0.8); o.u.push(u0 + (s + 0.5) * 0.1, 0.496 - t * 0.49 * Math.min(1, len + 0.2)); o.b.push(0, t * 0.5); const q = (0.7 + 0.4 * R()) * (1 - t * 0.35); o.c.push(q, q, q); } for (let i = 0; i < segs; i++) { const e = b + i * 2; o.i.push(e, e + 2, e + 1, e + 1, e + 2, e + 3); } } return cardGeo(o);
}
/** Toadstool, 1 m tall, gilled cap. */
export function mushroom(seed) { const R = rng(seed), s = new Sculpt({ cell: 0.13 }); s.limb('root', [0, -0.1, 0], [R.range(-0.08, 0.08), 0.72, 0], 0.13, 0.08, { k: 0.05 }).ellipsoid('root', [0, 0.78, 0], [0.56, 0.24, 0.56], { k: 0.06 }).ellipsoid('root', [0, 0.6, 0], [0.5, 0.15, 0.5], { carve: true, k: 0.03 }); return still(s, (i, c) => { if (i.ny < 0 && i.y > 0.55) return c.set(0xffa050); return c.set(i.y > 0.6 ? 0x7a2a18 : 0xa89070).lerp(new THREE.Color(0xe0c090), noise3(i.x * 9, i.y * 9, i.z * 9 + seed) > 0.45 ? 0.8 : 0); }); }

/** Curved claw-shaped monolith, height 1 with the tip leaning toward +Z. */
export function clawTower(seed, { bend = 0.42, w = 0.16, sides = 9 } = {}) { const g = horn([[0, -0.06, 0], [0, 0.32, -bend * 0.28], [0, 0.72, 0.02], [0, 1, bend]], [w, w * 0.92, w * 0.55, 0.004], { sides, segs: 16, flat: 0.72 }), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const d = fbm3(p.getX(i) * 9 + seed, p.getY(i) * 7, p.getZ(i) * 9, 3) * 0.022; p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); } g.computeVertexNormals(); return g; }
/** Rock spire / boulder. */
export const rock = (seed, s = [1, 1, 1], rough = 0.3) => shard(s, { seed, detail: 2, rough });

/** Hanging cage on a chain: origin at the hook, chain length L, cage about 2.2 m tall with a skeleton-like heap inside. */
export function cage(L = 8) {
  const list = [], T = (r, t, a, b) => { const g = new THREE.TorusGeometry(r, t, a, b); g.deleteAttribute('uv'); return g; }; const n = Math.floor(L / 0.42); for (let i = 0; i < n; i++) list.push(place(T(0.2, 0.05, 4, 8), [0, -0.2 - i * 0.42, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [0.75, 1.35, 1]));
  for (const [y, r] of [[0, 0.25], [0.55, 0.85], [1.5, 1.0], [2.5, 0.8]]) list.push(place(T(r, 0.07, 4, 14), [0, -L - y, 0], [Math.PI / 2, 0, 0])); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, c = Math.cos(a), s = Math.sin(a); list.push(horn([[c * 0.2, -L, s * 0.2], [c * 0.85, -L - 0.55, s * 0.85], [c * 1.03, -L - 1.5, s * 1.03], [c * 0.8, -L - 2.5, s * 0.8], [c * 0.1, -L - 3.0, s * 0.1]], [0.05, 0.06, 0.06, 0.05, 0.03], { sides: 4, segs: 8 })); }
  return list;
}
/** Squatting guardian for the arena, 20 m in model units (scaled down): a crouched horned lizard clutching a skull. Faces +Z. */
export function guard() {
  const s = new Sculpt({ cell: 0.95 }), r = 'root'; s.box(r, [0, 1.2, 0], [4.6, 1.2, 4.4], 0.3, { k: 0.2 }).limb(r, [0, 5, -1.4], [0, 11.4, -0.6], 3.2, 2.6, { k: 1 }).ellipsoid(r, [0, 11.2, 0.2], [3.6, 2.6, 2.4], { k: 0.8 }).ellipsoid(r, [0, 14.8, 1.6], [2.1, 1.8, 2.5], { k: 0.8 }).box(r, [0, 14.2, 4.0], [1.2, 0.9, 1.7], 0.3, { k: 0.4 }).ellipsoid(r, [0, 7.2, 3.4], [1.6, 1.5, 1.4], { k: 0.3 });
  s.sym((x) => { s.limb(r, [x * 2.6, 4.6, -0.6], [x * 3.9, 7.4, 2.4], 1.7, 1.3, { k: 0.5 }).limb(r, [x * 3.9, 7.4, 2.4], [x * 3.6, 2.6, 3.0], 1.2, 0.9, { k: 0.4 }).limb(r, [x * 3.4, 11.6, 0], [x * 4.2, 8.4, 2.0], 1.2, 0.95, { k: 0.4 }).limb(r, [x * 4.2, 8.4, 2.0], [x * 1.5, 7.0, 3.9], 0.95, 0.7, { k: 0.3 }).ellipsoid(r, [x * 1.4, 15.3, 3.1], [0.6, 0.45, 0.7], { carve: true, k: 0.2 }); s.attach('skin', r, horn([[x * 1.4, 16, 0.6], [x * 3.6, 17.4, 0], [x * 4.3, 20, 1.2]], [0.85, 0.65, 0.03], { sides: 6, segs: 8 }), { color: 0x4a4436 }); });
  s.displace((x, y, z) => fbm3(x * 0.5, y * 0.5, z * 0.5, 3) * 0.3, 0.3); const A = new THREE.Color(0x2e3434), B = new THREE.Color(0x0b0e0f); const g = still(s, (i, c) => c.copy(A).lerp(B, clamp((1 - i.ao) * 1.3 + 0.15 - fbm3(i.x * 0.4, i.y * 0.4, i.z * 0.4, 2) * 0.5)));
  const p = g.attributes.position, b = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) b[i * 2 + 1] = 1.6 * clamp(1.5 - Math.hypot((Math.abs(p.getX(i)) - 1.3) / 0.7, (p.getY(i) - 15.3) / 0.55, (p.getZ(i) - 3.0) / 0.9)); g.setAttribute('bake', new THREE.BufferAttribute(b, 2)); return g;
}
export { still };
