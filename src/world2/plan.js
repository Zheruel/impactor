// The march on Ossuary Keep: pure layout data shared by both halves of the level. No three.js, no side effects.
// SEAM: the keep's front wall stands at z = -350. South terrain ends there at y = 0 with a 9 m wide opening centred on x = 0.
// Everything with z < -350 (and the wall itself, which is 3 m thick and grows from z = -350 toward -Z) belongs to keep/**.
import { fbm3, noise3, smoothstep, clamp, lerp, rng } from '../core/util.js';

export const SEAM_Z = -350;
export const LEVEL = { minX: -210, maxX: 210, minZ: -690, maxZ: 60 };
/** Playable bounds (nav grid). Keep all walkable floor inside this. Nav looks for floors between y = -20 and y = 60. */
export const BOUNDS = { minX: -112, maxX: 112, minZ: -684, maxZ: 32 };
export const START = { pos: [0, 5], yaw: 0 };

/** Gates: centre on the floor (x, y, z), clear opening w x h, blocking box is `d` deep along z. Passage direction is -Z unless `axis: 'x'`. */
export const GATES = {
  trenchesOut: { x: 0, y: -2.4, z: -288, w: 10, h: 7, d: 1.6, owner: 'south' },
  wardIn: { x: 0, y: 0, z: -351.5, w: 9, h: 9, d: 1.6, owner: 'keep' },
  wardOut: { x: 0, y: 0, z: -431, w: 8, h: 9, d: 1.6, owner: 'keep' },
  hallsOut: { x: 0, y: 0, z: -510, w: 7, h: 7, d: 1.6, owner: 'keep' },
  cisternOut: { x: 38, y: -6, z: -558, w: 6, h: 5, d: 1.6, owner: 'keep' },
  throneIn: { x: 0, y: 12, z: -604, w: 8, h: 9, d: 1.6, owner: 'keep' },
};
/** Zones in play order. box = [minX, maxX, minZ, maxZ] of the walkable area, y = main floor height, path = centre line [x, z] in walking order. */
export const ZONES = [
  { key: 'landfall', name: 'Landfall', owner: 'south', box: [-36, 36, -44, 26], y: -8.5, path: [[0, 5], [0, -20], [0, -42]] },
  { key: 'deadwood', name: 'The Deadwood', owner: 'south', box: [-68, 76, -150, -44], y: -6, path: [[0, -48], [38, -64], [52, -90], [44, -120], [4, -146]], left: [[0, -48], [-36, -64], [-52, -92], [-42, -122], [-4, -146]] },
  { key: 'trenches', name: 'The Trenches', owner: 'south', box: [-95, 95, -286, -152], y: -4, path: [[0, -152], [0, -186], [0, -238], [0, -284]] },
  { key: 'gorge', name: 'Broken Span', owner: 'south', box: [-68, 34, -350, -290], y: -2, path: [[0, -290], [0, -300], [0, -340], [0, -349]], left: [[-10, -294], [-58, -306], [-56, -320], [-58, -333], [-14, -345]] },
  { key: 'ward', name: 'Outer Ward', owner: 'keep', box: [-62, 62, -430, -353], y: 0, path: [[0, -353], [0, -390], [0, -430]] },
  { key: 'halls', name: 'The Long Nave', owner: 'keep', box: [-34, 34, -510, -432], y: 0, path: [[0, -432], [0, -510]] },
  { key: 'cistern', name: 'The Drowned Crypt', owner: 'keep', box: [-46, 46, -560, -511], y: -6, path: [[0, -511], [0, -530], [38, -558]] },
  { key: 'rampart', name: 'The Storm Walk', owner: 'keep', box: [-60, 66, -603, -560], y: 12, path: [[38, -560], [50, -580], [0, -588], [0, -603]] },
  { key: 'throne', name: "The King's Court", owner: 'keep', box: [-34, 34, -674, -606], y: 12, center: [0, -640], radius: 34, path: [[0, -604], [0, -640]] },
];
export const zone = (k) => ZONES.find((z) => z.key === k);
/** Skyline of the keep as seen from the march. The far silhouette uses exactly this; build the real masses to match so the swap is invisible.
 *  [x, z, width x, depth z, base y, top y, kind] kind: wall | tower (round) | hall (gabled roof, ridge along z) | broken (jagged top) | spire (tapering). */
export const SKYLINE = [
  [-62, -351.5, 96, 3, -2, 19, 'wall'], [62, -351.5, 96, 3, -2, 19, 'wall'],
  [-12.5, -354, 14, 14, -2, 36, 'tower'], [13, -354, 13, 13, -2, 31, 'broken'], [0, -353, 13, 6, 9, 25, 'wall'],
  [-66, -354, 13, 13, -4, 29, 'broken'], [70, -354, 14, 14, -4, 34, 'tower'], [-109, -354, 12, 12, -8, 25, 'tower'], [110, -354, 12, 12, -8, 21, 'broken'],
  [0, -471, 38, 78, 0, 47, 'hall'], [-36, -476, 17, 17, 0, 98, 'spire'], [33, -502, 15, 15, 0, 68, 'broken'],
  [-58, -560, 16, 16, 0, 54, 'tower'], [56, -582, 16, 16, 0, 60, 'tower'],
  [0, -640, 84, 84, 0, 52, 'broken'],
];

// ------------------------------------------------------------------------------------------------ south terrain
const PATHS = {
  gully: [[-4, -46], [-34, -62], [-52, -90], [-44, -122], [-6, -146]], ridge: [[4, -46], [36, -62], [52, -88], [46, -118], [6, -146]],
  link: [[-46, -100], [-16, -105], [10, -93], [40, -94]],
};
/** Trenches: polylines on the battlefield. Flat floor half width 2.8, 2.3 m deep, ramped at both ends (5.5 m). */
export const TRENCH = { half: 2.8, wall: 1.1, depth: 2.3, ramp: 6, lines: [
  [[-80, -188], [-58, -181], [-40, -189], [-15, -183]], [[17, -186], [38, -192], [58, -184], [80, -190]],
  [[-66, -240], [-44, -234], [-26, -241], [-9, -236]], [[14, -240], [34, -234], [56, -243], [76, -237]], [[-42, -196], [-50, -212], [-44, -228]],
] };
/** Black water: [x, z, radius, surface y offset is computed in south/water]. Standing in it hurts. */
export const POOLS = [[-23, -15, 7.5], [24, -4, 6.5], [-13, 17, 5], [19, -31, 5], [-60, -78, 4.5], [-72, -262, 6]];
export const TOTEMS = [{ kind: 'iron', x: -68, z: -211 }, { kind: 'bone', x: 66, z: -214 }, { kind: 'relic', x: -4, z: -262 }];
/** Shell craters: x, z, radius, depth. */
export const CRATERS = (() => { const r = rng(41), o = []; for (let i = 0; i < 400 && o.length < 46; i++) { const x = r.range(-90, 90), z = r.range(-281, -156), R = r.range(1.8, 5.2); if (o.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + R + 1.5)) continue; if (TOTEMS.some((t) => Math.hypot(t.x - x, t.z - z) < R + 6)) continue; o.push([x, z, R, R * r.range(0.2, 0.32)]); } return o; })();

/** Hidden side pockets of the south: narrow way in, small clearing at the end. [entrance, clearing, clearing radius]. */
export const POCKETS = [[[26, 6], [47, 13], 4.6], [[-60, -96], [-82, -106], 4.4], [[56, -112], [66, -127], 4.2], [[-88, -196], [-102, -193], 3.8], [[-60, -327], [-81, -329], 4.4]];
/** Distance to a polyline and position along it: writes PL.d, PL.s (metres), PL.len. */
export const PL = { d: 0, s: 0, len: 0 };
export function polyline(L, x, z) { let best = 1e9, bs = 0, acc = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)), q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (q < best) { best = q; bs = acc + t * l; } acc += l; } PL.d = best; PL.s = bs; PL.len = acc; return best; }
const box = (x, z, x0, x1, z0, z1, r) => { const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, qz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };
const sm = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
/** Signed distance to the edge of the walkable south: negative inside. The banks, cliffs and the invisible fence follow it. */
export function southEdge(x, z) {
  const w = z > -150 ? 1.6 * noise3(x * 0.11, 3, z * 0.11) + 0.7 * noise3(x * 0.31, 9, z * 0.31) : z > -284 ? 2.4 * noise3(x * 0.07, 3, z * 0.07) : 0; let d = 1e9;
  if (z > -70) d = Math.min(d, Math.hypot(x, z + 9) - 33.5);
  if (z > -66 && z < -30) d = sm(d, box(x, z, -10, 10, -56, -36, 3), 3);
  if (z < -30 && z > -185) { d = sm(d, polyline(PATHS.gully, x, z) - 8, 4); d = sm(d, Math.hypot(x + 52, z + 92) - 13.5, 4); d = sm(d, polyline(PATHS.ridge, x, z) - 11, 4); d = sm(d, Math.hypot(x - 53, z + 90) - 20, 4); d = sm(d, polyline(PATHS.link, x, z) - 4.6, 3); d = sm(d, Math.hypot(x, z + 147) - 16, 5); }
  if (z < -120 && z > -320) d = sm(d, box(x, z, -95, 95, -285, -153, 16), 4);
  if (z < -270) { d = Math.min(d, box(x, z, -31, 31, -302, -280, 3)); d = Math.min(d, box(x, z, -67, 5, -343, -297, 6)); d = Math.min(d, box(x, z, -31, 31, -380, -337, 3)); }
  for (const k of POCKETS) { if (Math.abs(z - k[1][1]) > 30) continue; polyline([k[0], k[1]], x, z); d = Math.min(d, sm(PL.d - 2.3, Math.hypot(x - k[1][0], z - k[1][1]) - k[2], 1.5)); }
  return d + w;
}
const BASE = [[60, -8], [20, -8.6], [-40, -8.2], [-70, -6.6], [-146, -5], [-200, -4.4], [-262, -3.6], [-284, -2.4], [-300, -2.3], [-338, -0.4], [-345, 0], [-400, 0]];
const base = (z) => { for (let i = 1; i < BASE.length; i++) if (z >= BASE[i][0]) { const a = BASE[i - 1], b = BASE[i], t = clamp((a[0] - z) / (a[0] - b[0])); return lerp(a[1], b[1], t * t * (3 - 2 * t)); } return 0; };
export const GORGE = { floor: -12.4, water: -12.55, south: -300, north: -339.5, down: [[-11, -294.5, -2.3], [-30, -299.5, -6.6], [-58, -306, -12.2]], up: [[-59, -333, -12.2], [-36, -341.5, -6.2], [-13, -345, 0]] };
export const riverZ = (x) => -320 + 3.2 * Math.sin(x * 0.07 + 1) + 1.2 * Math.sin(x * 0.19);
/** Height of the open canyon at (x, z), without banks. */
function gorgeY(x, z, h) {
  const n = 1.5 * noise3(x * 0.13, 5, z * 0.05) + 0.6 * noise3(x * 0.4, 7, z * 0.2), s = GORGE.south + n, e = GORGE.north + n * 0.7; if (z > s + 1 || z < e - 1) return h;
  const c = smoothstep(s + 0.5, s - 4.2, z) * smoothstep(e - 0.5, e + 4.2, z); let f = GORGE.floor + 0.35 * fbm3(x * 0.12, 2, z * 0.12, 2);
  const rd = Math.abs(z - riverZ(x)), deep = Math.max(smoothstep(-26, -17, x), smoothstep(-64, -71, x)); f -= smoothstep(6.5 + deep * 1.5, 2.2, rd) * lerp(0.42, 2.1, deep); return lerp(h, f, c);
}
function ramp(L, x, z, h) { let best = 1e9, y = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (q < best) { best = q; y = lerp(a[2], b[2], t); } } return best > 6 ? h : lerp(y, h, smoothstep(3.3, 5.6, best)); }
/** Ground height of the southern half. Valid for z >= -350, everything beyond returns the seam height. */
export function southY(x, z, fine = true) {
  const e = southEdge(x, z); let h = base(z);
  if (z < -40 && z > -150) { const env = smoothstep(-46, -68, z) * smoothstep(-144, -122, z); h += env * lerp(-3.6, 4.2, smoothstep(-42, 40, x)); }
  // rolling ground
  if (z > -284) h += 0.55 * fbm3(x * 0.055, 1.5, z * 0.055, 3) * (z < -150 ? 1.25 : 1) * smoothstep(-286, -276, z);
  if (z > -34) { const d = Math.hypot(x, z + 1); h += 1.5 * Math.exp(-(((d - 14.5) / 3.6) ** 2)) * (0.55 + 0.6 * noise3(x * 0.16, 4, z * 0.16)) - 2.3 * smoothstep(13, 3, d); } // the impact
  if (z > -90 || (z < -250 && x < -60)) for (const p of POOLS) { const d = Math.hypot(x - p[0], z - p[1]) + 1.2 * noise3(x * 0.3, 2, z * 0.3); if (d < p[2] + 3) h -= 1.7 * smoothstep(p[2] + 2.5, p[2] - 2.6, d); }
  if (z < -150 && z > -286) {
    for (const c of CRATERS) { const dx = x - c[0], dz = z - c[1], q = dx * dx + dz * dz, R = c[2]; if (q > R * R * 3.2) continue; const d = Math.sqrt(q) / R; h += d < 1 ? -c[3] * (1 - d * d) : 0; h += c[3] * 0.32 * Math.exp(-(((d - 1.12) / 0.22) ** 2)); }
    let cut = 0, berm = 0; const T = TRENCH; for (const L of T.lines) { const d = polyline(L, x, z); if (d > 9) continue; const en = smoothstep(0, T.ramp, PL.s) * smoothstep(0, T.ramp, PL.len - PL.s); cut = Math.max(cut, en * smoothstep(T.half + T.wall, T.half, d)); berm = Math.max(berm, en * smoothstep(T.half + T.wall - 0.2, T.half + T.wall + 0.8, d) * smoothstep(T.half + T.wall + 4.4, T.half + T.wall + 1.2, d)); }
    h += berm * 0.75 * (1 - cut) * (0.7 + 0.5 * noise3(x * 0.2, 3, z * 0.2)); h -= cut * (T.depth + 0.0);
  }
  if (z < -292) h = gorgeY(x, z, h);
  if (z < -284 && z > SEAM_Z - 1 && x < 0) { h = ramp(GORGE.down, x, z, h); h = ramp(GORGE.up, x, z, h); }
  // banks and hills outside the walkable area
  if (e > -1) { const d = e + 1, big = 6 + 5 * fbm3(x * 0.018, 6, z * 0.018, 3);
    let H = z > -150 ? 7.5 : z > -286 ? 6.2 : 9; const open = smoothstep(34, 58, x) * smoothstep(-56, -70, z) * smoothstep(-130, -116, z); // the ridge falls away to the east
    if (z < -286) H = lerp(H, 13, smoothstep(-288, -296, z)); let up = H * (1 - Math.exp(-d / (z < -290 ? 3.2 : 3.4))) * (0.8 + 0.35 * noise3(x * 0.09, 8, z * 0.09)) + big * smoothstep(6, 46, d);
    if (z < -288) { const inner = x > 4 && z < GORGE.south + 2 && z > GORGE.north - 2; if (inner) up *= smoothstep(26, 60, x); up *= smoothstep(-352, -344, z) * 0.6 + 0.4; }
    h += lerp(up, -13 * smoothstep(0.5, 11, d) + big * smoothstep(30, 90, d) * 0.6, open); }
  if (fine) h += 0.05 * noise3(x * 0.9, 2, z * 0.9) + 0.03 * noise3(x * 2.1, 5, z * 2.1);
  const seam = smoothstep(-343, -349.5, z) * smoothstep(40, 30, Math.abs(x)); return lerp(h, 0, seam);
}
/** Terrain outline of the south: the mesh covers x -210..210, z -350..60. */
export const SOUTH = { x0: -210, x1: 210, z0: SEAM_Z, z1: 60, paths: PATHS };
