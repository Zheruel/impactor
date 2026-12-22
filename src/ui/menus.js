// Loading, title, pause, settings, controls, death and victory. One keyboard and mouse driver for all of them.
import { text } from './font.js';
import { claw } from './geom.js';
import { P, box } from './shapes.js';
import { logo } from './logo.js';
import { el as h, pic, carved, u, preload } from './art.js';
import { keycap, calm } from './hud.js';
import { clamp } from '../core/util.js';

export const DEFAULTS = { sensitivity: 1, fov: 95, master: 0.8, music: 0.7, sfx: 0.9, difficulty: 'hunter', painterly: 0.7, shake: 1, invertY: false };
const pc = (v) => Math.round(v * 100) + '%';
const ROWS = [
  { k: 'sensitivity', t: 'MOUSE SENSITIVITY', min: 0.1, max: 3, step: 0.05, f: (v) => v.toFixed(2) }, { k: 'invertY', t: 'INVERT Y', opts: [[false, 'OFF'], [true, 'ON']] }, { k: 'fov', t: 'FIELD OF VIEW', min: 70, max: 120, step: 1, f: (v) => String(Math.round(v)) },
  { k: 'difficulty', t: 'DIFFICULTY', opts: [['hatchling', 'HATCHLING'], ['hunter', 'HUNTER'], ['apex', 'APEX']] },
  { k: 'master', t: 'MASTER VOLUME', min: 0, max: 1, step: 0.05, f: pc }, { k: 'music', t: 'MUSIC', min: 0, max: 1, step: 0.05, f: pc }, { k: 'sfx', t: 'EFFECTS', min: 0, max: 1, step: 0.05, f: pc },
  { k: 'painterly', t: 'PAINT STRENGTH', min: 0, max: 1, step: 0.05, f: pc }, { k: 'shake', t: 'SCREEN SHAKE', min: 0, max: 1, step: 0.05, f: pc },
];
export const CONTROLS = [[['W', 'A', 'S', 'D'], 'MOVE'], [['SHIFT'], 'SPRINT'], [['SPACE'], 'JUMP'], [['LMB'], 'FIRE'], [['RMB'], 'BLOCK / PARRY'], [['RMB', '+', 'LMB'], 'SHIELD CHARGE'], [['Q'], 'THROW SHIELD'], [['E'], 'MELEE'], [['1', '2', '3', '/', 'WHEEL'], 'WEAPONS'], [['ESC'], 'PAUSE']];
const DEATH = ['THE EARTH KEEPS WHAT IT BURIES.', 'SIXTY SIX MILLION YEARS. FOR THAT?', 'THEY WILL PICK YOU CLEAN.', 'EVEN MOUNTAINS FALL. GET UP.'];
const TIPS = ['WHAT GLOWS CYAN CAN BE PARRIED.', 'PARRIES FEED THE METEOR.', 'A THROWN SHIELD STICKS IN BIG PREY.', 'BLOCK AND FIRE TOGETHER TO CHARGE.', 'STAND STILL AND YOU ARE A FOSSIL.'];
const RANKS = { S: 'WORLD ENDER', A: 'APEX', B: 'PREDATOR', C: 'SCAVENGER', D: 'FOSSIL' };

export function createMenus(rootEl, hooks) {
  let act = null, opened = 0, settings = { ...DEFAULTS }, onChange = null; const snd = (n) => hooks.sound(n);
  // ---------- input
  const live = () => act && performance.now() - opened > (act.delay || 0);
  addEventListener('keydown', (e) => {
    if (!act || e.timeStamp <= opened) return; const c = e.code; let used = true;
    if (!live()) used = c === 'Enter' || c === 'Space';
    else if (c === 'ArrowUp' || c === 'KeyW') act.move(-1); else if (c === 'ArrowDown' || c === 'KeyS') act.move(1); else if (c === 'Tab') act.move(e.shiftKey ? -1 : 1);
    else if (c === 'ArrowLeft' || c === 'KeyA') act.adjust(-1); else if (c === 'ArrowRight' || c === 'KeyD') act.adjust(1);
    else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!e.repeat) act.go(); } else if (c === 'Escape') { if (!e.repeat) act.back?.(); } else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /** A focusable column. items: { el, go, adjust } */
  function menu(items, { back, delay = 0, start = 0 } = {}) {
    const m = { items, i: -1, back, delay, select(i, quiet) { if (i === m.i) return; items[m.i]?.el.classList.remove('sel'); m.i = i; const e = items[i].el; e.classList.add('sel'); e.focus?.({ preventScroll: true }); if (!quiet) snd('uiHover'); }, move(d) { m.select((m.i + d + items.length) % items.length); }, adjust(d) { const it = items[m.i]; if (it?.adjust) it.adjust(d); else m.move(d); }, go() { items[m.i]?.go?.(); } };
    items.forEach((it, i) => { it.el.addEventListener('pointermove', () => { if (act === m && live()) m.select(i); }); if (it.go && !it.own) it.el.addEventListener('click', (e) => { if (act === m && live()) { m.select(i, true); it.go(e); } }); });
    m.use = () => { act = m; opened = performance.now(); if (m.i < 0) m.select(start, true); else items[m.i].el.focus?.({ preventScroll: true }); }; return m;
  }
  const press = (b, go) => () => { snd('uiSelect'); if (!calm.matches) b.animate([{ filter: 'brightness(2.6)' }, { filter: 'brightness(1)' }], 240); go(); };
  /** Plain entry: a word that lights up between two closing blades. */
  const button = (label, go, size = 21) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mi'; b.tabIndex = -1; b.append(pic('blade', 104, 29.3, 'bl'), text(label, { size, face: 'head', track: 12 }), pic('blade', 104, 29.3, 'bl r')); return { el: b, go: press(b, go) }; };
  /** Forged plate for the one action that matters on a screen. */
  const plate = (label, go) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'plate'; b.tabIndex = -1; b.append(pic('plate', 420, 70.4), pic('plateHot', 420, 70.4, 'ph'), carved(label, { size: 22.5, track: 13 })); return { el: b, go: press(b, go) }; };

  // ---------- settings
  function settingsView(back) {
    const items = ROWS.map((r) => {
      const val = h('sval'), el = h('srow'), show = (t) => val.replaceChildren(text(t, { size: 14 })), put = (v) => { if (v === settings[r.k]) return false; settings[r.k] = v; draw(); onChange?.({ ...settings }, r.k); hooks.change?.({ ...settings }, r.k); return true; }; let draw, it; el.tabIndex = -1;
      if (r.opts) { const L = box('0 0 54 100', 9, 16.7, 'arr', P([claw([[50, 6, 0], [30, 28, 13], [10, 50, 12], [30, 72, 13], [50, 94, 0]])])), R = L.cloneNode(true); R.classList.add('r'); const ctl = h('sopt', L, val, R), step = (d) => { const i = r.opts.findIndex((o) => o[0] === settings[r.k]); put(r.opts[(i + d + r.opts.length) % r.opts.length][0]); snd('uiSelect'); }; draw = () => { const t = r.opts.find((o) => o[0] === settings[r.k])?.[1] ?? r.opts[0][1]; show(t); el.setAttribute('aria-label', `${r.t}: ${t}`.toLowerCase()); }; el.setAttribute('role', 'button'); el.append(text(r.t, { size: 14 }), ctl); it = { el, adjust: step, go: (e) => step(e && L.contains(e.target) ? -1 : 1) }; }
      else { const fill = h('sfill'), knob = h('sknob'), track = h('strack', fill, h('sknobs', knob)), bar = h('sbar', track), at = (e) => { const b = track.getBoundingClientRect(), v = clamp((e.clientX - b.left) / b.width); put(+(Math.round((r.min + v * (r.max - r.min)) / r.step) * r.step).toFixed(3)); };
        bar.addEventListener('pointerdown', (e) => { bar.setPointerCapture(e.pointerId); at(e); }); bar.addEventListener('pointermove', (e) => { if (bar.hasPointerCapture(e.pointerId)) at(e); }); bar.addEventListener('pointerup', () => snd('uiHover'));
        draw = () => { const v = settings[r.k], k = clamp((v - r.min) / (r.max - r.min)); fill.style.transform = `scaleX(${k})`; knob.style.left = `${k * 100}%`; show(r.f(v)); el.setAttribute('aria-valuenow', v); }; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', r.t.toLowerCase()); el.setAttribute('aria-valuemin', r.min); el.setAttribute('aria-valuemax', r.max); el.append(text(r.t, { size: 14 }), bar, val); it = { el, adjust: (d) => { if (put(+clamp(Math.round((settings[r.k] + d * r.step * (r.k === 'fov' ? 5 : 1)) / r.step) * r.step, r.min, r.max).toFixed(3))) snd('uiHover'); } }; }
      draw(); return it;
    });
    const b = button('BACK', back, 18); return { el: h('view page sett', carved('SETTINGS', { size: 42, track: 10 }), pic('rule', 440, 28), h('rows', ...items.map((i) => i.el)), b.el), menu: menu([...items, b], { back: () => { snd('uiSelect'); back(); } }) };
  }
  function controlsView(back) {
    const rows = CONTROLS.map(([ks, t]) => h('crow', h('ckeys', ...ks.map((k) => (k === '+' || k === '/' ? text(k, { size: 12 }) : keycap(k, 15)))), text(t, { size: 14 }))), b = button('BACK', back, 18);
    return { el: h('view page ctrl', carved('CONTROLS', { size: 42, track: 10 }), pic('rule', 440, 28), h('rows', ...rows), b.el), menu: menu([b], { back: () => { snd('uiSelect'); back(); } }) };
  }
  /** Shell with a main view and sub pages. The first entry can be a forged plate. */
  function shell(cls, main, items, { back, onSettings, lead } = {}) {
    const col = h('col'), el = h('screen ' + cls, h('shade'), col), swap = (v) => { col.replaceChildren(v.el); el.classList.toggle('sub', v.el !== main); v.menu.use(); if (!calm.matches) v.el.animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 170, easing: 'ease-out' }); };
    const home = { el: main }, goHome = () => swap(home); const list = items.map(([t, f], i) => (lead && !i ? plate : button)(t, f === 'settings' ? () => { onSettings?.(); swap(settingsView(goHome)); } : f === 'controls' ? () => swap(controlsView(goHome)) : f, lead ? 16 : 21));
    main.append(lead ? h('list lead', list[0].el, h('lrow', ...list.slice(1).map((i) => i.el))) : h('list', ...list.map((i) => i.el))); home.menu = menu(list, { back }); el._home = () => { col.replaceChildren(main); home.menu.use(); }; el._page = (p) => swap(p === 'settings' ? settingsView(goHome) : controlsView(goHome)); return el;
  }
  const show = (el) => { rootEl.append(el); if (!calm.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); return el; };
  const drop = (el, ms = 200) => { if (!el) return null; act = null; el.classList.add('gone'); document.activeElement?.blur?.(); const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); a.onfinish = () => el.remove(); return null; };

  let ld = null, title = null, pause = null, end = null, stopTally = null;
  const adopt = (s, cb) => { if (s) settings = { ...settings, ...s }; if (cb) onChange = cb; };
  const LOGO_W = 820;
  // Loading keeps moving on the compositor, so it stays alive while the main thread builds the world: each step runs on toward the next one.
  const STEPS = [0.02, 0.08, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88, 0.93, 1], RAMP_MS = 380, CREEP_MS = 9000;
  const heat = (p) => 97 - p * 84; // how far down (percent of the logo) the molten level sits
  const flow = (e, prop, from, mid, to, done) => { e._a?.cancel(); e._a = e.animate(done ? [{ transform: prop(from) }, { transform: prop(to) }] : [{ transform: prop(from), easing: 'ease-out' }, { transform: prop(mid), offset: RAMP_MS / CREEP_MS, easing: 'cubic-bezier(.1,.6,.4,1)' }, { transform: prop(to) }], { duration: done ? 220 : CREEP_MS, fill: 'forwards' }); };
  const embers = (n) => h('embers', ...Array.from({ length: n }, (_, i) => { const e = document.createElement('i'), r = (k) => (Math.sin(i * 91.7 + k * 47.3) * 43758.5 % 1 + 1) % 1; e.style.cssText = `left:${(r(1) * 100).toFixed(1)}%;--s:${(1.6 + r(2) * 2.6).toFixed(1)};--x:${((r(3) - 0.5) * 220).toFixed(0)};animation-duration:${(5 + r(4) * 7).toFixed(1)}s;animation-delay:-${(r(5) * 12).toFixed(1)}s`; return e; }));
  const api = {
    get settings() { return { ...settings }; },
    // ---------- loading: the wordmark lies cold and fills with molten metal
    loading(pct, label) {
      if (pct == null) { if (ld) drop(ld.el, 300); ld = null; return; }
      if (!ld) {
        const lg = logo({ width: LOGO_W, sweep: true }), inner = pic('logoHot'), fill = h('lg-fill', inner), pf = h('lpf'), lab = h('llab'); lg.classList.add('cold'); lg.append(fill);
        ld = { el: h('screen load', h('lglow'), embers(16), lg, h('lprog', pf), lab, h('ltip', text(TIPS[Math.random() * TIPS.length | 0], { size: 13 }))), lg, fill, inner, pf, lab, p: -1, t: null, at: 0, a: 0, b: 0, c: 0 }; rootEl.append(ld.el); const b = lg.firstChild; if (!b.complete) { lg.style.opacity = 0; b.decode?.().catch(() => {}).then(() => { lg.style.opacity = ''; if (!calm.matches) lg.animate([{ opacity: 0 }, { opacity: 1 }], 500); }); } preload();
      }
      const p = clamp(pct), now = performance.now();
      if (p > ld.p) { const t = now - ld.at, k = ld.p < 0 ? 0 : t < RAMP_MS ? ld.a + (ld.b - ld.a) * (1 - (1 - t / RAMP_MS) ** 2) : ld.b + (ld.c - ld.b) * (1 - (1 - Math.min(1, t / CREEP_MS)) ** 2.2), from = clamp(Math.max(k, 0), 0, 1), done = p >= 1, next = STEPS.find((s) => s > p + 0.004) ?? 1; ld.a = from; ld.b = Math.max(from, p); ld.c = done ? 1 : Math.max(ld.b, next - 0.006); ld.at = now; ld.p = p; const { a, b, c } = ld; flow(ld.fill, (v) => `translateY(${heat(v)}%)`, a, b, c, done); flow(ld.inner, (v) => `translateY(${-heat(v)}%)`, a, b, c, done); flow(ld.pf, (v) => `scaleX(${v})`, a, b, c, done); }
      if (label !== undefined && label !== ld.t) { ld.t = label; ld.lab.replaceChildren(label ? text(label, { size: 13, track: 22 }) : ''); }
      if (p >= 1 && !ld.done) { ld.done = true; const me = ld; setTimeout(() => { if (ld === me) api.loading(null); }, 900); }
    },
    // ---------- title: an album cover. Logo above, hero and eclipse in the middle (3D), one forged button below.
    title({ onStart, onSettings, settings: s, onChange: cb } = {}) {
      const from = ld; adopt(s, cb); if (end) api.hideEnd(); drop(pause); pause = null; title?.remove();
      const lg = logo({ width: LOGO_W }), view = h('view main', lg, h('gap')); title = shell('title', view, [['MAKE IMPACT', () => onStart?.()], ['SETTINGS', 'settings'], ['CONTROLS', 'controls']], { onSettings, lead: true }); title._logo = lg; const list = view.lastChild;
      if (from) { // the molten logo rises off the loading screen and cools into steel
        ld = null; const y0 = from.lg.getBoundingClientRect().top; rootEl.append(title); title._home(); from.el.remove(); const y1 = lg.getBoundingClientRect().top; if (calm.matches) return; const veil = h('veil'), flash = h('strike'); title.prepend(veil); title.append(flash);
        veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, delay: 160, fill: 'both', easing: 'cubic-bezier(.3,0,.4,1)' }).onfinish = () => veil.remove(); flash.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.8)', offset: 0.18 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)' }], { duration: 900, fill: 'both', easing: 'ease-out' }).onfinish = () => flash.remove();
        lg.animate([{ transform: `translateY(${y0 - y1}px)` }, { transform: `translateY(${y0 - y1}px) scale(1.06)`, offset: 0.12 }, { transform: 'none' }], { duration: 1500, easing: 'cubic-bezier(.5,0,.1,1)' }); lg.hot.animate([{ opacity: 1 }, { opacity: 1, offset: 0.22 }, { opacity: 0 }], { duration: 2600, easing: 'ease-in-out' });
        list.animate([{ opacity: 0, transform: 'translateY(14%)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 1050, fill: 'backwards', easing: 'cubic-bezier(.2,.7,.2,1)' });
      } else { show(title); title._home(); if (!calm.matches) lg.hot.animate([{ opacity: 0.8 }, { opacity: 0 }], 1100); }
    },
    /** The strike: the wordmark splits, the screen goes black for the next scene to open on. */
    hideTitle() {
      const t = title; title = null; if (!t) return; if (calm.matches || t.classList.contains('sub') || !t._logo) { drop(t, 350); return; } act = null; t.classList.add('gone'); document.activeElement?.blur?.();
      const lg = t._logo, r = lg.getBoundingClientRect(), blk = h('black'), flash = h('strike'), half = (s) => { const c = lg.cloneNode(true); c.className = 'logo half'; c.style.cssText += `;left:${r.left}px;top:${r.top}px;clip-path:inset(-20% ${s < 0 ? '50%' : '-20%'} -20% ${s < 0 ? '-20%' : '50%'})`; const hot = c.querySelector('.lg-hot'); c.querySelector('.lg-band')?.remove(); hot.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 160, fill: 'forwards' }); c.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.985)', opacity: 1, offset: 0.16 }, { transform: `translate(${s * 9}%,-2%) rotate(${s * 2.2}deg) scale(1.12)`, opacity: 1, offset: 0.5 }, { transform: `translate(${s * 30}%,-5%) rotate(${s * 6}deg) scale(1.42)`, opacity: 0 }], { duration: 780, fill: 'forwards', easing: 'cubic-bezier(.4,0,.7,1)' }); return c; };
      t.replaceChildren(blk, half(-1), half(1), flash); flash.style.top = `${r.top + r.height * 0.55}px`; flash.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.1)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(.7)', offset: 0.22 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.7)' }], { duration: 760, fill: 'both', easing: 'ease-out' });
      t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, delay: 860, fill: 'forwards' }).onfinish = () => t.remove();
    },
    // ---------- pause
    pause({ onResume, onRestart, onQuit, settings: s, onChange: cb } = {}) {
      adopt(s, cb); pause?.remove(); pause = shell('paused', h('view main', carved('DORMANT', { size: 62, track: 10 }), pic('rule', 520, 33), h('tag', text('THE DEAD CAN WAIT. THEY ARE GOOD AT IT.', { size: 13 }))), [['RESUME', () => onResume?.()], ['SETTINGS', 'settings'], ['CONTROLS', 'controls'], ['LAST CHECKPOINT', () => onRestart?.()], ['QUIT TO TITLE', () => onQuit?.()]], { back: () => { snd('uiSelect'); onResume?.(); } }); show(pause); pause._home();
    },
    hidePause() { pause = drop(pause, 120); },
    page(p) { (pause || title)?._page(p); },
    // ---------- death
    death({ onRetry } = {}) {
      end?.remove(); const word = h('dword', pic('extinct', 780, 260)), line = h('tag', text(DEATH[Math.random() * DEATH.length | 0], { size: 15 })), b = plate('RISE AGAIN', () => { api.hideEnd(); onRetry?.(); });
      end = h('screen dead', h('shade'), h('dglow'), h('view', word, line, h('list lead', b.el))); rootEl.append(end); menu([b], { delay: 650 }).use(); if (calm.matches) return;
      end.animate([{ opacity: 0 }, { opacity: 1 }], 240); word.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(.985)', opacity: 1, offset: 0.62 }, { transform: 'scale(1.012)', offset: 0.8 }, { transform: 'scale(1)' }], { duration: 480, delay: 120, fill: 'backwards', easing: 'cubic-bezier(.7,0,.9,.6)' }); word.firstChild.animate([{ filter: 'brightness(5)' }, { filter: 'brightness(1)' }], { duration: 700, delay: 420, fill: 'backwards', easing: 'ease-out' }); for (const [e, d] of [[line, 620], [end.lastChild.lastChild, 780]]) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: d, fill: 'backwards' });
    },
    hideEnd() { stopTally?.(); stopTally = null; end = drop(end, 220); },
    // ---------- victory
    victory(v = {}, { onAgain } = {}) {
      end?.remove(); stopTally?.(); const mm = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), acc = (v.accuracy || 0) <= 1 ? (v.accuracy || 0) * 100 : v.accuracy;
      const T = [['TIME', v.time || 0, mm], ['KILLS', v.kills || 0], ['PARRIES', v.parries || 0], ['PERFECT PARRIES', v.perfect || 0], ['ACCURACY', acc, (x) => Math.round(x) + '%'], ['DAMAGE TAKEN', v.damageTaken || 0]].map(([t, n, f = (x) => String(Math.round(x))]) => { const val = h('tval'); return { n, f, val, el: h('trow', text(t, { size: 14 }), h('tline'), val), last: null }; });
      const rank = String(v.rank ?? 'A').toUpperCase(), big = rank.length <= 2, medal = h('medal', pic('medal', 176, 176), h('mglyph', carved(rank, { size: big ? 64 : Math.min(28, 230 / rank.length) }))), rname = h('rname', big && RANKS[rank[0]] ? carved(RANKS[rank[0]], { size: 24, track: 10 }) : null), rbox = h('rank', medal, rname);
      const b = plate('FALL AGAIN', () => { api.hideEnd(); onAgain?.(); }), body = h('wview', h('wcol', h('whead', carved('EXTINCTION', { size: 47, track: 8 }), pic('rule', 380, 24.2), h('tag', text('THE PACT IS ASH. SO ARE THEY.', { size: 14 }))), h('trows', ...T.map((t) => t.el)), rbox), h('list lead', b.el)); end = h('screen won', h('shade'), body); show(end);
      let raf = 0, t0 = performance.now(), done = false; const put = (t, k) => { const s = t.f(t.n * k); if (s !== t.last) { t.last = s; t.val.replaceChildren(text(s, { size: 20, face: 'head', align: 'flex-end' })); } }, finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); T.forEach((t) => { t.el.classList.add('on'); put(t, 1); }); rbox.classList.add('on'); snd('rank'); if (!calm.matches) { medal.animate([{ transform: 'scale(3.2) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)' }], { duration: 430, easing: 'cubic-bezier(.6,0,.9,.5)' }); body.animate([{ transform: 'none' }, { transform: 'translate(-.5%,.8%)' }, { transform: 'translate(.4%,-.5%)' }, { transform: 'none' }], { duration: 240, delay: 300 }); } };
      const tick = (now) => { const t = (now - t0) / 1000 - 0.35; T.forEach((r, i) => { const k = clamp((t - i * 0.32) / 0.55); if (k > 0) { if (!r.el.classList.contains('on')) { r.el.classList.add('on'); snd('uiHover'); } put(r, 1 - (1 - k) ** 3); } }); if (t > T.length * 0.32 + 0.5) finish(); else raf = requestAnimationFrame(tick); };
      const again = b.go; b.go = () => { if (!done) finish(); else again(); }; stopTally = () => { done = true; cancelAnimationFrame(raf); }; if (calm.matches) finish(); else raf = requestAnimationFrame(tick); menu([b], { delay: 400 }).use();
    },
  };
  return api;
}
