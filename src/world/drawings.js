// Hand-drawn (canvas) height maps for carved stone, and leaf shapes. White = raised, black = cut deep.
import { rng, TAU, lerp } from '../core/util.js';
const HI = '#e8e8e8', MID = '#9a9a9a', BG = '#5c5c5c', CUT = '#161616';
const canvas = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };

function poly(g, pts, fill, close = true) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } }
function stroke(g, w, col) { g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
/** Curved claw / fang from base (x,y) with length l, base width w, angle a, sideways hook. */
function claw(g, x, y, l, w, a, hook, fill = HI) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [x + u * c - v * s, y + u * s + v * c];
  const a0 = P(0, -w / 2), a1 = P(l * 0.55, -w * 0.45 + hook * 0.35), tip = P(l, hook), b1 = P(l * 0.5, w * 0.42 + hook * 0.2), b0 = P(0, w / 2);
  g.beginPath(); g.moveTo(...a0); g.quadraticCurveTo(...a1, ...tip); g.quadraticCurveTo(...b1, ...b0); g.closePath(); g.fillStyle = fill; g.fill();
}
/** Ribbed ammonite. */
function spiral(g, x, y, R, { turns = 3.1, dir = 1, rot = 0, fill = HI, ribs = true } = {}) {
  const n = 260, b = Math.log(9) / (turns * TAU), pts = []; for (let i = 0; i <= n; i++) { const t = (i / n) * turns * TAU, r = R * 0.8 * Math.exp(-b * t); pts.push([x + Math.cos(rot + dir * t) * r, y + Math.sin(rot + dir * t) * r, r, rot + dir * t]); }
  for (let i = 0; i < n; i++) { const p = pts[i], w = p[2] * 0.245 * (i < 14 ? 0.35 + (i / 14) * 0.65 : 1); g.beginPath(); g.arc(p[0], p[1], w, 0, TAU); g.fillStyle = fill; g.fill(); }
  g.beginPath(); pts.forEach((p, i) => { const r = p[2] * 1.27; const q = [x + Math.cos(p[3]) * r, y + Math.sin(p[3]) * r]; i ? g.lineTo(...q) : g.moveTo(...q); }); stroke(g, R * 0.028, CUT);
  if (ribs) for (let i = 6; i < n - 40; i += 5) { const p = pts[i], r0 = p[2] * 0.82, r1 = p[2] * 1.2, k = 0.1 * dir; g.beginPath(); g.moveTo(x + Math.cos(p[3]) * r0, y + Math.sin(p[3]) * r0); g.quadraticCurveTo(x + Math.cos(p[3] + k) * p[2], y + Math.sin(p[3] + k) * p[2], x + Math.cos(p[3] + k * 0.4) * r1, y + Math.sin(p[3] + k * 0.4) * r1); stroke(g, Math.max(1.5, p[2] * 0.05), CUT); }
  g.beginPath(); g.arc(x, y, R * 0.075, 0, TAU); g.fillStyle = fill; g.fill();
}
/** Open-jawed tyrant head in profile, facing +x, fits a box about 1 x 0.9 around the origin. */
function tyrant(g, x, y, s, flip = 1, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s * flip, s);
  const up = [[-0.52, -0.02], [-0.5, -0.2], [-0.42, -0.33], [-0.27, -0.4], [-0.12, -0.44], [0.02, -0.36], [0.16, -0.35], [0.32, -0.33], [0.46, -0.25], [0.52, -0.14], [0.49, -0.05], [0.3, -0.03], [0.1, 0.0], [-0.1, 0.05], [-0.22, 0.12]];
  const low = [[-0.5, 0.0], [-0.3, 0.14], [-0.16, 0.24], [0.0, 0.31], [0.18, 0.35], [0.36, 0.35], [0.46, 0.31], [0.44, 0.42], [0.3, 0.49], [0.05, 0.49], [-0.2, 0.42], [-0.4, 0.27], [-0.52, 0.12]];
  poly(g, up, HI); poly(g, low, HI);
  for (let i = 0; i < 9; i++) { const t = i / 8, tx = lerp(-0.1, 0.45, t), l = 0.1 + 0.055 * Math.sin(t * 7 + 1); poly(g, [[tx - 0.03, lerp(0.02, -0.06, t)], [tx + 0.028, lerp(0.01, -0.07, t)], [tx - 0.012, lerp(0.04, -0.03, t) + l]], '#ffffff'); }
  for (let i = 0; i < 8; i++) { const t = i / 7, tx = lerp(-0.1, 0.42, t), by = lerp(0.29, 0.36, Math.min(1, t * 1.6)); poly(g, [[tx - 0.028, by], [tx + 0.026, by], [tx - 0.01, by - 0.085 - 0.03 * Math.sin(t * 9)]], '#ffffff'); }
  g.beginPath(); g.ellipse(-0.2, -0.2, 0.085, 0.07, 0.3, 0, TAU); g.fillStyle = CUT; g.fill(); g.beginPath(); g.ellipse(-0.18, -0.2, 0.03, 0.03, 0, 0, TAU); g.fillStyle = HI; g.fill();
  g.beginPath(); g.ellipse(0.08, -0.19, 0.095, 0.05, -0.2, 0, TAU); g.fillStyle = '#303030'; g.fill(); g.beginPath(); g.ellipse(0.4, -0.2, 0.04, 0.025, -0.4, 0, TAU); g.fillStyle = CUT; g.fill();
  g.beginPath(); g.moveTo(-0.34, -0.3); g.quadraticCurveTo(-0.16, -0.36, -0.02, -0.25); g.lineWidth = 0.035; g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.stroke();
  claw(g, -0.36, -0.34, 0.36, 0.13, -2.25, 0.1); claw(g, -0.46, -0.2, 0.3, 0.12, -2.75, 0.1); claw(g, -0.5, -0.04, 0.22, 0.1, 3.05, 0.06);
  g.restore();
}
function frame(g, x, y, w, h, m = 14) { g.fillStyle = MID; g.fillRect(x, y, w, h); g.fillStyle = CUT; g.fillRect(x + m, y + m, w - 2 * m, h - 2 * m); g.fillStyle = HI; g.fillRect(x + m * 1.6, y + m * 1.6, w - 3.2 * m, h - 3.2 * m); g.fillStyle = BG; g.fillRect(x + m * 2.6, y + m * 2.6, w - 5.2 * m, h - 5.2 * m); }
function meteor(g, x, y, r, a, len, n = 5) {
  for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) / n; claw(g, x + Math.cos(a) * r * 0.3 - Math.sin(a) * o * r * 1.9, y + Math.sin(a) * r * 0.3 + Math.cos(a) * o * r * 1.9, len * (1 - Math.abs(o) * 0.9), r * 0.42, a, o * r * 1.4); }
  g.beginPath(); g.arc(x, y, r * 1.12, 0, TAU); g.fillStyle = CUT; g.fill(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = HI; g.fill(); g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); stroke(g, r * 0.12, CUT); g.beginPath(); g.arc(x, y, r * 0.24, 0, TAU); g.fillStyle = CUT; g.fill();
}
function clip(g, x, y, w, h, f) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(); g.restore(); }

/** 4 x 4 atlas. Cells (col,row): (0,0)+2x2 pact disc, (2,0) ammonite, (3,0) jaws, (2,1) claws, (3,1) meteor, rows 2.0 and 2.5 long friezes, (0,3) worship, (1,3) ribs, (2,3) eye, (3,3) script. */
export function reliefCanvas() {
  const c = canvas(2048), g = c.getContext('2d'), r = rng(5); g.fillStyle = BG; g.fillRect(0, 0, 2048, 2048);
  // Pact disc: teeth, script ring, two tyrants chasing each other around the eclipse.
  clip(g, 0, 0, 1024, 1024, () => {
    const o = 512, ring = (R, w, col) => { g.beginPath(); g.arc(o, o, R, 0, TAU); stroke(g, w, col); }; g.fillStyle = BG; g.fillRect(0, 0, 1024, 1024);
    g.beginPath(); g.arc(o, o, 500, 0, TAU); g.fillStyle = '#707070'; g.fill(); ring(494, 14, HI); ring(478, 8, CUT);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; claw(g, o + Math.cos(a) * 470, o + Math.sin(a) * 470, 74, 58, a + Math.PI, 14); } ring(390, 9, CUT); ring(378, 12, HI);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, x = o + Math.cos(a) * 338, y = o + Math.sin(a) * 338; if (i % 2) spiral(g, x, y, 36, { turns: 2.2, rot: a, ribs: false }); else for (let k = -1; k <= 1; k++) claw(g, x - Math.sin(a) * k * 20, y + Math.cos(a) * k * 20, 44, 17, a, k * 9); }
    ring(296, 12, HI); ring(284, 8, CUT); g.beginPath(); g.arc(o, o, 278, 0, TAU); g.fillStyle = '#484848'; g.fill();
    for (const k of [0, 1]) { const a = k * Math.PI - 0.5; tyrant(g, o + Math.cos(a) * 176, o + Math.sin(a) * 176, 200, 1, a + Math.PI / 2); }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { const a = k * Math.PI + 0.75 + i * 0.17; claw(g, o + Math.cos(a) * 172, o + Math.sin(a) * 172, 88 - i * 5, 26, a, 26); }
    for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; claw(g, o + Math.cos(a) * 66, o + Math.sin(a) * 66, i % 2 ? 34 : 50, 18, a, 8); } g.beginPath(); g.arc(o, o, 72, 0, TAU); g.fillStyle = HI; g.fill(); g.beginPath(); g.arc(o, o, 56, 0, TAU); g.fillStyle = '#000'; g.fill();
  });
  const box = (cx, cy, f) => clip(g, cx * 512, cy * 512, 512, 512, () => { frame(g, 0, 0, 512, 512); f(); });
  box(2, 0, () => { spiral(g, 262, 262, 236, { rot: 0.6 }); });
  box(3, 0, () => { tyrant(g, 268, 262, 390); for (let i = 0; i < 4; i++) claw(g, 60 + i * 26, 462 - i * 4, 90, 24, -1.1, 14, MID); });
  box(2, 1, () => { for (let i = 0; i < 3; i++) { claw(g, 150 + i * 92, 92 - Math.abs(i - 1) * -16, 370 - Math.abs(i - 1) * 40, 74, 1.62, -86); g.beginPath(); g.moveTo(148 + i * 92, 120); g.quadraticCurveTo(170 + i * 92, 260, 214 + i * 84, 392); stroke(g, 7, CUT); } g.beginPath(); g.arc(250, 100, 176, Math.PI * 1.08, Math.PI * 1.94); stroke(g, 26, HI); });
  box(3, 1, () => { meteor(g, 176, 330, 72, -0.82, 330, 6); for (let i = 0; i < 9; i++) claw(g, 60 + i * 50, 474, 46 + 26 * Math.sin(i * 2.4), 48, -Math.PI / 2, 9 * Math.sin(i), HI); });
  // Long friezes, 8:1.
  clip(g, 0, 1024, 2048, 256, () => { g.fillStyle = MID; g.fillRect(0, 0, 2048, 256); g.fillStyle = CUT; g.fillRect(0, 24, 2048, 208); g.fillStyle = '#3a3a3a'; g.fillRect(0, 32, 2048, 192);
    for (let i = 0; i < 32; i++) { const x = i * 64; claw(g, x + 32, 28, 128 + 22 * Math.sin(i * 1.7), 58, Math.PI / 2, 14 * Math.sin(i)); claw(g, x + 64, 230, 104 + 18 * Math.sin(i * 2.3), 54, -Math.PI / 2, 12 * Math.cos(i)); } });
  clip(g, 0, 1280, 2048, 256, () => { g.fillStyle = BG; g.fillRect(0, 0, 2048, 256); for (const y of [10, 246]) { g.fillStyle = HI; g.fillRect(0, y - 8, 2048, 16); g.fillStyle = CUT; g.fillRect(0, y + (y < 99 ? 9 : -16), 2048, 7); }
    for (let i = 0; i < 8; i++) { const x = i * 256; if (i % 4 === 0) spiral(g, x + 122, 130, 104, { turns: 2.7 }); else if (i % 4 === 1) { for (let k = 0; k < 4; k++) claw(g, x + 34 + k * 48, 44, 172, 40, 1.5, -44); } else if (i % 4 === 2) tyrant(g, x + 128, 128, 196, i > 4 ? -1 : 1); else meteor(g, x + 80, 162, 36, -0.62, 168, 5); g.fillStyle = CUT; g.fillRect(x + 246, 26, 8, 204); } });
  box(0, 3, () => { g.beginPath(); g.arc(256, 176, 96, 0, TAU); g.fillStyle = HI; g.fill(); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; claw(g, 256 + Math.cos(a) * 92, 176 + Math.sin(a) * 92, i % 2 ? 40 : 66, 24, a, 8); } g.beginPath(); g.arc(256, 176, 76, 0, TAU); g.fillStyle = '#080808'; g.fill();
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const x = 256 + s * (84 + k * 104), y = 414 + k * 8, m = 0.92 - k * 0.12; // bowing raptors
      g.beginPath(); g.moveTo(x + s * 86 * m, y - 74 * m); g.quadraticCurveTo(x + s * 38 * m, y - 78 * m, x - s * 4, y - 44 * m); g.quadraticCurveTo(x - s * 40 * m, y - 14, x - s * 46 * m, y + 16); stroke(g, 32 * m, HI); g.beginPath(); g.moveTo(x + s * 30 * m, y - 56 * m); g.lineTo(x + s * 44 * m, y); g.lineTo(x + s * 20 * m, y + 40); g.lineTo(x - s * 4, y + 44); stroke(g, 20 * m, HI); claw(g, x - s * 40 * m, y + 16, 56 * m, 30 * m, s > 0 ? 2.6 : 0.54, 0); } });
  box(1, 3, () => { for (let i = 0; i < 7; i++) { const y = 76 + i * 60, w = 178 - Math.abs(i - 2.4) * 17; g.beginPath(); g.ellipse(256, y, 30, 21, 0, 0, TAU); g.fillStyle = HI; g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 30, y); g.quadraticCurveTo(256 + s * w, y - 28, 256 + s * w, y + 56); stroke(g, 20, HI); } } });
  box(2, 3, () => { for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; claw(g, 256 + Math.cos(a) * 170, 256 + Math.sin(a) * 104, i % 2 ? 34 : 62, 30, a, 8); } g.beginPath(); g.ellipse(256, 256, 178, 104, 0, 0, TAU); g.fillStyle = HI; g.fill(); g.beginPath(); g.ellipse(256, 256, 150, 80, 0, 0, TAU); g.fillStyle = '#2c2c2c'; g.fill(); g.beginPath(); g.arc(256, 256, 76, 0, TAU); g.fillStyle = HI; g.fill(); poly(g, [[256, 182], [278, 256], [256, 330], [234, 256]], '#000'); });
  box(3, 3, () => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = 98 + i * 105, y = 98 + j * 105, k = r.int(0, 5); if (k === 0) spiral(g, x, y, 42, { turns: 2, ribs: false, rot: r() * 6 }); else if (k === 1) for (let q = -1; q <= 1; q++) claw(g, x + q * 22, y - 34, 72, 20, 1.57, q * 8); else if (k === 2) meteor(g, x - 12, y + 12, 17, -0.8, 62, 3); else if (k === 3) { g.beginPath(); g.ellipse(x, y, 38, 22, 0, 0, TAU); stroke(g, 10, HI); g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fillStyle = HI; g.fill(); } else if (k === 4) { for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(x - 36, y - 26 + q * 26); g.lineTo(x, y - 38 + q * 26); g.lineTo(x + 36, y - 26 + q * 26); stroke(g, 9, HI); } } else { for (const a of [-2.2, -1.57, -0.94]) claw(g, x, y + 24, 66, 22, a, 0); } } });
  return c;
}

/** 2 x 2 leaf atlas (alpha in all channels): (0,0) fern frond, (1,0) canopy spray, (0,1) palm blade fan, (1,1) hanging moss. Stem at the bottom (moss hangs from the top). */
export function leafCanvas() {
  const c = canvas(1024), g = c.getContext('2d'), r = rng(9); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); const W = '#fff';
  const leaf = (x, y, l, w, a) => { const co = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + co * l * 0.45 - s * w, y + s * l * 0.45 + co * w, x + co * l, y + s * l); g.quadraticCurveTo(x + co * l * 0.45 + s * w, y + s * l * 0.45 - co * w, x, y); g.fillStyle = W; g.fill(); };
  clip(g, 0, 0, 512, 512, () => { poly(g, [[246, 512], [266, 512], [258, 10], [254, 10]], W); for (let i = 0; i < 25; i++) { const t = i / 24, y = 492 - t * 470, l = 236 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)) ** 0.8 * (1 - t * 0.35); for (const s of [-1, 1]) { const a = s > 0 ? -0.42 - t * 0.55 : Math.PI + 0.42 + t * 0.55; leaf(256, y, l * r.range(0.86, 1.05), 15, a); for (let k = 1; k < 5; k++) { const q = (k / 5) * l; leaf(256 + Math.cos(a) * q, y + Math.sin(a) * q, 34 * (1 - k / 7), 8, a + s * -0.8); } } } });
  clip(g, 512, 0, 512, 512, () => { const branch = (x, y, a, l, d) => { const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); stroke(g, 3 + d * 3, W); const n = 5 + d; for (let i = 0; i < n; i++) { const t = (i + 1) / n; leaf(lerp(x, x1, t), lerp(y, y1, t), r.range(34, 58), 13, a + r.sign() * r.range(0.3, 1.2)); } if (d > 0) for (let i = 0; i < 3; i++) { const t = r.range(0.35, 1); branch(lerp(x, x1, t), lerp(y, y1, t), a + r.range(-1, 1), l * r.range(0.5, 0.75), d - 1); } }; for (const a of [-2.5, -2.05, -1.6, -1.15, -0.7]) branch(256, 470, a, 170, 2); });
  clip(g, 0, 512, 512, 512, () => { for (let i = 0; i < 15; i++) { const a = -Math.PI * (0.04 + 0.92 * (i / 14)); leaf(256, 500, 470 * (0.78 + 0.22 * Math.sin(Math.PI * i / 14)) * r.range(0.85, 1), 22, a); } });
  clip(g, 512, 512, 512, 512, () => { for (let i = 0; i < 26; i++) { const x = 20 + i * 18.5 + r.range(-6, 6), l = r.range(190, 500) * (0.55 + 0.45 * Math.sin((Math.PI * i) / 25)); poly(g, [[x - 7, 0], [x + 7, 0], [x + r.range(-10, 10), l]], W); for (let k = 0; k < 9; k++) { const y = (k / 9) * l; leaf(x, y, r.range(16, 32), 6, 1.57 + r.range(-1.1, 1.1)); } } g.fillStyle = W; g.fillRect(0, 0, 512, 10); });
  return c;
}
