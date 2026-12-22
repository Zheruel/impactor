// Contact sheets. node src/weapons2/sheet.mjs jobs.json   jobs = [{ out: "/abs/x.jpg", args: {vmView args}, sheet: {window.sheet args}, eval: "js" }]. One browser, one page at 960x540; jobs with equal args share a page load.
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { base } from '../../tools/serve.mjs';
const src = process.argv[2], jobs = JSON.parse(src.trim().startsWith('[') ? src : readFileSync(src, 'utf8')), url = await base(), groups = {}; for (const j of jobs) (groups[JSON.stringify(j.args || {})] ||= []).push(j);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), logs = new Set();
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('console', (m) => { if (m.type() !== 'debug' && !/vite/.test(m.text())) logs.add(`[${m.type()}] ${m.text().slice(0, 1800)}`); }); p.on('pageerror', (e) => logs.add(`[pageerror] ${e.stack}`));
  for (const [args, list] of Object.entries(groups)) {
    await p.goto(`${url}/viewer.html?m=weapons2/view&f=vmView&still&warm=2&pr=1&a=${encodeURIComponent(args)}`); await p.waitForFunction('window.READY === true', null, { timeout: 60000 }).catch(() => logs.add('READY timeout'));
    for (const j of list) { if (j.eval) console.log('eval', JSON.stringify(await p.evaluate(j.eval).catch((e) => String(e)))); if (!j.sheet) continue; const d = await p.evaluate((o) => window.sheet(o), j.sheet).catch((e) => { logs.add(String(e)); return null; }); if (d) writeFileSync(j.out, Buffer.from(d.split(',')[1], 'base64')); }
  }
} finally { await b.close(); }
console.log([...logs].join('\n')); process.exit(0);
