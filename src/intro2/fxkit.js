// Film effects that are pure functions of time: air bursts, fires, cloud masses, tracers, speed lines, lightning, blood on the lens.
import * as THREE from 'three';
import { TexLoader } from '../core/textures.js';
import { rng, TAU } from '../core/util.js';
export const NOISE = /* glsl */`
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn2(p); n+=a; p=mat2(.8,.6,-.6,.8)*p*2.04+3.7; a*=.5; } return s/n; }`;
/** Never touch the alpha channel: the post stack reads it. */
export const KEEP = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false };
export const ADD = { ...KEEP, blendDst: THREE.OneFactor };
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const inst = (g, n, a) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), 4));

let TEX = null; const loader = new TexLoader();
export async function filmTextures() { if (TEX) return TEX; const out = {}; await Promise.all(['storm', 'front', 'puffs', 'bursts', 'orrun', 'canopy', 'wound', 'leaves', 'rock', 'moss', 'trunk'].map(async (n) => { const pbr = { rock: 'cliff_a', moss: 'moss_a', trunk: 'trunk_a' }[n], t = await loader.loadAsync(`${import.meta.env?.BASE_URL ?? './'}tex/${pbr ? `pbr/${pbr}` : `intro2/${n}`}.webp`); t.colorSpace = n === 'storm' || n === 'puffs' ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = pbr ? THREE.RepeatWrapping : n === 'puffs' || n === 'bursts' || n === 'leaves' ? THREE.ClampToEdgeWrapping : THREE.MirroredRepeatWrapping; t.anisotropy = 8; out[n] = t; })); return (TEX = out); }

/**
 * Smoke and fire cards. list: [{ p: [x,y,z], s: size, t: start, life, kind, seed, v: [x,y,z] drift }]
 * kind 0 = air burst (flash, then torn smoke), 1 = standing fire, 2 = lasting cloud, 3 = smoke column piece (rises for ever).
 */
export class Puffs {
  constructor(tex, list, o = {}) {
    const g = quad(); inst(g, 'iP', list.flatMap((q) => [...q.p, q.s])); inst(g, 'iT', list.flatMap((q, i) => [q.t ?? 0, q.life ?? 2, q.seed ?? i * 0.618 + 0.13, q.kind ?? 0])); inst(g, 'iV', list.flatMap((q) => [...(q.v || [0, 0, 0]), q.stretch ?? 1])); g.instanceCount = list.length;
    this.u = { tP: { value: tex.puffs }, tB: { value: tex.bursts }, uT: { value: 0 }, uSmoke: { value: new THREE.Color(...(o.smoke || [0.03, 0.032, 0.036])) }, uLit: { value: new THREE.Color(...(o.lit || [0.16, 0.18, 0.22])) }, uFire: { value: o.fire ?? 9 }, uL: { value: (o.light || new THREE.Vector3(-0.6, 0.6, -0.3)).clone().normalize() }, uFog: { value: new THREE.Vector4(0, 0, 0, 0) }, uNear: { value: o.near ?? 3 }, uSoft: { value: o.soft ?? 0 }, uAmt: { value: 1 }, uFlash: { value: new THREE.Color(0, 0, 0) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...KEEP, uniforms: this.u, vertexShader: /* glsl */`attribute vec4 iP, iT, iV; uniform float uT, uNear; uniform vec3 uL; varying vec2 vU; varying vec4 vI; varying vec3 vL; varying float vN, vD, vS;
      void main(){ vS = max(uT-iT.x,0.); float ms = length(modelMatrix[0].xyz); float age = iT.w < .5 ? (uT-iT.x)/iT.y : iT.w > 2.5 ? fract((uT-iT.x)/iT.y) : .3; vec3 c = iP.xyz + iV.xyz*(iT.w > 2.5 ? age*iT.y : max(uT-iT.x, 0.)); float s = iP.w*ms;
        if (iT.w < .5) s *= .22 + .78*(1.-pow(1.-clamp(age,0.,1.), 3.)) + age*.25; if (iT.w > 2.5) s *= .35 + 1.1*age; if (age < 0. || (iT.w < .5 && age > 1.)) s = 0.;
        float a = iT.z*6.2831 + (iT.w > 1.5 ? uT*.02 : 0.); if (iT.w > .5 && iT.w < 1.5) a = 0.; vec2 q = position.xy; vec2 r = vec2(q.x*cos(a)-q.y*sin(a), q.x*sin(a)+q.y*cos(a)); if (iT.w > .5 && iT.w < 1.5) r.y = r.y*iV.w + iV.w*.8;
        vec4 mv = modelViewMatrix*vec4(c,1.); vec3 lv = normalize((viewMatrix*vec4(uL,0.)).xyz); vL = vec3(lv.x*cos(a)+lv.y*sin(a), -lv.x*sin(a)+lv.y*cos(a), lv.z); mv.xy += r*s; vN = smoothstep(uNear*.3, uNear, -mv.z); vU = q*.5+.5; vI = vec4(age, iT.z, iT.w, s); vD = length(mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`uniform sampler2D tP, tB; uniform vec3 uSmoke, uLit, uFlash; uniform vec4 uFog; uniform float uFire, uT, uAmt, uSoft; varying vec2 vU; varying vec4 vI; varying vec3 vL; varying float vN, vD, vS; ${NOISE}
      vec2 tile(vec2 u, float s){ float k = floor(fract(s*7.31)*4.); return (clamp(u,.004,.996) + vec2(mod(k,2.), floor(k*.5)))*.5; }
      void main(){ float age = vI.x, kind = vI.z; vec2 u = vU; vec3 col = vec3(0.); float al = 0.;
        if (kind > .5 && kind < 1.5) { vec2 q = vec2((u.x-.5)*2., u.y); float t = uT*1.7 + vI.y*31.; q.x += (fbm2(vec2(q.x*1.6, q.y*2.2-t),3)-.5)*.9*q.y; float n = fbm2(vec2(q.x*2.6+vI.y*9., q.y*2.4-t*1.4), 4); float w = mix(.62,.06,pow(q.y,.8)); float f = smoothstep(w, w*.2, abs(q.x)+ (.55-n)*.75)*smoothstep(1.,.55,q.y+(.5-n)*.6)*smoothstep(.0,.06,q.y); col = mix(vec3(1.,.12,.01), vec3(1.,.55,.18), f*smoothstep(.7,.0,q.y))*f*f*uFire; al = f*.35; }
        else { vec2 q = u + (vec2(fbm2(u*5.+vI.y*17.+uT*.12,3), fbm2(u*5.+vI.y*9.-uT*.1,3))-.5)*(.05+.1*min(age,1.)); float d = texture2D(tP, tile(q,vI.y), uSoft).r; float er = kind < .5 ? age*.75 : .04; float m = smoothstep(.03+er*.5, .2+er*.62, d*(1.05-length(u-.5)*.5*step(1.5,kind))); if (kind > 1.5 && kind < 2.5) m = smoothstep(.02,.75,d*1.15)*smoothstep(.5,.2,length(u-.5));
          vec2 g = vec2(texture2D(tP, tile(q+vec2(.012,0.),vI.y), uSoft).r - texture2D(tP, tile(q-vec2(.012,0.),vI.y), uSoft).r, texture2D(tP, tile(q+vec2(0.,.012),vI.y), uSoft).r - texture2D(tP, tile(q-vec2(0.,.012),vI.y), uSoft).r); vec3 n = normalize(vec3(-g*(kind > 1.5 && kind < 2.5 ? .5 : 2.2) + (u-.5)*1.7, .75)); float l = clamp(dot(n, vL)*.6+.4, 0., 1.);
          col = uSmoke*(.35+d) + uLit*l*l*(kind > 1.5 && kind < 2.5 ? .55+d*.5 : .25+d*1.1) + uFlash*(.2+l); float fade = kind < .5 ? smoothstep(1.,.35,age) : kind > 2.5 ? smoothstep(0.,.12,age)*smoothstep(1.,.5,age) : 1.; al = m*fade;
          if (kind < .5) { float hot = exp(-vS*8.); vec2 bu = (u-.5)/(.55+.6*min(age*5.,1.))+.5; vec3 b = texture2D(tB, tile(bu, vI.y+.37)).rgb; b *= step(0.,bu.x)*step(bu.x,1.)*step(0.,bu.y)*step(bu.y,1.); col += vec3(1.,.28,.05)*exp(-vS*15.)*(1.-d)*(1.-d)*m*1.4; col *= al; col += b*b*hot*uFire*1.6 + vec3(1.,.75,.5)*exp(-dot(u-.5,u-.5)*60.)*exp(-vS*18.)*uFire*3.; al *= 1.-hot*.6; }
          else { if (kind > 2.5) col += vec3(1.,.2,.03)*exp(-age*7.)*uFire*.12*(1.-l*.5); col *= al; } }
        float f = 1.-exp(-pow(vD*uFog.w,1.4)); col = mix(col, uFog.rgb*al, f*(kind < .5 ? .7 : 1.)); gl_FragColor = vec4(col*vN*uAmt, al*vN*uAmt); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = o.order ?? 6;
  }
  update(t) { this.u.uT.value = t; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Glowing shells. list: [{ p, d: unit direction, v: speed, t: phase, every: period, len, w, c: heat 0..1 }] */
export class Tracers {
  constructor(list, o = {}) {
    const g = quad(); inst(g, 'iP', list.flatMap((q) => [...q.p, q.t])); inst(g, 'iD', list.flatMap((q) => [q.d[0] * q.v, q.d[1] * q.v, q.d[2] * q.v, q.every])); inst(g, 'iS', list.flatMap((q) => [q.len, q.w, q.c ?? 1, q.life ?? q.every])); g.instanceCount = list.length;
    this.u = { uT: { value: 0 }, uCol: { value: new THREE.Color(...(o.color || [1, 0.42, 0.12])) }, uK: { value: o.k ?? 7 }, uAmt: { value: 1 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: this.u, vertexShader: /* glsl */`attribute vec4 iP, iD, iS; uniform float uT; varying vec2 vU; varying float vA; void main(){ float a = mod(uT-iP.w, iD.w); vec3 c = iP.xyz + iD.xyz*a; vec3 d = normalize(iD.xyz); vec3 v = normalize(cameraPosition-c), r = cross(d,v); float l = length(r); r = l > 1e-3 ? r/l : vec3(1.,0.,0.); float dist = distance(cameraPosition,c); float w = max(iS.y, dist*.0011); vU = position.xy; vA = step(a,iS.w)*smoothstep(0.,.05,a)*iS.y/w*iS.z; gl_Position = projectionMatrix*viewMatrix*vec4(c + d*position.y*iS.x + r*position.x*w, 1.); }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uK, uAmt; varying vec2 vU; varying float vA; void main(){ float x = 1.-abs(vU.x), y = smoothstep(-1.,.9,vU.y)*smoothstep(1.,.9,vU.y); float k = x*x*y*vA*uAmt; gl_FragColor = vec4((uCol*uK + vec3(4.,3.,2.)*smoothstep(.5,1.,x)*y)*k, 0.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
  }
  update(t) { this.u.uT.value = t; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Specks and streaks that rush past the lens: rain, sparks, torn vapour, ice. Wraps in a box around the camera. */
export class Rush {
  constructor(n = 600, box = [30, 30, 60], o = {}) {
    const r = rng(o.seed ?? 5), g = quad(); inst(g, 'iR', Array.from({ length: n * 4 }, () => r())); g.instanceCount = n;
    this.u = { uOff: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 0, 1) }, uLen: { value: o.len ?? 2 }, uW: { value: o.w ?? 0.006 }, uBox: { value: new THREE.Vector3(...box) }, uCol: { value: new THREE.Color(...(o.color || [0.5, 0.55, 0.65])) }, uA: { value: 1 } }; this.off = this.u.uOff.value;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...(o.add === false ? KEEP : ADD), side: THREE.DoubleSide, uniforms: this.u, vertexShader: /* glsl */`attribute vec4 iR; uniform vec3 uOff, uDir, uBox; uniform float uLen, uW; varying vec2 vU; varying float vA; void main(){ vec3 p = iR.xyz*uBox + uOff*(.8+.4*iR.w); p = mod(p - cameraPosition, uBox) - uBox*.5 + cameraPosition; vec3 v = cameraPosition-p; float d = length(v); vec3 s = normalize(cross(uDir, v)); vU = position.xy; vA = smoothstep(.35,1.6,d)*smoothstep(uBox.z*.5,uBox.z*.25,d)*(.3+.7*iR.w); gl_Position = projectionMatrix*viewMatrix*vec4(p + uDir*position.y*uLen*(.5+iR.w) + s*position.x*(uW*(.6+iR.y) + d*.0004), 1.); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec2 vU; varying float vA; void main(){ float k = (1.-abs(vU.x))*(1.-vU.y*vU.y)*vA*uA; gl_FragColor = vec4(uCol*k, ${o.add === false ? 'k' : '0.'}); }` })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  /** off: how far everything has travelled (metres). dir: which way it streams. */
  set(off, dir, len, a) { this.u.uOff.value.copy(off); this.u.uDir.value.copy(dir).normalize(); this.u.uLen.value = len; this.u.uA.value = a; this.mesh.visible = a > 0.003; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Forked bolts. list: [{ a, b, t, w, seed }]; each burns for a few frames after its time. */
export class Bolts {
  constructor(list) {
    this.list = list; const P = [], D = [], T = [], X = []; list.forEach((b, k) => { const r = rng(b.seed ?? k + 3), seg = (a, c, w, depth) => { let pts = [a, c]; for (let i = 0; i < 6 - depth; i++) { const o = [pts[0]]; for (let j = 1; j < pts.length; j++) { const u = pts[j - 1], v = pts[j], L = Math.hypot(v[0] - u[0], v[1] - u[1], v[2] - u[2]) * 0.17; o.push([(u[0] + v[0]) / 2 + r.range(-L, L), (u[1] + v[1]) / 2 + r.range(-L, L) * 0.5, (u[2] + v[2]) / 2 + r.range(-L, L)], v); } pts = o; }
        for (let j = 1; j < pts.length; j++) { const u = pts[j - 1], v = pts[j], d = [v[0] - u[0], v[1] - u[1], v[2] - u[2]], n = P.length / 3, q = w * (1 - (0.6 * j) / pts.length); for (const [p, s] of [[u, -1], [u, 1], [v, 1], [v, -1]]) { P.push(...p); D.push(...d, s * q); T.push(b.t, depth); } X.push(n, n + 1, n + 2, n, n + 2, n + 3); if (depth < 2 && r() < 0.11) { const L = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) * r.range(0.15, 0.4); seg(v, [v[0] + r.range(-0.7, 0.7) * L, v[1] + ((c[1] - a[1]) / Math.abs(c[1] - a[1] || 1)) * L * 0.8, v[2] + r.range(-0.7, 0.7) * L], q * 0.5, depth + 1); } } }; seg(b.a, b.b, b.w ?? 6, 0); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('iD', new THREE.Float32BufferAttribute(D, 4)); g.setAttribute('iT', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(X); this.u = { uT: { value: 0 }, uC: { value: new THREE.Color(9, 10, 14) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...ADD, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec4 iD; attribute vec2 iT; uniform float uT; varying float vX, vA; void main(){ float a = uT-iT.x; vA = a < 0. ? 0. : (a < .05 ? 1. : a < .1 ? .15 : a < .17 ? .9 : .9*exp(-(a-.17)*14.))*(iT.y > .5 ? .5 : 1.); vec3 r = normalize(cross(iD.xyz, cameraPosition-position)); float d = distance(cameraPosition, position); vX = sign(iD.w); gl_Position = projectionMatrix*viewMatrix*vec4(position + r*sign(iD.w)*max(abs(iD.w), d*.0012), 1.); if (vA < .01) gl_Position = vec4(2.,2.,2.,1.); }',
      fragmentShader: 'uniform vec3 uC; varying float vX, vA; void main(){ float x = 1.-abs(vX); gl_FragColor = vec4(uC*x*x*vA, 0.); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  /** Light in the whole sky from every bolt at time t, 0..1. */
  glow(t) { let k = 0; for (const b of this.list) { const a = t - b.t; if (a < 0 || a > 0.6) continue; k += (a < 0.05 ? 1 : a < 0.1 ? 0.2 : a < 0.17 ? 0.85 : 0.85 * Math.exp(-(a - 0.17) * 9)) * (b.k ?? 1); } return Math.min(1.4, k); }
  update(t) { this.u.uT.value = t; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
/** Blood and water on the lens, drawn in the arms' scene just in front of the camera. */
export function createLens() {
  const u = { uA: { value: 0 }, uAge: { value: 0 }, uAsp: { value: 1.6 }, uWet: { value: 0 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...KEEP, depthTest: false, uniforms: u, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = vec4(position.xy, -.99, 1.); }', fragmentShader: /* glsl */`${NOISE} uniform float uA, uAge, uAsp, uWet; varying vec2 vU;
    void main(){ vec2 p = vec2(vU.x*uAsp, vU.y); float r = length(p), an = atan(p.y,p.x); float run = uAge*.9; vec2 q = vec2(an*3.2, log(r+.06)*1.4 - run*.5); float n = fbm2(q*vec2(2.2,1.1)+3., 4), n2 = fbm2(p*7.+vec2(0.,run*.4),3), sp = vn2(p*22.+9.)*vn2(p*9.+3.); float edge = smoothstep(.25,1.5,r); float th = n*.75 + n2*.35 + edge*.55 + sp*.3; float cut = mix(1.5,.72,uA); float k = smoothstep(cut, cut+.09, th); float thick = smoothstep(cut, cut+.4, th); vec3 c = mix(vec3(.16,.008,.005), vec3(.028,.001,.001), thick); float hl = smoothstep(.02,.0,abs(th-cut-.07))*.25; float al = k*(.72+.25*thick); vec3 col = (c + hl*vec3(.5,.45,.5))*al;
      gl_FragColor = vec4(col, al); }` })); m.frustumCulled = false; m.renderOrder = 50; return { mesh: m, u };
}
void TAU;
