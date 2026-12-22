// Collision mesh: walkable floors as single sheets, props and walls as closed solids standing on them. Nothing overhangs, so a downward ray always finds the floor first.
import * as THREE from 'three';
import { L, craterY, cliffPath, SLUMPS, SLUMP_RUN, PERCHES, PERCH, COURT_WALLS, FEET, BASINS, BASTIONS, PILLARS, GUARDS, URNS, FALLEN, TERRACES, PIT_COVER, SUMMIT_PILLARS, CRATER_LOGS, polar, courtY } from './layout.js';

class Col {
  constructor() { this.p = []; this.i = []; this.props = []; }
  v(x, y, z) { this.p.push(x, y, z); return this.p.length / 3 - 1; }
  /** Counter-clockwise seen from the outside. Points are [x,y,z]. */
  quad(a, b, c, d) { const k = [a, b, c, d].map((q) => this.v(...q)); this.i.push(k[0], k[1], k[2], k[0], k[2], k[3]); }
  tri(a, b, c) { this.i.push(this.v(...a), this.v(...b), this.v(...c)); }
  /** Horizontal or sloping rectangle, y given per z edge. */
  floor(x0, x1, zS, zN, yS, yN = yS) { this.quad([x0, yS, zS], [x1, yS, zS], [x1, yN, zN], [x0, yN, zN]); }
  box(cx, cz, hx, hz, y0, y1, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), P = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]); this.solid(P, y0, y1);
  }
  prism(cx, cz, r, y0, y1, n = 8, phase = 0) { const P = []; for (let i = 0; i < n; i++) { const a = phase + (i / n) * Math.PI * 2; P.push([cx + Math.sin(a) * r, cz + Math.cos(a) * r]); } this.solid(P, y0, y1); }
  /** Convex footprint, counter-clockwise seen from above. */
  solid(P, y0, y1) { const n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); } for (let i = 1; i < n - 1; i++) this.tri([P[0][0], y1, P[0][1]], [P[i][0], y1, P[i][1]], [P[i + 1][0], y1, P[i + 1][1]]); }
  /** Thick wall along a polyline. The play space is on the RIGHT when walking along it (flip = left). y0 may be a function(x,z). */
  wall(pts, y0, y1, th = 2, flip = false) {
    const n = pts.length, Y = typeof y0 === 'function' ? y0 : () => y0, out = [];
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(n - 1, i + 1)]; let ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz) || 1, lv = Math.hypot(vx, vz) || 1; ux /= lu; uz /= lu; vx /= lv; vz /= lv; if (i === 0) { ux = vx; uz = vz; } if (i === n - 1) { vx = ux; vz = uz; }
      let nx = uz + vz, nz = -(ux + vx); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const cosH = Math.max(0.5, nx * uz - nz * ux), s = (flip ? -1 : 1) * (th / cosH); out.push([b[0] + nx * s, b[1] + nz * s]); }
    const q = (a, b, c, d) => (flip ? this.quad(b, a, d, c) : this.quad(a, b, c, d));
    for (let i = 0; i < n - 1; i++) { const a = pts[i], b = pts[i + 1], c = out[i + 1], d = out[i], ya = Y(a[0], a[1]), yb = Y(b[0], b[1]);
      q([a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); q([b[0], yb, b[1]], [a[0], ya, a[1]], [d[0], ya, d[1]], [c[0], yb, c[1]]); q([a[0], y1, a[1]], [b[0], y1, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]); q([c[0], yb, c[1]], [d[0], ya, d[1]], [d[0], y1, d[1]], [c[0], y1, c[1]]); }
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.userData.props = this.props; return g; }
}

export function buildCollision() {
  const c = new Col(), W = 14; // boundary walls are taller than any jump
  // Crater: 1.5 m height grid cut off by the cliffs.
  const N = 37, s = 1.5, x0 = -27.75, z0 = L.exitZ, id = [];
  for (let j = 0; j <= 34; j++) for (let i = 0; i <= N; i++) { const x = x0 + i * s, z = z0 + j * s; id.push(c.v(x, craterY(x, z), z)); }
  for (let j = 0; j < 34; j++) for (let i = 0; i < N; i++) { const a = id[j * (N + 1) + i], b = a + 1, d = a + N + 1, e = d + 1; c.i.push(a, d, b, b, d, e); }
  for (const q of CRATER_LOGS) c.box(q.x, q.z, 0.95, q.len / 2, -3.2, craterY(q.x, q.z) + 1.75, -q.a);
  // Cliffs around crater and canal, one continuous wall per side.
  for (const sd of [-1, 1]) c.wall(cliffPath(sd), (x, z) => (z > L.exitZ - 0.1 ? -3.2 : L.canal.floor), W, 3, sd > 0);
  // Causeway deck, its flanks, and the lava bed on both sides with walk-out slumps.
  const K = L.canal; c.floor(-6, 6, L.exitZ, L.court.z0, 0);
  for (const sd of [-1, 1]) {
    const cuts = SLUMPS.filter((q) => q[0] === sd).sort((a, b) => b[1] - a[1]); let z = K.z0; const X = (a, b) => (sd > 0 ? [a, b] : [-b, -a]);
    const side = (zs, zn) => { if (sd > 0) c.quad([6, K.floor, zs], [6, K.floor, zn], [6, 0, zn], [6, 0, zs]); else c.quad([-6, K.floor, zn], [-6, K.floor, zs], [-6, 0, zs], [-6, 0, zn]); };
    for (const [, cz, hw] of cuts) { side(z, cz + hw); c.floor(...X(6, K.x), z, cz + hw, K.floor); const e = 6 + SLUMP_RUN;
      c.floor(...X(e, K.x), cz + hw, cz - hw, K.floor);
      const A = [sd * 6, 0], B = [sd * e, K.floor]; const S = cz + hw, M = cz - hw;
      if (sd > 0) { c.quad([A[0], A[1], S], [B[0], B[1], S], [B[0], B[1], M], [A[0], A[1], M]); c.tri([6, K.floor, S], [e, K.floor, S], [6, 0, S]); c.tri([e, K.floor, M], [6, K.floor, M], [6, 0, M]); }
      else { c.quad([B[0], B[1], S], [A[0], A[1], S], [A[0], A[1], M], [B[0], B[1], M]); c.tri([-e, K.floor, S], [-6, K.floor, S], [-6, 0, S]); c.tri([-6, K.floor, M], [-e, K.floor, M], [-6, 0, M]); }
      z = cz - hw; }
    side(z, K.z1); c.floor(...X(6, K.x), z, K.z1, K.floor);
    // Kerb: low broken parapet, open at the slumps.
    let k = K.z0; for (const [, cz, hw] of [...cuts, [0, K.z1 - 0.01, 0]]) { const a = k, b = cz + hw; c.box(sd * 5.7, (a + b) / 2, 0.3, (a - b) / 2, 0, 1); k = cz - hw; }
  }
  for (const [x, z] of PERCHES) c.box(x, z, PERCH.h, PERCH.h, K.floor, PERCH.y);
  arena(c, W);
  // Passage down into the pit, meeting its rim along the arc.
  const P = L.pit, pz = P.z, arc = (x, r) => Math.sqrt(r * r - x * x);
  c.floor(-6, 6, L.pass.z0, L.pass.z1, 0, L.pass.y);
  const ringR = [P.out, P.l1, P.l0, P.plateauR], ringY = [P.y, P.lavaFloor, P.lavaFloor, P.plateauY], off = (r) => Math.asin(P.bridge / r);
  const pt = (a, r, y) => [Math.sin(a) * r, y, pz + Math.cos(a) * r], SEG = 7;
  for (let k = 0; k < 4; k++) {
    const A = (u, r) => { const a0 = k * Math.PI / 2 + off(r), a1 = (k + 1) * Math.PI / 2 - off(r); return a0 + (a1 - a0) * u; };
    for (let i = 0; i < SEG; i++) { const u = i / SEG, v = (i + 1) / SEG;
      for (let q = 0; q < 3; q++) c.quad(pt(A(u, ringR[q]), ringR[q], ringY[q]), pt(A(v, ringR[q]), ringR[q], ringY[q]), pt(A(v, ringR[q + 1]), ringR[q + 1], ringY[q + 1]), pt(A(u, ringR[q + 1]), ringR[q + 1], ringY[q + 1]));
      c.tri(pt(A(u, P.plateauR), P.plateauR, P.plateauY), pt(A(v, P.plateauR), P.plateauR, P.plateauY), [0, P.plateauY, pz]); }
    // Bridge k: parallel sides at +-3.5 m, arcs at both ends.
    const co = Math.cos(k * Math.PI / 2), si = Math.sin(k * Math.PI / 2), B = (x, r, y) => { const d = arc(x, r); return [x * co + d * si, y, pz - x * si + d * co]; }, bw = P.bridge;
    for (const [u, v] of [[-bw, 0], [0, bw]]) { c.quad(B(u, P.out, P.y), B(v, P.out, P.y), B(v, P.plateauR, P.plateauY), B(u, P.plateauR, P.plateauY)); c.tri(B(u, P.plateauR, P.plateauY), B(v, P.plateauR, P.plateauY), [0, P.plateauY, pz]); }
    const deck = (r) => P.y + (P.plateauY - P.y) * ((arc(bw, P.out) - arc(bw, r)) / (arc(bw, P.out) - arc(bw, P.plateauR)));
    for (const x of [-bw, bw]) for (let q = 0; q < 3; q++) { const a = B(x, ringR[q], ringY[q]), b = B(x, ringR[q + 1], ringY[q + 1]), d = B(x, ringR[q + 1], deck(ringR[q + 1])), e = B(x, ringR[q], deck(ringR[q])); if (x > 0) c.quad(a, b, d, e); else c.quad(b, a, e, d); }
  }
  // Outer lane: shares the ring's inner nodes, reaches just behind the wall, and is squared off at the two doorways.
  const S = L.stair, lane = []; for (let k = 0; k < 4; k++) { const o = off(P.out), b = k * Math.PI / 2; lane.push([b, k, 0]); for (let i = 0; i <= SEG; i++) lane.push([b + o + (Math.PI / 2 - 2 * o) * (i / SEG), k, i === 0 ? 1 : i === SEG ? -1 : 9]); }
  const rim = lane.map(([a, k, e]) => { const kk = e === -1 ? (k + 1) % 4 : k; if (e !== 9 && kk === 0) return [e * 6, L.pass.z1]; if (e !== 9 && kk === 2) return [-e * S.halfW, S.z0]; return [Math.sin(a) * 27.6, pz + Math.cos(a) * 27.6]; });
  for (let i = 0; i < lane.length; i++) { const j = (i + 1) % lane.length; c.quad([rim[i][0], P.y, rim[i][1]], [rim[j][0], P.y, rim[j][1]], pt(lane[j][0], P.out, P.y), pt(lane[i][0], P.out, P.y)); }
  for (const sd of [-1, 1]) { const wallPts = [[sd * 6, L.pass.z1 + 0.4], [sd * 6, L.pass.z1]]; for (let d = 14; d <= 162; d += 4) { const [x, z] = polar(pz, P.r, d); if (z < L.pass.z1 - 0.2 && z > S.z0 + 0.2) wallPts.push([sd * x, z]); } wallPts.push([sd * 8, S.z0], [sd * S.halfW, S.foot]); c.wall(wallPts, P.y - 0.5, W - 2, 1.6, sd > 0); }
  for (const q of PIT_COVER) { const [x, z] = polar(pz, q.r, q.a); c.box(x, z, q.w / 2, q.t / 2, q.r < 12 ? P.plateauY : P.y, (q.r < 12 ? P.plateauY : P.y) + q.h, (q.a * Math.PI) / 180); }
  // Ascent: ramps under the visual steps.
  const w = S.halfW; c.floor(-w, w, S.z0, S.foot, S.y0); c.floor(-w, w, S.foot, S.l1, S.y0, S.yMid); c.floor(-w, w, S.l1, S.l2, S.yMid); c.floor(-w, w, S.l2, S.top, S.yMid, S.yTop); c.floor(-w, w, S.top, L.summit.entryZ, S.yTop);
  // Summit: a disc whose south side is cut flat where the stairs arrive.
  const M = L.summit, ex = M.entryX, sum = []; const aE = Math.asin(ex / M.r); const SN = 44; for (let i = 0; i <= SN; i++) { const a = aE + (Math.PI * 2 - 2 * aE) * (i / SN); sum.push([Math.sin(a) * M.r, M.z + Math.cos(a) * M.r]); }
  for (let i = 0; i < SN; i++) c.tri([sum[i][0], M.y, sum[i][1]], [sum[i + 1][0], M.y, sum[i + 1][1]], [0, M.y, M.z]); c.tri([sum[SN][0], M.y, sum[SN][1]], [sum[0][0], M.y, sum[0][1]], [0, M.y, M.z]);
  c.wall([[w, S.foot], [w, S.l1], [w, S.l2], [w, S.top], [w, M.entryZ], ...sum.slice(1, SN), [-w, M.entryZ], [-w, S.top], [-w, S.l2], [-w, S.l1], [-w, S.foot]], (x, z) => (z < S.top + 0.1 ? M.y - 0.5 : z < S.l1 + 0.1 ? S.yMid - 0.5 : S.y0 - 0.5), M.y + 10, 1.6, true);
  for (const p of SUMMIT_PILLARS) c.prism(p.x, p.z, p.r, M.y, M.y + p.h, 8, Math.PI / 8);
  return c.geometry();
}
/** The arena: bowl and ring built once for the south-east quarter and mirrored, then the side strips with their terraces. Breakable props come last; their vertex ranges go to geometry.userData.props. */
function arena(c, W) {
  const C = L.court, B = C.bowl, K = L.canal, r = B.r, y = B.y, w = B.rw, i = r - B.rl, e = r * (Math.SQRT2 - 1), m = r * Math.SQRT2 - i, t = C.tx, ft = t - C.sl, h = C.half, k = C.cut, Y = C.ty, z2 = h - k;
  const quarter = (sx, sz) => { const put = (...P) => { const q = P.map(([a, b, d]) => [a * sx, b, C.c + d * sz]); if (sx * sz < 0) q.reverse(); for (let n = 1; n < q.length - 1; n++) c.tri(q[0], q[n], q[n + 1]); }; return { put, flat: (fy, ...P) => put(...P.map(([a, d]) => [a, fy, d])) }; };
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const { put, flat } = quarter(sx, sz);
    flat(y, [0, i], [i, i], [i, 0], [0, 0]); flat(y, [w, r], [e, r], [m, i], [w, i]); flat(y, [i, i], [m, i], [r, e], [r, w], [i, w]);
    put([0, 0, r], [w, 0, r], [w, y, i], [0, y, i]); put([i, y, w], [r, 0, w], [r, 0, 0], [i, y, 0]); put([w, y, r], [w, y, i], [w, 0, r]); put([i, y, w], [r, y, w], [r, 0, w]);
    put([e, y, r], [w, y, r], [w, 0, r], [e, 0, r]); put([r, y, e], [e, y, r], [e, 0, r], [r, 0, e]); put([r, y, w], [r, y, e], [r, 0, e], [r, 0, w]);
    flat(0, [0, z2], [t, z2], [t, r], [0, r]); flat(0, [0, h], [h - k, h], [h, h - k], [0, h - k]); flat(0, [e, r], [t, r], [t, e], [r, e]); flat(0, [r, e], [t, e], [t, w], [r, w]); flat(0, [r, w], [ft, w], [ft, 0], [r, 0]);
    if (TERRACES[sx < 0 ? 0 : 1].stair) { put([ft, 0, w], [t, Y, w], [t, Y, 0], [ft, 0, 0]); put([ft, 0, w], [t, 0, w], [t, Y, w]); } else flat(0, [ft, w], [t, w], [t, 0], [ft, 0]);
  }
  for (const { s, a, b, stair } of TERRACES) {
    const { put, flat } = quarter(s, 1), a2 = a - C.tr, b2 = b + C.tr; flat(Y, [t, b], [h, b], [h, a], [t, a]); put([t, 0, b2], [h, 0, b2], [h, Y, b], [t, Y, b]); put([t, Y, a], [h, Y, a], [h, 0, a2], [t, 0, a2]); if (b2 < z2 - 0.01) flat(0, [t, z2], [h, z2], [h, b2], [t, b2]); if (a2 > 0.01 - z2) flat(0, [t, a2], [h, a2], [h, -z2], [t, -z2]);
    for (const [p, q] of stair ? [[C.sw, b], [a, -C.sw]] : [[a, b]]) put([t, 0, p], [t, 0, q], [t, Y, q], [t, Y, p]); put([t, 0, b], [t, 0, b2], [t, Y, b]); put([t, 0, a2], [t, 0, a], [t, Y, a]);
  }
  for (const s of [-1, 1]) c.wall([[s * 25, K.z1], [s * 6, K.z1], [s * 6, C.z0], [s * (h - k), C.z0], [s * h, C.z0 - k], [s * h, C.z1 + k], [s * (h - k), C.z1], [s * 6, C.z1], [s * 6, L.pass.z1 + 0.01]], (x, z) => (z > C.z0 + 1 ? K.floor : z < C.z1 - 1 ? L.pass.y - 0.5 : 0), W, 1.6, s > 0);
  for (const q of FEET) { c.box(q.x, C.c + q.z, q.hx, q.hz, 0, q.y); c.box(q.x, C.c + q.z - 3.6, q.hx - 0.9, q.hz - 3.6, 0, W); }
  for (const q of [...BASINS, ...BASTIONS]) c.box(q.x, C.c + q.z, q.hx, q.hz, 0, q.y);
  for (const q of [...COURT_WALLS, FALLEN]) c.box(q.x, C.c + q.z, q.w / 2, q.t / 2, courtY(q.x, q.z), courtY(q.x, q.z) + q.h, q.rot);
  for (const q of PILLARS) c.box(q.x, C.c + q.z, 1.5, 1.5, 0, 0.35);
  for (const q of [...PILLARS, ...GUARDS, ...URNS]) { const a = c.p.length / 3, fy = courtY(q.x, q.z); c.prism(q.x, C.c + q.z, q.r, fy, fy + q.h, 8, Math.PI / 8); c.props.push([a, c.p.length / 3 - a]); }
}
