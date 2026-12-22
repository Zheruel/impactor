// How each creature fights.
import * as THREE from 'three';
import { Enemy } from './enemy.js';
import { clamp, damp, rand, wrapAngle, pick } from '../core/util.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _d = new V(), CY = [0.4, 4.2, 3.6], OR = [4, 1.1, 0.14];

export class Raptor extends Enemy {
  static def = { type: 'raptor', space: 1.75, hp: 95, mass: 1, accel: 10, aim: 0, sfx: { cry: 'raptorCry', death: 'raptorDeath' }, roarTime: 0.65 };
  brain(dt) {
    const g = this.g, P = g.player, sp = 10.2 * this.speedMul; this.cd -= dt;
    if (this.state === 'move') {
      this.telegraph = damp(this.telegraph, 0, 10, dt); const far = this.dist > 9;
      if (far || !this.los) { this.chase(sp); if (this.dist < 20) { const s = Math.sin(this.toYaw), c = Math.cos(this.toYaw); this.wish.x += c * this.side * 3.4; this.wish.z -= s * this.side * 3.4; } this.face(Math.atan2(this.wish.x, this.wish.z), 9, dt); }
      else { const s = Math.sin(this.toYaw), c = Math.cos(this.toYaw), want = this.cd > 0 || g.enemies.tokens.melee >= g.enemies.limits.melee ? 6.5 : 2.9; const r = clamp((this.dist - want) * 0.9, -1, 1); this.wish.set((s * r + c * this.side * 0.85) * sp * 0.66, 0, (c * r - s * this.side * 0.85) * sp * 0.66); this.face(this.toYaw, 9, dt); if (this.blockedT > 0) { this.side *= -1; this.blockedT = 0; } if (Math.random() < dt * 0.35) this.side *= -1; }
      this.blockedT = Math.max(0, (this.blockedT || 0) - dt);
      if (this.cd <= 0 && this.los && Math.abs(P.pos.y - this.pos.y) < 3.5) { if (this.dist < 3.1 && this.take('melee')) { this.start('bite', 0.8); g.audio.sfx('raptorCry', { pos: this.pos, vol: 0.5, rate: 1.3 }); } else if (this.dist > 4.5 && this.dist < 13 && !this.limp && this.take('melee')) { this.start('pounceWind', 0.5); g.audio.sfx('raptorPounce', { pos: this.pos }); } }
    } else if (this.action === 'bite') { const m = this.rig.marks.bite ?? 0.5, t = this.at / this.ad; this.telegraph = t < m ? clamp(t / (m * 0.6)) : 0; this.face(this.toYaw, t < m ? 10 : 2, dt); this.wish.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(t > m * 0.5 && t < m + 0.1 && this.dist > 2.5 ? 9 : 0); if (this.mark(m)) { g.audio.sfx('raptorBite', { pos: this.pos }); if (this.dist < 3.3 && this.facing() > 0.4) P.struck(14, this.pos, { parryable: true, source: this }); } }
    else if (this.action === 'pounceWind') { this.wish.set(0, 0, 0); this.telegraph = clamp(this.at / 0.3); this.face(this.toYaw, 12, dt); if (this.at >= this.ad) { const d = clamp(this.dist, 3, 13), T = 0.24 + d * 0.032; this.start('pounce', T); this.grounded = false; this.vy = 25 * T * 0.5 + (P.pos.y - this.pos.y) / T; const lead = 0.35; _a.set(P.pos.x + P.vel.x * T * lead - this.pos.x, 0, P.pos.z + P.vel.z * T * lead - this.pos.z); const l = _a.length(); this.vel.copy(_a.multiplyScalar(Math.max(0, l - 1.1) / l / T)); this.hitDone = false; } }
    else if (this.action === 'pounce') { this.telegraph = 1; if (!this.hitDone && this.dist < 2.1 && Math.abs(P.center.y - this.pos.y - 0.8) < 2) { this.hitDone = true; const r = P.struck(18, this.pos, { parryable: true, source: this, knock: 9 }); this.vel.multiplyScalar(-0.3); if (r === 'block') this.stagger(0.8); } if (this.at > this.ad) this.at = this.ad * 0.99; if (this.at > 1.6) this.end(1); }
    else if (this.action === 'land') { this.telegraph = 0; this.wish.set(0, 0, 0); }
  }
  onLand() { if (this.action === 'pounce') { this.start('land', 0.45); this.g.fx.smoke(this.pos, 3, { size: 0.6, a: 0.3 }); } }
  onActionEnd() { if (this.action === 'pounceWind' || this.action === 'pounce') return; this.end(this.action === 'land' ? 1.5 : 1.1); this.side *= -1; }
  facing() { return Math.cos(wrapAngle(this.toYaw - this.yaw)); }
}

export class Spitter extends Enemy {
  static def = { type: 'spitter', space: 1.5, hp: 135, mass: 1.3, accel: 7, aim: 0, sfx: { cry: 'spitterCry', death: 'spitterDeath' }, roarTime: 0.9 };
  brain(dt) {
    const g = this.g, P = g.player; this.cd -= dt;
    if (this.state === 'move') {
      this.telegraph = 0; this.face(this.toYaw, 6, dt); const s = Math.sin(this.toYaw), c = Math.cos(this.toYaw); if (this.perch) this.wish.set(0, 0, 0); else if (!this.los || this.dist > 27) { this.chase(5.6); if (!this.los) this.face(Math.atan2(this.wish.x, this.wish.z), 6, dt); } else { const r = this.dist < 11 ? -1 : this.dist > 21 ? 0.8 : 0; this.wish.set((s * r + c * this.side * 0.7) * 4.4, 0, (c * r - s * this.side * 0.7) * 4.4); if (this.blockedT > 0) { this.side *= -1; this.blockedT = 0; } } this.blockedT = Math.max(0, (this.blockedT || 0) - dt);
      if (this.cd <= 0 && this.los) { if (this.dist < 3.4 && this.take('melee')) this.start('melee', 0.9); else if (this.dist < 48 && this.take('ranged')) { const cy = (this.nSpit = (this.nSpit || 0) + 1) % 3 !== 0; this.start(cy ? 'spit' : 'spray', cy ? 1.4 : 1.7); g.audio.sfx('spitterCry', { pos: this.pos, vol: 0.55, rate: cy ? 1.25 : 0.9 }); } }
    } else {
      this.wish.set(0, 0, 0); this.face(this.toYaw, 7, dt); const m = this.rig.marks[this.action] ?? 0.45, t = this.at / this.ad; this.telegraph = this.action !== 'spray' && t < m ? clamp(t / (m * 0.6)) : 0; const sock = this.rig.sockets.mouth;
      if (this.action === 'melee') { if (this.mark(m) && this.dist < 3.8) P.struck(16, this.pos, { parryable: true, source: this }); }
      else if (this.action === 'spit') { for (let i = 0; i < 3; i++) if (this.mark(this.rig.marks[['spit', 'spit2', 'spit3'][i]] ?? m + i * 0.12, 1 << i)) { sock.getWorldPosition(_a); this.aim(_a, 24, i === 1 ? 0 : 0.35); g.projectiles.spawn({ pos: _a, dir: _d, speed: 24, dmg: 13, parryable: i === 1 || g.diff.easyParry, size: i === 1 ? 0.36 : 0.24, owner: this, homing: 0.7 }); g.audio.sfx('spit', { pos: this.pos }); g.fx.glow(_a, 1.1, i === 1 ? CY : OR, 0.1); } }
      else for (let i = 0; i < 7; i++) if (this.mark(m + (i / 6) * ((this.rig.marks.sprayEnd ?? m + 0.3) - m), 1 << i)) { sock.getWorldPosition(_a); this.aim(_a, 16, 0); const y = Math.atan2(_d.x, _d.z) + (3 - i) * 0.16, h = Math.hypot(_d.x, _d.z); _b.set(Math.sin(y) * h, _d.y, Math.cos(y) * h); g.projectiles.spawn({ pos: _a, dir: _b, speed: 16, dmg: 11, size: 0.27, owner: this }); if (i % 2 === 0) g.audio.sfx('spit', { pos: this.pos, rate: 0.75, vol: 0.7 }); g.fx.glow(_a, 1.2, OR, 0.1); }
    }
  }
  aim(from, speed, lead) { const P = this.g.player, t = from.distanceTo(P.center) / speed; _d.copy(P.center).addScaledVector(P.vel, t * lead).sub(from).normalize(); }
  onActionEnd() { this.end(this.action === 'melee' ? 1 : 1.7); if (Math.random() < 0.5) this.side *= -1; }
}

export class Anky extends Enemy {
  static def = { type: 'anky', hp: 620, mass: 9, accel: 4, heavy: true, big: true, aim: 1, sfx: { cry: 'ankyRoar', death: 'ankyDeath' }, roarTime: 1.4, deathTime: 2 };
  /** The iron takes the shots (rig.armor, see enemy.js). What is under it is soft. */
  stagger(d) { if (d < 0.9) return; super.stagger(d); }
  brain(dt) {
    const g = this.g, P = g.player; this.cd -= dt; const m = this.rig.marks[this.action] ?? 0.5, t = this.at / this.ad;
    if (this.state === 'move') { this.telegraph = 0; if (this.dist > 4.6) this.chase(4.4); else this.steer(-Math.sin(this.toYaw), -Math.cos(this.toYaw), this.dist < 3.2 ? 2.2 : 0); this.face(this.dist < 9 && this.los ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 2.6, dt); if (this.cd <= 0 && this.los) { if (this.dist < 5) { const k = Math.random() < 0.62 ? 'tail' : 'slam'; this.start(k, k === 'tail' ? 1.75 : 1.6); } else if (this.dist > 9 && this.dist < 26 && this.take('heavy')) { this.start('charge', 2.5); g.audio.sfx('ankyRoar', { pos: this.pos, rate: 1.1 }); this.hitDone = false; } } if (this.st > 0.4 && (this.stepT = (this.stepT || 0) - dt * Math.max(0.2, this.vel.length() / 3)) < 0) { this.stepT = 0.55; if (!this.stepped && this.dist < 18) { P.shake(0.07); g.audio.sfx('step', { pos: this.pos, rate: 0.6 }); } } }
    else if (this.action === 'tail') { this.telegraph = t < m ? clamp(t / (m * 0.7)) : 0; this.wish.set(0, 0, 0); this.face(this.toYaw, t < m * 0.7 ? 5 : 0, dt); if (this.mark(m)) { g.audio.sfx('ankyTail', { pos: this.pos }); if (this.dist < 5.4) P.struck(32, this.pos, { parryable: true, source: this, knock: 15 }); P.shake(0.25); } }
    else if (this.action === 'slam') { this.wish.set(0, 0, 0); this.face(this.toYaw, t < m ? 3 : 0, dt); if (this.mark(m)) { g.audio.sfx('ankySlam', { pos: this.pos }); P.shake(clamp(1 - this.dist / 30) * 0.7); g.enemyWave(this.pos, 17, 15, 24); g.fx.smoke(this.pos, 10, { spread: 3, size: 1.6 }); } }
    else if (this.action === 'charge') { const w = this.rig.marks.charge ?? 0.28; if (t < w) { this.wish.set(0, 0, 0); this.face(this.toYaw, 5, dt); if (Math.random() < 0.5) g.fx.smoke(this.pos, 1, { spread: 1.5, a: 0.3 }); } else { const s = Math.abs(wrapAngle(this.toYaw - this.yaw)) < 1.2 ? 0.9 : 0; this.face(this.toYaw, s, dt); this.hitWall = false; this.vel.set(Math.sin(this.yaw) * 15.5, 0, Math.cos(this.yaw) * 15.5); this.wish.copy(this.vel); g.fx.smoke(this.pos, 1, { spread: 1.2, a: 0.4 }); if (!this.hitDone && this.dist < this.radius + 1.5) { this.hitDone = true; const r = P.struck(30, this.pos, { knock: 18 }); if (r === 'block') P.shake(0.6); } if (this.wasWall && t > w + 0.08) { P.shake(clamp(1 - this.dist / 25) * 0.6); g.audio.sfx('ankySlam', { pos: this.pos }); this.stagger(1.6); } } this.wasWall = this.hitWall; }
  }
  onActionEnd() { this.end(this.action === 'charge' ? 2 : 1.3); this.wish.set(0, 0, 0); }
}

/** Three and a half metres of bull-horned carnotaur with an iron maul for an arm. Rushes, sweeps (parry it), slams. Take the maul arm off and only the horns are left. */
export class Warhorn extends Enemy {
  static def = { type: 'warhorn', space: 2.4, hp: 720, mass: 6, accel: 6, heavy: true, big: true, aim: 0, sfx: { cry: 'warhornCry', death: 'warhornDeath' }, roarTime: 1.2, deathTime: 1.9 };
  stagger(d) { if (d < 0.9) return; super.stagger(d); }
  brain(dt) {
    const g = this.g, P = g.player, m = this.rig.marks[this.action] ?? 0.5, t = this.at / this.ad, maul = !this.lost(/^armR|^maul/i); this.cd -= dt;
    if (this.state === 'move') {
      this.telegraph = 0; if (this.dist > 3.6) this.chase(this.dist > 14 ? 7.4 : 5.4); else this.wish.set(0, 0, 0); this.face(this.dist < 12 && this.los ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 4, dt); this.stepT = (this.stepT || 0) - dt * clamp(this.vel.length() / 5, 0, 1.6); if (this.stepT < 0) { this.stepT = 0.5; if (!this.stepped) { P.shake(clamp(1 - this.dist / 22) * 0.12); g.audio.sfx('stepHeavy', { pos: this.pos }); } }
      if (this.cd > 0 || !this.los) return; let k = null; if (this.dist < 4.8) k = maul ? (Math.random() < 0.65 ? 'sweep' : 'slam') : 'slam'; else if (this.dist > 8 && this.dist < 26 && !this.crawl && this.take('heavy')) k = 'charge'; if (!k) return; this.hitDone = false; this.start(k, { sweep: 1.35, slam: 1.5, charge: 2.3 }[k]); g.audio.sfx(k === 'charge' ? 'warhornCharge' : 'warhornCry', { pos: this.pos, vol: 0.7 }); return;
    }
    this.wish.set(0, 0, 0); if (this.action === 'sweep') { this.telegraph = t < m ? clamp(t / (m * 0.6)) : 0; this.face(this.toYaw, t < m * 0.8 ? 6 : 0.3, dt); if (t > m * 0.5 && t < m && this.dist > 2.8) this.wish.set(Math.sin(this.yaw) * 7, 0, Math.cos(this.yaw) * 7); if (this.mark(m)) { g.audio.sfx('warhornSweep', { pos: this.pos }); P.shake(0.25); if (this.dist < 5.2 && Math.cos(wrapAngle(this.toYaw - this.yaw)) > 0.25) P.struck(28, this.pos, { parryable: true, source: this, knock: 14 }); } }
    else if (this.action === 'slam') { this.face(this.toYaw, t < m ? 4 : 0, dt); if (this.mark(m)) { g.audio.sfx('warhornSlam', { pos: this.pos }); P.shake(clamp(1 - this.dist / 24) * 0.6); g.enemyWave(_a.copy(this.pos).addScaledVector(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 1.8), 12, 14, 20); g.fx.smoke(this.pos, 8, { spread: 2, size: 1.4 }); } }
    else if (this.action === 'charge') { const w = this.rig.marks.charge ?? 0.28; if (t < w) this.face(this.toYaw, 6, dt); else { this.face(this.toYaw, 0.8, dt); this.hitWall = false; this.vel.set(Math.sin(this.yaw) * 17, 0, Math.cos(this.yaw) * 17); this.wish.copy(this.vel); for (const e of [...g.enemies.list]) if (e.def.small && !e.dead && !e.launched && e.distTo(this.pos) < this.radius + 0.8) e.launch(_d.set(rand(-1, 1), 0, rand(-1, 1)).normalize(), 9, 6); if (!this.hitDone && this.dist < this.radius + 1.4) { this.hitDone = true; const r = P.struck(26, this.pos, { knock: 17 }); if (r === 'block') { P.shake(0.6); this.stagger(1.2); } } if (this.wasWall && t > w + 0.08) { P.shake(clamp(1 - this.dist / 25) * 0.6); g.audio.sfx('warhornSlam', { pos: this.pos }); this.stagger(2); } } this.wasWall = this.hitWall; }
  }
  onActionEnd() { this.end(1); }
}

/** Swarm fodder: fast, fragile, attacks in packs without waiting for a turn, but only a few can be mid-leap at once. */
export class Thrall extends Enemy {
  static def = { type: 'thrall', space: 1.35, hp: 26, mass: 0.6, accel: 12, aim: 0, sfx: { cry: 'thrallCry', death: 'thrallDeath' }, roarTime: 0.3, deathTime: 1.1, small: true };
  brain(dt) {
    const g = this.g, P = g.player, sp = 9.4 * this.speedMul; this.cd -= dt;
    if (this.state === 'move') { this.telegraph = 0; const s = Math.sin(this.toYaw), c = Math.cos(this.toYaw), w = Math.sin(g.E.time * 1.7 + this.phase * 3) * 0.55; if (this.dist > 6 || !this.los) { this.chase(sp); this.wish.x += c * w * sp * 0.5; this.wish.z -= s * w * sp * 0.5; } else { const hold = this.cd > 0 ? 4.2 : 1; const r = clamp((this.dist - hold) * 0.8, -1, 1); this.wish.set((s * r + c * this.side * 0.7) * sp * 0.8, 0, (c * r - s * this.side * 0.7) * sp * 0.8); } this.face(this.dist < 9 ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 11, dt); if (this.cd <= 0 && this.los && this.dist < (this.limp ? 2 : 5.4) && Math.abs(P.pos.y - this.pos.y) < 2.5 && this.take('swarm')) { this.start('leap', 0.62); g.audio.sfx('thrallLeap', { pos: this.pos }); this.hitDone = false; } }
    else if (this.action === 'leap') { const m = this.rig.marks.leap ?? 0.4, t = this.at / this.ad; if (t < m) { this.wish.set(0, 0, 0); this.face(this.toYaw, 14, dt); } else { if (this.mark(m)) { this.grounded = false; this.vy = 4.6; this.vel.set(Math.sin(this.yaw) * 12, 0, Math.cos(this.yaw) * 12); } if (!this.hitDone && this.dist < 1.7 && Math.abs(P.center.y - this.pos.y - 0.6) < 1.8) { this.hitDone = true; const r = P.struck(6, this.pos, { knock: 1.5 }); if (r === 'block') this.launch(P.fwd, 8, 5); } } }
  }
  onActionEnd() { this.end(1.3); this.side *= -1; }
}

/** Eight-metre walking war shrine. Soaks damage, tramples its own swarm, opens up when its horns are parried. */
export class Behemoth extends Enemy {
  static def = { type: 'behemoth', keep: 2, hp: 3600, mass: 40, accel: 3, heavy: true, big: true, aim: 0, sfx: { cry: 'behemothRoar', death: 'behemothDeath' }, roarTime: 2, deathTime: 3.4 };
  onDamage(d, { part }) { const open = this.stun > 0; return part === 'weak' ? d * (open ? 1.8 : 1.2) : d * (open ? 1.25 : 0.8); }
  /** Kneels when parried, when its rush hits a wall, or near death. Kneeling, it can be finished: each finisher takes a third of its life and a horn. */
  stagger(d) { if (d < 1.5 || this.stun > 0) return; super.stagger(d); this.dazed = Math.max(this.dazed, d); this.g.emit('dazed', this); }
  gored() { const g = this.g; this.dazed = this.stun = 0; this.state = 'move'; this.action = null; this.cd = 1.2; this.hp = Math.max(this.maxHp * 0.02, this.hp - this.maxHp * 0.34); g.enemyWave(this.pos, 14, 14, 10); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < 9) e.launch(_d.subVectors(e.pos, this.pos).setY(0).normalize(), 12, 7); }
  parried(perfect) { this.g.hitstop(0.14); this.stagger(perfect ? 4 : 3); this.damage(perfect ? 260 : 160, { dir: this.g.player.fwd, point: this.aimPoint(new V()), type: 'parried' }); }
  brain(dt) {
    const g = this.g, P = g.player, m = this.rig.marks[this.action] ?? 0.5, t = this.at / this.ad, near = clamp(1 - this.dist / 40); this.cd -= dt;
    if (this.state === 'move') { this.telegraph = 0; if (this.dist > 7.5) this.chase(4.6); else this.wish.set(0, 0, 0); this.face(this.dist < 14 ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 1.5, dt); this.stepT = (this.stepT || 0) - dt * clamp(this.vel.length() / 4, 0, 1.3); if (this.stepT < 0) { this.stepT = 0.8; if (!this.stepped) { P.shake(near * 0.24); g.audio.sfx('behemothStep', { pos: this.pos }); } for (const e of g.enemies.list) if (e.def.small && !e.dead && e.distTo(this.pos) < this.radius + 0.6) e.damage(999, { dir: UPV, point: e.pos.clone(), type: 'execute' }); }
      if (this.cd > 0) return; let k; if (this.dist < 9) k = Math.random() < 0.65 ? 'sweep' : 'quake'; else if (this.dist < 32 && Math.random() < 0.45) k = 'charge'; else k = 'shrineVolley'; this.hitDone = false; this.start(k, { sweep: 1.7, quake: 1.8, charge: 3.4, shrineVolley: 3 }[k]); if (k === 'charge') g.audio.sfx('behemothCharge', { pos: this.pos }); return; }
    this.wish.set(0, 0, 0);
    if (this.action === 'sweep') { this.telegraph = t < m ? clamp(t / (m * 0.6)) : 0; this.face(this.toYaw, t < m ? 3 : 0.2, dt); if (this.mark(m)) { g.audio.sfx('behemothSweep', { pos: this.pos }); P.shake(0.4); g.combat.props(_a.copy(this.pos).addScaledVector(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 4), 5, 9999); if (this.dist < 9.2 && Math.cos(wrapAngle(this.toYaw - this.yaw)) > 0.2) P.struck(34, this.pos, { parryable: true, source: this, knock: 18 }); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < 7) e.launch(_d.subVectors(e.pos, this.pos).setY(0).normalize(), 15, 8); } }
    else if (this.action === 'quake') { if (this.mark(m)) { g.audio.sfx('behemothQuake', { pos: this.pos }); P.shake(0.8); g.enemyWave(this.pos, 26, 16, 24); g.fx.smoke(this.pos, 14, { spread: 4, size: 2.2 }); } }
    else if (this.action === 'charge') { const w = this.rig.marks.charge ?? 0.3; if (t < w) this.face(this.toYaw, 3, dt); else { this.face(this.toYaw, 0.4, dt); this.hitWall = false; this.vel.set(Math.sin(this.yaw) * 18, 0, Math.cos(this.yaw) * 18); this.wish.copy(this.vel); g.fx.smoke(this.pos, 2, { spread: 3, size: 1.6 }); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < this.radius + 1) e.launch(_d.set(rand(-1, 1), 0, rand(-1, 1)).normalize(), 14, 9); if (!this.hitDone && this.dist < this.radius + 1.8) { this.hitDone = true; P.struck(34, this.pos, { knock: 22 }); } if (this.wasWall && t > w + 0.08) { P.shake(0.8 * near + 0.2); g.combat.props(_a.copy(this.pos).addScaledVector(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 2), this.radius + 2.5, 9999); g.audio.sfx('ankySlam', { pos: this.pos }); g.enemyWave(this.pos, 12, 14, 14); this.stagger(2.6); } } this.wasWall = this.hitWall; }
    else if (this.action === 'shrineVolley') { this.face(this.toYaw, 1.2, dt); for (let i = 0; i < 7; i++) if (this.mark(m + i * 0.065, 1 << i)) { (this.rig.sockets.tower || this.rig.sockets.shrine || this.rig.sockets.mouth).getWorldPosition(_a); const cy = i % 3 === 1; _d.copy(P.center).addScaledVector(P.vel, cy ? 0 : rand(0, 0.7)).sub(_a).normalize(); g.projectiles.spawn({ pos: _a, dir: _d, speed: 25, dmg: cy ? 18 : 13, parryable: cy, size: cy ? 0.55 : 0.4, owner: this, homing: cy ? 0.9 : 0.2, splash: cy ? 0 : 2.6 }); g.audio.sfx('behemothCannon', { pos: _a }); } }
  }
  onActionEnd() { this.end(1.5); }
}
const UPV = new V(0, 1, 0);
export { pick };
