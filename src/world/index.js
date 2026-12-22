// IMPACTOR level. buildWorld(E, onProgress) -> world. See docs/CONTRACT.md. Numbers live in layout.js.
import * as THREE from 'three';
import { addLights } from '../core/engine.js';
import { G } from '../render/materials.js';
import { painted } from '../render/materials.js';
import { rng, TAU, clamp, fbm3 } from '../core/util.js';
import { L, corrupt, craterY, floorY, PERCHES, PERCH, polar, HEART, frontRadius, BASTIONS } from './layout.js';
import { buildCollision } from './collision.js';
import { Kit, M4 } from './kit.js';
import { W, FR, buildWorldTextures, turnMat, PIC, worldMat, lavaMat, silhouetteMat, waterMat, fallMat, bannerMat, matteMat } from './shaders.js';
import { buildSky } from './sky.js';
import { buildCrater, buildCauseway, buildFlora, buildValley, jungleY } from './jungle.js';
import { buildPit, buildAscent, buildSummit, buildGates, buildCages, buildBanners } from './temple.js';
import { buildAtmosphere, LightPool, Mood } from './atmosphere.js';
import * as F from './forms.js';
import { sheet } from './masonry.js';
import { buildColossus } from './colossus.js';
import { buildArena } from './arena.js';
import { Breakables } from './breakables.js';
import { buildFront } from './front.js';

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
    // Arena: wet black stone, no rim light on the edges.
    astone: worldMat({ tex: 'stone', scale: 0.22, rough: 0.62, bump: 1.3, contrast: 1.05, rim: 0.1, top: { color: 0x1f3a1c, tex: 'moss', amount: 0.55 } }, { wet: 0.4 }),
    afloor: worldMat({ tex: 'stone', scale: 0.2, rough: 0.5, bump: 1.1, contrast: 1.0, rim: 0, top: { color: 0x1c3218, tex: 'moss', amount: 0.26 } }, { wet: 1 }),
    areliefG: worldMat({ tex: 'stone', scale: 0.3, rough: 0.6, bump: 0.7, contrast: 0.8, rim: 0.06 }, { relief: 1.6, grooveGlow: 0.27, wet: 0.5 }),
    idol: worldMat({ tex: 'stone', scale: 0.11, rough: 0.66, bump: 1.5, contrast: 1.1, rim: 0.12, top: { color: 0x1f3a1c, tex: 'moss', amount: 0.5 } }, { wet: 0.3 }),
    root: worldMat({ tex: 'bark', scale: 0.16, rough: 0.8, bump: 1.5, rim: 0.12, top: { color: 0x243f1c, tex: 'moss', amount: 0.6 } }),
    worldtree: worldMat({ tex: 'bark', scale: 0.1, rough: 0.85, bump: 1.6, rim: 0.12, top: { color: 0x243f1c, tex: 'moss', amount: 0.55 } }, { split: true }),
    leafA: worldMat({ tex: 'moss', scale: 0.3, rough: 0.7, rim: 0.02, bump: 0.35, contrast: 0.3, color: 0x7dab8c, opts: leaf(PIC.leaves) }, { sway: 1, through: 1.1 }),
    leafC: worldMat({ tex: 'moss', scale: 0.12, rough: 0.8, rim: 0.02, bump: 0.35, contrast: 0.45, color: 0x6f9c80, opts: leaf(PIC.leaves) }, { sway: 0.8, through: 0.9 }),
    crown: worldMat({ tex: 'bark', scale: 0.3, rough: 0.8, rim: 0.1, bump: 0.4, contrast: 0.3, color: 0x4a4040, opts: { ...leaf(PIC.dead, 0.35), emissive: 0xff2208, emissiveMap: PIC.dead, emissiveIntensity: 0.25 } }, { sway: 0.4, after: true }),
    prop: worldMat({ tex: 'stone', scale: 0.22, rough: 0.86, bump: 1.3, rim: 0.12, top: { color: 0x1f3a1c, tex: 'moss', amount: 0.5 } }, { wet: 0.4 }),
    turn: turnMat(), turnFall: turnMat({ fall: true }),
    iron: painted({ tex: 'metal', color: 0x2a2020, rough: 0.55, metal: 0.55, space: 'object', scale: 0.8, rim: 1.1 }),
    gate: painted({ tex: 'bone', space: 'object', scale: 0.3, rough: 0.6, rim: 0.3, color: 0x9a968a }),
  };
}
function lavaGrid(fn, nu, nv) { const p = [], u = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); p.push(q[0], q[1], q[2]); u.push(q[3], 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); return g; }
function buildLava(root) {
  const K = L.canal, P = L.pit, S = L.stair, add = (g, m, name) => { const o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const canal = lavaMat({ flow: [0, 0.55], crust: 0.56 }); for (const s of [-1, 1]) add(lavaGrid((a, b) => { const x = 5.9 + a * 17.5, z = K.z0 + 0.4 - b * 65; return [x * s, K.lava, z, Math.min(x - 6, K.x - x + 0.3, b * 65, 65 - b * 65)]; }, 12, 40), canal, 'lava-canal');
  add(lavaGrid((a, b) => { const r = 11.8 + b * 6.6, t = a * TAU; return [Math.sin(t) * r, P.lava, P.z + Math.cos(t) * r, Math.min(r - 12.7, 17.5 - r) * 2.4 + 0.3]; }, 96, 5), lavaMat({ flow: [0.12, 0.2], crust: 0.62, scale: 1.25, gain: 0.75 }), 'lava-pit');
  const chute = lavaMat({ flow: [0, 3.4], crust: 0.3, scale: 1.6 }); for (const s of [-1, 1]) add(lavaGrid((a, b) => { const z = -245.6 - b * 33.6; return [s * (10.3 + a * 2.6), floorY(0, clamp(z, S.top, S.foot)) + 0.75, z, Math.min(a, 1 - a) * 2.6]; }, 4, 30), chute, 'lava-chute');
  add(lavaGrid((a, b) => { const z = -192 - b * 520, e = z > -440 ? 70 : 340; return [-340 + a * (340 + e), -7.5, z, 30]; }, 34, 26), lavaMat({ flow: [0.3, 0.4], crust: 0.72, scale: 0.36, gain: 0.8 }), 'lava-sea');
}
function buildOuter(kit) {
  const r = rng(202), jg = (x, z, y, c) => c.set(0x4a5a26).multiplyScalar(0.8 + 0.5 * fbm3(x * 0.1, 0, z * 0.1, 2));
  sheet(kit, 'outer', 'ground', -135, 32, 80, -98, 7, (x, z) => jungleY(x, z), jg, (x, z) => { const c = corrupt(x, z); return c > 0.45 ? (c - 0.4) * 0.9 : -0.9; }, (x, z) => (x > -27 && z < -20) || (z >= -20 && Math.hypot(x, z) < 31));
  sheet(kit, 'arenaland', 'ground', -135, 40, -91, -196, 5, (x, z) => (x < -44 ? 1.5 + fbm3(x * 0.05, 2, z * 0.05, 3) * 4 + clamp((-x - 60) / 60) * 9 : -0.6), (x, z, y, c) => c.set(0x1c2814).multiplyScalar(0.7 + 0.5 * fbm3(x * 0.1, 0, z * 0.1, 2)), () => -0.9, (x, z) => (Math.abs(x) < 38 && z < -98 && z > -172) || (Math.abs(x) < 12 && z < -170) || Math.hypot(x, z - L.pit.z) < 31);
  // Black spires in the burning sea and lesser temples in the haze.
  const spire = [F.colored(F.clawTower(21, { w: 0.24, sides: 7 }), (x, y, z, c) => c.set(0x1c1416)), F.colored(F.clawTower(22, { w: 0.34, bend: 0.15, sides: 7 }), (x, y, z, c) => c.set(0x1a1215))], sp = [[], []];
  for (let i = 0; i < 70; i++) { const a = r.range(-2.2, 2.2), R = r.range(66, 230), x = Math.sin(a) * R, z = L.summit.z - Math.cos(a) * R; if (x > 62 || (Math.abs(x) < 60 && z > -360)) continue; if (Math.abs(Math.atan2(x, L.summit.z - z) - 0.1) < 0.3 && R < 160) continue; sp[i % 2].push({ m: M4([x, -9, z], [0, r() * TAU, 0], [r.range(9, 22), r.range(9, 30), r.range(9, 22)]) }); }
  sp.forEach((s, i) => kit.instances('rock', `spires${i}`, spire[i], s, { cast: false }));
  const zg = new THREE.BufferGeometry(), box = []; { const S = kit.soup('__z', 'z'); for (let i = 0; i < 6; i++) S.block(1 - i * 0.15, 0.17, 1 - i * 0.15, 0.01, M4([0, i * 0.15, 0])); S.block(0.2, 0.12, 0.2, 0.01, M4([0, 0.9, 0])); const q = S.geometry(); for (const k in q.attributes) zg.setAttribute(k, q.attributes[k]); kit.soups.delete('__z@z'); kit.buckets.delete('__z@z'); }
  for (const [x, z, w, h] of [[-128, -276, 70, 52], [-190, -410, 90, 74], [-88, -508, 80, 52], [-230, -238, 80, 60], [30, -598, 90, 60]]) box.push({ m: M4([x, -8, z], [0, r.range(-0.25, 0.25), 0], [w, h, w]) }); kit.instances(silhouetteMat({ dark: 0.7, base: -8, height: 34 }), 'temples', zg, box, { cast: false });
}
function mistList() {
  const r = rng(31), m = []; for (let i = 0; i < 12; i++) { const a = r() * TAU, R = r.range(12, 24), x = Math.sin(a) * R, z = -Math.cos(a) * R; m.push({ x, y: craterY(x, z), z, w: r.range(9, 15), h: r.range(1.6, 3), a: 0.34 }); }
  for (let i = 0; i < 16; i++) m.push({ x: r.range(-20, 20), y: L.canal.lava + 0.1, z: r.range(-32, -90), w: r.range(10, 18), h: r.range(2.5, 5), a: 0.26 });
  for (const [x, z, w, h, a] of [[-34, -170, 26, 9, 0.3], [30, -174, 24, 8, 0.32], [48, -160, 30, 7, 0.4], [56, -146, 34, 8, 0.4], [-17, -178, 16, 7, 0.26], [17, -178, 16, 6, 0.26]]) m.push({ x, y: -0.5, z, w, h, a }); for (let i = 0; i < 12; i++) { const [x, z] = polar(L.pit.z, r.range(12, 24), r() * 360); m.push({ x, y: -3.4, z, w: r.range(8, 14), h: r.range(1.2, 2.6), a: 0.1 }); }
  for (let i = 0; i < 12; i++) { const [x, z] = polar(L.summit.z, r.range(28, 46), r() * 360); m.push({ x, y: L.summit.y - 1.5, z, w: r.range(14, 24), h: r.range(3, 6), a: 0.3 }); }
  for (let i = 0; i < 7; i++) m.push({ x: r.range(-2.5, 2.5), y: -2.4, z: r.range(-2.5, 2.5), w: 3.2, h: 3.6, a: 0.42, rise: 15 }); return m;
}

function shaftList() {
  const r = rng(71), a = []; for (const [x, z, w, l, k] of [[-9, -130, 10, 74, 0.2], [-6, -133, 5, 70, 0.2], [8, -142, 12, 76, 0.17], [11, -139, 5, 70, 0.17], [-22, -146, 9, 72, 0.2], [-24, -143, 4, 66, 0.18], [22, -126, 9, 70, 0.16], [-28, -120, 9, 68, 0.15], [29, -150, 12, 76, 0.17], [2, -158, 8, 74, 0.16]]) a.push({ x, y: -3, z, w, l, a: k, near: 9 }); for (const [x, z, w, l, k] of [[-13, -19, 3.4, 30, 0.34], [-20, -12, 4.5, 34, 0.4], [-9, -26, 2.6, 28, 0.3], [-24, -2, 5, 32, 0.3], [17, -20, 3.2, 30, 0.3], [24, -10, 4.2, 34, 0.34], [30, -24, 5, 36, 0.3], [-27, 9, 4, 30, 0.26], [27, 8, 4, 30, 0.26], [27, -40, 4, 34, 0.26], [30, -55, 5, 34, 0.28], [28, -70, 4, 32, 0.24], [-28, -34, 4, 32, 0.24]]) a.push({ x, y: -2, z, w, l, a: k * 0.55 * r.range(0.8, 1.1) }); return a;
}

/** Arena spawn and flight points, relative to its centre: the ring first, then the bowl. The first two sit where the giants fit. */
const ARENA = { spawns: [[0, -29], [-28.5, 26], [27.6, 28.6], [-20, -20.5], [20.5, -14.5], [-29, 14], [29.4, 6], [-21.4, 4.6], [21.6, -3.4], [-9, -27], [9, -27], [-18.6, 24], [19, 26.4], [0, 23.6], [-29, -16], [3, -9], [-4, 9.4]], air: [[-24, 15, -24], [24, 14, -20], [0, 17, -18], [-28, 13, 14], [28, 12, 16], [0, 14, 22]] };
function zones() {
  const at = (x, z) => v(x, floorY(x, z), z), C = L.court, P = L.pit, M = L.summit, ring = (R, degs) => degs.map((d) => { const [x, z] = polar(P.z, R, d); return at(x, z); }), sm = (R, degs) => degs.map((d) => { const [x, z] = polar(M.z, R, d); return v(x, M.y, z); });
  return {
    crater: { center: v(0, -2, 0), radius: 24, enter: new THREE.Box3(v(-26, -5, -20), v(26, 8, 27)), spawns: [at(0, -17), at(-7, -17.5), at(7, -17.5), at(-17, -4), at(17, -4), at(-9, -11), at(9, -11), at(-19.5, 4.5), at(19.5, 4.5)], perches: [], air: [v(-14, 9, -14), v(14, 10, -12), v(0, 12, -20)], checkpoint: { pos: at(0, 10), yaw: 0 } },
    causeway: { center: v(0, 0, -60), radius: 33, enter: new THREE.Box3(v(-6, -2, -91), v(6, 8, -30)), spawns: [at(0, -46), at(-3, -52), at(3, -52), at(0, -62), at(-3, -68), at(3, -68), at(0, -78), at(-3, -84), at(3, -84)], perches: PERCHES.map(([x, z]) => v(x, PERCH.y, z)), air: [v(-15, 9, -66), v(15, 10, -58), v(-16, 11, -44), v(16, 9, -78)], checkpoint: { pos: at(0, -29), yaw: 0 } },
    courtyard: { center: v(0, 0, C.c), radius: 40, enter: new THREE.Box3(v(-40, -4, C.z1 + 2), v(40, 12, C.z0 - 7)), spawns: ARENA.spawns.map(([x, z]) => at(x, C.c + z)), perches: [[-37.2, -14], [-37.2, 15.5], [37.2, 3], [37.2, 17.5]].map(([x, z]) => at(x, C.c + z)).concat(BASTIONS.map((q) => v(q.x, q.y, C.c + q.z))), air: ARENA.air.map(([x, y, z]) => v(x, y, C.c + z)), checkpoint: { pos: at(0, -98), yaw: 0 } },
    pit: { center: v(0, P.y, P.z), radius: P.r, enter: new THREE.Box3(v(-26, -5, P.z - 26), v(26, 8, -194.5)), spawns: [...ring(22.5, [150, 180, 210, 90, 270, 120, 240, 45, 315]), at(0, P.z), at(-6, P.z), at(6, P.z)], perches: ring(21.5, [62, 298, 118, 242]), air: [v(-14, 9, P.z - 12), v(14, 10, P.z - 12), v(0, 12, P.z), v(-16, 8, P.z + 10), v(16, 8, P.z + 10)], checkpoint: { pos: at(0, -193), yaw: 0 } },
    summit: { center: v(0, M.y, M.z), radius: M.r, enter: new THREE.Box3(v(-30, M.y - 1, M.z - 32), v(30, M.y + 12, -285.5)), spawns: [...sm(12, [180]), ...sm(25, [120, 240, 70, 290, 180, 205, 155]), v(0, M.y, M.z)], perches: sm(26, [60, 300]), air: [v(-22, M.y + 12, M.z - 14), v(22, M.y + 13, M.z - 14), v(0, M.y + 16, M.z - 24)], checkpoint: { pos: v(0, M.y, -282.5), yaw: 0 } },
  };
}

/** Mood that belongs to a z position. Changes happen in the gateways. */
export const moodAt = (z) => (z > -26 ? 'crater' : z > -92 ? 'jungle' : z > -183 ? 'temple' : z > -247 ? 'pit' : 'summit');

export async function buildWorld(E, onProgress = () => {}) {
  const T = performance.now(), root = new THREE.Group(); root.name = 'world'; E.scene.add(root); const timing = {}; let last = T; const mark = async (k, p) => { const n = performance.now(); timing[k] = Math.round(n - last); onProgress(p); await rest(); last = performance.now(); };
  await buildWorldTextures(E.renderer); const lights = addLights(E.scene), kit = new Kit(root), mats = materials(); kit.mats = mats; mats.astone.color.setScalar(1.7); mats.prop.color.setScalar(1.7); mats.areliefG.color.setScalar(1.5); mats.idol.color.setScalar(1.25); mats.afloor.color.setScalar(0.7); await mark('textures', 0.06);
  const collision = buildCollision(); const sky = buildSky(E, root); await mark('sky', 0.12);
  buildCrater(kit); await mark('crater', 0.22); buildCauseway(kit); await mark('causeway', 0.34);
  const colossus = buildColossus(kit); await mark('colossus', 0.46); const arena = buildArena(kit, colossus), breakables = new Breakables(kit, root, collision.userData.props).bind(collision); await mark('courtyard', 0.52); buildPit(kit); await mark('pit', 0.62); buildAscent(kit); buildSummit(kit); await mark('summit', 0.72); buildFlora(kit); await mark('flora', 0.86); buildOuter(kit); kit.fallSpots = [[0.006, 0.635, 0.08, 0.075], [-0.238, 0.64, 0.15, 0.028], [0.206, 0.64, 0.16, 0.026]]; buildValley(kit, root, mats); buildLava(root); for (const [g, m, n] of [[arena.still, mats.turn, 'liquid'], [arena.fall, mats.turnFall, 'liquid-fall']]) { const o = new THREE.Mesh(g, m); o.name = n; o.matrixAutoUpdate = false; o.renderOrder = m.transparent ? 52 : 0; root.add(o); }
  const gates = buildGates(kit, root, mats), cages = buildCages(root, mats); buildBanners(root, mats.banner); await mark('outer', 0.9);
  kit.finish({ craterfloor: { cast: false }, arenafloor: { cast: false, far: 34 }, arenaground: { cast: false, far: 34 }, spouts: { far: 40 }, palms: { far: 40 }, arenaland: { cast: false }, outer: { cast: false }, valley: { cast: false }, lowland: { cast: false }, ziggurat: { cast: true } }); const atmo = buildAtmosphere(kit, root, mistList(), shaftList()); await mark('merge', 0.96);
  const front = buildFront(root), plug = new THREE.Mesh(new THREE.PlaneGeometry(16, 11), new THREE.MeshBasicMaterial({ color: 0x010201, fog: false })); plug.position.set(0, 4.5, -178.6); plug.name = 'plug'; const plugS = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), plug.material); plugS.position.set(0, 3, -92.1); plugS.rotation.y = Math.PI; plugS.name = 'plugS'; root.add(plug, plugS); const pool = new LightPool(kit, root), mood = new Mood(E, lights, atmo), z = zones(), pos = z.crater.checkpoint.pos.clone(); let pinned = false;
  const lava = [{ box: new THREE.Box3(v(6, -4, L.canal.z1), v(L.canal.x, L.canal.lava + 0.12, L.canal.z0)) }, { box: new THREE.Box3(v(-L.canal.x, -4, L.canal.z1), v(-6, L.canal.lava + 0.12, L.canal.z0)) }, { center: v(0, L.pit.lava, L.pit.z), r0: 12.8, r1: 17.4, y: L.pit.lava + 0.12 }];
  const C = L.court; const pk = (type, x, zz) => ({ type, pos: v(x, floorY(x, zz), zz) });
  let k = 0; // corruption
  const world = {
    root, collision, bounds: { minX: -44, maxX: 44, minZ: L.summit.z - L.summit.r - 2, maxZ: 29 }, start: { pos: pos.clone(), yaw: 0 }, zones: z, gates, lava, floorY,
    pickups: [pk('shells', -4, -6.5), pk('health', 16, 0.5), pk('armor', -16, 0.5), pk('shells', 3.4, -38), pk('health', -3.4, -56), pk('shells', -3, -73), pk('armor', 3, -87), pk('ribcage', 0, C.c + 20.5), pk('spikes', -37, -127), pk('spikes', 37, -118), pk('health', -37, -149), pk('health', 27, -99.5), pk('armor', 37, -133), pk('armor', -26.5, -99.5), pk('shells', -14, -161), pk('shells', 17, -98), pk('shells', 0, C.c), pk('shells', 14, -160), pk('spikes', -29, -166), pk('extinction', 0, L.pit.z), pk('health', -23, L.pit.z), pk('armor', 23, L.pit.z), pk('spikes', 8, L.pit.z - 21.5), pk('shells', -8, L.pit.z - 21.5), pk('shells', 5, -246.4), pk('health', -5, -263), pk('armor', 5, -263), pk('spikes', 0, -263), pk('health', -26, L.summit.z), pk('health', 26, L.summit.z), pk('shells', -20, L.summit.z - 18), pk('spikes', 20, L.summit.z - 18), pk('armor', 0, L.summit.z - 28)],
    lavaMeteorTarget: v(52, -7, -410), lights, kit, timing, breakables: breakables.items, front: FR.uFr.value,
    /** Jungle to Hell. k 0..1 drives the front that leaves the colossus; k = 0 puts everything back at once, broken props too. */
    corrupt(zone, q) { if (zone !== 'courtyard') return; const was = k; k = clamp(q); FR.uFr.value.w = frontRadius(k); mood.blend(k); sky.blend(k); if (k === 0 && was > 0) breakables.restoreAll(); if (Math.abs(k - was) > 0.2) mood.snap(); },
    get corruption() { return k; }, restoreBreakables() { breakables.restoreAll(); },
    // The palette always follows the player's position; a jump (checkpoint, respawn) switches at once. setMoodNow(name, true) pins one palette.
    update(dt, time, p) { if (p) { const m = moodAt(p.z), far = Math.abs(p.z - pos.z) > 15; if (!pinned && m !== mood.name) mood.set(m, far); pos.copy(p); if (k < 1 && p.z < -190) world.corrupt('courtyard', 1); } W.uPx.value = E.renderer.domElement.height * 0.5; lights.follow(pos); mood.update(dt); mood.aim(lights.key, pos); pool.update(dt, time, pos); sky.update(dt, time); for (const k in gates) gates[k].update(dt, time); breakables.update(dt); front.update(pos); cages.mesh.visible = pos.z < -150 && pos.z > -278; if (cages.mesh.visible) cages.update(time); cull(); },
    setMood(name) { mood.set(name); }, setMoodNow(name, pin = false) { pinned = pin; mood.set(name, true); },
  };
  // Only the neighbouring parts of the level are drawn. The gates of the arena hide what lies behind them.
  const north = /@(pit|ascent|summit|zig|stairs|spires|temples|crown|claws$|.*-pit$)|^cages|^lava-(pit|chute|sea)|^gate-(pit|summit)/, south = /@(crater|causeway|cliff|.*-(c|cg|cz|cp|jr|jl|fb|jlp|jrp)$)|^lava-canal|^gate-crater/, far = [[], []]; root.traverse((o) => { if (north.test(o.name)) far[0].push(o); else if (south.test(o.name)) far[1].push(o); });
  const cull = () => { kit.cull(pos); const N = pos.z < -176 || (pos.z < -92 && gates.courtyardOut.k < 0.98), S = pos.z > -94 || (pos.z > -150 && gates.courtyardIn.k < 0.98); plug.visible = !N; plugS.visible = !S; W.uShow.value.set(N ? 1 : 0, S ? 1 : 0); if (!N) for (const o of far[0]) o.visible = false; else for (const o of far[0]) if (!o.userData.far) o.visible = true; if (!S) for (const o of far[1]) o.visible = false; else for (const o of far[1]) if (!o.userData.far) o.visible = true; };
  world.buildMs = Math.round(performance.now() - T); onProgress(1); return world;
}
