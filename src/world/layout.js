// Every number that defines the level lives here. Pure data and height functions: no three.js, no rendering.
import { clamp, smoothstep, fbm3, noise3, lerp } from '../core/util.js';

export const L = {
  crater: { r: 18, wall: 25, depth: 2.6 },
  exitZ: -22, gapX: 6,                                   // crater mouth
  canal: { z0: -28, z1: -92, x: 22, floor: -2.4, lava: -1.9 }, road: 6,
  court: { x: 25, z0: -94, z1: -144, terraceX: 17, terraceY: 2.4, ramp0: -98, flat0: -104, flat1: -136, ramp1: -142, altarZ: -120 },
  pass: { z0: -144, z1: -152, y: -3 },
  pit: { z: -179, r: 27, y: -3, plateauR: 11, plateauY: -2.2, l0: 13.4, l1: 16.6, out: 18, lavaFloor: -3.95, lava: -3.45, bridge: 3.5 },
  stair: { z0: -205.4, foot: -210, l1: -223, l2: -227, top: -240, halfW: 8, y0: -3, yMid: 5, yTop: 13 },
  summit: { z: -274, r: 32, y: 13, entryZ: -243, pillars: 17.5 },
};
L.summit.entryX = Math.sqrt(L.summit.r ** 2 - (L.summit.entryZ - L.summit.z) ** 2);

/** Gate centre lines: [z, floor y, half width]. */
export const GATES = { crater: [-25, 0, 6], courtyardIn: [-93, 0, 6], courtyardOut: [-145, -0.3, 6], pitIn: [-151.6, -2.9, 6], pitOut: [-207.5, -3, 8], summitIn: [-241.2, 13, 8] };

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

export const COURT_PILLARS = [[-9, -103, 5.6], [9, -103, 7.4], [-12, -112, 8.6], [12, -112, 3.2], [-12, -128.5, 3.8], [12, -128.5, 8.2], [-8.5, -137, 7.6], [8.5, -137, 5.0]].map(([x, z, h]) => ({ x, z, h, r: 1.0 }));
export const COURT_WALLS = [[-4.6, -108.5, 4, 0.12], [4.8, -110, 4, -0.16], [-5.2, -131.5, 4, -0.1], [5, -130.5, 4, 0.14]].map(([x, z, w, rot]) => ({ x, z, w, rot, h: 1.15, t: 0.9 }));
export const COURT_BRAZIERS = [[7.4, -141.6], [-7.4, -141.6]];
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
    if (ax < C.terraceX || z > C.ramp0 || z < C.ramp1) return 0;
    if (z > C.flat0) return C.terraceY * clamp((C.ramp0 - z) / (C.ramp0 - C.flat0)); if (z < C.flat1) return C.terraceY * clamp((z - C.ramp1) / (C.flat1 - C.ramp1)); return C.terraceY;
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
  return clamp((smoothstep(-24, -62, z) * side * 0.95 + smoothstep(-122, -156, z)) * (1 - smoothstep(30, 44, x)));
}
/** The surviving valley east of the level: river, meadow, then a long fall away to the lowlands seen from the summit. */
export const riverX = (z) => 84 + 15 * Math.sin(z * 0.03 + 0.8) + 0.16 * Math.max(0, -110 - z);
export const riverY = (z) => lerp(-10.4, -31, smoothstep(-112, -165, z));
export function valleyY(x, z) { const d = (x - riverX(z)) / 10; return riverY(z) + 1.7 + fbm3(x * 0.03, 8, z * 0.03, 3) * 3.2 - 3.6 * Math.exp(-d * d) + smoothstep(66, 34, x) * 5.5 * smoothstep(-105, -80, z) + clamp((x - 200) / 120) * 16; }
