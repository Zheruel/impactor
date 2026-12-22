// The IMPACTOR wordmark: baked steel and bone (see bake/), with a molten copy and a light that slides across the bevels.
import { el, pic, u } from './art.js';

export const LOGO_RATIO = 390 / 1680;
/** logo({ width }) -> element. width in UI units, or null to fill the parent. sweep: slow moving light. hot: 0..1 starting heat. */
export function logo({ width = null, cls = '', sweep = true, hot = 0 } = {}) {
  const e = el('logo ' + cls, pic('logoBase', 0, 0, 'lg-base')); e.setAttribute('role', 'img'); e.setAttribute('aria-label', 'IMPACTOR');
  if (width) { e.style.width = u(width); e.style.height = u(width * LOGO_RATIO); }
  // The band slides one way while the picture inside slides back, so the light moves and the letters do not. Runs entirely on the compositor.
  if (sweep) e.append(el('lg-band', pic('logoLit')));
  const h = pic('logoHot', 0, 0, 'lg-hot'); h.style.opacity = hot; e.append(h); e.hot = h; return e;
}
