// First load of a production build, empty cache. node tools/load.mjs [dist=dist] [Mbit/s=50, 0 = no limit]   Build first: npx vite build
import { base } from './serve.mjs';
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { resolve, join, extname } from 'node:path';
const [, , dir = 'dist', mbit = 50] = process.argv; await base(); // base() only for its place in the browser queue
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' }, zip = new Map();
const s = createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/impactor/, ''), f = join(resolve(dir), p.endsWith('/') || !p ? 'index.html' : p); try { let b = await readFile(f); const e = extname(f), h = { 'content-type': T[e] || 'application/octet-stream', 'cache-control': 'max-age=600' }; if (['.js', '.html', '.css'].includes(e)) { if (!zip.has(f)) zip.set(f, gzipSync(b)); b = zip.get(f); h['content-encoding'] = 'gzip'; } r.writeHead(200, h); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise((d) => s.listen(0, d)); const url = `http://localhost:${s.address().port}/impactor/`;
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
if (+mbit) { const c = await p.context().newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 25, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 2e6 }); }
await p.addInitScript(() => { performance.setResourceTimingBufferSize(2000); window.LT = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 150) LT.push([e.startTime | 0, e.duration | 0]); }).observe({ entryTypes: ['longtask'] }); });
await p.goto(url); await p.waitForFunction('window.READY===true', null, { timeout: 90000 }); await p.waitForTimeout(300);
const r = await p.evaluate(() => { const m = performance.getEntriesByType('mark').map((x) => [x.name, x.startTime | 0]), end = m.at(-1)?.[1] ?? performance.now(), n = performance.getEntriesByType('resource').filter((x) => x.startTime < end); return { m, lt: LT, mb: n.reduce((a, x) => a + x.encodedBodySize, 0) / 1e6, n: n.length, last: n.map((x) => [x.name.split('/').pop(), x.startTime | 0, x.responseEnd | 0, (x.encodedBodySize / 1024) | 0]).sort((a, b) => b[2] - a[2]).slice(0, 14), err: window.ERR }; });
console.log(`${mbit || 'no limit'} Mbit/s: ${r.n} files, ${r.mb.toFixed(1)} MB before the title`); let l = 0; for (const [k, t] of r.m) { console.log(String(t).padStart(6), `+${t - l}`.padStart(6), k); l = t; } console.log('blocks over 150 ms', JSON.stringify(r.lt)); console.log('last files', r.last.map((x) => x.join(' ')).join(' | ')); if (r.err) console.log(r.err); await b.close(); process.exit(0);
