// The IMPACTOR wordmark: Clawbone letters stretched into a winged silhouette, mirrored thorns and roots, split by a meteor strike.
import { rng, lerp } from '../core/util.js';
import { claw, solid, chip, path, facets, subdivide, root, rock, bbox } from './geom.js';
import { rawGlyph, svgEl, nextId } from './font.js';

const H = 186, GAP = 9, HALF = 452; // letter height, half gap at the strike, half width of the word
const mirror = (ps) => ps.map((p) => p.map(([x, y]) => [-x, y]));
/** Winged envelope: outer letters tower, the centre bites down toward the strike. u = 0 centre .. 1 edge */
const top = (u) => -6 - 78 * u ** 2.1;
const bot = (u) => H + 26 * u ** 2.4 + 46 * Math.exp(-((u / 0.24) ** 2));

let cached = null;
function build() {
  if (cached) return cached;
  const word = (str, side) => { // lays out four letters, then fits them to HALF so both sides weigh the same
    const gs = [...str].map(rawGlyph), tr = side < 0 ? [3, 3, -13, 0] : [-7, 0, 3, 0], tot = gs.reduce((s, g, i) => s + g.w + tr[i], 0), k = HALF / tot; let x = side < 0 ? -GAP - HALF : GAP; const out = [];
    gs.forEach((g, i) => { out.push(g.polys.map((p) => subdivide(p, 22).map(([a, b]) => { const X = x + a * k, u = Math.min(1.1, Math.abs(X) / (HALF + GAP)); return [X, lerp(top(u), bot(u), b / 100)]; }))); x += (g.w + tr[i]) * k; }); return out;
  };
  const L = word('IMPA', -1), R = word('CTOR', 1);
  // Fissure: a jagged bolt from the meteor down through the gap, mirrored on both walls.
  const bolt = [[2, -40, 16], [-10, 0, 13], [9, 34, 10], [-12, 76, 12], [11, 112, 9], [-9, 158, 11], [8, 204, 9], [-3, 240, 7], [0, 318, 0]];
  const cracks = []; for (const s of [-1, 1]) for (const [y, a, l, w, sd] of [[4, 0.05, 66, 5.5, 3], [70, -0.38, 92, 6.5, 11], [152, 0.3, 96, 6.5, 26]]) { const c = root(0, y, a, l, w, { seed: sd, wig: 0.36, split: 1, depth: 1, seg: 17, spread: 0.6 }); cracks.push(...(s > 0 ? c : mirror(c))); }
  const letters = [...L, ...R].map((ps, i) => chip(solid(ps, cracks), i * 5 + 2, { every: 40, depth: 4.2, min: 20 }));

  // Thorns, wings and roots: built for the right side and mirrored.
  const E = HALF + GAP, o = [];
  const thorn = (x, y, dx, dy, w, bend = 0) => o.push(claw([[x - dx * 0.3, y - dy * 0.34, 0], [x, y, w], [x + dx * 0.45 + bend, y + dy * 0.5, w * 0.62], [x + dx, y + dy, 0]]));
  // great horn sweeping off the outer shoulder
  o.push(claw([[E - 60, 40, 40], [E - 14, -30, 44], [E + 30, -84, 34], [E + 42, -152, 21], [E + 20, -226, 0]]));
  o.push(claw([[E - 10, -30, 30], [E + 44, -50, 22], [E + 84, -92, 13], [E + 98, -150, 0]]));
  o.push(claw([[E - 30, 30, 34], [E + 40, 10, 21], [E + 88, -14, 12], [E + 124, -58, 0]]));
  thorn(E + 28, -92, -44, -66, 20); thorn(E + 40, -4, 46, 26, 14); thorn(E + 54, -60, 48, -6, 11); thorn(E + 40, -140, 26, -38, 10);
  // side fangs and lower wing
  o.push(claw([[E - 40, 140, 40], [E + 30, 166, 30], [E + 76, 150, 17], [E + 112, 100, 0]])); thorn(E + 28, 164, 30, 54, 19); thorn(E + 62, 156, 44, 8, 12); thorn(E - 30, 84, 98, -14, 24); thorn(E - 30, 108, 82, 14, 18); thorn(E - 30, 58, 74, -22, 16);
  // spine thorns along the top of the word, rooted behind the letters
  for (const [x, h, w, d] of [[E - 58, 78, 26, -10], [E - 98, 40, 18, 8], [E - 142, 66, 24, -12], [E - 186, 34, 17, 8], [E - 236, 72, 24, -14], [E - 284, 38, 18, -8], [E - 326, 58, 22, -16], [E - 372, 36, 17, -10]]) { const y = top(x / E) + 96; thorn(x, y, d, -h - 96, w, d * -0.4); }
  // root serif: one long root runs under the word to the strike, others hang from the stems
  o.push(claw([[E - 6, 178, 28], [E - 44, 224, 25], [E - 110, 246, 20], [E - 190, 244, 15], [E - 268, 254, 11], [E - 340, 274, 0]]));
  const hang = [[E - 14, 196, 1.35, 122, 19, 5], [E - 62, 226, 1.75, 92, 13, 9], [E - 118, 240, 1.45, 104, 13, 14], [E - 176, 240, 1.8, 70, 11, 23], [E - 226, 244, 1.5, 88, 11, 31], [E - 282, 250, 1.75, 60, 9, 40], [E + 40, 168, 1.1, 74, 12, 47]];
  for (const [x, y, a, l, w, sd] of hang) o.push(...root(x, y, a, l, w, { seed: sd, wig: 0.26, split: 3, depth: 2, seg: 11 }));
  for (const [x, l] of [[E - 40, 60], [E - 148, 78], [E - 250, 50]]) { const y = 236; o.push(claw([[x, y, 11], [x + 1, y + l * 0.6, 4.2], [x, y + l, 6.4], [x, y + l + 9, 0]])); } // drips
  // blades flanking the strike
  thorn(62, 170, -40, 140, 34, 8); thorn(104, 180, -30, 104, 24, 6); thorn(150, 190, -18, 84, 18, 4);
  const orn = solid([...o, ...mirror(o)], [claw(bolt.map(([x, y, w]) => [x, y, w * 2.6]))]);
  const back = solid([...orn.filter((c) => c.length > 2), ...letters.flat()]);

  // Meteor (a faceted boulder lit from its burning underside) and debris
  const MY = -66, mr = rng(41), ring = (n, rx, ry, off, j) => Array.from({ length: n }, (_, i) => { const a = (i + off) / n * Math.PI * 2; return [Math.cos(a) * rx * mr.range(1 - j, 1 + j * 0.4), MY + Math.sin(a) * ry * mr.range(1 - j, 1 + j * 0.4)]; });
  const o1 = ring(14, 60, 54, 0.3, 0.16), o2 = ring(9, 38, 34, 0.1, 0.18), o3 = ring(4, 15, 13, 0.4, 0.3), met = [o1], tris = [];
  const strip = (A, Bn) => { const an = (p) => Math.atan2(p[1] - MY, p[0]), all = [...A.map((p) => [an(p), 0, p]), ...Bn.map((p) => [an(p), 1, p])].sort((p, q) => p[0] - q[0]), n = all.length, last = (i, k) => { for (let j = 0; j < n; j++) { const e = all[(i - j + n * 2) % n]; if (e[1] === k) return e[2]; } }; for (let i = 0; i < n; i++) { const e = all[i], p = all[(i + n - 1) % n]; tris.push([last((i + n - 1) % n, 0), last((i + n - 1) % n, 1), e[2]]); } };
  strip(o1, o2); strip(o2, o3); tris.push(o3);
  const flame = (k, h, sd) => { const r = rng(sd), a = [claw([[0, -50, 70 * k], [r.range(-3, 3), MY - h * 0.45, 48 * k], [0, MY - h, 0]])]; for (const [x, w, y, out] of [[24, 40, 0.74, 1.15], [44, 30, 0.52, 1.25], [60, 20, 0.33, 1.32]]) for (const q of [1, -1]) a.push(claw([[q * x * k * 0.9, -44, w * k], [q * x * k * 1.12, MY - h * y * 0.4, w * k * 0.72], [q * x * out * k, MY - h * y, 0]])); a.push(rock(0, MY + 5, 66 * k, 60 * k, 16, 5, 0.1)); return solid(a); };
  const r = rng(12), debris = []; for (let i = 0; i < 13; i++) { const a = r.range(-1.25, 1.15), d = r.range(66, 150), s = r.range(3, 9) * (1 - d / 260), x = 14 + Math.cos(a) * d * 0.72, y = -66 + Math.sin(a) * d * 0.62; const p = claw([[x, y, s * 1.5], [x + Math.cos(a) * s * 1.6, y + Math.sin(a) * s * 1.6, 0]]); if (y < top(x / E) + 6) debris.push(p, ...mirror([p])); }
  cached = { back, letters, met, tris, fl: [flame(1.3, 206, 2), flame(1.1, 160, 6), flame(0.86, 112, 9)], bolt: solid([claw(bolt)]), boltW: solid([claw(bolt.map(([x, y, w]) => [x, y, w * 0.42]))]), cracks: solid(cracks), debris, box: bbox(back) }; return cached;
}

const stops = (list) => list.map(([o, c, a]) => svgEl('stop', { offset: o, 'stop-color': c, 'stop-opacity': a }));
const lin = (id, x1, y1, x2, y2, list) => svgEl('linearGradient', { id, x1, y1, x2, y2, gradientUnits: 'userSpaceOnUse' }, ...stops(list));
const rad = (id, cx, cy, r, list) => svgEl('radialGradient', { id, cx, cy, r, gradientUnits: 'userSpaceOnUse' }, ...stops(list));

/** logo({ width }) -> <svg>. width in UI units, or null to fill the parent. */
export function logo({ width = null, cls = '' } = {}) {
  const g = build(), b = [g.box[0] - 40, -290, g.box[2] - g.box[0] + 80, g.box[3] + 316], id = nextId('lg'), u = (n) => `url(#${id}${n})`;
  const svg = svgEl('svg', { viewBox: b.map((v) => v.toFixed(0)).join(' '), class: `logo ${cls}`, role: 'img', 'aria-label': 'IMPACTOR' });
  if (width) svg.style.cssText = `width:calc(var(--u,1px)*${width});height:calc(var(--u,1px)*${width * b[3] / b[2]})`;
  const S = [['#fff4d6', '#f6cf8c', '#ffb257', '#8f2a10'], ['#ffe9bd', '#dfae6e', '#c25a22', '#54100a'], ['#e3bd82', '#a96a3c', '#8a2a10', '#360806'], ['#8c5530', '#6a2c18', '#4d0f08', '#200404'], ['#4a2014', '#30100b', '#210606', '#120203']];
  const defs = svgEl('defs', {},
    ...S.map((c, i) => lin(`${id}s${i}`, 0, -70, 0, 236, [[0, c[0]], [0.4, c[1]], [0.74, c[2]], [1, c[3]]])),
    rad(id + 'edge', 0, 40, 620, [[0, '#fff0b8'], [0.1, '#ffb23c'], [0.34, '#ff5a14'], [0.68, '#c3140a'], [1, '#5d0806']]),
    rad(id + 'body', 0, 60, 600, [[0, '#6a1208'], [0.35, '#2c0705'], [1, '#0d0304']]),
    rad(id + 'halo', 0, -20, 268, [[0, '#ff8a2a', 0.75], [0.3, '#ff4a08', 0.32], [1, '#c3140a', 0]]),
    lin(id + 'f0', 0, -270, 0, -60, [[0, '#c3140a', 0.0], [0.35, '#e02a08', 0.85], [1, '#ff5a14']]), lin(id + 'f1', 0, -230, 0, -60, [[0, '#ff5a14', 0.2], [0.4, '#ff7a1c'], [1, '#ffb545']]), lin(id + 'f2', 0, -190, 0, -60, [[0, '#ffb545', 0.3], [0.5, '#ffd27a'], [1, '#fff4d0']]),
    lin(id + 'bolt', 0, -40, 0, 290, [[0, '#fff8df'], [0.45, '#ffe08a'], [0.75, '#ff8a24'], [1, '#e02a08']]),
    svgEl('filter', { id: id + 'blur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, svgEl('feGaussianBlur', { stdDeviation: 9 })),
    svgEl('filter', { id: id + 'blur2', x: '-200%', y: '-20%', width: '500%', height: '140%' }, svgEl('feGaussianBlur', { stdDeviation: 7 })));
  svg.append(defs);
  const P = (c, a) => svgEl('path', { d: path(c), ...a });
  svg.append(P(g.back, { fill: '#ff4a08', stroke: '#ff3a08', 'stroke-width': 8, opacity: 0.62, filter: u('blur') }));
  svg.append(svgEl('circle', { cx: 0, cy: -20, r: 268, fill: u('halo'), class: 'lg-halo' }));
  const fl = svgEl('g', { class: 'lg-flame' }); g.fl.forEach((f, i) => fl.append(P(f, { fill: u('f' + i) }))); svg.append(fl);
  // silhouette: molten rim, black body
  svg.append(P(g.back, { fill: 'none', stroke: u('edge'), 'stroke-width': 6.5, 'stroke-linejoin': 'miter', 'stroke-miterlimit': 5 }), P(g.back, { fill: u('body') }));
  svg.append(P(g.back, { fill: 'none', stroke: '#0a0203', 'stroke-width': 2.2, opacity: 0.8 }));
  // strike light
  svg.append(P(g.bolt, { fill: '#ff6a14', filter: u('blur2'), stroke: '#ff6a14', 'stroke-width': 13, class: 'lg-heat' }), P(g.cracks, { fill: u('bolt'), stroke: '#ff5a14', 'stroke-width': 2.4 }));
  // carved letters
  const all = g.letters.flat(); svg.append(P(all, { fill: '#0a0203', stroke: '#0a0203', 'stroke-width': 13, 'stroke-linejoin': 'miter', 'stroke-miterlimit': 3 }));
  svg.append(P(g.cracks, { fill: u('bolt') }));
  svg.append(P(all, { fill: u('edge'), stroke: u('edge'), 'stroke-width': 3.6 }));
  const clip = svgEl('clipPath', { id: id + 'c' }, P(all, {})); defs.append(clip); svg.append(P(all, { fill: u('s1') }));
  const fg = svgEl('g', { 'clip-path': u('c') }); facets(all, 7.5, 5).forEach((d, i) => d && fg.append(svgEl('path', { d, fill: u('s' + (4 - i)) }))); svg.append(fg);
  svg.append(P(g.bolt, { fill: u('bolt'), stroke: '#ff6a14', 'stroke-width': 3 }), P(g.boltW, { fill: '#fffbe8' }));
  // meteor
  svg.append(P(g.debris, { fill: u('edge') }), P(g.met, { fill: '#ffcf6a', stroke: '#ffcf6a', 'stroke-width': 7, 'stroke-linejoin': 'round' }));
  const ramp = ['#0f0403', '#1c0706', '#2f0b08', '#54140a', '#96280c', '#e2560f', '#ffa02c', '#ffdc84'];
  for (const t of g.tris) { const x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3 + 66, v = Math.min(7, Math.max(0, Math.round(2.4 + y / 54 * 4.2 + Math.abs(x) / 60 * 1.2 + Math.sin(x * 3.7 + y * 5.1) * 0.9))); svg.append(svgEl('path', { d: path([t]), fill: ramp[v], stroke: ramp[v], 'stroke-width': 0.6 })); }
  return svg;
}
