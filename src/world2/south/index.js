// The southern half: landfall, deadwood, trenches, gorge.
import { buildGround } from './ground.js';
import { buildTrees, buildRoots } from './trees.js';
import { buildBones } from './bones.js';
import { buildSiege, pyre } from './siege.js';
import { buildGorge } from './gorge.js';
import { buildScatter, SCANS } from './scatter.js';
import { buildPlay } from './play.js';
import { southY } from '../plan.js';
export async function buildSouth(ctx, onProgress = () => {}) {
  const T = (ctx.southTimes = {}); let t = performance.now(); const lap = (n, p) => { T[n] = Math.round(performance.now() - t); t = performance.now(); onProgress(p); };
  const scans = ctx.props.load(SCANS); await ctx.props.load(['fern_02', 'grass_medium_01'], { mud: 0 }); for (const [n, k] of [['namaqualand_cliff_02', 0.33], ['rock_face_01', 0.4], ['rock_face_02', 0.4], ['rock_moss_set_01', 0.55], ['rock_moss_set_02', 0.7]]) ctx.props.opt[n] = { ...ctx.props.opt[n], detail: 'rock', detailScale: k };
  await buildGround(ctx); lap('ground', 0.3); await buildTrees(ctx); await buildRoots(ctx); lap('trees', 0.45); await buildBones(ctx); lap('bones', 0.55); await buildSiege(ctx); lap('siege', 0.7);
  await scans; lap('scans', 0.8); await buildGorge(ctx); lap('gorge', 0.85); await buildScatter(ctx); lap('scatter', 0.95); for (const [x, z, s, sm] of [[-3.5, -4, 0.55, 26], [4.6, -1, 0.35, 0], [1.6, -8.5, 0.3, 0], [-9, 3, 0.4, 0], [9.5, -11, 0.45, 18], [-13, -11.5, 0.5, 0], [-37, -99, 0.4, 0], [56, -102, 0.45, 0]]) pyre(ctx, x, z, s, x + 99), ctx.fires.add(x, southY(x, z) + 0.08, z, { size: s, light: s > 0.33 ? 0.9 : 0, smoke: sm }); // still burning from the fall
  buildPlay(ctx); lap('play', 1);
}
