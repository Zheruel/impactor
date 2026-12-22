// In-game HUD. set(state) runs every frame and writes to the DOM only when a displayed value changes.
import { text, Num, svgEl } from './font.js';
import { claw, solid, rock, path } from './geom.js';
import { ammoGlyph, P, box } from './shapes.js';
import { el as h, pic, carved, u } from './art.js';
import { rng, clamp } from '../core/util.js';

export { h };
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WEAPONS = { jawbreaker: 'JAWBREAKER', ribcage: 'RIBCAGE', extinction: 'EXTINCTION EVENT' };
/** Restarts an animation on el. With reduced motion only a short fade is left. */
const play = (el, frames, o) => { el._a?.cancel(); el._a = el.animate(calm.matches ? [{ opacity: 0.9 }, { opacity: 0 }] : frames, typeof o === 'number' ? { duration: o, easing: 'ease-out' } : o); return el._a; };
/** Same, for things that stay visible afterwards: skipped with reduced motion. */
const kick = (el, frames, o) => { if (!calm.matches) play(el, frames, o); };
const polar = (deg, r, o = 0) => { const a = deg * Math.PI / 180; return [Math.cos(a) * r - Math.sin(a) * o, Math.sin(a) * r + Math.cos(a) * o]; };

/** "[RMB] BLOCK" -> key caps and words. */
export function keyLine(str, size = 14) {
  const row = h('kline');
  for (const part of str.split(/(\[[^\]]+\])/)) { const m = part.match(/^\[([^\]]+)\]$/), t = part.trim(); if (m) row.append(keycap(m[1], size)); else if (t) row.append(text(t, { size })); }
  return row;
}
export function keycap(name, size = 14) { const k = h('cap'); k.style.setProperty('--s', size); k.append(text(name, { size: size * 0.78, outline: 0, face: 'text' })); return k; }

/** Pointed bar. set(0..1): the fill snaps, the trail behind it follows late. */
export function gauge(cls, w, ht) {
  const fill = h('gf'), trail = h('gt'), e = h('gauge ' + cls, trail, fill); e.style.width = u(w); e.style.height = u(ht); let last = -1;
  return { el: e, fill, set(v) { const q = Math.round(clamp(v) * 400) / 400; if (q === last) return false; const down = q < last; last = q; const t = `scaleX(${q})`; trail.classList.toggle('late', down); fill.style.transform = t; trail.style.transform = t; return true; } };
}

const CROSS = {
  jawbreaker: { base: 12, k: 30, arms: [45, 135, 225, 315].map((a) => [a, claw([[0, 0, 0], [5, 0, 3.6], [15, 0, 0]])]), dot: [[[-1.5, 0], [0, -1.5], [1.5, 0], [0, 1.5]]] },
  ribcage: { base: 10, k: 24, arms: [[0, claw([[-2, -11, 0], [4, -5, 2.6], [5, 0, 3.2], [4, 5, 2.6], [-2, 11, 0]])], [180, claw([[-2, -11, 0], [4, -5, 2.6], [5, 0, 3.2], [4, 5, 2.6], [-2, 11, 0]])], [90, claw([[0, 0, 0], [3, 0, 2.8], [9, 0, 0]])]], dot: [[[-1.4, 0], [0, -1.4], [1.4, 0], [0, 1.4]]] },
  extinction: { base: 18, k: 22, arms: [90, 210, 330].map((a) => [a, claw([[0, 0, 0], [6, 0, 6.5], [18, 0, 0]])]), dot: solid([claw([[0, -6, 0], [0, 0, 3.4], [0, 6, 0]]), claw([[-6, 0, 0], [0, 0, 3.4], [6, 0, 0]])]) },
};
const TIERS = [[2, 'BLOODED'], [5, 'RAVENOUS'], [10, 'CARNAGE'], [18, 'CATACLYSM'], [30, 'MASS EXTINCTION']];
const MULTI = [[2, 'DOUBLE'], [3, 'TRIPLE'], [4, 'HERD BREAKER'], [6, 'DIE-OFF'], [9, 'WIPED OUT'], [14, 'MASS GRAVE']], MULTI_MS = 1300;
const LOW = 0.3;

export function createHud() {
  const el = h('hud'); el.style.display = 'none';
  // ---- screen edge: blood closes in near death, a red wash and a blade point at whatever hit you
  const wash = Array.from({ length: 3 }, () => h('wash')), edge = h('edge', h('gloom'), ...wash), dmgBox = h('dmg'); let wi = 0;
  const arc = [claw(Array.from({ length: 17 }, (_, i) => { const t = i / 8 - 1; return [...polar(-90 + t * 23, 142 - 5 * t * t), 8.5 * (1 - t * t)]; })), claw([[...polar(-90, 143), 10], [...polar(-90, 160), 0]]), ...[-1, 1].map((k) => claw([[...polar(-90 + k * 5, 143), 5], [...polar(-90 + k * 6.5, 153), 0]]))];
  const dirs = Array.from({ length: 6 }, () => { const s = box('-160 -160 320 320', 320, 320, 'darc', P(solid(arc))), d = h('dir', s); dmgBox.append(d); return { d, s }; }); let di = 0;

  // ---- crosshair
  const cross = h('cross'), sets = {}; let cur = null;
  for (const id in CROSS) { const c = CROSS[id], g = h('cx cx-' + id), arms = c.arms.map(([a, p]) => { const e = box('-4 -20 40 40', 40, 40, 'arm', P([p])), r = a * Math.PI / 180; g.append(e); return { e, x: Math.cos(r), y: Math.sin(r), a }; }); g.append(box('-10 -10 20 20', 20, 20, 'dot', P(c.dot))); cross.append(g); sets[id] = { ...c, g, arms, last: -1 }; }
  const guard = box('-80 -80 160 160', 160, 160, 'guard', ...[-1, 1].map((s) => P(solid([-0.5, -0.25, 0, 0.25, 0.5].map((t) => { const q = (r, o) => [Math.cos(t + o) * r * s, Math.sin(t + o) * r]; return claw([[...q(52, -0.1), 6], [...q(57, 0), 5], [...q(65, 0.12), 0]]); })))));
  const hm = {}, X = (len, w, inr) => [45, 135, 225, 315].map((a) => claw([[...polar(a, inr), 0], [...polar(a, inr + len * 0.3), w], [...polar(a, inr + len), 0]]));
  const sh = rng(5), bits = Array.from({ length: 8 }, (_, i) => { const [x, y] = polar(i / 8 * 360 + sh() * 40, sh.range(26, 37)); return rock(x, y, sh.range(1.6, 3.4), sh.range(1.2, 2.2), 5, i + 2, 0.4); });
  for (const [k, ...ps] of [['hit', P(X(11, 2.8, 9))], ['armor', P([45, 135, 225, 315].map((a) => claw([[...polar(a, 13, -7), 0], [...polar(a, 17), 3.4], [...polar(a, 13, 7), 0]])))], ['crit', P(X(17, 4.6, 8)), P(X(7, 1.6, 29))], ['kill', P(X(28, 6, 8)), P(bits, { class: 'bits' })]]) { hm[k] = box('-50 -50 100 100', 100, 100, 'hm hm-' + k, ...ps); cross.append(hm[k]); }
  // rapid kills: one notch per kill on an arc under the crosshair, and a word from two up
  const pips = Array.from({ length: 9 }, (_, i) => P([claw([[...polar(90 + (4 - i) * 9, 47), 0], [...polar(90 + (4 - i) * 9, 51), 4.4], [...polar(90 + (4 - i) * 9, 60), 0]])], { class: 'pip' })), tally = box('-80 -80 160 160', 160, 160, 'tallyk', ...pips), mword = h('mword'), mwords = MULTI.map(([, t]) => text(t, { size: 13, face: 'head', track: 12 }));
  cross.append(guard, tally, mword);

  // ---- parry
  const ring = (n, r, w, l) => Array.from({ length: n }, (_, i) => { const t = i / n * 360, k = 180 / n; return claw([[...polar(t - k * 0.9, r), 1.4], [...polar(t, r + w * 0.5), w], [...polar(t + k * 1.6, r + l), 0]]); });
  const ringA = box('-120 -120 240 240', 240, 240, 'pring', P(ring(18, 80, 8, 26))), ringB = box('-120 -120 240 240', 240, 240, 'pring two', P(ring(28, 92, 4, 22))), pflash = h('pflash'), ptxt = h('ptxt', text('PERFECT', { size: 17, face: 'head', track: 14 })), parry = h('parry', pflash, ringB, ringA, ptxt);

  // ---- bottom left: shield medallion with its charge ring, health, armour, melee charges
  const R = 29, C = 2 * Math.PI * R, ringEl = svgEl('circle', { r: R, class: 'rv', 'stroke-dasharray': C.toFixed(1), transform: 'rotate(-90)' }), shImg = pic('shield', 58, 58), medL = h('med sh', shImg, box('-34 -34 68 68', 68, 68, 'ring', svgEl('circle', { r: R, class: 'rt' }), ringEl));
  const hp = gauge('hp', 164, 8), ar = gauge('ar', 164, 4), hpN = new Num(3, { size: 25, cls: 'hpn' }), arN = new Num(3, { size: 12, cls: 'arn' }), mel = [0, 1, 2].map(() => box('-3 -2 12 20', 7, 11.7, 'mel', P([claw([[0, 0, 0], [5, 6, 5], [4, 12, 3.6], [-1, 18, 0]])]))), hpFx = h('hpfx'), arB = h('arb', arN.el);
  const left = h('left', medL, h('vit', h('vrow', hpN.el, arB, h('mels', ...mel)), h('bars', hp.el, ar.el, hpFx)));
  // ---- bottom right: ammo, weapon, meteor
  const mRing = svgEl('circle', { r: R, class: 'rv', 'stroke-dasharray': C.toFixed(1), transform: 'rotate(-90)' }), mHot = pic('meteorHot', 58, 58, 'mhot'), mKey = keycap('3', 11), medR = h('med mt', h('mhalo'), pic('meteor', 58, 58), mHot, box('-34 -34 68 68', 68, 68, 'ring', svgEl('circle', { r: R, class: 'rt' }), mRing), mKey); mKey.classList.add('mkey');
  const amN = new Num(3, { size: 33, align: 'right', cls: 'amn' }), mxN = new Num(4, { size: 12, cls: 'mxn' }), wg = h('wgs'), wgs = {}, shN = new Num(3, { size: 11, cls: 'rsn' }), spN = new Num(3, { size: 11, cls: 'rsn' });
  for (const id in WEAPONS) wg.append((wgs[id] = pic(id, 92, 41)));
  const rsA = h('res', ammoGlyph('shells', 13), shN.el), rsB = h('res', ammoGlyph('spikes', 13), spN.el), wname = h('wname'), names = {}; for (const id in WEAPONS) names[id] = text(WEAPONS[id], { size: 12 });
  const right = h('right', h('arms', wname, h('amrow', wg, amN.el, mxN.el), h('resrow', rsA, rsB)), medR);

  // ---- combo, boss, banner, prompt, subtitles, pickups
  const cbN = new Num(3, { size: 36, prefix: '×', align: 'right', cls: 'cbn' }), cbW = h('cbw'), combo = h('combo', cbN.el, h('cbl'), cbW), tierEl = TIERS.map(([, t]) => text(t, { size: 12, track: 14 })); let tier = -1;
  const bossName = h('bname'), boss = h('boss', bossName), bars = {};
  for (const [id, art, w, H, W, L] of [['big', 'barBoss', 764, 116, 580, 15], ['giant', 'barGiant', 584, 116, 400, 12]]) { const g = gauge('foe', W, L), n = h('notches'), e = h('bbar ' + id, g.el, n, pic(art, w, H)); e.style.width = u(W); e.style.height = u(L); boss.append(e); bars[id] = { e, g, n, W }; }
  const banner = h('banner'), prompt = h('prompt'), subs = h('subs'), picks = h('picks');
  el.append(edge, dmgBox, cross, parry, left, right, combo, boss, banner, prompt, subs, picks);

  // ---- per-frame state
  const S = { hp: -1, mh: 0, ar: -1, low: null, w: null, am: null, mx: null, sh: null, sp: null, mel: -1, out: null, blk: null, cb: 0, dry: null, ring: -1, mt: -1, full: false };
  function set(s) {
    const mh = s.maxHealth || 100, hv = Math.max(0, Math.ceil(s.health ?? 0)), av = Math.max(0, Math.ceil(s.armor ?? 0));
    if (hv !== S.hp || mh !== S.mh) { hpN.set(hv); hp.set(hv / mh); if (S.hp >= 0 && hv < S.hp) { bump(hpN.el, 1.22); kick(left, [{ transform: 'translate(-3px,2px)' }, { transform: 'translate(3px,-1px)' }, { transform: 'none' }], 130); } else if (S.hp >= 0 && hv > S.hp + 2) surge('heal'); S.hp = hv; S.mh = mh; const low = hv / mh < LOW; if (low !== S.low) { S.low = low; el.classList.toggle('dying', low); } }
    if (av !== S.ar) { arN.set(av); ar.set(av / (s.maxArmor || 100)); if (S.ar >= 0 && av > S.ar + 2) surge('plate'); if ((av > 0) !== (S.ar > 0)) arB.classList.toggle('off', av <= 0); S.ar = av; }
    if (s.weapon !== S.w) { if (S.w) wgs[S.w]?.classList.remove('on'); const g = wgs[s.weapon]; if (g) { g.classList.add('on'); if (S.w) kick(g, [{ transform: 'translateX(18%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160); } if (names[s.weapon]) { wname.replaceChildren(names[s.weapon]); play(wname, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1500 }); } if (cur) cur.g.classList.remove('on'); cur = sets[s.weapon] || sets.jawbreaker; cur.g.classList.add('on'); cur.last = -1; rsA.classList.toggle('off', s.weapon === 'jawbreaker'); rsB.classList.toggle('off', s.weapon === 'ribcage'); S.w = s.weapon; S.am = S.mx = S.dry = null; }
    let am, mx = 0;
    if (s.weapon === 'extinction') am = Math.floor((s.meteor || 0) * 100 + 0.001), mx = -1; else { am = s.ammo ?? (s.weapon === 'ribcage' ? s.spikes : s.shells) ?? 0; mx = s.maxAmmo || 0; }
    if (am !== S.am) { amN.set(am); const d = s.weapon === 'extinction' ? 0 : am <= 0 ? 2 : mx && am / mx <= 0.25 ? 1 : 0; if (S.am !== null && am > S.am && mx > 0) bump(amN.el, 1.18); if (d !== S.dry) { S.dry = d; amN.el.classList.toggle('few', d === 1); amN.el.classList.toggle('none', d === 2); } S.am = am; }
    if (mx !== S.mx) { mxN.set(mx < 0 ? '%' : mx ? '/' + mx : ''); S.mx = mx; }
    if (s.shells !== S.sh) { shN.set(s.shells ?? 0); S.sh = s.shells; rsA.classList.toggle('zero', !s.shells); } if (s.spikes !== S.sp) { spN.set(s.spikes ?? 0); S.sp = s.spikes; rsB.classList.toggle('zero', !s.spikes); }
    const m = Math.round(clamp(s.meteor || 0) * 50); if (m !== S.mt) { S.mt = m; mRing.style.strokeDashoffset = (C * (1 - m / 50)).toFixed(1); mHot.style.clipPath = m >= 50 ? 'none' : `inset(${(82 - m * 1.28).toFixed(1)}% 0 0 0)`; const f = m >= 50; if (f !== S.full) { S.full = f; medR.classList.toggle('full', f); if (f) kick(medR, [{ transform: 'scale(1.5)', filter: 'brightness(2.4)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], 420); } }
    const ml = s.melee | 0; if (ml !== S.mel) { for (let i = 0; i < 3; i++) mel[i].classList.toggle('on', i < ml); S.mel = ml; }
    const rv = Math.round(clamp(s.shield ?? 1) * 48); if (rv !== S.ring) { if (S.ring >= 0 && rv < S.ring - 2) kick(shImg, [{ transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 180); S.ring = rv; ringEl.style.strokeDashoffset = (C * (1 - rv / 48)).toFixed(1); medL.classList.toggle('low', rv <= 14); }
    if (!!s.shieldOut !== S.out) { S.out = !!s.shieldOut; medL.classList.toggle('out', S.out); if (!S.out) spin(300); } if (!!s.blocking !== S.blk) { S.blk = !!s.blocking; medL.classList.toggle('up', S.blk); cross.classList.toggle('blk', S.blk); }
    const c = s.combo | 0; if (c !== S.cb) { if (c >= 2) { cbN.set(c); let t = 0; while (t < TIERS.length - 1 && c >= TIERS[t + 1][0]) t++; const up = t !== tier; if (up) { tier = t; cbW.replaceChildren(tierEl[t]); combo.dataset.t = t; } if (c > S.cb) bump(cbN.el, up ? 1.5 : 1.22); } if ((c >= 2) !== (S.cb >= 2)) { combo.classList.toggle('on', c >= 2); if (c < 2) tier = -1; } S.cb = c; }
    const gp = cur.base + Math.min(2, Math.max(0, s.spread || 0)) * cur.k, g2 = Math.round(gp * 2) / 2; if (g2 !== cur.last) { cur.last = g2; for (const a of cur.arms) a.e.style.transform = `translate(calc(var(--u)*${(a.x * g2).toFixed(2)}),calc(var(--u)*${(a.y * g2).toFixed(2)})) rotate(${a.a}deg)`; }
  }
  const bump = (e, k = 1.18) => kick(e, [{ transform: `scale(${k})` }, { transform: 'scale(1)' }], 180);
  const spin = (ms) => kick(shImg, [{ transform: 'rotate(-200deg) scale(1.12)' }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.1,.7,.2,1)' });
  const surge = (k) => { hpFx.className = 'hpfx fx-' + k; play(hpFx, [{ opacity: 1, transform: 'translateX(-30%)' }, { opacity: 1, offset: 0.4 }, { opacity: 0, transform: 'translateX(110%)' }], 480); };

  const HM = { hit: [110, 0.8, 1.04], armor: [140, 0.8, 1.06], crit: [200, 0.62, 1.12], kill: [300, 0.5, 1.2] };
  let bossNow = null, bossPh = 0, bossBar = null, bannerT = 0, promptNow = null, subT = 0, kills = 0, killAt = 0;
  const chain = () => {
      const n = Math.min(9, kills), off = (9 - n) >> 1; for (let i = 0; i < 9; i++) pips[i].classList.toggle('on', i >= off && i < off + n); play(tally, [{ opacity: 1, transform: 'scale(1.18)' }, { opacity: 1, transform: 'scale(1)', offset: 0.12 }, { opacity: 1, transform: 'scale(1)', offset: 0.75 }, { opacity: 0, transform: 'scale(.96)' }], MULTI_MS);
      let w = 0; while (w < MULTI.length - 1 && kills >= MULTI[w + 1][0]) w++; if (mword.firstChild !== mwords[w]) mword.replaceChildren(mwords[w]); play(mword, [{ opacity: 1, transform: 'scale(1.45)' }, { opacity: 1, transform: 'scale(1)', offset: 0.1 }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(1)' }], MULTI_MS - 200);
  };
  return {
    el, set,
    enter() { kick(left, [{ transform: 'translateX(-14%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320); kick(right, [{ transform: 'translateX(14%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320); },
    hitmarker(k = 'hit') {
      const c = HM[k] || HM.hit; play(hm[k] || hm.hit, [{ opacity: 1, transform: `scale(${c[1]})` }, { opacity: 1, transform: `scale(${c[2]})`, offset: 0.25 }, { opacity: 0, transform: `scale(${c[2] * 1.06})` }], c[0]);
      if (k !== 'kill') return; const now = performance.now(); kills = now - killAt < MULTI_MS ? kills + 1 : 1; killAt = now; if (kills > 1) chain();
    },
    /** The game counted a chain of n quick kills. */
    multikill(n) { kills = Math.max(kills, n | 0); killAt = performance.now(); if (kills > 1) chain(); },
    damageFrom(a = 0, amount = 10) {
      const { d, s } = dirs[di++ % 6], k = Math.min(1.25, 0.86 + amount / 90), deg = (a * 180 / Math.PI).toFixed(1); d.style.transform = `rotate(${deg}deg)`; s.style.opacity = 0;
      play(s, [{ opacity: 1, transform: `scale(${k * 1.22})` }, { opacity: 1, transform: `scale(${k})`, offset: 0.12 }, { opacity: 0.9, transform: `scale(${k})`, offset: 0.55 }, { opacity: 0, transform: `scale(${k * 0.97})` }], 620 + Math.min(500, amount * 8));
      const w = wash[wi++ % 3]; w.style.transform = `translate(-50%,-50%) rotate(${deg}deg)`; play(w, [{ opacity: Math.min(1, 0.35 + amount / 45) }, { opacity: 0 }], 460);
    },
    parry(perfect) {
      const k = perfect ? 1 : 0.76, t = perfect ? 380 : 240; spin(perfect ? 520 : 340);
      play(ringA, [{ opacity: 1, transform: `scale(${0.5 * k}) rotate(-24deg)` }, { opacity: 1, transform: `scale(${1.06 * k}) rotate(2deg)`, offset: 0.35 }, { opacity: 0, transform: `scale(${1.5 * k}) rotate(12deg)` }], t);
      play(pflash, [{ opacity: perfect ? 0.6 : 0.3 }, { opacity: 0 }], perfect ? 240 : 150);
      if (perfect) { play(ringB, [{ opacity: 0, transform: 'scale(.5) rotate(26deg)' }, { opacity: 1, transform: 'scale(1.3) rotate(-4deg)', offset: 0.4 }, { opacity: 0, transform: 'scale(2.1) rotate(-14deg)' }], 500); play(ptxt, [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.14 }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(1)' }], 700); }
    },
    boss(name, pct = 1, phase = 1, phases = 3) {
      if (!name) { if (bossNow) { bossNow = null; boss.classList.remove('on'); } return; }
      if (name !== bossNow) { bossNow = name; bossPh = 0; bossBar = bars[phases > 1 ? 'big' : 'giant']; for (const k in bars) bars[k].e.classList.toggle('use', bars[k] === bossBar); bossName.replaceChildren(carved(name, { size: phases > 1 ? 19 : 15, track: 14 })); bossBar.n.replaceChildren(...Array.from({ length: Math.max(0, phases - 1) }, (_, i) => { const n = h('notch'); n.style.left = `${(phases - 1 - i) / phases * 100}%`; return n; })); bossBar.g.set(pct); boss.classList.add('on'); kick(bossBar.e, [{ clipPath: 'inset(-60px 50% -60px 50%)' }, { clipPath: 'inset(-60px -120px -60px -120px)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
      bossBar.g.set(pct); if (phase !== bossPh) { if (bossPh && phase > bossPh) kick(boss, [{ filter: 'brightness(3.5)', transform: 'translateX(-50%) scale(1.05)' }, { filter: 'brightness(1)', transform: 'translateX(-50%) scale(1)' }], 520); bossPh = phase; for (let i = 0; i < bossBar.n.children.length; i++) bossBar.n.children[i].classList.toggle('past', phase > i + 1); }
    },
    banner(title, sub, sec = 3) {
      clearTimeout(bannerT); const t = carved(title, { size: title.length > 16 ? 32 : 42, track: 10 }), rl = pic('rule', 420, 26.7, 'brule'), sb = sub ? h('bsub', text(sub, { size: 14, track: 18 })) : null; banner.replaceChildren(h('bshade'), t, rl, sb || ''); banner.classList.remove('off'); banner.classList.add('on');
      if (calm.matches) banner.animate([{ opacity: 0 }, { opacity: 1 }], 150); else { t.animate([{ opacity: 0, transform: 'scale(1.35)', filter: 'brightness(4)' }, { opacity: 1, transform: 'scale(1)', filter: 'brightness(2)', offset: 0.45 }, { opacity: 1, transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 380, easing: 'cubic-bezier(.3,0,.2,1)' }); rl.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 420, delay: 130, fill: 'backwards', easing: 'cubic-bezier(.1,.8,.2,1)' }); sb?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 300, fill: 'backwards' }); }
      bannerT = setTimeout(() => { banner.classList.remove('on'); banner.classList.add('off'); }, sec * 1000);
    },
    prompt(t) { t = t || null; if (t === promptNow) return; promptNow = t; if (t) { prompt.replaceChildren(...t.split('\n').map((l) => keyLine(l, 14))); prompt.classList.add('on'); kick(prompt, [{ opacity: 0, transform: 'translate(-50%,25%)' }, { opacity: 1, transform: 'translate(-50%,0)' }], 130); } else prompt.classList.remove('on'); },
    subtitle(who, line, sec = 4) { clearTimeout(subT); if (!line) { subs.classList.remove('on'); return; } const L = String(line).length, n = L / Math.ceil(L / 60) * 1.12, out = ['']; for (const w of String(line).split(' ')) { const l = out[out.length - 1]; if (l && l.length + w.length > n) out.push(w); else out[out.length - 1] = l ? `${l} ${w}` : w; } subs.replaceChildren(who ? text(who, { size: 10.5, track: 26, cls: 'who' }) : '', ...out.map((l) => text(l, { size: 15 }))); subs.classList.add('on'); subT = setTimeout(() => subs.classList.remove('on'), sec * 1000); },
    pickup(t) { const k = /HEALTH/i.test(t) ? 'heal' : /ARMOR/i.test(t) ? 'plate' : /SHELL|SPIKE/i.test(t) ? '' : 'gain', p = h('pick ' + k, text(t, { size: 13, face: 'head', track: 10 })); picks.append(p); while (picks.children.length > 4) picks.firstChild.remove(); const a = p.animate([{ opacity: 0, transform: calm.matches ? 'none' : 'translateX(-20%)' }, { opacity: 1, transform: 'none', offset: 0.07 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'none' }], { duration: 1700, fill: 'forwards' }); a.onfinish = () => p.remove(); },
    reset() { clearTimeout(bannerT); banner.className = 'banner'; picks.replaceChildren(); kills = 0; this.prompt(null); this.boss(null); this.subtitle(null); },
  };
}
