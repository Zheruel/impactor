// Final touch on the baked light, done once at load: molten rock lights the crater as a real area light, the hall's sky wells get the light the storeys above them block, the vault's warmth gathers at the nest.
import { C, LAVA, SPLIT } from './layout.js';
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Sky wells over the nave: x, z, half axes, power. */
const WELLS = [[1, -454.4, 4.6, 5.4, 1], [0, -494, 9, 11.5, 1.1]], NEST = [-14, -4.3, -534];
/** The crater's molten rock: x, y, z, power, 1 = lies below the floor and shines upward. */
function pitLights() {
  const L = [], Y = C.y; LAVA.forEach(([a, w], i) => { const x = Math.cos(a), z = Math.sin(a), R = i ? 34.5 : 39; for (let k = 0; k < 4; k++) L.push([x * R, Y + 1.5 + k * 4.4, C.z + z * R, w * (i > 1 ? 95 : 76), 0]); });
  for (let k = -6; k <= 6; k++) { const a = Math.PI * 1.5 + k * 0.145; L.push([Math.cos(a) * 34, Y - 0.5, C.z + Math.sin(a) * 34, 250 * (1 - Math.abs(k) / 9), 1]); }
  for (let i = 0; i < SPLIT.length - 1; i++) { const p = SPLIT[i], q = SPLIT[i + 1]; L.push([(p[0] + q[0]) / 2, Y - 0.4, (p[1] + q[1]) / 2, 26 * (p[2] + q[2]), 1]); } return L;
}
/** bytes: the raw volume (see setVolume), changed in place. */
export function grade(bytes, VOL, SUN) {
  const { nx, ny, nz, cell } = VOL, n = nx * ny * nz, PIT = pitLights(), v = [0, 0, 0, 0];
  const read = (o, max) => { const w = (v[0] = (bytes[o] / 255) ** 2 * max); for (let c = 1; c < 4; c++) v[c] = ((bytes[o + c] - 127.5) / 127.5) * w; }, add = (e, x, y, z) => { v[0] += e; v[1] += x * e; v[2] += y * e; v[3] += z * e; };
  const write = (o, max) => { if (v[0] < 1e-5) return; bytes[o] = Math.min(255, Math.sqrt(v[0] / max) * 255); for (let c = 1; c < 4; c++) bytes[o + c] = 127.5 + (127.5 * v[c]) / v[0]; };
  const pit = (x, y, z, A, B, S) => {
    const R = Math.hypot(x - C.x, z - C.z), q = step(52, 40, R); if (q < 0.01) return; read(B, VOL.warm);
    for (const [lx, ly, lz, I, flat] of PIT) { const X = lx - x, Y = ly - y, Z = lz - z, d2 = X * X + Y * Y + Z * Z + 5, l = Math.sqrt(d2); add((q * (flat ? 0.22 + 0.78 * Math.max(0, Math.min(1, (-Y / l) * 2.2)) : 1) * I) / d2 / 12.566, (X / l) * 0.8, (Y / l) * 0.8, (Z / l) * 0.8); }
    add(0.26 * q, 0, 0.7, 0); write(B, VOL.warm); const s = step(46, 38, R); bytes[A] *= 1 - 0.2 * s; bytes[S] *= 1 - 0.68 * s; }; // the last one: smoke over the pit glows red
  const vault = (x, y, z, A, B) => {
    if (y > -1.4 || x > 42 || x < -53) return; const X = NEST[0] - x, Y = NEST[1] - y, Z = NEST[2] - z, d = Math.hypot(X, Z), l = Math.sqrt(d * d + Y * Y + 1.6), dim = z > -526 && Math.abs(x) < 7 ? 1 : 0.8 + 0.2 * step(16, 6, d);
    read(B, VOL.warm); for (let c = 0; c < 4; c++) v[c] *= dim; add(1.9 / (l * l) + 0.02 * step(26, 6, d), (X / l) * 0.8, (Y / l) * 0.8, (Z / l) * 0.8); add(0.21, 0, 0.12, 0); write(B, VOL.warm);
    const s = 0.02 + 0.2 * step(5.6, 1.5, d); { read(A, VOL.cold); add(s, 0, 0.85, 0); write(A, VOL.cold); } };
  const hall = (x, y, z, A, B, S) => {
    if (Math.abs(x) > 37 || y < -0.8) return; bytes[B] = Math.min(255, bytes[B] * 1.22); if (Math.abs(x) > 18) { read(B, VOL.warm); add(0.34, 0, 0.15, 0); write(B, VOL.warm); } else { read(B, VOL.warm); add(0.06, 0, 0.1, 0); write(B, VOL.warm); } if (Math.abs(x) > 15.6 || z < -508 || z > -434 || y > 24.5 || (Math.abs(x) > 8.6 && y > 12.4)) return; const t = (24.5 - y) / SUN.y; read(A, VOL.cold);
    for (const [wx, wz, a, b, p] of WELLS) { const X = wx - x, Y = 25.5 - y, Z = wz - z, l = Math.hypot(X, Y, Z); add(((0.85 * p * Math.pow(Y / l, 1.6) * a * b) / (a * b + 0.3 * l * l)) * (Math.abs(x) > 8.6 ? 0.35 : 1), (X / l) * 0.75, (Y / l) * 0.75, (Z / l) * 0.75); if (Math.abs(x) < 8.6 && Math.hypot((x + SUN.x * t - wx) / a, (z + SUN.z * t - wz) / b) < 0.95) bytes[S] = 255; } write(A, VOL.cold); };
  for (let k = 0; k < nz; k++) { const z = VOL.z + (k + 0.5) * cell; if (z > -432) break; const f = z < -592 ? pit : z < -556 ? null : z < -512 ? vault : hall; if (!f) continue; for (let j = 0; j < ny; j++) { const y = VOL.y + (j + 0.5) * cell; for (let i = 0; i < nx; i++) { const o = i + nx * (j + ny * k); f(VOL.x + (i + 0.5) * cell, y, z, o * 4, (n + o) * 4, n * 8 + o); } } }
  return bytes;
}
