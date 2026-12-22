// Streaks in the air: bullet tracers, beams and the ribbons behind fast things. One instanced draw call.
import * as THREE from 'three';
import { ATLAS, FIRE_GLSL } from './atlas.js';
const V = THREE.Vector3, PTS = 14;
const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export class Trails {
  constructor(scene, max = 700, ribbons = 48) {
    this.max = max; this.n = 0; this.tr = Array.from({ length: 96 }, () => ({ a: new V(), b: new V(), t: 0, d: 1, w: 0, r: 1, g: 1, bl: 1, m: 0, l: 1 })); this.ti = 0; this.rb = Array.from({ length: ribbons }, () => ({ key: null, p: new Float32Array(PTS * 3), n: 0, w: 1, c: [1, 1, 1], m: 0, idle: 0, acc: 0, len: PTS, on: false }));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.A = at('iA'); this.B = at('iB'); this.C = at('iC'); this.M = at('iM'); g.instanceCount = 0; this.u = { tA: ATLAS, uT: { value: 0 } };
    // iA start+width, iB end+width, iC tint+strength, iM mode, u at start, u at end, seed. Modes: 0 tracer, 1 beam, 2 clean ribbon, 3 burning ribbon.
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: this.u, vertexShader: 'attribute vec4 iA,iB,iC,iM; varying vec2 vU; varying float vL; flat varying vec4 vC, vM; void main(){ vC=iC; vM=iM; vec4 a=viewMatrix*vec4(iA.xyz,1.), b=viewMatrix*vec4(iB.xyz,1.); float zn=-.12; vec3 d=b.xyz-a.xyz; if(a.z>zn&&b.z<zn) a.xyz+=d*((zn-a.z)/d.z); else if(b.z>zn&&a.z<zn) b.xyz-=d*((zn-b.z)/-d.z); vL=length(d)*position.y; vec4 p=mix(a,b,position.y); vec3 n=normalize(cross(b.xyz-a.xyz+vec3(1e-5),p.xyz)); float w=mix(iA.w,iB.w,position.y); if(iM.x!=1.) w*=smoothstep(.4,6.,-p.z); w=max(w,-p.z*.0011*step(.0005,w)); p.xyz+=n*position.x*w; vU=vec2(position.x,mix(iM.y,iM.z,position.y)); gl_Position=projectionMatrix*p; if(a.z>zn&&b.z>zn) gl_Position=vec4(2.,2.,2.,1.); }',
      fragmentShader: `uniform sampler2D tA; uniform float uT; varying vec2 vU; varying float vL; flat varying vec4 vC, vM; ${FIRE_GLSL} void main(){ float x=abs(vU.x), a, T; float m=vM.x;
        if(m<.5){ a=step(x,.95)*smoothstep(0.,.12,vU.y); T=.5+(1.-x)*.62*vU.y; }
        else if(m<1.5){ float v=texture2D(tA,vec2(fract(vL*.11-uT*3.1+vM.w)*.46+.02,.75+vU.x*.2)).r; a=step(x,.62+.55*v); T=1.12-x*.75+(v-.5)*.55; }
        else if(m<2.5){ a=step(x,1.); T=.38+(1.-x)*.8*vU.y; }
        else { float v=texture2D(tA,vec2(fract(vL*.16+vM.w+vU.y*.7)*.46+.02,.75+vU.x*.2)).r; float e=(1.-vU.y); a=step(e*.8,v+.12)*step(x,.45+.75*v); T=vU.y*1.05-x*.35+(v-.5)*.5; }
        a*=vC.a; if(a<.02) discard; vec3 c=fire(T,vC.rgb,vec3(.014,.01,.01),.07); gl_FragColor=vec4(c*a,a); }` })); this.mesh.material.uniforms.tA = ATLAS; this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; scene.add(this.mesh);
  }
  tracer(a, b, c, w, d) { const t = this.tr[this.ti = (this.ti + 1) % this.tr.length], k = Math.max(c[0], c[1], c[2]); t.a.copy(a); t.b.copy(b); t.t = t.d = d; t.w = w; t.r = c[0] / k; t.g = c[1] / k; t.bl = c[2] / k; t.m = w > 0.12 ? 1 : 0; t.l = a.distanceTo(b); }
  /** Call every frame with the thing's position. `key` is any object that lives as long as the thing does. mode 2 clean, 3 burning. */
  ribbon(key, p, c, w, dt, mode = 2, len = PTS) {
    let r = null, free = null; for (const q of this.rb) { if (q.on && q.key === key) { r = q; break; } if (!q.on && !free) free = q; } if (!r) { if (!free) return; r = free; r.on = true; r.key = key; r.n = 0; r.acc = 0; } const k = Math.max(c[0], c[1], c[2]); r.c[0] = c[0] / k; r.c[1] = c[1] / k; r.c[2] = c[2] / k; r.w = w; r.m = mode; r.idle = 0; r.len = Math.min(len, PTS);
    if (r.n) { const dx = p.x - r.p[0], dy = p.y - r.p[1], dz = p.z - r.p[2]; if (dx * dx + dy * dy + dz * dz > 400) r.n = 0; } r.acc += dt; if (r.n < 2 || r.acc > 0.011) { r.acc = 0; r.p.copyWithin(3, 0, (PTS - 1) * 3); r.n = Math.min(r.n + 1, r.len); } r.p[0] = p.x; r.p[1] = p.y; r.p[2] = p.z; if (r.n === 1) { r.p[3] = p.x; r.p[4] = p.y; r.p[5] = p.z; r.n = 2; }
  }
  _seg(ax, ay, az, aw, bx, by, bz, bw, r, g, b, k, m, u0, u1, s) { if (this.n >= this.max) return; const n = this.n++; this.A.setXYZW(n, ax, ay, az, aw); this.B.setXYZW(n, bx, by, bz, bw); this.C.setXYZW(n, r, g, b, k); this.M.setXYZW(n, m, u0, u1, s); }
  clear() { for (const r of this.rb) { r.on = false; r.key = null; } for (const t of this.tr) t.t = 0; }
  update(dt, time) {
    this.u.uT.value = time; this.n = 0; for (const t of this.tr) { if (t.t <= 0) continue; const k = t.t / t.d;
      if (t.m) this._seg(t.a.x, t.a.y, t.a.z, t.w * 0.7, t.b.x, t.b.y, t.b.z, t.w, t.r, t.g, t.bl, 1, 1, 0, 1, 0); else { const span = Math.min(1, 9 / Math.max(t.l, 1)), h = Math.min(1, (1 - k) * 1.9 + Math.min(0.9, 7 / Math.max(t.l, 1))), q = Math.max(0, h - span); const { a, b } = t; this._seg(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q, a.z + (b.z - a.z) * q, t.w * 0.25, a.x + (b.x - a.x) * h, a.y + (b.y - a.y) * h, a.z + (b.z - a.z) * h, t.w * (0.5 + 0.5 * k), t.r, t.g, t.bl, 1, 0, 0, 1, 0); } t.t -= dt; }
    for (const r of this.rb) { if (!r.on) continue; r.idle += dt; if (r.idle > 0.03 && dt > 0.002) { if (--r.n < 2) { r.on = false; r.key = null; continue; } } const p = r.p, N = r.n; for (let i = 0; i < N - 1; i++) { const u1 = 1 - i / (N - 1), u0 = 1 - (i + 1) / (N - 1), j = i * 3; this._seg(p[j + 3], p[j + 4], p[j + 5], r.w * u0, p[j], p[j + 1], p[j + 2], r.w * u1, r.c[0], r.c[1], r.c[2], 1, r.m, u0, u1, i * 0.13); } }
    const n = this.n; this.mesh.geometry.instanceCount = n; if (n) for (const a of [this.A, this.B, this.C, this.M]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}
