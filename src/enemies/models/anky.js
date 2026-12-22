// Bastion: a walking siege engine. Slabs of cracked obsidian and rusted iron over a molten body, with a club of fused skulls.
import * as THREE from 'three';
import { Sculpt } from '../../sculpt/sdf.js';
import { horn, shard, plate, place, merge, tint, mirrorX } from '../../sculpt/parts.js';
import { painted, clonePainted, PAL } from '../../render/materials.js';
import { clamp, lerp, smoothstep, keys, damp, fbm3, ridge3, rng } from '../../core/util.js';
import { gored, woundRig, fuse, skull, chain, turned, weather, boneHorn, meat, molten, vglow, hdr, flameGeo, flameMat, setFire, tame, Pose, Spring, Leg, Gait } from './shared-big.js';

const DEFS = [
  { name: 'root', pos: [0, 0, 0] }, { name: 'hips', parent: 'root', pos: [0, 1.3, -0.7] }, { name: 'chest', parent: 'hips', pos: [0, 1.3, 0.45] }, { name: 'neck', parent: 'chest', pos: [0, 1.15, 1.3] }, { name: 'head', parent: 'neck', pos: [0, 1.08, 1.75] }, { name: 'jaw', parent: 'head', pos: [0, 0.93, 1.95] },
  { name: 'tail1', parent: 'hips', pos: [0, 1.22, -1.4] }, { name: 'tail2', parent: 'tail1', pos: [0, 1.12, -1.95] }, { name: 'tail3', parent: 'tail2', pos: [0, 1.05, -2.45] }, { name: 'tail4', parent: 'tail3', pos: [0, 1.0, -2.9] }, { name: 'club', parent: 'tail4', pos: [0, 0.98, -3.25] },
];
for (const [x, S] of [[1, 'L'], [-1, 'R']]) DEFS.push(
  { name: `arm${S}`, parent: 'chest', pos: [x * 0.74, 1.14, 0.88] }, { name: `elbow${S}`, parent: `arm${S}`, pos: [x * 1.02, 0.74, 0.6] }, { name: `wrist${S}`, parent: `elbow${S}`, pos: [x * 0.98, 0.32, 0.82] }, { name: `hand${S}`, parent: `wrist${S}`, pos: [x * 0.98, 0.13, 0.93] },
  { name: `thigh${S}`, parent: 'hips', pos: [x * 0.68, 1.18, -0.78] }, { name: `knee${S}`, parent: `thigh${S}`, pos: [x * 1.0, 0.8, -0.42] }, { name: `ankle${S}`, parent: `knee${S}`, pos: [x * 0.96, 0.34, -0.88] }, { name: `foot${S}`, parent: `ankle${S}`, pos: [x * 0.96, 0.13, -0.72] });

const DOME = { c: [0, 1.26, -0.12], r: [1.2, 0.86, 1.5] };
/** Point, normal and frame on the shell dome. a = angle from the top toward +x, z = model z. */
function dome(a, z, off = 0) {
  const w = Math.sqrt(Math.max(0.05, 1 - ((z - DOME.c[2]) / DOME.r[2]) ** 2)); const x = Math.sin(a) * DOME.r[0] * w, y = Math.cos(a) * DOME.r[1] * w; const n = new THREE.Vector3(x / DOME.r[0] ** 2, y / DOME.r[1] ** 2, (z - DOME.c[2]) / DOME.r[2] ** 2).normalize(); return { p: new THREE.Vector3(x + DOME.c[0], y + DOME.c[1], z).addScaledVector(n, off), n };
}
/** Chiselled obsidian scute: irregular polygon, bevelled, with an off-centre keel. Lies in XZ, +Y out. */
function scute(w, l, h, seed, keel = 0) {
  const r = rng(seed), n = r.int(6, 8), rings = [[0.93, -0.1], [1, 0], [0.8, h * 0.62], [0.36, h]], pos = [], out = []; for (let j = 0; j < n; j++) out.push([(j + r.range(-0.28, 0.28)) / n * Math.PI * 2 + 0.4, r.range(0.84, 1.12)]);
  const pt = (k, j) => { const [a, q] = out[(j + n) % n], [s, y] = rings[k]; return [Math.sin(a) * w * q * s + (k > 1 ? keel * 0.1 : 0), y + (k > 1 ? 0.03 * Math.sin(a * 3 + seed) : 0), Math.cos(a) * l * q * s - (k > 1 ? 0.06 * l * k : 0)]; };
  const tri = (a, b, c) => pos.push(...a, ...b, ...c); for (let j = 0; j < n; j++) { for (let k = 0; k < 3; k++) { const a = pt(k, j), b = pt(k, j + 1), c = pt(k + 1, j), d = pt(k + 1, j + 1); tri(a, b, c); tri(b, d, c); } tri(pt(3, j), pt(3, j + 1), [keel * 0.12, h * 1.18, -0.16 * l]); tri(pt(0, j + 1), pt(0, j), [0, -0.1, 0]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); g.computeVertexNormals(); return g;
}
const OBS = 0x171013, RUST = 0x7a2f12, IRON = 0x3d2c28, BONE = 0xa9834f;

let cache = null;
function build() {
  if (cache) return cache; const s = new Sculpt({ bones: DEFS, cell: 0.088, blend: 0.16 });
  // Barrel, hips, shoulders: a squat, over-muscled slab
  s.ellipsoid('chest', [0, 1.26, 0.5], [0.95, 0.62, 0.85], { k: 0.25 }).ellipsoid('hips', [0, 1.3, -0.65], [0.98, 0.66, 0.9], { k: 0.25 }).ellipsoid('hips', [0, 1.02, -0.1], [0.82, 0.46, 1.1], { k: 0.2 });
  s.limb('neck', [0, 1.2, 1.0], [0, 1.1, 1.8], 0.5, 0.33, { k: 0.18 });
  s.chain([{ p: [0, 1.25, -1.1], r: 0.62, bone: 'hips' }, { p: [0, 1.18, -1.6], r: 0.42, bone: 'tail1' }, { p: [0, 1.08, -2.15], r: 0.29, bone: 'tail2' }, { p: [0, 1.02, -2.65], r: 0.21, bone: 'tail3' }, { p: [0, 0.98, -3.2], r: 0.17, bone: 'tail4' }], { k: 0.14 });
  s.sym((x, S) => {
    s.ellipsoid(`arm${S}`, [x * 0.8, 1.12, 0.85], [0.34, 0.42, 0.42], { k: 0.12 }).limb(`arm${S}`, [x * 0.82, 1.1, 0.88], [x * 1.03, 0.74, 0.6], 0.31, 0.24, { k: 0.09 }).limb(`elbow${S}`, [x * 1.03, 0.74, 0.62], [x * 0.98, 0.32, 0.82], 0.25, 0.19, { k: 0.08 }).limb(`wrist${S}`, [x * 0.98, 0.34, 0.82], [x * 0.98, 0.15, 0.92], 0.2, 0.22, { k: 0.08 });
    s.ellipsoid(`thigh${S}`, [x * 0.78, 1.05, -0.72], [0.38, 0.5, 0.52], { k: 0.12 }).limb(`thigh${S}`, [x * 0.78, 1.05, -0.7], [x * 1.02, 0.78, -0.42], 0.38, 0.26, { k: 0.09 }).limb(`knee${S}`, [x * 1.01, 0.8, -0.44], [x * 0.96, 0.36, -0.86], 0.27, 0.18, { k: 0.08 }).limb(`ankle${S}`, [x * 0.96, 0.36, -0.86], [x * 0.96, 0.16, -0.72], 0.19, 0.22, { k: 0.08 });
    for (let i = -1; i <= 1; i++) { s.limb(`hand${S}`, [x * 0.98 + i * 0.1, 0.13, 0.95], [x * 0.98 + i * 0.18, 0.1, 1.14], 0.12, 0.09, { k: 0.05 }); s.limb(`foot${S}`, [x * 0.96 + i * 0.1, 0.13, -0.68], [x * 0.96 + i * 0.18, 0.1, -0.48], 0.12, 0.09, { k: 0.05 }); }
  });
  // Head: a low battering wedge
  s.ellipsoid('head', [0, 1.16, 1.98], [0.42, 0.3, 0.42], { k: 0.12 }).box('head', [0, 1.08, 2.34], [0.27, 0.19, 0.26], 0.1, { k: 0.1 }).limb('head', [0, 1.02, 2.4], [0, 0.96, 2.62], 0.19, 0.1, { k: 0.07 });
  s.ellipsoid('jaw', [0, 0.84, 2.05], [0.28, 0.15, 0.24], { k: 0.09 }).limb('jaw', [0, 0.8, 2.15], [0, 0.74, 2.5], 0.18, 0.11, { k: 0.06 });
  s.limb('head', [0, 0.93, 2.5], [0, 0.93, 2.05], 0.1, 0.12, { carve: true, k: 0.04 });
  s.sym((x) => { s.ellipsoid('head', [x * 0.33, 1.02, 2.02], [0.17, 0.2, 0.24], { k: 0.08 }).limb('head', [x * 0.1, 1.37, 2.32], [x * 0.5, 1.36, 2.02], 0.12, 0.13, { k: 0.05 }).ball('head', [x * 0.335, 1.18, 2.31], 0.095, { carve: true, k: 0.03 }).ball('head', [x * 0.12, 1.12, 2.62], 0.05, { carve: true, k: 0.02 }); });
  s.displace((x, y, z) => { const leg = Math.abs(x) > 0.6 && y < 0.9 ? 1 : 0.6; return (ridge3(x * 3.1, y * 5.5, z * 3.1, 2) - 0.62) * 0.06 * leg + fbm3(x * 7, y * 7, z * 7, 2) * 0.012; }, 0.05);
  // Permanent iron: straps under the plates, ram brow, leg sleeves
  const iron = (bone, g, o = {}) => s.attach('iron', bone, weather(g, o.c ?? IRON, { rust: RUST, rustAmt: 0.75, seed: o.s ?? 1, edge: 0.4 }));
  for (const z of [0.82, 0.3, -0.24, -0.78, -1.2]) { const pts = []; for (let i = 0; i <= 8; i++) { const d = dome(lerp(-1.62, 1.62, i / 8), z, -0.075); pts.push(d.p); } iron(z > 0 ? 'chest' : 'hips', horn(pts, () => 0.075, { sides: 6, segs: 16, flat: 0.55 }), { s: z }); }
  s.sym((x, S) => {
    iron(`elbow${S}`, turnedOn([x * 1.03, 0.72, 0.63], [x * 0.98, 0.34, 0.82], [[0, 0.3], [0.08, 0.31], [0.12, 0.28], [0.36, 0.25], [0.4, 0.28], [0.46, 0.27]])); iron(`knee${S}`, turnedOn([x * 1.0, 0.76, -0.48], [x * 0.96, 0.36, -0.86], [[0, 0.31], [0.08, 0.32], [0.12, 0.28], [0.4, 0.24], [0.45, 0.27], [0.5, 0.26]]));
    for (const [b, z0, y0] of [[`elbow${S}`, 0.68, 0.62], [`knee${S}`, -0.56, 0.66]]) iron(b, horn([[x * 1.24, y0, z0], [x * 1.5, y0 + 0.08, z0 - 0.03], [x * 1.66, y0 + 0.24, z0 - 0.1]], [0.085, 0.055, 0.004], { sides: 5, segs: 4 }));
    for (const [b, z0] of [[`hand${S}`, 1.17], [`foot${S}`, -0.45]]) for (let i = -1; i <= 1; i++) { const X = x * (b[0] === 'h' ? 0.98 : 0.96) + i * 0.19; s.attach('bone', b, tint(horn([[X, 0.13, z0 - 0.07], [X + i * 0.03, 0.12, z0 + 0.06], [X + i * 0.05, 0.015, z0 + 0.16]], [0.085, 0.066, 0.006], { sides: 5, segs: 3 }), 0x4a382c)); }
    // Horns, tusks, cheek blades
    s.attach('bone', 'head', boneHorn([[x * 0.32, 1.34, 1.98], [x * 0.78, 1.46, 1.84], [x * 1.14, 1.42, 2.16], [x * 1.12, 1.46, 2.66], [x * 0.92, 1.74, 3.06]], [0.18, 0.16, 0.125, 0.07, 0.003], { sides: 8, segs: 26, ridges: 0.09, seed: x, base: 0x8f6d42 }));
    s.attach('bone', 'head', boneHorn([[x * 0.38, 1.02, 1.95], [x * 0.68, 0.96, 1.9], [x * 0.88, 0.82, 1.64]], [0.13, 0.09, 0.004], { sides: 6, segs: 8 })); s.attach('bone', 'jaw', boneHorn([[x * 0.16, 0.76, 2.38], [x * 0.3, 0.84, 2.55], [x * 0.29, 1.14, 2.66]], [0.075, 0.062, 0.004], { sides: 6, segs: 7, ridges: 0.1 }));
    for (let i = 0; i < 4; i++) { s.attach('bone', 'head', tint(horn([[x * (0.2 - i * 0.03), 0.97, 2.3 + i * 0.1], [x * (0.2 - i * 0.03), 0.83, 2.33 + i * 0.1]], [0.034, 0.004], { sides: 4, segs: 1 }), BONE)); s.attach('bone', 'jaw', tint(horn([[x * (0.15 - i * 0.02), 0.82, 2.22 + i * 0.09], [x * (0.15 - i * 0.02), 0.94, 2.25 + i * 0.09]], [0.03, 0.004], { sides: 4, segs: 1 }), BONE)); }
    const eye = place(new THREE.IcosahedronGeometry(0.062, 1).deleteAttribute('uv'), [x * 0.325, 1.185, 2.315], [0, 0, x * 0.35], [1.25, 0.7, 1]); s.attach('eyes', 'head', hdr(eye, [6, 2.6, 0.5])); const e2 = place(new THREE.IcosahedronGeometry(0.03, 0).deleteAttribute('uv'), [x * 0.43, 1.12, 2.24]); s.attach('eyes', 'head', hdr(e2, [5, 1.4, 0.2]));
  });
  // Ram plate riveted between the brows
  iron('head', place(plate([[-0.36, 0.05], [-0.3, 0.2], [0, 0.27], [0.3, 0.2], [0.36, 0.05], [0.2, -0.1], [0.12, -0.34], [0, -0.42], [-0.12, -0.34], [-0.2, -0.1]], { depth: 0.06, bevel: 0.025, bend: 0.7 }), [0, 1.33, 2.42], [-0.85, 0, 0])); iron('head', horn([[0, 1.36, 2.42], [0, 1.5, 2.62], [0, 1.52, 2.86]], [0.1, 0.07, 0.004], { sides: 5, segs: 4 })); for (const [x, y, z] of [[-0.22, 1.42, 2.3], [0.22, 1.42, 2.3], [-0.12, 1.22, 2.55], [0.12, 1.22, 2.55]]) iron('head', place(new THREE.IcosahedronGeometry(0.035, 0).deleteAttribute('uv'), [x, y, z]));
  const mouth = place(new THREE.IcosahedronGeometry(0.17, 1).deleteAttribute('uv'), [0, 0.92, 2.08], [0, 0, 0], [1, 0.6, 1.3]); s.attach('eyes', 'head', hdr(mouth, (x, y, z) => { const k = smoothstep(2.3, 1.95, z); return [2.5 * k + 0.5, 0.75 * k + 0.05, 0.1 * k]; }));
  // Wrecking ball of fused skulls
  const C = [0, 0.98, -3.42], sk = skull(); s.ball('club', C, 0.42, { k: 0.06, tag: 'club' }); let i = 0;
  for (const [rx, ry, sc, off] of [[0.1, Math.PI, 0.95, 0.36], [0.05, Math.PI / 2, 0.86, 0.34], [-0.1, -Math.PI / 2, 0.9, 0.34], [-Math.PI / 2 + 0.25, 0.4, 0.84, 0.34], [Math.PI / 2 - 0.2, -0.3, 0.8, 0.33], [-0.5, Math.PI * 0.76, 0.62, 0.42], [0.6, -Math.PI * 0.74, 0.6, 0.42]]) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, (i++ * 1.3) % 0.7 - 0.3, 'YXZ')), d = new THREE.Vector3(0, 0, off).applyQuaternion(q); s.attach('bone', 'club', sk.clone().applyMatrix4(new THREE.Matrix4().compose(d.add(new THREE.Vector3(...C)), q, new THREE.Vector3(sc, sc, sc))), { color: i % 2 ? 0xffffff : 0xd8b48c }); }
  iron('club', place(new THREE.TorusGeometry(0.52, 0.065, 5, 16).deleteAttribute('uv'), C, [0, 0, 0], [1, 1, 1.6])); iron('club', place(new THREE.TorusGeometry(0.52, 0.06, 5, 16).deleteAttribute('uv'), C, [0, Math.PI / 2, 0.5], [1, 1, 1.5])); iron('tail4', turnedOn([0, 0.99, -2.95], [0, 0.98, -3.3], [[0, 0.2], [0.05, 0.25], [0.12, 0.23], [0.3, 0.27], [0.36, 0.2]]));
  { const r = rng(5); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + 0.3, e = r.range(-0.6, 0.6), d = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e), Math.sin(e)]; iron('club', horn([[C[0] + d[0] * 0.4, C[1] + d[1] * 0.4, C[2] + d[2] * 0.4], [C[0] + d[0] * 0.98, C[1] + d[1] * 0.98, C[2] + d[2] * 0.98]], [0.095, 0.004], { sides: 5, segs: 2 })); } }
  for (const [z, b] of [[-1.75, 'tail1'], [-2.2, 'tail2'], [-2.65, 'tail3']]) { const rr = lerp(0.42, 0.24, (-1.75 - z) / 0.9); iron(b, place(new THREE.TorusGeometry(rr, 0.05, 5, 12).deleteAttribute('uv'), [0, 1.13 + (z + 1.75) * 0.13, z], [0.12, 0, 0], [1, 1, 1.7])); for (const x of [-1, 0, 1]) s.attach('bone', b, tint(horn([[x * rr * 0.85, 1.13 + (z + 1.75) * 0.13 + rr * (x ? 0.45 : 0.92), z], [x * rr * 1.65, 1.2 + rr * (x ? 0.75 : 1.6), z - 0.16]], [0.07, 0.004], { sides: 5, segs: 2 }), 0x5a4030)); }

  // Shell plates: kept separately so they can be blown off
  const plates = []; const addPlate = (a, z, w, l, h, seed, spikes = []) => {
    const d = dome(a, z, 0.05), q = new THREE.Quaternion(), m = new THREE.Matrix4(), X = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1).addScaledVector(d.n, -d.n.z).normalize(); X.crossVectors(d.n, Z); m.makeBasis(X, d.n, Z); q.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0, 0)));
    const parts = [weather(scute(w, l, h, seed, Math.sign(a)), OBS, { amt: 0.5, f: 4, seed, edge: 0.25, rust: 0x3a1612, rustAmt: 0.6 })]; for (const sp of spikes) parts.push(weather(horn(sp.pts, sp.r, { sides: sp.sides ?? 5, segs: sp.segs ?? 4, ridges: sp.rid ?? 0 }), sp.c ?? 0x33262a, { rust: RUST, rustAmt: sp.ru ?? 0.4, seed }));
    const rr = rng(seed + 40); for (let k = 0; k < 3; k++) { const t = rr() * 6.3; parts.push(weather(place(new THREE.IcosahedronGeometry(0.035, 0).deleteAttribute('uv'), [Math.sin(t) * w * 0.78, h * 0.55 + 0.02, Math.cos(t) * l * 0.78]), IRON, { rust: RUST })); }
    const g = merge(parts); g.computeBoundingSphere(); plates.push({ geometry: g, bone: z > -0.05 ? 'chest' : 'hips', pos: d.p.clone(), quat: q.clone(), size: g.boundingSphere.radius });
  };
  const ks = (h, r, back = 0.18) => ({ pts: [[0, 0.02, 0], [0, h * 0.6, -back * 0.35], [0, h, -back]], r: [r, r * 0.62, 0.004] }); let sd = 3;
  const side = (x, len, up) => ({ pts: [[x * 0.02, 0.02, 0], [x * 0.03, len * 0.55, -0.05], [x * 0.02 - x * up * 0.4, len, -0.2]], r: [0.15, 0.1, 0.004], sides: 5, segs: 5, rid: 0.1, ru: 0.7 });
  [[0.94, 0], [0.4, 1], [-0.16, 0], [-0.7, 1], [-1.2, 0]].forEach(([z, odd], row) => { const f = [0.86, 1, 1, 0.95, 0.72][row];
    if (!odd) { addPlate(0, z, 0.47 * f, 0.44 * f, 0.2, sd++, [ks(0.42 * f, 0.17, 0.24)]); for (const x of [-1, 1]) { addPlate(x * 0.82, z, 0.46 * f, 0.44 * f, 0.19, sd++, row === 0 ? [{ pts: [[0, 0.02, 0], [x * 0.05, 0.42, 0.04], [0, 0.82, 0.2]], r: [0.2, 0.14, 0.004], sides: 6, segs: 9, rid: 0.16, c: 0x5a3f28, ru: 0.6 }] : []); addPlate(x * 1.46, z, 0.34, 0.42 * f, 0.13, sd++, [side(x, 0.72 * f, 0.5)]); } }
    else for (const x of [-1, 1]) { addPlate(x * 0.4, z, 0.47 * f, 0.45 * f, 0.21, sd++, [ks(0.4 * f, 0.16, 0.24)]); addPlate(x * 1.18, z, 0.46 * f, 0.44 * f, 0.18, sd++, [side(x, 0.86 * f, 0.95)]); } });
  for (const p of plates) s.attach('shell', p.bone, p.geometry.clone().applyMatrix4(new THREE.Matrix4().compose(p.pos, p.quat, new THREE.Vector3(1, 1, 1))));

  const paint = (i, c) => { const n = fbm3(i.x * 2.3, i.y * 2.3, i.z * 2.3, 3), body = i.bone === 'hips' || i.bone === 'chest'; const under = smoothstep(-0.1, -0.75, i.ny), top = smoothstep(1.35, 1.7, i.y) * (body ? 1 : 0);
    let r = 0.105 + 0.07 * n, g = 0.045 + 0.03 * n, b = 0.038 + 0.022 * n; r = lerp(r, 0.3, under * 0.7); g = lerp(g, 0.075, under * 0.7); b = lerp(b, 0.035, under * 0.7); r = lerp(r, 0.26, top); g = lerp(g, 0.03, top); b = lerp(b, 0.012, top);
    if (i.bone === 'head' || i.bone === 'jaw') { const k = smoothstep(1.95, 2.5, i.z) * 0.8; r = lerp(r, 0.24, k); g = lerp(g, 0.13, k); b = lerp(b, 0.085, k); const e = Math.exp(-(((Math.abs(i.x) - 0.33) ** 2 + (i.y - 1.18) ** 2 + (i.z - 2.3) ** 2) / 0.012)); r = lerp(r, 0.02, e); g = lerp(g, 0.005, e); b = lerp(b, 0.004, e); }
    const dust = smoothstep(0.45, 0.05, i.y + n * 0.15) * 0.7; r = lerp(r, 0.24, dust); g = lerp(g, 0.13, dust); b = lerp(b, 0.09, dust); return c.setRGB(r, g, b); };
  const fx = (x, y, z, nx, ny, nz, slot, bone) => {
    if (slot === 'bone') return [bone === 'club' ? 0.55 : 0, 0, bone === 'club' ? 1 : 0]; if (slot !== 'skin') return null; const n = fbm3(x * 1.7 + 4, y * 1.7, z * 1.7, 2), body = bone === 'hips' || bone === 'chest'; let m = body ? lerp(0.5, 1.15, smoothstep(1.25, 1.65, y)) : bone.startsWith('tail') ? 0.75 : bone === 'club' ? 1.2 : bone === 'neck' ? 0.75 : bone === 'head' ? 0.3 * smoothstep(2.4, 1.9, z) : 0.6 * smoothstep(0.35, 1.0, y);
    return [clamp(m + n * 0.6, 0, 1.3), body || bone === 'neck' ? smoothstep(0.2, -0.7, ny) * smoothstep(1.3, 0.9, y) : 0, 0]; };
  const G = fuse(DEFS, [s.build({ paint })], fx);
  const fl = []; const r = rng(9);
  for (const [a, z] of [[0, 0.92], [0.36, 0.42], [-0.36, 0.42], [0, -0.1], [0.36, -0.62], [-0.36, -0.62], [0, -1.1]]) { const d = dome(a + r.range(-0.15, 0.15), z + 0.24, -0.02); fl.push({ bone: z > -0.05 ? 'chest' : 'hips', pos: d.p.toArray(), w: 0.13, h: 0.34, group: 0 }); }
  for (let k = 0; k < 16; k++) { const z = r.range(-1.25, 0.95), d = dome(r.range(-1.1, 1.1), z, -0.12); fl.push({ bone: z > -0.05 ? 'chest' : 'hips', pos: d.p.toArray(), w: r.range(0.2, 0.36), h: r.range(0.4, 0.95), group: 1 }); }
  for (let k = 0; k < 18; k++) { const z = r.range(-1.25, 0.95), d = dome(r.range(-1.2, 1.2), z, 0.0); fl.push({ bone: 'hips', pos: d.p.toArray(), w: r.range(0.02, 0.045), h: r.range(1.2, 2.6), group: k % 3 ? 1 : 0, ember: true }); }
  for (let k = 0; k < 11; k++) { const z = lerp(0.95, -1.25, k / 10), d = dome((k % 3 - 1) * 0.42, z, 0.02); fl.push({ bone: z > -0.05 ? 'chest' : 'hips', pos: d.p.toArray(), w: 0.3, h: r.range(0.8, 1.3), group: 2 }); } for (const x of [-1, 1]) fl.push({ bone: 'head', pos: [x * 0.14, 1.12, 2.66], w: 0.13, h: 0.5, group: 2 });
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28; fl.push({ bone: 'club', pos: [Math.cos(a) * 0.5, 0.98 + Math.sin(a) * 0.5, -3.42 + Math.sin(a * 3) * 0.25], w: 0.36, h: 1.05, group: 3 }); }
  cache = { G, plates, flames: flameGeo(fl, G.index) }; return cache;
}
function turnedOn(a, b, rings) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A).normalize(); return turned([[rings[0][0] - 0.01, 0.01], ...rings, [rings[rings.length - 1][0] + 0.01, 0.01]], 9).applyMatrix4(new THREE.Matrix4().compose(A, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), new THREE.Vector3(1, 1, 1))); }

let mm = null;
const masters = () => mm || (mm = {
  skin: gored(tame(molten({ tex: 'scales', scale: 0.85, rough: 0.72, bump: 1.1, rim: 0.8, crackScale: 0.42, crack: 0.62, hot: 1 }), 0.16, 0.03)), shell: tame(painted({ tex: 'stone', space: 'object', scale: 0.75, rough: 0.42, metal: 0.1, bump: 0.8, contrast: 1.15, rim: 1.1 }), 1.0, 0.03),
  bone: gored(tame(molten({ tex: 'bone', scale: 1.1, rough: 0.62, rim: 0.8, crackScale: 0.7, crack: 0.55, hot: 1, tele: 2.6, teleMask: true }), 0.2, 0.02)), iron: tame(painted({ tex: 'metal', space: 'object', scale: 1.1, rough: 0.5, metal: 0.45, bump: 1.2, rim: 0.9 }), 0.2, 0.04),
  debris: painted({ tex: 'stone', space: 'object', scale: 0.75, rough: 0.42, metal: 0.1, bump: 0.8, contrast: 1.15, rim: 1.1 }),
});
const NAMES = ('y z yaw pitch roll chP chY chR nP nY hP hY hR jaw ffw ffyL ffyR ffz ffx rfw rfx rfz rfy lean hot fire belly dead ' + [1, 2, 3, 4, 5].map((i) => `ty${i} tp${i}`).join(' ')).split(' ');
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'club'];

export function createAnky() {
  const { G, plates, flames } = build(), M = masters(); const m = { skin: clonePainted(M.skin), shell: clonePainted(M.shell), bone: clonePainted(M.bone), iron: clonePainted(M.iron), eyes: vglow() }, fm = flameMat();
  const { root, mesh, bones: B, extras } = G.instantiate(m, [[flames, fm]]); const U = { skin: m.skin.userData.u, bone: m.bone.userData.u, shell: m.shell.userData.u };
  const legs = [['arm', 'elbow', 'wrist', 'hand'], ['thigh', 'knee', 'ankle', 'foot']].flatMap((n) => ['L', 'R'].map((S) => new Leg(B, n.map((k) => k + S)))); // FL FR HL HR
  const gait = new Gait([{ x: 0.98, z: 0.93, off: 0.25 }, { x: -0.98, z: 0.93, off: 0.75 }, { x: 0.96, z: -0.72, off: 0 }, { x: -0.96, z: -0.72, off: 0.5 }], { duty: [0.76, 0.42], stride: (v) => 0.95 + 0.25 * v, lift: (v) => 0.2 + 0.018 * v, idle: 0.8, tol: 0.22 });
  const P = new Pose(NAMES), C = P.c, out = P.out; const bob = new Spring(110, 9), rattle = new Spring(260, 9), tl = TAIL.map(() => new Spring(46, 7)), hd = new Spring(40, 8); let act = null, lt = 0, aim = 0, aimP = 0, tele = 0, broken = false, hurtK = 0;
  const F = new THREE.Vector3(), qm = new THREE.Quaternion(), qf = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const sock = (b, p) => { const o = new THREE.Object3D(); o.position.set(...p).sub(B[b].userData.model); B[b].add(o); return o; }; const sockets = { mouth: sock('head', [0, 0.92, 2.65]), club: sock('club', [0, 0.98, -3.42]), slam: sock('chest', [0, 0.1, 1.0]) };
  const V = (b, x, y, z, r, part) => ({ bone: B[b], offset: new THREE.Vector3(x, y, z).sub(B[b].userData.model), r, part });
  const hits = [V('chest', 0, 1.62, 0.55, 0.78, 'shell'), V('hips', 0, 1.66, -0.45, 0.8, 'shell'), V('hips', 0, 1.42, -1.25, 0.58, 'shell'), V('chest', 0.62, 1.25, 0.6, 0.55, 'body'), V('chest', -0.62, 1.25, 0.6, 0.55, 'body'), V('hips', 0.62, 1.2, -0.6, 0.55, 'body'), V('hips', -0.62, 1.2, -0.6, 0.55, 'body'), V('head', 0, 1.14, 2.08, 0.46, 'head'), V('head', 0, 1.0, 2.45, 0.27, 'head'), V('elbowL', 1.0, 0.45, 0.75, 0.32, 'limb'), V('elbowR', -1.0, 0.45, 0.75, 0.32, 'limb'), V('tail2', 0, 1.08, -2.15, 0.36, 'limb'), V('club', 0, 0.98, -3.42, 0.68, 'limb')];

  /** Fills the pose for an action. tc(delay) samples tail curves late so the club whips. */
  function pose(a, t) {
    const v = P.v, set = (k, x) => { v[C[k]] += x; };
    if (a === 'tail') {
      set('yaw', keys(t, [0, 0], [0.26, 0.62], [0.36, 0.7], [0.62, -3.75], [0.72, -3.95], [1, -Math.PI * 2])); set('pitch', keys(t, [0, 0], [0.3, 0.1], [0.4, 0.06], [0.5, -0.1], [0.62, 0.06], [0.8, 0])); set('roll', keys(t, [0, 0], [0.3, -0.12], [0.5, 0.2], [0.64, 0.12], [0.8, 0])); set('y', keys(t, [0, 0], [0.32, -0.16], [0.46, 0.12], [0.62, -0.1], [0.8, 0])); set('nY', keys(t, [0, 0], [0.3, -0.7], [0.45, -0.5], [0.6, 0.3], [1, 0])); set('nP', keys(t, [0, 0], [0.3, 0.12], [1, 0])); set('jaw', keys(t, [0, 0], [0.3, 0.2], [0.44, 0.55], [0.7, 0.1], [1, 0]));
      for (let i = 1; i <= 5; i++) { const q = t - i * 0.012; set(`ty${i}`, keys(q, [0, 0], [0.28, 0.3], [0.37, 0.34], [0.46, 0.42], [0.58, -0.36], [0.72, -0.12], [1, 0])); set(`tp${i}`, keys(q, [0, 0], [0.26, i < 4 ? 0.36 : 0.2], [0.37, i < 4 ? 0.4 : 0.25], [0.5, i < 3 ? 0.05 : -0.06], [0.64, 0.02], [1, 0])); }
      set('lean', keys(t, [0.36, 0], [0.54, 1.1], [0.66, 1.1], [1, 0])); set('rfy', keys(t, [0.37, 0], [0.45, 0.16], [0.52, 0.0])); set('ffyL', keys(t, [0.36, 0], [0.46, 0.5], [0.6, 0], [0.7, 0], [0.78, 0.18], [0.86, 0])); set('ffyR', keys(t, [0.36, 0], [0.47, 0.5], [0.61, 0], [0.8, 0], [0.88, 0.18], [0.96, 0])); set('hot', keys(t, [0, 0], [0.36, 0.6], [0.6, 0.6], [1, 0]));
    } else if (a === 'slam') {
      const up = keys(t, [0, 0], [0.12, -0.14], [0.4, 1], [0.47, 1.04], [0.55, -0.16], [0.66, 0.05], [0.8, 0]); set('pitch', -0.62 * up); set('chP', -0.24 * up); set('y', keys(t, [0, 0], [0.12, -0.2], [0.42, 0.22], [0.55, -0.3], [0.7, -0.05], [1, 0])); set('z', keys(t, [0, 0], [0.4, -0.25], [0.55, 0.12], [1, 0])); const f = keys(t, [0.1, 0], [0.4, 1], [0.48, 1.06], [0.55, 0]); set('ffyL', 1.25 * f); set('ffyR', 1.12 * f); set('ffz', 0.18 * f); set('ffx', keys(t, [0.3, 0], [0.55, 0.18], [0.8, 0.12], [1, 0]));
      set('nP', keys(t, [0, 0], [0.12, 0.25], [0.4, -0.35], [0.48, -0.4], [0.56, 0.1], [0.7, 0.1], [1, 0])); set('hP', keys(t, [0, 0], [0.4, 0.35], [0.5, 0.2], [0.58, 0.08], [0.75, -0.1], [1, 0])); set('jaw', keys(t, [0, 0], [0.15, 0], [0.38, 0.75], [0.5, 0.8], [0.56, 0.1], [0.7, 0.35], [1, 0])); set('belly', keys(t, [0, 0], [0.15, 0.2], [0.42, 1.2], [0.54, 1.6], [0.75, 0.3], [1, 0])); set('hot', keys(t, [0, 0], [0.4, 1.0], [0.56, 1.4], [1, 0])); for (let i = 1; i <= 5; i++) { const q = t - i * 0.018; set(`tp${i}`, keys(q, [0, 0], [0.14, 0.08], [0.4, i < 3 ? 0.42 : 0.12], [0.55, -0.12], [0.63, 0.2], [0.8, -0.03], [1, 0])); }
    } else if (a === 'charge') {
      const w = keys(t, [0, 0], [0.16, 1], [0.24, 1], [0.32, 0]), run = keys(t, [0.24, 0], [0.32, 1], [0.86, 1], [0.95, 0]); set('z', -0.22 * w); set('y', -0.16 * w - 0.08 * run); set('pitch', 0.1 * w + 0.07 * run + keys(t, [0.84, 0], [0.91, -0.16], [1, 0])); set('nP', 0.34 * w + 0.3 * run); set('hP', 0.12 * w + 0.12 * run); set('jaw', 0.3 * w + 0.12 * run); const paw = t < 0.25 ? Math.max(0, Math.sin(t * 50)) * w : 0; set('ffyR', 0.34 * paw); set('ffz', -0.12 * w); set('hR', 0.1 * Math.sin(t * 50) * w); set('hot', w * 1.0 + run * 0.7); set('fire', w * 0.8 + run); set('roll', Math.sin(t * 90) * 0.015 * run); for (let i = 1; i <= 5; i++) set(`tp${i}`, 0.14 * w + 0.07 * run);
    } else if (a === 'stagger') {
      set('y', keys(t, [0, 0], [0.12, 0.05], [0.32, -0.24], [0.7, -0.21], [1, 0])); set('z', keys(t, [0, 0], [0.12, -0.3], [0.7, -0.22], [1, 0])); set('pitch', keys(t, [0, 0], [0.1, -0.2], [0.34, 0.2], [0.72, 0.16], [1, 0])); set('roll', keys(t, [0, 0], [0.12, 0.16], [0.36, -0.12], [0.55, 0.06], [0.75, -0.04], [1, 0])); set('nP', keys(t, [0, 0], [0.09, -0.5], [0.36, 0.16], [0.72, 0.13], [1, 0])); set('nY', keys(t, [0, 0], [0.12, 0.35], [0.36, -0.3], [0.55, 0.22], [0.75, -0.12], [1, 0])); set('hR', keys(t, [0, 0], [0.12, 0.4], [0.36, -0.3], [0.6, 0.15], [1, 0])); set('jaw', keys(t, [0, 0], [0.08, 0.7], [0.36, 0.35], [0.75, 0.4], [1, 0])); set('ffx', keys(t, [0, 0], [0.3, 0.16], [0.8, 0.14], [1, 0])); for (let i = 1; i <= 5; i++) { const q = t - i * 0.03; set(`ty${i}`, keys(q, [0, 0], [0.12, 0.2], [0.35, -0.18], [0.6, 0.08], [1, 0])); set(`tp${i}`, keys(q, [0, 0], [0.12, 0.22], [0.36, -0.06], [1, 0])); }
    } else if (a === 'shellBreak') {
      const sh = keys(t, [0.24, 0], [0.32, 1], [0.7, 0.35], [0.9, 0]) * Math.sin(t * 60); set('y', keys(t, [0, 0], [0.2, -0.34], [0.26, -0.36], [0.36, 0.18], [0.5, -0.12], [1, 0])); set('pitch', keys(t, [0, 0], [0.22, 0.12], [0.36, -0.36], [0.5, -0.1], [0.7, -0.12], [1, 0])); set('roll', sh * 0.12); set('nP', keys(t, [0, 0], [0.22, 0.12], [0.36, -0.7], [0.66, -0.55], [1, 0])); set('nY', sh * 0.25); set('hR', sh * 0.25); set('jaw', keys(t, [0, 0], [0.24, 0], [0.34, 1.0], [0.7, 0.9], [1, 0])); set('hot', keys(t, [0, 0], [0.24, 2], [0.4, 2], [1, 0.4])); set('fire', keys(t, [0.24, 0], [0.34, 1.2], [1, 0])); set('ffx', keys(t, [0.1, 0], [0.3, 0.16], [1, 0])); const f = keys(t, [0.26, 0], [0.36, 1], [0.48, 0]); set('ffyL', 0.35 * f); set('ffyR', 0.28 * f); for (let i = 1; i <= 5; i++) { const q = t - i * 0.03; set(`tp${i}`, keys(q, [0, 0], [0.22, -0.05], [0.36, 0.3], [0.52, -0.05], [1, 0])); set(`ty${i}`, Math.sin(q * 60) * 0.12 * keys(t, [0.24, 0], [0.34, 1], [0.8, 0])); }
    } else if (a === 'roar') {
      const o = keys(t, [0.18, 0], [0.32, 1], [0.72, 1], [0.92, 0]); set('nP', keys(t, [0, 0], [0.18, 0.3], [0.34, -0.5], [0.72, -0.42], [1, 0])); set('hP', keys(t, [0, 0], [0.2, 0.2], [0.34, -0.15], [1, 0])); set('jaw', o * 1.0); set('pitch', keys(t, [0, 0], [0.18, 0.08], [0.34, -0.14], [0.75, -0.1], [1, 0])); set('y', keys(t, [0, 0], [0.18, -0.12], [0.34, 0.06], [1, 0])); set('hR', Math.sin(t * 48) * 0.06 * o); set('hot', o * 0.9); set('fire', o * 0.7);
    } else if (a === 'death') {
      const d = keys(t, [0, 0], [0.1, 0.05], [0.34, 0.3], [0.5, 1]); set('dead', d); set('y', keys(t, [0, 0], [0.12, 0.12], [0.24, 0.02], [0.46, -0.52], [0.51, -0.44], [0.58, -0.5])); set('z', keys(t, [0, 0], [0.12, -0.3], [0.46, 0.05])); set('pitch', keys(t, [0, 0], [0.12, -0.3], [0.3, 0.12], [0.46, 0.05], [0.58, 0.02])); set('roll', keys(t, [0, 0], [0.12, 0.1], [0.26, -0.12], [0.5, 0.52], [0.58, 0.6], [0.7, 0.54])); const lf = keys(t, [0.34, 0], [0.54, 1.1], [0.66, 0.9], [0.78, 1]); set('ffyL', 0.5 * lf); set('rfy', 0.34 * lf); set('nP', keys(t, [0, 0], [0.12, -0.75], [0.28, -0.6], [0.5, 0.05], [0.58, 0.4], [0.64, 0.3], [0.7, 0.36])); set('nY', keys(t, [0, 0], [0.12, 0.2], [0.28, -0.3], [0.58, 0.32], [1, 0.34])); set('hR', keys(t, [0, 0], [0.12, 0.3], [0.28, -0.3], [0.6, -0.1])); set('hP', keys(t, [0.45, 0], [0.62, -0.1])); set('jaw', keys(t, [0, 0], [0.1, 1.1], [0.3, 0.9], [0.55, 0.3], [0.7, 0.42])); set('ffx', keys(t, [0.1, 0], [0.48, 0.42])); set('rfx', keys(t, [0.1, 0], [0.48, 0.34])); set('ffz', keys(t, [0.2, 0], [0.5, 0.2])); set('hot', keys(t, [0, 0], [0.12, 2], [0.35, 1.5], [0.8, -0.75], [1, -0.86])); set('fire', keys(t, [0, 0], [0.12, 1], [0.6, 0.2], [0.9, -1]));
      for (let i = 1; i <= 5; i++) { const q = t - i * 0.02; set(`tp${i}`, keys(q, [0, 0], [0.12, 0.3], [0.3, 0.1], [0.46, 0.06], [0.54, i === 1 ? -0.02 : -0.05])); set(`ty${i}`, keys(q, [0, 0], [0.14, -0.2], [0.32, 0.25], [0.55, -0.16])); }
    }
  }

  const rig = { root, mesh, bones: B, mats: [m.skin, m.shell, m.bone, m.iron], radius: 1.35, height: 2.4, hits, sockets, marks: { tail: 0.555, sweep: [0.49, 0.62], charge: 0.28, slam: 0.55, shellBreak: 0.3 }, durations: { tail: 1.9, charge: 2.6, slam: 1.7, stagger: 1.7, shellBreak: 1.5, roar: 1.6, death: 2.8 }, gibs: gibs(M), eyes: m.eyes, onStep: null, shellIntact: true };
  rig.breakShell = () => {
    if (broken) return []; broken = true; rig.shellIntact = false; m.shell.visible = false; for (const h of hits) if (h.part === 'shell') h.part = 'weak'; M.debris.userData.u.uHeat.value = 0.35; root.updateMatrixWorld(true); const mtx = new THREE.Matrix4(), inv = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), ss = new THREE.Vector3();
    return plates.map((p) => { inv.makeTranslation(-B[p.bone].userData.model.x, -B[p.bone].userData.model.y, -B[p.bone].userData.model.z); mtx.compose(p.pos, p.quat, one).premultiply(inv).premultiply(B[p.bone].matrixWorld); const position = new THREE.Vector3(), quaternion = new THREE.Quaternion(); mtx.decompose(position, quaternion, ss); return { geometry: p.geometry, material: M.debris, position, quaternion, size: p.size }; });
  };
  rig.update = (dt, p) => {
    const a = p.action, t = p.t || 0, cut = a !== act || (a && t < lt - 0.2); P.begin(); if (a) pose(a, t); if (cut) { const y = out[C.yaw]; out[C.yaw] = Math.atan2(Math.sin(y), Math.cos(y)); } act = a; lt = t; P.end(dt, cut, a === 'death' ? 12 : 9); const o = out, live = 1 - o[C.dead], T = p.time;
    const yaw = o[C.yaw], spin = Math.abs(yaw) > 0.02; gait.update(dt, a === 'death' ? 0 : p.strafe || 0, a === 'death' ? 0 : p.speed || 0, a === 'death' ? 0 : p.turn || 0); const mv = gait.move * live, ph = gait.phase * Math.PI * 2, run = clamp(((p.speed || 0) - 4) / 5);
    if (gait.landed && gait.move > 0.2) { bob.v -= 0.35 + run * 0.6; rattle.v += 0.5 + run; if (rig.onStep) for (const f of gait.f) if (f.hit) rig.onStep(f.x, f.z, 0.35 + run * 0.5); } bob.to(0, dt); rattle.to(0, dt); hurtK = damp(hurtK, p.hurt || 0, 18, dt); const hs = p.hurtSide || 1, st = p.stun || 0, br = Math.sin(T * 1.7) * live;
    // Body
    const roll = Math.sin(ph) * 0.055 * mv + o[C.roll] + hurtK * 0.05 * hs + Math.sin(T * 2.3) * 0.05 * st, sway = Math.sin(ph) * 0.07 * mv * (1 - run * 0.6);
    B.root.rotation.y = yaw; B.root.position.set(Math.sin(yaw) * 0.7, 0, -0.7 + Math.cos(yaw) * 0.7 + o[C.lean]); B.hips.position.set(sway, 1.3 + bob.x + br * 0.012 + o[C.y] + Math.cos(ph * 2) * 0.022 * mv - run * 0.05, -0.7 + o[C.z] - hurtK * 0.08);
    B.hips.rotation.set(o[C.pitch] + Math.sin(ph * 2 + 0.6) * (0.012 + 0.05 * run) * mv, Math.sin(ph + 0.4) * 0.05 * mv, roll); B.chest.rotation.set(o[C.chP] - Math.sin(ph * 2) * 0.03 * run * mv + br * 0.008, o[C.chY] - Math.sin(ph + 0.4) * 0.09 * mv, o[C.chR] - roll * 0.35);
    aim = damp(aim, clamp(p.aimYaw || 0, -0.8, 0.8) * live, 6, dt); aimP = damp(aimP, clamp(p.aimPitch || 0, -0.5, 0.5) * live, 6, dt); const hl = hd.to(-(p.turn || 0) * 0.1 + bob.v * 0.05, dt);
    B.neck.rotation.set(o[C.nP] * 0.6 - aimP * 0.5 + 0.06 * Math.sin(ph * 2 + 0.9) * mv + br * 0.02 + st * 0.2 - o[C.pitch] * 0.3, o[C.nY] * 0.55 + aim * 0.5 + Math.sin(ph + 0.9) * 0.05 * mv + Math.sin(T * 1.9) * 0.18 * st, o[C.hR] * 0.4 - roll * 0.4);
    B.head.rotation.set(o[C.nP] * 0.4 + o[C.hP] - aimP * 0.5 - bob.x * 0.8 + hurtK * 0.12, o[C.nY] * 0.45 + o[C.hY] + aim * 0.5 + hl + hurtK * 0.2 * hs, o[C.hR] * 0.6 + Math.sin(T * 1.9 + 1) * 0.12 * st - roll * 0.3); B.jaw.rotation.x = -0.18 + o[C.jaw] * 0.62 + 0.03 * br + hurtK * 0.2 + 0.1 * st + Math.abs(bob.x) * 0.8;
    // Tail: every joint lags the one before it
    for (let i = 0; i < 5; i++) { const lag = tl[i].to((p.turn || 0) * 0.09 * (1 + i * 0.25) + Math.sin(ph - 0.5 - i * 0.5) * 0.07 * mv + Math.sin(T * 0.9 - i * 0.6) * 0.05 * live, dt); B[TAIL[i]].rotation.set(o[C[`tp${i + 1}`]] + (0.05 + 0.03 * Math.sin(T * 1.3 - i * 0.5)) * live * (i < 3 ? 1 : 0.2) + bob.x * 0.5 * (i + 1) * 0.3, o[C[`ty${i + 1}`]] + lag, i === 4 ? lag * 0.6 : 0); }
    // Feet
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i < 4; i++) { const f = gait.f[i], front = i < 2, sx = i % 2 ? -1 : 1; let x = f.x, z = f.z, y = f.y * live; if (front) { x += sx * o[C.ffx]; z += o[C.ffz]; y += i ? o[C.ffyR] : o[C.ffyL]; } else { x += sx * o[C.rfx]; z += o[C.rfz]; y += o[C.rfy] * (o[C.dead] > 0.01 && i === 3 ? 0 : 1); } y = Math.max(0, y); const zz = z + 0.7; F.set(x * cy + zz * sy, 0.13 + y, -0.7 + o[C.lean] - x * sy + zz * cy); const sw = f.u >= 0 ? Math.sin(f.u * Math.PI) * mv : 0, off = clamp(y * 1.2, 0, 1), roll2 = Math.max(0, f.tr) * mv; const mp = roll2 * 0.35 + sw * 0.5 + off * (front ? 0.7 : 0.5);
      e.set(mp, yaw + f.yaw, 0); qm.setFromEuler(e); e.set(roll2 * 0.1 + sw * 0.55 * (f.u < 0.6 ? 1 : -0.5) + off * 0.5, yaw + f.yaw, 0); qf.setFromEuler(e); legs[i].solve(F, qm, qf, front ? 0.25 * sx * (1 + 3 * o[C.dead]) : 0.15 * sx * (1 + 4 * o[C.dead])); }
    // Light
    const dis = U.skin.uDissolve.value, heat = Math.max(U.shell.uHeat.value, broken ? 0.6 : 0), hot = Math.max(0.05, 1 + o[C.hot] + heat * 0.8), fade = clamp(1 - dis * 1.6); U.skin.uCrack.value = damp(U.skin.uCrack.value, (broken ? 1.15 : 0.62 + heat * 0.35) + clamp(o[C.belly], 0, 1.6) * 0.5, 9, dt); U.skin.uHot.value = hot * (broken ? 1.35 : 1); U.skin.uBounceA.value.setRGB(1, 0.16, 0.015).multiplyScalar(0.12 + o[C.belly] * 0.42);
    tele = damp(tele, p.telegraph || 0, 16, dt); U.bone.uTele.value = tele * (0.75 + 0.25 * Math.sin(T * 26)); U.bone.uHot.value = hot * (1 - tele); m.eyes.color.setScalar(Math.max(0, 1 + o[C.hot] * 0.5 - o[C.dead] * 0.94) * (0.9 + 0.1 * Math.sin(T * 9)) * fade); m.eyes.visible = dis < 0.5; m.shell.visible = !broken;
    setFire(fm, (broken ? 0 : clamp(0.75 + heat + o[C.fire] * 0.8, 0, 1.7)) * fade * (1 - o[C.dead]), broken ? clamp(1 + o[C.fire] * 0.5, 0, 1.6) * fade * (1 - o[C.dead] * 0.8) : 0, clamp(o[C.fire] * 1.1, 0, 1.3) * fade * (1 - o[C.dead]), tele * fade); extras[0].visible = fade > 0.02 && dis < 0.6; fm.uniforms.uLean.value.set(-Math.sin(root.rotation.y), 0, -Math.cos(root.rotation.y)).multiplyScalar(clamp((p.speed || 0) * 0.09, -0.6, 0.9));
  };
  rig.dispose = () => { for (const k in m) m[k].dispose(); fm.dispose(); mesh.skeleton.dispose(); };
  woundRig(rig, [m.skin, m.bone], ['neck', 'head', 'tail1', 'tail2', 'tail3'], { r: 0.13, max: 0.34, kick: 6 });
  return rig;
}
let gb = null;
function gibs(M) {
  if (gb) return gb; const pl = scute(0.42, 0.4, 0.16, 11); const c = (g) => { g.computeBoundingBox(); g.translate(...g.boundingBox.getCenter(new THREE.Vector3()).negate().toArray()); return g; };
  return (gb = [{ geometry: skull(), material: M.bone, size: 0.55 }, { geometry: c(weather(horn([[0, 0, 0], [0.42, 0.14, -0.03], [0.66, 0.06, 0.3], [0.5, -0.1, 0.85]], [0.18, 0.16, 0.12, 0.004], { sides: 8, segs: 12, ridges: 0.13 }), BONE)), material: M.bone, size: 0.5 }, { geometry: meat(), material: M.skin, size: 0.6 }, { geometry: c(meat().clone().scale(0.6, 0.6, 1.1)), material: M.skin, size: 0.5 }, { geometry: c(weather(pl, OBS, { amt: 0.5 })), material: M.debris, size: 0.42 }, { geometry: c(weather(shard([0.4, 0.14, 0.3], { seed: 8 }), OBS)), material: M.debris, size: 0.4 }, { geometry: c(weather(turned([[0, 0.02], [0, 0.3], [0.1, 0.32], [0.4, 0.26], [0.46, 0.28], [0.47, 0.02]], 9), IRON, { rust: RUST })), material: M.iron, size: 0.35 }]);
}
