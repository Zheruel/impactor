// CLAWBONE: the IMPACTOR display typeface. Every glyph is a handful of tapered claws and split bones on a 100-unit cap height.
import { claw, solid, chip, path, facets, move, bbox } from './geom.js';

const C = (...p) => claw(p);
/** Upright bone. h = head style, f = foot style. */
function B(x, w = 21, { t = 0, b = 100, h = 'spur', f = 'fang' } = {}) {
  const r = x + w, p = [];
  if (h === 'spur') p.push([x - 8, t + 1], [x + w * 0.4, t + 5], [x + w * 0.62, t - 5], [r + 1, t + 3]);
  else if (h === 'both') p.push([x - 9, t + 1], [x + w * 0.3, t + 6], [x + w * 0.52, t - 5], [x + w * 0.74, t + 5], [r + 9, t + 1]);
  else if (h === 'right') p.push([x - 1, t + 4], [x + w * 0.4, t - 5], [x + w * 0.62, t + 5], [r + 8, t]);
  else p.push([x - 1, t + 6], [x + w * 0.5, t - 4], [r + 1, t + 2]);
  const lo = Math.max(t + 20, b - 16); p.push([r - 0.5, t + 15], [r - 2.5, (t + b) / 2], [r - 0.5, lo]);
  if (f === 'fang') p.push([r + 7, b + 1], [x + w * 0.62, b - 4], [x + w * 0.34, b + 8], [x + 0.5, b - 8]);
  else if (f === 'both') p.push([r + 9, b], [x + w * 0.7, b - 5], [x + w * 0.45, b + 6], [x + w * 0.25, b - 4], [x - 9, b + 1]);
  else if (f === 'point') p.push([x + w * 0.42, b + 9], [x + 1, b - 14]);
  else p.push([r + 1, b - 2], [x + w * 0.45, b + 5], [x - 1, b - 3]);
  p.push([x + 0.5, lo - 4], [x + 2.5, (t + b) / 2 - 4], [x + 0.5, t + 14]);
  return p;
}
const flip = (polys, w) => polys.map((p) => p.map(([x, y]) => [w - x, 100 - y]));

const BOWL_P = C([10, 6, 11], [42, 5, 15], [61, 19, 20], [59, 40, 20], [41, 56, 14], [17, 60, 0]);
const CRES = [[70, 25, 0], [59, 8, 14], [37, 4, 16], [18, 19, 20], [12, 49, 22], [17, 79, 21], [37, 96, 16], [57, 92, 12], [72, 75, 0]];
const RING = [C([56, -1, 0], [35, 5, 15], [17, 21, 20], [11, 50, 22], [17, 79, 20], [35, 95, 15], [50, 102, 0]), C([28, -3, 0], [46, 5, 14], [65, 21, 20], [71, 50, 22], [65, 79, 20], [46, 95, 15], [26, 103, 0])];
const SIX = [C([60, 6, 0], [42, 5, 14], [22, 21, 19], [12, 52, 21], [15, 79, 20], [33, 96, 15], [51, 86, 18], [55, 68, 19], [42, 53, 14], [18, 58, 0])];

/** Raw polygons per character: [advance width, polygons] */
const G = {
  A: [76, [C([46, -5, 6], [33, 34, 15], [18, 74, 18], [0, 103, 0]), C([35, -9, 0], [42, 14, 19], [54, 58, 23], [63, 86, 22], [80, 102, 0]), C([8, 74, 0], [28, 69, 13], [58, 64, 12])]],
  B: [74, [B(6, 21, { f: 'cut' }), C([12, 6, 11], [42, 5, 14], [57, 17, 18], [54, 35, 18], [38, 47, 11], [20, 51, 4]), C([20, 47, 4], [43, 51, 13], [62, 65, 19], [60, 84, 20], [43, 96, 15], [12, 95, 11])]],
  C: [74, [claw(CRES)]],
  D: [82, [B(6, 21, { f: 'cut' }), C([10, 6, 11], [38, 5, 15], [61, 20, 20], [69, 50, 22], [61, 80, 20], [37, 96, 15], [10, 95, 11])]],
  E: [68, [B(6, 21, { f: 'cut' }), C([14, 8, 15], [50, 7, 14], [66, 21, 0]), C([14, 51, 12], [40, 49, 13], [57, 43, 0]), C([12, 93, 14], [48, 93, 15], [70, 76, 0])]],
  F: [64, [B(6, 21), C([14, 8, 15], [50, 7, 14], [66, 22, 0]), C([14, 53, 13], [38, 51, 13], [56, 44, 0])]],
  G: [80, [claw([...CRES.slice(0, 7), [54, 92, 12], [64, 82, 5]]), C([36, 57, 0], [50, 54, 13], [74, 52, 14]), C([65, 47, 17], [65, 72, 19], [69, 104, 0])]],
  H: [80, [B(6, 21), B(53, 21, { h: 'right' }), C([10, 57, 13], [40, 51, 14], [66, 45, 12])]],
  I: [38, [B(8, 22, { h: 'both', f: 'both' })]],
  J: [62, [B(34, 21, { b: 80, h: 'spur', f: 'cut' }), C([44, 66, 20], [41, 83, 20], [27, 96, 15], [11, 89, 10], [0, 69, 0])]],
  K: [76, [B(6, 21), C([74, -6, 0], [56, 11, 16], [39, 38, 17], [22, 60, 11]), C([28, 45, 8], [42, 61, 21], [58, 86, 20], [80, 103, 0])]],
  L: [64, [B(6, 21, { f: 'cut' }), C([12, 92, 16], [44, 93, 15], [66, 74, 0])]],
  M: [100, [B(6, 18), B(75, 21, { h: 'right' }), C([10, 1, 9], [27, 25, 20], [50, 82, 0]), C([90, 1, 9], [73, 25, 17], [49, 84, 0])]],
  N: [84, [B(6, 18), B(60, 18, { h: 'right', f: 'cut' }), C([10, 0, 9], [28, 24, 22], [55, 72, 22], [72, 106, 0])]],
  O: [82, RING],
  P: [70, [B(6, 21, { f: 'point' }), BOWL_P]],
  Q: [84, [...RING, C([36, 62, 0], [54, 80, 16], [70, 97, 14], [92, 108, 0])]],
  R: [78, [B(6, 21), BOWL_P, C([26, 48, 8], [42, 65, 20], [57, 88, 20], [80, 103, 0])]],
  S: [70, [C([67, 23, 0], [55, 6, 13], [35, 4, 15], [17, 15, 19], [16, 32, 20], [35, 46, 20], [53, 60, 20], [55, 80, 20], [38, 96, 16], [18, 95, 13], [0, 76, 0])]],
  T: [74, [B(26, 22, { h: 'cut', f: 'point' }), C([-2, 25, 0], [9, 9, 14], [37, 7, 16], [65, 9, 14], [76, 25, 0])]],
  U: [82, [B(6, 21, { b: 86, f: 'cut' }), B(56, 20, { h: 'right', f: 'fang' }), C([17, 68, 19], [22, 84, 19], [39, 97, 15], [57, 86, 11], [66, 66, 4])]],
  V: [74, [C([3, -6, 9], [13, 9, 21], [23, 44, 22], [34, 78, 19], [40, 109, 0]), C([80, -5, 0], [64, 10, 16], [53, 46, 16], [44, 78, 15], [39, 109, 0]), [[-7, 0], [16, 3], [10, 15]]]],
  W: [106, [C([3, -6, 9], [12, 10, 19], [20, 48, 20], [32, 105, 0]), C([54, 6, 9], [47, 40, 16], [31, 106, 0]), C([45, -6, 0], [56, 14, 19], [64, 50, 20], [75, 105, 0]), C([111, -5, 0], [97, 10, 15], [88, 48, 16], [74, 106, 0]), [[-7, 0], [15, 3], [9, 15]]]],
  X: [76, [C([-3, -4, 0], [15, 11, 21], [35, 45, 22], [56, 82, 21], [80, 103, 0]), C([77, -6, 0], [60, 12, 16], [38, 50, 15], [19, 84, 16], [-3, 104, 0])]],
  Y: [74, [C([-3, -4, 0], [13, 9, 21], [28, 38, 21], [38, 58, 14]), C([77, -6, 0], [60, 11, 16], [46, 38, 16], [34, 60, 12]), B(27, 21, { t: 44, h: 'cut', f: 'point' })]],
  Z: [70, [C([0, 25, 0], [10, 9, 14], [58, 8, 15]), C([64, 2, 12], [42, 44, 20], [15, 95, 15]), C([8, 93, 14], [50, 93, 15], [72, 75, 0])]],
  0: [66, [C([46, -1, 0], [30, 5, 13], [15, 21, 18], [11, 50, 21], [15, 79, 18], [30, 95, 13], [42, 102, 0]), C([20, -2, 0], [36, 5, 13], [51, 21, 19], [55, 50, 21], [51, 79, 19], [36, 95, 13], [22, 102, 0])]],
  1: [66, [B(25, 22, { h: 'cut', f: 'both' }), C([2, 32, 0], [15, 19, 13], [34, 5, 13])]],
  2: [66, [C([2, 30, 0], [13, 10, 14], [33, 4, 16], [51, 17, 20], [48, 38, 20], [30, 63, 18], [10, 93, 13]), C([5, 93, 13], [44, 93, 15], [66, 75, 0])]],
  3: [66, [C([2, 23, 0], [14, 7, 14], [35, 4, 16], [51, 17, 19], [46, 37, 17], [20, 50, 0]), C([18, 45, 0], [42, 52, 16], [55, 70, 20], [47, 90, 18], [27, 97, 15], [0, 78, 0])]],
  4: [66, [C([44, -8, 0], [35, 20, 16], [19, 48, 15], [4, 70, 9]), C([0, 71, 9], [34, 70, 15], [68, 61, 0]), B(34, 20, { t: 22, h: 'cut', f: 'point' })]],
  5: [66, [C([10, 9, 16], [42, 9, 15], [63, -1, 0]), C([18, 5, 16], [15, 28, 16], [12, 50, 12]), C([9, 47, 9], [34, 43, 15], [53, 58, 20], [51, 80, 20], [34, 96, 15], [15, 94, 13], [-1, 75, 0])]],
  6: [66, SIX],
  7: [66, [C([0, 27, 0], [9, 9, 14], [54, 8, 16]), C([61, 1, 10], [47, 36, 19], [34, 72, 20], [25, 109, 0])]],
  8: [66, [C([33, 47, 13], [15, 34, 17], [15, 17, 17], [33, 5, 14], [50, 17, 18], [50, 34, 18], [33, 47, 13]), C([33, 47, 13], [12, 62, 19], [13, 84, 19], [33, 96, 14], [54, 84, 20], [54, 62, 20], [33, 47, 13])]],
  9: [66, flip(SIX, 67)],
  '.': [28, [[[4, 88], [14, 78], [25, 86], [22, 98], [12, 103], [5, 98]]]],
  ',': [28, [C([15, 78, 14], [16, 92, 15], [4, 116, 0])]],
  ':': [28, [[[5, 34], [14, 25], [24, 33], [21, 44], [12, 48], [5, 43]], [[4, 86], [14, 77], [25, 85], [22, 96], [12, 101], [5, 96]]]],
  ';': [28, [[[5, 34], [14, 25], [24, 33], [21, 44], [12, 48], [5, 43]], C([15, 76, 14], [16, 90, 15], [4, 114, 0])]],
  '!': [32, [[[3, 1], [14, 5], [18, -7], [28, 2], [24, 34], [17, 70], [11, 40]], [[6, 88], [15, 78], [26, 86], [23, 98], [13, 103], [7, 98]]]],
  '?': [64, [C([2, 28, 0], [13, 9, 14], [33, 4, 16], [51, 17, 20], [47, 38, 20], [32, 52, 18], [29, 72, 0]), [[19, 88], [29, 78], [40, 86], [37, 98], [27, 103], [20, 98]]]],
  "'": [24, [C([14, -4, 14], [13, 10, 13], [7, 36, 0])]],
  '"': [46, [C([14, -4, 14], [13, 10, 13], [7, 36, 0]), C([36, -4, 14], [35, 10, 13], [29, 36, 0])]],
  '-': [48, [C([0, 58, 0], [12, 52, 14], [34, 49, 13], [50, 42, 0])]],
  '+': [62, [C([-1, 58, 0], [14, 54, 14], [46, 50, 13], [63, 42, 0]), C([27, 18, 0], [32, 34, 14], [32, 66, 14], [37, 90, 0])]],
  '/': [54, [C([56, -8, 0], [44, 14, 16], [14, 82, 16], [-2, 110, 0])]],
  '\\': [54, [C([-2, -8, 0], [10, 14, 16], [40, 82, 16], [56, 110, 0])]],
  '(': [40, [C([42, -8, 0], [22, 14, 15], [13, 50, 19], [22, 86, 15], [42, 108, 0])]],
  ')': [40, [C([-2, -8, 0], [18, 14, 15], [27, 50, 19], [18, 86, 15], [-2, 108, 0])]],
  '[': [40, [B(8, 17, { h: 'cut', f: 'cut' }), C([12, 6, 13], [26, 6, 13], [40, 1, 0]), C([12, 94, 13], [26, 94, 13], [40, 99, 0])]],
  ']': [40, [B(15, 17, { h: 'cut', f: 'cut' }), C([28, 6, 13], [14, 6, 13], [0, 1, 0]), C([28, 94, 13], [14, 94, 13], [0, 99, 0])]],
  '%': [86, [C([72, -8, 0], [62, 14, 14], [26, 84, 14], [12, 110, 0]), C([22, 40, 8], [8, 28, 12], [9, 10, 12], [22, 2, 9], [35, 12, 12], [35, 28, 12], [22, 40, 8]), C([64, 98, 8], [50, 86, 12], [51, 68, 12], [64, 60, 9], [77, 70, 12], [77, 86, 12], [64, 98, 8])]],
  '&': [80, [C([80, 104, 0], [56, 82, 20], [30, 44, 18], [20, 22, 17], [30, 6, 15], [46, 10, 15], [44, 28, 15], [22, 52, 15], [11, 74, 19], [22, 94, 17], [44, 92, 15], [62, 72, 13], [72, 50, 0])]],
  '×': [58, [C([0, 26, 0], [14, 38, 14], [42, 68, 15], [58, 86, 0]), C([58, 24, 0], [44, 38, 13], [14, 70, 13], [0, 88, 0])]],
  '<': [54, [C([54, 14, 0], [36, 28, 16], [12, 50, 16], [36, 72, 16], [54, 88, 0])]],
  '>': [54, [C([0, 14, 0], [18, 28, 16], [42, 50, 16], [18, 72, 16], [0, 88, 0])]],
  '=': [56, [C([0, 42, 0], [12, 37, 12], [42, 35, 12], [58, 29, 0]), C([0, 72, 0], [12, 67, 12], [42, 65, 12], [58, 59, 0])]],
  '*': [50, [C([24, -6, 0], [25, 14, 12], [26, 44, 0]), C([2, 6, 0], [25, 18, 12], [50, 30, 0]), C([50, 4, 0], [25, 18, 12], [2, 32, 0])]],
  '_': [60, [C([0, 104, 0], [10, 100, 10], [50, 100, 10], [62, 96, 0])]],
  '#': [76, [C([30, 0, 8], [26, 40, 14], [18, 102, 0]), C([58, -2, 0], [52, 50, 14], [46, 100, 8]), C([2, 36, 0], [20, 34, 12], [74, 28, 0]), C([0, 70, 0], [50, 66, 12], [74, 62, 0])]],
  '|': [24, [B(6, 13, { t: -6, b: 106, h: 'cut', f: 'cut' })]],
  ' ': [34, []],
};
const ALIAS = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '•': '.', '·': '.' };
/** Raw overlapping polygons of one letter, for logo work. */
export const rawGlyph = (ch) => ({ w: G[ch][0], polys: G[ch][1] });

const cache = new Map(); let seedN = 0;
const BANDS = 9;
/** Clean outline of one character, plus side profiles used for optical spacing. */
export function glyph(ch, rough = false) {
  ch = ALIAS[ch] || ch; if (!G[ch]) ch = G[ch.toUpperCase?.()] ? ch.toUpperCase() : '?';
  const k = ch + (rough ? '~' : ''), hit = cache.get(k); if (hit) return hit;
  const [w, polys] = G[ch]; let c = polys.length ? solid(polys) : [];
  const L = new Float32Array(BANDS).fill(1e3), R = new Float32Array(BANDS).fill(-1e3);
  for (const p of c) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; for (let t = 0; t <= 1; t += 0.125) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, q = Math.max(0, Math.min(BANDS - 1, Math.floor(y / 100 * BANDS))); if (x < L[q]) L[q] = x; if (x > R[q]) R[q] = x; } }
  if (rough) c = chip(c, ch.charCodeAt(0) * 7 + 3);
  const g = { ch, w, c, d: path(c), L, R }; cache.set(k, g); return g;
}
/** Optical pair spacing: closes loose pairs, opens tight ones. */
function kern(a, b) {
  if (!a || a.ch === ' ' || b.ch === ' ') return 0; let gap = 1e3, avg = 0, n = 0;
  for (let i = 0; i < BANDS; i++) for (let j = Math.max(0, i - 1); j <= Math.min(BANDS - 1, i + 1); j++) { if (a.R[i] < -900 || b.L[j] > 900) continue; const g = a.w - a.R[i] + b.L[j]; if (g < gap) gap = g; if (i === j) { avg += Math.min(g, 30); n++; } }
  if (!n) return 0; avg /= n; const want = 12 - avg; return Math.max(Math.max(want, 1.5 - gap), -20) * (want < 0 ? 0.8 : 0.6);
}
/** Lays a string out. Returns merged contours (baseline 100) and the width. */
export function layout(str, { track = 5, rough = false, tabular = false } = {}) {
  let x = 0, prev = null; const items = [];
  for (const ch of String(str).toUpperCase()) { const g = glyph(ch, rough); if (!tabular) x += kern(prev, g); items.push({ g, x }); x += g.w + track; prev = g; }
  return { items, width: Math.max(1, x - track) };
}
const NS = 'http://www.w3.org/2000/svg';
export const svgEl = (tag, attrs = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); for (const c of kids) if (c) e.append(c); return e; };
let uid = 0; export const nextId = (p = 'c') => `${p}${++uid}`;

export const BONE = ['#4a1a10', '#8a5634', '#c79a62', '#ecd19a', '#fff3d2'];
export const MOLTEN = ['#4a0603', '#a3140a', '#ee4210', '#ff8a24', '#ffe08a'];
export const BLOOD = ['#250304', '#5c0a08', '#a3140c', '#d8301a', '#ff7a4a'];

/**
 * text('RISE', { size: 40 }) -> <svg>. Size is the cap height in UI units (1u = 1px at 1280x720).
 * fill: any paint. bevel: shade array (BONE, MOLTEN, BLOOD) for carved letters. outline: dark keyline width. slash: claw rips across the word.
 */
export function text(str, { size = 20, fill = 'currentColor', bevel = null, depth = 6.5, outline = size < 40 ? 13 : 7, outlineColor = '#0b0304', rough = size >= 56, track = size < 26 ? 11 : 5, slash = 0, cls = '', tabular = false, align } = {}) {
  str = String(str); const { items, width } = layout(str, { track, rough, tabular }), pad = 14 + outline / 2, H = 100 + pad * 2, W = width + pad * 2;
  const svg = svgEl('svg', { viewBox: `${-pad} ${-pad} ${W.toFixed(1)} ${H}`, class: `cb ${cls}`, role: 'img', 'aria-label': str });
  svg.style.cssText = `width:calc(var(--u,1px)*${(W * size / 100).toFixed(2)});height:calc(var(--u,1px)*${(H * size / 100).toFixed(2)});margin:calc(var(--u,1px)*${(-pad * size / 100).toFixed(2)})` + (align ? `;align-self:${align}` : '');
  let cont = null;
  if (bevel || slash) { cont = []; for (const { g, x } of items) for (const p of g.c) cont.push(p.map(([a, b]) => [a + x, b])); }
  if (slash) { const cuts = []; for (let i = 0; i < slash; i++) { const cx = width * (0.5 + (i - (slash - 1) / 2) * 0.085), s = i % 2 ? 0.92 : 1; cuts.push(claw([[cx + 58 * s, -30, 0], [cx + 26, 18, 6.5], [cx - 12, 62, 7.5], [cx - 50 * s, 132, 0]])); } cont = solid(cont, cuts, true); }
  const d = cont ? path(cont) : null;
  const body = (attrs) => { if (d) return svgEl('path', { d, ...attrs }); const gr = svgEl('g', attrs); for (const { g, x } of items) if (g.d) gr.append(svgEl('path', { d: g.d, transform: `translate(${x.toFixed(1)})` })); return gr; };
  if (outline) svg.append(body({ fill: outlineColor, stroke: outlineColor, 'stroke-width': outline, 'stroke-linejoin': 'round', 'stroke-miterlimit': 3 }));
  if (bevel) {
    const id = nextId('cb'), clip = svgEl('clipPath', { id }, svgEl('path', { d })); svg.append(clip, svgEl('path', { d, fill: bevel[3], class: 'cb-face' }));
    const g = svgEl('g', { 'clip-path': `url(#${id})` }); facets(cont, depth, bevel.length).forEach((q, i) => q && g.append(svgEl('path', { d: q, fill: bevel[i] }))); svg.append(g);
  } else svg.append(body({ fill, class: 'cb-face' }));
  return svg;
}
/** Fixed-width number that only touches the DOM when a digit changes. */
export class Num {
  constructor(digits, { size = 30, align = 'left', cls = '', outline = 12, prefix = '' } = {}) {
    this.n = digits; this.right = align === 'right'; this.prev = null; const cw = 72, pad = 14, W = cw * (digits + prefix.length) + pad * 2, H = 100 + pad * 2; this.cw = cw;
    this.el = svgEl('svg', { viewBox: `${-pad} ${-pad} ${W} ${H}`, class: `cb num ${cls}` }); this.el.style.cssText = `width:calc(var(--u)*${W * size / 100});height:calc(var(--u)*${H * size / 100});margin:calc(var(--u)*${-pad * size / 100})`;
    this.p = []; this.s = []; this.pre = prefix;
    for (let i = 0; i < digits + prefix.length; i++) { const p = svgEl('path', { transform: `translate(${i * cw})`, fill: 'currentColor', stroke: '#0b0304', 'stroke-width': outline, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }); this.p.push(p); this.s.push(''); this.el.append(p); }
  }
  set(v) {
    if (v === this.prev) return false; this.prev = v; let s = this.pre + v; const n = this.p.length; if (s.length > n) s = s.slice(-n); s = this.right ? s.padStart(n) : s.padEnd(n);
    for (let i = 0; i < n; i++) if (this.s[i] !== s[i]) { this.s[i] = s[i]; this.p[i].setAttribute('d', glyph(s[i]).d); } return true;
  }
}
