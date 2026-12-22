// Screenshot tool. node tools/shot.mjs "<path+query>" out.png [--size 1280x720] [--wait 500] [--eval "js"] [--frames N --every ms]
import { base } from './serve.mjs';
import { chromium } from 'playwright-core';
const [, , path, out, ...rest] = process.argv; const o = {}; for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = rest[i + 1];
const [w, h] = (o.size || '1280x720').split('x').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); const logs = [];
p.on('console', (m) => { if (['error', 'warning', 'log'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().split('\n').filter((l, i) => i < 2 || /ERROR:|^>/.test(l)).slice(0, 12).join('\n').slice(0, 1500)}`); }); p.on('pageerror', (e) => logs.push(`[pageerror] ${e.stack || e}`));
await p.goto(`${await base()}/${path}`); await p.waitForFunction('window.READY === true', null, { timeout: +(o.timeout || 60000) }).catch(() => logs.push('[shot] READY timeout'));
if (o.eval) { const r = await p.evaluate(o.eval).catch((e) => String(e)); if (r !== undefined) console.log('eval:', JSON.stringify(r)); }
await p.waitForTimeout(+(o.wait || 300)); const n = +(o.frames || 1);
for (let i = 0; i < n; i++) { await p.screenshot({ path: n > 1 ? out.replace('.png', `_${String(i).padStart(2, '0')}.png`) : out }); if (i < n - 1) await p.waitForTimeout(+(o.every || 150)); }
const info = await p.evaluate("document.getElementById('i')?.textContent || ''"); if (info) console.log(info); console.log([...new Set(logs)].slice(0, 25).join('\n')); await b.close();
