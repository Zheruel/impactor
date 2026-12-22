// Shared math, random and noise helpers. No dependencies on game state.
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent exponential approach. */
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampAngle = (a, b, rate, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-rate * dt));

export const ease = {
  inQuad: (t) => t * t, outQuad: (t) => 1 - (1 - t) * (1 - t),
  inCubic: (t) => t * t * t, outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};
/** Piecewise curve through [t, value] keys, smooth between keys. Great for hand-keyed procedural animation. */
export function keys(t, ...k) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return lerp(k[i - 1][1], k[i][1], u * u * (3 - 2 * u)); }
  }
  return k[k.length - 1][1];
}

/** Seeded RNG: const r = rng(7); r() -> 0..1; r.range(a,b); r.int(a,b); r.pick(arr); r.sign() */
export function rng(seed = 1) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const f = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(f.range(a, b + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  return f;
}
export const rand = (a = 0, b = 1) => a + (b - a) * Math.random();
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 ^ 0x5bd1e995); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const ZK = 2147483647 ^ 0x5bd1e995, hf = (n) => { n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** Value noise in -1..1 */
export function noise3(x, y = 0, z = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  // h3 at the eight corners with the products shared: same numbers, a good deal faster (this runs millions of times while loading)
  const X = Math.imul(xi, 374761393), X1 = Math.imul(xi + 1, 374761393), Y = Math.imul(yi, 668265263), Y1 = Math.imul(yi + 1, 668265263), Z = Math.imul(zi, ZK), Z1 = Math.imul(zi + 1, ZK);
  const a0 = X ^ Y, a1 = X1 ^ Y, a2 = X ^ Y1, a3 = X1 ^ Y1; let p = hf(a0 ^ Z), q = hf(a2 ^ Z); p += (hf(a1 ^ Z) - p) * u; q += (hf(a3 ^ Z) - q) * u; const a = p + (q - p) * v;
  p = hf(a0 ^ Z1); q = hf(a2 ^ Z1); p += (hf(a1 ^ Z1) - p) * u; q += (hf(a3 ^ Z1) - q) * u; const b = p + (q - p) * v;
  return (a + (b - a) * w) * 2 - 1;
}
export function fbm3(x, y, z, oct = 4, lac = 2.03, gain = 0.5) {
  let a = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x, y, z); n += a; a *= gain; x = x * lac + 17.3; y = y * lac + 9.1; z = z * lac + 31.7; }
  return s / n;
}
/** Ridged noise 0..1, sharp crests: cracks, rock strata, wrinkles. */
export const ridge3 = (x, y, z, oct = 4) => { let a = 1, s = 0, n = 0; for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(noise3(x, y, z))); n += a; a *= 0.5; x = x * 2.07 + 5.2; y = y * 2.07 + 1.3; z = z * 2.07 + 8.1; } return s / n; };
