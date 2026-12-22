// The living jungle. buildWorld() joins the southern jungle and the temple into one continuous level.
import * as THREE from 'three';
import { G } from '../render/materials.js';
import { createSky } from '../render/skylight.js';
import { addLights } from '../core/engine.js';
import { damp } from '../core/util.js';
import { createContext } from './kit.js';
import { MOODS } from './moods.js';
import { createRain } from './rain.js';
import { createSkyline, FAR_HALF_SHOWS } from './skyline.js';
import { buildSouth } from './south/index.js';
import { loadFlora } from './flora/index.js';
import { surfaceSouth } from './south/marks.js';
import { ZONES, GATES, BOUNDS, START, southY } from './plan.js';
const V = THREE.Vector3;
/** Zone key for a z coordinate, used for light and weather. */
export function moodAt(z) { return z > -44 ? 'landfall' : z > -150 ? 'deadwood' : z > -289 ? 'trenches' : z > -351 ? 'gorge' : z > -431 ? 'ward' : z > -510 ? 'halls' : z > -560 ? 'cistern' : z > -604 ? 'rampart' : 'throne'; }

export async function buildWorld(E, onProgress = () => {}) {
  if (E.ready) await E.ready; const t0 = performance.now(), root = new THREE.Group(); root.name = 'world2'; E.scene.add(root); const ctx = createContext(E, root), times = {};
  let mark = performance.now(); const lap = (n) => { times[n] = Math.round(performance.now() - mark); mark = performance.now(); };
  await loadFlora(ctx); lap('flora'); await buildSouth(ctx, (k) => onProgress(k * 0.5)); lap('south');
  let keep = null; const mods = import.meta.glob('./keep/index.js'); try { if (mods['./keep/index.js']) keep = (await mods['./keep/index.js']()).buildKeep; } catch (e) { console.warn('keep not available', e.message); }
  const K = keep ? await keep(ctx, (k) => onProgress(0.5 + k * 0.35)) : null; lap('keep');
  await ctx.flora.finish(); await ctx.tick(true); lap('flora2'); ctx.batch.finish(); await ctx.tick(true); lap('batch'); ctx.props.finish(); await ctx.tick(true); lap('props'); ctx.fires.finish(); onProgress(0.9); const collision = ctx.col.build(); K?.bind?.(collision); await ctx.tick(true); lap('collision');

  // zones that no half has filled in yet still exist, so the game can run
  for (const z of ZONES) if (!ctx.zones[z.key]) { const [a, b, c, d] = z.box, cx = z.center ? z.center[0] : (a + b) / 2, cz = z.center ? z.center[1] : (c + d) / 2, p = (x, q) => new V(x, z.owner === 'south' ? southY(x, q) : z.y, q); ctx.zones[z.key] = { center: p(cx, cz), radius: z.radius || (b - a) / 2, enter: new THREE.Box3(new V(a, -30, c), new V(b, 60, d - 8)), spawns: Array.from({ length: 12 }, (_, i) => p(cx + Math.cos(i) * 12, cz + Math.sin(i) * 12)), perches: [], heavy: [p(cx, cz)], exit: p(...z.path.at(-1)), checkpoint: { pos: p(...z.path[0]), yaw: 0 } }; }
  const none = new THREE.Box3(new V(0, -900, 0), new V(0, -900, 0)); for (const k in GATES) ctx.gates[k] ||= { box: none, isOpen: true, set() {} };

  // sky, weather and light
  const sky = createSky(); E.scene.add(sky); const wild = import.meta.glob('./keep/pyramid.js'); let crag; try { crag = wild['./keep/pyramid.js'] && (await wild['./keep/pyramid.js']()).bankY; } catch { /* flat ground will do */ } const skyline = createSkyline({ crag }); root.add(skyline.root); const rain = createRain(E.scene); const lights = addLights(E.scene, { env: E.env, size: 2048 }); lights.key.shadow.camera.far = 210; if (!E.scene.fog?.isFogExp2) E.scene.fog = new THREE.FogExp2(0x1a1e24, 0.014);
  const cur = JSON.parse(JSON.stringify(MOODS.landfall)); let goal = MOODS.landfall, moodName = 'landfall', flash = 0, nextBolt = 9, bolt = 0, under = false; const fwd = new V(), sh = new V(), fogC = new THREE.Color();
  const KEYS = ['dens', 'key', 'hemi', 'env', 'rain', 'wet', 'dark', 'shaft', 'haze'], ARR = ['fog', 'low', 'glow', 'sun'];
  const ease = (r, dt) => { for (const k of KEYS) cur[k] = damp(cur[k], goal[k], r, dt); for (const k of ARR) for (let i = 0; i < goal[k].length; i++) cur[k][i] = damp(cur[k][i], goal[k][i], r, dt); };
  const apply = () => { fogC.setRGB(cur.fog[0], cur.fog[1], cur.fog[2]); if (flash > 0) fogC.addScalar(flash * 0.05); E.scene.fog.color.copy(fogC); E.scene.fog.density = cur.dens; E.scene.background?.isColor && E.scene.background.copy(fogC); G.uFogLow.value.set(cur.low[0], cur.low[1]); G.uGlowCol.value.setRGB(...cur.glow); G.uSunCol.value.setRGB(...cur.sun); G.uRain.value = cur.wet;
    lights.key.intensity = cur.key * (1 + flash * 1.6); lights.hemi.intensity = cur.hemi * (1 + flash * 1.5); E.scene.environmentIntensity = cur.env * (1 + flash * 0.8); sky.material.uniforms.uFog.value.copy(fogC); sky.material.uniforms.uDark.value = cur.dark; sky.material.uniforms.uFlashSky.value = flash * 0.5; skyline.material.uniforms.uFogC.value.copy(fogC); skyline.material.uniforms.uDens.value = cur.dens; rain.set(cur.rain, fogC); if (under) rain.mesh.visible = false; skyline.haze.value = cur.haze; if (ctx.shafts) ctx.shafts.value = cur.shaft; ctx.fires.setDensity(cur.dens, fogC); };
  // the light shaft and far fires sit behind the keep
  G.uGlowDir.value.set(0.12, 0, -1).normalize();
  /** Under the temple's roof: no rain. */ const indoor = (x, z) => (z < -432 && z > -510.5 && Math.abs(x) < 36) || (z <= -510.5 && z > -560 && Math.abs(x) < 46);
  const world = {
    root, collision, bounds: { ...BOUNDS }, start: { pos: new V(START.pos[0], southY(...START.pos) + 0.05, START.pos[1]), yaw: START.yaw }, zones: Object.fromEntries(ZONES.map((z) => [z.key, ctx.zones[z.key]])), gates: Object.fromEntries(Object.keys(GATES).map((k) => [k, ctx.gates[k]])),
    lava: ctx.hazards, hazards: ctx.hazards, pickups: ctx.pickups, secrets: ctx.secrets, totems: ctx.totems, breakables: ctx.breakables, indoor, /** What was hit at p with normal n: a name effects and sound know. */ surface(p, n) { return p.z > -350.5 ? surfaceSouth(p, n) : p.z < -510 && p.z > -560 && p.y < -5.4 ? 'puddle' : p.z > -431 && n.y > 0.8 && Math.abs(p.x) > 9 ? 'moss' : 'stone'; },
    restoreBreakables() { for (const b of ctx.breakables) b.restore?.(); }, lights, sky, rain, ctx, moods: MOODS, times,
    /** Called with a strength 0..1 when lightning strikes; the game plays thunder. */ onThunder: null,
    setMood(name) { goal = MOODS[name] || MOODS[moodAt(0)]; moodName = name; }, get mood() { return moodName; },
    /** Jump straight to a mood (loading, retry, tests). */ setMoodNow(name) { this.setMood(name); for (const k of KEYS) cur[k] = goal[k]; for (const k of ARR) for (let i = 0; i < goal[k].length; i++) cur[k][i] = goal[k][i]; apply(); },
    update(dt, time, p) {
      under = indoor(p.x, p.z) && p.y < 11;
      ease(0.7, dt); if (cur.rain > 0.3 && (nextBolt -= dt) <= 0) { nextBolt = 11 + Math.random() * 19; bolt = 0.0001; world.onThunder?.(0.4 + Math.random() * 0.6); } if (bolt > 0) { bolt += dt; flash = bolt < 0.09 ? 0.9 : bolt < 0.15 ? 0.2 : bolt < 0.24 ? 0.7 : Math.max(0, 0.7 - (bolt - 0.24) * 1.9); if (bolt > 0.7) { bolt = 0; flash = 0; } } apply();
      E.camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-4) fwd.normalize(); sh.copy(p).addScaledVector(fwd, 17); lights.follow(sh); skyline.update(p);
      ctx.batch.cull(p, p.z > FAR_HALF_SHOWS ? -440 : -1e9); ctx.props.update(p); ctx.fires.update(dt, time, p); for (const f of ctx.updates) f(dt, time, p);
    },
  };
  world.setMoodNow('landfall'); world.update(0.016, 0, world.start.pos); times.total = Math.round(performance.now() - t0); onProgress(1); return world;
}
