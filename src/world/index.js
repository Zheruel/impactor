// IMPACTOR level. buildWorld(E, onProgress) -> world. See docs/CONTRACT.md. Numbers live in layout.js.
import * as THREE from 'three';
import { addLights } from '../core/engine.js';
import { G } from '../render/materials.js';
import { glowMat, painted } from '../render/materials.js';
import { rng, TAU, clamp, fbm3 } from '../core/util.js';
import { L, corrupt, craterY, floorY, PERCHES, PERCH, GATES, polar } from './layout.js';
import { buildCollision } from './collision.js';
import { Kit, M4 } from './kit.js';
import { W, buildWorldTextures, PIC, worldMat, lavaMat, silhouetteMat, waterMat, fallMat, bannerMat, matteMat } from './shaders.js';
import { buildSky } from './sky.js';
import { buildCrater, buildCauseway, buildFlora, buildValley, jungleY } from './jungle.js';
import { buildCourtyard, buildPit, buildAscent, buildSummit, buildGates, buildCages, buildBanners } from './temple.js';
import { buildAtmosphere, LightPool, Mood } from './atmosphere.js';
import * as F from './forms.js';
import { sheet } from './masonry.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z), rest = () => new Promise((r) => setTimeout(r));

function materials() {
  const moss = { color: 0x405a1f, tex: 'moss', amount: 0.62 }, thin = { color: 0x465e24, tex: 'moss', amount: 0.5 }, rot = true;
  const leaf = (map, k = 0.42) => ({ map, alphaTest: k, side: THREE.DoubleSide });
  return {
    stone: worldMat({ tex: 'stone', scale: 0.24, rough: 0.86, bump: 1.1, top: moss }, { rot }),
    floor: worldMat({ tex: 'stone', scale: 0.2, rough: 0.8, bump: 1.2, rim: 0.12, contrast: 1.1, top: { color: 0x34461e, tex: 'moss', amount: 0.34 } }, { rot }),
    relief: worldMat({ tex: 'stone', scale: 0.3, rough: 0.8, bump: 0.7, contrast: 0.8 }, { relief: 1.5, rot }),
    reliefGlow: worldMat({ tex: 'stone', scale: 0.3, rough: 0.8, bump: 0.7, contrast: 0.8 }, { relief: 1.5, grooveGlow: 0.42, rot }),
    carved: worldMat({ tex: 'stone', scale: 0.2, rough: 0.82, bump: 1, rim: 1.1, top: moss }, { rot }),
    rock: worldMat({ tex: 'stone', scale: 0.16, rough: 0.9, bump: 1.6, contrast: 1.25, top: { color: 0x47631f, tex: 'moss', amount: 0.8 } }, { rot }),
    ground: worldMat({ tex: 'dirt', scale: 0.2, rough: 0.95, bump: 1.2, rim: 0.1 }, { magma: true, rot }),
    bone: worldMat({ tex: 'bone', scale: 0.22, rough: 0.72, bump: 1, rim: 1.0, top: thin }, { rot }),
    bark: worldMat({ tex: 'bark', scale: 0.16, rough: 0.92, bump: 1.4, rim: 0.8, top: moss }, { rot }),
    char: worldMat({ tex: 'bark', scale: 0.3, rough: 0.85, bump: 1.3, rim: 0.9, top: thin, glow: { color: 0xff3a08, amount: 0.03, pulse: 0.8 } }),
    scorch: worldMat({ tex: 'stone', scale: 0.3, rough: 0.8, bump: 1.4, rim: 0.8 }),
    obsidian: worldMat({ tex: 'stone', scale: 0.11, rough: 0.34, metal: 0.15, bump: 0.4, contrast: 0.55, rim: 0.2 }),
    leaf: worldMat({ tex: 'moss', scale: 0.3, rough: 0.7, rim: 0.03, bump: 0.35, contrast: 0.3, opts: leaf(PIC.leaves) }, { sway: 1, through: 1, rot }),
    leafB: worldMat({ tex: 'moss', scale: 0.12, rough: 0.8, rim: 0.03, bump: 0.35, contrast: 0.45, opts: leaf(PIC.leaves) }, { sway: 0.8, through: 0.7, rot }),
    deadwood: worldMat({ tex: 'bark', scale: 0.3, rough: 0.7, rim: 0.5, bump: 0.4, contrast: 0.3, opts: { ...leaf(PIC.dead, 0.35), emissive: 0xff2208, emissiveMap: PIC.dead, emissiveIntensity: 0.5 } }, { sway: 0.4 }),
    water: waterMat(), fall: fallMat(), matte: matteMat(PIC.falls, 0.95), banner: bannerMat(),
    iron: painted({ tex: 'metal', color: 0x2a2020, rough: 0.55, metal: 0.55, space: 'object', scale: 0.8, rim: 1.1 }),
    gate: painted({ tex: 'bone', space: 'object', scale: 0.3, rough: 0.6, rim: 1.2 }),
    slot: glowMat(0xff5010, 1),
  };
}
function lavaGrid(fn, nu, nv) { const p = [], u = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); p.push(q[0], q[1], q[2]); u.push(q[3], 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g; }
function buildLava(root) {
  const K = L.canal, P = L.pit, S = L.stair, add = (g, m, name) => { const o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const canal = lavaMat({ flow: [0, 0.55], crust: 0.56 }); for (const s of [-1, 1]) add(lavaGrid((a, b) => { const x = 5.9 + a * 17.5, z = K.z0 + 0.4 - b * 65; return [x * s, K.lava, z, Math.min(x - 6, K.x - x + 0.3, b * 65, 65 - b * 65)]; }, 12, 40), canal, 'lava-canal');
  add(lavaGrid((a, b) => { const r = 11.8 + b * 6.6, t = a * TAU; return [Math.sin(t) * r, P.lava, P.z + Math.cos(t) * r, Math.min(r - 12.7, 17.5 - r) * 2.4 + 0.3]; }, 96, 5), lavaMat({ flow: [0.12, 0.2], crust: 0.62, scale: 1.25, gain: 0.75 }), 'lava-pit');
  const chute = lavaMat({ flow: [0, 3.4], crust: 0.3, scale: 1.6 }); for (const s of [-1, 1]) add(lavaGrid((a, b) => { const z = -207.6 - b * 33.6; return [s * (10.3 + a * 2.6), floorY(0, clamp(z, S.top, S.foot)) + 0.75, z, Math.min(a, 1 - a) * 2.6]; }, 4, 30), chute, 'lava-chute');
  add(lavaGrid((a, b) => { const z = -150 - b * 520, e = z > -420 ? 70 : 340; return [-340 + a * (340 + e), -7.5, z, 30]; }, 34, 26), lavaMat({ flow: [0.3, 0.4], crust: 0.72, scale: 0.36, gain: 0.8 }), 'lava-sea');
}
function buildOuter(kit) {
  const r = rng(202), jg = (x, z, y, c) => c.set(0x4a5a26).multiplyScalar(0.8 + 0.5 * fbm3(x * 0.1, 0, z * 0.1, 2));
  sheet(kit, 'outer', 'ground', -135, 32, 80, -98, 7, (x, z) => jungleY(x, z), jg, (x, z) => { const c = corrupt(x, z); return c > 0.45 ? (c - 0.4) * 0.9 : -0.9; }, (x, z) => (x > -27 && z < -20) || (z >= -20 && Math.hypot(x, z) < 31));
  // Black spires in the burning sea and lesser temples in the haze.
  const spire = [F.colored(F.clawTower(21, { w: 0.24, sides: 7 }), (x, y, z, c) => c.set(0x1c1416)), F.colored(F.clawTower(22, { w: 0.34, bend: 0.15, sides: 7 }), (x, y, z, c) => c.set(0x1a1215))], sp = [[], []];
  for (let i = 0; i < 70; i++) { const a = r.range(-2.2, 2.2), R = r.range(66, 230), x = Math.sin(a) * R, z = L.summit.z - Math.cos(a) * R; if (x > 62 || (Math.abs(x) < 60 && z > -322)) continue; if (Math.abs(Math.atan2(x, L.summit.z - z) - 0.1) < 0.3 && R < 160) continue; sp[i % 2].push({ m: M4([x, -9, z], [0, r() * TAU, 0], [r.range(9, 22), r.range(9, 30), r.range(9, 22)]) }); }
  sp.forEach((s, i) => kit.instances('rock', `spires${i}`, spire[i], s, { cast: false }));
  const zg = new THREE.BufferGeometry(), box = []; { const S = kit.soup('__z', 'z'); for (let i = 0; i < 6; i++) S.block(1 - i * 0.15, 0.17, 1 - i * 0.15, 0.01, M4([0, i * 0.15, 0])); S.block(0.2, 0.12, 0.2, 0.01, M4([0, 0.9, 0])); const q = S.geometry(); for (const k in q.attributes) zg.setAttribute(k, q.attributes[k]); kit.soups.delete('__z@z'); kit.buckets.delete('__z@z'); }
  for (const [x, z, w, h] of [[-128, -238, 70, 52], [-190, -372, 90, 74], [-88, -470, 80, 52], [-104, -148, 46, 38], [-230, -200, 80, 60], [30, -560, 90, 60]]) box.push({ m: M4([x, -8, z], [0, r.range(-0.25, 0.25), 0], [w, h, w]) }); kit.instances(silhouetteMat({ dark: 0.7, base: -8, height: 34 }), 'temples', zg, box, { cast: false });
}
function mistList() {
  const r = rng(31), m = []; for (let i = 0; i < 12; i++) { const a = r() * TAU, R = r.range(12, 24), x = Math.sin(a) * R, z = -Math.cos(a) * R; m.push({ x, y: craterY(x, z), z, w: r.range(9, 15), h: r.range(1.6, 3), a: 0.34 }); }
  for (let i = 0; i < 16; i++) m.push({ x: r.range(-20, 20), y: L.canal.lava + 0.1, z: r.range(-32, -90), w: r.range(10, 18), h: r.range(2.5, 5), a: 0.26 });
  for (let i = 0; i < 10; i++) m.push({ x: r.range(-22, 22), y: 0, z: r.range(-98, -141), w: r.range(10, 16), h: r.range(1.4, 2.4), a: 0.28 }); for (let i = 0; i < 12; i++) { const [x, z] = polar(L.pit.z, r.range(12, 24), r() * 360); m.push({ x, y: -3.4, z, w: r.range(8, 14), h: r.range(1.2, 2.6), a: 0.1 }); }
  for (let i = 0; i < 12; i++) { const [x, z] = polar(L.summit.z, r.range(28, 46), r() * 360); m.push({ x, y: L.summit.y - 1.5, z, w: r.range(14, 24), h: r.range(3, 6), a: 0.3 }); }
  for (let i = 0; i < 7; i++) m.push({ x: r.range(-2.5, 2.5), y: -2.4, z: r.range(-2.5, 2.5), w: 3.2, h: 3.6, a: 0.42, rise: 15 }); return m;
}

function shaftList() {
  const r = rng(71), a = []; for (const [x, z, w, l, k] of [[-13, -19, 3.4, 30, 0.34], [-20, -12, 4.5, 34, 0.4], [-9, -26, 2.6, 28, 0.3], [-24, -2, 5, 32, 0.3], [17, -20, 3.2, 30, 0.3], [24, -10, 4.2, 34, 0.34], [30, -24, 5, 36, 0.3], [-27, 9, 4, 30, 0.26], [27, 8, 4, 30, 0.26], [27, -40, 4, 34, 0.26], [30, -55, 5, 34, 0.28], [28, -70, 4, 32, 0.24], [-28, -34, 4, 32, 0.24]]) a.push({ x, y: -2, z, w, l, a: k * 0.55 * r.range(0.8, 1.1) }); return a;
}

function zones() {
  const at = (x, z) => v(x, floorY(x, z), z), C = L.court, P = L.pit, M = L.summit, ring = (R, degs) => degs.map((d) => { const [x, z] = polar(P.z, R, d); return at(x, z); }), sm = (R, degs) => degs.map((d) => { const [x, z] = polar(M.z, R, d); return v(x, M.y, z); });
  return {
    crater: { center: v(0, -2, 0), radius: 24, enter: new THREE.Box3(v(-26, -5, -20), v(26, 8, 27)), spawns: [at(0, -17), at(-7, -17.5), at(7, -17.5), at(-17, -4), at(17, -4), at(-9, -11), at(9, -11), at(-19.5, 4.5), at(19.5, 4.5)], perches: [], air: [v(-14, 9, -14), v(14, 10, -12), v(0, 12, -20)], checkpoint: { pos: at(0, 10), yaw: 0 } },
    causeway: { center: v(0, 0, -60), radius: 33, enter: new THREE.Box3(v(-6, -2, -91), v(6, 8, -30)), spawns: [at(0, -46), at(-3, -52), at(3, -52), at(0, -62), at(-3, -68), at(3, -68), at(0, -78), at(-3, -84), at(3, -84)], perches: PERCHES.map(([x, z]) => v(x, PERCH.y, z)), air: [v(-15, 9, -66), v(15, 10, -58), v(-16, 11, -44), v(16, 9, -78)], checkpoint: { pos: at(0, -29), yaw: 0 } },
    courtyard: { center: v(0, 0, (C.z0 + C.z1) / 2), radius: 25, enter: new THREE.Box3(v(-25, -1, C.z1 + 1), v(25, 9, C.z0 - 5)), spawns: [at(0, -138), at(-4, -140.5), at(4, -140.5), at(-14.5, -122), at(14.5, -122), at(-8, -124), at(8, -124), at(-13, -139.5), at(13, -139.5), at(0, -130)], perches: [v(-21, C.terraceY, -110), v(21, C.terraceY, -110), v(-21, C.terraceY, -130), v(21, C.terraceY, -130)], air: [v(-15, 11, -132), v(15, 12, -132), v(0, 13, -138), v(-18, 10, -108), v(18, 10, -108)], checkpoint: { pos: at(0, -97), yaw: 0 } },
    pit: { center: v(0, P.y, P.z), radius: P.r, enter: new THREE.Box3(v(-26, -5, P.z - 26), v(26, 8, -156.5)), spawns: [...ring(22.5, [150, 180, 210, 90, 270, 120, 240, 45, 315]), at(0, P.z), at(-6, P.z), at(6, P.z)], perches: ring(21.5, [62, 298, 118, 242]), air: [v(-14, 9, P.z - 12), v(14, 10, P.z - 12), v(0, 12, P.z), v(-16, 8, P.z + 10), v(16, 8, P.z + 10)], checkpoint: { pos: at(0, -155), yaw: 0 } },
    summit: { center: v(0, M.y, M.z), radius: M.r, enter: new THREE.Box3(v(-30, M.y - 1, M.z - 32), v(30, M.y + 12, -247.5)), spawns: [...sm(12, [180]), ...sm(25, [120, 240, 70, 290, 180, 205, 155]), v(0, M.y, M.z)], perches: sm(26, [60, 300]), air: [v(-22, M.y + 12, M.z - 14), v(22, M.y + 13, M.z - 14), v(0, M.y + 16, M.z - 24)], checkpoint: { pos: v(0, M.y, -244.5), yaw: 0 } },
  };
}

/** Mood that belongs to a z position. Changes happen in the gateways. */
export const moodAt = (z) => (z > -26 ? 'crater' : z > -92 ? 'jungle' : z > -147 ? 'temple' : z > -209 ? 'pit' : 'summit');

export async function buildWorld(E, onProgress = () => {}) {
  const T = performance.now(), root = new THREE.Group(); root.name = 'world'; E.scene.add(root); const timing = {}; let last = T; const mark = async (k, p) => { const n = performance.now(); timing[k] = Math.round(n - last); onProgress(p); await rest(); last = performance.now(); };
  await buildWorldTextures(E.renderer); const lights = addLights(E.scene), kit = new Kit(root), mats = materials(); kit.mats = mats; await mark('textures', 0.06);
  const collision = buildCollision(); const sky = buildSky(E, root); await mark('sky', 0.12);
  buildCrater(kit); await mark('crater', 0.22); buildCauseway(kit); await mark('causeway', 0.34);
  buildCourtyard(kit); await mark('courtyard', 0.52); buildPit(kit); await mark('pit', 0.62); buildAscent(kit); buildSummit(kit); await mark('summit', 0.72); buildFlora(kit); await mark('flora', 0.86); buildOuter(kit); kit.fallSpots = [[0.006, 0.635, 0.08, 0.075], [-0.238, 0.64, 0.15, 0.028], [0.206, 0.64, 0.16, 0.026]]; buildValley(kit, root, mats); buildLava(root);
  const gates = buildGates(kit, root, mats), cages = buildCages(root, mats); buildBanners(root, mats.banner); await mark('outer', 0.9);
  kit.finish({ craterfloor: { cast: false }, courtfloor: { cast: false }, outer: { cast: false }, valley: { cast: false }, lowland: { cast: false }, ziggurat: { cast: true } }); const atmo = buildAtmosphere(kit, root, mistList(), shaftList()); await mark('merge', 0.96);
  const pool = new LightPool(kit, root), mood = new Mood(E, lights, atmo), z = zones(), pos = z.crater.checkpoint.pos.clone(); let pinned = false;
  const lava = [{ box: new THREE.Box3(v(6, -4, L.canal.z1), v(L.canal.x, L.canal.lava + 0.12, L.canal.z0)) }, { box: new THREE.Box3(v(-L.canal.x, -4, L.canal.z1), v(-6, L.canal.lava + 0.12, L.canal.z0)) }, { center: v(0, L.pit.lava, L.pit.z), r0: 12.8, r1: 17.4, y: L.pit.lava + 0.12 }];
  const pk = (type, x, zz) => ({ type, pos: v(x, floorY(x, zz), zz) });
  const world = {
    root, collision, bounds: { minX: -L.summit.r - 2, maxX: L.summit.r + 2, minZ: L.summit.z - L.summit.r - 2, maxZ: 29 }, start: { pos: pos.clone(), yaw: 0 }, zones: z, gates, lava, floorY,
    pickups: [pk('shells', -4, -6.5), pk('health', 16, 0.5), pk('armor', -16, 0.5), pk('shells', 3.4, -38), pk('health', -3.4, -56), pk('shells', -3, -73), pk('armor', 3, -87), pk('ribcage', 0, -99.5), pk('spikes', -21, -107), pk('spikes', 21, -133), pk('health', -21, -133), pk('armor', 21, -107), pk('shells', -14.8, -141), pk('shells', 14.8, -97), pk('extinction', 0, L.pit.z), pk('health', -23, L.pit.z), pk('armor', 23, L.pit.z), pk('spikes', 8, L.pit.z - 21.5), pk('shells', -8, L.pit.z - 21.5), pk('shells', 5, -208.4), pk('health', -5, -225), pk('armor', 5, -225), pk('spikes', 0, -225), pk('health', -26, L.summit.z), pk('health', 26, L.summit.z), pk('shells', -20, L.summit.z - 18), pk('spikes', 20, L.summit.z - 18), pk('armor', 0, L.summit.z - 28)],
    lavaMeteorTarget: v(52, -7, -372), lights, kit, timing,
    // The palette always follows the player's position; a jump (checkpoint, respawn) switches at once. setMoodNow(name, true) pins one palette.
    update(dt, time, p) { if (p) { const m = moodAt(p.z), far = Math.abs(p.z - pos.z) > 15; if (!pinned && m !== mood.name) mood.set(m, far); pos.copy(p); } W.uPx.value = E.renderer.domElement.height * 0.5; lights.follow(pos); mood.update(dt); pool.update(dt, time, pos); sky.update(dt, time); for (const k in gates) gates[k].update(dt, time); if (pos.z < -90) cages.update(time); cages.mesh.visible = pos.z < -90 && pos.z > -240; kit.cull(pos); },
    setMood(name) { mood.set(name); }, setMoodNow(name, pin = false) { pinned = pin; mood.set(name, true); },
  };
  world.buildMs = Math.round(performance.now() - T); onProgress(1); return world;
}
