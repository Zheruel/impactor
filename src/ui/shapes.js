// Fossil slabs, weapon glyphs, shield disc, meteor eye, claws: every picture in the HUD.
import { rng, clamp } from '../core/util.js';
import { claw, solid, chip, path, facets, rock, move, root } from './geom.js';
import { svgEl, nextId } from './font.js';

export const INK = '#0b0304';
export const RAMP = {
  stone: ['#120a0a', '#241818', '#352523', '#4a3632', '#6e5347'],
  blood: ['#4a0403', '#8c0d08', '#c9200c', '#f03e10', '#ff8a34'],
  gold: ['#4e260a', '#96571a', '#d4892c', '#ffb545', '#ffe6a4'],
  bone: ['#3a1a12', '#7d5238', '#b98d5c', '#e6c78f', '#fff0cc'],
};
const P = (c, a = {}) => svgEl('path', { d: Array.isArray(c) ? path(c) : c, ...a });
const box = (vb, w, h, cls, ...kids) => { const s = svgEl('svg', { viewBox: vb, class: cls || null, 'aria-hidden': 'true' }, ...kids); s.style.width = `calc(var(--u)*${w})`; s.style.height = `calc(var(--u)*${h})`; return s; };
/** Bevelled shape group using a five-step ramp. */
export function carve(c, ramp, depth = 3, rim = 5, rimColor = INK) {
  const g = svgEl('g'), id = nextId('cv'); if (rim) g.append(P(c, { fill: rimColor, stroke: rimColor, 'stroke-width': rim, 'stroke-linejoin': 'round' }));
  g.append(svgEl('clipPath', { id }, P(c)), P(c, { fill: ramp[3] })); const f = svgEl('g', { 'clip-path': `url(#${id})` }); facets(c, depth, 5).forEach((d, i) => d && f.append(svgEl('path', { d, fill: ramp[i] }))); g.append(f); return g;
}

/** Cracked tablet, split in plates. dir -1 mirrors it. Returns { el, set(0..1) } */
export function slab(w, h, { seed = 1, cells = 9, hot = RAMP.blood, gap = 1.1, glow = '#ffe08a', dir = 1, both = false } = {}) {
  const r = rng(seed), cr = [], lean = h * 0.32, tp = (x) => h * 0.07 * Math.sin(x * 0.09 + seed) + (both ? h * 0.16 * Math.abs(x / w - 0.5) * 2 : 0), bt = (x) => h - (both ? h * 0.16 * Math.abs(x / w - 0.5) * 2 : h * 0.34 * (x / w)) + h * 0.06 * Math.sin(x * 0.13 + seed * 2);
  for (let i = 0; i <= cells; i++) { const x = i / cells * w + (i && i < cells ? r.range(-0.26, 0.26) * w / cells : 0), e = i === 0 ? -1 : i === cells ? 1 : 0, a = [];
    if (e < 0) a.push([both ? 6 : 2, tp(0) + 1], [both ? -h * 0.7 : -h * 0.16, h * 0.5], [both ? 6 : 5, bt(0)]);
    else if (e > 0) a.push([w - (both ? 6 : 9), tp(w)], [w + (both ? h * 0.7 : h * 0.5), h * (both ? 0.5 : 0.3)], [w - (both ? 6 : 13), bt(w)]);
    else a.push([x + lean, tp(x)], [x + r.range(-0.4, 0.1) * lean, h * r.range(0.28, 0.42)], [x + r.range(-0.1, 0.5) * lean, h * r.range(0.55, 0.7)], [x - lean, bt(x)]);
    cr.push(a); }
  const plates = []; for (let i = 0; i < cells; i++) { const a = cr[i], b = cr[i + 1]; if (r() < 0.55 && a.length > 3 && b.length > 3) { const k = r.pick([1, 2]), q = r.pick([1, 2]); plates.push([...b.slice(0, q + 1).reverse(), ...a.slice(0, k + 1)].reverse(), [...b.slice(q).reverse(), ...a.slice(k)].reverse()); } else plates.push([...a.slice().reverse(), ...b]); }
  const outer = [[...cr.map((c) => c[0]), ...cr[cells].slice(1, -1), ...cr.map((c) => c[c.length - 1]).reverse(), ...cr[0].slice(1, -1).reverse()]];
  const shrunk = plates.map((p) => { let x = 0, y = 0, X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9; for (const [a, b] of p) { x += a / p.length; y += b / p.length; X0 = Math.min(X0, a); X1 = Math.max(X1, a); Y0 = Math.min(Y0, b); Y1 = Math.max(Y1, b); } const kx = 1 - 2 * gap / (X1 - X0), ky = 1 - 2 * gap / (Y1 - Y0); return p.map(([a, b]) => [x + (a - x) * kx, y + (b - y) * ky]); }).map((p) => solid([p])[0]).filter(Boolean);
  const padL = both ? h : 6, padR = h * 0.6 + 6, W = w + padL + padR, H = h + 12, vb = `${-padL} -6 ${W} ${H}`, el = document.createElement('div'); el.className = 'slab'; el.style.cssText = `width:calc(var(--u)*${W});height:calc(var(--u)*${H});margin:calc(var(--u)*-6) calc(var(--u)*${-padR}) calc(var(--u)*-6) calc(var(--u)*${-padL});` + (dir < 0 ? 'transform:scaleX(-1);' : '');
  const layer = (cls, ...k) => { const s = box(vb, W, H, cls, ...k); el.append(s); return s; }, d = clamp(h * 0.16, 1.4, 3.4);
  layer('cold', P(outer, { fill: INK, stroke: INK, 'stroke-width': 6, 'stroke-linejoin': 'round' }), carve(shrunk, RAMP.stone, d, 0));
  const loss = layer('loss', P(outer, { fill: '#fff2d0' })), fire = layer('hot', P(outer, { fill: glow, stroke: glow, 'stroke-width': 0.8 }), carve(shrunk, hot, d, 0));
  let last = -1; const L = padL / W, S = (w + (both ? h * 0.7 : h * 0.4)) / W, set = (v) => { const q = Math.round(clamp(v) * 400); if (q === last) return; last = q; const cut = q === 0 ? 100 : q === 400 ? 0 : (1 - L - q / 400 * S) * 100, c = `inset(0 ${cut.toFixed(2)}% 0 0)`; fire.style.clipPath = c; loss.style.clipPath = c; };
  return { el, set, fire };
}

// Weapon glyphs, muzzle to the right, about 170 x 64.
const tri = (x, y, w, h) => [[x, y], [x + w, y], [x + w * 0.35, y + h]];
const GLYPH = {
  jawbreaker: () => solid([
    [[0, 26], [10, 18], [36, 18], [48, 22], [48, 37], [30, 38], [15, 52], [3, 50]], [[34, 34], [49, 36], [44, 61], [32, 59]], claw([[46, 44, 4], [58, 56, 4], [68, 46, 3]]),
    [[40, 20], [46, 6], [60, 9], [72, 1], [84, 6], [104, 9], [126, 11], [140, 18], [138, 24], [112, 26], [42, 30]], [[42, 38], [70, 42], [106, 40], [136, 37], [128, 45], [98, 49], [66, 53], [46, 49]], claw([[56, 10, 9], [44, 2, 6], [34, -6, 0]]),
    [[50, 28.5], [166, 26], [170, 24], [171, 32], [166, 31.5], [50, 33]], [[54, 34.6], [162, 33.4], [166, 32.5], [167, 39.6], [162, 38.4], [54, 38.4]],
    ...[86, 97, 108, 119, 130].map((x) => tri(x, 24, 7, 10)), ...[84, 95, 106, 117].map((x) => tri(x + 6, 42, -7, -8)),
  ], [[[70, 11], [81, 11], [85, 18], [75, 22], [67, 18]], [[95, 14], [109, 16], [104, 21], [95, 20]], [[122, 16], [130, 18], [124, 20]], [[14, 28], [30, 25], [28, 31], [15, 40]]]),
  ribcage: () => solid([
    [[0, 24], [12, 14], [44, 12], [54, 18], [54, 44], [40, 46], [20, 44], [4, 46]], [[24, 42], [38, 44], [33, 64], [21, 62]], [[50, 24], [150, 25], [150, 29], [50, 29]], [[50, 33], [150, 33], [150, 37], [50, 38]],
    claw([[48, 10, 9], [80, 5, 8], [118, 7, 7], [146, 13, 5], [158, 20, 0]]), ...[56, 74, 92, 110, 127].map((x, i) => claw([[x, 7 + i, 5], [x + 11, 17, 8 - i * 0.5], [x + 13, 33, 8 - i * 0.6], [x + 4, 49 - i, 6 - i * 0.5], [x - 10, 57 - i * 2, 0]])),
    claw([[144, 27, 8], [156, 28, 8], [174, 30, 0]]), claw([[144, 36, 7], [154, 35, 7], [168, 33, 0]]), claw([[20, 16, 8], [24, 4, 6], [40, 1, 5], [48, 12, 0]]),
  ], [[[14, 23], [28, 21], [30, 34], [16, 36]]]),
  extinction: () => solid([
    claw([[0, 34, 0], [8, 26, 13], [18, 34, 10], [60, 33, 9], [96, 32, 12], [106, 32, 18]]), claw([[2, 48, 0], [10, 42, 11], [20, 35, 8]]), [[40, 34], [52, 34], [48, 58], [38, 56]],
    claw([[100, 28, 13], [116, 8, 12], [140, 0, 9], [162, 10, 0]]), claw([[100, 36, 13], [116, 56, 12], [140, 63, 9], [162, 53, 0]]), claw([[104, 32, 10], [112, 22, 8], [110, 8, 6], [98, -2, 0]]), claw([[104, 34, 10], [112, 44, 8], [108, 56, 6], [96, 64, 0]]),
  ]),
  shard: () => [rock(136, 32, 23, 19, 9, 6, 0.22)], cage: () => solid([claw([[104, 32, 9], [124, 20, 7], [146, 20, 5], [164, 30, 0]]), claw([[104, 34, 9], [124, 45, 7], [146, 45, 5], [164, 36, 0]])]),
};
const glyphCache = {};
export function weaponGlyph(id, w = 120, ramp = RAMP.bone, flip = false) { const c = glyphCache[id] ||= GLYPH[id](), g = carve(c, ramp, 2.6, 6); if (id === 'extinction') g.append(carve(GLYPH.shard(), RAMP.blood, 8, 5), carve(GLYPH.cage(), ramp, 2.4, 3)); if (flip) g.setAttribute('transform', 'translate(172) scale(-1 1)'); return box('-10 -12 194 84', w, w * 84 / 194, 'wg', g); }
export const ammoGlyph = (kind, size = 18) => box('-6 -6 52 72', size * 52 / 72, size, 'ag', kind === 'shells'
  ? svgEl('g', {}, carve([[[4, 12], [10, 2], [30, 2], [36, 12], [35, 44], [5, 44]]], RAMP.blood, 4, 6), carve([[[2, 44], [38, 44], [39, 60], [1, 60]]], RAMP.gold, 4, 6))
  : carve([claw([[26, 62, 12], [24, 44, 17], [20, 22, 13], [8, -4, 0]])], RAMP.bone, 4, 6));

/** Ammonite shield disc with sixteen teeth that act as its gauge. */
export function shieldDisc(size = 92) {
  const s = box('-60 -60 120 120', size, size, 'disc'), teeth = [], b = 0.068, R = 45, rad = (t) => R * Math.exp(-b * t), N = 20, bk = ['', '', '', '', ''];
  s.append(svgEl('circle', { r: 47, fill: INK }));
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), n = Math.sin(a), pt = (r, o) => [c * r - n * o, n * r + c * o], t = P([[pt(39, -7), pt(47, -5.4), pt(57, 5), pt(47, 5.6), pt(39, 7)]], { class: 'tooth', stroke: INK, 'stroke-width': 2.4, 'paint-order': 'stroke' }); teeth.push(t); s.append(t); }
  const shell = svgEl('g', { class: 'shell' }), whorl = svgEl('g', { transform: 'translate(-3.4 2.9)' }); shell.append(svgEl('circle', { r: 43, fill: INK }), whorl);
  for (let i = 0; i < N * 4; i++) { const t0 = i / N * Math.PI * 2, st = Math.PI * 2 / N, half = [[0, 0.52, 0], [0.52, 0.86, 1]];
    for (const [u, v, dark] of half) { const a = t0 + u * st, e = t0 + v * st, q = (t, o) => { const r0 = rad(t), r1 = rad(t + Math.PI * 2) * 1.04, r = r0 + (r1 - r0) * o, w = t - 0.7 + Math.sin(o * Math.PI) * 0.1; return [Math.cos(w) * r, Math.sin(w) * r]; }, m = (a + e) / 2 - 0.7, lit = -(Math.cos(m) * 0.55 + Math.sin(m) * 0.83), k = clamp(Math.round(2.3 + lit * 1.7 - dark * 1.3), 0, 4); bk[k] += path([[q(a, 0), q(a, 0.33), q(a, 0.66), q(a, 1), q(e, 1), q(e, 0.66), q(e, 0.33), q(e, 0)]]); } }
  bk.forEach((d, i) => d && whorl.append(svgEl('path', { d, fill: ['#2c1813', '#5a3c2c', '#8f6a48', '#c9a26c', '#f2d9a4'][i] })));
  const core = svgEl('circle', { r: 5.4, fill: '#ff8a24', class: 'core', stroke: '#ffe08a', 'stroke-width': 1.6, cx: 0, cy: 0 }); whorl.append(core);
  const socket = svgEl('g', { class: 'socket' }, P(solid(root(0, 0, 0.6, 38, 4, { seed: 3, split: 2, depth: 1 }).concat(root(0, 0, 2.7, 38, 4, { seed: 5, split: 2, depth: 1 }), root(0, 0, 4.6, 38, 4, { seed: 9, split: 2, depth: 1 }))), { fill: '#c3140a' }), svgEl('circle', { r: 38, fill: 'none', stroke: '#5a120a', 'stroke-width': 2 }));
  s.append(socket, shell); let last = -1;
  return { el: s, set(v) { const k = Math.round(clamp(v) * 16); if (k === last) return; for (let i = 0; i < 16; i++) if ((i < k) !== (i < last) || last < 0) teeth[i].classList.toggle('lit', i < k); last = k; s.classList.toggle('low', k <= 4); } };
}

/** Meteor charge: a lidded eye. Iris shards ignite from below and the lids part as it fills. */
export function meteorEye(size = 108) {
  const id = nextId('eye'), s = box('-60 -58 120 104', size, size * 104 / 120, 'eye'), almond = [[[-46, 4], [-30, -14], [-10, -24], [12, -24], [32, -13], [47, 3], [30, 18], [10, 26], [-12, 26], [-31, 18]]];
  const flame = P(solid([claw([[0, -10, 52], [4, -46, 30], [0, -84, 0]]), ...[[18, 50, 26, 27], [38, 34, 18, 48]].flatMap(([x, h, w, o]) => [claw([[x, -8, w], [x + 5, -8 - h * 0.6, w * 0.6], [o, -14 - h, 0]]), claw([[-x, -8, w], [-x - 5, -8 - h * 0.6, w * 0.6], [-o, -14 - h, 0]])])]), { class: 'flame' });
  const lids = (k) => solid([claw([[-58, 10, 0], [-40, -10, 9], [-14, -27, 13], [14, -27, 13], [40, -11, 9], [58, 8, 0]]), claw([[-58, 0, 0], [-34, 20, 9], [-10, 30, 12], [12, 30, 12], [36, 19, 9], [58, -2, 0]]), claw([[-30, -20, 11], [-42, -32, 8], [-46, -48, 0]]), claw([[30, -20, 11], [42, -32, 8], [46, -48, 0]]), claw([[-10, -30, 8], [-16, -40, 6], [-16, -52, 0]]), claw([[10, -30, 8], [16, -40, 6], [16, -52, 0]]), claw([[0, 30, 10], [0, 38, 6], [0, 46, 0]])]);
  const g = svgEl('g', { 'clip-path': `url(#${id})` }), sh = []; s.append(svgEl('clipPath', { id }, P(almond)), flame, P(almond, { fill: '#150506' }), g);
  const n = 11, ord = []; for (const side of [1, -1]) for (let i = 0; i < n; i++) { const a0 = Math.PI / 2 - side * (i + 0.06) / n * Math.PI, a1 = Math.PI / 2 - side * (i + 0.94) / n * Math.PI, am = (a0 + a1) / 2, r1 = i % 2 ? 27 : 24.5, e = P([[[Math.cos(a0) * 7, Math.sin(a0) * 9], [Math.cos(a0) * r1, Math.sin(a0) * r1], [Math.cos(am) * (r1 + 2.5), Math.sin(am) * (r1 + 2.5)], [Math.cos(a1) * r1, Math.sin(a1) * r1], [Math.cos(a1) * 7, Math.sin(a1) * 9]]], { class: 'iris' }); g.append(e); (ord[i] ||= []).push(e); }
  sh.push(...ord); g.append(P([claw([[0, -25, 0], [0, -8, 9], [0, 8, 9], [0, 25, 0]])], { fill: '#0b0304', stroke: '#0b0304', 'stroke-width': 2, class: 'pupil' }));
  const up = P([[[-60, -60], [60, -60], [60, 4], [34, 3], [14, -1], [-14, -1], [-34, 3], [-60, 4]]], { fill: '#2a1412', stroke: '#6e3a26', 'stroke-width': 1.6 }), lo = P([[[-60, 60], [60, 60], [60, 2], [34, 3], [12, 6], [-12, 6], [-34, 3], [-60, 2]]], { fill: '#1c0c0b', stroke: '#4a241a', 'stroke-width': 1.6 }); g.append(up, lo);
  s.append(carve(lids(), RAMP.bone, 3, 5)); let last = -1;
  return { el: s, set(v) { const k = Math.round(clamp(v) * 50); if (k === last) return; const q = k / 50; const lit = Math.floor(q * n + 0.001), old = last < 0 ? -1 : Math.floor(last / 50 * n + 0.001);
    if (lit !== old) for (let i = 0; i < n; i++) for (const e of sh[i]) e.classList.toggle('lit', i < lit);
    const o = 3 + q * 24; up.setAttribute('transform', `translate(0 ${(-o * 0.98).toFixed(1)})`); lo.setAttribute('transform', `translate(0 ${(o * 0.9).toFixed(1)})`); s.classList.toggle('full', k >= 50); last = k; } };
}

/** Three-claw slash, used for damage, menus and melee charges. */
export const slash3 = (cls, w = 100, h = 40, sep = 12, wd = 9, bow = 4) => { const c = [0, 1, 2].map((i) => { const m = i === 1, y = h / 2 + (i - 1) * sep, L = w * (m ? 1 : 0.88), o = m ? 0 : w * 0.05; return claw([[o, y + bow * 1.2, 0], [o + L * 0.12, y + bow * 0.3, wd * 0.55], [o + L * 0.3, y - bow * 0.5, wd * (m ? 1 : 0.8)], [o + L * 0.55, y - bow * 0.6, wd * (m ? 0.86 : 0.66)], [o + L * 0.8, y + bow * 0.3, wd * 0.42], [o + L, y + bow * 2, 0]]); }); return box(`0 0 ${w} ${h}`, w, h, cls, ...c.map((p) => P([p]))); };
export const meleeClaw = () => { const c = solid([claw([[6, 0, 0], [13, 10, 15], [13, 22, 14], [8, 36, 9], [-3, 50, 0]])]); return box('-8 -5 34 60', 17, 30, 'mclaw', P(c, { class: 'mrim' }), P(c, { class: 'mfill' })); };

export { P, box };
