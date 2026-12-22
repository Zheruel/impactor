// Height of the solid level under the big trees, read from the collision triangles before they are built. Only triangles near a tree are kept.
const CELL = 3;
/** col: Collider. trees: list with matrices and trunk radius R. own: [from, to, ...] index ranges to leave out (the trees themselves). Returns (x, z, base) => height or null. */
export function groundSampler(col, trees, own) {
  const { pos, idx } = col; if (!pos || !idx) return () => null; const map = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096, need = trees.filter((t) => !t.ground);
  for (const t of need) { const e = t.m.elements, R = t.R * 6.2; for (let i = Math.floor((e[12] - R) / CELL); i <= Math.floor((e[12] + R) / CELL); i++) for (let j = Math.floor((e[14] - R) / CELL); j <= Math.floor((e[14] + R) / CELL); j++) map.set(key(i, j), null); }
  if (!need.length) return () => null; let r = 0;
  for (let t = 0; t < idx.length; t += 3) {
    while (r < own.length && t >= own[r + 1]) r += 2; if (r < own.length && t >= own[r]) { t = own[r + 1] - 3; continue; }
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]), z0 = Math.min(pos[a + 2], pos[b + 2], pos[c + 2]), z1 = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]); if (x1 - x0 > 60 || z1 - z0 > 60) continue;
    const ny = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]); if (ny <= 1e-6) continue;
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j); if (!map.has(k)) continue; const l = map.get(k); if (l) l.push(a, b, c); else map.set(k, [a, b, c]); } }
  return (x, z, base) => { const l = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return null; let best = null;
    for (let i = 0; i < l.length; i += 3) { const a = l[i], b = l[i + 1], c = l[i + 2], ux = pos[b] - pos[a], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vz = pos[c + 2] - pos[a + 2], d = ux * vz - vx * uz, px = x - pos[a], pz = z - pos[a + 2], s = (px * vz - vx * pz) / d, t = (ux * pz - px * uz) / d; if (s < -1e-3 || t < -1e-3 || s + t > 1.001) continue; const y = pos[a + 1] + (pos[b + 1] - pos[a + 1]) * s + (pos[c + 1] - pos[a + 1]) * t; if (y < base + 4 && (best === null || Math.abs(y - base) < Math.abs(best - base))) best = y; } return best; };
}
