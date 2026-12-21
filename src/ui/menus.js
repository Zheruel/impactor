// Loading, title, pause, settings, controls, death and victory. One keyboard and mouse driver for all of them.
import { text, BONE, BLOOD, MOLTEN, svgEl } from './font.js';
import { claw, solid, path, root, rock } from './geom.js';
import { logo } from './logo.js';
import { slab, slash3, carve, RAMP, P, box } from './shapes.js';
import { h, keycap, calm } from './hud.js';
import { rng, clamp } from '../core/util.js';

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
    const m = { items, i: -1, back, delay, select(i, quiet) { if (i === m.i) return; items[m.i]?.el.classList.remove('sel'); m.i = i; const e = items[i].el; e.classList.add('sel'); e.focus?.({ preventScroll: true }); if (!quiet) snd('uiHover'); }, move(d) { m.select((m.i + d + items.length) % items.length); }, adjust(d) { items[m.i]?.adjust?.(d); }, go() { items[m.i]?.go?.(); } };
    items.forEach((it, i) => { it.el.addEventListener('pointermove', () => { if (act === m && live()) m.select(i); }); if (it.go && !it.own) it.el.addEventListener('click', (e) => { if (act === m && live()) { m.select(i, true); it.go(e); } }); });
    m.use = () => { act = m; opened = performance.now(); if (m.i < 0) m.select(start, true); else items[m.i].el.focus?.({ preventScroll: true }); }; return m;
  }
  const button = (label, go, size = 34) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mi'; b.tabIndex = -1; b.append(slash3('mark', 250, size * 1.5, size * 0.42, size * 0.42), text(label, { size })); return { el: b, go: () => { snd('uiSelect'); b.animate(calm.matches ? [] : [{ filter: 'brightness(2.4)' }, { filter: 'none' }], 220); go(); } }; };

  // ---------- settings
  function settingsView(back) {
    const items = ROWS.map((r) => {
      const val = h('sval'), el = h('srow'), show = (t) => val.replaceChildren(text(t, { size: 18 })), put = (v) => { if (v === settings[r.k]) return false; settings[r.k] = v; draw(); onChange?.({ ...settings }, r.k); hooks.change?.({ ...settings }, r.k); return true; }; let draw, it; el.tabIndex = -1;
      if (r.opts) { const L = box('0 0 54 100', 10, 18, 'arr', P([claw([[54, 6, 0], [30, 30, 18], [10, 50, 14], [30, 70, 18], [54, 94, 0]])])), R = L.cloneNode(true); R.classList.add('r'); const ctl = h('sopt', L, val, R), step = (d) => { const i = r.opts.findIndex((o) => o[0] === settings[r.k]); put(r.opts[(i + d + r.opts.length) % r.opts.length][0]); snd('uiSelect'); }; draw = () => show(r.opts.find((o) => o[0] === settings[r.k])?.[1] ?? r.opts[0][1]); el.setAttribute('role', 'button'); el.append(text(r.t, { size: 17 }), ctl); it = { el, adjust: step, go: (e) => step(e && L.contains(e.target) ? -1 : 1) }; }
      else { const s = slab(190, 14, { seed: r.k.length * 3 + 1, cells: 10 }), bar = h('sbar', s.el), at = (e) => { const b = s.el.getBoundingClientRect(), u = b.width / (190 + 6 + 14 * 0.6 + 6), v = clamp((e.clientX - b.left - 6 * u) / (190 * u)); put(+(Math.round((r.min + v * (r.max - r.min)) / r.step) * r.step).toFixed(3)); };
        bar.addEventListener('pointerdown', (e) => { bar.setPointerCapture(e.pointerId); at(e); }); bar.addEventListener('pointermove', (e) => { if (bar.hasPointerCapture(e.pointerId)) at(e); }); bar.addEventListener('pointerup', () => snd('uiHover'));
        draw = () => { const v = settings[r.k]; s.set((v - r.min) / (r.max - r.min)); show(r.f(v)); el.setAttribute('aria-valuenow', v); }; el.setAttribute('role', 'slider'); el.setAttribute('aria-valuemin', r.min); el.setAttribute('aria-valuemax', r.max); el.append(text(r.t, { size: 17 }), bar, val); it = { el, adjust: (d) => { if (put(+clamp(Math.round((settings[r.k] + d * r.step * (r.k === 'fov' ? 5 : 1)) / r.step) * r.step, r.min, r.max).toFixed(3))) snd('uiHover'); } }; }
      el.setAttribute('aria-label', r.t.toLowerCase()); draw(); return it;
    });
    const b = button('BACK', back, 26); return { el: h('view sett', text('SETTINGS', { size: 50, bevel: BONE }), h('rows', ...items.map((i) => i.el)), b.el), menu: menu([...items, b], { back: () => { snd('uiSelect'); back(); } }) };
  }
  function controlsView(back) {
    const rows = CONTROLS.map(([ks, t]) => h('crow', h('ckeys', ...ks.map((k) => (k === '+' || k === '/' ? text(k, { size: 14 }) : keycap(k, 18)))), text(t, { size: 18 }))), b = button('BACK', back, 26);
    return { el: h('view ctrl', text('CONTROLS', { size: 50, bevel: BONE }), h('rows', ...rows), b.el), menu: menu([b], { back: () => { snd('uiSelect'); back(); } }) };
  }
  /** Shell with a main view and sub pages. */
  function shell(cls, main, items, { back, onSettings } = {}) {
    const col = h('col'), el = h('screen ' + cls, h('shade'), col), swap = (v) => { col.replaceChildren(v.el); el.classList.toggle('sub', v.el !== main); v.menu.use(); if (!calm.matches) v.el.animate([{ opacity: 0, transform: 'translateX(-2%)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'ease-out' }); };
    const home = { el: main }, goHome = () => swap(home); const list = items.map(([t, f]) => button(t, f === 'settings' ? () => { onSettings?.(); swap(settingsView(goHome)); } : f === 'controls' ? () => swap(controlsView(goHome)) : f));
    main.append(h('list', ...list.map((i) => i.el))); home.menu = menu(list, { back }); el._home = () => { col.replaceChildren(main); home.menu.use(); }; el._page = (p) => swap(p === 'settings' ? settingsView(goHome) : controlsView(goHome)); return el;
  }
  const show = (el) => { rootEl.append(el); if (!calm.matches) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); return el; };
  const drop = (el, ms = 200) => { if (!el) return null; act = null; el.classList.add('gone'); document.activeElement?.blur?.(); const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }); a.onfinish = () => el.remove(); return null; };

  let ld = null, title = null, pause = null, end = null, stopTally = null;
  const adopt = (s, cb) => { if (s) settings = { ...settings, ...s }; if (cb) onChange = cb; };
  const api = {
    get settings() { return { ...settings }; },
    // ---------- loading
    loading(pct, label) {
      if (pct == null) { if (ld) ld.el = drop(ld.el, 400); ld = null; return; }
      if (!ld) {
        const r = rng(19), pts = [], n = 40; for (let i = 0; i <= n; i++) pts.push([i * 25, 30 + (i === n ? 0 : r.range(-9, 9)), 5 + r() * 7 + (i / n) ** 3 * 9]); const br = []; for (let i = 3; i < n; i += 3) br.push(...root(pts[i][0], pts[i][1], (i % 2 ? 1 : -1) * r.range(0.5, 1), r.range(26, 60), 5, { seed: i, split: 2, depth: 1, seg: 9, wig: 0.4 }));
        const d = path(solid([claw(pts), ...br])), half = (c) => { const s = (k) => h('fl ' + k, box('0 -30 1000 120', 1000, 120, null, svgEl('path', { d }))), hot = s('fhot'); return { el: h('fault ' + c, s('fcold'), hot), hot }; }, L = half('l'), R = half('r'), num = h('lnum'), lab = h('llab');
        ld = { el: h('screen load', logo({ width: 640 }), h('faults', L.el, R.el), h('ltext', num, lab), h('ltip', text(TIPS[Math.random() * TIPS.length | 0], { size: 16 }))), L, R, num, lab, p: -1, t: null }; rootEl.append(ld.el);
      }
      const p = Math.round(clamp(pct) * 100); if (p !== ld.p) { ld.p = p; const c = `inset(0 ${100 - p}% 0 0)`; ld.L.hot.style.clipPath = c; ld.R.hot.style.clipPath = c; ld.num.replaceChildren(text(p + '%', { size: 34 })); } if (label !== undefined && label !== ld.t) { ld.t = label; ld.lab.replaceChildren(label ? text(label, { size: 18 }) : ''); }
      if (p >= 100 && !ld.done) { ld.done = true; ld.el.classList.add('hit'); const me = ld; setTimeout(() => { if (ld === me) api.loading(null); }, 550); }
    },
    // ---------- title
    title({ onStart, onSettings, settings: s, onChange: cb } = {}) {
      adopt(s, cb); if (ld) api.loading(null); if (end) api.hideEnd(); drop(pause); pause = null; title?.remove();
      title = shell('title', h('view main', logo({ width: 452 }), h('sub', text('YOU ARE THE SECOND ASTEROID', { size: 18.5 }))), [['MAKE IMPACT', () => onStart?.()], ['SETTINGS', 'settings'], ['CONTROLS', 'controls']], { onSettings }); show(title); title._home();
    },
    hideTitle() { title = drop(title, 350); },
    // ---------- pause
    pause({ onResume, onRestart, onQuit, settings: s, onChange: cb } = {}) {
      adopt(s, cb); pause?.remove(); pause = shell('paused', h('view main', text('DORMANT', { size: 84, bevel: BONE }), h('sub', text('THE DEAD CAN WAIT. THEY ARE GOOD AT IT.', { size: 16 }))), [['RESUME', () => onResume?.()], ['SETTINGS', 'settings'], ['CONTROLS', 'controls'], ['RESTART', () => onRestart?.()], ['QUIT', () => onQuit?.()]], { back: () => { snd('uiSelect'); onResume?.(); } }); show(pause); pause._home();
    },
    hidePause() { pause = drop(pause, 140); },
    page(p) { (pause || title)?._page(p); },
    // ---------- death
    death({ onRetry } = {}) {
      end?.remove(); const word = h('dword', text('EXTINCT', { size: 176, bevel: BLOOD, slash: 3, depth: 8 })), b = button('RISE AGAIN', () => { api.hideEnd(); onRetry?.(); }, 40), claws = h('dclaws', slash3('', 900, 420, 118, 74));
      end = h('screen dead', h('shade'), claws, h('view', word, h('sub', text(DEATH[Math.random() * DEATH.length | 0], { size: 20 })), h('list', b.el))); rootEl.append(end); menu([b], { delay: 650 }).use();
      if (!calm.matches) { end.animate([{ opacity: 0 }, { opacity: 1 }], 260); claws.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 240, delay: 60, fill: 'backwards', easing: 'ease-in' }); word.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 420, delay: 180, fill: 'backwards', easing: 'cubic-bezier(.7,0,.9,.6)' }); }
    },
    hideEnd() { stopTally?.(); stopTally = null; end = drop(end, 220); },
    // ---------- victory
    victory(v = {}, { onAgain } = {}) {
      end?.remove(); stopTally?.(); const mm = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), acc = (v.accuracy || 0) <= 1 ? (v.accuracy || 0) * 100 : v.accuracy;
      const T = [['TIME', v.time || 0, mm], ['KILLS', v.kills || 0], ['PARRIES', v.parries || 0], ['PERFECT PARRIES', v.perfect || 0], ['ACCURACY', acc, (x) => Math.round(x) + '%'], ['DAMAGE TAKEN', v.damageTaken || 0]].map(([t, n, f = (x) => String(Math.round(x))]) => { const val = h('tval'); return { n, f, val, el: h('trow', text(t, { size: 19 }), h('tline'), val), last: null }; });
      const rank = String(v.rank ?? 'A').toUpperCase(), big = rank.length <= 2, cr = []; for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283; cr.push(...root(Math.cos(a) * 66, Math.sin(a) * 66, a, 30 + (i * 37 % 22), 13, { seed: i + 5, split: 2, depth: 1, seg: 8 })); }
      const crater = box('-130 -130 260 260', 224, 224, 'crater', P(solid([...cr, rock(0, 0, 80, 78, 17, 3, 0.1)]), { fill: '#ff5a14', stroke: '#ffb545', 'stroke-width': 3 }), P([rock(0, 0, 76, 74, 17, 3, 0.1)], { fill: '#1a0605', stroke: '#0b0304', 'stroke-width': 3 }), P([rock(0, 4, 60, 58, 13, 8, 0.12)], { fill: '#360b07' })), medal = h('medal', crater, h('mglyph', text(rank, { size: big ? 88 : Math.min(40, 330 / rank.length), bevel: MOLTEN }))), rname = h('rname', big && RANKS[rank[0]] ? text(RANKS[rank[0]], { size: 26, bevel: BONE, outline: 9 }) : null), rbox = h('rank', medal, rname);
      const b = button('FALL AGAIN', () => { api.hideEnd(); onAgain?.(); }, 34); end = h('screen won', h('shade'), h('col', h('view', text('EXTINCTION', { size: 82, bevel: BONE, rough: true }), h('sub', text('THE PACT IS ASH. SO ARE THEY.', { size: 19 })), h('tally', h('trows', ...T.map((t) => t.el)), rbox), h('list', b.el)))); show(end);
      let raf = 0, t0 = performance.now(), done = false; const put = (t, k) => { const s = t.f(t.n * k); if (s !== t.last) { t.last = s; t.val.replaceChildren(text(s, { size: 26, align: 'flex-end' })); } }, finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); T.forEach((t) => { t.el.classList.add('on'); put(t, 1); }); rbox.classList.add('on'); snd('rank'); if (!calm.matches) { medal.animate([{ transform: 'scale(3.2) rotate(-14deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)' }], { duration: 430, easing: 'cubic-bezier(.6,0,.9,.5)' }); end.lastChild.animate([{ transform: 'none' }, { transform: 'translate(-.5%,.8%)' }, { transform: 'translate(.4%,-.5%)' }, { transform: 'none' }], { duration: 240, delay: 300 }); } };
      const tick = (now) => { const t = (now - t0) / 1000 - 0.35; T.forEach((r, i) => { const k = clamp((t - i * 0.32) / 0.55); if (k > 0) { if (!r.el.classList.contains('on')) { r.el.classList.add('on'); snd('uiHover'); } put(r, 1 - (1 - k) ** 3); } }); if (t > T.length * 0.32 + 0.5) finish(); else raf = requestAnimationFrame(tick); };
      const again = b.go; b.go = () => { if (!done) finish(); else again(); }; stopTally = () => { done = true; cancelAnimationFrame(raf); }; if (calm.matches) finish(); else raf = requestAnimationFrame(tick); menu([b], { delay: 400 }).use();
    },
  };
  return api;
}
