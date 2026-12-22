// TETHYS, the ship's mind: mission lines with subtitles. Script lives in docs/STORY.md.
import { text } from '../ui/font.js';
export const LINES = { t10: 'Impact confirmed. They heard that on the far side of the world.', t11: 'Cyan fire is unstable. Meet it with the shield, and send it home.', t12: 'This court was built by worshippers. Disappoint them.', t13: 'They fed the green herds to this place. Close it.', t14: 'The king is awake. Make him kneel.', t16: 'The jungle is dying around you. Hell is calling in the debt.', t15: 'The pact is broken. Listen. The green half is singing.' };
let el = null, timer = 0;
const wrap = (s, n = 58) => s.split(' ').reduce((a, w) => { const l = a[a.length - 1]; if (l && l.length + w.length < n) a[a.length - 1] = `${l} ${w}`; else a.push(w); return a; }, []); // fits between the HUD corners
export function say(audio, id) {
  const line = LINES[id]; if (!line) return; if (!el) { el = document.createElement('div'); el.style.cssText = 'position:absolute;left:50%;bottom:4.5%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:7px;transition:opacity .35s;opacity:0;pointer-events:none;filter:drop-shadow(0 2px 5px #000)'; document.getElementById('ui').append(el); }
  const d = audio.voice?.(id); const sec = (typeof d === 'number' && d > 0 ? d : 1.2 + line.length * 0.055) + 0.6; el.replaceChildren(text('TETHYS', { size: 10.5, fill: '#ff8a3c', track: 26 }), ...wrap(line.toUpperCase(), line.length > 58 ? Math.ceil(line.length / Math.ceil(line.length / 58)) + 6 : 58).map((l) => text(l, { size: 15 }))); el.style.opacity = 1; clearTimeout(timer); timer = setTimeout(() => { el.style.opacity = 0; }, sec * 1000);
}
export function hush(audio) { clearTimeout(timer); if (el) el.style.opacity = 0; audio.stopVoice?.(); }
