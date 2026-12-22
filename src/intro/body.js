// What you see of yourself: fossil arms, the plates that slam onto them, shield and gun. Lives in its own viewmodel scene (camera at the origin, looking -Z).
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { createArm, HANDS } from '../weapons/arms.js';
import { createShield } from '../weapons/shield.js';
import { createJawbreaker } from '../weapons/guns.js';
import { mats, paintGeo, mixHex } from '../weapons/mats.js';
import { horn, merge } from '../sculpt/parts.js';
import { fbm3, noise3, clamp, lerp, smoothstep, ease } from '../core/util.js';

const D = Math.PI / 180, V = (a) => new THREE.Vector3(...a), Q = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D, r[1] * D, r[2] * D, 'YXZ'));
/** Splits a built arm into bare fossil flesh and loose armour pieces that can fly in and lock on. */
function strip(arm, M, bare, own) {
  const mesh = arm.root.children.find((o) => o.isSkinnedMesh), g = mesh.geometry, mat = mesh.material, si = g.attributes.skinIndex, idx = g.index.array, bones = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses, pieces = [];
  const slotOf = (m) => Object.keys(M).find((k) => M[k] === m);
  const flesh = g.clone(); own.push(flesh); const c = flesh.attributes.color, p = flesh.attributes.position, C = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = c.getX(i) + c.getY(i) + c.getZ(i), hand = smoothstep(-0.3, -0.42, z); if (hand <= 0) continue; const st = noise3(z * 60 + fbm3(x * 14, y * 14, z * 14, 3) * 5, x * 9, y * 9) * 0.5 + 0.5, n = fbm3(x * 26, y * 26, z * 26, 3); mixHex(C, 0x2b2220, 0xb59c78, st * 0.55 + n * 0.8 + 0.2); C.multiplyScalar(clamp(0.35 + l * 3.4, 0.3, 1.05)); c.setXYZ(i, lerp(c.getX(i), C.r, hand), lerp(c.getY(i), C.g, hand), lerp(c.getZ(i), C.b, hand)); }
  for (const gr of g.groups) { const slot = slotOf(mat[gr.materialIndex]); if (slot === 'skin' || slot === 'scar') continue; const by = new Map(); for (let i = gr.start; i < gr.start + gr.count; i += 3) { const b = si.getX(idx[i]); if (!by.has(b)) by.set(b, []); by.get(b).push(idx[i], idx[i + 1], idx[i + 2]); }
    for (const [b, list] of by) { const n = list.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); list.forEach((v, k) => { for (let j = 0; j < 3; j++) { pos[k * 3 + j] = g.attributes.position.array[v * 3 + j]; nor[k * 3 + j] = g.attributes.normal.array[v * 3 + j]; col[k * 3 + j] = g.attributes.color.array[v * 3 + j]; } }); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.applyMatrix4(inv[b]); own.push(pg); const o = new THREE.Mesh(pg, M[slot]); o.frustumCulled = false; bones[b].add(o); pieces.push({ o, bone: bones[b].name, slot }); } }
  // the ember under the ammonite must not float on the bare arm
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - 0.012, p.getY(i) - 0.094, p.getZ(i) + 0.318) < 0.0185) p.setXYZ(i, 0, 0, -0.3);
  // bare fossil finger bones, hidden one by one as the plates close over them
  const bony = (len, r, tip) => { const g = [horn([[0, 0, 0.006], [0, 0.003, -len * 0.5], [0, 0, -len]], (t) => r * (0.74 + 0.42 * Math.exp(-(((t - 0.03) / 0.2) ** 2)) + 0.36 * Math.exp(-(((t - 0.95) / 0.2) ** 2))), { sides: 10, segs: 12 })]; if (tip) g.push(horn([[0, r * 0.45, -len * 0.55], [0, r * 0.75, -len * 1.05], [0, -r * 0.1, -len * 1.6]], [r * 0.7, r * 0.62, 0.001], { sides: 8, segs: 7, flat: 0.7 })); return paintGeo(merge(g), (x, y, z, nx, ny, nz, cc) => { const s = noise3(z * 170, x * 30, y * 30) * 0.5 + 0.5; return mixHex(cc, 0x35291f, 0xcbb48c, 0.3 + s * 0.4 + fbm3(x * 60, y * 60, z * 60, 2) * 0.7); }); };
  const named = Object.fromEntries(bones.map((b) => [b.name, b])), bareBones = []; for (const [f, r] of [['f0', 0.021], ['f1', 0.022], ['f2', 0.0215], ['f3', 0.0185], ['t', 0.025]]) ['a', 'b', 'c'].forEach((s, i) => { const b = named[f + s], n = named[f + 'abc'[i + 1]], v = n ? n.userData.rest : null, len = v ? v.length() : 0.04, bg = bony(len, r * (1 - i * 0.1), !v); if (v) bg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), v.clone().normalize())); own.push(bg); const o = new THREE.Mesh(bg, bare); o.frustumCulled = false; b.add(o); bareBones.push({ o, f }); }); pieces.bare = bareBones;
  const off = new THREE.MeshBasicMaterial({ visible: false }); own.push(off); mesh.geometry = flesh; mesh.material = mat.map((m) => { const s = slotOf(m); return s === 'skin' ? bare : s === 'scar' ? m : off; }); return pieces;
}

const HOLD = { L: { p: V([-0.27, -0.37, -0.98]), q: Q([10, -42, -26]) }, G: { p: V([0.3, -0.3, -0.76]), q: Q([3, 9, 5]), e: V([0.78, -0.56, -0.42]) } };
const qRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), GRIP = V([0, -0.055, 0.012]), PALM = V([0, -0.046, -0.108]);
export function createBody() {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.01, 20), rig = new THREE.Group(), own = [], M = mats('vm'); scene.add(rig);
  const bare = painted({ tex: 'stone', space: 'object', scale: 2.3, rough: 0.62, bump: 1.0, contrast: 0.7, rim: 0.7, glow: { color: 0xff6a14, amount: 0.16, pulse: 0.5 } }); own.push(bare);
  const armL = createArm('L'), armR = createArm('R'); rig.add(armL.root, armR.root); const PL = strip(armL, M, bare, own), PR = strip(armR, M, bare, own);
  const shield = createShield('vm'), mount = new THREE.Group(), hold = new THREE.Group(); mount.position.set(0, 0.135, -0.1); mount.rotation.x = -Math.PI / 2; hold.scale.setScalar(0.86); hold.rotation.z = 0.6; mount.add(hold); armL.bones.fore.add(mount); const gun = createJawbreaker('vm'), gunRoot = new THREE.Group(); rig.add(gunRoot);
  // lights: forge from low left, eclipse ahead, soft fill, moon from the pool
  const L = { hemi: new THREE.HemisphereLight(0x5a4448, 0x3a1408, 0.5), forge: new THREE.DirectionalLight(0xff6a28, 0), front: new THREE.DirectionalLight(0xff9a58, 0), fill: new THREE.DirectionalLight(0xffe2c8, 0), moon: new THREE.DirectionalLight(0x98a8ff, 0), slam: new THREE.PointLight(0xffa050, 0, 3, 1.6) }; L.forge.position.set(-1.2, 0.1, -0.2); L.front.position.set(0.15, 0.5, -1); L.fill.position.set(0.4, 1.2, 0.9); L.moon.position.set(0.8, -0.3, 0.4); scene.add(...Object.values(L));
  // armour schedule: [pieces, time offset (s), from direction in bone space]
  const pick = (A, bone, slots) => A.filter((p) => (typeof bone === 'string' ? p.bone === bone : bone.test(p.bone)) && slots.includes(p.slot)); const steps = [], put = (at, dur, from, spin, list) => { if (list.length) steps.push({ at, dur, from: V(from), spin, list }); };
  put(0.0, 0.42, [0.05, 0.9, 0.35], 1.4, pick(PL, 'fore', ['fossil'])); put(0.62, 0.36, [-0.05, 0.9, 0.35], -1.4, pick(PR, 'fore', ['fossil'])); for (const [A, s, t0] of [[PL, 1, 1.12], [PR, -1, 1.34]]) { put(t0, 0.26, [s * 0.7, 0.35, 0], s * 2.2, pick(A, 'fore', ['iron', 'leather'])); put(t0 + 0.42, 0.22, [s * 0.42, 0.16, -0.12], 0.8, pick(A, 'hand', ['fossil', 'iron'])); for (let i = 0; i < 5; i++) put(t0 + 0.78 + i * 0.075, 0.17, [0, 0.3, -0.12], 1.2, pick(A, i < 4 ? new RegExp(`^f${i}`) : /^t[abc]/, ['fossil', 'iron'])); }
  const SLAMS = [[0.42, 1], [0.98, 1], [1.38, 0.45], [1.6, 0.45], [1.78, 0.55], [2.0, 0.55], [2.44, 0.6]]; // [seconds, strength]
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), hq = new THREE.Quaternion(), fq = new THREE.Quaternion(), wrist = new THREE.Vector3(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), m1 = new THREE.Matrix4(), shL = V([-0.62, -0.72, 0.05]), shR = V([0.66, -0.72, 0.1]), q1 = new THREE.Quaternion();
  const B = { scene, camera, rig, L, shield, gun, gunRoot, hold, armL, armR, bare, steps, SLAMS, HOLD, Q, V, HANDS,
    /** t: seconds since the armour sequence began (negative = bare, large = fully armoured). */
    armour(t) { for (const [A, t0] of [[PL, 1.12], [PR, 1.34]]) for (const q of A.bare) q.o.visible = t < t0 + 0.78 + (q.f === 't' ? 4 : +q.f[1]) * 0.075 + 0.15; for (const s of steps) { const k = clamp((t - s.at) / s.dur), on = t > s.at; const u = 1 - ease.inCubic(k), r = t > s.at + s.dur ? Math.exp(-(t - s.at - s.dur) * 22) * Math.sin((t - s.at - s.dur) * 70) * 0.012 : 0; for (const p of s.list) { p.o.visible = on; p.o.position.copy(s.from).multiplyScalar(u + r); p.o.rotation.set(s.spin * u, s.spin * 0.6 * u, s.spin * 0.4 * u); } } },
    /** Free hand pose: wrist position and orientations. */
    arm(side, p, q, flex) { const A = side === 'L' ? armL : armR; hq.copy(q); if (flex) hq.multiply(flex); A.solve(p, q, hq, side === 'L' ? shL : shR); },
    /** Right hand closes round the gun held at p, q. elbow: anchor point. */
    grip(p, q, elbow) { gunRoot.position.copy(p); gunRoot.quaternion.copy(q); hq.copy(q).multiply(qRot); wrist.copy(GRIP).applyQuaternion(q).add(p).sub(v1.copy(PALM).applyQuaternion(hq)); ez.copy(elbow).sub(wrist).normalize(); ey.set(0, 1, 0).applyQuaternion(hq); ey.addScaledVector(ez, -ey.dot(ez)).normalize(); ex.crossVectors(ey, ez); fq.setFromRotationMatrix(m1.makeBasis(ex, ey, ez)); armR.solve(wrist, fq, hq, shR); },
    dispose() { own.forEach((o) => o.dispose()); for (const a of [armL, armR]) a.root.traverse((o) => o.skeleton?.dispose()); shield.root.traverse((o) => { if (o.material?.isShaderMaterial) o.material.dispose(); }); } };
  return B;
}
