// Dev test: a crude creature that shows wounds and dismemberment. viewer.html?m=enemies/gore-test&f=createGoreTest
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { painted, clonePainted } from '../render/materials.js';
import { Gore } from './gore.js';
import { fbm3 } from '../core/util.js';
let B = null;
function body() {
  if (B) return B; const s = new Sculpt({ cell: 0.035, bones: [{ name: 'body', pos: [0, 1.1, 0] }, { name: 'neck', parent: 'body', pos: [0, 1.6, 0.4] }, { name: 'head', parent: 'neck', pos: [0, 1.9, 0.7] }, { name: 'armL', parent: 'body', pos: [0.38, 1.45, 0.25] }, { name: 'handL', parent: 'armL', pos: [0.62, 0.95, 0.5] }, { name: 'armR', parent: 'body', pos: [-0.38, 1.45, 0.25] }, { name: 'handR', parent: 'armR', pos: [-0.62, 0.95, 0.5] }, { name: 'legL', parent: 'body', pos: [0.25, 0.95, -0.1] }, { name: 'legR', parent: 'body', pos: [-0.25, 0.95, -0.1] }] });
  s.ellipsoid('body', [0, 1.25, 0], [0.42, 0.5, 0.62], { k: 0.15 }).limb('neck', [0, 1.5, 0.35], [0, 1.9, 0.7], 0.24, 0.17, { k: 0.15 }).ellipsoid('head', [0, 1.95, 0.9], [0.17, 0.17, 0.34], { k: 0.08 });
  s.sym((x, q) => { s.limb('arm' + q, [0.36 * x, 1.45, 0.25], [0.62 * x, 0.95, 0.5], 0.15, 0.09, { k: 0.08 }).limb('hand' + q, [0.62 * x, 0.95, 0.5], [0.6 * x, 0.7, 0.95], 0.1, 0.05, { k: 0.05 }).limb('leg' + q, [0.25 * x, 1, -0.1], [0.3 * x, 0.08, 0], 0.24, 0.11, { k: 0.12 }); });
  s.displace((x, y, z) => fbm3(x * 5, y * 5, z * 5, 3) * 0.05, 0.05);
  return (B = s.build({ paint: (i, c) => c.setHex(0x5b5347).multiplyScalar(0.75 + 0.35 * i.ny) }));
}
const REG = { head: { bones: ['neck', 'head'], r: 0.2, hp: 60, vital: true }, armL: { bones: ['armL', 'handL'], r: 0.15, hp: 40 }, armR: { bones: ['armR', 'handR'], r: 0.15, hp: 40 }, legL: { bones: ['legL'], r: 0.2, hp: 50, axis: [0, -1, 0] }, legR: { bones: ['legR'], r: 0.2, hp: 50, axis: [0, -1, 0] } };
let base = null;
/** Placeholder rig with the full interface of the real creatures, scaled to height h. */
export function goreRig(h = 2, r = 0.5, plates = false) {
  const k = h / 2.1; base ||= painted({ tex: 'hide', space: 'object', scale: 1.3, gore: true }); const mat = clonePainted(base), { root, mesh, bones } = body().instantiate({ skin: mat }); mesh.scale.setScalar(k); const gore = new Gore({ mesh, bones, mats: [mat], regions: REG, scale: k }), P = {}; for (const b of body().boneDefs) P[b.name] = b.pos;
  const hit = (b, q, rr, part, region = null) => ({ bone: bones[b], offset: new THREE.Vector3(q[0] - P[b][0], q[1] - P[b][1], q[2] - P[b][2]), r: rr * k, part, region }), mouth = new THREE.Object3D(); mouth.position.set(0, 0.05, 0.6); bones.head.add(mouth);
  const hits = [hit('body', [0, 1.25, 0], 0.55, 'body'), hit('head', [0, 1.95, 0.9], 0.28, 'head', 'head')]; for (const [x, q] of [[1, 'L'], [-1, 'R']]) hits.push(hit('arm' + q, [0.5 * x, 1.2, 0.37], 0.2, 'limb', 'arm' + q), hit('leg' + q, [0.27 * x, 0.5, -0.05], 0.26, 'limb', 'leg' + q));
  const armor = []; if (plates) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.12), painted({ tex: 'iron', space: 'object', vertexColors: false, metal: 0.8 })); m.position.set(0, 0.15, 0.62); bones.body.add(m); armor.push({ name: 'chest', hp: 120, region: null, mesh: m }); }
  return { root, mesh, bones, mats: [mat], gore, armor, radius: r, height: h, hits, sockets: { mouth, cannonL: mouth, cannonR: mouth, tower: mouth }, marks: {}, gibs: [], finish: { point: bones.head, height: h * 0.9, dist: r + 1.2 }, update(dt, p) { bones.body.rotation.x = p.action ? Math.sin(p.t * 3.14) * 0.3 : 0; bones.neck.rotation.z = p.dazed * Math.sin(p.time * 5) * 0.4; if (p.action === 'death') { root.rotation.x = -1.5 * Math.min(1, p.t * 2); } gore.after(); }, dispose() { gore.dispose(); mat.dispose(); } };
}
export function createGoreTest() {
  const mat = painted({ tex: 'hide', space: 'object', scale: 1.3, gore: true }), { root, mesh, bones } = body().instantiate({ skin: mat }), gore = new Gore({ mesh, bones, mats: [mat], regions: REG }); root.updateMatrixWorld(true);
  const w = (b, x, y, z, r) => gore.wound(bones[b], new THREE.Vector3(x, y, z), r); w('body', 0.1, 1.35, 0.62, 0.17); w('body', 0.35, 1.1, 0.35, 0.1); w('body', -0.2, 1.05, 0.55, 0.07); w('body', -0.4, 1.4, 0.2, 0.05); w('legR', -0.3, 0.6, 0.15, 0.13); w('armR', -0.55, 1.1, 0.5, 0.09); gore.blood(0.25);
  const out = new THREE.Group(); out.add(root); const a = gore.sever('armL'); a.mesh.position.set(1.1, 0.3, 0.6); out.add(a.mesh); return { root: out, update() { gore.after(); } };
}
