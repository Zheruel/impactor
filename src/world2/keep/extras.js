// Hidden places, and the list of light shafts.
import * as THREE from 'three';
import { floorMap, round, mat4 } from './build.js';
import { makePaint } from './paint.js';
import { candles, niches, skull } from './dress.js';
import { pz, NAVE } from './halls.js';
import { SUN_DIR } from '../../render/materials.js';
export function buildSecrets(B, ctx) {
  const { M } = B, ST = { mat: 'stone', course: [0.55, 0.9], block: [0.7, 1.6] };
  // 1. turret behind the stables: a cult lookout sealed from the yard but for a postern in the last stall
  B.zone('ward'); M.paint = makePaint({ floor: () => 0, soot: B.soot }); const x0 = -69, x1 = -61, z0 = -411, z1 = -405;
  B.floor(x0, x1 + 0.5, z0, z1, 0); M.wall(floorMap(x0, z1, 0), 8.2, 6, { mat: 'paving', chips: 0.4 }); B.wall(-64.4, z0, -64.4, z1, 0, 0.01, ST); B.wall(x0, z1, x0, z0, 0, 3.2, ST); B.wall(x0, z0, -61.2, z0, 0, 3.2, ST); B.wall(-61.2, z1, x0, z1, 0, 3.2, ST); B.wall(-61.9, z0, -61.9, z1, 0, 3.2, { ...ST, holes: [{ u: 3, w: 1.5, h: 2.3, spring: 1.5, kind: 'arch' }] }); B.vault('x', z0, z1, x0, -61.9, 3, { point: 0, rise: 1.3, lod0: 1 }); B.solid(x0 - 1.4, x0, -1, 5, z0 - 1.4, z1 + 1.4); B.solid(x0, -61, -1, 5, z0 - 1.4, z0); B.solid(x0, -61, -1, 5, z1, z1 + 1.4); B.ceil(x0, -61, z0, z1, 4.4); B.arch([-61.4, 0, -408], 'x', { w: 1.5, h: 2.3, spring: 1.5, t: 0.42, d: 0.6 }); B.mass(x0 - 1.4, -64, z0 - 1.4, z1 + 1.4, -3, 5.4, { mat: 'stoneM', lod0: 1, solid: false, faces: 'nsw', cap: { lod0: 1 } });
  candles(B, [[-68.4, 0, -410.4], [-68.6, 0, -409.8], [-68.2, 0, -405.6]]); niches(B, [-68.98, -406.4], [-68.98, -409.6], 2, 2, 91);
  // 3. steps down the outside of the east bastion, through a gap in the north battlement, to a shrine over the drop
  B.zone('rampart'); M.paint = makePaint({ floor: () => 7, soot: B.soot, moss: 1.3, damp: 0.4 }); const E = { mat: 'stoneM', lod0: 1 }, kb = { h: 0.6, w: 1.4, gap: 1.6, d: 0.55, sill: 0.85 };
  B.mass(64, 67.8, -603.8, -600, -26, 12, { ...E, faces: 'new' }); B.cap(64, 67.8, -603.8, -600, 12); B.stairs('x', -603.8, -600, 56, 64, 7, 12, { side: false }); B.wall(64, -603.8, 56, -603.8, -26, 12, { ...E, top: (u) => 38 - (u * 5) / 8 }); B.mass(49.5, 56, -606.5, -600, -26, 7, { ...E, faces: 'new' }); B.cap(49.5, 56, -606.5, -600, 7);
  B.merlons(49.8, -606.2, 55.8, -606.2, 7, kb); B.merlons(49.8, -600.4, 49.8, -606, 7, kb); B.merlons(55.7, -604, 55.7, -606, 7, kb); B.merlons(64.2, -603.5, 67.7, -603.5, 12, kb); B.merlons(67.5, -600.3, 67.5, -603.4, 12, kb); M.tube('krust', [[56, 8, -603.6], [60, 10.5, -603.6], [64, 13, -603.6]], 0.04, { sides: 6, segs: 4, color: [0.5, 0.5, 0.5] }); for (let i = 0; i < 5; i++) M.tube('krust', [[56.6 + i * 1.7, 7.4 + i * 1.06, -603.6], [56.6 + i * 1.7, 8.3 + i * 1.06, -603.6]], 0.03, { sides: 5, segs: 1, color: [0.5, 0.5, 0.5] });
  for (let i = 0; i < 8; i++) B.solid(56 + i, 57 + i, -26, 6.7 + i * 0.625, -603.8, -600);
  { const F = [[49.5, -600], [49.5, -606.5], [56, -606.5], [56, -603.8], [67.8, -603.8], [67.8, -600]]; B.col.fence(F, 4, 21).fence([...F].reverse(), 4, 21); }
  B.block(52.6, 7, -604.9, 2, 1, 1, 0, { mat: 'stoneD' }); candles(B, [[52, 8, -604.9], [53.2, 8, -604.7], [52.8, 8, -605.1]]); ctx.batch.add(skull(B), 'kbone', mat4(52.6, 8.32, -604.9, 0, 0.3, 0, 3.4), { far: 50, color: 0x9a907f }); ctx.pickups.push({ type: 'armor', pos: new THREE.Vector3(51.4, 7, -602.6) }, { type: 'health', pos: new THREE.Vector3(54.4, 7, -603.4) });
}
/** Openings that let the key light into the interiors. */
export function beamList() {
  const L = [], d = SUN_DIR; for (let k = 0; k < 8; k++) { if (k === 3 || k === 4) continue; const z = pz(k) - NAVE.bay / 2; L.push({ o: [-7.6, 13.1, z - 1.1], u: [0, 0, 2.2], v: [0, 4.4, 0], len: 30, k: 0.55 }); }
  L.push({ o: [-10, 23, -478], u: [9, 4, 0], v: [0, 0, 14], len: 50, k: 0.6 }, { o: [-7.6, 9, -474.5], u: [0, 0, 8], v: [0, 8, 0], len: 24, k: 0.5 }, { o: [1.2, 24.5, -498], u: [4.4, 0, 0], v: [0, 0, 6], len: 52, k: 0.8 }); L.push({ o: [-17, -0.6, -536.6], u: [6, 0, 0], v: [0, 0, 5], len: 12, k: 0.6 }, { o: [26.8, 9, -473.6], u: [4.6, 0, 0], v: [0, 0, 5.4], len: 20, k: 0.45 }); return L;
}
