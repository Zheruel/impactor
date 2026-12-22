// First-person arms: bare giant forearm and upper arm, fossil plate gauntlet, posable fingers. One skinned mesh per side.
// Bind space: elbow at the origin, hand toward -Z, back of the hand +Y, upper arm toward +Z. side +1 = left (thumb +X), -1 = right.
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { horn, plate, place, merge } from '../sculpt/parts.js';
import { fbm3, noise3, ridge3, clamp, smoothstep, damp, TAU } from '../core/util.js';
import { mats, paintGeo, mixHex, P, C, sdf, lathe } from './mats.js';
import { shell } from './shield.js';
import { bakeBuilt } from './relic.js';

export const FORE = 0.4, UPPER = 0.42; // bone lengths
const FX = [0.045, 0.015, -0.015, -0.044], FL = [0.95, 1.06, 1, 0.82], F1 = 0.056, F2 = 0.042, F3 = 0.036, PZ = -0.535; // finger rows, lengths
const cache = {};

/** March from a point far outside along -dir to the sculpt surface. */
function surface(s, o, dir) { let t = 0.24; for (let i = 0; i < 60; i++) { const d = s._eval(s.prims, o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t); if (d < 0.0008) break; t -= Math.max(d * 0.8, 0.0006); if (t < 0) break; } return [o[0] + dir[0] * t, o[1] + dir[1] * t, o[2] + dir[2] * t]; }
/** Path on the arm skin: list of [z, angle]. angle 0 = +Y (back of hand side), + toward the thumb. */
const skinPath = (s, x, pts, off = 0) => pts.map(([z, a]) => { const d = [Math.sin(a) * x, Math.cos(a), 0], p = surface(s, [0, 0, z], d); return [p[0] + d[0] * off, p[1] + d[1] * off, p[2]]; });

function buildArm(x) {
  const bones = [{ name: 'fore', pos: [0, 0, 0] }, { name: 'upper', pos: [0, 0, 0.001] }, { name: 'hand', parent: 'fore', pos: [0, 0, -FORE] }];
  FX.forEach((fx, i) => { const l = FL[i]; bones.push({ name: `f${i}a`, parent: 'hand', pos: [x * fx, 0.004, PZ] }, { name: `f${i}b`, parent: `f${i}a`, pos: [x * fx, 0.004, PZ - F1 * l] }, { name: `f${i}c`, parent: `f${i}b`, pos: [x * fx, 0.004, PZ - (F1 + F2) * l] }); });
  const TH = [[0.042, -0.012, -0.45], [0.082, -0.022, -0.492], [0.1, -0.026, -0.54], [0.108, -0.028, -0.582]].map(([a, b, c]) => [x * a, b, c]);
  bones.push({ name: 'ta', parent: 'hand', pos: TH[0] }, { name: 'tb', parent: 'ta', pos: TH[1] }, { name: 'tc', parent: 'tb', pos: TH[2] });
  const s = new Sculpt({ bones, cell: 0.0148, blend: 0.03 }); const m = { k: 0.0085 }, w = { k: 0.02 }; const F = 'fore', U = 'upper';
  // forearm: brachioradialis roll, three extensor cords, flexor mass, ulna ridge
  s.limb(F, [0, 0, 0.02], [0, 0, -0.4], 0.06, 0.047, w)
    .limb(F, [x * 0.052, 0.03, 0.05], [x * 0.066, 0.03, -0.09], 0.044, 0.056, m).limb(F, [x * 0.066, 0.03, -0.09], [x * 0.036, 0.015, -0.3], 0.056, 0.02, m)
    .limb(F, [x * 0.012, 0.055, 0], [x * 0.012, 0.066, -0.11], 0.034, 0.043, m).limb(F, [x * 0.012, 0.066, -0.11], [x * 0.008, 0.032, -0.34], 0.043, 0.017, m)
    .limb(F, [x * -0.04, 0.045, 0.01], [x * -0.046, 0.05, -0.12], 0.034, 0.044, m).limb(F, [x * -0.046, 0.05, -0.12], [x * -0.026, 0.024, -0.34], 0.044, 0.018, m)
    .limb(F, [x * -0.05, -0.035, 0.0], [x * -0.054, -0.036, -0.13], 0.046, 0.055, m).limb(F, [x * -0.054, -0.036, -0.13], [x * -0.022, -0.018, -0.34], 0.055, 0.022, m)
    .limb(F, [x * 0.02, -0.045, 0.0], [x * 0.022, -0.052, -0.12], 0.045, 0.052, m).limb(F, [x * 0.022, -0.052, -0.12], [x * 0.012, -0.022, -0.34], 0.052, 0.02, m).ball(F, [x * -0.035, -0.035, 0.045], 0.044, m);
  // upper arm: split biceps, brachialis, horseshoe triceps, deltoid cap
  s.limb(U, [0, 0, 0.02], [0, 0, 0.44], 0.055, 0.07, w).limb(U, [x * 0.03, 0.045, 0.05], [x * 0.034, 0.075, 0.2], 0.036, 0.075, m).limb(U, [x * 0.034, 0.075, 0.2], [x * 0.02, 0.05, 0.38], 0.075, 0.045, m).limb(U, [x * -0.03, 0.045, 0.06], [x * -0.04, 0.07, 0.21], 0.034, 0.068, m).limb(U, [x * -0.04, 0.07, 0.21], [x * -0.02, 0.05, 0.38], 0.068, 0.04, m)
    .limb(U, [x * -0.045, -0.04, 0.06], [x * -0.055, -0.07, 0.24], 0.04, 0.07, m).limb(U, [x * 0.04, -0.045, 0.06], [x * 0.055, -0.07, 0.24], 0.04, 0.066, m).limb(U, [0, -0.075, 0.22], [0, -0.06, 0.4], 0.07, 0.06, m).ellipsoid(U, [0, 0.0, 0.42], [0.125, 0.12, 0.12], { k: 0.03 });
  // glove: palm and the soft insides of the fingers, dark so plates read on top
  const G = { k: 0.012, tag: 'glove' }; s.box('hand', [x * 0.0, 0.002, -0.475], [0.058, 0.027, 0.062], 0.022, G).limb('hand', [0, 0, -0.39], [0, 0, -0.45], 0.044, 0.04, G).limb('hand', [x * 0.03, -0.018, -0.43], [x * 0.052, -0.02, -0.475], 0.032, 0.028, G);
  FX.forEach((fx, i) => { const l = FL[i], q = { k: 0.004, tag: 'glove' }, z1 = PZ - F1 * l, z2 = z1 - F2 * l; s.limb(`f${i}a`, [x * fx, 0.002, PZ + 0.02], [x * fx, 0.002, z1], 0.0185, 0.0165, q).limb(`f${i}b`, [x * fx, 0.002, z1], [x * fx, 0.002, z2], 0.0165, 0.015, q).limb(`f${i}c`, [x * fx, 0.002, z2], [x * fx, 0.002, z2 - F3 * l * 0.6], 0.015, 0.0125, q); });
  s.limb('ta', TH[0], TH[1], 0.028, 0.021, { k: 0.01, tag: 'glove' }).limb('tb', TH[1], TH[2], 0.021, 0.018, { k: 0.005, tag: 'glove' }).limb('tc', TH[2], TH[3], 0.018, 0.0145, { k: 0.005, tag: 'glove' });
  // veins: half-buried cords that follow the finished surface
  const vein = (pts, r) => { const p = skinPath(s, x, pts, -0.001); return () => { for (let i = 0; i < p.length - 1; i++) s.limb(p[i][2] > 0.02 ? U : F, p[i], p[i + 1], r, r * 0.92, { k: 0.009, tag: 'vein' }); }; };
  const add = [vein([[-0.31, 0.5], [-0.25, 0.75], [-0.2, 0.55], [-0.14, 0.8], [-0.08, 0.62], [-0.02, 0.9]], 0.0085), vein([[-0.2, 0.55], [-0.15, 0.2], [-0.09, 0.1], [-0.04, -0.15]], 0.0075), vein([[-0.3, -0.5], [-0.24, -0.75], [-0.17, -0.6], [-0.1, -0.9], [-0.03, -0.7]], 0.008), vein([[0.34, 0.3], [0.28, 0.5], [0.22, 0.35], [0.15, 0.6], [0.08, 0.4]], 0.0085), vein([[-0.27, 1.9], [-0.2, 2.2], [-0.13, 1.95], [-0.06, 2.3]], 0.0075)]; add.forEach((f) => f());
  s.displace((px, py, pz) => (pz > -0.36 ? fbm3(px * 30, py * 30, pz * 16, 2) * 0.0016 - (1 - ridge3(px * 34, py * 34, pz * 4.5, 2)) * 0.0055 + 0.0014 : 0), 0.004);
  // scars: molten cuts with swollen dark lips
  const cuts = [[[-0.235, 0.15], [-0.17, 0.5], [-0.12, 0.35], [-0.05, 0.75]], [[-0.2, -0.95], [-0.13, -0.7], [-0.07, -0.85]], [[-0.11, 1.35], [-0.04, 1.2], [0.0, 1.45]], [[0.1, 0.7], [0.18, 0.25], [0.27, 0.45]], [[-0.16, 2.6], [-0.09, 2.9], [-0.02, 2.7]]];
  const scars = cuts.map((c) => horn(skinPath(s, x, c, -0.0008), (t) => 0.0034 * Math.sin(Math.PI * clamp(t * 0.94 + 0.03)) * (0.7 + 0.3 * Math.sin(t * 23)) + 0.0005, { sides: 4, segs: 9, flat: 0.8 })); const cutP = cuts.flatMap((c) => { const q = skinPath(s, x, c); const o = []; for (let i = 0; i < q.length - 1; i++) for (let t = 0; t < 1; t += 0.12) o.push(q[i].map((v, k) => v + (q[i + 1][k] - v) * t)); return o; });
  s.attach('scar', F, merge(scars.filter((_, i) => i !== 3))); s.attach('scar', U, scars[3]);

  // ---- gauntlet (all rigid pieces, one per bone)
  const strat = P.strata(70, 2), plateP = (px, py, pz, nx, ny, nz, c) => mixHex(c, 0x231b1d, 0x86705c, 0.45 + fbm3(px * 34, py * 34, pz * 34, 2) + (ny > 0.75 ? 0.35 : 0)); const fossil = (b, g, p = strat) => s.attach('fossil', b, p ? paintGeo(g, p) : g), iron = (b, g) => s.attach('iron', b, paintGeo(g, P.iron(28)));
  const strataP = (i, c) => { const n = fbm3(i.x * 12, i.y * 12, i.z * 12, 3), v = noise3(i.z * 46 + i.y * 30 + n * 2.6, 2.2, 0.5) * 0.5 + 0.5; mixHex(c, 0x2c2224, 0x8a7058, v * 0.6 + n * 0.7 + 0.15); if (v > 0.8) c.lerp(new THREE.Color(C.bone), 0.45); if (i.ny > 0.5 && n > 0.22) c.lerp(new THREE.Color(C.moss), 0.55); if (i.ao < 0.7) c.multiplyScalar(0.6); return c; };
  // vambrace: two overlapping broken plates, thicker on the outside
  const vam = sdf(0.012, (q) => {
    q.limb('root', [x * -0.004, 0.012, -0.235], [0, 0.006, -0.39], 0.083, 0.062, { k: 0.01 }).ellipsoid('root', [x * -0.03, 0.045, -0.3], [0.05, 0.035, 0.09], { k: 0.02 }).ellipsoid('root', [x * 0.035, 0.035, -0.33], [0.04, 0.035, 0.06], { k: 0.012 });
    q.box('root', [0, -0.09, -0.3], [0.12, 0.055, 0.2], 0.01, { carve: true, k: 0.015 }); for (const [a, b, c, r] of [[0.075, 0.05, -0.185, 0.05], [0.0, 0.09, -0.16, 0.045], [-0.085, 0.03, -0.19, 0.036], [0.05, 0.09, -0.21, 0.026]]) q.ball('root', [x * a, b, c], r, { carve: true, k: 0.004 });
    q.limb('root', [x * -0.09, 0.055, -0.335], [x * 0.1, 0.05, -0.32], 0.0075, 0.006, { carve: true, k: 0.004 }); q.limb('root', [x * 0.03, 0.12, -0.2], [x * 0.012, 0.075, -0.32], 0.012, 0.004, { carve: true, k: 0.004 });
    q.displace((px, py, pz) => (Math.floor((pz * 60 + py * 34 + fbm3(px * 14, py * 14, pz * 14, 2) * 1.6)) % 2 ? 0.0022 : -0.0016) + fbm3(px * 30, py * 30, pz * 30, 3) * 0.004, 0.007);
  }, strataP); fossil(F, vam, null);
  iron(F, merge([place(lathe([[0.058, -0.012], [0.068, -0.01], [0.071, 0], [0.068, 0.012], [0.058, 0.014]], 14), [0, 0, -0.392], [0, 0, 0], [1.02, 0.92, 1]), place(lathe([[0.066, -0.01], [0.074, -0.006], [0.074, 0.006], [0.066, 0.01]], 12), [0, -0.008, -0.27], [0.1, 0, 0], [1.02, 1, 1]), ...[-0.9, 0.2, 1.2].map((a) => place(lathe([[0.001, 0.012], [0.008, 0.01], [0.011, 0.002], [0.011, -0.01]], 6), [x * Math.sin(a) * 0.073, Math.cos(a) * 0.068, -0.392], [-Math.PI / 2 + 0.0001, 0, 0]))]));
  // back-swept tusks on the outside of the arm, uneven
  const tusk = merge([[-0.36, 0.09, 0.02], [-0.31, 0.12, 0.024], [-0.255, 0.082, 0.019]].map(([z, l, r], i) => horn([[x * -0.062, 0.03 + i * 0.006, z], [x * (-0.075 - l * 0.45), 0.06 + i * 0.006, z + l * 0.22], [x * (-0.075 - l * 0.62), 0.088 + i * 0.008, z + l * 1.05]], [r, r * 0.72, 0.001], { sides: 7, segs: 8, ridges: 0.12 }))); fossil(F, tusk, (px, py, pz, nx, ny, nz, c) => mixHex(c, 0x4a2a18, C.bone, clamp(Math.abs(px) * 14 - 0.75) + noise3(px * 60, py * 60, pz * 60) * 0.25));
  if (x < 0) { const am = shell(3, 7, 2.6); am.scale(0.17, 0.17, 0.2); am.rotateX(-Math.PI / 2); am.rotateZ(0.12); am.translate(0.012, 0.094, -0.318); s.attach('fossil', F, am); s.attach('scar', F, place(new THREE.SphereGeometry(0.017, 8, 6), [0.012, 0.094, -0.318])); } // ammonite grown into the right vambrace
  else iron(F, merge([place(plate([[-0.05, -0.03], [0.05, -0.03], [0.058, 0], [0.05, 0.03], [-0.05, 0.03], [-0.058, 0]], { depth: 0.03, bevel: 0.006 }), [0, 0.088, -0.3], [Math.PI / 2, 0, 0]), place(lathe([[0.001, 0.05], [0.02, 0.048], [0.026, 0.03], [0.026, -0.01]], 10), [0, 0.09, -0.3], [-Math.PI / 2, 0, 0])])); // shield mount on the left
  // back of the hand: three scutes and a knuckle bar of claws
  fossil('hand', sdf(0.0105, (q) => { q.ellipsoid('root', [x * -0.002, 0.022, -0.46], [0.062, 0.024, 0.042], { k: 0.006 }).ellipsoid('root', [0, 0.024, -0.508], [0.066, 0.024, 0.032], { k: 0.003 }).box('root', [0, -0.03, -0.47], [0.1, 0.034, 0.1], 0.005, { carve: true, k: 0.006 }); FX.forEach((fx) => q.ball('root', [x * fx, 0.022, PZ + 0.008], 0.0195, { k: 0.006 })); q.displace((px, py, pz) => fbm3(px * 40, py * 40, pz * 40, 3) * 0.004, 0.004); }, strataP), null);
  fossil('hand', merge(FX.map((fx, i) => horn([[x * fx, 0.032, PZ + 0.012], [x * fx * 1.06, 0.058, PZ + 0.004], [x * fx * 1.1, 0.07 + (i === 1 ? 0.012 : 0), PZ + 0.026]], [0.0125, 0.0095, 0.001], { sides: 6, segs: 4 }))), (px, py, pz, nx, ny, nz, c) => mixHex(c, 0x3a2014, C.tooth, (py - 0.035) * 32));
  // fingers: lobster plates with a raised ridge, claw tips
  const seg = (bn, a, b, r, last) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz), g = []; const pr = [[0, r * 1.18], [0.18, r * 1.3], [0.5, r * 1.08], [0.86, r * 1.02], [1, r * 0.8]];
    const N = 9, pos = [], idx = []; for (const [t, rr] of pr) for (let j = 0; j < N; j++) { const q = -0.35 + (j / (N - 1)) * (Math.PI + 0.7); const ridge = 1 + 0.16 * Math.exp(-(((q - Math.PI / 2) / 0.35) ** 2)); pos.push(Math.cos(q) * rr * ridge, Math.sin(q) * rr * ridge + 0.002, -t * L * 0.97); }
    for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < N - 1; j++) { const o = i * N + j; idx.push(o, o + N, o + 1, o + 1, o + N, o + N + 1); } const e0 = pos.length / 3; pos.push(0, 0, 0, 0, 0, -L * 0.97); for (let j = 0; j < N - 1; j++) idx.push(e0, j, j + 1, e0 + 1, (pr.length - 1) * N + j + 1, (pr.length - 1) * N + j);
    let q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q = q.toNonIndexed(); q.computeVertexNormals(); q.setIndex([...Array(q.attributes.position.count).keys()]); g.push(q);
    if (last) g.push(horn([[0, 0.002, -L * 0.6], [0, 0.004, -L * 1.05], [0, -0.008, -L * 1.5]], [r * 1.12, r * 0.85, 0.001], { sides: 7, segs: 5 }));
    const o = merge(g); o.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(dx, dy, dz).normalize()), new THREE.Vector3(1, 1, 1))); if (last) fossil(bn, o, (px, py, pz, nx, ny, nz, c) => mixHex(c, 0x2c2016, C.bone, 0.6 + noise3(px * 80, py * 80, pz * 80) * 0.5)); else iron(bn, o); };
  FX.forEach((fx, i) => { const l = FL[i], z1 = PZ - F1 * l, z2 = z1 - F2 * l, y = 0.003; seg(`f${i}a`, [x * fx, y, PZ], [x * fx, y, z1], 0.0185); seg(`f${i}b`, [x * fx, y, z1], [x * fx, y, z2], 0.0165); seg(`f${i}c`, [x * fx, y, z2], [x * fx, y, z2 - F3 * l], 0.0148, true); });
  seg('ta', TH[0], TH[1], 0.025); seg('tb', TH[1], TH[2], 0.02); seg('tc', TH[2], TH[3], 0.0168, true);
  // black iron ring with spikes on the upper arm, and a chain wound over leather below the elbow
  { const z0 = 0.16, ringR = 0.156, g = [place(lathe([[ringR - 0.014, -0.03], [ringR, -0.026], [ringR + 0.006, -0.016], [ringR + 0.006, 0.016], [ringR, 0.026], [ringR - 0.014, 0.03]], 26), [0, 0.002, z0], [0.08, 0, 0], [1.02, 1.08, 1])];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2, c = Math.cos(a), n = Math.sin(a), q = ringR + 0.002; g.push(horn([[c * q, n * q * 1.06, z0], [c * (q + 0.022), n * (q + 0.022) * 1.06, z0 + 0.002], [c * (q + 0.05), n * (q + 0.05) * 1.06, z0 + 0.012]], [0.017, 0.0125, 0.0008], { sides: 6, segs: 4 })); } iron(U, merge(g)); }
  { const g = [], n = 46, pt = (i) => { const t = i / n, q = skinPath(s, x, [[-0.055 - t * 0.05, 0.4 + t * TAU * 1.75]], 0.0045)[0]; return new THREE.Vector3(...q); }, ax = new THREE.Vector3(), up = new THREE.Vector3(), sd = new THREE.Vector3(), mt = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const p0 = pt(i), p1 = pt(i + 1), len = p0.distanceTo(p1); ax.copy(p1).sub(p0).normalize(); up.set(p0.x, p0.y, 0).normalize().applyAxisAngle(ax, i % 2 ? 0.8 : -0.75); up.addScaledVector(ax, -up.dot(ax)).normalize(); sd.crossVectors(up, ax); const l = new THREE.TorusGeometry(0.0095, 0.0038, 6, 10).scale((len / 2 + 0.0052) / 0.0131, 0.92, 1); g.push(l.applyMatrix4(mt.makeBasis(ax, sd, up).setPosition(p0.add(p1).multiplyScalar(0.5)))); }
    iron(F, merge(g)); }
  // leather straps at the top of the vambrace
  s.attach('leather', F, paintGeo(merge([-0.232, -0.352].map((z) => place(lathe([[0.066, -0.011], [0.0715, -0.007], [0.0715, 0.007], [0.066, 0.011]], 16), [0, -0.012, z], [0, 0, 0], [z < -0.3 ? 0.86 : 1.16, z < -0.3 ? 0.86 : 1.14, 1]))), (a, b, c0, nx, ny, nz, c) => mixHex(c, 0x24120c, 0x6a3a22, 0.5 + noise3(a * 70, b * 70, c0 * 70))));

  const dark = new THREE.Color(), hot = new THREE.Color(0xc24412);
  const built = s.build({ slot: 'skin', paint: (i, c) => {
    if (i.tag === 'glove') return c.set(0x2c1a14).multiplyScalar(0.8 + 0.5 * noise3(i.x * 90, i.y * 90, i.z * 40));
    const n = fbm3(i.x * 11, i.y * 11, i.z * 11, 4), fib = ridge3(i.x * 26, i.y * 26, i.z * 5, 3); mixHex(c, 0x2e2c2b, 0x9c9992, 0.42 + n * 0.8 + (fib - 0.62) * 1.7); if (i.tag === 'vein') c.lerp(dark.set(0x3e3a40), 0.55);
    c.lerp(dark.set(0x120d0c), smoothstep(0.92, 0.5, i.ao) * 0.85); const soot = smoothstep(-0.12, -0.26, i.z); c.lerp(dark.set(0x141110), soot * 0.7); let d = 1; for (const q of cutP) { const e = (q[0] - i.x) ** 2 + (q[1] - i.y) ** 2 + (q[2] - i.z) ** 2; if (e < d) d = e; } d = Math.sqrt(d); c.lerp(dark.set(0x100605), smoothstep(0.02, 0.006, d) * 0.95); c.lerp(hot, smoothstep(0.02, 0.007, d) * smoothstep(0.002, 0.009, d) * 0.22); return c; } });
  return bakeBuilt(built, { angle: 68 });
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _z = new THREE.Vector3(), _y = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _e = new THREE.Euler();
/** Finger poses: [knuckle, middle, tip] curl per finger (radians), spread, thumb [ax, ay, az, bend, tip]. */
export const HANDS = {
  fist: { c: [[1.35, 1.6, 1.0], [1.4, 1.65, 1.0], [1.42, 1.65, 1.0], [1.45, 1.6, 1.0]], s: 0.0, t: [0.5, 0.95, 0.5, 0.65, 0.7] },
  grip: { c: [[0.55, 1.0, 0.55], [1.15, 1.45, 0.8], [1.2, 1.45, 0.8], [1.25, 1.4, 0.8]], s: 0.0, t: [0.35, 0.75, 0.3, 0.4, 0.4] },
  staff: { c: [[1.0, 1.35, 0.8], [1.05, 1.4, 0.8], [1.08, 1.4, 0.8], [1.1, 1.35, 0.8]], s: 0.0, t: [0.5, 0.9, 0.4, 0.6, 0.5] },
  open: { c: [[-0.12, 0.3, 0.25], [-0.02, 0.28, 0.22], [0.04, 0.32, 0.25], [0.1, 0.4, 0.3]], s: 0.17, t: [-0.1, -0.25, 0, 0.15, 0.15] },
  claw: { c: [[0.15, 0.8, 0.6], [0.12, 0.85, 0.6], [0.15, 0.85, 0.6], [0.2, 0.9, 0.6]], s: 0.14, t: [0.1, 0.1, 0.1, 0.45, 0.4] },
};
/** side 'L' | 'R'. solve() places it from a wrist pose; hand() eases the fingers toward a pose. */
export function createArm(side, kind = 'vm') {
  const x = side === 'L' ? 1 : -1; const b = cache[side] || (cache[side] = buildArm(x)); const M = mats(kind); const r = b.instantiate({ skin: M.skin, fossil: M.fossil, iron: M.iron, leather: M.leather, scar: M.scar }); r.mesh.frustumCulled = false; const B = r.bones;
  const cur = JSON.parse(JSON.stringify(HANDS.fist)); let target = HANDS.fist, rate = 18;
  const arm = { root: r.root, bones: B, x,
    hand(name, k = 18) { target = HANDS[name]; rate = k; },
    /** wrist: Vector3, foreQ: forearm orientation (-Z = toward the hand, +Y = back of the hand), handQ: hand orientation or null, shoulder: Vector3 */
    solve(wrist, foreQ, handQ, shoulder) {
      B.fore.quaternion.copy(foreQ); _v.set(0, 0, FORE).applyQuaternion(foreQ); B.fore.position.copy(wrist).add(_v); if (handQ) B.hand.quaternion.copy(_q.copy(foreQ).invert()).multiply(handQ); else B.hand.quaternion.identity();
      _z.copy(shoulder).sub(B.fore.position).normalize(); _y.set(0, 1, 0).addScaledVector(_z, -_z.y); if (_y.lengthSq() < 1e-4) _y.set(0, 0, -1); _y.normalize(); _x.crossVectors(_y, _z); B.upper.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); B.upper.position.copy(B.fore.position);
    },
    update(dt, tremble = 0, time = 0) {
      for (let i = 0; i < 4; i++) { const c = cur.c[i], t = target.c[i]; for (let j = 0; j < 3; j++) c[j] = damp(c[j], t[j], rate * (1 - i * 0.06), dt); cur.s = damp(cur.s, target.s, rate, dt); const w = Math.sin(time * 31 + i * 2) * 0.03 * tremble; B[`f${i}a`].quaternion.setFromEuler(_e.set(-c[0] + w, (1.4 - i) * -cur.s * x, 0)); B[`f${i}b`].quaternion.setFromEuler(_e.set(-c[1] + w, 0, 0)); B[`f${i}c`].quaternion.setFromEuler(_e.set(-c[2], 0, 0)); }
      for (let j = 0; j < 5; j++) cur.t[j] = damp(cur.t[j], target.t[j], rate, dt); const t = cur.t; B.ta.quaternion.setFromEuler(_e.set(-t[0], t[1] * x, -t[2] * x)); B.tb.quaternion.setFromEuler(_e.set(-t[3] * 0.35, t[3] * x, 0)); B.tc.quaternion.setFromEuler(_e.set(-t[4] * 0.3, t[4] * x, 0));
    } };
  arm.update(1); return arm;
}
