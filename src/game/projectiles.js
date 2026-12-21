// Enemy shots. Cyan ones can be parried and sent back; orange ones must be dodged or blocked.
import * as THREE from 'three';
import { clamp, rand } from '../core/util.js';
import { T } from './player.js';
const V = THREE.Vector3, _a = new V(), _d = new V(), _p = new V();
const VS = 'varying vec3 vN, vV, vO; void main(){ vO=position; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-mv.xyz; gl_Position=projectionMatrix*mv; }';
const FS = 'uniform vec3 c; uniform float t; varying vec3 vN, vV, vO; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); float k=.5+.5*sin(vO.x*9.+vO.y*7.+vO.z*8.+t*22.); vec3 col=mix(vec3(1.,.97,.9)*4.5, c*3.4, smoothstep(.1,.75,f+k*.22)); gl_FragColor=vec4(col,1.); }';
export const COL = { cyan: [0.3, 4, 3.4], orange: [4, 1.1, 0.14], gold: [4.2, 2.6, 0.9] };
export class Projectiles {
  constructor(g) {
    this.g = g; this.list = []; this.free = []; const u = (c) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...c) }, t: { value: 0 } }, vertexShader: VS, fragmentShader: FS });
    this.mats = { cyan: u([0.12, 1, 0.88]), orange: u([1, 0.2, 0.02]), gold: u([1, 0.55, 0.15]) }; this.geo = new THREE.IcosahedronGeometry(1, 3); this.mgeo = new THREE.IcosahedronGeometry(1, 1);
  }
  /** o: { pos, dir, speed, dmg, parryable, size, gravity, owner, homing, splash } */
  spawn(o) { const m = this.free.pop() || new THREE.Mesh(this.geo, this.mats.orange); m.material = o.parryable ? this.mats.cyan : this.mats.orange; const s = o.size ?? 0.26; m.scale.set(s, s, s * 1.5); m.position.copy(o.pos); this.g.E.scene.add(m); m.visible = true; const p = { m, pos: o.pos.clone(), vel: o.dir.clone().normalize().multiplyScalar(o.speed), dmg: o.dmg, parryable: !!o.parryable, size: s, gravity: o.gravity || 0, owner: o.owner, homing: o.homing || 0, splash: o.splash || 0, t: 0, life: o.life || 7, back: false, tr: 0, blocked: false }; this.list.push(p); return p; }
  clear() { for (const p of this.list) { this.g.E.scene.remove(p.m); this.free.push(p.m); } this.list.length = 0; }
  _facing(p) { const P = this.g.player; _d.subVectors(p.pos, P.center); const l = _d.length() || 1; return _d.dot(_a.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw))) / l; }
  /** On shield raise: anything about to land is parried right away, so the button press feels instant. */
  tryEarlyParry() { const P = this.g.player; for (const p of [...this.list]) { if (p.back || !p.parryable) continue; _d.subVectors(P.center, p.pos); const l = _d.length(), cl = p.vel.dot(_d) / l; if (cl <= 0 || this._facing(p) < 0.25) continue; const tti = (l - 1) / cl; if (tti < 0.16) this.reflect(p, tti < 0.09 || tti < 0.02); } }
  reflect(p, perfect) {
    const g = this.g, P = g.player; p.back = true; p.perfect = perfect; p.m.material = this.mats.gold; const speed = Math.max(p.vel.length() * 2.6, 62); const tgt = p.owner && !p.owner.dead ? p.owner : g.combat.softTarget(P.eye, P.fwd, 60, 0.4); p.target = tgt; if (tgt) _d.subVectors(tgt.aimPoint(_p), p.pos).normalize(); else _d.copy(P.fwd); p.vel.copy(_d).multiplyScalar(speed); p.gravity = 0; p.t = 0; p.life = 3; p.pos.copy(P.eye).addScaledVector(P.fwd, 1); p.size *= perfect ? 1.5 : 1.2; P.onParry(p.pos, perfect);
    // One good parry clears the rest of a tight volley.
    for (const q of this.list) if (q !== p && !q.back && q.parryable && q.pos.distanceTo(P.center) < 3.2) { q.back = true; q.target = tgt; q.m.material = this.mats.gold; q.vel.copy(_d).multiplyScalar(speed * 0.9); q.gravity = 0; q.life = 3; q.t = 0; }
  }
  update(dt) {
    const g = this.g, P = g.player; for (const k in this.mats) this.mats[k].uniforms.t.value = g.E.time; let nearest = 1e9, np = null;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i]; p.t += dt; let dead = p.t > p.life; const ox = p.pos.x, oy = p.pos.y, oz = p.pos.z;
      if (p.back) { if (p.target && !p.target.dead) { _d.subVectors(p.target.aimPoint(_p), p.pos).normalize(); const s = p.vel.length(); p.vel.lerp(_d.multiplyScalar(s), 1 - Math.exp(-14 * dt)).setLength(s); } } else if (p.homing && p.t < 1.6) { _d.subVectors(P.center, p.pos).normalize(); const s = p.vel.length(); p.vel.lerp(_d.multiplyScalar(s), 1 - Math.exp(-p.homing * dt)).setLength(s); }
      p.vel.y -= p.gravity * dt; const sp = p.vel.length(), d = sp * dt; _d.copy(p.vel).divideScalar(sp || 1); const wall = g.phys.raycast(p.pos, _d, d + p.size * 0.5); p.pos.addScaledVector(p.vel, dt); const c = p.back ? COL.gold : p.parryable ? COL.cyan : COL.orange;
      if (p.back) { _a.set(ox, oy, oz); for (const e of g.enemies.list) if (!e.dead) { const h = e.sweep(_a, p.pos, p.size + 0.35); if (h) { const dm = (p.perfect ? 260 : 150) + p.dmg * 2; e.damage(dm, { dir: _d, point: h.point, part: h.part, type: 'parried' }); if (!e.dead) e.stagger(e.boss ? 0 : e.heavy ? 1 : 1.4); g.fx.explosion(h.point, p.perfect ? 1.3 : 0.9, { color: COL.gold }); g.audio.sfx('explosion', { pos: h.point }); g.combat.radial(h.point, p.perfect ? 5 : 3, p.perfect ? 110 : 55, { type: 'parried', knock: 8, skip: e }); g.hitstop(0.05); dead = true; break; } } }
      else { const l = p.pos.distanceTo(P.center); if (l < nearest) { nearest = l; np = p; } const toward = p.vel.dot(_a.subVectors(P.center, p.pos)) > 0 || l < 1.2;
        if (!P.dead && toward && l < T.reach + d + p.size && P.blocking && this._facing(p) > 0.2) { if (p.parryable && P.parryActive) { this.reflect(p, P.blockT < T.perfectWindow); continue; } if (l < 1.35 + d) { P.blockHit(p.dmg, p.pos); if (p.parryable) g.emit('blockedParryable'); dead = true; } }
        if (!dead && l < 0.85 + p.size * 0.6 + d * 0.5) { P.hurt(p.dmg, p.pos); g.fx.spark(p.pos, _d, 10, { color: c }); dead = true; } }
      if (!dead && wall) { dead = true; p.pos.copy(wall.point).addScaledVector(wall.normal, 0.1); if (p.splash) { g.fx.explosion(p.pos, p.splash * 0.33, { color: c }); g.audio.sfx('explosion', { pos: p.pos, vol: 0.7 }); const l = p.pos.distanceTo(P.center); if (l < p.splash && !p.back) P.hurt(p.dmg * (1 - 0.6 * l / p.splash), p.pos); } else { g.fx.spark(p.pos, wall.normal, 9, { color: c, speed: 7 }); g.fx.glow(p.pos, 0.9, c, 0.12); g.fx.decal(p.pos, wall.normal, 0.7, 1); } }
      if (dead) { g.E.scene.remove(p.m); this.free.push(p.m); this.list.splice(i, 1); continue; }
      p.m.position.copy(p.pos); const pulse = p.parryable && !p.back ? 1 + 0.16 * Math.sin(g.E.time * 26) : 1; p.m.scale.set(p.size * pulse, p.size * pulse, p.size * (p.back ? 3 : 1.6)); p.m.lookAt(_a.copy(p.pos).add(p.vel)); p.tr -= dt; if (p.tr <= 0) { p.tr = 0.016; const A = g.fx.add_; A.add(p.pos.x, p.pos.y, p.pos.z, 0, 0, 0, 0, p.back ? 0.22 : 0.3, p.size * 2.5, p.size * 0.5, c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 0.65); if (Math.random() < 0.5) A.add(p.pos.x, p.pos.y, p.pos.z, rand(-1.5, 1.5), rand(-1.5, 1.5), rand(-1.5, 1.5), 1, 0.35, 0.02, 0.01, c[0], c[1], c[2], 1, 3, 0, 0.03); }
    }
    g.audio.loop('projectileFly', !!np && nearest < 22, np ? { pos: np.pos, vol: clamp(1 - nearest / 22) } : undefined);
  }
}
