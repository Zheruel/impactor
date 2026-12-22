// Wordmark geometry: FLINT capitals stretched into a winged crest, split by the strike, with thorns and horns behind. Bake-time only.
import { claw, solid, subdivide, root, rock } from '../geom.js';
import { flint } from '../flint.js';
import { lerp } from '../../core/util.js';

const H = 178, GAP = 12, HALF = 520; // low and wide: the crest has to sit above the hero's head
/** Smooth claw through [x, y, width] points. */
export const cur = (p, n = 7) => { const o = [], at = (i) => p[Math.max(0, Math.min(p.length - 1, i))]; for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); o.push([0, 1, 2].map((j) => { const v = 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); return j === 2 ? Math.max(0.3, v) : v; })); } o.push(p[p.length - 1]); return claw(o); };
export const mirror = (ps) => ps.map((p) => p.map(([x, y]) => [-x, y]));
const top = (u) => -2 - 30 * u ** 2.2;
const bot = (u) => H + 18 * u ** 2.2 + 8 * Math.exp(-((u / 0.2) ** 2));

export function wordmark() {
  const F = flint(30), ex = { // blades grown out of single letters, in glyph space
    I: [cur([[22, 66, 0], [20, 88, 30], [10, 108, 20], [-16, 124, 9], [-44, 128, 0]], 4), claw([[-24, -12, 0], [-2, 1, 13], [18, 8, 16], [30, 8, 0]]), claw([[12, 80, 0], [22, 96, 22], [20, 116, 11], [16, 140, 0]])],
    M: [claw([[30, 44, 0], [29, 8, 25], [27, -6, 16], [22, -27, 0]]), claw([[92, 44, 0], [92, 8, 30], [94, -6, 17], [99, -24, 0]]), claw([[40, 60, 0], [57, 84, 19], [58, 108, 10], [58, 138, 0]])],
    P: [claw([[12, 74, 0], [21, 92, 28], [20, 112, 14], [17, 138, 0]])],
    A: [claw([[50, 34, 0], [50, 4, 30], [50, -10, 17], [50, -36, 0]])],
    C: [], T: [claw([[30, 74, 0], [37, 92, 28], [37, 114, 14], [37, 142, 0]])],
    O: [],
    R: [cur([[46, 66, 0], [64, 92, 22], [84, 110, 18], [106, 121, 9], [132, 124, 0]], 4), claw([[12, 74, 0], [21, 92, 28], [21, 110, 14], [20, 134, 0]]), claw([[4, 10, 0], [30, 5, 14], [54, -4, 9], [82, -18, 0]])],
  };
  const word = (str, side) => { const gs = [...str].map((c) => ({ w: F[c][0], polys: [...F[c][1], ...ex[c]] })), tr = side < 0 ? [-4, -5, -20, -3] : [-4, -12, -5, 0], tot = gs.reduce((s, g, i) => s + g.w + tr[i], 0), k = HALF / tot; let x = side < 0 ? -GAP - HALF : GAP; const out = [];
    gs.forEach((g, i) => { out.push(g.polys.map((p) => subdivide(p, 9).map(([a, b]) => { const X = x + a * k, u = Math.min(1.12, Math.abs(X) / (HALF + GAP)); return [X, lerp(top(u), bot(u), (b > 100 ? 100 + (b - 100) * 0.72 : b < 0 ? b * 0.9 : b) / 100)]; }))); x += (g.w + tr[i]) * k; }); return out; };
  const E = HALF + GAP;
  const bolt = [[1, -92, 0], [-2, -56, 9], [5, -18, 13], [-7, 18, 12], [7, 50, 11], [-8, 84, 13], [7, 118, 10], [-6, 152, 12], [4, 190, 9], [0, 246, 0]];
  const cracks = []; for (const s of [-1, 1]) for (const [y, a, l, w, sd] of [[24, 0.1, 74, 4.6, 3], [70, -0.28, 104, 5.4, 11], [128, 0.24, 92, 5, 26]]) { const c = root(0, y, a, l, w, { seed: sd, wig: 0.34, split: 2, depth: 1, seg: 15, spread: 0.7 }); cracks.push(...(s > 0 ? c : mirror(c))); }
  const letters = [...word('IMPA', -1), ...word('CTOR', 1)].map((ps) => solid(ps, cracks));

  const o = [], thorn = (x, y, dx, dy, w, bend = 0) => o.push(claw([[x - dx * 0.3, y - dy * 0.34, 0], [x, y, w], [x + dx * 0.45 + bend, y + dy * 0.5, w * 0.6], [x + dx, y + dy, 0]]));
  // wings: horn blades swept outward, longest on top
  o.push(cur([[E - 150, 56, 26], [E - 34, -14, 50], [E + 70, -36, 46], [E + 160, -62, 30], [E + 222, -98, 0]]));
  o.push(cur([[E - 60, 40, 36], [E + 70, 8, 36], [E + 176, -14, 25], [E + 268, -54, 0]]));
  o.push(cur([[E - 60, 78, 36], [E + 80, 52, 28], [E + 186, 32, 19], [E + 276, -4, 0]]));
  o.push(cur([[E - 60, 112, 32], [E + 74, 98, 23], [E + 168, 82, 15], [E + 246, 48, 0]]));
  o.push(cur([[E - 60, 146, 32], [E + 60, 146, 21], [E + 138, 134, 13], [E + 204, 104, 0]]));
  o.push(cur([[E - 80, 168, 32], [E + 34, 196, 22], [E + 104, 192, 13], [E + 162, 168, 0]]));
  // crown: ribs standing behind the letters
  for (const [x, h, w, d] of [[E - 40, 44, 19, 16], [E - 92, 34, 17, 10], [E - 150, 58, 21, 9], [E - 204, 34, 16, 6], [E - 262, 56, 20, 6], [E - 316, 34, 15, 5], [E - 372, 54, 19, 4], [E - 424, 34, 14, 3], [E - 474, 54, 16, 2]]) { const y = top(x / E) + 80; thorn(x, y, d, -h - 80, w, d * -0.3); }
  // beard: blades hanging under the letters
  for (const [x, h, w, d] of [[E - 30, 52, 20, -8], [E - 84, 40, 17, -6], [E - 140, 54, 18, -7], [E - 196, 34, 15, -5], [E - 250, 48, 17, -6], [E - 304, 34, 14, -5], [E - 356, 48, 16, -6], [E - 410, 40, 15, -6], [E - 460, 62, 19, -10], [E - 496, 48, 14, -7]]) { const y = bot(x / E) - 70; thorn(x, y, d, h + 70, w, d * -0.4); }
  o.push(claw([[E, 144, 24], [E - 120, 162, 18], [E - 300, 164, 14], [E - 470, 178, 0]]), claw([[E, -20, 24], [E - 160, 14, 18], [E - 340, 22, 13], [E - 490, 20, 0]]));
  const orn = solid([...o, ...mirror(o)]);
  // spear: the iron frame of the strike
  const spear = solid([claw([[0, -102, 0], [0, -66, 18], [0, -20, 32], [0, 40, 25], [0, 130, 25], [0, 184, 32], [0, 214, 18], [0, 254, 0]]), ...[1, -1].flatMap((s) => [claw([[0, -26, 22], [s * 26, -44, 14], [s * 44, -74, 0]]), claw([[0, 184, 22], [s * 28, 204, 13], [s * 44, 236, 0]])])]);
  return { letters, orn, spear, bolt: solid([claw(bolt)]), core: solid([claw(bolt.map(([x, y, w]) => [x, y, w * 0.4]))]), cracks: solid(cracks), box: [-840, -118, 1680, 390] };
}
