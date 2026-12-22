// The southern half: Landfall, Old Growth, Bone Valley, The Falls.
import { buildGround } from './ground.js';
import { buildBones } from './bones.js';
import { buildStones } from './stones.js';
import { buildGiants, buildGrowth } from './growth.js';
import { buildGorge } from './gorge.js';
import { buildNooks } from './nooks.js';
import { buildScatter, SCANS } from './scatter.js';
import { buildAtmos } from './atmos.js';
import { buildPlay } from './play.js';
import { POCKETS, NOOKS, polyline } from '../plan.js';
import { clearMarks } from './marks.js';
export async function buildSouth(ctx, onProgress = () => {}) {
  const T = (ctx.southTimes = {}); let t = performance.now(); const lap = (n, p) => { T[n] = Math.round(performance.now() - t); t = performance.now(); onProgress(p); }; clearMarks(); buildPlay(ctx);
  const keys = [...ctx.pickups.map((p) => p.pos)]; for (const k in ctx.zones) { const z = ctx.zones[k]; if (z.spawns) keys.push(...z.spawns, ...z.perches, ...z.heavy, z.exit, z.checkpoint.pos); }
  /** True when nothing important (spawn, pickup, pocket entrance) lies within r metres. */ ctx.clear = (x, z, r) => { for (const p of keys) if ((p.x - x) ** 2 + (p.z - z) ** 2 < r * r) return false; for (const k of POCKETS) if (polyline([k[0], k[1]], x, z) < r + 0.9) return false; for (const n of NOOKS) if (polyline(n.way, x, z) < r + 1.6) return false; return true; };
  const scans = ctx.props.load(SCANS); for (const [n, k] of [['namaqualand_cliff_02', 0.33], ['rock_face_01', 0.4], ['rock_face_02', 0.4], ['rock_moss_set_01', 0.55], ['rock_moss_set_02', 0.7]]) ctx.props.opt[n] = { ...ctx.props.opt[n], detail: 'rock', detailScale: k };
  await buildGround(ctx); lap('ground', 0.3); await buildBones(ctx); lap('bones', 0.45); await buildStones(ctx); lap('stones', 0.55); buildGiants(ctx); lap('giants', 0.6); await buildGrowth(ctx); lap('growth', 0.75);
  await scans; lap('scans', 0.8); await buildGorge(ctx); await buildNooks(ctx); lap('gorge', 0.87); await buildScatter(ctx); lap('scatter', 0.94); await buildAtmos(ctx); lap('atmos', 1);
}
