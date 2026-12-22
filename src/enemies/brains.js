// Gorehound, Hexfrill, Bastion and Shrikewing behaviour.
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
      if (this.cd <= 0 && this.los && Math.abs(P.pos.y - this.pos.y) < 3.5) { if (this.dist < 3.1 && this.take('melee')) { this.start('bite', 0.8); g.audio.sfx('raptorCry', { pos: this.pos, vol: 0.5, rate: 1.3 }); } else if (this.dist > 4.5 && this.dist < 13 && this.take('melee')) { this.start('pounceWind', 0.5); g.audio.sfx('raptorPounce', { pos: this.pos }); } }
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
  static def = { type: 'anky', hp: 950, mass: 9, accel: 4, heavy: true, big: true, aim: 1, sfx: { cry: 'ankyRoar', death: 'ankyDeath' }, roarTime: 1.4, deathTime: 2 };
  constructor(...a) { super(...a); this.shell = true; this.shellHp = 420; }
  onDamage(d, { part, type, point }) {
    if (!this.shell) return part === 'shell' ? d * 1.15 : undefined; if (type === 'meteor') { this.shatter(); return d; } this.shellHp -= d * (type === 'spike' ? 1.25 : 1); this.heat = clamp(1 - this.shellHp / 420); if (this.shellHp <= 0) { this.shellHp = 0; this.heat = 1; if (!this.hinted) { this.hinted = true; this.g.emit('shellHot', this); } if (['shield', 'charge', 'melee', 'parried'].includes(type)) { this.shatter(); return d; } } return part === 'head' || part === 'weak' ? d * 0.6 : d * 0.22;
  }
  shatter() { if (!this.shell) return; const g = this.g; this.shell = false; this.heat = 0.25; g.shed(this.rig.breakShell?.(), this.pos); this.aimPoint(_a); g.fx.explosion(_a, 1.5, { color: [4.2, 2, 0.6] }); g.fx.spark(_a, new V(0, 1, 0), 70, { speed: 18, spread: 1.2, life: 0.9, size: 0.03 }); g.audio.sfx('shellBreak', { pos: this.pos }); g.hitstop(0.12); g.slowmo(0.35, 0.3); g.player.shake(0.6); g.pickups.burst(_a, 'armor', 7); this.stagger(2.4); if (this.action) this.action = 'shellBreak'; g.emit('shellBreak'); }
  stagger(d) { if (d < 0.9) return; super.stagger(d); }
  brain(dt) {
    const g = this.g, P = g.player; this.cd -= dt; const m = this.rig.marks[this.action] ?? 0.5, t = this.at / this.ad;
    if (this.state === 'move') { this.telegraph = 0; if (this.dist > 4.6) this.chase(4.4); else this.steer(-Math.sin(this.toYaw), -Math.cos(this.toYaw), this.dist < 3.2 ? 2.2 : 0); this.face(this.dist < 9 && this.los ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 2.6, dt); if (this.cd <= 0 && this.los) { if (this.dist < 5) { const k = Math.random() < 0.62 ? 'tail' : 'slam'; this.start(k, k === 'tail' ? 1.75 : 1.6); } else if (this.dist > 9 && this.dist < 26 && this.take('heavy')) { this.start('charge', 2.5); g.audio.sfx('ankyRoar', { pos: this.pos, rate: 1.1 }); this.hitDone = false; } } if (this.st > 0.4 && (this.stepT = (this.stepT || 0) - dt * Math.max(0.2, this.vel.length() / 3)) < 0) { this.stepT = 0.55; if (this.dist < 18) { P.shake(0.07); g.audio.sfx('step', { pos: this.pos, rate: 0.6 }); } } }
    else if (this.action === 'tail') { this.telegraph = t < m ? clamp(t / (m * 0.7)) : 0; this.wish.set(0, 0, 0); this.face(this.toYaw, t < m * 0.7 ? 5 : 0, dt); if (this.mark(m)) { g.audio.sfx('ankyTail', { pos: this.pos }); if (this.dist < 5.4) P.struck(32, this.pos, { parryable: true, source: this, knock: 15 }); P.shake(0.25); } }
    else if (this.action === 'slam') { this.wish.set(0, 0, 0); this.face(this.toYaw, t < m ? 3 : 0, dt); if (this.mark(m)) { g.audio.sfx('ankySlam', { pos: this.pos }); P.shake(clamp(1 - this.dist / 30) * 0.7); g.enemyWave(this.pos, 17, 15, 24); g.fx.smoke(this.pos, 10, { spread: 3, size: 1.6 }); } }
    else if (this.action === 'charge') { const w = this.rig.marks.charge ?? 0.28; if (t < w) { this.wish.set(0, 0, 0); this.face(this.toYaw, 5, dt); if (Math.random() < 0.5) g.fx.smoke(this.pos, 1, { spread: 1.5, a: 0.3 }); } else { const s = Math.abs(wrapAngle(this.toYaw - this.yaw)) < 1.2 ? 0.9 : 0; this.face(this.toYaw, s, dt); this.hitWall = false; this.vel.set(Math.sin(this.yaw) * 15.5, 0, Math.cos(this.yaw) * 15.5); this.wish.copy(this.vel); g.fx.smoke(this.pos, 1, { spread: 1.2, a: 0.4 }); if (!this.hitDone && this.dist < this.radius + 1.5) { this.hitDone = true; const r = P.struck(30, this.pos, { knock: 18 }); if (r === 'block') P.shake(0.6); } if (this.wasWall && t > w + 0.08) { P.shake(clamp(1 - this.dist / 25) * 0.6); g.audio.sfx('ankySlam', { pos: this.pos }); this.stagger(1.6); } } this.wasWall = this.hitWall; }
  }
  onActionEnd() { this.end(this.action === 'charge' ? 2 : 1.3); this.wish.set(0, 0, 0); }
}

export class Ptero extends Enemy {
  static def = { type: 'ptero', hp: 75, mass: 0.8, fly: true, aim: 0, sfx: { cry: 'pteroScreech', death: 'pteroDeath' }, roarTime: 0.7, deathTime: 1.6 };
  constructor(...a) { super(...a); this.ang = rand(0, 6.28); this.bank = 0; this.pitch = 0; this.alt = rand(8.5, 12); this.orbit = rand(12, 18); this.tv = new V(); }
  brain(dt) {
    const g = this.g, P = g.player; this.cd -= dt;
    if (this.state === 'move') { this.telegraph = 0; this.ang += dt * 0.62 * this.side; _a.set(P.pos.x + Math.cos(this.ang) * this.orbit, P.pos.y + this.alt + Math.sin(g.E.time + this.phase) * 1.2, P.pos.z + Math.sin(this.ang) * this.orbit); this.tv.subVectors(_a, this.pos).clampLength(0, 12); if (this.cd <= 0 && this.take('ranged')) { if (Math.random() < 0.55) { this.start('bomb', 1.5); this.run = _a.subVectors(P.pos, this.pos).setY(0).normalize().clone(); } else this.start('shriek', 1.4); g.audio.sfx('pteroScreech', { pos: this.pos, vol: 0.7 }); } }
    else if (this.action === 'bomb') { this.tv.set(this.run.x * 14, (P.pos.y + 9 - this.pos.y) * 1.5, this.run.z * 14); if (this.mark(this.rig.marks.bomb ?? 0.5)) { (this.rig.sockets.egg || this.rig.root).getWorldPosition(_b); for (let i = -1; i <= 1; i++) g.projectiles.spawn({ pos: _b, dir: _d.set(this.run.x * 0.6 + this.run.z * i * 0.45, -1, this.run.z * 0.6 - this.run.x * i * 0.45), speed: 7, gravity: 15, dmg: 17, size: 0.34, owner: this, splash: 3.4 }); g.audio.sfx('pteroBomb', { pos: this.pos }); } }
    else if (this.action === 'shriek') { const m = this.rig.marks.shriek ?? 0.55, t = this.at / this.ad; this.telegraph = t < m ? t / m : 0; this.tv.multiplyScalar(Math.exp(-4 * dt)); if (this.mark(m)) { (this.rig.sockets.mouth || this.rig.root).getWorldPosition(_a); _d.subVectors(P.center, _a).normalize(); g.projectiles.spawn({ pos: _a, dir: _d, speed: 27, dmg: 14, parryable: true, size: 0.34, owner: this, homing: 0.8 }); g.audio.sfx('spit', { pos: this.pos, rate: 1.3 }); } }
  }
  flyMove(dt) { if (this.stun > 0) this.tv.set(0, -2, 0); this.vel.lerp(this.tv, 1 - Math.exp(-2.6 * dt)); this.kb.multiplyScalar(Math.exp(-4 * dt)); _a.copy(this.vel).add(this.kb); const l = _a.length(); if (l > 0.1) { const h = this.g.phys.raycast(this.pos, _b.copy(_a).divideScalar(l), l * dt + 1.6); if (h) { _a.addScaledVector(h.normal, -_a.dot(h.normal) + 3); this.side *= -1; this.vel.copy(_a); } } this.pos.addScaledVector(_a, dt); const gr = this.g.phys.ground(this.pos.x, this.pos.y + 1, this.pos.z, 20); if (gr && this.pos.y < gr.y + 2.4) this.pos.y = damp(this.pos.y, gr.y + 2.4, 5, dt); const y = this.action === 'shriek' ? this.toYaw : Math.hypot(this.vel.x, this.vel.z) > 1 ? Math.atan2(this.vel.x, this.vel.z) : this.toYaw; this.face(y, 4, dt); this.bank = damp(this.bank, clamp(-this.turn * 0.35, -0.8, 0.8), 5, dt); this.pitch = damp(this.pitch, clamp(-this.vel.y * 0.05, -0.6, 0.6), 5, dt); }
  onActionEnd() { this.end(2.4); this.ang = Math.atan2(this.pos.z - this.g.player.pos.z, this.pos.x - this.g.player.pos.x); }
}

/** Swarm fodder: fast, fragile, attacks in packs without waiting for a turn, but only a few can be mid-leap at once. */
export class Thrall extends Enemy {
  static def = { type: 'thrall', space: 1.35, hp: 26, mass: 0.5, accel: 12, aim: 0, sfx: { cry: 'thrallCry', death: 'thrallDeath' }, roarTime: 0.3, deathTime: 1.1, small: true };
  brain(dt) {
    const g = this.g, P = g.player, sp = 9.4 * this.speedMul; this.cd -= dt;
    if (this.state === 'move') { this.telegraph = 0; const s = Math.sin(this.toYaw), c = Math.cos(this.toYaw), w = Math.sin(g.E.time * 1.7 + this.phase * 3) * 0.55; if (this.dist > 6 || !this.los) { this.chase(sp); this.wish.x += c * w * sp * 0.5; this.wish.z -= s * w * sp * 0.5; } else { const hold = this.cd > 0 ? 4.2 : 1; const r = clamp((this.dist - hold) * 0.8, -1, 1); this.wish.set((s * r + c * this.side * 0.7) * sp * 0.8, 0, (c * r - s * this.side * 0.7) * sp * 0.8); } this.face(this.dist < 9 ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 11, dt); if (this.cd <= 0 && this.los && this.dist < 5.4 && Math.abs(P.pos.y - this.pos.y) < 2.5 && this.take('swarm')) { this.start('leap', 0.62); g.audio.sfx('thrallLeap', { pos: this.pos }); this.hitDone = false; } }
    else if (this.action === 'leap') { const m = this.rig.marks.leap ?? 0.4, t = this.at / this.ad; if (t < m) { this.wish.set(0, 0, 0); this.face(this.toYaw, 14, dt); } else { if (this.mark(m)) { this.grounded = false; this.vy = 4.6; this.vel.set(Math.sin(this.yaw) * 12, 0, Math.cos(this.yaw) * 12); } if (!this.hitDone && this.dist < 1.7 && Math.abs(P.center.y - this.pos.y - 0.6) < 1.8) { this.hitDone = true; const r = P.struck(6, this.pos, { knock: 1.5 }); if (r === 'block') this.launch(P.fwd, 8, 5); } } }
  }
  onActionEnd() { this.end(1.3); this.side *= -1; }
}

/** Eight-metre walking war shrine. Soaks damage, tramples its own swarm, opens up when its horns are parried. */
export class Behemoth extends Enemy {
  static def = { type: 'behemoth', keep: 2, hp: 4400, mass: 40, accel: 3, heavy: true, big: true, aim: 0, sfx: { cry: 'behemothRoar', death: 'behemothDeath' }, roarTime: 2, deathTime: 3.4 };
  onDamage(d, { part, type }) { const open = this.stun > 0; if (type === 'meteor') return d * 1.1; if (part === 'weak') return d * (open ? 1.8 : 1.2); if (part === 'shell') { this.plate = (this.plate || 0) + d; if (this.plate > 320) { this.plate = 0; const c = this.rig.sever?.('plate'); if (c) { this.g.shed([c], this.pos); this.g.audio.sfx('shellBreak', { pos: this.pos }); this.g.hitstop(0.05); } } return d * 0.45; } return d * (open ? 1.25 : 0.7); }
  stagger(d) { if (d < 1.5 || this.stun > 0) return; super.stagger(d); this.open = true; this.g.director.prompt('gore', 3, true); }
  /** While it is on its knees, one melee tears into the shrine. Once per opening. */
  gore() { return this.stun > 0.1 && this.open; }
  gored(dir, p) { const g = this.g; this.open = false; g.hitstop(0.2); g.slowmo(0.25, 0.6); g.player.shake(0.9); g.fx.blood(p, dir.clone().negate().setY(0.6), 5); g.fx.explosion(p, 1.4, { color: [4, 0.4, 0.06] }); const c = this.rig.sever?.('plate'); if (c) g.shed([c], this.pos); this.damage(380, { dir, point: p, type: 'meteor' }); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < 9) e.launch(_d.subVectors(e.pos, this.pos).setY(0).normalize(), 12, 7); }
  parried(perfect) { this.g.hitstop(0.14); this.stagger(perfect ? 4 : 3); this.damage(perfect ? 260 : 160, { dir: this.g.player.fwd, point: this.aimPoint(new V()), type: 'parried' }); }
  brain(dt) {
    const g = this.g, P = g.player, m = this.rig.marks[this.action] ?? 0.5, t = this.at / this.ad, near = clamp(1 - this.dist / 40); this.cd -= dt;
    if (this.state === 'move') { this.telegraph = 0; if (this.dist > 7.5) this.chase(4.6); else this.wish.set(0, 0, 0); this.face(this.dist < 14 ? this.toYaw : Math.atan2(this.wish.x, this.wish.z), 1.5, dt); this.stepT = (this.stepT || 0) - dt * clamp(this.vel.length() / 4, 0, 1.3); if (this.stepT < 0) { this.stepT = 0.8; P.shake(near * 0.24); g.audio.sfx('behemothStep', { pos: this.pos }); for (const e of g.enemies.list) if (e.def.small && !e.dead && e.distTo(this.pos) < this.radius + 0.6) e.damage(999, { dir: UPV, point: e.pos.clone(), type: 'execute' }); }
      if (this.cd > 0) return; let k; if (this.dist < 9) k = Math.random() < 0.65 ? 'sweep' : 'quake'; else if (this.dist < 32 && Math.random() < 0.45) k = 'charge'; else k = 'shrineVolley'; this.hitDone = false; this.start(k, { sweep: 1.7, quake: 1.8, charge: 3.4, shrineVolley: 3 }[k]); if (k === 'charge') g.audio.sfx('behemothCharge', { pos: this.pos }); return; }
    this.wish.set(0, 0, 0);
    if (this.action === 'sweep') { this.telegraph = t < m ? clamp(t / (m * 0.6)) : 0; this.face(this.toYaw, t < m ? 3 : 0.2, dt); if (this.mark(m)) { g.audio.sfx('behemothSweep', { pos: this.pos }); P.shake(0.4); g.combat.props(_a.copy(this.pos).addScaledVector(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 4), 5, 9999); if (this.dist < 9.2 && Math.cos(wrapAngle(this.toYaw - this.yaw)) > 0.2) P.struck(34, this.pos, { parryable: true, source: this, knock: 18 }); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < 7) e.launch(_d.subVectors(e.pos, this.pos).setY(0).normalize(), 15, 8); } }
    else if (this.action === 'quake') { if (this.mark(m)) { g.audio.sfx('behemothQuake', { pos: this.pos }); P.shake(0.8); g.enemyWave(this.pos, 26, 16, 24); g.fx.smoke(this.pos, 14, { spread: 4, size: 2.2 }); } }
    else if (this.action === 'charge') { const w = this.rig.marks.charge ?? 0.3; if (t < w) this.face(this.toYaw, 3, dt); else { this.face(this.toYaw, 0.4, dt); this.hitWall = false; this.vel.set(Math.sin(this.yaw) * 18, 0, Math.cos(this.yaw) * 18); this.wish.copy(this.vel); g.fx.smoke(this.pos, 2, { spread: 3, size: 1.6 }); for (const e of [...g.enemies.list]) if (!e.heavy && !e.dead && e.distTo(this.pos) < this.radius + 1) e.launch(_d.set(rand(-1, 1), 0, rand(-1, 1)).normalize(), 14, 9); if (!this.hitDone && this.dist < this.radius + 1.8) { this.hitDone = true; P.struck(34, this.pos, { knock: 22 }); } if (this.wasWall && t > w + 0.08) { P.shake(0.8 * near + 0.2); g.combat.props(_a.copy(this.pos).addScaledVector(_d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)), 2), this.radius + 2.5, 9999); g.audio.sfx('ankySlam', { pos: this.pos }); g.enemyWave(this.pos, 12, 14, 14); this.stagger(2.6); } } this.wasWall = this.hitWall; }
    else if (this.action === 'shrineVolley') { this.face(this.toYaw, 1.2, dt); for (let i = 0; i < 7; i++) if (this.mark(m + i * 0.065, 1 << i)) { (this.rig.sockets.shrine || this.rig.sockets.mouth).getWorldPosition(_a); const cy = i % 3 === 1; _d.copy(P.center).addScaledVector(P.vel, cy ? 0 : rand(0, 0.7)).sub(_a).normalize(); g.projectiles.spawn({ pos: _a, dir: _d, speed: 25, dmg: cy ? 18 : 13, parryable: cy, size: cy ? 0.55 : 0.4, owner: this, homing: cy ? 0.9 : 0.2, splash: cy ? 0 : 2.6 }); g.audio.sfx('behemothCannon', { pos: _a }); } }
  }
  onActionEnd() { this.end(1.5); }
}
const UPV = new V(0, 1, 0);
export { pick };
