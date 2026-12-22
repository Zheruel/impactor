// What stands around the fights: the crag, the great hall from outside, spire and towers, the dead court over the crypt.
import * as THREE from 'three';
import { floorMap, mat4, sweep, archPts } from './build.js';
import { southY } from '../plan.js';
import { noise3, fbm3, smoothstep, lerp, clamp } from '../../core/util.js';
import { makePaint } from './paint.js';
import { crown, emblem } from './ward.js';
/** Rock the keep grows out of. Stays below every floor. */
export function cragY(x, z) {
  const ax = Math.abs(x), far = Math.hypot(Math.max(0, ax - 70), Math.max(0, -690 - z)); let y = -4 - 34 * smoothstep(0, 120, far) + 13 * fbm3(x * 0.021, 4, z * 0.021, 4) * smoothstep(0, 40, far) + 3 * noise3(x * 0.09, 6, z * 0.09);
  const chasm = smoothstep(-561, -570, z) * smoothstep(-606, -590, z) * smoothstep(75, 45, ax) + 0.6 * smoothstep(-556, -585, z) * smoothstep(45, 70, ax); y = lerp(y, -44, clamp(chasm)); if (z < -509 && z > -562 && ax < 60) y = Math.min(y, -10); if (z < -596) y = Math.min(y, lerp(y, -20, smoothstep(-596, -606, z)));
  if (z > -432 && ax < 66) y = Math.min(y, -3); if (z > -512 && z <= -432 && ax < 46) y = Math.min(y, -3); return lerp(southY(x, -350, false) - 0.3, y, smoothstep(-350, -372, z));
}
export async function buildOuter(B, ctx) {
  const { M, r } = B; B.zone('crag'); M.paint = null;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const x0 = -210 + i * 70, z0 = -350 - j * 72; M.sheet('crag', 16, 16, (a, b, o) => { o[0] = x0 + a * 70; o[2] = z0 - b * 72; o[1] = cragY(o[0], o[2]); }, (x, y, z, c, nx, ny) => { const k = 0.55 + 0.2 * noise3(x * 0.05, y * 0.05, z * 0.05); c[0] = c[1] = c[2] = k; }, { far: 1 }); }
  // ---- hall: walls, buttresses, broken roof
  B.zone('hallx'); M.paint = makePaint({ floor: () => 0, moss: 1.2, streak: 1.4 }); const H = { mat: 'stoneM', course: [0.8, 1.3], block: [1.1, 2.6], lod0: 1, down: 1 };
  // front: tall gable with the portal, a great dead window over it, stair turrets
  B.solid(-19, -4.05, -0.3, 30, -434, -430.4); B.solid(4.05, 19, -0.3, 30, -434, -430.4); B.solid(-4.05, 4.05, 9.4, 13.5, -434, -430.4, { col: false }); B.solid(-19, -4.5, 13, 30, -434, -431, { col: false }); B.solid(4.5, 19, 13, 30, -434, -431, { col: false }); B.occ.prism([[-19, -431], [19, -431], [19, -434], [-19, -434]], 30, 31);
  const gable = (u) => { const x = Math.abs(u - 19); return lerp(47, 31.5, x / 19) + 0.6 * noise3(u, 2, 2) - (u > 26 && u < 33 ? 4 : 0); };
  const win = { u: 19, w: 9, h: 15, spring: 7, v0: 14, kind: 'arch', point: 0.6 }, por = { u: 19, w: 9.4, h: 10, spring: 5.5, kind: 'arch', point: 0.4 };
  B.wall(-19, -430.4, 19, -430.4, 0, 47, { ...H, lod0: 0, hiTop: 9, top: gable, holes: [win, por, { u: 7, w: 1, h: 4, spring: 3.4, v0: 17, kind: 'arch' }, { u: 31, w: 1, h: 4, spring: 3.4, v0: 17, kind: 'arch' }] });
  B.arch([0, 14, -430.6], 'z', { w: 9, h: 15, spring: 7, t: 0.9, d: 1.4, point: 0.6, jamb: true }); for (const x of [-2.25, 0, 2.25]) M.tube('stoneD', [[x, 14, -430.9], [x, 21, -430.9], [x * 0.92, x ? 25 : 28.4, -430.9]], 0.2, { sides: 6, segs: 5, color: [0.5, 0.5, 0.5] }); for (const s of [-1, 1]) M.tube('stoneD', [[s * 2.25, 21, -430.9], [s * 1.6, 23.6, -430.9], [0, 25, -430.9], [-s * 2, 26.2, -430.9]], 0.16, { sides: 6, segs: 10, color: [0.5, 0.5, 0.5] });
  // portal: four receding orders, the inner one set with teeth, bone shafts at the sides
  for (let i = 0; i < 3; i++) B.arch([0, 0, -430.1 + i * 0.75], 'z', { w: 8.1 + i * 1.5, h: 9.1 + i * 0.85, spring: 5.2 + i * 0.1, t: 0.72, d: 0.8, point: 0.4, teeth: i === 0 ? 0.6 : 0, tone: 0.62 - i * 0.04 }); B.solid(-7.2, -4.1, -0.3, 6, -430.4, -428.6); B.solid(4.1, 7.2, -0.3, 6, -430.4, -428.6);
  for (const s of [-1, 1]) { B.femur([s * 7.9, 0, -428.4], [s * 7.7, 9.2, -428.7], 0.62, { seed: s + 4 }); B.femur([s * 9.3, 0, -428.9], [s * 9.1, 8, -429.1], 0.5, { seed: s + 8 }); }
  emblem(B, [0, 12.2, -430.15], [1, 0, 0], [0, 0, 1], 1.35);
  for (const s of [-1, 1]) { B.buttress(s * 12.4, -430.4, [0, 1], 2.6, 3.4, 25, 0, { ...H, lod0: 0 }); B.buttress(s * 18.3, -430.4, [0, 1], 2.6, 3.4, 29, 0, { ...H, lod0: 0 }); B.tower(s * 19, -433, 2.6, 12, 41, { ...H, solid: false }); M.box(mat4(s * 19, 44, -433), 0.01, 0.01, 0.01, { lod0: 1 }); cone(B, s * 19, 41, -433, 3, 8.5); }
  // sides: aisle wall, lean-to roof, high wall with flyers
  for (const s of [-1, 1]) { const w = (x, y0, y1, o = {}) => (s < 0 ? B.wall(-x, -510, -x, -432, y0, y1, { ...H, ...o }) : B.wall(x, -432, x, -510, y0, y1, { ...H, ...o })), wins = (y, wd, h) => Array.from({ length: 8 }, (_, k) => ({ u: s < 0 ? 72.5 - (5.6 + 8.25 * k) + 5.5 : 9.65 + 8.25 * k - 0, w: wd, h, spring: h * 0.68, v0: y, kind: 'arch' }));
    w(19, 0, 12.2); w(9.6, 12, 31, { gone: s < 0 ? (u, v) => Math.abs(-510 + u - 0.12 + 470.5) < 3.4 + (v + 3) * 0.75 + noise3(u, v, 1) * 1.2 && v < 17 : null, holes: s < 0 ? Array.from({ length: 8 }, (_, k) => ({ u: 510 - (441.6 + 8.25 * k), w: 2.8, h: 5.4, spring: 3.6, v0: 1.1, kind: 'arch' })) : Array.from({ length: 8 }, (_, k) => ({ u: 441.6 + 8.25 * k - 432, w: 2.8, h: 5.4, spring: 3.6, v0: 1.1, kind: 'arch' })) });
    slates(B, [s * 19.6, 11.8, -432], [0, 0, -78], [-s * 10, 4, 0], 40, 9, s > 0 ? 3 : 4, 0.05); for (let k = 0; k <= 8; k++) { const z = -437.5 - 8.25 * k; B.buttress(s * 19, z, [s, 0], 1.9, 3, 17, -2, { ...H, col: false }); B.occ.block(s * 20, 0, z, 2, 16, 1.7); M.tube('stoneD', [[s * 20.2, 16, z], [s * 15.5, 20.6, z], [s * 9.4, 22.8, z]], (t) => 0.62 + 0.25 * t, { sides: 6, segs: 8, color: [0.5, 0.5, 0.49] }); B.occ.beam([s * 20.2, 16, z], [s * 9.4, 22.8, z], 0.5, 4); cone(B, s * 20.6, 17, z, 0.9, 3.6, 4); } }
  // main roof: slates over the ridge with a long tear in the middle, trusses showing
  const torn = (x, z) => { const d = Math.hypot((x + 3) / 9, (z + 468) / 13) + 0.35 * noise3(x * 0.3, 1, z * 0.3); return d < 1 || Math.hypot((x - 5) / 5, (z + 495) / 5) + 0.3 * noise3(x * 0.4, 2, z * 0.4) < 1; }; B.torn = torn;
  for (const s of [-1, 1]) slates(B, [s * 10.8, 30.2, -431.6], [0, 0, -79], [-s * 10.8, 16.4, 0], 44, 11, 7 + s, 0.03, (x, y, z) => torn(x, z)); for (let k = 0; k < 11; k++) { const z = -433 - k * 7.6; for (const s of [-1, 1]) B.beam([s * 10.2, 30, z], [0, 46, z], 0.4, 0.5, { far: 260 }); B.beam([-9.8, 31, z], [9.8, 31, z], 0.4, 0.45, { far: 260 }); } B.beam([0, 46.2, -432], [0, 46.2, -458], 0.4, 0.5, { far: 260 }); B.beam([0, 46.2, -482], [0, 46.2, -510], 0.4, 0.5, { far: 260 });
  // rear gable
  B.solid(-19, -3.6, -0.3, 30, -511, -508); B.solid(3.6, 19, -0.3, 30, -511, -508); B.solid(-3.6, 3.6, 7.2, 30, -511, -508, { col: false }); B.wall(19, -511, -19, -511, 0, 47, { ...H, top: (u) => gable(38 - u) - 1 - (u < 12 ? 6 * smoothstep(12, 5, u) : 0), holes: [{ u: 19, w: 10, h: 12, spring: 5, v0: 16, kind: 'arch' }] });
  await ctx.tick();
  // ---- spire (west) and the broken tower (east)
  B.tower(-36, -476, 8.9, -3, 70, { ...H, gone: (u, v) => { const a = -u / 8.9; return v < 14 && Math.cos(a) > 0.15; }, lean: 0.05, course: [1, 1.5], block: [1.4, 2.8], holes: Array.from({ length: 9 }, (_, i) => ({ u: 4 + i * 6.1, w: 1, h: 4.5, spring: 3.6, v0: 16 + ((i * 11) % 44), kind: 'arch' })) }); crown(B, -36, -476, 6, 70); cone(B, -36, 71, -476, 5.2, 27, 9); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; B.M.tube('kbone', [[-36 + Math.cos(a) * 5.4, 66, -476 + Math.sin(a) * 5.4], [-36 + Math.cos(a) * 9, 72, -476 + Math.sin(a) * 9], [-36 + Math.cos(a) * 8.6, 80, -476 + Math.sin(a) * 8.6], [-36 + Math.cos(a) * 6, 87, -476 + Math.sin(a) * 6]], (t) => 1.05 * (1 - t * 0.93), { sides: 8, segs: 12, color: [0.42, 0.39, 0.33] }); }
  B.tower(33, -502, 7.9, -3, 68, { ...H, gone: (u, v) => { const a = -u / 7.9; return v < 14 && (Math.cos(a) < -0.1 || Math.sin(a) > 0.3); }, lean: 0.025, top: (u) => 46 + 16 * noise3(u * 0.075, 3, 5) + 4 * noise3(u * 0.5, 8, 1), holes: Array.from({ length: 6 }, (_, i) => ({ u: 3 + i * 8, w: 1.1, h: 4, spring: 3.2, v0: 14 + ((i * 7) % 26), kind: 'arch' })) });
  B.tower(-58, -560, 8, -30, 54, { ...H, lean: 0.02 }); crown(B, -58, -560, 6.4, 54);
  // chapel blocks against the aisles
  for (const [x0, x1, z0, z1, h] of [[-34.5, -19, -455.5, -438.5, 10], [-34.5, -19, -505.5, -488.5, 10], [19, 34.5, -453.5, -436.5, 10], [19, 34.5, -481.5, -460.5, 11]]) { const px = x0 < 0 ? -29 : 28.5, hl = (u, y) => (y ? [{ u, w: 4.4, h: 5, spring: 5, kind: 'rect', v0: 0 }] : []), nn = z0 !== -505.5, ss = z0 === -505.5 || z0 === -481.5; B.wall(x0, z1, x1, z1, 0, h, { ...H, holes: hl(px - x0, ss) }); B.wall(x1, z0, x0, z0, 0, h, { ...H, holes: hl(x1 - px, nn) }); x0 < 0 ? B.wall(x0, z0, x0, z1, 0, h, H) : B.wall(x1, z1, x1, z0, 0, h, H); const xm = (x0 + x1) / 2, lo = x0 < 0 ? x0 - 0.5 : x1 + 0.5, hi = x0 < 0 ? x1 : x0; slates(B, x0 < 0 ? [lo, h, z1 + 0.4] : [lo, h, z1 + 0.4], [0, 0, z0 - z1 - 0.8], [hi - lo, 5, 0], 12, 8, 5, 0.06); }
  await ctx.tick();
  // ---- dead court over the crypt: broken paving, weeds, a hole that lets the storm in
  B.zone('court'); M.paint = makePaint({ floor: () => 0.6, moss: 1.8 }); const cy = (x, z) => 0.75 + 0.5 * noise3(x * 0.12, 3, z * 0.12) + 0.9 * smoothstep(9, 5, Math.hypot(x + 14, z + 534)); const pit = (x, z) => Math.hypot((x + 14) / 3.7, (z + 534) / 3.2) + 0.3 * noise3(x * 0.8, 1, z * 0.8) < 1; B.pit = pit;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) M.wall(floorMap(-62 + i * 31, -511 - j * 25, cy), 31, 25, { mat: i % 2 === j ? 'paving' : 'stoneM', lod0: 1, course: [1.6, 2.6], block: [1.6, 3], out: 0.12, tilt: 0.08, gone: (u, v) => { const x = -62 + i * 31 + u, z = -511 - j * 25 - v; return pit(x, z) || (Math.abs(x) < 4.6 && z > -524) || (x > 34 && z < -555); } });
  M.sheet('ground', 60, 26, (a, b, o) => { o[0] = -62 + a * 124; o[2] = -511 - b * 50; o[1] = cy(o[0], o[2]) - 0.22 - (pit(o[0], o[2]) ? 3 : 0); }, (x, y, z, c) => { c[0] = c[1] = c[2] = 0.5; c[3] = 255 * clamp(0.4 + noise3(x * 0.2, 3, z * 0.2)); });
}
/** Overlapping slates on a sloped plane: o corner, u along the eaves, v up the slope. */
export function slates(B, o, u, v, nu, nv, seed, gone = 0.04, hole = null) {
  const M = B.M, lu = Math.hypot(...u), lv = Math.hypot(...v), U = u.map((q) => q / lu), W = v.map((q) => q / lv); let N = [U[1] * W[2] - U[2] * W[1], U[2] * W[0] - U[0] * W[2], U[0] * W[1] - U[1] * W[0]]; const flip = N[1] < 0; if (flip) N = N.map((q) => -q); const m = (a, b, d, q) => { const A = flip ? lu - a : a; for (let i = 0; i < 3; i++) q[i] = o[i] + U[i] * A + W[i] * b + N[i] * d; }, T = [0, 0, 0], q0 = M.paint;
  M.wall(m, lu, lv, { mat: 'stoneD', lod0: 1, course: [lv / nv * 0.9, lv / nv * 1.1], block: [lu / nu * 0.7, lu / nu * 1.4], out: 0.05, tilt: 0.06, tone: 0.42, chips: 0, deep: 0.06, seed, occ: true, mix: 0, gone: (a, b, rr) => { if (rr() < gone) return true; if (!hole) return false; m(a, b, 0, T); return hole(T[0], T[1], T[2]); } });
  // boards seen from underneath
  const f = (a, b, d, q) => m(lu - a, b, -0.16 + d * -1, q); M.wall(f, lu, lv, { mat: 'kwood', lod0: 1, course: [0.5, 0.8], block: [3, 5], out: 0.03, tone: 0.34, chips: 0, deep: 0.05, seed: seed + 50, mix: 0, gap: 0.02, gone: (a, b, rr) => { if (rr() < gone) return true; if (!hole) return false; m(lu - a, b, 0, T); return hole(T[0], T[1], T[2]); } });
}
export function cone(B, x, y, z, R, h, n = 8) { const g = new THREE.ConeGeometry(R, h, n, 5); g.computeVertexNormals(); B.M.geo('stoneD', g.toNonIndexed().index ? g : (() => { const q = g.toNonIndexed(); q.computeVertexNormals(); q.setIndex(Array.from({ length: q.attributes.position.count }, (_, i) => i)); return q; })(), mat4(x, y + h / 2, z), { color: [0.36, 0.37, 0.38] }); B.occ.cyl(x, y, z, R * 0.6, h * 0.7, 6); }
