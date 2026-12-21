// Gorehound: lean, hunched, flayed raptor demon. Sickle claws, broken obsidian spine, lower jaw split into two mandibles.
import * as THREE from 'three';
import { horn, merge, place } from '../../sculpt/parts.js';
import { painted, PAL } from '../../render/materials.js';
import { TAU, clamp, damp, lerp, smoothstep, noise3, fbm3, ridge3, rng } from '../../core/util.js';
import { Assembly, Biped, Mixer, PARRY, assembleRig, centred, channels, claw, compile, finePiece, flipX, gibMats, meatChunk, obsidian, tailFloor, tailInfo, withFx } from './shared-small.js';

const BONES = [
  { name: 'hips', pos: [0, 1.0, -0.14] }, { name: 'spine', parent: 'hips', pos: [0, 1.07, 0.06] }, { name: 'chest', parent: 'spine', pos: [0, 1.14, 0.28] },
  { name: 'neck1', parent: 'chest', pos: [0, 1.15, 0.54] }, { name: 'neck2', parent: 'neck1', pos: [0, 1.22, 0.75] }, { name: 'head', parent: 'neck2', pos: [0, 1.31, 0.93], axis: [0, 0, 1] },
  { name: 'jawL', parent: 'head', pos: [0.06, 1.27, 1.0], axis: [0, 0, 1] }, { name: 'jawR', parent: 'head', pos: [-0.06, 1.27, 1.0], axis: [0, 0, 1] },
  { name: 'tail1', parent: 'hips', pos: [0, 1.0, -0.36] }, { name: 'tail2', parent: 'tail1', pos: [0, 0.97, -0.66] }, { name: 'tail3', parent: 'tail2', pos: [0, 0.98, -0.97] }, { name: 'tail4', parent: 'tail3', pos: [0, 1.02, -1.28] }, { name: 'tail5', parent: 'tail4', pos: [0, 1.08, -1.56] },
  ...['L', 'R'].flatMap((S) => { const x = S === 'L' ? 1 : -1; return [
    { name: `arm${S}`, parent: 'chest', pos: [x * 0.17, 1.06, 0.45] }, { name: `fore${S}`, parent: `arm${S}`, pos: [x * 0.27, 0.85, 0.34] }, { name: `hand${S}`, parent: `fore${S}`, pos: [x * 0.25, 0.77, 0.6], axis: [0, 0, 1] },
    { name: `thigh${S}`, parent: 'hips', pos: [x * 0.15, 0.98, -0.14] }, { name: `shin${S}`, parent: `thigh${S}`, pos: [x * 0.24, 0.66, 0.16] }, { name: `meta${S}`, parent: `shin${S}`, pos: [x * 0.22, 0.34, -0.2] }, { name: `toes${S}`, parent: `meta${S}`, pos: [x * 0.22, 0.07, 0.0], axis: [0, 0, 1] }, { name: `sick${S}`, parent: `toes${S}`, pos: [x * 0.155, 0.13, 0.05], axis: [0, 0, 1] },
  ]; }),
];
const C = { ink: 0x120a0b, black: 0x1d1113, blood: 0x8f150e, red: 0xc42413, dark: 0x4a0d0a, bone: 0xd9bf92, sinew: 0xe0a884, glass: 0x181216, claw: 0x2a1c1a };
const col = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, new THREE.Color(v)]));

// -------------------------------------------------------------- sculpt
function skull(cell = 0.0195) {
  const paint = (i, c, f) => {
    const n = fbm3(i.x * 22, i.y * 22, i.z * 22, 3), eye = Math.hypot(Math.abs(i.x) - 0.08, i.y - 1.388, (i.z - 1.125) * 0.7);
    c.copy(col.bone).lerp(col.sinew, 0.25 + n * 0.3); const flay = smoothstep(1.2, 1.02, i.z + n * 0.12 + (i.ny > 0.4 ? 0.04 : 0)); c.lerp(col.blood, flay * 0.92); if (i.ny > 0.5) c.lerp(col.ink, smoothstep(1.24, 1.02, i.z + n * 0.1) * 0.85);
    c.lerp(col.ink, smoothstep(0.066, 0.036, eye) * 0.97); if (i.ny < -0.45 || i.tag === 'gum') { c.copy(col.blood).multiplyScalar(0.8); f[1] = i.z < 1.36 && Math.abs(i.x) < 0.05 ? 0.5 : 0; }
    const st = Math.abs(noise3(i.x * 14, i.y * 14, i.z * 6)); if (st < 0.07) c.multiplyScalar(0.4); f[2] = 0.35; return c;
  };
  return finePiece(cell, (s) => {
    const b = 'root';
    s.limb(b, [0, 1.35, 0.95], [0, 1.345, 1.13], 0.088, 0.06, { k: 0.05 }).limb(b, [0, 1.335, 1.13], [0, 1.305, 1.45], 0.056, 0.026, { k: 0.04 }).limb(b, [0, 1.375, 1.17], [0, 1.332, 1.43], 0.02, 0.019, { k: 0.016 });
    s.sym((x) => {
      s.limb(b, [x * 0.05, 1.445, 0.96], [x * 0.088, 1.428, 1.09], 0.03, 0.027, { k: 0.018 }).limb(b, [x * 0.088, 1.428, 1.09], [x * 0.03, 1.372, 1.23], 0.027, 0.012, { k: 0.014 }); // angry brow
      s.limb(b, [x * 0.08, 1.35, 0.99], [x * 0.068, 1.325, 1.16], 0.036, 0.024, { k: 0.018 }).limb(b, [x * 0.068, 1.325, 1.16], [x * 0.026, 1.292, 1.43], 0.024, 0.016, { k: 0.016 }); // cheek bar and lipless upper jaw
      s.ball(b, [x * 0.085, 1.3, 0.985], 0.04, { k: 0.02 });
      s.ball(b, [x * 0.09, 1.384, 1.125], 0.034, { carve: true, k: 0.012 }).ellipsoid(b, [x * 0.068, 1.358, 1.245], [0.022, 0.016, 0.045], { carve: true, k: 0.01 }).ellipsoid(b, [x * 0.09, 1.39, 1.0], [0.02, 0.02, 0.035], { carve: true, k: 0.012 }).ball(b, [x * 0.024, 1.345, 1.455], 0.013, { carve: true, k: 0.008 });
    });
    s.limb(b, [0, 1.285, 1.02], [0, 1.28, 1.36], 0.035, 0.012, { carve: true, k: 0.02 });
  }, paint, [(x, y, z) => fbm3(x * 40, y * 40, z * 40, 2) * 0.0045, 0.0045]);
}
function mandible(cell = 0.0195) { // left half
  return finePiece(cell, (s) => {
    const b = 'root'; s.limb(b, [0.075, 1.28, 0.98], [0.072, 1.232, 1.1], 0.036, 0.034, { k: 0.03 }).limb(b, [0.072, 1.232, 1.1], [0.034, 1.23, 1.3], 0.032, 0.02, { k: 0.03 }).limb(b, [0.034, 1.23, 1.3], [0.016, 1.262, 1.42], 0.02, 0.015, { k: 0.02 });
    s.limb(b, [0.05, 1.235, 1.08], [0.022, 1.236, 1.26], 0.024, 0.01, { k: 0.02, tag: 'gum' });
  }, (i, c, f) => { const n = fbm3(i.x * 22, i.y * 22, i.z * 22, 3); c.copy(col.bone).lerp(col.blood, clamp(smoothstep(1.26, 1.04, i.z + n * 0.12))); if (i.nx < -0.35 || i.tag === 'gum') { c.copy(col.blood); f[1] = 0.4; } f[2] = 0.4; return c; }, [(x, y, z) => fbm3(x * 40, y * 40, z * 40, 2) * 0.004, 0.004]);
}
function base() {
  const A = new Assembly(BONES, 0.0385, 0.05), s = A.s;
  // Torso: deep ribcage, starved waist, humped shoulders.
  s.ellipsoid('chest', [0, 1.05, 0.34], [0.135, 0.2, 0.25], { k: 0.08, rot: [-0.18, 0, 0] }).ellipsoid('chest', [0, 1.23, 0.31], [0.095, 0.125, 0.23], { k: 0.08, tag: 'back' });
  s.limb('spine', [0, 1.06, -0.04], [0, 1.09, 0.2], 0.092, 0.115, { k: 0.08 }).limb('spine', [0, 1.13, -0.08], [0, 1.2, 0.22], 0.05, 0.06, { k: 0.04, tag: 'back' });
  s.ellipsoid('hips', [0, 1.02, -0.18], [0.115, 0.13, 0.19], { k: 0.07 });
  s.sym((x, S) => {
    s.limb('chest', [x * 0.065, 1.27, 0.38], [x * 0.115, 1.06, 0.12], 0.066, 0.035, { k: 0.022, tag: 'red' }); // lat
    s.limb('chest', [x * 0.045, 1.25, 0.55], [x * 0.13, 1.19, 0.38], 0.055, 0.066, { k: 0.025, tag: 'back' }); // trapezius
    s.limb('chest', [x * 0.05, 0.95, 0.47], [x * 0.15, 1.05, 0.46], 0.045, 0.06, { k: 0.05, tag: 'red' }); // pectoral
    s.limb('spine', [x * 0.055, 1.02, -0.06], [x * 0.08, 0.98, 0.2], 0.05, 0.05, { k: 0.02, tag: 'red' }); // oblique
    s.limb('hips', [x * 0.05, 1.12, -0.3], [x * 0.1, 1.06, -0.02], 0.06, 0.055, { k: 0.025, tag: 'back' }); // glute crest
    s.limb('tail1', [x * 0.05, 0.98, -0.3], [x * 0.03, 0.96, -0.66], 0.065, 0.035, { k: 0.02, tag: 'red' });
    // Neck cords.
    s.limb('neck1', [x * 0.065, 1.08, 0.5], [x * 0.05, 1.18, 0.78], 0.045, 0.034, { k: 0.016, tag: 'red' }).limb('neck2', [x * 0.05, 1.18, 0.76], [x * 0.055, 1.29, 0.96], 0.034, 0.036, { k: 0.016, tag: 'red' });
    // Arms.
    const a = [x * 0.17, 1.06, 0.45], e = [x * 0.27, 0.85, 0.34], w = [x * 0.25, 0.77, 0.6];
    s.ellipsoid(`arm${S}`, [x * 0.18, 1.06, 0.45], [0.055, 0.075, 0.07], { k: 0.03, tag: 'red' }).limb(`arm${S}`, a, e, 0.045, 0.034, { k: 0.02 }).limb(`arm${S}`, [x * 0.2, 1.0, 0.47], [x * 0.255, 0.89, 0.39], 0.034, 0.026, { k: 0.016, tag: 'red' });
    s.limb(`fore${S}`, e, w, 0.036, 0.024, { k: 0.02 }).limb(`fore${S}`, [x * 0.285, 0.85, 0.37], [x * 0.265, 0.79, 0.52], 0.033, 0.02, { k: 0.015, tag: 'red' }).ellipsoid(`hand${S}`, [x * 0.25, 0.765, 0.63], [0.034, 0.026, 0.045], { k: 0.02 });
    for (const [dx, dy, dz] of [[-0.03, -0.045, 0.075], [0.005, -0.04, 0.1], [0.045, -0.045, 0.075]]) s.limb(`hand${S}`, [x * (0.25 + dx * 0.5), 0.765, 0.65], [x * (0.25 + dx), 0.765 + dy * 0.4, 0.63 + dz], 0.018, 0.014, { k: 0.012 });
    // Legs: separate quad, hamstring, calf and shin cords.
    s.limb(`thigh${S}`, [x * 0.15, 1.0, -0.12], [x * 0.235, 0.69, 0.13], 0.12, 0.056, { k: 0.03, tag: 'red' }).limb(`thigh${S}`, [x * 0.13, 0.98, -0.26], [x * 0.215, 0.7, 0.04], 0.09, 0.044, { k: 0.018, tag: 'red' }).limb(`thigh${S}`, [x * 0.185, 1.0, -0.06], [x * 0.25, 0.76, 0.12], 0.06, 0.035, { k: 0.014, tag: 'red' });
    s.ball(`shin${S}`, [x * 0.24, 0.665, 0.155], 0.05, { k: 0.02 }).limb(`shin${S}`, [x * 0.24, 0.64, 0.14], [x * 0.222, 0.36, -0.185], 0.042, 0.026, { k: 0.02 }).limb(`shin${S}`, [x * 0.235, 0.59, 0.05], [x * 0.222, 0.43, -0.13], 0.062, 0.026, { k: 0.018, tag: 'red' });
    s.limb(`meta${S}`, [x * 0.22, 0.35, -0.21], [x * 0.22, 0.08, 0.0], 0.032, 0.03, { k: 0.02 }).limb(`meta${S}`, [x * 0.22, 0.37, -0.23], [x * 0.22, 0.2, -0.13], 0.02, 0.012, { k: 0.02, tag: 'red' });
    s.ellipsoid(`toes${S}`, [x * 0.22, 0.05, 0.02], [0.05, 0.035, 0.05], { k: 0.02, tag: 'foot' });
    for (const [tx, tz] of [[0.2, 0.17], [0.275, 0.14]]) s.limb(`toes${S}`, [x * 0.225, 0.05, 0.03], [x * lerp(0.225, tx, 0.65), 0.06, tz * 0.65], 0.032, 0.026, { k: 0.016, tag: 'foot' }).limb(`toes${S}`, [x * lerp(0.225, tx, 0.65), 0.06, tz * 0.65], [x * tx, 0.028, tz], 0.026, 0.022, { k: 0.014, tag: 'foot' });
    s.limb(`sick${S}`, [x * 0.185, 0.075, 0.01], [x * 0.15, 0.15, 0.08], 0.03, 0.028, { k: 0.02, tag: 'foot' });
  });
  s.limb('neck1', [0, 1.16, 0.48], [0, 1.24, 0.76], 0.088, 0.066, { k: 0.05 }).limb('neck2', [0, 1.24, 0.76], [0, 1.34, 0.96], 0.066, 0.068, { k: 0.05 });
  const tl = [[0, 1.0, -0.3, 0.1], [0, 0.97, -0.66, 0.064], [0, 0.98, -0.97, 0.045], [0, 1.02, -1.28, 0.031], [0, 1.08, -1.56, 0.022], [0, 1.13, -1.76, 0.014]]; for (let i = 0; i < 5; i++) s.limb(`tail${i + 1}`, tl[i], tl[i + 1], tl[i][3], tl[i + 1][3], { k: 0.04 });
  s.displace((x, y, z) => (ridge3(x * 9, y * 9, z * 5, 2) - 0.6) * 0.016 + fbm3(x * 26, y * 26, z * 26, 2) * 0.003, 0.014);

  // Head, jaws, teeth.
  A.part('skin', 'head', skull()); const mL = mandible(); A.part('skin', 'jawL', mL).part('skin', 'jawR', flipX(mL));
  A.part('skin', 'head', horn([[0, 1.27, 1.0], [0, 1.262, 1.15], [0, 1.272, 1.27], [0, 1.262, 1.35]], [0.026, 0.028, 0.02, 0.004], { sides: 6, segs: 6, flat: 0.5 }), { color: 0xb02010, fx: [0, 1.6, 0.8] });
  const R = rng(4), tooth = { color: 0xe6d2a4, fx: [1, 0, 0.35] };
  for (const [x, S] of [[1, 'L'], [-1, 'R']]) {
    for (let i = 0; i < 8; i++) { const u = i / 7, z = lerp(1.13, 1.445, u), bx = x * lerp(0.066, 0.021, u ** 1.3), by = lerp(1.312, 1.288, u), h = [0.034, 0.045, 0.06, 0.04, 0.052, 0.036, 0.075, 0.05][i]; A.part('claw', 'head', claw([[bx, by, z], [bx * 1.12, by - h * 0.45, z + 0.004], [bx * 1.08, by - h, z - 0.012]], 0.0115, { segs: 3, sides: 4 }), tooth); }
    for (let i = 0; i < 6; i++) { const u = i / 5, z = lerp(1.12, 1.4, u), bx = x * lerp(0.066, 0.02, u), by = lerp(1.255, 1.27, u), h = [0.03, 0.036, 0.048, 0.034, 0.05, 0.085][i]; A.part('claw', `jaw${S}`, claw([[bx, by, z], [bx * 1.25, by + h * 0.5, z + 0.006], [bx * 1.3, by + h, z - 0.008]], 0.0115, { segs: 3, sides: 4 }), tooth); }
    A.part('claw', `jaw${S}`, claw([[x * 0.018, 1.25, 1.42], [x * 0.035, 1.262, 1.475], [x * 0.03, 1.315, 1.5]], 0.017, { segs: 5 }), tooth); // mandible tusk
    A.part('glow', 'head', place(new THREE.IcosahedronGeometry(0.02, 1).deleteAttribute('uv'), [x * 0.076, 1.39, 1.125], [0.35, x * -0.35, 0], [0.95, 0.62, 1.35]));
    // Exposed ribs along the flank.
    for (let i = 0; i < 4; i++) { const z = 0.44 - i * 0.095, k = 1 - i * 0.09; A.part('hard', 'chest', horn([[x * 0.085 * k, 1.2 - i * 0.01, z + 0.03], [x * 0.158 * k, 1.09, z], [x * 0.15 * k, 0.96, z - 0.015], [x * 0.07 * k, 0.875 + i * 0.03, z + 0.025]], [0.014, 0.017, 0.015, 0.006], { sides: 5, segs: 7, flat: 0.8 }), { color: 0xcfb185 }); }
    // Hands.
    for (const [dx, dz, l] of [[-0.03, 0.075, 0.17], [0.005, 0.1, 0.21], [0.045, 0.075, 0.18]]) { const p = [x * (0.25 + dx), 0.75, 0.63 + dz]; A.part('claw', `hand${S}`, claw([p, [p[0] + x * dx * 0.5, p[1] + 0.012, p[2] + l * 0.42], [p[0] + x * dx * 0.6, p[1] - l * 0.28, p[2] + l * 0.78], [p[0] + x * dx * 0.2, p[1] - l * 0.8, p[2] + l * 0.7]], 0.019), { color: C.claw, fx: [1, 0, 0.8] }); }
    // Feet.
    for (const [tx, tz] of [[0.2, 0.17], [0.275, 0.14]]) A.part('claw', `toes${S}`, claw([[x * tx, 0.035, tz - 0.01], [x * tx, 0.05, tz + 0.05], [x * (tx * 1.01), 0.008, tz + 0.11]], 0.021, { segs: 4 }), { color: C.claw, fx: [0, 0, 0.8] });
    A.part('claw', `sick${S}`, horn([[x * 0.15, 0.13, 0.05], [x * 0.144, 0.235, 0.13], [x * 0.138, 0.25, 0.245], [x * 0.134, 0.175, 0.325], [x * 0.132, 0.07, 0.345]], [0.038, 0.044, 0.038, 0.024, 0.001], { sides: 6, segs: 9, flat: 0.62 }), { color: 0x3a2622, fx: [1, 0, 0.85] });
  }
  return A;
}
function paintBody(i, c, f) {
  const n = fbm3(i.x * 7, i.y * 7, i.z * 7, 3), up = i.ny, body = /hips|spine|chest|neck|tail/.test(i.bone);
  c.copy(col.blood).lerp(col.red, clamp(0.35 + n * 1.1)); if (i.tag === 'red') c.lerp(col.red, 0.35);
  const fib = Math.abs(noise3(i.x * 34, i.y * 12, i.z * 12)); if (fib < 0.16) c.lerp(col.sinew, 0.55 * (1 - fib / 0.16));
  if (body) { // black hide torn along the back, pale belly
    const line = i.bone.startsWith('tail') ? 0.98 - Math.max(0, -0.9 - i.z) * 0 : i.bone.startsWith('neck') ? 1.18 + (i.z - 0.6) * 0.42 : 1.1; const hide = smoothstep(-0.05, 0.05, i.y - line + n * 0.11 + up * 0.03); c.lerp(col.ink, hide * 0.97);
    const belly = smoothstep(0.0, -0.5, i.ny + n * 0.3 - (i.z > 0.42 && i.y < 1.12 ? i.nz * 0.35 : 0)); c.lerp(col.bone, belly * 0.92 * (i.bone === 'chest' && i.z > 0.3 ? smoothstep(0.115, 0.02, Math.abs(i.x)) : 1)); f[2] = 0.5 * (1 - hide) * (1 - belly);
  } else { const hide = smoothstep(0.0, 0.5, n + (/arm|fore/.test(i.bone) ? 0.12 : -0.04) + (i.nx * Math.sign(i.x)) * 0.14 - 0.12); c.lerp(col.ink, hide * 0.92); const low = smoothstep(0.5, 0.12, i.y); if (/shin|meta|toes|sick/.test(i.bone)) c.lerp(col.black, low * 0.9); if (/hand|fore/.test(i.bone)) c.lerp(col.black, smoothstep(0.86, 0.77, i.y) * 0.85); f[2] = 0.45 * (1 - hide); }
  if (i.ao < 0.42) c.lerp(col.dark, 0.42 - i.ao); return c;
}
/** Spine spikes and horns differ per variant: 0 = even saw-back, 1 = one huge shoulder cluster, 2 = forked twin rows, badly broken. */
function spikes(v) {
  const R = rng(31 + v * 17), out = [], add = (bone, b, d, l, r, broken, shade = 1) => out.push({ slot: 'hard', bone, geometry: obsidian(b, d, l, r, { broken, seed: R.int(1, 9999) }), color: new THREE.Color(C.glass).multiplyScalar(R.range(0.8, 1.6) * shade), fx: (x, y, z) => [0, clamp(1 - Math.hypot(x - b[0], y - b[1], z - b[2]) / 0.06) * 0.8, 1] });
  const line = [['neck2', 0.86, 1.36], ['neck1', 0.74, 1.3], ['neck1', 0.62, 1.27], ['chest', 0.5, 1.31], ['chest', 0.38, 1.35], ['chest', 0.25, 1.345], ['spine', 0.13, 1.28], ['spine', 0.01, 1.2], ['hips', -0.12, 1.15], ['hips', -0.25, 1.125], ['tail1', -0.4, 1.07], ['tail1', -0.54, 1.045], ['tail2', -0.7, 1.025], ['tail2', -0.85, 1.02], ['tail3', -1.02, 1.02], ['tail3', -1.17, 1.035], ['tail4', -1.34, 1.05]];
  line.forEach(([b, z, y], i) => {
    const hump = Math.exp(-(((z - 0.3) / 0.36) ** 2)), l0 = [0.12 + 0.42 * hump, 0.08 + 0.62 * Math.exp(-(((z - 0.36) / 0.2) ** 2)), 0.11 + 0.36 * hump][v] * R.range(0.8, 1.2) * (z < -0.9 ? 0.75 : 1), lean = lerp(0.12, -1.0, clamp((0.45 - z) / 1.5) ** 0.7), broken = R() < [0.34, 0.3, 0.55][v] ? R.range(0.35, 0.6) : 0;
    const w = 0.032 + l0 * 0.115; if (v === 2 && z > -0.6 && z < 0.65) for (const x of [-1, 1]) add(b, [x * 0.045, y - 0.045, z + x * 0.02], [x * 0.55, 1, lean + R.range(-0.2, 0.2)], l0 * R.range(0.75, 1.25), w * 0.85, R() < 0.4 ? R.range(0.3, 0.6) : 0); else add(b, [R.range(-0.012, 0.012), y - 0.045, z], [R.range(-0.16, 0.16), 1, lean], l0 * (broken ? 1.25 : 1), w, broken);
  });
  for (const x of [-1, 1]) { // brow horns, shoulder shards, tail blades
    const sn = (v === 1 && x > 0) || (v === 2 && x < 0); add('head', [x * 0.05, 1.425, 1.0], [x * 0.42, 0.62, -1], v === 1 ? 0.36 : 0.29, 0.034, sn ? 0.6 : 0); add('head', [x * 0.075, 1.36, 0.965], [x * 0.9, 0.12, -1], 0.17, 0.024, 0);
    add('chest', [x * 0.14, 1.14, 0.4], [x * 0.9, 0.75, -0.5], v === 1 ? 0.24 : 0.15, 0.034, R() < 0.4 ? 0.45 : 0); add('chest', [x * 0.12, 1.16, 0.28], [x * 0.7, 0.8, -0.7], 0.13, 0.028, 0);
    add('tail5', [x * 0.008, 1.12, -1.7], [x * 0.55, 0.25, -1], 0.24, 0.026, 0); add(`fore${x > 0 ? 'L' : 'R'}`, [x * 0.28, 0.84, 0.36], [x * 0.35, 0.05, -1], 0.17, 0.024, 0);
  }
  add('tail5', [0, 1.13, -1.72], [0, 0.35, -1], 0.3, 0.028, 0); return out;
}

// -------------------------------------------------------------- animation tables
const CH = channels(['hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sw', 'sr', 'np', 'nw', 'dp', 'dw', 'dr', 'jaw', 'split', 'au', 'af', 'ao', 'el', 'cl', 'tp', 'tw', 'tc', 'air', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz', 'Lt', 'Rt', 'mt', 'sick', 'look', 'gLy', 'gLz', 'gRy', 'gRz', 'shake']);
const I = CH.id;
/* hy/hz hips offset (m), hp/hr/hw hips pitch (+nose down), roll, yaw. sp spine pitch, np neck pitch, dp head pitch, jaw drop, split = mandibles spread sideways.
   au arm raise, af arm swing forward, ao arms out, el elbow bend, cl claw flex. tp/tw/tc tail pitch, yaw, curl. air = legs follow the body, L/R x,y,z,t = leg offsets in the air. g* = foot offsets on the ground. */
const ACT = compile(CH, {
  bite: { hz: [0, 0, 0.26, -0.26, 0.42, 0.42, 0.54, 0.44, 1, 0], hy: [0, 0, 0.26, -0.13, 0.42, -0.12, 0.58, -0.14, 1, 0], hp: [0, 0, 0.26, -0.2, 0.42, 0.18, 0.6, 0.12, 1, 0], sp: [0, 0, 0.26, -0.12, 0.42, 0.08, 1, 0], np: [0, 0, 0.26, -0.3, 0.42, -0.12, 0.6, 0.06, 1, 0], dp: [0, 0, 0.26, 0.3, 0.38, -0.3, 0.46, 0.1, 0.6, 0.12, 1, 0],
    dr: [0, 0, 0.3, 0.35, 0.44, -0.1, 0.55, -0.55, 0.66, 0.5, 0.78, -0.2, 1, 0], dw: [0, 0, 0.44, 0, 0.55, 0.35, 0.66, -0.35, 0.8, 0, 1, 0], jaw: [0, 0, 0.24, 0.85, 0.39, 1.15, 0.46, 0.04, 0.8, 0.1, 1, 0], split: [0, 0, 0.24, 0.75, 0.39, 1.1, 0.46, 0, 1, 0], au: [0, 0, 0.26, 0.4, 0.42, -0.1, 0.6, -0.5, 1, 0], ao: [0, 0, 0.26, 0.9, 0.42, 0.5, 0.6, 0.1, 1, 0], el: [0, 0, 0.26, 0.4, 0.42, -0.5, 0.6, 0.2, 1, 0], cl: [0, 0, 0.26, -0.7, 0.4, -0.5, 0.5, 0.6, 1, 0],
    tp: [0, 0, 0.26, 0.45, 0.44, -0.2, 1, 0], tc: [0, 0, 0.26, 0.2, 0.44, -0.1, 1, 0], gRz: [0, 0, 0.28, 0, 0.42, 0.55, 0.72, 0.55, 0.92, 0, 1, 0], gRy: [0, 0, 0.28, 0, 0.35, 0.18, 0.42, 0, 0.72, 0, 0.82, 0.12, 0.92, 0, 1, 0] },
  pounceWind: { hy: [0, 0, 0.45, -0.34, 1, -0.4], hz: [0, 0, 0.45, -0.22, 1, -0.3], hp: [0, 0, 0.45, 0.06, 1, -0.06], sp: [0, 0, 0.45, 0.16, 1, 0.12], np: [0, 0, 0.5, -0.4, 1, -0.52], dp: [0, 0, 0.5, 0.2, 1, 0.3], jaw: [0, 0, 0.6, 0.35, 1, 0.6], split: [0, 0, 0.6, 0.4, 1, 0.65], au: [0, 0, 0.5, 0.7, 1, 0.9], ao: [0, 0, 0.5, 0.8, 1, 1.1], el: [0, 0, 1, 0.5], cl: [0, 0, 1, -0.7], tp: [0, 0, 0.5, 0.42, 1, 0.55], tc: [0, 0, 1, 0.25], shake: [0, 0, 0.4, 0.2, 1, 1], sick: [0, 0, 0.5, -0.5, 1, -0.6] },
  pounce: { air: [0, 0.75, 0.08, 1, 1, 1], hp: [0, 0.15, 0.2, -0.3, 0.7, -0.5, 1, -0.2], hy: [0, -0.1, 0.2, 0.02, 1, -0.06], sp: [0, -0.1, 0.25, -0.18, 1, 0.1], np: [0, -0.1, 0.3, 0.32, 1, 0.4], dp: [0, 0, 0.3, 0.05, 1, 0.05], jaw: [0, 0.6, 0.3, 1.1, 1, 1.2], split: [0, 0.65, 0.3, 1.1, 1, 1.15], au: [0, 0.9, 0.3, 1.1, 0.8, 1.2, 1, 0.8], ao: [0, 1.1, 0.4, 0.8, 1, 0.5], el: [0, 0.2, 0.4, -0.5, 1, -0.7], cl: [0, -0.7, 1, -0.5], tp: [0, 0.3, 0.3, -0.35, 1, 0.1], tc: [0, 0, 0.4, -0.12, 1, 0.12],
    Lz: [0, -0.4, 0.3, 0.35, 0.75, 0.78, 1, 0.6], Ly: [0, -0.06, 0.3, 0.42, 0.75, 0.62, 1, 0.3], Rz: [0, -0.5, 0.35, 0.18, 0.75, 0.68, 1, 0.55], Ry: [0, -0.08, 0.35, 0.36, 0.75, 0.5, 1, 0.28], Lx: [0, 0, 0.5, 0.05, 1, 0.04], Rx: [0, 0, 0.5, 0.05, 1, 0.04], Lt: [0, 0.8, 0.4, -0.5, 1, -0.9], Rt: [0, 0.9, 0.45, -0.4, 1, -0.9], mt: [0, 0.3, 0.4, 0.9, 1, 0.4], sick: [0, -0.4, 0.5, -0.9, 0.85, -0.2, 1, 0.5] },
  land: { hy: [0, -0.12, 0.22, -0.42, 0.55, -0.18, 1, 0], hz: [0, 0.05, 0.22, -0.02, 1, 0], hp: [0, -0.1, 0.22, 0.14, 0.6, 0.02, 1, 0], sp: [0, 0.1, 0.25, 0.1, 1, 0], np: [0, 0.2, 0.22, -0.42, 0.6, -0.15, 1, 0], dp: [0, 0, 0.3, 0.16, 1, 0], jaw: [0, 0.8, 0.15, 0, 0.5, 0.3, 1, 0], split: [0, 0.8, 0.15, 0, 0.5, 0.3, 1, 0], au: [0, 0.8, 0.22, -0.3, 1, 0], ao: [0, 0.5, 0.25, 0.9, 1, 0], el: [0, -0.6, 0.25, 0.3, 1, 0], tp: [0, 0.1, 0.2, -0.3, 0.45, 0.4, 1, 0], tc: [0, 0, 0.25, 0.3, 0.6, -0.1, 1, 0] },
  stagger: { hz: [0, 0, 0.14, -0.26, 0.5, -0.2, 1, 0], hy: [0, 0, 0.14, 0.02, 0.4, -0.22, 0.75, -0.16, 1, 0], hp: [0, 0, 0.12, -0.34, 0.42, 0.2, 0.75, 0.12, 1, 0], hr: [0, 0, 0.14, 0.24, 0.45, -0.14, 0.75, 0.08, 1, 0], sp: [0, 0, 0.14, -0.3, 0.45, 0.2, 1, 0], sw: [0, 0, 0.14, 0.4, 0.5, -0.2, 1, 0], np: [0, 0, 0.12, -0.4, 0.42, 0.28, 0.75, 0.2, 1, 0], nw: [0, 0, 0.14, 0.4, 0.5, -0.35, 0.8, 0.15, 1, 0], dp: [0, 0, 0.12, -0.2, 0.42, 0.2, 0.75, 0.2, 1, 0], dr: [0, 0, 0.14, 0.5, 0.5, -0.4, 0.75, 0.25, 1, 0], jaw: [0, 0, 0.1, 0.9, 0.45, 0.45, 0.8, 0.35, 1, 0], split: [0, 0, 0.1, 0.4, 0.45, 0.2, 1, 0], au: [0, 0, 0.14, 0.9, 0.5, -0.3, 1, 0], ao: [0, 0, 0.14, 1, 0.5, 0.3, 1, 0], tp: [0, 0, 0.14, -0.4, 0.45, 0.35, 1, 0], tw: [0, 0, 0.14, -0.5, 0.45, 0.4, 0.75, -0.2, 1, 0], gLz: [0, 0, 0.05, 0, 0.2, -0.4, 0.8, -0.4, 0.95, 0, 1, 0], gLy: [0, 0, 0.05, 0, 0.12, 0.16, 0.2, 0, 0.8, 0, 0.88, 0.1, 0.95, 0, 1, 0], gRz: [0, 0, 0.3, 0, 0.45, -0.2, 0.62, -0.2, 0.76, 0, 1, 0], gRy: [0, 0, 0.3, 0, 0.38, 0.1, 0.45, 0, 0.62, 0, 0.7, 0.08, 0.76, 0, 1, 0] },
  roar: { hy: [0, 0, 0.2, -0.16, 0.38, 0.05, 0.8, 0.03, 1, 0], hz: [0, 0, 0.2, -0.1, 0.38, 0.0, 1, 0], hp: [0, 0, 0.2, 0.16, 0.38, -0.46, 0.8, -0.4, 1, 0], sp: [0, 0, 0.2, 0.12, 0.38, -0.2, 0.8, -0.16, 1, 0], np: [0, 0, 0.2, 0.2, 0.38, -0.14, 0.8, -0.08, 1, 0], dp: [0, 0, 0.2, 0.12, 0.38, 0.22, 0.8, 0.24, 1, 0], jaw: [0, 0, 0.2, 0.08, 0.36, 1.15, 0.8, 1.05, 0.94, 0.1, 1, 0], split: [0, 0, 0.2, 0, 0.38, 1.25, 0.8, 1.15, 0.94, 0.1, 1, 0], au: [0, 0, 0.2, -0.3, 0.38, 0.8, 0.8, 0.7, 1, 0], ao: [0, 0, 0.2, -0.1, 0.38, 1.2, 0.8, 1.1, 1, 0], el: [0, 0, 0.2, 0.4, 0.38, -0.3, 0.8, -0.2, 1, 0], cl: [0, 0, 0.2, 0.6, 0.38, -0.9, 0.8, -0.8, 1, 0], tp: [0, 0, 0.2, 0.2, 0.38, 0.1, 0.8, 0.2, 1, 0], tc: [0, 0, 0.38, 0.22, 0.8, 0.2, 1, 0], shake: [0, 0, 0.34, 0, 0.42, 1, 0.78, 0.9, 0.9, 0], look: [0, 0, 0.3, -0.6, 0.85, -0.6, 1, 0] },
  death: { air: [0, 0, 0.2, 0.15, 0.42, 1, 1, 1], hy: [0, 0, 0.12, 0.06, 0.3, -0.24, 0.46, -0.7, 0.54, -0.64, 0.64, -0.67, 1, -0.67], hz: [0, 0, 0.12, -0.18, 0.4, -0.2, 1, -0.16], hp: [0, 0, 0.12, -0.5, 0.3, -0.06, 0.46, 0.06, 1, 0.02], hr: [0, 0, 0.12, 0.14, 0.3, 0.7, 0.46, 1.42, 0.54, 1.34, 0.64, 1.46, 1, 1.46], hw: [0, 0, 0.3, 0.2, 0.46, 0.42, 1, 0.46], sp: [0, 0, 0.12, -0.35, 0.46, -0.22, 0.56, 0.1, 1, 0.12], sw: [0, 0, 0.12, 0.3, 0.46, -0.1, 0.56, 0.12, 1, 0.1], np: [0, 0, 0.12, -0.5, 0.4, -0.5, 0.52, -0.2, 0.7, -0.42, 1, -0.4], nw: [0, 0, 0.12, 0.3, 0.42, 0.42, 0.52, -0.2, 0.62, -0.1, 1, -0.12], dp: [0, 0, 0.12, -0.25, 0.42, -0.3, 0.54, 0.1, 1, -0.05], dr: [0, 0, 0.12, 0.4, 0.5, 0.15, 1, 0.1], jaw: [0, 0, 0.1, 1.1, 0.45, 0.8, 0.54, 0.35, 0.66, 0.6, 1, 0.55], split: [0, 0, 0.1, 1, 0.45, 0.6, 0.54, 0.25, 0.66, 0.6, 1, 0.55], au: [0, 0, 0.12, 1, 0.46, 0.7, 0.58, 0.1, 1, 0.15], ao: [0, 0, 0.12, 1.2, 0.36, 0, 0.46, -0.5, 1, -0.45], el: [0, 0, 0.12, -0.4, 0.5, -0.2, 0.7, 0.4, 1, 0.4], cl: [0, 0, 0.12, -0.8, 0.6, 0.6, 1, 0.8], tp: [0, 0, 0.12, -0.4, 0.4, 0.3, 0.54, -0.03, 1, -0.02], tw: [0, 0, 0.14, 0.4, 0.4, 0.45, 0.56, -0.16, 0.7, 0.06, 1, 0.04], tc: [0, 0, 0.4, 0.3, 0.56, -0.02, 1, 0],
    Lz: [0, 0, 0.3, 0.1, 0.46, 0.36, 0.6, 0.12, 0.72, 0.2, 1, 0.18], Ly: [0, 0, 0.3, 0.1, 0.46, 0.3, 0.6, 0.12, 0.72, 0.2, 1, 0.18], Lx: [0, 0, 0.46, 0.16, 0.58, -0.02, 1, -0.02], Rz: [0, 0, 0.3, -0.1, 0.46, -0.25, 0.6, -0.12, 0.72, -0.18, 1, -0.16], Ry: [0, 0, 0.3, 0.12, 0.46, 0.25, 0.6, 0.12, 0.72, 0.18, 1, 0.16], Rx: [0, 0, 0.3, -0.06, 0.46, -0.13, 1, -0.12], Lt: [0, 0, 0.46, 0.9, 1, 1.0], Rt: [0, 0, 0.46, 0.8, 1, 0.9], mt: [0, 0, 0.46, 0.8, 1, 0.7], look: [0, 0, 0.2, -1, 1, -1] },
});
const GAIT = { hips: 'hips', legs: ['L', 'R'].map((S) => ({ thigh: `thigh${S}`, shin: `shin${S}`, meta: `meta${S}`, toes: `toes${S}`, side: S === 'L' ? 1 : -1 })),
  freq: (v) => 1.05 + 0.24 * Math.min(v, 7) + 0.1 * Math.max(0, v - 7), sweep: (v) => clamp(0.5 + v * 0.07, 0.4, 1.0), lift: (v) => 0.1 + 0.03 * Math.min(v, 8), bob: (v) => 0.02 + 0.006 * Math.min(v, 9), bias: (v) => 0.015 * Math.min(v, 9) };
const TI = tailInfo(BONES, ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], [0, 1.24, -2.0]);
const MARKS = { bite: 0.43, pounceWind: 1, pounce: 0.85, land: 0.2, roar: 0.36, stagger: 0.12, death: 0.46 };

let cache = null;
function assets(v) {
  if (!cache) {
    cache = { base: base(), built: [], skin: withFx(painted({ tex: 'flesh', space: 'object', scale: 1.5, rough: 0.55, contrast: 1.15, bump: 1.1, rim: 0.75 })), hard: withFx(painted({ tex: 'stone', space: 'object', scale: 1.6, rough: 0.6, bump: 0.6, rim: 1.3 })), claw: withFx(painted({ tex: 'bone', space: 'object', scale: 2.2, rough: 0.5, bump: 0.6, rim: 1.1 })) };
    const M = gibMats(), hd = centred(merge([skull(0.031), mandible(0.027), flipX(mandible(0.027))])), leg = centred(merge([horn([[0.02, 0.3, 0], [0, 0, 0.08], [0, -0.26, -0.05]], [0.09, 0.06, 0.03], { sides: 7, segs: 6 }), horn([[0, -0.24, -0.05], [0, -0.42, 0.08], [0, -0.45, 0.2]], [0.03, 0.03, 0.01], { sides: 6, segs: 5 })])); const lc = new Float32Array(leg.attributes.position.count * 3); for (let i = 0; i < lc.length; i += 3) { const y = leg.attributes.position.getY(i / 3), c = y > 0.2 ? col.bone : noise3(y * 20, i) > 0 ? col.red : col.blood; lc.set([c.r, c.g, c.b], i); } leg.setAttribute('color', new THREE.BufferAttribute(lc, 3));
    const sick = centred(horn([[0, 0, 0], [0, 0.12, 0.065], [0, 0.15, 0.19], [0, 0.065, 0.285], [0, -0.06, 0.305]], [0.036, 0.036, 0.03, 0.018, 0.001], { sides: 6, segs: 8, flat: 0.62 })), rib = centred(merge([0, 1, 2].map((i) => horn([[0, 0.14, i * 0.09], [0.09, 0.05, i * 0.09 - 0.01], [0.06, -0.14, i * 0.09]], [0.015, 0.018, 0.004], { sides: 5, segs: 6 }))));
    for (const g of [sick, rib]) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => [0.72, 0.52, 0.32][i % 3]), 3));
    cache.gibs = [{ geometry: hd, material: M.meat, size: 0.28 }, { geometry: leg, material: M.meat, size: 0.4 }, { geometry: meatChunk(0.17, 1), material: M.meat, size: 0.17 }, { geometry: meatChunk(0.13, 5), material: M.meat, size: 0.13 }, { geometry: meatChunk(0.1, 9, { bone: false }), material: M.meat, size: 0.1 }, { geometry: rib, material: M.bone, size: 0.18 }, { geometry: sick, material: M.bone, size: 0.18 }];
  }
  return cache.built[v] ??= cache.base.build(paintBody, spikes(v));
}
const HITS = [['head', [0, 1.35, 1.08], 0.15, 'head'], ['head', [0, 1.3, 1.32], 0.11, 'head'], ['neck1', [0, 1.21, 0.72], 0.13, 'body'], ['chest', [0, 1.1, 0.38], 0.25, 'body'], ['spine', [0, 1.08, 0.08], 0.18, 'body'], ['hips', [0, 1.02, -0.18], 0.21, 'body'], ['tail2', [0, 0.97, -0.72], 0.1, 'limb'], ['thighL', [0.19, 0.86, -0.04], 0.14, 'limb'], ['thighR', [-0.19, 0.86, -0.04], 0.14, 'limb'], ['shinL', [0.23, 0.5, -0.02], 0.09, 'limb'], ['shinR', [-0.23, 0.5, -0.02], 0.09, 'limb'], ['foreL', [0.26, 0.8, 0.5], 0.09, 'limb'], ['foreR', [-0.26, 0.8, 0.5], 0.09, 'limb']];
const LOOK = [{ scale: 1, tint: null, eye: PAL.ember }, { scale: 1.1, tint: { skin: 0xffd9c8, hard: 0xffd0c0 }, eye: 0xff8a1c }, { scale: 0.93, tint: { skin: 0xd8b4bc, hard: 0xe8e0ff }, eye: 0xff3a10 }];

export function createRaptor(args = {}) {
  const v = clamp((args.variant ?? 0) | 0, 0, 2), built = assets(v), L = LOOK[v];
  const rig = assembleRig({ built, mats: { skin: cache.skin, hard: cache.hard, claw: cache.claw }, eye: [L.eye, 7], scale: L.scale, tint: L.tint, hits: HITS, marks: MARKS, radius: 0.5, height: 1.6, gibs: cache.gibs,
    sockets: { mouth: ['head', [0, 1.28, 1.36]], handL: ['handL', [0.25, 0.7, 0.8]], handR: ['handR', [-0.25, 0.7, 0.8]], chest: ['chest', [0, 1.08, 0.36]], tail: ['tail5', [0, 1.13, -1.72]] } });
  const b = rig.bones, m = rig.m, mix = new Mixer(CH, ACT), legs = new Biped(built, b, GAIT), eye0 = rig.eyes.color.clone(), seed = Math.random() * 50, sk = 1 / L.scale;
  const hip0 = b.hips.userData.rest, tl = new Float32Array(5), tv = new Float32Array(5); let vs = 0, acc = 0, lean = 0, tele = 0, stun = 0, ay = 0, ap = 0, bobV = 0; m.hard.userData.u.uEmber.value.setRGB(1.3, 0.16, 0.02);
  const tails = [1, 2, 3, 4, 5].map((i) => b[`tail${i}`]); b.head.scale.setScalar(1.16); b.armL.scale.setScalar(1.14); b.armR.scale.setScalar(1.14); rig.gait = legs;
  rig.update = (dt, p) => {
    const time = (p.time || 0) + seed, at = p.t || 0, V = mix.update(dt, p.action, at), speed = (p.speed || 0) * sk, strafe = (p.strafe || 0) * sk, turn = p.turn || 0, dead = p.action === 'death' ? smoothstep(0.1, 0.35, at) : 0, live = 1 - dead;
    const vPrev = vs; vs = damp(vs, speed, 7, dt); acc = damp(acc, clamp((vs - vPrev) / Math.max(dt, 1e-3), -14, 14), 8, dt); lean = damp(lean, clamp(-turn * (0.05 + speed * 0.018) - strafe * 0.03, -0.45, 0.45), 7, dt); stun = damp(stun, (p.stun || 0) * live, 8, dt); ay = damp(ay, p.aimYaw || 0, 9, dt); ap = damp(ap, p.aimPitch || 0, 9, dt);
    const airT = Math.max(V[I.air], p.grounded === false && !p.action ? 0.8 : 0), run = clamp(vs / 7) * live, mv = legs.move * live;
    legs.step(dt, speed * live, strafe * live, turn * live, airT); const ph = legs.phase * TAU, bob = legs.bob * (1 - airT), sway = legs.sway * (1 - airT), idle = (1 - mv) * live, br = Math.sin(time * 2.1), br2 = Math.sin(time * 0.7), hurt = (p.hurt || 0) * live, hs = p.hurtSide || 1;
    const sh = V[I.shake] * Math.sin(time * 47), sh2 = V[I.shake] * Math.sin(time * 39 + 1), st1 = Math.sin(time * 3.1) * stun, st2 = Math.sin(time * 2.3 + 1) * stun;
    const HUNCH = 0.52 * (1 - 0.45 * run) * live; // shoulders above the head when stalking, flattened out at a sprint
    // Hips drive everything.
    const hy = V[I.hy] + bob - 0.05 * run + idle * (br * 0.008 - 0.012) - stun * 0.1 - hurt * 0.07 + sh * 0.004, hx = -sway * 0.03 + st1 * 0.09 + idle * br2 * 0.02;
    b.hips.position.set(hip0.x + hx, hip0.y + hy, hip0.z + V[I.hz] + run * 0.03 - hurt * 0.08); const step2 = Math.sin(ph * 2 + 0.6) * mv;
    const hpP = V[I.hp] + run * 0.13 + clamp(acc * 0.018, -0.22, 0.2) + step2 * 0.035 - hurt * 0.16, hpY = V[I.hw] + Math.sin(ph) * 0.1 * mv + hs * hurt * 0.2, hpR = V[I.hr] + lean + sway * 0.06 + st2 * 0.12 - hs * hurt * 0.12;
    b.hips.rotation.set(hpP, hpY, hpR);
    b.spine.rotation.set(-HUNCH * 0.6 + V[I.sp] * 0.5 - step2 * 0.03 + br * 0.012 * idle, V[I.sw] * 0.5 - Math.sin(ph) * 0.09 * mv + hs * hurt * 0.15, V[I.sr] - sway * 0.05 - lean * 0.2);
    b.chest.rotation.set(-HUNCH * 0.4 + V[I.sp] * 0.5 + br * 0.02 * idle - step2 * 0.02 + stun * 0.16, V[I.sw] * 0.5 - Math.sin(ph) * 0.1 * mv + idle * br2 * 0.04 + hs * hurt * 0.2, -sway * 0.05 - lean * 0.2); const bs = 1 + 0.018 * Math.sin(time * (2.1 + run * 6)); b.chest.scale.set(bs, bs, 1);
    // Head stays level and fixed on the target while the body works under it.
    const look = 1 + V[I.look], lk = live * look, carry = -(hpP - V[I.hp]) * 0.85 - hurt * 0.1, yaw = clamp(ay, -1.3, 1.3) * lk - (hpY - V[I.hw]) * 0.8 + Math.sin(ph) * 0.05 * mv, pit = -clamp(ap, -0.8, 0.8) * lk, snf = idle * Math.sin(time * 1.3) * noise3(time * 0.4) * 0.35;
    b.neck1.rotation.set(HUNCH * 1.72 + V[I.np] * 0.6 + carry * 0.5 + pit * 0.3 - run * 0.06 + br * 0.02 * idle + stun * 0.35, V[I.nw] * 0.5 + yaw * 0.32 + snf * 0.4, -lean * 0.25 + st1 * 0.2);
    b.neck2.rotation.set(-HUNCH * 0.05 + V[I.np] * 0.4 + carry * 0.5 + pit * 0.3 + step2 * 0.04 + stun * 0.1, V[I.nw] * 0.5 + yaw * 0.3 + snf * 0.4, -lean * 0.2 + st2 * 0.2);
    b.head.rotation.set(-HUNCH * 0.42 + V[I.dp] + pit * 0.4 - step2 * 0.03 + idle * noise3(time * 0.9, 4) * 0.08 + sh * 0.02 + hs * hurt * 0.1, V[I.dw] + yaw * 0.38 + sh2 * 0.05 + hs * hurt * 0.45, V[I.dr] - lean * 0.3 + idle * noise3(time * 0.6, 9) * 0.22 + st2 * 0.3 + sh * 0.05 - hs * hurt * 0.3);
    const pant = (idle * (0.08 + 0.05 * br) + run * (0.2 + 0.08 * Math.sin(ph * 2)) + stun * 0.35) * (1 - clamp(V[I.jaw] * 2)) + hurt * 0.5 * live, jaw = V[I.jaw] * 0.62 + pant + sh * 0.02, split = V[I.split] * 0.5 + pant * 0.5 + Math.max(0, noise3(time * 1.7, 2) - 0.45) * idle * 0.5;
    b.jawL.rotation.set(jaw, split, split * 0.35); b.jawR.rotation.set(jaw, -split, -split * 0.35);
    // Tail: counterweight, each link follows the one before it.
    bobV = damp(bobV, hy * 2.2 + hpP * 0.5, 14, dt); const drive = clamp(turn * 0.09 + hpY * 0.5, -0.35, 0.35) * live;
    for (let i = 0; i < 5; i++) {
      tl[i] = damp(tl[i], i ? tl[i - 1] : drive, 11, dt); tv[i] = damp(tv[i], i ? tv[i - 1] : bobV, 13, dt);
      b[`tail${i + 1}`].rotation.set((V[I.tp] * (i < 2 ? 0.42 : 0.04) + V[I.tc] * 0.4 + tv[i] * -0.32 * live + live * (-0.015 + idle * Math.sin(time * 1.1 - i * 0.7) * 0.035 - Math.sin(ph * 2 - i * 0.8) * 0.035 * mv)) + (i === 0 ? -hpP * 0.6 * live : 0), V[I.tw] * 0.42 - tl[i] * 0.8 + live * (Math.sin(ph - 0.8 - i * 0.75) * 0.11 * mv + idle * Math.sin(time * 1.4 - i * 0.8) * 0.09) + st1 * 0.12, -hpR * (i === 0 ? 0.6 : 0) * live);
    }
    tailFloor(tails, TI.lens, TI.rests, b.hips.position.y, hpP, 0.05, live);
    // Arms: tucked and twitching, thrown wide in attacks.
    for (let k = 0; k < 2; k++) {
      const S = k ? 'R' : 'L', x = k ? -1 : 1, sw = Math.sin(ph + (k ? 0 : Math.PI)) * mv, tw = idle * Math.max(0, noise3(time * 1.3, k * 7 + 3)) * 0.3;
      b[`arm${S}`].rotation.set(-V[I.au] - sw * (0.16 + 0.22 * run) + 0.25 * run + V[I.af] - tw * 0.5 + stun * 0.5 - hurt * 0.4, x * V[I.ao] * 0.35, x * (V[I.ao] * 0.75 + 0.05 + hurt * 0.4)); b[`fore${S}`].rotation.set(V[I.el] - 0.35 * run - tw + sh * 0.05, 0, 0); b[`hand${S}`].rotation.set(V[I.cl] * 0.6 + 0.18 + 0.3 * tw + 0.3 * run + sh2 * 0.12, 0, x * V[I.ao] * -0.25);
      const l = legs.legs[k]; l.ax = x * V[k ? I.Rx : I.Lx]; l.ay = V[k ? I.Ry : I.Ly]; l.az = V[k ? I.Rz : I.Lz]; l.atoe = V[k ? I.Rt : I.Lt]; l.ameta = 0.64 + V[I.mt]; l.ey = V[k ? I.gRy : I.gLy]; l.ez = V[k ? I.gRz : I.gLz];
      if (!p.action && p.grounded === false) { l.ay = 0.18 + k * 0.08; l.az = 0.1 - k * 0.2; l.atoe = 0.6; }
      b[`sick${S}`].rotation.x = V[I.sick] - 0.15 * run - Math.max(0, noise3(time * 2.1, k * 5) - 0.3) * idle * 0.9 - (l.planted ? 0 : 0.25);
    }
    legs.solve();
    // Glow: parry colour floods claws and teeth during the telegraph, embers breathe in the throat.
    tele = damp(tele, clamp(p.telegraph || 0) * live, 16, dt); const flick = 0.85 + 0.15 * Math.sin(time * 31); m.claw.userData.u.uTele.value.copy(PARRY).multiplyScalar(tele * 2.6 * flick);
    const em = (0.5 + 0.2 * br + V[I.jaw] * 2.2 + V[I.split]) * (1 - dead * clamp((at - 0.3) * 2)); m.skin.userData.u.uEmber.value.setRGB(1.0 * em, 0.24 * em, 0.04 * em);
    const bl = noise3(time * 0.9, 77) > 0.72 && !p.action ? 0.1 : 1; rig.eyes.color.copy(eye0).multiplyScalar(bl * (1 + V[I.shake] * 0.6 + tele * 0.5) * (1 - 0.97 * dead * smoothstep(0.4, 0.8, at)));
  };
  rig.update(1 / 60, { time: 0, t: 0 }); return rig;
}
