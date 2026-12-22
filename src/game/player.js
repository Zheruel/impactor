// The Impactor: movement, camera feel, health, Mawshield (block, parry, throw, charge) and melee.
import * as THREE from 'three';
import { clamp, damp, lerp, noise3, rand } from '../core/util.js';
import { PAL } from '../render/materials.js';
import { Finisher } from './finisher.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _d = new V(), _l = { x: 0, y: 0 }, UP = new V(0, 1, 0);
const CY = [0.4, 4.2, 3.6], GOLD = [4, 2.2, 0.6];
/** The FOV setting is horizontal at 16:9, like other shooters; three.js wants vertical. */
export const vfov = (h) => (Math.atan(Math.tan((h * Math.PI) / 360) * 0.5625) * 360) / Math.PI;
export const T = { walk: 8.6, sprint: 13.2, accel: 75, air: 24, friction: 11, gravity: 25, jump: 9.2, radius: 0.5, height: 2.1, eye: 1.86, parryWindow: 0.26, perfectWindow: 0.12, reach: 2.1 };

export class Player {
  constructor(game) { this.g = game; this.pos = new V(); this.vel = new V(); this.eye = new V(); this.fwd = new V(0, 0, -1); this.right = new V(1, 0, 0); this.center = new V(); this.shieldProp = null; this.reset(); }
  reset() {
    Object.assign(this, { yaw: 0, pitch: 0, hp: 100, maxHp: 100, armor: 50, maxArmor: 100, dead: false, grounded: true, fallV: 0, coyote: 0, bob: 0, trauma: 0, kick: 0, kickV: 0, roll: 0, fovKick: 0, sprint: 0, blocking: false, block: 0, blockT: 9, sinceRelease: 9, shield: 1, shieldBroken: 0, shieldOut: null, charge: null, chargeCd: 0, melee: 3, meleeCd: 0, meleeN: 0, pendingMelee: null, throwT: 0, invuln: 0, lavaT: 0, damageFx: 0, dip: 0, dipV: 0, radial: 0, fury: 0, finish: null, ram: new Set(), combo: 0, comboT: 0, stepD: 0, look: { x: 0, y: 0 }, stats: this.stats || { kills: 0, parries: 0, perfect: 0, shots: 0, hits: 0, damageTaken: 0, time: 0 } }); this.vel.set(0, 0, 0);
  }
  spawn(pos, yaw) { this.pos.copy(pos); this.yaw = yaw; this.pitch = 0; this.vel.set(0, 0, 0); this.recall(true); this._cam(0.016); }
  shake(x) { this.trauma = Math.min(1, this.trauma + x * this.g.settings.shake); }
  addCombo() { this.combo++; this.comboT = 4; }

  update(dt, real) {
    const g = this.g, I = g.input; if (this.dead) { this._deadCam(real); return; }
    I.look(_l); const fine = this.blocking && !this.charge ? 0.9 : 1; this.yaw -= _l.x * fine; this.pitch = clamp(this.pitch - _l.y * fine, -1.5, 1.5); this.look.x = _l.x; this.look.y = _l.y;
    this.fwd.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.stats.time += dt; for (const k of ['fury', 'invuln', 'meleeCd', 'chargeCd', 'shieldBroken', 'throwT']) this[k] = Math.max(0, this[k] - dt); this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; if (this.melee < 3) this.melee = Math.min(3, this.melee + dt / 4.5);
    if (this.finish) { this.radial = 0; if (this.finish.update(dt)) this.finish = null; this._cam(dt); return; } this._shield(dt); if (this.charge) this._charge(dt); else this._move(dt); this._melee(dt); this._hazards(dt); this._cam(dt);
  }
  _move(dt) {
    const I = this.g.input; let x = (I.held('right') ? 1 : 0) - (I.held('left') ? 1 : 0) + I.pad.x, z = (I.held('fwd') ? 1 : 0) - (I.held('back') ? 1 : 0) - I.pad.y; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    const wantSprint = (I.held('sprint') || (I.pad.y < -0.95)) && z > 0.3 && !this.blocking; this.sprint = damp(this.sprint, wantSprint && l > 0.2 ? 1 : 0, 9, dt); const max = lerp(this.blocking ? T.walk * 0.74 : T.walk, T.sprint, this.sprint) * (z < -0.2 ? 0.9 : 1);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw), wx = (-sy * z + cy * x) * max, wz = (-cy * z - sy * x) * max; const v = this.vel;
    if (this.grounded) { const f = Math.exp(-T.friction * dt); if (l < 0.05) { v.x *= f; v.z *= f; } const dx = wx - v.x, dz = wz - v.z, d = Math.hypot(dx, dz), k = Math.min(d, T.accel * dt); if (d > 1e-4) { v.x += (dx / d) * k; v.z += (dz / d) * k; } } else if (l > 0.05) { const dx = wx - v.x, dz = wz - v.z, d = Math.hypot(dx, dz), k = Math.min(d, T.air * dt); if (d > 1e-4) { v.x += (dx / d) * k; v.z += (dz / d) * k; } }
    this.coyote = this.grounded ? 0.12 : this.coyote - dt; if (this.coyote > 0 && I.hit('jump', 0.14)) { v.y = T.jump; this.grounded = false; this.coyote = 0; this.g.audio.sfx('jump'); this.dipV -= 1.2; }
    v.y -= T.gravity * dt; if (!this.grounded) this.fallV = Math.min(this.fallV, v.y); const was = this.grounded; const r = this.g.phys.move(this.pos, v, T.radius, T.height, dt, was && v.y <= 0.01); this.grounded = r.grounded;
    if (this.sprint > 0.7 && this.grounded) this._ram(); else if (this.ram.size) this.ram.clear(); if (r.grounded && !was) this._land(); if (this.grounded) { const sp = Math.hypot(v.x, v.z); this.stepD += sp * dt; if (this.stepD > (this.sprint > 0.5 ? 3.1 : 2.5)) { this.stepD = 0; this.g.audio.sfx('step', { vol: 0.5 + this.sprint * 0.35, rate: rand(0.92, 1.08) }); if (this.sprint > 0.6) this.shake(0.05); } }
    if (this.pos.y < -25) { this.hurt(35, null, { pierce: true }); this.g.respawnToGround(); }
  }
  _ram() { const g = this.g; for (const e of g.enemies.list) { if (e.dead || !e.active || !e.def.small || this.ram.has(e) || e.launched) continue; const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, l = Math.hypot(dx, dz); if (l > e.radius + 1.1 || Math.abs(e.pos.y - this.pos.y) > 1.4 || dx * this.vel.x + dz * this.vel.z < 0) continue; this.ram.add(e); _d.set(this.vel.x, 0, this.vel.z).normalize().addScaledVector(_a.set(dx, 0, dz).divideScalar(l || 1), 0.7).normalize(); e.damage(16, { dir: _d.clone(), point: e.aimPoint(_b).clone(), type: 'charge' }); if (!e.dead) e.launch(_d, 13, 6); g.audio.sfx('meleeHit', { pos: e.pos, vol: 0.7 }); this.shake(0.14); this.kickV -= 0.5; } }
  _land() { const f = -this.fallV; this.fallV = 0; if (f < 6) return; for (const e of [...this.g.enemies.list]) if (e.def.small && !e.dead && e.active && e.distTo(this.pos) < 1.9 && Math.abs(e.pos.y - this.pos.y) < 1.6) { e.damage(200, { dir: UP.clone(), point: e.aimPoint(_b).clone(), type: 'charge' }); this.shake(0.2); this.g.hitstop(0.04); } this.dipV += Math.min(f * 0.22, 5); this.g.audio.sfx('land', { vol: clamp(f / 18, 0.3, 1) }); if (f > 13) { this.shake(clamp((f - 10) / 25, 0.15, 0.6)); this.g.fx.wave(this.pos, 5, GOLD, 0.35); this.g.fx.smoke(this.pos, 8, { spread: 1.2, size: 0.9, a: 0.35 }); this.g.combat.radial(this.pos, 5, 30 + f * 2, { type: 'slam', knock: 8 }); this.g.vm.slam?.(); } }
  _cam(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), k = this.grounded ? clamp(sp / T.walk) : 0; this.bob += dt * (5.2 + sp * 0.42); this.dipV += (-this.dip * 190 - this.dipV * 19) * dt; this.dip += this.dipV * dt; this.kickV += (-this.kick * 210 - this.kickV * 21) * dt; this.kick += this.kickV * dt; this.trauma = Math.max(0, this.trauma - dt * 1.5); this.radial = damp(this.radial, this.charge ? 0.9 : this.sprint * 0.12, 9, dt);
    const lateral = this.vel.x * this.right.x + this.vel.z * this.right.z; this.roll = damp(this.roll, -lateral * 0.0032, 9, dt); const c = this.g.E.camera, s = this.trauma ** 2, n = this.g.E.time * 27; this.center.set(this.pos.x, this.pos.y + 1.2, this.pos.z);
    this.eye.set(this.pos.x, this.pos.y + T.eye, this.pos.z); c.position.copy(this.eye); c.position.y += Math.sin(this.bob * 2) * 0.034 * k - this.dip * 0.16; c.position.addScaledVector(this.right, Math.sin(this.bob) * 0.03 * k + noise3(n, 1) * s * 0.18); c.position.y += noise3(n, 5) * s * 0.18;
    c.rotation.set(this.pitch + this.kick + noise3(n, 9) * s * 0.075, this.yaw + noise3(n, 13) * s * 0.065, this.roll + Math.sin(this.bob) * 0.0035 * k + noise3(n, 17) * s * 0.1); this.fovKick = damp(this.fovKick, 0, 7, dt); const fov = vfov(this.g.settings.fov + this.sprint * 8 + (this.charge ? 18 : 0) + this.fovKick); if (Math.abs(fov - c.fov) > 0.02) { c.fov = damp(c.fov, fov, 14, dt); c.updateProjectionMatrix(); }
  }
  _deadCam(dt) { const c = this.g.E.camera; this.deadT = (this.deadT || 0) + dt; const g = this.g.phys.ground(c.position.x, c.position.y + 0.2, c.position.z, 5); const y = (g ? g.y : this.pos.y) + 0.35; c.position.y = damp(c.position.y, y, 5, dt); c.rotation.z = damp(c.rotation.z, 1.1, 4, dt); c.rotation.x = damp(c.rotation.x, 0.12, 4, dt); }
  _hazards(dt) { let hot = false; const n = this.g.nav; if (this.grounded || this.vel.y < 0) hot = n.inLava(this.pos.x, this.pos.y - 0.1, this.pos.z); const wet = hot === 'water'; if (hot !== this.inLava) { this.inLava = hot; this.g.audio.loop('lavaBurn', !!hot && !wet); } if (hot) { this.lavaT -= dt; if (this.lavaT <= 0) { this.lavaT = 0.4; this.hurt(wet ? 5 : 10, null, { pierce: true, burn: !wet }); const s = this._shore(); if (s) { const dx = s.x - this.pos.x, dz = s.z - this.pos.z, up = Math.max(0, s.y - this.pos.y) + 1.6, vy = Math.sqrt(2 * T.gravity * up), air = vy / T.gravity + Math.sqrt((2 * 1.6) / T.gravity); this.vel.set(dx / air, vy, dz / air); this.lavaT = air + 0.1; } else this.vel.y = 7; this.grounded = false; if (!wet) this.g.fx.flame(this.pos, 10, { size: 0.6 }); } } else this.lavaT = 0; }

  /** Nearest solid ground connected to the level, so lava always throws you back into the fight. */
  _shore() { const n = this.g.nav, { x, z } = this.pos; let b = null, bd = 1e9; for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const px = Math.floor(x) + i + 0.5, pz = Math.floor(z) + j + 0.5, o = n.idx(px, pz); if (o < 0 || n.wall[o] < 2 || n.cost[0][o] === 65535 && !n.main?.[o]) continue; const d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd && n.y[o] - this.pos.y < 6) { bd = d; b = { x: px, y: n.y[o], z: pz }; } } return b; }

  // ---- shield -------------------------------------------------------------
  get parryActive() { return this.blocking && this.blockT < T.parryWindow; }
  _shield(dt) {
    const I = this.g.input, can = !this.shieldOut && this.shieldBroken <= 0 && !this.charge && this.throwT <= 0; const want = I.held('block') && can;
    if (want && !this.blocking) { this.blocking = true; this.blockT = this.sinceRelease > 0.16 ? 0 : T.parryWindow; this.g.audio.sfx('shieldUp', { vol: 0.5 }); delete I.pressed.block; if (this.blockT === 0) this.g.projectiles.tryEarlyParry(); } else if (!want && this.blocking) { this.blocking = false; this.sinceRelease = 0; }
    this.blockT += dt; if (!this.blocking) { this.sinceRelease += dt; this.shield = Math.min(1, this.shield + dt * 0.4); } this.block = damp(this.block, this.blocking ? 1 : 0, 24, dt);
    if (this.blocking && this.chargeCd <= 0 && I.hit('fire', 0.1)) this._startCharge(); if (I.hit('throw', 0.12)) { if (this.shieldOut) { if (this.shieldOut.t > 0.25) this.recallNow(); } else if (this.shieldBroken <= 0 && !this.charge && this.throwT <= 0) { this.blocking = false; this.throwT = 0.34; this.g.vm.throwShield(); this.g.after(this.g.vm.timing?.throwRelease ?? 0.12, () => !this.dead && this._launch()); } }
    if (this.shieldOut) this._fly(dt);
  }
  _launch() { const g = this.g, s = this.shieldOut = { p: this.eye.clone().addScaledVector(this.fwd, 0.9).addScaledVector(this.right, -0.35), d: this.fwd.clone(), t: 0, phase: 'out', hit: new Set(), target: null, stick: null, tick: 0 }; s.target = g.combat.softTarget(this.eye, this.fwd, 40, 0.12); this.shieldProp.root.visible = true; this.shieldProp.root.position.copy(s.p); g.audio.sfx('shieldThrow'); g.audio.loop('shieldSaw', true, { pos: s.p }); this.shake(0.12); }
  recallNow() { const s = this.shieldOut; if (s && s.phase !== 'back') { if (s.stick) s.stick.pinned = null; s.stick = null; s.phase = 'back'; s.hit.clear(); } }
  recall(instant) { if (!this.shieldOut) return; if (this.shieldOut.stick) this.shieldOut.stick.pinned = null; this.shieldOut = null; if (this.shieldProp) this.shieldProp.root.visible = false; this.g.audio.loop('shieldSaw', false); if (!instant) { this.g.vm.catchShield(); this.g.audio.sfx('shieldCatch'); this.shake(0.12); } }
  _fly(dt) {
    const s = this.shieldOut, g = this.g, root = this.shieldProp.root; s.t += dt; const step = (dist) => { _a.copy(s.p); s.p.addScaledVector(s.d, dist); return _a; };
    if (s.phase === 'out') {
      if (s.target && !s.target.dead && !s.hit.has(s.target)) { _d.subVectors(s.target.aimPoint(_b), s.p).normalize(); s.d.lerp(_d, 1 - Math.exp(-(s.hit.size ? 26 : 9) * dt)).normalize(); } const speed = 50, d = speed * dt; const wall = g.phys.raycast(s.p, s.d, d + 0.4); const from = step(d);
      for (const e of g.enemies.list) if (!e.dead && !s.hit.has(e)) { const h = e.sweep(from, s.p, 0.75); if (!h) continue; s.hit.add(e); const heavy = e.heavy; e.damage(heavy ? 60 : 150, { dir: s.d, point: h.point, part: h.part, bone: h.bone, region: h.region, type: 'shield' }); g.audio.sfx('shieldSaw', { pos: s.p }); g.fx.spark(h.point, s.d, 14, { color: GOLD }); if (heavy && !e.dead) { s.phase = 'stick'; s.stick = e; s.sp = h.point.clone().sub(e.pos); s.sy = e.yaw; s.t = 0; e.onShieldStick?.(); g.audio.sfx('shieldStick', { pos: s.p }); g.hitstop(0.06); this.shake(0.25); break; } g.hitstop(e.def.small ? 0.018 : 0.035); if (s.hit.size > 9) { s.phase = 'back'; s.hit.clear(); } else { s.target = g.combat.nearest(s.p, 13, s.hit); if (s.target) { s.t = Math.min(s.t, 0.45); s.d.subVectors(s.target.aimPoint(_b), s.p).normalize(); } } }
      if (s.phase === 'out' && (wall || s.t > 0.75)) { if (wall) { g.combat.prop(wall.point, 120, s.d); g.fx.spark(wall.point, wall.normal, 26, { color: GOLD }); g.audio.sfx('hitArmor', { pos: wall.point }); this.shake(0.1); } s.phase = 'back'; s.hit.clear(); }
    } else if (s.phase === 'stick') { const e = s.stick; if (!e || e.dead || s.t > 2.1) { this.recallNow(); return; } const a = e.yaw - s.sy, c = Math.cos(a), n = Math.sin(a); s.p.set(e.pos.x + s.sp.x * c + s.sp.z * n, e.pos.y + s.sp.y, e.pos.z - s.sp.x * n + s.sp.z * c); s.tick -= dt; if (s.tick <= 0) { s.tick = 0.12; e.damage(9, { dir: _d.set(0, 0.6, 0), point: s.p, part: 'body', type: 'grind' }); g.fx.spark(s.p, _d.subVectors(this.eye, s.p).normalize(), 7, { color: GOLD, speed: 8 }); }
    } else { _d.subVectors(_b.copy(this.eye).addScaledVector(this.right, -0.4), s.p); const l = _d.length(); if (l < 1.5) { this.recall(false); return; } s.d.copy(_d.divideScalar(l)); const from = step(Math.min(l, (46 + s.t * 24) * dt)); for (const e of g.enemies.list) if (!e.dead && !e.heavy && !s.hit.has(e)) { const h = e.sweep(from, s.p, 0.7); if (h) { s.hit.add(e); e.damage(80, { dir: s.d, point: h.point, part: h.part, bone: h.bone, region: h.region, type: 'shield' }); } } if (s.t > 6) this.recall(false); }
    root.position.copy(s.p); _b.copy(s.p).add(s.d); root.lookAt(_b); root.rotateX(Math.PI / 2 * (s.phase === 'stick' ? 0 : 0.92)); this.shieldProp.update(dt, 1); g.audio.loop('shieldSaw', true, { pos: s.p }); g.fx.saw(s.p, s.phase === 'stick' ? _d.subVectors(this.eye, s.p).normalize() : s.d, dt, s.phase === 'stick');
  }
  _startCharge() { const g = this.g; const t = g.combat.softTarget(this.eye, this.fwd, 24, 0.28); this.charge = { t: 0, target: t, d: _d.copy(this.fwd).setY(0).normalize().clone(), max: t ? 0.9 : 0.24, hit: false }; this.chargeCd = 1.1; this.blocking = true; this.invuln = 0.5; g.vm.chargeStart(); g.audio.sfx('chargeStart'); this.shake(0.1); }
  _charge(dt) {
    const c = this.charge, g = this.g; c.t += dt; const e = c.target; if (e && !e.dead) { _d.subVectors(e.pos, this.pos); const dy = _d.y; _d.y = 0; const l = _d.length(); _d.normalize(); c.d.copy(_d); this.vel.set(_d.x * 40, Math.abs(dy) > 1.2 ? clamp(dy * 5, -20, 20) : -2, _d.z * 40); if (l < e.radius + 1.5) return this._chargeHit(e); } else this.vel.set(c.d.x * 40, -2, c.d.z * 40);
    const r = g.phys.move(this.pos, this.vel, T.radius, T.height, dt, true); this.grounded = r.grounded; if (c.t > c.max || (r.wall && c.t > 0.08 && Math.hypot(this.vel.x, this.vel.z) < 16)) { if (c.t < c.max && r.wall) { this.shake(0.3); g.combat.prop(_a.copy(this.center).addScaledVector(c.d, 0.8), 260, c.d, 0.9); } this.charge = null; this.vel.multiplyScalar(0.3); this.blocking = false; this.fallV = 0; }
  }
  _chargeHit(e) { const g = this.g; this.charge = null; this.blocking = false; this.fallV = 0; _a.copy(this.eye).addScaledVector(this.fwd, 1.6); g.hitstop(0.1); this.shake(0.65); this.fovKick = -9; g.vm.chargeHit(); g.audio.sfx('chargeHit'); const f = _d.copy(this.fwd).setY(0).normalize().clone(); e.damage(e.heavy ? 160 : 260, { dir: f, point: _a, part: 'body', type: 'charge' }); if (!e.dead) e.stagger(e.boss ? 0 : 1.1); g.combat.radial(e.pos, 5.5, 85, { type: 'charge', knock: 15, skip: e }); g.fx.wave(this.pos, 6.5, GOLD, 0.35); g.fx.spark(_a, f, 40, { color: GOLD, speed: 15 }); g.fx.light(_a, GOLD, 70, 0.2); g.fx.smoke(this.pos, 6, { spread: 1 }); this.vel.copy(f).multiplyScalar(-4); this.vel.y = 2; this.addCombo(); }
  /** Called when something is parried. kind: 'shot'|'melee' */
  onParry(point, perfect) {
    const g = this.g; this.stats.parries++; if (perfect) this.stats.perfect++; this.addCombo(); this.armor = Math.min(this.maxArmor, this.armor + (perfect ? 6 : 3)); this.shield = Math.min(1, this.shield + 0.4); this.blockT = Math.min(this.blockT, T.parryWindow - 0.12); this.invuln = Math.max(this.invuln, 0.12);
    g.vm.parry(perfect); g.vm.light(new THREE.Color(0.5, 1, 0.9), perfect ? 14 : 8); g.audio.sfx(perfect ? 'parryPerfect' : 'parry'); g.audio.duck(perfect ? 0.6 : 0.4, 0.35); g.ui.parry(perfect); g.hitstop(perfect ? 0.13 : 0.075); if (perfect) g.slowmo(0.28, 0.42); this.shake(perfect ? 0.6 : 0.42); this.kickV += perfect ? 2.6 : 1.6; this.fovKick = perfect ? -12 : -7; g.flash(0.045, 0.5, 1, 0.9);
    g.fx.parry(point, this.fwd, perfect);
    if (perfect) { this.fury = 5; g.combat.radial(this.pos, 6, 45, { type: 'parry', knock: 11 }); } g.emit('parry', { perfect });
  }
  /** Melee attack from an enemy. Returns 'parry' | 'block' | 'hit' | 'miss'. */
  struck(dmg, from, { parryable = false, source = null, knock = 7 } = {}) {
    _d.subVectors(from, this.center).setY(0).normalize(); const facing = _d.x * -Math.sin(this.yaw) + _d.z * -Math.cos(this.yaw); if (this.charge) return 'miss';
    if (this.blocking && facing > 0.1) { const p = _a.copy(this.eye).addScaledVector(this.fwd, 0.9).clone(); if (parryable && this.parryActive) { this.onParry(p, this.blockT < T.perfectWindow); source?.parried(this.blockT < T.perfectWindow); return 'parry'; } this.blockHit(dmg, p); this.vel.addScaledVector(_d, -knock * 0.6); return 'block'; }
    this.hurt(dmg, from); this.vel.addScaledVector(_d, -knock); this.vel.y = Math.max(this.vel.y, knock * 0.3); return 'hit';
  }
  blockHit(dmg, p) { const g = this.g; this.shield -= dmg / 95; g.vm.blockHit(); g.audio.sfx('blockHit'); g.fx.spark(p, this.fwd, 12, { color: GOLD }); this.shake(0.2); this.kickV += 0.7; if (this.shield <= 0) { this.shield = 0.35; this.shieldBroken = 1.6; this.blocking = false; this.shake(0.5); g.audio.sfx('hitArmor'); g.fx.spark(p, this.fwd, 40, { color: GOLD }); g.emit('shieldBreak'); } }
  hurt(dmg, from, { pierce = false } = {}) {
    if (this.dead || this.g.god || (this.invuln > 0 && !pierce)) return; const k = this.g.diff.dmg; dmg *= pierce ? 1 : k; this.stats.damageTaken += dmg; const ab = pierce ? 0 : Math.min(this.armor, dmg * 0.6); this.armor -= ab; this.hp -= dmg - ab; this.damageFx = Math.min(1, this.damageFx + dmg / 45); this.shake(clamp(dmg / 45, 0.12, 0.6)); this.g.audio.sfx('playerHurt', { vol: clamp(dmg / 30, 0.4, 1) }); this.invuln = Math.max(this.invuln, 0.12);
    if (from) { const a = Math.atan2(from.x - this.pos.x, from.z - this.pos.z); this.g.ui.damageFrom(this.yaw + Math.PI - a, dmg); } if (this.hp <= 0) { this.hp = 0; this.dead = true; this.deadT = 0; this.recall(true); this.g.onDeath(); }
  }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); } addArmor(n) { this.armor = Math.min(this.maxArmor, this.armor + n); }

  // ---- melee --------------------------------------------------------------
  _melee(dt) {
    if (this.pendingMelee) { this.pendingMelee.t -= dt; const e = this.pendingMelee.e; if (e && !e.dead) { _d.subVectors(e.pos, this.pos).setY(0); const l = _d.length() - e.radius - 1.3; if (l > 0) { _d.normalize(); this.vel.x = _d.x * Math.min(l / Math.max(this.pendingMelee.t, 0.03), 34); this.vel.z = _d.z * Math.min(l / Math.max(this.pendingMelee.t, 0.03), 34); } } if (this.pendingMelee.t <= 0) { const p = this.pendingMelee; this.pendingMelee = null; this._meleeHit(p); } }
    /* E: finish a dazed enemy, otherwise a shield bash that opens space. */
    const g = this.g, fin = g.combat.finishable(); if (fin !== this.finT) { this.finT = fin; if (fin) g.ui.prompt('[E] FINISH'); else if (g.director.promptT <= 0) g.ui.prompt(null); }
    if (this.meleeCd > 0 || this.charge || !g.input.hit('melee', 0.18)) return; if (fin) { this.finT = null; this.finish = new Finisher(this, fin); this.pendingMelee = null; return; }
    if (this.shieldOut) this.recallNow(); const e = g.combat.softTarget(this.eye, this.fwd, 6, 0.55); this.meleeCd = 0.6; this.meleeN = (this.meleeN + 1) % 3; g.weapons.cancelReload(); g.vm.melee(this.meleeN); g.audio.sfx('melee'); this.pendingMelee = { t: g.vm.timing?.meleeHit ?? 0.12, e };
  }
  _meleeHit({ e }) {
    const g = this.g; if (!e || e.dead) return; _d.subVectors(e.pos, this.pos).setY(0); if (_d.length() > e.radius + 3) return; _d.normalize(); const dir = _d.clone(), p = e.aimPoint(new V()).lerp(this.eye, 0.35); g.hitstop(0.06); this.shake(0.36); this.kickV -= 1.2; g.audio.sfx('meleeHit', { pos: p }); this.addArmor(2);
    const h = e.rig.hits[e.def.aim ?? 0]; e.damage(e.def.small ? 60 : 45, { dir, point: p, part: 'body', type: 'melee', bone: h?.bone, region: h?.region }); if (!e.dead && !e.heavy && !e.open) e.launch(dir, 10, 4); g.combat.radial(this.pos, 3.2, 12, { type: 'melee', knock: 8, skip: e });
  }
}
export { CY, GOLD, PAL };
