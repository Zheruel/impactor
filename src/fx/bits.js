// Small fast things: sparks, embers, blood drops, water drops, chips. One draw call. Sparks bounce, drops report where they land.
import * as THREE from 'three';
import { LIGHT, DEPTH, WET, material } from './atlas.js';
import { quad, inst, flush } from './sprites.js';
export const B = { spark: 0, drop: 1, chip: 2, water: 3, ember: 4 };
const VS = /* glsl */`attribute vec4 iPos, iCol, iVel, iPar; varying vec2 vU; varying vec3 vW; flat varying vec4 vC, vP; flat varying vec3 vL, vX, vY; ${LIGHT}
void main(){ vU = position.xy; vC = iCol; vP = iPar; vec4 mv = viewMatrix*vec4(iPos.xyz,1.); vec3 vv = (viewMatrix*vec4(iVel.xyz,0.)).xyz; float st = length(vv.xy), dist = max(-mv.z,.01), s0 = iPos.w, s = max(s0, dist*.0009), thin = min(1., s0/s*1.25), a = iVel.w;
  vec2 d = vec2(cos(a),sin(a)); float len = 0.; if (iPar.x!=2.&&st>1e-5) { d = vv.xy/st; len = st; } vec2 o = d*position.y*(s+len)+vec2(-d.y,d.x)*position.x*s; mv.xy += o; mat3 toW = transpose(mat3(viewMatrix)); vX = toW*vec3(-d.y,d.x,0.); vY = toW*vec3(d,0.); vW = cameraPosition+toW*mv.xyz; gl_Position = projectionMatrix*mv; vC.a *= smoothstep(.15,.5,dist)*(iPar.x==0.||iPar.x==4.?1.:thin); fogAt(mv.xyz);
  vL = iPar.x==0.||iPar.x==4.?vec3(0.):lightAll(mv.xyz, iPos.xyz); if (iPar.x==0.) vC.rgb *= thin; else if (iPar.x!=2.) vC.a *= mix(1.,s/(s+len),.55); if (vC.a<.004) gl_Position = vec4(2.,2.,2.,1.); }`;
const FS = /* glsl */`varying vec2 vU; varying vec3 vW; varying vec4 vF; flat varying vec4 vC, vP; flat varying vec3 vL, vX, vY; ${DEPTH} ${WET}
void main(){ float k = vP.x, r = length(vU), a; vec3 c;
  if (k<.5) { float y = vU.y*.5+.5, w = mix(.15,1.,y); a = smoothstep(w,w*.35,abs(vU.x))*smoothstep(1.,.86,vU.y)*smoothstep(0.,.25,y); float t = vP.z; vec3 cool = mix(vec3(1.,.9,.72), mix(vec3(1.,.42,.1), vec3(.7,.1,.02), smoothstep(.5,1.,t)), smoothstep(0.,.45,t)); vec3 q = vC.b>vC.r*1.2?mix(vec3(.85,1.,1.),vC.rgb,smoothstep(0.,.3,t)):cool*vC.rgb; gl_FragColor = vec4(q*a*vC.a*(1.-t*.7)*6.*mix(1.,.3,vF.a),0.); return; }
  if (k>3.5) { a = smoothstep(1.,.2,r); float fl = .6+.4*sin(vP.z*60.+vP.w*40.); gl_FragColor = vec4(mix(vec3(1.,.36,.07),vec3(.6,.07,.01),vP.z)*vC.rgb*a*vC.a*fl*5.*(1.-vP.z*vP.z)*mix(1.,.3,vF.a),0.); return; }
  vec3 v = normalize(cameraPosition-vW);
  if (k>1.5&&k<2.5) { float q = abs(vU.x)*1.1+abs(vU.y)*.9+vU.x*vU.y*(vP.w-.5)*1.6; if (q>.92) discard; float f = .55+.75*step(vU.x*.7+.1,vU.y*(vP.w>.5?1.:-1.)); c = vC.rgb*vL*f; a = 1.; }
  else { if (r>1.) discard; vec3 n = normalize(vX*vU.x+vY*vU.y*.8+v*sqrt(max(1.-r*r,.02))); a = smoothstep(1.,.75,r); if (k<1.5) c = wetBlood(vC.rgb, n, v, uSunDir, vL*1.6, vL*.6, .16, smoothstep(.3,1.,r)*.5, 4.); else { c = skyRef(refract(-v,n,.75),4.)*.7+skyRef(reflect(-v,n),4.)*.35+vL*pow(max(dot(n,normalize(v+uSunDir)),0.),40.)*2.; a *= .55; } }
  a *= vC.a; if (a<.01) discard; c = mix(c,vF.rgb,vF.a); gl_FragColor = vec4(c*a,a); }`;
const N = 22;
export class Bits {
  constructor(max = 2600) { this.max = max; this.n = 0; this.cur = 0; this.d = new Float32Array(max * N); const g = (this.g = quad()); this.a = ['iPos', 'iCol', 'iVel', 'iPar'].map((n) => inst(g, max, n)); this.onLand = null; this.mesh = new THREE.Mesh(g, material(VS, FS, {})); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; }
  /** floor: height where it lands (-1e9 for none). bounce 0..1: keeps going. stretch: seconds of motion blur. sway: ember drift. */
  add(kind, x, y, z, vx, vy, vz, life, size, r, g, b, a = 1, { grav = 0, drag = 0, stretch = 0, floor = -1e9, bounce = 0, sway = 0, shrink = 0.5, tag = 0 } = {}) { let i; if (this.n < this.max) i = this.n++; else i = this.cur = (this.cur + 1) % this.max; const d = this.d, o = i * N; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = d[o + 7] = life; d[o + 8] = size; d[o + 9] = shrink; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = a; d[o + 14] = grav; d[o + 15] = drag; d[o + 16] = stretch; d[o + 17] = kind; d[o + 18] = bounce; d[o + 19] = Math.random() * 0.98; d[o + 20] = floor; d[o + 21] = sway + tag * 100; return o; }
  clear() { this.n = 0; }
  update(dt, time, wx, wz) {
    const { d } = this, P = this.a[0].array, C = this.a[1].array, W = this.a[2].array, Q = this.a[3].array;
    for (let i = 0; i < this.n; i++) {
      const o = i * N; d[o + 6] -= dt; let dead = d[o + 6] <= 0; if (!dead && d[o + 1] < d[o + 20] && d[o + 4] < 0) { if (d[o + 18] > 0) { d[o + 1] = d[o + 20]; d[o + 4] *= -d[o + 18] * (0.6 + 0.8 * Math.random()); d[o + 3] = d[o + 3] * 0.65 + (Math.random() - 0.5) * 1.2; d[o + 5] = d[o + 5] * 0.65 + (Math.random() - 0.5) * 1.2; } else { dead = true; if (this.onLand) this.onLand(d, o); } }
      if (dead) { this.n--; if (i < this.n) d.copyWithin(o, this.n * N, this.n * N + N); i--; continue; }
      const k = Math.exp(-d[o + 15] * dt), tag = d[o + 21] >= 100, sw = d[o + 21] % 100, sd = d[o + 19] * 40; d[o + 3] *= k; d[o + 4] = d[o + 4] * k - d[o + 14] * dt; d[o + 5] *= k; if (sw) { d[o + 3] += (Math.sin(time * 5 + sd) * 7 + wx) * sw * dt; d[o + 5] += (Math.cos(time * 4.3 + sd * 1.7) * 7 + wz) * sw * dt; d[o + 4] += Math.sin(time * 6.1 + sd * 2.3) * 4 * sw * dt; } d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      const t = 1 - d[o + 6] / d[o + 7], j = i * 4, st = d[o + 16], kd = d[o + 17]; P[j] = d[o]; P[j + 1] = d[o + 1]; P[j + 2] = d[o + 2]; P[j + 3] = d[o + 8] * (1 - d[o + 9] * t); C[j] = d[o + 10]; C[j + 1] = d[o + 11]; C[j + 2] = d[o + 12]; C[j + 3] = d[o + 13] * (kd === 0 || kd === 4 ? 1 : Math.min(1, (1 - t) * 6)); W[j] = d[o + 3] * st; W[j + 1] = d[o + 4] * st; W[j + 2] = d[o + 5] * st; W[j + 3] = kd === 2 ? sd + (d[o + 7] - d[o + 6]) * (8 + sd * 0.4) : 0; Q[j] = kd; Q[j + 1] = tag ? 1 : 0; Q[j + 2] = t; Q[j + 3] = d[o + 19];
    }
    for (const a of this.a) flush(a, this.n); this.g.instanceCount = this.n;
  }
}
