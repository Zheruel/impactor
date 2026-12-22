// Dev viewer for the keep alone. viewer.html?m=world2/keep/test&f=createKeepView&nofloor. Drive it with dev/shots.mjs.
import * as THREE from 'three';
import { createContext } from '../kit.js';
import { MOODS } from '../moods.js';
const moodAt = (z) => (z > -351 ? 'gorge' : z > -431 ? 'ward' : z > -510 ? 'halls' : z > -560 ? 'cistern' : z > -604 ? 'rampart' : 'throne');
import { G } from '../../render/materials.js';
import { Physics } from '../../game/physics.js';
import { Nav } from '../../game/nav.js';
import { BOUNDS } from '../plan.js';
import { loadFlora } from '../flora/index.js';
import { createRain } from '../rain.js';
import { buildKeep } from './index.js';
import { wallTest } from './dev/wall-test.js';
const EYE = 1.86;
export async function createKeepView(args, E) {
  const root = new THREE.Group(); E.scene.add(root); const ctx = createContext(E, root), t0 = performance.now(), times = {}; let mark = t0; const lap = (n) => { times[n] = Math.round(performance.now() - mark); mark = performance.now(); };
  await loadFlora(ctx); const keep = await (args.wall ? wallTest : buildKeep)(ctx, () => {}); lap('build'); await ctx.flora.finish(); ctx.batch.finish(); ctx.props.finish(); ctx.fires.finish(); lap('kit'); const collision = ctx.col.build(); keep.bind?.(collision); lap('collision'); times.total = Math.round(performance.now() - t0); Object.assign(times, keep.times);
  const phys = new Physics(collision); phys.setGates(ctx.gates); const lights = E.scene.children.find((o) => o.isDirectionalLight && o.castShadow), sky = E.scene.children.find((o) => o.isMesh && o.geometry.type === 'SphereGeometry'), rain = createRain(E.scene); lights.shadow.camera.far = 210; lights.shadow.camera.updateProjectionMatrix();
  const hemi = E.scene.children.find((o) => o.isHemisphereLight), all = E.scene.children.filter((o) => o.isDirectionalLight); const cam = E.camera, p = new THREE.Vector3(), fwd = new THREE.Vector3(), sh = new THREE.Vector3(), off = all.map((l) => l.position.clone().sub(l.target.position)); let yaw = 0, pitch = 0, tm = 3;
  const { SUN_DIR } = await import('../../render/materials.js'); const mood = (name) => { const m = MOODS[name]; E.scene.fog.color.setRGB(...m.fog); E.scene.fog.density = m.dens; G.uFogLow.value.set(...m.low); G.uGlowCol.value.setRGB(...m.glow); G.uSunCol.value.setRGB(...m.sun); G.uRain.value = m.wet; lights.intensity = m.key; hemi.intensity = m.hemi; E.scene.environmentIntensity = m.env; if (sky?.material.uniforms) { sky.material.uniforms.uFog.value.copy(E.scene.fog.color); sky.material.uniforms.uDark.value = m.dark; } rain.set(m.rain, E.scene.fog.color); ctx.fires.setDensity(m.dens, E.scene.fog.color); };
  const setFov = () => { const v = (2 * Math.atan(Math.tan((args.fov || 95) * Math.PI / 360) / cam.aspect) * 180) / Math.PI; if (Math.abs(cam.fov - v) > 0.01) { cam.fov = v; cam.updateProjectionMatrix(); } };
  const tick = (dt) => { tm += dt; setFov(); cam.position.copy(p); cam.rotation.set(pitch, yaw, 0); cam.updateMatrixWorld(true); cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); sh.copy(p).addScaledVector(fwd, 17); const s = 68 / 2048; sh.x = Math.round(sh.x / s) * s; sh.z = Math.round(sh.z / s) * s; all.forEach((l, i) => { l.target.position.copy(sh); l.position.copy(sh).add(off[i]); if (l === lights) l.position.copy(sh).addScaledVector(SUN_DIR, 95); });
    ctx.batch.cull(p); ctx.props.update(p); ctx.fires.update(dt, tm, p); for (const f of ctx.updates) f(dt, tm, p); };
  E.go = (pos, y = 0, pi = 0, m) => { yaw = (y * Math.PI) / 180; pitch = (pi * Math.PI) / 180; if (pos.length === 3) p.set(...pos); else p.set(pos[0], (phys.floor(pos[0], pos[1], 60, -20) ?? 0) + EYE, pos[1]); mood(m || moodAt(p.z)); ctx.props.update(p, true); for (let i = 0; i < 40; i++) tick(0.05); };
  E.stats = (pos, m) => { const R = E.renderer, out = []; for (let i = 0; i < 8; i++) { E.go(pos, i * 45, -4, m); E.render(0.016); out.push([Math.round(R.info.render.triangles / 1000), R.info.render.calls]); } return out; };
  /** Walk the nav grid from the gate: which spawns, exits, pickups and secrets can be reached, by small and by big enemies; where the walkable area touches its bounds. */
  E.check = () => { const t = performance.now(), nav = new Nav(phys, { ...BOUNDS, maxZ: -346 }, ctx.hazards); while (!nav.build(60)); E.nav = nav; nav.update(0, -356, [], 4000); const out = { ms: Math.round(performance.now() - t), bad: [], cells: 0 }, ok = (p, big, y = 0.6) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const o = nav.idx(p.x + i, p.z + j); if (o >= 0 && nav.cost[big ? 1 : 0][o] !== 65535 && Math.abs(nav.y[o] - p.y) < y) return true; } return false; };
    for (let i = 0; i < nav.y.length; i++) if (nav.cost[0][i] !== 65535) out.cells++; for (const k in ctx.zones) { const z = ctx.zones[k], T = (n, l, big) => l.forEach((p, i) => { if (!ok(p, big)) out.bad.push(`${k}.${n}[${i}] ${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)} floor ${nav.height(p.x, p.z).toFixed(2)}`); }); T('spawn', z.spawns); T('perch', z.perches); T('heavy', z.heavy, true); T('exit', [z.exit]); T('check', [z.checkpoint.pos]); const n = z.spawns.length; out[k] = `${n} spawns`; } ctx.pickups.forEach((p, i) => { if (!ok(p.pos, false, 1)) out.bad.push(`pickup ${p.type} ${p.pos.x},${p.pos.y.toFixed(1)},${p.pos.z} floor ${nav.height(p.pos.x, p.pos.z)}`); });
    const { w, h } = nav, big = [], M = []; for (let j = 0; j < h; j += 2) { let s = ''; for (let i = 40; i < w - 40; i += 2) { const o = i + w * j; s += nav.cost[1][o] !== 65535 ? '#' : nav.cost[0][o] !== 65535 ? '+' : Number.isNaN(nav.y[o]) ? ' ' : '.'; } M.push(s); } out.map = M; return out; };
  E.keep = keep; E.ctx = ctx; E.phys = phys; E.collision = collision; E.times = times; if (!args.closed) for (const k in ctx.gates) ctx.gates[k].set(true, true);
  E.go(args.pos || [0, -340], args.yaw || 0, args.pitch || 0); return { root: new THREE.Group(), update(dt) { tick(dt); } };
}
