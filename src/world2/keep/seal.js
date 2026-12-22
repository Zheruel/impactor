// The edge of the playable temple. Last step of the collision: tall fences along the outline of every open area, thick lids over the vault, a slab under the hall. Nothing here is drawn.
// Up to the top of the visible wall a fence is solid; above that it is a double row of slats 0.3 m apart, which stops bodies and lets shots into the sky pass.
import { C, foot, brokenEdge } from './layout.js';
const TOP = 62, THIN = 0.012;
/** pts: [[x, z], ...]. Solid from y0 to y1, slats from there to the sky. */
function edge(col, pts, y0, y1) {
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.3)), dx = ((bx - ax) / l) * THIN, dz = ((bz - az) / l) * THIN; if (y1 > y0) col.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]);
    // two rows, the second one a hand behind the gaps of the first: a body midway between two slats would be pushed from both sides at once and slip through
    for (let k = 0; k <= n * 2; k++) { const t = Math.min(1, k / (n * 2)), o = k & 1 ? 0.14 : 0, x = ax + (bx - ax) * t - (dz / THIN) * o, z = az + (bz - az) * t + (dx / THIN) * o; col.quad([x, y1 - 0.05, z], [x + dx, y1 - 0.05, z + dz], [x + dx, TOP, z + dz], [x, TOP, z]); } }
}
const slab = (col, x0, x1, y0, y1, z0, z1) => col.block((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
export function seal(col) {
  // the Jaws: four walls; the two doorways and the crawl in the west stay open below
  edge(col, [[61, -353], [61, -430]], -4, 10); edge(col, [[-61, -430], [-61, -353]], 4.3, 10); for (const s of [-1, 1]) { edge(col, [[s * 5.4, -353], [s * 61, -353]], -4, 9.6); edge(col, [[s * 61, -430], [s * 37, -430], [s * 37, -430.78], [s * 5.4, -430.78]], -4, 9.6); } for (const z of [-353, -430.78]) edge(col, [[-5.4, z], [5.4, z]], 9.6, 10);
  // the Hall: solid ground under every room and passage
  slab(col, -36, 36, -3, -0.04, -507.9, -434);
  // the Vault: a thick lid, with the shaft of the stair left open, and the lintel at its foot
  for (const [x0, x1, z0, z1] of [[-44, -5.7, -556, -512.4], [5.7, 44, -556, -512.4], [-5.8, 5.8, -556, -525.2]]) slab(col, x0, x1, -1.95, 1.4, z0, z1); slab(col, -7, 7, -1.45, 4.6, -525.4, -523.95); slab(col, 33, 43, -0.95, 1.4, -562.3, -554.6);
  // the Terraces: outline of the platforms, bridges and the river between them; the tower in the south west stays outside
  edge(col, [[-51, -566], [-51, -556], [-34, -556], [-34, -563], [33.5, -563], [33.5, -562.4], [41.5, -562.4], [41.5, -550], [59.8, -550], [59.8, -551.05], [70, -551.05], [70, -600], [67.8, -600]], 1.5, 12.9);
  { const P = [[59.8, -549.9], [70.1, -549.9], [70.1, -551.05], [59.8, -551.05]]; col.prism(P, 11.7, 14.9, { top: false }); col.quad(...[...P].reverse().map(([x, z]) => [x, 13.2, z])); } // the blind strip behind the lookout: closed, with no headroom for the navigation grid
  edge(col, [[67.8, -600], [67.8, -603.8], [56, -603.8], [56, -606.5], [49.5, -606.5], [49.5, -600], [34, -600], [34, -598], [11, -598], [11, -600], [4.1, -600]], -14, 12.9); edge(col, [[-4.1, -600], [-11, -600], [-11, -598], [-34, -598], [-34, -600], [-62, -600], [-62, -566], [-51, -566]], -14, 12.9);
  slab(col, 33.4, 41.6, 12.9, 14.9, -562.42, -560.3); // the top of the wall over the vault's exit is closed as high as a leap onto its kerb, whatever stones lie there
  // the bed of the river of fire, a hand below its surface: whoever falls in is thrown back from there. Under the bridges it is filled up to the deck
  slab(col, 27, 33.7, 4.6, 6.08, -587, -563); slab(col, -34, 20, 4.6, 6.08, -584, -570); slab(col, 11, 20, 4.6, 6.08, -587, -584); slab(col, 11, 34, 4.6, 9.7, -598, -587);
  for (let x = -34; x < -11; x++) { const e = Math.min(-588, brokenEdge(x), brokenEdge(x + 1)) - 0.15; slab(col, x, x + 1, 4.6, 11.8, -598, e); slab(col, x, x + 1, 4.6, 6.08, e, -584); }
  // the Crater: along the foot of the cliff, open where the passage comes in
  { const g = Math.PI / 2, h = Math.asin(4.2 / 34.8), n = 72, L = []; for (let i = 0; i <= n; i++) { const a = g + h + ((Math.PI * 2 - 2 * h) * i) / n, R = foot(a) + 0.28; L.push([Math.cos(a) * R, C.z + Math.sin(a) * R]); } edge(col, L, C.y - 7, C.y + 8); edge(col, [L[n], L[0]], C.y + 9.2, C.y + 9.6);
    const at = ([a, R]) => [Math.cos(a) * R, C.z + Math.sin(a) * R]; for (const P of [[[0.74, 32], [0.86, 30.8], [0.96, 28.7], [1.03, 29.2], [1.14, 31.2], [1.14, 36.5], [0.74, 36.5]], [[3.42, 32.5], [3.56, 31], [3.75, 32.5], [3.75, 37], [3.42, 37]]]) col.prism(P.map(at), C.y - 0.3, TOP); } // the blind corners behind the great stones are filled
}
