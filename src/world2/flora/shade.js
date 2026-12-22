// Baked shade inside leaf masses: leaf area is collected in a coarse grid, then light is followed from each point toward the sky.
const DIRS = [[0, 1, 0], [0.75, 0.66, 0], [-0.75, 0.66, 0], [0, 0.66, 0.75], [0, 0.66, -0.75], [0.7, 0.15, 0.7], [-0.7, 0.15, -0.7], [0.7, 0.15, -0.7], [-0.7, 0.15, 0.7]], WT = [2, 1.4, 1.4, 1.4, 1.4, 0.6, 0.6, 0.6, 0.6], SUM = WT.reduce((a, b) => a + b);
export class Shade {
  /** cell: metres. k: how strongly a full layer of leaves blocks light. */
  constructor(cell, k = 0.5, n = 40) { this.c = cell; this.k = k; this.n = n; this.g = new Float32Array(n * n * n); this.o = -n / 2; }
  i(x, y, z) { const n = this.n, a = Math.floor(x / this.c + n / 2), b = Math.floor(y / this.c + 1), c = Math.floor(z / this.c + n / 2); return a < 0 || b < 0 || c < 0 || a >= n || b >= n || c >= n ? -1 : a + n * (b + n * c); }
  add(x, y, z, area) { const i = this.i(x, y, z); if (i >= 0) this.g[i] += area / (this.c * this.c); }
  /** 0 (buried) .. 1 (open sky). */
  at(x, y, z) { let t = 0; const { c, k, g } = this; for (let d = 0; d < DIRS.length; d++) { const [a, b, e] = DIRS[d]; let s = 0; for (let m = 1; m < 7; m++) { const i = this.i(x + a * c * m, y + b * c * m, z + e * c * m); if (i >= 0) s += g[i]; } t += WT[d] * Math.exp(-s * k); } return t / SUM; }
  /** Fills the grid from a mesh writer. */
  mesh(G, fill = 0.55) { const { p, i } = G; for (let t = 0; t < i.length; t += 3) { const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; this.add((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3, fill * 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)); } return this; }
  /** Darkens the light channel of a mesh writer. */
  apply(G, low = 0.3) { for (let v = 0; v < G.count; v++) G.c[v * 4] *= low + (1.06 - low) * this.at(G.p[v * 3], G.p[v * 3 + 1], G.p[v * 3 + 2]); }
}
