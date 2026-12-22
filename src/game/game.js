// Game state machine and main loop. Glue between systems; rules live in the individual modules.
import * as THREE from 'three';
import { bus } from '../core/events.js';
import { clamp, damp, ease } from '../core/util.js';
import { Physics } from './physics.js';
import { Nav } from './nav.js';
import { Player } from './player.js';
import { Weapons } from './weapons.js';
import { Projectiles } from './projectiles.js';
import { Combat } from './combat.js';
import { Pickups } from './pickups.js';
import { Director, ORDER } from './director.js';
import { Enemies } from '../enemies/enemy.js';
import { Raptor, Spitter, Anky, Warhorn, Thrall, Behemoth } from '../enemies/brains.js';
import { Rex } from '../enemies/boss.js';
import { FX } from '../fx/fx.js';
import { say, hush } from './lines.js';
const V = THREE.Vector3, _a = new V(), KIND = { raptor: Raptor, spitter: Spitter, anky: Anky, warhorn: Warhorn, rex: Rex, thrall: Thrall, behemoth: Behemoth };
export const DIFF = { hatchling: { dmg: 0.55, hp: 0.8, boss: 0.7, count: 0.8, melee: 1, ranged: 1, easyParry: true }, hunter: { dmg: 1, hp: 1, boss: 1, count: 1, melee: 2, ranged: 2 }, apex: { dmg: 1.5, hp: 1.15, boss: 1.25, count: 1.35, melee: 3, ranged: 3 } };
export const DEFAULTS = { sensitivity: 1, fov: 95, master: 0.8, music: 0.7, sfx: 0.9, difficulty: 'hunter', shake: 1, invertY: false };

export class Game {
  constructor(E, input, mods, settings) {
    Object.assign(this, { E, input, world: mods.world, rigs: mods.rigs, vm: mods.vm, ui: mods.ui, audio: mods.audio, hero: mods.hero, makeIntro: mods.intro, settings }); this.state = 'title'; this.timers = []; this.stop = 0; this.slow = { k: 1, t: 0 }; this.tScale = 1; this.fl = 0; this.waves = []; this.god = false; this.boss = null; this.checkpoint = ORDER[0];
    this.phys = new Physics(this.world.collision); this.phys.setGates(this.world.gates); this.world.onThunder = (k) => this.audio.sfx('thunder', { vol: k }); this.nav = new Nav(this.phys, this.world.bounds, this.world.lava); this.fx = new FX(E, this.phys, this.world); this.enemies = new Enemies(this); this.player = new Player(this); this.player.shieldProp = mods.shield; mods.shield.root.visible = false; E.scene.add(mods.shield.root); this.weapons = new Weapons(this); this.projectiles = new Projectiles(this); this.combat = new Combat(this); this.pickups = new Pickups(this); this.director = new Director(this); this.navT = 0; this.mz = new V(); this.applySettings(); this.ui.onSound = (n) => this.audio.sfx(n === 'rank' ? 'meteorImpact' : n); input.onUnlock = () => this.state === 'play' && this.pause();
    this.hudS = {}; this.vmS = {}; this.on('shieldBreak', () => this.ui.banner('SHIELD BROKEN', '', 1)); this.on('bossDead', () => { this.after(3.4, () => say(this.audio, 't15')); this.after(7.5, () => this.win()); });
  }
  on(k, f) { return bus.on(k, f); } emit(k, p) { bus.emit(k, p); }
  get diff() { return DIFF[this.settings.difficulty] || DIFF.hunter; }
  after(t, f) { this.timers.push({ t, f }); }
  /** Many kills in one breath: time drags, the crowd noise drops, the meteor drinks. */
  tally() { const t = this.E.time; if (t - (this.tT || -9) > 0.9) this.tN = 0; this.tT = t; this.tN++; if (this.tN < 4) return; if (this.tN === 4) { this.slowmo(0.32, 0.4); this.player.shake(0.35); this.player.fovKick = -5; this.audio.sfx('multiKill'); } this.ui.multikill?.(this.tN); }
  hitstop(t) { this.stop = Math.max(this.stop, t); }
  slowmo(k, t) { this.slow.k = Math.min(this.slow.t > 0 ? this.slow.k : 1, k); this.slow.t = Math.max(this.slow.t, t); this.audio.slowmo(k); }
  /** Screen flash. Capped during play so big hits never white out the fight. */
  flash(a, r = 1, g = 0.8, b = 0.5) { this.fl = Math.max(this.fl, this.state === 'intro' ? a : Math.min(a, 0.22)); this.E.post.p.flashColor.setRGB(r, g, b); }
  /** Blood on the lens and on the hands. */
  bloody(k) { this.fx.lens?.(k); this.vm.blood?.(k); }
  applySettings() { const s = this.settings; this.input.sens = s.sensitivity; this.input.invertY = s.invertY; this.audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx }); }
  muzzleWorld(out) { this.vm.muzzle(out); const c = this.E.camera, k = Math.tan((c.fov * Math.PI) / 360) / Math.tan((this.E.vm.camera.fov * Math.PI) / 360); out.x *= k; out.y *= k; return out.applyQuaternion(c.quaternion).add(c.position); }
  spawnEnemy(k, pos, yaw) { const C = KIND[k]; const e = new C(this, this.rigs[k]({ variant: (Math.random() * 3) | 0 }), C.def, pos, yaw); return this.enemies.add(e); }
  /** Blow loose armour plates off a creature: [{ geometry, material, position, quaternion }]. */
  shed(parts, from) { for (const k of parts || []) { const v = _a.subVectors(k.position, from).setY(0).normalize().multiplyScalar(5 + Math.random() * 7).clone(); v.y = 6 + Math.random() * 6; this.fx.gib(k.position, v, k.geometry, k.material, 0.5); } }
  /** Expanding ground shockwave from an enemy. Jump over it. */
  enemyWave(p, r, speed, dmg) { this.waves.push({ p: p.clone(), r: 1, max: r, speed, dmg, hit: false }); this.fx.hazardWave(p, r, speed); }

  // ---- flow -----------------------------------------------------------------
  /** Music attribution, required by the tracks' CC BY licence. Shown on the title screen only. */
  credit(on) { let a = this.creditEl; if (!a) { a = this.creditEl = document.createElement('a'); a.href = 'https://github.com/Zheruel/impactor/blob/main/docs/CREDITS.md'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Music: Death Illustrator, Cloudkicker (CC BY 4.0, edited). Full credits'; a.style.cssText = 'position:fixed;right:18px;bottom:12px;z-index:50;pointer-events:auto;color:#d8bd8e;opacity:.75;font:12px/1.4 system-ui,sans-serif;text-decoration:none'; document.body.append(a); } a.style.display = on ? '' : 'none'; }
  title() { this.credit(true); this.state = 'title'; this.resetWorld(ORDER[0]); this.ui.showHud(false); this.E.vmVisible = false; this.audio.music('title'); this.audio.intensity(1); this.world.setMood('throne'); this.titleT = 0; if (this.makeIntro && !this.skipCine && !this.introP) this.introP = this.makeIntro(this.E, { audio: this.audio, ui: this.ui, prebuild: true }).catch(() => null); if (this.hero) { const z = this.world.zones.throne; this.hero.root.visible = true; this.hero.root.position.copy(z.center); const g = this.phys.ground(z.center.x, z.center.y + 4, z.center.z, 12); if (g) this.hero.root.position.y = g.y; } this.ui.title({ onStart: () => this.begin(), onSettings: () => {}, settings: this.settings, onChange: (s) => this.changeSettings(s) }); }
  begin() { this.credit(false); this.audio.resume(); this.ui.hideTitle(); this.input.lock(); if (this.hero) this.hero.root.visible = false; this.player.stats = null; this.player.reset(); this.player.stats = { kills: 0, parries: 0, perfect: 0, shots: 0, hits: 0, damageTaken: 0, time: 0 }; this.weapons.reset(); this.resetWorld(ORDER[0]); this.director.shown.clear(); if (this.makeIntro && !this.skipCine) { this.cinematic(); return; } this.land(); }
  /** Ship, orbit and drop. Falls through to the landing when it ends, is skipped, or fails. */
  async cinematic() { this.state = 'cine'; this.E.vmVisible = false; this.post0 = { ...this.E.post.p }; let c; const end = () => { if (this.state !== 'cine') return; this.E.cine = null; this.cine = null; Object.assign(this.E.post.p, this.post0); c?.dispose(); hush(this.audio); this.land(); if (c) this.introT = 2.6; }; try { const pre = this.introP; this.introP = null; c = (pre && await pre) || await this.makeIntro(this.E, { audio: this.audio, ui: this.ui }); if (this.state !== 'cine') return c.dispose(); this.cine = c; this.audio.music('intro'); c.start(end); } catch (e) { console.error('intro', e); end(); } }
  _cine(dt, real) { const c = this.cine; if (!c) return; try { c.update(Math.min(real, 0.05)); } catch (e) { console.error('intro', e); c.skip(); } if (this.cine) this.E.cine = { scene: this.cine.scene, camera: this.cine.camera, vm: this.cine.vm }; }
  land() { this.introT = 0; this.landed = false; this.state = 'intro'; this.audio.music('level'); this.audio.intensity(0); this.audio.ambience?.('forest'); this.audio.sfx('meteorFall'); this.world.setMood('landfall'); }
  resetWorld(zone) { this.enemies.clear(); this.projectiles.clear(); this.combat.clear(); this.pickups.clearOrbs(); this.fx.clear(); this.timers.length = 0; this.waves.length = 0; this.boss = null; this.ui.boss(null); this.ui.prompt(null); this.director.restore(zone); this.pickups.place(this.world.pickups); this.checkpoint = zone; }
  saveCheckpoint() { const P = this.player; this.save = { hp: Math.max(P.hp, 60), armor: P.armor }; }
  retry() { const z = this.checkpoint, c = this.world.zones[z].checkpoint, P = this.player, s = this.save, st = P.stats; P.reset(); P.stats = st; this.resetWorld(z); this.weapons.reset(); if (s) { P.hp = Math.max(s.hp, z === 'throne' ? 100 : 75); P.armor = Math.max(s.armor, 30); } P.spawn(c.pos, c.yaw); this.E.camera.rotation.z = 0; this.state = 'play'; this.input.lock(); this.ui.showHud(true); this.E.vmVisible = true; this.audio.music(z === 'throne' ? 'boss' : 'level'); this.audio.intensity(0); this.E.post.p.desat = 0; }
  respawnToGround() { const p = this.player.pos, n = this.nav.near(p.x, p.z, 0, 20) || this.world.zones[this.checkpoint].checkpoint.pos; if (!this.player.dead) { this.player.pos.set(n.x, n.y + 0.2, n.z); this.player.vel.set(0, 0, 0); } }
  pause() { if (this.state !== 'play') return; this.state = 'pause'; this.input.unlock(); this.ui.showHud(false); this.audio.duck(0.6, 0.4); this.ui.pause({ onResume: () => this.resume(), onRestart: () => { this.ui.hidePause(); this.retry(); }, onQuit: () => { this.ui.hidePause(); this.title(); }, settings: this.settings, onChange: (s) => this.changeSettings(s) }); }
  changeSettings(s) { Object.assign(this.settings, s); this.applySettings(); try { localStorage.setItem('impactor', JSON.stringify(this.settings)); } catch {} }
  resume() { this.ui.hidePause(); this.ui.showHud(true); this.state = 'play'; this.input.lock(); }
  onDeath() { hush(this.audio); this.audio.sfx('playerDeath'); this.audio.intensity(0); this.slowmo(0.25, 1.6); this.E.vmVisible = false; this.ui.showHud(false); this.ui.prompt(null); this.state = 'dead'; this.deadT = 0; }
  win() { if (this.state !== 'play') return; hush(this.audio); this.timers.length = 0; this.state = 'victory'; this.input.unlock(); this.ui.showHud(false); this.ui.boss(null); this.E.vmVisible = false; this.audio.music('victory');  this.enemies.clear(); this.projectiles.clear(); this.vt = 0; const P = this.player, s = P.stats; if (this.hero) { this.hero.root.visible = true; this.hero.root.position.copy(this.world.zones.throne.center); const g = this.phys.ground(this.hero.root.position.x, this.hero.root.position.y + 4, this.hero.root.position.z, 12); if (g) this.hero.root.position.y = g.y; }
    const acc = s.shots ? s.hits / s.shots : 0, score = clamp(1 - (s.time - 1200) / 1500) * 25 + clamp(s.parries / 35) * 30 + clamp(1 - s.damageTaken / 900) * 30 + acc * 15; this.ui.victory({ time: s.time, kills: s.kills, parries: s.parries, perfect: s.perfect, accuracy: acc, damageTaken: Math.round(s.damageTaken), rank: score > 80 ? 'S' : score > 62 ? 'A' : score > 45 ? 'B' : score > 28 ? 'C' : 'D' }, { onAgain: () => { this.title(); } }); }

  // ---- frame ----------------------------------------------------------------
  frame(real) {
    const E = this.E; this.input.poll(performance.now() / 1000, real); let dt = Math.min(real, 0.05); if (this.state === 'pause') { E.render(0); return; }
    if (this.stop > 0) { this.stop -= real; dt *= 0.03; } if (this.slow.t > 0) { this.slow.t -= real; this.tScale = damp(this.tScale, this.slow.k, 30, real); if (this.slow.t <= 0) { this.slow.k = 1; this.audio.slowmo(1); } } else this.tScale = damp(this.tScale, 1, 7, real); dt *= this.tScale;
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.f(); } }
    this[`_${this.state}`]?.(dt, real); const P = this.player; this.world.update(dt, E.time, this.state === 'title' || this.state === 'victory' ? this.world.zones.throne.center : P.pos); this.fx.update(dt); if (this.state !== 'cine') this._post(dt, real); E.render(dt); E.pace(real);
  }
  _title(dt, real) { this.titleT += real; this._heroCam(this.titleT, false); this.hero?.update(dt, { time: this.E.time, pose: 'title' }); }
  /** Album cover framing: full figure in the lower three quarters, eclipse behind him, logo above. A slow push and drift. */
  _heroCam(t, win) { const c = this.E.camera, h = this.hero ? this.hero.root.position : this.world.zones.throne.center, H = this.heroCam ||= { r: 7.3, x: 0, y: 0.5, yaw: -0.09, pitch: 0.235, fov: 46 }, a = H.yaw + Math.sin(t * 0.12) * 0.07, r = H.r - Math.min(win ? 1.4 : 0.5, t * 0.05), sx = H.x + (win ? 1.9 : 0); c.position.set(h.x + Math.sin(a) * r - Math.cos(a) * sx, h.y + H.y + Math.sin(t * 0.3) * 0.05, h.z + Math.cos(a) * r + Math.sin(a) * sx); if (c.fov !== H.fov) { c.fov = H.fov; c.updateProjectionMatrix(); } c.rotation.set(H.pitch, a, 0); if (Math.random() < 0.5) this.fx.flame(_a.set(h.x + (Math.random() - 0.5) * 9, h.y + 0.1, h.z + (Math.random() - 0.5) * 7), 1, { size: 0.045, up: 2.2, life: 2, spread: 0.2 }); }
  _intro(dt, real) {
    const s = this.world.start, c = this.E.camera, t = (this.introT += real), fall = 2.6; this.E.vmVisible = false; if (c.fov !== 100) { c.fov = 100; c.updateProjectionMatrix(); } this.input.look({}); this.player.pos.copy(s.pos);
    if (t < fall) { const u = t / fall, h = 230 * (1 - ease.inQuad(u)); c.position.set(s.pos.x + Math.sin(t * 31) * 0.12 * u * 3, s.pos.y + h + 1.9, s.pos.z + (1 - u) * 34); c.rotation.set(-1.02 + u * 0.12, Math.sin(t * 1.4) * 0.08, Math.sin(t * 43) * 0.012 * (1 + u * 3)); this.E.post.p.radial = 0.6 + u * 1.2; _a.set(0, 0, -2.2).applyQuaternion(c.quaternion).add(c.position); for (let i = 0; i < 5; i++) { const w = Math.random() * 6.28; this.fx.add_.add(_a.x + Math.cos(w) * 1.7, _a.y - 1.5, _a.z + Math.sin(w) * 1.7, 0, 34, 0, 5, 0.22, 0.7, 0.3, 3.4, 0.9, 0.14, 0.55, 0, 0); this.fx.add_.add(_a.x + Math.cos(w) * 1.2, _a.y - 2, _a.z + Math.sin(w) * 1.2, 0, 70, 0, 1, 0.16, 0.012, 0.01, 4, 2, 0.6, 1, 0, 0, 0.03); } }
    else { if (!this.landed) { this.landed = true; this.flash(1, 1, 0.82, 0.5); this.audio.sfx('meteorImpact'); this.audio.duck(0.8, 1.2); this.player.reset2?.(); this.player.spawn(s.pos, s.yaw); this.player.trauma = 1; this.fx.explosion(s.pos, 2.6); for (let i = 0; i < 4; i++) this.after(i * 0.12, () => this.fx.wave(s.pos, 10 + i * 5, [4, 1.3, 0.2], 0.9)); this.fx.smoke(s.pos, 26, { spread: 5, size: 4, life: 3.2, up: 2 }); }
      const u = clamp((t - fall) / 2.1); this.player.trauma = Math.max(0, this.player.trauma - real * 0.55); const k = ease.inOutCubic(clamp(u * 1.25 - 0.25)); c.position.set(s.pos.x, s.pos.y + 0.55 + 1.31 * k, s.pos.z); const j = this.player.trauma ** 2 * 0.05; c.rotation.set(-0.75 * (1 - k) + Math.sin(t * 60) * j, s.yaw, 0.24 * (1 - k) + Math.sin(t * 47) * j); this.E.post.p.radial = damp(this.E.post.p.radial, 0, 5, real); if (u >= 1) { this.landed = false; this.state = 'play'; this.E.vmVisible = true; this.vm.switchTo('gravemaker'); this.ui.showHud(true); this.director.prompt('move', 8, true); this.after(1.2, () => say(this.audio, 't10')); } }
  }
  _play(dt, real) { this._sim(dt, real); }
  _dead(dt, real) { this.deadT += real; this._sim(dt, real); if (this.deadT > 2 && !this.deathShown) { this.deathShown = true; this.input.unlock(); this.ui.death({ onRetry: () => { this.deathShown = false; this.retry(); } }); } }
  _victory(dt, real) { this.vt += real; this._heroCam(this.vt, true); this.hero?.update(dt, { time: this.E.time, pose: 'victory' }); }
  _sim(dt, real) {
    const P = this.player, W = this.weapons; P.update(dt, real); W.update(dt); this.navT -= dt; if (this.navT <= 0) { this.navT = 0.22; this.nav.update(P.pos.x, P.pos.z, this.phys.gates); } this.enemies.update(dt); this.projectiles.update(dt); this.combat.update(dt); this.pickups.update(dt); this.director.update(dt);
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i], r0 = w.r; w.r += w.speed * dt; const d = Math.hypot(P.pos.x - w.p.x, P.pos.z - w.p.z); if (!w.hit && d > r0 - 0.7 && d < w.r + 0.3) { w.hit = true; if (P.grounded && Math.abs(P.pos.y - w.p.y) < 2) { if (P.blocking) P.blockHit(w.dmg, P.eye); else { P.hurt(w.dmg, w.p); P.vel.y = 6; P.grounded = false; } } } if (w.r > w.max) this.waves.splice(i, 1); }
    this.audio.listener(this.E.camera.position, P.fwd); this._viewmodel(dt); this._hud();
  }
  _viewmodel(dt) { const P = this.player, s = this.vmS; s.time = this.E.time; s.speed = P.grounded ? Math.hypot(P.vel.x, P.vel.z) : 0; s.sprint = P.sprint; s.grounded = P.grounded; s.landImpact = P.dip; s.lookDX = P.look.x; s.lookDY = P.look.y; s.blocking = P.block; s.charging = P.charge ? 1 : 0; s.finishing = !!P.finish; s.rounds = s.mag = this.weapons.mag; s.indoors = this.world.indoor?.(P.pos.x, P.pos.z) ? 1 : 0; s.reloading = !!this.weapons.rl; s.shieldOut = !!P.shieldOut; s.health = P.hp / P.maxHp; s.fury = P.fury > 0 ? 1 : 0; this.vm.update(dt, s); }
  _hud() { const P = this.player, W = this.weapons, h = this.hudS; h.health = Math.ceil(P.hp); h.maxHealth = P.maxHp; h.armor = Math.round(P.armor); h.maxArmor = P.maxArmor; h.mag = W.mag; h.maxMag = 6; h.reloading = !!W.rl; h.shield = P.shield; h.shieldOut = !!P.shieldOut; h.blocking = P.blocking; h.combo = P.combo; h.spread = W.spread; h.finishing = !!P.finish; this.ui.hud(h); if (this.boss && !this.boss.gone) this.ui.boss('KHARNOTYRANT', Math.max(0, this.boss.hp / this.boss.maxHp), this.boss.phaseN); }
  _post(dt, real) { this.E.post.p.warmth = damp(this.E.post.p.warmth, this.state === 'title' || this.state === 'victory' ? 0.45 : this.world.warmth ?? 0, 2, real); const p = this.E.post.p, P = this.player, live = this.state === 'play' || this.state === 'dead'; this.fl = damp(this.fl, 0, 6.5, real); p.flash = this.fl < 0.004 ? 0 : this.fl; P.damageFx = damp(P.damageFx, 0, 2.6, real); p.damage = live ? P.damageFx : 0; p.lowHealth = damp(p.lowHealth, live && P.hp < 32 ? 1 - P.hp / 45 : 0, 4, real); if (this.state !== 'intro') p.radial = live ? P.radial : 0; p.desat = damp(p.desat, this.state === 'dead' ? 0.75 : this.slow.t > 0 ? 0.12 : 0, 5, real); p.aberration = 0.0012 + P.trauma ** 2 * 0.006 * (live ? 1 : 0); }
}
