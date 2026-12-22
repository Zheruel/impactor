// Rebuilds src/ui/art from the bake page (needs cwebp). node src/ui/bake/run.mjs [job ...]
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { base } from '../../../tools/serve.mjs';
const art = new URL('../art/', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'bake-')), jobs = process.argv.slice(2);
if (!jobs.length) jobs.push('logo', 'glyphs', 'extinct', 'plate,blade,rule', 'shield,meteor,medal', 'frames,weapons');
const Q = { 'logo-base': 86, 'logo-lit': 62, 'logo-hot': 74 };
const root = await base(), b = await chromium.launch({ channel: 'chrome', headless: true });
const run = async () => { while (jobs.length) { const j = jobs.shift(), p = await b.newPage(); p.on('pageerror', (e) => console.error(j, e.stack)); await p.goto(root + '/src/ui/bake/bake.html?job=' + j); await p.waitForFunction('window.READY===true', null, { timeout: 110000 });
  for (const n of await p.evaluate(() => Object.keys(OUT))) { const d = await p.evaluate((k) => OUT[k].toDataURL('image/png'), n), f = join(tmp, n + '.png'), o = join(art, n + '.webp'); writeFileSync(f, Buffer.from(d.slice(22), 'base64')); execFileSync('cwebp', ['-quiet', '-m', '6', '-q', String(Q[n] || 86), '-alpha_q', '90', f, '-o', o]); console.log(n, (statSync(o).size / 1024).toFixed(0) + 'KB'); }
  const meta = await p.evaluate(() => window.META || null); if (meta) writeFileSync(join(art, 'glyphs.js'), '// Written by bake/run.mjs: where each carved letter sits in glyphs.webp.\nexport default ' + JSON.stringify(meta) + ';\n'); await p.close(); } };
await Promise.all([run(), run()]); await b.close(); process.exit(0);
