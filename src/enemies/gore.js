// Dismemberment for any sculpted creature. Bullets dig wounds into the hide (see `gore: true` in render/materials.js) and body regions come off as real pieces of the same mesh.
// const gore = new Gore({ mesh, bones, mats, regions, scale }) with regions = { armL: { bones: ['upperArmL', 'foreArmL', 'handL'], hp: 60, r: 0.12, vital: false }, head: {...} }.
//   bones: first entry is where the cut happens, every bone that leaves with it must be listed. r = stump radius in metres (model units). hp = damage the region takes before it tears off.
//   needs: another region that must be gone first (optional). vital: losing it kills.
import * as THREE from 'three';
import { painted, clonePainted, WOUNDS } from '../render/materials.js';
import { rng, noise3 } from '../core/util.js';
const V = THREE.Vector3, _v = new V(), _p = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), UP = new V(0, 1, 0), cache = new WeakMap();
let meat = null, stubs = null;
/** Shared raw meat material for stumps, limbs and chunks. */
export const meatMat = () => (meat ||= painted({ tex: 'flesh', space: 'object', scale: 2.2, bump: 1.4, vertexColors: true, native: 1, film: 1, rough: 0.5, rim: 0.3 }));

/** Torn stump: ragged ring of skin and muscle, a wet hollow and a snapped bone. Unit radius, opens along +Y. Colours: dark blood in the hollow, pale bone. */
function stubGeo(seed) {
  const R = rng(seed), rings = 7, seg = 22, p = [], c = [], idx = []; const put = (x, y, z, r, g, b) => { p.push(x, y, z); c.push(r, g, b); };
  for (let j = 0; j <= rings; j++) { const u = j / rings; for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.2832, n = noise3(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7, u * 2), t = noise3(Math.cos(a) * 5 + seed, Math.sin(a) * 5, 3); const rad = u < 0.45 ? 1.04 - u * 0.12 : 1 - (u - 0.45) * 1.55, y = u < 0.45 ? -0.35 + u * 1.3 + t * 0.32 * (u / 0.45) : 0.24 + t * 0.3 * (1 - u) - (u - 0.45) * 0.5 + n * 0.12; const dark = u < 0.45 ? 0.55 : 0.8 - (u - 0.45) * 0.75; put(Math.cos(a) * Math.max(rad, 0.04) * (1 + n * 0.12), y, Math.sin(a) * Math.max(rad, 0.04) * (1 + n * 0.12), dark, dark * 0.82, dark * 0.8); } }
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + ((i + 1) % seg); idx.push(a, a + seg, b, b, a + seg, b + seg); }
  const bone = (bx, bz, br, h) => { const o = p.length / 3, s = 9; for (let j = 0; j < 4; j++) for (let i = 0; i < s; i++) { const a = (i / s) * 6.2832, y = [-0.3, 0.2, h * 0.75, h][j] + (j > 1 ? (R() - 0.35) * h * 0.55 : 0), rr = br * [1.1, 1, 0.95, 0.5][j]; const k = j > 1 ? 2.6 : 1.5; put(bx + Math.cos(a) * rr, y, bz + Math.sin(a) * rr, k, k * 2.3, k * 2.1); } for (let j = 0; j < 3; j++) for (let i = 0; i < s; i++) { const a = o + j * s + i, b = o + j * s + ((i + 1) % s); idx.push(a, a + s, b, b, a + s, b + s); } };
  bone(0.05, 0, 0.24, 0.75); if (seed % 2) bone(-0.36, 0.22, 0.12, 0.5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const stub = (i) => (stubs ||= [1, 2, 3].map(stubGeo))[i % 3];

/** Per-geometry tables, built once: nearest-vertex lookup per bone, and the triangles that belong to each region. */
function tables(mesh) {
  const g = mesh.geometry; let t = cache.get(g); if (t) return t; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = g.attributes.position.count, main = new Uint16Array(n), list = new Map();
  for (let i = 0; i < n; i++) { const b = (main[i] = si.getX(i)); if (sw.getX(i) < 0.35) continue; let l = list.get(b); if (!l) list.set(b, (l = [])); l.push(i); } cache.set(g, (t = { main, list, limbs: new Map() })); return t;
}
/** The region's own triangles as a loose mesh in bind pose, centred, with a raw end where it was attached. */
function limbGeo(mesh, name, set, joint, axis, r) {
  const T = tables(mesh); let L = T.limbs.get(name); if (L) return L; const g = mesh.geometry, src = g.index.array, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, map = new Map(), pos = [], nrm = [], col = [], groups = [];
  let idx = []; const add = (i) => { let k = map.get(i); if (k === undefined) { k = pos.length / 3; map.set(i, k); pos.push(P.getX(i) - joint.x, P.getY(i) - joint.y, P.getZ(i) - joint.z); nrm.push(N.getX(i), N.getY(i), N.getZ(i)); if (C) col.push(C.getX(i), C.getY(i), C.getZ(i)); else col.push(1, 1, 1); } return k; };
  for (const gr of g.groups.length ? g.groups : [{ start: 0, count: src.length, materialIndex: 0 }]) { const s = idx.length; for (let i = gr.start; i < gr.start + gr.count; i += 3) { let k = 0; for (let j = 0; j < 3; j++) if (set.has(T.main[src[i + j]])) k++; if (k >= 2) idx.push(add(src[i]), add(src[i + 1]), add(src[i + 2])); } if (idx.length > s) groups.push([s, idx.length - s, gr.materialIndex]); }
  if (!idx.length) return null; const st = stub(name.length), s0 = idx.length, o = pos.length / 3, q = _q.setFromUnitVectors(UP, _v.copy(axis).negate()), v = new V(); for (let i = 0; i < st.attributes.position.count; i++) { v.fromBufferAttribute(st.attributes.position, i).multiplyScalar(r).applyQuaternion(q); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(st.attributes.normal, i).applyQuaternion(q); nrm.push(v.x, v.y, v.z); v.fromBufferAttribute(st.attributes.color, i); col.push(v.x, v.y, v.z); } for (const i of st.index.array) idx.push(i + o); groups.push([s0, idx.length - s0, -1]);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.setIndex(idx); for (const [a, b, m] of groups) G.addGroup(a, b, m); G.computeBoundingBox(); const c = G.boundingBox.getCenter(new V()); G.translate(-c.x, -c.y, -c.z); G.computeBoundingSphere(); T.limbs.set(name, (L = { geometry: G, offset: c })); return L;
}

export class Gore {
  constructor({ mesh, bones, mats, regions = {}, scale = 1 }) {
    Object.assign(this, { mesh, bones, mats: mats.filter((m) => m.userData.u?.uW), regions, scale }); this.cut = new Set(); this.hp = {}; this.next = 0; this.of = {}; this.stumps = []; const sk = mesh.skeleton; this.boneId = new Map(sk.bones.map((b, i) => [b, i])); this.bind = sk.boneInverses;
    for (const [n, r] of Object.entries(regions)) { this.hp[n] = r.hp ?? 60; for (const b of r.bones) this.of[b] ??= n; }
  }
  /** Region name a bone belongs to, or null (torso). */
  region(bone) { return this.of[bone.name] || null; }
  /** Blow a hole at a world point near `bone`. r in metres. Hits close to an old wound widen it. */
  wound(bone, point, r) {
    const i = this.boneId.get(bone); if (i === undefined || !this.mats.length) return; _p.copy(point); bone.worldToLocal(_p).applyMatrix4(_m.copy(this.bind[i]).invert()); const T = tables(this.mesh), l = T.list.get(i), P = this.mesh.geometry.attributes.position; r /= this.scale;
    if (l) { let b = 1e9, k = -1; const step = Math.max(1, (l.length / 700) | 0); for (let j = 0; j < l.length; j += step) { const d = _v.fromBufferAttribute(P, l[j]).distanceToSquared(_p); if (d < b) { b = d; k = l[j]; } } if (k >= 0) _p.fromBufferAttribute(P, k); }
    const W = this.mats[0].userData.u.uW.value; let s = -1; for (let j = 0; j < WOUNDS; j++) if (W[j].w > 0 && _v.set(W[j].x, W[j].y, W[j].z).distanceTo(_p) < Math.max(W[j].w, r) * 0.8) { s = j; break; }
    for (const m of this.mats) { const w = m.userData.u.uW.value; if (s >= 0) w[s].w = Math.min(Math.hypot(w[s].w, r * 0.75), r * 2.6); else w[this.next].set(_p.x, _p.y, _p.z, r); } if (s < 0) this.next = (this.next + 1) % WOUNDS;
  }
  blood(k) { for (const m of this.mats) m.userData.u.uBlood.value = Math.min(1, Math.max(m.userData.u.uBlood.value, k)); }
  /** Damage a region. Returns its name when it is ready to come off. */
  hurt(region, dmg) { if (!region || this.cut.has(region)) return null; const r = this.regions[region]; if (r.needs && !this.cut.has(r.needs)) return null; this.hp[region] -= dmg; return this.hp[region] <= 0 ? region : null; }
  /** Tear a region off. Returns { mesh (loose, posed in world space, owns its geometry share), point, dir } or null. */
  sever(name) {
    const r = this.regions[name]; if (!r || this.cut.has(name)) return null; const b0 = this.bones[r.bones[0]], i0 = this.boneId.get(b0); this.mesh.updateWorldMatrix(true, true); const joint = new V().setFromMatrixPosition(_m.copy(this.bind[i0]).invert()); if (r.at) joint.add(_v.fromArray(r.at));
    const end = this.bones[r.bones[1] || r.bones[0]], axis = r.axis ? new V().fromArray(r.axis) : new V().setFromMatrixPosition(_m.copy(this.bind[this.boneId.get(end)]).invert()).sub(joint); if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); axis.normalize(); const rad = r.r ?? 0.12, set = new Set(r.bones.map((n) => this.boneId.get(this.bones[n]))), L = limbGeo(this.mesh, name, set, joint, axis, rad);
    let out = null; if (L) { const src = Array.isArray(this.mesh.material) ? this.mesh.material : [this.mesh.material], mats = src.concat(meatMat()); const G = L.geometry; if (!G.userData.fixed) { for (const g of G.groups) if (g.materialIndex < 0) g.materialIndex = src.length; G.userData.fixed = true; } const m = new THREE.Mesh(G, mats); m.castShadow = m.receiveShadow = true; _m.copy(b0.matrixWorld).multiply(this.bind[i0]); _p.copy(joint).add(L.offset).applyMatrix4(_m); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(_m)); m.scale.setScalar(new V().setFromMatrixScale(_m).x); m.position.copy(_p); out = { mesh: m, radius: G.boundingSphere.radius * m.scale.x }; }
    const par = b0.parent, s = new THREE.Mesh(stub(name.length + 1), meatMat()); s.scale.setScalar(rad); if (par?.isBone) { const ip = this.bind[this.boneId.get(par)]; s.position.copy(joint).applyMatrix4(ip); s.quaternion.setFromUnitVectors(UP, _v.copy(axis).transformDirection(ip)); par.add(s); this.stumps.push(s); }
    const point = joint.clone().applyMatrix4(_m.copy(b0.matrixWorld).multiply(this.bind[i0])), dir = axis.clone().transformDirection(_m); this.cut.add(name); for (const [n, q] of Object.entries(this.regions)) if (q.bones.every((b) => r.bones.includes(b))) this.cut.add(n); this.after(); return { ...out, point, dir, stump: s };
  }
  /** Call at the end of the rig's update: keeps severed bones collapsed into the stump whatever the animation does. */
  after() { for (const n of this.cut) for (const b of this.regions[n].bones) this.bones[b].scale.setScalar(1e-4); }
  /** hits entry on a severed bone must be ignored. */
  gone(bone) { const r = this.of[bone.name]; return !!r && this.cut.has(r); }
  dispose() { for (const s of this.stumps) s.removeFromParent(); }
}
/** Loose limbs keep drawing after the creature is disposed: give them their own copy of the live materials. */
export function detachMaterials(mesh) { mesh.material = mesh.material.map((m) => (m.userData.u?.uW ? clonePainted(m) : m)); return mesh; }
