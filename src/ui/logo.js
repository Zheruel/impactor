// The wordmark: heavy condensed steel, nothing else.
import { el } from './art.js';
/** logo({ width }) -> element. width in UI units. */
export function logo({ width = 820, cls = '' } = {}) { const e = el('logo ' + cls), t = document.createElement('span'); t.textContent = 'IMPACTOR'; e.append(t); e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'IMPACTOR'); e.style.setProperty('--w', width); e.hot = el('lg-hot'); e.append(e.hot); return e; }
