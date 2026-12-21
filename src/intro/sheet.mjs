// Contact sheet: node src/intro/sheet.mjs out.png "0.5,3,7" [cols] [cellWidth]   (dev server on :5199)
import { chromium } from 'playwright-core'; import { writeFileSync } from 'node:fs';
const [, , out, times, cols = 3, w = 640, extra = ''] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), logs = []; p.on('console', (m) => logs.push(m.text())); p.on('pageerror', (e) => logs.push(String(e.stack))); await p.goto(`http://localhost:5199/intro-test.html?quiet&sheet=${times}&cols=${cols}&w=${w}${extra}`); await p.waitForFunction('window.READY === true', null, { timeout: 50000 }).catch(() => logs.push('timeout'));
const d = await p.evaluate('window.SHEET'); if (d) writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); console.log([...new Set(logs)].slice(0, 12).join('\n')); await b.close();
