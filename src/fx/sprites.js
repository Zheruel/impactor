// Camera-facing volumes: smoke, dust, mist, explosions, flames, sheets of blood, flashes and enemy shots. One draw call, sorted back to front, lit by the scene, soft against the level.
import * as THREE from 'three';
import { TEX, BOOM, LIGHT, DEPTH, WET, FIRE, material } from './atlas.js';

/** puff: dust, smoke, mist. boom: simulated explosion. flame: looping fire. air: liquid sheet or string. flash: hot burst. orb: enemy shot. */
export const K = { puff: 0, boom: 1, flame: 2, air: 3, flash: 4, orb: 5 };
export const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
export const inst = (g, max, name, size = 4) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
export const flush = (a, n) => { a.clearUpdateRanges(); if (n) { a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };

const VS = /* glsl */`attribute vec4 iPos, iCol, iVel, iPar; varying vec2 vU; varying vec3 vW; flat varying vec4 vC, vP; flat varying vec3 cR, cL, cT, cB, cF, cK, vX, vY; flat varying float vSoft; ${LIGHT}
vec3 axR, axU;
void put(vec3 l, vec3 c){ vec3 q = vec3(dot(l,axR), dot(l,axU), l.z), w = q*q; if (q.x>0.) cR += c*w.x; else cL += c*w.x; if (q.y>0.) cT += c*w.y; else cB += c*w.y; if (q.z>0.) cF += c*w.z; else cK += c*w.z*1.7; }
void main(){ vU = position.xy; vC = iCol; vP = iPar; float kind = floor(iPar.x/64.); vec4 mv = viewMatrix*vec4(iPos.xyz,1.); float dist = length(mv.xyz), size = iPos.w, ca = cos(iVel.w), sa = sin(iVel.w); vec2 r = vec2(ca,sa), ax = vec2(1.);
  vec3 vv = (viewMatrix*vec4(iVel.xyz,0.)).xyz; float st = length(vv.xy);
  if (kind==2.) { vec3 up = (viewMatrix*vec4(iVel.x*.25,1.,iVel.z*.25,0.)).xyz; vec2 d = length(up.xy)>.2?normalize(up.xy):vec2(0.,1.); r = vec2(d.y,-d.x); ax = vec2(.5,1.); }
  else if (kind==3.) { vec2 d = st>1e-3?vv.xy/st:r; r = d; float fore = clamp(st/max(length(vv),1e-3),.35,1.); ax = vec2(fore,1.); }
  vec2 up2 = vec2(-r.y,r.x); vec2 o = (r*position.x*ax.x + up2*position.y*ax.y)*size; if (kind==2.) o += up2*size*.93;
  axR = vec3(r,0.); axU = vec3(up2,0.); if (iPar.w<.5&&kind!=3.) axR = -axR; mv.xy += o; mv.z += min(size*.35, dist*.25)*(kind==4.||kind==5.?1.:0.);
  mat3 toW = transpose(mat3(viewMatrix)); vX = toW*vec3(r,0.); vY = toW*vec3(up2,0.); vW = cameraPosition + toW*mv.xyz; gl_Position = projectionMatrix*mv; fogAt(mv.xyz); vSoft = kind==0.||kind==1.?size*.55:size*.22;
  float near = kind<2.?smoothstep(size*.6+.2, size*1.5+.9, dist):smoothstep(.12,.5,dist); vC.a *= near; if (vC.a<(kind<2.?.02:.004)) gl_Position = vec4(2.,2.,2.,1.);
  cR=cL=cT=cB=cF=cK=vec3(0.); vec3 cv = (viewMatrix*vec4(iPos.xyz,1.)).xyz;
  if (kind<2.||kind==3.) { vec3 U = (viewMatrix*vec4(0.,1.,0.,0.)).xyz; cR = skyFrom(dot(axR,U)); cL = skyFrom(-dot(axR,U)); cT = skyFrom(dot(axU,U)); cB = skyFrom(-dot(axU,U)); cF = skyFrom(U.z); cK = skyFrom(-U.z); cR*=.19; cL*=.19; cT*=.19; cB*=.19; cF*=.19; cK*=.19; float sh = keyShadow(iPos.xyz+vec3(0.,size*.3,0.));
    #if NUM_DIR_LIGHTS > 0
      for (int i=0;i<NUM_DIR_LIGHTS;i++) put(directionalLights[i].direction, directionalLights[i].color*RECIPROCAL_PI*(i==0?sh:1.));
    #endif
    #if NUM_POINT_LIGHTS > 0
      for (int i=0;i<NUM_POINT_LIGHTS;i++) { vec3 d = pointLights[i].position-cv; float l = length(d); vec3 c = pointLights[i].color; if (c.r+c.g+c.b>0.) { c *= RECIPROCAL_PI*getDistanceAttenuation(max(l,size*.6), pointLights[i].distance, pointLights[i].decay); put(d/max(l,.01), c/(1.+max(c.r,max(c.g,c.b))*.8)); } }
    #endif
  } }`;
// iPar: kind * 64 + tile, progress 0..1, heat, seed.  iCol: albedo or tint, opacity.
const FS = /* glsl */`uniform sampler2D vol0, vol1, flame, air; uniform float uFxT; uniform vec3 uKey; varying vec2 vU; varying vec3 vW; varying vec4 vF; flat varying vec4 vC, vP; flat varying vec3 cR, cL, cT, cB, cF, cK, vX, vY; flat varying float vSoft; ${DEPTH} ${WET} ${FIRE}
float h1(float n){ return fract(sin(n*91.345+7.13)*47453.5); }
vec2 cell(float i, vec2 u, vec2 g){ float c = mod(i,g.x), r = floor(i/g.x); return vec2((c+u.x)/g.x, 1.-(r+1.-u.y)/g.y); }
void main(){ float kind = floor(vP.x/64.), t = vP.y, heat = vP.z, seed = vP.w, a; vec3 c; float em = 0.; vec2 u = vU*.49+.5; if (seed<.5&&kind!=3.) u.x = 1.-u.x; float soft = clamp(room(vW)/vSoft,0.,1.);
  if (kind<2.) {
    if (dot(vU,vU)>1.02||soft<.01) discard; float f = clamp(t,0.,1.)*30.99, i = floor(f), k = f-i, b = kind*32.; vec2 p0 = cell(b+i,u,vec2(8.)), p1 = cell(b+i+1.,u,vec2(8.)), dx = dFdx(vU)*.061, dy = dFdy(vU)*.061;
    vec4 V = mix(textureGrad(vol1,p0,dx,dy), textureGrad(vol1,p1,dx,dy), k); a = V.b; if (a*vC.a<.004) discard; vec4 L = mix(textureGrad(vol0,p0,dx,dy), textureGrad(vol0,p1,dx,dy), k);
    a = 1.-pow(1.-min(a,.995), .35+vC.a*1.1); a *= smoothstep(0.,.12,vC.a)*min(1.,vC.a*1.4); vec3 lit = cR*L.r + cL*L.g + cT*L.b + cB*L.a + cF*V.r + cK*V.g;
    c = vC.rgb*lit; if (heat>0.) { float h = V.a*heat*(.42+.5*V.r+.28*L.b); em = smoothstep(.05,.45,h); c = c*(1.-em*.6) + fireCol(h,vec3(1.,.30,.05))*.5; } a *= soft*soft*(3.-2.*soft); }
  else if (kind==2.) {
    float f = fract(t)*32., i = floor(f), k = f-i; vec2 g = vec2(8.,4.), dx = dFdx(vU)*vec2(.061,.122), dy = dFdy(vU)*vec2(.061,.122); float h = mix(textureGrad(flame,cell(i,u,g),dx,dy).r, textureGrad(flame,cell(mod(i+1.,32.),u,g),dx,dy).r, k);
    h *= vC.a*heat; if (h<.015) discard; c = fireCol(h,vC.rgb); em = .85; a = smoothstep(.0,.55,h)*.55*soft; c *= soft; c = mix(c,vF.rgb*0.,vF.a*.75); gl_FragColor = vec4(c,a); return; }
  else if (kind==3.) {
    float tile = mod(vP.x,64.); if (seed<.5) u.y = 1.-u.y; u.x = mix(u.x, u.x*.8+.1, t); vec2 g = vec2(4.,3.), p = cell(tile,u,g); float v = texture2D(air,p).r; vec2 e = vec2(.004,.0053); float v1 = texture2D(air,p,1.5).r, nx = v1-texture2D(air,p+vec2(e.x,0.),1.5).r, ny = (v1-texture2D(air,p+vec2(0.,e.y),1.5).r)*(seed<.5?-1.:1.);
    float brk = texture2D(air,cell(mod(tile+5.,12.),u*.7+.15,g)).r*.25 + .5*h1(floor(u.x*7.)+floor(u.y*7.)*9.+seed)*.12; float th = mix(.045,.62,t*t)+brk*t; a = smoothstep(th,th+.07,v)*vC.a; if (a<.01) discard;
    vec3 vd = normalize(cameraPosition-vW), n = normalize(vX*nx*2.6+vY*ny*2.6+vd*.6), amb = (cR+cL+cT+cB+cF+cK)*.5, key = (cR+cL+cT+cB+cF+cK)*1.1; c = wetBlood(vec3(.05,.0032,.0022), n, vd, uSunDir, key, amb, .22, 1.-smoothstep(.05,.5,v), 3.); a *= mix(.72,1.,smoothstep(.1,.45,v))*soft; }
  else if (kind==4.) {
    float r = length(vU); if (r>1.) discard; float an = atan(vU.y,vU.x)/6.28318, n = 7.+floor(seed*5.), x = an*n+seed*9., i = floor(x), fr = fract(x)-.5; float len = .35+.65*h1(mod(i,n)+seed*31.); float ray = exp(-abs(fr)*9.*(.3+r*2.4))*smoothstep(len,len*.2,r), core = exp(-r*r*22.)+.16*exp(-r*r*5.)*(1.-r); float h = (core*1.5+ray*.75)*heat*(1.-t*t); h *= smoothstep(1.,.2,r)*soft; if (h<.006) discard;
    c = mix(vC.rgb, vec3(1.,.9,.74), smoothstep(.2,1.1,h)*(vC.b>vC.r?.35:.85))*h*5.5; c = mix(c,vec3(0.),vF.a*.7); gl_FragColor = vec4(c*vC.a,0.); return; }
  else {
    // Enemy shot: a clot of burning matter. Its colour says whether it can be parried.
    float r = length(vU); if (r>1.) discard; float an = atan(vU.y,vU.x), n = 0.; for (int k=0;k<3;k++) { float q = float(k)+1.; n += sin(an*q*2.+uFxT*(7.+q*5.)*(mod(q,2.)*2.-1.)+seed*20.*q)/q*.5; } float edge = .52+.07*n; float body = smoothstep(edge+.05,edge-.1,r), core = exp(-r*r*(18.-4.*n)), halo = exp(-r*4.2)*smoothstep(1.,.5,r); vec3 hot = vC.rgb;
    c = hot*halo*.6 + mix(hot*vec3(.16,.12,.10), hot*2.6, smoothstep(.35,-.6,n)*.55+core*.6)*body + mix(hot,vec3(1.,.86,.62),hot.b>hot.r?.45:.3)*core*4.2*heat; a = body*.92; c = mix(c,vec3(0.),vF.a*.35); gl_FragColor = vec4(c*vC.a*soft,a*vC.a*soft); return; }
  c = mix(c, vF.rgb, vF.a*(1.-em*.5)); gl_FragColor = vec4(c*a, a); }`;

const N = 26;
export class Sprites {
  constructor(max = 700) {
    this.max = max; this.n = 0; this.cur = 0; this.d = new Float32Array(max * N); this.im = new Float32Array(560 * 16); this.imn = 0; const g = (this.g = quad()), T = max + 560; this.T = T; this.a = ['iPos', 'iCol', 'iVel', 'iPar'].map((n) => inst(g, T, n)); this.tmp = new Uint8Array(T); this.ord = new Uint16Array(T); this.bucket = new Uint16Array(257); this.src = new Float32Array(T * 16);
    this.uKey = { value: new THREE.Vector3() }; this.mesh = new THREE.Mesh(g, material(VS, FS, { vol0: TEX.vol0, vol1: TEX.vol1, flame: TEX.flame, air: TEX.air, uKey: this.uKey })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10;
  }
  get load() { return this.n / this.max; }
  /** Half size s0 to s1 (grows fast, then slows by `ease`), frame progress f0 to f1, heat h0 to h1, opacity a that fades in over `inn` and out over `out` of its life. Returns the record offset; d[o + 6] += seconds delays the start. */
  add(kind, tile, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a = 1, { h0 = 0, h1 = 0, grav = 0, drag = 0, spin = 0, f0 = 0, f1 = 1, ease = 2.2, inn = 0.04, out = 0.5, rot = Math.random() * 6.283, delay = 0, wind = 0 } = {}) {
    let i; if (this.n < this.max) i = this.n++; else i = this.cur = (this.cur + 1) % this.max; const d = this.d, o = i * N; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz; d[o + 6] = life + delay; d[o + 7] = life; d[o + 8] = s0; d[o + 9] = s1; d[o + 10] = r; d[o + 11] = g; d[o + 12] = b; d[o + 13] = a; d[o + 14] = h0; d[o + 15] = h1; d[o + 16] = grav; d[o + 17] = drag; d[o + 18] = rot; d[o + 19] = spin; d[o + 20] = kind * 64 + tile; d[o + 21] = Math.random() * 0.98; d[o + 22] = f0; d[o + 23] = f1; d[o + 24] = ease; d[o + 25] = Math.round(inn * 1000) + out * 0.999 + (wind ? 2000 : 0); return o;
  }
  /** Draws a sprite for this frame only: things that are moved from outside. */
  now(kind, tile, x, y, z, size, r, g, b, a, frame, heat, rot = 0, seed = 0.6, vx = 0, vy = 0, vz = 0) { if (this.imn >= 560) return; const o = this.imn++ * 16, m = this.im; m[o] = x; m[o + 1] = y; m[o + 2] = z; m[o + 3] = size; m[o + 4] = r; m[o + 5] = g; m[o + 6] = b; m[o + 7] = a; m[o + 8] = vx; m[o + 9] = vy; m[o + 10] = vz; m[o + 11] = rot; m[o + 12] = kind * 64 + tile; m[o + 13] = frame; m[o + 14] = heat; m[o + 15] = seed; }
  clear() { this.n = this.imn = 0; }
  update(dt, cam, wx, wz) {
    const { d, src, tmp, ord, bucket } = this; let m = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * N; d[o + 6] -= dt; if (d[o + 6] <= 0) { this.n--; if (i < this.n) d.copyWithin(o, this.n * N, this.n * N + N); i--; continue; } if (d[o + 6] > d[o + 7]) continue;
      const k = Math.exp(-d[o + 17] * dt); let q = d[o + 25]; const w = q >= 2000; if (w) { q -= 2000; const e = (1 - Math.exp(-dt * 0.9)); d[o + 3] += (wx - d[o + 3]) * e; d[o + 5] += (wz - d[o + 5]) * e; } d[o + 3] *= w ? 1 : k; d[o + 4] = d[o + 4] * k - d[o + 16] * dt; d[o + 5] *= w ? 1 : k; d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt; d[o + 18] += d[o + 19] * dt;
      const t = 1 - d[o + 6] / d[o + 7], j = m++ * 16, kind = d[o + 20] >> 6, inn = Math.floor(q) / 1000, out = q - Math.floor(q); let s = d[o + 8] + (d[o + 9] - d[o + 8]) * (1 - Math.pow(1 - t, d[o + 24])), y = 0; const fr = d[o + 22] + (d[o + 23] - d[o + 22]) * t;
      if (kind === 1) { const f = Math.min(30.99, fr * 31), a = f | 0, u = f - a; s = d[o + 9] * (BOOM.s[a] + (BOOM.s[a + 1] - BOOM.s[a]) * u); y = d[o + 9] * (BOOM.y[a] + (BOOM.y[a + 1] - BOOM.y[a]) * u) * 2.5; }
      src[j] = d[o]; src[j + 1] = d[o + 1] + y; src[j + 2] = d[o + 2]; src[j + 3] = s; src[j + 4] = d[o + 10]; src[j + 5] = d[o + 11]; src[j + 6] = d[o + 12]; src[j + 7] = d[o + 13] * Math.min(1, inn > 0 ? t / inn : 1) * Math.min(1, out > 0 ? (1 - t) / out : 1); src[j + 8] = d[o + 3]; src[j + 9] = d[o + 4]; src[j + 10] = d[o + 5]; src[j + 11] = d[o + 18]; src[j + 12] = d[o + 20]; src[j + 13] = fr; src[j + 14] = d[o + 14] + (d[o + 15] - d[o + 14]) * t; src[j + 15] = d[o + 21];
    }
    if (this.imn) { src.set(this.im.subarray(0, this.imn * 16), m * 16); m += this.imn; this.imn = 0; }
    const e = cam.matrixWorld.elements, fx = -e[8], fy = -e[9], fz = -e[10], cx = e[12], cy = e[13], cz = e[14]; bucket.fill(0);
    for (let i = 0; i < m; i++) { const j = i * 16, z = (src[j] - cx) * fx + (src[j + 1] - cy) * fy + (src[j + 2] - cz) * fz, b = 255 - Math.max(0, Math.min(255, (Math.sqrt(Math.max(0, z)) * 22) | 0)); tmp[i] = b; bucket[b + 1]++; } for (let i = 1; i < 257; i++) bucket[i] += bucket[i - 1]; for (let i = 0; i < m; i++) ord[bucket[tmp[i]]++] = i;
    for (let c = 0; c < 4; c++) { const A = this.a[c].array, k = c * 4; for (let i = 0; i < m; i++) { const j = ord[i] * 16 + k, q = i * 4; A[q] = src[j]; A[q + 1] = src[j + 1]; A[q + 2] = src[j + 2]; A[q + 3] = src[j + 3]; } flush(this.a[c], m); }
    this.g.instanceCount = m;
  }
}
