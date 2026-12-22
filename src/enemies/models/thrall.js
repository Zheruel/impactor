// Thrall: hunched, starved imp that hunts in packs. Oversized grinning skull, black needle limbs, a sulphur sac burning behind its ribs.
import * as THREE from 'three';
import { horn, place } from '../../sculpt/parts.js';
import { TAU, clamp, damp, lerp, smoothstep, noise3, fbm3, ridge3, rng } from '../../core/util.js';
import { Biped, Mixer, PARRY, channels, claw, compile, flipX, gibMats, meatChunk, tailFloor, tailInfo } from './shared-small.js';
import { Species, blob, chainEnds, chainFloor, deadMat, demonMat, director, fallActs, fit, hornShade, limbOf, piece, rigUp } from './shared-horde.js';

const BONES = [
  { name: 'hips', pos: [0, 0.5, -0.1] }, { name: 'chest', parent: 'hips', pos: [0, 0.6, 0.06] }, { name: 'neck', parent: 'chest', pos: [0, 0.71, 0.2] }, { name: 'head', parent: 'neck', pos: [0, 0.82, 0.28], axis: [0, 0, 1] }, { name: 'jaw', parent: 'head', pos: [0, 0.8, 0.3], axis: [0, 0, 1] }, { name: 'sac', parent: 'chest', pos: [0, 0.52, 0.1], axis: [0, 0, 1] },
  { name: 'tail1', parent: 'hips', pos: [0, 0.5, -0.2] }, { name: 'tail2', parent: 'tail1', pos: [0, 0.49, -0.42] }, { name: 'tail3', parent: 'tail2', pos: [0, 0.52, -0.64] },
  ...['L', 'R'].flatMap((S) => { const x = S === 'L' ? 1 : -1; return [
    { name: `arm${S}`, parent: 'chest', pos: [x * 0.1, 0.66, 0.18] }, { name: `fore${S}`, parent: `arm${S}`, pos: [x * 0.23, 0.47, 0.08] }, { name: `hand${S}`, parent: `fore${S}`, pos: [x * 0.215, 0.34, 0.31], axis: [0, 0, 1] },
    { name: `thigh${S}`, parent: 'hips', pos: [x * 0.075, 0.49, -0.1] }, { name: `shin${S}`, parent: `thigh${S}`, pos: [x * 0.14, 0.33, 0.07] }, { name: `meta${S}`, parent: `shin${S}`, pos: [x * 0.13, 0.17, -0.12] }, { name: `toes${S}`, parent: `meta${S}`, pos: [x * 0.13, 0.04, 0.0], axis: [0, 0, 1] },
  ]; }),
];
const K = Object.fromEntries(Object.entries({ ash: 0xb01c12, bone: 0x33241f, grey: 0x857668, ink: 0x0c0807, black: 0x171011, blood: 0x86120b, red: 0xb8230f, sulphur: 0xffc21a }).map(([k, v]) => [k, new THREE.Color(v)]));
const REG = { head: { bones: ['neck', 'head', 'jaw'], r: 0.045 }, armL: { bones: ['foreL', 'handL'], r: 0.024 }, armR: { bones: ['foreR', 'handR'], r: 0.024 }, legL: { bones: ['shinL', 'metaL', 'toesL'], r: 0.034 }, legR: { bones: ['shinR', 'metaR', 'toesR'], r: 0.034 }, tail: { bones: ['tail2', 'tail3'], r: 0.03 } };

function skull() {
  const eye = (i) => { const x = Math.abs(i.x) - 0.066, y = i.y - 0.95, a = y * 0.9 - x * 0.45; return Math.hypot(x * 0.8, a * 1.25, (i.z - 0.46) * 0.6); };
  return piece(0.0112, 720, (s) => {
    const b = 'root', o = (k) => ({ k });
    s.ellipsoid(b, [0, 0.965, 0.33], [0.1, 0.085, 0.14], o(0.03)).limb(b, [0, 0.91, 0.42], [0, 0.866, 0.6], 0.06, 0.036, o(0.025)).limb(b, [0, 0.93, 0.5], [0, 0.893, 0.6], 0.022, 0.016, o(0.01)); // low cranium, long snout
    s.limb(b, [0, 1.045, 0.24], [0, 0.965, 0.47], 0.022, 0.012, o(0.01)); // crest
    s.sym((x) => { s.limb(b, [x * 0.118, 1.02, 0.36], [x * 0.03, 0.935, 0.52], 0.03, 0.02, o(0.008)).limb(b, [x * 0.112, 0.905, 0.37], [x * 0.05, 0.868, 0.56], 0.025, 0.017, o(0.008)).limb(b, [x * 0.112, 0.93, 0.3], [x * 0.106, 0.83, 0.33], 0.03, 0.028, o(0.01)).limb(b, [x * 0.118, 0.93, 0.39], [x * 0.112, 1.0, 0.33], 0.018, 0.02, o(0.008)); // brow, cheekbone, jaw hinge, temple bar
      s.ellipsoid(b, [x * 0.068, 0.947, 0.468], [0.036, 0.026, 0.04], { carve: true, k: 0.006, rot: [0, 0, x * -0.42] }).ellipsoid(b, [x * 0.1, 0.885, 0.44], [0.02, 0.014, 0.055], { carve: true, k: 0.006 }).ellipsoid(b, [x * 0.1, 0.975, 0.3], [0.022, 0.03, 0.04], { carve: true, k: 0.008 }).ellipsoid(b, [x * 0.017, 0.893, 0.625], [0.009, 0.014, 0.026], { carve: true, k: 0.004 }); });
    s.ellipsoid(b, [0, 0.832, 0.47], [0.042, 0.028, 0.13], { carve: true, k: 0.012 });
  }, (i, c, f) => {
    const n = fbm3(i.x * 30, i.y * 30, i.z * 30, 3), v = Math.abs(noise3(i.x * 26, i.y * 18, i.z * 26)); c.copy(K.bone).lerp(K.black, clamp(0.3 + n)); f[3] = 0.95; if (v < 0.08) c.lerp(K.ink, 0.6);
    c.lerp(K.blood, smoothstep(0.38, 0.26, i.z + n * 0.08) * 0.75); c.lerp(K.ink, smoothstep(0.93, 0.87, i.y + n * 0.03) * smoothstep(0.5, 0.36, i.z) * 0.7); const e = eye(i); if (i.ao < 0.7) c.lerp(K.blood, clamp((0.7 - i.ao) * 1.5)); c.lerp(K.blood, smoothstep(0.066, 0.046, e) * 0.7); c.lerp(K.ink, smoothstep(0.046, 0.028, e));
    if (i.y < 0.874 && i.z > 0.36) { c.copy(K.red).lerp(K.blood, 0.4); f[2] = 1; f[3] = 0; } if (i.ny < -0.5) { c.copy(K.blood).multiplyScalar(0.4); f[1] = 0.1; f[2] = 1; f[3] = 0; } return c;
  }, [(x, y, z) => (ridge3(x * 24, y * 24, z * 24, 2) - 0.6) * 0.007, 0.006], 1.6);
}
function jaw() {
  return piece(0.0118, 240, (s) => { const b = 'root'; s.sym((x) => { s.limb(b, [x * 0.102, 0.835, 0.32], [x * 0.078, 0.783, 0.44], 0.029, 0.024, { k: 0.012 }).limb(b, [x * 0.078, 0.783, 0.44], [x * 0.018, 0.79, 0.6], 0.023, 0.024, { k: 0.014 }).limb(b, [x * 0.09, 0.79, 0.37], [x * 0.03, 0.758, 0.55], 0.012, 0.014, { k: 0.008 }); }); s.ellipsoid(b, [0, 0.782, 0.45], [0.05, 0.012, 0.1], { k: 0.012 }); },
    (i, c, f) => { const n = fbm3(i.x * 30, i.y * 30, i.z * 30, 2); c.copy(K.bone).lerp(K.blood, clamp(smoothstep(0.42, 0.3, i.z + n * 0.05) + (i.ny > 0.3 ? 0.9 : 0))); if (i.ny > 0.3) { f[2] = 1; f[1] = 0.12; } else f[3] = 0.8; return c; }, null, 1.2);
}
function species() {
  const S = new Species({ bones: BONES, regions: REG, body: { cell: 0.0185, blend: 0.03, tris: 1050, sharp: 1.25 },
    sculpt: (s) => {
      s.ellipsoid('chest', [0, 0.605, 0.1], [0.098, 0.1, 0.14], { k: 0.03, rot: [0.25, 0, 0] }).ellipsoid('chest', [0, 0.69, 0.1], [0.075, 0.06, 0.13], { k: 0.03, tag: 'back' }).limb('hips', [0, 0.52, -0.16], [0, 0.55, 0.0], 0.062, 0.052, { k: 0.04 });
      for (let i = 0; i < 7; i++) { const z = 0.2 - i * 0.062, y = 0.752 - Math.max(0, i - 1.5) * 0.031; s.ball(i < 4 ? 'chest' : 'hips', [0, y, z], 0.026, { k: 0.01, tag: 'back' }); } // spine knuckles
      s.ellipsoid('chest', [0, 0.55, 0.18], [0.062, 0.075, 0.1], { carve: true, k: 0.02 }); // open belly
      s.limb('neck', [0, 0.7, 0.18], [0, 0.83, 0.28], 0.047, 0.042, { k: 0.02 });
      s.sym((x, q) => {
        s.limb('neck', [x * 0.045, 0.66, 0.2], [x * 0.04, 0.84, 0.29], 0.018, 0.015, { k: 0.007, tag: 'red' }).limb('chest', [x * 0.03, 0.73, 0.06], [x * 0.095, 0.69, 0.18], 0.034, 0.036, { k: 0.014, tag: 'back' }).limb('chest', [x * 0.06, 0.7, 0.04], [x * 0.07, 0.56, -0.02], 0.03, 0.018, { k: 0.01, tag: 'red' });
        const a = [x * 0.1, 0.66, 0.18], e = [x * 0.23, 0.47, 0.08], w = [x * 0.215, 0.34, 0.31]; s.ball(`arm${q}`, a, 0.046, { k: 0.012, tag: 'back' }).limb(`arm${q}`, a, e, 0.026, 0.017, { k: 0.01 }).limb(`arm${q}`, [x * 0.13, 0.63, 0.19], [x * 0.2, 0.53, 0.13], 0.025, 0.015, { k: 0.007, tag: 'red' }).ball(`fore${q}`, e, 0.022, { k: 0.008 }).limb(`fore${q}`, e, w, 0.02, 0.014, { k: 0.01 }).limb(`fore${q}`, [x * 0.242, 0.46, 0.12], [x * 0.226, 0.38, 0.24], 0.022, 0.012, { k: 0.007, tag: 'red' }).ellipsoid(`hand${q}`, [x * 0.215, 0.335, 0.335], [0.03, 0.02, 0.036], { k: 0.01 });
        s.limb(`thigh${q}`, [x * 0.075, 0.51, -0.1], [x * 0.135, 0.35, 0.05], 0.064, 0.03, { k: 0.018 }).limb(`thigh${q}`, [x * 0.09, 0.52, -0.04], [x * 0.145, 0.38, 0.055], 0.036, 0.02, { k: 0.008, tag: 'red' }).limb(`thigh${q}`, [x * 0.07, 0.48, -0.17], [x * 0.125, 0.35, 0.0], 0.042, 0.02, { k: 0.009, tag: 'red' });
        s.ball(`shin${q}`, [x * 0.14, 0.335, 0.068], 0.029, { k: 0.01 }).limb(`shin${q}`, [x * 0.14, 0.33, 0.06], [x * 0.13, 0.18, -0.11], 0.023, 0.014, { k: 0.01 }).limb(`shin${q}`, [x * 0.137, 0.29, 0.0], [x * 0.132, 0.22, -0.08], 0.031, 0.014, { k: 0.008, tag: 'red' }).limb(`meta${q}`, [x * 0.13, 0.175, -0.125], [x * 0.13, 0.045, 0.0], 0.018, 0.017, { k: 0.01 }).ellipsoid(`toes${q}`, [x * 0.13, 0.03, 0.02], [0.03, 0.02, 0.034], { k: 0.01 });
      });
      const t = [[0, 0.51, -0.16, 0.05], [0, 0.49, -0.42, 0.028], [0, 0.52, -0.64, 0.017], [0, 0.585, -0.86, 0.0135]]; for (let i = 0; i < 3; i++) s.limb(`tail${i + 1}`, t[i], t[i + 1], t[i][3], t[i + 1][3], { k: 0.02 });
      // Ribs and sinew carved straight into the surface.
      s.displace((x, y, z) => { const rib = z < 0.24 && z > -0.02 && y < 0.72 && y > 0.5 ? Math.sin((z - (0.7 - y) * 0.25) * 128) * 0.008 * smoothstep(0.03, 0.07, Math.abs(x)) : 0; return rib + (ridge3(x * 18, y * 18, z * 10, 2) - 0.62) * 0.008; }, 0.014);
    },
    paint: (i, c, f) => {
      const n = fbm3(i.x * 14, i.y * 14, i.z * 14, 3), body = /hips|chest|neck|tail/.test(i.bone); const up = clamp((i.y - (i.bone.startsWith('tail') ? 0.485 : 0.6)) / 0.1 + i.ny * 0.35 + n * 0.45);
      c.copy(K.blood).lerp(K.red, clamp(0.45 + n)); if (i.tag === 'red') c.lerp(K.red, 0.4); f[2] = 0.55; const fib = Math.abs(noise3(i.x * 60, i.y * 22, i.z * 22)); if (fib < 0.1) c.lerp(K.ink, 0.5);
      if (body) { const pale = smoothstep(0.35, 0.62, up); c.lerp(K.ash, pale * 0.96); f[3] = 0; if (i.bone.startsWith('tail')) c.lerp(K.ink, smoothstep(-0.5, -0.72, i.z)); if (Math.abs(noise3(i.x * 20, i.y * 20, i.z * 20)) < 0.07) c.lerp(K.blood, 0.5); if (i.z > 0.06 && i.y < 0.6 && Math.abs(i.x) < 0.06) { f[1] = 0.6; c.copy(K.blood); } }
      else { const h = i.bone.startsWith('arm') ? smoothstep(0.5, 0.42, i.y + n * 0.05) : i.bone.startsWith('thigh') ? smoothstep(0.42, 0.3, i.y + n * 0.06) : 1; const top = i.tag === 'back' ? 1 : 0; c.lerp(K.ash, top * 0.9); c.lerp(K.black, h * 0.94); f[2] = 0.4 * (1 - h * 0.6); }
      return c;
    } });
  S.capSides = 5; // Head.
  S.part('head', skull()); S.part('jaw', jaw()); const T = { color: 0xd9bd7c, fx: [1, 0, 0.45, 1], lod: 1, imp: 9 };
  S.part('jaw', horn([[0, 0.805, 0.34], [0, 0.808, 0.45], [0, 0.822, 0.54], [0.008, 0.846, 0.61]], [0.022, 0.022, 0.015, 0.002], { sides: 5, segs: 4, flat: 0.5 }), { color: 0xc02a14, fx: [0, 1, 1, 0], lod: 1 });
  for (const x of [1, -1]) {
    for (let i = 0; i < 6; i++) { const u = i / 5, z = lerp(0.41, 0.628, u), bx = x * lerp(0.074, 0.012, u ** 1.5), h = [0.034, 0.05, 0.04, 0.072, 0.046, 0.066][i]; S.part('head', claw([[bx, 0.868, z], [bx * 1.1, 0.868 - h * 0.5, z + 0.005], [bx * 1.05, 0.868 - h, z - 0.004]], 0.0105, { segs: 2, sides: 3, capStart: false }), T); }
    for (let i = 0; i < 5; i++) { const u = i / 4, z = lerp(0.41, 0.612, u), bx = x * lerp(0.08, 0.018, u ** 1.4), h = [0.04, 0.034, 0.055, 0.042, 0.082][i]; S.part('jaw', claw([[bx, 0.806, z], [bx * 1.12, 0.806 + h * 0.5, z + 0.007], [bx * 1.14, 0.806 + h, z]], 0.01, { segs: 2, sides: 3, capStart: false }), T); }
    S.part('head', place(new THREE.IcosahedronGeometry(0.02, 0).deleteAttribute('uv'), [x * 0.068, 0.946, 0.457], [0, x * 0.35, x * 0.42], [1.35, 0.66, 0.9]), { glow: 1 });
    const q = x > 0 ? 'L' : 'R'; for (const [dx, l] of [[-0.024, 0.14], [0.004, 0.175], [0.032, 0.145]]) { const p = [x * (0.215 + dx), 0.33, 0.355]; S.part(`hand${q}`, claw([p, [p[0] + x * dx * 0.8, 0.342, 0.355 + l * 0.45], [p[0] + x * dx, 0.3, 0.355 + l * 0.85], [p[0] + x * dx, 0.235, 0.355 + l * 0.95]], 0.016, { segs: 4, sides: 3 }), { color: 0x241816, fx: [1, 0, 0.7, 1] }); }
    for (const dx of [-0.026, 0, 0.026]) S.part(`toes${q}`, claw([[x * 0.13 + dx * 0.7, 0.028, 0.02], [x * 0.13 + dx * 1.3, 0.034, 0.075], [x * 0.13 + dx * 1.6, 0.006, 0.125]], 0.0155, { segs: 2, sides: 3 }), { color: 0x1c1312, fx: [0, 0, 0.5, 1] });
    for (let i = 0; i < 3; i++) { const z = 0.17 - i * 0.055; S.part('chest', horn([[x * 0.075, 0.625, z], [x * 0.092, 0.55, z + 0.015], [x * 0.055, 0.475 + i * 0.012, z + 0.04], [x * 0.018, 0.468 + i * 0.014, z + 0.05]], [0.0085, 0.0105, 0.009, 0.003], { sides: 4, segs: 4 }), { color: 0xe0cda4, fx: [0, 0, 0, 1], lod: 1 }); } // loose ribs over the sac
  }
  // The sac.
  S.part('sac', blob([0, 0.545, 0.14], [0.05, 0.056, 0.066], 2, 0.24, 2.6), { color: 0xffb030, glow: 2 }); return S;
}
/** Variants: 0 = swept goat horns, 1 = one tall snapped horn and a spiked back, 2 = ram stubs and a double crest. */
function extras(v) {
  const R = rng(5 + v * 11), out = [], add = (bone, pts, r, o = {}) => out.push({ bone, geometry: horn(pts, r, { sides: 5, segs: 5, ridges: 0.12, ...o }), color: hornShade(pts[0], pts[pts.length - 1], 0x3a2a22, 0x0a0605), fx: [0, 0, 0.25, 1] });
  for (const x of [1, -1]) { if (v === 0) add('head', [[x * 0.075, 1.02, 0.36], [x * 0.13, 1.12, 0.3], [x * 0.15, 1.2, 0.2], [x * 0.12, 1.27, 0.1]], [0.026, 0.021, 0.013, 0.001], { segs: 6 }); else if (v === 1) add('head', x > 0 ? [[0.06, 1.02, 0.36], [0.11, 1.16, 0.34], [0.12, 1.29, 0.28], [0.07, 1.4, 0.24]] : [[-0.06, 1.02, 0.36], [-0.1, 1.08, 0.33], [-0.115, 1.12, 0.31]], x > 0 ? [0.029, 0.023, 0.014, 0.001] : [0.028, 0.023, 0.014]); else add('head', [[x * 0.08, 1.0, 0.36], [x * 0.17, 1.03, 0.28], [x * 0.2, 0.96, 0.27], [x * 0.18, 0.9, 0.35], [x * 0.165, 0.91, 0.44]], [0.03, 0.027, 0.021, 0.014, 0.001], { segs: 8 }); }
  const n = v === 1 ? 6 : 5; for (let i = 0; i < n; i++) { const z = 0.17 - i * 0.075, y = 0.765 - Math.max(0, i - 1) * 0.04, l = (v === 1 ? 0.17 : 0.1) * (1 - i * 0.1) * R.range(0.8, 1.25); add(i < 3 ? 'chest' : 'hips', [[0, y - 0.02, z], [R.range(-0.01, 0.01), y + l * 0.5, z - l * 0.25], [R.range(-0.02, 0.02), y + l, z - l * 0.75]], [0.017, 0.012, 0.001], { segs: 3, sides: 4 }); }
  add('tail3', [[0, 0.57, -0.8], [0, 0.625, -0.92], [0, 0.73, -1.0]], [0.017, 0.016, 0.001], { segs: 3, sides: 4 }); return out;
}

const CH = channels(['hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sw', 'np', 'nw', 'dp', 'dw', 'dr', 'jaw', 'au', 'ao', 'el', 'tp', 'tw', 'air', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz', 'Lt', 'Rt', 'mt', 'look', 'gLy', 'gLz', 'gRy', 'gRz', 'shake', 'sac']), I = CH.id;
/* Same vocabulary as the Gorehound. sac = belly swelling. */
const ACT = compile(CH, { ...fit(CH, fallActs(0.5, { back: 0.21, side: 0.13, front: 0.15 })),
  leap: { hy: [0, 0, 0.26, -0.2, 0.38, -0.21, 0.44, 0.06, 0.7, 0.04, 0.92, -0.08, 1, -0.06], hz: [0, 0, 0.28, -0.1, 0.38, -0.12, 0.46, 0.05, 1, 0], hp: [0, 0, 0.28, 0.12, 0.38, 0.0, 0.46, -0.6, 0.7, -0.35, 1, 0.1], sp: [0, 0, 0.28, 0.25, 0.46, -0.25, 0.75, -0.1, 1, 0.1], np: [0, 0, 0.3, -0.35, 0.46, 0.25, 0.7, 0.35, 1, 0.1], dp: [0, 0, 0.3, 0.1, 0.5, 0.15, 1, 0], jaw: [0, 0, 0.3, 0.5, 0.44, 1.2, 0.72, 1.25, 0.8, 0.1, 1, 0.2], au: [0, 0, 0.3, -0.5, 0.46, 1.3, 0.7, 1.5, 0.84, 0.3, 1, 0], ao: [0, 0, 0.3, 1.0, 0.46, 1.0, 0.72, 0.7, 0.84, -0.1, 1, 0], el: [0, 0, 0.3, 0.6, 0.48, -0.9, 0.72, -1, 0.86, 0.5, 1, 0], tp: [0, 0, 0.3, 0.7, 0.46, -0.4, 0.8, 0.3, 1, 0], air: [0, 0, 0.38, 0, 0.45, 1, 0.94, 1, 1, 0.6], shake: [0, 0, 0.2, 0.3, 0.36, 1, 0.42, 0], sac: [0, 0, 0.36, 0.35, 0.5, 0, 1, 0],
    Lz: [0, 0, 0.44, -0.2, 0.6, 0.2, 0.85, 0.3, 1, 0.1], Ly: [0, 0, 0.44, 0, 0.6, 0.22, 0.85, 0.2, 1, 0.04], Rz: [0, 0, 0.44, -0.25, 0.64, 0.1, 0.85, 0.25, 1, 0.06], Ry: [0, 0, 0.44, 0.02, 0.64, 0.2, 0.85, 0.16, 1, 0.02], Lx: [0, 0, 0.6, 0.05, 1, 0], Rx: [0, 0, 0.6, 0.05, 1, 0], Lt: [0, 0, 0.45, 0.9, 0.7, -0.5, 1, -0.2], Rt: [0, 0, 0.45, 0.9, 0.7, -0.5, 1, -0.2], mt: [0, 0, 0.6, 0.7, 1, 0.3] },
  bite: { hz: [0, 0, 0.28, -0.1, 0.44, 0.2, 0.6, 0.16, 1, 0], hy: [0, 0, 0.28, -0.08, 0.44, -0.04, 1, 0], hp: [0, 0, 0.28, -0.2, 0.44, 0.22, 1, 0], np: [0, 0, 0.28, -0.4, 0.44, 0.1, 0.6, 0.15, 1, 0], dp: [0, 0, 0.28, 0.3, 0.4, -0.3, 0.48, 0.15, 1, 0], dr: [0, 0, 0.28, 0.4, 0.46, -0.1, 0.56, -0.7, 0.68, 0.6, 0.8, -0.3, 1, 0], jaw: [0, 0, 0.26, 0.9, 0.4, 1.3, 0.47, 0, 0.8, 0.1, 1, 0], au: [0, 0, 0.28, 0.9, 0.44, 0.3, 1, 0], ao: [0, 0, 0.28, 1, 0.44, 0.1, 1, 0], el: [0, 0, 0.28, -0.5, 0.46, 0.5, 1, 0], tp: [0, 0, 0.28, 0.4, 0.46, -0.2, 1, 0], gRz: [0, 0, 0.3, 0, 0.44, 0.28, 0.72, 0.28, 0.92, 0, 1, 0], gRy: [0, 0, 0.3, 0, 0.37, 0.09, 0.44, 0, 0.72, 0, 0.82, 0.06, 0.92, 0, 1, 0] },
  roar: { hy: [0, 0, 0.3, -0.08, 0.5, 0.05, 0.85, 0.03, 1, 0], hp: [0, 0, 0.3, 0.2, 0.5, -0.5, 0.85, -0.4, 1, 0], np: [0, 0, 0.3, 0.2, 0.5, -0.1, 1, 0], jaw: [0, 0, 0.3, 0.1, 0.48, 1.3, 0.85, 1.2, 1, 0], au: [0, 0, 0.5, 1, 0.85, 0.9, 1, 0], ao: [0, 0, 0.5, 1.4, 0.85, 1.2, 1, 0], shake: [0, 0, 0.4, 0, 0.5, 1, 0.85, 1, 1, 0], sac: [0, 0, 0.5, 0.3, 1, 0], dr: [0, 0, 0.5, 0.3, 0.7, -0.3, 1, 0] },
  stagger: { hz: [0, 0, 0.14, -0.18, 0.5, -0.12, 1, 0], hy: [0, 0, 0.14, 0.02, 0.42, -0.13, 0.75, -0.08, 1, 0], hp: [0, 0, 0.12, -0.55, 0.42, 0.25, 1, 0], hr: [0, 0, 0.14, 0.35, 0.45, -0.25, 0.75, 0.12, 1, 0], sp: [0, 0, 0.14, -0.4, 0.45, 0.3, 1, 0], sw: [0, 0, 0.14, 0.5, 0.5, -0.3, 1, 0], np: [0, 0, 0.12, -0.6, 0.42, 0.4, 1, 0], nw: [0, 0, 0.14, 0.5, 0.5, -0.4, 0.8, 0.2, 1, 0], dr: [0, 0, 0.14, 0.7, 0.5, -0.5, 0.75, 0.3, 1, 0], jaw: [0, 0, 0.1, 1.2, 0.45, 0.5, 1, 0], au: [0, 0, 0.14, 1.3, 0.5, -0.2, 1, 0], ao: [0, 0, 0.14, 1.5, 0.5, 0.4, 1, 0], tp: [0, 0, 0.14, -0.4, 0.5, 0.4, 1, 0], gLz: [0, 0, 0.05, 0, 0.2, -0.2, 0.8, -0.2, 0.95, 0, 1, 0], gLy: [0, 0, 0.05, 0, 0.12, 0.08, 0.2, 0, 0.8, 0, 0.88, 0.05, 0.95, 0, 1, 0] },
  burst: { hy: [0, 0, 0.3, -0.12, 0.7, -0.02, 0.88, 0.07, 1, 0.08], hp: [0, 0, 0.3, 0.3, 0.7, -0.45, 1, -0.75], sp: [0, 0, 0.3, 0.3, 0.7, -0.35, 1, -0.6], np: [0, 0, 0.3, 0.3, 0.7, -0.5, 1, -0.8], dp: [0, 0, 0.7, -0.2, 1, -0.35], jaw: [0, 0, 0.3, 0.4, 0.7, 1.2, 1, 1.5], au: [0, 0, 0.3, -0.4, 0.7, 1.1, 1, 1.5], ao: [0, 0, 0.3, 0.2, 0.7, 1.5, 1, 1.9], el: [0, 0, 0.3, 0.9, 0.7, -0.5, 1, -0.9], tp: [0, 0, 0.7, 0.4, 1, 0.7], shake: [0, 0, 0.3, 0.4, 0.8, 1.4, 1, 2], sac: [0, 0, 0.2, 0.3, 0.3, 0.15, 0.45, 0.7, 0.55, 0.5, 0.72, 1.2, 0.8, 1.0, 1, 2.1], look: [0, 0, 0.5, -1, 1, -1] },
});
const GAIT = { hips: 'hips', legs: ['L', 'R'].map((S) => ({ thigh: `thigh${S}`, shin: `shin${S}`, meta: `meta${S}`, toes: `toes${S}`, side: S === 'L' ? 1 : -1 })), freq: (v) => 1.6 + 0.42 * Math.min(v, 7) + 0.12 * Math.max(0, v - 7), sweep: (v) => clamp(0.26 + v * 0.055, 0.2, 0.62), lift: (v) => 0.07 + 0.018 * Math.min(v, 8), bob: (v) => 0.014 + 0.005 * Math.min(v, 9), bias: (v) => 0.008 * Math.min(v, 9) };
const TI = tailInfo(BONES, ['tail1', 'tail2', 'tail3'], [0, 0.7, -0.98]);
const NECK = chainEnds(BONES, ['neck', 'head'], [0, 0.9, 0.52]), TAIL = chainEnds(BONES, ['tail1', 'tail2', 'tail3'], [0, 0.72, -0.98]), ARM = { L: chainEnds(BONES, ['armL', 'foreL', 'handL'], [0.215, 0.28, 0.5]), R: chainEnds(BONES, ['armR', 'foreR', 'handR'], [-0.215, 0.28, 0.5]) }, FN = [0.12, 0.17], FT = [0.05, 0.03, 0.02], FA = [0.03, 0.02, 0.015];
const MARKS = { leap: 0.4, bite: 0.45, stagger: 0.12, roar: 0.45, burst: 0.92, death: 0.45 };
const HITS = [['head', [0, 0.92, 0.42], 0.15, 'head'], ['chest', [0, 0.62, 0.12], 0.17, 'body'], ['hips', [0, 0.52, -0.12], 0.13, 'body'], ['thighL', [0.11, 0.42, -0.02], 0.08, 'limb'], ['thighR', [-0.11, 0.42, -0.02], 0.08, 'limb'], ['shinL', [0.13, 0.22, -0.03], 0.07, 'limb'], ['shinR', [-0.13, 0.22, -0.03], 0.07, 'limb'], ['foreL', [0.22, 0.41, 0.2], 0.07, 'limb'], ['foreR', [-0.22, 0.41, 0.2], 0.07, 'limb'], ['tail2', [0, 0.5, -0.45], 0.06, 'limb']];
const LOOK = [{ scale: 1, tint: 0xffffff }, { scale: 1.1, tint: 0xf0c8b8 }, { scale: 0.93, tint: 0xc8a8b0 }];
let cache = null;
function assets(v) {
  cache ??= { sp: species(), mat: demonMat({ scale: 3.4, boneScale: 4.6, rough: 0.6, fill: 0.3, rim: 0.6, contrast: 1.5, bump: 1.6 }), built: [] }; if (cache.built[v]) return cache.built[v]; const B = cache.sp.build(extras(v), [1500, 480]); cache.limb ??= deadMat(cache.mat);
  const M = gibMats().meat, s = LOOK[v].scale; B.gibs = ['head', 'armL', 'legR', 'tail'].map((k) => { const l = limbOf(B, k, k === 'head' ? s * 1.12 : s); return { geometry: l.geometry, material: cache.limb, size: l.size }; }); cache.meat ??= [meatChunk(0.09, 3), meatChunk(0.07, 8, { bone: false })]; B.gibs.push(...cache.meat.map((geometry) => ({ geometry, material: M, size: 0.12 }))); return (cache.built[v] = B);
}

/** Horde fodder. Actions: leap (mark 0.4 = feet leave the ground), bite, stagger, burst (swells, pops at mark 0.92), roar, death. */
export function createThrall(args = {}) {
  const v = clamp((args.variant ?? 0) | 0, 0, 2), B = assets(v), L = LOOK[v];
  const rig = rigUp(B, { mat: cache.mat, limbMat: cache.limb, scale: L.scale, tint: L.tint, eye: [0xffb21e, 7], core: [6, 2.6, 0.22], hits: HITS, marks: MARKS, radius: 0.34, height: 1.12, gibs: B.gibs, springs: ['chest', 'neck', 'head', 'armL', 'armR', 'tail1'], woundR: 0.05, woundMax: 0.12, flinch: 24, boneScale: { head: 1.12 },
    sockets: { mouth: ['head', [0, 0.84, 0.56]], chest: ['chest', [0, 0.55, 0.16]], handL: ['handL', [0.215, 0.3, 0.46]], handR: ['handR', [-0.215, 0.3, 0.46]] } });
  const b = rig.bones, u = rig.m.userData.u, mix = new Mixer(CH, ACT, 11), legs = new Biped({ boneDefs: BONES }, b, GAIT), eye0 = rig.eyes.color.clone(), core0 = u.uCore.value.clone(), seed = Math.random() * 50, sk = 1 / L.scale, hip0 = b.hips.userData.rest, tails = [b.tail1, b.tail2, b.tail3], st = {}, tl = new Float32Array(3), P0 = [b.hips, b.chest], P1 = [b.hips], NK = [b.neck, b.head], AL = [b.armL, b.foreL, b.handL], AR = [b.armR, b.foreR, b.handR]; rig.gait = legs;
  let vs = 0, lean = 0, ay = 0, ap = 0, stun = 0, tele = 0, hold = 0, skip = Math.random() < 0.5 ? 1 : 0; b.head.scale.setScalar(1.12);
  rig.update = (dt0, p) => {
    let dt = dt0; if (rig.lod === 2) { hold += dt0; skip ^= 1; if (skip) return; dt = hold; hold = 0; } else if (hold) { dt += hold; hold = 0; }
    director(st, dt, p, rig.hitDir); const time = (p.time || 0) + seed, V = mix.update(dt, st.a, st.t), dead = st.dead ? smoothstep(0.06, 0.3, st.t) : 0, live = 1 - dead, speed = (p.speed || 0) * sk, strafe = (p.strafe || 0) * sk, turn = p.turn || 0, hurt = (p.hurt || 0) * live, hs = p.hurtSide || 1;
    vs = damp(vs, speed, 9, dt); lean = damp(lean, clamp(-turn * (0.06 + speed * 0.02) - strafe * 0.04, -0.5, 0.5), 8, dt); stun = damp(stun, (p.stun || 0) * live, 8, dt); ay = damp(ay, p.aimYaw || 0, 10, dt); ap = damp(ap, p.aimPitch || 0, 10, dt);
    const airT = Math.max(V[I.air], p.grounded === false && !st.a ? 0.8 : 0), run = clamp(vs / 7) * live, mv = legs.move * live; legs.step(dt, speed * live, strafe * live, turn * live, airT);
    const ph = legs.phase * TAU, idle = (1 - mv) * live, bob = legs.bob * (1 - airT), sway = legs.sway * (1 - airT), sh = V[I.shake] * Math.sin(time * 51), sh2 = V[I.shake] * Math.sin(time * 43 + 1), br = Math.sin(time * 4.6), jit = idle * (noise3(time * 2.2, 3) > 0.35 ? noise3(time * 9, 8) : 0), f = rig.flinch.hip.x, s2 = Math.sin(ph * 2 + 0.6) * mv;
    if (st.a === 'flail' || (st.a === 'launch' && st.t < 0.55)) { const w = Math.sin(time * 21), w2 = Math.cos(time * 18); V[I.au] += w * 0.5; V[I.Lz] += w * 0.16; V[I.Rz] -= w * 0.16; V[I.Ly] += w2 * 0.08; V[I.tw] += w2 * 0.4; }
    const bk = (rig.buckle || 0) * live; rig.buckle = damp(rig.buckle || 0, 0, 5, dt);
    b.hips.position.set(hip0.x - sway * 0.02 + f.x, hip0.y + V[I.hy] + bob - 0.07 * live - 0.01 * run + idle * br * 0.006 - stun * 0.07 - Math.abs(bk) * 0.1 + f.y * live + sh * 0.004, hip0.z + V[I.hz] + f.z);
    const hpP = V[I.hp] * st.flip + 0.12 * live + run * 0.06 + s2 * 0.06 - hurt * 0.2, hpY = V[I.hw] + Math.sin(ph) * 0.16 * mv + hs * hurt * 0.2, hpR = V[I.hr] + lean + sway * 0.1 + bk * -0.35; b.hips.rotation.set(hpP, hpY, hpR);
    b.chest.rotation.set(V[I.sp] - 0.66 * live * (1 - 0.35 * run) - s2 * 0.06 + br * 0.03 * idle + stun * 0.2, V[I.sw] - Math.sin(ph) * 0.24 * mv + hs * hurt * 0.3, -sway * 0.1 - lean * 0.3 + jit * 0.06);
    const lk = live * (1 + V[I.look]), carry = -(hpP - V[I.hp] * st.flip) * 0.7, yaw = clamp(ay, -1.2, 1.2) * lk, pit = -clamp(ap, -0.8, 0.8) * lk;
    b.neck.rotation.set(0.98 * live * (1 - 0.3 * run) + V[I.np] * 0.7 + carry + pit * 0.4 + stun * 0.3, V[I.nw] * 0.6 + yaw * 0.5 + jit * 0.25, -lean * 0.4 + Math.sin(time * 1.9) * 0.08 * idle);
    b.head.rotation.set(-0.42 * live + V[I.np] * 0.3 + V[I.dp] + pit * 0.6 - s2 * 0.05 + sh * 0.03, V[I.nw] * 0.4 + V[I.dw] + yaw * 0.5 + hs * hurt * 0.4 + sh2 * 0.05, V[I.dr] - lean * 0.4 + idle * noise3(time * 0.8, 9) * 0.45 + jit * 0.5);
    b.jaw.rotation.x = V[I.jaw] * 0.62 + (idle * (0.12 + 0.06 * br) + run * (0.3 + 0.12 * Math.sin(ph * 2)) + stun * 0.4) * (1 - clamp(V[I.jaw] * 2)) + hurt * 0.4 + sh * 0.03;
    const sc = 1 + V[I.sac] * 0.85 + 0.05 * br + sh2 * 0.02; b.sac.scale.set(sc, sc, sc); b.sac.position.y = b.sac.userData.rest.y - V[I.sac] * 0.02;
    for (let i = 0; i < 3; i++) { tl[i] = damp(tl[i], i ? tl[i - 1] : clamp(turn * 0.1 + hpY * 0.3, -0.4, 0.4) * live, 12, dt); tails[i].rotation.set(V[I.tp] * (i ? 0.2 : 0.55) + live * (i ? 0.08 : 0.16 - hpP * 0.6) + live * Math.sin(ph * 2 - i) * 0.06 * mv, V[I.tw] * 0.5 - tl[i] + live * (Math.sin(ph - i * 0.9) * 0.2 * mv + idle * Math.sin(time * 2.3 - i) * 0.16), 0); }
    tailFloor(tails, TI.lens, TI.rests, b.hips.position.y, hpP, 0.03, live);
    for (let k = 0; k < 2; k++) {
      const S = k ? 'R' : 'L', x = k ? -1 : 1, sw = Math.sin(ph + (k ? 0 : Math.PI)) * mv, tw = idle * Math.max(0, noise3(time * 2.1, k * 7 + 3)) * 0.5;
      b[`arm${S}`].rotation.set(-V[I.au] - sw * 0.5 + 0.2 * run + 0.42 * live - tw * 0.6 + stun * 0.4 - hurt * 0.5, x * V[I.ao] * 0.3, x * (V[I.ao] * 0.7 + 0.22 + hurt * 0.4 + 0.12 * run)); b[`fore${S}`].rotation.set(V[I.el] - 0.3 * run - tw * 0.8 + sw * 0.2 + sh * 0.06, 0, 0); b[`hand${S}`].rotation.set(0.25 + 0.3 * tw + 0.35 * run - V[I.ao] * 0.3 + sh2 * 0.15, 0, 0);
      const l = legs.legs[k]; l.ax = x * V[k ? I.Rx : I.Lx]; l.ay = V[k ? I.Ry : I.Ly]; l.az = V[k ? I.Rz : I.Lz]; l.atoe = V[k ? I.Rt : I.Lt]; l.ameta = 0.7 + V[I.mt]; l.ey = V[k ? I.gRy : I.gLy]; l.ez = V[k ? I.gRz : I.gLz]; if (!st.a && p.grounded === false) { l.ay = 0.1 + k * 0.05; l.az = 0.06 - k * 0.12; l.atoe = 0.6; }
    }
    rig.flinch.apply(dt); const down = Math.max(dead, st.a === 'getup' ? 1 - smoothstep(0.4, 0.7, st.t) : 0); if (down > 0) { const sag = st.dead ? smoothstep(0.42, 0.62, st.t) * 0.9 : 0; chainFloor(P0, NK, NECK, FN, down, sag); chainFloor(P1, tails, TAIL, FT, down, sag); chainFloor(P0, AL, ARM.L, FA, down, sag * 0.7); chainFloor(P0, AR, ARM.R, FA, down, sag * 0.7); } else if (st.a && rig.lod < 2) { chainFloor(P0, AL, ARM.L, FA, 1); chainFloor(P0, AR, ARM.R, FA, 1); }
    legs.solve(); rig.seal();
    tele = damp(tele, clamp(p.telegraph || 0) * live, 16, dt); u.uTele.value.copy(PARRY).multiplyScalar(tele * 2.6); const pulse = (0.8 + 0.2 * br + V[I.sac] * 1.3 + V[I.shake] * 0.4) * (1 - dead * clamp((st.t - 0.35) * 2.2) * 0.96); u.uCore.value.copy(core0).multiplyScalar(pulse); u.uEmber.value.setRGB(1.5 * pulse, 0.55 * pulse, 0.05 * pulse);
    rig.eyes.color.copy(eye0).multiplyScalar((noise3(time * 1.1, 77) > 0.74 && !st.a ? 0.1 : 1) * (1 + V[I.shake] * 0.5) * (1 - 0.97 * dead * smoothstep(0.35, 0.75, st.t)));
  };
  rig.update(1 / 60, { time: 0, t: 0 }); return rig;
}
