// Bakes the interface art. ?job=logo|... shows the result; run.mjs saves it to src/ui/art. See run.mjs.
import * as R from './relief.js';
import { wordmark, cur, mirror } from './wordmark.js';
import { claw, solid, root, rock } from '../geom.js';
import { glyph, layout } from '../font.js';
import { GLYPH } from '../shapes.js';
import { rng } from '../../core/util.js';
const { Field, clamp, mix, sst } = R, q = new URLSearchParams(location.search), OUT = (window.OUT = {});
const show = (name, F, buf, ss = 2) => { const c = R.finish(F, buf, ss); c.title = name; c.style.display = 'block'; document.body.append(c); OUT[name] = c; };
const metal = await R.detail('/tex/mat/metal.webp'), bone = await R.detail('/tex/mat/bone.webp'), stone = await R.detail('/tex/mat/stone.webp');
/** Bevelled, grooved letter profile from edge distance d. All sizes in pixels. */
const carve = (d, { rim, groove, core }) => { const o = new Float32Array(d.length); for (let i = 0; i < d.length; i++) { const v = d[i]; if (v <= 0) continue; o[i] = v < rim ? v * 1.25 : v < rim + groove ? rim * 1.25 - (v - rim) * 1.5 : rim * 1.25 - groove * 1.5 + Math.min(v - rim - groove, core) * 1.15; } return o; };

/** One carved object. set = [{ p: polygons, mat: 'bone'|'iron'|'gold', carve | max, rim }] drawn back to front. */
const object = (name, box, S, set, { shadow = 7, after, lamp } = {}) => {
  const [bx, by, bw, bh] = box, F = new Field(Math.round(bw * S / 2) * 2, Math.round(bh * S / 2) * 2, [S, 0, 0, S, -bx * S, -by * S]), out = new Float32Array(F.n * 4), u = 1 / (300 * S), k = S * 0.4;
  if (shadow) R.paint(out, F.blur(F.mask(set.flatMap((s) => s.p), 2), shadow * S / 2), [0, 0, 0], 0.9);
  for (const s of set) {
    const m = F.mask(s.p), d = F.dist(m), hgt = s.dome ? d.map((v) => { const t = Math.min(1, v / (s.dome * S)); return Math.sqrt(1 - (1 - t) ** 2) * s.dome * S; }) : s.carve ? carve(d, { rim: s.carve[0] * S, groove: s.carve[1] * S, core: s.carve[2] * S }) : d.map((v) => Math.min(v, (s.max || 99) * S)), h = F.blur(s.add ? hgt.map((v, i) => (v > 0 ? v + s.add((i % F.w) / S + bx, ((i / F.w) | 0) / S + by) * S : 0)) : hgt, Math.max(1, 0.35 * S));
    const T = { bone: [0.98, 0.88, 0.75], iron: [0.17, 0.155, 0.155], steel: [0.42, 0.39, 0.37], gold: [0.95, 0.62, 0.26], rock: [0.3, 0.24, 0.22], blood: [0.5, 0.06, 0.035] }[s.mat || 'bone'], B = s.mat === 'bone' ? bone : stone;
    R.paint(out, F.mask(s.p, s.rim ?? 2.2), [0.006, 0.004, 0.005]); R.shade(F, out, m, h, { depth: s.depth || 1, bump: (x, y) => (metal(x * u * 2.2, y * u * 2.2) * 2 + B(x * u * 1.6, y * u * 1.3) * 2.2) * k, bumpK: s.bump ?? 0.6, tint: (x, y) => { const b = 1 + B(x * u * 1.6, y * u * 1.3) * 0.8; return [T[0] * b, T[1] * b, T[2] * b]; }, light: (n, t) => R.studio(n, t, s.floor ?? 0.5), aoR: (s.ao || 4) * S, emit: s.emit && ((x, y, i) => s.emit(x / S + bx, y / S + by, d[i] / S)), gain: s.gain || 1.15 });
  }
  after?.(F, out, S); show(name, F, out); return F;
};

const jobs = {
  glyphs() { this.atlas('glyphs', 3.4, { carve: [2.5, 1.1, 9], rim: 3, bump: 0.55, ao: 3 }); this.atlas('glyphs-s', 1.36, { max: 9, rim: 3.4, bump: 0.15, ao: 4, gain: 1.35, floor: 0.35 }); },
  atlas(name, S, look) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,'!?-:×&/%+", pad = 15, W = 1020, at = {}, ps = []; let x = 0, y = 0; const rowH = 158;
    for (const ch of chars) { const g = glyph(ch, 'head'), w = g.w + pad * 2 + 6; if (x + w > W) { x = 0; y += rowH; } at[ch] = [Math.round(x), y, Math.round(w)]; ps.push(...g.c.map((c) => c.map(([a, b]) => [a + Math.round(x) + pad + 3, b + y + 22]))); x += Math.round(w); }
    const H = y + rowH; window.META = { W, H, pad: pad + 3, top: 22, rowH, at }; object(name, [0, 0, W, H], S, [{ p: ps, ...look }], { shadow: 7 });
  },
  plate() {
    const o = (k, e) => [[[-206 - e, 0], [-186, -30 * k], [-120, -33 * k], [0, -36 * k], [120, -33 * k], [186, -30 * k], [206 + e, 0], [186, 30 * k], [120, 33 * k], [0, 36 * k], [-120, 33 * k], [-186, 30 * k]]], fang = [1, -1].flatMap((s) => [cur([[s * 170, 0, 40], [s * 214, -20, 24], [s * 250, -36, 11], [s * 282, -38, 0]]), cur([[s * 170, 0, 40], [s * 214, 20, 24], [s * 250, 36, 11], [s * 282, 38, 0]]), claw([[s * 190, 0, 26], [s * 236, 0, 14], [s * 300, 0, 0]])]);
    const inner = [[-190, 0], [-172, -20], [0, -25], [172, -20], [190, 0], [172, 20], [0, 25], [-172, 20]];
    const parts = (hot) => [{ p: solid(fang), mat: 'steel', max: 14, ao: 6 }, { p: o(1, 0), mat: 'iron', max: 7, ao: 5, gain: 1.5 }, { p: [inner], mat: 'blood', max: 2.5, bump: hot ? 1.1 : 0.9, rim: 1.4, floor: 0.4, gain: hot ? 1.6 : 0.62, emit: hot ? (x, y, d) => { const c = clamp(0.16 + (y + 25) / 50 * 0.5 + stone(x / 120, y / 120) * 1.1 - Math.min(1, d / 14) * 0.1 - Math.abs(x) / 600); return [c ** 1.4 * 2, c ** 3.2 * 0.75, c ** 6 * 0.2]; } : null }];
    object('plate', [-310, -52, 620, 104], 4, parts(false)); object('plate-hot', [-310, -52, 620, 104], 4, parts(true));
  },
  blade() { const p = solid([claw([[0, 0, 0], [30, 0, 5], [96, 0, 9], [118, 0, 13], [140, 0, 0]]), claw([[104, 0, 8], [96, -9, 5], [82, -16, 0]]), claw([[104, 0, 8], [96, 9, 5], [82, 16, 0]])]); object('blade', [-6, -22, 156, 44], 6, [{ p, mat: 'bone', max: 9, rim: 2 }], { shadow: 4 }); },
  rule() { const p = solid([claw([[-230, 0, 0], [-120, 0, 2.6], [-20, 0, 5], [20, 0, 5], [120, 0, 2.6], [230, 0, 0]]), [[-15, 0], [0, -9], [15, 0], [0, 9]], ...[1, -1].flatMap((s) => [-1, 1].map((t) => claw([[s * 14, 0, 4], [s * 28, t * 5, 3], [s * 44, t * 9, 0]])))]); object('rule', [-236, -15, 472, 30], 6, [{ p, mat: 'bone', max: 6, rim: 1.6 }], { shadow: 4 }); },
  shield() {
    const r = 41, teeth = [], n = 14; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), q = (R0, o) => [c * R0 - s * o, s * R0 + c * o]; teeth.push(claw([[...q(36, -3), 13], [...q(46, 0), 9], [...q(56, 7), 0]])); }
    const disc = [Array.from({ length: 48 }, (_, i) => [Math.cos(i / 48 * 6.2832) * r, Math.sin(i / 48 * 6.2832) * r])], b = 0.2;
    const spiral = (x, y) => { const R0 = Math.hypot(x, y) + 0.5, a = Math.atan2(y, x), t = Math.log(R0 / 3) / b, w = ((t - a) / 6.2832 % 1 + 1) % 1, turn = Math.sin(w * Math.PI), rib = Math.sin((a + w * 0.7) * 26); return turn ** 0.6 * R0 * 0.24 + rib * 0.045 * R0 * turn; };
    object('shield', [-60, -60, 120, 120], 5, [{ p: solid(teeth), mat: 'bone', max: 8, rim: 2 }, { p: disc, mat: 'bone', max: 2, add: spiral, rim: 2.5, bump: 0.35, ao: 3, depth: 1.25, gain: 0.95 }], { shadow: 6, after: (F, out, S) => { const g = F.blur(F.mask([[[-5, 0], [0, -5], [5, 0], [0, 5]]]), 2 * S); R.glow(out, g, [4, 1.1, 0.15], 1); R.paint(out, F.mask([[[-3.4, 0], [0, -3.4], [3.4, 0], [0, 3.4]]]), [7, 4, 1.4]); } });
  },
  meteor() {
    const pts = rock(0, 0, 44, 42, 13, 23, 0.14), r = rng(5), cr = []; for (const a of [0.3, 1.5, 2.6, 3.9, 5.2]) cr.push(...root(Math.cos(a) * 3, Math.sin(a) * 3, a, 52, 7, { seed: a * 10 | 0, split: 3, depth: 2, seg: 8, wig: 0.45 }));
    const facet = [], seeds = Array.from({ length: 15 }, () => [r.range(-40, 40), r.range(-40, 40), r.range(-0.5, 0.5), r.range(-0.5, 0.5), r.range(0, 5)]), add = (x, y) => { let bd = 1e9, b; for (const s of seeds) { const d = (x - s[0]) ** 2 + (y - s[1]) ** 2; if (d < bd) { bd = d; b = s; } } return (x - b[0]) * b[2] + (y - b[1]) * b[3] + b[4]; };
    const cracks = solid([pts], [], false), web = solid(cr); const box = [-60, -60, 120, 120];
    object('meteor', box, 5, [{ p: cracks, mat: 'rock', dome: 40, add, rim: 2.5, gain: 1.25, depth: 0.75, floor: 0.3 }], { shadow: 6, after: (F, out, S) => { const m = F.mask(web), a = F.mask(cracks); R.paint(out, m.map((v, i) => v * a[i]), [0.09, 0.012, 0.006], 0.95); } });
    object('meteor-hot', box, 5, [{ p: cracks, mat: 'rock', dome: 40, add, rim: 0, depth: 0.75, gain: 1.1, emit: (x, y, d) => { const c = clamp(0.62 - d / 44 * 0.45 + stone(x / 90, y / 90) * 0.7); return [c * 2, c ** 2.6 * 1, c ** 5 * 0.3]; } }], { shadow: 0, after: (F, out, S) => { const m = F.mask(web), a = F.mask(cracks), w = m.map((v, i) => v * a[i]); R.glow(out, F.blur(w, 1.6 * S), [4, 1, 0.12], 0.9); R.paint(out, w, [8, 4.4, 1.3]); } });
  },
  frames() {
    const frame = (name, L, h, horn) => { const y = h / 2, body = [[-L - 10, 0], [-L + 4, -y - 5], [0, -y - 6.5], [L - 4, -y - 5], [L + 10, 0], [L - 4, y + 5], [0, y + 6.5], [-L + 4, y + 5]], hole = [[-L, 0], [-L + 9, -y], [L - 9, -y], [L, 0], [L - 9, y], [-L + 9, y]], ex = horn ? [1, -1].flatMap((s) => [cur([[s * (L - 6), 0, 30], [s * (L + 24), -12, 19], [s * (L + 46), -26, 11], [s * (L + 56), -46, 0]]), cur([[s * (L - 6), 0, 26], [s * (L + 26), 11, 15], [s * (L + 52), 16, 8], [s * (L + 80), 12, 0]])]) : [];
      const w = L + (horn ? 92 : 22), H = horn ? 58 : y + 14; object(name, [-w, -H, w * 2, H * 2], 4, [...(horn ? [{ p: solid(ex), mat: 'bone', max: 12 }] : []), { p: solid([body], [hole]), mat: 'steel', max: 5, rim: 1.6, gain: 1.25 }], { shadow: horn ? 7 : 4 }); };
    frame('bar-boss', 290, 15, true); frame('bar-giant', 200, 12, true);
  },
  weapons() { for (const id of ['jawbreaker', 'ribcage', 'extinction']) { const set = [{ p: GLYPH[id](), mat: 'bone', max: 8, rim: 3, gain: 1.35 }]; if (id === 'extinction') set.push({ p: GLYPH.shard(), mat: 'blood', max: 12, rim: 2, gain: 1.8 }, { p: GLYPH.cage(), mat: 'bone', max: 5, rim: 1.5 }); object('w-' + id, [-14, -16, 202, 90], 3, set, { shadow: 6 }); } },
  medal() {
    const n = 22, t = Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832 - Math.PI / 2, k = i % 2 ? 0.62 : 1, q = (R0, o) => [Math.cos(a + o) * R0, Math.sin(a + o) * R0]; return claw([[...q(84, 0), 22], [...q(98, 0.02), 14], [...q(98 + 34 * k, 0.09), 0]]); }), ring = (r, m = 60) => Array.from({ length: m }, (_, i) => [Math.cos(i / m * 6.2832) * r, Math.sin(i / m * 6.2832) * r]);
    object('medal', [-140, -140, 280, 280], 4, [{ p: solid(t), mat: 'bone', max: 12 }, { p: solid([ring(96)], [ring(72)]), mat: 'steel', carve: [4, 2, 8], gain: 1.25 }, { p: [ring(71)], mat: 'iron', max: 3, bump: 1.5, floor: 0.9, gain: 1.2 }], { shadow: 12 });
  },
  extinct() {
    const { items, width } = layout('EXTINCT', { face: 'head', track: 7 }), ps = []; for (const { g, x } of items) ps.push(...g.c.map((c) => c.map(([a, b]) => [a + x, b]))); const cx = width / 2, cuts = [claw([[cx + 74, -40, 0], [cx + 40, 6, 5], [cx + 8, 48, 9], [cx - 16, 84, 6], [cx - 62, 150, 0]]), ...root(cx + 26, 24, 0.25, 90, 3.6, { seed: 4, split: 2, depth: 1, seg: 12 }), ...root(cx - 4, 62, 3.4, 110, 3.8, { seed: 8, split: 2, depth: 1, seg: 12 })];
    object('extinct', [-34, -44, width + 68, 210], 4.4, [{ p: solid([...ps], cuts, true), carve: [2.4, 1.3, 9], mat: 'bone', rim: 3.4, floor: 1.5, gain: 0.92, bump: 0.7 }], { shadow: 12, after: (F, out, S) => { const m = F.mask(solid(cuts)); R.glow(out, F.blur(m, 5 * S), [1.6, 0.05, 0.02], 0.8); R.paint(out, m, [1.5, 0.05, 0.02]); } });
  },
  logo() {
    const S = +(q.get('s') || 2.1), g = wordmark(), [bx, by, bw, bh] = g.box, F = new Field(Math.round(bw * S), Math.round(bh * S), [S, 0, 0, S, -bx * S, -by * S]), N = F.n;
    const all = g.letters.flat(), mL = F.mask(all), dL = F.dist(mL), mO = F.mask(g.orn), dO = F.dist(mO), mS = F.mask(g.spear), dS = F.dist(mS), mB = F.mask(g.bolt), mK = F.mask(g.cracks), mC = F.mask(g.core);
    const hL = F.blur(carve(dL, { rim: 4.6 * S, groove: 2.6 * S, core: 22 * S }), 1), hO = F.blur(dO.map((v) => Math.min(v, 30 * S)), 1), hS = F.blur(dS.map((v) => Math.min(v, 30 * S)), 1);
    const u = 1 / (300 * S), bL = (x, y) => (metal(x * u * 1.7, y * u * 1.7) * 2.6 + bone(x * u * 1.1, y * u * 0.8) * 2.2) * S * 0.4, bO = (x, y) => { const X = Math.abs(x / S + bx), r = Math.hypot(X - 330, (y / S + by - 70) * 1.5), ring = X > 545 ? sst(545, 620, X) * Math.max(-0.55, Math.sin(r / 4.3 + stone(x * u, y * u) * 5)) * 1.3 : 0; return (metal(x * u * 1.4 + 0.3, y * u * 1.4) * 2.6 + stone(x * u, y * u) * 3) * S * 0.5 + ring * S; };
    const tL = (x, y, i) => { const b = 1 + bone(x * u, y * u * 0.7) * 0.7, v = clamp((y / S + by) / 185), rim = dL[i] < 5.4 * S ? 0.9 : 1; return [0.98 * b * rim, mix(0.93, 0.8, v) * b * rim, mix(0.84, 0.62, v) * b * rim]; }, tO = (x, y) => { const X = Math.abs(x / S + bx), b = (1 + metal(x * u, y * u) * 0.9) * (1 + 1.1 * sst(560, 740, X)); return [0.125 * b, 0.112 * b, 0.112 * b]; }, iron = (n, m) => R.studio(n, m, 0.42);
    const heat = (y) => clamp(1 - Math.abs(y / S + by - 100) / 330), glB = F.blur(mB, 5 * S), glK = F.blur(mK, 3 * S), glW = F.blur(mB, 26 * S);
    const contact = (m, r, dy) => { const s = F.blur(m, r), o = new Float32Array(N), k = Math.round(dy) * F.w; for (let i = k; i < N; i++) o[i] = s[i - k]; return o; };
    const comp = (kind) => { const out = new Float32Array(N * 4), lit = kind === 'base' ? R.studio : null;
      if (kind === 'base') {
        const sil = F.mask([...g.orn, ...g.spear, ...all], 3); R.paint(out, F.blur(sil, 20 * S), [0, 0, 0], 0.85); R.paint(out, sil, [0.004, 0.003, 0.004]);
        R.shade(F, out, mO, hO, { bump: bO, tint: tO, light: iron, depth: 0.85, gain: 1.35, aoR: 8 * S, wear: 0.4 }); R.paint(out, contact(mL, 9 * S, 5 * S), [0, 0, 0], 1.1);
        R.shade(F, out, mS, hS, { bump: bO, tint: (x, y) => tO(x, y).map((v) => v * 1.7), light: iron, depth: 0.9, aoR: 6 * S }); R.paint(out, F.mask(all, 4), [0.006, 0.004, 0.005]);
        const em = (x, y, i) => { const a = glK[i] * 0.9 + glB[i] * 0.55; return [a * 2.4, a * 0.42, a * 0.05]; };
        R.shade(F, out, mL, hL, { bump: bL, tint: tL, depth: 1, aoR: 6 * S, emit: em, wear: 1.2 });
        R.glow(out, glW, [2.2, 0.32, 0.03], 0.5); R.paint(out, mK, [2.6, 0.7, 0.08]); R.glow(out, glB, [3, 0.7, 0.08], 0.55); R.paint(out, mB, [4, 1.5, 0.25]); R.paint(out, mC, [9, 7, 3.6]);
      } else if (kind === 'lit') {
        const L = R.lamp(0.75, -0.55, [1.5, 1.35, 1.1]); R.shade(F, out, mO, hO, { bump: bO, tint: (x, y) => [0.4, 0.4, 0.4], light: L, depth: 0.85, wear: 0.2 }); R.shade(F, out, F.mask(all, 0), hL, { bump: bL, tint: () => [1, 1, 1], light: L, aoR: 6 * S, wear: 0.5 });
      } else {
        const em = (x, y, i) => { const d = dL[i] / S, v = clamp((y / S + by + 30) / 240), c = clamp(0.2 + v * 0.38 + (stone(x * u * 1.5, y * u * 1.5) + metal(x * u, y * u)) * 0.8 + sst(6, 22, d) * 0.28 + (d > 4.6 && d < 7.4 ? 0.5 : 0) - (d < 3 ? 0.12 : 0)); return [c ** 1.3 * 3.6, c ** 3 * 1.5, c ** 6 * 0.7]; };
        R.shade(F, out, mL, hL, { bump: bL, tint: () => [0.5, 0.2, 0.08], aoR: 6 * S, emit: em }); R.paint(out, mK, [5, 3, 1]); R.paint(out, mB, [7, 5, 2]); R.paint(out, mC, [9, 8, 5]);
      }
      return out; };
    for (const k of (q.get('k') || 'base,lit,hot').split(',')) show('logo-' + k, F, comp(k));
  },
};
for (const j of (q.get('job') || 'logo').split(',')) jobs[j]();
window.READY = true;
