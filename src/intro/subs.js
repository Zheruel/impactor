// Subtitle and skip layer. Its own DOM, drawn with the CLAWBONE face from src/ui so it matches the rest of the interface.
import { text, MOLTEN } from '../ui/font.js';
export const LINES = {
  t01: 'Impactor. Sixty-six million years is long enough. Wake up.', t02: 'Vitals steady. Armour fused to bone. I would call that a perfect fit.', t03: 'That is Kharn. It should have died when the first asteroid fell.',
  t04: 'The old kings prayed while the sky burned. Hell answered.', t05: 'Half the world is still green. The herds there are clean. Leave them be.', t06: 'The rest took the pact. Anything with fire behind its eyes is yours to end.',
  t07: 'One beast holds the bargain together. Kharnotyrant, the last king. Break him, and it breaks.', t08: 'I would offer you a landing craft, but you have never used one.', t09: 'Doors open. Go and be the second asteroid.',
};
/** Reading time in seconds when no voice is available: words plus a breath per sentence. */
export const estimate = (id) => { const s = LINES[id] || ''; return 0.7 + s.split(/\s+/).length * 0.27 + (s.match(/[.,]/g) || []).length * 0.24; };
const wrap = (s, n = Math.ceil((s.length / Math.ceil(s.length / 46)) * 1.14)) => { const out = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).length > n && l) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } out.push(l); return out; };
const CSS = `@property --u { syntax: '<length>'; inherits: true; initial-value: 1px; }
.imp-intro{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;--u:min(100vw / 1280, 100vh / 720);color:#f4dfb4;user-select:none}
.imp-intro svg{display:block;overflow:visible;flex:none}
.imp-intro .iv-line{position:absolute;left:0;right:0;bottom:calc(var(--u)*42);display:flex;flex-direction:column;align-items:center;gap:calc(var(--u)*9);opacity:0;transform:translateY(calc(var(--u)*5));transition:opacity .28s ease-out,transform .35s ease-out;filter:drop-shadow(0 0 calc(var(--u)*9) rgb(0 0 0/.85))}
.imp-intro .iv-line.iv-on{opacity:1;transform:none}
.imp-intro .iv-hint{position:absolute;right:calc(var(--u)*30);top:calc(var(--u)*28);display:flex;flex-direction:column;align-items:flex-end;gap:calc(var(--u)*8);color:#b8926a;opacity:0;transition:opacity .35s} .imp-intro .iv-hint.iv-on{opacity:.9}
.imp-intro .iv-bar{width:100%;height:calc(var(--u)*4);background:rgb(11 3 4/.75);clip-path:polygon(0 35%,3% 0,97% 20%,100% 55%,96% 100%,4% 85%)} .imp-intro .iv-bar i{display:block;height:100%;width:100%;transform:scaleX(0);transform-origin:0 50%;background:linear-gradient(90deg,#c3140a,#ff5a14 60%,#ffb545)}`;
export function createSubs() {
  const root = document.createElement('div'); root.className = 'imp-intro'; root.setAttribute('aria-live', 'polite'); const st = document.createElement('style'); st.textContent = CSS; const cap = document.createElement('div'), hint = document.createElement('div'), bar = document.createElement('div'), fill = document.createElement('i'); cap.className = 'iv-line'; hint.className = 'iv-hint'; bar.className = 'iv-bar'; bar.append(fill); hint.append(text('HOLD ANY KEY TO SKIP', { size: 11 }), bar); root.append(st, cap, hint); document.body.append(root); let cur = null, w = -1;
  return { root,
    show(id) { if (id === cur) return; cur = id; if (!id) { cap.classList.remove('iv-on'); return; } cap.replaceChildren(text('TETHYS', { size: 11, fill: '#ff8a3c', track: 16 }), ...wrap(LINES[id].toUpperCase()).map((l) => text(l, { size: 18 }))); cap.classList.remove('iv-on'); void cap.offsetWidth; cap.classList.add('iv-on'); },
    hint(on) { hint.classList.toggle('iv-on', on); }, progress(k) { if (Math.abs(k - w) > 0.004) { w = k; fill.style.transform = `scaleX(${k})`; } }, dispose() { root.remove(); } };
}
/** One flat colour over everything for a few frames: hides the change from film to game, whatever the game draws first. */
export function seam(css, ms = 70) { const d = document.createElement('div'); d.style.cssText = `position:fixed;inset:0;z-index:29;pointer-events:none;background:${css}`; document.body.append(d); setTimeout(() => d.remove(), ms); }
