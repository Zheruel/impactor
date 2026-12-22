// Cross-cutting combat helpers: area damage, soft targeting, meteor strike.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
const V = THREE.Vector3, _d = new V(), _p = new V(), UP = new V(0, 1, 0);
export class Combat {
  constructor(g) { this.g = g; }
  /** Damage everything within r. opts: { type, knock, skip } */
  radial(c, r, dmg, { type = 'blast', knock = 0, skip = null } = {}) { let n = 0; if (type !== 'parry') this.props(c, r * 0.6, dmg); for (const e of [...this.g.enemies.list]) { if (e.dead || e === skip) continue; e.aimPoint(_p); const l = Math.max(0, Math.hypot(_p.x - c.x, _p.z - c.z) - e.radius), dy = Math.abs(_p.y - c.y); if (l > r || dy > r + 2.5) continue; _d.set(_p.x - c.x, 0.3, _p.z - c.z).normalize(); const f = 1 - 0.6 * (l / r); e.damage(dmg * f, { dir: _d.clone(), point: _p.clone(), part: 'body', type }); if (knock) { if (knock * f > 6 && !e.heavy) e.launch(_d, knock * f * 0.9, 4 + knock * f * 0.3); else e.knock(_d, knock * f); } n++; } return n; }
  /** Best enemy near the aim ray. cone = tangent of the half angle. */
  softTarget(o, dir, range, cone, skip) { let best = null, bs = 1e9; for (const e of this.g.enemies.list) { if (e.dead || skip?.has(e) || !e.active) continue; e.aimPoint(_p); _d.subVectors(_p, o); const t = _d.dot(dir), l = _d.length(); if (l - e.radius > range || t < 0) continue; const off = Math.sqrt(Math.max(0, l * l - t * t)) - e.radius * 0.9; const ang = off / Math.max(t, 0.6); if (ang > cone) continue; const s = Math.max(0, ang) * 14 + l * 0.05; if (s < bs && this.g.phys.clear(o, _p)) { bs = s; best = e; } } return best; }
  /** A shot, blade or body hit the level at p: damage the prop standing there, if any. */
  prop(p, dmg, dir = null, reach = 0.45) { for (const t of this.g.world.totems || []) { if (t.broken || p.y < t.pos.y - 0.5 || p.y > t.pos.y + t.height + 0.5 || Math.hypot(p.x - t.pos.x, p.z - t.pos.z) > t.radius + reach) continue; t.hp0 ??= t.hp; t.hp -= dmg; if (t.hp <= 0) { t.break(dir); this.g.fx.explosion(t.pos.clone().setY(t.pos.y + 1.6), 1.8); this.g.nav.patch(t.pos.x, t.pos.z, t.radius + 1.5); this.g.director.totem(t); } return true; } const l = this.g.world.breakables; if (!l) return false; for (const o of l) { if (o.broken || p.y < o.pos.y - 0.6 || p.y > o.pos.y + o.height + 0.6) continue; const dx = p.x - o.pos.x, dz = p.z - o.pos.z, r = o.radius + reach; if (dx * dx + dz * dz > r * r) continue; o.hp -= dmg; if (o.hp <= 0) this.smash(o, dir); return true; } return false; }
  /** Damage every prop within r of c. */
  /** Distance along a ray to the first standing totem, or null. */
  totemRay(o, d, max) { let best = null; for (const t of this.g.world.totems || []) { if (t.broken) continue; const x = o.x - t.pos.x, z = o.z - t.pos.z, r = t.radius + 0.25, a = d.x * d.x + d.z * d.z; if (a < 1e-6) continue; const b = x * d.x + z * d.z, c = x * x + z * z - r * r, D = b * b - a * c; if (D < 0) continue; const k = Math.max(0, (-b - Math.sqrt(D)) / a), y = o.y + d.y * k; if (b > 0 && c > 0 || k > (best ?? max) || y < t.pos.y - 0.4 || y > t.pos.y + t.height + 0.4) continue; best = k; } return best; }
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
  /** The dazed enemy the player could finish right now. */
  finishable() { const P = this.g.player; let best = null, bs = 1e9; for (const e of this.g.enemies.list) { if (!e.open) continue; const d = e.distTo(P.pos) - e.radius, r = e.heavy ? 5 : 4; if (d > r || Math.abs(e.pos.y - P.pos.y) > 2.2) continue; _d.subVectors(e.pos, P.pos).setY(0).normalize(); const f = _d.x * -Math.sin(P.yaw) + _d.z * -Math.cos(P.yaw); if (f < 0.55) continue; const s = d - f * 3; if (s < bs) { bs = s; best = e; } } return best; }
  clear() {}
  update() {}
}
