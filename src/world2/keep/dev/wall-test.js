// Dev only: a stretch of masonry to judge stones up close.
import { Mason, flat, round, floorMap, sweep, archPts } from '../stone.js';
import { defineMats } from '../mats.js';
import { loadVolume } from '../light.js';
import { makePaint } from '../paint.js';
import * as THREE from 'three';
export async function wallTest(ctx) {
  defineMats(ctx.mats); await loadVolume(); const M = new Mason(ctx); M.paint = makePaint({ floor: () => 0 });
  M.wall(flat(-14, -360, 14, -360), 28, 9, { seed: 3, holes: [{ u: 14, w: 5, h: 6, spring: 3.4, kind: 'arch' }] });
  M.wall(flat(-14, -340, -14, -360), 20, 7, { seed: 4, mat: 'stoneM' }); M.wall(round(10, -352, 2, 0), Math.PI * 4, 7, { seed: 5, mat: 'stoneD', block: [0.8, 1.5], curve: 0.5 });
  M.wall(floorMap(-14, -340, 0), 28, 20, { mat: 'paving', seed: 6, course: [0.9, 1.5], block: [0.9, 2], out: 0.012, tilt: 0.008, chips: 0.2, deep: 0.08 });
  for (let i = 0; i < 9; i++) M.box(new THREE.Matrix4().compose(new THREE.Vector3(-6 + i * 1.6, 0.4, -350 + (i % 3) * 1.7), new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 0.1, i * 1.3, 0)), new THREE.Vector3(1, 1, 1)), 1.3, 0.9, 0.8, { foot: 0 });
  ctx.col.quad([-14, 0, -340], [14, 0, -340], [14, 0, -360], [-14, 0, -360]); M.finish(ctx.root, ctx.mats); ctx.onUpdate((dt, t, p) => M.cull(p, () => true)); console.log('blocks', M.blocks, 'MB', (M.bytes / 1e6).toFixed(1)); return { times: {} };
}
