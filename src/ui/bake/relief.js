// Height-field renderer for interface art: polygon shapes become carved, lit metal and bone. Bake-time only, never shipped to players.
import { path } from '../geom.js';
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t, sst = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export class Field {
  constructor(w, h, tf) { this.w = w; this.h = h; this.n = w * h; this.tf = tf; }
  /** Coverage 0..1 of polygons; grow strokes the outline outward (in shape units). */
  mask(polys, grow = 0) {
    const c = new OffscreenCanvas(this.w, this.h), x = c.getContext('2d', { willReadFrequently: true }); x.setTransform(...this.tf); const p = new Path2D(typeof polys === 'string' ? polys : path(polys)); x.fill(p); if (grow) { x.lineWidth = grow * 2; x.lineJoin = 'miter'; x.miterLimit = 3; x.stroke(p); }
    const d = x.getImageData(0, 0, this.w, this.h).data, o = new Float32Array(this.n); for (let i = 0; i < this.n; i++) o[i] = d[i * 4 + 3] / 255; return o;
  }
  /** Distance to the edge inside the mask, in pixels (exact Euclidean transform). */
  dist(m) {
    const { w, h } = this, INF = 1e10, f = new Float64Array(this.n); for (let i = 0; i < this.n; i++) f[i] = m[i] > 0.5 ? INF : 0;
    const N = Math.max(w, h), g = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
    const run = (n, get, put) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 0; q < n; q++) g[q] = get(q); for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; put(q, (q - v[k]) ** 2 + g[v[k]]); } };
    for (let x = 0; x < w; x++) run(h, (q) => f[q * w + x], (q, r) => (f[q * w + x] = r)); for (let y = 0; y < h; y++) run(w, (q) => f[y * w + q], (q, r) => (f[y * w + q] = r));
    const o = new Float32Array(this.n); for (let i = 0; i < this.n; i++) o[i] = Math.max(0, Math.sqrt(f[i]) - 0.5 + (m[i] - 0.5) * 0); return o;
  }
  /** Three box passes, close to a gaussian of the given pixel radius. */
  blur(a, r) {
    r = Math.max(1, Math.round(r)); const { w, h } = this; let s = Float32Array.from(a), t = new Float32Array(this.n); const k = 1 / (2 * r + 1);
    for (let p = 0; p < 3; p++) {
      for (let y = 0; y < h; y++) { let q = 0; const o = y * w; for (let x = -r; x <= r; x++) q += s[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { t[o + x] = q * k; q += s[o + Math.min(w - 1, x + r + 1)] - s[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let q = 0; for (let y = -r; y <= r; y++) q += t[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { s[y * w + x] = q * k; q += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    } return s;
  }
}
/** Tiling grey texture sampler from the detail half of a painted map. */
export async function detail(url, px = 1024) {
  const im = new Image(); im.src = url; await im.decode(); const s = im.height, c = new OffscreenCanvas(px, px), x = c.getContext('2d'); x.drawImage(im, im.width - s, 0, s, s, 0, 0, px, px); const d = x.getImageData(0, 0, px, px).data, g = new Float32Array(px * px); let m = 0; for (let i = 0; i < g.length; i++) { g[i] = d[i * 4] / 255; m += g[i]; } m /= g.length; for (let i = 0; i < g.length; i++) g[i] -= m;
  return (u, v) => { u = ((u % 1) + 1) % 1 * px; v = ((v % 1) + 1) % 1 * px; const a = u | 0, b = v | 0, p = u - a, q = v - b, A = (a + 1) % px, B = (b + 1) % px; return (g[b * px + a] * (1 - p) + g[b * px + A] * p) * (1 - q) + (g[B * px + a] * (1 - p) + g[B * px + A] * p) * q; };
}

/** Studio light for polished relief: a cold softbox high on the left, a dark horizon, and furnace light from below. */
export const studio = (n, m, fl = 0.8) => { // n = [x, y, z], y down
  const rx = 2 * n[2] * n[0], ry = 2 * n[2] * n[1], up = -ry, L = -rx; const box = sst(0.25, 0.75, up * 0.86 + L * 0.5) * 1.05 + sst(0.82, 0.98, up * 0.8 + L * 0.58) * 0.9, sky = sst(-0.25, 0.9, up) * 0.3, side = sst(0.45, 1, L) * 0.2, floor = sst(0.25, 0.95, ry) * 0.62 * fl, right = sst(0.55, 1, rx) * 0.22 * fl, face = sst(0.7, 1, n[2]) * 0.17, k = box + sky + side + face;
  return [k * m[0] + floor * 0.95 + right * 0.7, k * m[1] + floor * 0.13 + right * 0.1, k * m[2] + floor * 0.05 + right * 0.04]; };
/** A single hard light from one side, for the moving sweep. */
export const lamp = (dx, dy, col) => (n) => { const l = Math.hypot(dx, dy, 0.55), h = [dx / l, dy / l, 0.55 / l + 1], q = Math.hypot(...h), s = Math.max(0, (n[0] * h[0] + n[1] * h[1] + n[2] * h[2]) / q), k = s ** 22 * 1.9 + Math.max(0, (n[0] * dx + n[1] * dy) / l) * 0.45; return col.map((c) => c * k); };

/** Shades a height field. out = RGBA float buffer to draw over. */
export function shade(F, out, alpha, height, { depth = 1, bump, bumpK = 1, tint, light = studio, ao = 1, aoR = 10, gain = 1, emit, wear = 1 } = {}) {
  const { w, h, n } = F, H = Float32Array.from(height); if (bump) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (alpha[i] > 0) H[i] += bump(x, y) * bumpK;
  const low = F.blur(height, aoR), near = F.blur(H, 2), c = [0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const a = alpha[i]; if (a <= 0.003) continue; const x0 = x ? i - 1 : i, x1 = x < w - 1 ? i + 1 : i, y0 = y ? i - w : i, y1 = y < h - 1 ? i + w : i; let gx = (H[x0] - H[x1]) * 0.5 * depth, gy = (H[y0] - H[y1]) * 0.5 * depth; const l = 1 / Math.sqrt(gx * gx + gy * gy + 1), nn = [gx * l, gy * l, l];
    const t = tint(x, y, i), r = light(nn, t), cav = clamp(1 - Math.max(0, low[i] - height[i]) * 0.09 * ao, 0.12, 1), edge = clamp((H[i] - near[i]) * 0.5, -0.25, 0.5) * wear; const e = emit ? emit(x, y, i) : null;
    for (let k = 0; k < 3; k++) { let v = r[k] * cav * gain + edge * t[k]; if (e) v += e[k]; c[k] = Math.max(0, v); }
    const b = i * 4, oa = out[b + 3], na = a + oa * (1 - a); for (let k = 0; k < 3; k++) out[b + k] = (c[k] * a + out[b + k] * oa * (1 - a)) / na; out[b + 3] = na;
  }
}
/** Flat paint under or over the relief. rgb may be a function of the pixel index. */
export function paint(out, alpha, rgb, k = 1) { const f = typeof rgb === 'function'; for (let i = 0, b = 0; i < alpha.length; i++, b += 4) { const a = Math.min(1, alpha[i] * k); if (a <= 0.002) continue; const c = f ? rgb(i) : rgb, oa = out[b + 3], na = a + oa * (1 - a); for (let j = 0; j < 3; j++) out[b + j] = (c[j] * a + out[b + j] * oa * (1 - a)) / na; out[b + 3] = na; } }
/** Adds light without changing coverage much (glows). */
export function glow(out, a, rgb, k = 1) { for (let i = 0, b = 0; i < a.length; i++, b += 4) { const v = a[i] * k; if (v <= 0.002) continue; const oa = out[b + 3], ga = Math.min(0.96, v), na = oa + ga * (1 - oa); for (let j = 0; j < 3; j++) out[b + j] = (out[b + j] * oa + rgb[j] * v) / na; out[b + 3] = na; } }
const film = (v) => { v = Math.max(0, v); v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return clamp(v) ** (1 / 1.12); };
/** Tone-maps, downsamples by ss (premultiplied) and returns a canvas. */
export function finish(F, out, ss = 2) {
  const W = F.w / ss | 0, H = F.h / ss | 0, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const o = ((y * ss + j) * F.w + q * ss + i) * 4, al = out[o + 3]; r += film(out[o]) * al; g += film(out[o + 1]) * al; b += film(out[o + 2]) * al; a += al; } const o = (y * W + q) * 4; if (a > 0) { d[o] = r / a * 255; d[o + 1] = g / a * 255; d[o + 2] = b / a * 255; d[o + 3] = a / ss / ss * 255; } }
  x.putImageData(im, 0, 0); return c;
}
