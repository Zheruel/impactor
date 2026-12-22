// GRAVEMAKER: short lever-action shotgun. Rest pose in gun space: forward -Z, up +Y, origin at the web of the hand on the grip. All dimensions below are millimetres
// as (x, y, f) with f = distance forward. Moving parts are modelled in place and hung from pivots, so they share one occlusion volume.
import * as THREE from 'three';
import { Assembly, prism, turn, sweep, loft, at, warp, mirror, join, side, screw, rivet, rect, circle, fillet, occlusion } from './hard.js';
import { gear, C } from './mats.js';
import { fbm3, noise3, clamp } from '../core/util.js';
const K = 0.001, P = (x, y, f) => [x * K, y * K, -f * K], S2 = (pts) => pts.map((p) => [p[0] * K, p[1] * K, (p[2] ?? 1.2) * K]);
const slab = (pts, x, t, o = {}) => side(S2(pts), x * K, t * K, { b: (o.b ?? 1) * K, w: (o.w ?? 1.1) * K, s: o.s ?? 1, holes: (o.holes || []).map(S2), r: (o.r ?? 1.2) * K, fn: o.fn ?? 2 });
const across = (pts, f0, f1, o = {}) => at(prism(S2(pts), (f1 - f0) * K, { b: (o.b ?? 1) * K, w: (o.w ?? 1.1) * K, s: o.s ?? 1, holes: (o.holes || []).map(S2), fn: o.fn ?? 2 }), P(0, 0, (f0 + f1) / 2)); // section in x,y run along the gun
const lathe = (prof, x, y, o) => at(turn(prof.map((p) => [p[0] * K, p[1] * K, p[2] === undefined ? undefined : p[2] * K]), o), [x * K, y * K, 0]);
const face = (g, x, y, f, dir) => at(g, P(x, y, f), dir === 'L' ? [0, -Math.PI / 2, 0] : dir === 'R' ? [0, Math.PI / 2, 0] : dir === 'T' ? [-Math.PI / 2, 0, 0] : dir === 'B' ? [Math.PI / 2, 0, 0] : dir === 'back' ? [0, 0, 0] : [0, Math.PI, 0]);
const scr = (r, slot, h = 1.5) => screw(r * K, h * K, slot);
export const GUN = { upper: 44, lower: 2, muzzleF: 604, pivot: P(0, -46, 96), boltTravel: 0.058, barTravel: 0.04, gate: P(-27, -4, 166), port: P(0, 52, 160), trigger: P(0, -40, 58), hammer: P(0, 33, 34) };

export function buildGun() {
  const A = new Assembly(), st = { c: C.steel, m: 0.86, r: 0.46, w: 1, k: 0 }, st2 = { ...st, c: C.steelB, r: 0.4 }, br = { c: C.brass, m: 1, r: 0.36, w: 0.8, k: 1 }, bt = { c: C.bright, m: 1, r: 0.27, w: 0.7, k: 2 }, ir = { ...st, c: C.iron, r: 0.6 }, hole = { c: [0, 0, 0], k: 4 }, plateS = { ...st2, k: 3, r: 0.38 };
  const add = (g, s = st) => A.add('metal', g, s), both = (g, s = st) => add([g, mirror(g)], s);
  // ---- receiver: solid lower body, two tall side walls, open top the bolt runs in
  add(slab([[20, -26, 5], [56, -40, 5], [206, -40, 2], [240, -36, 3], [240, 27, 1], [46, 27, 2], [30, 14, 6], [18, 4, 5]], 0, 45, { b: 1.6, w: 2.4 }));
  both(slab([[44, 20, 1], [206, 20, 1], [206, 61, 3], [122, 61, 6], [112, 66, 5], [92, 66, 7], [80, 58, 8], [62, 55, 8], [50, 40, 12]], 19.5, 6, { b: 1.3 }));
  add(across([[-14, 26], [14, 26], [14, 28.4], [-14, 28.4]], 47, 205, { b: 0.4 }), bt);
  // engraved lock plates, let into the sides with a raised lip
  const lock = [[52, -22, 9], [94, -28, 16], [186, -28, 9], [197, -16, 9], [197, 44, 9], [184, 54, 9], [112, 54, 14], [96, 58, 12], [74, 46, 18], [54, 24, 14]];
  both(slab(lock, 24, 3.4, { b: 1.3, w: 1.4, fn: 4 }), plateS);
  // front ring: the heavy forging both barrels screw into
  add(across([[-26.5, -39, 7], [26.5, -39, 7], [28, -20, 9], [28, 22, 6], [25.5, 25, 5], [28, 30, 6], [28, 52, 9], [17, 68, 9], [-17, 68, 9], [-28, 52, 9], [-28, 30, 6], [-25.5, 25, 5], [-28, 22, 6], [-28, -20, 9]], 207, 252, { b: 2.6, w: 2.2, fn: 3, s: 2 }), ir);
  add(across([[-29.6, -38, 8], [29.6, -38, 8], [29.6, 54, 11], [18, 70, 9], [-18, 70, 9], [-29.6, 54, 11]], 224, 229, { b: 1.4, fn: 4 }), br);
  // bridge over the bolt, with the folding rear sight
  add(across([[-25, 52, 3], [-22, 52, 1], [-16.5, 62.5, 3], [16.5, 62.5, 3], [22, 52, 1], [25, 52, 3], [25, 60, 7], [17, 70, 7], [-17, 70, 7], [-25, 60, 7]], 92, 122, { b: 1.6, fn: 4 }), ir);
  add(across([[-9, 69], [9, 69], [9, 72.5, 1.5], [-9, 72.5, 1.5]], 95, 119, { b: 0.7 }), st2);
  add(across([[-10.5, 72, 1], [10.5, 72, 1], [11.5, 84, 4], [6.5, 87.5, 3], [2.8, 86.5, 1], [0, 80.4, 1], [-2.8, 86.5, 1], [-6.5, 87.5, 3], [-11.5, 84, 4]], 98.5, 102, { b: 0.7 }), st2);
  add(at(turn([[0, -13], [2.6, -13], [2.6, 13], [0, 13]].map((p) => [p[0] * K, p[1] * K]), { seg: 10 }), P(0, 73.4, 100.4), [0, Math.PI / 2, 0]), bt);
  for (const x of [-5.6, 5.6]) add(face(scr(2.5, 0.7 + x), x, 72.3, 112, 'T'), st2);
  // screws, pins, plugs. No two slots line up.
  for (const [f, y, r, s] of [[64, 6, 5.2, 0.5], [188, 38, 4.2, 2.1], [104, 44, 3.6, 1.2], [186, -20, 3.4, 2.8], [84, -16, 3.2, 0.2]]) { add(face(scr(r, s), -25.6, y, f, 'L'), st2); add(face(scr(r, s + 1.3), 25.6, y, f, 'R'), st2); }
  for (const [f, y] of [[238, 6], [238, 46]]) { add(face(scr(4.6, f + y), -28, y, f, 'L'), st2); add(face(scr(4.6, y), 28, y, f, 'R'), st2); }
  for (const [f, y] of [[120, -34], [148, -34], [52, -30]]) both(face(rivet(2.4 * K, 0.4, 8), 22.4, y, f, 'R'), bt);
  // loading gate: brass frame, sprung steel door with a thumb hollow
  const oval = (f0, f1, y0, y1, r) => [[f0, y0, r], [f1, y0, r], [f1, y1, r], [f0, y1, r]];
  add(slab(oval(128, 200, -19, 13, 15.5), -26.2, 2.6, { b: 0.7, w: 0.7, holes: [oval(132.5, 195.5, -14.5, 8.5, 11)], fn: 4 }), br); add(slab(oval(128, 200, -19, 13, 15.5), 26.2, 1.6, { b: 0.6, w: 0.6, holes: [oval(134, 194, -13, 7, 9.5)], fn: 4 }), br);
  for (const [f, y] of [[131.2, -3], [197, -3]]) add(face(scr(1.9, f), -27.4, y, f, 'L'), bt);
  // barrels: octagon at the breech, wedding rings, then round. Upper and lower differ in wear only.
  const barrel = (y, R0, R1) => {
    const oct = (f0, f1, r0, r1) => { const rings = [], N = 32; for (const [f, r, k] of [[f0, r0, 0], [f0 + 1.2, r0, 1], [f1 - 14, r1, 1], [f1 - 5, r1, 0.45], [f1, r1 * 0.985, 0]]) rings.push(Array.from({ length: N }, (_, j) => { const seg = j >> 2, q = j & 3, a = (seg + 0.5) * Math.PI / 4 + [-1, -0.9, 0.9, 1][q] * Math.PI / 8 * 0.999, loc = a - (seg + 0.5) * Math.PI / 4, flat = Math.min(1 / Math.cos(loc), 1.068), rr = r * (1 + (flat - 1) * (k || 0) + (k ? 0 : 0.03)); return P(Math.cos(a) * rr, y + Math.sin(a) * rr, f); })); return rings; };
    const R = oct(252, 352, R0, R0 - 1.2); const g = { p: [], n: [], e: [], i: [] }; R.forEach((ring, j) => ring.forEach((p, k) => { g.p.push(...p); const seg = k >> 2, q = k & 3, aF = (seg + 0.5) * Math.PI / 4, aR = Math.atan2(p[1] / K - y, p[0] / K); const kk = [0, 1, 1, 0.45, 0][j]; const c = Math.cos(aF) * kk + Math.cos(aR) * (1 - kk), s = Math.sin(aF) * kk + Math.sin(aR) * (1 - kk), l = Math.hypot(c, s); g.n.push(c / l, s / l, 0); g.e.push(kk > 0.4 && (q === 0 || q === 3) ? 1 : 0); }));
    for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < 32; k++) { const a = j * 32 + k, b = j * 32 + ((k + 1) % 32); g.i.push(a, b, a + 32, b, b + 32, a + 32); } add(g);
    add(lathe([[R0 - 3, 349], [R0 + 0.6, 350, 0.7], [R0 + 0.6, 353.5, 0.7], [R0 - 1, 354.4, 0.4], [R0 + 0.1, 355.6, 0.6], [R0 + 0.1, 358, 0.6], [R0 - 1.6, 359, 0.4], [R1, 548, 0], [R1 + 0.2, 566, 0]], 0, y, { seg: 28 }));
    add(lathe([[R1, 566, 0], [R1 + 1.8, 588, 0], [R1 + 2, 601, 0.8], [R1 + 0.6, 604, 1.4], [14.4, 604, 1.2], [13, 601.8, 0.6], [12.6, 590, 0]], 0, y, { seg: 32 }), ir); add(lathe([[12.6, 590, 0], [12.4, 540, 0], [0, 536, 0]], 0, y, { seg: 20 }), hole);
  };
  barrel(44, 20.6, 17.4); barrel(2, 20.2, 17.2);
  both(slab([[252, 20.5], [566, 20.5], [566, 25.5], [252, 25.5]], 6.4, 3, { b: 0.7 })); // solder ribs between the bores
  add(warp(across([[-5.2, 0], [5.2, 0], [4.2, 4.6, 0.8], [-4.2, 4.6, 0.8]], 252, 596, { b: 0.6 }), (x, y, z) => { const t = clamp((-z * 1000 - 252) / 344); return [x * (1 - t * 0.25), y + (63.8 - 3.4 * t) * K, z]; })); for (let i = 0; i < 26; i++) add(across([[-3.6, 67.4 - 0], [3.6, 67.4], [3.6, 68.7], [-3.6, 68.7]].map(([x, y]) => [x * (1 - i * 0.0085), y - (3.4 * (8 + i * 5.4)) / 344, 0]), 258 + i * 5.4, 260.6 + i * 5.4, { b: 0.5, w: 0.1, fn: 1 }));
  add(across([[-3.4, 62], [3.4, 62], [2.4, 69.5, 1.5], [-2.4, 69.5, 1.5]], 580, 596, { b: 0.8 }), st2); add(at(turn([[0, -3.4], [1.6, -3.1], [3, -1.6], [3.4, 0], [3, 1.6], [1.6, 3.1], [0, 3.4]].map((p) => [p[0] * K, p[1] * K, 0]), { seg: 12, r: 0 }), P(0, 71.4, 588)), br);
  // muzzle collar: one forged figure-eight that clamps both barrels, split and bolted on the sides
  const eight = [[-24, -8, 14], [-16, -21, 12], [16, -21, 12], [24, -8, 14], [24.5, 14, 9], [21.5, 23, 9], [24.5, 32, 9], [24, 52, 14], [15, 65, 12], [-15, 65, 12], [-24, 52, 14], [-24.5, 32, 9], [-21.5, 23, 9], [-24.5, 14, 9]], bore2 = [circle(17.6, 20, 0, 44), circle(17.4, 20, 0, 2)];
  add(across(eight, 552, 574, { b: 2.2, w: 2.2, holes: bore2, fn: 4 }), ir); add(across(eight.map(([x, y, r]) => [x * 1.035, 23 + (y - 23) * 1.035 - 1, r]), 560.5, 565.5, { b: 1, holes: [], fn: 4 }), br);
  for (const x of [-1, 1]) { add(slab([[553, 17.5, 2], [573, 17.5, 2], [573, 28.5, 2], [553, 28.5, 2]], x * 25, 9, { b: 1.4 }), ir); add(face(scr(3.9, x + 1.4, 2), x * 29.5, 23, 563, x < 0 ? 'L' : 'R'), st2); }
  // forend: a dark wood slab around the lower barrel, iron cap, middle band with sling ring
  A.add('wood', warp(across([[-29, 12, 3], [-27.5, 17, 2], [-22.3, 17, 1], [-20.8, 3, 4], [-13, -14, 8], [0, -19.5, 8], [13, -14, 8], [20.8, 3, 4], [22.3, 17, 1], [27.5, 17, 2], [29, 12, 3], [28, -14, 14], [15, -33, 12], [-15, -33, 12], [-28, -14, 14]], 252.5, 424, { b: 1.6, w: 3, fn: 5 }), (x, y, z) => { const t = clamp((-z * 1000 - 252) / 172), k = 1 - 0.1 * t + 0.045 * Math.sin(t * Math.PI); return [x * k, (y - 0.002) * k + 0.002, z]; }), { c: C.wood, w: 1, k: 0 });
  add(across([[-28, 14, 5], [-22, 18, 3], [-18, 18, 1], [-18, 3, 6], [-10, -13, 8], [10, -13, 8], [18, 3, 6], [18, 18, 1], [22, 18, 3], [28, 14, 5], [26.5, -16, 14], [13, -32, 11], [-13, -32, 11], [-26.5, -16, 14]], 420, 441, { b: 1.8, fn: 5 }), ir);
  const band = [[-23, -8, 14], [-15, -20.5, 12], [15, -20.5, 12], [23, -8, 14], [23.6, 14, 9], [20.8, 23, 9], [23.6, 32, 9], [23, 52, 14], [14.6, 64.6, 12], [-14.6, 64.6, 12], [-23, 52, 14], [-23.6, 32, 9], [-20.8, 23, 9], [-23.6, 14, 9]]; add(across(band, 466, 482, { b: 1.7, holes: [circle(17.9, 20, 0, 44), circle(17.7, 20, 0, 2)], fn: 4 }), ir);
  add(slab([[466, 18, 5], [482, 18, 5], [482, 28, 5], [466, 28, 5]], -25, 5, { b: 1 }), ir); add(face(scr(3.2, 0.9, 1.6), 23.4, 23, 474, 'R'), st2); add(sweep([P(-27, 18.5, 474), P(-33, 18.5, 474), P(-35, 23, 474), P(-33, 27.5, 474), P(-27, 27.5, 474)], circle(1.9 * K, 8), { segs: 12, r: 0, edge: 0, up: [0, 0, 1] }), st2);
  // forged lug for the lever pivot, and the trigger bow
  both(slab([[78, -36, 2], [118, -36, 2], [112, -52, 8], [96, -59, 11], [82, -52, 8]], 15.5, 6, { b: 1.4 }), ir); add(at(turn([[0, -21.5], [6.8, -21.5, 1.4], [6.8, 21.5, 1.4], [0, 21.5]].map((p) => p.map((v) => v * K)), { seg: 16 }), P(0, -46, 96), [0, Math.PI / 2, 0]), bt); both(face(scr(7.6, 0.8, 2), 18.6, -46, 96, 'R'), st2);
  add(sweep([P(0, -38, 82), P(0, -52, 80), P(0, -68, 68), P(0, -72, 50), P(0, -62, 33), P(0, -40, 26)], S2([[-6, -1.7, 1.2], [6, -1.7, 1.2], [6, 1.7, 1.2], [-6, 1.7, 1.2]]), { segs: 20, up: [0, 0, 1], scale: (t) => [1 - 0.25 * Math.sin(t * Math.PI), 1] }), st2);
  // ---- grip: old walnut, cracked and strapped
  const G0 = [[36, -3, 21, 27], [25, -7, 20.4, 26], [11, -18, 18.6, 23.5], [-1, -36, 17.8, 22], [-11, -57, 18, 21.5], [-21, -80, 18.8, 22.5], [-31, -101, 20.6, 25], [-37, -114, 21.6, 26.5]]; const crv = new THREE.CatmullRomCurve3(G0.map((g) => new THREE.Vector3(0, g[1], g[0]))), rings = [], RN = 24, RJ = 18;
  const ringAt = (t, grow = 0) => { const c = crv.getPoint(t), d = crv.getTangent(t), i = Math.min(t * (G0.length - 1), G0.length - 1.001), k = i | 0, f = i - k, w = G0[k][2] + (G0[k + 1][2] - G0[k][2]) * f + grow, h = G0[k][3] + (G0[k + 1][3] - G0[k][3]) * f + grow; return Array.from({ length: RN }, (_, j) => { const a = (j / RN) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), e = 2 / 2.5, x = Math.sign(ca) * Math.abs(ca) ** e * w, v = Math.sign(sa) * Math.abs(sa) ** e * h; return P(x, c.y - v * d.z * -1 * -1, c.z + v * d.y * 1); }); };
  for (let j = 0; j <= RJ; j++) rings.push(ringAt(j / RJ)); A.add('wood', loft(rings, { caps: false }), { c: C.wood, w: 0, k: 1 });
  { const top = (t, g) => { const r = ringAt(t, g); return r[RN / 4]; }, path = [0.02, 0.1, 0.2, 0.3, 0.4, 0.5, 0.57].map((t) => top(t, 0.9)); path.unshift(P(0, 24.5, 46)); add(sweep(path, S2([[-9.5, -2, 0.8], [9.5, -2, 0.8], [9.5, 1.6, 1.2], [-9.5, 1.6, 1.2]]), { segs: 18, scale: (t) => [1.12 - 0.42 * t, 1], r: 0.001 }), ir); for (const [t, sl] of [[0.17, 0.4], [0.5, 1.9]]) { const p = top(t, 2.6), q = top(t + 0.02, 2.6), an = Math.atan2(p[1] - q[1], q[2] - p[2]); add(at(scr(3.6, sl), p, [-Math.PI / 2 + an, 0, 0]), st2); } }
  const hoop = (t0, t1, grow, spec, mat = 'metal') => { const R = []; for (const [t, g] of [[t0, -1], [t0, grow - 0.6], [t0 + 0.004, grow], [(t0 + t1) / 2, grow + 0.1], [t1 - 0.004, grow], [t1, grow - 0.6], [t1, -1]]) R.push(ringAt(t, g)); A.add(mat, loft(R, { caps: false, edge: (j) => (j === 2 || j === 4 || j === 1 || j === 5 ? 1 : 0) }), spec); };
  hoop(0.8, 0.86, 2.2, ir); hoop(0.115, 0.15, 1.8, br); for (const s of [-1, 1]) add(at(rivet(3 * K, 0.5), P(s * 21.8, -90.5, -26), [0, s * Math.PI / 2, 0]), bt);
  for (let k = 0; k < 7; k++) hoop(0.61 + k * 0.0255, 0.61 + k * 0.0255 + 0.0245, 1.7 + (k % 2) * 0.35, { c: C.leather, r: 0.62, w: 0.8 }, 'leather');
  { const R = []; for (const [t, g] of [[0.925, 0.2], [0.925, 2.4], [0.935, 3], [0.985, 3.4], [1, 2.6]]) R.push(ringAt(t, g)); const last = ringAt(1, 0), c = P(0, -114, -37), d = [0, -0.92, 0.4]; for (const [k, h] of [[0.93, 6], [0.72, 11], [0.4, 14.5], [0.12, 15.5]]) R.push(last.map((p) => [c[0] + (p[0] - c[0]) * k * 1.08, c[1] + (p[1] - c[1]) * k * 1.08 + d[1] * h * K, c[2] + (p[2] - c[2]) * k * 1.08 + d[2] * h * K])); add(loft(R, { edge: (j) => (j < 3 && j ? 1 : 0) }), br); add(at(scr(3.6, 0.6), [0, c[1] - 0.0132, c[2] + 0.0082], [Math.PI / 2 + 0.4, 0, 0]), st2);
    add(sweep([[0, 0, 0], [0.0075, -0.007, 0], [0, -0.015, 0], [-0.0075, -0.007, 0]].map((q) => [q[0], c[1] - 0.0135 + q[1] * 0.9, c[2] + 0.009 - q[1] * 0.55]), circle(1.5 * K, 7), { closed: true, segs: 18, r: 0, edge: 0, up: [0, 0, 1] }), st2); }

  // ---- moving parts (rest pose)
  const M = { bolt: new Assembly(), hammer: new Assembly(), lever: new Assembly(), bar: new Assembly(), gate: new Assembly(), trigger: new Assembly(), sight: null };
  M.bolt.add('metal', across([[-14.6, 30, 2], [14.6, 30, 2], [15.6, 50, 5], [9, 59.4, 6], [-9, 59.4, 6], [-15.6, 50, 5]], 66, 203, { b: 1.4 }), bt); M.bolt.add('metal', across([[-4, 58.6], [4, 58.6], [4, 61.4, 0.8], [-4, 61.4, 0.8]], 138, 204.5, { b: 0.7 }), st2); M.bolt.add('metal', face(scr(2.4, 0.3), 0, 61.4, 146, 'T'), st2);
  for (let k = 0; k < 7; k++) for (const x of [-1, 1]) M.bolt.add('metal', at(prism(S2(rect(15, 1.9, 0.6)), 1.4 * K, { b: 0.5 * K, w: 0.3 * K, s: 1 }), P(x * 11.6, 55.6, 72 + k * 3.6), [-Math.PI / 2, x * 0.78, 0]), st2); M.bolt.add('metal', lathe([[0, 60], [7, 60, 1.5], [8, 66, 1], [8, 70]], 0, 45, { seg: 16 }), bt); M.bolt.add('metal', lathe([[12.2, 203.4, 0.4], [12.2, 203.8, 0.2], [0, 203.8]], 0, 44, { seg: 18 }), st2);
  // hammer: a broad spur worn silver by the thumb
  M.hammer.add('metal', slab([[26, 18, 3], [44, 18, 3], [47, 44, 4], [53, 54, 2.5], [50, 60, 3], [38, 58, 5], [30, 63, 5], [18, 66, 2.6], [15, 61, 2], [26, 52, 6], [31, 42, 6]], 0, 12, { b: 1.8, fn: 5 }), st2); for (let k = 0; k < 5; k++) M.hammer.add('metal', at(prism(S2(rect(15, 1.5, 0.5)), 1.4 * K, { b: 0.5 * K, w: 0.2 * K, s: 1 }), P(0, 65.6 - k * 0.55, 19 + k * 2.6), [-Math.PI / 2 - 0.2, 0, 0]), bt); M.hammer.add('metal', at(prism(S2(rect(17, 13, 4)), 5 * K, { b: 1.4 * K }), P(0, 63.6, 22), [-Math.PI / 2 - 0.2, 0, 0]), st2);
  // lever: iron socket and the fossil claw the fingers work
  const lv = (g, s) => M.lever.add('metal', g, s); lv(slab([[84, -40, 5], [108, -40, 5], [111, -54, 6], [108, -72, 5], [104, -86, 4], [80, -86, 4], [82, -62, 6]], 0, 21, { b: 2.2, fn: 4 }), ir); for (const [f, y] of [[96, -63], [94, -75]]) for (const s of [-1, 1]) lv(at(rivet(3.3 * K, 0.5), P(s * 10.4, y, f), [0, s * Math.PI / 2, 0]), bt);
  { const pts = [[93, -68], [90, -98], [76, -127], [48, -148], [10, -156], [-32, -149], [-64, -127], [-81, -97], [-85, -66]].map(([f, y]) => new THREE.Vector3(0, y * K, -f * K)), cu = new THREE.CatmullRomCurve3(pts), N = 44, RR = 20, R = []; for (let j = 0; j <= N; j++) { const t = j / N, c = cu.getPointAt(t), d = cu.getTangentAt(t), nx = [0, -d.z, d.y], w = (12.5 * (1 - t) ** 0.8 + 0.7) * K, h = (21 * (1 - t) ** 0.85 + 0.9) * K; R.push(Array.from({ length: RR }, (_, k) => { const a = (k / RR) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), keel = sa < 0 ? 1 - 0.34 * Math.abs(ca) ** 1.4 * -sa : 1, gr = -0.2 * Math.exp(-(((sa - 0.12) / 0.16) ** 2)) + 0.045 * noise3(t * 14, a * 2.6, 3) + 0.03 * fbm3(t * 70, a * 3, 7, 2) - 0.03 * Math.abs(Math.sin(a * 6 + noise3(t * 8, a, 5) * 1.5)) - (noise3(t * 11, a * 1.3, 21) > 0.5 ? 0.09 : 0), q = 1 + gr; return [c.x + ca * w * q * keel, c.y + nx[1] * sa * h * q, c.z + nx[2] * sa * h * q]; })); }
    M.lever.add('fossil', loft(R), { c: (x, y, z) => { const n = fbm3(x * 60, y * 40, z * 40, 3); const k = 0.8 + n * 0.7; const g = 0.6 + 0.55 * Math.abs(noise3(x * 420, (y + z) * 26, 4)); return [0.15 * k * g, 0.108 * k * g, 0.07 * k * g]; }, r: 0.36, w: 0 }); lv(sweep([P(0, -79, 91.5), P(0, -87, 90)], circle(18.5 * K, 24), { segs: 2, r: 0, edge: 1, scale: () => [0.74, 1.16] }), ir); lv(at(rivet(3 * K, 0.5), P(12.4, -83, 90), [0, Math.PI / 2, 0]), bt); lv(at(rivet(3 * K, 0.5), P(-12.4, -83, 90), [0, -Math.PI / 2, 0]), bt); }
  // action bars and their link
  for (const x of [-1, 1]) { M.bar.add('metal', slab([[104, -33, 1.5], [330, -30, 1.5], [330, -21, 1.5], [226, -21, 3], [220, -23, 3], [104, -23, 1.5]], x * 27.4, 4, { b: 0.9 }), { ...st2, r: 0.34, c: [0.1, 0.097, 0.092] }); M.bar.add('metal', face(scr(3.6, x + 0.7), x * 29.4, -28, 112, x < 0 ? 'L' : 'R'), st2); for (let k = 0; k < 4; k++) M.bar.add('metal', slab([[146 + k * 9, -31, 1], [149 + k * 9, -31, 1], [149 + k * 9, -25, 1], [146 + k * 9, -25, 1]], x * 29.4, 0.8, { b: 0.3, w: 0.4, s: 1, fn: 1 }), st2); }
  M.gate.add('metal', slab(oval(133.5, 194.5, -13.8, 7.8, 10.4), -25.8, 2.2, { b: 0.8, fn: 4 }), bt); M.gate.add('metal', face(rivet(2.6 * K, 0.4), -26.9, -3, 189, 'L'), st2);
  M.trigger.add('metal', sweep([P(0, -36, 60), P(0, -48, 55), P(0, -58, 57), P(0, -65, 63)], S2([[-4, -2.2, 1.4], [4, -2.2, 1.4], [4, 2.2, 1.4], [-4, 2.2, 1.4]]), { segs: 12, up: [0, 0, 1], scale: (t) => [1, 1.25 - 0.7 * t] }), bt);
  return { A, M };
}

let built = null;
export function gunGeometry() {
  if (built) return built; const { A, M } = buildGun(), g = { body: {} }; for (const k in A.sets) g.body[k] = A.geometry(k); for (const k in M) if (M[k]) { g[k] = {}; for (const m in M[k].sets) g[k][m] = M[k].geometry(m); }
  const all = []; for (const k in g) if (k !== 'bolt') for (const m in g[k]) all.push(g[k][m]); g.ao = occlusion(all, 0.0032); return (built = g);
}
/** createGun() -> { root, parts, set(lever, bolt, hammer, gate, trigger), muzzle, mats, tris } */
export function createGun() {
  const g = gunGeometry(), o = { ao: g.ao, blood: [0, 0.6, -1.9, -0.75, 1] }; const mats = { metal: gear('metal', { ...o, eng: [0.05, -0.029, 0.148, 0.088], soot: [0.5, 0.62, 0.85] }), wood: gear('wood', o), leather: gear('leather', o), fossil: gear('fossil', o) };
  const root = new THREE.Group(); root.name = 'gravemaker'; const parts = {}; let tris = 0;
  const piv = { body: [0, 0, 0], bolt: [0, 0, 0], hammer: GUN.hammer, lever: GUN.pivot, bar: [0, 0, 0], gate: P(-26, -3, 194), trigger: GUN.trigger };
  for (const k in piv) { const h = new THREE.Group(); h.position.set(...piv[k]); h.name = k; root.add(h); parts[k] = h; for (const m in g[k]) { const me = new THREE.Mesh(g[k][m], mats[m]); me.position.set(-piv[k][0], -piv[k][1], -piv[k][2]); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; h.add(me); tris += g[k][m].index.count / 3; } }
  const muzzle = new THREE.Object3D(); muzzle.position.set(...P(0, 23, 606)); root.add(muzzle);
  return { root, parts, muzzle, mats, tris, set(lever = 0, hammer = 0, gate = 0, trig = 0, shake = 0) { const l = clamp(lever, -0.05, 1.08); parts.lever.rotation.x = l * 1.02; const b = clamp((l - 0.12) / 0.88, 0, 1.05); parts.bolt.position.z = b * GUN.boltTravel + shake; parts.bar.position.z = b * GUN.barTravel; parts.hammer.rotation.x = hammer * 0.95; parts.gate.rotation.y = gate * 0.42; parts.trigger.rotation.x = -trig * 0.35; } };
}
