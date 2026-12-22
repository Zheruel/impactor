// Flora and corruption kit. API in docs/JUNGLE.md; sizes in sizes.js. Everything here is placed first and built once by finish().
//   await loadFlora(ctx); ctx.flora.tree('giant', x, y, z, { corrupt: 0.2 }); ...; ctx.flora.finish();
import * as THREE from 'three';
import { Shape } from '../shape.js';
import { Batcher, mat4 } from '../kit.js';
import { painted, G } from '../../render/materials.js';
import { clamp, noise3 as noise, rng } from '../../core/util.js';
import { TREE, PLANT } from './sizes.js';
import { treeCollision } from './collide.js';
import { loadTextures, leafMaterial, woodMaterial, depthMaterial, W, SKYL, measureSky } from './mats.js';
import { Geo, add3, curve, norm3, p3, cross3 } from './geo.js';
import { growTree, PROTO, sprig, strand } from './grow.js';
import { growPlant, SPEC } from './plants.js';
import { Trees, Plants, Statics } from './pool.js';
import { buildFlesh, crackMaterial, Cracks } from './hell.js';
import { AIR, Air, fallsMaterial, sheet, sheetMesh } from './falls.js';
import { bakeImpostors } from './impostor.js';
import { groundSampler } from './sample.js';
export { TREE, PLANT };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

export async function loadFlora(ctx) {
  if (ctx.flora) return ctx.flora; const { E, root } = ctx, tex = (measureSky(E.renderer, E.env || E.scene.environment), await loadTextures(E)), protos = new Map(), models = new Map(), trees = new Trees(root), plants = new Plants(root), stat = new Statics(root), cracks = new Cracks(root), air = new Air(), rocks = new Batcher(root, ctx.mats), water = { p: [], n: [], u: [], f: [], i: [] }, fire = { p: [], n: [], u: [], f: [], i: [] };
  ctx.mats.def('floraCrust', () => painted({ tex: 'soil', scale: 0.5, color: 0x6e5d4e, bump: 1.6, wet: 0.12, rough: 1 }));
  const own = []; // index ranges of the kit's own collision, which is not ground
  let n = 0, built = false, gust = 0, calm = 0, slab = new Shape(); const sheets = [], times = {}, nearest = { x: 0, z: 0 };
  const proto = (kind, seed) => { const L = PROTO[kind], s = L[Math.abs(Math.floor(seed)) % L.length], k = `${kind}${s}`; if (!protos.has(k)) { const t = performance.now(); protos.set(k, growTree(kind, s)); times[k] = Math.round(performance.now() - t); } return protos.get(k); };
  const flora = {
    TREE, PLANT, times,
    /** Ground height (x, z) => y or null, used by trees that get no ground of their own. Without it the solid level under the tree is sampled. */ ground: null,
    /** Adds a tree and its solid shape. h, r: real height and trunk radius. seed also picks the model. heat 0..1: embers in the bark (default for 'charred'). ground: (x, z) => height under this tree: roots and foot follow it. Returns { kind, x, y, z, h, r, yaw }. */
    tree(kind, x, y, z, { h, r, yaw = 0, seed = ++n, corrupt = 0, collide = true, tilt = 0, heat = kind === 'charred' ? 0.8 : 0, ground = null } = {}) {
      const D = TREE[kind]; if (!D) throw new Error(`flora: no tree ${kind}`); h ??= D.h * (0.86 + 0.26 * hash(x, z)); r ??= D.r * (0.85 + 0.35 * hash(z, x)); const P = proto(kind, seed), a = h / P.h, b = r / P.r, lying = kind === 'fallen', m = mat4(x, y - (lying ? 0.1 : 0.12), z, tilt, yaw, 0, lying ? [a, b, b] : [b, a, b]);
      // the crown follows the height, not the girth
      const k = lying ? b : (a + b) / 2; trees.add(P, m, clamp(kind === 'charred' ? Math.max(corrupt, 0.92) : corrupt), hash(x + 3, z), heat, clamp(k, 0.5, 1.6), ground, r); if (collide) { const i0 = ctx.col.idx.length; treeCollision(ctx.col, kind, x, y, z, h, r, yaw, P.seed); own.push(i0, ctx.col.idx.length); } return { kind, x, y, z, h, r, yaw };
    },
    /** n: surface normal, for plants on slopes, logs and walls. far: multiplies the view distance. */
    plant(kind, x, y, z, { s = 1, yaw = hash(x, z) * 6.283, corrupt = 0, n: nrm = null, far = 1, seed } = {}) {
      const S = SPEC[kind]; if (!S) throw new Error(`flora: no plant ${kind}`); const v = Math.floor((seed ?? hash(z + 9, x) * 97) % S.v), K = plants.kind(kind, v, () => { const k = `${kind}${v}`; if (!models.has(k)) models.set(k, growPlant(kind, v)); return models.get(k); }); let nx = 0, nz = 0; if (nrm) { const q = norm3(p3(nrm)); nx = q[0]; nz = q[2]; const l = Math.hypot(nx, nz); if (l > 0.999) { nx *= 0.999 / l; nz *= 0.999 / l; } } K.add(x, y, z, s, yaw, clamp(corrupt), hash(x, z + 5), nx, nz, far);
    },
    /** kinds: ['fern', ...] or { fern: 3, grass: 5 } weights. y may return null to skip a spot. slope: tilt plants with the ground. Returns how many were placed. */
    scatter({ kinds, area = () => 1, y = () => 0, bounds, spacing = 1.5, corrupt = () => 0, seed = 1, scale = [0.75, 1.3], slope = true, far = 1 }) {
      const q = rng(seed * 31 + 7), [x0, x1, z0, z1] = bounds, list = Object.entries(Array.isArray(kinds) ? Object.fromEntries(kinds.map((k) => [k, 1])) : kinds), sum = list.reduce((a, k) => a + k[1], 0); let c = 0;
      for (let z = z0; z < z1; z += spacing) for (let x = x0; x < x1; x += spacing) { const px = x + q() * spacing, pz = z + q() * spacing, d = area(px, pz); if (q() >= d) continue; let w = q() * sum, k = 0; while (k < list.length - 1 && (w -= list[k][1]) > 0) k++; const py = y(px, pz); if (py === null || py === undefined || Number.isNaN(py)) continue; let nrm = null; if (slope) { const a = y(px + 0.4, pz), b = y(px, pz + 0.4); if (a !== null && b !== null) { const sx = clamp((py - a) / 0.4, -0.8, 0.8), sz = clamp((py - b) / 0.4, -0.8, 0.8); if (Math.abs(sx) + Math.abs(sz) > 0.03) nrm = norm3([sx * 0.7, 1, sz * 0.7]); } } flora.plant(list[k][0], px, py - 0.02, pz, { s: q.range(scale[0], scale[1]), yaw: q() * 6.283, corrupt: clamp(corrupt(px, pz)), n: nrm, far, seed: q() * 97 }); c++; } return c;
    },
    /** to: a point, or a number of metres to hang straight down. leaves 0..1. r: thickness. */
    vine(a, b, { sag = 0.6, leaves = 0.5, corrupt = 0, r = 0.03, seed = ++n } = {}) {
      a = p3(a); const hang = typeof b === 'number', q = rng(seed * 3 + 1); if (hang) b = [a[0] + q.range(-0.06, 0.06) * b, a[1] - b, a[2] + q.range(-0.06, 0.06) * b]; b = p3(b); const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), pts = [], wob = Math.min(0.4, L * 0.04); for (let i = 0; i <= 9; i++) { const t = i / 9, k = Math.sin(t * Math.PI) * wob; pts.push([a[0] + (b[0] - a[0]) * t + q.range(-1, 1) * k, a[1] + (b[1] - a[1]) * t - (hang ? 0 : sag * 4 * t * (1 - t)), a[2] + (b[2] - a[2]) * t + q.range(-1, 1) * k]); }
      const sw = hang ? (t) => t * t * Math.min(0.7, L * 0.07) : (t) => Math.sin(t * Math.PI) * Math.min(0.4, L * 0.03), g = new Geo(true); g.corrupt = corrupt; // a hanging liana thins out and drops thinner runners of uneven length
      if (hang && L > 1.5) for (let i = 0; i < (r > 0.05 ? 3 : 2); i++) { const t0 = q.range(0, 0.45), l = L * q.range(0.18, 0.75), p = curve(pts, t0), d = [q.range(-0.35, 0.35), q.range(-0.35, 0.35)], Q = [p, [p[0] + d[0] * 0.7, p[1] - l * 0.3, p[2] + d[1] * 0.7], [p[0] + d[0] * 1.2, p[1] - l * 0.68, p[2] + d[1]], [p[0] + d[0], p[1] - l, p[2] + d[1] * 1.3]]; g.tube(Q, [r * 0.55, r * 0.4, r * 0.08], { sides: 3, segs: Math.max(4, Math.round(l * 1.2)), col: () => [0.55, corrupt > 0.4 ? 0 : 0.4, corrupt > 0.75 ? 0.8 : 0], sway: (t) => sw(Math.min(1, t0 + (t * l) / L)) }); }
      g.tube(pts, hang ? (t) => r * (1.25 - 1.1 * t ** 1.5) * (1 + 0.25 * Math.sin(t * L * 2.3 + seed)) : [r * 1.2, r, r * 1.1], { sides: r > 0.08 ? 6 : 4, segs: Math.min(24, Math.max(6, Math.round(L * 1.4))), shape: r > 0.06 ? (u, t) => 1 + 0.2 * Math.sin(t * L * 5 + u) : null, col: () => [0.6, corrupt > 0.4 ? 0 : 0.42, corrupt > 0.75 ? 0.8 : 0], sway: sw }); stat.add('wood', g, 85);
      if (leaves > 0) { const f = new Geo(true); f.corrupt = corrupt; const c = Math.round(L * leaves * 4), gap = q() * 9; for (let i = 0; i < c; i++) { const t = 0.02 + 0.95 * q(); if (noise(t * L * 0.7 + gap, seed * 1.7) + 0.35 < q() * 0.9) continue; const a = q() * 6.283; sprig(f, q, curve(pts, t), [Math.cos(a), 0, Math.sin(a)], q.range(0.13, 0.4), 0.7, () => sw(t)); }
        // tresses of moss, longest where the liana hangs lowest
        for (let i = 0; i < L * leaves * (hang ? 0.6 : 1.4); i++) { const t = hang ? 0.85 * q() ** 1.4 : 0.04 + 0.92 * q(); strand(f, q, curve(pts, t), q.range(0.25, 1.1) + (q() < 0.2 ? q.range(0.4, 1.2) : 0), 2, 0.95, 1, () => sw(t)); }
        stat.add('leaf', f, 60); }
    },
    /** Big roots over ground or stone. radii: number or list along the root. forks: side roots. collide: solid. */
    root(points, radii = [0.4, 0.05], { corrupt = 0, collide = false, forks = 1, moss = 0.7, seed = ++n } = {}) {
      const P = points.map(p3), q = rng(seed * 5 + 2), g = new Geo(true), R = Array.isArray(radii) ? radii : [radii, radii * 0.6, radii * 0.15], rad = (t) => { const f = t * (R.length - 1), k = Math.min(R.length - 2, Math.floor(f)); return R[k] + (R[k + 1] - R[k]) * (f - k); }; let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); g.corrupt = corrupt;
      const col = () => [0.82, moss, 0]; g.tube(P, rad, { sides: 9, segs: Math.min(48, Math.max(7, Math.round(len * 1.8))), flat: 0.92, shape: (u, t) => 1 + 0.17 * noise(Math.cos(u) * 1.5 + seed, t * len * 0.8, Math.sin(u) * 1.5) + 0.07 * Math.cos(u * 3 + t * len * 0.7), col });
      // strands that twist over the main root and make it gnarled
      if (R[0] > 0.12) for (let i = 0; i < 3; i++) { const ph = i * 2.1 + q(), tw = q.range(-1, 1) * len * 0.35, Q = []; for (let k = 0; k <= 10; k++) { const t = 0.02 + 0.9 * (k / 10) * q.range(0.97, 1), c = curve(P, t), e = curve(P, Math.min(1, t + 0.03)), d = norm3([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), s = norm3(cross3(d, [0, 1, 0])), u = cross3(s, d), a = ph + tw * t + 0.5 * Math.sin(t * 9 + i), o = rad(t) * 0.86; Q.push([0, 1, 2].map((j) => c[j] + (s[j] * Math.cos(a) + u[j] * Math.sin(a)) * o)); } const r0 = q.range(0.22, 0.42); g.tube(Q, (t) => rad(t * 0.9) * r0 * (1.1 - 0.5 * t) + 0.01, { sides: 5, segs: Math.min(28, Math.max(7, Math.round(len * 1.5))), col: () => [0.74, moss, 0] }); }
      for (let i = 0; i < Math.round(len * 0.32 * forks); i++) { const t = q.range(0.12, 0.8), c = curve(P, t), e = curve(P, Math.min(1, t + 0.03)), d = norm3([e[0] - c[0], e[1] - c[1], e[2] - c[2]]), s = norm3(cross3(d, [0, 1, 0])), sg = q.sign(), r0 = rad(t), L = r0 * q.range(4, 9), f = (k, sd) => [0, 1, 2].map((j) => c[j] + d[j] * L * k + s[j] * sg * L * sd); const a = f(0.05, 0.02), b = f(0.35, 0.22), m = f(0.75, 0.42), z = f(1.1, 0.8); b[1] -= r0 * 0.35; m[1] -= r0 * 0.7; z[1] -= r0 * 1.15; g.tube([a, b, m, z], [r0 * 0.5, r0 * 0.34, r0 * 0.2, 0.012], { sides: 6, segs: 10, col }); }
      stat.add('wood', g, 130, true); const i0 = ctx.col.idx?.length; if (collide) for (let i = 0; i < P.length - 1; i++) { const k = (rad(i / (P.length - 1)) + rad((i + 1) / (P.length - 1))) / 2; if (k > 0.12) ctx.col.beam(P[i], P[i + 1], k * 0.95, 6); } if (collide) own.push(i0, ctx.col.idx.length);
    },
    /** points: cord bundle along a line, or { p, n, r }: a mass gripping a surface. r (cords), strands, sacs, sheets (torn webs), wrap (radius of the trunk it grips), spread. */
    flesh(at, o = {}) { const f = buildFlesh(at, { seed: ++n, ...o }); stat.add('wood', f.wood, 95, true); stat.add('leaf', f.leaf, 70); },
    /** Returns the sampled line. heat 0..1. branches, crust, scorch: amounts, 0 switches them off. light: real light. flames: small fires in it. smoke: wisps. y: (x, z) => ground height, so it follows the terrain. */
    crack(points, { width = 0.6, depth = 0, heat = 1, light = 1, flames = 0, smoke = 1, ...o } = {}) {
      const L = cracks.add(points, { width, depth, heat, seed: ++n, ...o }, slab), len = L.at(-1).t; if (slab.count > 4000) { rocks.add(slab.done(), 'floraCrust', null, { far: 110, shadow: false }); slab = new Shape(); }
      for (let d = 1.2; d < len; d += 5) { const s = L[Math.min(L.length - 1, Math.round((d / len) * (L.length - 1)))]; if (light > 0 && heat > 0.2) ctx.fires.add(s.x, s.y + 0.15, s.z, { size: 0.24 + width * 0.26, light: 0.15 * heat * light, flame: hash(s.x, s.z) < flames * heat, color: 0xff7436, range: 6 + width * 6 }); if (smoke > 0) { air.add(s.x, s.y + 0.3, s.z, { size: 1.7 + width, rise: 0.5, life: 5, color: [0.8, 0.72, 0.68], alpha: 0.024 * smoke, spread: 0.7, glow: 0.3 * heat, n: 3 }); air.add(s.x, s.y + 0.1, s.z, { size: 0.035, rise: 1.1, life: 3, color: [1, 0.36, 0.06], alpha: 1, spread: 1.6, spark: true, n: 7 }); } } return L;
    },
    /** x, y, z: middle of the lip. The sheet falls h metres and faces +Z turned by yaw. Returns where it lands. */
    falls({ x, y, z, w = 4, h = 8, yaw = 0, lava = false, pool = true, mist = 1, light = 1, push }) {
      const at = sheet(lava ? fire : water, { x, y, z, w, h, yaw, lava, pool, seed: ++n, push: push ?? (lava ? 0.25 : 0.55) }), [a, b, c] = at; sheets.push({ x, y, z, lava });
      if (lava) { ctx.fires.add(a, b + 0.8, c, { size: 1 + w * 0.3, light: 1.1 * light, flame: false, color: 0xff5a18, range: 14 + h }); ctx.fires.add(x + Math.sin(yaw) * 1.5, y - h * 0.45, z + Math.cos(yaw) * 1.5, { size: 1 + h * 0.08, light: 0.8 * light, flame: false, color: 0xff6a20, range: 12 + h }); air.add(a, b, c, { size: 2 + w * 0.5, rise: 1.2, life: 5, color: [0.5, 0.42, 0.4], alpha: 0.4 * mist, spread: w * 0.5, glow: 0.9, n: 7 }); air.add(a, b + 0.3, c, { size: 0.05, rise: 2, life: 3, color: [1, 0.4, 0.07], alpha: 1, spread: w * 0.8, spark: true, n: 26 }); }
      else { const k = Math.min(3, 0.6 + h * 0.1); air.add(a, b, c, { size: 1.4 * k + w * 0.35, rise: 0.35 * k, life: 4.5, color: [1.5, 1.55, 1.6], alpha: 0.34 * mist, spread: w * 0.55, n: Math.round(8 + w * 1.5) }); air.add(a + Math.sin(yaw) * 2, b, c + Math.cos(yaw) * 2, { size: 3 * k, rise: 0.25, life: 8, color: [1.3, 1.35, 1.4], alpha: 0.17 * mist, spread: w, n: 7 }); }
      return { x: a, y: b, z: c };
    },
    /** Loose mist, steam, smoke or sparks (one draw for all). */ air: (x, y, z, o) => air.add(x, y, z, o),
    /** A gust through every plant, k 0..1. Lightning sets one off by itself. */ gust(k = 1) { gust = Math.max(gust, k); },
    async finish() { if (built) return; built = true; const t = performance.now(), mk = (leaf) => { const mat = leaf ? leafMaterial('STATIC', { flut: 0.035, loss: 0.5 }) : woodMaterial('STATIC'); return { mat, dep: depthMaterial('STATIC', leaf, mat) }; };
      const sample = flora.ground || groundSampler(ctx.col, trees.list, own); times.ground = Math.round(performance.now() - t); const imp = bakeImpostors(E, root, protos, new Set(trees.list.filter((o) => o.corrupt > 0.6).map((o) => o.proto))); times.far = Math.round(performance.now() - t) - times.ground; trees.finish(imp, sample); plants.finish(); stat.finish({ wood: mk(false), leaf: mk(true) }); if (slab.count) rocks.add(slab.done(), 'floraCrust', null, { far: 110, shadow: false }); rocks.finish(); const cm = crackMaterial(tex.lava); cracks.finish(cm); fogged.push(cm);
      if (water.i.length) { const m = fallsMaterial(tex.fall, tex.lava, false); const o = sheetMesh(water, m, 3); o.frustumCulled = false; o.name = 'flora:falls'; root.add(o); fogged.push(m); } if (fire.i.length) { const m = fallsMaterial(tex.fall, tex.lava, true); const o = sheetMesh(fire, m, 3); o.frustumCulled = false; o.name = 'flora:lava falls'; root.add(o); fogged.push(m); } const am = air.finish(root); if (am) fogged.push(am.material); times.finish = Math.round(performance.now() - t); flora.update(0, 0, E.camera.position, true); },
    /** Runs by itself through ctx.onUpdate. Allocates about 8 KB per call while the view moves. */
    update(dt, time, p, force = false) { if (!built) return; const ei = E.scene.environmentIntensity; calm = calm ? calm + (ei - calm) * Math.min(1, dt * 0.8) : ei; if (calm > 0 && ei > calm * 1.25) gust = Math.max(gust, 0.9); gust = Math.max(0, gust - dt * 0.28); const v = W.uWind.value; v.z = 0.75 + 0.25 * Math.sin(time * 0.13) + 0.2 * G.uRain.value; SKYL.uEnv.value = ei; v.w += (gust - v.w) * Math.min(1, dt * 1.6);
      const f = E.scene.fog, c = f?.color; if (c) { AIR.uLight.value.setRGB(c.r * 5 + 0.05, c.g * 5 + 0.055, c.b * 5 + 0.06); for (let i = 0; i < fogged.length; i++) { const u = fogged[i].uniforms; if (u.uLight && u.uLight !== AIR.uLight) u.uLight.value.copy(AIR.uLight.value); } }
      trees.update(p, force, dt); plants.update(p, E.camera, force); stat.update(p); rocks.cull(p); },
    stats: () => ({ tris: Object.fromEntries([...protos].map(([k, p]) => [k, [...p.wood, ...(p.leaf || []), ...(p.flesh || [])].map((g) => g.index.count / 3)])), trees: trees.n || 0, plants: plants.count, protos: protos.size, models: models.size, statics: stat.meshes.length, times }),
    set quality(k) { plants.scale = 0.6 + 0.4 * k; trees.lod = [20 * k, 40 * k, 72 * k]; trees.last.set(1e9, 0, 0); plants.pos.set(1e9, 0, 0); }, trees, plants,
  }; const fogged = []; ctx.onUpdate((dt, time, p) => flora.update(dt, time, p)); ctx.flora = flora; return flora;
}
