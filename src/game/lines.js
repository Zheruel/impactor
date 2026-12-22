// TETHYS, the ship's mind: mission lines with subtitles. Script lives in docs/STORY.md.
import { text } from '../ui/font.js';
export const LINES = { t10: 'Impact confirmed. Hostiles are converging on your position.', t11: 'Cyan attacks are unstable. Your shield can turn them back.', t12: 'Three totems hold the gate shut. Destroy them.', t16: 'Large hostile approaching.', t17: 'Their armour is iron. Break it off.', t13: 'You are inside the temple. Resistance is heavy.', t18: 'Warning. The walls below are alive.', t19: 'The crater is ahead. They will not let you reach it.', t14: 'That is the king. Kill him.', t15: 'Target destroyed. The pact is broken.' };
let el = null, timer = 0, until = 0;
/** Is a line being spoken? Key prompts wait for it. */ export const speaking = () => performance.now() < until;
const wrap = (s, n = 58) => s.split(' ').reduce((a, w) => { const l = a[a.length - 1]; if (l && l.length + w.length < n) a[a.length - 1] = `${l} ${w}`; else a.push(w); return a; }, []); // fits between the HUD corners
export function say(audio, id) {
  const line = LINES[id]; if (!line) return; if (!el) { el = document.createElement('div'); el.style.cssText = 'position:absolute;left:50%;bottom:4.5%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:7px;transition:opacity .35s;opacity:0;pointer-events:none;filter:drop-shadow(0 2px 5px #000)'; document.getElementById('ui').append(el); }
  const d = audio.voice?.(id); const sec = (typeof d === 'number' && d > 0 ? d : 1.2 + line.length * 0.055) + 0.6; el.replaceChildren(text('TETHYS', { size: 10.5, fill: '#8f989e', track: 20 }), ...wrap(line.toUpperCase(), line.length > 58 ? Math.ceil(line.length / Math.ceil(line.length / 58)) + 6 : 58).map((l) => text(l, { size: 14 }))); el.style.opacity = 1; until = performance.now() + sec * 1000; clearTimeout(timer); timer = setTimeout(() => { el.style.opacity = 0; }, sec * 1000);
}
/** Hides the line while the pause menu is up. */
export function veil(on) { if (el) el.style.visibility = on ? 'hidden' : ''; }
export function hush(audio) { clearTimeout(timer); until = 0; if (el) el.style.opacity = 0; audio.stopVoice?.(); }
