// Level flow: encounters, waves, gates, checkpoints, tutorial prompts and music intensity.
import * as THREE from 'three';
import { rand, clamp } from '../core/util.js';
import { say } from './lines.js';
const V = THREE.Vector3, _a = new V();
const WAVES = {
  crater: [{ raptor: 3 }],
  causeway: [{ raptor: 3, perch: 2 }, { raptor: 3, spitter: 1 }],
  courtyard: [{ thrall: 12, raptor: 5, spitter: 2 }, { thrall: 20, raptor: 6, spitter: 4, anky: 1 }, { behemoth: 1, thrall: 20, raptor: 5, spitter: 3 }, { behemoth: 1, anky: 2, thrall: 24, raptor: 7, spitter: 4 }],
  pit: [{ ptero: 3, raptor: 4 }, { anky: 2, spitter: 2, ptero: 2 }, { raptor: 9, spitter: 3, anky: 1, ptero: 2 }],
  summit: [{ rex: 1 }],
};
const NAMES = { crater: ['IMPACT SITE', 'THEY SURVIVED THE FIRST ONE'], causeway: ['THE LONG RIBS', 'WALK THROUGH THE DEAD'], courtyard: ['COURT OF JAWS', 'THEY PRAY TO TEETH'], pit: ['THE SACRIFICE PIT', 'FEED IT'], summit: ['KHARNOTYRANT', 'THE LAST KING'] };
const ORDER = ['crater', 'causeway', 'courtyard', 'pit', 'summit'], MOOD = { crater: 'crater', causeway: 'jungle', courtyard: 'temple', pit: 'pit', summit: 'summit' };
const PROMPT = {
  move: '[WASD] MOVE   [SHIFT] SPRINT   [LMB] FIRE', parry: 'PARRY CYAN SHOTS\n[RMB] JUST BEFORE THEY LAND', shell: 'ITS SHELL IS WHITE-HOT\n[Q] THROW THE MAWSHIELD', charge: 'HOLD [RMB] THEN [LMB] SHIELD CHARGE', gore: 'IT KNEELS: [E] TEAR IT OPEN', fury: 'PERFECT PARRY\nYOUR NEXT BLAST BURNS', melee: '[E] MELEE FOR SHELLS AND ARMOR', dazed: 'DAZED: [E] EXECUTE', meteor: '[3] EXTINCTION EVENT\nPARRIES RECHARGE IT', boss: 'PARRY ITS JAWS TO BRING ITS HEAD DOWN',
};
export class Director {
  constructor(g) { this.g = g; this.done = new Set(); this.zone = null; this.shown = new Set(); this.subs = [g.on('dazed', () => this.prompt('dazed', 4)), g.on('parry', (p) => p.perfect && this.prompt('fury', 4)), g.on('shellHot', () => this.prompt('shell', 6)), g.on('bossPhase', (n) => { g.ui.banner(n === 2 ? 'THE ALTAR WAKES' : 'THE HEART BURNS', '', 2.4); g.audio.intensity(3); })]; this.rot = -1; this.clearState(); }
  clearState() { this.wave = -1; this.queue = []; this.qT = 0; this.active = false; this.promptT = 0; this.lull = 0; this.clearT = -1; }
  /** Set piece: Hell takes the green court while the fight goes on. k runs 0..1 over `sec`. */
  turn(sec = 26) { if (this.rot >= 0) return; const g = this.g; this.rot = 0; this.rotSec = sec; this.rotBeat = 0; g.ui.banner('HELL COLLECTS', 'THE PACT IS DUE', 3); g.audio.sfx('hellTurn'); g.player.shake(0.7); g.slowmo(0.4, 0.7); g.after(1.8, () => say(g.audio, 't16')); }
  _turn(dt) { if (this.rot < 0 || this.rot >= 1) return; const g = this.g; this.rot = Math.min(1, this.rot + dt / this.rotSec); g.audio.loop('corruptLoop', this.rot < 1, { vol: 0.3 + 0.7 * this.rot }); g.world.corrupt?.('courtyard', this.rot); this.rotBeat -= dt; if (this.rotBeat <= 0) { this.rotBeat = rand(1.6, 3.2) * (1 - this.rot * 0.4); const z = g.world.zones.courtyard, F = g.world.front, dx = g.player.pos.x - (F?.x ?? 0), dz = g.player.pos.z - (F?.z ?? 0), a = F ? Math.atan2(dx, dz) + rand(-0.35, 0.35) : rand(0, 6.283), r = F ? F.w : z.radius * rand(0.35, 0.9), cx = F ? F.x : z.center.x, cz = F ? F.z : z.center.z, lim = (v, c) => clamp(v, c - z.radius * 0.95, c + z.radius * 0.95), x = lim(cx + Math.sin(a) * r, z.center.x), y = lim(cz + Math.cos(a) * r, z.center.z), gr = g.phys.ground(x, z.center.y + 14, y, 30); if (gr) { const p = new V(x, gr.y, y); g.fx.eruption(p, rand(0.9, 1.4)); g.audio.sfx('eruption', { pos: p }); g.player.shake(0.22); } } }
  prompt(k, sec = 6, force = false) { if (this.shown.has(k) && !force) return; this.shown.add(k); this.g.ui.prompt(PROMPT[k]); this.promptT = sec; }
  start(name) {
    const g = this.g, z = g.world.zones[name]; this.zone = name; this.clearState(); this.active = true; g.checkpoint = name; g.saveCheckpoint(); g.world.setMood(MOOD[name]); const G = g.world.gates; if (name === 'courtyard') { G.courtyardIn.set(false); this.rot = -1; g.audio.loop('corruptLoop', false); g.combat.resetProps(); g.world.corrupt?.('courtyard', 0); } if (name === 'pit') G.pitIn.set(false); if (name === 'summit') G.summitIn.set(false); if (['courtyard', 'pit', 'summit'].includes(name)) g.audio.sfx('gateClose', { pos: z.center });
    g.ui.banner(...NAMES[name], name === 'summit' ? 3.6 : 2.8); if (name === 'summit') { g.audio.music('boss'); g.audio.intensity(2); } else g.audio.music('level'); this.next();
    const line = { causeway: 't11', courtyard: 't12', pit: 't13', summit: 't14' }[name]; if (line && !this.shown.has(line)) { this.shown.add(line); g.after(1.6, () => say(g.audio, line)); }
    if (name === 'causeway') g.after(2.2, () => this.prompt('parry', 9)); if (name === 'courtyard') { g.after(4, () => this.prompt('charge', 6)); g.after(15, () => this.prompt('melee', 5)); } if (name === 'summit') g.after(6, () => this.prompt('boss', 7));
  }
  next() {
    this.wave++; if (this.zone === 'courtyard' && this.wave === 1) this.turn(); const g = this.g, w = WAVES[this.zone][this.wave], z = g.world.zones[this.zone]; if (!w) return this.finish(); if (this.wave > 0) { g.audio.sfx('waveStart'); this.g.emit('wave', this.wave); }
    const q = []; for (const [k, n] of Object.entries(w)) for (let i = 0; i < Math.round(n * (['raptor', 'spitter'].includes(k) ? g.diff.count : 1)); i++) q.push(k); const first = (k) => (k === 'behemoth' ? -2 : k === 'perch' ? -1 : 0), key = new Map(q.map((k, i) => [i, first(k) + Math.random() * 0.9])); q.splice(0, q.length, ...q.map((k, i) => [k, key.get(i)]).sort((a, b) => a[1] - b[1]).map((e) => e[0])); this.queue = q; this.qT = this.wave === 0 ? 0.5 : 0.9; this.zc = z; this.perchI = 0;
  }
  spawnOne(k) {
    const g = this.g, z = this.zc, P = g.player; let p, perch = false; if (k === 'ptero') p = z.air[(Math.random() * z.air.length) | 0] || z.center.clone().setY(z.center.y + 14); else if (k === 'perch') { p = z.perches[this.perchI++ % Math.max(1, z.perches.length)]; perch = !!p; k = 'spitter'; p ||= z.spawns[0]; } else if (k === 'rex') { p = z.center.clone(); p.z -= z.radius * 0.45; }
    else { const s = [...z.spawns].map((q) => { const d = q.distanceTo(P.pos); _a.subVectors(q, P.pos).normalize(); return [q, Math.abs(d - 17) + (d < 8 ? 40 : 0) - _a.dot(P.fwd) * 5 + rand(0, 9)]; }).sort((a, b) => a[1] - b[1]); p = s[0][0]; }
    const pos = p.clone(); if (k !== 'ptero' && !perch && k !== 'rex') { pos.x += rand(-1.5, 1.5); pos.z += rand(-1.5, 1.5); } if (k !== 'ptero') { const gr = g.phys.ground(pos.x, pos.y + 3, pos.z, 12); if (gr) pos.y = gr.y; } const e = g.spawnEnemy(k, pos, Math.atan2(P.pos.x - pos.x, P.pos.z - pos.z)); e.perch = perch; const big = k === 'anky' ? 1.8 : k === 'rex' || k === 'behemoth' ? 4 : k === 'thrall' ? 0.6 : 1; g.fx.spawn(pos, big);
    if (k === 'rex') { g.boss = e; P.shake(0.8); } if (k === 'behemoth') { g.giant = e; P.shake(1); g.slowmo(0.35, 1.1); g.fx.wave(pos, 22, [4, 0.3, 0.05], 1.2); g.ui.banner('SHRINE-BEARER', 'IT CARRIES THEIR GOD', 2.6); }
  }
  finish() {
    const g = this.g; this.active = false; this.done.add(this.zone); const G = g.world.gates; if (this.zone === 'summit') return; g.audio.sfx('waveClear'); g.audio.intensity(0); g.hitstop(0.05); g.slowmo(0.35, 0.8); if (this.zone === 'crater') { G.crater.set(true); g.audio.sfx('gateOpen', { pos: g.world.zones.crater.center }); } if (this.zone === 'causeway') { G.courtyardIn.set(true); } if (this.zone === 'courtyard') { G.courtyardOut.set(true); G.pitIn.set(true); } if (this.zone === 'pit') { G.pitOut.set(true); G.summitIn.set(true); } if (this.zone !== 'crater') g.audio.sfx('gateOpen');
    g.ui.banner({ crater: 'MOVE', causeway: 'GATE OPEN', courtyard: 'COURT BROKEN', pit: 'CLIMB' }[this.zone], '', 1.8);
  }
  /** The last few enemies must never hide: anything unseen for 9 s is brought back into the fight. */
  _rescue(dt, alive) { if (alive > 3 || this.queue.length) return; const g = this.g, z = this.zc; for (const e of g.enemies.list) { if (e.dead || e.boss || e.perch || !e.active) continue; e.lost = e.los ? 0 : (e.lost || 0) + dt; if (e.lost > 9) { e.lost = 0; const s = [...(e.fly ? z.air : z.spawns)].sort((a, b) => a.distanceTo(g.player.pos) - b.distanceTo(g.player.pos)).find((q) => q.distanceTo(g.player.pos) > 9) || z.spawns[0]; g.fx.explosion(e.pos, 0.6, { quiet: true }); e.pos.copy(s); e.vel.set(0, 0, 0); g.fx.explosion(s, 0.8, { color: [4, 0.4, 0.06] }); } } }
  /** Rebuild gate state for a checkpoint restart. */
  restore(name) { const i = ORDER.indexOf(name), G = this.g.world.gates; this.done = new Set(ORDER.slice(0, i)); this.clearState(); this.zone = null; G.crater.set(i > 0, true); G.courtyardIn.set(i >= 2, true); G.courtyardOut.set(i > 2, true); G.pitIn.set(i >= 3, true); G.pitOut.set(i > 3, true); G.summitIn.set(i >= 4, true); this.rot = i > 2 ? 1 : -1; this.g.audio.loop('corruptLoop', false); this.g.combat.resetProps(); this.g.world.corrupt?.('courtyard', i > 2 ? 1 : 0); }
  update(dt) {
    const g = this.g, P = g.player; this._turn(dt); if (g.giant) { if (g.giant.dead || g.giant.gone) { g.giant = null; g.ui.boss(null); } else g.ui.boss('SHRINE-BEARER', g.giant.hp / g.giant.maxHp, 1, 1); } if (this.promptT > 0 && (this.promptT -= dt) <= 0) g.ui.prompt(null); if (P.dead) return;
    if (!this.active) { const n = ORDER.find((z) => !this.done.has(z)); if (n && g.world.zones[n].enter.containsPoint(P.pos)) this.start(n); return; }
    const alive = g.enemies.alive; const cap = 30; this._rescue(dt, alive); if (this.queue.length) { this.qT -= dt; if (this.qT <= 0 && alive < cap) { this.spawnOne(this.queue.shift()); this.qT = this.queue.length > 8 ? rand(0.06, 0.2) : rand(0.2, 0.5); } } else if (this.zone !== 'summit' && alive <= (WAVES[this.zone][this.wave + 1] ? 3 : 0)) { this.clearT = this.clearT < 0 ? 0.8 : this.clearT - dt; if (this.clearT <= 0) { this.clearT = -1; this.next(); } }
    if (g.giant && !this.queue.length && alive < 13 && (this.addT = (this.addT ?? 5) - dt) <= 0) { this.addT = 7; for (let i = 0; i < 6; i++) this.queue.push(i === 5 ? 'raptor' : 'thrall'); }
    if (this.zone === 'summit' && g.boss && !g.boss.dead && g.boss.phaseN > 1) { g.boss.addsT -= 0; if (g.boss.addsT <= 0 && alive < 5) { g.boss.addsT = 17; for (let i = 0; i < 3; i++) this.queue.push('raptor'); } }
    this.lull -= dt; if (this.lull <= 0) { this.lull = 1.2; if (this.zone === 'courtyard' && alive) g.audio.intensity(this.wave > 0 ? 3 : 2); else if (this.zone !== 'summit') g.audio.intensity(alive === 0 ? 1 : clamp(1 + Math.floor((alive + (g.enemies.list.some((e) => e.heavy && !e.dead) ? 4 : 0) + P.combo * 0.4) / 4), 1, 3)); else g.audio.intensity(g.boss?.phaseN >= 2 ? 3 : 2); }
    g.enemies.limits.melee = g.diff.melee + (alive > 7 ? 1 : 0); g.enemies.limits.ranged = g.diff.ranged;
  }
}
export { ORDER };
