// Courtyard, pit, ascent and summit: all the stonework, idols, cages, gates and the ziggurat.
import * as THREE from 'three';
import { rng, TAU, clamp, smoothstep, fbm3, noise3, lerp } from '../core/util.js';
import { L, GATES, COURT_PILLARS, COURT_WALLS, COURT_BRAZIERS, PIT_COVER, SUMMIT_PILLARS, polar, floorY } from './layout.js';
import { M4 } from './kit.js';
import { merge, place, tint } from '../sculpt/parts.js';
import { horn } from '../sculpt/parts.js';
import * as F from './forms.js';
import { blockWall, panel, carvedBlock, flags, ringFlags, sheet, brazier, RELIEF, DARK, TONES, OBS } from './masonry.js';

const D2R = Math.PI / 180;
/** Fang-shaped merlons along a wall top. */
function fangs(kit, chunk, a, b, y, step, h, inward, geo, color = 0x5a4a44, seed = 1) { const r = rng(seed), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / step); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (r() < 0.12) continue; kit.add('stone', chunk, geo, M4([a[0] + (b[0] - a[0]) * t, y - 0.1, a[1] + (b[1] - a[1]) * t], [0, inward, 0], h * r.range(0.8, 1.15)), color); } }
/** Flat carved disc, y up. */
function disc(kit, chunk, mat, x, y, z, R, uv, color, rot = 0) { const S = kit.soup(mat, chunk); S.color(color); const n = 40, um = (uv[0] + uv[2]) / 2, vm = (uv[1] + uv[3]) / 2, ur = (uv[2] - uv[0]) / 2 * 0.985, vr = (uv[3] - uv[1]) / 2 * 0.985; for (let i = 0; i < n; i++) { const p = (a, k) => [[x + Math.sin(a) * R * k, y, z + Math.cos(a) * R * k], [um + Math.sin(a - rot) * ur * k, vm - Math.cos(a - rot) * vr * k]], u = (i / n) * TAU, v = ((i + 1) / n) * TAU, A = p(u, 1), B = p(v, 1); S.tri(A[0], B[0], [x, y, z], [A[1], B[1], [um, vm]]); S.quad([A[0][0], y - 0.12, A[0][2]], [B[0][0], y - 0.12, B[0][2]], B[0], A[0], [0.15, 0.02, 0.1501, 0.0201]); } }

export function buildCourtyard(kit) {
  const ch = 'court', C = L.court, r = rng(91), fang = F.clawTower(3, { sides: 6, w: 0.24, bend: 0.3 });
  sheet(kit, ch, 'ground', -25, 25, C.z0, C.z1, 1.6, () => -0.1, (x, z, y, c) => c.set(0x2a2218), (x, z) => { const h = smoothstep(-126, -144, z) * clamp(0.3 + noise3(x * 0.11, 2, z * 0.11)); return h > 0.05 ? h : -0.85; });
  const onTerrace = (x, z) => Math.abs(x) > C.terraceX - 0.4 && z < C.ramp0 + 0.4 && z > C.ramp1 - 0.4;
  flags(kit, 'courtfloor', -24.9, 24.9, C.z0, C.z1, { seed: 8, size: 2.3, jit: 0.04, inside: (x, z) => !onTerrace(x, z) && Math.hypot(x, z - C.altarZ) > 8.6 && noise3(x * 0.42, 5, z * 0.42) > -0.72 });
  ringFlags(kit, 'courtfloor', C.altarZ, 5.3, 8.6, { seed: 3, size: 1.6, tones: DARK, bright: 0.9 });
  // Terraces with their ramps.
  for (const sd of [-1, 1]) {
    const x0 = sd > 0 ? C.terraceX : -C.x, x1 = sd > 0 ? C.x : -C.terraceX, y = (x, z) => floorY(sd * 20, z); flags(kit, 'courtfloor', x0, x1, C.ramp0, C.ramp1, { seed: 20 + sd, size: 1.9, y, jit: 0.03 }); sheet(kit, ch, 'ground', x0, x1, C.ramp0, C.ramp1, 2, (x, z) => y(x, z) - 0.12, (x, z, h, c) => c.set(0x2a2218), () => -0.8);
    const X = sd * C.terraceX, A = sd > 0 ? [X, C.flat1] : [X, C.flat0], B = sd > 0 ? [X, C.flat0] : [X, C.flat1]; blockWall(kit, ch, A, B, 0, 0.5, { seed: 5, row: 0.5, out: 0.12, ao: 1 }); panel(kit, ch, A, B, 0.52, 1.9, RELIEF.saga, { rep: 3, out: 0.1, mat: 'reliefGlow' }); blockWall(kit, ch, A, B, 1.9, 2.42, { seed: 6, row: 0.52, out: 0.2, len: 1.7, ao: 0.1 });
    const S = kit.soup('stone', ch); for (const [za, zb] of [[C.ramp0, C.flat0], [C.ramp1, C.flat1]]) { S.color(0x58493f); const n = 5; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, z0 = lerp(za, zb, t0), z1 = lerp(za, zb, t1); S.block(0.7, Math.max(0.12, C.terraceY * t1 + 0.02), Math.abs(z1 - z0) - 0.04, 0.06, M4([X + sd * 0.33, 0, (z0 + z1) / 2])); } }
    for (const z of [C.flat0 - 0.6, C.flat1 + 0.6]) { carvedBlock(kit, ch, X + sd * 0.62, 2.3, z, 1.15, 1.1, 1.15, { [sd > 0 ? 'W' : 'E']: RELIEF.eye }, { inset: 0.08 }); brazier(kit, ch, X + sd * 0.62, 3.35, z, 0.85, { r: 12 }); }
  }
  // Walls. South and north carry the gates; east and west carry carved bays.
  const H = 8.2;
  for (const sd of [-1, 1]) {
    const a = [sd * 6.2, C.z0 + 0.0], b = [sd * 25, C.z0]; blockWall(kit, ch, sd > 0 ? b : a.map((v, i) => (i ? v : -6.2)), sd > 0 ? a : b, 0, H + 1.5, { seed: 40 + sd, row: 1.4 });
    const nA = sd > 0 ? [6, C.z1] : [-25, C.z1], nB = sd > 0 ? [25, C.z1] : [-6, C.z1]; blockWall(kit, ch, nA, nB, 0, 2.2, { seed: 44 + sd, out: 0.22 }); panel(kit, ch, [nA[0] + (sd > 0 ? 3.4 : 0), C.z1], [nB[0] - (sd > 0 ? 0 : 3.4), C.z1], 2.2, 4.4, RELIEF.saga, { rep: 0.9, out: 0.14, mat: 'reliefGlow' }); blockWall(kit, ch, nA, nB, 4.4, H, { seed: 46 + sd, row: 1.25 }); fangs(kit, ch, nA, nB, H, 2.1, 2.5, 0, fang, 0x6a564c, 7 + sd);
    const x = sd * C.x, wA = sd > 0 ? [x, C.z1] : [x, C.z0], wB = sd > 0 ? [x, C.z0] : [x, C.z1]; blockWall(kit, ch, wA, wB, 0, H + 0.8, { seed: 50 + sd }); fangs(kit, ch, wA, wB, H + 0.8, 2.3, 2.6, -sd * Math.PI / 2, fang, 0x5a4a44, 9 + sd);
    const kinds = [RELIEF.jaws, RELIEF.ammonite, RELIEF.worship, RELIEF.meteor, RELIEF.claws]; for (let i = 0; i < 5; i++) { const z = C.z0 - 7 - i * 9; const p = (dz) => [x - sd * 0.02, z + dz]; panel(kit, ch, sd > 0 ? p(-2.3) : p(2.3), sd > 0 ? p(2.3) : p(-2.3), 3.2, 7.8, kinds[(i + (sd > 0 ? 2 : 0)) % 5], { out: 0.35, color: 0x7a675c }); }
    for (let i = 0; i < 6; i++) { const z = C.z0 - 2.4 - i * 9.05; if (i === 5) continue; carvedBlock(kit, ch, x + sd * 0.3, 0, z, 1.7, H + 1.6, 1.9, { [sd > 0 ? 'W' : 'E']: RELIEF.ribs }, { bev: 0.18, inset: 0.2, color: 0x574740 }); }
    // North gate pylons and the enthroned idols behind them.
    carvedBlock(kit, ch, sd * 8.3, -0.4, C.z1 - 0.6, 4.2, 12.6, 3.4, { S: sd > 0 ? RELIEF.jaws : RELIEF.ammonite, [sd > 0 ? 'W' : 'E']: RELIEF.script }, { bev: 0.26, inset: 0.4, color: 0x6a5850 }); S2(kit, ch, sd * 8.3, 12.1, C.z1 - 0.6, 4.9, 0.7, 4.1); kit.add('bone', ch, F.clawTower(6 + sd, { w: 0.15 }), M4([sd * 8.6, 12.6, C.z1 - 0.6], [0, -sd * Math.PI / 2, 0], 7), 0xa98c68); brazier(kit, ch, sd * COURT_BRAZIERS[0][0], 0, COURT_BRAZIERS[0][1], 1.25, { r: 13, i: 1.2 });
    // South gate jambs under the great skull (seen from the causeway).
    carvedBlock(kit, 'southgate', sd * 8.2, L.canal.floor, C.z0 + 1.0, 4.4, 9.4, 2.6, { S: sd > 0 ? RELIEF.claws : RELIEF.meteor, [sd > 0 ? 'W' : 'E']: RELIEF.script }, { bev: 0.24, inset: 0.4, color: 0x64544c, rmat: 'reliefGlow' });
    const sA = sd > 0 ? [10, L.canal.z1] : [-25, L.canal.z1], sB = sd > 0 ? [25, L.canal.z1] : [-10, L.canal.z1]; blockWall(kit, 'southgate', sA, sB, L.canal.floor, 9.7, { seed: 61 + sd, row: 1.5, len: 2.9, out: 0.24 }); panel(kit, 'southgate', sA, sB, 5.4, 7.6, RELIEF.teeth, { rep: 0.9, out: 0.3 }); fangs(kit, 'southgate', sA, sB, 9.7, 2.0, 2.6, 0, fang, 0x5a4a44, 4 + sd);
    brazier(kit, 'southgate', sd * 6.9, 6.95, C.z0 + 2.3, 1.1, { r: 12, i: 1.2 });
  }
  // Lintel and the great skull over the entrance.
  kit.soup('stone', 'southgate').color(0x4e403b).block(21, 1.8, 3.2, 0.25, M4([0, 7.0, C.z0 + 0.9])); panel(kit, 'southgate', [-10.4, C.z0 + 2.5], [10.4, C.z0 + 2.5], 7.2, 8.5, RELIEF.teeth, { rep: 1, out: 0.06 }); panel(kit, 'southgate', [10.4, C.z0 - 0.7], [-10.4, C.z0 - 0.7], 7.2, 8.5, RELIEF.saga, { rep: 1, out: 0.06 });
  kit.add('bone', 'skull', F.greatSkull(), M4([0, 7.9, C.z0 + 2.0], [0.1, 0, 0], 1.02)); for (const sd of [-1, 1]) kit.fire(sd * 2.55, 11.9, C.z0 + 3.0, 1.3, { r: 7, i: 1.6, light: 0.6 });
  const id = F.idol(); for (const [x, z, y, rot] of [[-18.4, C.z1 - 4.6, 3.0, 0.14], [18.4, C.z1 - 4.6, 3.0, -0.14], [-31.5, -119, 1.8, Math.PI / 2], [31.5, -119, 1.8, -Math.PI / 2]]) { const m = M4([x, y, z], [0, rot, 0], Math.abs(x) < 20 ? 1.22 : 1.05); kit.fire(...new THREE.Vector3(0, 7.6, 4.1).applyMatrix4(m).toArray(), 2.3, { r: 16, i: 2.1, light: 1.2 }); kit.add('carved', Math.abs(x) > 20 ? `idol${x > 0 ? 'E' : 'W'}` : 'idolN', id, m); kit.soup('stone', 'court').color(0x3a2e2c).block(11, y + 3, 11, 0.3, M4([x, -3, z], [0, rot, 0])); }
  // Pillars: drums with a carved band, some snapped.
  const S = kit.soup('stone', ch), R = kit.soup('relief', ch); COURT_PILLARS.forEach((p, i) => { S.color(0x54453f).block(2.5, 0.42, 2.5, 0.1, M4([p.x, 0, p.z])); const broken = p.h < 8, hs = [0.42]; while (hs[hs.length - 1] < p.h - 0.4) hs.push(Math.min(p.h, hs[hs.length - 1] + r.range(1.3, 1.9))); for (let k = 0; k < hs.length - 1; k++) { const last = k === hs.length - 2, b = 1.0 - k * 0.012, ox = r.range(-0.04, 0.04); if (k === 1) { R.color(0x76645a); R.drum(p.x + ox, p.z, hs[k], hs[k + 1], b + 0.05, b + 0.05, 16, { uv: RELIEF.saga, uvRep: 0.55, phase: i }); } else { S.color(r.pick(TONES), r.range(0.85, 1.1)); S.drum(p.x + ox, p.z, hs[k], hs[k + 1] - 0.05, b, b, 16, { wob: last && broken ? 0.9 : 0, seed: i + 2, ao: k ? 0.8 : 0.55, phase: i }); S.color(0x1a1213).drum(p.x, p.z, hs[k + 1] - 0.05, hs[k + 1], b - 0.08, b - 0.08, 12, { cap: false }); } }
    if (!broken) { S.color(0x6a5850).block(2.9, 0.6, 2.9, 0.16, M4([p.x, p.h, p.z], [0, 0.1 * i, 0])); for (let k = 0; k < 4; k++) kit.add('bone', ch, fang, M4([p.x + Math.sin(k * TAU / 4 + 0.78) * 1.5, p.h + 0.4, p.z + Math.cos(k * TAU / 4 + 0.78) * 1.5], [0, k * TAU / 4 + 0.78, 0], 1.9), 0x9a8060); } });
  for (const w of COURT_WALLS) { const n = 3; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5; S.color(r.pick(TONES)); S.block(w.w / n - 0.05, w.h * r.range(0.86, 1.02), w.t, 0.09, M4([w.x + Math.cos(w.rot) * t * w.w, -0.02, w.z - Math.sin(w.rot) * t * w.w], [0, w.rot, 0])); } }
  // Altar.
  { const z = C.altarZ, ph = Math.PI / 8; for (let i = 0; i < 3; i++) { const R0 = 5.35 - i * 0.78, y = i * 0.35; kit.soup('stone', ch).color([0x4a3c38, 0x5a4a43, 0x6a5850][i]).drum(0, z, y, y + 0.35, R0, R0 - 0.07, 8, { phase: ph }); } disc(kit, ch, 'reliefGlow', 0, 1.075, z, 3.0, RELIEF.disc, 0x5a4a44); carvedBlock(kit, ch, 0, 1.05, z, 3.0, 1.25, 1.7, { S: RELIEF.saga.map((v, i) => (i === 2 ? 0.25 : v)), N: RELIEF.teeth.map((v, i) => (i === 2 ? 0.25 : v)), E: RELIEF.eye, W: RELIEF.eye }, { bev: 0.12, inset: 0.12, color: 0x3a2624, rmat: 'reliefGlow' });
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.add('bone', ch, F.clawTower(a + b * 3, { w: 0.09, bend: 0.3, sides: 8 }), M4([a * 1.36, 1.9, z + b * 0.72], [0, Math.atan2(-a, -b * 0.6), 0], 4.2), 0xc0a27a); kit.fire(0, 2.25, z, 1.7, { r: 15, i: 0.85, light: 1.4 }); }
  // Fallen drums and rubble tucked against the terraces.
  for (let i = 0; i < 26; i++) { const sd = r.sign(), z = r.range(C.flat0, C.flat1), s = r.range(0.2, 0.55); kit.add('rock', ch, F.rock(i + 400, [s, s * 0.7, s], 0.3), M4([sd * (C.terraceX - r.range(0.2, 0.8)), 0.06, z], [0, r() * 6, 0]), 0x4a3c38); }
}
const S2 = (kit, ch, x, y, z, w, h, d) => kit.soup('stone', ch).color(0x78665c).block(w, h, d, 0.16, M4([x, y, z]));

export function buildPit(kit) {
  const ch = 'pit', P = L.pit, z = P.z, r = rng(123), H = 9.5;
  // Passage between the gates.
  const py = (x, zz) => floorY(clamp(x, -5.9, 5.9), zz); flags(kit, ch, -5.95, 5.95, L.pass.z0 + 0.1, L.pass.z1 - 0.6, { seed: 3, size: 1.9, y: (x, zz) => (zz > L.pass.z1 ? py(0, zz) : P.y) });
  for (const sd of [-1, 1]) { const A = [sd * 6, L.pass.z0], B = [sd * 6, L.pass.z1]; blockWall(kit, ch, sd > 0 ? B : A, sd > 0 ? A : B, -3.4, 6.5, { seed: 70 + sd }); panel(kit, ch, sd > 0 ? [6, B[1] + 0.6] : [-6, A[1] - 0.6], sd > 0 ? [6, A[1] - 0.6] : [-6, B[1] + 0.6], 1.2, 2.6, RELIEF.teeth, { rep: 0.5, out: 0.2 }); }
  sheet(kit, ch, 'ground', -28, 28, z + 28, z - 28, 1.4, (x, zz) => floorYPit(x, zz) - 0.1, (x, zz, y, c) => c.set(y < -3.12 ? 0x1c1112 : 0x140d0c), (x, zz) => clamp(0.25 + noise3(x * 0.13, 6, zz * 0.13) * 1.2) * 0.9, (x, zz) => Math.hypot(x, zz - z) > 29);
  ringFlags(kit, ch, z, P.out + 0.05, 27.3, { seed: 5, size: 2.25, y: () => P.y, jit: 0.04, tones: [...DARK, 0x4c4642, 0x3e3836], bright: 1, inside: (x, zz) => noise3(x * 0.4, 8, zz * 0.4) > -0.7 });
  ringFlags(kit, ch, z, 6.4, P.plateauR, { seed: 6, size: 1.6, y: () => P.plateauY, tones: DARK, bright: 1.0 }); disc(kit, ch, 'reliefGlow', 0, P.plateauY + 0.03, z, 6.4, RELIEF.disc, 0x5e4c44);
  // Bridges: long slabs on the ramped decks, thick sides.
  for (let k = 0; k < 4; k++) { const S = kit.soup('stone', ch), a = k * Math.PI / 2, co = Math.cos(a), si = Math.sin(a), n = 7; for (let i = 0; i < n; i++) { const d = lerp(P.out + 0.15, P.plateauR - 0.3, (i + 0.5) / n), y = P.y + (P.plateauY - P.y) * clamp((P.out - d) / (P.out - P.plateauR)); for (const q of [-1, 0, 1]) { S.color(r.pick(TONES), r.range(0.85, 1.12)); S.block(P.bridge * 2 / 3 - 0.05, 0.62, (P.out - P.plateauR + 0.5) / n - 0.05, 0.07, M4([si * d + co * q * P.bridge * 0.665, y - 0.61 + r.range(-0.03, 0.02), z + co * d - si * q * P.bridge * 0.665], [0.114, a, 0])); } }
    for (const q of [-1, 1]) for (const d of [P.out - 0.6, P.plateauR + 0.4]) { const x = si * d + co * q * (P.bridge + 0.45), zz = z + co * d - si * q * (P.bridge + 0.45); S.color(0x54443e).block(1.0, 2.0, 1.0, 0.12, M4([x, -4.1, zz], [0, a, 0])); } }
  // Banks.
  { const S = kit.soup('rock', ch), n = 96; for (const [r0, y0, r1, y1] of [[P.plateauR, P.plateauY, P.l0, P.lavaFloor], [P.l1, P.lavaFloor, P.out, P.y]]) for (let i = 0; i < n; i++) { const u = (i / n) * TAU, v = ((i + 1) / n) * TAU, j = (a) => Math.sin(a * 13) * 0.07 + Math.sin(a * 29) * 0.05, pt = (a, R, y) => [Math.sin(a) * (R + j(a)), y + 0.02, z + Math.cos(a) * (R + j(a))]; S.color(0x2a1d1c, 0.8 + 0.5 * noise3(i * 0.7, r0, 0)); S.quad(pt(u, r1, y1), pt(v, r1, y1), pt(v, r0, y0), pt(u, r0, y0)); } }
  kit.lavaRing(0, z, 12.8, 17.4, P.lava, 0.55);
  // Skull wall: sixteen bays between ribbed piers, shelves packed with skulls, frieze and overhanging tusks above.
  const bays = 20, skulls = [], tusk = F.colored(horn([[0, -1, 0], [0, 5, -0.9], [0, 11, 1.6], [0, 13.2, 7.2]], [0.95, 0.85, 0.55, 0.05], { sides: 9, segs: 22, ridges: 0.05 }), (x, y, zz, c) => c.set(0xb2946e).multiplyScalar(0.5 + 0.5 * smoothstep(-1, 9, y) + 0.2 * noise3(x * 2, y, zz * 2)));
  for (let i = 0; i < bays; i++) { const d0 = (i / bays) * 360, d1 = ((i + 1) / bays) * 360, gap = (d) => { const [x, zz] = polar(0, P.r, d); return (zz > 0 && Math.abs(x) < 6.4) || (zz < 0 && Math.abs(x) < 8.4); }; let a = d0, b = d1; const clipD = (d, o) => { let q = d; for (let k = 0; k < 400 && gap(q); k++) q += o * 0.1; return q; }; if (gap(a) && gap(b)) continue; if (gap(a)) a = clipD(a, 1); if (gap(b)) b = clipD(b, -1); if (b - a < 2) continue;
    const A = polar(z, P.r + 0.12, a), B = polar(z, P.r + 0.12, b), mid = (a + b) / 2, face = Math.PI + mid * D2R, left = B, right = A; // seen from the centre, larger angle is on the left when looking outward
    blockWall(kit, ch, left, right, P.y, P.y + 1.3, { seed: i + 100, row: 1.3, len: 2, out: 0.2, ao: 1 }); blockWall(kit, ch, left, right, P.y + 5.4, P.y + H, { seed: i + 130, row: 1.35 }); panel(kit, ch, left, right, P.y + 5.6, P.y + 7.3, i % 2 ? RELIEF.saga : RELIEF.teeth, { rep: 0.55, out: 0.24, mat: 'reliefGlow' });
    const S = kit.soup('stone', ch), w = Math.hypot(B[0] - A[0], B[1] - A[1]), out = (R, deg, y) => { const q = polar(z, R, deg); return [q[0], y, q[1]]; }; S.color(0x0e0808); S.quad(out(P.r + 1.0, b, P.y + 1.3), out(P.r + 1.0, a, P.y + 1.3), out(P.r + 1.0, a, P.y + 5.4), out(P.r + 1.0, b, P.y + 5.4)); S.color(0x4c3c36);
    const [mx, mz] = polar(z, P.r + 0.62, mid); for (let s = 0; s < 3; s++) S.block(w + 0.2, 0.22, 1.2, 0.05, M4([mx, P.y + 1.2 + s * 2.02, mz], [0, face, 0]));
    for (let s = 0; s < 2; s++) { const n = Math.floor(w / 1.36); for (let k = 0; k < n; k++) { if (r() < 0.1) continue; const [x, zz] = polar(z, P.r + 0.5 + r.range(-0.08, 0.12), lerp(a, b, (k + 0.5) / n)); skulls.push({ m: M4([x, P.y + 2.12 + s * 2.02, zz], [r.range(-0.1, 0.2), face + r.range(-0.35, 0.35), r.range(-0.14, 0.14)], [r.range(1.12, 1.35), r.range(1.45, 1.7), 1.3]), k: r.range(0.55, 1.05) }); } }
    for (const d of [a, b]) if (d === a || gap(d + 1)) { const [x, zz] = polar(z, P.r + 0.55, d); carvedBlock(kit, ch, x, P.y, zz, 1.5, H + 0.9, 1.7, { S: RELIEF.ribs }, { rot: Math.PI + d * D2R, bev: 0.16, inset: 0.18, color: 0x55453e }); }
    if (i % 2 === 0 || gap(d1 + 9) || gap(d0 - 9)) { const [x, zz] = polar(z, P.r + 1.1, mid); kit.add('bone', 'pittusks', tusk, M4([x, P.y + H - 0.6, zz], [0, face, r.range(-0.08, 0.08)], r.range(0.9, 1.12)), 0xffffff); } }
  kit.instances('bone', 'pitskulls', F.smallSkull(), skulls, { cast: false, far: 95 });
  // Gate pylons north and south, braziers around the lane, cover blocks.
  for (const [zz, hw, sg] of [[L.pass.z1 - 0.2, 6, 1], [L.stair.z0 + 0.1, 8, -1]]) for (const sd of [-1, 1]) { carvedBlock(kit, ch, sd * (hw + 1.6), P.y - 0.2, zz, 3.1, 11.6, 2.8, { S: sd > 0 ? RELIEF.eye : RELIEF.eye, N: RELIEF.jaws, [sd > 0 ? 'W' : 'E']: RELIEF.script }, { bev: 0.2, inset: 0.3, color: 0x64534a }); S2(kit, ch, sd * (hw + 1.6), P.y + 11.2, zz, 3.7, 0.55, 3.4); kit.add('bone', ch, F.clawTower(sd * 2 + hw, { w: 0.14 }), M4([sd * (hw + 1.8), P.y + 11.5, zz], [0, -sd * Math.PI / 2, 0], 7.5), 0xb0926c); }
  for (const d of [22, 68, 112, 158, 202, 248, 292, 338]) { const [x, zz] = polar(z, 26.75, d); S2(kit, ch, x, P.y + 2.3, zz, 1.0, 0.5, 1.0); brazier(kit, ch, x, P.y + 2.6, zz, 1.1, { r: 13, i: 1.2 }); }
  for (const q of PIT_COVER) { const [x, zz] = polar(z, q.r, q.a), inner = q.r < 12; carvedBlock(kit, ch, x, (inner ? P.plateauY : P.y) - 0.02, zz, q.w, q.h, q.t, inner ? { S: RELIEF.eye, N: RELIEF.eye } : { N: RELIEF.teeth.map((v, i) => (i === 2 ? 0.34 : v)) }, { rot: q.a * D2R, bev: 0.1, inset: 0.1, color: 0x5a4a43 }); }
}
function floorYPit(x, zz) { const P = L.pit, r = Math.hypot(x, zz - P.z); if (r <= P.plateauR) return P.plateauY; if (r < P.l0) return lerp(P.plateauY, P.lavaFloor, (r - P.plateauR) / (P.l0 - P.plateauR)); if (r > P.l1) return lerp(P.lavaFloor, P.y, clamp((r - P.l1) / (P.out - P.l1))); return P.lavaFloor; }

export function buildAscent(kit) {
  const ch = 'ascent', T = L.stair, r = rng(77), S = kit.soup('stone', ch), w = T.halfW;
  flags(kit, ch, -w, w, T.z0 + 0.6, T.foot, { seed: 9, size: 1.9, y: () => T.y0 }); flags(kit, ch, -w, w, T.l1, T.l2, { seed: 10, size: 1.9, y: () => T.yMid });
  for (const [za, zb, ya, yb] of [[T.foot, T.l1, T.y0, T.yMid], [T.l2, T.top, T.yMid, T.yTop]]) { const n = 24, dz = (zb - za) / n, dy = (yb - ya) / n; for (let i = 0; i < n; i++) { const z0 = za + i * dz, y = ya + (i + 0.62) * dy; let x = -w; while (x < w - 0.01) { let l = r.range(2, 4); if (w - x - l < 1) l = w - x; const chip = r() < 0.1 ? 0.08 : 0; S.color(r.pick(TONES), r.range(0.8, 1.12)); const y1 = y - chip, b = 0.05, a0 = x + 0.015, a1 = x + l - 0.015; S.quad([a0, y - dy - 0.05, z0], [a1, y - dy - 0.05, z0], [a1, y1 - b, z0], [a0, y1 - b, z0], null, [0.42, 0.42, 0.85, 0.85]); S.quad([a0, y1 - b, z0], [a1, y1 - b, z0], [a1, y1, z0 - b], [a0, y1, z0 - b], null, [1.35, 1.35, 1.35, 1.35]); S.quad([a0, y1, z0 - b], [a1, y1, z0 - b], [a1, y1, z0 + dz], [a0, y1, z0 + dz], null, [1.1, 1.1, 0.8, 0.8]); x += l; } } }
  // Balustrades: stepped plinths with braziers, lava chutes outside them.
  const fy = (z) => floorY(0, z);
  for (const sd of [-1, 1]) { const N = 9, z0 = T.foot + 1.5, z1 = T.top - 1.4; for (let i = 0; i < N; i++) { const za = lerp(z0, z1, i / N), zb = lerp(z0, z1, (i + 1) / N), yb = Math.max(fy(za), fy(zb)) + 1.15, zc = (za + zb) / 2, d = Math.abs(zb - za); carvedBlock(kit, ch, sd * (w + 1.15), -4, zc, 2.2, yb + 4, d, i % 2 ? {} : { [sd > 0 ? 'W' : 'E']: RELIEF.teeth.map((v, k) => (k === 2 ? 0.2 : k === 1 ? v : v)) }, { bev: 0.14, inset: 0.1, color: r.pick(TONES) }); if (i % 2 === 0) brazier(kit, ch, sd * (w + 1.15), yb, zc, 1.15, { r: 13, i: 1.15 }); else kit.add('bone', ch, F.clawTower(i * sd, { w: 0.14, sides: 7 }), M4([sd * (w + 1.5), yb - 0.1, zc], [0, -sd * Math.PI / 2, 0], 3.2), 0xa88c68); } }
  // Ziggurat body: five tiers each side with friezes, stepping back from the pit wall to the summit platform.
  const tiers = [[-208.6, -3.6, 1.6, 58], [-215.5, 1.6, 5.2, 52], [-222.5, 5.2, 8.6, 47], [-229.5, 8.6, 11.2, 42.5], [-236.5, 11.2, 13.2, 38.5]];
  tiers.forEach(([z, y0, y1, hw], i) => { const zn = i < 4 ? tiers[i + 1][0] : -250; for (const sd of [-1, 1]) { const xi = 13.4, a = sd > 0 ? [xi, z] : [-hw, z], b = sd > 0 ? [hw, z] : [-xi, z]; blockWall(kit, 'ziggurat', a, b, y0, y1 - 1.3, { seed: i * 7 + sd, row: 1.4, len: 3, out: 0.3, ao: 2 }); panel(kit, 'ziggurat', a, b, y1 - 1.3, y1, i % 2 ? RELIEF.teeth : RELIEF.saga, { rep: Math.round((hw - xi) / 11), out: 0.3 });
      const Z = kit.soup('stone', 'ziggurat').color(0x3e322f), x0 = sd > 0 ? xi : -hw, x1 = sd > 0 ? hw : -xi; Z.quad([x0, y1, z + 0.3], [x1, y1, z + 0.3], [x1, y1, zn], [x0, y1, zn]); const sx = sd * hw, end = i === 4 ? -310 : -318 - (4 - i) * 6; blockWall(kit, 'ziggurat', sd > 0 ? [sx, end] : [sx, z], sd > 0 ? [sx, z] : [sx, end], y0, y1, { seed: i + 77, row: 1.8, len: 6 }); const hw1 = i < 4 ? tiers[i + 1][3] : hw - 5; Z.color(0x3a2e2c); if (sd > 0) Z.quad([hw1, y1, zn], [hw + 0.2, y1, zn], [hw + 0.2, y1, end], [hw1, y1, end]); else Z.quad([-hw - 0.2, y1, zn], [-hw1, y1, zn], [-hw1, y1, end], [-hw - 0.2, y1, end]);
      if (i < 4) for (const k of [0.25, 0.75]) { const x = sd * lerp(xi, hw, k); brazier(kit, 'ziggurat', x, y1, (z + zn) / 2 + 1.5, 1.5, { r: 10, i: 1 }); } } });
  for (const sd of [-1, 1]) for (let i = 0; i < 12; i++) { const z0 = lerp(-207.5, -241, i / 12), z1 = lerp(-207.5, -241, (i + 1) / 12); kit.soup('stone', 'ziggurat').color(0x2c2120).block(0.9, floorYs(z1) + 5.4, Math.abs(z1 - z0), 0.08, M4([sd * 13.2, -4, (z0 + z1) / 2])); }
  // Colossal horn pylons at the top: an open crown around the eclipse.
  const big = F.colored(horn([[0, -2, 0], [2.6, 7, -0.4], [3.0, 16, -0.6], [-0.6, 24, 0], [-5.4, 28.4, 0.6]], [2.3, 2.1, 1.6, 0.9, 0.05], { sides: 12, segs: 34, ridges: 0.045 }), (x, y, z, c) => c.set(0x9c8060).multiplyScalar(0.45 + 0.55 * smoothstep(-2, 14, y) + 0.25 * noise3(x, y * 0.6, z)));
  for (const sd of [-1, 1]) { kit.add('bone', 'crown', big, new THREE.Matrix4().multiplyMatrices(M4([sd * 12.6, 13, -241.5]), new THREE.Matrix4().makeScale(sd, 1, 1))); carvedBlock(kit, 'crown', sd * 12.6, 10, -241.6, 6, 6.4, 5.4, { S: sd > 0 ? RELIEF.jaws : RELIEF.ammonite, [sd > 0 ? 'W' : 'E']: RELIEF.eye, N: RELIEF.worship }, { bev: 0.3, inset: 0.5, color: 0x5c4b44, rmat: 'reliefGlow' }); }
  for (const sd of [-1, 1]) kit.lava.push({ x0: sd > 0 ? 10.6 : -12.6, x1: sd > 0 ? 12.6 : -10.6, z0: -241, z1: -208, y: 4, i: 0.16 });
}
const floorYs = (z) => floorY(0, clamp(z, -242, -206));

export function buildSummit(kit) {
  const ch = 'summit', M = L.summit, z = M.z, r = rng(55);
  sheet(kit, ch, 'ground', -33, 33, z + 33, z - 33, 1.6, () => M.y - 0.1, (x, zz, y, c) => c.set(0x100a0b), (x, zz) => { const q = Math.hypot(x, zz - z); return clamp(0.35 + noise3(x * 0.1, 3, zz * 0.1) * 1.1 + smoothstep(22, 33, q) * 0.3); }, (x, zz) => Math.hypot(x, zz - z) > 34.5);
  flags(kit, ch, -7.9, 7.9, L.stair.top, M.entryZ - 0.6, { seed: 4, size: 1.9, y: () => M.y });
  const keep = (x, zz) => zz < M.entryZ - 0.4 && noise3(x * 0.33, 1, zz * 0.33) > -0.84; ringFlags(kit, ch, z, 24.5, 32.3, { seed: 2, size: 2.6, y: () => M.y, tones: OBS, bright: 0.95, inside: keep, jit: 0.05 }); ringFlags(kit, ch, z, 12.2, 24.5, { seed: 3, size: 3.0, y: () => M.y, tones: OBS, mat: 'obsidian', bright: 0.8, inside: keep, jit: 0.05 });
  disc(kit, ch, 'reliefGlow', 0, M.y + 0.02, z, 12.2, RELIEF.disc, 0x4a3c38);
  // Parapet, claw crown (open to the north where the eclipse hangs), braziers.
  const N = 40, S = kit.soup('stone', ch); for (let i = 0; i < N; i++) { const d = (i / N) * 360, [x, zz] = polar(z, 33, d); if (zz > M.entryZ - 0.5 && Math.abs(x) < 11) continue; S.color(r.pick(DARK), 1.3); S.block(TAU * 33 / N - 0.08, r.range(0.8, 1.15), 1.3, 0.12, M4([x, M.y - 0.05, zz], [0, d * D2R, 0])); if (i % 2) panelRing(kit, ch, z, 32.33, d, 4.4, M.y + 0.12, M.y + 0.82); }
  for (let i = 0; i < 14; i++) { const d = 24 + i * 24, off = Math.abs(((d - 180 + 540) % 360) - 180); if (d > 340) continue; const [x, zz] = polar(z, 36, d); const h = off < 30 ? 9 : off < 55 ? 15 : 21 + 3 * Math.sin(i * 2.7); kit.add('obsidian', 'claws', F.clawTower(i + 11, { w: 0.13, bend: 0.4, sides: 11 }), M4([x, M.y - 2.5, zz], [0, Math.PI + d * D2R, 0], h), 0x2c2023); }
  for (const d of [36, 84, 132, 228, 276, 324]) { const [x, zz] = polar(z, 33, d); brazier(kit, ch, x, M.y + 0.9, zz, 1.6, { r: 16, i: 1.3, light: 1.2 }); }
  // Obsidian pillars: faceted, snapped, seamed with heat.
  SUMMIT_PILLARS.forEach((p, i) => { const g = F.colored(horn([[0, -0.4, 0], [0.1, p.h * 0.5, 0], [0, p.h, 0]], (t) => p.r * (1.12 - 0.2 * t), { sides: 7, segs: 7 }).toNonIndexed(), (x, y, zz, c) => c.set(0x2a1d21).multiplyScalar(0.7 + 0.5 * noise3(x * 2, y, zz * 2))); const a = g.attributes.position; for (let k = 0; k < a.count; k++) { const y = a.getY(k), q = clamp(y / p.h); a.setX(k, a.getX(k) + noise3(a.getX(k) * 0.9 + i, y * 0.6, a.getZ(k) * 0.9) * 0.24); if (q > 0.98) a.setY(k, y + noise3(a.getX(k) * 1.4 + i * 3, 1, a.getZ(k) * 1.4) * 1.5); } g.computeVertexNormals(); kit.add('obsidian', ch, g, M4([p.x, M.y, p.z], [0, i, 0])); carvedBand(kit, ch, p, M.y); for (let k = 0; k < 5; k++) { const an = r() * TAU; kit.add('obsidian', ch, F.rock(k + i * 9 + 700, [0.3, 0.2, 0.26], 0.4), M4([p.x + Math.sin(an) * 2.5, M.y + 0.05, p.z + Math.cos(an) * 2.5], [0, an, 0]), 0x241a1d); } });
  kit.lavaRing(0, z, 34.5, 60, M.y - 9, 0.7);
}
function panelRing(kit, ch, cz, R, d, w, y0, y1) { const A = polar(cz, R, d + (w / R) * 57.3 / 2), B = polar(cz, R, d - (w / R) * 57.3 / 2); panel(kit, ch, A, B, y0, y1, RELIEF.teeth, { rep: 0.4, out: 0.02, mat: 'reliefGlow', color: 0x4c3e3a }); }
function carvedBand(kit, ch, p, y) { kit.soup('reliefGlow', ch).color(0x3a2c2c).drum(p.x, p.z, y + 1.3, y + 2.4, p.r * 1.1, p.r * 1.08, 18, { uv: RELIEF.teeth, uvRep: 0.6 }); }

/** Blood banners, all in one mesh. items: [x, top y, z, width, height, facing angle, relief cell name]. */
export function buildBanners(root, mat) {
  const C = L.court, P = L.pit, list = [], cells = ['jaws', 'claws', 'eye', 'ammonite', 'meteor'];
  for (const s of [-1, 1]) {
    list.push([s * 8.3, 11.4, C.z1 + 1.12, 2.9, 8.6, 0, 'jaws'], [s * 15.6, 9.2, L.canal.z1 + 0.3, 4.2, 9.4, 0, s > 0 ? 'claws' : 'eye'], [s * 21.6, 8.6, L.canal.z1 + 0.3, 2.6, 7, 0, 'ammonite'], [s * 14.6, 7.6, C.z1 + 0.25, 2.4, 6, 0, 'claws'], [s * 20.8, 7.6, C.z1 + 0.25, 2.4, 6, 0, 'eye']);
    for (let i = 0; i < 5; i++) list.push([s * 24.0, 9.4, C.z0 - 2.4 - i * 9.05, 1.75, 6.2, -s * Math.PI / 2, cells[(i + (s > 0 ? 2 : 0)) % 5]]);
    list.push([s * 9.6, P.y + 11, L.stair.z0 + 1.6, 2.5, 8, 0, 'eye'], [s * 12.6, 15.8, -238.75, 3.6, 9, 0, 'jaws'], [s * 15.4, 9.5, C.z0 - 0.3, 2.4, 6.4, Math.PI, 'meteor']);
    for (const d of [54, 90, 126]) { const [x, z] = polar(P.z, 26.6, s * d); list.push([x, P.y + 9.8, z, 1.9, 6.4, Math.PI + s * d * D2R, d === 90 ? 'jaws' : 'claws']); }
  }
  const p = [], b = [], n = [], c = [], idx = [], nx = 6, ny = 10; list.forEach(([x, y, z, w, h, a, k], q) => { const o = p.length / 3, ux = Math.cos(a), uz = -Math.sin(a), nxx = Math.sin(a), nz = Math.cos(a), cell = RELIEF[k]; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5; p.push(x + ux * u * w, y - (j / ny) * h, z + uz * u * w); b.push(i / nx, j / ny, (q * 0.37) % 1); n.push(nxx, 0, nz); c.push(cell[0], cell[1], (w * 0.95) / h, 0); if (i < nx && j < ny) { const e = o + j * (nx + 1) + i; idx.push(e, e + nx + 1, e + 1, e + 1, e + nx + 1, e + nx + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.name = 'banners'; m.frustumCulled = false; root.add(m); return m;
}
/** Jaw gates: a row of tusks that rises out of the threshold, in front of a slot of molten light. */
export function buildGates(kit, root, mats) {
  const gates = {}, slot = mats.slot;
  for (const k in GATES) { const [z, y, hw] = GATES[k], H = 5.6, list = [], n = Math.round(hw * 1.15); for (let i = 0; i < n; i++) { const x = lerp(-hw + 0.75, hw - 0.75, i / (n - 1)), edge = Math.abs(i - (n - 1) / 2) / ((n - 1) / 2), h = H * (0.72 + 0.28 * edge) * (i % 2 ? 0.86 : 1); list.push(F.colored(horn([[x, -0.6, 0], [x * 0.99, h * 0.45, 0.32], [x * 0.95, h, -0.42]], [0.82, 0.62, 0.02], { sides: 9, segs: 12, ridges: 0.05 }), (a, b, c, col) => col.set(0xcfb48a).lerp(new THREE.Color(0x2a1512), clamp(0.75 - b / 3)))); }
    list.push(tint(place(new THREE.BoxGeometry(hw * 2, 0.9, 1.1).deleteAttribute('uv'), [0, 0.1, 0]), 0x241a1a)); const mesh = new THREE.Mesh(merge(list), mats.gate); mesh.castShadow = mesh.receiveShadow = true; mesh.name = `gate-${k}`; const base = y, down = -H - 0.9; mesh.position.set(0, base + down, z); root.add(mesh);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.1, 1.35), slot.clone()); glow.position.set(0, y - 0.035, z); root.add(glow);
    const g = { mesh, isOpen: true, k: 0, target: 0, shake: 0, box: new THREE.Box3(new THREE.Vector3(-hw, y - 1, z - 0.6), new THREE.Vector3(hw, y + 7, z + 0.6)), pos: new THREE.Vector3(0, y, z), set(open, instant) { g.isOpen = !!open; g.target = open ? 0 : 1; if (instant) { g.k = g.target; g.apply(0); } }, apply(t) { const e = g.k * g.k * (3 - 2 * g.k), mv = Math.abs(g.target - g.k) > 0.002 ? 1 : 0; mesh.position.y = base + down * (1 - e) + mv * Math.sin(t * 71) * 0.03; mesh.position.x = mv * Math.sin(t * 53) * 0.03; mesh.visible = g.k > 0.01; glow.visible = g.k > 0.01 || mv > 0; glow.material.color.setRGB(2.6, 0.5, 0.06).multiplyScalar(0.25 + 1.2 * mv + 0.3 * g.k); }, update(dt, t) { if (g.k === g.target) return; const s = g.target > g.k ? 2.6 : 0.9; g.k = g.target > g.k ? Math.min(1, g.k + dt * s) : Math.max(0, g.k - dt * s); g.apply(t); if (g.k === g.target) g.apply(t); } };
    g.apply(0); gates[k] = g; }
  return gates;
}
/** Swinging cages hung from the pit's tusks. */
export function buildCages(root, mats) {
  const P = L.pit, geo = merge(F.cage(6.5)), items = []; for (let i = 0; i < 20; i++) { const d = (i + 0.5) * 18; if (Math.abs(((d + 180) % 360) - 180) < 16 || Math.abs(d - 180) < 20) continue; if (i % 2 && i !== 3 && i !== 15) continue; const [x, z] = polar(P.z, 20.4, d); items.push({ x, z, y: 18.2, d, s: 0.9 + 0.25 * Math.sin(i * 3.1) }); }
  const mesh = new THREE.InstancedMesh(geo, mats.iron, items.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(); mesh.castShadow = true; mesh.name = 'cages';
  const update = (t) => { items.forEach((c, i) => { e.set(Math.sin(t * 0.9 + i * 1.7) * 0.07, c.d, Math.cos(t * 0.7 + i * 2.3) * 0.08); q.setFromEuler(e); s.setScalar(c.s); mesh.setMatrixAt(i, m.compose(p.set(c.x, c.y, c.z), q, s)); }); mesh.instanceMatrix.needsUpdate = true; }; update(0); mesh.computeBoundingSphere(); mesh.boundingSphere.radius += 3; root.add(mesh); return { mesh, update };
}
