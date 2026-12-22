// The Pillared Hall: square megalith pillars, giant beams, a corbelled nave broken open at its far end. Side chambers and passages make a way round every fight.
import * as THREE from 'three';
import { floorMap, round, mat4 } from './temple.js';
import { noise3, smoothstep, lerp, rng, clamp } from '../../core/util.js';
import { makePaint } from './paint.js';
export const NAVE = { z0: -434, z1: -508, bay: 8.25, first: -437.5, px: 8, wall: 16 };
export const pz = (k) => NAVE.first - NAVE.bay * k;
/** Openings from the aisles: [side, z, width]. */
export const DOORS = [[-1, -447, 3.6], [-1, -476, 3.4], [-1, -497, 3.6], [1, -445, 3.6], [1, -466, 3.6], [1, -475.5, 3.6], [1, -500.5, 3.2]];
/** Where the roof has come down: over the far nave, and a bite in the west side. */
export const open = (x, y, z) => { const n = 0.28 * noise3(x * 0.4, y * 0.4, z * 0.4); return Math.hypot(x / 9, (z + 494) / 11.5) + n < 1 || Math.hypot((x + 7) / 5, (z + 470.5) / 5) + n < 1; };
export async function buildHall(B, ctx) {
  const { M, F } = B, r = rng(202), { z0, z1, wall } = NAVE; B.zone('halls'); M.paint = makePaint({ floor: () => 0, moss: 0.5, streak: 1, dark: 0.96 });
  const W = { mat: 'stone', hiTop: 5.4, moss: 0.4, size: [2, 5, 3], u: 1.15, v: 1, lean: 0.012 };
  B.floor(-16, 16, z1 - 3, z0 + 3.6, 0); B.pave(-16.1, 16.1, z1 - 2.6, z0 + 0.6, 0, { u: 1.4, v: 1.35, size: [1, 3, 2], seed: 31 });
  // ---- throat behind the beast's mouth, then the end walls
  for (const s of [-1, 1]) { s < 0 ? B.mw(-4.6, -430.4, -4.6, -434.3, 0, 9.4, W) : B.mw(4.6, -434.3, 4.6, -430.4, 0, 9.4, W); } B.pave(-4.8, 4.8, -434, -430.3, 0); B.slabs('z', -5.6, 5.6, -434.2, -430.6, 9.3, 1.2);
  B.mw(16, z0, -16, z0, 0, 23, { ...W, holes: [{ u: 16, w: 9.2, h: 9.4 }] }); B.door([0, 0, z0 - 0.4], 'z', { w: 8.6, h: 9.1, t: 1.7, d: 1.1, lt: 2 });
  B.mw(-16, z1, 16, z1, 0, 23, { ...W, holes: [{ u: 16, w: 7.6, h: 7.4 }] }); B.door([0, 0, z1 + 0.5], 'z', { w: 7.2, h: 7.1, t: 1.8, d: 1.2, lt: 2.2 });
  for (const s of [-1, 1]) B.solid(s * 3.7, s * 19, -0.3, 23, z1 - 3, z1); B.solid(-3.7, 3.7, 7.3, 23, z1 - 3, z1);
  // ---- aisles
  for (const s of [-1, 1]) {
    const D = DOORS.filter((d) => d[0] === s).sort((a, b) => b[1] - a[1]); s < 0 ? B.mw(-wall, z0, -wall, z1, 0, 12.7, { ...W, holes: D.map((d) => ({ u: z0 - d[1], w: d[2], h: 4.3 })) }) : B.mw(wall, z1, wall, z0, 0, 12.7, { ...W, holes: D.map((d) => ({ u: d[1] - z1, w: d[2], h: 4.3 })) });
    let a = z0; for (const d of [...D, [s, z1, 0]]) { const e = d[1] + d[2] / 2; B.solid(s * wall, s * 19, -0.3, 12.6, e, a); if (d[2]) { const lo = d[1] - d[2] / 2; B.solid(s * wall, s * 19, 4.4, 12.6, lo, e); B.door([s * (wall + 0.15), 0, d[1]], 'x', { w: d[2] - 0.1, h: 4.25, t: 0.9, d: 0.9, lt: 1.3, over: 0.7, col: false }); B.tunnel('x', lo, e, s * wall, s * 19, 0, 4.25, { lean: 0.02, lod0: 1 }); a = lo; } }
    for (let k = -1; k < 9; k++) { const b0 = Math.min(z0, pz(k)), b1 = Math.max(z1, pz(k + 1)); if (b0 - b1 < 1) continue; B.slabs('z', s > 0 ? 8.4 : -16.8, s > 0 ? 16.8 : -8.4, b1, b0, 12.55, 1.1, { gone: (x, z) => s < 0 && Math.abs(z + 470.5) < 3.2, col: false }); }
    for (let k = 0; k < 9; k++) { const z = pz(k), x = s * NAVE.px; if (s < 0 && k === 4) { B.mono(x, 0, z, 2.8, 3.3, 2.7, { mat: 'stoneD', rz: 0.05 }); B.mono(-11.4, 0.3, z - 3, 2.5, 5.4, 2.4, { mat: 'stoneD', rz: 1.5, ry: 0.7, sink: 0 }); B.mono(-4.4, 0.5, z + 3.4, 2.3, 3.4, 2.3, { mat: 'stoneD', rz: -1.35, ry: 0.4, sink: 0 }); continue; } pillar(B, x, z, r, k); }
    // beams from pillar to pillar carry the corbels
    for (let k = -1; k < 9; k++) { const b0 = Math.min(z0, pz(k)), b1 = Math.max(z1, pz(k + 1)); if (b0 - b1 < 1 || (s < 0 && (k === 3 || k === 4))) continue; M.box(mat4(s * 8, 13.5, (b0 + b1) / 2, r.range(-0.012, 0.012), 0, 0), 2.7, 2.2, b0 - b1 - 0.05, { mat: 'stoneD', bevel: 0.2, rough: 0.08, step: 0.9, chips: 0.6, chip: 2 }); B.occ.block(s * 8, 12.45, (b0 + b1) / 2, 2.4, 2.1, b0 - b1); }
  }
  B.corbel(0, 7.1, 2.1, 9.6, z1, z0, 14.6, 22.6, 5, { gone: open }); await ctx.tick();
  // stones that hang on in the gap, one wedged across the nave
  M.box(mat4(1.6, 15.8, -484, 0.1, 0.2, 0.26), 13, 1.6, 2, { mat: 'stoneD', bevel: 0.2, chips: 0.7, chip: 2 }); M.box(mat4(-5.6, 14.6, -474.8, 0.5, 0.5, -0.3), 4, 1.5, 2.2, { mat: 'stoneD', bevel: 0.2, chips: 0.7, chip: 2 });

  // ---- side chambers
  const room = (x0, x1, za, zb, h, H, o = {}) => { const Q = (s, f) => (H[s] || []).map((q) => ({ u: f(q[0]), w: q[1], h: 4 })), S = { ...W, lod0: 0, lean: -0.03 }; B.floor(x0 - 0.05, x1 + 0.05, za, zb, 0); B.pave(x0, x1, za, zb, 0); B.mw(x0, za, x1, za, 0, h + 1.1, { ...S, holes: Q('n', (c) => c - x0) }); B.mw(x1, zb, x0, zb, 0, h + 1.1, { ...S, holes: Q('s', (c) => x1 - c) }); B.mw(x0, zb, x0, za, 0, h + 1.1, { ...S, holes: Q('w', (c) => zb - c) }); B.mw(x1, za, x1, zb, 0, h + 1.1, { ...S, holes: Q('e', (c) => c - za) });
    const mx = (x0 + x1) / 2; for (const x of [mx - 3.4, mx + 3.4]) { const zz = (za + zb) / 2; B.mono(x, 0, zz, 1.5, h, 1.6, { mat: 'stoneD', taper: 0.1 }); } M.box(mat4(mx, h + 0.45, (za + zb) / 2, 0, 0.01, 0), x1 - x0 + 1, 1, 1.9, { mat: 'stoneD', bevel: 0.15, step: 0.9, chips: 0.5 }); B.slabs('z', x0 - 0.6, x1 + 0.6, za - 0.4, zb + 0.4, h + 0.8, 0.9, { gone: o.gone }); };
  const S = (a, b, c, d, h = 9.5) => B.solid(a, b, -0.3, h, c, d);
  // west
  room(-33, -19, -454, -440, 5.6, { e: [[-447, 3.4]], n: [[-29, 3.2]] }); S(-35, -33, -455.5, -438.5); S(-35, -33, -505.5, -488.5); S(-33, -19, -440, -438.5); S(-33, -30.6, -456, -454); S(-27.4, -19, -456, -454); B.solid(-30.6, -27.4, 3.9, 9.5, -456, -454, { col: false });
  B.tunnel('z', -30.6, -27.4, -470.6, -454, 0, 3.8); S(-33, -30.6, -470, -456); S(-27.4, -19, -472, -456); drum(B, -32, -476, 5.9, W, 0, 1.04, 11.6, r);
  B.floor(-26.4, -19, -477.7, -474.3, 0); B.tunnel('x', -477.7, -474.3, -26.6, -19, 0, 4.1); B.tunnel('z', -30.6, -27.4, -490.2, -481.4, 0, 3.8); S(-33, -30.6, -490, -482); S(-27.4, -19, -490, -480); room(-33, -19, -504, -490, 5.6, { e: [[-497, 3.4]], s: [[-29, 3.2]] }); S(-35, -19, -505.5, -504);
  // east
  room(19, 33, -452, -438, 5.6, { w: [[-445, 3.4]], n: [[28.5, 3.2]] }); S(33, 35, -505, -436.5); S(19, 33, -438, -436.5); S(19, 26.9, -462, -452); S(30.1, 33, -462, -452); B.tunnel('z', 26.9, 30.1, -462, -452, 0, 3.8);
  room(19, 33, -480, -462, 6.4, { w: [[-466, 3.4], [-475.5, 3.4]], s: [[28.5, 3.2]], n: [[28.5, 3.2]] }, { gone: (x, z) => Math.abs(z + 473.6) < 1.7 });
  B.tunnel('z', 26.9, 30.1, -496.6, -480, 0, 3.8); S(19, 26.9, -496, -480); S(30.1, 33, -496, -480); drum(B, 30.5, -500.8, 4.8, W, Math.PI, 0, 11, r); B.tunnel('x', -502.1, -498.9, 19, 25.9, 0, 4.1); S(19, 26.2, -498.9, -496); S(19, 26.5, -508, -502.1);
  await ctx.tick();

  // the passages meet the round rooms at a slant: short pieces of wall close the corner
  for (const [x, a, b] of [[-27.4, -472.5, -470.3], [-27.4, -481.7, -479.5]]) { B.mw(x, a, x, b, 0, 4.4, { ...W, ext: 0, lod0: 1, noNook: true }); M.box(mat4(x - 1.2, 4.7, (a + b) / 2, 0, 0, 0), 4.4, 0.9, 2.6, { mat: 'stone', lod0: 1 }); }
  B.mw(26.9, -496.3, 26.9, -497.9, 0, 4.4, { ...W, ext: 0, lod0: 1, noNook: true }); M.box(mat4(28.2, 4.7, -497, 0, 0, 0), 4, 0.9, 2, { mat: 'stone', lod0: 1 });
  // ---- carved panels: the three beasts of the temple, over and over, each hall a little more broken
  for (const [f, x, z, n, w, h, fl] of [[0, -15.9, -456.4, [1, 0], 8, 6.4], [1, 15.9, -455.4, [-1, 0], 7.4, 6.6, true], [2, -15.9, -486.6, [1, 0], 6.8, 6.6], [1, 15.9, -487.8, [-1, 0], 7.4, 6.6], [0, 15.9, -438.6, [-1, 0], 5.4, 5, true], [2, -15.9, -438.8, [1, 0], 5.4, 5.2]]) B.relief(f, [x, 1.3, z], n, w, h, { flipX: !!fl });
  B.relief(1, [-32.9, 0.5, -447], [1, 0], 5.4, 4.6); B.relief(2, [32.9, 0.6, -471], [-1, 0], 5.4, 5); B.relief(0, [32.9, 0.6, -445], [-1, 0], 5.6, 4.4, { flipX: true }); B.relief(0, [-32.9, 0.6, -497], [1, 0], 5.8, 4.4); for (const s of [-1, 1]) B.relief(s < 0 ? 0 : 1, [s * 10.4, 1.2, z1 + 0.1], [0, 1], 6.6, 7, { flipX: s > 0 });
  // ---- floor: burning seams along the sides of the nave, rubble under the breach
  for (const c of [[[-5.6, 0.02, -441], [-4.8, 0.02, -448], [-6, 0.02, -455], [-5.2, 0.02, -462]], [[5.4, 0.02, -455], [6, 0.02, -463], [4.9, 0.02, -470], [5.8, 0.02, -478]], [[-5.8, 0.02, -482], [-4.6, 0.02, -490], [-6, 0.02, -498.6]], [[12.8, 0.02, -481], [11.4, 0.02, -488], [13, 0.02, -496]], [[-13, 0.02, -447], [-11.6, 0.02, -453], [-13.2, 0.02, -460]]]) B.crack(c, 0.6, 1);
  B.mound(-6.8, -469.5, 6.2, 6, 1.9, 0, { blocks: 40, seed: 31, size: [0.6, 1.7], bmat: 'stoneM' }); B.mound(3.6, -493, 3.6, 3.4, 0.9, 0, { blocks: 20, seed: 32, size: [0.5, 1.4], bmat: 'stoneM' });
  for (const [x, z, sx, sy, sz, a] of [[-2.8, -451, 2.7, 1.35, 1.4, 0.3], [3, -457, 2.4, 1.35, 1.4, -0.5], [1.4, -481, 2.7, 1.3, 1.4, 0.1], [-2.6, -487, 2.1, 1.4, 1.4, 0.8], [12.4, -458, 2, 1.3, 1.3, 0.4], [-12.4, -490, 2.2, 1.3, 1.3, 1.1], [-26, -497, 2.4, 1.1, 1.3, 0.15], [24.6, -443, 2.2, 1.2, 1.3, 0.6]]) B.mono(x, 0, z, sx, sy, sz, { mat: 'stoneD', ry: a, taper: 0.08, sink: 0.15 }); B.rocks(0, -471, 15, 34, 120, 0, 8, { s: [0.15, 0.55] });
  B.mono(-31.2, 0, -447, 1.7, 1.05, 3.4, { mat: 'stoneD', taper: 0.03, sink: 0.1 });
  for (const [x, z, s] of [[-12.4, -442, 1], [12.4, -450, 1], [12.6, -472, 0.9], [-12.6, -482, 1], [12.4, -505, 1], [-12.2, -505.4, 1], [-30.8, -441.4, 0.85], [-20.4, -452.4, 0.8], [31.2, -439.6, 0.85], [20.6, -450.4, 0.8], [31.4, -478.4, 0.9], [20.6, -470.6, 0.85], [-31.4, -502.4, 0.85], [-20.6, -491.4, 0.8], [-36.4, -473, 0.8], [33.6, -503.2, 0.8]]) B.bowl(x, 0, z, s, 1.25);
  for (const [x, z] of [[-29, -462], [28.5, -457], [28.5, -488], [-29, -486]]) B.crack([[x - 0.4, 0.02, z + 3], [x + 0.5, 0.02, z], [x - 0.3, 0.02, z - 3]], 0.4, 1);
  // ---- roots through the breach, vines, flesh from the joints
  const root = (p, q, c) => F.root(p, q, { corrupt: c });
  root([[-6, 27, -486], [-4.6, 21, -487.4], [-6.4, 15, -486.6], [-8.8, 9, -485.4], [-9.6, 3, -484.6], [-12.4, 0.1, -482.6]], [0.75, 0.7, 0.6, 0.5, 0.42, 0.1], 0.35); root([[6, 27, -499], [5, 20, -497.6], [6.4, 13, -497], [6.2, 6, -495.8], [4.6, 0.2, -492.6]], [0.6, 0.55, 0.5, 0.36, 0.1], 0.3); root([[1.5, 25, -503], [0.4, 19, -504.6], [-2.4, 13, -506.4], [-5.4, 7, -507.3], [-6.4, 0.1, -505.4]], [0.6, 0.5, 0.45, 0.36, 0.12], 0.5); root([[-9.6, 17, -471], [-10.4, 10, -471.4], [-9.4, 4.4, -472.4], [-7.4, 1.8, -473.6]], [0.5, 0.45, 0.35, 0.1], 0.3); root([[4, 23, -484], [7.2, 14.9, -479], [8.2, 14.8, -470], [8, 14.9, -461]], [0.5, 0.45, 0.36, 0.1], 0.4);
  for (const [x, y, z, l] of [[-3, 21, -486, 9], [2, 20, -488, 12], [4.8, 18, -490, 10], [-5, 18, -493, 11], [-1, 21, -500, 13], [3.4, 20, -503, 10], [-7.2, 15, -468.4, 7], [-7.6, 14, -473, 8], [-4.4, 17, -470, 6], [2.6, 15, -483.8, 5]]) F.vine([x, y, z], l, { leaves: 0.55, corrupt: 0.25 });
  const fl = (p, q, s) => F.flesh(p, { r: q, seed: s }); let sd = 1; for (const [s, k] of [[1, 1], [-1, 2], [1, 4], [-1, 6], [1, 7], [-1, 0]]) { const x = s * 8, z = pz(k), h = r.range(4, 8); fl([[x - s * 2.6, 0.1, z + 1.4], [x - s * 1.5, 0.8, z + 1], [x - s * 1.36, h * 0.5, z + 0.4], [x - s * 1.3, h, z - 0.6]], 0.34, sd++); fl([[x + 0.6, 0.1, z + 2.4], [x + 0.4, 1.4, z + 1.5], [x - 0.4, h * 0.7, z + 1.4], [x + 0.3, h * 1.2, z + 1.3]], 0.26, sd++); F.flesh({ p: [x - s * 1.4, h * 0.6, z], n: [-s, 0, 0], r: 1.1 }, { seed: sd++ }); }
  for (const [x, y, z, a, b, R] of [[-15.8, 4, -463, 1, 0, 2], [15.8, 5, -470.6, -1, 0, 2.2], [15.8, 3, -495, -1, 0, 1.6], [6.4, 6, -507.8, 0, 1, 2], [-32.8, 2.4, -443, 1, 0, 1.4], [32.8, 3, -465, -1, 0, 1.6], [-37, 3, -479, 1, 0, 1.6]]) { F.flesh({ p: [x, y, z], n: [a, 0, b], r: R }, { seed: sd++ }); fl([[x, y + R * 1.6, z - b * 2], [x + a * 0.3, y, z + b * 0.3], [x + a * 0.5, y - R, z + a], [x + a * 1.4, 0.1, z + a * 1.6 + b * 1.4]], 0.3, sd++); }
  F.scatter({ kinds: { fern: 5, moss: 4, grass: 3, creeper: 2 }, bounds: [-13, 9, -504, -464], spacing: 1.7, y: (x, z) => (Math.hypot((x + 6.8) / 6.2, (z + 469.5) / 6) < 0.95 ? 1.9 * smoothstep(1, 0.08, Math.hypot((x + 6.8) / 6.2, (z + 469.5) / 6)) : 0.01), seed: 91, area: (x, z) => (open(x * 0.8, 20, z) ? 0.5 : 0), corrupt: () => 0.3, scale: [0.4, 0.85] });
  B.dust.push([-13, 13, 0.3, 14, -505, -436, 1500], [20, 33, 0.3, 6, -479, -463, 260]);
}
/** Three fitted stones and a spreading head, square, 12.5 m. */
function pillar(B, x, z, r, k) { const M = B.M, H = [0, 4.6, 8.7, 11.4, 12.5], w = [2.9, 2.55, 2.35, 3.2]; for (let i = 0; i < 4; i++) { const h = H[i + 1] - H[i], a = r.range(-0.035, 0.035), q = w[i] * r.range(0.97, 1.03); M.box(mat4(x + r.range(-0.05, 0.05), H[i] + h / 2 - (i ? 0 : 0.15), z + r.range(-0.05, 0.05), 0, a, r.range(-0.008, 0.008)), q, h - 0.02 + (i ? 0 : 0.3), q, { mat: i === 3 || (i + k) % 3 === 1 ? 'stoneD' : 'stone', bevel: 0.2, rough: 0.09, step: i > 1 ? 1.2 : 0.62, chips: 0.5, chip: 2, lod0: i > 1 ? 1 : 0, foot: i ? undefined : -0.1, r, warp: i === 3 ? (p) => { const t = 0.86 + 0.14 * (p[1] / h + 0.5); p[0] *= t; p[2] *= t; } : null }); } B.col.block(x, -0.3, z, 2.75, 12.9, 2.75); B.occ.block(x, -0.3, z, 2.45, 12.9, 2.45); }
/** Round chamber with a beehive roof. a0: direction of the way in, off: angle of the passages from it (0: single one to the south). */
function drum(B, cx, cz, R, W, a0, off, top, r) {
  const L = Math.PI * 2 * R, h = 5.4, hole = (u, w) => ({ u, w, h: 4.15 }), S = off ? [hole(0, 3.4), hole(L, 3.4), hole(off * R, 3.3), hole((Math.PI * 2 - off) * R, 3.3)] : [hole(0, 3.3), hole(L, 3.3), hole(((Math.PI / 2 + 0.42 - a0 + Math.PI * 2) % (Math.PI * 2)) * R, 3.3)];
  B.M.mega(round(cx, cz, R, -0.2, { inward: true, a0 }), L, h + 0.2, { ...W, u: 1, seed: Math.round(cx), holes: S.map((q) => ({ ...q, h: q.h + 0.2 })) }); B.floor(cx - R - 1, cx + R + 1, cz - R - 0.6, cz + R + 0.6, 0); B.M.mega(floorMap(cx - R, cz + R, 0), R * 2, R * 2, { mat: 'paving', u: 1.15, v: 1.1, size: [1, 3, 2], deep: 0.09, edge: 0.06, puff: 0.012, rough: 0.014, out: 0.02, tilt: 0.012, moss: 0.5, mix: 0, noNook: true, gone: (u, v) => Math.hypot(u - R, v - R) > R + 0.7 });
  const n = 20, P = (t, q) => [cx + Math.cos(t) * q, cz + Math.sin(t) * q]; for (let i = 0; i < n; i++) { const t0 = (i / n) * Math.PI * 2, t1 = ((i + 1) / n) * Math.PI * 2, tm = (t0 + t1) / 2; let o; if (off) { const near = Math.min(tm, Math.PI * 2 - tm); o = near < 0.36 || Math.abs(near - off) < 0.3; } else o = Math.abs(tm - Math.PI) < 0.42 || Math.abs(tm - (Math.PI / 2 + 0.42)) < 0.44; B.prism([P(t0, R), P(t1, R), P(t1, R + 2.4), P(t0, R + 2.4)], o ? 4.2 : -0.3, h + 0.5, { col: !o }); }
  B.hive(cx, cz, R, 1.5, h, top, 6);
  B.M.mega(round(cx, cz, R + 1.15, h - 0.6, { inward: true }), Math.PI * 2 * (R + 1.15), top - h + 1.2, { mat: 'core', lod0: 1, u: 1.6, v: 1.6, moss: 0, tone: 0.25, noNook: true }); B.M.box(mat4(cx, top + 0.45, cz, 0, 0.3, 0), 6, 1, 6, { mat: 'stoneD', lod0: 1 }); B.occ.block(cx, top, cz, 5.4, 0.9, 5.4);
}
