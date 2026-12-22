// Interface art and the helpers that place it. All sizes are in UI units.
export { carved } from './font.js';

const svg = (s) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${s}</svg>`);
const shield = svg('<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#d2d3cf"/><stop offset="1" stop-color="#55595c"/></linearGradient></defs><path d="M32 13 47 18v14c0 10-7 16-15 20-8-4-15-10-15-20V18z" fill="url(#a)"/><path d="M32 18.500 42.500 22v10c0 7-4.500 11.500-10.500 14.800z" fill="#16181a" opacity=".55"/>');
export const ART = { shield };
const keep = [];
/** Decode everything after the loading screen is up, so nothing pops in during play. */
export const preload = () => { if (keep.length) return; for (const k in ART) { const i = new Image(); i.src = ART[k]; i.decode?.().catch(() => {}); keep.push(i); } };

export const u = (n) => `calc(var(--u)*${+n.toFixed(2)})`;
export const el = (cls, ...kids) => { const e = document.createElement('div'); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; };
/** An <img> of a piece of art. w, h in UI units. */
export function pic(name, w, h, cls = '') { const i = new Image(); i.src = ART[name]; i.alt = ''; i.draggable = false; i.className = cls; if (w) i.style.width = u(w); if (h) i.style.height = u(h); return i; }

