// Embers, ash, mist, smoke, brazier flames, the pool of moving point lights and the mood presets.
import * as THREE from 'three';
import { rng } from '../core/util.js';
import { G, SUN_DIR } from '../render/materials.js';
import { W, HZ, HAZE, EV, FR, flameMat, shaftMat } from './shaders.js';
import { HEART } from './layout.js';
import { SKY } from './sky.js';

const wrapVS = (extra, size) => `attribute vec4 iS; uniform float uTime, uPx; uniform vec3 uBox, uVel, uC0, uC1; varying float vA; varying vec3 vC; void main(){ vec3 p = position*uBox + uVel*uTime*(.5+iS.x) + vec3(sin(uTime*(.6+iS.y)+iS.z*20.), sin(uTime*(.9+iS.x)+iS.w*9.)*.4, cos(uTime*(.5+iS.z)+iS.y*20.))*(.5+iS.w);
  vec3 r = mod(p - cameraPosition + uBox*.5, uBox) - uBox*.5; vec3 w = cameraPosition + r; float d = length(r); vec3 e = abs(r)/(uBox*.5); vA = smoothstep(1.,.7,max(e.x,max(e.y,e.z)))*smoothstep(.4,1.6,d); ${extra} gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); gl_PointSize = clamp(${size}*uPx/max(gl_Position.w,.1), 1., 15.); }`;
function points(n, seed, box, vel, extra, size, frag, blending) {
  const r = rng(seed), p = new Float32Array(n * 3), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); s.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('iS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { uTime: G.uTime, uPx: W.uPx, uBox: { value: new THREE.Vector3(...box) }, uVel: { value: new THREE.Vector3(...vel) }, uAmt: { value: 1 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() } }, vertexShader: wrapVS(extra, size), fragmentShader: `uniform float uAmt; varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if(d>1.) discard; ${frag} }` })); m.frustumCulled = false; return m;
}
/** Billboard fog banks and smoke. items: { x,y,z, w,h, a, rise } rise > 0 climbs and dissolves (smoke). */
function banks(items) {
  const n = items.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), r = rng(8); items.forEach((q, i) => { A.set([q.x, q.y, q.z, q.w], i * 4); B.set([q.h, q.a, r(), q.rise || 0], i * 4); });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime, tNoise: W.tNoise },
    vertexShader: `attribute vec4 iA, iB; uniform float uTime; varying vec2 vU; varying float vK, vS, vR; varying vec3 vV; void main(){ float t = iB.w > 0. ? fract(uTime*.045 + iB.z) : 0.; vec3 c = iA.xyz + vec3(sin(uTime*.07+iB.z*6.)*2.*(1.-step(.001,iB.w)), iB.w*t, 0.); vec3 to = cameraPosition - c; to.y = 0.; float d = length(to); to /= max(d,.01); vec3 rt = vec3(to.z,0.,-to.x); float gr = 1.+t*2.2; vec3 p = c + rt*position.x*iA.w*gr + vec3(0.,1.,0.)*(position.y-.12)*iB.x*gr + vec3(t*t*7.,0.,t*t*3.); vU = position.xy + vec2(.5,0.); vS = iB.z; vR = iB.w; vK = iB.y*smoothstep(2.5,11.,d)*smoothstep(150.,80.,d)*(iB.w>0. ? smoothstep(0.,.12,t)*smoothstep(1.,.35,t) : 1.); vV = p - cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `${HAZE} uniform sampler2D tNoise; uniform float uTime; varying vec2 vU; varying float vK, vS, vR; varying vec3 vV; void main(){ vec2 u = vU; float n = texture2D(tNoise, vec2(u.x*.42+vS*3.+uTime*.006, u.y*.32+vS*7.-uTime*(vR>0.?.03:.004))).r; float n2 = texture2D(tNoise, u*.9+vS*5.+uTime*.01).b; float e = smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x)*smoothstep(0.,.18,u.y)*smoothstep(1.,.35,u.y); float a = e*smoothstep(.34,.72,n*.75+n2*.3)*vK; vec3 c = hazeCol(normalize(vV), cameraPosition.y)*1.12; if (vR>0.) c = c*.38 + vec3(.9,.14,.02)*exp(-u.y*3.)*.22; gl_FragColor = vec4(c, a); }` })); m.frustumCulled = false; m.renderOrder = 55; return m;
}
export function buildAtmosphere(kit, root, mist, shafts) {
  const embers = points(520, 5, [46, 20, 46], [0.35, 1.25, 0.5], 'float fl = .5+.5*sin(uTime*(5.+9.*iS.y)+iS.w*40.); vC = mix(uC0, uC1, step(.5, iS.z))*(.35+.65*fl)*(.6+.8*iS.w);', '(.022+.045*iS.w*iS.w)', 'gl_FragColor = vec4(vC*(1.-d)*vA*uAmt,1.);', THREE.AdditiveBlending);
  const ash = points(900, 6, [40, 18, 40], [0.7, -0.55, 0.9], 'vC = mix(vec3(.035,.02,.02), vec3(.32,.2,.16), iS.z*iS.z);', '(.012+.03*iS.w*iS.w)', 'gl_FragColor = vec4(vC, vA*.75*(1.-d*.5)*uAmt);', THREE.NormalBlending); embers.renderOrder = 57; ash.renderOrder = 56;
  const list = kit.fires.filter((f) => f.flame), fA = new Float32Array(list.length * 4); list.forEach((f, i) => fA.set([f.x, f.y, f.z, f.size * 1.25], i * 4)); const fg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); fg.setAttribute('position', q.attributes.position); fg.setAttribute('uv', q.attributes.uv); fg.setIndex(q.index); fg.setAttribute('iF', new THREE.InstancedBufferAttribute(fA, 4)); fg.instanceCount = list.length;
  const flames = new THREE.Mesh(fg, flameMat()); flames.frustumCulled = false; flames.renderOrder = 54; const fog = banks(mist); root.add(embers, ash, flames, fog);
  const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(shafts.flatMap((q) => [q.x, q.y, q.z, q.w])), 4)); sg.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(shafts.flatMap((q, i) => [q.l, (i * 0.37) % 1, q.a, q.near || 0])), 4)); sg.instanceCount = shafts.length;
  const rays = new THREE.Mesh(sg, shaftMat()); rays.frustumCulled = false; rays.renderOrder = 53; root.add(rays); return { embers, ash, flames, fog, rays };
}

/** Six real point lights shared by every fire in the level. Each fades out before it moves, so nothing pops. */
export class LightPool {
  constructor(kit, root, n = 6) { this.src = kit.fires.filter((f) => f.light > 0).map((f) => ({ x: f.x, y: f.y + 1.1, z: f.z, i: f.light, used: false, d: 0, arena: f.z < -92.6 && f.z > -181 })); this.l = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xff6a24, 0, 24, 1.7); root.add(l); return { l, s: null, v: 0 }; }); this.t = 0; this.best = []; this.edge = { x: 0, y: 2.2, z: 0, i: 0, used: false, d: 0 }; this.src.push(this.edge); }
  update(dt, time, p, dirZ = -1) {
    // One light walks with the nearest stretch of the burning front.
    const w = FR.uFr.value.w, E = this.edge, ex = p.x - HEART.x, ez = p.z - HEART.z, el = Math.hypot(ex, ez) || 1; E.i = w > 2 && w < 120 ? 2.3 : 0; E.x = HEART.x + (ex / el) * w; E.z = HEART.z + (ez / el) * w;
    this.t -= dt; if (this.t <= 0) { this.t = 0.3; for (const s of this.src) { const dx = s.x - p.x, dz = s.z - (p.z + dirZ * 4); s.d = dx * dx + dz * dz + (s.y - p.y) ** 2 * 0.5; s.used = false; } const b = this.best; b.length = 0; for (const s of this.src) { if (s.d > 2200 || s.i === 0) continue; let i = b.length; while (i > 0 && b[i - 1].d > s.d) i--; if (i < this.l.length) { b.splice(i, 0, s); if (b.length > this.l.length) b.length = this.l.length; } } for (const s of b) s.used = true; }
    for (let i = 0; i < this.l.length; i++) { const o = this.l[i], keep = o.s && o.s.used && !this._dup(o, i); if (!keep) { o.v = Math.max(0, o.v - dt * 3); if (o.v === 0) { o.s = null; for (const s of this.best) { let taken = false; for (const q of this.l) if (q.s === s) taken = true; if (!taken) { o.s = s; o.l.position.set(s.x, s.y, s.z); break; } } } } else o.v = Math.min(1, o.v + dt * 2.5);
      if (o.s === E) o.l.position.set(E.x, E.y, E.z); const on = o.s && o.s.arena ? Math.min(1, Math.max(0, (w - Math.hypot(o.s.x - HEART.x, o.s.z - HEART.z)) / 9)) : 1;
      o.l.intensity = o.s ? on * o.v * o.s.i * 40 * (0.86 + 0.09 * Math.sin(time * 11 + i * 2.1) + 0.05 * Math.sin(time * 23 + i * 4.7)) : 0; }
  }
  _dup(o, i) { for (let j = 0; j < i; j++) if (this.l[j].s === o.s) return true; return false; }
}

/**
 * Palettes. A/B/S: haze ahead, haze toward the living side, glow round the eclipse. d: haze density. shift: pushes haze toward B. sky: [stain reach, stain bias, daylight].
 * hemi [sky, ground, level], key/fill/cool [colour, level]. p: the two drifting mote colours + amount. ash, shaft amounts. rim: eclipse rim light. warmth/rays: post grade.
 */
export const MOODS = {
  crater: { A: 0x66764a, B: 0x8096b4, S: 0xd8642a, d: 0.0044, shift: 0.3, sky: [0.36, 0.03, 1], hemi: [0xa8c0ee, 0x3c4a20, 0.95], key: [0xffe2b4, 3.5], fill: [0xe6eeff, 0.55], cool: [0x7c98ff, 0.5], p: [0xffd060, 0xfff0a0, 1.6, 0.8], ash: 0.25, shaft: 1, rim: [1, 0.72, 0.36], warmth: 0.1, rays: 0.45 },
  jungle: { A: 0x4a2c25, B: 0x7f9078, S: 0xe85a20, d: 0.0052, shift: 0.05, sky: [0.62, 0.55, 0.9], hemi: [0x8c98b4, 0x3c3020, 0.85], key: [0xffd2ac, 3.0], fill: [0xf0ece4, 0.7], cool: [0x7c90ff, 0.5], p: [0xff5010, 0xffd860, 2.2, 0.9], ash: 0.9, shaft: 0.75, rim: [1, 0.5, 0.2], warmth: 0.4, rays: 0.6 },
  // The arena before the front: storm over cold emerald jungle, one patch of pale gold light behind the king.
  temple: { A: 0x3a4a40, B: 0x55695a, S: 0x5a5c38, d: 0.0062, start: 44, shift: 0, sky: [-0.95, 0, 0.42, 1], hemi: [0x9cc0b0, 0x24362a, 1.45], key: [0xfff0c4, 3.8], fill: [0xb8d0c4, 0.9], cool: [0x7fb09c, 0.35], p: [0xc8c890, 0xe8e0a8, 0.8, 0.45], ash: 0.1, shaft: 1, rim: [0.42, 0.5, 0.36], warmth: 0.25, rays: 0.3, env: [0x5a6c5c, 0x0c1614, 0x000000], aim: 1, fog: 0.0004 },
  // After it: black and blood. Orange belongs to real fire only.
  hell: { hell: 1, A: 0x2c0405, B: 0x1c0304, S: 0xa01206, d: 0.0070, start: 44, shift: -0.5, sky: [3.2, 0.4, 0.3, 1], hemi: [0x8c4a48, 0x2c100c, 1.35], key: [0xff4028, 2.6], fill: [0xd0b0a8, 0.95], cool: [0x7a2030, 0.3], p: [0xff2806, 0xff6a18, 2.0, 0.6], ash: 0.7, shaft: 0, rim: [0.9, 0.09, 0.03], warmth: 1, rays: 0.4, env: [0x240404, 0x050102, 0x861a07], aim: 0, fog: 0.0004 },
  pit: { A: 0x240607, B: 0x1c090c, S: 0xa82408, d: 0.0056, shift: -0.5, sky: [4, 0, 0.3], hemi: [0x74525e, 0x3a1410, 1.25], key: [0xff9a78, 2.5], fill: [0xe2dede, 1.25], cool: [0x6a54a8, 0.4], p: [0xff3a08, 0xff7a18, 2.2, 1.4], ash: 0.9, shaft: 0, rim: [1, 0.24, 0.07], warmth: 0.45, rays: 0.42 },
  summit: { A: 0x360b07, B: 0x6f84a0, S: 0xc84010, d: 0.0044, shift: 0, sky: [1.35, 0.55, 0.9], hemi: [0x806070, 0x4c1c10, 1.15], key: [0xff9464, 3.2], fill: [0xe4d2c6, 0.75], cool: [0x8c94ac, 0.2], p: [0xff4a0c, 0xffa030, 3.2, 1.3], ash: 1.1, shaft: 0, rim: [1, 0.3, 0.08], warmth: 0.65, rays: 0.5 },
};
const STEEP = new THREE.Vector3(0.154, 0.95, -0.72).normalize(), _d = new THREE.Vector3();
const lin = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
/** Eases every palette value toward the current mood. Compiled once to flat [getter target, value] lists so update allocates nothing. */
export class Mood {
  constructor(E, lights, atmo) {
    const P = E.post.p, e = atmo.embers.material.uniforms, a = atmo.ash.material.uniforms, fog = E.scene.fog; this.fog = fog; this.bg = E.scene.background;
    this.colors = [HZ.uHzA.value, HZ.uHzB.value, HZ.uHzS.value, fog.color, lights.hemi.color, lights.hemi.groundColor, lights.key.color, lights.fill.color, lights.cool.color, e.uC0.value, e.uC1.value, G.uRimColor.value, EV.uEnvA.value, EV.uEnvB.value, EV.uEnvS.value]; this.dir = 0;
    const num = [[fog, 'density'], [HZ.uHzP.value, 'x'], [HZ.uHzP.value, 'y'], [SKY.uEdge, 'value'], [SKY.uBias, 'value'], [W.uDay, 'value'], [SKY.uStorm, 'value'], [W.uHell, 'value'], [HZ.uHzP.value, 'z'], [this, 'dir'], [lights.hemi, 'intensity'], [lights.key, 'intensity'], [lights.fill, 'intensity'], [lights.cool, 'intensity'], [e.uAmt, 'value'], [a.uAmt, 'value'], [W.uShaft, 'value'], [P, 'warmth'], [P, 'rays']]; this.num = num; this.sets = {};
    for (const k in MOODS) { const m = MOODS[k]; this.sets[k] = { c: [lin(m.A), lin(m.B), lin(m.S), lin(m.A).lerp(lin(m.B), 0.3), lin(m.hemi[0]), lin(m.hemi[1]), lin(m.key[0]), lin(m.fill[0]), lin(m.cool[0]), lin(m.p[0], m.p[2]), lin(m.p[1], m.p[2]), new THREE.Color(...m.rim), ...(m.env || [0x141414, 0x080808, 0]).map((q) => lin(q))], n: [m.fog ?? m.d * 0.3, m.d, m.shift, m.sky[0], m.sky[1], m.sky[2], m.sky[3] || 0, m.hell || 0, m.start || 0, m.aim || 0, m.hemi[2], m.key[1], m.fill[1], m.cool[1], m.p[3], m.ash, m.shaft, m.warmth, m.rays] }; }
    // The arena's own palette is a mix of 'temple' and 'hell' set by blend(k).
    const T = this.sets.temple; this.clean = { c: T.c.map((q) => q.clone()), n: [...T.n] }; this.set('crater', true);
  }
  /** k = corruption of the arena, 0..1. */
  blend(k) { const T = this.sets.temple, A = this.clean, B = this.sets.hell, e = Math.min(1, Math.max(0, (k - 0.04) / 0.72)), t = e * e * (3 - 2 * e); for (let i = 0; i < T.c.length; i++) T.c[i].copy(A.c[i]).lerp(B.c[i], t); for (let i = 0; i < T.n.length; i++) T.n[i] = A.n[i] + (B.n[i] - A.n[i]) * t; }
  /** Jump to the current target (after a reset or a checkpoint). */
  snap() { this.update(1e3); }
  /** Key light: steep and pale from behind the king in the storm, from the eclipse otherwise. */
  aim(key, p) { _d.copy(SUN_DIR).lerp(STEEP, this.dir).normalize(); key.position.copy(key.target.position).addScaledVector(_d, 80); }
  set(name, instant) { this.name = this.sets[name] ? name : 'crater'; this.to = this.sets[this.name]; if (instant) this.update(1e3); }
  update(dt) { const k = 1 - Math.exp(-0.9 * dt), { c, n } = this.to; for (let i = 0; i < c.length; i++) this.colors[i].lerp(c[i], k); for (let i = 0; i < n.length; i++) { const [o, p] = this.num[i]; o[p] += (n[i] - o[p]) * k; } if (this.bg && this.bg.isColor) this.bg.copy(this.fog.color); }
}
