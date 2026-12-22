// Small effects that live in viewmodel space: muzzle flash, sparks, smoke, ejected shells.
import * as THREE from 'three';
import { glowMat } from '../render/materials.js';
import { shellGeo } from './guns.js';
import { mats, mesh, group } from './mats.js';

const N2 = `float h2(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.55); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false };
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

/** Star burst plus forward jets. fire(size, seconds) */
export function createFlash() {
  const u = { uT: { value: 1 }, uS: { value: 0 } }, root = group();
  const star = new THREE.ShaderMaterial({ ...add, depthTest: false, uniforms: u, vertexShader: VS, fragmentShader: `uniform float uT,uS; varying vec2 vUv; ${N2} void main(){ vec2 p=vUv*2.-1.; float r=length(p); vec2 d=p/max(r,1e-4); float n=vn(d*3.1+uS*17.)*.7+vn(d*9.+uS*5.)*.4; float an=atan(p.y,p.x); float cross4=pow(abs(cos(an*2.+.785)),14.); float len=mix(.1,.62,n*n)+cross4*.42*(.7+.6*n); float b=smoothstep(len,len*.02,r); b*=b; float c=smoothstep(.27,.0,r); float rag=.55+.9*vn(p*13.+uS*31.); float k=pow(1.-uT,1.5); vec3 col=vec3(1.,.17,.02)*b*3.*rag+vec3(1.,.5,.11)*b*b*5.*rag+vec3(1.,.84,.55)*c*c*7.; gl_FragColor=vec4(col*k,1.); }` });
  const jet = new THREE.ShaderMaterial({ ...add, uniforms: u, vertexShader: VS, fragmentShader: `uniform float uT,uS; varying vec2 vUv; ${N2} void main(){ float y=vUv.y, x=abs(vUv.x*2.-1.); float n=vn(vec2(vUv.x*5.+uS*9.,y*4.-uT*3.+uS*3.)); float w=mix(.2,.9,sin(min(y*1.6,1.57)))*(1.-y*y)*(.6+.7*n); float b=smoothstep(w,w*.2,x)*smoothstep(1.,.35,y+n*.35); float k=pow(1.-uT,1.6); gl_FragColor=vec4((vec3(1.,.22,.03)*b*2.6+vec3(1.,.7,.3)*b*b*b*4.)*k,1.); }` });
  const s = mesh(new THREE.PlaneGeometry(1, 1), star, root), jg = new THREE.PlaneGeometry(0.42, 1).translate(0, 0.5, 0).rotateX(-Math.PI / 2), jets = [0, 1, 2].map((i) => { const j = mesh(jg, jet, root); j.rotation.z = i * 1.05; return j; }); s.renderOrder = 10; root.visible = false; let t = 1, dur = 0.08;
  return { root, fire(size = 1, d = 0.075, jl = 1) { t = 0; dur = d; u.uS.value = Math.random(); s.scale.setScalar(size); s.rotation.z = Math.random() * 6.3; for (const j of jets) j.scale.set(size * 0.75, size * 0.75, size * 1.1 * jl); root.visible = true; }, update(dt) { if (t >= 1) { root.visible = false; return; } u.uT.value = t; t = Math.min(1, t + dt / dur); } };
}
/** Hot sparks with gravity. burst(pos, dir, count, speed, spread) */
export function createSparks(max = 56) {
  const g = new THREE.OctahedronGeometry(1, 0).scale(0.0022, 0.0022, 1), m = glowMat(0xffa040, 5, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), im = new THREE.InstancedMesh(g, m, max); im.frustumCulled = false; im.count = 0; im.renderOrder = 8;
  const p = new Float32Array(max * 3), v = new Float32Array(max * 3), life = new Float32Array(max), full = new Float32Array(max); let head = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pv = new THREE.Vector3(), vv = new THREE.Vector3(), sc = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, 1);
  return { root: im, burst(pos, dir, n, sp, spread = 0.8) { for (let i = 0; i < n; i++) { const o = head; head = (head + 1) % max; const k = sp * (0.35 + Math.random()); p[o * 3] = pos.x + (Math.random() - 0.5) * 0.06; p[o * 3 + 1] = pos.y + (Math.random() - 0.5) * 0.06; p[o * 3 + 2] = pos.z + (Math.random() - 0.5) * 0.06; v[o * 3] = (dir.x + (Math.random() - 0.5) * 2 * spread) * k; v[o * 3 + 1] = (dir.y + (Math.random() - 0.5) * 2 * spread) * k; v[o * 3 + 2] = (dir.z + (Math.random() - 0.5) * 2 * spread) * k; life[o] = full[o] = 0.16 + Math.random() * 0.34; } },
    update(dt) { let n = 0; for (let i = 0; i < max; i++) { if (life[i] <= 0) continue; life[i] -= dt; const o = i * 3; v[o + 1] -= 6 * dt; const dr = Math.exp(-2.4 * dt); v[o] *= dr; v[o + 1] *= dr; v[o + 2] *= dr; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; if (life[i] <= 0) continue; vv.set(v[o], v[o + 1], v[o + 2]); const s = vv.length(); q.setFromUnitVectors(fwd, vv.multiplyScalar(1 / Math.max(s, 1e-4))); const k = life[i] / full[i]; sc.set(k + 0.25, k + 0.25, 0.008 + s * 0.016); m4.compose(pv.set(p[o], p[o + 1], p[o + 2]), q, sc); im.setMatrixAt(n++, m4); } im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; } };
}
/** Soft smoke billboards. puff(pos, vel, size, life, heat) */
export function createSmoke(max = 14) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', a); g.setAttribute('iQ', b); g.instanceCount = max;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 iP,iQ; varying vec2 vUv; varying vec4 vQ; void main(){ vUv=uv; vQ=iQ; vec4 mv=modelViewMatrix*vec4(iP.xyz,1.); mv.xy+=position.xy*iP.w; gl_Position=projectionMatrix*mv; }',
    fragmentShader: `varying vec2 vUv; varying vec4 vQ; ${N2} void main(){ vec2 p=vUv*2.-1.; float r=length(p); float n=vn(p*2.2+vQ.y*9.+vQ.x)*.6+vn(p*5.+vQ.y*3.-vQ.x*2.)*.4; float al=smoothstep(1.,.15,r+n*.55-.2)*vQ.z; if(al<.004) discard; vec3 c=mix(vec3(.11,.07,.065),vec3(.36,.2,.14),n)+vec3(1.6,.42,.08)*vQ.w*n; gl_FragColor=vec4(c,al); }` });
  const root = new THREE.Mesh(g, m); root.frustumCulled = false; root.renderOrder = 6; const S = Array.from({ length: max }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 1, d: 1, s: 0, h: 0, r: 0, a: 0 })); let head = 0;
  return { root, puff(pos, vx, vy, vz, size, life, heat = 0, alpha = 0.3) { const o = S[head]; head = (head + 1) % max; o.p.copy(pos); o.v.set(vx, vy, vz); o.t = 0; o.d = life; o.s = size; o.h = heat; o.r = Math.random() * 9; o.a = alpha; },
    update(dt) { let live = false; for (let i = 0; i < max; i++) { const o = S[i]; if (o.t < 1) { live = true; o.t += dt / o.d; o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-2.2 * dt)); o.v.y += 0.12 * dt; } const k = Math.min(o.t, 1), al = o.a * (1 - k) * (1 - k) * Math.min(1, k * 12); a.setXYZW(i, o.p.x, o.p.y, o.p.z, o.s * (0.35 + k * 1.1)); b.setXYZW(i, k * 1.5, o.r, al, o.h * Math.max(0, 1 - k * 5)); } root.visible = live; a.needsUpdate = b.needsUpdate = true; } };
}
/** Spent shells thrown out of the breech. eject(pos, velocity) */
export function createShells(parent, max = 8) {
  const M = mats('vm'), S = Array.from({ length: max }, () => { const m = group(parent), g = shellGeo(); mesh(g.brass, M.gold, m); mesh(g.hull, M.leather, m); m.scale.setScalar(1.12); m.visible = false; return { m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 9 }; }); let head = 0; const q = new THREE.Quaternion(), e = new THREE.Euler();
  return { eject(pos, quat, vx, vy, vz) { const o = S[head]; head = (head + 1) % max; o.m.position.copy(pos); o.m.quaternion.copy(quat); o.v.set(vx, vy, vz); o.w.set((Math.random() - 0.3) * 22, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 22); o.t = 0; o.m.visible = true; }, update(dt) { for (const o of S) { if (!o.m.visible) continue; o.t += dt; if (o.t > 0.9) { o.m.visible = false; continue; } o.v.y -= 7.5 * dt; o.m.position.addScaledVector(o.v, dt); o.m.quaternion.multiply(q.setFromEuler(e.set(o.w.x * dt, o.w.y * dt, o.w.z * dt))); } } };
}
