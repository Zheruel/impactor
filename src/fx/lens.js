// What happens on the glass: blood drops that hit the camera and drain down, and air that bends (blast waves, hot gas). Drawn into one small texture that the final pass reads:
// RG = shift of the picture in screen units, B = thickness of blood. LENS.k is 0 when nothing is there, so the final pass can skip it.
import * as THREE from 'three';
import { TEX } from './atlas.js';
import { flush, inst, quad } from './sprites.js';
export const LENS = { t: { value: null }, k: { value: 0 } };
const rnd = (a, b) => a + (b - a) * Math.random(), _v = new THREE.Vector3(), MAX = 56, WAVES = 12;
export class Lens {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, depthBuffer: false }); LENS.t.value = this.rt.texture; this.scene = new THREE.Scene(); this.cam = new THREE.Camera(); const g = (this.g = quad()); this.a = ['iA', 'iB'].map((n) => inst(g, MAX + WAVES, n)); this.D = Array.from({ length: MAX }, () => ({ t: 0, d: 1, x: 0, y: 0, s: 0, v: 0, run: 0, seed: 0, mist: false })); this.di = 0; this.W = Array.from({ length: WAVES }, () => ({ t: 0, d: 1, p: new THREE.Vector3(), r: 1, k: 1, kind: 1 })); this.wi = 0; this.cool = 0;
    // iA: centre and size in screen units, kind. iB: life 0..1, strength, run length, seed.
    this.u = { marks: TEX.marks, asp: { value: 16 / 9 } }; const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: 'attribute vec4 iA, iB; uniform float asp; varying vec2 vU; flat varying vec4 vB; flat varying float vK; void main(){ vU = position.xy; vB = iB; vK = iA.w; vec2 p = position.xy; if (iA.w<.5) p.y = p.y>0.?p.y*(1.+iB.z/max(iA.z,.001)):p.y; vU.y = p.y; gl_Position = vec4(iA.xy+p*iA.z*vec2(1./asp,1.),0.,1.); }',
      fragmentShader: /* glsl */`uniform sampler2D marks; varying vec2 vU; flat varying vec4 vB; flat varying float vK; float h(float n){ return fract(sin(n*91.7)*4375.5); } void main(){ float t = vB.x; vec2 o = vec2(0.); float b = 0.;
        if (vK<.5) { float an = atan(vU.y,vU.x), wob = .82+.10*sin(an*2.+vB.w*20.)+.06*sin(an*5.+vB.w*41.), r = length(vU)/wob, len = max(vB.z,0.); float bulb = 1.-r*r; float neck = vU.y>0.?(1.-abs(vU.x)*(2.4+vU.y*.5))*smoothstep(0.,.3,vU.y)*.5:0.; float th = max(bulb,neck); if (th<=0.) discard; th = sqrt(th); vec2 g = vec2(vU.x*2.,min(vU.y,.6)); o = -g*th*.010*vB.y; b = th*vB.y; }
        else if (vK<1.5) { float r = length(vU), w = .22, q = (r-.78)/w; if (abs(q)>1.) discard; o = normalize(vU+1e-4)*sin(q*3.1416)*.020*vB.y*(1.-t)*(1.-q*q); }
        else if (vK<2.5) { float r = length(vU); if (r>1.) discard; float x = sin(vU.x*19.+vB.w*40.+t*21.)+sin(vU.y*23.-t*34.+vB.w*17.), y = sin(vU.x*15.-t*17.+vB.w*9.)+sin(vU.y*27.-t*41.); o = vec2(x,y)*.0021*vB.y*(1.-r*r)*(1.-t); }
        else { vec2 p = vec2((step(.5,vB.w)+vU.x*.49+.5)/4., (vU.y*.49+.5)/5.); float v = texture2D(marks,p).r; b = smoothstep(.12,.5,v)*vB.y*.7; o = vec2(0.); if (b<.01) discard; }
        gl_FragColor = vec4(o,b,0.); }` }); const q = new THREE.Mesh(g, m); q.frustumCulled = false; this.scene.add(q);
  }
  /** Blood on the camera, k 0..1. Kept to the edges and corners so the aim stays clear. */
  blood(k = 0.5) { k = Math.min(1, k); if (this.cool > 0 && k < 0.5) return; this.cool = 0.12; const n = Math.round(2 + k * 9); for (let i = 0; i < n; i++) { const d = this.D[(this.di = (this.di + 1) % MAX)], a = Math.random() * 6.283, r = rnd(0.5, 1.05); d.x = Math.cos(a) * r; d.y = Math.sin(a) * r * 0.95; d.s = Math.pow(Math.random(), 2.2) * 0.052 * (0.6 + k * 0.6) + 0.007; d.t = 0; d.d = rnd(1.8, 3.6); d.v = d.s > 0.03 ? rnd(0.05, 0.22) : 0; d.run = 0; d.seed = Math.random(); d.mist = false; } if (k > 0.35) { const d = this.D[(this.di = (this.di + 1) % MAX)], s = Math.random() < 0.5 ? -1 : 1; d.x = s * rnd(0.55, 0.9); d.y = rnd(-0.7, 0.7); d.s = rnd(0.45, 0.75); d.t = 0; d.d = rnd(1.6, 2.6); d.v = 0; d.run = 0; d.seed = Math.random(); d.mist = true; } }
  /** Bent air at a world point. kind 1: a blast front that runs out to r metres. kind 2: shimmer over hot gas. */
  bend(p, r, seconds, k = 1, kind = 1) { const w = this.W[(this.wi = (this.wi + 1) % WAVES)]; w.t = 0; w.d = seconds; w.p.copy(p); w.r = r; w.k = k; w.kind = kind; }
  clear() { for (const d of this.D) d.t = d.d + 1; for (const w of this.W) w.t = w.d + 1; }
  update(dt, cam) {
    this.cool -= dt; let m = 0; const [A, B] = this.a; for (const w of this.W) { if (w.t >= w.d) continue; w.t += dt; const t = w.t / w.d; if (t >= 1) continue; _v.copy(w.p).project(cam); if (_v.z > 1 || _v.z < -1) continue; const z = w.p.distanceTo(cam.position), s = ((w.kind === 1 ? w.r * Math.pow(t, 0.55) : w.r) / Math.max(z, 0.3)) * cam.projectionMatrix.elements[5]; A.setXYZW(m, _v.x, _v.y, Math.min(s, 3), w.kind); B.setXYZW(m, t, w.k * Math.min(1, 6 / Math.max(z, 1)), 0, 0.3); m++; }
    for (const d of this.D) { if (d.t >= d.d) continue; d.t += dt; const t = d.t / d.d; if (t >= 1) continue; if (d.v) { const v = d.v * Math.max(0, Math.sin(d.t * 3 + d.seed * 9) * 0.6 + 0.6) * dt; d.y -= v; d.run = Math.min(0.32, d.run + v * 0.85); } A.setXYZW(m, d.x, d.y, d.s * (1 - t * 0.25), d.mist ? 3 : 0); B.setXYZW(m, t, Math.min(1, d.t * 16) * (1 - t * t), d.run, d.seed); m++; }
    LENS.k.value = m ? 1 : 0; this.g.instanceCount = m; if (!m) return; for (const a of this.a) flush(a, m); this.u.asp.value = cam.aspect; const r = this.r, o = r.getRenderTarget(), ac = r.autoClear, c = r.getClearAlpha(); r.getClearColor((this.cc ||= new THREE.Color())); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.scene, this.cam); r.setRenderTarget(o); r.autoClear = ac; r.setClearColor(this.cc, c);
  }
}
/** The code that post.js needs in its final pass (see docs in fx.js). Kept here so the test page and the game use the same text. */
export const LENS_GLSL = {
  uniforms: 'uniform sampler2D tLens; uniform float lensK;',
  shift: 'vec3 lens=lensK>0.?texture2D(tLens,vUv).rgb:vec3(0.); uv+=lens.rg*smoothstep(0.,.06,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));',
  tint: 'if(lens.b>.01){ float th=clamp(lens.b,0.,1.); col*=mix(vec3(1.),vec3(.34,.045,.035),smoothstep(0.,.55,th)*.85); col+=vec3(.05,.004,.003)*th*(1.-th); }',
};
