// Weapon rules. The look of each weapon lives in src/weapons.
import * as THREE from 'three';
import { clamp, damp, rand } from '../core/util.js';
const V = THREE.Vector3, _o = new V(), _d = new V(), _u = new V(), _m = new V(), _e = new V(), UP = new V(0, 1, 0);
export const W = {
  jawbreaker: { ammo: 'shells', use: 1, cd: 0.82, pellets: 16, dmg: 11, spread: 0.062, range: 60, near: 9, far: 30, kick: 4.6, shake: 0.42 },
  ribcage: { ammo: 'spikes', use: 1, cd: 0.072, pellets: 1, dmg: 15, spread: 0.017, range: 90, near: 30, far: 80, kick: 0.5, shake: 0.07 },
  extinction: { ammo: 'meteor', use: 1, cd: 1.3, kick: 3, shake: 0.4 },
};
const ORDER = ['jawbreaker', 'ribcage', 'extinction'];
export class Weapons {
  constructor(g) { this.g = g; this.max = { shells: 40, spikes: 300 }; this.reset(); }
  reset() { this.owned = { jawbreaker: true, ribcage: false, extinction: false }; this.ammo = { shells: 24, spikes: 0 }; this.id = 'jawbreaker'; this.prev = 'jawbreaker'; this.cd = 0; this.spin = 0; this.spread = 0; this.busy = 0; this.g.vm?.switchTo('jawbreaker'); }
  give(id) { const first = !this.owned[id]; this.owned[id] = true; if (id === 'ribcage') this.ammo.spikes = Math.min(this.max.spikes, this.ammo.spikes + 150); if (id === 'extinction') this.g.player.meteor = 1; if (first && id !== 'extinction') this.select(id); }
  add(type, n) { this.ammo[type] = Math.min(this.max[type], this.ammo[type] + n); }
  refund(k) { this.add('shells', k); if (this.owned.ribcage) this.add('spikes', k * 8); }
  select(id) { if (!this.owned[id] || id === this.id || this.busy > 0.2) return; if (id === 'extinction' && this.g.player.meteor < 1) { this.g.audio.sfx('dryFire'); this.g.emit('meteorEmpty'); return; } this.prev = this.id === 'extinction' ? 'jawbreaker' : this.id; this.id = id; this.busy = this.g.vm.switchTo(id) || 0.3; this.g.audio.sfx('switch'); }
  update(dt) {
    const g = this.g, I = g.input, P = g.player; this.cd -= dt; this.busy = Math.max(0, this.busy - dt); this.spread = damp(this.spread, 0, 7, dt); if (P.dead) return; if (this.ammo.shells < 4 && (this.trickle = (this.trickle || 0) + dt) > 2.2) { this.trickle = 0; this.ammo.shells++; }
    for (let i = 0; i < 3; i++) if (I.hit(`w${i + 1}`, 0.2)) this.select(ORDER[i]); if (I.wheel) { const own = ORDER.filter((x) => this.owned[x] && (x !== 'extinction' || P.meteor >= 1)); const s = Math.sign(I.wheel); I.wheel = 0; if (own.length > 1) this.select(own[(own.indexOf(this.id) + s + own.length) % own.length]); }
    const w = W[this.id], hold = I.held('fire') && !P.blocking && !P.charge && this.busy <= 0; this.spin = damp(this.spin, this.id === 'ribcage' && hold && this.ammo.spikes > 0 ? 1 : 0, hold ? 9 : 4, dt); if (this.id === 'ribcage' !== this._sp || (this.spin > 0.05) !== this._on) { this._sp = this.id === 'ribcage'; this._on = this.spin > 0.05; g.audio.loop('chainSpin', this._sp && this._on); }
    const click = I.pressed.fire !== undefined && I.now - I.pressed.fire < 0.2; if ((hold || (click && !P.blocking && this.busy <= 0)) && this.cd <= 0) { if (this.id === 'ribcage' && this.spin < 0.55) return; delete I.pressed.fire; this.fire(w); }
  }
  fire(w) {
    const g = this.g, P = g.player; if (this.id === 'extinction') { if (P.meteor < 1) return this.select(this.prev); this.cd = w.cd; return this.meteor(w); }
    if (this.ammo[w.ammo] < w.use) { this.cd = 0.35; g.audio.sfx('dryFire'); const alt = this.id === 'jawbreaker' ? 'ribcage' : 'jawbreaker'; if (this.owned[alt] && this.ammo[W[alt].ammo] > 0) this.select(alt); return; }
    this.ammo[w.ammo] -= w.use; this.cd = w.cd; g.vm.fire(this.id); P.kickV += w.kick * (this.id === 'ribcage' ? rand(0.5, 1.2) : 1) * 0.55; P.shake(w.shake); P.stats.shots++; const shot = this.id === 'jawbreaker'; if (shot) { P.fovKick = 5; g.audio.sfx('shotgun'); g.after(0.18, () => g.audio.sfx('shotgunRack')); P.vel.addScaledVector(P.fwd, -1.6); } else g.audio.sfx('spikeFire', { rate: rand(0.95, 1.06) }); this.spread = Math.min(1, this.spread + (shot ? 1 : 0.13));
    const cam = g.E.camera; _o.copy(P.eye); g.muzzleWorld(_m); g.fx.light(_m, [4, 1.7, 0.5], shot ? 70 : 24, shot ? 0.12 : 0.05, shot ? 18 : 10); const r = P.right; _u.crossVectors(r, P.fwd).normalize(); const hits = new Map(); let any = false; cam.updateMatrixWorld();
    for (let i = 0; i < w.pellets; i++) {
      let sx, sy; if (shot) { const q = i % 4, a = rand(0, 6.28), k = Math.sqrt(Math.random()) * w.spread * 0.62; sx = Math.cos(a) * k + (q % 2 ? 1 : -1) * w.spread * 0.42; sy = Math.sin(a) * k * 0.75 + (q < 2 ? 1 : -1) * w.spread * 0.26; } else { const k = w.spread * (0.4 + this.spread * 1.5); sx = rand(-k, k); sy = rand(-k, k); }
      _d.copy(P.fwd).addScaledVector(r, sx).addScaledVector(_u, sy).normalize(); const wall = g.phys.raycast(_o, _d, w.range), lim = wall ? wall.dist : w.range, h = g.enemies.raycast(_o, _d, lim); const dist = h ? h.dist : lim; _e.copy(_o).addScaledVector(_d, dist); if (!shot || i % 2 === 0) g.fx.tracer(_m, _e, shot ? [4, 1.7, 0.45] : [3.6, 2.7, 1.5], shot ? 0.018 : 0.026, shot ? 0.07 : 0.06);
      if (h) { any = true; const fall = 1 - 0.75 * clamp((dist - w.near) / (w.far - w.near)); const mul = h.part === 'head' ? 1.7 : h.part === 'weak' ? 2.6 : 1; const k = hits.get(h.enemy) || { dmg: 0, n: 0, part: h.part, point: _e.clone() }; k.dmg += w.dmg * fall * mul; k.n++; if (h.part === 'head' || h.part === 'weak') k.part = h.part; hits.set(h.enemy, k); } else if (wall) { g.fx.spark(wall.point, wall.normal, shot ? 3 : 5, { speed: 6, life: 0.3, size: 0.014 }); if (i % 3 === 0) { g.fx.decal(wall.point, wall.normal, shot ? 0.3 : 0.24, 1); g.fx.smoke(wall.point, 1, { size: 0.35, spread: 0.05, a: 0.4, life: 0.7 }); } }
    }
    if (any) P.stats.hits++; for (const [e, k] of hits) { e.damage(k.dmg, { dir: P.fwd, point: k.point, part: k.part, type: shot ? 'shot' : 'spike', close: _o.distanceTo(k.point) < 7 }); if (shot && !e.heavy) e.knock(P.fwd, Math.min(k.n, 12) * 1.1); }
  }
  meteor(w) { const g = this.g, P = g.player; g.vm.fire('extinction'); P.meteor = 0; g.audio.sfx('meteorCall'); const wall = g.phys.raycast(P.eye, P.fwd, 70), p = wall ? wall.point.clone() : P.eye.clone().addScaledVector(P.fwd, 45); const gr = g.phys.ground(p.x, p.y + 1.5, p.z, 60); if (gr) p.y = gr.y; g.after(0.4, () => { P.shake(0.35); g.combat.callMeteor(p); }); g.after(1.0, () => { if (this.id === 'extinction') { this.busy = 0; this.select(this.owned[this.prev] ? this.prev : 'jawbreaker'); } }); }
}
