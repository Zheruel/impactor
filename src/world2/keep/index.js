// Ossuary Keep: everything north of z = -350. buildKeep(ctx, onProgress) fills the shared context (collision, batches, fires, gates, zones, breakables, secrets, pickups, hazards) and returns
//   { bind(collisionGeometry), lightAt(pos, out), K, times, ... }. The integrator must call bind() once with the finished collision geometry, or broken pillars keep blocking.
import * as THREE from 'three';
import { defineMats } from './mats.js';
import { loadVolume, lit, K, lightAt, createBeams, createDust } from './light.js';
import { Build } from './build.js';
import { buildWard } from './ward.js';
import { buildOuter } from './outer.js';
import { buildHalls } from './halls.js';
import { buildCistern, CR } from './cistern.js';
import { buildRampart } from './rampart.js';
import { buildThrone } from './throne.js';
import { buildGates } from './gates.js';
import { buildSecrets, beamList } from './extras.js';
import { buildZones } from './zones.js';
import { Pillars } from './breakables.js';
import { createWater } from './water.js';
import { damp } from '../../core/util.js';
import { SUN_DIR } from '../../render/materials.js';
export async function buildKeep(ctx, onProgress = () => {}) {
  const times = {}; let mark = performance.now(); const lap = (n, k) => { times[n] = Math.round(performance.now() - mark); mark = performance.now(); onProgress(k); };
  defineMats(ctx.mats); const B = new Build(ctx), own = { all: B.occs.all }; B.shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
  await Promise.all([loadVolume(), B.props.load(['rock_07', 'rock_09', 'rock_moss_set_01'], { mud: 0 })]); lap('load', 0.1);
  await buildWard(B, ctx); lap('ward', 0.3); await buildOuter(B, ctx); lap('outer', 0.4); await buildHalls(B, ctx); lap('halls', 0.55); await buildCistern(B, ctx); lap('cistern', 0.68); await buildRampart(B, ctx); lap('rampart', 0.78); await buildThrone(B, ctx); lap('throne', 0.86); buildSecrets(B, ctx); buildGates(B, ctx); buildZones(ctx); B.paintThrone = B.M.paint; const pillars = new Pillars(B, ctx); ctx.breakables.push(...pillars.items); lap('data', 0.9);
  await ctx.tick(); B.M.finish(ctx.root, ctx.mats); lap('meshes', 0.95); B.props.finish(); for (const S of B.props.sets) lit(S.mesh.material); lap('props', 0.97);
  // shadows are cast by the plain light blockers, one mesh per zone
  const proxies = {}; for (const k in B.occs) { if (!B.occs[k].n) continue; const g = B.occs[k].build(); g.computeBoundingSphere(); B.occs[k] = g; const m = new THREE.Mesh(g, B.shadowMat); m.castShadow = true; m.frustumCulled = true; m.name = `keep:shadow:${k}`; m.matrixAutoUpdate = false; m.renderOrder = -20; ctx.root.add(m); proxies[k] = m; }
  const water = createWater({ x0: CR.x0, x1: CR.x1, z0: CR.z1, z1: CR.z0, y: CR.water, coarse: (k) => B.M.coarse(k) }); ctx.root.add(water); const beams = createBeams(beamList(), SUN_DIR); ctx.scene.add(beams); const dust = createDust(B.dust); ctx.scene.add(dust); lap('rest', 1);
  // what can be seen from where. Everything else is switched off
  const show = {}, light = { cold: 1, warm: 0, sun: 1 }, open = (n) => ctx.gates[n].k > 0;
  const L = { south: ['front', 'hallx', 'crag'], ward: ['ward'], yard: ['front', 'ward', 'hallx', 'crag'], halls: ['halls'], in: ['halls', 'hallx'], back: ['ward', 'front'], crypt: ['cistern'], down: ['cistern', 'court'], sky: ['hallx'], walk: ['rampart'], storm: ['rampart', 'court', 'hallx', 'ward', 'front', 'crag', 'thronex'], king: ['throne'], end: ['throne', 'thronex', 'crag'], home: ['rampart', 'hallx'] }, names = Object.keys(proxies), on = (l) => { for (let i = 0; i < l.length; i++) show[l[i]] = true; };
  const see = (p) => {
    for (let i = 0; i < names.length; i++) show[names[i]] = false; const z = p.z;
    if (z > -351) { on(L.south); if (z < -335 || (open('wardIn') && Math.abs(p.x) < 40)) on(L.ward); }
    else if (z > -431.5) { on(L.yard); if (open('wardOut')) on(L.halls); }
    else if (z > -510.8) { on(L.in); if (open('wardOut') && z > -470) on(L.back); if (open('hallsOut') && z < -470) on(L.crypt); }
    else if (p.y < 0.6 && z > -561) { on(L.down); if (z > -528) on(L.halls); if (z < -540 && p.x > 24) { on(L.walk); on(L.sky); } }
    else if (z > -599 || (p.x > 30 && z > -612)) { on(L.storm); if (p.y < 4 && z > -575) on(L.crypt); if (open('throneIn') && z < -575 && Math.abs(p.x) < 30) on(L.king); }
    else { on(L.end); if (open('throneIn') || z > -604) on(L.home); }
  };
  const vis = (k) => show[k] === true;
  ctx.onUpdate((dt, time, p) => {
    see(p); B.M.near = p.y < 0.6 && p.z < -513 && p.z > -561 ? 17 : 26; B.M.cull(p, vis); B.props.update(p); for (let i = 0; i < names.length; i++) proxies[names[i]].visible = vis(names[i]); water.visible = vis('cistern') && p.y < 1; beams.visible = p.z < -428 && p.z > -563; dust.visible = p.z < -425 && p.z > -558; pillars.update(dt, p, vis('throne'));
    lightAt(p, light); K.uCamSky.value = damp(K.uCamSky.value, light.cold, 3, dt); K.uFlick.value = 1 + 0.05 * Math.sin(time * 9.3) * Math.sin(time * 5.1) + 0.03 * Math.sin(time * 23);
  });
  return { times, B, K, lightAt, proxies, pillars, beams, dust, water, show, bind(col) { pillars.bind(col); } };
}
