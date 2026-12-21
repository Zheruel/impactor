// In-game HUD. set(state) runs every frame and writes to the DOM only when a displayed value changes.
import { text, Num, BONE, svgEl } from './font.js';
import { claw, solid, root, path, rock } from './geom.js';
import { slab, weaponGlyph, ammoGlyph, shieldDisc, meteorEye, meleeClaw, slash3, carve, RAMP, P, box } from './shapes.js';
import { rng } from '../core/util.js';

export const h = (cls, ...kids) => { const e = document.createElement('div'); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WNAME = { jawbreaker: 'JAWBREAKER', ribcage: 'RIBCAGE', extinction: 'EXTINCTION EVENT' };
const play = (el, frames, o) => { el._a?.cancel(); el._a = el.animate(calm.matches ? [{ opacity: 0.9 }, { opacity: 0 }] : frames, typeof o === 'number' ? { duration: o, easing: 'ease-out' } : o); return el._a; };

/** "[RMB] BLOCK" -> key caps and words. */
export function keyLine(str, size = 18) {
  const row = h('kline');
  for (const part of str.split(/(\[[^\]]+\])/)) { const m = part.match(/^\[([^\]]+)\]$/), t = part.trim(); if (m) row.append(keycap(m[1], size)); else if (t) row.append(text(t, { size })); }
  return row;
}
export function keycap(name, size = 18) { const k = h('cap'); k.style.setProperty('--s', size); k.append(text(name, { size: size * 0.72, outline: 0, track: 8 })); return k; }

const CROSS = {
  jawbreaker: { base: 13, k: 30, arms: [45, 135, 225, 315].map((a) => [a, claw([[0, 0, 0], [6, 0, 6], [12, 0, 4.4], [20, 0, 0]])]), dot: [[[-1.7, 0], [0, -1.7], [1.7, 0], [0, 1.7]]] },
  ribcage: { base: 11, k: 24, arms: [[0, claw([[-3, -15, 0], [5, -8, 3.6], [7, 0, 4.4], [5, 8, 3.6], [-3, 15, 0]])], [180, claw([[-3, -15, 0], [5, -8, 3.6], [7, 0, 4.4], [5, 8, 3.6], [-3, 15, 0]])], [90, claw([[0, 0, 0], [5, 0, 3.6], [11, 0, 0]])], [270, claw([[0, 0, 0], [5, 0, 3.6], [11, 0, 0]])]], dot: [[[-1.5, 0], [0, -1.5], [1.5, 0], [0, 1.5]]] },
  extinction: { base: 20, k: 22, arms: [90, 210, 330].map((a) => [a, claw([[0, 0, 0], [8, 0, 9], [15, 0, 5], [24, 0, 0]])]), dot: solid([claw([[0, -8, 0], [0, 0, 5], [0, 8, 0]]), claw([[-8, 0, 0], [0, 0, 5], [8, 0, 0]])]) },
};

export function createHud() {
  const el = h('hud'); el.style.display = 'none';
  // ---- screen edge: roots creep in when close to death, claws mark incoming damage
  const veins = svgEl('svg', { viewBox: '0 0 160 90', preserveAspectRatio: 'none', class: 'veins', 'aria-hidden': 'true' }); { const vs = [], r = rng(8); for (let i = 0; i < 44; i++) { const side = i % 4, t = i % 3 ? (r() < 0.5 ? r() * 0.26 : 1 - r() * 0.26) : r(); const [x, y, a] = side === 0 ? [t * 160, -2, 1.57] : side === 1 ? [162, t * 90, 3.14] : side === 2 ? [t * 160, 92, -1.57] : [-2, t * 90, 0]; const c = Math.abs(t - 0.5) * 2; vs.push(...root(x, y, a + r.range(-0.5, 0.5), 7 + c * 20 * r.range(0.4, 1), 1.5 + c * 1.6, { seed: i + 3, split: 4, depth: 1, seg: 2.8, wig: 0.4, spread: 0.8 })); } veins.append(P(solid(vs), { fill: '#5a0705', stroke: '#b3180c', 'stroke-width': 0.2, 'stroke-linejoin': 'round' })); }
  const hurt = h('hurt'), edge = h('edge', hurt, h('gloom'), veins);
  const dmg = Array.from({ length: 6 }, () => { const s = slash3('dclaw', 150, 74, 20, 19, 9), d = h('dir', s); edge.append(d); return { d, s }; }); let di = 0;

  // ---- crosshair
  const cross = h('cross'), sets = {}; let cur = null;
  for (const id in CROSS) { const c = CROSS[id], g = h('cx cx-' + id), arms = c.arms.map(([a, p]) => { const e = box('-4 -20 40 40', 40, 40, 'arm', P([p])), r = a * Math.PI / 180; g.append(e); return { e, x: Math.cos(r), y: Math.sin(r), a }; }); g.append(box('-10 -10 20 20', 20, 20, 'dot', P(c.dot))); cross.append(g); sets[id] = { ...c, g, arms, last: -1 }; }
  const guard = box('-80 -80 160 160', 160, 160, 'guard', ...[-1, 1].map((s) => P(solid([-0.62, -0.37, -0.12, 0.13, 0.38, 0.63].map((t) => { const q = (r, o) => [Math.cos(t + o) * r * s, Math.sin(t + o) * r]; return claw([[...q(58, -0.1), 8], [...q(64, 0), 7], [...q(74, 0.12), 0]]); })))));
  const hm = {}; const X = (len, w, inr) => [45, 135, 225, 315].map((a) => { const r = a * Math.PI / 180, q = (d, o = 0) => [Math.cos(r) * d - Math.sin(r) * o, Math.sin(r) * d + Math.cos(r) * o]; return claw([[...q(inr), 0], [...q(inr + len * 0.35, 0.6), w], [...q(inr + len), 0]]); });
  const sh = rng(5), bits = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.283 + sh(), d = sh.range(24, 36); return rock(Math.cos(a) * d, Math.sin(a) * d, sh.range(2, 5), sh.range(1.5, 3), 5, i + 2, 0.4); });
  for (const [k, ...ps] of [['hit', P(X(13, 4, 9))], ['armor', P([45, 135, 225, 315].map((a) => { const r = a * Math.PI / 180, q = (d, o) => [Math.cos(r) * d - Math.sin(r) * o, Math.sin(r) * d + Math.cos(r) * o]; return claw([[...q(14, -8), 0], [...q(18, 0), 4], [...q(14, 8), 0]]); }))], ['crit', P(X(22, 6.4, 8)), P(X(9, 2, 34))], ['kill', P(X(34, 9, 7)), P(bits, { class: 'bits' })]]) { hm[k] = box('-50 -50 100 100', 100, 100, 'hm hm-' + k, ...ps); cross.append(hm[k]); }
  cross.append(guard);

  // ---- parry flash
  const ringPath = (n, r, w, l) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, q = (d, o) => [Math.cos(t + o) * d, Math.sin(t + o) * d]; return claw([[...q(r, -Math.PI / n * 0.9), 2], [...q(r + w * 0.5, 0), w], [...q(r + l, Math.PI / n * 1.5), 0]]); });
  const ringA = box('-120 -120 240 240', 240, 240, 'pring', P(ringPath(18, 74, 13, 30))), ringB = box('-120 -120 240 240', 240, 240, 'pring two', P(ringPath(26, 88, 7, 26))), pflash = h('pflash'), ptxt = h('ptxt', text('PERFECT', { size: 30 })), parry = h('parry', pflash, ringB, ringA, ptxt);

  // ---- bottom left: shield disc, health, armour, melee claws
  const disc = shieldDisc(98), hp = slab(236, 19, { seed: 4, cells: 9 }), ar = slab(196, 11, { seed: 8, cells: 8, hot: RAMP.gold, glow: '#fff3cf' }), hpN = new Num(3, { size: 38, cls: 'hpn' }), arN = new Num(3, { size: 19, cls: 'arn' }), mel = [0, 1, 2].map(meleeClaw);
  const hpBox = h('hpbox', hpN.el, h('claws', ...mel)), left = h('left', disc.el, h('vit', hpBox, hp.el, h('arbox', ar.el, arN.el)));
  // ---- bottom right: meteor eye, ammo, weapon
  const eye = meteorEye(112), amN = new Num(3, { size: 54, align: 'right', cls: 'amn' }), mxN = new Num(4, { size: 19, cls: 'mxn' }), wg = h('wgs'), wgs = {}, shN = new Num(3, { size: 18, cls: 'rsn' }), spN = new Num(3, { size: 18, cls: 'rsn' });
  for (const id in WNAME) { wgs[id] = h('wgb', weaponGlyph(id, 118, RAMP.bone, true)); wg.append(wgs[id]); }
  const rsA = h('res', ammoGlyph('shells', 22), shN.el), rsB = h('res', ammoGlyph('spikes', 22), spN.el), wname = h('wname'), names = {}; for (const id in WNAME) { names[id] = text(WNAME[id], { size: 19 }); }
  const right = h('right', h('arms', wname, h('amrow', wg, amN.el, mxN.el), h('resrow', rsA, rsB)), eye.el);

  // ---- combo
  const cbN = new Num(3, { size: 58, prefix: '×', align: 'right', cls: 'cbn' }), cbW = h('cbw'), combo = h('combo', slash3('cbs', 190, 84, 24, 15), cbN.el, cbW), TIERS = [[2, 'BLOODED'], [5, 'RAVENOUS'], [10, 'CARNAGE'], [18, 'CATACLYSM'], [30, 'MASS EXTINCTION']], tierEl = TIERS.map(([, t]) => text(t, { size: 19, align: 'flex-end' })); let tier = -1;
  // ---- boss, banner, prompt, pickups
  const bossName = h('bname'), bossBar = slab(600, 19, { seed: 5, cells: 21, both: true }), notch = (x) => { const s = box('-14 -8 28 48', 21, 36, 'notch', carve(solid([claw([[0, -4, 13], [1, 14, 11], [0, 40, 0]]), claw([[-12, -6, 0], [0, 0, 8], [12, -6, 0]])]), RAMP.bone, 2.6, 5)); s.style.left = `calc(var(--u)*${x})`; return s; }, notches = [notch(400), notch(200)], horn = (d) => box('-10 -44 80 88', 58, 64, 'bhorn ' + (d < 0 ? 'l' : 'r'), carve(solid([claw([[0, 0, 22], [22, -8, 18], [46, -24, 11], [56, -44, 0]]), claw([[0, 2, 18], [24, 12, 14], [44, 24, 8], [62, 22, 0]]), rock(0, 0, 13, 15, 9, 4, 0.2)]), RAMP.bone, 3, 6));
  const boss = h('boss', bossName, h('bbar', horn(-1), horn(1), bossBar.el, ...notches));
  const banner = h('banner'), prompt = h('prompt'), picks = h('picks');
  el.append(edge, cross, parry, left, right, combo, boss, banner, prompt, picks);

  // ---- per-frame state
  const S = { hp: -1, ar: -1, low: null, w: null, am: null, mx: null, sh: null, sp: null, mel: -1, out: null, blk: null, cb: 0, res: null, dry: null };
  const LOW = 0.3;
  function set(s) {
    const mh = s.maxHealth || 100, hv = Math.max(0, Math.ceil(s.health ?? 0)), av = Math.max(0, Math.ceil(s.armor ?? 0));
    if (hv !== S.hp || mh !== S.mh) { hpN.set(hv); hp.set(hv / mh); if (S.hp >= 0 && hv < S.hp) bump(hpN.el); S.hp = hv; S.mh = mh; const q = hv / mh, v = q < LOW ? 0.45 + 0.55 * (1 - q / LOW) : 0; if (v !== S.vein) { S.vein = v; veins.style.opacity = v.toFixed(2); } if ((q < LOW) !== S.low) { S.low = q < LOW; el.classList.toggle('dying', S.low); } }
    if (av !== S.ar) { arN.set(av); ar.set(av / (s.maxArmor || 100)); S.ar = av; }
    if (s.weapon !== S.w) { if (S.w) wgs[S.w]?.classList.remove('on'); wgs[s.weapon]?.classList.add('on'); if (names[s.weapon]) { wname.replaceChildren(names[s.weapon]); play(wname, [{ opacity: 0, transform: 'translateX(14%)' }, { opacity: 1, transform: 'none', offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 1700 }); } if (cur) cur.g.classList.remove('on'); cur = sets[s.weapon] || sets.jawbreaker; cur.g.classList.add('on'); cur.last = -1; S.w = s.weapon; S.am = S.mx = S.dry = null; }
    let am, mx = 0;
    if (s.weapon === 'extinction') am = Math.floor((s.meteor || 0) * 100 + 0.001), mx = -1; else { am = s.ammo ?? (s.weapon === 'ribcage' ? s.spikes : s.shells) ?? 0; mx = s.maxAmmo || 0; }
    if (am !== S.am) { amN.set(am); const d = s.weapon === 'extinction' ? 0 : am <= 0 ? 2 : mx && am / mx <= 0.25 ? 1 : 0; if (d !== S.dry) { S.dry = d; amN.el.classList.toggle('few', d === 1); amN.el.classList.toggle('none', d === 2); } S.am = am; }
    if (mx !== S.mx) { mxN.set(mx < 0 ? '%' : mx ? '/' + mx : ''); S.mx = mx; }
    if (s.shells !== S.sh) { shN.set(s.shells ?? 0); S.sh = s.shells; } if (s.spikes !== S.sp) { spN.set(s.spikes ?? 0); S.sp = s.spikes; }
    eye.set(s.meteor || 0);
    const ml = s.melee | 0; if (ml !== S.mel) { for (let i = 0; i < 3; i++) mel[i].classList.toggle('on', i < ml); S.mel = ml; }
    disc.set(s.shield ?? 1); if (!!s.shieldOut !== S.out) { S.out = !!s.shieldOut; disc.el.classList.toggle('out', S.out); } if (!!s.blocking !== S.blk) { S.blk = !!s.blocking; disc.el.classList.toggle('up', S.blk); cross.classList.toggle('blk', S.blk); }
    const c = s.combo | 0; if (c !== S.cb) { if (c >= 2) { cbN.set(c); let t = 0; while (t < TIERS.length - 1 && c >= TIERS[t + 1][0]) t++; if (t !== tier) { tier = t; cbW.replaceChildren(tierEl[t]); combo.dataset.t = t; } if (c > S.cb) bump(cbN.el, 1.35); } if ((c >= 2) !== (S.cb >= 2)) { combo.classList.toggle('on', c >= 2); if (c < 2) tier = -1; } S.cb = c; }
    const gp = cur.base + Math.min(2, Math.max(0, s.spread || 0)) * cur.k, g2 = Math.round(gp * 2) / 2; if (g2 !== cur.last) { cur.last = g2; for (const a of cur.arms) a.e.style.transform = `translate(calc(var(--u)*${(a.x * g2).toFixed(2)}),calc(var(--u)*${(a.y * g2).toFixed(2)})) rotate(${a.a}deg)`; }
  }
  const bump = (e, k = 1.18) => { if (!calm.matches) play(e, [{ transform: `scale(${k})` }, { transform: 'scale(1)' }], 170); };

  const HM = { hit: [130, 0.75, 1.02], armor: [160, 0.8, 1.05], crit: [230, 0.6, 1.12], kill: [420, 0.5, 1.25] };
  let bossNow = null, bossPh = 0, bannerT = 0, promptNow = null;
  return {
    el, set,
    hitmarker(k = 'hit') { const c = HM[k] || HM.hit, e = hm[k] || hm.hit; play(e, [{ opacity: 1, transform: `scale(${c[1]})` }, { opacity: 1, transform: `scale(${c[2] * 1.08})`, offset: 0.25 }, { opacity: 0.95, transform: `scale(${c[2]})`, offset: 0.55 }, { opacity: 0, transform: `scale(${c[2] * 1.1})` }], c[0]); },
    damageFrom(a = 0, amount = 10) {
      const { d, s } = dmg[di++ % 6], k = Math.min(1.35, 0.62 + amount / 45), x = Math.sin(a), y = -Math.cos(a), m = Math.max(Math.abs(x) / 0.82, Math.abs(y) / 0.72), f = 1 / Math.max(m, 0.9);
      d.style.transform = `translate(${(x * f * 50).toFixed(2)}vw,${(y * f * 50).toFixed(2)}vh) rotate(${(a * 180 / Math.PI + 90).toFixed(1)}deg) scale(${k.toFixed(2)})`;
      play(s, [{ opacity: 0, transform: 'translateX(-46%) scaleX(.4)', clipPath: 'inset(-10% 100% -10% 0)' }, { opacity: 1, transform: 'none', clipPath: 'inset(-10% -10% -10% 0)', offset: 0.1 }, { opacity: 1, clipPath: 'inset(-10% -10% -10% 0)', offset: 0.55 }, { opacity: 0, clipPath: 'inset(-10% -10% -10% 0)' }], 950 + amount * 6);
      play(hurt, [{ opacity: Math.min(0.95, 0.3 + amount / 60) }, { opacity: 0 }], 420);
    },
    parry(perfect) {
      const k = perfect ? 1 : 0.72, t = perfect ? 520 : 330;
      play(ringA, [{ opacity: 1, transform: `scale(${0.35 * k}) rotate(-14deg)` }, { opacity: 1, transform: `scale(${1.1 * k}) rotate(4deg)`, offset: 0.4 }, { opacity: 0, transform: `scale(${1.45 * k}) rotate(10deg)` }], t);
      play(pflash, [{ opacity: perfect ? 0.85 : 0.45 }, { opacity: 0 }], perfect ? 300 : 180);
      if (perfect) { play(ringB, [{ opacity: 0, transform: 'scale(.4) rotate(20deg)' }, { opacity: 1, transform: 'scale(1.35) rotate(-6deg)', offset: 0.45 }, { opacity: 0, transform: 'scale(2) rotate(-14deg)' }], 640); play(ptxt, [{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(1)', offset: 0.16 }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 0, transform: 'scale(.96)' }], 820); }
    },
    boss(name, pct = 1, phase = 1) {
      if (!name) { if (bossNow) { bossNow = null; boss.classList.remove('on'); } return; }
      if (name !== bossNow) { bossNow = name; bossName.replaceChildren(text(name, { size: 27, bevel: BONE, outline: 10, depth: 5 })); boss.classList.add('on'); bossPh = 0; }
      bossBar.set(pct); if (phase !== bossPh) { if (bossPh && phase > bossPh) play(boss, [{ filter: 'brightness(3)', transform: 'translateX(-50%) scale(1.04)' }, { filter: 'brightness(1)', transform: 'translateX(-50%) scale(1)' }], 500); bossPh = phase; notches.forEach((n, i) => n.classList.toggle('past', phase > i + 1)); }
    },
    banner(title, sub, sec = 3) {
      clearTimeout(bannerT); const size = title.length > 16 ? 40 : 56;
      banner.replaceChildren(h('bsmear'), text(title, { size, bevel: BONE, rough: true }), slash3('bslash', 420, 26, 7, 5), sub ? text(sub, { size: 18 }) : ''); banner.classList.remove('off'); banner.classList.add('on'); banner.animate(calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ clipPath: 'polygon(-30% 0,-30% 0,-60% 100%,-60% 100%)' }, { clipPath: 'polygon(-30% 0,150% 0,120% 100%,-60% 100%)' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      bannerT = setTimeout(() => { banner.classList.remove('on'); banner.classList.add('off'); }, sec * 1000);
    },
    prompt(t) { t = t || null; if (t === promptNow) return; promptNow = t; if (t) { prompt.replaceChildren(...t.split('\n').map((l) => keyLine(l, 19))); prompt.classList.add('on'); play(prompt, [{ opacity: 0, transform: 'translate(-50%,30%)' }, { opacity: 1, transform: 'translate(-50%,0)' }], 200); } else prompt.classList.remove('on'); },
    pickup(t) { const p = h('pick', text(t, { size: 20 })); picks.append(p); while (picks.children.length > 4) picks.firstChild.remove(); const a = p.animate([{ opacity: 0, transform: 'translateX(-30%)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: calm.matches ? 'none' : 'translateY(-40%)' }], { duration: 2400, fill: 'forwards' }); a.onfinish = () => p.remove(); },
    reset() { clearTimeout(bannerT); banner.className = 'banner'; picks.replaceChildren(); this.prompt(null); this.boss(null); },
  };
}
