// IMPACTOR user interface. createUI(rootEl) -> ui. See docs/CONTRACT.md.
import './ui.css';
import { createHud } from './hud.js';
import { createMenus, DEFAULTS } from './menus.js';

export { text } from './font.js';
export { carved } from './art.js';
export { logo } from './logo.js';
export { DEFAULTS as DEFAULT_SETTINGS };

export function createUI(rootEl) {
  rootEl.classList.add('imp');
  const ui = { onSound: null }, hud = createHud(), scr = document.createElement('div'); scr.className = 'screens'; rootEl.append(hud.el, scr);
  const m = createMenus(scr, { sound: (n) => ui.onSound?.(n) });
  let shown = false;
  return Object.assign(ui, {
    loading: m.loading, title: (o) => { hud.reset(); m.title(o); }, hideTitle: m.hideTitle, pause: m.pause, hidePause: m.hidePause,
    death: (o) => { hud.reset(); m.death(o); }, victory: (v, o) => { hud.reset(); m.victory(v, o); }, hideEnd: m.hideEnd, page: m.page,
    getSettings: () => m.settings,
    hud: (s) => { if (shown) hud.set(s); },
    showHud: (on) => { on = !!on; if (on === shown) return; shown = on; hud.el.style.display = on ? '' : 'none'; if (on) hud.enter(); },
    resetHud: () => hud.reset(),
    hitmarker: (k) => hud.hitmarker(k), damageFrom: (a, n) => hud.damageFrom(a, n), parry: (p) => hud.parry(p), banner: (t, s, d) => hud.banner(t, s, d), prompt: (t) => hud.prompt(t), pickup: (t) => hud.pickup(t),
    multikill: (n) => hud.multikill(n),
    /** phases: how many phases the bar is divided into. 1 = a single-phase beast: shorter bar, no notches. */
    boss: (name, pct, phase, phases) => hud.boss(name, pct, phase, phases),
    /** Spoken line under the action. subtitle(null) hides it. */
    subtitle: (who, line, seconds) => hud.subtitle(who, line, seconds),
  });
}
