// Carved interface art (built by bake/run.mjs) and the helpers that place it. All sizes are in UI units.
import META from './art/glyphs.js';
import { layout } from './font.js';
import logoBase from './art/logo-base.webp';
import logoLit from './art/logo-lit.webp';
import logoHot from './art/logo-hot.webp';
import glyphs from './art/glyphs.webp';
import glyphsS from './art/glyphs-s.webp';
import extinct from './art/extinct.webp';
import plate from './art/plate.webp';
import plateHot from './art/plate-hot.webp';
import blade from './art/blade.webp';
import rule from './art/rule.webp';
import shield from './art/shield.webp';
import meteor from './art/meteor.webp';
import meteorHot from './art/meteor-hot.webp';
import medal from './art/medal.webp';
import barBoss from './art/bar-boss.webp';
import barGiant from './art/bar-giant.webp';
import jawbreaker from './art/w-jawbreaker.webp';
import ribcage from './art/w-ribcage.webp';
import extinction from './art/w-extinction.webp';

export const ART = { logoBase, logoLit, logoHot, glyphs, glyphsS, extinct, plate, plateHot, blade, rule, shield, meteor, meteorHot, medal, barBoss, barGiant, jawbreaker, ribcage, extinction };
const keep = [];
/** Decode everything after the loading screen is up, so nothing pops in during play. */
export const preload = () => { if (keep.length) return; for (const k in ART) { const i = new Image(); i.src = ART[k]; i.decode?.().catch(() => {}); keep.push(i); } };

export const u = (n) => `calc(var(--u)*${+n.toFixed(2)})`;
export const el = (cls, ...kids) => { const e = document.createElement('div'); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
/** An <img> of a piece of art. w, h in UI units. */
export function pic(name, w, h, cls = '') { const i = new Image(); i.src = ART[name]; i.alt = ''; i.draggable = false; i.className = cls; if (w) i.style.width = u(w); if (h) i.style.height = u(h); return i; }

/** carved('THE SUMMIT', { size: 40 }) -> a heading in lit, chiselled bone. Size is the cap height in UI units. Small sizes use a simpler cut that stays clean. */
export function carved(str, { size = 40, track = 6, cls = '' } = {}) {
  const { items, width } = layout(str, { face: 'head', track }), k = size / 100, src = size < 30 ? ART.glyphsS : ART.glyphs, e = el('carved ' + cls); e.setAttribute('role', 'img'); e.setAttribute('aria-label', String(str)); e.style.width = u(width * k); e.style.height = u(size);
  for (const { g, x } of items) { const m = META.at[g.ch]; if (!m) continue; const s = document.createElement('i'); s.style.cssText = `left:${u((x - META.pad) * k)};top:${u(-META.top * k)};width:${u(m[2] * k)};height:${u(META.rowH * k)};background:url(${src}) ${u(-m[0] * k)} ${u(-m[1] * k)}/${u(META.W * k)} ${u(META.H * k)} no-repeat`; e.append(s); }
  return e;
}
