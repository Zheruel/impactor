// Many screenshots of the keep from one page load. One browser, one page: batch views, do not run copies in parallel. node src/world2/keep/dev/shots.mjs <outdir> '[["name",[x,z]|[x,y,z],yaw,pitch,"mood"],...]' [--size 960x540] [--args '{"wall":1}'] [--eval js]
import { base } from '../../../../tools/serve.mjs';
import { chromium } from 'playwright-core';
const [, , out, list, ...rest] = process.argv, o = {}; for (let i = 0; i < rest.length; i += 2) o[rest[i].slice(2)] = rest[i + 1]; const [w, h] = (o.size || '960x540').split('x').map(Number);
const url = await base(), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: w, height: h } }), logs = [];
p.on('console', (m) => { if (['error', 'warning', 'log'].includes(m.type())) logs.push(`[${m.type()}] ${m.text().split('\n').filter((l, i) => i < 3 || /ERROR:|^>/.test(l)).slice(0, 14).join('\n').slice(0, 1800)}`); }); p.on('pageerror', (e) => logs.push(`[pageerror] ${e.stack || e}`));
await p.goto(`${url}/viewer.html?m=world2/keep/test&f=createKeepView&nofloor&a=${encodeURIComponent(o.args || '{}')}`); await p.waitForFunction('window.READY === true', null, { timeout: 120000 }).catch(() => logs.push('READY timeout'));
console.log('times', JSON.stringify(await p.evaluate('E.times').catch((e) => String(e))));
for (const [n, pos, yaw = 0, pitch = 0, mood = null] of JSON.parse(list)) { await p.evaluate(([a, b, c, d]) => E.go(a, b, c, d || undefined), [pos, yaw, pitch, mood]).catch((e) => logs.push(String(e))); await p.waitForTimeout(+(o.wait || 250)); await p.screenshot({ path: `${out}/${n}.png` }); }
if (o.eval) console.log('eval:', JSON.stringify(await p.evaluate(o.eval).catch((e) => String(e)))); console.log([...new Set(logs)].slice(0, 20).join('\n')); await b.close();
