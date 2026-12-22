// Dev test: a crude creature that shows wounds and dismemberment. viewer.html?m=enemies/gore-test&f=createGoreTest
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { painted } from '../render/materials.js';
import { Gore } from './gore.js';
import { fbm3 } from '../core/util.js';
export function createGoreTest() {
  const s = new Sculpt({ cell: 0.035, bones: [{ name: 'body', pos: [0, 1.1, 0] }, { name: 'neck', parent: 'body', pos: [0, 1.6, 0.4] }, { name: 'head', parent: 'neck', pos: [0, 1.9, 0.7] }, { name: 'armL', parent: 'body', pos: [0.38, 1.45, 0.25] }, { name: 'handL', parent: 'armL', pos: [0.62, 0.95, 0.5] }, { name: 'armR', parent: 'body', pos: [-0.38, 1.45, 0.25] }, { name: 'handR', parent: 'armR', pos: [-0.62, 0.95, 0.5] }, { name: 'legL', parent: 'body', pos: [0.25, 0.95, -0.1] }, { name: 'legR', parent: 'body', pos: [-0.25, 0.95, -0.1] }] });
  s.ellipsoid('body', [0, 1.25, 0], [0.42, 0.5, 0.62], { k: 0.15 }).limb('neck', [0, 1.5, 0.35], [0, 1.9, 0.7], 0.24, 0.17, { k: 0.15 }).ellipsoid('head', [0, 1.95, 0.9], [0.17, 0.17, 0.34], { k: 0.08 });
  s.sym((x, q) => { s.limb('arm' + q, [0.36 * x, 1.45, 0.25], [0.62 * x, 0.95, 0.5], 0.15, 0.09, { k: 0.08 }).limb('hand' + q, [0.62 * x, 0.95, 0.5], [0.6 * x, 0.7, 0.95], 0.1, 0.05, { k: 0.05 }).limb('leg' + q, [0.25 * x, 1, -0.1], [0.3 * x, 0.08, 0], 0.24, 0.11, { k: 0.12 }); });
  s.displace((x, y, z) => fbm3(x * 5, y * 5, z * 5, 3) * 0.05, 0.05);
  const B = s.build({ paint: (i, c) => c.setHex(0x5b5347).multiplyScalar(0.75 + 0.35 * i.ny) }), mat = painted({ tex: 'hide', space: 'object', scale: 1.3, gore: true }), { root, mesh, bones } = B.instantiate({ skin: mat });
  const gore = new Gore({ mesh, bones, mats: [mat], regions: { armL: { bones: ['armL', 'handL'], r: 0.15 }, head: { bones: ['neck', 'head'], r: 0.2 } } }); root.updateMatrixWorld(true);
  const w = (b, x, y, z, r) => gore.wound(bones[b], new THREE.Vector3(x, y, z), r); w('body', 0.1, 1.35, 0.62, 0.17); w('body', 0.35, 1.1, 0.35, 0.1); w('body', -0.2, 1.05, 0.55, 0.07); w('body', -0.4, 1.4, 0.2, 0.05); w('legR', -0.3, 0.6, 0.15, 0.13); w('armR', -0.55, 1.1, 0.5, 0.09); gore.blood(0.25);
  const out = new THREE.Group(); out.add(root); const a = gore.sever('armL'); a.mesh.position.set(1.1, 0.3, 0.6); out.add(a.mesh); return { root: out, update() { gore.after(); } };
}
