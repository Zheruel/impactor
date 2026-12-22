// Finishers: a dazed enemy is grabbed and torn apart in the first person. Shared timing (t 0..1): grab .18, main blow .5, rip .72. See docs/WAR.md.
import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/util.js';
const V = THREE.Vector3, _a = new V(), _d = new V(), UP = new V(0, 1, 0);
/** dur, region torn off per variant (first one that still exists), blast = the body bursts instead, gun = shots fired at these t. */
export const FIN = {
  thrall: { dur: 0.8, tear: [['head'], []], blast: [false, true] }, raptor: { dur: 0.95, tear: [['jaw', 'head'], ['head']] }, spitter: { dur: 1, tear: [['head'], ['head']], gun: [[0.66], []] },
  warhorn: { dur: 1.35, tear: [['armR', 'maul', 'armL'], ['hornL', 'hornR', 'head']] }, anky: { dur: 1.4, tear: [['head'], ['tail', 'head']], gun: [[0.68], [0.68]] }, behemoth: { dur: 2.2, tear: [['hornL', 'hornR'], ['hornR', 'hornL']], gun: [[0.52, 0.7], [0.52, 0.7]] },
};
export class Finisher {
  constructor(P, e) {
    const g = P.g, F = FIN[e.type] || FIN.raptor; Object.assign(this, { P, g, e, F, v: (g.finN = (g.finN || 0) + 1) % 2, t: 0, fired: 0 }); this.dur = F.dur; const f = e.rig.finish; this.dist = f?.dist ?? e.radius + 1.3; this.point = f?.point || null; this.height = f?.height ?? e.height * 0.7; if (P.shieldOut) P.recall(); // the arm needs its shield back
   
    _d.subVectors(P.pos, e.pos).setY(0); if (_d.lengthSq() < 0.01) _d.copy(P.fwd).negate().setY(0); this.dir = _d.normalize().clone(); this.from = P.pos.clone(); this.to = e.pos.clone().addScaledVector(this.dir, this.dist); if (!g.nav.walkable(this.to.x, this.to.z)) this.to.copy(P.pos); const gr = g.phys.ground(this.to.x, Math.max(P.pos.y, e.pos.y) + 1.5, this.to.z, 6); this.to.y = gr ? gr.y : P.pos.y;
    e.hold(`finish${this.v}`, this.dur); this.yaw0 = Math.atan2(this.dir.x, this.dir.z); P.vel.set(0, 0, 0); P.invuln = this.dur + 0.5; P.blocking = false; g.weapons.cancelReload(); g.vm.finisher?.(e.type, this.v); g.audio.sfx('finGrab', { pos: e.pos }); g.audio.duck(0.25, this.dur); g.ui.prompt(null);
  }
  mark(t, bit) { if (this.t >= t && !(this.fired & bit)) { this.fired |= bit; return true; } return false; }
  aim(out) { if (this.point) return this.point.getWorldPosition(out); return out.copy(this.e.pos).setY(this.e.pos.y + this.height); }
  /** Rip off the part this creature names for this finisher, or the first one left from the table. */
  tear(v, out) { const e = this.e, own = e.rig.finish?.regions?.[v], list = own === null ? [] : [own, ...(this.F.tear[v] || [])], n = list.find((r) => r && e.rig.gore?.regions[r] && !e.rig.gore.cut.has(r)); if (n) e.tear(n, _d.copy(out).negate().setY(0.8).normalize(), 7); }
  /** Returns true when it is over. */
  update(dt) {
    const { P, g, e, F, v } = this; this.t = Math.min(1, this.t + dt / this.dur); const t = this.t, k = clamp(t / 0.16), s = k * k * (3 - 2 * k); P.pos.lerpVectors(this.from, this.to, s); P.grounded = true; if (!e.gone) { e.at = t * this.dur; e.yaw = dampAngle(e.yaw, this.yaw0, 18, dt); }
    this.aim(_a); _d.subVectors(_a, P.eye); P.yaw = dampAngle(P.yaw, Math.atan2(-_d.x, -_d.z), 16, dt); P.pitch = damp(P.pitch, clamp(Math.atan2(_d.y, Math.hypot(_d.x, _d.z)), -1.1, 1.1), 14, dt); const at = _a.clone(), out = this.dir;
    if (this.mark(0.16, 1)) { P.shake(0.25); P.kickV -= 0.8; g.hitstop(0.03); g.fx.blood(at, out, 0.7); }
    for (const [i, q] of (F.gun?.[v] || []).entries()) if (this.mark(q, 16 << i)) { g.audio.sfx('finGun', { pos: at }); g.fx.light(at, [4, 1.7, 0.5], 90, 0.1, 18); g.fx.blood(at, _d.copy(out).negate().setY(0.4), 4); P.shake(0.5); P.kickV += 2.5; g.hitstop(0.05); }
    if (this.mark(0.5, 2)) { g.audio.sfx('finHit', { pos: at }); g.fx.blood(at, _d.copy(out).setY(0.3), 3.5); P.shake(e.heavy ? 0.8 : 0.55); P.fovKick = -7; g.hitstop(e.heavy ? 0.11 : 0.07); g.bloody(0.35); e.rig.gore?.blood(0.6); }
    const early = e.rig.finish?.early; if (early && early.v === v && this.mark(early.t ?? 0.5, 8)) { if (e.rig.gore?.regions[early.region] && !e.rig.gore.cut.has(early.region)) e.tear(early.region, _d.copy(out).setY(0.5).normalize(), 6); g.fx.blood(at, out, 3); }
    if (this.mark(0.72, 4)) { g.audio.sfx('finRip', { pos: at }); P.shake(0.5); P.kickV += 1.4; g.hitstop(0.05); g.slowmo(0.4, 0.22); g.bloody(0.6); this.tear(v, out); g.fx.blood(at, UP, 4);
      if (F.blast?.[v]) e.damage(9999, { dir: _d.copy(out).negate().clone(), point: at, type: 'execute' }); }
    if (t < 1) return false; if (!e.dead) { if (e.heavy && e.hp > e.maxHp * 0.35 && e.type === 'behemoth') e.gored(); else e.damage(99999, { dir: _d.copy(out).negate().clone(), point: at, type: 'finish' }); }
    P.vel.copy(out).multiplyScalar(e.heavy ? 6 : 2.5); P.invuln = 0.6; P.heal(e.heavy ? 40 : 18); P.addArmor(e.heavy ? 30 : 8); g.weapons.load(); g.combat.radial(P.pos, 5, 8, { type: 'parry', knock: 9 }); P.stats.finishers = (P.stats.finishers || 0) + 1; g.emit('finisher', e.type); return true;
  }
}
