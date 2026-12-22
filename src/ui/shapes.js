// Vector shapes for the HUD, and the weapon outlines that bake/ turns into carved icons.
import { claw, solid, path, facets, rock } from './geom.js';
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

// Weapon outlines, muzzle to the right, about 170 x 64. Used at bake time only.
const tri = (x, y, w, h) => [[x, y], [x + w, y], [x + w * 0.35, y + h]];
export const GLYPH = {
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
export const ammoGlyph = (kind, size = 18) => box('-6 -6 52 72', size * 52 / 72, size, 'ag', kind === 'shells'
  ? svgEl('g', {}, carve([[[4, 12], [10, 2], [30, 2], [36, 12], [35, 44], [5, 44]]], RAMP.blood, 4, 6), carve([[[2, 44], [38, 44], [39, 60], [1, 60]]], RAMP.gold, 4, 6))
  : carve([claw([[26, 62, 12], [24, 44, 17], [20, 22, 13], [8, -4, 0]])], RAMP.bone, 4, 6));

export { P, box };
