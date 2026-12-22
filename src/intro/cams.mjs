// Several cameras of one view.js entry in one sheet: node src/intro/cams.mjs space out.png '[{"cam":[..],"look":[..],"fov":50}, ...]' [cols] [cellWidth] [extra query]
import { chromium } from 'playwright-core'; import { base } from '../../tools/serve.mjs'; import { writeFileSync } from 'node:fs';
const [, , view, out, json, cols = 2, w = 960, extra = ''] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), logs = []; p.on('console', (m) => logs.push(m.text())); p.on('pageerror', (e) => logs.push(String(e.stack)));
await p.goto(`${await base()}/intro-test.html?view=${view}&time=20&quiet&paint=0.5${extra}`); await p.waitForFunction('window.READY === true', null, { timeout: 50000 }).catch(() => logs.push('timeout'));
const d = await p.evaluate(async ({ L, cols, w }) => {
  const h = Math.round(w * 9 / 16), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = w * cols; cv.height = h * Math.ceil(L.length / cols);
  for (let i = 0; i < L.length; i++) { Object.assign(window.A, L[i]); for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r)); E.render(0); g.drawImage(E.renderer.domElement, (i % cols) * w, Math.floor(i / cols) * h, w, h); }
  return cv.toDataURL('image/png');
}, { L: JSON.parse(json), cols: +cols, w: +w }); writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log([...new Set(logs)].filter((l) => !l.includes('vite')).slice(0, 12).join('\n')); await b.close(); process.exit(0);
