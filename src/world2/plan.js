// The living jungle: pure layout data shared by both halves of the level. No three.js, no side effects.
// SEAM: the temple's front terrace stands at z = -350. South terrain ends there at y = 0 with a 9 m wide opening centred on x = 0.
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
  { key: 'deadwood', name: 'Old Growth', owner: 'south', box: [-68, 76, -150, -44], y: -6, path: [[0, -48], [38, -64], [52, -90], [44, -120], [4, -146]], left: [[0, -48], [-36, -64], [-52, -92], [-42, -122], [-4, -146]] },
  { key: 'trenches', name: 'Bone Valley', owner: 'south', box: [-95, 95, -286, -152], y: -4, path: [[0, -152], [0, -186], [0, -238], [0, -284]] },
  { key: 'gorge', name: 'The Falls', owner: 'south', box: [-68, 34, -350, -290], y: -2, path: [[0, -290], [0, -300], [0, -340], [0, -349]], left: [[-10, -294], [-58, -306], [-56, -320], [-58, -333], [-14, -345]] },
  { key: 'ward', name: 'The Jaws', owner: 'keep', box: [-62, 62, -430, -353], y: 0, path: [[0, -353], [0, -390], [0, -430]] },
  { key: 'halls', name: 'The Pillared Hall', owner: 'keep', box: [-34, 34, -510, -432], y: 0, path: [[0, -432], [0, -510]] },
  { key: 'cistern', name: 'The Drowned Vault', owner: 'keep', box: [-46, 46, -560, -511], y: -6, path: [[0, -511], [0, -530], [38, -558]] },
  { key: 'rampart', name: 'The Terraces', owner: 'keep', box: [-60, 66, -603, -560], y: 12, path: [[38, -560], [50, -580], [0, -588], [0, -603]] },
  { key: 'throne', name: 'The Crater', owner: 'keep', box: [-34, 34, -674, -606], y: 12, center: [0, -640], radius: 34, path: [[0, -604], [0, -640]] },
];
export const zone = (k) => ZONES.find((z) => z.key === k);
/** Skyline of the temple as seen from the march. The far silhouette uses exactly this; build the real masses to match so the swap is invisible.
 *  [x, z, width x, depth z, base y, top y, kind] kind:
 *   step  one tier of the pyramid: a battered box, sides leaning in by 12 percent of its height, worn megalith courses
 *   stair the great stair up the south face, from z + depth / 2 at base y to z - depth / 2 at top y
 *   shrine the block on top, two horns of stone with a gap between them
 *   beast the carved head at the foot of the stair, mouth open
 *   door  the plain stone doorway of wardIn (9 x 9 m opening at x = 0)
 *   wall  low cyclopean terrace wall of 2 to 5 m blocks, uneven top, overgrown
 *   mono  a single leaning monolith
 *   crag  natural rock with jungle on it
 *  The temple is a stepped pyramid over the halls (z -432 to -510) and the vault (-511 to -560). Its north steps come down to the terraces (rampart, y = 12, z -560 to -603). No towers, no battlements. */
export const SKYLINE = [
  // pyramid: five tiers, stair and shrine, the carved head at the foot of the stair
  [0, -470.8, 80, 80.4, 0, 13, 'step'], [0, -459, 67, 45, 13, 26, 'step'], [0, -462, 54, 39, 26, 39, 'step'], [0, -463, 41, 30, 39, 51, 'step'], [0, -463.8, 28, 20.5, 51, 62, 'step'],
  [0, -444.4, 12.4, 26, 13, 62, 'stair'], [0, -461.5, 17, 9, 62, 76, 'shrine'], [0, -425, 26, 25, -1, 25, 'beast'],
  // the front: a plain stone doorway in a low terrace wall, z = -350 to -360
  [0, -354, 20, 5, -2, 15, 'door'], [-41, -352, 63, 3.4, -3, 8, 'wall'], [41, -352, 63, 3.4, -3, 7, 'wall'], [-88, -356, 38, 11, -8, 12, 'crag'], [88, -356, 38, 11, -8, 11, 'crag'],
  [-15, -354, 4.5, 4, 0, 16, 'mono'], [16, -355, 5, 4, 0, 13, 'mono'],
];
// ------------------------------------------------------------------------------------------------ south terrain
const PATHS = {
  gully: [[-4, -46], [-34, -62], [-52, -90], [-44, -122], [-6, -146]], ridge: [[4, -46], [36, -62], [52, -88], [46, -118], [6, -146]],
  link: [[-46, -100], [-16, -105], [10, -93], [40, -94]],
};
/** Herd trails: worn deep into Bone Valley by a hundred thousand years of feet. Flat floor half width 2.8, 2.3 m deep, earth banks, ramped at both ends. */
export const TRENCH = { half: 2.8, wall: 1.45, depth: 2.3, ramp: 6, lines: [
  [[-80, -188], [-58, -181], [-40, -189], [-15, -183]], [[17, -186], [38, -192], [58, -184], [80, -190]],
  [[-66, -240], [-44, -234], [-26, -241], [-9, -236]], [[14, -240], [34, -234], [56, -243], [76, -237]], [[-42, -196], [-50, -212], [-44, -228]],
] };
/** Black water: [x, z, radius, surface y offset is computed in south/water]. Standing in it hurts. */
export const POOLS = [[-23, -15, 7.5], [24, -4, 6.5], [-13, 17, 5], [19, -31, 5], [-60, -78, 4.5], [-72, -262, 6]];
export const TOTEMS = [{ kind: 'iron', x: -68, z: -211 }, { kind: 'bone', x: 66, z: -214 }, { kind: 'relic', x: -4, z: -262 }];
/** Shell craters: x, z, radius, depth. */
export const CRATERS = (() => { const r = rng(41), o = []; for (let i = 0; i < 400 && o.length < 46; i++) { const x = r.range(-90, 90), z = r.range(-281, -156), R = r.range(1.8, 5.2); if (o.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + R + 1.5)) continue; if (TOTEMS.some((t) => Math.hypot(t.x - x, t.z - z) < R + 6)) continue; o.push([x, z, R, R * r.range(0.2, 0.32)]); } return o; })();

/** The stream: from the falls in the gully down into the drowned end of Landfall. Ankle deep, walkable. */
export const STREAM = [[-9, -141], [-26, -133], [-41, -121], [-47.5, -106], [-55, -92], [-49, -78], [-36, -66], [-20, -56], [-9, -50], [-7.5, -41], [-9.5, -31], [-8, -21], [-9, -12], [-8, -4]];
/** Burning cracks: { pts, w: width, heat }. Everything near them is scorched. */
export const CRACKS = [
  { pts: [[6.5, 0], [8, -5], [11.5, -8.5], [12, -14], [15.5, -19], [21, -21]], w: 0.95, heat: 1 }, { pts: [[11.5, -8.5], [16, -8], [19, -11.5], [24, -11]], w: 0.55, heat: 0.8 }, { pts: [[4.5, -31], [8, -35], [11, -39.5], [17.5, -40]], w: 0.8, heat: 1 },
  { pts: [[36, -110], [43, -115], [47, -122], [44, -130]], w: 0.8, heat: 1 }, { pts: [[58, -100], [62, -94], [69, -95]], w: 0.7, heat: 0.9 }, { pts: [[-40, -127], [-33, -130], [-27, -138], [-17, -141]], w: 0.7, heat: 0.9 },
  { pts: [[-73, -192.5], [-66, -194.5], [-60, -198], [-57, -204], [-58, -211]], w: 1.2, heat: 1 }, { pts: [[40, -224], [47, -231], [56, -235], [67, -229]], w: 1.4, heat: 1 }, { pts: [[-22, -226], [-14, -230], [-4, -232], [6, -228]], w: 1.35, heat: 1 }, { pts: [[78, -211], [83, -221], [81, -233]], w: 1.35, heat: 1 },
  { pts: [[-34, -271], [-20, -275], [-9, -271]], w: 1.5, heat: 1 }, { pts: [[13, -263], [25, -268], [41, -266], [52, -271]], w: 1.5, heat: 1 }, { pts: [[-84, -245], [-74, -251], [-66, -249]], w: 1.3, heat: 1 }, { pts: [[9, -168], [16, -172], [27, -170]], w: 0.7, heat: 0.8 },
  { pts: [[-53, -311], [-44, -315], [-35, -313]], w: 0.8, heat: 1 }, { pts: [[8, -343], [15, -346], [25, -344]], w: 0.8, heat: 1 }, { pts: [[-48, -329], [-39, -331], [-31, -328]], w: 0.7, heat: 0.9 },
];
/** Where the land drops away to the misty lowland in the north-east (0..1). The herd walks down there. */
export const ledge = (x, z) => smoothstep(35, 50, x) * smoothstep(-26, -42, z) * smoothstep(-136, -122, z);
/** Where the clearing opens toward Landfall (0..1). */ const mouth = (x, z) => smoothstep(-74, -66, z) * smoothstep(19, 12, Math.abs(x - 1));
/** The misty clearing between the two ways through Old Growth (0..1). Nobody can walk there; the herd does, straight ahead of the start. e = southEdge. */
export const vale = (x, z, e) => smoothstep(2.6 - 2.3 * mouth(x, z), 6.5 - 2.5 * mouth(x, z), e) * smoothstep(38, 30, Math.abs(x + 2)) * smoothstep(-57, -62, z) * smoothstep(-99, -94, z);
/** Where the bank is low and open, round the clearing and along the ledge (0..1): the invisible fence and the floor end at the path there, not halfway up the bank. */
export const lowBank = (x, z) => Math.max(ledge(x, z), smoothstep(41, 37, Math.abs(x + 2)) * smoothstep(-55, -58, z) * smoothstep(-102, -99, z));
/** Hidden side pockets of the south: narrow way in, small clearing at the end. [entrance, clearing, clearing radius, half width of the way in = 2.3]. */
export const POCKETS = [[[26, 6], [47, 13], 4.6, 3.3], [[-60, -96], [-82, -106], 4.4], [[56, -112], [66, -127], 4.2], [[-88, -196], [-102, -193], 3.8], [[-60, -327], [-81, -329], 4.4]];
/** Short side places with a reward, built in south/nooks.js: way in [from, to], clearing c and radius r, half width of the way, floor height y where it is not the ground's own (blended in along the way).
 *  The fence stands 0.9 m inside r and half, behind the walls that nooks.js puts up. */
export const NOOKS = [
  { key: 'snag', way: [[22.5, -127], [17.5, -119.9]], c: [17.5, -119.9], r: 3.4, half: 2.5 }, // Old Growth, east: a dead giant one can walk into
  { key: 'hollow', way: [[-53, -111], [-64.5, -116.8]], c: [-64.5, -116.8], r: 3.3, half: 3.2 }, // Old Growth, west: a hollow trunk in the bank
  { key: 'den', way: [[90, -262], [101.5, -263]], c: [101.5, -263], r: 5.7, half: 3.4, y: -4.9, from: [92, 97, 'x'] }, // Bone Valley: a den under old ribs
  { key: 'grotto', way: [[-47, -337.6], [-47, -344.6]], c: [-47, -344.6], r: 3.6, half: 3.1, y: -9.1, from: [-338.4, -340.4, 'z'] }, // The Falls: behind the sheet of water beside the northern ramp
];
/** Distance to the nearest nook, negative inside. */
export const nook = (x, z) => { let d = 1e9; for (const n of NOOKS) if (Math.abs(n.c[1] - z) < 22 && Math.abs(n.c[0] - x) < 22) d = Math.min(d, sm(polyline(n.way, x, z) - n.half, Math.hypot(x - n.c[0], z - n.c[1]) - n.r, 0.8)); return d; };
/** Distance to a polyline and position along it: writes PL.d, PL.s (metres), PL.len. */
export const PL = { d: 0, s: 0, len: 0 };
export function polyline(L, x, z) { let best = 1e9, bs = 0, acc = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.sqrt(dx * dx + dz * dz), t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (l * l)), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, q = Math.sqrt(ex * ex + ez * ez); if (q < best) { best = q; bs = acc + t * l; } acc += l; } PL.d = best; PL.s = bs; PL.len = acc; return best; }
const box = (x, z, x0, x1, z0, z1, r) => { const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r, qz = Math.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2 + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };
const sm = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
/** Signed distance to the edge of the walkable south: negative inside. The banks, cliffs and the invisible fence follow it. */
export const southEdge = (x, z) => Math.min(mainEdge(x, z), nook(x, z));
function mainEdge(x, z) {
  const w = z > -150 ? 1.6 * noise3(x * 0.11, 3, z * 0.11) + 0.7 * noise3(x * 0.31, 9, z * 0.31) : z > -284 ? 2.4 * noise3(x * 0.07, 3, z * 0.07) : 0; let d = 1e9;
  if (z > -70) d = Math.min(d, Math.hypot(x, z + 9) - 33.5);
  if (z > -66 && z < -30) d = sm(d, box(x, z, -10, 10, -56, -36, 3), 3);
  if (z < -30 && z > -185) { d = sm(d, polyline(PATHS.gully, x, z) - 8, 4); d = sm(d, Math.hypot(x + 52, z + 92) - 13.5, 4); d = sm(d, polyline(PATHS.ridge, x, z) - 11, 4); d = sm(d, Math.hypot(x - 53, z + 90) - 20, 4); d = sm(d, polyline(PATHS.link, x, z) - 4.6, 3); d = sm(d, Math.hypot(x, z + 147) - 16, 5); }
  if (z < -120 && z > -320) d = sm(d, box(x, z, -95, 95, -285, -153, 16), 4);
  if (z < -270) { d = Math.min(d, box(x, z, -31, 31, -302, -280, 3)); d = Math.min(d, box(x, z, -67, 5, -343, -297, 6)); d = Math.min(d, box(x, z, -31, 31, -380, -337, 3)); }
  for (const k of POCKETS) { if (Math.abs(z - k[1][1]) > 30) continue; polyline([k[0], k[1]], x, z); d = Math.min(d, sm(PL.d - (k[3] || 2.3), Math.hypot(x - k[1][0], z - k[1][1]) - k[2], 1.5)); }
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
  if (z > -34) { const d = Math.hypot(x, z + 1); h += 1.5 * Math.exp(-(((d - 14.5) / 3.6) ** 2)) * (0.55 + 0.6 * noise3(x * 0.16, 4, z * 0.16)) * (1 - 0.95 * smoothstep(8, 2.5, Math.abs(x - 0.5)) * smoothstep(1, -7, z)) - 1.9 * smoothstep(15, 2, d); const w = z < -8 ? polyline(STREAM, x, z) : 9; if (w < 7) h -= 1.35 * Math.max(0, Math.exp(-(((d - 14.5) / 3.6) ** 2)) * (0.55 + 0.6 * noise3(x * 0.16, 4, z * 0.16))) * smoothstep(7, 2.5, w); } // the impact; the stream has cut through its rim
  if (z > -90 || (z < -250 && x < -60)) for (const p of POOLS) { const d = Math.hypot(x - p[0], z - p[1]) + 1.2 * noise3(x * 0.3, 2, z * 0.3); if (d < p[2] + 3) h -= 1.7 * smoothstep(p[2] + 2.5, p[2] - 2.6, d); }
  if (z < -150 && z > -286) {
    for (const c of CRATERS) { const dx = x - c[0], dz = z - c[1], q = dx * dx + dz * dz, R = c[2]; if (q > R * R * 3.2) continue; const d = Math.sqrt(q) / R; h += d < 1 ? -c[3] * (1 - d * d) : 0; h += c[3] * 0.32 * Math.exp(-(((d - 1.12) / 0.22) ** 2)); }
    let cut = 0, berm = 0; const T = TRENCH; for (const L of T.lines) { const d = polyline(L, x, z); if (d > 9) continue; const en = smoothstep(0, T.ramp, PL.s) * smoothstep(0, T.ramp, PL.len - PL.s); cut = Math.max(cut, en * smoothstep(T.half + T.wall, T.half, d)); berm = Math.max(berm, en * smoothstep(T.half + T.wall - 0.2, T.half + T.wall + 0.8, d) * smoothstep(T.half + T.wall + 4.4, T.half + T.wall + 1.2, d)); }
    h += berm * 0.75 * (1 - cut) * (0.7 + 0.5 * noise3(x * 0.2, 3, z * 0.2)); h -= cut * (T.depth + 0.0);
  }
  if (z > -146) { const d = polyline(STREAM, x, z); if (d < 3.4) h -= 0.5 * smoothstep(3.2, 1.1, d + 0.4 * noise3(x * 0.5, 6, z * 0.5)); }
  if (z < -282 && z > -295) h += (6.4 + 1.6 * noise3(x * 0.16, 11, 2) + 0.8 * noise3(x * 0.5, 12, z * 0.4)) * Math.exp(-(((z + 288.3) / 2.5) ** 4)) * smoothstep(7.2, 9.6, Math.abs(x)) * smoothstep(1.5, -1, e); // rock spine that carries the living gate
  if (z < -292) h = gorgeY(x, z, h);
  if (z < -284 && z > SEAM_Z - 1 && x < 0) { h = ramp(GORGE.down, x, z, h); h = ramp(GORGE.up, x, z, h); }
  // banks and hills outside the walkable area
  if (e > -1) { const d = e + 1, big = 6 + 5 * fbm3(x * 0.018, 6, z * 0.018, 3);
    let H = z > -150 ? 7.5 : z > -286 ? 6.2 : 9; const open = ledge(x, z);
    if (z < -286) H = lerp(H, 13, smoothstep(-288, -296, z)); let up = H * (1 - Math.exp(-d / (z < -290 ? 3.2 : 3.4))) * (0.8 + 0.35 * noise3(x * 0.09, 8, z * 0.09)) + big * smoothstep(6, 46, d);
    if (z < -50 && z > -80) up *= 1 - 0.94 * smoothstep(19, 13, Math.abs(x - 1)) * smoothstep(-50, -55, z) * smoothstep(-74, -66, z); if (z < -288) { const inner = x > 4 && z < GORGE.south + 2 && z > GORGE.north - 2; if (inner) up *= smoothstep(26, 60, x); up *= smoothstep(-352, -344, z) * 0.6 + 0.4; }
    h += lerp(up, -13 * smoothstep(0.5, 11, d) + big * smoothstep(30, 90, d) * 0.6 + 9.5 * smoothstep(24, 58, d), open); }
  if (e > 0.5 && z < -56 && z > -100 && x > -40 && x < 36) { const v = vale(x, z, e); if (v > 0) h = lerp(h, lerp(-6.6, -4.3, smoothstep(-60, -72, z)) + 0.35 * noise3(x * 0.07, 5, z * 0.07), v); h += 1.1 * (1 - mouth(x, z)) * Math.exp(-(((e - 3.4) / 1.5) ** 2)) * smoothstep(38, 30, Math.abs(x + 2)) * smoothstep(-57, -60, z); } // a low lip, then the herd's clearing
  for (const n of NOOKS) if (n.y !== undefined && Math.abs(n.c[1] - z) < 14 && Math.abs(n.c[0] - x) < 14) { const k = smoothstep(-0.1, -1.05, Math.min(polyline(n.way, x, z) - n.half, Math.hypot(x - n.c[0], z - n.c[1]) - n.r)) * smoothstep(n.from[0], n.from[1], n.from[2] === 'x' ? x : z); if (k > 0) h = lerp(h, n.y, k); }
  if (fine) h += 0.05 * noise3(x * 0.9, 2, z * 0.9) + 0.03 * noise3(x * 2.1, 5, z * 2.1);
  const seam = smoothstep(-343, -349.5, z) * smoothstep(40, 30, Math.abs(x)); return lerp(h, 0, seam);
}
/** Dead corners behind pools and big trees, where one could stand but nobody could follow: [x, z, radius]. */
const CORNERS = [[-35, -13.5, 6.5], [-12, 24, 6.5], [22, -34.5, 4], [24.5, -43.5, 3], [-24.5, 17, 3.6], [-29.5, -290.5, 6], [30.5, -290.5, 6], [32, -299, 3], [32, -340, 3.2], [-53, -73.5, 2.6], [-36.5, -51, 1.8]];
/** The invisible fence round everything the player can reach in the south: negative inside, 0 on the fence. It runs along the foot of the banks (nobody can stand up there), over the rock spine
 *  on both sides of the living gate, along the rim above the eastern river, and closes the seam to the temple half. tools/leaks.mjs checks it. */
export const fence = (x, z) => {
  if (z <= SEAM_Z) return -1; const side = nook(x, z) + 0.9; let f = mainEdge(x, z) - lerp(1.2, 0.5, lowBank(x, z)); const ax = Math.abs(x), dz = Math.abs(z + 288.3);
  if (dz < 5 && ax > 5) f = Math.max(f, Math.min(lerp(2.3, 4.8, smoothstep(40, 45, ax)) - dz, ax - 7.6));
  for (const c of CORNERS) if (Math.abs(c[1] - z) < 9) f = Math.max(f, c[2] - Math.hypot(x - c[0], z - c[1]));
  if (x > 3 && z < -297 && z > -345) f = Math.max(f, Math.min(lerp(-2.3, -0.3, smoothstep(-300, -340, z)) - southY(x, z, false) - 1, x - 4.6));
  // western gorge: the walls above the two ramps. The river bed, the ramps and the side pocket stay open
  if (x < -32 && z < -292 && z > -349) f = Math.max(f, Math.min(-33 - x, southY(x, z, false) + 10.3, polyline(GORGE.down, x, z) - 4.6, polyline(GORGE.up, x, z) - 4.6, polyline(POCKETS[4], x, z) - 3.4, Math.hypot(x - POCKETS[4][1][0], z - POCKETS[4][1][1]) - POCKETS[4][2] - 0.8));
  return Math.min(f, side);
};
/** Terrain outline of the south: the mesh covers x -210..210, z -350..60. */
export const SOUTH = { x0: -210, x1: 210, z0: SEAM_Z, z1: 60, paths: PATHS };

const BIAS = [[60, 0], [-10, 0.01], [-44, 0.03], [-70, 0.1], [-150, 0.17], [-180, 0.3], [-230, 0.42], [-288, 0.5], [-305, 0.46], [-350, 0.46]];
/** How far hell has eaten into a spot, 0 (lush) .. 1 (charred, flesh). Patchy, always high beside the cracks. */
export function corrupt(x, z) {
  let b = BIAS.at(-1)[1]; for (let i = 1; i < BIAS.length; i++) if (z >= BIAS[i][0]) { const p = BIAS[i - 1], q = BIAS[i]; b = lerp(p[1], q[1], clamp((p[0] - z) / (p[0] - q[0]))); break; }
  const n = fbm3(x * 0.031 + 11.3, 21, z * 0.031 + 4.7, 3); let c = smoothstep(-0.12, 0.12, n - 0.34 * (1 - 2 * b)) * smoothstep(0.02, 0.1, b) * (1 - 0.85 * Math.exp(-(((z + 147) / 13) ** 2))); if (c > 0.98) return 1;
  for (const k of CRACKS) { const p = k.pts[0]; if (Math.abs(p[1] - z) > 34 || Math.abs(p[0] - x) > 50) continue; const d = polyline(k.pts, x, z) + 1.4 * noise3(x * 0.4, 9, z * 0.4), s = smoothstep(4.2 + k.w * 2.2, 1.2, d); if (s > c) c = s; } return c;
}
