// Web server that lives only as long as the script using it. Uses `npm run dev` on :5199 when that is running.
//   import { base } from './serve.mjs';  await page.goto(`${await base()}/index.html`)
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { openSync, writeSync, closeSync, readFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
let url = null;
export const base = () => (url ??= start());
// One browser test at a time on the whole machine: base() waits here until the script before it has exited. Never bypass this.
const LOCK = join(tmpdir(), 'impactor-browser.lock'), alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
async function queue() {
  if (process.env.IMPACTOR_LOCK) return; // a child of the script that holds the lock
  for (let said = false; ; await new Promise((r) => setTimeout(r, 300 + Math.random() * 300))) {
    try { const f = openSync(LOCK, 'wx'); writeSync(f, String(process.pid)); closeSync(f); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    let pid = 0; try { pid = +readFileSync(LOCK, 'utf8'); } catch { continue; }
    if (pid && !alive(pid)) { try { unlinkSync(LOCK); } catch { /* someone else did */ } continue; }
    if (!said) { said = true; console.error(`waiting for another browser test (pid ${pid})`); }
  }
  process.env.IMPACTOR_LOCK = String(process.pid); const free = () => { try { if (+readFileSync(LOCK, 'utf8') === process.pid) unlinkSync(LOCK); } catch { /* gone */ } };
  process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
}
async function start() {
  await queue();
  try { if ((await fetch('http://localhost:5199/', { signal: AbortSignal.timeout(400) })).ok) return 'http://localhost:5199'; } catch { /* not running */ }
  process.env.NO_WATCH = '1';
  const s = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', clearScreen: false, server: { port: 5310 + Math.floor(Math.random() * 680), strictPort: false, hmr: false } });
  await s.listen(); s.httpServer.unref(); return `http://localhost:${s.httpServer.address().port}`;
}
