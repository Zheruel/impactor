// Solid shapes of the trees: trunk, root flare, fallen logs. Shared by every quality stage, so gameplay never changes when the looks do.
import { TREE } from './sizes.js';
/** Direction and reach of the main root ridges of a buttressed tree. The visible tree is built from the same list. */
export function ridges(kind, seed) { const n = kind === 'palm' ? 0 : 6 + ((seed * 7) % 3 | 0), out = []; for (let i = 0; i < n; i++) { const w = Math.sin(seed * 12.9 + i * 78.2) * 0.5; out.push({ a: ((i + w * 0.55) / n) * Math.PI * 2, k: 0.78 + 0.3 * Math.abs(Math.sin(seed * 3.7 + i * 5.1)) }); } return out; }
export function treeCollision(col, kind, x, y, z, h, r, yaw, seed) {
  if (kind === 'fallen') { const c = Math.cos(yaw), s = Math.sin(yaw); col.beam([x, y + r * 0.72, z], [x + c * h * 0.98, y + r * 0.55, z - s * h * 0.98], r * 0.95, 8); return; }
  const H = kind === 'stump' ? h : 12, tall = Math.min(H, h); col.cyl(x, y - 1, z, r * 1.05, tall + 1, 9); if (kind === 'palm') return; const D = TREE[kind];
  for (const g of ridges(kind, seed)) { const a = g.a - yaw, R = r * D.spread * g.k, c = Math.cos(a), s = Math.sin(a); col.beam([x + c * r * 0.72, y + r * 1.9, z + s * r * 0.72], [x + c * R * 1.1, y + r * 0.02, z + s * R * 1.1], r * 0.26, 5); }
}
