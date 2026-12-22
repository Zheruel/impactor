// Fight balance: bots play one arena without god mode. node tools/balance.mjs [zone] [extra query]. Prints time per wave, deaths and what hurt the player.
import { base } from './serve.mjs';
import { chromium } from 'playwright-core';
const zone = process.argv[2] || 'courtyard', extra = process.argv[3] || '';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
await Promise.all([1, 2, 3].map(async (n) => {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = new Set(); p.on('pageerror', (e) => errs.add(String(e).slice(0, 300)));
  await p.goto(`${await base()}/index.html?noaudio&bot=1&speed=4&zone=${zone}${extra}`); await p.waitForFunction('window.READY===true', null, { timeout: 40000 });
  const r = await p.evaluate(async (zone) => {
    const w = (t) => new Promise((r) => setTimeout(r, t)), g = GAME, P = g.player, out = { waves: [], deaths: [], hurt: {}, rot: 0, peak: 0 }; let cur = '?'; const t0 = Date.now(), c = g.world.zones[zone].center; let t = 0, last = -2;
    const inside = () => { const e = g.world.zones[zone].enter; if (!e.containsPoint(P.pos)) { P.pos.set(c.x, c.y + 1, c.z + 12); } }; inside();
    const st = P.struck.bind(P), hu = P.hurt.bind(P); P.struck = (d, f, o) => { let bd = 1e9; for (const e of g.enemies.list) { const l = e.pos.distanceTo(f); if (l < bd) { bd = l; cur = `${e.type}:${e.action}`; } } const r = st(d, f, o); cur = 'shot'; return r; }; cur = 'shot'; P.hurt = (d, f, o) => { const h = P.hp + P.armor; hu(d, f, o); const k = o?.pierce ? 'lava' : cur; out.hurt[k] = (out.hurt[k] || 0) + Math.round(h - P.hp - P.armor); };
    const od = g.onDeath.bind(g); g.onDeath = () => { out.deaths.push([g.director.wave, P.stats.time | 0]); od(); };
    while (Date.now() - t0 < 45000 && !g.director.done.has(zone) && !window.ERR) { await w(100); out.peak = Math.max(out.peak, g.enemies.alive); out.rot = +Math.max(out.rot, g.director.rot).toFixed(2); if (g.director.wave !== last) { last = g.director.wave; out.waves.push([last, P.stats.time | 0, 'hp', P.hp | 0, P.armor | 0]); } if (g.deathShown) { g.deathShown = false; g.ui.hideEnd?.(); g.retry(); inside(); last = -2; } }
    return { ...out, done: g.director.done.has(zone), end: P.stats.time | 0, kills: P.stats.kills, parries: P.stats.parries, giant: g.giant && [g.giant.hp | 0, g.giant.action], err: window.ERR }; }, zone).catch((e) => String(e));
  console.log(n, JSON.stringify(r), [...errs].join(' | ')); await p.close(); })); await b.close();
