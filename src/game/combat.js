// Cross-cutting combat helpers: area damage, soft targeting, meteor strike.
import * as THREE from 'three';
import { clamp, rand } from '../core/util.js';
import { painted } from '../render/materials.js';
import { shard } from '../sculpt/parts.js';
const V = THREE.Vector3, _d = new V(), _p = new V(), UP = new V(0, 1, 0);
export class Combat {
  constructor(g) { this.g = g; this.meteors = []; this.rock = new THREE.Mesh(shard([1.7, 1.7, 2], { seed: 9, detail: 2, rough: 0.3 }), painted({ tex: 'stone', color: 0x2a1a16, space: 'object', vertexColors: false, scale: 0.3, glow: { color: 0xff4a08, amount: 4 } })); }
  /** Damage everything within r. opts: { type, knock, skip } */
  radial(c, r, dmg, { type = 'blast', knock = 0, skip = null } = {}) { let n = 0; if (type !== 'parry') this.props(c, r * 0.6, dmg); for (const e of [...this.g.enemies.list]) { if (e.dead || e === skip) continue; e.aimPoint(_p); const l = Math.max(0, Math.hypot(_p.x - c.x, _p.z - c.z) - e.radius), dy = Math.abs(_p.y - c.y); if (l > r || dy > r + 2.5) continue; _d.set(_p.x - c.x, 0.3, _p.z - c.z).normalize(); const f = 1 - 0.6 * (l / r); e.damage(dmg * f, { dir: _d.clone(), point: _p.clone(), part: 'body', type }); if (knock) { if (knock * f > 6 && !e.heavy) e.launch(_d, knock * f * 0.9, 4 + knock * f * 0.3); else e.knock(_d, knock * f); } n++; } return n; }
  /** Best enemy near the aim ray. cone = tangent of the half angle. */
  softTarget(o, dir, range, cone, skip) { let best = null, bs = 1e9; for (const e of this.g.enemies.list) { if (e.dead || skip?.has(e) || !e.active) continue; e.aimPoint(_p); _d.subVectors(_p, o); const t = _d.dot(dir), l = _d.length(); if (l - e.radius > range || t < 0) continue; const off = Math.sqrt(Math.max(0, l * l - t * t)) - e.radius * 0.9; const ang = off / Math.max(t, 0.6); if (ang > cone) continue; const s = Math.max(0, ang) * 14 + l * 0.05; if (s < bs && this.g.phys.clear(o, _p)) { bs = s; best = e; } } return best; }
  /** A shot, blade or body hit the level at p: damage the prop standing there, if any. */
  prop(p, dmg, dir = null, reach = 0.45) { const l = this.g.world.breakables; if (!l) return false; for (const o of l) { if (o.broken || p.y < o.pos.y - 0.6 || p.y > o.pos.y + o.height + 0.6) continue; const dx = p.x - o.pos.x, dz = p.z - o.pos.z, r = o.radius + reach; if (dx * dx + dz * dz > r * r) continue; o.hp -= dmg; if (o.hp <= 0) this.smash(o, dir); return true; } return false; }
  /** Damage every prop within r of c. */
  props(c, r, dmg) { const l = this.g.world.breakables; if (!l) return 0; let n = 0; for (const o of l) { if (o.broken || Math.abs(o.pos.y - c.y) > r + 2) continue; if (Math.hypot(o.pos.x - c.x, o.pos.z - c.z) - o.radius > r) continue; o.hp -= dmg; if (o.hp <= 0) { this.smash(o); n++; } } return n; }
  /** Stand every broken prop up again and repair navigation. */
  resetProps() { const l = this.g.world.breakables?.filter((o) => o.broken) || []; if (!l.length) return; this.g.world.restoreBreakables(); for (const o of l) this.g.nav.patch(o.pos.x, o.pos.z, o.radius + 1.5); }
  smash(o) {
    const g = this.g; if (!o.break()) return; const big = o.kind === 'pillar', p = o.pos.clone().setY(o.pos.y + Math.min(o.height * 0.35, 1.8)), near = clamp(1 - p.distanceTo(g.player.pos) / 28); g.nav.patch(o.pos.x, o.pos.z, o.radius + 1.5); g.fx.smoke(p, big ? 20 : o.kind === 'idol' ? 12 : 4, { spread: o.radius + (big ? 1.6 : 0.4), size: big ? 2.6 : 1.1, up: 1.5, life: big ? 2 : 1 });
    g.audio.sfx(big ? 'pillarFall' : o.kind === 'urn' ? 'urnBreak' : 'shellBreak', { pos: p, vol: o.kind === 'urn' ? 1 : 0.9 }); g.player.shake(near * (big ? 0.5 : 0.12)); if (o.kind === 'urn') { g.pickups.burst(p, ['health', 'armor', 'shells'][(Math.random() * 3) | 0], 3); return; }
    if (big) this.radial(o.pos, 4.2, 90, { type: 'slam', knock: 14 }); g.pickups.burst(p, 'armor', 4);
  }
  /** Closest living enemy in sight of p. */
  nearest(p, range, skip) { let best = null, bd = range; for (const e of this.g.enemies.list) { if (e.dead || !e.active || skip?.has(e)) continue; e.aimPoint(_p); const l = _p.distanceTo(p) - e.radius; if (l < bd && this.g.phys.clear(p, _p)) { bd = l; best = e; } } return best; }
  callMeteor(p) { const m = this.rock.clone(); const from = p.clone().add(_d.set(rand(-14, 14), 62, -46)); m.position.copy(from); this.g.E.scene.add(m); this.meteors.push({ m, from, to: p.clone(), t: 0, d: 0.95 }); this.g.audio.sfx('meteorFall', { pos: p }); this.g.fx.wave(p, 10, [4, 0.6, 0.1], 0.95); }
  clear() { for (const k of this.meteors) this.g.E.scene.remove(k.m); this.meteors.length = 0; }
  update(dt) {
    const g = this.g; for (let i = this.meteors.length - 1; i >= 0; i--) { const k = this.meteors[i]; k.t += dt / k.d; const u = Math.min(1, k.t * k.t * 0.4 + k.t * 0.6); k.m.position.lerpVectors(k.from, k.to, u); k.m.rotation.x += dt * 5; k.m.rotation.z += dt * 3; g.fx.flame(k.m.position, 5, { size: 2.4, spread: 1, up: 5, life: 0.7 }); g.fx.smoke(k.m.position, 1, { size: 3, spread: 1, a: 0.5, life: 1.6 }); if (Math.random() < 0.4) g.fx.light(k.m.position, [4, 1.2, 0.2], 200, 0.15, 60);
      if (k.t < 1) continue; g.E.scene.remove(k.m); this.meteors.splice(i, 1); const p = k.to; g.audio.sfx('meteorImpact', { pos: p }); g.audio.duck(0.85, 1.3); g.hitstop(0.14); g.slowmo(0.3, 0.6); g.flash(0.85, 1, 0.75, 0.4); g.player.shake(1); g.player.fovKick = 12;
      g.fx.explosion(p, 3.4, { quiet: true }); for (let j = 0; j < 3; j++) g.after(0.05 + j * 0.09, () => g.fx.wave(p, 9 + j * 6, [4, 1.3, 0.2], 0.7)); g.fx.spark(p, UP, 130, { speed: 28, spread: 1.2, life: 1.3, size: 0.05 }); g.fx.smoke(p, 22, { spread: 4, size: 5, up: 4, life: 2.8, a: 0.6 }); for (let j = 0; j < 14; j++) g.fx.gib(p, new V(rand(-15, 15), rand(8, 24), rand(-15, 15)), g.fx.gibGeo[j % 3], this.rock.material, 0.3);
      this.radial(p, 13, 900, { type: 'meteor', knock: 20 }); const l = p.distanceTo(g.player.pos); if (l < 5) g.player.hurt(20 * (1 - l / 5), p); }
  }
}
