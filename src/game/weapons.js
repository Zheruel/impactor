// Gravemaker rules: one shotgun. Every pellet is traced, opens its own wound and counts against the body part it hits. The look lives in src/weapons2.
import * as THREE from 'three';
import { clamp, damp, rand } from '../core/util.js';
const V = THREE.Vector3, _o = new V(), _d = new V(), _u = new V(), _m = new V(), _e = new V(), _p = new V(), FIRE = [4, 1.7, 0.5];
export const GUN = { mag: 6, cd: 0.78, pellets: 18, dmg: 13, spread: 0.085, range: 70, near: 8, far: 34, kick: 5.4, shake: 0.5 };
export class Weapons {
  constructor(g) { this.g = g; this.reset(); }
  reset() { this.id = 'gravemaker'; this.mag = GUN.mag; this.cd = 0; this.spread = 0; this.busy = 0; this.rl = null; this.idle = 0; this.g.vm?.switchTo?.('gravemaker'); }
  get T() { return this.g.vm.timing || {}; }
  /** Finishers and kills by hand load the gun. */
  load(n = GUN.mag) { const k = this.mag; this.mag = Math.min(GUN.mag, this.mag + n); if (this.mag !== k) { this.rl = null; this.g.vm.cancelReload?.(); this.g.audio.sfx('shellIn', { vol: 0.7 }); } }
  refund(n) { this.load(Math.ceil(n / 2)); }
  startReload() { if (this.rl || this.mag >= GUN.mag || this.cd > 0.25) return; const T = this.T; this.rl = { t: T.reloadStart ?? 0.35, n: GUN.mag - this.mag }; this.g.vm.reload?.(this.rl.n); this.g.audio.sfx('reloadStart'); }
  cancelReload() { if (!this.rl) return; this.rl = null; this.g.vm.cancelReload?.(); this.cd = Math.max(this.cd, 0.12); }
  update(dt) {
    const g = this.g, I = g.input, P = g.player; this.cd -= dt; this.busy = Math.max(0, this.busy - dt); this.spread = damp(this.spread, 0, 6, dt); if (P.dead || P.finish) return; I.wheel = 0;
    if (P.blocking || P.charge) this.cancelReload(); if (I.hit('reload', 0.2)) this.startReload();
    if (this.rl) { this.rl.t -= dt; if (this.rl.t <= 0) { const T = this.T; if (this.mag < GUN.mag) { this.mag++; g.audio.sfx('shellIn'); this.rl.t = T.reloadEach ?? 0.42; if (this.mag >= GUN.mag) this.rl.t = T.reloadEnd ?? 0.3; } else { this.rl = null; g.audio.sfx('reloadEnd'); } } }
    this.idle = I.held('fire') ? 0 : this.idle + dt; if (!this.rl && this.mag < GUN.mag && this.idle > 1.6 && !P.blocking && this.cd <= 0) this.startReload();
    const hold = I.held('fire') && !P.blocking && !P.charge && this.busy <= 0, click = I.pressed.fire !== undefined && I.now - I.pressed.fire < 0.2;
    if ((hold || (click && !P.blocking && this.busy <= 0)) && this.cd <= 0) { delete I.pressed.fire; if (this.mag <= 0) { if (!this.rl) { g.audio.sfx('dryFire'); this.startReload(); } return; } this.cancelReload(); this.fire(); }
  }
  fire() {
    const g = this.g, P = g.player, w = GUN, T = this.T, fury = P.fury > 0; this.mag--; this.cd = T.fireInterval ?? w.cd; g.vm.fire('gravemaker'); P.kickV += w.kick * 0.6; P.shake(w.shake); P.fovKick = 6; P.stats.shots++; this.spread = 1; P.vel.addScaledVector(P.fwd, -2.2);
    g.audio.sfx('shotgun'); g.after(T.leverAt ?? 0.3, () => g.audio.sfx('shotgunLever')); g.after((T.shellAt ?? 0.4) + 0.45, () => g.audio.sfx('shellDrop', { vol: 0.6 }));
    _o.copy(P.eye); g.muzzleWorld(_m); g.fx.light(_e.copy(P.eye).addScaledVector(P.fwd, 1.1).setY(P.eye.y + 1), FIRE, 95, 0.09, 24); g.fx.muzzle?.(_m, P.fwd); if (fury) { P.fury = 0; P.shake(0.4); P.kickV += 2; g.audio.sfx('explosion', { vol: 0.7 }); g.fx.light(_e, FIRE, 180, 0.2, 32); for (let j = 0; j < 9; j++) g.fx.flame(_e.copy(_o).addScaledVector(P.fwd, 2 + j * 1.3), 3, { size: 0.5 + j * 0.13, spread: 0.2 + j * 0.13, up: 1.5, life: 0.5 }); }
    const r = P.right; _u.crossVectors(r, P.fwd).normalize(); g.E.camera.updateMatrixWorld(); const hits = new Map(); let any = false;
    const note = (h, dist, k) => { let q = hits.get(h.enemy); if (!q) hits.set(h.enemy, (q = { dmg: 0, n: 0, part: h.part, point: _o.clone().addScaledVector(_d, dist), pellets: [] })); q.dmg += k; q.n++; if (h.part === 'head' || h.part === 'weak') q.part = h.part; q.pellets.push({ point: _o.clone().addScaledVector(_d, dist), bone: h.bone, region: h.region, dmg: k }); };
    for (let i = 0; i < w.pellets; i++) {
      const a = i * 2.39996 + rand(-0.3, 0.3), k = Math.sqrt((i + 0.4) / w.pellets) * w.spread * rand(0.8, 1.12); _d.copy(P.fwd).addScaledVector(r, Math.cos(a) * k * 1.8).addScaledVector(_u, Math.sin(a) * k * 0.75).normalize();
      let wall = g.phys.raycast(_o, _d, w.range), lim = wall ? wall.dist : w.range; const tt = g.combat.totemRay(_o, _d, lim + 0.6); if (tt !== null) { lim = Math.min(lim, tt); wall = { dist: lim, point: _o.clone().addScaledVector(_d, lim), normal: _d.clone().negate() }; } let from = 0, power = 1, h = g.enemies.raycast(_o, _d, lim); const seen = [];
      for (let j = 0; j < 3 && h; j++) { const dist = from + h.dist, fall = 1 - 0.72 * clamp((dist - w.near) / (w.far - w.near)), mul = h.part === 'head' ? 1.6 : h.part === 'weak' ? 2.2 : 1; any = true; note(h, dist, w.dmg * fall * mul * power); if (!h.enemy.def.small) { h = null; from = -1; break; } power *= 0.75; seen.push(h.enemy); from = dist + 0.05; _p.copy(_o).addScaledVector(_d, from); h = g.enemies.raycast(_p, _d, lim - from, seen); }
      if (from >= 0) { const c = g.enemies.raycast(_o, _d, lim, null, true); if (c) c.enemy.corpseHit(_e.copy(_o).addScaledVector(_d, c.dist).clone(), _d, c); else if (wall) { g.combat.prop(wall.point, w.dmg, _d); g.fx.impact(wall.point, wall.normal, { surface: g.world.surface?.(wall.point, wall.normal), mark: true }); } }
      if (i % 4 === 0) g.fx.tracer(_m, _e.copy(_o).addScaledVector(_d, Math.min(lim, 40)), FIRE, 0.012, 0.05);
    }
    if (any) P.stats.hits++; let killed = 0;
    for (const [e, k] of hits) { if (fury) { k.dmg *= 2; for (const q of k.pellets) q.dmg *= 2; } const close = _o.distanceTo(k.point); e.damage(k.dmg, { dir: P.fwd, point: k.point, part: k.part, type: 'shot', close: close < 6, pellets: k.pellets }); if (e.dead) { killed++; if (close < 3.2) g.bloody(0.5 * (1 - close / 4)); } else if (!e.heavy) { if (k.n >= 7 && close < 8) e.launch(_d.copy(P.fwd).setY(0).normalize(), 10, 5.5); else e.knock(P.fwd, Math.min(k.n, 12) * 1.4); } }
    if (killed) { g.hitstop(0.035 + 0.02 * Math.min(killed, 4)); P.shake(0.14 * killed); } else if (any) g.hitstop(0.02);
  }
}
