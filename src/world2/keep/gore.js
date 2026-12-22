// Living tissue made of layers: taut tendons between two lines, stretched skins with veins and torn rims, bone and teeth pushed through. Works on the wet flesh material of mats.js.
import { rng, noise3, ridge3, smoothstep, lerp, clamp } from '../../core/util.js';
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Point at t = 0..1 on a polyline. */
export const along = (P, t) => { const f = clamp(t, 0, 0.9999) * (P.length - 1), i = f | 0; return mix(P[i], P[i + 1], f - i); };
const RAW = [0.86, 0.3, 0.24], PALE = [0.8, 0.5, 0.36], DARK = [0.42, 0.1, 0.1];
/** n cords from line a to line b, thick where they are rooted, thin in the middle. */
const bare = (f) => (B, ...o) => { const p = B.M.paint; B.M.paint = null; f(B, ...o); B.M.paint = p; }; // moss and streaks do not grow on flesh
export const tendons = bare((B, a, b, { n = 10, r = 0.16, sag = 0.5, seed = 1, cross = 0.3, mat = 'kflesh' } = {}) => {
  const q = rng(seed * 97 + 3); for (let i = 0; i < n; i++) { const u = (i + q.range(0.1, 0.9)) / n, p = along(a, u), e = along(b, clamp(u + q.range(-cross, cross))), R = r * q.range(0.45, 1.5), s = sag * q.range(0.2, 1.3), m1 = mix(p, e, 0.33), m2 = mix(p, e, 0.68); m1[1] -= s; m2[1] -= s; for (const m of [m1, m2]) { m[0] += q.range(-0.2, 0.2); m[2] += q.range(-0.2, 0.2); }
    B.M.tube(mat, [p, m1, m2, e], (t, an) => R * (0.36 + 1.5 * Math.pow(Math.abs(t - 0.5) * 2, 3)) * (1 + 0.18 * Math.cos(an * 3 + t * 9 + i)), { sides: 7, segs: 14, color: q() < 0.35 ? PALE : q() < 0.5 ? DARK : RAW, seed: i + seed, rough: 0.12 }); }
});
/** Skin stretched over four corners a, b, c, d (in turn). pull: how far the rims are drawn in. n: which way it swells. */
export function skin(B, [a, b, c, d], { swell = 0.6, n = [0, 0, 1], pull = 0.3, seed = 1, nu = 14, nv = 14, mat = 'kflesh' } = {}) {
  for (const flip of [false, true]) B.M.sheet(mat, nu, nv, (u, v, o) => { const U = 0.5 + (u - 0.5) * (1 - pull * Math.sin(Math.PI * v) - 0.12 * noise3(v * 7, seed, 1)), V = 0.5 + (v - 0.5) * (1 - pull * Math.sin(Math.PI * u) - 0.12 * noise3(u * 7, seed, 5)), p = mix(mix(a, b, U), mix(d, c, U), V), k = swell * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 0.14 * noise3(p[0] * 1.4, p[1] * 1.4, p[2] * 1.4 + seed) + 0.16 * (ridge3(p[0] * 0.8 + seed, p[1] * 0.8, p[2] * 0.8, 2) - 0.6) - (flip ? 0.035 : 0); for (let i = 0; i < 3; i++) o[i] = p[i] + n[i] * k; }, (x, y, z, k) => { const v = smoothstep(0.72, 0.93, ridge3(x * 0.55 + seed, y * 0.55, z * 0.55, 3)), f = smoothstep(0.1, 0.5, noise3(x * 0.8, y * 0.8 + seed, z * 0.8)); for (let i = 0; i < 3; i++) k[i] = lerp(lerp(RAW[i], PALE[i], f * 0.5), DARK[i] * 0.8, v); }, { far: 2, flip });
}
/** A growth on a wall or floor: skins over each other, cords that hold it, splinters of bone. p middle, n normal, r size. */
export const growth = bare((B, p, n, r, { seed = 1, bones = 4, cords = 10 } = {}) => {
  const q = rng(seed * 53 + 11), l = Math.hypot(...n), N = n.map((v) => v / l), X = Math.abs(N[1]) > 0.8 ? [1, 0, 0] : [N[2] / Math.hypot(N[0], N[2]), 0, -N[0] / Math.hypot(N[0], N[2])], Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], on = (a, d, h = 0) => [0, 1, 2].map((i) => p[i] + (X[i] * Math.cos(a) + Y[i] * Math.sin(a)) * d + N[i] * h);
  for (let k = 0; k < 3; k++) { const a = q() * 6.28, R = r * (1.15 - k * 0.24), h = 0.06 + k * 0.17 * r; skin(B, [0, 1, 2, 3].map((i) => on(a + i * 1.571 + q.range(-0.3, 0.3), R * q.range(0.8, 1.35), h * 0.4)), { swell: r * (0.2 + 0.14 * k), n: N, pull: 0.3, seed: seed * 7 + k, nu: 12, nv: 12 }); }
  for (let i = 0; i < cords; i++) { const a = (i / cords) * 6.28 + q.range(-0.2, 0.2), R = r * q.range(0.03, 0.085), w = q.range(-0.5, 0.5), L = r * q.range(1.4, 2.5); B.M.tube('kflesh', [on(a, r * 0.2, r * 0.34), on(a + w * 0.3, r * 0.75, r * 0.22), on(a + w * 0.7, L * 0.7, 0.06), on(a + w, L, -0.02)], (t, an) => R * (1.25 - t) * (1 + 0.2 * Math.cos(an * 3 + t * 8)) + 0.01, { sides: 7, segs: 16, color: i % 3 ? RAW : PALE, seed: i, rough: 0.14 }); }
  for (let i = 0; i < bones; i++) { const a = q() * 6.28, d = r * q.range(0.2, 0.7), e = q.range(0.5, 1.1) * r, b = on(a, d, 0.1), t = on(a + 0.3, d + e * 0.5, e * 0.75); B.M.tube('kbone', [b, mix(b, t, 0.55).map((v, k) => v + N[k] * e * 0.1), t], (s) => 0.085 * r * (1 - s) + 0.012, { sides: 7, segs: 8, color: [0.74, 0.64, 0.48], seed: i }); }
});
