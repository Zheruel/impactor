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
/** Standing stones of the arena that can be shattered: x, z, radius, height. */
export const PILLARS = [[20.5, -637, 1.5, 8.6], [10.5, -629.5, 1.35, 7.4], [-15, -625, 1.45, 8.2], [-20.5, -633, 1.55, 9.6], [-21.5, -648, 1.4, 6.8], [-13, -661, 1.55, 9], [13, -661.5, 1.4, 7], [22, -650, 1.6, 10]].map(([x, z, r, h]) => ({ x, z, r, h }));
