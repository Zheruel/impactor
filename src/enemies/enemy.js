// Enemy base class and manager. Per-species brains live in brains.js and boss.js.
import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle, rand } from '../core/util.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _d = new V(), _n = { x: 0, z: 0 }, UP = new V(0, 1, 0);

/** Attacks the player can parry announce themselves with the same short sound. */
const CUE = new Set(['raptor:bite', 'spitter:spit', 'anky:tail', 'behemoth:sweep', 'rex:bite']);

export class Enemy {
  constructor(g, rig, def, pos, yaw = 0) {
    this.g = g; this.rig = rig; this.def = def; this.type = def.type; this.pos = pos.clone(); this.vel = new V(); this.kb = new V(); this.yaw = yaw; this.turn = 0; this.maxHp = def.hp * (def.boss ? 1 : g.diff.hp); this.hp = this.maxHp; this.radius = rig.radius; this.height = rig.height; this.heavy = !!def.heavy; this.boss = !!def.boss; this.fly = !!def.fly; this.big = !!def.big;
    this.dead = false; this.active = false; this.gone = false; this.state = 'spawn'; this.st = 0; this.action = null; this.at = 0; this.ad = 1; this.fired = 0; this.cd = rand(0.4, 1.6); this.stun = 0; this.dazed = 0; this.wasDazed = false; this.flash = 0; this.hurt = 0; this.hurtSide = 1; this.telegraph = 0; this.wish = new V(); this.speedMul = rand(0.92, 1.1); this.side = Math.random() < 0.5 ? -1 : 1; this.token = null; this.grounded = true; this.vy = 0; this.pinned = null; this.heat = 0; this.seen = 0; this.los = false; this.losT = rand(0, 0.3); this.p = { time: 0, speed: 0, strafe: 0, turn: 0, grounded: true, action: null, t: 0, aimYaw: 0, aimPitch: 0, hurt: 0, hurtSide: 1, stun: 0, telegraph: 0 }; this.phase = rand(0, 10);
    rig.root.position.copy(pos); rig.root.rotation.y = yaw; g.E.scene.add(rig.root); for (const m of rig.mats) if (m.userData.u) { m.userData.u.uDissolve.value = 0; m.userData.u.uHeat.value = 0; if (m.userData.u.uEdge) m.userData.u.uEdge.value = def.boss ? 0.12 : 0.4; }
  }
  aimPoint(out) { const h = this.rig.hits[this.def.aim ?? 0]; if (h) { out.copy(h.offset); return h.bone.localToWorld(out); } return out.copy(this.pos).setY(this.pos.y + this.height * 0.6); }
  distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  /** Ray vs hit spheres. Returns { dist, part } or null. */
  ray(o, d, max) { _a.copy(this.pos).setY(this.pos.y + (this.fly ? 0 : this.height * 0.5)).sub(o); const t = _a.dot(d), R = this.height * 0.75 + this.radius + 1.6 + (this.boss ? 6 : 0); if (t < -R || _a.lengthSq() - t * t > R * R) return null; let best = null; for (const h of this.rig.hits) { if (h.off) continue; _b.copy(h.offset).applyMatrix4(h.bone.matrixWorld).sub(o); const k = _b.dot(d); if (k < 0) continue; const q = _b.lengthSq() - k * k, r = h.r * (h.part === 'head' ? 1.12 : 1.06); if (q > r * r) continue; const dist = Math.max(0, k - Math.sqrt(r * r - q)); if (dist > max) continue; const pr = h.part === 'weak' || h.part === 'head' ? 0.35 : 0; if (!best || dist - pr < best.dist - best.pr) best = { dist, part: h.part, pr }; } return best; }
  /** Segment sweep with radius (thrown shield, reflected shots). */
  sweep(a, b, r) { _d.subVectors(b, a); const l = _d.length() || 1e-4; _d.divideScalar(l); for (const h of this.rig.hits) { _b.copy(h.offset).applyMatrix4(h.bone.matrixWorld); const k = clamp(_b.clone().sub(a).dot(_d), 0, l), p = new V().copy(a).addScaledVector(_d, k); if (p.distanceTo(_b) < h.r + r) return { point: p.lerp(_b, 0.35), part: h.part }; } return null; }

  start(action, dur, state = 'attack') { if (CUE.has(`${this.type}:${action}`)) this.g.audio.sfx('parryCue', { pos: this.pos }); this.action = action; this.at = 0; this.ad = dur; this.fired = 0; this.state = state; this.st = 0; }
  end(cd = 1) { this.action = null; this.at = 0; this.state = 'move'; this.st = 0; this.cd = cd * rand(0.8, 1.25); this.telegraph = 0; this.release(); }
  release() { if (this.token) { this.g.enemies.tokens[this.token]--; this.token = null; } }
  take(kind) { const T = this.g.enemies; if (T.tokens[kind] >= T.limits[kind]) return false; T.tokens[kind]++; this.token = kind; return true; }
  /** True once when the action passes t. */
  mark(t, bit = 1) { if (this.at / this.ad >= t && !(this.fired & bit)) { this.fired |= bit; return true; } return false; }

  damage(dmg, { dir, point, part = 'body', type = 'shot', close = false } = {}) {
    if (this.dead || !this.active) return; const g = this.g; const r = this.onDamage?.(dmg, { dir, point, part, type }); if (r !== undefined) dmg = r; if (dmg <= 0) return; this.hp -= dmg; this.flash = Math.max(this.flash, type === 'grind' ? 0.2 : clamp(0.3 + dmg / 180, 0.3, 0.85)); this.hurt = Math.min(1, this.hurt + dmg / (this.maxHp * 0.25) + 0.15); this.hurtSide = dir ? Math.sign(dir.x * Math.cos(this.yaw) - dir.z * Math.sin(this.yaw)) || 1 : 1; const crit = part === 'head' || part === 'weak', shell = part === 'shell' && r !== undefined;
    if (point && dir) { if (shell) g.fx.clang(point, _a.copy(dir).negate(), clamp(dmg / 40, 0.7, 1.8)); else g.fx.blood(point, _a.copy(dir).multiplyScalar(0.7).setY(0.35), clamp(dmg / 60, 0.4, 3)); }
    if (point && dir && !shell) { this.rig.hurtAt?.(part, point, dir, clamp(dmg / 90, 0.15, 1.5)); if (!this.heavy && part === 'limb' && dmg > this.maxHp * 0.5 && this.hp > 0 && Math.random() < 0.5) this.loseLimb(part, dir, dmg); }
    if (type !== 'grind') { g.audio.sfx(shell ? 'hitArmor' : crit ? 'headshot' : 'hitFlesh', { pos: this.pos, vol: clamp(dmg / 70, 0.35, 1) }); g.ui.hitmarker(this.hp <= 0 ? 'kill' : shell ? 'armor' : crit ? 'crit' : 'hit'); }
    if (this.hp <= 0) return this.die({ dir, point, part, type, dmg, close });
    if (!this.heavy) { if (!this.wasDazed && this.hp < this.maxHp * 0.24) { this.wasDazed = true; this.dazed = 2.6; this.interrupt('stagger', 2.6); this.stun = 2.6; g.emit('dazed', this); } else if (dmg > this.maxHp * 0.42 && this.stun <= 0) this.stagger(0.45); }
  }
  /** Tear a body part off and throw it. */
  loseLimb(part, dir, dmg) { const c = this.rig.sever?.(part, dir); if (!c) return; const g = this.g, v = _a.copy(dir).multiplyScalar(4 + Math.min(dmg / 25, 9)); v.y += 3 + Math.random() * 4; g.fx.gib(c.position, v.clone(), c.geometry, c.material, 0.35); g.fx.blood(c.position, UP, 2.5); g.audio.sfx('gib', { pos: this.pos, vol: 0.5 }); }
  /** Knock a small enemy off its feet and into the air. It takes damage on landing and gets up dazed. */
  launch(dir, f, up) { if (this.heavy || this.fly || this.dead) return; this.stagger(0.9); this.launched = true; this.grounded = false; this.vy = up; this.vel.set(dir.x * f, 0, dir.z * f); }
  interrupt(action, dur) { this.release(); this.start(action, dur, 'stunned'); this.telegraph = 0; this.vy = Math.min(this.vy, 0); }
  stagger(d) { if (this.dead || d <= 0) return; this.stun = Math.max(this.stun, d); this.interrupt('stagger', d); }
  parried(perfect) { this.stagger(perfect ? 2.6 : 1.8); this.damage(perfect ? 60 : 30, { dir: this.g.player.fwd, point: this.aimPoint(new V()), type: 'parried' }); }
  knock(dir, f) { if (this.dead) return; const k = f / (this.def.mass || 1); this.kb.x += dir.x * k; this.kb.z += dir.z * k; }
  die({ dir, point, part, type, dmg, close }) {
    const g = this.g; this.dead = true; this.release(); this.dieDir = (dir || UP).clone(); this.state = 'dead'; this.st = 0; const P = g.player; P.stats.kills++; if (this.pinned) this.pinned = null; if (type !== 'meteor') P.meteor = Math.min(1, P.meteor + (this.heavy ? 0.12 : 0.03)); const thrown = !this.heavy && !this.fly && type === 'shot' && dmg > this.maxHp * 0.5; const over = (dmg > this.maxHp * 1.35) || (close && dmg > this.maxHp * 0.8) || ['meteor', 'execute', 'charge', 'shield', 'parried'].includes(type); this.aimPoint(_b); g.audio.sfx('kill', { pos: this.pos, vol: 0.7 }); g.audio.sfx(this.def.sfx.death, { pos: this.pos });
    const low = P.hp < 45; g.pickups.burst(_b, 'health', (type === 'execute' ? 6 : 1) + (low ? 2 : 0) + (this.heavy ? 5 : 0)); if (['execute', 'melee', 'shield', 'charge'].includes(type) || this.heavy) g.pickups.burst(_b, 'armor', this.heavy ? 6 : 2); g.pickups.burst(_b, 'shells', this.heavy ? 5 : Math.random() < 0.7 ? 2 : 1); if (g.weapons.owned.ribcage) g.pickups.burst(_b, 'spikes', this.heavy ? 5 : 1);
    if (over && !this.boss) { g.audio.sfx('gib', { pos: this.pos }); const f = _a.copy(this.dieDir).setY(0).normalize().clone(); g.fx.gibBurst(_b.clone(), f, this.rig.gibs, this.heavy ? 1.6 : 1.1, this.heavy ? 14 : 6); if (_b.distanceTo(P.eye) < 4) g.flash(0.035, 0.6, 0.02, 0.01); this.remove(); if (!this.heavy) g.hitstop(0.028); else { g.hitstop(0.1); P.shake(0.4); } } else { if (!this.heavy && !this.boss && dmg > this.maxHp * 0.3) this.loseLimb(part === 'head' ? 'head' : Math.random() < 0.6 ? 'limb' : 'tail', this.dieDir, dmg); this.p.deathKind = thrown ? 'launch' : ['back', 'spin', 'collapse'][(Math.random() * 3) | 0]; if (thrown) this.toss = { x: this.dieDir.x * 13, z: this.dieDir.z * 13, y: 5.5 }; this.action = 'death'; this.at = 0; this.ad = this.def.deathTime || 1.3; g.fx.blood(_b, _a.copy(this.dieDir).setY(0.5), 3); }
    P.addCombo(); g.tally(); g.emit('kill', { enemy: this, type });
  }
  remove() { if (this.gone) return; this.gone = true; this.release(); this.g.E.scene.remove(this.rig.root); this.rig.dispose?.(); }

  /** Shared per-frame update: brain, movement, animation, material feedback. */
  update(dt) {
    const g = this.g, P = g.player, p = this.p; this.st += dt; this.flash = Math.max(0, this.flash - dt * 7); this.hurt = Math.max(0, this.hurt - dt * 3.2);
    if (this.dead) { this.at += dt; if (this.toss) { const t = this.toss, n = g.nav; t.y -= 24 * dt; const nx = this.pos.x + t.x * dt, nz = this.pos.z + t.z * dt; if (n.walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else { t.x *= -0.2; t.z *= -0.2; g.fx.blood(this.pos, UP, 2); } this.pos.y += t.y * dt; const gr = g.phys.ground(this.pos.x, this.pos.y + 1, this.pos.z, 12), y = gr ? gr.y : this.pos.y; if (this.pos.y <= y) { this.pos.y = y; t.y = 0; t.x *= Math.exp(-7 * dt); t.z *= Math.exp(-7 * dt); if (Math.abs(t.x) + Math.abs(t.z) < 0.4) this.toss = null; } } const k = this.at / this.ad; if (this.fly && this.vyDead === undefined) this.vyDead = 0; if (this.fly) { this.vyDead -= 18 * dt; const gr = g.phys.ground(this.pos.x, this.pos.y + 1, this.pos.z, 80), y = gr ? gr.y + 0.4 : -50; this.pos.y = Math.max(y, this.pos.y + this.vyDead * dt); } const dz = clamp((this.at - this.ad - 1.1) / 1.5); for (const m of this.rig.mats) if (m.userData.u) m.userData.u.uDissolve.value = dz; if (dz > 0 && dz < 1 && Math.random() < 0.5) g.fx.flame(_a.copy(this.pos).setY(this.pos.y + 0.4), 1, { size: 0.3, spread: this.radius, up: 1.6 }); if (dz >= 1) return this.remove(); Object.assign(p, { action: 'death', t: clamp(k), speed: 0, strafe: 0, turn: 0, telegraph: 0, stun: 0 }); this._pose(dt); return; }
    this.losT -= dt; if (this.losT <= 0) { this.losT = 0.18 + rand(0, 0.08); this.los = g.phys.clear(this.aimPoint(_a), P.eye); this.seen = this.los ? 0 : this.seen + 0.2; }
    if (this.dazed > 0) this.dazed -= dt; if (this.stun > 0) { this.stun -= dt; this.wish.set(0, 0, 0); if (this.stun <= 0 && this.state === 'stunned') this.end(0.5); }
    if (this.action) { this.at += dt; } this.dist = this.distTo(P.pos); this.toYaw = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); if (this.state === 'spawn') this._spawnIn(dt); else if (this.pinned) this.wish.set(0, 0, 0); else if (this.state !== 'stunned') this.brain(dt);
    if (this.action && this.at >= this.ad && this.state === 'attack') this.onActionEnd ? this.onActionEnd() : this.end(1);
    if (!this.gone) { this._moveBody(dt); this._feed(dt); this._pose(dt); }
  }
  _spawnIn(dt) { this.active = true; if (!this.action) { this.start('roar', this.def.roarTime || 0.9, 'spawn'); this.g.audio.sfx(this.def.sfx.cry, { pos: this.pos }); } this.face(this.toYaw, 8, dt); if (this.at >= this.ad) { this.action = null; this.state = 'move'; } }
  face(yaw, rate, dt) { const y0 = this.yaw; this.yaw = wrapAngle(dampAngle(this.yaw, yaw, rate, dt)); this.turn = wrapAngle(this.yaw - y0) / Math.max(dt, 1e-3); }
  /** Set wish velocity along the flow field; big = needs clearance. Returns path distance. */
  chase(speed) { const n = this.g.nav, d = n.dir(this.pos.x, this.pos.z, this.big, _n); if (_n.x || _n.z) this.wish.set(_n.x * speed, 0, _n.z * speed); else this.wish.set(Math.sin(this.toYaw) * speed, 0, Math.cos(this.toYaw) * speed); return d; }
  steer(x, z, speed) { const l = Math.hypot(x, z) || 1; this.wish.set((x / l) * speed, 0, (z / l) * speed); }
  _moveBody(dt) {
    if (this.fly) { this.flyMove?.(dt); return; } const g = this.g, n = g.nav; const k = 1 - Math.exp(-(this.def.accel || 9) * dt); if (this.grounded) { this.vel.x += (this.wish.x - this.vel.x) * k; this.vel.z += (this.wish.z - this.vel.z) * k; } this.kb.multiplyScalar(Math.exp(-6 * dt)); let mx = (this.vel.x + this.kb.x) * dt, mz = (this.vel.z + this.kb.z) * dt;
    if (this.grounded && !this.def.boss) for (const e of g.enemies.list) if (e !== this && !e.dead && !e.fly) { const dx = this.pos.x - e.pos.x, dz = this.pos.z - e.pos.z, r = this.radius + e.radius + 0.25, d2 = dx * dx + dz * dz; if (d2 < r * r && d2 > 1e-4) { const d = Math.sqrt(d2), f = ((r - d) / d) * Math.min(1, dt * 7) * (e.heavy && !this.heavy ? 1 : 0.5); mx += dx * f; mz += dz * f; } }
    const pl = g.player; { const dx = this.pos.x + mx - pl.pos.x, dz = this.pos.z + mz - pl.pos.z, d = Math.hypot(dx, dz), r = this.radius + 0.5 + (this.def.keep || 0), soft = this.radius + (this.def.space || 0.5); if (this.grounded && d < soft && d > r && !this.p.airborne) { mx += (dx / d) * 6.5 * dt; mz += (dz / d) * 6.5 * dt; } if (d < r && d > 1e-3 && Math.abs(pl.pos.y - this.pos.y) < this.height) { const f = (r - d) / d; mx += dx * f * (this.heavy ? 0.2 : 0.8); mz += dz * f * (this.heavy ? 0.2 : 0.8); if (this.heavy) { pl.vel.x -= dx / d * 26 * dt * 6; pl.vel.z -= dz / d * 26 * dt * 6; } } }
    const { x, z } = this.pos; if (n.canStep(x, z, x + mx, z + mz, this.big)) { this.pos.x += mx; this.pos.z += mz; } else if (n.canStep(x, z, x + mx, z, this.big)) { this.pos.x += mx; this.blockedT = 0.2; } else if (n.canStep(x, z, x, z + mz, this.big)) { this.pos.z += mz; this.blockedT = 0.2; } else { this.blockedT = 0.3; this.hitWall = true; }
    const gr = g.phys.ground(this.pos.x, this.pos.y + 1.1, this.pos.z, this.grounded ? 3 : 60); const gy = gr ? gr.y : this.grounded ? this.pos.y : -60; if (this.grounded) { if (this.pos.y - gy > 0.9) { this.grounded = false; this.vy = 0; } else this.pos.y = damp(this.pos.y, gy, 22, dt); } else { this.vy -= 25 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= gy) { this.pos.y = gy; this.grounded = true; this.vy = 0; if (this.launched) { this.launched = false; this.vel.multiplyScalar(0.3); this.g.fx.smoke(this.pos, 3, { size: 0.7, a: 0.3 }); this.stagger(0.8); this.damage(18, { dir: UP, point: this.pos, type: 'grind' }); } this.onLand?.(); } else if (this.pos.y < -30) { this.hp = 0; this.remove(); this.dead = true; } }
  }
  _feed(dt) {
    const p = this.p, s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.g.player; p.speed = this.vel.x * s + this.vel.z * c; p.strafe = this.vel.x * c - this.vel.z * s; p.turn = this.turn; this.turn *= 0.8; p.grounded = this.grounded; p.action = this.action; p.t = this.action ? clamp(this.at / this.ad) : 0; p.hurt = this.hurt; p.hurtSide = this.hurtSide; p.stun = clamp(this.stun); p.telegraph = this.telegraph; p.airborne = !!this.launched; p.aimYaw = damp(p.aimYaw, clamp(wrapAngle(this.toYaw - this.yaw), -1.1, 1.1), 7, dt); p.aimPitch = damp(p.aimPitch, clamp(Math.atan2(P.eye.y - (this.pos.y + this.height * 0.8), Math.max(this.dist, 1)), -0.7, 0.7), 7, dt);
  }
  _pose(dt) { const r = this.rig.root; r.position.copy(this.pos); r.rotation.y = this.yaw; if (this.bank !== undefined) { r.rotation.order = 'YXZ'; r.rotation.x = this.pitch || 0; r.rotation.z = this.bank; } this.p.time = this.g.E.time + this.phase; this.rig.update(dt, this.p); const f = this.flash * (this.heavy ? 0.26 : 0.5), h = this.dazed > 0 ? 0.16 + 0.16 * Math.sin(this.g.E.time * 14) : this.heat; for (const m of this.rig.mats) { const u = m.userData.u; if (u) { u.uFlash.value = f; if (!this.dead) u.uHeat.value = h; } } }
}

export class Enemies {
  constructor(g) { this.g = g; this.list = []; this.tokens = { melee: 0, ranged: 0, heavy: 0, swarm: 0 }; this.limits = { melee: 2, ranged: 2, heavy: 1, swarm: 4 }; this.frame = 0; }
  get alive() { let n = 0; for (const e of this.list) if (!e.dead) n++; return n; }
  add(e) { this.list.push(e); return e; }
  raycast(o, d, max, skip) { let best = null; for (const e of this.list) { if (e.dead || !e.active || skip?.includes(e)) continue; const h = e.ray(o, d, best ? best.dist : max); if (h) best = { ...h, enemy: e }; } return best; }
  clear() { this.g.audio.crowd?.(0); for (const e of this.list) e.remove(); this.list.length = 0; this.tokens = { melee: 0, ranged: 0, heavy: 0, swarm: 0 }; }
  update(dt) { this.frame++; const P = this.g.player.pos; if (this.frame % 20 === 0) { let n = 0; _b.set(0, 0, 0); for (const e of this.list) if (!e.dead && !e.heavy) { n++; _b.add(e.pos); } this.g.audio.crowd?.(n, n ? _b.divideScalar(n) : undefined); } for (const e of this.list) { const d = e.distTo(P); e.rig.setLod?.(d < 13 ? 0 : d < 30 ? 1 : 2); e.update(dt); } for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].gone) this.list.splice(i, 1); }
}
