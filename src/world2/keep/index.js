// The temple: everything north of z = -350. buildKeep(ctx, onProgress) fills the shared context (collision, batches, fires, gates, zones, breakables, secrets, pickups, hazards) and returns
//   { bind(collisionGeometry), lightAt(pos, out), K, times, ... }. The integrator must call bind() once with the finished collision geometry, or broken pillars keep blocking.
import * as THREE from 'three';
import { defineMats } from './mats.js';
import { loadVolume, lit, K, lightAt, createBeams, createDust } from './light.js';
import { Temple, plantNooks } from './temple.js';
import { buildJaws } from './jaws.js';
import { buildPyramid } from './pyramid.js';
import { buildHall } from './hall.js';
import { buildVault, CR } from './vault.js';
import { buildTerraces } from './terraces.js';
import { buildCrater } from './crater.js';
import { buildPortals } from './portals.js';
import { beamList } from './shafts.js';
import { loadFlora } from '../flora/index.js';
import { buildZones } from './zones.js';
import { Pillars } from './breakables.js';
import { createWater, createShallows } from './water.js';
import { damp } from '../../core/util.js';
import { seal } from './seal.js';
import { snug, shadowOnly, throughDoors, split, splitInstances, DOORS as OPENINGS, UNDER } from './snug.js';
import { SUN_DIR } from '../../render/materials.js';
/** Lit mist inside: far walls glow through it, so bodies in front of them read as dark shapes. */
const HAZE = { none: [0, 0, 0], jaws: [0.18, 0.2, 0.18], deck: [0.2, 0.21, 0.2], pit: [0.17, 0.08, 0.037], hall: [0.03, 0.021, 0.012], vault: [0.07, 0.052, 0.02] }, z4 = (p) => p.z < -511 && p.z > -562;
export async function buildKeep(ctx, onProgress = () => {}) {
  const times = {}; let mark = performance.now(); const lap = (n, k) => { times[n] = Math.round(performance.now() - mark); mark = performance.now(); onProgress(k); };
  defineMats(ctx.mats); if (!ctx.flora) await loadFlora(ctx); const B = new Temple(ctx), own = { all: B.occs.all }; B.shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
  await Promise.all([loadVolume(), B.props.load(['rock_07', 'rock_09', 'rock_moss_set_01'], { mud: 0 })]); lap('load', 0.1);
  await buildJaws(B, ctx); lap('jaws', 0.3); await buildPyramid(B, ctx); lap('pyramid', 0.4); await buildHall(B, ctx); lap('hall', 0.55); await buildVault(B, ctx); lap('vault', 0.68); await buildTerraces(B, ctx); lap('terraces', 0.78); await buildCrater(B, ctx); lap('crater', 0.84); plantNooks(B, { max: 800, corrupt: (x, y, z) => (z > -431 ? 0.6 * Math.max(0, (-398 - z) / 32) : z > -511 ? 0.5 : z > -561 ? 0.8 : z > -604 ? 0.45 : 0.9) }); lap('nooks', 0.86); buildPortals(B, ctx); buildZones(ctx); if (!globalThis.NOSEAL) seal(ctx.col); const pillars = new Pillars(B, ctx); ctx.breakables.push(...pillars.items); lap('data', 0.9);
  await ctx.tick(); B.M.finish(ctx.root, ctx.mats); lap('meshes', 0.95); B.props.finish(); for (const S of B.props.sets) { lit(S.mesh.material); throughDoors(S.mesh); } lap('props', 0.97);
  // shadows are cast by the plain light blockers, one mesh per zone
  const proxies = {}; for (const k in B.occs) { if (!B.occs[k].n) continue; const g = B.occs[k].build(); g.computeBoundingSphere(); B.occs[k] = g; const m = new THREE.Mesh(g, B.shadowMat); m.castShadow = true; m.frustumCulled = true; m.name = `keep:shadow:${k}`; m.matrixAutoUpdate = false; m.renderOrder = -20; shadowOnly(m); ctx.root.add(m); proxies[k] = m; }
  // the mirror image leaves out loose pieces: roots, props and plants far from the water's edge add nothing to a rippled reflection
  const hid = []; let loose = null; const mirror = (k) => { if (!k) { for (const o of hid) o.visible = true; hid.length = 0; return; } loose ||= [...ctx.batch.meshes.map((o) => o.mesh), ...ctx.root.children.filter((o) => /^flora/.test(o.name))]; for (const o of loose) if (o.visible) { o.visible = false; hid.push(o); } };
  const water = createWater({ x0: CR.x0, x1: CR.x1, z0: CR.z1, z1: CR.z0, y: CR.water, coarse: (k) => { B.M.coarse(k); mirror(k); } }); ctx.root.add(water); const shallows = createShallows(B.pools); ctx.root.add(shallows); const beams = createBeams(beamList(), SUN_DIR); ctx.scene.add(beams); const dust = createDust(B.dust); ctx.scene.add(dust); lap('rest', 1);
  // what can be seen from where. Everything else is switched off
  const show = {}, light = { cold: 1, warm: 0, sun: 1 }, open = (n) => ctx.gates[n].k > 0;
  const L = { south: ['front', 'hallx', 'crag', 'beast'], ward: ['ward'], yard: ['front', 'ward', 'beast', 'hallx', 'crag', 'throat'], halls: ['halls', 'sill'], in: ['halls', 'hallx', 'throat', 'sill'], back: ['ward', 'front', 'beast'], crypt: ['cistern'], down: ['cistern', 'court', 'sill'], sky: ['hallx'], walk: ['rampart'], storm: ['rampart', 'court', 'hallx', 'crag', 'thronex', 'pass'], king: ['throne'], end: ['throne', 'thronex', 'crag', 'pass'], home: ['rampart', 'hallx'] }, names = Object.keys(proxies), on = (l) => { for (let i = 0; i < l.length; i++) show[l[i]] = true; };
  const see = (p) => {
    for (let i = 0; i < names.length; i++) show[names[i]] = false; const z = p.z;
    if (z > -351) { on(L.south); if (z < -335 || (open('wardIn') && Math.abs(p.x) < 40)) on(L.ward); }
    else if (z > -431.5) { on(L.yard); if (open('wardOut')) on(L.halls); }
    else if (z > -510.8) { on(L.in); if (open('wardOut') && z > -470) on(L.back); if (open('hallsOut') && z < -470) on(L.crypt); }
    else if (p.y < 0.6 && z > -561) { on(L.down); if (z > -528) on(L.halls); if (z < -540 && p.x > 24) { on(L.walk); on(L.sky); } }
    else if (z > -599 || (p.x > 30 && z > -612)) { on(L.storm); if (p.y < 4 && z > -575) on(L.crypt); if (open('throneIn') && z < -575 && Math.abs(p.x) < 30) on(L.king); }
    else { on(L.end); if (open('throneIn') || z > -604) on(L.home); }
  };
  const vis = (k) => show[k] === true || globalThis.SHOWALL === true; // SHOWALL: only for dev/gates.mjs
  // Through the throat (z -431) and the way down (z -510) only a wedge can be seen: chunks wholly outside it are left out. In the open, zones seen over the walls are never tested.
  let eye = null; const DOORS = [[-431, 5.2, { halls: 1, sill: 1 }, { ward: 1, front: 1, beast: 1 }], [-508, 4.6, { cistern: 1 }, { halls: 1 }]];
  const doorway = (c) => { for (let i = 0; i < 2; i++) { const [z, w, north, south] = DOORS[i], from = eye.z - z, to = c.z - z; if (from > 0 ? !north[c.zone] || to > -c.r : !south[c.zone] || to < c.r || eye.y > 0.6 + (i ? 0 : 1.4)) continue; const a = Math.abs(from); if (a < 2.5) continue; const k = (Math.abs(to) + a + c.r) / a, m = eye.x * (1 - k), h = w * k + c.r + 1; if (Math.abs(c.x - m) > h) return false; } return true; };
  // under the roof nothing of the jungle can be seen: its trees, the south and loose pieces outside are switched off
  let stat = null; const hideStat = (z) => { stat ||= ctx.root.children.filter((o) => o.name.startsWith('flora:static')); for (const o of stat) if (o.geometry.boundingSphere.center.z > z) o.visible = false; };
  let earth = null, dug = false; const south = (on) => { if (on !== dug) return; dug = !on; earth ||= ctx.root.children.filter((o) => o.name === 'terrain'); for (const o of earth) o.visible = on; };
  const jungle = (on) => { south(on); const F = ctx.flora, T = F.trees; if (T) for (const q of [T.wood, T.leaf, T.sWood, T.sLeaf]) if (q?.B) q.B.visible = on; if (F.plants?.all) for (const q of F.plants.all) if (q.mesh[3]) q.mesh[3].visible = on; if (on) return; for (const o of ctx.batch.meshes) if (o.z > -426) o.mesh.visible = false; hideStat(-426); };
  // burning cracks, their slabs and modelled roots are drawn only in the areas that can be seen from here
  let seams = null, pour = null; const reach = (p) => {
    seams ||= ctx.root.children.filter((o) => /^(floraCrust|flora:cracks|flora:static)/.test(o.name)).map((o) => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere; return { o, x: s.center.x, z: s.center.z, r: s.radius, free: o.name.startsWith('flora:cracks') }; });
    const z = p.z, low = p.y < 0.6 && z < -511; let lo = -9e3, hi = 9e3; if (z > -351) lo = -440; else if (z > -431.5) lo = open('wardOut') ? -512 : -434; else if (z > -511) { lo = open('hallsOut') && z < -470 ? -560 : -514; hi = open('wardOut') && z > -474 ? 9e3 : -428; } else if (low && z > -561) { hi = open('hallsOut') && z > -528 ? -428 : -508; lo = -566; } else if (z > -599) { hi = -462; lo = open('throneIn') ? -700 : -608; } else hi = open('throneIn') ? -550 : -602;
    for (let i = 0; i < seams.length; i++) { const s = seams[i], on = s.z - s.r < hi && s.z + s.r > lo && (!s.free || Math.hypot(s.x - p.x, s.z - z) < 120 + s.r); if (s.free) s.o.visible = on; else if (!on) s.o.visible = false; }
    const dry = z < -434 && z > -556 && p.y < 11 && Math.abs(p.x) < 42 && !(low && z < -540); pour ||= ctx.root.children.filter((o) => /^flora:(lava )?falls/.test(o.name)); for (let i = 0; i < pour.length; i++) { pour[i].visible = !dry; for (const o of pour[i].children) o.visible = z > -511 || o.geometry.boundingSphere.center.z < -345 || globalThis.FULL === true; } // no fall can be seen from under the roofs
  };
  // single things of the south (its gate, wrecks) behind the closed gate of the Jaws
  let lone = null; const gone = [], shutOut = (yes) => { if (yes === gone.length > 0) return; if (!yes) { for (const o of gone) o.visible = true; gone.length = 0; return; } lone ||= ctx.root.children.filter((o) => o.isGroup && !o.name && o.position.z > -346 && o.position.z < -100); for (const o of lone) if (o.visible) { o.visible = false; gone.push(o); } };
  const roofed = (p) => p.y < 11 && ((p.z < -432 && p.z > -511 && Math.abs(p.x) < 37 && !(open('wardOut') && p.z > -474 && Math.abs(p.x) < 17)) || (p.z <= -511 && p.z > -556 && p.y < 0.6));
  // merged roots, crusts and falls of this half: only the part inside the view is drawn. They are finished after this file, so it is done with the first picture
  let cut = false, far = null; const tighten = () => { cut = true; const falls = []; for (const o of ctx.root.children) if (/^flora:(lava )?falls/.test(o.name)) falls.push(o); else if (/^(flora:static|floraCrust|flora:cracks)/.test(o.name) && o.isMesh) snug(o, { pad: o.name.startsWith('flora:static') ? 1 : 0.6, roofed: !o.name.startsWith('flora:cracks') }); for (const o of ctx.batch.meshes) if (o.z > -350 && o.z < -230) snug(o.mesh, { pad: 1 }); for (const o of falls) split(o, 70); ctx.root.traverse((o) => { if (o.name === 'vista' && o.children[0]?.isInstancedMesh) far = o.children[0]; }); if (far) /* measured from every place up here: the temple and nearer crowns hide these */ splitInstances(far, 90, (x, z) => (Math.abs(x) > 90 && z > -270) || (Math.abs(x) > 180 && z > -360), (x, z) => z > -360); };
  ctx.onUpdate((dt, time, p) => {
    if (!cut) tighten(); { const hall = p.z < -433.5 && p.z > -509 && p.y < 2, low = p.y < 0.6 && p.z <= -511 && p.z > -557 && !(p.z < -538 && p.x > 22); OPENINGS.inner.on = OPENINGS.front.on = hall && !(p.z > -441 && Math.abs(p.x) > 10); /* a crack in the corner beside the throat */ OPENINGS.vault.on = hall; OPENINGS.way.on = low; OPENINGS.inner.open = open('wardOut'); OPENINGS.front.open = open('wardIn'); OPENINGS.vault.open = open('hallsOut'); UNDER.on = p.y > 9 && p.z < -561; } see(p); jungle(!roofed(p)); if (p.y < 7.5 && p.z < -356 && p.z > -431 && !open('wardIn')) hideStat(-346); if (p.y < 0.6 && p.z < -513 && p.z > -556 && !(open('hallsOut') && p.z > -528)) hideStat(-508); reach(p); B.M.near = p.y < 0.6 && p.z < -513 && p.z > -561 ? 17 : roofed(p) ? 13 : p.z > -432 ? 18 : 21; eye = p; B.M.cull(p, vis, 260, globalThis.SHOWALL ? null : doorway); if (!globalThis.SHOWALL) B.gatesFor(p); { const shut = p.y < 7.5 && p.z < -356 && (!open('wardIn') || (p.z < -434 && Math.abs(p.x) > 6.5)); /* from the aisles the two gates never line up */ shutOut(shut); if (shut && !globalThis.SHOWALL) for (const o of ctx.batch.meshes) if (o.z > -340) o.mesh.visible = false; } B.props.update(p); for (let i = 0; i < names.length; i++) proxies[names[i]].visible = vis(names[i]); if (p.z > -604 && !open('throneIn') && !globalThis.FULL) proxies.throne.visible = false; water.visible = vis('cistern') && p.y < 1; shallows.visible = vis('ward'); beams.visible = p.z < -428 && p.z > -563; dust.visible = p.z < -425 && p.z > -558; pillars.update(dt, p, vis('throne'));
    lightAt(p, light); K.uCamSky.value = damp(K.uCamSky.value, light.cold, 3, dt); { const h = p.y < 0.6 && z4(p) ? HAZE.vault : p.z < -432 && p.z > -511 && p.y < 11 ? HAZE.hall : p.z > -346 ? HAZE.none : p.z > -432 ? HAZE.jaws : p.z > -605 ? HAZE.deck : HAZE.pit, u = K.uHaze.value; K.uHazeOut.value = damp(K.uHazeOut.value, h === HAZE.vault || h === HAZE.hall ? 0 : 1, 2, dt); u.r = damp(u.r, h[0], 2, dt); u.g = damp(u.g, h[1], 2, dt); u.b = damp(u.b, h[2], 2, dt); } K.uFlick.value = 1 + 0.05 * Math.sin(time * 9.3) * Math.sin(time * 5.1) + 0.03 * Math.sin(time * 23);
  });
  return { times, B, K, lightAt, proxies, pillars, beams, dust, water, show, bind(col) { pillars.bind(col); } };
}
