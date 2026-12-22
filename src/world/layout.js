// Every number that defines the level lives here. Pure data and height functions: no three.js, no rendering.
import { clamp, smoothstep, fbm3, noise3, lerp } from '../core/util.js';

export const L = {
  crater: { r: 18, wall: 25, depth: 2.6 },
  exitZ: -22, gapX: 6,                                   // crater mouth
  canal: { z0: -28, z1: -92, x: 22, floor: -2.4, lava: -1.9 }, road: 6,
  /** The arena. c = centre z, half = half size, cut = chamfer at the corners. bowl: octagon of apothem r, floor y, four ramps of half width rw and length rl.
   *  Terraces (see TERRACES) fill x = tx..half at height ty, ramps tr long, stair half width sw and length sl. */
  court: { x: 41, half: 41, c: -135, z0: -94, z1: -176, cut: 11, bowl: { r: 17, y: -2.6, rw: 4.5, rl: 6 }, tx: 33, ty: 3, tr: 7, sw: 4.5, sl: 6 },
  pass: { z0: -176, z1: -190, y: -3 },
  pit: { z: -217, r: 27, y: -3, plateauR: 11, plateauY: -2.2, l0: 13.4, l1: 16.6, out: 18, lavaFloor: -3.95, lava: -3.45, bridge: 3.5 },
  stair: { z0: -243.4, foot: -248, l1: -261, l2: -265, top: -278, halfW: 8, y0: -3, yMid: 5, yTop: 13 },
  summit: { z: -312, r: 32, y: 13, entryZ: -281, pillars: 17.5 },
};
L.summit.entryX = Math.sqrt(L.summit.r ** 2 - (L.summit.entryZ - L.summit.z) ** 2);

/** Gate centre lines: [z, floor y, half width]. */
export const GATES = { crater: [-25, 0, 6], courtyardIn: [-93, 0, 6], courtyardOut: [-177, -0.25, 6], pitIn: [-189.6, -2.95, 6], pitOut: [-245.5, -3, 8], summitIn: [-279.2, 13, 8] };

/** Crater ground height. Exactly 0 along the exit line z = -22. */
export function craterY(x, z) {
  const r = Math.hypot(x, z), a = Math.abs(Math.atan2(x, -z));
  const bowl = r < 18 ? -L.crater.depth * 0.5 * (1 + Math.cos((Math.PI * r) / 18)) : 0;
  const rim = 0.95 * Math.exp(-(((r - 19.5) / 2.7) ** 2)) * smoothstep(0.35, 0.85, a);
  const rough = fbm3(x * 0.13, 3.1, z * 0.13, 3) * 0.42 * smoothstep(3, 9, r);
  return (bowl + rim + rough) * smoothstep(-22, -16.5, z);
}
/** Blast edge of the crater clearing: polar radius for angle a (0 = toward the exit, +x = clockwise). */
export const craterWallR = (a) => L.crater.wall + 1.1 * Math.sin(a * 5 + 1) + 0.6 * Math.sin(a * 11);

/** Boundary of the crater and canal as one polyline per side (s = -1 left, +1 right), running from behind the player to the courtyard. */
export function cliffPath(s) {
  const pts = [], z1 = L.exitZ, N = 26; let a1 = Math.PI * 0.14;
  for (let i = 0; i <= N; i++) { const a = Math.PI + (a1 - Math.PI) * (i / N), r = craterWallR(a * s); pts.push([Math.sin(a) * r * s, -Math.cos(a) * r]); }
  while (pts.length && pts[pts.length - 1][1] < z1 + 0.3) pts.pop();
  pts[0] = [0, craterWallR(Math.PI)];
  pts.push([s * 11.5, z1], [s * L.gapX, z1], [s * L.gapX, L.canal.z0], [s * L.canal.x, L.canal.z0], [s * L.canal.x, L.canal.z1]);
  return pts;
}
/** Broken places where the road slumps into the lava, so anyone who falls in can walk out: [side, z centre, half width]. */
export const SLUMPS = [[1, -40, 2.5], [-1, -52, 2.5], [1, -66, 2.5], [-1, -76, 2.5]];
export const SLUMP_RUN = 4.4;
export const PERCHES = [[-14, -83], [14, -83]], PERCH = { h: 2.6, y: 3.2 };

/** Arena furniture, x and z relative to the arena centre (z grows toward the entrance). Breakable things carry hp. */
const C = L.court, both = (list) => list.flatMap((q) => [q, { ...q, x: -q.x, rot: -(q.rot || 0) }]);
/** Raised terraces along the side walls: s = side, flat top from z = a to b with a ramp at each end; the west one also has a stair in the middle. The east one is broken off and leaves the corner open to the valley. */
export const TERRACES = [{ s: -1, a: -23, b: 23, stair: true }, { s: 1, a: -3, b: 23, stair: false }];
/** Feet of the colossus either side of the north gate, the basins under the spouts and the two sniper bastions: centre, half sizes, top y. */
export const FEET = both([{ x: 12.4, z: -35, hx: 4.9, hz: 6.6, y: 5.4 }]), BASINS = both([{ x: 20.8, z: -38.2, hx: 3, hz: 2.9, y: 1.15 }]), BASTIONS = [{ x: -27.6, z: -36.6, hx: 2.5, hz: 2.5, y: 4.4 }, { x: 28.2, z: -36.2, hx: 2.5, hz: 2.5, y: 3.4 }];
/** Solid cover. The last one is the giant pillar that fell into the open corner. */
export const COURT_WALLS = [{ x: -14, z: 28.5, w: 5, rot: -0.25 }, { x: 11.5, z: 31, w: 4.2, rot: 0.35 }, { x: -22, z: -27.5, w: 5, rot: 0.5 }, { x: -6.4, z: 4.2, w: 3.4, rot: 0.5 }, { x: 6.4, z: -4.2, w: 3.4, rot: 0.5 }].map((q) => ({ ...q, h: 1.25, t: 1.1 }));
export const FALLEN = { x: 30, z: -20.4, w: 13, t: 2.3, h: 2.3, rot: -0.72 };
export const PILLARS = [[-12.5, 22.5, 8.2], [13, 21.5, 11.4], [-24.5, 13.5, 11.8], [24.6, 14, 7.4], [-24.5, -13.5, 9.2], [-12.5, -21.5, 13], [12.5, -21.5, 10.2]].map(([x, z, h]) => ({ x, z, h, r: 1.2, hp: 260 }));
export const GUARDS = [{ x: 9.4, z: 36.6, rot: 0 }, { x: -9.4, z: 36.6, rot: 0 }, { x: -31.6, z: 32.6, rot: 0.78 }, { x: 22.4, z: -31, rot: 2.6 }].map((q) => ({ ...q, r: 1.45, h: 5.4, hp: 180 }));
export const URNS = [[25.3, 38.2], [24, 39], [-26, 38.6], [-14.6, 38.8], [14.8, 38.9], [-31.6, 7], [-31.9, -7.2], [31.8, 6], [31.9, 7.3], [-31.8, 20.6], [31.8, 20.8], [-31.8, -21], [38.9, 21.2], [-38.8, 21], [-39.6, 0.8], [39.6, 9], [-38.8, -21.4], [38.6, -1.4], [-33.4, -33.6], [-23.6, -38.8], [39.2, -27.6], [23.8, -38.9]].map(([x, z], i) => ({ x, z, r: 0.52, h: 1.2 + 0.125 * ((i * 7) % 3), hp: 18 }));
/** Arena floor height, z relative to the centre. */
export const courtY = (x, z) => {
  const ax = Math.abs(x), az = Math.abs(z), b = C.bowl, T = TERRACES[x < 0 ? 0 : 1];
  if (ax < b.r && az < b.r && ax + az < b.r * Math.SQRT2) { if (ax < b.rw && az > b.r - b.rl) return b.y * clamp((b.r - az) / b.rl); if (az < b.rw && ax > b.r - b.rl) return b.y * clamp((b.r - ax) / b.rl); return b.y; }
  if (ax > C.tx) return C.ty * clamp(1 - Math.max(z - T.b, T.a - z) / C.tr);
  if (T.stair && az < C.sw && ax > C.tx - C.sl) return C.ty * ((ax - C.tx + C.sl) / C.sl); return 0;
};
/** Heart of the colossus: the corruption front spreads from here. */
export const HEART = { x: 0, y: 29, z: -178 };
/** Radius of the front for progress k. Reaches the bowl near 0.4, the entrance near 0.6 and the last trees at 1. */
export const frontRadius = (k) => (k <= 0 ? -60 : -14 + 60 * k + 128 * Math.pow(k, 1.7));
export const PIT_COVER = [45, 135, 225, 315].flatMap((d) => [{ a: d, r: 25.4, w: 4.4, t: 1.5, h: 1.5 }, { a: d, r: 8.4, w: 2.2, t: 0.9, h: 1.15 }]);
export const SUMMIT_PILLARS = [[48, 9.5], [-48, 7], [102, 6], [-102, 10.5], [152, 5.2], [-152, 6.4]].map(([d, h]) => { const a = (d * Math.PI) / 180, R = L.summit.pillars; return { x: Math.sin(a) * R, z: L.summit.z + Math.cos(a) * R, r: 2.1, h }; });
/** Blasted trunks lying inside the crater: angle from the exit axis (deg, + = right), inner and outer radius. */
export const CRATER_LOGS = [[58, 13.5, 23.5], [-52, 14.5, 23.5], [118, 14, 23.5], [-122, 13, 23.5]].map(([d, r0, r1]) => { const a = (d * Math.PI) / 180, r = (r0 + r1) / 2; return { a, r0, r1, x: Math.sin(a) * r, z: -Math.cos(a) * r, len: r1 - r0 }; });
/** Point on a circle, angle in degrees measured from +Z (south, toward the player's approach) turning to +X. */
export const polar = (cz, r, deg) => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r, cz + Math.cos(a) * r]; };

/** Floor height of the play space (without props). null outside of it. */
export function floorY(x, z) {
  const ax = Math.abs(x), C = L.court, P = L.pit, S = L.stair;
  if (z > L.exitZ) return craterY(x, z);
  if (z > C.z0) return ax <= 6 ? 0 : L.canal.floor;
  if (z > C.z1) {
    return courtY(x, z - C.c);
  }
  const r = Math.hypot(x, z - P.z);
  if (r <= P.r && z < L.pass.z1 + 0.01 && z > S.z0 - 1) {
    const along = ax < P.bridge || Math.abs(z - P.z) < P.bridge, k = clamp((P.out - r) / (P.out - P.plateauR));
    if (r <= P.plateauR) return P.plateauY; if (r >= P.out) return P.y; if (along) return P.y + (P.plateauY - P.y) * k;
    if (r < P.l0) return P.plateauY + (P.lavaFloor - P.plateauY) * ((r - P.plateauR) / (P.l0 - P.plateauR)); if (r > P.l1) return P.lavaFloor + (P.y - P.lavaFloor) * ((r - P.l1) / (P.out - P.l1)); return P.lavaFloor;
  }
  if (z > L.pass.z1) return (L.pass.y * (z - L.pass.z0)) / (L.pass.z1 - L.pass.z0);
  if (z > S.foot) return S.y0; if (z > S.l1) return S.y0 + (S.yMid - S.y0) * ((S.foot - z) / (S.foot - S.l1)); if (z > S.l2) return S.yMid; if (z > S.top) return S.yMid + (S.yTop - S.yMid) * ((S.l2 - z) / (S.l2 - S.top));
  return L.summit.y;
}

/** How far Hell has eaten the land here: 0 = alive, 1 = dead. The shader in shaders.js (ROT) follows the same curve. */
export function corrupt(x, z) {
  const n = noise3(x * 0.05, 4, z * 0.05) * 0.4; x += n * 26; z += n * 30; const side = smoothstep(16, -22, x) * (1 - smoothstep(-90, -98, z));
  return clamp((smoothstep(-24, -62, z) * side * 0.95 + smoothstep(-188, -206, z)) * (1 - smoothstep(30, 44, x)));
}
/** The surviving valley east of the level: river, meadow, then a long fall away to the lowlands seen from the summit. */
export const riverX = (z) => 92 + 15 * Math.sin(z * 0.03 + 0.8) + 0.16 * Math.max(0, -150 - z);
export const riverY = (z) => lerp(-10.4, -31, smoothstep(-160, -215, z));
export function valleyY(x, z) { const d = (x - riverX(z)) / 10; return riverY(z) + 1.7 + fbm3(x * 0.03, 8, z * 0.03, 3) * 3.2 - 3.6 * Math.exp(-d * d) + smoothstep(72, 42, x) * 6.5 * smoothstep(-215, -185, z) + clamp((x - 200) / 120) * 16; }
