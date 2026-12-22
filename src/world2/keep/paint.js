// Dirt on stone: splash and damp at the foot, water streaks under ledges, moss where rain sits, soot over fires. Multiplies the vertex colour of every stone.
import { noise3, smoothstep, clamp } from '../../core/util.js';
/** floor(x, z) -> ground height. soot: [[x, y, z, r]]. streak / moss / damp: strengths. */
export function makePaint({ floor = () => 0, streak = 1, moss = 1, damp = 1, soot = [], dark = 1 } = {}) {
  return (x, y, z, ny, c) => {
    const h = y - floor(x, z), big = noise3(x * 0.13, y * 0.17, z * 0.13), n = noise3(x * 0.7, y * 0.5, z * 0.7); let k = dark * (1 + big * 0.34 + 0.16 * noise3(x * 0.045, y * 0.09, z * 0.045));
    if (Math.abs(ny) < 0.6) { const s = noise3(x * 1.7, y * 0.06, z * 1.7); k *= 1 - streak * 0.58 * smoothstep(0.08, 0.6, s) * smoothstep(0.3, 3, h); } // vertical streaks
    const foot = damp * smoothstep(1.7 + n * 0.9, 0, h); let r = c[0] * k, g = c[1] * k, b = c[2] * k; r *= 1 - foot * 0.5; g *= 1 - foot * 0.52; b *= 1 - foot * 0.6;
    const m = moss * clamp(smoothstep(0.2, 0.75, n * 0.5 + big * 0.5 + foot * 0.3 + (ny > 0.5 ? 0.15 : 0))) * 0.6; r *= 1 - m * 0.45; g *= 1 - m * 0.22; b *= 1 - m * 0.68;
    for (let i = 0; i < soot.length; i++) { const s = soot[i], dx = x - s[0], dy = y - s[1], dz = z - s[2]; if (dy < -0.8 || dy > s[3] * 3) continue; const d = Math.sqrt(dx * dx + dz * dz) / (s[3] * (0.6 + Math.max(0, dy) * 0.22)); if (d < 1) { const q = (1 - d) * smoothstep(-0.8, 0.5, dy) * smoothstep(s[3] * 3, 0.5, dy) * 0.8; r *= 1 - q; g *= 1 - q; b *= 1 - q; } }
    c[0] = r; c[1] = g; c[2] = b;
  };
}
