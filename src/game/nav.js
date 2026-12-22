// 2.5D navigation grid with flow fields toward the player: one for small enemies, one for big ones that need clearance.
export class Nav {
  constructor(phys, bounds, lava, top = 60, bottom = -20) {
    const { minX, maxX, minZ, maxZ } = bounds; this.x0 = Math.floor(minX); this.z0 = Math.floor(minZ); this.w = Math.ceil(maxX) - this.x0; this.h = Math.ceil(maxZ) - this.z0; const n = this.w * this.h;
    this.y = new Float32Array(n).fill(NaN); this.wall = new Uint8Array(n); /* 1 where a wall stands between a cell and its neighbour at +x, +z */ this.ex = new Uint8Array(n); this.ez = new Uint8Array(n); this.cost = [new Uint16Array(n), new Uint16Array(n)]; this.q = new Int32Array(n * 4); this.phys = phys; this.lava = lava; this.top = top; this.bottom = bottom; this.row = 0;
  }
  /** Build in slices so the loading bar moves. Returns true when finished. */
  build(rows = 24) {
    const { w, h } = this; for (let e = Math.min(h, this.row + rows); this.row < e; this.row++) for (let i = 0; i < w; i++) { const x = this.x0 + i + 0.5, z = this.z0 + this.row + 0.5; const y = this.phys.floor(x, z, this.top, this.bottom); if (y !== null && !this.inLava(x, y, z)) this.y[i + w * this.row] = y; }
    if (this.row < h) return false;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this._clear(i, j);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this._edges(i, j);
    return true;
  }
  /** Distance in cells to the nearest wall or drop, capped at 4. */
  _clear(i, j) { const { w, h } = this, o = i + w * j; if (Number.isNaN(this.y[o])) { this.wall[o] = 0; return; } let d = 4; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const k = Math.max(Math.abs(a), Math.abs(b)); if (!k || k >= d) continue; const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= w || q >= h) { d = k; continue; } const y = this.y[p + w * q]; if (Number.isNaN(y) || Math.abs(y - this.y[o]) > 0.85 * k) d = k; } this.wall[o] = d; }
  _edges(i, j) { const { w, h } = this, o = i + w * j; this.ex[o] = i + 1 < w && this._shut(o, o + 1, i, j, 1, 0) ? 1 : 0; this.ez[o] = j + 1 < h && this._shut(o, o + w, i, j, 0, 1) ? 1 : 0; }
  /** Does a wall stand between two neighbouring cells? Two rays, hip and chest high. */
  _shut(a, b, i, j, di, dj) { if (!this.wall[a] || !this.wall[b] || Math.abs(this.y[a] - this.y[b]) > 0.9) return false; const x = this.x0 + i + 0.5, z = this.z0 + j + 0.5, y = Math.max(this.y[a], this.y[b]); return this.phys.wallBetween(x, y + 0.95, z, x + di, y + 0.95, z + dj) && this.phys.wallBetween(x, y + 1.45, z, x + di, y + 1.45, z + dj); }
  /** Can one go from cell o to its neighbour at (di, dj)? Diagonals need both ways round to be open. */
  _open(o, di, dj) { const { ex, ez, w } = this; if (!ex) return true; if (!dj) return !ex[di > 0 ? o : o - 1]; if (!di) return !ez[dj > 0 ? o : o - w]; const X = di > 0 ? o : o - 1, Z = dj > 0 ? o : o - w; return !ex[X] && !ez[Z] && !ez[Z + di] && !ex[X + w * dj]; }
  /** Re-scan the cells around a point after the level changed there (a pillar fell, or came back). */
  patch(x, z, r = 3) {
    const { w, h } = this, i0 = Math.max(0, Math.floor(x - r) - this.x0), i1 = Math.min(w - 1, Math.floor(x + r) - this.x0), j0 = Math.max(0, Math.floor(z - r) - this.z0), j1 = Math.min(h - 1, Math.floor(z + r) - this.z0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = this.x0 + i + 0.5, pz = this.z0 + j + 0.5, y = this.phys.floor(px, pz, this.top, this.bottom); this.y[i + w * j] = y !== null && !this.inLava(px, y, pz) ? y : NaN; }
    for (let j = Math.max(0, j0 - 3); j <= Math.min(h - 1, j1 + 3); j++) for (let i = Math.max(0, i0 - 3); i <= Math.min(w - 1, i1 + 3); i++) this._clear(i, j);
    for (let j = Math.max(0, j0 - 1); j <= j1; j++) for (let i = Math.max(0, i0 - 1); i <= i1; i++) this._edges(i, j);
  }
  /** Flood fill from the start, ignoring gates: cells that belong to the real level. */
  connect(x, z) { this.update(x, z, [], 2000); this.main = new Uint8Array(this.y.length); for (let i = 0; i < this.main.length; i++) this.main[i] = this.cost[0][i] !== 65535 ? 1 : 0; }
  inLava(x, y, z) { for (const l of this.lava) { if (l.box) { const b = l.box; if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && y < b.max.y + 0.15) return l.kind || 'fire'; } else { const d = Math.hypot(x - l.center.x, z - l.center.z); if (d > l.r0 && d < l.r1 && y < l.y + 0.15) return l.kind || 'fire'; } } return false; }
  idx(x, z) { const i = Math.floor(x) - this.x0, j = Math.floor(z) - this.z0; return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : i + this.w * j; }
  walkable(x, z, big = false) { const o = this.idx(x, z); return o >= 0 && this.wall[o] > (big ? 1 : 0); }
  height(x, z) { const o = this.idx(x, z); return o < 0 ? NaN : this.y[o]; }
  canStep(x0, z0, x1, z1, big) { const a = this.idx(x0, z0), b = this.idx(x1, z1); if (b < 0) return false; if (a === b) return true; if (a >= 0) { const di = (b % this.w) - (a % this.w), dj = ((b / this.w) | 0) - ((a / this.w) | 0); if (Math.abs(di) < 2 && Math.abs(dj) < 2 && !this._open(a, di, dj)) return false; } if (this.wall[b] <= (big ? 1 : 0)) return a >= 0 && this.wall[a] <= (big ? 1 : 0) && this.wall[b] >= this.wall[a] && this.wall[b] > 0; return a < 0 || Number.isNaN(this.y[a]) || Math.abs(this.y[a] - this.y[b]) < 0.9; }
  update(px, pz, gates, max = 170) {
    for (let k = 0; k < 2; k++) { const C = this.cost[k], q = this.q, w = this.w, need = k ? 2 : 1; C.fill(65535); let s = this.idx(px, pz); if (s < 0) continue; if (this.wall[s] < need) { let b = 1e9, bs = -1; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const o = s + i + w * j; if (o >= 0 && o < C.length && this.wall[o] >= need && i * i + j * j < b) { b = i * i + j * j; bs = o; } } if (bs < 0) continue; s = bs; }
      let head = 0, tail = 0; q[tail++] = s; C[s] = 0; const lim = max * 10;
      while (head < tail) { const o = q[head++], c = C[o]; if (c > lim) continue; const y = this.y[o], i = o % w; for (let d = 0; d < 8; d++) { const di = DI[d], dj = DJ[d]; if (i + di < 0 || i + di >= w) continue; const p = o + di + w * dj; if (p < 0 || p >= C.length || this.wall[p] < need || Math.abs(this.y[p] - y) > 0.9) continue; if (d > 3 && (this.wall[o + di] < 1 || this.wall[o + w * dj] < 1)) continue; if (!this._open(o, di, dj)) continue; const nc = c + (d > 3 ? 14 : 10) + (this.wall[p] === need ? 9 : 0); if (nc < C[p] && !this._gated(p, gates)) { C[p] = nc; if (tail < q.length) q[tail++] = p; } } }
    }
  }
  _gated(o, gates) { for (const g of gates) if (!g.isOpen) { const x = this.x0 + (o % this.w) + 0.5, z = this.z0 + ((o / this.w) | 0) + 0.5, b = g.box; if (x > b.min.x - 0.6 && x < b.max.x + 0.6 && z > b.min.z - 0.6 && z < b.max.z + 0.6) return true; } return false; }
  /** Direction to walk toward the player. Writes out.x/out.z, returns path distance in metres (Infinity if unreachable). */
  dir(x, z, big, out) {
    const C = this.cost[big ? 1 : 0], o = this.idx(x, z); out.x = out.z = 0; if (o < 0) return Infinity; let best = C[o], dx = 0, dz = 0; const i = o % this.w;
    for (let d = 0; d < 8; d++) { if (i + DI[d] < 0 || i + DI[d] >= this.w) continue; const p = o + DI[d] + this.w * DJ[d]; if (p < 0 || p >= C.length) continue; const c = C[p]; if (c === 65535 || !this._open(o, DI[d], DJ[d])) continue; if (d > 3 && (this.wall[o + DI[d]] < 1 || this.wall[o + this.w * DJ[d]] < 1)) continue; if (C[o] === 65535 ? c < best : c < C[o]) { const w = C[o] === 65535 ? 1 : (C[o] - c) ** 2; dx += DI[d] * w; dz += DJ[d] * w; } }
    const l = Math.hypot(dx, dz); if (l > 0) { out.x = dx / l; out.z = dz / l; } return C[o] === 65535 ? Infinity : C[o] / 10;
  }
  /** Random reachable point near (x,z) between r0 and r1 metres. */
  near(x, z, r0, r1, big = false, tries = 14) { for (let i = 0; i < tries; i++) { const a = Math.random() * 6.283, r = r0 + Math.random() * (r1 - r0), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, o = this.idx(px, pz); if (o >= 0 && this.wall[o] > (big ? 2 : 1) && this.cost[big ? 1 : 0][o] !== 65535) return { x: px, y: this.y[o], z: pz }; } return null; }
}
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
