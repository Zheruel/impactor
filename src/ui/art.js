// Carved interface art (built by bake/run.mjs) and the helpers that place it. All sizes are in UI units.
export { carved } from './font.js';
import shield from './art/shield.webp';

export const ART = { shield };
const keep = [];
/** Decode everything after the loading screen is up, so nothing pops in during play. */
export const preload = () => { if (keep.length) return; for (const k in ART) { const i = new Image(); i.src = ART[k]; i.decode?.().catch(() => {}); keep.push(i); } };

export const u = (n) => `calc(var(--u)*${+n.toFixed(2)})`;
export const el = (cls, ...kids) => { const e = document.createElement('div'); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
/** An <img> of a piece of art. w, h in UI units. */
export function pic(name, w, h, cls = '') { const i = new Image(); i.src = ART[name]; i.alt = ''; i.draggable = false; i.className = cls; if (w) i.style.width = u(w); if (h) i.style.height = u(h); return i; }

