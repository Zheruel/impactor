// Web server that lives only as long as the script using it. Uses `npm run dev` on :5199 when that is running.
//   import { base } from './serve.mjs';  await page.goto(`${await base()}/index.html`)
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
let url = null;
export const base = () => (url ??= start());
async function start() {
  try { if ((await fetch('http://localhost:5199/', { signal: AbortSignal.timeout(400) })).ok) return 'http://localhost:5199'; } catch { /* not running */ }
  process.env.NO_WATCH = '1';
  const s = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', clearScreen: false, server: { port: 5310 + Math.floor(Math.random() * 680), strictPort: false, hmr: false } });
  await s.listen(); s.httpServer.unref(); return `http://localhost:${s.httpServer.address().port}`;
}
