// Beat, bar and section detection. Pure JS: used by the bake tool for the built-in tracks and at load time for drop-in tracks.
//   analyse(mono, sampleRate) -> { bpm, beats[], bars[], level[], sections: [{ start, end, intensity }] }   (seconds)
const { abs, sin, cos, sqrt, log, log2, exp, max, min, round, floor, PI } = Math;

function fftPlan(n) {
  const rev = new Uint32Array(n), c = new Float64Array(n / 2), s = new Float64Array(n / 2), bits = log2(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b); rev[i] = r; } for (let i = 0; i < n / 2; i++) { c[i] = cos(2 * PI * i / n); s[i] = -sin(2 * PI * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let L = 2; L <= n; L <<= 1) { const h = L >> 1, st = n / L; for (let i = 0; i < n; i += L) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, w = k * st, x = re[b] * c[w] - im[b] * s[w], y = re[b] * s[w] + im[b] * c[w]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  };
}
const FS = 22050, HOP = 256, N = 1024, BANDS = 26, FPS = FS / HOP;

/** Linear-phase-enough decimation to 22.05 kHz mono. */
export function prepare(ch, rate) {
  const n = ch[0].length, k = rate / FS, m = floor(n / k), o = new Float32Array(m), w = max(1, round(k));
  for (let i = 0; i < m; i++) { const p = floor(i * k); let s = 0; for (const c of ch) for (let j = 0; j < w; j++) s += c[min(n - 1, p + j)]; o[i] = s / (w * ch.length); } return o;
}
function features(x) {
  const T = floor((x.length - N) / HOP), F = new Float32Array(T * BANDS), rms = new Float32Array(T), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * cos(2 * PI * i / N)), fft = fftPlan(N), re = new Float64Array(N), im = new Float64Array(N), edge = [];
  for (let b = 0; b <= BANDS; b++) edge.push(max(b + 1, round(40 * (9500 / 40) ** (b / BANDS) * N / FS)));
  for (let t = 0; t < T; t += 2) { // two real frames per complex transform
    const o = t * HOP, o2 = min(t + 1, T - 1) * HOP; let e1 = 0, e2 = 0; for (let i = 0; i < N; i++) { const a = x[o + i], b = x[o2 + i]; re[i] = a * win[i]; im[i] = b * win[i]; e1 += a * a; e2 += b * b; } fft(re, im);
    rms[t] = sqrt(e1 / N); if (t + 1 < T) rms[t + 1] = sqrt(e2 / N);
    for (let b = 0; b < BANDS; b++) { let p = 0, q = 0; for (let k = edge[b]; k < max(edge[b] + 1, edge[b + 1]); k++) { const j = N - k, ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2; p += ar * ar + ai * ai; q += br * br + bi * bi; } F[t * BANDS + b] = log(1e-6 + p); if (t + 1 < T) F[(t + 1) * BANDS + b] = log(1e-6 + q); }
  }
  const on = new Float32Array(T), low = new Float32Array(T); for (let t = 2; t < T; t++) { let s = 0, l = 0; for (let b = 0; b < BANDS; b++) { const d = F[t * BANDS + b] - F[(t - 2) * BANDS + b]; if (d > 0) { s += min(d, 4); if (b < 5) l += min(d, 4); } } on[t] = s; low[t] = l; }
  const flat = (a, w = 40) => { const o = new Float32Array(T); let s = 0; for (let t = 0; t < T; t++) { s += a[t]; if (t >= w) s -= a[t - w]; o[t] = max(0, a[max(0, t - (w >> 1))] - s / min(w, t + 1)); } const q = new Float32Array(T); for (let t = 0; t + (w >> 1) < T; t++) q[t] = o[t + (w >> 1)]; let v = 0; for (const z of q) v += z * z; v = sqrt(v / T) + 1e-9; for (let t = 0; t < T; t++) q[t] /= v; return q; };
  return { T, F, rms, on: flat(on), low: flat(low) };
}
/** Tempo from one long transform of the attack curve: a track played to a click makes razor-thin lines at the beat and its multiples. */
function tempo(on, low, hint) {
  const T = on.length, e = on.map((v, i) => v + 0.6 * low[i]), S = 2 ** Math.ceil(log2(T * 6)), re = new Float64Array(S), im = new Float64Array(S); let mean = 0; for (const v of e) mean += v / T; for (let t = 0; t < T; t++) re[t] = (e[t] - mean) * (0.5 - 0.5 * cos(2 * PI * t / T)); fftPlan(S)(re, im);
  const hz = S / FPS, P = (f) => { const k = round(f * hz); return sqrt(re[k] ** 2 + im[k] ** 2); }; let top = 0, bpm = hint || 120;
  for (let b = hint ? hint - 0.6 : 72; b <= (hint ? hint + 0.6 : 188); b += 0.02) { const f = b / 60, s = (P(f) + 0.8 * P(f * 2) + 0.7 * P(f * 4) + 0.35 * P(f / 2) + 0.2 * P(f / 4)) * exp(-0.5 * (log2(b / 128) / 0.6) ** 2); if (s > top) { top = s; bpm = b; } }
  // Steady if every stretch of the track agrees on where the pulse sits.
  const w = 2 * PI * bpm * 2 / 60 / FPS, W = round(14 * FPS); let X = 0, Y = 0, Z = 0; for (let a = 0; a + W <= T; a += W) { let r = 0, q = 0; for (let t = a; t < a + W; t++) { r += e[t] * cos(w * t); q += e[t] * sin(w * t); } const m = sqrt(r * r + q * q) + 1e-9; X += r; Y += q; Z += m; }
  const agree = sqrt(X * X + Y * Y) / (Z + 1e-9), per = 60 * FPS / bpm; let phase = 0, best = -1; for (let p = 0; p < per; p += 0.25) { let s = 0; for (let b = p; b < T - 1; b += per) { const t = floor(b), f = b - t; s += (on[t] + low[t]) * (1 - f) + (on[t + 1] + low[t + 1]) * f; } if (s > best) { best = s; phase = p; } }
  return { bpm, agree, phase };
}
/** Dynamic-programming beat tracker: follows small drifts and tempo changes. */
function track(on, low, bpm) {
  const T = on.length, P = 60 * FPS / bpm, C = new Float32Array(T), B = new Int32Array(T).fill(-1), a = 90;
  for (let t = 0; t < T; t++) { let m = 0, p = -1; for (let k = max(0, round(t - P * 1.6)); k <= t - P * 0.6; k++) { const s = C[k] - a * log((t - k) / P) ** 2; if (s > m) { m = s; p = k; } } C[t] = on[t] + 0.5 * low[t] + m; B[t] = p; }
  let e = T - 1; for (let t = max(0, T - round(P * 2)); t < T; t++) if (C[t] > C[e]) e = t; const o = []; while (e >= 0) { o.push(e); e = B[e]; } o.reverse(); while (o[0] - P > 0) o.unshift(o[0] - P); return o;
}

export function analyse(mono, { bpm: hint = 0, offset = null } = {}) {
  const f = features(mono), { T, F, rms, on, low } = f, lat = N / 2 / FS - HOP / FS, tp = tempo(on, low, hint), bpm = tp.bpm, steady = tp.agree > 0.72 || offset !== null; let beats;
  const P = 60 * FPS / bpm, o = offset !== null ? (offset - lat) * FPS : tp.phase; if (steady) { beats = []; for (let b = o - floor(o / P) * P; b < T; b += P) beats.push(b); } else beats = track(on, low, bpm);
  // Bar phase: kicks and harmony changes gather on the one.
  const feat = (i) => { const a = round(beats[i]), b = min(T, round(beats[i + 1] ?? T)), v = new Float32Array(BANDS); for (let t = a; t < b; t++) for (let k = 0; k < BANDS; k++) v[k] += F[t * BANDS + k]; for (let k = 0; k < BANDS; k++) v[k] /= max(1, b - a); return v; }, bf = beats.map((_, i) => feat(i));
  const dist = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += (a[k] - b[k]) ** 2; return sqrt(s / a.length); }; let ph = 0, top = -1;
  for (let p = 0; p < 4; p++) { let s = 0; for (let i = p; i < beats.length; i += 4) { const t = round(beats[i]); s += max(low[t] || 0, low[t + 1] || 0, low[t - 1] || 0) * 0.5 + max(on[t] || 0, on[t + 1] || 0) * 0.4 + (i > 3 ? dist(bf[i], bf[i - 1]) : 0) * 2; } if (offset !== null) s = p === 0 ? 1e9 : 0; if (s > top) { top = s; ph = p; } }
  const bars = []; for (let i = ph; i < beats.length; i += 4) bars.push(i); const M = bars.length - 1, sec = (i) => beats[i] / FPS + lat;
  // Per bar: loudness, attack density, brightness.
  const bar = (j) => [round(beats[bars[j]]), round(beats[bars[j + 1]])], raw = Array.from({ length: M }, (_, j) => { const [a, b] = bar(j); let e = 0, d = 0, h = 0, l = 0; for (let t = a; t < b; t++) { e += rms[t] ** 2; d += on[t]; l += low[t]; for (let k = 13; k < 22; k++) h += F[t * BANDS + k]; } const w = b - a; return [10 * Math.log10(e / w + 1e-9), d / w, h / w / 9, l / w]; });
  const norm = (k) => { const v = raw.map((r) => r[k]).sort((a, b) => a - b), lo = v[floor(M * 0.08)], hi = v[floor(M * 0.95)]; return (x) => max(0, min(1, (x - lo) / (hi - lo + 1e-6))); }, nz = [0, 1, 2, 3].map(norm), loudTop = [...raw].map((r) => r[0]).sort((a, b) => b - a)[floor(M * 0.1)];
  const level = raw.map((r) => { const l = max(0, 1 + (r[0] - loudTop) / 14); return min(1, 0.5 * l + 0.17 * nz[0](r[0]) + 0.13 * nz[1](r[1]) + 0.12 * nz[2](r[2]) + 0.08 * nz[3](r[3])); });
  // Section boundaries: novelty of the mean spectrum over four bars either side, snapped to the strongest bar.
  const vec = raw.map((r, j) => { const v = new Float32Array(BANDS + 3); for (let i = bars[j]; i < bars[j + 1]; i++) for (let k = 0; k < BANDS; k++) v[k] += bf[i][k] / 4; v[BANDS] = nz[0](r[0]) * 5; v[BANDS + 1] = nz[1](r[1]) * 4; v[BANDS + 2] = nz[2](r[2]) * 4; return v; });
  const mean = (a, b) => { const v = new Float32Array(BANDS + 3); a = max(0, a); b = min(M, b); for (let j = a; j < b; j++) for (let k = 0; k < v.length; k++) v[k] += vec[j][k] / (b - a); return v; }, nov = raw.map((_, j) => (j < 2 || j > M - 2 ? 0 : dist(mean(j - 4, j), mean(j, j + 4)) + 0.4 * dist(vec[j - 1], vec[j])));
  const med = [...nov].sort((a, b) => a - b)[M >> 1] || 1, cut = [0]; for (let j = 2; j < M - 1; j++) if (nov[j] > med * 1.15 && nov[j] === max(...nov.slice(max(0, j - 3), j + 4)) && j - cut[cut.length - 1] >= 4) cut.push(j); cut.push(M);
  const sections = []; for (let i = 0; i + 1 < cut.length; i++) { const a = cut[i], b = cut[i + 1], l = level.slice(a, b).reduce((s, v) => s + v, 0) / (b - a); sections.push({ start: sec(bars[a]), end: sec(bars[b]), bars: b - a, power: +l.toFixed(3), intensity: 0 }); }
  rate(sections); return { bpm: +bpm.toFixed(3), steady, agree: +tp.agree.toFixed(2), beats: beats.map((_, i) => +sec(i).toFixed(4)), bars: bars.map((i) => +sec(i).toFixed(4)), level: level.map((v) => +v.toFixed(3)), sections, spectrum: vec };
}
/** Spread sections over intensities 0-3: quiet ones are calm, the strongest are the peak, and every level gets something. */
function rate(s) {
  const p = s.map((x) => x.power), hi = max(...p); for (const x of s) x.intensity = x.power < hi * 0.62 ? 0 : x.power < hi * 0.86 ? 1 : x.power < hi * 0.95 ? 2 : 3;
  if (!s.some((x) => x.intensity === 1)) for (const x of s) if (x.intensity === 2 && x.power <= hi * 0.91) x.intensity = 1;
}
/** Best seamless loop inside [from, to] bars: the bar after the loop should sound like the bar the loop starts on. */
export function bestLoop(a, from, to, lengths = [16, 12, 8, 4]) {
  const v = a.spectrum, d = (x, y) => { let s = 0; for (let k = 0; k < x.length; k++) s += (x[k] - y[k]) ** 2; return sqrt(s / x.length); }; let best = null;
  for (const L of lengths) for (let s = from; s + L <= to; s++) { if (!v[s + L]) continue; const e = d(v[s], v[s + L]) + 0.5 * d(v[s + L - 1], v[s - 1] || v[s + L - 1]) - L * 0.012; if (!best || e < best.err) best = { from: s, bars: L, err: e }; } return best;
}
