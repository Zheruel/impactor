// Enemy base class and manager. Per-species brains live in brains.js and boss.js.
import { FarEyes } from './eyes.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, wrapAngle, rand } from '../core/util.js';
import { detachMaterials } from './gore.js';
const V = THREE.Vector3, _a = new V(), _b = new V(), _d = new V(), _n = { x: 0, z: 0 }, UP = new V(0, 1, 0);

/** Attacks the player can parry announce themselves with the same short sound. */
const CUE = new Set(['raptor:bite', 'spitter:spit', 'warhorn:sweep', 'anky:tail', 'behemoth:sweep', 'rex:bite']);

const _s = new THREE.Vector3(), STEP = { warhorn: { sfx: 'stepHeavy', shake: 0.12, far: 22, vol: 0.8, dust: 2, size: 0.7 }, anky: { sfx: 'stepHeavy', shake: 0.09, far: 20, vol: 0.6, dust: 1, size: 0.6 }, behemoth: { sfx: 'behemothStep', shake: 0.24, far: 38, vol: 0.9, dust: 4, size: 1.3 }, rex: { sfx: 'rexStomp', shake: 0.28, far: 45, vol: 0.55, dust: 4, size: 1.4 } };
const HOT = new Set(['slam', 'quake', 'charge', 'stomp', 'tailSweep', 'beam', 'spray']);
export class Enemy {
  constructor(g, rig, def, pos, yaw = 0) {
    this.g = g; this.rig = rig; this.def = def; this.type = def.type; this.pos = pos.clone(); this.vel = new V(); this.kb = new V(); this.yaw = yaw; this.turn = 0; this.maxHp = def.hp * (def.boss ? 1 : g.diff.hp); this.hp = this.maxHp; this.radius = rig.radius; this.height = rig.height; this.heavy = !!def.heavy; this.boss = !!def.boss; this.fly = !!def.fly; this.big = !!def.big;
    this.sayT = 0; this.idleT = rand(2, 9); this.dead = false; this.active = false; this.gone = false; this.state = 'spawn'; this.st = 0; this.action = null; this.at = 0; this.ad = 1; this.fired = 0; this.cd = rand(0.4, 1.6); this.stun = 0; this.dazed = 0; this.wasDazed = false; this.flash = 0; this.hurt = 0; this.hurtSide = 1; this.telegraph = 0; this.wish = new V(); this.speedMul = rand(0.92, 1.1); this.side = Math.random() < 0.5 ? -1 : 1; this.token = null; this.grounded = true; this.vy = 0; this.pinned = null; this.heat = 0; this.seen = 0; this.los = false; this.losT = rand(0, 0.3); this.p = { time: 0, speed: 0, strafe: 0, turn: 0, grounded: true, action: null, t: 0, aimYaw: 0, aimPitch: 0, hurt: 0, hurtSide: 1, stun: 0, telegraph: 0 }; this.phase = rand(0, 10);
    if (STEP[this.type]) rig.onStep = (x, z, k) => this._foot(x, z, k);
    rig.root.position.copy(pos); rig.root.rotation.y = yaw; g.E.scene.add(rig.root); for (const m of rig.mats) if (m.userData.u) { m.userData.u.uDissolve.value = 0; m.userData.u.uHeat.value = 0; if (m.userData.u.uEdge) m.userData.u.uEdge.value = def.boss ? 0.15 : 0.55; }
  }
  /** A real foot came down (x, z in the creature's own space): dust, shake and sound where it landed. */
  _foot(x, z, k) {
    if (this.dead || this.gone) return; this.stepped = true; const g = this.g, c = Math.cos(this.yaw), s = Math.sin(this.yaw), F = STEP[this.type]; if (!F) return; _s.set(this.pos.x + x * c + z * s, this.pos.y, this.pos.z - x * s + z * c);
    const near = clamp(1 - _s.distanceTo(g.player.pos) / F.far); if (near <= 0) return; g.player.shake(near * F.shake * Math.min(k, 1.4)); g.audio.sfx(F.sfx, { pos: _s.clone(), vol: Math.min(1, F.vol * (0.7 + k * 0.4)) }); g.fx.smoke(_s, F.dust, { spread: F.size * 0.5, size: F.size, a: 0.28, up: 0.5, life: 0.9 });
  }
  aimPoint(out) { const h = this.rig.hits[this.def.aim ?? 0]; if (h) { out.copy(h.offset); return h.bone.localToWorld(out); } return out.copy(this.pos).setY(this.pos.y + this.height * 0.6); }
  distTo(p) { return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  /** Ray vs hit spheres. Returns { dist, part } or null. */
  ray(o, d, max) { _a.copy(this.pos).setY(this.pos.y + (this.fly ? 0 : this.height * 0.5)).sub(o); const t = _a.dot(d), R = this.height * 0.75 + this.radius + 1.6 + (this.boss ? 6 : 0); if (t < -R || _a.lengthSq() - t * t > R * R) return null; let best = null; for (const h of this.rig.hits) { if (h.off || this.rig.gore?.gone(h.bone)) continue; _b.copy(h.offset).applyMatrix4(h.bone.matrixWorld).sub(o); const k = _b.dot(d); if (k < 0) continue; const q = _b.lengthSq() - k * k, r = h.r * (h.part === 'head' ? 1.12 : 1.06); if (q > r * r) continue; const dist = Math.max(0, k - Math.sqrt(r * r - q)); if (dist > max) continue; const pr = h.part === 'weak' || h.part === 'head' ? 0.35 : 0; if (!best || dist - pr < best.dist - best.pr) best = { dist, part: h.part, pr, bone: h.bone, region: h.region || null }; } return best; }
  /** Segment sweep with radius (thrown shield, reflected shots). */
  sweep(a, b, r) { _d.subVectors(b, a); const l = _d.length() || 1e-4; _d.divideScalar(l); for (const h of this.rig.hits) { if (this.rig.gore?.gone(h.bone)) continue; _b.copy(h.offset).applyMatrix4(h.bone.matrixWorld); const k = clamp(_b.clone().sub(a).dot(_d), 0, l), p = new V().copy(a).addScaledVector(_d, k); if (p.distanceTo(_b) < h.r + r) return { point: p.lerp(_b, 0.35), part: h.part, bone: h.bone, region: h.region || null }; } return null; }

  start(action, dur, state = 'attack') { if (CUE.has(`${this.type}:${action}`)) this.g.audio.sfx('parryCue', { pos: this.pos }); this.action = action; this.at = 0; this.ad = dur; this.fired = 0; this.state = state; this.st = 0; }
  end(cd = 1) { this.action = null; this.at = 0; this.state = 'move'; this.st = 0; this.cd = cd * rand(0.8, 1.25); this.telegraph = 0; this.release(); }
  release() { if (this.token) { this.g.enemies.tokens[this.token]--; this.token = null; } }
  take(kind) { const T = this.g.enemies; if (T.tokens[kind] >= T.limits[kind]) return false; T.tokens[kind]++; this.token = kind; return true; }
  /** True once when the action passes t. */
  mark(t, bit = 1) { if (this.at / this.ad >= t && !(this.fired & bit)) { this.fired |= bit; return true; } return false; }

  /** pellets: [{ point, bone, region, dmg }] from the shotgun; other attacks may pass bone + region. */
  damage(dmg, { dir, point, part = 'body', type = 'shot', close = false, pellets = null, bone = null, region = null } = {}) {
    if (this.dead || !this.active || (this.state === 'held' && type !== 'finish' && type !== 'execute')) return; const g = this.g, G = this.rig.gore; let shell = false; if (pellets) { const k = this._plates(pellets, dir); if (k < 1) { shell = k < 0.5; dmg *= k; } }
    const r = this.onDamage?.(dmg, { dir, point, part, type }); if (r !== undefined) dmg = r; if (dmg <= 0) return; this.hp -= dmg; if (this.hp > 0 && type !== 'grind' && this.sayT <= 0) { this.sayT = this.heavy ? 1.6 : 0.7; this.g.audio.sfx(`${this.type}Hurt`, { pos: this.pos }); } this.flash = Math.max(this.flash, type === 'grind' ? 0.15 : clamp(0.2 + dmg / 260, 0.2, 0.6)); this.hurt = Math.min(1, this.hurt + dmg / (this.maxHp * 0.25) + 0.15); this.hurtSide = dir ? Math.sign(dir.x * Math.cos(this.yaw) - dir.z * Math.sin(this.yaw)) || 1 : 1; const crit = part === 'head' || part === 'weak';
    if (point && dir) { if (shell) g.fx.clang(point, _a.copy(dir).negate(), clamp(dmg / 40, 0.7, 1.8)); else g.fx.blood(point, _a.copy(dir).multiplyScalar(0.7).setY(0.35), clamp(dmg / 60, 0.4, 3)); }
    const off = G ? this._flesh(dmg, { dir, point, pellets, bone, region, close, type }) : [];
    if (type !== 'grind') { g.audio.sfx(shell ? 'hitIron' : crit ? 'headshot' : 'hitFlesh', { pos: this.pos, vol: clamp(dmg / 70, 0.35, 1) }); g.ui.hitmarker(this.hp <= 0 ? 'kill' : shell ? 'armor' : crit ? 'crit' : 'hit'); }
    if (this.hp <= 0) return this.die({ dir, point, part, type, dmg, close, off }); this._crippled();
    if (this.dazed <= 0 && !this.boss && this.hp < this.maxHp * (this.heavy ? 0.16 : 0.3) && !this.wasDazed && type !== 'grind') this.daze(this.heavy ? 5 : 3.4); else if (!this.heavy && dmg > this.maxHp * 0.3 && this.stun <= 0) this.stagger(0.5);
  }
  /** On its last legs: open to a finisher. */
  daze(sec) { this.wasDazed = true; this.dazed = sec; this.release(); this.stun = sec; this.start('dazed', sec, 'stunned'); this.telegraph = 0; this.vy = Math.min(this.vy, 0); this.g.audio.sfx('stagger', { pos: this.pos }); this.g.emit('dazed', this); }
  /** Can be finished with E right now. */
  get open() { return this.dazed > 0 && !this.dead && !this.launched && this.grounded && this.state !== 'held'; }
  /** Iron plates in front of the flesh take the hit until they are knocked off. Returns the share of damage that gets through. */
  _plates(pellets, dir) {
    const A = this.rig.armor; if (!A?.length) return 1; let through = 0, all = 0; for (const p of pellets) { all += p.dmg; const a = A.find((q) => !q.off && q.region === p.region) ; if (!a) { through += p.dmg; continue; } a.hp0 ??= a.hp; a.hp -= p.dmg; through += p.dmg * 0.15; p.iron = true; if (a.hp <= 0) this.dropPlate(a, dir); } return all ? through / all : 1;
  }
  dropPlate(a, dir) { if (a.off) return; a.off = true; const g = this.g, m = a.mesh; m.updateWorldMatrix(true, false); const p = new V().setFromMatrixPosition(m.matrixWorld), v = new V().copy(dir || UP).multiplyScalar(-3).add(_a.set(rand(-3, 3), rand(5, 8), rand(-3, 3))); const c = m.clone(); m.matrixWorld.decompose(c.position, c.quaternion, c.scale); m.visible = false; if (g.fx.limb) g.fx.limb({ mesh: c, radius: 0.4, point: p, dir: UP, dry: true }, v, 8); g.fx.clang(p, UP, 2); g.audio.sfx('plateOff', { pos: p }); g.hitstop(0.04); g.player.shake(0.15); this.hurt = 1; g.pickups.burst(p, 'armor', 2); }
  /** Wounds and limbs. Returns the names of regions torn off. */
  _flesh(dmg, { dir, pellets, bone, point, region, close, type }) {
    const G = this.rig.gore, off = []; if (pellets) { let n = 0; for (const p of pellets) { if (p.iron) continue; if (n++ < 7) G.wound(p.bone, p.point, (close ? rand(0.075, 0.13) : rand(0.045, 0.08)) * (this.heavy ? 1.5 : 1)); const r = G.hurt(p.region, p.dmg); if (r && !off.includes(r)) off.push(r); } } else if (bone && point) { G.wound(bone, point, clamp(dmg / 500, 0.07, 0.26)); const r = G.hurt(region, dmg * (type === 'shield' ? 1.6 : 1)); if (r) off.push(r); }
    G.blood(clamp(1 - this.hp / this.maxHp) * 0.55); for (const r of off) { this.tear(r, dir, 3 + Math.min(dmg / 22, 9)); if (G.regions[r].vital) this.hp = 0; } return off;
  }
  /** Tear a region off and throw it. */
  tear(name, dir, force = 6) {
    const g = this.g, c = this.rig.gore?.sever(name); if (!c) return false; for (const a of this.rig.armor || []) if (a.region === name) { a.off = true; } const v = new V().copy(dir || UP).multiplyScalar(force * rand(0.7, 1.2)).add(_a.set(rand(-2, 2), rand(2.5, 6), rand(-2, 2))); if (c.mesh) { detachMaterials(c.mesh); g.fx.limb?.(c, v, rand(5, 14)); } if (c.stump) g.fx.spurt?.(c.stump, this.dead ? 1.6 : 3.2); g.fx.blood(c.point, _a.copy(dir || UP).setY(0.7), this.heavy ? 4 : 2.6); g.audio.sfx(name === 'head' ? 'headPop' : 'limbOff', { pos: c.point }); this.tears = (this.tears || 0) + 1; g.player.stats.limbs = (g.player.stats.limbs || 0) + 1; return true;
  }
  /** Lost legs slow it to a crawl, and attacks that need a missing part are off the table. */
  _crippled() { const cut = this.rig.gore?.cut; if (!cut?.size) return; let legs = 0; for (const n of cut) if (/^leg|^hind/i.test(n)) legs++; this.limp = legs ? 1 : 0; this.crawl = legs ? (legs > 1 ? 0.22 : 0.42) : 1; }
  lost(re) { const cut = this.rig.gore?.cut; if (cut) for (const n of cut) if (re.test(n)) return true; return false; }
  /** A pellet hit a corpse. */
  corpseHit(point, dir, h) { const g = this.g, G = this.rig.gore; g.fx.blood(point, _a.copy(dir).setY(0.4), 0.5); if (!G) return; G.wound(h.bone, point, rand(0.06, 0.11)); const r = G.hurt(h.region, 16); if (r) this.tear(r, dir, 5); }
  /** Held still by a finisher: only the animation runs. */
  hold(action, dur) { this.release(); this.state = 'held'; this.action = action; this.at = 0; this.ad = dur; this.stun = 0; this.dazed = 0; this.vel.set(0, 0, 0); this.wish.set(0, 0, 0); this.kb.set(0, 0, 0); this.telegraph = 0; }
  /** Knock a small enemy off its feet and into the air. It takes damage on landing and gets up dazed. */
  launch(dir, f, up) { if (this.heavy || this.fly || this.dead) return; this.stagger(0.9); this.launched = true; this.grounded = false; this.vy = up; this.vel.set(dir.x * f, 0, dir.z * f); }
  interrupt(action, dur) { this.release(); this.start(action, dur, 'stunned'); this.telegraph = 0; this.vy = Math.min(this.vy, 0); }
  stagger(d) { if (this.dead || d <= 0) return; this.stun = Math.max(this.stun, d); this.interrupt('stagger', d); }
  parried(perfect) { this.stagger(perfect ? 2.6 : 1.8); this.damage(perfect ? 60 : 30, { dir: this.g.player.fwd, point: this.aimPoint(new V()), type: 'parried' }); }
  knock(dir, f) { if (this.dead) return; const k = f / (this.def.mass || 1); this.kb.x += dir.x * k; this.kb.z += dir.z * k; }
  die({ dir, point, part, type, dmg, close, off = [] }) {
    const g = this.g, G = this.rig.gore; this.dead = true; this.release(); this.dieDir = (dir || UP).clone(); this.state = 'dead'; this.st = 0; const P = g.player; P.stats.kills++; this.pinned = null; this.aimPoint(_b); const at = _b.clone(), fin = type === 'finish' || type === 'execute';
    const burst = !this.boss && !this.heavy && ((type === 'shot' && close && dmg > this.maxHp * 1.5) || type === 'execute' || (type === 'charge' && dmg > this.maxHp * 2)), thrown = !this.heavy && type === 'shot' && dmg > this.maxHp * 0.6;
    g.audio.sfx('kill', { pos: this.pos, vol: 0.6 }); if (part !== 'head' || !off.length) g.audio.sfx(this.def.sfx.death, { pos: this.pos }); const low = P.hp < 45; g.pickups.burst(at, 'health', (fin ? 5 : Math.random() < 0.35 ? 1 : 0) + (low ? 2 : 0) + (this.heavy ? 5 : 0)); if (this.heavy || fin) g.pickups.burst(at, 'armor', this.heavy ? 6 : 2);
    if (burst) { g.audio.sfx('bodyBurst', { pos: this.pos }); const f = _a.copy(this.dieDir).setY(0).normalize().clone(); if (G) for (const n of Object.keys(G.regions)) if (!G.cut.has(n) && Math.random() < 0.75) this.tear(n, _a.copy(f).add(_d.set(rand(-0.8, 0.8), rand(0, 0.6), rand(-0.8, 0.8))).normalize().clone(), rand(5, 10)); if (g.fx.burst) g.fx.burst(at, f, clamp(dmg / this.maxHp, 1, 2.5), this.rig); else g.fx.gibBurst(at, f, this.rig.gibs || [], 1.1, 6); if (at.distanceTo(P.eye) < 4) g.bloody(0.7); this.remove(); g.hitstop(0.04); }
    else { if (G && !this.boss && !off.length && !fin && dmg > this.maxHp * 0.35) { const pick = Object.keys(G.regions).filter((n) => !G.cut.has(n) && (part === 'head' ? /head|jaw/.test(n) : !/head|torso/.test(n))); if (pick.length) this.tear(pick[(Math.random() * pick.length) | 0], this.dieDir, 6); } this.p.deathKind = thrown ? 'launch' : ['back', 'spin', 'collapse'][(Math.random() * 3) | 0]; if (thrown) this.toss = { x: this.dieDir.x * 11, z: this.dieDir.z * 11, y: 4.5 }; this.action = 'death'; this.at = 0; this.ad = this.def.deathTime || 1.3; g.fx.blood(at, _a.copy(this.dieDir).setY(0.5), 3); if (this.heavy) { g.hitstop(0.1); P.shake(0.4); } g.after(this.ad, () => !this.gone && g.fx.pool?.(this.pos, this.radius * 1.6)); }
    P.addCombo(); g.tally(); g.emit('kill', { enemy: this, type });
  }
  remove() { if (this.gone) return; this.gone = true; this.release(); this.g.E.scene.remove(this.rig.root); this.rig.dispose?.(); }

  /** Shared per-frame update: brain, movement, animation, material feedback. */
  update(dt) {
    const g = this.g, P = g.player, p = this.p; this.st += dt; this.sayT -= dt; if (!this.dead && this.active && this.state === 'move' && (this.idleT -= dt) <= 0) { this.idleT = rand(5, 12) * (this.heavy ? 0.8 : 1); if (this.dist < 40 && this.sayT <= 0) { this.sayT = 1; g.audio.sfx(`${this.type}Idle`, { pos: this.pos }); } } this.flash = Math.max(0, this.flash - dt * 7); this.hurt = Math.max(0, this.hurt - dt * 3.2);
    if (this.dead) { this.at += dt; if (this.toss) { const t = this.toss, n = g.nav; t.y -= 24 * dt; const nx = this.pos.x + t.x * dt, nz = this.pos.z + t.z * dt; if (n.walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; } else { t.x *= -0.2; t.z *= -0.2; g.fx.blood(this.pos, UP, 2); } this.pos.y += t.y * dt; const gr = g.phys.ground(this.pos.x, this.pos.y + 1, this.pos.z, 12), y = gr ? gr.y : this.pos.y; if (this.pos.y <= y) { this.pos.y = y; t.y = 0; t.x *= Math.exp(-7 * dt); t.z *= Math.exp(-7 * dt); if (Math.abs(t.x) + Math.abs(t.z) < 0.4) this.toss = null; } } const k = this.at / this.ad; if (this.fly && this.vyDead === undefined) this.vyDead = 0; if (this.fly) { this.vyDead -= 18 * dt; const gr = g.phys.ground(this.pos.x, this.pos.y + 1, this.pos.z, 80), y = gr ? gr.y + 0.4 : -50; this.pos.y = Math.max(y, this.pos.y + this.vyDead * dt); } if (this.at > this.ad + (this.rush ? 0 : this.heavy ? 60 : 24)) { this.sink = (this.sink || 0) + dt; this.pos.y -= dt * this.height * 0.16; if (this.sink > 5) return this.remove(); } if (!this.flat && this.at > this.ad + 0.4 && !this.toss && !this.boss) { this.flat = true; /* a settled body needs no cast shadow; screen-space shading still grounds it */ this.rig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; }); /* at most 12 settled bodies: the oldest sinks away */ const old = g.enemies.list.filter((e) => e.flat && !e.sink && !e.boss); if (old.length > 12) { const e = old.sort((a, b) => b.at - b.ad - (a.at - a.ad))[0]; e.at = Math.max(e.at, e.ad + 61); } } if (this.at > this.ad + 0.4 && !this.toss && !this.sink && (this.still = (this.still || 0) + 1) % 30) return; Object.assign(p, { action: 'death', t: clamp(k), speed: 0, strafe: 0, turn: 0, telegraph: 0, stun: 0 }); this._pose(dt); return; }
    this.losT -= dt; if (this.losT <= 0) { this.losT = 0.18 + rand(0, 0.08); this.los = g.phys.clear(this.aimPoint(_a), P.eye); this.seen = this.los ? 0 : this.seen + 0.2; }
    if (this.dazed > 0) this.dazed -= dt; if (this.stun > 0) { this.stun -= dt; this.wish.set(0, 0, 0); if (this.stun <= 0 && this.state === 'stunned') this.end(0.5); }
    if (this.action) { this.at += dt; } this.dist = this.distTo(P.pos); this.toYaw = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z); if (this.state === 'spawn') this._spawnIn(dt); else if (this.state === 'held') { this.at -= dt; this.wish.set(0, 0, 0); } else if (this.pinned) this.wish.set(0, 0, 0); else if (this.state !== 'stunned') { this.brain(dt); if (this.crawl < 1) { this.wish.multiplyScalar(this.crawl); const l = this.wish.length(), m = this.heavy ? 9 : this.crawl < 0.3 ? 1.9 : 2.8; if (l > m) this.wish.multiplyScalar(m / l); } }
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
    const { x, z } = this.pos, can = (nx, nz) => n.canStep(x, z, nx, nz, this.big) && !g.phys.gateBlocks(x, z, nx, nz, this.radius * 0.7); if (can(x + mx, z + mz)) { this.pos.x += mx; this.pos.z += mz; } else if (can(x + mx, z)) { this.pos.x += mx; this.blockedT = 0.2; } else if (can(x, z + mz)) { this.pos.z += mz; this.blockedT = 0.2; } else { this.blockedT = 0.3; this.hitWall = true; }
    const gr = g.phys.ground(this.pos.x, this.pos.y + 1.1, this.pos.z, this.grounded ? 3 : 60); const gy = gr ? gr.y : this.grounded ? this.pos.y : -60; if (this.grounded) { if (this.pos.y - gy > 0.9) { this.grounded = false; this.vy = 0; } else this.pos.y = damp(this.pos.y, gy, 22, dt); } else { this.vy -= 25 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= gy) { this.pos.y = gy; this.grounded = true; this.vy = 0; if (this.launched) { this.launched = false; this.vel.multiplyScalar(0.3); this.g.fx.smoke(this.pos, 3, { size: 0.7, a: 0.3 }); this.stagger(0.8); this.damage(18, { dir: UP, point: this.pos, type: 'grind' }); } this.onLand?.(); } else if (this.pos.y < -30) { this.hp = 0; this.remove(); this.dead = true; } }
  }
  _feed(dt) {
    const p = this.p, s = Math.sin(this.yaw), c = Math.cos(this.yaw), P = this.g.player; p.speed = this.vel.x * s + this.vel.z * c; p.strafe = this.vel.x * c - this.vel.z * s; p.turn = this.turn; this.turn *= 0.8; p.grounded = this.grounded; p.action = this.action; p.t = this.action ? clamp(this.at / this.ad) : 0; p.hurt = this.hurt; p.hurtSide = this.hurtSide; p.stun = clamp(this.stun); p.telegraph = this.telegraph; p.airborne = !!this.launched; p.limp = this.limp || 0; p.dazed = this.dazed > 0 ? 1 : 0; p.aimYaw = damp(p.aimYaw, clamp(wrapAngle(this.toYaw - this.yaw), -1.1, 1.1), 7, dt); p.aimPitch = damp(p.aimPitch, clamp(Math.atan2(P.eye.y - (this.pos.y + this.height * 0.8), Math.max(this.dist, 1)), -0.7, 0.7), 7, dt);
  }
  /** Attacks the shield cannot turn: the body heats orange until the blow lands. (Cyan is kept for what can be parried.) */
  _warn() { if (!(this.heavy || this.action === 'spray') || this.state !== 'attack' || !HOT.has(this.action)) return 0; const m = this.rig.marks[this.action] ?? 0.45, t = this.at / this.ad; return t < m ? clamp(t / (m * 0.5)) * (0.62 + 0.2 * Math.sin(this.g.E.time * 20)) : Math.max(0, 0.6 - (t - m) * 5); }
  _pose(dt) { const r = this.rig.root; r.position.copy(this.pos); r.rotation.y = this.yaw; if (this.bank !== undefined) { r.rotation.order = 'YXZ'; r.rotation.x = this.pitch || 0; r.rotation.z = this.bank; } this.p.time = this.g.E.time + this.phase; this.rig.update(dt, this.p); const f = this.flash * (this.heavy ? 0.26 : 0.5), h = Math.max(this.heat, this._warn()), dz = this.dazed > 0 ? 0.1 + 0.1 * Math.sin(this.g.E.time * 11) : 0; for (const m of this.rig.mats) { const u = m.userData.u; if (u) { u.uFlash.value = f + dz; if (!this.dead) u.uHeat.value = h; } } }
}

export class Enemies {
  constructor(g) { this.g = g; this.list = []; this.tokens = { melee: 0, ranged: 0, heavy: 0, swarm: 0 }; this.limits = { melee: 2, ranged: 2, heavy: 1, swarm: 4 }; this.frame = 0; this.eyes = new FarEyes(g.E.scene); }
  get alive() { let n = 0; for (const e of this.list) if (!e.dead) n++; return n; }
  add(e) { this.list.push(e); return e; }
  raycast(o, d, max, skip, corpses = false) { let best = null; for (const e of this.list) { if (e.dead !== corpses || !e.active || e.gone || skip?.includes(e)) continue; const h = e.ray(o, d, best ? best.dist : max); if (h) best = { ...h, enemy: e }; } return best; }
  clear() { this.g.audio.crowd?.(0); for (const e of this.list) e.remove(); this.list.length = 0; this.tokens = { melee: 0, ranged: 0, heavy: 0, swarm: 0 }; }
  update(dt) { this.frame++; const P = this.g.player.pos; this.eyes.update(this.list, this.g.E.camera.position); if (this.frame % 20 === 0) { let n = 0; _b.set(0, 0, 0); for (const e of this.list) if (!e.dead && !e.heavy) { n++; _b.add(e.pos); } this.g.audio.crowd?.(n, n ? _b.divideScalar(n) : undefined); } const near = this.list.length > 14 ? 9.5 : 13; /* a big crowd gets its simpler shapes sooner */ for (const e of this.list) { const d = e.distTo(P); e.rig.setLod?.(d < near ? 0 : d < near * 2.3 ? 1 : 2); e.update(dt); } { let n = 0; for (let i = this.list.length - 1; i >= 0; i--) { const e = this.list[i]; if (e.dead && !e.gone && !e.heavy && ++n > 16) e.rush = true; } } for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].gone) this.list.splice(i, 1); }
}
