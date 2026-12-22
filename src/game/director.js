// Level flow: plays the encounters from encounters.js, gates, checkpoints, prompts, music intensity.
import * as THREE from 'three';
import { rand, clamp } from '../core/util.js';
import { say, speaking } from './lines.js';
import { ORDER, ZONES, PROMPT } from './encounters.js';
const V = THREE.Vector3, _a = new V(), HEAVY = new Set(['anky', 'warhorn', 'behemoth', 'rex']), sum = (w) => Object.values(w || {}).reduce((a, b) => a + b, 0);
const TOTEM_HP = 640; // about three blasts from close by
export class Director {
  constructor(g) { this.g = g; this.done = new Set(); this.zone = null; this.shown = new Set(); g.on('dazed', () => this.prompt('finish', 5)); g.on('parry', (p) => p.perfect && this.prompt('fury', 4)); g.on('bossPhase', (n) => { g.audio.intensity(3); }); this.clearState(); }
  clearState() { this.wave = -1; this.queue = []; this.qT = 0; this.active = false; this.promptT = 0; this.prompts = []; this.lull = 0; this.clearT = -1; this.packs = []; this.packAt = null; this.idleT = 0; this.broken = 0; this.addT = 5; }
  get cfg() { return ZONES[this.zone]; }
  prompt(k, sec = 6, force = false) { if (!PROMPT[k] || (this.shown.has(k) && !force)) return; this.shown.add(k); this.g.ui.prompt(PROMPT[k]); this.promptT = sec; }
  gate(name, open, instant = false) { const G = name && this.g.world.gates[name]; if (!G || G.isOpen === open) return; G.set(open, instant); if (!instant) this.g.audio.sfx(open ? 'gateOpen' : 'gateClose', { pos: G.box.getCenter(new V()) }); }
  mood() { const g = this.g, c = this.cfg; if (!c) return; g.world.setMood(c.mood); g.audio.ambience?.(c.amb); g.audio.space?.(c.space || 'open'); }
  start(name) {
    const g = this.g, c = ZONES[name]; this.zone = name; this.clearState(); this.active = true; g.checkpoint = name; g.saveCheckpoint(); this.mood(); if (c.gateIn) this.gate(c.gateIn, false); g.ui.banner(...c.name, name === 'throne' ? 3.6 : 3);
    g.audio.music(name === 'throne' ? 'boss' : 'level'); this.prompts = [...(c.prompt || [])]; this.promptWait = 2.5; if (c.line && !this.shown.has(c.line)) { this.shown.add(c.line); g.after(1.8, () => say(g.audio, c.line)); }
    this.packs = [...(c.packs || [])]; this.packAt = g.player.pos.clone(); if (c.mode === 'totems') { this.addT = 13; const n = (g.world.totems || []).filter((t) => t.broken).length; this.broken = n; if (n && n === g.world.totems.length) { this.packs = null; this.push(c.broken[n - 1]); return; } } if (c.waves) this.nextWave(); else this.push(c.start);
  }
  /** Queue a group. Giants first, the rest shuffled. */
  push(w, delay = 0.4) { if (!w) return; const g = this.g, q = []; for (const [k, n] of Object.entries(w)) for (let i = 0; i < Math.max(1, Math.round(n * (HEAVY.has(k) ? 1 : g.diff.count))); i++) q.push([k, (k === 'behemoth' ? -2 : 0) + Math.random()]); this.queue.push(...q.sort((a, b) => a[1] - b[1]).map((e) => e[0])); this.qT = Math.max(this.qT, delay); }
  nextWave() { const w = this.cfg.waves[++this.wave]; if (!w) return this.finish(); if (this.wave) { this.g.audio.sfx('waveStart'); this.g.emit('wave', this.wave); } this.push(w, this.wave ? 0.9 : 0.5); }
  /** Spawn points near the way ahead, out of the player's face, hidden if possible. */
  spot(k) {
    const g = this.g, z = g.world.zones[this.zone], P = g.player, big = HEAVY.has(k), list = big && z.heavy?.length ? z.heavy : k === 'spitter' && z.perches?.length && Math.random() < 0.5 ? z.perches : z.spawns; const want = big ? 30 : 24, ex = this.cfg.mode === 'march' && z.exit;
    return list.map((q) => { const d = q.distanceTo(P.pos); _a.subVectors(q, P.pos).normalize(); let s = Math.abs(d - want) + (d < 12 ? 60 : 0) - _a.dot(P.fwd) * 6 + rand(0, 14); if (ex && q.distanceTo(ex) > P.pos.distanceTo(ex) + 6) s += 25; if (g.nav.reach && !g.nav.reach(q.x, q.z)) s += 200; return [q, s]; }).sort((a, b) => a[1] - b[1])[0]?.[0] || z.center;
  }
  spawnOne(k) {
    const g = this.g, z = g.world.zones[this.zone], P = g.player; let pos; if (k === 'rex') { pos = z.center.clone(); pos.z -= z.radius * 0.45; } else { const s = this.spot(k); pos = s.clone(); if (!z.perches?.includes(s)) { const n = g.nav.near(s.x, s.z, 0, HEAVY.has(k) ? 2 : 4, HEAVY.has(k)); if (n) pos.set(n.x, n.y, n.z); } else pos.perch = true; }
    const gr = g.phys.ground(pos.x, pos.y + 3, pos.z, 14); if (gr) pos.y = gr.y; const e = g.spawnEnemy(k, pos, Math.atan2(P.pos.x - pos.x, P.pos.z - pos.z)); e.perch = !!pos.perch; g.fx.spawn(pos, { thrall: 0.6, anky: 1.8, warhorn: 1.6, behemoth: 4, rex: 4 }[k] || 1);
    if (k === 'rex') { g.boss = e; P.shake(0.8); } if (k === 'behemoth') { g.giant = e; P.shake(0.8); g.slowmo(0.4, 0.9); g.ui.banner('SHRINE-BEARER', '', 2.6); }
  }
  /** Called by combat when a pact totem falls. */
  totem(o) { const g = this.g; g.audio.sfx('totemBreak', { pos: o.pos }); g.player.shake(0.8); g.slowmo(0.35, 0.8); g.hitstop(0.1); if (this.cfg?.mode !== 'totems') return; const all = g.world.totems, left = all.filter((t) => !t.broken).length; g.ui.banner(left ? `${left} TOTEM${left === 1 ? '' : 'S'} LEFT` : 'TOTEMS DESTROYED', '', 2.2); this.push(this.cfg.broken[this.broken++], 1.6); if (!left) this.packs = null; if (left === 1) g.after(3, () => say(g.audio, 't16')); }
  finish() {
    const g = this.g, c = this.cfg; this.active = false; this.done.add(this.zone); if (this.zone === 'throne') return; g.audio.intensity(0); if (c.gate) this.gate(c.gate, true); if (c.mode !== 'march') { g.audio.sfx('waveClear'); g.hitstop(0.05); g.slowmo(0.35, 0.8); g.ui.banner('AREA CLEAR', '', 1.6); }
  }
  /** Stragglers must never hide or hold up a fight. */
  _rescue(dt, alive) { const g = this.g, c = this.cfg, march = c.mode === 'march'; const B = g.boss; if (B && !B.dead && c.mode === 'boss') { const z = g.world.zones[this.zone]; B.lostT = B.los || Math.hypot(B.pos.x - z.center.x, B.pos.z - z.center.z) < z.radius ? 0 : (B.lostT || 0) + dt; if (B.lostT > 5) { B.lostT = 0; B.pos.copy(z.center); B.vel.set(0, 0, 0); g.fx.spawn(z.center, 4); } } for (const e of [...g.enemies.list]) { if (e.dead || e.boss || !e.active || e.state === 'held') continue; /* the last enemies come down from their ledges when out of sight */ if (e.perch) { if (alive > 2 || this.queue.length || (e.perchT = e.los ? 0 : (e.perchT || 0) + dt) < 7) continue; const z = g.world.zones[this.zone], s = z.spawns.slice().sort((a, b) => Math.abs(a.distanceTo(g.player.pos) - 18) - Math.abs(b.distanceTo(g.player.pos) - 18))[0]; if (!s) continue; e.perch = false; e.pos.copy(s); e.vel.set(0, 0, 0); g.fx.spawn(s, 1); continue; } if (march && e.dist > 85) { e.remove(); continue; } if (alive > 3 || this.queue.length || march) continue; e.lostT = e.los ? 0 : (e.lostT || 0) + dt; if (e.lostT > 9) { e.lostT = 0; const s = this.spot(e.type); e.pos.copy(s); e.vel.set(0, 0, 0); g.fx.spawn(s, 1); } } }
  _secrets() { const g = this.g, L = g.world.secrets || [], p = g.player.pos; for (let i = 0; i < L.length; i++) if (!g.found.has(i) && L[i].containsPoint?.(p)) { g.found.add(i); g.audio.sfx('secretFound'); g.ui.banner('SECRET FOUND', `${g.found.size} OF ${L.length}`, 2.4); } }
  /** State for a restart at the start of a zone. */
  restore(name) { const i = ORDER.indexOf(name), g = this.g; this.done = new Set(ORDER.slice(0, i)); this.clearState(); this.zone = null; for (const [j, z] of ORDER.entries()) { const c = ZONES[z]; if (c.gate) this.gate(c.gate, j < i, true); } /* a broken totem stays broken on a retry, and once its zone is behind the player */ const T = ORDER.findIndex((z) => ZONES[z].mode === 'totems'); for (const t of g.world.totems || []) if (i < T || !t.broken) { t.restore?.(); t.hp = t.maxHp = t.hp0 = TOTEM_HP; } g.combat.resetProps(); }
  update(dt) {
    const g = this.g, P = g.player; if (g.giant) { if (g.giant.dead || g.giant.gone) { g.giant = null; g.ui.boss(null); } else g.ui.boss('SHRINE-BEARER', g.giant.hp / g.giant.maxHp, 1, 1); } if (this.promptT > 0 && (this.promptT -= dt) <= 0) g.ui.prompt(null); if (P.dead) return; this._secrets();
    if (this.promptT <= 0 && this.prompts.length && (this.promptWait -= dt) <= 0 && !speaking()) { const k = this.prompts.shift(); if (k !== 'finish') this.prompt(k, 6); this.promptWait = 5; }
    const next = ORDER.find((z) => !this.done.has(z)), at = this.active ? ORDER[ORDER.indexOf(this.zone) + 1] : next;
    if (!this.active) { if (next && g.world.zones[next]?.enter.containsPoint(P.pos)) this.start(next); return; }
    const c = this.cfg, alive = g.enemies.alive; this._rescue(dt, alive);
    /* at a shut gate: say why */ this.whyT = (this.whyT || 0) - dt; const G = c.gate && g.world.gates[c.gate]; if (G && !G.isOpen && this.whyT <= 0 && G.box.distanceToPoint(P.pos) < 7) { this.whyT = 9; const n = (g.world.totems || []).filter((t) => !t.broken).length; g.ui.banner(c.mode === 'totems' && n ? `${n} TOTEM${n === 1 ? ' HOLDS' : 'S HOLD'} THE GATE` : 'KILL THEM ALL', '', 2); }
    if (this.queue.length) { this.qT -= dt; if (this.qT <= 0 && alive < c.cap) { this.spawnOne(this.queue.shift()); this.qT = this.queue.length > 8 ? rand(0.08, 0.25) : rand(0.25, 0.6); } }
    else if (c.mode === 'hold') { if (alive <= (c.waves[this.wave + 1] ? 3 : 0)) { this.clearT = this.clearT < 0 ? 0.9 : this.clearT - dt; if (this.clearT <= 0) { this.clearT = -1; this.nextWave(); } } }
    else if (c.mode === 'march') {
      this.idleT = alive < 3 ? this.idleT + dt : 0; const moved = P.pos.distanceTo(this.packAt) > 17; if (this.packs.length && alive < c.cap * 0.66 && (moved || this.idleT > 7)) { this.push(this.packs.shift()); this.packAt.copy(P.pos); this.idleT = 0; }
      if (!this.packs.length && alive <= 1 && c.gate) { this.finish(); return; } if (at && g.world.zones[at]?.enter.containsPoint(P.pos) && (!c.gate || g.world.gates[c.gate]?.isOpen)) { this.finish(); this.start(at); return; }
    } else if (c.mode === 'totems') { if (this.packs && (this.addT -= dt) <= 0 && alive < c.cap * 0.5) { this.addT = rand(5, 9); this.push(this.packs[(Math.random() * this.packs.length) | 0]); } if (!this.packs && alive === 0) this.finish(); }
    else if (g.boss && !g.boss.dead && g.boss.phaseN > 1 && g.boss.addsT <= 0 && alive < 5) { g.boss.addsT = 17; this.push({ thrall: 5 }); }
    if (g.giant && !this.queue.length && alive < 9 && (this.gT = (this.gT ?? 6) - dt) <= 0) { this.gT = 9; this.push({ thrall: 5 }); }
    this.lull -= dt; if (this.lull <= 0) { this.lull = 1.2; let w = 0; for (const e of g.enemies.list) if (!e.dead) w += e.heavy ? 5 : e.def.small ? 0.6 : 1.4; g.audio.intensity(c.mode === 'boss' ? (g.boss?.phaseN >= 2 ? 3 : 2) : w === 0 ? 0 : clamp(1 + Math.floor((w + P.combo * 0.3) / 6), 1, 3)); }
    g.enemies.limits.melee = g.diff.melee + (alive > 5 ? 1 : 0) + (alive > 13 ? 1 : 0); g.enemies.limits.ranged = g.diff.ranged + (alive > 9 ? 1 : 0);
  }
}
export { ORDER, sum };
