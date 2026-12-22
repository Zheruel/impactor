// Height of roots a player can walk through: the highest point of every fin outside the solid shape, per tree model. Usage: node tools/flora/roots.mjs [largest scale of the trunk radius, default 1.2]
import { TREE } from '../../src/world2/flora/sizes.js';
import { FOOT, ridges } from '../../src/world2/flora/collide.js';
import { buttresses, station } from '../../src/world2/flora/trunk.js';
import { rng } from '../../src/core/util.js';
const K = +(process.argv[2] || 1.2), OPT = { giant: {}, strangler: { high: 2.2, thin: 0.13, reach: [2, 3.4] } };
for (const [kind, seeds] of [['giant', [1, 4, 6, 9]], ['strangler', [3, 8]]]) for (const seed of seeds) {
  const D = TREE[kind], r = D.r, rid = ridges(kind, seed), beams = rid.map((g) => { const R = r * D.spread * g.k, c = Math.cos(g.a), s = Math.sin(g.a); return [[c * r * 0.72, r * 1.9, s * r * 0.72], [c * R * 1.2, r * 0.02, s * R * 1.2]]; });
  // several random streams: the real one runs on from the limbs
  let worst = 0, at = 0, over = 0, n = 0; for (let t = 0; t < 12; t++) for (const f of buttresses(rng(seed * 97 + 13 + t * 7), r, D, rid, OPT[kind])) for (let i = 0; i <= 60; i++) { const { p: [x, y, z] } = station(f, i / 60), d = Math.hypot(x, z); if (d < r * 1.05 || y < 0.05) continue; n++;
    const hid = d < r * FOOT + 0.35 || beams.some(([a, b]) => { const u = [0, 1, 2].map((j) => b[j] - a[j]), L = u.reduce((s, v) => s + v * v, 0); let k = ((x - a[0]) * u[0] + (z - a[2]) * u[2]) / (u[0] * u[0] + u[2] * u[2]); k = Math.max(0, Math.min(1, k)); void L; return Math.hypot(x - a[0] - u[0] * k, z - a[2] - u[2] * k) < r * 0.26 + 0.35; }); // 0.35: the player's own radius
    if (hid) continue; if (y * K > 0.4) over++; if (y > worst) { worst = y; at = d; } }
  console.log(`${kind} ${seed}: open root up to ${(worst * K).toFixed(2)} m at ${(at * K).toFixed(1)} m from the middle, ${((over / n) * 100).toFixed(1)} % of the root line over 0.4 m`);
}
