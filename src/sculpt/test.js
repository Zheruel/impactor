import { Sculpt } from './sdf.js'; import { horn, shard, place } from './parts.js'; import { painted, glowMat } from '../render/materials.js'; import { fbm3 } from '../core/util.js';
export default function () {
  const s = new Sculpt({ bones: [{ name: 'root', pos: [0, 1, 0] }, { name: 'neck', parent: 'root', pos: [0, 1.3, 0.5] }], cell: 0.03 });
  s.ellipsoid('root', [0, 1, 0], [0.45, 0.5, 0.8], { k: 0.2 }).limb('neck', [0, 1.2, 0.5], [0, 1.9, 1], 0.3, 0.2, { k: 0.2 }).ball('neck', [0, 1.95, 1.1], 0.3, { k: 0.1 });
  s.sym((x, S) => s.limb('root', [x * 0.35, 0.9, 0], [x * 0.4, 0.1, 0.1], 0.2, 0.1, { k: 0.12 }));
  s.displace((x, y, z) => fbm3(x * 6, y * 6, z * 6, 3) * 0.02, 0.02);
  s.sym((x) => s.attach('horn', 'neck', horn([[x * 0.15, 2.1, 1.1], [x * 0.4, 2.5, 1.1], [x * 0.35, 2.9, 1.4]], [0.09, 0.06, 0.004], { ridges: 0.15 }), { color: 0xd8bd8e }));
  s.attach('horn', 'root', place(shard([0.3, 0.2, 0.4], { seed: 3 }), [0, 1.5, -0.2]), { color: 0x443333 });
  const b = s.build({ paint: (i, c) => c.set(i.ny < -0.2 ? 0xb08050 : 0x7a1c12) });
  const r = b.instantiate({ skin: painted({ tex: 'scales', space: 'object', scale: 0.9, rough: 0.6 }), horn: painted({ tex: 'bone', space: 'object', scale: 1.2 }) }); r.update = (dt, p) => { r.bones.neck.rotation.y = Math.sin(p.time * 2) * 0.6; }; return r;
}
