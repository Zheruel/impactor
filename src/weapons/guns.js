// The three guns. Gun space: origin at the grip, muzzle toward -Z, +Y up. Each returns { root, muzzle: Object3D, grip, update(dt, st), ...moving parts }.
import * as THREE from 'three';
import { horn, spike, shard, plate, place, merge } from '../sculpt/parts.js';
import { rng, fbm3, noise3, clamp, damp, TAU } from '../core/util.js';
import { clonePainted, glowMat } from '../render/materials.js';
import { mats, lavaMat, paintGeo, mixHex, P, C, sdf, lathe, mesh, group, forge } from './mats.js';

const cache = {}; const once = (k, fn) => cache[k] || (cache[k] = fn());
const boneInfo = (f = 16, dirt = 0.5) => (i, c) => { const n = fbm3(i.x * f, i.y * f, i.z * f, 3); mixHex(c, C.boneDark, C.bone, 0.75 + n * 1.0); if (i.ao < 0.75) c.lerp(new THREE.Color(C.boneBurnt), (0.75 - i.ao) * 1.7 * dirt * 1.6); return c; };
const gold = (x, y, z, nx, ny, nz, c) => c.set(C.gold);
/** Side view plate: outline in [z, y], extruded across X at centre cx. */
const side = (outline, cx, depth, bevel = 0.006) => place(plate(outline.map(([z, y]) => [-z, y]), { depth, bevel }), [cx, 0, 0], [0, Math.PI / 2, 0]);
const rivet = (x, y, z, r = 0.009) => place(lathe([[0.001, r * 0.9], [r * 0.7, r * 0.75], [r, r * 0.2], [r, -r * 0.6]], 6), [x, y, z], [0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]);
/** Long bone used as a stock or handle: a to b with knuckled ends. */
const longBone = (s, a, b, r) => { const v = (t, x = 0, y = 0) => [a[0] + (b[0] - a[0]) * t + x, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t]; s.limb('root', v(0), v(0.5), r * 1.15, r * 0.82, { k: 0.03 }).limb('root', v(0.5), v(1), r * 0.82, r * 1.1, { k: 0.03 }).ball('root', v(0.98, r * 0.75, 0), r * 1.2, { k: 0.02 }).ball('root', v(0.98, -r * 0.75, -r * 0.2), r * 1.32, { k: 0.02 }); };

export { createJawbreaker, shellGeo } from './jawbreaker.js';

// ---------------------------------------------------------------- Ribcage
const RY = 0.085;
const ribGeo = () => once('rib', () => {
  const ribs = [], N = 7; const prof = (t) => { const k = [[0, 0.05, -0.13], [0.1, 0.118, -0.16], [0.33, 0.158, -0.28], [0.6, 0.148, -0.42], [0.82, 0.1, -0.56], [1, 0.064, -0.655]]; let i = 1; while (t > k[i][0]) i++; const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return [k[i - 1][1] + (k[i][1] - k[i - 1][1]) * u, k[i - 1][2] + (k[i][2] - k[i - 1][2]) * u]; };
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU, pts = []; for (let j = 0; j <= 7; j++) { const t = j / 7, [r, z] = prof(t), q = a + t * 0.75; pts.push([Math.cos(q) * r, Math.sin(q) * r, z]); } ribs.push(horn(pts, [0.02, 0.019, 0.021, 0.0205, 0.018, 0.015, 0.012, 0.006], { sides: 7, segs: 16, flat: 0.62 })); }
  const iron = [lathe([[0.03, -0.12], [0.075, -0.12], [0.075, -0.15], [0.055, -0.165], [0.03, -0.165]], 14), lathe([[0.03, -0.625], [0.07, -0.622], [0.084, -0.64], [0.084, -0.672], [0.068, -0.684], [0.03, -0.684]], 14)];
  for (const z of [-0.3, -0.47]) { const [r] = [z === -0.3 ? 0.142 : 0.122]; iron.push(lathe([[r, z + 0.012], [r + 0.012, z + 0.008], [r + 0.012, z - 0.008], [r, z - 0.012], [r - 0.006, z], [r, z + 0.012]], 21)); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + (z === -0.3 ? 0 : 1); iron.push(horn([[Math.cos(a) * 0.04, Math.sin(a) * 0.04, z], [Math.cos(a) * r, Math.sin(a) * r, z]], [0.008, 0.01], { sides: 5, segs: 2 })); } }
  const spikes = [], bar = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a) * 0.05, y = Math.sin(a) * 0.05; bar.push(place(lathe([[0.015, -0.15], [0.0195, -0.16], [0.0185, -0.26], [0.022, -0.265], [0.022, -0.285], [0.018, -0.29], [0.0175, -0.46], [0.0215, -0.465], [0.0215, -0.485], [0.0175, -0.49], [0.017, -0.7], [0.0225, -0.705], [0.0235, -0.735], [0.0125, -0.738], [0.011, -0.69]], 14), [x, y, 0])); spikes.push(place(spike([0, 0, -0.68], [0, 0, -0.768], 0.0095), [x, y, 0])); }
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.4; spikes.push(horn([[Math.cos(a) * 0.08, Math.sin(a) * 0.08, -0.655], [Math.cos(a) * 0.102, Math.sin(a) * 0.102, -0.7], [Math.cos(a) * 0.09, Math.sin(a) * 0.09, -0.785]], [0.013, 0.01, 0.001], { sides: 6, segs: 5 })); }
  const spine = [], vs = 8, dir = 0.95; for (let i = 0; i < vs; i++) { const f = i / (vs - 1), z = 0.06 - f * 0.55, rad = 0.186 + 0.02 * Math.sin(f * 2.6) - f * f * 0.02, sc = 1.1 - f * 0.4, R = (r, da = 0) => [Math.sin(dir + da) * r, RY + Math.cos(dir + da) * r];
    const [cx, cy] = R(rad), [tx, ty] = R(rad + 0.09 * sc), [mx, my] = R(rad + 0.05 * sc); spine.push(place(lathe([[0.001, 0.028], [0.022, 0.028], [0.017, 0.012], [0.017, -0.012], [0.022, -0.028], [0.001, -0.028]].map(([a, b]) => [a * sc * 1.15, b * sc]), 9), [cx, cy, z]), horn([[cx, cy, z], [mx, my, z + 0.012], [tx, ty, z + 0.045 * sc]], [0.017 * sc, 0.013 * sc, 0.002], { sides: 6, segs: 5, flat: 0.5 }));
    for (const s of [-1, 1]) { const [ax, ay] = R(rad - 0.012, s * 0.32); spine.push(horn([[cx, cy, z], [ax, ay, z + 0.01]], [0.012 * sc, 0.004], { sides: 5, segs: 2 })); } }
  const fr = [lathe([[0.03, 0.062], [0.034, 0.088], [0.05, 0.092], [0.056, 0.078], [0.074, 0.07], [0.09, 0.055], [0.09, 0.02], [0.082, 0.014], [0.082, -0.04], [0.098, -0.046], [0.098, -0.078], [0.084, -0.085], [0.084, -0.11], [0.03, -0.115]], 14), ...[0, 1, 2, 3, 4, 5].map((i) => { const a = i / 6 * TAU + 0.3, c = Math.cos(a), n = Math.sin(a); return horn([[c * 0.093, n * 0.093, 0.01], [c * 0.1, n * 0.1, 0.055], [c * 0.07, n * 0.07, 0.098], [c * 0.038, n * 0.038, 0.1]], [0.012, 0.013, 0.01, 0.003], { sides: 6, segs: 7, flat: 0.7 }); })].map((g) => place(g, [0, RY, 0]));
  { const [x, y] = [Math.sin(dir) * 0.178, RY + Math.cos(dir) * 0.178]; fr.push(horn([[x, y, 0.07], [x * 1.05, y + 0.005, -0.2], [x * 0.98, y, -0.47], [x * 0.68, RY + (y - RY) * 0.68, -0.56]], [0.016, 0.014, 0.012, 0.012], { sides: 6, segs: 10 }), place(lathe([[0.108, -0.54], [0.122, -0.545], [0.122, -0.57], [0.108, -0.575], [0.102, -0.557], [0.108, -0.54]], 18), [0, RY, 0])); }
  fr.push(horn([[0, -0.005, -0.045], [0, -0.05, -0.06], [0, -0.078, -0.03], [0, -0.07, 0.01]], [0.007, 0.0065, 0.0065, 0.006], { sides: 6, segs: 10, flat: 1.8 }));
  const brass = [], ax = [Math.sin(dir), Math.cos(dir)], up = (r, z, off = 0) => [ax[0] * r + ax[1] * off, RY + ax[1] * r - ax[0] * off, z];
  for (const [z, w] of [[0.045, 0.026], [-0.06, 0.022]]) for (const o of [-1, 1]) fr.push(horn([up(0.07, z, o * 0.05), up(0.13, z, o * 0.045), up(0.192, z, o * 0.012)], [w, w * 0.8, w * 0.72], { sides: 8, segs: 6, flat: 0.6 }));
  fr.push(place(lathe([[0.0005, 0.034], [0.02, 0.032], [0.031, 0.022], [0.031, -0.004], [0.024, -0.012]], 8), up(0.182, 0.066)));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, c = Math.cos(a), n = Math.sin(a); fr.push(place(place(plate([[-0.004, -0.028], [0.022, -0.02], [0.022, 0.018], [-0.004, 0.026]], { depth: 0.006, bevel: 0.0025 }), [0, 0, 0], [Math.PI / 2, 0, 0]), [c * 0.084, RY + n * 0.084, -0.012], [0, 0, a])); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; brass.push(place(lathe([[0.0005, 0.008], [0.006, 0.007], [0.0085, 0.002], [0.0085, -0.008]], 6), [Math.cos(a) * 0.063, RY + Math.sin(a) * 0.063, 0.078])); }
  // bone cowl: a split pelvis bolted over the drive drum
  const cowl = sdf(0.0095, (s) => { s.sym((x) => { s.ellipsoid('root', [x * 0.085, RY + 0.045, -0.03], [0.02, 0.062, 0.075], { k: 0.02, rot: [0.3, 0, x * -0.5] }).limb('root', [x * 0.095, RY + 0.02, -0.06], [x * 0.105, RY - 0.05, 0.03], 0.026, 0.018, { k: 0.03 }).ellipsoid('root', [x * 0.11, RY + 0.035, -0.015], [0.05, 0.02, 0.03], { carve: true, k: 0.01 }); }); s.sym((x) => s.limb('root', [x * 0.05, RY + 0.1, 0.03], [x * 0.012, RY + 0.118, -0.07], 0.016, 0.02, { k: 0.02 })); s.limb('root', [0, RY, 0.16], [0, RY, -0.3], 0.082, 0.082, { carve: true, k: 0.008 }); s.displace((x, y, z) => fbm3(x * 28, y * 28, z * 28, 3) * 0.004, 0.004); }, boneInfo());
  const furnace = place(new THREE.CircleGeometry(0.034, 14), [0, RY, 0.07]);
  const wrap = [lathe([[0.024, 0.0], [0.027, 0.01], [0.024, 0.022], [0.027, 0.034], [0.024, 0.046], [0.027, 0.058], [0.024, 0.07], [0.028, 0.082], [0.025, 0.094], [0.031, 0.106], [0.001, 0.118]], 9)].map((g) => place(g, [0, 0.005, -0.004], [Math.PI / 2 - 0.24, 0, 0], [0.92, 1.18, 1]));
  // belt spike template: tip toward -Z
  const belt = paintGeo(merge([horn([[0, 0, 0.045], [0, 0, 0], [0.002, 0.003, -0.075]], [0.0105, 0.0115, 0.0008], { sides: 6, segs: 5 }), lathe([[0.0125, 0.03], [0.0145, 0.026], [0.0145, 0.008], [0.0125, 0.004]], 7)]), (x, y, z, nx, ny, nz, c) => c.set(z > 0.003 && z < 0.031 ? 0x6a4a34 : C.tooth));
  return { ribs: paintGeo(merge(ribs), P.bone(20)), iron: forge(paintGeo(merge(iron), P.iron(22))), spikes: paintGeo(merge(spikes), P.bone(30)), bar: forge(paintGeo(merge(bar), P.iron(22))), spine: paintGeo(merge(spine), P.bone(24)), frame: forge(paintGeo(merge(fr), P.iron(16))), cowl, brass: forge(paintGeo(merge(brass), gold)), furnace, wrap: paintGeo(merge(wrap), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x24120c, 0x7a4426, 0.5 + noise3(x * 60, y * 90, z * 60))), belt, core: new THREE.CylinderGeometry(0.024, 0.024, 0.5, 10, 8).rotateX(Math.PI / 2).translate(0, 0, -0.39) };
});
export function createRibcage(kind = 'vm') {
  const g = ribGeo(), M = mats(kind), root = group(), cage = group(root, [0, RY, 0]), muzzle = group(root, [0, RY, -0.76]); const hot = clonePainted(M.iron), core = lavaMat({ scale: 30, crust: 0.42, heat: 0.7, flow: 1.4 });
  mesh(g.frame, M.iron, root); mesh(g.cowl, M.bone, root); mesh(g.brass, M.gold, root); mesh(g.spine, M.bone, root); mesh(g.furnace, core, root); mesh(g.wrap, M.leather, root);
  mesh(g.ribs, M.bone, cage); mesh(g.iron, M.iron, cage); mesh(g.bar, hot, cage); mesh(g.spikes, M.bone, cage); mesh(g.core, core, cage);
  const N = 9, belt = new THREE.InstancedMesh(g.belt, M.bone, N); belt.frustumCulled = false; root.add(belt); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const st = { spin: 0, rate: 0, heat: 0, feed: 0, shake: 0 }; let f = 0, sw = 0;
  return { root, muzzle, st, cage,
    /** st.spin 0..1 barrel speed, st.shake 0..1 rattles the cage, st.feed advances the belt (one per shot). */
    update(dt, time) {
      st.rate = damp(st.rate, st.spin * 30, st.spin > 0.05 ? 7 : 2, dt); cage.rotation.z -= st.rate * dt; st.heat = damp(st.heat, 0, 1.1, dt); st.shake = damp(st.shake, 0, 14, dt); f += (st.feed - f) * Math.min(1, dt * 26); sw = damp(sw, st.rate / 30, 6, dt);
      const s = st.shake; cage.position.set(Math.sin(time * 97) * 0.005 * s, RY + Math.sin(time * 83) * 0.005 * s, st.shake * 0.02); cage.scale.setScalar(1 + s * 0.035); hot.userData.u.uHeat.value = clamp(st.heat * 0.6); core.uniforms.uHeat.value = 0.5 + st.heat * 0.6 + st.rate * 0.006;
      const fr = f % 1; for (let i = 0; i < N; i++) { const t = (i + 1 - fr) / N, a = t * 1.9; v.set(-0.1 - Math.sin(a) * 0.075 - t * 0.03, RY + 0.015 - t * t * 0.26 + Math.sin(a) * 0.02, -0.005 + t * 0.05 + Math.sin(time * 19 + i) * 0.006 * sw); e.set(0.1 * t, -0.15 * t, 1.6 + a * 0.5 + Math.sin(time * 23 + i * 1.3) * 0.12 * sw); m4.compose(v, q.setFromEuler(e), one); belt.setMatrixAt(i, m4); } belt.instanceMatrix.needsUpdate = true;
    } };
}

// ---------------------------------------------------------------- Extinction Event
const SY = 0.47; // shard height above the grip
const extGeo = () => once('ext', () => {
  const arm = sdf(0.0115, (s) => {
    s.limb('root', [0.012, -0.34, 0.004], [0.016, -0.02, 0], 0.034, 0.021, { k: 0.02 }).limb('root', [0.016, -0.02, 0], [0.022, 0.25, 0], 0.021, 0.03, { k: 0.02 }).limb('root', [-0.02, -0.3, 0], [-0.017, -0.02, 0.01], 0.026, 0.015, { k: 0.012 }).limb('root', [-0.017, -0.02, 0.01], [-0.028, 0.25, 0.006], 0.015, 0.026, { k: 0.012 });
    s.ball('root', [0.025, -0.37, 0], 0.045, { k: 0.03 }).ball('root', [-0.028, -0.36, 0.01], 0.036, { k: 0.03 }).ball('root', [0, -0.4, -0.02], 0.03, { k: 0.02 });
    for (const [x, y, z, r] of [[0.035, 0.275, 0.01, 0.034], [-0.005, 0.28, -0.03, 0.032], [-0.04, 0.275, 0.012, 0.033], [0.0, 0.285, 0.035, 0.03], [0.02, 0.31, -0.01, 0.034], [-0.025, 0.31, 0, 0.032]]) s.ball('root', [x, y, z], r, { k: 0.012 });
    s.displace((x, y, z) => fbm3(x * 26, y * 12, z * 26, 3) * 0.005, 0.005);
  }, (i, c) => { boneInfo(14)(i, c); const k = noise3(i.x * 8, i.y * 26 + fbm3(i.x * 9, i.y * 9, i.z * 9, 2) * 3, 1) * 0.5 + 0.5; return c.lerp(new THREE.Color(0x3a2a28), k * 0.55); });
  // one finger: root at origin, grows +Y, bows outward along +X then curls back over
  const finger = merge([sdf(0.0085, (s) => { const p = [[0, 0, 0], [0.058, 0.062, 0], [0.085, 0.145, 0], [0.058, 0.225, 0]], r = [0.019, 0.017, 0.0145]; for (let i = 0; i < 3; i++) { s.limb('root', p[i], [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2, 0], r[i] * 1.12, r[i] * 0.72, { k: 0.008 }).limb('root', [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2, 0], p[i + 1], r[i] * 0.72, r[i] * 1.1, { k: 0.008 }); s.ball('root', [p[i + 1][0] + 0.005, p[i + 1][1], 0], r[i] * 1.2, { k: 0.008 }); } }, boneInfo(20)),
    paintGeo(horn([[0.058, 0.222, 0], [0.032, 0.262, 0], [-0.008, 0.276, 0]], [0.0155, 0.011, 0.0008], { sides: 7, segs: 7 }), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x140d0e, 0x4a3226, 0.4 + noise3(x * 60, y * 60, z * 60)))]);
  const iron = []; for (const [y, r, h] of [[0.2, 0.062, 0.02], [0.235, 0.069, 0.012], [-0.13, 0.05, 0.016], [0.1, 0.05, 0.012]]) iron.push(place(lathe([[r - 0.012, h], [r - 0.002, h], [r, h * 0.6], [r, -h * 0.6], [r - 0.002, -h], [r - 0.012, -h]], 9), [0, y, 0], [Math.PI / 2, 0, 0], [1, 0.8, 1]));
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; iron.push(horn([[Math.cos(a) * 0.055, 0.215, Math.sin(a) * 0.05], [Math.cos(a) * 0.09, 0.2, Math.sin(a) * 0.08], [Math.cos(a) * 0.115, 0.155, Math.sin(a) * 0.1]], [0.012, 0.01, 0.001], { sides: 5, segs: 5 })); }
  for (let i = 0; i < 26; i++) { const t = i / 25, a = t * 9.5, y = -0.1 + t * 0.29, r = 0.04 + 0.014 * t; if (y > -0.075 && y < 0.085) continue; iron.push(place(new THREE.TorusGeometry(0.013, 0.0042, 5, 8), [Math.cos(a) * r, y, Math.sin(a) * r * 0.85], [i % 2 ? 1.57 : 0.3, -a, 0.5], [1, 1.45, 1])); }
  const grip = []; for (let i = 0; i < 9; i++) grip.push(place(lathe([[0.03, -0.011], [0.036, -0.004], [0.036, 0.004], [0.03, 0.011]], 10), [0, -0.075 + i * 0.0185, 0.002], [Math.PI / 2 + 0.14 * (i % 2 ? 1 : -1), 0, 0], [1.12, 0.9, 1]));
  const bits = shard([0.02, 0.014, 0.017], { seed: 8, detail: 0 }), s0 = shard([0.066, 0.092, 0.07], { seed: 21, detail: 2, rough: 0.34 });
  const plates = []; const r = rng(3); for (let i = 0; i < 16; i++) { const y = 1 - (i + 0.5) / 8, a = i * 2.4, q = Math.sqrt(1 - y * y); plates.push(place(shard([0.028, 0.022, 0.012], { seed: i + 40, detail: 0, rough: 0.35 }), [Math.cos(a) * q * 0.066, y * 0.09, Math.sin(a) * q * 0.07], [r() * 3, a, r() * 3])); }
  return { arm, finger, iron: forge(paintGeo(merge(iron), P.iron(24))), grip: paintGeo(merge(grip), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x24120c, 0x7a4426, 0.5 + noise3(x * 60, y * 90, z * 60))), bits: paintGeo(bits, (x, y, z, nx, ny, nz, c) => c.set(0x3a2a28)), shard: s0, plates: paintGeo(merge(plates), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x141012, 0x4a3a3a, 0.5 + noise3(x * 50, y * 50, z * 50))) };
});
export function createExtinction(kind = 'vm') {
  const g = extGeo(), M = mats(kind), root = group(), core = lavaMat({ scale: 22, crust: 0.46, heat: 1, flow: 0.8 }); mesh(g.arm, M.bone, root); mesh(g.iron, M.iron, root); mesh(g.grip, M.leather, root);
  const fingers = [[0.1, 1.05], [1.45, 0.95], [2.55, 1.1], [3.8, 0.9], [5.1, 1.0]].map(([a, s], i) => { const y = group(root, [Math.cos(a) * 0.036, 0.285, -Math.sin(a) * 0.036]); y.rotation.y = a; const f = group(y); f.scale.setScalar(s); mesh(g.finger, M.bone, f); f.userData.ph = i * 1.7; return f; });
  const rock = group(root, [0, SY - 0.055, 0]); mesh(g.shard, core, rock); mesh(g.plates, M.fossil, rock); const N = 7, bits = new THREE.InstancedMesh(g.bits, M.fossil, N); bits.frustumCulled = false; root.add(bits); const muzzle = group(root, [0, SY - 0.04, 0]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(); const st = { charge: 0, burst: 0 }; let orb = 0, c = 0;
  return { root, muzzle, st, core,
    /** st.charge 0..1: the shard strains harder. st.burst decays from 1 when it is unleashed. */
    update(dt, time) {
      c = damp(c, st.charge, 4, dt); st.burst = damp(st.burst, 0, 2.6, dt); const s = 0.25 + c * 0.75 + st.burst; orb += dt * (0.8 + c * 3.4 + st.burst * 9); const j = 0.0012 + c * 0.0045 + st.burst * 0.01;
      rock.position.set(Math.sin(time * 41) * j + Math.sin(time * 2.1) * 0.006, SY - 0.055 + Math.sin(time * 53) * j + Math.sin(time * 1.6) * 0.008, Math.sin(time * 47) * j); rock.rotation.set(time * 0.35, orb * 0.5, Math.sin(time * 0.8) * 0.3); rock.scale.setScalar(0.92 + c * 0.16 + st.burst * 0.15 + Math.sin(time * (3 + c * 9)) * 0.025 * s);
      core.uniforms.uHeat.value = 0.42 + c * 0.5 + st.burst * 1.1 + Math.sin(time * (3 + c * 9)) * 0.12 * s; for (const f of fingers) f.rotation.z = -0.02 - Math.sin(time * (2.2 + c * 7) + f.userData.ph) * 0.03 * s - c * 0.06 - st.burst * 0.3;
      for (let i = 0; i < N; i++) { const a = orb + i * 0.9, r = 0.105 + 0.03 * Math.sin(i * 7.7), y = Math.sin(orb * 0.7 + i * 2.1) * 0.09; v.set(Math.cos(a) * r, SY - 0.05 + y, Math.sin(a) * r); e.set(a * 2, i, a); sc.setScalar(0.6 + 0.6 * ((i * 0.37) % 1)); m4.compose(v, q.setFromEuler(e), sc); bits.setMatrixAt(i, m4); } bits.instanceMatrix.needsUpdate = true;
    } };
}
