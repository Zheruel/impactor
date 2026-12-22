// Marks projected onto the level: blood that spreads, shines and dries, runs on walls, smears, soot, bullet holes. Each is a thin box; the shader finds the real surface inside it from last frame's depth, so marks follow uneven ground. One draw call.
import * as THREE from 'three';
import { TEX, DEPTH, WET, LIGHT, material } from './atlas.js';
import { inst } from './sprites.js';
const V = THREE.Vector3, _x = new V(), _y = new V(), _n = new V();
/** First tile and number of tiles of each kind in the marks sheet. */
export const D = { splat: 0, cast: 1, drip: 2, smear: 3, pool: 4, mist: 5, scorch: 6, hole: 7 };
const TILE = [[0, 4], [4, 4], [8, 2], [10, 2], [12, 4], [16, 2], [18, 1], [19, 1]];
export const SURF = { stone: 0, wood: 1, iron: 2, mud: 3 };
const VS = /* glsl */`attribute vec4 iP, iX, iY, iZ, iA; varying vec4 vPos; flat varying vec4 vA; flat varying vec3 vC, vX, vY, vN, vL; flat varying vec3 vS; ${LIGHT}
void main(){ vA = iA; vC = iP.xyz; vX = iX.xyz; vY = iY.xyz; vN = cross(iX.xyz,iY.xyz); vS = vec3(iX.w,iY.w,iP.w); vec3 w = vC + vX*position.x*vS.x + vY*position.y*vS.y + vN*position.z*vS.z; vec4 mv = viewMatrix*vec4(w,1.); vPos = vec4(w,-mv.z); gl_Position = projectionMatrix*mv; vec4 cm = viewMatrix*vec4(vC,1.); vL = lightAll(cm.xyz, vC+vN*.12); fogAt(mv.xyz);
  vec3 q = cameraPosition-vC; if (abs(dot(q,vX))<vS.x*.5+.1&&abs(dot(q,vY))<vS.y*.5+.1&&abs(dot(q,vN))<vS.z*.5+.1) gl_Position = vec4(2.,2.,2.,1.); }`;
// iA: kind, birth, life, tile + seed.  iZ: r, g, b (albedo of the surface behind a hole, tint of soot heat), strength.
const FS = /* glsl */`uniform sampler2D marks; uniform float uFxT; varying vec4 vPos, vF; flat varying vec4 vA; flat varying vec3 vC, vX, vY, vN, vL; flat varying vec3 vS; flat varying vec4 vT; ${DEPTH} ${WET}
void main(){
  // The surface behind this pixel: follow the view ray to last frame's depth, twice, starting on the plane of the mark.
  vec3 cam = cameraPosition, rd = normalize(vPos.xyz-cam); float dn = dot(rd,vN), tp = dot(vC-cam,vN)/(abs(dn)>.02?dn:-.02), t0 = length(vPos.xyz-cam); float t = max(tp,t0); bool ok = false; vec3 P = cam+rd*t;
  for (int i=0;i<2;i++) { vec4 c = uPrev*vec4(P,1.); if (c.w<.05) break; float z = zPrev(c.xy/c.w*.5+.5); if (z<0.) break; vec3 Q = uPrevCam + (P-uPrevCam)*(z/c.w); float nt = dot(Q-cam,rd); if (nt<t0-.6) break; t = nt; P = cam+rd*t; ok = true; }
  vec3 q = P-vC; vec3 l = vec3(dot(q,vX)/vS.x, dot(q,vY)/vS.y, dot(q,vN)/vS.z); if (!ok) { P = cam+rd*max(tp,t0); q = P-vC; l = vec3(dot(q,vX)/vS.x, dot(q,vY)/vS.y, 0.); }
  if (max(abs(l.x),abs(l.y))>.5||abs(l.z)>.5) discard;
  vec3 gx = dFdx(P), gy = dFdy(P), gn = cross(gx,gy); float gl = length(gn); gn = gl>1e-9?gn/gl:vN; if (dot(gn,rd)>0.) gn = -gn; float face = smoothstep(.2,.5,dot(gn,vN)); if (!ok||length(gx)+length(gy)>.35*vS.x) { gn = vN; face = 1.; } if (face<.01) discard;
  float kind = vA.x, age = max(uFxT-vA.y,0.), life = vA.z, tile = floor(vA.w), seed = fract(vA.w), fade = smoothstep(life,life*.8,age); vec2 u = l.xy*.98+.5, dx = vec2(dot(gx,vX)/vS.x*.245,dot(gx,vY)/vS.y*.196), dy = vec2(dot(gy,vX)/vS.x*.245,dot(gy,vY)/vS.y*.196); dx = clamp(dx,-.05,.05); dy = clamp(dy,-.05,.05); float a; vec3 c, v = -rd;
  if (kind>6.5) u = (vec2(mod(floor(seed*4.),2.), 1.-floor(floor(seed*4.)/2.))+clamp(u,.01,.99))*.5;
  vec2 p = vec2((mod(tile,4.)+u.x)/4., 1.-(floor(tile/4.)+1.-u.y)/5.); vec4 m = textureGrad(marks,p,dx,dy);
  if (kind<5.5) {
    float open = kind==4.?1.-pow(1.-clamp(age/(4.+vS.x*3.),0.,1.),2.):kind==2.?1.-exp(-age*1.1):1.-exp(-age*18.); float h = m.r, run = kind==2.?1.-smoothstep(open*.8-.1,open*.8+.02,.62-u.y):1., cut = kind==4.?mix(.92,.06,open):.055; h = kind==4.?h:h*run; a = smoothstep(cut,cut+(kind==4.?.07:.09),h); if (a*fade<.01) discard;
    vec2 e = vec2(.0018,.0014); vec2 bx = max(abs(dx),.0011)*2.6, by = max(abs(dy),.0009)*2.6; float h0 = textureGrad(marks,p,vec2(bx.x,0.),vec2(0.,by.y)).r, hx = textureGrad(marks,p+vec2(e.x,0.),vec2(bx.x,0.),vec2(0.,by.y)).r, hy = textureGrad(marks,p+vec2(0.,e.y),vec2(bx.x,0.),vec2(0.,by.y)).r; float depth = clamp((h-cut)/(kind==4.?.25:.6),0.,1.); vec2 g = vec2(h0-hx,h0-hy)*(kind==4.?1.6*(1.-smoothstep(.0,.35,depth)):2.); vec3 n = normalize(mix(vN,gn,.35)+vX*g.x+vY*g.y);
    float dry = smoothstep(9.,38.,age)*(1.-depth*.6); vec3 key = vL*mix(1.4,.5,dry), alb = mix(vec3(.034,.0018,.0013), vec3(.058,.0036,.0026), 1.-depth); alb = mix(alb, vec3(.026,.0062,.0045), dry); c = wetBlood(alb, n, v, uSunDir, key, vL*.55, mix(.24,.66,dry), (1.-depth)*(1.-dry)*.07, 2.5+dry*3.); c /= 1.+8.*max(c.r,max(c.g,c.b)); a *= mix(.86,.99,smoothstep(0.,.35,depth))*fade*vT.a; }
  else if (kind<6.5) { a = pow(m.r,.85)*.93; float hot = exp(-age*1.4)*smoothstep(.55,1.,m.r)*smoothstep(.35,.7,texture2D(marks,p*3.7).r+.3); c = vec3(.011,.0095,.0085)*vL*(1.+m.g*1.6)+vT.rgb*hot*1.6; a *= fade*vT.a; if (a<.01) discard; }
  else { a = m.r*fade*vT.a; if (a<.01) discard; float tone = m.g*2.5; vec2 e = vec2(.0009,.0007); float hx = textureGrad(marks,p+vec2(e.x,0.),dx,dy).g-m.g, hy = textureGrad(marks,p+vec2(0.,e.y),dx,dy).g-m.g; vec3 n = normalize(vN-(vX*hx+vY*hy)*2.2); float s = floor(seed*4.); c = vT.rgb*min(tone*tone*.75+tone*.3,s==2.?3.4:2.6)*vL*(.45+.75*max(dot(n,uSunDir),0.)+.2*n.y); if (s>1.5) c += skyRef(reflect(-v,n),4.)*(s==2.?.35*smoothstep(1.3,2.2,tone):.06); }
  a *= face; c = mix(c,vF.rgb,vF.a); gl_FragColor = vec4(c*a,a); }`.replace('ATTR', '');
export class Decals {
  constructor(max = 420) {
    this.max = max; this.i = -1; this.count = 0; this.lo = 1e9; this.hi = -1; const b = new THREE.BoxGeometry(1, 1, 1), g = (this.g = new THREE.InstancedBufferGeometry()); g.setIndex(b.index); g.setAttribute('position', b.attributes.position); g.instanceCount = 0; this.a = ['iP', 'iX', 'iY', 'iZ', 'iA'].map((n) => inst(g, max, n));
    this.mesh = new THREE.Mesh(g, material(VS.replace('void main(){', 'flat varying vec4 vT; void main(){ vT = iZ;'), FS, { marks: TEX.marks }, { side: THREE.FrontSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.mesh.onAfterRender = () => { this.lo = 1e9; this.hi = -1; };
  }
  /** Mark at p on a surface with normal n, w x h metres. dir points the picture's +x (flight, slide) or its +y for drips. o: { life, a, r, g, b, surf, deep }. Returns the slot. */
  add(kind, p, n, w, h, time, dir = null, { life = 70, a = 1, r = 1, g = 0.3, b = 0.06, surf = 0, deep = 0 } = {}) {
    const i = (this.i = (this.i + 1) % this.max), t = TILE[kind]; _n.copy(n); if (dir) { _x.copy(dir).addScaledVector(_n, -dir.dot(_n)); if (_x.lengthSq() < 1e-4) _x.set(_n.y, _n.z, _n.x).cross(_n); } else { const q = Math.random() * 6.283; _x.set(Math.cos(q), Math.sin(q * 1.7), Math.sin(q)).addScaledVector(_n, -(Math.cos(q) * _n.x + Math.sin(q * 1.7) * _n.y + Math.sin(q) * _n.z)); if (_x.lengthSq() < 1e-3) _x.set(_n.y, _n.z, _n.x).cross(_n); } _x.normalize(); _y.crossVectors(_n, _x);
    if (kind === D.drip) { const q = _x.clone(); _x.crossVectors(q, _n); _y.copy(q); } const d = deep || Math.min(0.5, 0.1 + Math.max(w, h) * 0.13), [P, X, Y, Z, A] = this.a, flip = kind === D.cast || kind === D.smear ? 1 : Math.random() < 0.5 ? 1 : 1; let cx = p.x, cy = p.y, cz = p.z; if (kind === D.cast) { cx += _x.x * w * 0.3; cy += _x.y * w * 0.3; cz += _x.z * w * 0.3; } else if (kind === D.drip) { cx -= _y.x * h * 0.22; cy -= _y.y * h * 0.22; cz -= _y.z * h * 0.22; }
    P.setXYZW(i, cx, cy, cz, d); X.setXYZW(i, _x.x, _x.y, _x.z, w * flip); Y.setXYZW(i, _y.x, _y.y, _y.z, h); Z.setXYZW(i, r, g, b, a); A.setXYZW(i, kind, time, life, t[0] + ((Math.random() * t[1]) | 0) + (kind === D.hole ? (surf + 0.5) / 4 : Math.random() * 0.96 + 0.02)); this.count = Math.max(this.count, i + 1); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); return i;
  }
  clear() { this.count = 0; this.i = -1; this.lo = 1e9; this.hi = -1; this.g.instanceCount = 0; }
  update() { this.g.instanceCount = this.count; if (this.hi < 0) return; for (const a of this.a) { a.clearUpdateRanges(); a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4); a.needsUpdate = true; } }
}
