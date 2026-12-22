// Contact shots from one page load. node tools/film.mjs "<path+query>" outPrefix [frames=6] [every ms=2500] ["js run before each shot, i = frame"]
import { base } from './serve.mjs';
import { chromium } from 'playwright-core';
const [, , path, out, n = 6, every = 2500, js = ''] = process.argv, url = await base();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), seen = new Map();
const log = (t) => { const k = t.slice(0, 700); seen.set(k, (seen.get(k) || 0) + 1); }; p.on('pageerror', (e) => log('[page] ' + (e.stack || e))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && log(`[${m.type()}] ${m.text()}`));
const t0 = Date.now(); await p.goto(`${url}/${path}`); await p.waitForFunction('window.READY===true', null, { timeout: 60000 }).catch(() => log('READY timeout')); console.log('ready', Date.now() - t0, 'ms');
await p.addStyleTag({ content: 'vite-error-overlay{display:none!important}' });
for (let i = 0; i < +n; i++) { if (js) await p.evaluate(`(()=>{const i=${i};${js}})()`).catch((e) => log('[js] ' + e)); await p.waitForTimeout(+every); await p.screenshot({ path: `${out}${i}.jpg`, quality: 88, type: 'jpeg' }); console.log(i, JSON.stringify(await p.evaluate(() => window.GAME ? { st: GAME.state, zone: GAME.director.zone, pos: GAME.player.pos.toArray().map((x) => +x.toFixed(0)), alive: GAME.enemies.alive, kills: GAME.player.stats.kills, t: GAME.player.stats.time | 0, tri: E.renderer.info.render.triangles, calls: E.renderer.info.render.calls, err: window.ERR } : { err: window.ERR }))); }
for (const [k, c] of [...seen].slice(0, 12)) console.log(`x${c} ${k}`); await b.close(); process.exit(0);
