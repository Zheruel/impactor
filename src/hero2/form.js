// The Impactor's body: bones, bare torso and arms, wrapped legs, hands. Bind pose: arms hang 30 degrees out, feet at y = 0, faces +Z, own left = +X. Metres.
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { fbm3, noise3, ridge3, clamp, smoothstep } from '../core/util.js';

export const J = { S: [0.355, 1.9, -0.035], E: [0.555, 1.53, -0.06], W: [0.71, 1.195, 0.015], HIP: [0.15, 1.13, 0], KNEE: [0.2, 0.63, 0.035], ANK: [0.225, 0.125, -0.035] };
const { S, E, W, HIP, KNEE, ANK } = J;
const mx = (p, x) => [p[0] * x, p[1], p[2]];
export const BONES = [{ name: 'pelvis', pos: [0, 1.14, 0] }, { name: 'spine', parent: 'pelvis', pos: [0, 1.32, -0.01] }, { name: 'chest', parent: 'spine', pos: [0, 1.56, -0.03] }, { name: 'neck', parent: 'chest', pos: [0, 1.98, -0.02] }, { name: 'head', parent: 'neck', pos: [0, 2.08, 0.01] },
  // plates that the machine hangs on him ride on their own bones
  { name: 'pFront', parent: 'chest', pos: [0, 1.72, 0.2] }, { name: 'pBack', parent: 'chest', pos: [0, 1.72, -0.2] }];
for (const [n, x] of [['L', 1], ['R', -1]]) BONES.push({ name: `sh${n}`, parent: 'chest', pos: mx(S, x) }, { name: `el${n}`, parent: `sh${n}`, pos: mx(E, x) }, { name: `hand${n}`, parent: `el${n}`, pos: mx(W, x) }, { name: `pau${n}`, parent: 'chest', pos: mx([0.33, 1.98, -0.03], x) }, { name: `hip${n}`, parent: 'pelvis', pos: mx(HIP, x) }, { name: `knee${n}`, parent: `hip${n}`, pos: mx(KNEE, x) }, { name: `foot${n}`, parent: `knee${n}`, pos: mx(ANK, x) });
export const BI = Object.fromEntries(BONES.map((b, i) => [b.name, i]));
export const sculpt = (cell, blend = cell * 2.2) => new Sculpt({ bones: BONES, cell, blend });

/** Point at t along a-b with an offset in the limb's own frame: side = away from the body, front = +Z. */
export const along = (x, a, b, t, side = 0, front = 0) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [x * (a[0] + dx * t - (dy / l) * side), a[1] + dy * t + (dx / l) * side, a[2] + (b[2] - a[2]) * t + front]; };
/** March from outside along -d to the surface of a sculpt; returns the point. */
export function onto(s, p, d, far = 0.5) { const l = Math.hypot(...d); d = d.map((v) => v / l); let t = far; for (let i = 0; i < 60; i++) { const q = s._eval(s.prims, p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t, false); if (q < 0.0006) break; t -= Math.max(q * 0.85, 0.0006); if (t < 0) { t = 0; break; } } return [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; }

/** Bare skin: torso, neck, arms to the wrist. */
export function torso() {
  const s = sculpt(0.0238, 0.045), m = { k: 0.014 }, w = { k: 0.05 };
  s.ellipsoid('pelvis', [0, 1.14, -0.02], [0.2, 0.13, 0.145], w).ellipsoid('spine', [0, 1.34, -0.03], [0.195, 0.17, 0.125], w).ellipsoid('chest', [0, 1.66, -0.04], [0.295, 0.27, 0.195], w).limb('neck', [0, 1.92, -0.05], [0, 2.1, 0.01], 0.125, 0.1, { k: 0.05 });
  s.limb('chest', [0, 1.9, -0.17], [0, 1.4, -0.135], 0.03, 0.02, { k: 0.05 });
  s.sym((x, n) => {
    const A = (a, b, t, sd, f) => along(x, a, b, t, sd, f), sh = `sh${n}`, el = `el${n}`;
    // back and neck
    s.limb('chest', [x * 0.07, 2.08, -0.07], [x * 0.3, 1.955, -0.06], 0.075, 0.085, { k: 0.03 }).limb('chest', [x * 0.09, 1.96, -0.17], [x * 0.24, 1.84, -0.17], 0.075, 0.08, { k: 0.02 }).limb('chest', [x * 0.26, 1.78, -0.12], [x * 0.17, 1.42, -0.07], 0.115, 0.07, { k: 0.025 }).limb('chest', [x * 0.075, 1.75, -0.19], [x * 0.065, 1.3, -0.13], 0.055, 0.05, { k: 0.02 });
    s.limb('neck', [x * 0.07, 2.12, -0.02], [x * 0.03, 1.94, 0.09], 0.036, 0.026, { k: 0.012 }).limb('chest', [x * 0.03, 1.935, 0.105], [x * 0.29, 1.965, 0.03], 0.017, 0.022, { k: 0.035 });
    // chest: two heads, cut hard at the lower edge
    s.ellipsoid('chest', [x * 0.145, 1.77, 0.105], [0.15, 0.1, 0.085], { k: 0.014, rot: [0, x * 0.25, x * -0.18] }).ellipsoid('chest', [x * 0.17, 1.85, 0.085], [0.14, 0.065, 0.07], { k: 0.02 });
    for (let i = 0; i < 4; i++) s.limb('chest', [x * (0.265 - i * 0.012), 1.64 - i * 0.055, 0.02], [x * (0.205 - i * 0.008), 1.605 - i * 0.055, 0.105], 0.03, 0.021, { k: 0.011 }); // serratus
    for (let i = 0; i < 4; i++) s.ellipsoid('spine', [x * (0.058 - i * 0.003), 1.535 - i * 0.088, 0.122 - i * 0.006], [0.06, 0.047, 0.034], { k: 0.022 });
    s.limb('spine', [x * 0.2, 1.46, 0.02], [x * 0.165, 1.2, 0.055], 0.072, 0.062, { k: 0.022 });
    // shoulder and upper arm
    s.ellipsoid(sh, [x * 0.385, 1.93, 0.055], [0.095, 0.115, 0.085], m).ellipsoid(sh, [x * 0.445, 1.91, -0.035], [0.1, 0.13, 0.095], m).ellipsoid(sh, [x * 0.385, 1.905, -0.12], [0.1, 0.11, 0.078], m);
    s.limb(sh, A(S, E, 0.1), A(S, E, 1), 0.085, 0.066, { k: 0.03 }).limb(sh, A(S, E, 0.25, 0.02, 0.05), A(S, E, 0.6, 0.02, 0.072), 0.062, 0.083, m).limb(sh, A(S, E, 0.6, 0.02, 0.072), A(S, E, 1.0, 0.0, 0.045), 0.083, 0.036, m).limb(sh, A(S, E, 0.35, -0.045, 0.03), A(S, E, 0.65, -0.045, 0.045), 0.052, 0.066, m)
      .limb(sh, A(S, E, 0.25, 0.055, -0.05), A(S, E, 0.55, 0.062, -0.055), 0.066, 0.078, m).limb(sh, A(S, E, 0.55, 0.062, -0.055), A(S, E, 0.92, 0.02, -0.045), 0.078, 0.036, m).limb(sh, A(S, E, 0.3, -0.03, -0.065), A(S, E, 0.62, -0.03, -0.07), 0.062, 0.07, m).ball(sh, A(S, E, 1.0, 0.012, -0.05), 0.045, m);
    // forearm
    s.limb(el, A(E, W, 0), A(E, W, 1), 0.066, 0.041, { k: 0.03 }).limb(el, A(E, W, -0.14, 0.045, 0.025), A(E, W, 0.24, 0.045, 0.03), 0.046, 0.064, m).limb(el, A(E, W, 0.24, 0.045, 0.03), A(E, W, 0.8, 0.012, 0.012), 0.064, 0.032, m).limb(el, A(E, W, 0, -0.035, 0.005), A(E, W, 0.3, -0.045, 0.01), 0.052, 0.066, m).limb(el, A(E, W, 0.3, -0.045, 0.01), A(E, W, 0.9, -0.01, 0), 0.066, 0.032, m).limb(el, A(E, W, 0.05, 0.015, -0.045), A(E, W, 0.6, 0.015, -0.03), 0.045, 0.035, m);
  });
  // scars: shallow cuts with raised lips
  const cut = (bone, pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(pts.length * 4); for (let i = 0; i < c.length - 1; i++) { s.limb(bone, c[i], c[i + 1], r, r, { k: 0.008, tag: 'scar' }); } }, P0 = s.prims.slice(), F = (x, y, dx = 0) => onto(s, [x, y, 0], [dx, 0, 1]);
  const L = [['chest', [F(-0.03, 1.9), F(0.07, 1.8), F(0.16, 1.74), F(0.24, 1.6, 0.3)], 0.008], ['spine', [F(-0.15, 1.5), F(-0.06, 1.42), F(0.05, 1.4), F(0.12, 1.33)], 0.007], ['chest', [F(-0.22, 1.85), F(-0.17, 1.76), F(-0.2, 1.69)], 0.007], ['spine', [F(-0.17, 1.38, -0.4), F(-0.13, 1.3, -0.2), F(-0.05, 1.27)], 0.006]];
  const arm = (x, a, b, l) => l.map(([t, an]) => { const c = along(x, a, b, t), q = along(x, a, b, t, 1); return onto(s, c, [(q[0] - c[0]) * Math.sin(an), (q[1] - c[1]) * Math.sin(an), Math.cos(an)], 0.25); });
  L.push(['shL', arm(1, S, E, [[0.3, 0.7], [0.5, 0.25], [0.68, 0.5], [0.9, 0.1]]), 0.007], ['shL', arm(1, S, E, [[0.5, 1.3], [0.62, 0.95], [0.78, 1.1]]), 0.006], ['shR', arm(-1, S, E, [[0.32, 0.1], [0.5, 0.5], [0.7, 0.3]]), 0.007], ['shR', arm(-1, S, E, [[0.35, 1.0], [0.55, 1.2], [0.72, 0.85], [0.86, 1.05]]), 0.007], ['elR', arm(-1, E, W, [[0.0, 0.7], [0.18, 0.35], [0.32, 0.6]]), 0.006], ['elL', arm(1, E, W, [[0.02, 0.2], [0.2, 0.55], [0.34, 0.35]]), 0.006]);
  s.prims = P0; s.scars = []; for (const [b, p, r] of L) { cut(b, p, r); s.scars.push(...new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q))).getPoints(14).map((q) => [q.x, q.y, q.z])); }
  s.displace((x, y, z) => fbm3(x * 16, y * 13, z * 16, 3) * 0.0045 - (1 - ridge3(x * 30, y * 11, z * 30, 2)) * 0.004 + 0.001, 0.009);
  return s;
}
/** Legs in thick wrapped hide, and heavy boots. */
export function legs() {
  const s = sculpt(0.0275, 0.05), w = { k: 0.04 }, m = { k: 0.018 };
  s.ellipsoid('pelvis', [0, 1.13, -0.02], [0.225, 0.13, 0.17], w);
  s.sym((x, n) => {
    const h = `hip${n}`, k = `knee${n}`, f = `foot${n}`, p = (a, b, c) => [x * a, b, c];
    s.limb(h, p(0.135, 1.12, -0.01), p(0.2, 0.66, 0.02), 0.16, 0.1, w).limb(h, p(0.19, 1.06, 0.06), p(0.215, 0.8, 0.075), 0.12, 0.112, m).limb(h, p(0.11, 0.92, 0.05), p(0.155, 0.72, 0.07), 0.1, 0.075, m).limb(h, p(0.14, 1.04, -0.1), p(0.19, 0.74, -0.055), 0.125, 0.085, m).ellipsoid('pelvis', p(0.12, 1.08, -0.12), [0.12, 0.13, 0.1], m);
    s.ball(k, p(0.2, 0.635, 0.075), 0.075, m).limb(k, p(0.2, 0.62, 0.02), p(0.225, 0.14, -0.03), 0.09, 0.075, w).limb(k, p(0.21, 0.54, -0.055), p(0.22, 0.36, -0.065), 0.085, 0.09, m).limb(k, p(0.22, 0.36, -0.065), p(0.225, 0.16, -0.05), 0.09, 0.06, m);
    s.limb(f, p(0.225, 0.2, -0.03), p(0.225, 0.075, -0.05), 0.095, 0.095, m).limb(f, p(0.228, 0.085, -0.03), p(0.24, 0.062, 0.12), 0.08, 0.068, m).ellipsoid(f, p(0.243, 0.052, 0.14), [0.079, 0.056, 0.095], m).box(f, p(0.234, 0.02, 0.045), [0.086, 0.02, 0.185], 0.018, { k: 0.008, tag: 'sole' });
    s.ellipsoid(f, p(0.236, -0.05, 0.05), [0.4, 0.05, 0.5], { carve: true, k: 0.004 });
  });
  s.displace((x, y, z) => { const a = Math.atan2(z, Math.abs(x) - 0.2), q = noise3(x * 5, y * 4, z * 5) * 0.09, wrap = y < 0.62 && y > 0.17 ? (Math.abs((((y + Math.sin(a + 0.6) * 0.03 + q * 0.4) * 17) % 1) - 0.5) < 0.09 ? -0.006 : 0.002) : 0; return fbm3(x * 13, y * 9, z * 13, 3) * 0.008 + (y > 0.6 ? -(1 - ridge3(x * 9, y * 5 + q * 3, z * 9, 2)) * 0.014 + 0.004 : 0) + wrap; }, 0.02);
  return s;
}
/** Closed hand around a bar. Right one holds the gun's grip, left one the shield's. Palm toward the body, knuckles down the forearm's line. */
export function fist(x, n) {
  const s = sculpt(0.0132, 0.012), b = `hand${n}`, d = [W[0] - E[0], W[1] - E[1], W[2] - E[2] + 0.0], l = Math.hypot(...d), u = d.map((v) => v / l); // u: down the arm
  const fr = [0, 0, 1], o = [u[1], -u[0], 0], P = (a, f, q) => [x * (W[0] + u[0] * a + fr[0] * f + -o[0] * q), W[1] + u[1] * a + -o[1] * q, W[2] + u[2] * a + f]; // a: down, f: front, q: away from the body
  s.limb(b, P(-0.02, 0, 0), P(0.04, 0.002, 0.004), 0.04, 0.042, { k: 0.02 }).box(b, P(0.082, 0.004, 0.012), [0.024, 0.045, 0.05], 0.02, { k: 0.018, rot: [0, 0, x * Math.atan2(u[0], -u[1])] });
  for (let i = 0; i < 4; i++) { const f = 0.043 - i * 0.027, r = 0.0165 - (i === 3 ? 0.002 : 0), a0 = 0.122 - Math.abs(i - 1.2) * 0.006; s.ball(b, P(a0 - 0.006, f, 0.016), r * 1.08, { k: 0.007 }).limb(b, P(a0, f, 0.012), P(a0 + 0.026, f, -0.022), r, r * 0.95, { k: 0.005 }).limb(b, P(a0 + 0.026, f, -0.022), P(a0 + 0.0, f, -0.05), r * 0.95, r * 0.88, { k: 0.005 }).limb(b, P(a0, f, -0.05), P(a0 - 0.026, f, -0.04), r * 0.88, r * 0.8, { k: 0.005 }); }
  s.limb(b, P(0.035, 0.04, -0.01), P(0.07, 0.066, -0.03), 0.022, 0.019, { k: 0.014 }).limb(b, P(0.07, 0.066, -0.03), P(0.108, 0.05, -0.052), 0.0185, 0.0165, { k: 0.006 }).limb(b, P(0.108, 0.05, -0.052), P(0.126, 0.022, -0.058), 0.0165, 0.014, { k: 0.005 });
  s.displace((a, y, z) => fbm3(a * 60, y * 60, z * 60, 2) * 0.0012, 0.0014); s.axis = u.map((v, i) => (i ? v : v * x)); return s;
}

const SKIN = new THREE.Color(0.17, 0.118, 0.09), PINK = new THREE.Color(0.27, 0.135, 0.105), MUD = new THREE.Color(0.05, 0.04, 0.031);
export const skinPaint = (scars) => (i, c) => {
  const n = fbm3(i.x * 9, i.y * 7, i.z * 9, 3), r = noise3(i.x * 14, i.y * 14, i.z * 14); c.copy(SKIN); c.r *= 1 + r * 0.07; c.g *= 1 - r * 0.06; c.lerp(new THREE.Color(0.1, 0.082, 0.074), clamp(n * 1.1 + 0.1) * 0.6);
  let d = 1; for (const q of scars) { const t = Math.abs(i.y - q[1]); if (t < 0.03) d = Math.min(d, Math.hypot(i.x - q[0], t, i.z - q[2])); } if (d < 0.02) c.lerp(PINK, smoothstep(0.02, 0.006, d) * 0.8);
  const g = fbm3(i.x * 5 + 3, i.y * 4, i.z * 5, 4); c.lerp(MUD, clamp((g - 0.02) * 2.6) * 0.75 + (1 - i.ao) * 0.35); return c;
};
export const hidePaint = (i, c) => { const n = fbm3(i.x * 7, i.y * 7, i.z * 7, 3); c.setRGB(0.05, 0.037, 0.027).multiplyScalar(1 + n * 0.8); if (i.y < 0.62) c.multiplyScalar(0.75); c.lerp(MUD, smoothstep(0.75, 0.05, i.y + n * 0.4) * 0.8); if (i.tag === 'sole') c.setRGB(0.03, 0.027, 0.024); return c; };
