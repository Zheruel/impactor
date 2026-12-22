// The Impactor, full body: title screen, victory, and every shot of the opening he is seen in.
//   createHero() -> { root, bones, update(dt, { time, pose }), set(a, b, k, time, o), gear(state), ember(k), tris }
// 2.4 m to the top of the helm, faces +Z, feet at y = 0. Geometry is built once and shared by every instance.
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { fbm3, noise3, clamp, smoothstep, lerp } from '../core/util.js';
import { BONES, BI, J, torso, legs, fist, skinPaint, hidePaint } from './form.js';
import { Kit, dress, helm, lowGun, chainLink, ironP, stoneP, leatherP } from './armour.js';
import { Cloth, Chains } from './hang.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;

// ---- the shield, low version of src/weapons2/shield.js: same spiral, same iron. Face +Z, forearm along -Y behind it.
const R0 = 0.288, Bk = 0.052, TAU = Math.PI * 2, TH0 = 2.35, wrapA = (a) => ((a % TAU) + TAU) % TAU;
const outR = (a) => { const t = wrapA(TH0 - a); let r = R0 * Math.exp(-Bk * t) + R0 * (1 - Math.exp(-Bk * TAU)) * smoothstep(TAU - 0.16, TAU, t); r -= 0.03 * Math.exp(-(((t - 1.9) / 0.1) ** 2)) + 0.017 * Math.exp(-(((t - 4.35) / 0.07) ** 2)); return r + noise3(a * 5, 1, 2) * 0.0035; };
const faceH = (x, y) => { const r = Math.max(0.004, Math.hypot(x, y)), a = Math.atan2(y, x), t = wrapA(TH0 - a), w = Math.log(r / R0) / -(Bk * TAU * 2.05) + t / TAU, wh = Math.floor(w), u = w - wh, size = clamp(r / 0.2, 0.25, 1.15), dome = Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.62), ph = ((t + wh * TAU) * 26) / TAU * (1 + wh * 0.16) + 0.55 * Math.sin(u * 2.6), worn = smoothstep(0.09, 0.04, r); const rib = Math.pow(0.5 + 0.5 * Math.cos(ph * TAU), 1.3) * smoothstep(0, 0.22, u) * (1 - worn * 0.8); let h = 0.03 * dome * size + rib * 0.0088 * size * (0.35 + 0.65 * dome) + 0.036 * Math.exp(-((r / 0.066) ** 2)) + 0.018 * (1 - (r / 0.34) ** 2); h -= 0.013 * smoothstep(0.03, 0, outR(a) - r); const sp = noise3(x * 9 + 3, y * 9, 1); return sp > 0.38 ? h - Math.min(0.007, (sp - 0.38) * 0.07) : h; };
function lowShield() {
  const out = {}, NA = 92, NR = 20, P = [], X = [], C = [], grid = (na, nr, fn, slot, col) => { const p = [], x = [], c = []; for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const q = fn(i / na, j / nr); p.push(...q); c.push(...col(...q)); } for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i; x.push(a, a + na + 1, a + 1, a + 1, a + na + 1, a + na + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(x); g.computeVertexNormals(); (out[slot] ||= []).push(g); };
  void P; void X; void C; const cc = new THREE.Color(), tone = (f) => (x, y, z) => { f(x, y, z, 0, 0, 1, cc); return [cc.r, cc.g, cc.b]; }, ir = ironP(1), fos = (x, y) => { const n = fbm3(x * 11, y * 11, 4, 3), t = noise3(x * 6 + 8, y * 6, 3), k = t > 0.05 ? Math.min(0.75, (t - 0.05) * 1.8) : 0, h = faceH(x, y), low = clamp((h - 0.02) * 40, 0.45, 1); return [lerp(0.13 + n * 0.07, 0.062, k) * low, lerp(0.112 + n * 0.062, 0.058, k) * low, lerp(0.088 + n * 0.05, 0.054, k) * low]; };
  grid(NA, NR, (u, v) => { const a = u * TAU, r = outR(a) * Math.pow(v, 0.85), x = Math.cos(a) * r, y = Math.sin(a) * r; return [x, y, 0.012 + faceH(x, y)]; }, 'stone', fos);
  grid(72, 7, (u, v) => { const a = u * TAU, o = outR(a), S = [[-0.021, 0.05], [-0.004, 0.049], [0.004, 0.04], [0.006, 0.0], [0.004, -0.02], [-0.02, -0.022], [-0.03, -0.02], [-0.2, -0.02]][Math.round(v * 7)], broke = Math.abs(wrapA(TH0 - a) - 1.9) < 0.14 || Math.abs(wrapA(TH0 - a) - 4.45) < 0.2 ? 0.985 : 1, r = Math.max(0.01, (o + S[0]) * broke); return [Math.cos(a) * r, Math.sin(a) * r, S[1] - (o < 0.26 ? 0.004 : 0)]; }, 'iron', tone(ir));
  grid(40, 1, (u, v) => { const a = u * TAU, r = v ? 0.24 : 0.0; return [Math.cos(a) * r, Math.sin(a) * r, -0.021]; }, 'wood', () => [0.045, 0.026, 0.016]);
  for (const [t, len, w] of [[0.62, 0.118, 0.046], [2.65, 0.095, 0.04], [3.75, 0.1, 0.038], [5.25, 0.1, 0.044], [0.02, 0.1, 0.09]]) { const a = TH0 - t, c = Math.cos(a), s = Math.sin(a), o = outR(a) + 0.003; grid(4, 5, (u, v) => { const r = o - v * len, q = (0.5 - u) * w * (1 - v * 0.6), x = c * r - s * q, y = s * r + c * q; return [x, y, 0.012 + Math.max(faceH(x, y), faceH(x * 0.98, y * 0.98)) + 0.006]; }, 'iron', tone(ironP(1.15))); }
  grid(28, 3, (u, v) => { const a = u * TAU, i = Math.round(v * 3), r = 0.07 + [-0.0085, -0.006, 0.006, 0.0095][i], h = [0, 0.009, 0.009, 0][i]; return [Math.cos(a) * r, Math.sin(a) * r, 0.026 + faceH(Math.cos(a) * 0.07, Math.sin(a) * 0.07) * 0.6 + h]; }, 'iron', tone(ironP(0.8)));
  return out;
}

const mats = () => { const O = (o) => painted({ space: 'object', rim: 0.5, ...o }); return {
  skin: O({ tex: 'skin', scale: 2.1, rough: 0.72, bump: 0.85, film: 0.42, native: 0.12, wear: 0 }), hide: O({ tex: 'skin', scale: 1.5, rough: 0.9, bump: 1.1, film: 0.35, native: 0.1, wear: 0.15 }), iron: O({ tex: 'iron', scale: 1.5, rough: 0.84, metal: 0.62, bump: 1, film: 0.45, wear: 0.9, native: 0.1, contrast: 1.15 }),
  stone: O({ tex: 'rock', scale: 1.7, rough: 0.84, bump: 0.9, film: 0.4, wear: 0.55, native: 0.12, contrast: 1.1 }), leather: O({ tex: 'skin', scale: 2.6, rough: 0.72, bump: 1, film: 0.4, native: 0.1, wear: 0.4 }), wood: O({ tex: 'bark', scale: 1.6, rough: 0.75, bump: 0.7, film: 0.35, native: 0.1, wear: 0.4 }),
  cloth: O({ tex: 'skin', scale: 3.4, rough: 0.98, bump: 1.2, film: 0.45, native: 0.05, wear: 0, opts: { side: THREE.DoubleSide, shadowSide: THREE.DoubleSide, alphaTest: 0.5 } }), void: new THREE.MeshBasicMaterial({ color: 0 }), ember: new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) }; };

let cache = null;
/** Geometry for every hero. Heavy: about a second. */
export function heroGeometry() {
  if (cache) return cache; const t0 = performance.now(), K = new Kit(), T = torso(), L = legs(); K.skin('skin', T.build({ paint: skinPaint(T.scars) }).geometry); K.skin('hide', L.build({ paint: hidePaint }).geometry); for (const [x, n] of [[1, 'L'], [-1, 'R']]) K.skin('skin', fist(x, n).build({ paint: skinPaint([]) }).geometry);
  dress(K, T, L); helm(K); const body = K.build(), pack = (set) => { const k = new Kit(); for (const s in set) for (const e of set[s]) Array.isArray(e) ? k.add(s, 'pelvis', e[0], e[1]) : k.add(s, 'pelvis', e); const g = k.build(); for (const s in g) { g[s].deleteAttribute('skinIndex'); g[s].deleteAttribute('skinWeight'); } return g; };
  cache = { body, gun: pack(lowGun()), shield: pack(lowShield()), link: chainLink(), M: mats(), ms: 0 }; { const l = cache.link, n = l.attributes.position.count, c = new Float32Array(n * 3), cc = new THREE.Color(), f = ironP(0.95); for (let i = 0; i < n; i++) { f(l.attributes.position.getX(i), l.attributes.position.getY(i), l.attributes.position.getZ(i), 0, 0, 1, cc); c.set([cc.r, cc.g, cc.b], i * 3); } l.setAttribute('color', new THREE.BufferAttribute(c, 3)); } cache.ms = performance.now() - t0; return cache;
}
const meshes = (set, M) => { const g = new THREE.Group(); for (const k in set) { const m = new THREE.Mesh(set[k], M[k]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); } return g; };
/** World props in the hero's look, for racks and machines. */
export const gunProp = () => { const c = heroGeometry(); return meshes(c.gun, c.M); };
export const shieldProp = () => { const c = heroGeometry(); return meshes(c.shield, c.M); };

// ---- poses. Hands and feet are wrist / ankle targets in model space; own left is +X. pel: offset and rotation. r: roll of the forearm.
const { S, E, W, HIP, KNEE, ANK } = J;
export const POSES = {
  title: { pel: [0.03, -0.055, 0, 0.02, 0.16, 0.03], spine: [0.05, 0.03, -0.02], chest: [0.06, 0.03, -0.03], neck: [0.05, -0.06, 0], head: [0.1, -0.12, 0.02], hL: [0.64, 1.23, 0.3], pL: [0.8, 0.1, -0.9], rL: 0.5, hR: [-0.62, 1.1, 0.13], pR: [-0.7, 0, -0.9], rR: 0.05, fL: [0.3, 0, 0.17, 0.34, 0], fR: [-0.27, 0, -0.14, -0.5, 0], wind: [0.16, 0, -0.22] },
  victory: { pel: [-0.02, -0.03, 0, 0.0, -0.06, -0.02], spine: [0.02, 0, 0.01], chest: [-0.02, 0, 0.02], neck: [0, 0, 0], head: [-0.06, 0.12, 0], hL: [0.72, 1.16, 0.12], pL: [0.8, 0.1, -0.9], rL: 0.2, hR: [-0.56, 1.72, 0.27], pR: [-0.9, -0.6, -0.2], rR: -0.4, fL: [0.31, 0, 0.05, 0.4, 0], fR: [-0.3, 0, 0.0, -0.42, 0], wind: [0.3, 0.05, -0.3] },
  stand: { pel: [0, -0.02, 0, 0, 0, 0], spine: [0.02, 0, 0], chest: [0.02, 0, 0], neck: [0.02, 0, 0], head: [0.04, 0, 0], hL: [0.66, 1.17, 0.18], pL: [0.8, 0.1, -0.9], rL: 0.3, hR: [-0.64, 1.13, 0.18], pR: [-0.8, 0, -0.9], rR: 0.1, fL: [0.29, 0, 0.05, 0.3, 0], fR: [-0.29, 0, 0.0, -0.3, 0], wind: [0.03, 0, -0.04] },
  /** Chained on the block, spent: arms dragged down and out, head hanging. */
  sit: { pel: [0, -0.5, -0.12, -0.12, 0, 0], spine: [0.26, 0, 0.02], chest: [0.28, 0.03, 0.03], neck: [0.3, 0.04, 0], head: [0.36, 0.08, 0.05], hL: [0.62, 0.68, 0.3], pL: [0.9, 0.3, -0.4], rL: 0.2, hR: [-0.64, 0.64, 0.26], pR: [-0.9, 0.3, -0.4], rR: 0.1, fL: [0.3, 0, 0.36, 0.3, 0], fR: [-0.33, 0, 0.3, -0.4, 0], wind: [0, 0, 0] },
  wake: { pel: [0, -0.5, -0.12, -0.06, 0, 0], spine: [0.12, 0, 0], chest: [0.12, 0, 0], neck: [0.08, 0, 0], head: [-0.04, 0.02, 0], hL: [0.66, 0.78, 0.36], pL: [0.9, 0.3, -0.4], rL: 0.2, hR: [-0.68, 0.75, 0.34], pR: [-0.9, 0.3, -0.4], rR: 0.1, fL: [0.3, 0, 0.36, 0.3, 0], fR: [-0.33, 0, 0.3, -0.4, 0], wind: [0, 0, 0] },
  /** Arms held out while the plates close on him. */
  braced: { pel: [0, -0.5, -0.12, -0.04, 0, 0], spine: [0.0, 0, 0], chest: [-0.06, 0, 0], neck: [0.02, 0, 0], head: [0.0, 0, 0], hL: [0.86, 1.06, 0.3], pL: [0.8, -0.4, -0.7], rL: 0, hR: [-0.86, 1.04, 0.3], pR: [-0.8, -0.4, -0.7], rR: 0, fL: [0.3, 0, 0.36, 0.3, 0], fR: [-0.33, 0, 0.3, -0.4, 0], wind: [0, 0, 0] },
  /** One knee down behind the shield: the round in its shell. */
  kneel: { pel: [0, -0.5, -0.1, 0.3, 0.1, 0], spine: [0.22, 0, 0], chest: [0.24, 0, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0], hL: [0.1, 1.12, 0.62], pL: [0.9, -0.5, 0], rL: 1.2, hR: [-0.46, 0.78, 0.36], pR: [-0.8, 0.2, -0.7], rR: 0, fL: [0.24, 0, 0.42, 0.1, 0], fR: [-0.24, 0.06, -0.52, -0.1, 0.9], kR: [-0.2, -0.6, 1], wind: [0, 0, 0] },
  /** Falling, curled behind the shield, seen from outside. */
  dart: { pel: [0, 0.12, -0.05, -0.15, 0, 0], spine: [0.1, 0, 0], chest: [0.16, 0, 0], neck: [-0.2, 0, 0], head: [-0.3, 0, 0], hL: [0.08, 1.5, 0.62], pL: [0.9, -0.6, 0], rL: 1.2, hR: [-0.42, 1.12, -0.05], pR: [-0.8, 0.2, -0.7], rR: 0, fL: [0.17, 0.12, -0.3, 0.1, 0.9], fR: [-0.18, 0.05, -0.42, -0.1, 0.9], wind: [0, 1.6, -0.5] },
};
const clone = (p) => JSON.parse(JSON.stringify(p)), mixPose = (o, a, b, k) => { for (const n in a) { const B = b[n]; if (Array.isArray(a[n])) for (let i = 0; i < a[n].length; i++) o[n][i] = lerp(a[n][i], B ? B[i] : a[n][i], k); else o[n] = lerp(a[n], B ?? a[n], k); } return o; };

export function createHero() {
  const G = heroGeometry(), M = G.M, root = new THREE.Group(), man = new THREE.Group(); root.name = 'impactor'; root.add(man); const B = {}, list = BONES.map((b) => { const o = new THREE.Bone(); o.name = b.name; B[b.name] = o; return o; });
  BONES.forEach((b, i) => { const p = b.parent ? BONES[BI[b.parent]].pos : [0, 0, 0]; list[i].position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]); (b.parent ? B[b.parent] : man).add(list[i]); }); root.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), ember = M.ember.clone(); let tris = 0;
  for (const k in G.body) { const m = new THREE.SkinnedMesh(G.body[k], k === 'ember' ? ember : M[k]); m.name = k; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = k !== 'ember' && k !== 'void'; m.receiveShadow = true; if (k === 'ember') m.renderOrder = 5; man.add(m); tris += G.body[k].index.count / 3; }
  const inv = {}; for (const b of BONES) inv[b.name] = new THREE.Matrix4().makeTranslation(-b.pos[0], -b.pos[1], -b.pos[2]); const rest = {}; for (const b of BONES) rest[b.name] = B[b.name].position.clone();
  // gun in the right fist, shield on the left forearm
  const gun = meshes(G.gun, M), shield = meshes(G.shield, M), u = (x) => new V3(x * (W[0] - E[0]), W[1] - E[1], W[2] - E[2]).normalize(), basis = (a, b, c) => new THREE.Matrix4().makeBasis(a, b, c);
  { const d = u(-1), f = new V3(0, 0, 1).addScaledVector(d, -d.z).normalize(), h1 = new V3(0, 0.8, -0.6), h2 = new V3(0, -0.6, -0.8), h3 = new V3().crossVectors(h1, h2), g3 = new V3().crossVectors(f, d); gun.quaternion.setFromRotationMatrix(basis(f, d, g3).multiply(basis(h1, h2, h3).transpose())); const o = new V3(-d.y, d.x, 0).normalize(); if (o.x > 0) o.negate(); gun.scale.setScalar(1.22); const grip = new V3(0, -0.035, 0.025).multiplyScalar(1.22).applyQuaternion(gun.quaternion); gun.position.copy(d).multiplyScalar(0.096).addScaledVector(o, -0.022).sub(grip); B.handR.add(gun); }
  { const d = u(1), o = new V3(-d.y, d.x, 0).normalize(); if (o.x < 0) o.negate(); const y = d.clone().negate(), x = new V3().crossVectors(y, o).normalize(), z = new V3().crossVectors(x, y); shield.quaternion.setFromRotationMatrix(basis(x, y, z)); const sc = 1.5; shield.scale.setScalar(sc); shield.position.copy(d).multiplyScalar(0.21).addScaledVector(z, 0.092 * sc); B.elL.add(shield); }
  for (const k in G.gun) tris += G.gun[k].index.count / 3; for (const k in G.shield) tris += G.shield[k].index.count / 3;
  // cloth and chains
  const arc = (n, a0, a1, r, y, rz = r, z = 0) => Array.from({ length: n }, (_, i) => { const a = lerp(a0, a1, i / (n - 1)); return [Math.sin(a) * r, y + 0.012 * Math.sin(i * 2.1), Math.cos(a) * rz + z]; });
  const cloth = new Cloth([
    { bone: 'pBack', top: [[-0.36, 1.98, -0.2], [-0.2, 2.02, -0.27], [-0.02, 2.0, -0.3], [0.16, 2.03, -0.28], [0.33, 2.02, -0.2]], len: 1.42, out: [0, -1], rows: 7, nu: 30, nv: 34, tear: 0.4, seed: 1 },
    { bone: 'pelvis', top: arc(3, -0.42, 0.36, 0.25, 1.2, 0.205, 0.01), len: 0.66, out: [0, 1], rows: 5, nu: 14, nv: 20, tear: 0.42, seed: 5, color: [0.05, 0.036, 0.027] }, { bone: 'pelvis', top: arc(3, Math.PI - 0.6, Math.PI + 0.6, 0.27, 1.2, 0.22, -0.02), len: 0.74, out: [0, -1], rows: 5, nu: 16, nv: 20, tear: 0.45, seed: 8 },
  ], M.cloth); man.add(cloth.mesh); tris += cloth.tris; const chains = new Chains(G.link, M.iron, 52, 1.45); man.add(chains.mesh); tris += 52 * (G.link.index.count / 3);

  // ---- solver
  const vA = new V3(), vB = new V3(), vC = new V3(), vD = new V3(), vN = new V3(), qA = new Q4(), qB = new Q4(), qC = new Q4(), qP = new Q4(), qW = new Q4(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), m3 = new THREE.Matrix4(), eA = new THREE.Euler(), im = new THREE.Matrix4();
  const frame = (dir, pole, out) => { vC.copy(dir).normalize(); vD.copy(pole).addScaledVector(vC, -pole.dot(vC)).normalize(); vN.crossVectors(vC, vD); return out.setFromRotationMatrix(m2.makeBasis(vN, vC, vD)); };
  const lim = {}; for (const [n, x] of [['L', 1], ['R', -1]]) { const f = (a, b, c, p) => { const s = new V3((b[0] - a[0]) * x, b[1] - a[1], b[2] - a[2]), t = new V3((c[0] - b[0]) * x, c[1] - b[1], c[2] - b[2]); return { a: s.length(), b: t.length(), qa: frame(s, p, new Q4()).invert(), qb: frame(t, p, new Q4()).invert(), axis: t.clone().normalize() }; }; lim[`sh${n}`] = f(S, E, W, new V3(0, 0, -1)); lim[`hip${n}`] = f(HIP, KNEE, ANK, new V3(0, 0, 1)); }
  const local = (o, out) => out.multiplyMatrices(im, o.matrixWorld), tgt = new V3(), pol = new V3();
  /** Two-bone reach. Everything in the space of `man`. */
  const reach = (up, lo, t, pole, roll = 0) => { const R = lim[up], a = B[up], b = B[lo]; a.parent.updateWorldMatrix(true, false); local(a.parent, m1); vA.copy(a.position).applyMatrix4(m1); qP.setFromRotationMatrix(m1.extractRotation(m1)); vB.subVectors(t, vA); const L = Math.min(vB.length(), (R.a + R.b) * 0.9985); vB.normalize(); const p = pol.copy(pole).addScaledVector(vB, -pole.dot(vB)).normalize(), k = (R.a * R.a - R.b * R.b + L * L) / (2 * L), h = Math.sqrt(Math.max(0, R.a * R.a - k * k)); const kn = new V3().copy(vB).multiplyScalar(k).addScaledVector(p, h), fo = new V3().copy(vB).multiplyScalar(L).sub(kn);
    qW.copy(frame(kn, p, qA)).multiply(R.qa); a.quaternion.copy(qP).invert().multiply(qW); qP.copy(qW); qW.copy(frame(fo, p, qA)).multiply(R.qb); if (roll) qW.multiply(qB.setFromAxisAngle(R.axis, roll)); b.quaternion.copy(qP).invert().multiply(qW); return qW; };
  const matrixOf = (name) => { B[name].updateWorldMatrix(true, false); return local(B[name], m3).multiply(inv[name]); }, at = (name, x, y, z, out) => out.set(x, y, z).applyMatrix4(matrixOf(name));
  const cur = clone(POSES.title), wind = new V3(), c0 = new V3(), c1 = new V3(), c2 = new V3(), c3 = new V3(); let glow = 1, last = null; const mB = new THREE.Matrix4(), mI = new THREE.Matrix4();
  /** The cape lies on his back when he bends, and folds on the floor when he is low. */
  const onBack = (v, p) => { if (p.bone === 'pBack') { v.applyMatrix4(mI); const lim = v.y > 1.5 ? -0.3 : lerp(-0.3, -0.24, clamp((1.5 - v.y) * 3)); if (v.y > 1.0 && v.z > lim) v.z = lim; v.applyMatrix4(mB); } if (v.y < 0.03) { v.z -= (0.03 - v.y) * 0.7; v.y = 0.03; } };
  /** o: { wind: Vector3 (adds), flutter, breath 0..1, shake 0..1, headX, headY } */
  const solve = (P, time, o = {}) => {
    const k = o.breath ?? 1, br = Math.sin(time * 1.15) * k, b2 = Math.sin(time * 1.15 - 0.8) * k, sw = Math.sin(time * 0.41) * k, j = o.shake || 0, nz = (s) => (j ? noise3(time * 27, s) * j : 0); root.updateWorldMatrix(true, false); man.updateMatrixWorld(true); im.copy(man.matrixWorld).invert(); const p = P.pel;
    B.pelvis.position.set(rest.pelvis.x + p[0] + sw * 0.007, rest.pelvis.y + p[1] + br * 0.004 + nz(1) * 0.012, rest.pelvis.z + p[2]); B.pelvis.rotation.set(p[3], p[4], p[5] + sw * 0.008); B.spine.rotation.set(P.spine[0] - br * 0.012, P.spine[1], P.spine[2]); B.chest.rotation.set(P.chest[0] - br * 0.02 + nz(2) * 0.02, P.chest[1] + sw * 0.012, P.chest[2] + nz(3) * 0.02); B.neck.rotation.set(P.neck[0] + b2 * 0.01, P.neck[1], P.neck[2]); B.head.rotation.set(P.head[0] + b2 * 0.014 + (o.headX || 0) + nz(4) * 0.03, P.head[1] + Math.sin(time * 0.29) * 0.035 * k + (o.headY || 0), P.head[2]); const bs = 1 + br * 0.006; B.chest.scale.set(bs, 1, bs);
    reach('hipL', 'kneeL', tgt.set(P.fL[0], ANK[1] + P.fL[1], P.fL[2]), vN.set(...(P.kL || [0.22, 0, 1])).clone()); plant('footL', P.fL); reach('hipR', 'kneeR', tgt.set(P.fR[0], ANK[1] + P.fR[1], P.fR[2]), vN.set(...(P.kR || [-0.22, 0, 1])).clone()); plant('footR', P.fR);
    reach('shL', 'elL', tgt.set(P.hL[0] + nz(5) * 0.02, P.hL[1] + b2 * 0.007, P.hL[2]), vN.set(...P.pL).clone(), P.rL); reach('shR', 'elR', tgt.set(P.hR[0] + nz(6) * 0.02, P.hR[1] + b2 * 0.007, P.hR[2]), vN.set(...P.pR).clone(), P.rR); B.handL.rotation.set(0, 0, 0); B.handR.rotation.set(0, 0, 0); if (P.wR) B.handR.rotation.set(...P.wR); man.updateMatrixWorld(true);
    wind.set(...P.wind); if (o.wind) wind.add(o.wind); mB.copy(matrixOf('pBack')); mI.copy(mB).invert(); cloth.update(time, matrixOf, wind, o.flutter ?? 1, onBack);
    // chains: belt, chest, broken shackle on the right wrist
    chains.begin(); const s2 = Math.sin(time * 1.7) * 0.012, s3 = c3.set(0.008 * Math.sin(time * 1.9), 0, 0.03 + s2); chains.drape(at('pelvis', 0.235, 1.2, 0.12, c0), at('pelvis', -0.07, 1.19, 0.262, c1), 0.115, s3); chains.drape(at('pelvis', -0.06, 1.18, 0.264, c0), at('pelvis', -0.255, 1.21, 0.09, c1), 0.075, s3);
    at('pelvis', -0.27, 1.19, 0.06, c0); chains.hang(c0, 0.3, c2.set(-0.03 + wind.x * 0.15 + 0.012 * Math.sin(time * 1.3), wind.y * 0.2, 0.03 + s2 * 2)); at('elR', W[0] * -1 - 0.0, W[1] + 0.02, W[2] - 0.045, c0); if (o.shackle !== false) chains.hang(c0, 0.24, c2.set(0.02 * Math.sin(time * 1.6 + 1) + wind.x * 0.12, wind.y * 0.2, -0.03 + 0.03 * Math.sin(time * 1.37))); chains.end(); ember.color.setScalar(glow * (0.82 + 0.18 * noise3(time * 2.3, 5)));
  };
  const plant = (n, f) => { const b = B[n]; b.parent.updateWorldMatrix(true, false); local(b.parent, m1); qP.setFromRotationMatrix(m1.extractRotation(m1)); b.quaternion.copy(qP).invert().multiply(qC.setFromEuler(eA.set(f[4] || 0, f[3], 0, 'YXZ'))); };
  const api = { root, bones: B, gun, shield, cloth, chains, tris: Math.round(tris), mats: M,
    /** Live use: eases between poses. */
    update(dt, { time = 0, pose = 'title', ...o } = {}) { const T = POSES[pose] || POSES.title; if (last === null || dt <= 0) mixPose(cur, clone(T), T, 1); else mixPose(cur, clone(cur), T, 1 - Math.exp(-3.5 * dt)); for (const k of ['kL', 'kR', 'wR']) cur[k] = T[k]; last = pose; solve(cur, time, o); },
    /** Film use: exact blend of two poses at a moment. */
    set(a, b, k, time, o) { const A = POSES[a], C = POSES[b] || A, P = mixPose(clone(A), A, C, k); for (const n of ['kL', 'kR']) P[n] = A[n] && C[n] ? A[n].map((v, i) => lerp(v, C[n][i], k)) : (k > 0.5 ? C[n] : A[n]) || C[n] && k > 0.2 && C[n]; if (o?.edit) o.edit(P); solve(P, time, o); },
    /** Which plates are on, and how far off the body the rest hang (metres). gear({ front, back, pauL, pauR }) with 0 = seated, > 0 = that far away, null = not there. */
    gear(g = {}) { const put = (n, v, dx, dy, dz) => { const b = B[n]; b.visible = true; if (v === null) { b.scale.setScalar(1e-4); return; } b.scale.setScalar(1); b.position.copy(rest[n]); b.position.x += dx * (v || 0); b.position.y += dy * (v || 0); b.position.z += dz * (v || 0); }; const v = (k) => (k in g ? g[k] : 0); put('pFront', v('front'), 0, 0.1, 1); put('pBack', v('back'), 0, 0.1, -1); put('pauL', v('pauL'), 0.35, 1, 0); put('pauR', v('pauR'), -0.35, 1, 0); cloth.mesh.visible = g.back !== null; gun.visible = g.gun !== false; shield.visible = g.shield !== false; },
    ember(k) { glow = k; },
    dispose() { cloth.dispose(); chains.mesh.dispose(); sk.dispose(); ember.dispose(); },
  };
  api.ember(1); api.update(0, { time: 0 }); return api;
}
void stoneP; void leatherP;
