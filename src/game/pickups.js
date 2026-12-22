// Orbs that burst from kills and fly to the player, plus placed pickups.
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { shard, merge, place } from '../sculpt/parts.js';
import { rand } from '../core/util.js';
const V = THREE.Vector3, _d = new V(), COL = { health: [3.4, 0.12, 0.07], armor: [2.6, 1.5, 0.45] };
/** Glowing shard whose facets stay readable up close: dark edges, hot core. */
const facet = (c) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(...c) } }, vertexShader: 'varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vV=mv.xyz; gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform vec3 c; varying vec3 vV; void main(){ vec3 n=normalize(cross(dFdx(vV),dFdy(vV))); float f=abs(dot(n,normalize(vV))), k=.18+.95*f*f+.5*max(n.y,0.); gl_FragColor=vec4(c*k*k*.8,1.); }' });
export class Pickups {
  constructor(g) {
    this.g = g; this.orbs = []; this.pool = []; this.items = []; this.geo = shard([0.04, 0.085, 0.04], { seed: 3 }); this.mats = Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, facet(c)]));
    const iron = painted({ tex: 'iron', color: 0xd4d6d6, metal: 0.45, rough: 0.5, space: 'object', scale: 2.2, vertexColors: false }), dark = painted({ tex: 'iron', color: 0x7d8184, metal: 0.45, rough: 0.6, space: 'object', scale: 2, vertexColors: false });
    const box = (x, y, z, w, hh, d) => place(new THREE.BoxGeometry(w, hh, d), [x, y, z]), cyl = (y, r, hh, n = 20) => place(new THREE.CylinderGeometry(r, r, hh, n), [0, y, 0]);
    // Health: a steel field canister, red fluid behind four bars. Armour: two bolted plates on a carrier frame.
    const canister = () => { const r = new THREE.Group(), c = new THREE.Mesh(cyl(0.36, 0.125, 0.4), this.mats.health); r.add(new THREE.Mesh(merge([cyl(0.09, 0.2, 0.16), cyl(0.63, 0.2, 0.14), cyl(0.73, 0.1, 0.08), ...[0, 1, 2, 3].map((i) => { const t = i * 1.5708 + 0.78; return box(Math.cos(t) * 0.16, 0.36, Math.sin(t) * 0.16, 0.05, 0.44, 0.05); })]), iron), new THREE.Mesh(merge([cyl(0.18, 0.21, 0.03), cyl(0.55, 0.21, 0.03), box(0, 0.8, 0, 0.26, 0.04, 0.05)]), dark), c); r.userData.core = c; return r; };
    const plates = () => { const r = new THREE.Group(), c = new THREE.Mesh(box(0, 0.42, 0.02, 0.3, 0.035, 0.12), this.mats.armor); r.add(new THREE.Mesh(merge([box(0, 0.42, 0.06, 0.52, 0.56, 0.05), box(0, 0.42, -0.06, 0.46, 0.64, 0.05), box(-0.17, 0.75, 0, 0.1, 0.1, 0.16), box(0.17, 0.75, 0, 0.1, 0.1, 0.16)]), iron), new THREE.Mesh(merge([box(0, 0.06, 0, 0.62, 0.12, 0.3), ...[-0.2, 0.2].flatMap((x) => [0.22, 0.62].map((y) => place(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8).rotateX(1.5708), [x, y, 0.095])))]), dark), c); c.position.z = 0.04; r.rotation.x = -0.12; r.userData.core = c; return r; };
    this.protos = { health: canister, armor: plates };
  }
  place(list) { for (const i of this.items) this.g.E.scene.remove(i.r); this.items = list.filter((p) => p.type === 'health' || p.type === 'armor').map((p) => { const r = this.protos[p.type](); r.position.copy(p.pos); r.rotation.y = p.yaw ?? rand(0, 6); r.scale.setScalar(1.15); this.g.E.scene.add(r); return { r, type: p.type, pos: p.pos, taken: false, t: rand(0, 6) }; }); }
  burst(p, type, n) { if (type !== 'health' && type !== 'armor') return; for (let i = 0; i < n; i++) { if (this.orbs.length > 90) return; const m = this.pool.pop() || new THREE.Mesh(this.geo, this.mats.health); m.material = this.mats[type]; m.position.copy(p); m.scale.setScalar(rand(0.75, 1.15)); this.g.E.scene.add(m); this.orbs.push({ m, type, v: new V(rand(-5, 5), rand(3, 8), rand(-5, 5)), t: 0 }); } }
  clearOrbs() { for (const o of this.orbs) { this.g.E.scene.remove(o.m); this.pool.push(o.m); } this.orbs.length = 0; }
  update(dt) {
    const g = this.g, P = g.player; for (let i = this.orbs.length - 1; i >= 0; i--) { const o = this.orbs[i]; o.t += dt; _d.subVectors(P.center, o.m.position); const l = _d.length(); if (o.t > 0.45 && l < 15 && !P.dead) { const s = Math.min(34, 9 + o.t * 15); o.v.lerp(_d.multiplyScalar(s / l), 1 - Math.exp(-11 * dt)); } else { o.v.y -= 20 * dt; const f = g.phys.ground(o.m.position.x, o.m.position.y + 0.4, o.m.position.z, 0.62); if (f && o.v.y < 0) { o.m.position.y = f.y + 0.2; o.v.set(o.v.x * 0.4, -o.v.y * 0.35, o.v.z * 0.4); } } o.m.position.addScaledVector(o.v, dt); o.m.rotation.x += dt * 5; o.m.rotation.y += dt * 7; o.m.scale.setScalar(Math.max(0.08, Math.min(1, (o.m.position.distanceTo(P.eye) - 0.7) / 4.5))); if (l < 1.1 && o.t > 0.3) { this.give(o.type, { health: 4, armor: 3 }[o.type]); g.audio.sfx({ health: 'pickupHealth', armor: 'pickupArmor' }[o.type], { vol: 0.35, rate: rand(0.9, 1.25) }); } if ((l < 1.1 && o.t > 0.3) || o.t > 14 || o.m.position.y < -30) { g.E.scene.remove(o.m); this.pool.push(o.m); this.orbs.splice(i, 1); } }
    for (const k of this.items) { if (k.taken) continue; k.t += dt; const away = Math.hypot(P.pos.x - k.pos.x, P.pos.z - k.pos.z); k.r.visible = away < 60; if (away > 1.6 || Math.abs(P.pos.y - k.pos.y) > 2.2 || P.dead) continue; if (k.type === 'health' && P.hp >= P.maxHp) continue; if (k.type === 'armor' && P.armor >= P.maxArmor) continue;
      k.taken = true; g.E.scene.remove(k.r); this.give(k.type, { health: 30, armor: 40 }[k.type]); g.audio.sfx({ health: 'pickupHealth', armor: 'pickupArmor' }[k.type]); g.ui.pickup({ health: '+30 HEALTH', armor: '+40 ARMOR' }[k.type]); g.flash(0.1, 1, 0.6, 0.25); }
  }
  give(type, n) { const g = this.g; if (type === 'health') g.player.heal(n); else if (type === 'armor') g.player.addArmor(n);  }
}

/** Viewer: ?m=game/pickups&f=pickupTest */
export function pickupTest() { const p = new Pickups({}), r = new THREE.Group(), a = p.protos.health(), b = p.protos.armor(); a.position.x = -0.5; b.position.x = 0.5; r.add(a, b); return r; }
