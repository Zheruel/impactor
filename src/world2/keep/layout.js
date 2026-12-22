// Shared places of the temple: the flooded vault's floor and the crater. Used by builders, zones and breakables alike.
import { noise3, smoothstep, lerp, clamp } from '../../core/util.js';
/** Flooded vault: extent, floor height, water level, pillar spacing. */
export const CR = { x0: -42, x1: 42, z0: -513, z1: -555, y: -6, water: -5.7, step: 7 };
export const POOLS = [[-24.5, -523.5, 3.3], [10.5, -544.5, 3.4], [31.5, -523.5, 3.2], [-31.5, -544.5, 3]]; // deep black water: x, z, r
const PATH = [[0, -522], [0, -530.5], [17.5, -530.5], [24.5, -537.5], [38, -551], [38, -561]], LEDGE = [[-39, -516], [-39, -552], [-10, -552]];
const seg = (P, x, z) => { let b = 1e9; for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], dx = c[0] - a[0], dz = c[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)); b = Math.min(b, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return b; };
/** Floor of the crypt: flooded by a hand, a raised path and ledge, four pits. */
export const cryptY = (x, z) => { let y = -6 + 0.05 * noise3(x * 0.4, 1, z * 0.4); y = lerp(y, -5.58, Math.max(smoothstep(2.6, 1.7, seg(PATH, x, z)), smoothstep(2.5, 1.7, seg(LEDGE, x, z)))); for (const p of POOLS) { const d = Math.hypot(x - p[0], z - p[1]) + 0.4 * noise3(x * 0.6, 4, z * 0.6); y = Math.min(y, lerp(y, -7.4, smoothstep(p[2], p[2] - 2.2, d))); } return y; };
/** The crater: middle, floor height, radius of the floor. */
export const C = { x: 0, z: -640, y: 12, r: 34 };
/** Molten falls of the crater: angle, width. Straight ahead into the chasm; east, feeding the split; three thin ones down the side walls. */
export const LAVA = [[Math.PI * 1.5 - 0.03, 9.5], [0.16, 5.6], [2.6, 2], [3.32, 2.2], [0.6, 1.8]];
/** Split in the crater floor: middle line from the east wall toward the entrance, half width along it. */
export const SPLIT = [[37, -633.8, 5], [30.6, -630.8, 4.9], [24.2, -628, 4.6], [18.2, -626, 4.1], [12.6, -624, 3.9], [7.4, -622.6, 3.1], [2.4, -621.8, 0.5]];
/** Standing stones of the arena that can be shattered: x, z, radius, height. */
export const PILLARS = [[20.5, -637, 1.5, 8.6], [10.5, -629.5, 1.35, 7.4], [-15, -625, 1.45, 8.2], [-20.5, -633, 1.55, 9.6], [-21.5, -648, 1.4, 6.8], [-13, -661, 1.55, 9], [13, -661.5, 1.4, 7], [22, -650, 1.6, 10]].map(([x, z, r, h]) => ({ x, z, r, h }));
/** The crater's edge: cres is 1 along the chasm in the north and 0 where the floor meets the cliff, foot the radius of the cliff's foot at angle a. */
export const cres = (a) => smoothstep(1.08, 0.62, Math.abs(((a - Math.PI * 1.5 + Math.PI * 5) % (Math.PI * 2)) - Math.PI)), foot = (a) => lerp(34.6, 41, cres(a)) + 0.9 * noise3(Math.cos(a) * 6, 2, Math.sin(a) * 6);
/** South edge of the broken west bridge of the Terraces: z at x. */
export const brokenEdge = (x) => -592.4 + 1.1 * noise3(x * 0.45, 2, 1) - 1.6 * smoothstep(6.5, 0, Math.abs(x + 22.5)) + 9 * smoothstep(5.5, 9.5, Math.abs(x + 22.5));
