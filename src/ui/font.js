// Text for the interface: two open licensed condensed typefaces (see docs/CREDITS.md), plain and worn. Sizes are cap heights in UI units (1u = 1px at 1280x720).
const B = `${import.meta.env?.BASE_URL ?? './'}fonts/`, FACES = { text: ['imp-text', 0.7, 0.045], head: ['imp-head', 0.7, 0.05] };
for (const [n, f] of [['imp-text', 'text'], ['imp-head', 'head']]) { const F = new FontFace(n, `url(${B}${f}.woff2)`); document.fonts.add(F); F.load().catch(() => console.warn('font missing', f)); }
const NS = 'http://www.w3.org/2000/svg'; let id = 0; export const nextId = (p = 'i') => `${p}${++id}`;
export function svgEl(tag, attrs = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids.filter(Boolean)); return e; }
const css = (size, face, track) => { const [fam, cap, sp] = FACES[face] || FACES.text; return `font-family:${fam},'Arial Narrow',sans-serif;font-size:calc(var(--u,1px)*${(size / cap).toFixed(2)});line-height:${cap};letter-spacing:${(sp + track * 0.006).toFixed(3)}em;height:calc(var(--u,1px)*${size});`; };
/** text('RELOAD', { size: 14 }) -> element. fill: any colour. face: 'text' or 'head' (heavier, default from size 24). track: extra letter spacing. */
export function text(str, { size = 20, fill = null, face = size < 24 ? 'text' : 'head', track = 0, cls = '', align } = {}) { const e = document.createElement('span'); e.className = `tx ${cls}`; e.textContent = String(str).toUpperCase(); e.style.cssText = css(size, face, track) + (fill ? `color:${fill};` : '') + (align ? `align-self:${align};` : ''); return e; }
/** Heading in worn steel. */
export function carved(str, { size = 40, track = 6, cls = '' } = {}) { return text(str, { size, track, face: 'head', cls: `steel ${cls}` }); }
/** Number that only touches the DOM when it changes. */
export class Num {
  constructor(digits, { size = 30, align = 'left', cls = '', prefix = '', face = 'head' } = {}) { this.pre = prefix; this.prev = null; this.el = text('', { size, face, cls: `num ${cls}` }); this.el.style.minWidth = `${digits * 0.42}em`; this.el.style.textAlign = align; }
  set(v) { if (v === this.prev) return false; this.prev = v; this.el.textContent = this.pre + v; return true; }
}
