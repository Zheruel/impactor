// Billboard particles. Volumes = painted fire, smoke, blood sheets and flash shapes, depth sorted. Bits = sparks, embers, droplets, chips.
// Both use premultiplied alpha, so light-emitting and light-blocking sprites share one draw call and layer correctly.
import * as THREE from 'three';
import { SUN_DIR } from '../render/materials.js';
import { ATLAS, FOG_VS, FIRE_GLSL, fogUniforms } from './atlas.js';

/** Legacy shape numbers, still accepted by the `add` functions. */
export const SHAPE = { soft: 0, spark: 1, blob: 2, smoke: 3, ring: 4, flame: 5 };
/** Volume kinds. */
export const K = { billow: 0, flame: 1, blood: 2, star: 3, ring: 4, shatter: 5, streak: 6, glyph: 7 };

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
const inst = (g, max, name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
const flush = (a, n, size) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * size); a.needsUpdate = true; } };
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

const VS_VOL = `attribute vec4 iPos, iCol, iVel, iPar; varying vec2 vU, vT, vL; varying vec4 vC; flat varying vec4 vP; uniform vec3 uSun; ${FOG_VS}
void main(){
  vU=position.xy; vC=iCol; vP=iPar; float kind=floor(iPar.x/32.), tile=iPar.x-kind*32.; vec4 mv=viewMatrix*vec4(iPos.xyz,1.); float dist=length(mv.xyz), size=iPos.w; if(kind==2.) size*=smoothstep(.6,2.8,dist); float ca=cos(iVel.w), sa=sin(iVel.w); vec2 ax=vec2(1.); mat2 R=mat2(ca,sa,-sa,ca);
  vec3 vv=(viewMatrix*vec4(iVel.xyz,0.)).xyz; float st=length(vv.xy);
  if(kind==1.||kind==2.||kind==6.){ vec2 d=st>1e-4?vv.xy/st:vec2(ca,sa); if(kind==1.){ d=normalize(vv.xy*.4+vec2(0.,1.2)); float c1=cos(iVel.w*.12), s1=sin(iVel.w*.12); d=mat2(c1,s1,-s1,c1)*d; R=mat2(d.y,-d.x,d.x,d.y); ax=vec2(.62,1.); } else { R=mat2(d.x,d.y,-d.y,d.x); if(kind==6.){ R=mat2(ca,sa,-sa,ca); ax=vec2(1.,.1); } else ax=vec2(1.+min(st*.05,.8),1.); if(kind==2.&&tile>=8.&&tile<12.) ax.y=.42; } }
  vec2 o=R*(position.xy*ax*size); if(kind==1.) o+=R*vec2(0.,size*.55);
  mv.xy+=o; gl_Position=projectionMatrix*mv; float lift=min(size*.7,1.4)*min(1.,dist*.12); vec4 q=projectionMatrix*vec4(mv.xy,mv.z+lift,1.); if(kind!=3.&&q.w>.2) gl_Position.z=q.z/q.w*gl_Position.w;
  float near=kind<2.?smoothstep(.4,.85,size/max(dist-.25,.05)):0.; if(vC.a>1.5){ vC.a=1.; near=0.; } vP.y=max(vP.y,near*1.05); if(vC.a<.003||near>=1.) gl_Position=vec4(2.,2.,2.,1.);
  vec2 grid=kind==0.?vec2(2.):vec2(4.,kind==1.?2.:4.); vec2 cell=vec2(mod(tile,grid.x), grid.y-1.-floor(tile/grid.x)); vec2 m=position.xy; if(iPar.w<.5&&kind!=2.) m.x=-m.x; if(iPar.w<.5&&kind==2.) m.y=-m.y; vT=(cell+.5+m*.485)/grid;
  vec3 sv=(viewMatrix*vec4(uSun,0.)).xyz; vec2 l=vec2(dot(sv.xy,R[0]),dot(sv.xy,R[1])); if(iPar.w<.5) l.x=-l.x; vL=normalize(l+vec2(1e-4,.35))/grid; fogAt(mv.xyz);
}`;
// vP: kind*32+tile, erosion 0..1, heat, seed
const FS_VOL = `uniform sampler2D tA; uniform vec3 uLit, uAmb; varying vec2 vU, vT, vL; varying vec4 vC, vF; flat varying vec4 vP; ${FIRE_GLSL}
float h1(float n){ return fract(sin(n*91.345+7.13)*47453.5); }
void main(){ float kind=floor(vP.x/32.), t=vP.y, heat=vP.z, seed=vP.w, r=length(vU), a, em=0.; vec3 c;
  if(kind==0.){ if(r>1.) discard; float v=texture2D(tA,vT).r; float h=clamp((v-.2)/.8,0.,1.); float f=h*.34+(1.-r)*.86+.05; float e=t*t*.35+t*.8; a=smoothstep(.1,.16,v)*smoothstep(e,e+.045,f); if(a<.01) discard;
    float lit=clamp((v-texture2D(tA,vT+vL*.075).r)*2.2+.42,0.,1.); float edge=smoothstep(e+.16,e+.03,f); vec3 cold=mix(vC.rgb*(.06+.3*h),vC.rgb,lit*lit*(.35+.65*h)); float T=heat*(.62+.62*h)-r*.16*heat-edge*.22*(1.-heat*.3); vec3 tint=vec3(1.,.26,.035); if(heat>0.) { tint=vC.rgb; cold=mix(uAmb*(.3+h),uLit,lit*lit*(.3+.7*h)); } c=fire(T,tint,cold,.07); em=smoothstep(.2,.5,T); }
  else if(kind==1.){ float v=texture2D(tA,vT).g; float h=clamp((v-.2)/.8,0.,1.), y=vU.y*.5+.5; float f=h*.45+(1.-y)*.55+.1; float e=t; a=smoothstep(.1,.17,v)*smoothstep(e,e+.05,f); if(a<.01) discard; float T=heat*(.5+.6*h)+(.35-y)*.45*heat; c=fire(max(T,.2),vC.rgb,uAmb,.08); em=.85; }
  else if(kind==2.){ float v=texture2D(tA,vT).b; float th=mix(.38,.86,t); a=smoothstep(th,th+.07,v); if(a<.01) discard; float gx=v-texture2D(tA,vT+vL*.06).b; float gl=smoothstep(.05,.16,gx)*(1.-t); c=mix(vC.rgb*.5,vC.rgb*1.1,smoothstep(th+.05,th+.4,v)*(.5+gl)); c=mix(vC.rgb*.16,c,smoothstep(th+.03,th+.12,v))+vec3(.6,.2,.14)*step(.45,gl)*.6; }
  else if(kind==3.){ float an=atan(vU.y,vU.x)/6.28318; float n=floor(6.+seed*4.); float x=an*n+seed*9.; float i=floor(x), fr=abs(fract(x)-.5)*2.; float len=h1(mod(i,n)+seed*13.); len=.22+.76*len*len; float sp=len*pow(1.-fr,2.2)+.17; float k=sp*(1.-t*t*.65); float hole=t*t*.55; a=step(r,k)*step(hole*k*1.4,r); if(a<.01) discard; float q=1.-r/max(k,.01); c=fire(.42+q*.75+(1.-t)*.12,vC.rgb,vC.rgb,.05); em=1.; }
  else if(kind==4.){ float an=atan(vU.y,vU.x); float br=texture2D(tA,vec2(.25,.75)+vec2(cos(an),sin(an))*(.1+.02*seed)+vec2(r*.05)).r; float w=mix(.2,.035,sqrt(t))*(.55+.9*br); float R=.93-w; float d=abs(r-R)/w; a=step(d,1.)*step(t*.95,br*.8+.35); if(a<.01) discard; c=fire(.98-d*.55-t*.35,vC.rgb,vC.rgb*.2,.06); em=.9; }
  else if(kind==5.){
    // Broken-glass fracture: jagged radial cracks, polygon rings between them, facets that flash and fall away from the centre outward.
    float an=atan(vU.y,vU.x)/6.28318+.5; float jag=(abs(fract(r*4.3+seed*7.)-.5)-.25)*.05+(abs(fract(r*11.+seed*3.)-.5)-.25)*.02; float n=13.; float x=(an+jag*(.4+r))*n+seed*5.; float i=floor(x), f=fract(x); float w0=(h1(mod(i,n)+seed)-.5)*.5, w1=(h1(mod(i+1.,n)+seed)-.5)*.5; float dl=min(abs(f-w0*.0), abs(1.-f+w1*.0))*6.283/n*r; float front=.12+1.02*(1.-pow(1.-min(t*2.6,1.),3.)), back=smoothstep(.04,.95,t)*1.05; float len=.55+.45*h1(mod(i+floor(f+.5),n)+seed*21.);
    float ringR=(floor(r*4.+h1(mod(i,n)*3.1+seed)*.9)+.0); float rr=abs(fract(r*4.+h1(mod(i,n)*3.1+seed)*.9)-.0)/4.; rr=min(rr,.25-rr); float cell=h1(mod(i,n)*7.+ringR*3.3+seed*11.);
    float lw=(.022*(1.-r*.75)+.004)*(1.-t*.6)*vC.a; float line=step(dl,lw)*step(r,len*front); float arc=step(rr,lw*.55)*step(.45,cell)*step(r,len*front*.9); float ln=max(line,arc)*step(back*.8,r+cell*.25); float ink=max(step(dl,lw*2.4+.004),step(rr,lw*1.4)*step(.45,cell))*step(r,len*front)*step(back*.8,r+cell*.25); float facet=step(.62,cell)*step(r,min(front,.95)*len)*step(back,r)*(1.-t); 
    if(ln+ink+facet<.01) discard; vec3 hot=mix(vC.rgb,vec3(1.),.72)*2.6; c=mix(vec3(0.,.012,.012),vC.rgb*1.25,facet*.75); c=mix(c,hot,ln); a=max(ln,max(ink*.85,facet*.5)); em=1.; gl_FragColor=vec4(c*a,a); return; }
  else if(kind==7.){
    // Parry mark: ink disc, hard cyan ring, spinning four-point star. Nothing else in the game has this outline.
    float d1=min(abs(vU.x),abs(vU.y)), d2=max(abs(vU.x),abs(vU.y)); float st=step(d2+d1*5.5,.98), core=step(d2+d1*2.2,.5), ring=step(abs(r-.7),.085); a=max(step(r,.86),step(d2+d1*4.2,1.)); if(a<.5) discard; c=vec3(0.,.02,.02); c=mix(c,vC.rgb*1.7,max(st,ring)); c=mix(c,vec3(.9,1.,1.)*3.,max(core,st*step(d2+d1*9.,.8))); em=1.; }
  else { float y=abs(vU.y), x=abs(vU.x); float w=pow(max(1.-x,0.),2.2)*(1.-t); a=step(y,w)*vC.a; if(a<.01) discard; c=fire(.5+(1.-y/max(w,.001))*.6,vC.rgb,vC.rgb,.08); em=1.; }
  c=mix(c,vF.rgb,vF.a*mix(1.,.28,em)); a*=vC.a; gl_FragColor=vec4(c*a,a); }`;

/** Depth-sorted painted sprites. */
export class Volumes {
  constructor(max) {
    this.max = max; this.n = 0; const N = 26; this.N = N; this.d = new Float32Array(max * N); this.cur = 0; const g = quad(); this.aPos = inst(g, max, 'iPos', 4); this.aCol = inst(g, max, 'iCol', 4); this.aVel = inst(g, max, 'iVel', 4); this.aPar = inst(g, max, 'iPar', 4); this.key = new Float32Array(max); this.ord = new Uint16Array(max); this.tmp = new Uint16Array(max); this.bucket = new Uint16Array(257);
    this.uniforms = { ...fogUniforms(), tA: ATLAS, uSun: { value: SUN_DIR }, uLit: { value: new THREE.Color(0.1, 0.082, 0.074) }, uAmb: { value: new THREE.Color(0.016, 0.012, 0.012) } };
    this.mat = new THREE.ShaderMaterial({ ...PREMUL, fog: true, uniforms: this.uniforms, vertexShader: VS_VOL, fragmentShader: FS_VOL }); this.mat.uniforms.tA = ATLAS; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.g = g;
  }
  /** s0..s1 size, h0..h1 heat and e0..e1 erosion over life. Tint is the fire colour (largest channel 1) when hot, else the lit smoke or blood colour. Returns the record offset; add to d[o + 6] to delay the start. */
  add(kind, tile, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, h0 = 0, h1 = 0, grav = 0, drag = 0, spin = 0, e0 = 0, e1 = 1, grow = 2) {
    let i; if (this.n < this.max) i = this.n++; else i = this.cur = (this.cur + 1) % this.max; const d = this.d, o = i * this.N; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = a; d[o + 14] = h0; d[o + 15] = h1; d[o + 16] = grav; d[o + 17] = drag; d[o + 18] = Math.random() * 6.283; d[o + 19] = spin; d[o + 20] = kind * 32 + tile; d[o + 21] = Math.random() * 0.98; d[o + 22] = e0; d[o + 23] = e1; d[o + 24] = grow; d[o + 25] = 0; return o;
  }
  /** Draws a sprite for this frame only: things the game moves itself. Alpha 2 marks it as exempt from the fade near the camera. */
  now(kind, tile, x, y, z, vx, vy, vz, size, r, g, b, a, heat, erode, rot, seed) { const o = this.add(kind, tile, x, y, z, vx, vy, vz, 1, size, size, r, g, b, 2, heat, heat, 0, 0, 0, erode, erode, 1), d = this.d; d[o + 18] = rot; d[o + 21] = seed; d[o + 25] = 1; }
  /** real: unscaled seconds. Sprites marked with d[o + 25] = 3 keep fading during slow motion. */
  update(dt, cam, real = dt) {
    const { d, N } = this; for (let i = 0; i < this.n; i++) { const o = i * N; if (d[o + 25] === 1) { d[o + 25] = 2; continue; } d[o + 6] -= d[o + 25] === 3 ? Math.max(dt, real * 0.75) : dt; if (d[o + 6] <= 0 || d[o + 25] === 2) { this.n--; if (i < this.n) d.copyWithin(o, this.n * N, this.n * N + N); i--; continue; } if (d[o + 6] > d[o + 7]) continue; const k = Math.exp(-d[o + 17] * dt); d[o + 3] *= k; d[o + 4] = d[o + 4] * k - d[o + 16] * dt; d[o + 5] *= k; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 18] += d[o + 19] * dt; }
    const n = this.n, { key, ord, tmp, bucket } = this, e = cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], cx = e[12], cy = e[13], cz = e[14]; bucket.fill(0);
    for (let i = 0; i < n; i++) { const o = i * N, z = (d[o] - cx) * fx + (d[o + 1] - cy) * fy + (d[o + 2] - cz) * fz; const b = 255 - Math.max(0, Math.min(255, (Math.sqrt(Math.max(0, z)) * 26) | 0)); tmp[i] = b; bucket[b + 1]++; } for (let i = 1; i < 257; i++) bucket[i] += bucket[i - 1]; for (let i = 0; i < n; i++) ord[bucket[tmp[i]]++] = i;
    const P = this.aPos.array, C = this.aCol.array, W = this.aVel.array, Q = this.aPar.array; let m = 0;
    for (let s = 0; s < n; s++) { const o = ord[s] * N; if (d[o + 6] > d[o + 7]) continue; const t = 1 - d[o + 6] / d[o + 7], j = m++ * 4, e0 = d[o + 22], h = d[o + 14] + (d[o + 15] - d[o + 14]) * Math.min(1, t * 1.25);
      P[j] = d[o]; P[j + 1] = d[o + 1]; P[j + 2] = d[o + 2]; P[j + 3] = d[o + 8] + (d[o + 9] - d[o + 8]) * (1 - Math.pow(1 - t, d[o + 24])); C[j] = d[o + 10]; C[j + 1] = d[o + 11]; C[j + 2] = d[o + 12]; C[j + 3] = d[o + 13]; W[j] = d[o + 3]; W[j + 1] = d[o + 4]; W[j + 2] = d[o + 5]; W[j + 3] = d[o + 18]; Q[j] = d[o + 20]; Q[j + 1] = e0 + (d[o + 23] - e0) * t; Q[j + 2] = h; Q[j + 3] = d[o + 21]; }
    this.g.instanceCount = m; flush(this.aPos, m, 4); flush(this.aCol, m, 4); flush(this.aVel, m, 4); flush(this.aPar, m, 4);
  }
}

const VS_BIT = `attribute vec4 iPos, iCol, iVel, iPar; varying vec2 vU; varying vec4 vC; flat varying vec4 vP; ${FOG_VS}
void main(){ vU=position.xy; vC=iCol; vP=iPar; vec4 mv=viewMatrix*vec4(iPos.xyz,1.); vec3 vv=(viewMatrix*vec4(iVel.xyz,0.)).xyz; float st=length(vv.xy), dist=-mv.z, s=max(iPos.w,dist*(iPar.x<.5?0.:.0012)); if(iPar.x>.5){ float k=smoothstep(.4,2.,dist); s*=k; st*=k; vv*=k; } vec2 o; if(st>.0001&&iPar.x>.5){ vec2 d=vv.xy/st; o=d*position.y*(s+st)+vec2(-d.y,d.x)*position.x*s; } else { float a=iVel.w; o=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy*s; } mv.xy+=o; gl_Position=projectionMatrix*mv; vC.a*=smoothstep(.12,.4,dist); fogAt(mv.xyz); vC.rgb=mix(vC.rgb,vF.rgb*vC.a,vF.a*(iPar.y>.5?1.:.25)); }`;
const FS_BIT = `varying vec2 vU; varying vec4 vC, vF; flat varying vec4 vP; void main(){ float s=vP.x, r=length(vU), a; vec3 c=vC.rgb; if(s<.5){ a=pow(max(1.-r,0.),2.); } else if(s<1.5){ float y=vU.y*.5+.5; float w=mix(.12,1.,y)*step(vU.y,1.-abs(vU.x)*.3); a=step(abs(vU.x),w); c*=mix(.35,1.35,y)*(1.+step(abs(vU.x),w*.45)); } else if(s<2.5){ a=step(r,.95); c*=mix(.45,1.,step(r,.68)); c+=vec3(.5,.22,.16)*step(length(vU-vec2(-.25,.35)),.22)*vC.a; } else { float k=abs(vU.x)*1.15+abs(vU.y)*.95+vU.x*vU.y*(vP.z-.5)*1.4; a=step(k,.9); c*=mix(.55,1.5,step(vU.x*.6+.1,vU.y)); }
  a*=vC.a; if(a<.01) discard; gl_FragColor=vec4(c*a,a*vP.y); }`;
/** Bit shapes. */
export const B = { soft: 0, spark: 1, drop: 2, chip: 3 };
/** Small unsorted particles. Dies on its floor height, if it has one, and reports the landing. */
export class Bits {
  constructor(max) {
    const N = 22; this.N = N; this.max = max; this.n = 0; this.cur = 0; this.d = new Float32Array(max * N); const g = quad(); this.aPos = inst(g, max, 'iPos', 4); this.aCol = inst(g, max, 'iCol', 4); this.aVel = inst(g, max, 'iVel', 4); this.aPar = inst(g, max, 'iPar', 4); this.onLand = null;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, fog: true, uniforms: fogUniforms(), vertexShader: VS_BIT, fragmentShader: FS_BIT })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.g = g;
  }
  /** solid: 0 emits light, 1 covers what is behind. floor: height where it dies (-1e9 for none). flutter: ember drift. */
  add(shape, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, grav = 0, drag = 0, stretch = 0, solid = 0, floor = -1e9, flutter = 0) {
    let i; if (this.n < this.max) i = this.n++; else i = this.cur = (this.cur + 1) % this.max; const d = this.d, o = i * this.N; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = a; d[o + 14] = grav; d[o + 15] = drag; d[o + 16] = stretch; d[o + 17] = shape; d[o + 18] = solid; d[o + 19] = Math.random() * 0.98; d[o + 20] = floor; d[o + 21] = flutter; return o;
  }
  update(dt, time) {
    const { d, N } = this, P = this.aPos.array, C = this.aCol.array, W = this.aVel.array, Q = this.aPar.array;
    for (let i = 0; i < this.n; i++) {
      const o = i * N; d[o + 6] -= dt; let dead = d[o + 6] <= 0; if (!dead && d[o + 1] < d[o + 20]) { dead = true; if (d[o + 18] > 0.5 && this.onLand) this.onLand(d[o], d[o + 20], d[o + 2], d[o + 8], d[o + 17]); } if (dead) { this.n--; if (i < this.n) d.copyWithin(o, this.n * N, this.n * N + N); i--; continue; }
      const k = Math.exp(-d[o + 15] * dt), fl = d[o + 21], sd = d[o + 19] * 40; d[o + 3] = d[o + 3] * k + (fl ? Math.sin(time * 5 + sd) * fl * dt * 9 : 0); d[o + 4] = d[o + 4] * k - d[o + 14] * dt; d[o + 5] = d[o + 5] * k + (fl ? Math.cos(time * 4.3 + sd * 1.7) * fl * dt * 9 : 0); d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      const t = 1 - d[o + 6] / d[o + 7], j = i * 4, st = d[o + 16], solid = d[o + 18], fade = solid > 0.5 ? 1 : 1 - t * t; P[j] = d[o]; P[j + 1] = d[o + 1]; P[j + 2] = d[o + 2]; P[j + 3] = d[o + 8] + (d[o + 9] - d[o + 8]) * t; C[j] = d[o + 10] * fade; C[j + 1] = d[o + 11] * fade; C[j + 2] = d[o + 12] * fade; C[j + 3] = d[o + 13]; W[j] = d[o + 3] * st; W[j + 1] = d[o + 4] * st; W[j + 2] = d[o + 5] * st; W[j + 3] = sd + (d[o + 17] === 3 ? time * (6 + sd * 0.2) : 0); Q[j] = d[o + 17]; Q[j + 1] = solid; Q[j + 2] = d[o + 19];
    }
    const n = this.n; this.g.instanceCount = n; flush(this.aPos, n, 4); flush(this.aCol, n, 4); flush(this.aVel, n, 4); flush(this.aPar, n, 4);
  }
}
