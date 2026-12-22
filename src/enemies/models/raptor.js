// Gorehound: hunched, flayed raptor demon, 2.1 m at the brow. Ivory skull with split mandibles, bone carapace over black limbs, a furnace behind open ribs.
import * as THREE from 'three';
import { horn, place } from '../../sculpt/parts.js';
import { TAU, clamp, damp, lerp, smoothstep, noise3, fbm3, ridge3, rng } from '../../core/util.js';
import { Biped, Mixer, PARRY, channels, claw, compile, flipX, gibMats, meatChunk, tailFloor, tailInfo } from './shared-small.js';
import { Species, blob, chainEnds, chainFloor, deadMat, demonMat, director, fallActs, fit, hoop, hornShade, limbOf, mottle, piece, rigUp, scute } from './shared-horde.js';

const HY = 0.15, HZ = -0.05; // the head is sculpted around its old anchor, then lifted here
const BONES = [
  { name: 'hips', pos: [0, 1.0, -0.14] }, { name: 'spine', parent: 'hips', pos: [0, 1.08, 0.06] }, { name: 'chest', parent: 'spine', pos: [0, 1.16, 0.28] },
  { name: 'neck1', parent: 'chest', pos: [0, 1.22, 0.52] }, { name: 'neck2', parent: 'neck1', pos: [0, 1.34, 0.71] }, { name: 'head', parent: 'neck2', pos: [0, 1.46, 0.88], axis: [0, 0, 1] },
  { name: 'jawL', parent: 'head', pos: [0.07, 1.42, 0.94], axis: [0, 0, 1] }, { name: 'jawR', parent: 'head', pos: [-0.07, 1.42, 0.94], axis: [0, 0, 1] },
  { name: 'tail1', parent: 'hips', pos: [0, 1.0, -0.36] }, { name: 'tail2', parent: 'tail1', pos: [0, 0.97, -0.66] }, { name: 'tail3', parent: 'tail2', pos: [0, 0.98, -0.97] }, { name: 'tail4', parent: 'tail3', pos: [0, 1.02, -1.28] }, { name: 'tail5', parent: 'tail4', pos: [0, 1.08, -1.56] },
  ...['L', 'R'].flatMap((S) => { const x = S === 'L' ? 1 : -1; return [
    { name: `arm${S}`, parent: 'chest', pos: [x * 0.2, 1.12, 0.45] }, { name: `fore${S}`, parent: `arm${S}`, pos: [x * 0.35, 0.87, 0.34] }, { name: `hand${S}`, parent: `fore${S}`, pos: [x * 0.32, 0.76, 0.63], axis: [0, 0, 1] },
    { name: `thigh${S}`, parent: 'hips', pos: [x * 0.15, 0.98, -0.14] }, { name: `shin${S}`, parent: `thigh${S}`, pos: [x * 0.25, 0.66, 0.16] }, { name: `meta${S}`, parent: `shin${S}`, pos: [x * 0.23, 0.34, -0.2] }, { name: `toes${S}`, parent: `meta${S}`, pos: [x * 0.23, 0.07, 0.0], axis: [0, 0, 1] }, { name: `sick${S}`, parent: `toes${S}`, pos: [x * 0.16, 0.13, 0.05], axis: [0, 0, 1] },
  ]; }),
];
const K = Object.fromEntries(Object.entries({ ash: 0x8d8172, bone: 0x9c8762, ivory: 0xbaa379, old: 0x523619, ink: 0x0a0607, black: 0x15100f, blood: 0x5e0d09, red: 0x981d10, sinew: 0x9a5a44 }).map(([k, v]) => [k, new THREE.Color(v)]));
const LR = ['L', 'R'], REG = { head: { bones: ['neck2', 'head', 'jawL', 'jawR'], r: 0.09 }, ...Object.fromEntries(LR.map((q) => [`arm${q}`, { bones: [`fore${q}`, `hand${q}`], r: 0.046 }])), ...Object.fromEntries(LR.map((q) => [`leg${q}`, { bones: [`shin${q}`, `meta${q}`, `toes${q}`, `sick${q}`], r: 0.066 }])), tail: { bones: ['tail2', 'tail3', 'tail4', 'tail5'], r: 0.068 } };

// -------------------------------------------------------------- head
const TOP = Array.from({ length: 9 }, (_, i) => { const u = i / 8; return { u, x: lerp(0.083, 0.022, u ** 1.3), y: lerp(1.313, 1.287, u), z: lerp(1.12, 1.485, u), h: [0.04, 0.055, 0.075, 0.05, 0.068, 0.046, 0.1, 0.06, 0.05][i] }; });
const BOT = Array.from({ length: 7 }, (_, i) => { const u = i / 6; return { u, x: lerp(0.08, 0.024, u ** 1.1), y: lerp(1.25, 1.272, u), z: lerp(1.12, 1.43, u), h: [0.038, 0.046, 0.062, 0.044, 0.058, 0.042, 0.06][i] }; });
function skull(cell = 0.0138, tris = 2300) {
  const eye = (i) => { const x = Math.abs(i.x) - 0.09, y = i.y - 1.392, a = y - x * 0.42; return Math.hypot(x * 0.85, a * 1.5, (i.z - 1.14) * 0.75); };
  return piece(cell, tris, (s) => {
    const b = 'root', k = (q) => ({ k: q });
    s.limb(b, [0, 1.365, 0.94], [0, 1.352, 1.13], 0.098, 0.068, k(0.045)).limb(b, [0, 1.342, 1.13], [0, 1.31, 1.47], 0.06, 0.036, k(0.03)).limb(b, [0, 1.4, 1.14], [0, 1.352, 1.46], 0.022, 0.022, k(0.01)).ball(b, [0, 1.33, 1.505], 0.036, k(0.014));
    for (let i = 0; i < 5; i++) s.ball(b, [0, 1.418 - i * 0.014, 1.17 + i * 0.062], 0.021, k(0.006)); // knobbed snout
    s.sym((x) => {
      s.limb(b, [x * 0.05, 1.462, 0.94], [x * 0.112, 1.448, 1.1], 0.037, 0.034, k(0.012)).limb(b, [x * 0.112, 1.448, 1.1], [x * 0.03, 1.384, 1.26], 0.031, 0.013, k(0.008)); // scowl
      s.limb(b, [x * 0.1, 1.355, 0.98], [x * 0.088, 1.325, 1.17], 0.038, 0.026, k(0.012)).limb(b, [x * 0.088, 1.325, 1.17], [x * 0.034, 1.296, 1.47], 0.026, 0.02, k(0.01)).limb(b, [x * 0.104, 1.335, 1.03], [x * 0.158, 1.262, 0.985], 0.028, 0.01, k(0.012)).ball(b, [x * 0.1, 1.3, 0.975], 0.047, k(0.014));
      for (const t of TOP) s.ball(b, [x * t.x, t.y + 0.012, t.z], 0.0165, k(0.005)); // tooth sockets
      s.ellipsoid(b, [x * 0.096, 1.39, 1.14], [0.042, 0.026, 0.044], { carve: true, k: 0.007, rot: [0, 0, x * -0.42] }).ellipsoid(b, [x * 0.076, 1.366, 1.265], [0.024, 0.016, 0.052], { carve: true, k: 0.007 }).ellipsoid(b, [x * 0.112, 1.4, 0.995], [0.024, 0.026, 0.042], { carve: true, k: 0.008 }).ellipsoid(b, [x * 0.026, 1.352, 1.505], [0.013, 0.012, 0.024], { carve: true, k: 0.005 });
    });
    s.limb(b, [0, 1.285, 1.0], [0, 1.28, 1.4], 0.044, 0.016, { carve: true, k: 0.014 });
  }, (i, c, f) => {
    const n = fbm3(i.x * 22, i.y * 22, i.z * 22, 3), e = eye(i); c.copy(K.bone).lerp(K.ivory, clamp(0.35 + n)); c.lerp(K.old, clamp(-n * 1.5) * 0.7); f[3] = 0.97; c.multiplyScalar(1 + Math.min(0, i.ny) * 0.4);
    if (Math.abs(noise3(i.x * 15, i.y * 15, i.z * 9)) < 0.05) c.lerp(K.ink, 0.7); if (i.ao < 0.78) c.lerp(K.ink, clamp((0.78 - i.ao) * 1.7));
    const flay = smoothstep(1.06, 0.9, i.z + n * 0.12); if (flay > 0) { c.lerp(K.blood, flay * 0.9); f[3] *= 1 - flay * 0.8; f[2] = flay * 0.6; } c.lerp(K.blood, smoothstep(0.066, 0.05, e) * 0.8); c.lerp(K.ink, smoothstep(0.05, 0.034, e));
    const gum = smoothstep(0.012, -0.002, i.y - lerp(1.313, 1.287, clamp((i.z - 1.12) / 0.365))) * smoothstep(1.06, 1.1, i.z); if (gum > 0) { c.lerp(K.red, gum * 0.75); f[2] = Math.max(f[2], gum); f[3] *= 1 - gum; } if (i.ny < -0.45 && Math.abs(i.x) < 0.06) { c.copy(K.blood).multiplyScalar(0.55); f[1] = 0.25 * smoothstep(1.24, 1.04, i.z); f[2] = 1; f[3] = 0; } return c;
  }, [(x, y, z) => (ridge3(x * 14, y * 14, z * 14, 2) - 0.62) * 0.008 + fbm3(x * 40, y * 40, z * 40, 2) * 0.002, 0.008], 1.7);
}
function mandible(cell = 0.0138, tris = 520) { // left half
  return piece(cell, tris, (s) => {
    const b = 'root'; s.limb(b, [0.092, 1.285, 0.97], [0.092, 1.222, 1.12], 0.043, 0.036, { k: 0.018 }).limb(b, [0.092, 1.222, 1.12], [0.044, 1.212, 1.34], 0.034, 0.026, { k: 0.016 }).limb(b, [0.044, 1.212, 1.34], [0.02, 1.25, 1.48], 0.026, 0.021, { k: 0.014 }).limb(b, [0.1, 1.225, 1.06], [0.125, 1.165, 1.1], 0.022, 0.008, { k: 0.01 }); for (const t of BOT) s.ball(b, [t.x, t.y - 0.006, t.z], 0.0155, { k: 0.005 });
    s.limb(b, [0.06, 1.225, 1.1], [0.028, 1.222, 1.3], 0.026, 0.012, { k: 0.014, tag: 'gum' });
  }, (i, c, f) => { const n = fbm3(i.x * 22, i.y * 22, i.z * 22, 3); c.copy(K.bone).lerp(K.old, clamp(0.3 - n)); f[3] = 0.95; c.multiplyScalar(1 + Math.min(0, i.ny) * 0.5); if (i.ao < 0.78) c.lerp(K.ink, clamp((0.78 - i.ao) * 1.6)); c.lerp(K.blood, clamp(smoothstep(1.2, 1.0, i.z + n * 0.14)) * 0.9); if (i.nx < -0.35 || i.tag === 'gum' || (i.ny > 0.5 && i.z > 1.08)) { c.copy(K.red).lerp(K.blood, 0.5); f[1] = 0; f[2] = 1; f[3] = 0; } return c; }, [(x, y, z) => (ridge3(x * 16, y * 16, z * 16, 2) - 0.62) * 0.007, 0.006], 1.6);
}
const lift = (g) => g.translate(0, HY, HZ);

// -------------------------------------------------------------- body
function sculpt(s) {
  const k = (q, tag) => ({ k: q, tag });
  s.ellipsoid('chest', [0, 1.08, 0.33], [0.175, 0.22, 0.27], { k: 0.06, rot: [0.18, 0, 0] }).ellipsoid('chest', [0, 1.28, 0.3], [0.125, 0.12, 0.25], k(0.06, 'back')).limb('spine', [0, 1.07, -0.04], [0, 1.1, 0.2], 0.092, 0.12, k(0.07)).limb('spine', [0, 1.14, -0.08], [0, 1.22, 0.2], 0.055, 0.065, k(0.03, 'back')).ellipsoid('hips', [0, 1.03, -0.18], [0.125, 0.135, 0.2], k(0.06));
  s.ellipsoid('chest', [0, 0.99, 0.47], [0.098, 0.17, 0.17], { carve: true, k: 0.03 }); // open ribcage
  s.sym((x, S) => {
    s.limb('chest', [x * 0.08, 1.29, 0.36], [x * 0.14, 1.06, 0.1], 0.075, 0.036, k(0.014, 'red')).limb('chest', [x * 0.05, 1.29, 0.55], [x * 0.165, 1.24, 0.38], 0.06, 0.078, k(0.018, 'back')).limb('chest', [x * 0.12, 0.93, 0.4], [x * 0.18, 1.1, 0.46], 0.045, 0.065, k(0.02, 'red')).limb('spine', [x * 0.06, 1.03, -0.06], [x * 0.095, 0.98, 0.2], 0.052, 0.05, k(0.012, 'red')).limb('hips', [x * 0.055, 1.13, -0.3], [x * 0.11, 1.07, -0.02], 0.065, 0.058, k(0.016, 'back')).limb('tail1', [x * 0.05, 0.98, -0.3], [x * 0.032, 0.96, -0.66], 0.068, 0.038, k(0.012, 'red'));
    s.limb('neck1', [x * 0.075, 1.14, 0.46], [x * 0.055, 1.31, 0.72], 0.05, 0.038, k(0.01, 'red')).limb('neck2', [x * 0.055, 1.31, 0.7], [x * 0.062, 1.44, 0.92], 0.038, 0.04, k(0.01, 'red')).limb('neck1', [x * 0.03, 1.1, 0.52], [x * 0.03, 1.36, 0.86], 0.028, 0.024, k(0.008, 'red')); // neck cords
    const a = [x * 0.2, 1.12, 0.45], e = [x * 0.35, 0.87, 0.34], w = [x * 0.32, 0.76, 0.63]; s.ellipsoid(`arm${S}`, [x * 0.215, 1.12, 0.45], [0.068, 0.092, 0.085], k(0.018, 'back')).limb(`arm${S}`, a, e, 0.052, 0.038, k(0.014)).limb(`arm${S}`, [x * 0.24, 1.06, 0.48], [x * 0.33, 0.92, 0.4], 0.042, 0.03, k(0.009, 'red')).limb(`arm${S}`, [x * 0.25, 1.05, 0.4], [x * 0.35, 0.9, 0.32], 0.036, 0.026, k(0.009, 'red'));
    s.ball(`fore${S}`, e, 0.042, k(0.012)).limb(`fore${S}`, e, w, 0.04, 0.028, k(0.014)).limb(`fore${S}`, [x * 0.37, 0.87, 0.38], [x * 0.34, 0.8, 0.54], 0.036, 0.021, k(0.008, 'red')).limb(`fore${S}`, [x * 0.325, 0.85, 0.38], [x * 0.305, 0.77, 0.55], 0.028, 0.017, k(0.008, 'red')).ellipsoid(`hand${S}`, [x * 0.32, 0.755, 0.665], [0.044, 0.03, 0.05], k(0.012));
    for (const [dx, dz] of [[-0.04, 0.075], [0.006, 0.1], [0.055, 0.075]]) s.limb(`hand${S}`, [x * (0.32 + dx * 0.5), 0.755, 0.685], [x * (0.32 + dx), 0.738, 0.665 + dz], 0.022, 0.018, k(0.008));
    s.limb(`thigh${S}`, [x * 0.15, 1.0, -0.12], [x * 0.245, 0.69, 0.13], 0.135, 0.062, k(0.02)).limb(`thigh${S}`, [x * 0.21, 1.02, -0.06], [x * 0.268, 0.74, 0.13], 0.07, 0.04, k(0.009, 'red')).limb(`thigh${S}`, [x * 0.13, 0.98, -0.27], [x * 0.222, 0.7, 0.03], 0.096, 0.046, k(0.011, 'red')).limb(`thigh${S}`, [x * 0.12, 0.92, -0.05], [x * 0.21, 0.72, 0.13], 0.06, 0.035, k(0.01, 'red'));
    s.ball(`shin${S}`, [x * 0.25, 0.67, 0.165], 0.056, k(0.012)).limb(`shin${S}`, [x * 0.25, 0.64, 0.14], [x * 0.232, 0.36, -0.185], 0.046, 0.03, k(0.014)).limb(`shin${S}`, [x * 0.262, 0.6, 0.06], [x * 0.24, 0.43, -0.13], 0.052, 0.024, k(0.009, 'red')).limb(`shin${S}`, [x * 0.222, 0.6, 0.04], [x * 0.222, 0.42, -0.14], 0.046, 0.022, k(0.009, 'red')).limb(`meta${S}`, [x * 0.23, 0.35, -0.21], [x * 0.23, 0.08, 0.0], 0.036, 0.034, k(0.014)).limb(`meta${S}`, [x * 0.23, 0.38, -0.235], [x * 0.23, 0.2, -0.135], 0.022, 0.014, k(0.01, 'red')).ellipsoid(`toes${S}`, [x * 0.23, 0.052, 0.02], [0.058, 0.038, 0.056], k(0.014));
    for (const [tx, tz] of [[0.205, 0.18], [0.29, 0.15]]) s.limb(`toes${S}`, [x * 0.235, 0.05, 0.03], [x * lerp(0.235, tx, 0.65), 0.065, tz * 0.65], 0.036, 0.03, k(0.01)).limb(`toes${S}`, [x * lerp(0.235, tx, 0.65), 0.065, tz * 0.65], [x * tx, 0.03, tz], 0.03, 0.025, k(0.009)); s.limb(`sick${S}`, [x * 0.19, 0.078, 0.01], [x * 0.155, 0.155, 0.08], 0.034, 0.032, k(0.012));
  });
  s.limb('neck1', [0, 1.21, 0.46], [0, 1.34, 0.72], 0.092, 0.068, k(0.03)).limb('neck2', [0, 1.34, 0.72], [0, 1.47, 0.92], 0.068, 0.07, k(0.03));
  const tl = [[0, 1.0, -0.3, 0.108], [0, 0.97, -0.66, 0.068], [0, 0.98, -0.97, 0.048], [0, 1.02, -1.28, 0.034], [0, 1.08, -1.56, 0.025], [0, 1.13, -1.76, 0.018]]; for (let i = 0; i < 5; i++) s.limb(`tail${i + 1}`, tl[i], tl[i + 1], tl[i][3], tl[i + 1][3], k(0.03));
  s.displace((x, y, z) => { const tail = z < -0.5 ? Math.sin(z * 62) * 0.006 : 0; return tail + (ridge3(x * 11, y * 11, z * 6, 2) - 0.62) * 0.018 + (ridge3(x * 30, y * 30, z * 18, 2) - 0.6) * 0.006; }, 0.016);
}
function paintBody(i, c, f) {
  const n = fbm3(i.x * 7, i.y * 7, i.z * 7, 3), body = /hips|spine|chest|neck|tail/.test(i.bone), tail = i.bone.startsWith('tail');
  c.copy(K.blood).lerp(K.red, clamp(0.3 + n * 1.2)); const fib = Math.abs(noise3(i.x * 36, i.y * 12, i.z * 12)); if (fib < 0.14) c.lerp(K.sinew, 0.6 * (1 - fib / 0.14)); f[2] = 0.5;
  if (body) {
    const line = tail ? 0.975 : i.bone.startsWith('neck') ? 1.26 + (i.z - 0.6) * 0.62 : 1.13, pale = smoothstep(-0.05, 0.045, i.y - line + n * 0.1 + i.ny * 0.03); c.lerp(K.ash, pale * 0.95); f[2] *= 1 - pale; f[3] = pale * 0.4; if (tail) c.lerp(K.ink, smoothstep(-1.0, -1.5, i.z + n * 0.2) * 0.85);
    const cave = smoothstep(1.2, 0.85, Math.hypot(i.x / 0.11, (i.y - 0.99) / 0.18, (i.z - 0.47) / 0.18)); if (cave > 0) { c.lerp(K.blood, cave); f[1] = 0.5 * cave; f[2] = Math.max(f[2], cave); f[3] *= 1 - cave; } if (i.ny < -0.3 && !cave) c.lerp(K.ink, clamp(-i.ny - 0.3) * 0.9);
  } else {
    const h = i.bone.startsWith('arm') ? smoothstep(1.1, 0.98, i.y + n * 0.07) : i.bone.startsWith('thigh') ? smoothstep(1.2, 0.98, i.y + n * 0.14) : 1; if (i.bone.startsWith('arm') && i.tag === 'back') { c.lerp(K.ash, 0.9 * (1 - h)); f[3] = 0.4 * (1 - h); }
    const seam = i.tag === 'red' ? 0.9 : 1; c.lerp(K.black, h * 0.95 * seam); f[2] = 0.35 + 0.15 * (1 - h);
  }
  if (i.ao < 0.55) c.lerp(K.ink, clamp((0.55 - i.ao) * 1.5)); return c;
}
function base() {
  const S = new Species({ bones: BONES, regions: REG, body: { cell: 0.0265, blend: 0.045, tris: 5600, sharp: 1.5 }, sculpt, paint: paintBody }), P = (b, g, o) => S.part(b, g, o); S.capSides = 6;
  P('head', lift(skull()), { imp: 1.2 }); const mL = lift(mandible()); P('jawL', mL, { imp: 1.2 }).part('jawR', flipX(mL), { imp: 1.2 });
  P('head', lift(horn([[0, 1.262, 1.0], [0, 1.254, 1.17], [0, 1.268, 1.31], [0.012, 1.25, 1.42]], [0.034, 0.036, 0.026, 0.004], { sides: 6, segs: 6, flat: 0.5 })), { color: 0xb02010, fx: [0, 0, 1, 0] });
  const T = { color: 0xc4ab78, fx: [1, 0, 0.5, 1], imp: 7, lod: 1 };
  for (const [x, S1] of [[1, 'L'], [-1, 'R']]) {
    for (const t of TOP) P('head', lift(claw([[x * t.x, t.y + 0.004, t.z], [x * t.x * 1.14, t.y - t.h * 0.45, t.z + 0.006], [x * t.x * 1.1, t.y - t.h, t.z - 0.014]], 0.0145, { segs: 3, sides: 4, capStart: false })), T);
    for (const t of BOT) P(`jaw${S1}`, lift(claw([[x * t.x, t.y, t.z], [x * t.x * 1.22, t.y + t.h * 0.5, t.z + 0.008], [x * t.x * 1.28, t.y + t.h, t.z - 0.008]], 0.0135, { segs: 3, sides: 4, capStart: false })), T);
    P(`jaw${S1}`, lift(claw([[x * 0.022, 1.245, 1.465], [x * 0.05, 1.262, 1.535], [x * 0.046, 1.36, 1.555]], 0.022, { segs: 5 })), { ...T, lod: 9 });
    P('head', lift(place(new THREE.IcosahedronGeometry(0.021, 1).deleteAttribute('uv'), [x * 0.092, 1.39, 1.138], [0, x * 0.3, x * 0.42], [1.25, 0.6, 1.3])), { glow: 1 });
    // Ribs over the furnace, flank ribs, claws.
    for (let i = 0; i < 5; i++) { const y = 1.14 - i * 0.062, a = [x * 0.155, y + 0.055, 0.4], b = [x * 0.12, y - 0.02, 0.575 - i * 0.012], c = [x * 0.018, y - 0.055, 0.63 - i * 0.022]; P('chest', horn([a, [x * 0.162, y + 0.02, 0.49], b, c], [0.017, 0.02, 0.017, 0.007], { sides: 5, segs: 7 }), { color: hornShade(a, c, 0xe6d6b4, 0x3a1c12, 0.25), fx: [0, 0, 0.2, 1] }); }
    for (let i = 0; i < 3; i++) { const z = 0.22 - i * 0.095; P(i < 2 ? 'chest' : 'spine', horn([[x * 0.125, 1.19, z + 0.03], [x * (0.172 - i * 0.018), 1.07, z], [x * (0.15 - i * 0.016), 0.94, z + 0.01], [x * 0.05, 0.88 + i * 0.025, z + 0.05]], [0.014, 0.018, 0.016, 0.006], { sides: 5, segs: 6 }), { color: 0x9c8460, fx: [0, 0, 0.2, 1] }); }
    const cl = (a, b) => ({ color: (() => { const f = hornShade(b, a, 0x1d1412, 0xe8d8b4, 0.5); return f; })(), fx: [1, 0, 0.6, 1], imp: 5 });
    for (const [dx, dz, l] of [[-0.04, 0.075, 0.2], [0.006, 0.1, 0.25], [0.055, 0.075, 0.21]]) { const p = [x * (0.32 + dx), 0.74, 0.65 + dz], e = [p[0] + x * dx * 0.2, p[1] - l * 0.85, p[2] + l * 0.72]; P(`hand${S1}`, claw([p, [p[0] + x * dx * 0.5, p[1] + 0.014, p[2] + l * 0.42], [p[0] + x * dx * 0.6, p[1] - l * 0.28, p[2] + l * 0.8], e], 0.0235, { segs: 6, sides: 5 }), cl(p, e)); }
    for (const [tx, tz] of [[0.205, 0.18], [0.29, 0.15]]) { const p = [x * tx, 0.038, tz - 0.01], e = [x * tx * 1.01, 0.008, tz + 0.13]; P(`toes${S1}`, claw([p, [x * tx, 0.058, tz + 0.055], e], 0.025, { segs: 4 }), { ...cl(p, e), fx: [0, 0, 0.6, 1] }); }
    { const p = [x * 0.155, 0.135, 0.05], e = [x * 0.134, 0.07, 0.39]; P(`sick${S1}`, horn([p, [x * 0.148, 0.255, 0.14], [x * 0.14, 0.275, 0.275], [x * 0.136, 0.19, 0.37], e], [0.044, 0.051, 0.044, 0.028, 0.001], { sides: 6, segs: 10, flat: 0.6 }), cl(p, e)); }
  }
  P('chest', blob([0, 1.02, 0.42], [0.066, 0.095, 0.072], 2, 0.22, 2.6), { glow: 2, imp: 1 }); return S;
}
/** Variants: 0 = bone carapace and saw-back spikes, 1 = ELITE in black iron with a horned war mask, 2 = twin rows of broken antler spines. */
const LINE = [['neck2', 0.9, 1.52, 0.15, 0.17], ['neck1', 0.72, 1.41, 0.18, 0.21], ['chest', 0.56, 1.37, 0.23, 0.31], ['chest', 0.36, 1.41, 0.25, 0.37], ['chest', 0.16, 1.35, 0.23, 0.32], ['spine', -0.03, 1.24, 0.21, 0.25], ['hips', -0.21, 1.175, 0.22, 0.25], ['tail1', -0.4, 1.09, 0.2, 0.19], ['tail2', -0.62, 1.045, 0.2, 0.15], ['tail2', -0.83, 1.035, 0.18, 0.12], ['tail3', -1.03, 1.035, 0.17, 0.1]];
function extras(v) {
  const R = rng(31 + v * 17), out = [], elite = v === 1, H = (bone, pts, r, o = {}, p = {}) => out.push({ bone, geometry: horn(pts, r, { sides: 6, segs: 7, ridges: 0.1, ...o }), color: hornShade(pts[0], pts[pts.length - 1], 0xe0cfa8, 0x1a0f0c, 0.42), fx: [0, 0, 0.3, 1], imp: 3, ...p }), iron = { fx: [0, 0, 0, 2], color: mottle(0x5a5250, 0.5, 9), imp: 3 };
  LINE.forEach(([b, z, y, l, w], i) => { const nx = LINE[i + 1] || ['', z - 0.2, y], ir = elite && i > 1 && i < 7; out.push({ bone: b, geometry: scute([0, y - 0.02, z + 0.02], [0, (nx[2] - y) * 0.75, -(z - nx[1])], [0, 1, 0], l * 1.1, w * (ir ? 1.15 : 1), { arch: 0.62, thick: ir ? 0.022 : 0.016, keel: 0.45, chip: ir ? 0.1 : 0.25, seed: 60 + i + v * 20, lift: 0.2, taper: 0.72 }), ...(ir ? iron : { color: mottle(v === 2 ? 0xb8a88e : 0xdccba6, 0.4, 14), fx: [0, 0, 0.1, 1] }), imp: 2, lod: i > 7 ? 1 : 9 }); });
  LINE.forEach(([b, z, y], i) => { const hump = Math.exp(-(((z - 0.32) / 0.34) ** 2)), l = ([0.13, 0.12, 0.12][v] + [0.34, 0.26, 0.3][v] * hump) * R.range(0.85, 1.2), zz = z - 0.12, lean = lerp(0.15, 1.05, clamp((0.6 - z) / 1.4) ** 0.7);
    if (v === 2 && i > 0 && i < 8) for (const x of [-1, 1]) { const q = l * R.range(0.8, 1.35), br = R() < 0.3, p = [x * 0.055, y - 0.035, zz], m = [x * (0.055 + q * 0.3), y + q * 0.5, zz - q * lean * 0.35], e = [x * (0.055 + q * 0.42), y + q * (br ? 0.6 : 1), zz - q * lean * (br ? 0.5 : 0.9)]; H(b, [p, m, e], [0.036, 0.026, br ? 0.016 : 0.001], { segs: 5 }); if (hump > 0.5 && !br) H(b, [m, [m[0] + x * 0.05, m[1] + 0.08, m[2] + 0.05], [m[0] + x * 0.06, m[1] + 0.17, m[2] + 0.12]], [0.018, 0.013, 0.001], { segs: 3, sides: 4 }, { lod: 1 }); }
    else H(b, [[0, y - 0.03, zz], [R.range(-0.015, 0.015), y + l * 0.5, zz - l * lean * 0.3], [R.range(-0.03, 0.03), y + l, zz - l * lean]], [0.042 + l * 0.05, 0.03 + l * 0.02, 0.001], { segs: 5, flat: 0.75 }); });
  for (const x of [1, -1]) {
    const q = x > 0 ? 'L' : 'R', lf = (pts) => pts.map((p) => [p[0] * x, p[1] + HY, p[2] + HZ]);
    if (v === 0) { H('head', lf([[0.07, 1.45, 1.0], [0.13, 1.56, 0.93], [0.17, 1.63, 0.76], [0.15, 1.64, 0.56]]), [0.043, 0.035, 0.022, 0.001], { segs: 9 }); H('head', lf([[0.1, 1.38, 0.96], [0.19, 1.39, 0.88], [0.24, 1.37, 0.76]]), [0.03, 0.022, 0.001], { segs: 5 }); }
    if (elite) { H('head', lf([[0.08, 1.45, 0.99], [0.2, 1.53, 0.93], [0.29, 1.5, 1.03], [0.27, 1.45, 1.2], [0.2, 1.5, 1.34]]), [0.056, 0.05, 0.039, 0.025, 0.001], { segs: 13, sides: 7 }); H('head', lf([[0.06, 1.46, 0.95], [0.1, 1.6, 0.84], [0.1, 1.7, 0.66]]), [0.034, 0.025, 0.001], { segs: 6 }); }
    if (v === 2) { if (x > 0) H('head', lf([[0.07, 1.45, 1.0], [0.15, 1.58, 0.98], [0.2, 1.75, 0.9], [0.16, 1.9, 0.76]]), [0.042, 0.034, 0.022, 0.001], { segs: 9 }); else H('head', lf([[0.07, 1.45, 1.0], [0.14, 1.55, 0.98], [0.165, 1.61, 0.96]]), [0.042, 0.036, 0.03], { segs: 5 }); H('head', lf([[0.1, 1.37, 0.96], [0.2, 1.33, 0.9], [0.27, 1.25, 0.94]]), [0.03, 0.022, 0.001], { segs: 5 }); }
    // Shoulders: bone caps, or iron pauldrons with a spike.
    const at = [x * 0.17, 1.235, 0.475], d = [x * 0.62, -0.72, -0.12], u = [x * 0.8, 0.65, 0.1]; out.push({ bone: `arm${q}`, geometry: scute(at, d, u, elite ? 0.27 : 0.2, elite ? 0.3 : 0.2, { arch: 0.5, thick: 0.02, keel: 0.4, chip: elite ? 0.08 : 0.25, seed: 90 + v + x, lift: 0.22, taper: 0.8 }), ...(elite ? iron : { color: mottle(0x8f7c5c, 0.4, 14), fx: [0, 0, 0.1, 1] }), imp: 2 }); if (elite) out.push({ bone: `arm${q}`, geometry: scute([x * 0.23, 1.13, 0.475], d, u, 0.2, 0.24, { arch: 0.5, thick: 0.02, keel: 0.3, chip: 0.08, seed: 95 + x, lift: 0.25, taper: 0.8 }), ...iron });
    H(`arm${q}`, elite ? [[x * 0.25, 1.2, 0.46], [x * 0.38, 1.33, 0.42], [x * 0.44, 1.5, 0.32]] : [[x * 0.24, 1.18, 0.45], [x * 0.32, 1.26, 0.4], [x * 0.37, 1.35, 0.3]], [elite ? 0.044 : 0.03, elite ? 0.03 : 0.02, 0.001], { segs: 5 }); H(`fore${q}`, [[x * 0.365, 0.88, 0.34], [x * 0.41, 0.91, 0.24], [x * 0.43, 0.97, 0.13]], [0.028, 0.02, 0.001], { segs: 4 });
    if (elite) { out.push({ bone: `fore${q}`, geometry: hoop(Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return [x * 0.333 + Math.cos(a) * 0.046, 0.805 + Math.sin(a) * 0.044, 0.52]; }), 0.045, { sides: 4, segs: 9, flat: 0.35, center: [x * 0.333, 0.805, 0.52] }), ...iron, lod: 1 }); out.push({ bone: `shin${q}`, geometry: scute([x * 0.262, 0.72, 0.215], [0, -0.7, -0.55], [x * 0.25, 0.4, 0.8], 0.25, 0.14, { arch: 0.6, thick: 0.018, keel: 0.4, chip: 0.1, seed: 99 + x, lift: 0.1, taper: 0.7 }), ...iron }); }
    H('tail5', [[x * 0.01, 1.11, -1.66], [x * 0.11, 1.15, -1.8], [x * 0.13, 1.22, -1.98]], [0.028, 0.022, 0.001], { segs: 4, sides: 5 });
  }
  if (elite) { out.push({ bone: 'head', geometry: scute([0, 1.468 + HY, 1.02 + HZ], [0, -0.36, 1], [0, 1, 0.3], 0.36, 0.19, { arch: 0.6, thick: 0.014, keel: 0.7, chip: 0.05, seed: 77, lift: -0.02, taper: 0.42 }), ...iron }); H('head', [[0, 1.4 + HY, 1.4 + HZ], [0, 1.5 + HY, 1.47 + HZ], [0, 1.62 + HY, 1.45 + HZ]], [0.032, 0.022, 0.001], { segs: 5 }); }
  H('tail5', [[0, 1.12, -1.68], [0, 1.16, -1.88], [0, 1.27, -2.1]], [0.03, 0.026, 0.001], { segs: 5 }); return out;
}

// -------------------------------------------------------------- animation tables
const CH = channels(['hy', 'hz', 'hp', 'hr', 'hw', 'sp', 'sw', 'sr', 'np', 'nw', 'dp', 'dw', 'dr', 'jaw', 'split', 'au', 'af', 'ao', 'el', 'cl', 'tp', 'tw', 'tc', 'air', 'Lx', 'Ly', 'Lz', 'Rx', 'Ry', 'Rz', 'Lt', 'Rt', 'mt', 'sick', 'look', 'gLy', 'gLz', 'gRy', 'gRz', 'shake']);
const I = CH.id;
/* hy/hz hips offset (m), hp/hr/hw hips pitch (+nose down), roll, yaw. sp spine pitch, np neck pitch, dp head pitch, jaw drop, split = mandibles spread sideways.
   au arm raise, af arm swing forward, ao arms out, el elbow bend, cl claw flex. tp/tw/tc tail pitch, yaw, curl. air = legs follow the body, L/R x,y,z,t = leg offsets in the air. g* = foot offsets on the ground. */
const ACT = compile(CH, { ...fit(CH, fallActs(1.0, { back: 0.38, side: 0.32, front: 0.33 })),
  bite: { hz: [0, 0, 0.26, -0.26, 0.42, 0.42, 0.54, 0.44, 1, 0], hy: [0, 0, 0.26, -0.13, 0.42, -0.12, 0.58, -0.14, 1, 0], hp: [0, 0, 0.26, -0.2, 0.42, 0.18, 0.6, 0.12, 1, 0], sp: [0, 0, 0.26, -0.12, 0.42, 0.08, 1, 0], np: [0, 0, 0.26, -0.3, 0.42, -0.12, 0.6, 0.06, 1, 0], dp: [0, 0, 0.26, 0.3, 0.38, -0.3, 0.46, 0.1, 0.6, 0.12, 1, 0],
    dr: [0, 0, 0.3, 0.35, 0.44, -0.1, 0.55, -0.55, 0.66, 0.5, 0.78, -0.2, 1, 0], dw: [0, 0, 0.44, 0, 0.55, 0.35, 0.66, -0.35, 0.8, 0, 1, 0], jaw: [0, 0, 0.24, 0.85, 0.39, 1.15, 0.46, 0.04, 0.8, 0.1, 1, 0], split: [0, 0, 0.24, 0.75, 0.39, 1.1, 0.46, 0, 1, 0], au: [0, 0, 0.26, 0.4, 0.42, -0.1, 0.6, -0.5, 1, 0], ao: [0, 0, 0.26, 0.9, 0.42, 0.5, 0.6, 0.1, 1, 0], el: [0, 0, 0.26, 0.4, 0.42, -0.5, 0.6, 0.2, 1, 0], cl: [0, 0, 0.26, -0.7, 0.4, -0.5, 0.5, 0.6, 1, 0],
    tp: [0, 0, 0.26, 0.45, 0.44, -0.2, 1, 0], tc: [0, 0, 0.26, 0.2, 0.44, -0.1, 1, 0], gRz: [0, 0, 0.28, 0, 0.42, 0.55, 0.72, 0.55, 0.92, 0, 1, 0], gRy: [0, 0, 0.28, 0, 0.35, 0.18, 0.42, 0, 0.72, 0, 0.82, 0.12, 0.92, 0, 1, 0] },
  pounceWind: { hy: [0, 0, 0.45, -0.34, 1, -0.4], hz: [0, 0, 0.45, -0.22, 1, -0.3], hp: [0, 0, 0.45, 0.06, 1, -0.06], sp: [0, 0, 0.45, 0.16, 1, 0.12], np: [0, 0, 0.5, -0.4, 1, -0.52], dp: [0, 0, 0.5, 0.2, 1, 0.3], jaw: [0, 0, 0.6, 0.35, 1, 0.6], split: [0, 0, 0.6, 0.4, 1, 0.65], au: [0, 0, 0.5, 0.7, 1, 0.9], ao: [0, 0, 0.5, 0.8, 1, 1.1], el: [0, 0, 1, 0.5], cl: [0, 0, 1, -0.7], tp: [0, 0, 0.5, 0.42, 1, 0.55], tc: [0, 0, 1, 0.25], shake: [0, 0, 0.4, 0.2, 1, 1], sick: [0, 0, 0.5, -0.5, 1, -0.6] },
  pounce: { air: [0, 0.75, 0.08, 1, 1, 1], hp: [0, 0.15, 0.2, -0.3, 0.7, -0.5, 1, -0.2], hy: [0, -0.1, 0.2, 0.02, 1, -0.06], sp: [0, -0.1, 0.25, -0.18, 1, 0.1], np: [0, -0.1, 0.3, 0.32, 1, 0.4], dp: [0, 0, 0.3, 0.05, 1, 0.05], jaw: [0, 0.6, 0.3, 1.1, 1, 1.2], split: [0, 0.65, 0.3, 1.1, 1, 1.15], au: [0, 0.9, 0.3, 1.1, 0.8, 1.2, 1, 0.8], ao: [0, 1.1, 0.4, 0.8, 1, 0.5], el: [0, 0.2, 0.4, -0.5, 1, -0.7], cl: [0, -0.7, 1, -0.5], tp: [0, 0.3, 0.3, -0.35, 1, 0.1], tc: [0, 0, 0.4, -0.12, 1, 0.12],
    Lz: [0, -0.4, 0.3, 0.35, 0.75, 0.78, 1, 0.6], Ly: [0, -0.06, 0.3, 0.42, 0.75, 0.62, 1, 0.3], Rz: [0, -0.5, 0.35, 0.18, 0.75, 0.68, 1, 0.55], Ry: [0, -0.08, 0.35, 0.36, 0.75, 0.5, 1, 0.28], Lx: [0, 0, 0.5, 0.05, 1, 0.04], Rx: [0, 0, 0.5, 0.05, 1, 0.04], Lt: [0, 0.8, 0.4, -0.5, 1, -0.9], Rt: [0, 0.9, 0.45, -0.4, 1, -0.9], mt: [0, 0.3, 0.4, 0.9, 1, 0.4], sick: [0, -0.4, 0.5, -0.9, 0.85, -0.2, 1, 0.5] },
  land: { hy: [0, -0.12, 0.22, -0.42, 0.55, -0.18, 1, 0], hz: [0, 0.05, 0.22, -0.02, 1, 0], hp: [0, -0.1, 0.22, 0.14, 0.6, 0.02, 1, 0], sp: [0, 0.1, 0.25, 0.1, 1, 0], np: [0, 0.2, 0.22, -0.42, 0.6, -0.15, 1, 0], dp: [0, 0, 0.3, 0.16, 1, 0], jaw: [0, 0.8, 0.15, 0, 0.5, 0.3, 1, 0], split: [0, 0.8, 0.15, 0, 0.5, 0.3, 1, 0], au: [0, 0.8, 0.22, -0.3, 1, 0], ao: [0, 0.5, 0.25, 0.9, 1, 0], el: [0, -0.6, 0.25, 0.3, 1, 0], tp: [0, 0.1, 0.2, -0.3, 0.45, 0.4, 1, 0], tc: [0, 0, 0.25, 0.3, 0.6, -0.1, 1, 0] },
  stagger: { hz: [0, 0, 0.14, -0.26, 0.5, -0.2, 1, 0], hy: [0, 0, 0.14, 0.02, 0.4, -0.22, 0.75, -0.16, 1, 0], hp: [0, 0, 0.12, -0.34, 0.42, 0.2, 0.75, 0.12, 1, 0], hr: [0, 0, 0.14, 0.24, 0.45, -0.14, 0.75, 0.08, 1, 0], sp: [0, 0, 0.14, -0.3, 0.45, 0.2, 1, 0], sw: [0, 0, 0.14, 0.4, 0.5, -0.2, 1, 0], np: [0, 0, 0.12, -0.4, 0.42, 0.28, 0.75, 0.2, 1, 0], nw: [0, 0, 0.14, 0.4, 0.5, -0.35, 0.8, 0.15, 1, 0], dp: [0, 0, 0.12, -0.2, 0.42, 0.2, 0.75, 0.2, 1, 0], dr: [0, 0, 0.14, 0.5, 0.5, -0.4, 0.75, 0.25, 1, 0], jaw: [0, 0, 0.1, 0.9, 0.45, 0.45, 0.8, 0.35, 1, 0], split: [0, 0, 0.1, 0.4, 0.45, 0.2, 1, 0], au: [0, 0, 0.14, 0.9, 0.5, -0.3, 1, 0], ao: [0, 0, 0.14, 1, 0.5, 0.3, 1, 0], tp: [0, 0, 0.14, -0.4, 0.45, 0.35, 1, 0], tw: [0, 0, 0.14, -0.5, 0.45, 0.4, 0.75, -0.2, 1, 0], gLz: [0, 0, 0.05, 0, 0.2, -0.4, 0.8, -0.4, 0.95, 0, 1, 0], gLy: [0, 0, 0.05, 0, 0.12, 0.16, 0.2, 0, 0.8, 0, 0.88, 0.1, 0.95, 0, 1, 0], gRz: [0, 0, 0.3, 0, 0.45, -0.2, 0.62, -0.2, 0.76, 0, 1, 0], gRy: [0, 0, 0.3, 0, 0.38, 0.1, 0.45, 0, 0.62, 0, 0.7, 0.08, 0.76, 0, 1, 0] },
  roar: { hy: [0, 0, 0.2, -0.16, 0.38, 0.05, 0.8, 0.03, 1, 0], hz: [0, 0, 0.2, -0.1, 0.38, 0.0, 1, 0], hp: [0, 0, 0.2, 0.16, 0.38, -0.46, 0.8, -0.4, 1, 0], sp: [0, 0, 0.2, 0.12, 0.38, -0.2, 0.8, -0.16, 1, 0], np: [0, 0, 0.2, 0.2, 0.38, -0.14, 0.8, -0.08, 1, 0], dp: [0, 0, 0.2, 0.12, 0.38, 0.22, 0.8, 0.24, 1, 0], jaw: [0, 0, 0.2, 0.08, 0.36, 1.15, 0.8, 1.05, 0.94, 0.1, 1, 0], split: [0, 0, 0.2, 0, 0.38, 1.25, 0.8, 1.15, 0.94, 0.1, 1, 0], au: [0, 0, 0.2, -0.3, 0.38, 0.8, 0.8, 0.7, 1, 0], ao: [0, 0, 0.2, -0.1, 0.38, 1.2, 0.8, 1.1, 1, 0], el: [0, 0, 0.2, 0.4, 0.38, -0.3, 0.8, -0.2, 1, 0], cl: [0, 0, 0.2, 0.6, 0.38, -0.9, 0.8, -0.8, 1, 0], tp: [0, 0, 0.2, 0.2, 0.38, 0.1, 0.8, 0.2, 1, 0], tc: [0, 0, 0.38, 0.22, 0.8, 0.2, 1, 0], shake: [0, 0, 0.34, 0, 0.42, 1, 0.78, 0.9, 0.9, 0], look: [0, 0, 0.3, -0.6, 0.85, -0.6, 1, 0] },
});
const GAIT = { hips: 'hips', legs: ['L', 'R'].map((S) => ({ thigh: `thigh${S}`, shin: `shin${S}`, meta: `meta${S}`, toes: `toes${S}`, side: S === 'L' ? 1 : -1 })),
  freq: (v) => 1.05 + 0.24 * Math.min(v, 7) + 0.1 * Math.max(0, v - 7), sweep: (v) => clamp(0.5 + v * 0.07, 0.4, 1.0), lift: (v) => 0.1 + 0.03 * Math.min(v, 8), bob: (v) => 0.02 + 0.006 * Math.min(v, 9), bias: (v) => 0.015 * Math.min(v, 9) };
const TI = tailInfo(BONES, ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'], [0, 1.24, -2.0]), TAILN = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];
const NECK = chainEnds(BONES, ['neck1', 'neck2', 'head'], [0, 1.4, 1.36]), TAIL = chainEnds(BONES, TAILN, [0, 1.24, -2.05]), ARM = LR.map((q, i) => chainEnds(BONES, [`arm${q}`, `fore${q}`, `hand${q}`], [i ? -0.32 : 0.32, 0.6, 0.9])), FN = [0.16, 0.2, 0.15], FT = [0.1, 0.075, 0.055, 0.045, 0.035], FA = [0.05, 0.04, 0.03];
const MARKS = { bite: 0.43, pounceWind: 1, pounce: 0.85, land: 0.2, roar: 0.36, stagger: 0.12, death: 0.46 };

let cache = null;
const LOOK = [{ scale: 1.3, tint: 0xffffff, eye: 0xffa030 }, { scale: 1.42, tint: 0xf4e6d6, eye: 0xffb440 }, { scale: 1.24, tint: 0xd8cbc4, eye: 0xff7a20 }], HS = 1.24;
function assets(v) {
  cache ??= { base: base(), built: [], mat: demonMat({ scale: 1.9, boneScale: 2.6, ironScale: 2.2, rough: 0.58, fill: 0.24, rim: 0.55, contrast: 1.45, bump: 1.5 }) }; if (cache.built[v]) return cache.built[v]; cache.limb ??= deadMat(cache.mat); cache.meat ??= [meatChunk(0.2, 1), meatChunk(0.16, 5), meatChunk(0.12, 9, { bone: false })];
  const B = cache.base.build(extras(v), [4800, 1500]), s = LOOK[v].scale, M = gibMats().meat; B.gibs = [['head', s * HS], ['armL', s], ['legR', s], ['legL', s], ['tail', s]].map(([k, q]) => { const l = limbOf(B, k, q); return { geometry: l.geometry, material: cache.limb, size: l.size }; }); B.gibs.push(...cache.meat.map((geometry, i) => ({ geometry, material: M, size: 0.2 - i * 0.04 }))); return (cache.built[v] = B);
}
const HITS = [['head', [0, 1.5, 1.03], 0.17, 'head'], ['head', [0, 1.45, 1.3], 0.13, 'head'], ['neck1', [0, 1.32, 0.68], 0.15, 'body'], ['chest', [0, 1.13, 0.38], 0.29, 'body'], ['spine', [0, 1.09, 0.08], 0.2, 'body'], ['hips', [0, 1.02, -0.18], 0.23, 'body'], ['tail2', [0, 0.97, -0.72], 0.12, 'limb'], ...LR.flatMap((q, i) => { const x = i ? -1 : 1; return [[`thigh${q}`, [x * 0.2, 0.86, -0.04], 0.16, 'limb'], [`shin${q}`, [x * 0.24, 0.5, -0.02], 0.11, 'limb'], [`arm${q}`, [x * 0.28, 1.0, 0.41], 0.11, 'limb'], [`fore${q}`, [x * 0.33, 0.8, 0.52], 0.1, 'limb']]; })];

export function createRaptor(args = {}) {
  const v = clamp((args.variant ?? 0) | 0, 0, 2), B = assets(v), L = LOOK[v];
  const rig = rigUp(B, { mat: cache.mat, limbMat: cache.limb, scale: L.scale, tint: L.tint, eye: [L.eye, 8], core: [6.5, 1.7, 0.2], hits: HITS, marks: MARKS, radius: 0.46, height: 1.6, gibs: B.gibs, springs: ['spine', 'chest', 'neck1', 'neck2', 'head', 'armL', 'armR', 'tail1'], woundR: 0.075, woundMax: 0.19, flinch: 19, boneScale: { head: HS },
    sockets: { mouth: ['head', [0, 1.43, 1.33]], handL: ['handL', [0.32, 0.7, 0.85]], handR: ['handR', [-0.32, 0.7, 0.85]], chest: ['chest', [0, 1.02, 0.46]], tail: ['tail5', [0, 1.13, -1.72]] } });
  const b = rig.bones, u = rig.m.userData.u, mix = new Mixer(CH, ACT), legs = new Biped({ boneDefs: BONES }, b, GAIT), eye0 = rig.eyes.color.clone(), core0 = u.uCore.value.clone(), seed = Math.random() * 50, sk = 1 / L.scale, st = {};
  const hip0 = b.hips.userData.rest, tl = new Float32Array(5), tv = new Float32Array(5), tails = TAILN.map((n) => b[n]), P0 = [b.hips, b.spine, b.chest], P1 = [b.hips], NK = [b.neck1, b.neck2, b.head], AR = LR.map((q) => [b[`arm${q}`], b[`fore${q}`], b[`hand${q}`]]); let vs = 0, acc = 0, lean = 0, tele = 0, stun = 0, ay = 0, ap = 0, bobV = 0, hold = 0, skip = Math.random() < 0.5 ? 1 : 0; b.head.scale.setScalar(HS); rig.gait = legs;
  rig.update = (dt0, p) => {
    let dt = dt0; if (rig.lod === 2) { hold += dt0; skip ^= 1; if (skip) return; dt = hold; hold = 0; } else if (hold) { dt += hold; hold = 0; }
    director(st, dt, p, rig.hitDir); const act = st.a, at = st.t, time = (p.time || 0) + seed, V = mix.update(dt, act, at), speed = (p.speed || 0) * sk, strafe = (p.strafe || 0) * sk, turn = p.turn || 0, dead = st.dead ? smoothstep(0.06, 0.3, at) : 0, live = 1 - dead, fine = rig.lod < 2;
    const vPrev = vs; vs = damp(vs, speed, 7, dt); acc = damp(acc, clamp((vs - vPrev) / Math.max(dt, 1e-3), -14, 14), 8, dt); lean = damp(lean, clamp(-turn * (0.05 + speed * 0.018) - strafe * 0.03, -0.45, 0.45), 7, dt); stun = damp(stun, (p.stun || 0) * live, 8, dt); ay = damp(ay, p.aimYaw || 0, 9, dt); ap = damp(ap, p.aimPitch || 0, 9, dt);
    const airT = Math.max(V[I.air], p.grounded === false && !act ? 0.8 : 0), run = clamp(vs / 7) * live, mv = legs.move * live; if (act === 'flail' || (act === 'launch' && at < 0.5)) { const w = Math.sin(time * 19), w2 = Math.cos(time * 16); V[I.au] += w * 0.45; V[I.af] += w2 * 0.4; V[I.Lz] += w * 0.3; V[I.Rz] -= w * 0.3; V[I.Ly] += w2 * 0.15; V[I.tw] += w2 * 0.5; }
    legs.step(dt, speed * live, strafe * live, turn * live, airT); const ph = legs.phase * TAU, bob = legs.bob * (1 - airT), sway = legs.sway * (1 - airT), idle = (1 - mv) * live, br = Math.sin(time * 2.1), br2 = Math.sin(time * 0.7), hurt = (p.hurt || 0) * live * 0.6, hs = p.hurtSide || 1, fh = rig.flinch.hip.x;
    const sh = V[I.shake] * Math.sin(time * 47), sh2 = V[I.shake] * Math.sin(time * 39 + 1), st1 = Math.sin(time * 3.1) * stun, st2 = Math.sin(time * 2.3 + 1) * stun, bk = (rig.buckle || 0) * live; rig.buckle = damp(rig.buckle || 0, 0, 4.5, dt);
    const gone = (rig.cut.has('legL') ? 1 : 0) - (rig.cut.has('legR') ? 1 : 0), limp = (rig.cut.has('legL') || rig.cut.has('legR') ? 1 : 0) * live; // a lost leg drops that side on every step
    const HUNCH = 0.5 * (1 - 0.5 * run) * live; // shoulders above the head when stalking, flattened out at a sprint
    const hy = V[I.hy] + bob - 0.05 * run + idle * (br * 0.008 - 0.012) - stun * 0.1 - hurt * 0.05 - Math.abs(bk) * 0.2 - limp * (0.16 + 0.1 * Math.sin(ph)) + sh * 0.004, hx = -sway * 0.03 + st1 * 0.09 + idle * br2 * 0.02;
    b.hips.position.set(hip0.x + hx + fh.x * 0.7, hip0.y + hy + fh.y * live * 0.7, hip0.z + V[I.hz] + run * 0.03 + fh.z * 0.7); const step2 = Math.sin(ph * 2 + 0.6) * mv;
    const hpP = V[I.hp] * st.flip + run * 0.13 + clamp(acc * 0.018, -0.22, 0.2) + step2 * 0.035 - hurt * 0.12 + limp * 0.12, hpY = V[I.hw] + Math.sin(ph) * 0.1 * mv + hs * hurt * 0.2, hpR = V[I.hr] + lean + sway * 0.06 + st2 * 0.12 - hs * hurt * 0.1 - bk * 0.3 - gone * live * 0.22; b.hips.rotation.set(hpP, hpY, hpR);
    b.spine.rotation.set(-HUNCH * 0.6 + V[I.sp] * 0.5 - step2 * 0.03 + br * 0.012 * idle, V[I.sw] * 0.5 - Math.sin(ph) * 0.09 * mv + hs * hurt * 0.12, V[I.sr] - sway * 0.05 - lean * 0.2);
    b.chest.rotation.set(-HUNCH * 0.4 + V[I.sp] * 0.5 + br * 0.02 * idle - step2 * 0.02 + stun * 0.16, V[I.sw] * 0.5 - Math.sin(ph) * 0.1 * mv + idle * br2 * 0.04 + hs * hurt * 0.15, -sway * 0.05 - lean * 0.2); const bs = 1 + 0.018 * Math.sin(time * (2.1 + run * 6)); b.chest.scale.set(bs, bs, 1);
    // Head stays level and fixed on the target while the body works under it.
    const look = 1 + V[I.look], lk = live * look, carry = -(hpP - V[I.hp] * st.flip) * 0.85, yaw = clamp(ay, -1.3, 1.3) * lk - (hpY - V[I.hw]) * 0.8 + Math.sin(ph) * 0.05 * mv, pit = -clamp(ap, -0.8, 0.8) * lk, snf = idle * Math.sin(time * 1.3) * noise3(time * 0.4) * 0.35;
    b.neck1.rotation.set(HUNCH * 1.5 + run * 0.16 + V[I.np] * 0.6 + carry * 0.5 + pit * 0.3 + br * 0.02 * idle + stun * 0.35, V[I.nw] * 0.5 + yaw * 0.32 + snf * 0.4, -lean * 0.25 + st1 * 0.2);
    b.neck2.rotation.set(HUNCH * 0.1 + run * 0.12 + V[I.np] * 0.4 + carry * 0.5 + pit * 0.3 + step2 * 0.04 + stun * 0.1, V[I.nw] * 0.5 + yaw * 0.3 + snf * 0.4, -lean * 0.2 + st2 * 0.2);
    b.head.rotation.set(-HUNCH * 0.4 - run * 0.2 + V[I.dp] + pit * 0.4 - step2 * 0.03 + idle * noise3(time * 0.9, 4) * 0.08 + sh * 0.02, V[I.dw] + yaw * 0.38 + sh2 * 0.05 + hs * hurt * 0.3, V[I.dr] - lean * 0.3 + idle * noise3(time * 0.6, 9) * 0.22 + st2 * 0.3 + sh * 0.05);
    const pant = (idle * (0.1 + 0.05 * br) + run * (0.24 + 0.08 * Math.sin(ph * 2)) + stun * 0.35) * (1 - clamp(V[I.jaw] * 2)) + hurt * 0.5, jaw = V[I.jaw] * 0.62 + pant + sh * 0.02, split = V[I.split] * 0.5 + pant * 0.5 + Math.max(0, noise3(time * 1.7, 2) - 0.45) * idle * 0.5; b.jawL.rotation.set(jaw, split, split * 0.35); b.jawR.rotation.set(jaw, -split, -split * 0.35);
    // Tail: counterweight, each link follows the one before it.
    bobV = damp(bobV, hy * 2.2 + (hpP - V[I.hp] * st.flip) * 0.5, 14, dt); const drive = clamp(turn * 0.09 + (hpY - V[I.hw]) * 0.5, -0.35, 0.35) * live;
    for (let i = 0; i < 5; i++) { tl[i] = damp(tl[i], i ? tl[i - 1] : drive, 11, dt); tv[i] = damp(tv[i], i ? tv[i - 1] : bobV, 13, dt); tails[i].rotation.set(V[I.tp] * (i < 2 ? 0.42 : 0.04) + V[I.tc] * 0.4 + tv[i] * -0.32 * live + live * (-0.015 + idle * Math.sin(time * 1.1 - i * 0.7) * 0.035 - Math.sin(ph * 2 - i * 0.8) * 0.035 * mv) + (i === 0 ? -hpP * 0.6 * live : 0), V[I.tw] * 0.42 - tl[i] * 0.8 + live * (Math.sin(ph - 0.8 - i * 0.75) * 0.11 * mv + idle * Math.sin(time * 1.4 - i * 0.8) * 0.09) + st1 * 0.12, -hpR * (i === 0 ? 0.6 : 0) * live); }
    tailFloor(tails, TI.lens, TI.rests, b.hips.position.y, hpP, 0.05, live);
    // Arms: tucked and twitching, thrown wide in attacks.
    for (let k = 0; k < 2; k++) {
      const S = k ? 'R' : 'L', x = k ? -1 : 1, sw = Math.sin(ph + (k ? 0 : Math.PI)) * mv, tw = idle * Math.max(0, noise3(time * 1.3, k * 7 + 3)) * 0.3;
      AR[k][0].rotation.set(-V[I.au] - sw * (0.16 + 0.22 * run) + 0.25 * run + V[I.af] - tw * 0.5 + stun * 0.5, x * V[I.ao] * 0.35, x * (V[I.ao] * 0.75 + 0.05 + 0.1 * idle)); AR[k][1].rotation.set(V[I.el] - 0.35 * run - tw + sh * 0.05, 0, 0); AR[k][2].rotation.set(V[I.cl] * 0.6 + 0.18 + 0.3 * tw + 0.3 * run + sh2 * 0.12, 0, x * V[I.ao] * -0.25);
      const l = legs.legs[k]; l.ax = x * V[k ? I.Rx : I.Lx]; l.ay = V[k ? I.Ry : I.Ly]; l.az = V[k ? I.Rz : I.Lz]; l.atoe = V[k ? I.Rt : I.Lt]; l.ameta = 0.64 + V[I.mt]; l.ey = V[k ? I.gRy : I.gLy]; l.ez = V[k ? I.gRz : I.gLz]; if (!act && p.grounded === false) { l.ay = 0.18 + k * 0.08; l.az = 0.1 - k * 0.2; l.atoe = 0.6; }
      if (!rig.cut.has(`leg${S}`)) b[`sick${S}`].rotation.x = V[I.sick] - 0.15 * run - Math.max(0, noise3(time * 2.1, k * 5) - 0.3) * idle * 0.9 - (l.planted ? 0 : 0.25);
    }
    rig.flinch.apply(dt); const down = Math.max(dead, act === 'getup' ? 1 - smoothstep(0.4, 0.7, at) : 0); if (down > 0) { const sag = st.dead ? smoothstep(0.42, 0.62, at) * 0.9 : 0; chainFloor(P0, NK, NECK, FN, down, sag); chainFloor(P1, tails, TAIL, FT, down, sag); chainFloor(P0, AR[0], ARM[0], FA, down, sag * 0.7); chainFloor(P0, AR[1], ARM[1], FA, down, sag * 0.7); } else if (act && fine) { chainFloor(P0, AR[0], ARM[0], FA, 1); chainFloor(P0, AR[1], ARM[1], FA, 1); }
    legs.solve(); rig.seal();
    // Glow: parry colour floods claws and teeth during the telegraph, the furnace breathes behind the ribs.
    tele = damp(tele, clamp(p.telegraph || 0) * live, 16, dt); u.uTele.value.copy(PARRY).multiplyScalar(tele * 2.6 * (0.85 + 0.15 * Math.sin(time * 31)));
    const em = (0.7 + 0.2 * br + V[I.jaw] * 0.7 + V[I.split] * 0.4 + run * 0.2) * (1 - dead * clamp((at - 0.35) * 2.2) * 0.97); u.uCore.value.copy(core0).multiplyScalar(em * (0.93 + 0.07 * Math.sin(time * 17))); u.uEmber.value.setRGB(1.3 * em, 0.26 * em, 0.04 * em);
    const bl = noise3(time * 0.9, 77) > 0.72 && !act ? 0.1 : 1; rig.eyes.color.copy(eye0).multiplyScalar(bl * (1 + V[I.shake] * 0.6 + tele * 0.5) * (1 - 0.97 * dead * smoothstep(0.35, 0.75, at)));
  };
  rig.update(1 / 60, { time: 0, t: 0 }); return rig;
}
