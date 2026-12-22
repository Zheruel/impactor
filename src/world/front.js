// The burning edge of the corruption front: a wall of fire that walks across the arena, sparks and burning leaves raining behind it.
// Everything is a pure function of the front radius, so any k can be shown at once.
import * as THREE from 'three';
import { rng } from '../core/util.js';
import { G } from '../render/materials.js';
import { W, FR, FRONT } from './shaders.js';
import { L, HEART, TERRACES } from './layout.js';

const C = L.court, B = C.bowl, f = (n) => n.toFixed(2);
const T = (q) => `h = max(h, step(${f(C.tx)}, p.x*${f(q.s)})*${f(C.ty)}*clamp(1.-max(z-${f(q.b)}, ${f(q.a)}-z)/${f(C.tr)},0.,1.));`;
/** courtY() in GLSL. */
const FLOOR = `float groundAt(vec2 p){ float z = p.y - (${f(C.c)}); vec2 a = abs(vec2(p.x,z)); float h = 0.; if (max(max(a.x,a.y),(a.x+a.y)*.7071) < ${f(B.r)}) { h = ${f(B.y)}; if (a.x < ${f(B.rw)}) h *= clamp((${f(B.r)}-a.y)/${f(B.rl)},0.,1.); else if (a.y < ${f(B.rw)}) h *= clamp((${f(B.r)}-a.x)/${f(B.rl)},0.,1.); } ${TERRACES.map(T).join(' ')} return h; }`;
const INSIDE = `float inside(vec2 p){ float z = p.y - (${f(C.c)}); return step(max(abs(p.x),abs(z)),40.8)*step(abs(p.x)+abs(z),70.6); }`;
const quad = (n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; return g; };

function wall(n = 330) {
  const g = quad(n), r = rng(19), A = new Float32Array(n * 4); for (let i = 0; i < n; i++) A.set([-1.62 + (3.24 * (i + r())) / n, r(), r(), r()], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...FR, uTime: G.uTime, tNoise: W.tNoise },
    vertexShader: `attribute vec4 iA; uniform sampler2D tNoise; uniform float uTime; ${FRONT} ${FLOOR} ${INSIDE} varying vec2 vU; varying float vS, vK; void main(){ vec2 d = vec2(sin(iA.x), cos(iA.x)); float R = max(uFr.w,0.); vec2 p; for (int i=0;i<5;i++) { p = uFr.xz + d*R; R += clamp(frontAt(vec3(p.x,groundAt(p),p.y)),-14.,14.)*.6; }
      p = uFr.xz + d*(R - iA.y*2.6); float s = frontAt(vec3(p.x, 0., p.y)); float y = groundAt(p); vec3 c = vec3(p.x, y-.15, p.y); vec3 to = cameraPosition-c; to.y = 0.; float l = length(to); to /= max(l,.01); float on = inside(p)*step(-50.,uFr.w)*smoothstep(8.,3.,abs(s))*smoothstep(3.,10.,l); float hgt = mix(1.1,4.2,iA.z*iA.z)*on, wid = mix(1.4,2.6,iA.w)*on; vU = vec2(position.x+.5, position.y); vS = iA.y*7.+iA.w*3.; vK = on;
      vec3 q = c + vec3(to.z,0.,-to.x)*position.x*wid + vec3(0.,position.y*hgt,0.); gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec2 vU; varying float vS, vK; void main(){ float y = vU.y, t = uTime*.8+vS; float n = texture2D(tNoise, vec2(vU.x*.3+vS, y*.3-t*.6)).r, m = texture2D(tNoise, vec2(vU.x*.9-vS, y*.5-t)).b; float x = (vU.x-.5)*2.+(n-.5)*1.7*y+(m-.5)*.7*y; float w = mix(.85,.05,pow(y,.7)); float b = smoothstep(w,w*.1,abs(x))*smoothstep(1.,.35,y+(m-.5)*.9+(n-.5)*.6)*smoothstep(0.,.06,y); vec3 c = mix(vec3(1.3,.09,.012), vec3(3.8,1.3,.18), b*smoothstep(.7,0.,y))*b; gl_FragColor = vec4(c*vK,1.); }` }));
  m.frustumCulled = false; m.renderOrder = 54; m.name = 'front-fire'; return m;
}
/** Leaves that caught fire drift down behind the front, sparks jump up from its edge. */
function rain(n = 2200) {
  const r = rng(23), p = new Float32Array(n * 3), s = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set([r.range(-47, 47), 0, HEART.z + r.range(-6, 86)], i * 3); s.set([r(), r(), r(), r()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('iS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...FR, uTime: G.uTime, tNoise: W.tNoise, uPx: W.uPx },
    vertexShader: `attribute vec4 iS; uniform sampler2D tNoise; uniform float uTime, uPx; ${FRONT} varying vec3 vC; void main(){ vec3 p = position; float s = frontAt(p); float up = step(.72, iS.x); float life = mix(34.,13.,up)*(.6+.8*iS.y); float t = s/life; float loop = step(1.,t); t = mix(t, fract(uTime*.045*(.6+iS.w)+iS.z), loop); float on = step(0.,s)*mix(1.,step(.55,iS.w)*.7,loop);
      p.y = mix(mix(32.*iS.z+9.,.1,t), t*(5.+9.*iS.z), up*(1.-loop)); p.x += sin(uTime*(.9+iS.y)+iS.w*30.)*(.6+2.*t); p.z += cos(uTime*(.7+iS.z)+iS.x*30.)*(.6+2.*t) + t*3.; float fl = .55+.45*sin(uTime*(6.+9.*iS.w)+iS.y*40.); vC = mix(vec3(3.2,1.,.13), vec3(1.2,.09,.012), t)*fl*smoothstep(1.,.82,t)*on; float l = length(cameraPosition-p); vC *= smoothstep(1.5,5.,l); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize = on*clamp((.07+.15*iS.z*iS.z)*uPx/max(gl_Position.w,.1),1.,13.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if (d > 1.) discard; gl_FragColor = vec4(vC*(1.-d),1.); }' }));
  m.frustumCulled = false; m.renderOrder = 57; m.name = 'front-rain'; return m;
}
export function buildFront(root) { const fire = wall(), leaves = rain(); root.add(fire, leaves); return { update(p) { const w = FR.uFr.value.w, near = p.z < -70 && p.z > -200; fire.visible = near && w > -20 && w < 130; leaves.visible = near && w > -20; } }; }
