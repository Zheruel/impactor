// Everything painted on or pushed out of the ground: decals, shock rings, running fire waves, rock slabs.
import * as THREE from 'three';
import { painted, SUN_DIR } from '../render/materials.js';
import { shard, merge, place } from '../sculpt/parts.js';
import { rand } from '../core/util.js';
import { ATLAS, FOG_VS, FIRE_GLSL, fogUniforms } from './atlas.js';
const V = THREE.Vector3, _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new V(), _p = new V(), _x = new V(), _y = new V(), Z = new V(0, 0, 1), UP = new V(0, 1, 0), _e = new THREE.Euler();
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

/** Decal types. Legacy callers pass 0 (blood) and 1 (scorch). */
export const D = { blood: 0, scorch: 1, hole: 2, lava: 3, splash: 4, crack: 5 };
export class Decals {
  constructor(scene, max = 300) {
    this.max = max; this.i = 0; this.count = 0; this.lo = 1e9; this.hi = -1; const g = new THREE.PlaneGeometry(1, 1), at = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('iS'); this.c = at('iC'); this.u = { ...fogUniforms(), tA: ATLAS, uT: { value: 0 }, uSun: { value: SUN_DIR } };
    const m = new THREE.ShaderMaterial({ ...PREMUL, fog: true, uniforms: this.u, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `attribute vec4 iS, iC; varying vec2 vU, vT; varying vec3 vW; flat varying vec4 vS, vC; flat varying vec3 vN, vTx, vTy; ${FOG_VS}
      void main(){ vU=uv*2.-1.; vS=iS; vC=iC; vec4 w=instanceMatrix*vec4(position,1.); vW=w.xyz; vTx=normalize(instanceMatrix[0].xyz); vTy=normalize(instanceMatrix[1].xyz); vN=normalize(instanceMatrix[2].xyz); float ty=iS.y, k=floor(iS.x*3.999); vec2 g=vec2(4.), c=vec2(k,ty==4.?2.:mod(floor(iS.x*40.),3.)==0.?0.:3.); if(ty>.5&&ty!=4.){ g=vec2(2.); c=ty==1.?vec2(0.,0.):ty==2.?vec2(1.,0.):vec2(step(.5,iS.x),1.); } vT=(c+.5+vU*.485)/g; vec4 mv=viewMatrix*w; gl_Position=projectionMatrix*mv; fogAt(mv.xyz); }`,
      fragmentShader: `uniform sampler2D tA; uniform float uT; uniform vec3 uSun; varying vec2 vU, vT; varying vec3 vW; varying vec4 vF; flat varying vec4 vS, vC; flat varying vec3 vN, vTx, vTy; ${FIRE_GLSL}
      void main(){ float age=max(uT-vS.z,0.), life=vC.w, out_=smoothstep(life,life*.72,age), a, em=0.; vec3 c; float ty=vS.y;
        if(ty<.5||ty==4.){ float v=texture2D(tA,vT).b; float grow=1.-exp(-age*16.); float th=mix(.94,.47,grow)+(1.-out_)*.5; a=smoothstep(th,th+.05,v); if(a<.02) discard; vec2 gr=vec2(dFdx(v),dFdy(v)); vec3 dx=dFdx(vW), dy=dFdy(vW); vec3 n=normalize(vN-(dx*gr.x/max(dot(dx,dx),1e-6)+dy*gr.y/max(dot(dy,dy),1e-6))*.02*step(v,.98)); vec3 e=normalize(cameraPosition-vW), h=normalize(e+uSun); float sp=pow(max(dot(n,h),0.),60.)*.7+pow(1.-max(dot(n,e),0.),4.)*.025; float dry=smoothstep(2.,16.,age);
          c=mix(vec3(.028,.001,.001),vec3(.2,.005,.003),smoothstep(th,th+.35,v))*mix(1.,.5,dry)+vec3(1.,.5,.38)*sp*(1.-dry*.75); a*=.96; }
        else if(ty==1.){ float v=texture2D(tA,vT).a; float hot=exp(-age*1.7), gr=texture2D(tA,fract(vW.xz*.31+vS.x)*.44+vec2(.03,.53)).r; a=smoothstep(.34,.42,v)*(.62+.3*step(.62,v)); float T=smoothstep(.55,1.05,v+(gr-.5)*.55)*hot*smoothstep(.15,.7,gr+hot*.55)*1.05; if(a*out_<.02) discard; vec3 ink=mix(vec3(.02,.014,.012),vec3(.006,.004,.004),step(.6,v)); c=fire(T,vC.rgb,ink,.08); em=smoothstep(.2,.5,T); }
        else if(ty==2.){ float v=texture2D(tA,vT).a; float hot=exp(-age*5.); a=smoothstep(.2,.26,v)*.92; if(a*out_<.02) discard; float rim=texture2D(tA,vT+vec2(.012,.018)).a; c=v>.9?vec3(.006,.005,.005):v>.5?vec3(.012,.01,.01):vC.rgb*.09; c+=vC.rgb*.22*step(rim,.2)*step(v,.6)*step(.2,v); float T=hot*step(.9,v)*.95; c=mix(c,fire(T,vec3(1.,.3,.05),c,.08),step(.2,T)); em=T; }
        else { float v=texture2D(tA,vT).a; float open=1.-exp(-age*14.); float th=mix(1.05,.42,open)+(1.-out_)*.6; float hot=ty==5.?exp(-age*3.):exp(-pow(age/max(life*.45,.01),2.)); a=smoothstep(th-.16,th-.1,v); if(a<.02) discard; float core=smoothstep(th,1.,v); float T=(core*1.05+.12*sin(age*5.+vU.x*9.+vU.y*7.))*hot*step(th,v); c=fire(max(T,0.),vC.rgb,vec3(.005,.003,.003),.07); em=smoothstep(.2,.4,T); out_=1.; }
        a*=out_*vS.w; c=mix(c,vF.rgb,vF.a*(1.-em*.7)); gl_FragColor=vec4(c*a,a); }` }); m.uniforms.tA = ATLAS;
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(this.mesh);
  }
  /** dir (optional) points the decal's +X along a direction, for thrown splashes. */
  add(p, n, w, h, type, time, { dir = null, life = 26, a = 1, r = 1, g = 0.26, b = 0.035 } = {}) {
    const i = this.i = (this.i + 1) % this.max; if (dir) { _x.copy(dir).addScaledVector(n, -dir.dot(n)); if (_x.lengthSq() < 1e-4) _x.set(n.y, n.z, n.x).cross(n); _x.normalize(); _y.crossVectors(n, _x); _m.makeBasis(_x, _y, n); _q.setFromRotationMatrix(_m); } else _q.setFromUnitVectors(Z, n).multiply(_r.setFromAxisAngle(Z, rand(0, 6.283)));
    _m.compose(_p.copy(p).addScaledVector(n, 0.015 + 0.00008 * i), _q, _s.set(w, h, 1)); this.mesh.setMatrixAt(i, _m); this.a.setXYZW(i, Math.random(), type, time, a); this.c.setXYZW(i, r, g, b, life); this.count = Math.max(this.count, i + 1); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i);
  }
  clear() { this.count = 0; this.i = 0; this.lo = 1e9; this.hi = -1; }
  update(time) { this.u.uT.value = time; this.mesh.count = this.count; if (this.hi < 0) return; for (const [a, k] of [[this.a, 4], [this.c, 4], [this.mesh.instanceMatrix, 16]]) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * k, (this.hi - this.lo + 1) * k); a.needsUpdate = true; } this.lo = 1e9; this.hi = -1; }
}

/** Flat expanding shock rings, and upright rings of running fire for waves the player has to jump. */
export class Waves {
  constructor(scene, max = 14, walls = 5) {
    const mk = (geo, n, mat) => { const at = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; }; const g = { p: at('iP'), c: at('iC'), n, list: Array.from({ length: n }, () => ({ on: false, x: 0, y: 0, z: 0, r: 1, t: 0, d: 1, c0: 1, c1: 1, c2: 1, seed: 0, lin: false })), i: 0 }; geo.instanceCount = 0; g.mesh = new THREE.Mesh(geo, mat); g.mesh.frustumCulled = false; scene.add(g.mesh); return g; };
    const U = () => ({ ...fogUniforms(), tA: ATLAS, uT: { value: 0 } }), inst = (src) => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(src.index); g.setAttribute('position', src.attributes.position); g.setAttribute('uv', src.attributes.uv); return g; };
    this.u1 = U(); this.u2 = U();
    this.flat = mk(inst(new THREE.RingGeometry(0.45, 1, 48, 2).rotateX(-Math.PI / 2)), max, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, fog: true, uniforms: this.u1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, vertexShader: `attribute vec4 iP, iC; varying vec2 vU; flat varying vec4 vC; flat varying float vS; ${FOG_VS} void main(){ vU=position.xz; vC=iC; vS=fract(iP.y*7.3+iP.x); vec4 mv=viewMatrix*vec4(iP.xyz+position*iP.w,1.); gl_Position=projectionMatrix*mv; fogAt(mv.xyz); }`,
      fragmentShader: `uniform sampler2D tA; varying vec2 vU; varying vec4 vF; flat varying vec4 vC; flat varying float vS; ${FIRE_GLSL} void main(){ float t=vC.w, r=length(vU); vec2 d=vU/max(r,.01); float br=texture2D(tA,vec2(.25)+d*(.09+.05*r)).a; float w=mix(.4,.06,sqrt(t))*(.35+1.1*br); float k=(.985-r)/w; float a=step(0.,k)*step(k,1.)*step(t*1.05,br*.9+.3); if(a<.01) discard; vec3 c=fire(.92-k*.62-t*.3,vC.rgb,vec3(.012,.008,.007),.06); a*=mix(1.,.55,smoothstep(.5,1.,k)); c=mix(c,vF.rgb,vF.a*.4); gl_FragColor=vec4(c*a,a); }` }));
    this.wall = mk(inst(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0)), walls, new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, fog: true, uniforms: this.u2, vertexShader: `attribute vec4 iP, iC; varying vec2 vU; varying float vR; flat varying vec4 vC; ${FOG_VS} void main(){ vR=iP.w; vU=vec2(uv.x*max(6.,floor(iP.w*4.)),uv.y); vC=iC; float h=1.3*smoothstep(0.,.05,iC.w)*smoothstep(1.,.85,iC.w); vec3 q=vec3(position.x*(iP.w-uv.y*.35),position.y*h,position.z*(iP.w-uv.y*.35)); vec4 mv=viewMatrix*vec4(iP.xyz+q,1.); gl_Position=projectionMatrix*mv; fogAt(mv.xyz); }`,
      fragmentShader: `uniform sampler2D tA; uniform float uT; varying vec2 vU; varying vec4 vF; flat varying vec4 vC; ${FIRE_GLSL} void main(){ vec2 p; float v=0.; for(int k=0;k<2;k++){ float x=vU.x*1.25+float(k)*.5, i=floor(x)+float(k)*13.; float fl=floor(uT*11.+i*.37); float tile=mod(i*5.+fl,8.), hg=.65+.35*fract(sin(i*7.3)*91.7); p=vec2(fract(x),vU.y/hg); vec2 cell=vec2(mod(tile,4.),1.-floor(tile/4.)); if(p.y<.98) v=max(v,texture2D(tA,(cell+clamp(vec2(p.x*.7+.15,p.y),.02,.98))/vec2(4.,2.)).g); } p.y=vU.y; float a=smoothstep(.1,.18,v); if(a<.02) discard; float h=(v-.2)/.8; vec3 c=fire(.42+.55*h-(p.y-.2)*.5,vC.rgb,vec3(.01),.08); c=mix(c,vF.rgb,vF.a*.4); gl_FragColor=vec4(c*a,a); }` }));
    this.flat.mesh.renderOrder = 9; this.wall.mesh.renderOrder = 9; this.u1.tA = this.u2.tA = ATLAS; this.flat.mesh.material.uniforms.tA = ATLAS; this.wall.mesh.material.uniforms.tA = ATLAS;
  }
  add(p, r, c, d, wall = false) { const g = wall ? this.wall : this.flat; const o = g.list[g.i = (g.i + 1) % g.n]; o.on = true; o.x = p.x; o.y = p.y; o.z = p.z; o.r = r; o.t = 0; o.d = d; const m = Math.max(c[0], c[1], c[2]); o.c0 = c[0] / m; o.c1 = c[1] / m; o.c2 = c[2] / m; o.lin = wall; }
  clear() { for (const g of [this.flat, this.wall]) for (const o of g.list) o.on = false; }
  update(dt, time) { this.u2.uT.value = time; for (const g of [this.flat, this.wall]) { let n = 0; for (const o of g.list) { if (!o.on) continue; o.t += dt / o.d; if (o.t >= 1) { o.on = false; continue; } const s = o.lin ? 1 + (o.r - 1) * o.t : o.r * (1 - (1 - o.t) ** 2.6); g.p.setXYZW(n, o.x, o.y + (o.lin ? -0.05 : 0.07), o.z, s); g.c.setXYZW(n, o.c0, o.c1, o.c2, o.t); n++; } g.mesh.geometry.instanceCount = n; if (n) g.p.needsUpdate = g.c.needsUpdate = true; } }
}

/** Jagged rock slabs that burst out of the floor and sink back. */
export class Slabs {
  constructor(scene, max = 150) {
    this.max = max; this.i = 0; this.mat = painted({ tex: 'stone', color: 0x4a3f3a, space: 'object', scale: 0.7, vertexColors: false, rough: 0.95, bump: 1.2, glow: { color: 0xff3a08, amount: 0 } });
    const g = merge([place(shard([0.42, 1.05, 0.2], { seed: 12, detail: 1, rough: 0.42 }), [0, 0.35, 0]), place(shard([0.24, 0.62, 0.16], { seed: 5, detail: 1, rough: 0.45 }), [0.3, 0.1, 0.05], [0.1, 0.4, -0.35])]);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = y > 0.35 ? Math.max(0.12, 1 - (y - 0.35) * 0.62) : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, this.mat, max); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; scene.add(this.mesh); this.l = Array.from({ length: max }, () => ({ on: false, x: 0, y: 0, z: 0, q: new THREE.Quaternion(), s: 1, h: 1, t: 0, rise: 0.1, hold: 1, sink: 0.8 }));
  }
  /** Leans outward from the centre by `lean` radians in direction a. */
  add(x, y, z, a, size, tall, { delay = 0, rise = 0.11, hold = 1.1, sink = 0.9, lean = 0.6 } = {}) { const o = this.l[this.i = (this.i + 1) % this.max]; o.on = true; o.x = x; o.y = y; o.z = z; _e.set(lean, 0, rand(-0.25, 0.25), 'YXZ'); o.q.setFromAxisAngle(UP, a).multiply(_q.setFromEuler(_e)).multiply(_r.setFromAxisAngle(UP, rand(-0.5, 0.5))); o.s = size; o.h = size * tall; o.t = -delay; o.rise = rise; o.hold = hold; o.sink = sink; }
  clear() { for (const o of this.l) o.on = false; }
  update(dt) { let n = 0; for (const o of this.l) { if (!o.on) continue; o.t += dt; if (o.t < 0) continue; let k; if (o.t < o.rise) { const u = o.t / o.rise; k = 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; } else if (o.t < o.rise + o.hold) k = 1; else { const u = (o.t - o.rise - o.hold) / o.sink; if (u >= 1) { o.on = false; continue; } k = 1 - u * u; } _s.set(o.s, o.h, o.s); _p.set(0, -(1 - k) * o.h * 1.5, 0).applyQuaternion(o.q); _p.x += o.x; _p.y += o.y; _p.z += o.z; this.mesh.setMatrixAt(n++, _m.compose(_p, o.q, _s)); } this.mesh.count = n; this.mesh.visible = n > 0 || !this.warmed; if (n) { this.mesh.instanceMatrix.clearUpdateRanges(); this.mesh.instanceMatrix.addUpdateRange(0, n * 16); this.mesh.instanceMatrix.needsUpdate = true; } }
}
