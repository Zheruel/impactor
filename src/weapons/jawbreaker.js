// The Jawbreaker: four black iron barrels as thick as a wrist, clamped in the jaws of a raptor skull. Gun space: origin at the grip, muzzle toward -Z, +Y up.
import * as THREE from 'three';
import { horn, plate, place, merge } from '../sculpt/parts.js';
import { rng, fbm3, noise3, clamp, damp, smoothstep, TAU } from '../core/util.js';
import { clonePainted, glowMat } from '../render/materials.js';
import { mats, lavaMat, paintGeo, mixHex, P, C, sdf, lathe, mesh, group, forge } from './mats.js';

const once = (() => { const c = {}; return (k, fn) => c[k] || (c[k] = fn()); })();
const col = new THREE.Color();
const BY = 0.09, SX = 0.0365, SY = 0.034, BR = 0.0315, BREECH = -0.13, END = -1.0; // barrel cluster height, half spacings, radius, ends
const BARRELS = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
const gold = (x, y, z, nx, ny, nz, c) => c.set(C.gold), ironP = P.iron(20);
const toothP = (y0, L) => (x, y, z, nx, ny, nz, c) => { const q = clamp(Math.abs(y - y0) / L), n = fbm3(x * 50, y * 50, z * 50, 2); return mixHex(c, 0x4a2812, C.tooth, q * 1.7 + 0.12 + n * 0.5); };
/** Weathered skull: stained in the hollows and toward the back, bleached on the ridges. */
const bonePaint = (i, c) => { const n = fbm3(i.x * 16, i.y * 16, i.z * 16, 3), m = fbm3(i.x * 5 + 3, i.y * 5, i.z * 5, 2); mixHex(c, 0x3b2817, C.bone, 0.6 + n * 0.8 + m * 0.5 + i.ny * 0.12); if (i.ao < 0.85) c.lerp(col.set(0x1c0f08), (0.85 - i.ao) * 2.1); return c; };
/** Side view outline [[z, y], ...] extruded across X at centre cx. */
const side = (o, cx, depth, bevel = 0.006, holes = []) => place(plate(o.map(([z, y]) => [-z, y]), { depth, bevel, holes: holes.map((h) => h.map(([z, y]) => [-z, y])) }), [cx, 0, 0], [0, Math.PI / 2, 0]);
/** Front view outline [[x, y], ...] extruded along Z at centre z. */
const front = (o, z, depth, bevel = 0.005, holes = []) => place(plate(o, { depth, bevel, holes }), [0, 0, z]);
const chamfer = (x0, y0, x1, y1, c) => [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]];
const box = (x0, y0, z0, x1, y1, z1, b = 0.004) => place(plate([[x0 + b, y0 + b], [x1 - b, y0 + b], [x1 - b, y1 - b], [x0 + b, y1 - b]], { depth: Math.abs(z1 - z0) - b * 2, bevel: b }), [0, 0, (z0 + z1) / 2]);
/** Domed bolt whose axis points along dir ('x', '-x', 'y'). */
const AXIS = { x: [0, Math.PI / 2, 0], '-x': [0, -Math.PI / 2, 0], y: [-Math.PI / 2, 0, 0], z: [0, 0, 0] };
const bolt = (p, dir, r = 0.009, sides = 6) => place(lathe([[0.0005, r * 0.85], [r * 0.6, r * 0.78], [r, r * 0.25], [r, -r * 0.5]], sides), p, AXIS[dir]);

const build = () => once('geo', () => {
  // ---- skull, clamped over the barrels
  const skull = sdf(0.0088, (s) => {
    s.box('root', [0, 0.166, -0.205], [0.1, 0.066, 0.1], 0.046, { k: 0.03 }).box('root', [0, 0.152, -0.39], [0.088, 0.054, 0.12], 0.04, { k: 0.06 }).ellipsoid('root', [0, 0.158, -0.5], [0.072, 0.036, 0.034], { k: 0.03 });
    s.limb('root', [0, 0.23, -0.24], [0, 0.205, -0.45], 0.014, 0.01, { k: 0.022 }); // nasal ridge
    s.sym((x) => {
      s.limb('root', [x * 0.046, 0.236, -0.125], [x * 0.098, 0.217, -0.285], 0.021, 0.021, { k: 0.01 }).limb('root', [x * 0.098, 0.217, -0.285], [x * 0.072, 0.19, -0.345], 0.02, 0.01, { k: 0.016 }) // brow
        .limb('root', [x * 0.106, 0.108, -0.14], [x * 0.1, 0.112, -0.33], 0.02, 0.019, { k: 0.012 }).limb('root', [x * 0.095, 0.118, -0.33], [x * 0.074, 0.12, -0.5], 0.022, 0.018, { k: 0.016 }) // cheek, gum line
        .limb('root', [x * 0.04, 0.21, -0.3], [x * 0.034, 0.194, -0.47], 0.013, 0.009, { k: 0.014 });
    });
    s.box('root', [0, 0.05, -0.4], [0.072, 0.107, 0.42], 0.024, { carve: true, k: 0.004 });
    s.sym((x) => {
      s.ellipsoid('root', [x * 0.112, 0.166, -0.23], [0.044, 0.031, 0.038], { carve: true, k: 0.006 }) // orbit
        .ellipsoid('root', [x * 0.104, 0.164, -0.345], [0.02, 0.018, 0.04], { carve: true, k: 0.006, rot: [0.22, 0, 0] }).ellipsoid('root', [x * 0.096, 0.158, -0.425], [0.016, 0.011, 0.024], { carve: true, k: 0.005 })
        .ellipsoid('root', [x * 0.052, 0.18, -0.505], [0.02, 0.012, 0.018], { carve: true, k: 0.005 }).ellipsoid('root', [x * 0.118, 0.175, -0.135], [0.026, 0.036, 0.022], { carve: true, k: 0.008 })
        .limb('root', [x * 0.018, 0.236, -0.18], [x * 0.05, 0.236, -0.27], 0.005, 0.003, { carve: true, k: 0.004 });
    });
    s.limb('root', [0.01, 0.25, -0.15], [-0.055, 0.225, -0.3], 0.005, 0.003, { carve: true, k: 0.003 }).limb('root', [-0.055, 0.225, -0.3], [-0.05, 0.2, -0.36], 0.004, 0.002, { carve: true, k: 0.003 }); // an old axe cut
    s.displace((x, y, z) => fbm3(x * 34, y * 34, z * 20, 3) * 0.0026, 0.004);
  }, bonePaint);
  const jaw = sdf(0.0095, (s) => {
    s.sym((x) => s.limb('root', [x * 0.09, 0.04, -0.12], [x * 0.096, 0.004, -0.3], 0.022, 0.026, { k: 0.018 }).limb('root', [x * 0.096, 0.004, -0.3], [x * 0.06, 0.004, -0.5], 0.026, 0.019, { k: 0.018 }).ellipsoid('root', [x * 0.116, 0.014, -0.22], [0.014, 0.012, 0.04], { carve: true, k: 0.008 }).limb('root', [x * 0.12, -0.006, -0.29], [x * 0.09, 0.0, -0.45], 0.005, 0.003, { carve: true, k: 0.004 }));
    s.ellipsoid('root', [0, -0.004, -0.5], [0.066, 0.02, 0.03], { k: 0.025 }).limb('root', [0, -0.012, -0.47], [0, -0.05, -0.43], 0.018, 0.005, { k: 0.02 });
    s.box('root', [0, 0.1, -0.4], [0.071, 0.088, 0.42], 0.024, { carve: true, k: 0.004 }); s.displace((x, y, z) => fbm3(x * 34, y * 34, z * 20, 3) * 0.0026, 0.004);
  }, bonePaint);
  const r = rng(5), up = [], lo = [];
  for (const x of [1, -1]) for (let i = 0; i < 7; i++) {
    const f = i / 6, z = -0.325 - f * 0.17, xx = x * (0.093 - f * 0.024), L = (0.056 + 0.026 * Math.sin(f * 3.1)) * r.range(0.82, 1.18);
    if (!(x < 0 && i === 3)) up.push(horn([[xx, 0.112, z], [xx * 1.05, 0.112 - L * 0.5, z - 0.004], [xx * 1.0, 0.112 - L, z + 0.02]], [0.0145, 0.011, 0.0008], { sides: 8, segs: 6, flat: 0.72 })); // one tooth is missing
    if (i < 6) lo.push(horn([[xx * 0.98, 0.014, z + 0.016], [xx * 1.03, 0.04, z + 0.014], [xx * 0.99, 0.02 + L * 0.85, z + 0.032]], [0.0125, 0.0095, 0.0008], { sides: 8, segs: 5, flat: 0.72 }));
  }
  const hornP = (x, y, z, nx, ny, nz, c) => mixHex(c, 0x0b0808, 0x57412c, 0.95 - (z + 0.2) * 4.2 - (y - 0.23) * 3.4 + fbm3(x * 30, y * 30, z * 30, 2) * 0.4);
  const horns = paintGeo(merge([horn([[0.06, 0.225, -0.225], [0.115, 0.262, -0.2], [0.15, 0.292, -0.12], [0.148, 0.338, -0.035]], [0.03, 0.026, 0.017, 0.0008], { sides: 11, segs: 20, ridges: 0.09 }), horn([[-0.06, 0.225, -0.225], [-0.108, 0.255, -0.205], [-0.132, 0.272, -0.165]], [0.03, 0.026, 0.021], { sides: 11, segs: 9, ridges: 0.09 }), horn([[-0.128, 0.27, -0.17], [-0.14, 0.285, -0.15], [-0.133, 0.302, -0.148]], [0.018, 0.012, 0.0008], { sides: 5, segs: 3 })]), hornP);
  // ---- iron bolted onto the skull: brow band, snout strap, crest
  const hiIronRaw = [
    paintGeo(merge([front([[-0.083, 0.2], [-0.07, 0.232], [-0.03, 0.246], [0.03, 0.246], [0.07, 0.232], [0.083, 0.2], [0.092, 0.206], [0.078, 0.243], [0.034, 0.26], [-0.034, 0.26], [-0.078, 0.243], [-0.092, 0.206]], -0.128, 0.03, 0.004),
      front([[-0.071, 0.13], [-0.066, 0.178], [-0.036, 0.201], [0.036, 0.201], [0.066, 0.178], [0.071, 0.13], [0.084, 0.13], [0.079, 0.184], [0.041, 0.214], [-0.041, 0.214], [-0.079, 0.184], [-0.084, 0.13]], -0.448, 0.022, 0.004),
      side([[-0.14, 0.24], [-0.16, 0.272], [-0.2, 0.262], [-0.235, 0.274], [-0.275, 0.252], [-0.31, 0.258], [-0.36, 0.226], [-0.36, 0.212]], 0, 0.012, 0.004)]), ironP)];
  const hiGoldRaw = paintGeo(merge([bolt([-0.05, 0.257, -0.128], 'y'), bolt([0.05, 0.257, -0.128], 'y'), bolt([-0.083, 0.152, -0.448], '-x', 0.008), bolt([0.083, 0.152, -0.448], 'x', 0.008), bolt([-0.022, 0.214, -0.448], 'y', 0.007), bolt([0.022, 0.214, -0.448], 'y', 0.007)]), gold);
  const FIT = (g) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z >= -0.12) continue; p.setZ(i, -0.12 + (z + 0.12) * 0.8); vA.set(n.getX(i), n.getY(i), n.getZ(i) * 1.25).normalize(); n.setXYZ(i, vA.x, vA.y, vA.z); } return g; }; // short snout, so the barrels own the silhouette
  // ---- barrels
  const iron = [], bore = [], shellG = [];
  BARRELS.forEach(([x, y], i) => {
    const px = x * SX, py = BY + y * SY, e = END - (y > 0 ? 0.014 : 0) - (i === 1 ? 0.008 : 0);
    iron.push(place(lathe([[BR * 0.6, BREECH], [BR * 1.06, BREECH], [BR * 1.06, -0.168], [BR * 0.93, -0.174], [BR * 0.93, -0.5], [BR * 1.05, -0.506], [BR * 1.05, -0.522], [BR * 0.9, -0.528], [BR * 0.86, -0.7], [BR * 0.98, -0.704], [BR * 0.98, -0.716], [BR * 0.86, -0.72], [BR * 0.86, e + 0.05], [BR * 1.0, e + 0.044], [BR * 1.1, e + 0.03], [BR * 1.1, e + 0.006], [BR * 1.02, e], [BR * 0.76, e], [BR * 0.7, e + 0.012], [BR * 0.7, e + 0.12]], 20), [px, py, 0]));
    bore.push(place(new THREE.CircleGeometry(BR * 0.74, 14).rotateY(Math.PI), [px, py, e + 0.09]));
    shellG.push(place(lathe([[0.0005, BREECH + 0.012], [0.007, BREECH + 0.011], [0.0075, BREECH + 0.006], [BR * 0.84, BREECH + 0.006], [BR * 0.9, BREECH], [BR * 0.62, BREECH - 0.01]], 14), [px, py, 0]));
  });
  const ring = (n, q) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * q, Math.sin((i / n) * TAU) * q]);
  const holes = BARRELS.map(([x, y]) => ring(14, BR * 0.8).map(([a, b]) => [a + x * SX, b + BY + y * SY]).reverse());
  const W = SX + BR, H = SY + BR;
  iron.push(front(chamfer(-W - 0.014, BY - H - 0.014, W + 0.014, BY + H + 0.014, 0.024), -0.89, 0.046, 0.006, holes), front(chamfer(-W - 0.008, BY - H - 0.008, W + 0.008, BY + H + 0.008, 0.022), -0.62, 0.024, 0.005, holes)); // clamp blocks
  for (const z of [-0.782, -0.818]) iron.push(front(chamfer(-W - 0.02, BY - H - 0.02, W + 0.02, BY + H + 0.02, 0.027), z - 0.09, 0.004, 0.003, holes));
  for (let i = 0; i < 10; i++) iron.push(box(-0.013, BY + H - 0.012, -0.47 - i * 0.041, 0.013, BY + H + 0.012, -0.498 - i * 0.041, 0.003)); // ventilated top rib
  iron.push(box(-0.007, BY + H - 0.014, -0.5, 0.007, BY + H + 0.004, -0.88, 0.002));
  for (const x of [-1, 1]) iron.push(side(chamfer(-0.88, BY - 0.011, -0.45, BY + 0.011, 0.006), x * (W - 0.004), 0.007, 0.003)); // side bars
  iron.push(place(lathe([[0.0005, -0.78], [0.012, -0.775], [0.017, -0.76], [0.017, -0.14], [0.0005, -0.139]], 10), [0, BY - H + 0.004, 0]));
  for (const x of [-1, 1]) for (const y of [-1, 1]) iron.push(horn([[x * (W + 0.008), BY + y * (H + 0.004), -0.89], [x * (W + 0.03), BY + y * (H + 0.02), -0.92], [x * (W + 0.026), BY + y * (H + 0.018), -0.985]], [0.014, 0.011, 0.0008], { sides: 6, segs: 6 })); // iron fangs on the muzzle clamp
  const barGold = []; for (const x of [-1, 1]) for (const z of [-0.89, -0.62]) barGold.push(bolt([x * (W + (z < -0.7 ? 0.02 : 0.013)), BY, z], x < 0 ? '-x' : 'x', 0.0095));
  const sight = paintGeo(horn([[0, BY + H + 0.008, -0.88], [0, BY + H + 0.045, -0.89], [0, BY + H + 0.074, -0.862]], [0.014, 0.0095, 0.0008], { sides: 7, segs: 6, flat: 0.55 }), toothP(BY + H, 0.06));
  // ---- receiver
  const rec = [side([[0.118, 0.035], [0.13, 0.095], [0.098, 0.15], [0.03, 0.176], [-0.1, 0.176], [-0.132, 0.16], [-0.132, 0.012], [-0.07, -0.012], [0.04, -0.012], [0.09, 0.004]], 0, 0.112, 0.007),
    side([[0.075, 0.168], [0.05, 0.196], [-0.075, 0.2], [-0.118, 0.186], [-0.118, 0.165]], 0, 0.052, 0.006),
    place(lathe([[0.0005, 0.108], [0.022, 0.106], [0.028, 0.094], [0.028, -0.094], [0.022, -0.106], [0.0005, -0.108]], 12), [0, 0.028, -0.115], [0, Math.PI / 2, 0]),
    horn([[0, 0.004, -0.05], [0, -0.05, -0.066], [0, -0.082, -0.03], [0, -0.074, 0.014]], [0.008, 0.0075, 0.0075, 0.007], { sides: 8, segs: 14, flat: 1.8 }), horn([[0, 0.0, -0.016], [0, -0.03, -0.026], [0, -0.048, -0.016]], [0.008, 0.007, 0.003], { sides: 6, segs: 6 })];
  for (let i = 0; i < 4; i++) { const z = 0.045 - i * 0.042; rec.push(place(front([[-0.03, 0], [-0.022, 0.014], [0, 0.021], [0.022, 0.014], [0.03, 0]], 0, 0.036, 0.004), [0, 0.196 - Math.max(0, i - 2) * 0.004, z], [-0.13, 0, 0])); } // overlapping lames down the spine
  for (const x of [-1, 1]) { rec.push(side([[0.105, 0.028], [0.108, 0.075], [0.095, 0.075], [0.092, 0.03]], x * 0.066, 0.02, 0.004), place(lathe([[0.012, 0.012], [0.027, 0.012], [0.03, 0.006], [0.03, -0.012]], 14), [x * 0.034, 0.17, 0.072], AXIS[x < 0 ? '-x' : 'x'])); }
  // rear of the receiver, the part closest to the player: a stepped breech plate, tang screws and a sighting notch
  const oct = (w, y0, y1, c) => chamfer(-w, y0, w, y1, c);
  rec.push(place(front(oct(0.05, -0.052, 0.045, 0.018), 0, 0.012, 0.005), [0, 0.092, 0.128], [-0.16, 0, 0]), place(front(oct(0.034, -0.036, 0.03, 0.012), 0, 0.012, 0.004), [0, 0.092, 0.137], [-0.16, 0, 0]), place(lathe([[0.0005, 0.012], [0.012, 0.012], [0.016, 0.006], [0.019, 0.006], [0.019, -0.01]], 16), [0, 0.1, 0.146], [-0.16, 0, 0]));
  const plates = [-1, 1].map((x) => side(chamfer(-0.122, 0.03, 0.092, 0.142, 0.018), x * 0.066, 0.009, 0.005));
  const g2 = [bolt([-0.112, 0.028, -0.115], '-x', 0.018, 8), bolt([0.112, 0.028, -0.115], 'x', 0.018, 8)]; for (const x of [-1, 1]) for (const [z, y] of [[0.078, 0.044], [0.078, 0.128], [-0.108, 0.128]]) g2.push(bolt([x * 0.076, y, z], x < 0 ? '-x' : 'x', 0.0085));
  for (const x of [-1, 1]) for (const y of [0.054, 0.126]) g2.push(place(bolt([0, 0, 0], 'z', 0.0075), [x * 0.04, y, 0.136 + (0.092 - y) * -0.16], [-0.16, 0, 0]));
  // hammers: raptor claws on iron hubs, thumb-worn. Pivot at the origin.
  const ham = [-1, 1].map((x) => x * 0.034), hamIron = forge(paintGeo(merge(ham.flatMap((x) => [place(lathe([[0.0005, 0.015], [0.016, 0.014], [0.02, 0.009], [0.02, -0.009], [0.016, -0.014], [0.0005, -0.015]], 12), [x, 0, 0], AXIS.x), horn([[x, 0.004, 0.002], [x, 0.03, 0.006], [x, 0.046, 0.0]], [0.013, 0.0115, 0.011], { sides: 8, segs: 5, flat: 0.8 })])), ironP));
  const hamBone = paintGeo(merge(ham.flatMap((x) => [horn([[x, 0.04, 0.002], [x * 1.1, 0.07, 0.006], [x * 1.32, 0.094, 0.036], [x * 1.45, 0.092, 0.074]], [0.0125, 0.0135, 0.0095, 0.0008], { sides: 9, segs: 10, flat: 0.72 })])), toothP(0.035, 0.09));
  const stock = paintGeo(merge([horn([[0.0, 0.026, 0.09], [0.004, 0.012, 0.15], [0.006, -0.03, 0.19], [0.0, -0.085, 0.19]], [0.034, 0.029, 0.019, 0.001], { sides: 11, segs: 16, ridges: 0.1, flat: 0.8 })]), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x120c0b, C.boneDark, 0.85 - (z - 0.1) * 5 + noise3(x * 50, y * 50, z * 50) * 0.3));
  const wrap = [place(lathe([[0.024, 0.0], [0.027, 0.01], [0.024, 0.022], [0.027, 0.034], [0.024, 0.046], [0.027, 0.058], [0.024, 0.07], [0.028, 0.082], [0.025, 0.094], [0.031, 0.106], [0.026, 0.116], [0.001, 0.118]], 10), [0, 0.005, -0.004], [Math.PI / 2 - 0.24, 0, 0], [0.92, 1.18, 1])];
  // sling charm: links and a fang, hanging from the origin down -Y
  const link = (y, t) => place(new THREE.TorusGeometry(0.0085, 0.0028, 6, 12), [0, y, 0], [0, t ? Math.PI / 2 : 0, 0], [0.8, 1.35, 1]);
  const charm = forge(paintGeo(merge([link(-0.008, 0), link(-0.026, 1), link(-0.044, 0)]), ironP)), fang = paintGeo(horn([[0, -0.054, 0], [0.003, -0.085, 0.004], [-0.004, -0.122, -0.012]], [0.012, 0.0105, 0.0008], { sides: 8, segs: 8, flat: 0.7 }), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x3a1c0c, C.tooth, (-y - 0.055) * 26));
  const eye = merge([1, -1].map((x) => place(new THREE.SphereGeometry(0.017, 12, 10), [x * 0.074, 0.166, -0.23])));
  return {
    skull: FIT(merge([skull, horns, paintGeo(merge(up), toothP(0.112, 0.07))])), jaw: merge([FIT(merge([jaw, paintGeo(merge(lo), toothP(0.014, 0.06))])), sight]), hiIron: forge(FIT(merge(hiIronRaw))), hiGold: forge(FIT(hiGoldRaw)), eye: FIT(eye), barrels: forge(paintGeo(merge(iron), ironP)), barGold: forge(paintGeo(merge(barGold), gold)), bore: merge(bore), shells: forge(paintGeo(merge(shellG), gold)),
    rec: forge(paintGeo(merge(rec), ironP)), plates: forge(paintGeo(merge(plates), ironP)), recGold: forge(paintGeo(merge(g2), gold)), hamIron, hamBone, stock, charm, fang,
    wrap: paintGeo(merge(wrap), (x, y, z, nx, ny, nz, c) => mixHex(c, 0x140b08, 0x4a2c1c, 0.5 + noise3(x * 60, y * 90, z * 60))),
  };
});
/** One spent or live shell, mouth toward +Z. Returns { brass, hull }. */
export const shellGeo = () => once('shell', () => ({ brass: forge(paintGeo(lathe([[0.0005, 0.0], [0.007, 0.0005], [0.0075, 0.003], [0.0235, 0.003], [0.0265, 0.006], [0.0265, 0.011], [0.022, 0.014], [0.022, 0.034]], 16), gold)), hull: paintGeo(lathe([[0.0225, 0.034], [0.0228, 0.07], [0.0205, 0.079], [0.013, 0.082], [0.0005, 0.077]], 16), (x, y, z, nx, ny, nz, c) => mixHex(c, 0xd0281a, 0x3a100a, (z - 0.066) * 60 + noise3(x * 90, y * 90, z * 40) * 0.35)) }));

const vA = new THREE.Vector3(), vB = new THREE.Vector3(), qA = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
/** Heavy charm on a chain: a damped pendulum driven by how its anchor moves. */
function hang(parent, pos, len = 0.1) {
  const g = group(parent, pos), p = new THREE.Vector3(), v = new THREE.Vector3(); let live = false;
  return { root: g, update(dt) { if (dt <= 0) return; parent.updateWorldMatrix(true, false); vA.set(...pos).applyMatrix4(parent.matrixWorld); if (!live) { p.copy(vA); p.y -= len; live = true; } const h = Math.min(dt, 0.033); v.y -= 14 * h; v.multiplyScalar(Math.exp(-2.2 * h)); vB.copy(p); p.addScaledVector(v, h).sub(vA); p.setLength(len).add(vA); v.copy(p).sub(vB).multiplyScalar(1 / h).clampLength(0, 4); vB.copy(p).sub(vA).normalize(); parent.getWorldQuaternion(qA).invert(); g.quaternion.setFromUnitVectors(DOWN, vB.applyQuaternion(qA)); } };
}

export function createJawbreaker(kind = 'vm') {
  const g = build(), M = mats(kind), root = group(), hinge = group(root, [0, 0.028, -0.115]), low = group(hinge, [0, -0.028, 0.115]), top = group(root, [0, 0.182, -0.1]), hi = group(top, [0, -0.182, 0.1]), hammer = group(root, [0, 0.17, 0.072]);
  const hot = clonePainted(M.iron), boreM = glowMat(0xff5a14, 0.02), eye = lavaMat({ scale: 60, crust: 0.4, heat: 1, flow: 1.2 }), muzzle = group(low, [0, BY, END - 0.02]);
  mesh(g.rec, M.iron, root); mesh(g.plates, M.plate, root); mesh(g.recGold, M.gold, root); mesh(g.stock, M.bone, root); mesh(g.wrap, M.leather, root);
  mesh(g.skull, M.bone, hi); mesh(g.hiIron, M.iron, hi); mesh(g.hiGold, M.gold, hi); mesh(g.eye, eye, hi);
  mesh(g.jaw, M.bone, low); mesh(g.barrels, hot, low); mesh(g.barGold, M.gold, low); mesh(g.bore, boreM, low); const shells = mesh(g.shells, M.gold, low);
  mesh(g.hamIron, M.iron, hammer); mesh(g.hamBone, M.bone, hammer);
  const charm = kind === 'vm' ? hang(root, [-0.08, 0.036, -0.02]) : null; if (charm) { mesh(g.charm, M.iron, charm.root); mesh(g.fang, M.bone, charm.root); }
  const st = { open: 0, heat: 0, eye: 1, cock: 1 }; let ck = 1;
  return { root, muzzle, st, shells, hinge, low, top, hammer, breech: new THREE.Vector3(0, BY, BREECH), spread: [SX, SY],
    /** st.open 0..1 swings the barrels down and the skull up. st.heat glows the barrels. st.cock 0 = hammers fallen, 1 = cocked. */
    update(dt) {
      hinge.rotation.x = -0.52 * st.open; top.rotation.x = 0.5 * st.open; ck = damp(ck, st.cock, st.cock < ck ? 90 : 18, dt); hammer.rotation.x = -0.75 + ck * 0.75;
      st.heat = damp(st.heat, 0, 1.6, dt); st.eye = damp(st.eye, 1, 5, dt); hot.userData.u.uHeat.value = clamp(st.heat * 0.2 - 0.03); boreM.color.set(0xff5a14).multiplyScalar(0.01 + st.heat * st.heat * 3.5); eye.uniforms.uHeat.value = 0.75 * st.eye; if (charm) charm.update(dt);
    } };
}
