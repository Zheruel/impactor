// Text for the interface: FLINT (flint.js) laid out as SVG, plus counters that only touch the DOM when a digit changes.
import { claw, solid, path, facets } from './geom.js';
import { flint } from './flint.js';

/** Two cuts of one face: 'text' for small sizes, 'head' for headings and counters. */
const FACES = { text: flint(14.5), head: flint(21) };
const ALIAS = { '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '•': '.', '·': '.' };
export { rawGlyph } from './logo-face.js';

const cache = new Map();
const BANDS = 9;
/** Clean outline of one character, plus side profiles used for optical spacing. */
export function glyph(ch, face = 'text') {
  const G = FACES[face];
  ch = ALIAS[ch] || ch; if (!G[ch]) ch = G[ch.toUpperCase?.()] ? ch.toUpperCase() : '?';
  const k = face + ch, hit = cache.get(k); if (hit) return hit;
  const [w, polys] = G[ch]; let c = polys.length ? solid(polys) : [];
  const L = new Float32Array(BANDS).fill(1e3), R = new Float32Array(BANDS).fill(-1e3);
  for (const p of c) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; for (let t = 0; t <= 1; t += 0.125) { const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, q = Math.max(0, Math.min(BANDS - 1, Math.floor(y / 100 * BANDS))); if (x < L[q]) L[q] = x; if (x > R[q]) R[q] = x; } }
  const g = { ch, w, c, d: path(c), L, R }; cache.set(k, g); return g;
}
/** Optical pair spacing: closes loose pairs, opens tight ones. */
function kern(a, b) {
  if (!a || a.ch === ' ' || b.ch === ' ') return 0; let gap = 1e3, avg = 0, n = 0;
  for (let i = 0; i < BANDS; i++) for (let j = Math.max(0, i - 1); j <= Math.min(BANDS - 1, i + 1); j++) { if (a.R[i] < -900 || b.L[j] > 900) continue; const g = a.w - a.R[i] + b.L[j]; if (g < gap) gap = g; if (i === j) { avg += Math.min(g, 30); n++; } }
  if (!n) return 0; avg /= n; const want = 12 - avg; return Math.max(Math.max(want, 1.5 - gap), -20) * (want < 0 ? 0.8 : 0.6);
}
/** Lays a string out. Returns merged contours (baseline 100) and the width. */
export function layout(str, { track = 5, face = 'text', tabular = false } = {}) {
  let x = 0, prev = null; const items = [];
  for (const ch of String(str).toUpperCase()) { const g = glyph(ch, face); if (!tabular) x += kern(prev, g); items.push({ g, x }); x += g.w + track; prev = g; }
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
 * fill: any paint. face: 'text' or 'head' (heavier, default from size 24). bevel: shade array (BONE, MOLTEN, BLOOD) for faceted letters. outline: dark keyline width. slash: rips across the word.
 */
export function text(str, { size = 20, fill = 'currentColor', bevel = null, depth = 6.5, outline = size < 24 ? 12 : 7, outlineColor = '#070203', face = size < 24 ? 'text' : 'head', track = size < 24 ? 9 : 5, slash = 0, cls = '', tabular = false, align } = {}) {
  str = String(str); const { items, width } = layout(str, { track, face, tabular }), pad = 14 + outline / 2, H = 100 + pad * 2, W = width + pad * 2;
  const svg = svgEl('svg', { viewBox: `${-pad} ${-pad} ${W.toFixed(1)} ${H}`, class: `cb ${cls}`, role: 'img', 'aria-label': str });
  svg.style.cssText = `width:calc(var(--u,1px)*${(W * size / 100).toFixed(2)});height:calc(var(--u,1px)*${(H * size / 100).toFixed(2)});margin:calc(var(--u,1px)*${(-pad * size / 100).toFixed(2)})` + (align ? `;align-self:${align}` : '');
  let cont = null;
  if (bevel || slash) { cont = []; for (const { g, x } of items) for (const p of g.c) cont.push(p.map(([a, b]) => [a + x, b])); }
  if (slash) { const cuts = []; for (let i = 0; i < slash; i++) { const cx = width * (0.5 + (i - (slash - 1) / 2) * 0.085), s = i % 2 ? 0.92 : 1; cuts.push(claw([[cx + 58 * s, -30, 0], [cx + 26, 18, 6.5], [cx - 12, 62, 7.5], [cx - 50 * s, 132, 0]])); } cont = solid(cont, cuts, true); }
  const d = cont ? path(cont) : null;
  const body = (attrs) => { if (d) return svgEl('path', { d, ...attrs }); const gr = svgEl('g', attrs); for (const { g, x } of items) if (g.d) gr.append(svgEl('path', { d: g.d, transform: `translate(${x.toFixed(1)})` })); return gr; };
  if (outline) svg.append(body({ fill: outlineColor, stroke: outlineColor, 'stroke-width': outline, 'stroke-linejoin': 'round', opacity: 0.72 }));
  if (bevel) {
    const id = nextId('cb'), clip = svgEl('clipPath', { id }, svgEl('path', { d })); svg.append(clip, svgEl('path', { d, fill: bevel[3], class: 'cb-face' }));
    const g = svgEl('g', { 'clip-path': `url(#${id})` }); facets(cont, depth, bevel.length).forEach((q, i) => q && g.append(svgEl('path', { d: q, fill: bevel[i] }))); svg.append(g);
  } else svg.append(body({ fill, class: 'cb-face' }));
  return svg;
}
/** Fixed-width number that only touches the DOM when a digit changes. */
export class Num {
  constructor(digits, { size = 30, align = 'left', cls = '', outline = 10, prefix = '', face = 'head' } = {}) {
    this.n = digits; this.right = align === 'right'; this.prev = null; const cw = 64, pad = 14, W = cw * (digits + prefix.length) + pad * 2, H = 100 + pad * 2; this.cw = cw;
    this.el = svgEl('svg', { viewBox: `${-pad} ${-pad} ${W} ${H}`, class: `cb num ${cls}` }); this.el.style.cssText = `width:calc(var(--u)*${W * size / 100});height:calc(var(--u)*${H * size / 100});margin:calc(var(--u)*${-pad * size / 100})`;
    this.p = []; this.s = []; this.pre = prefix; this.face = face;
    for (let i = 0; i < digits + prefix.length; i++) { const p = svgEl('path', { transform: `translate(${i * cw})`, fill: 'currentColor', stroke: '#0b0304', 'stroke-width': outline, 'stroke-linejoin': 'round', 'paint-order': 'stroke' }); this.p.push(p); this.s.push(''); this.el.append(p); }
  }
  set(v) {
    if (v === this.prev) return false; this.prev = v; let s = this.pre + v; const n = this.p.length; if (s.length > n) s = s.slice(-n); s = this.right ? s.padStart(n) : s.padEnd(n);
    for (let i = 0; i < n; i++) if (this.s[i] !== s[i]) { this.s[i] = s[i]; this.p[i].setAttribute('d', glyph(s[i], this.face).d); } return true;
  }
}
