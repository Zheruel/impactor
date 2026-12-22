// Orbit: planet Kharn, half alive and half eaten by Hell, the eclipse behind it, a debris ring and the stars.
// The visible face is baked once into three maps with an equal-area projection, so the live shader only blends and lights them.
import * as THREE from 'three';
import { NOISE, ECLIPSE, bake } from './glsl.js';
import { G, SUN_DIR, painted } from '../render/materials.js';
import { shard, merge, place } from '../sculpt/parts.js';
import { rng, TAU } from '../core/util.js';

const glv = (v) => `vec3(${v.x.toFixed(6)},${v.y.toFixed(6)},${v.z.toFixed(6)})`;
/** Impact crater on the unit sphere, in face space (+Z looks at the ship, +X right, +Y up). */
export const CRATER = new THREE.Vector3(0.118, -0.012, 0.993).normalize();
export const R_PLANET = 3000;
const T = new THREE.Vector3(0, 1, 0).cross(CRATER).normalize(), B = CRATER.clone().cross(T);

const MAP = /* glsl */`
vec3 unmap(vec2 uv){ vec2 q=(uv*2.-1.)*.62; float r2=min(dot(q,q),1.98); float z=1.-r2; return vec3(q*sqrt(max(2.-r2,0.)),z); }
vec2 tomap(vec3 p){ return p.xy/sqrt(max(1.+p.z,1e-3))/.62*.5+.5; }`;
// The ship is so close that only a cap of the world shows. K blows the features up to that cap; the map covers little more than what can be seen.
const K = 2.6, FIELD = /* glsl */`const float K=${K.toFixed(2)};
const vec3 C=${glv(CRATER)}, CT=${glv(T)}, CB=${glv(B)};
// how much of the land belongs to Hell: 0 alive, 1 burning
float hellAt(vec3 p,out float dc,out vec2 dir){ dc=acos(clamp(dot(p,C),-1.,1.))*K; dir=normalize(vec2(dot(p,CT),dot(p,CB))+1e-6); p*=K; float w=fbm(p*3.1+11.,6)-.5, w2=fbm(p*11.+3.,5)-.5;
  float arm=rdg(vec3(dir*2.3,dc*1.4+4.),3)-.42; float s=p.x-.0-.1*p.y+w*.5+w2*.14+arm*.22*smoothstep(1.2,.3,dc); s=max(s,.3-dc+w*.16); return smoothstep(-.035,.03,s)*.75+.25*smoothstep(-.16,.12,s); }`;

// painted satellite maps: the crater decal is centred on CRATER, the others are mirrored tiles
const PAINT = /* glsl */`uniform sampler2D tCr,tLv,tGr; const float CS=.46;
vec3 decal(vec3 p,float dc,out float m){ vec2 q=vec2(dot(p,CT),dot(p,CB))*K; float w=fbm(p*7.+4.,4)-.5; m=smoothstep(CS*.98,CS*.72,length(q)+w*.2); return texture2D(tCr,q/CS*.5+.5).rgb; }
float hotOf(vec3 c){ return smoothstep(.1,.75,c.r)*smoothstep(.08,.45,c.r-c.b*1.6)*(.55+c.g*1.5); }
vec2 warp(vec3 p){ return tomap(p)+(vec2(fbm(p*9.+1.,4),fbm(p*9.+6.,4))-.5)*.05; }`;
const HEIGHT = /* glsl */`${MAP}${FIELD}${PAINT}
void main(){ vec3 u=unmap(vUv); float dc; vec2 dir; float hell=hellAt(u,dc,dir); vec3 p=u*K;
  vec3 q=p*2.05+vec3(3.7,1.2,8.4); q+=(vec3(fbm(q*1.3,4),fbm(q*1.3+5.,4),fbm(q*1.3+9.,4))-.5)*1.1; float cont=fbm(q,9); float land=(cont-.492)*4.; 
  float mt=rdg(p*7.+q*.6,7); float belt=smoothstep(.45,.72,fbm(p*2.6+20.,4)); float h=.42+land*.17+mt*belt*.34*smoothstep(-.1,.35,land)+(fbm(p*46.,5)-.5)*.05;
  // rivers: thin zero lines of warped noise, only on low land
  vec3 rq=p*7.5+(vec3(fbm(p*16.,4),fbm(p*16.+4.,4),fbm(p*16.+8.,4))-.5)*1.5; float rv=abs(vn(rq)*2.-1.), rv2=abs(vn(rq*2.7+4.)*2.-1.); float low=smoothstep(.75,.45,h)*smoothstep(0.,.05,land);
  float river=max(smoothstep(.03,.008,rv),smoothstep(.028,.01,rv2)*.8)*low; h-=river*.02;
  float sea=smoothstep(.012,-.012,land); float lava=0.;
  // the crater: molten lake, peak ring, terraced walls, thrown rays
  float wob=(fbm(vec3(dir*2.2,3.),4)-.5)*.045+(fbm(p*30.,4)-.5)*.02; float r=dc+wob;
  float ray=pow(rdg(vec3(dir*5.5,1.+dc*.8),4),1.5); r*=1.18; float bowl=smoothstep(.2,.1,r); float prof=-.55*bowl+.36*exp(-pow((r-.205)/.022,2.))+.17*exp(-pow((r-.275)/.02,2.))+.1*exp(-pow((r-.35)/.02,2.))+.13*exp(-pow((r-.075)/.012,2.))+ray*.2*smoothstep(.62,.22,r)*smoothstep(.17,.25,r);
  // Hell reworks the terrain: shattered black plates
  vec3 vq=p*13.+(vec3(fbm(p*9.,4),fbm(p*9.+3.,4),fbm(p*9.+6.,4))-.5)*2.4; vec2 v=vor(vq); vec2 vb=vor(p*37.+(vec3(fbm(p*30.,3),fbm(p*30.+3.,3),0.)-.5)*2.); float plateE=v.y-v.x, plateF=vb.y-vb.x;
  float hh=.4+(cont-.5)*.5+mt*.22+(fbm(p*30.+4.,6)-.5)*.16+smoothstep(0.,.2,plateE)*.07; h=mix(h,hh,smoothstep(.2,.7,hell)); h+=prof*smoothstep(.6,.42,dc)*.8;
  // veins: a net that radiates from the crater and thins with distance, then finer cracks in between
  float lr=log(dc+.03); vec3 pv=vec3(dir*3.4,lr*1.35)+(vec3(fbm(p*8.,5),fbm(p*8.+4.,5),fbm(p*8.+9.,5))-.5)*1.5; float a1=1.-abs(vn(pv)*2.-1.), a2=1.-abs(vn(pv*2.3+7.)*2.-1.), a3=1.-abs(vn(pv*5.1+3.)*2.-1.);
  float th=smoothstep(1.35,.15,dc); float vein=smoothstep(.985-.055*th,1.,a1)*1.1+smoothstep(.983-.045*th,1.,a2)*.8*smoothstep(.72,.9,a1+.12)+smoothstep(.978-.04*th,1.,a3)*.5*smoothstep(.7,.95,a2+.1);
  float patchy=smoothstep(.42,.68,fbm(p*5.+31.,5)); float crack=smoothstep(.085*patchy+.012,.0,plateE)*(.18+.8*patchy)+smoothstep(.1*patchy,.0,plateF)*.4*patchy;
  float molten=smoothstep(.36,.27,h)*smoothstep(.45,.6,fbm(p*14.+2.,5))*.9; float reach=smoothstep(1.5,.25,dc);
  lava=(vein*(.35+.85*reach)+crack*(.3+.7*reach)+molten*.55)*smoothstep(.35,.85,hell);
  vec3 cq=p*88.+fbm(p*36.,4)*6.; vec2 cv=vor(cq); float crust=cv.y-cv.x; float lake=smoothstep(.17,.13,r)*(.13+.75*smoothstep(.16,.0,crust)*smoothstep(.3,.7,fbm(p*22.,4)+.12)+.3*smoothstep(.5,.75,fbm(p*34.+9.,5))); lake+=smoothstep(.055,.0,r)*.9; lava=max(lava*smoothstep(.165,.2,r),lake*(1.-.75*exp(-pow((r-.075)/.012,2.)))); lava+=smoothstep(.02,.0,abs(r-.235))*.5*smoothstep(.45,.7,vn(p*30.));
  // burning front: a ragged line of fire where the two halves meet, with spot fires ahead of it
  float front=smoothstep(.1,.32,hell)*smoothstep(.72,.42,hell); float fr=smoothstep(.5,.72,fbm(p*60.,5))*front*1.3; float spots=smoothstep(.64,.72,fbm(p*70.,3))*smoothstep(.02,.2,hell)*smoothstep(.45,.2,hell)*smoothstep(.0,.05,land); float dm; vec3 dk=decal(u,dc,dm); float dl=hotOf(dk); lava=mix(lava,dl,dm); h=mix(h,.42+.5*dot(dk,vec3(.5,.3,.2))*(1.-dl)-.12*dl,dm);
  vec3 lk=texture2D(tLv,warp(u)*4.6).rgb; float ll=hotOf(lk); lava=max(lava,ll*(.12+.75*patchy)*smoothstep(.45,.9,hell)*(1.-dm)*(.35+.65*reach)); h+=(dot(lk,vec3(.33))-.06)*.12*smoothstep(.3,.8,hell)*(1.-dm)*(1.-ll);
  float gl=dot(texture2D(tGr,warp(u)*2.7).rgb,vec3(.4,.5,.1)); h+=(gl-.08)*.55*smoothstep(.03,.14,land)*(1.-smoothstep(.1,.4,hell)); lava+=fr+spots*.9;
  float water=max(sea,river*.85)*smoothstep(.32,.14,hell); gl_FragColor=vec4(h,min(lava,2.),water,hell); }`;

const COLOR = /* glsl */`uniform sampler2D tH; ${MAP}${FIELD}${PAINT}
void main(){ vec3 u=unmap(vUv), p=u*K; vec4 H=texture2D(tH,vUv); float h=H.x, hell=H.w, water=H.z;
  float n=fbm(p*9.+2.,6), n2=fbm(p*70.,5), wet=fbm(p*3.4+40.,5); float up=clamp((h-.42)*4.,0.,1.);
  vec3 gt=texture2D(tGr,warp(u)*2.7).rgb; vec3 jungle=mix(vec3(.012,.075,.018),vec3(.05,.2,.03),n2), grass=mix(vec3(.09,.2,.028),vec3(.21,.27,.05),n2), dry=vec3(.36,.27,.1), rock=vec3(.2,.15,.11);
  vec3 c=mix(grass,jungle,smoothstep(.38,.58,wet+(n-.5)*.5)); c=mix(c,dry,smoothstep(.6,.72,1.-wet+(n-.5)*.4)*.7); c=mix(c,rock,smoothstep(.5,.95,up+(n2-.5)*.4)); c=mix(c,vec3(.8,.82,.86),smoothstep(.9,1.15,up+(n2-.5)*.5)); 
  c=mix(c*.55,gt*1.05,.82); c=mix(c,c*vec3(.55,.95,.5),smoothstep(.42,.6,wet)*.6); c=mix(vec3(.34,.27,.14),c,smoothstep(.417,.43,h+(n2-.5)*.012)); vec3 sea=mix(vec3(.002,.008,.035),vec3(.005,.03,.12),smoothstep(.22,.41,h+(n-.5)*.1)); sea=mix(sea,vec3(.02,.09,.24),smoothstep(.405,.424,h+(n2-.5)*.01)); c=mix(c,sea,water);
  // charred, then black rock with rust and bone ash
  vec3 ash=mix(vec3(.011,.007,.007),vec3(.07,.03,.022),smoothstep(.35,.65,h+(n2-.5)*.3)); ash=mix(ash,vec3(.17,.055,.025),smoothstep(.55,.75,n)*.6); ash=mix(ash,vec3(.2,.15,.12),smoothstep(.68,.8,n2+(h-.5)*.6)*.5);
  c=mix(c,vec3(.13,.085,.03)*(.4+n2),smoothstep(.03,.22,hell)*(1.-water)*.85); vec3 lk=texture2D(tLv,warp(u)*4.6).rgb; ash=mix(ash,min(lk,vec3(.12,.1,.1))*1.3,.6); float dc; vec2 dir; hellAt(u,dc,dir); float dm; vec3 dk=decal(u,dc,dm); ash=mix(ash,min(dk,vec3(.2,.13,.11))*.62,dm); c=mix(c,ash,smoothstep(.2,.55,hell));
  gl_FragColor=vec4(sqrt(clamp(c,0.,1.)),clamp(h,0.,1.)); }`;
const RELIEF = /* glsl */`uniform sampler2D tH; uniform float uE; void main(){ vec4 c=texture2D(tH,vUv); float hx=texture2D(tH,vUv+vec2(uE,0.)).x-texture2D(tH,vUv-vec2(uE,0.)).x, hy=texture2D(tH,vUv+vec2(0.,uE)).x-texture2D(tH,vUv-vec2(0.,uE)).x; float s=(1.-c.z*.93); vec2 n=vec2(-hx,-hy)*s*7.; gl_FragColor=vec4(clamp(n*.5+.5,0.,1.),clamp(c.y*.5,0.,1.),c.z); }`;
const CLOUD = /* glsl */`uniform sampler2D tCl; ${MAP}${FIELD}
void main(){ vec3 u=unmap(vUv); float dc; vec2 dir; float hell=hellAt(u,dc,dir); vec3 p=u*K, q=p; 
  vec3 b=q*vec3(1.9,3.3,1.9); vec3 w=vec3(fbm(b*1.6+2.,5),fbm(b*1.6+6.,5),fbm(b*1.6+10.,5))-.5; float band=fbm(b+w*1.5,8); float lat=.5+.5*sin(p.y*13.+w.x*5.+1.2); float fine=fbm(q*30.+w*6.,6); float puff=1.-vor(q*46.+w*9.).x;
  float cover=mix(.52,.4,lat); float c=smoothstep(cover,cover+.17,band+(fine-.5)*.3)*(.55+.45*smoothstep(.3,.6,fine+.1)); c=max(c,smoothstep(.6,.95,puff)*smoothstep(.42,.55,band)*.55*smoothstep(.4,.6,fine)); vec2 cu=(tomap(u)-vec2(.402,.556))*2.3+vec2(.705,.69)+(vec2(fbm(p*6.,4),fbm(p*6.+4.,4))-.5)*.03; float pc=texture2D(tCl,cu).r; pc=sqrt(pc); pc=smoothstep(.2,1.02,pc+(fine-.5)*.42*smoothstep(.05,.4,pc)); c=max(pc,c*.3*smoothstep(.6,.76,band+.06)); c*=1.-smoothstep(.05,.5,hell+(fine-.5)*.3);
  // smoke: torn plumes that stream away from the crater and spiral out of it
  vec3 ps=vec3(dir*1.7,log(dc+.05)*1.1); float tw=log(dc+.04)*1.6; ps.xy=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*ps.xy; ps+=(vec3(fbm(p*5.,5),fbm(p*5.+3.,5),fbm(p*5.+7.,5))-.5)*1.5; float s1=rdg(ps*1.25,6), s2=fbm(ps*4.2+4.,6); float sm=smoothstep(.33,.72,s1*.62+s2*.5)*smoothstep(.06,.5,hell); sm*=smoothstep(.13,.26,dc)*.95+.05; 
  vec3 ph=p*4.+w*2.+vec3(0.,p.y*6.,0.); sm=max(sm*smoothstep(1.9,.5,dc),smoothstep(.52,.72,fbm(ph,6))*smoothstep(.12,.6,hell)*.8); float drift=smoothstep(.55,.75,fbm(p*vec3(2.,9.,2.)+w*2.2+4.,6))*smoothstep(.08,.24,hell)*(1.-smoothstep(.3,.6,hell))*.6; sm=max(sm,drift);
  gl_FragColor=vec4(c,sm,fine,hell); }`;

/** size: map resolution. Returns { root, planet, update(camPos), uniforms, dispose() }. Planet centre sits at root + centre. */
export function createSpace(renderer, tex, { size = 3072, centre = new THREE.Vector3(0, 0, 0) } = {}) {
  const own = [], tU = { tCr: { value: tex.satcrater }, tLv: { value: tex.lava }, tGr: { value: tex.satgreen }, tCl: { value: tex.satcloud } }, hRT = bake(renderer, size, HEIGHT, tU, { type: THREE.FloatType, mips: false }), tH = { value: hRT.texture };
  const colRT = bake(renderer, size, COLOR, { tH, ...tU }), relRT = bake(renderer, size, RELIEF, { tH, uE: { value: 1 / size } }), clRT = bake(renderer, 2048, CLOUD, tU); hRT.dispose(); own.push(colRT, relRT, clRT);
  const root = new THREE.Group(), face = new THREE.Matrix3(), L = new THREE.Vector3(-0.8, 0.52, 0.06).normalize();
  const u = { tC: { value: colRT.texture }, tR: { value: relRT.texture }, tK: { value: clRT.texture }, tLv: tU.tLv, tGr: tU.tGr, uTime: G.uTime, uL: { value: L }, uS: { value: SUN_DIR }, uFace: { value: face }, uC: { value: centre }, uR: { value: R_PLANET }, uStorm: { value: 1 }, uFront: { value: 1 }, uHeat: { value: 1 }, uDrift: { value: 0 } };
  const VS = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R_PLANET, 256, 160), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: /* glsl */`${NOISE}${MAP}
    uniform sampler2D tC,tR,tK,tLv,tGr; uniform float uTime,uR,uHeat,uDrift,uStorm,uFront; uniform vec3 uL,uS,uC; uniform mat3 uFace; varying vec3 vW;
    const float TOP=.0068; // cloud tops, in planet radii
    void main(){
      vec3 N=normalize(vW-uC), V=normalize(cameraPosition-vW), p=N*uFace, vF=V*uFace, lF=uL*uFace; float nv=max(dot(N,V),0.), D=distance(cameraPosition,vW);
      float near=smoothstep(1500.,250.,D); vec2 dr=vec2(uDrift,uDrift*.3);
      // ---- cloud deck: march down through it, so towers stand up and hide what is behind them
      vec2 base=tomap(p), fw=fwidth(base)*2048.; float lod=clamp(log2(max(fw.x,fw.y))-.4,0.,6.);
      // detail follows the spiral inside the storm and is even elsewhere
      vec2 ey=base+dr-vec2(.402,.556); float er=length(ey), sw=smoothstep(.125,.05,er), an=atan(ey.y,ey.x)+2.6*log(er+.004); vec2 sc2=vec2(cos(an),sin(an)); vec3 sq=vec3(sc2*2.2,er*210.);
      float grit=mix(fbm2(base*190.,5),fbm(sq,5),sw*.72), grit2=mix(.5,mix(fbm2(base*820.,3),fbm2(base*620.+ey*90.,3),sw),near); float erode=(grit-.5)*mix(.78,.5,sw)+(grit2-.5)*.24;
      float cl=0., hc=0., pd=0., ph=1.; vec3 pc=p; float eye=smoothstep(.0035,.0075,er+(grit-.5)*.002);
      for(int i=0;i<16;i++){ float h=1.-(float(i)+.5)/16.; vec3 q=normalize(p+vF*TOP*h/max(nv,.14)); float c=textureLod(tK,tomap(q)+dr,lod).r*eye; c=max(c-.16,0.)*1.19; c+=erode*smoothstep(.0,.3,c)*(1.15-c); float d=c-(h*.92+.05); if(d>0.){ float k=pd/(pd+d+1e-4); hc=mix(ph,h,k); pc=normalize(p+vF*TOP*hc/max(nv,.14)); cl=c; break; } pd=-d; ph=h; }
      // ---- ground
      vec2 uv=base; vec4 A=texture2D(tC,uv), R=texture2D(tR,uv); vec3 alb=A.rgb*A.rgb; float hell=texture2D(tK,uv).a, live=1.-smoothstep(.15,.5,hell), water=R.a;
      float d1=dot(texture2D(tGr,uv*13.).rgb,vec3(.33))/.075, d2=dot(min(texture2D(tLv,uv*21.).rgb,vec3(.12)),vec3(.33))/.035;
      alb*=mix(mix(1.,d1,.6*(1.-water)),mix(1.,d2,.75),1.-live); alb=mix(alb,mix(vec3(dot(alb,vec3(.3,.55,.15))),pow(alb,vec3(1.2,1.12,1.15)),.86)*vec3(1.02,.98,1.),live*(1.-water));
      vec2 rn=R.rg*2.-1.; rn+=(vec2(vn2(uv*900.),vn2(uv*900.+7.))-.5)*.5*(1.-water)*(.35+.65*near);
      float lava=R.b*2., hot=textureLod(tR,uv,4.).b*2., glow=textureLod(tR,uv,6.).b*2.;
      float g=dot(N,uL), day=smoothstep(-.12,.62,g)*mix(.62,1.,live); vec3 n=normalize(p+vec3(rn,0.)*2.1); float dt=clamp(dot(n,normalize(lF+vec3(0.,0.,.22)))*1.45-.05,0.,1.5);
      float sh=texture2D(tK,tomap(normalize(p+lF*.0062))+dr).r; vec3 sunC=mix(vec3(1.5,.52,.17),vec3(1.32,1.08,.8),smoothstep(.05,.5,g));
      vec3 col=alb*(sunC*dt*day*2.05*(1.-.85*smoothstep(.1,.6,sh)*live)+vec3(.03,.05,.11)*(.3+.5*day));
      // open water: near black, with the eclipse lying across it
      vec2 wv=vec2(vn2(uv*2600.+uTime*.2),vn2(uv*2600.-uTime*.17+9.))-.5; vec3 Rf=reflect(-V,normalize(N+vec3(wv.x,wv.y,0.)*.1)); float sp=pow(max(dot(Rf,normalize(uS+vec3(-.22,.12,0.))),0.),14.);
      col=mix(col,alb*(.35+.5*day)+vec3(.004,.016,.05)*pow(1.-nv,2.)*day+vec3(2.6,1.25,.45)*sp*mix(.2,.25+2.2*pow(vn2(uv*3100.+uTime*.3),3.),near),water*live);
      // ---- molten ground. Thin white-hot seams, black plates between them
      float pl=.8+.3*sin(uTime*.7+fbm(p*9.,2)*14.); float l=lava*pl*uHeat; l*=.2+.8*smoothstep(.1,.95,l); vec3 em=vec3(1.,.085,.006)*l*1.25+vec3(1.,.42,.06)*l*l*2.4+vec3(1.,.78,.4)*max(l-.75,0.)*5.; em+=vec3(1.,.085,.01)*(hot*.05+glow*.05)*uHeat*(.1+2.4*alb.r); col+=em;
      // ---- the front: a wall of fire eating into the green, smoke dragged back over the living side
      float fb=smoothstep(.12,.3,hell+(grit-.5)*.22)*smoothstep(.66,.36,hell+(grit-.5)*.22); float fl=fbm(vec3(uv*210.,uTime*.55),4), ft=pow(smoothstep(.36,.8,fl),1.5)*fb*uFront; col=mix(col,col*.12,smoothstep(.02,.16,hell)*live*.85); col+=vec3(1.,.15,.012)*ft*4.5+vec3(1.,.6,.16)*ft*ft*9.; col+=vec3(1.,.16,.02)*exp(-pow((hell-.22)/.16,2.))*.055*uFront*(.4+dt);
      // ---- cloud light: hot rim on the lit flank, blue-black in the folds
      if(cl>0.){ vec2 lu=normalize(lF.xy); float c0=textureLod(tK,tomap(pc)+dr,lod).r, hs=0.; for(int i=1;i<=4;i++){ float s=float(i)*float(i)*.0007+.0006; hs+=max(textureLod(tK,tomap(normalize(pc+lF*s))+dr,lod).r-c0-float(i)*.012,0.); }
        vec2 e2=ey+lu*.0022; float r2=length(e2), a2=atan(e2.y,e2.x)+2.6*log(r2+.004); float bump=mix(fbm2(base*190.+lu*.5,5),fbm(vec3(vec2(cos(a2),sin(a2))*2.2,r2*210.),5),sw*.72)-grit; if(near>.01) bump+=(fbm2(base*820.+lu*.6,3)-fbm2(base*820.,3))*.55*near;
        float lit=exp(-hs*4.2)*clamp(.62-bump*3.1,.05,1.25), th=.3+.7*smoothstep(.0,.85,hc); vec3 cc=mix(vec3(1.3,.44,.16),vec3(1.02,.86,.7),smoothstep(.02,.45,g))*lit*day*th*.8+vec3(.016,.025,.062)*(.25+hc); cc+=vec3(1.,.15,.02)*(glow*.1+exp(-pow((hell-.2)/.12,2.))*.14);
        float storm=smoothstep(.13,.03,er); vec2 cell=floor(uv*46.); float beat=floor(uTime*2.6+h12(cell)*9.); float bolt=step(.93,h12(cell+beat*1.7))*exp(-fract(uTime*2.6+h12(cell)*9.)*7.); float bd=length(fract(uv*46.)-.5); cc+=vec3(.75,.8,1.4)*bolt*storm*smoothstep(.5,.0,bd)*uStorm*(1.4-lit);
        col=mix(col,cc,smoothstep(.04,.24,cl)*.985); }
      // ---- smoke over the dead half: soot above, ember light trapped underneath
      vec2 uc=tomap(normalize(p+vF*.0045/max(nv,.2)))+dr; float sm=texture2D(tK,uc).g, s2=texture2D(tK,uc+vec2(-.003,.004)).g; sm=clamp(sm+(grit-.5)*.5*smoothstep(.05,.4,sm),0.,1.); float se=clamp((sm-s2)*3.4+.45,0.,1.4); vec3 sc=vec3(.0055,.004,.005)*(.5+se)+vec3(.2,.085,.045)*se*day*.8+vec3(1.,.1,.012)*(hot*.07+glow*.13)*uHeat*(.15+.85*(1.-sm))*(.2+se*se); col=mix(col,sc,sm*.86);
      // ---- air
      float hs2=smoothstep(.1,.6,hell), f=pow(1.-nv,3.4); vec3 air=mix(vec3(.03,.095,.34),vec3(.22,.022,.005),hs2)*(day*.85+hs2*.22+.03); col=mix(col,air,clamp(f*.82,0.,.88)); vec3 tn=normalize(N-V*dot(N,V)); vec3 ss=uS-V*dot(uS,V); float sl=length(ss), nearS=pow(max(dot(tn,ss/max(sl,1e-3)),0.),4.)*smoothstep(.0,.5,sl); col+=vec3(2.4,1.05,.35)*pow(1.-nv,9.)*(nearS*1.9+.04*day)+vec3(1.,.4,.12)*pow(1.-nv,4.)*nearS*.13;
      gl_FragColor=vec4(col,1.); }` }));
  // eruption columns: tall soot plumes that climb out of the dead half and flatten where the air ends. One quad each, always turned to the lens
  const PL = [[0.036, 0.118, 88], [0.062, 0.04, 70], [0.03, -0.085, 96], [0.095, 0.09, 120], [0.2, 0.07, 130], [0.235, -0.075, 105], [0.15, 0.2, 150], [0.31, 0.03, 140], [0.06, 0.235, 120], [0.29, 0.19, 170], [0.075, -0.15, 90], [0.19, -0.19, 100], [0.4, -0.06, 150], [0.05, 0.31, 130]];
  const plG = new THREE.InstancedBufferGeometry(); plG.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); plG.setIndex([0, 1, 2, 0, 2, 3]); plG.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(PL.flatMap(([x, y, h], i) => [x, y, h, i * 3.71])), 4)); plG.instanceCount = PL.length;
  const plumes = new THREE.Mesh(plG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: /* glsl */`attribute vec4 iP; uniform mat3 uFace; uniform vec3 uC; uniform float uR; varying vec2 vQ; varying float vS,vD; varying vec3 vN;
    void main(){ vec3 n=uFace*vec3(iP.xy,sqrt(1.-dot(iP.xy,iP.xy))); vec3 g=uC+n*uR*.9995; vec3 v=normalize(cameraPosition-g), rt=normalize(cross(n,v)); vQ=position.xy; vS=iP.w; vN=n; vec3 w=g+rt*position.x*iP.z*.75+n*position.y*iP.z; vD=1.-abs(dot(n,v)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: /* glsl */`${NOISE} uniform float uTime,uHeat; uniform vec3 uS,uL; varying vec2 vQ; varying float vS,vD; varying vec3 vN;
    void main(){ float y=vQ.y, t=uTime*.07; float lean=y*y*.34+(fbm(vec3(y*2.6-t*1.5,vS,0.),3)-.5)*.42*y; float x=vQ.x-lean; float cap=smoothstep(.62,.9,y); float w=mix(.05,.3,pow(y,.6))+cap*.32; vec3 q=vec3(x*4.2/(.45+y),y*4.6-t*4.,vS); float n=fbm(q,5), m=fbm(q*2.7+n*1.6,4); float d=1.-abs(x)/w; float a=smoothstep(.0,.3,d*1.15+(n-.5)*1.3+(m-.5)*.5)*smoothstep(1.,.8,y+(n-.5)*.22)*smoothstep(.0,.02,y); 
      if(a<.01) discard; float under=exp(-y*8.), side=clamp(.5-x/w*.55+(m-.5)*1.4,0.,1.); vec3 c=vec3(.006,.0045,.0055)*(1.+n)+vec3(.42,.22,.13)*side*side*(.1+.26*y)*(.4+.9*m)+vec3(1.,.13,.014)*under*(.5+2.6*pow(m,2.))*uHeat+vec3(1.,.5,.12)*exp(-y*26.)*smoothstep(.75,.2,abs(x)/w)*3.; gl_FragColor=vec4(c,a*.96); }` })); plumes.frustumCulled = false; plumes.renderOrder = 4; root.add(plumes);
  // atmosphere shell: thin halo outside the limb
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R_PLANET * 1.05, 128, 64), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: /* glsl */`uniform vec3 uL,uS,uC; uniform float uR; uniform mat3 uFace; varying vec3 vW;
    void main(){ vec3 rd=normalize(vW-cameraPosition), oc=uC-cameraPosition; float t=dot(oc,rd); vec3 c=cameraPosition+rd*t-uC; float h=length(c)/uR-1.; vec3 N=normalize(c); float a=exp(-max(h,0.)*95.)*smoothstep(.05,.03,h); float th=exp(-max(h,0.)*330.); vec3 p=N*uFace; float hs=smoothstep(-.1,.3,p.x*2.6-.05); float day=smoothstep(-.5,.5,dot(N,uL));
      vec3 S=normalize(uS-rd*dot(uS,rd)); float near=pow(max(dot(rd,uS),0.),26.); vec3 col=mix(vec3(.05,.15,.6),vec3(.4,.05,.01),hs)*a*(day*.75+hs*.3)+vec3(3.,1.3,.45)*(th*1.5+a*.5)*near*1.6; gl_FragColor=vec4(col,1.); }` }));
  planet.position.copy(centre); halo.position.copy(centre); halo.renderOrder = 2; root.add(planet, halo);

  // sky: stars, a smear of dead galaxy, and the eclipse with torn corona
  const R = new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, SUN_DIR).normalize(); const su = { uTime: G.uTime, uCorona: { value: 1 } };
  const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: su, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.999999; }', fragmentShader: /* glsl */`${NOISE}${ECLIPSE} varying vec3 vD; uniform float uTime,uCorona; const float ER=.125;
    float stars(vec3 d,float s,float k){ vec3 p=d*s; vec3 i=floor(p); vec3 r=h33(i); vec3 c=i+.2+.6*r; float q=length(p-c); return smoothstep(.09,.0,q)*step(k,r.x)*(.3+2.*pow(r.y,6.)); }
    void main(){ vec3 d=normalize(vD), S=${glv(SUN_DIR)}, R=${glv(R)}, U=${glv(U)}; float ang=acos(clamp(dot(d,S),-1.,1.)), rr=(ang-ER)/ER; float th=atan(dot(d,U),dot(d,R)); vec2 ci=vec2(cos(th),sin(th));
      vec3 col=vec3(.0035,.0022,.005); float mw=exp(-pow(dot(d,normalize(vec3(.35,.8,.5)))*3.2,2.)); float dust=fbm(d*5.+3.,5); col+=vec3(.03,.009,.018)*mw*smoothstep(.35,.75,dust)+vec3(.006,.002,.003)*mw; float st=stars(d,95.,.9)+stars(d,170.,.86)*.6+stars(d,60.,.965)*1.6; col+=vec3(1.,.86,.72)*st*(.5+mw)*smoothstep(.0,.8,rr);
      col=eclipse(col,ci,rr,uTime,uCorona);
      gl_FragColor=vec4(col,1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -5; root.add(sky);

  // debris ring: dust band plus instanced rock, tilted across the frame
  const ring = new THREE.Group(); ring.position.copy(centre); ring.rotation.set(0.42, 0, -0.3, 'ZXY'); root.add(ring);
  const band = new THREE.Mesh(new THREE.RingGeometry(R_PLANET * 1.17, R_PLANET * 1.62, 220, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uL: u.uL, uS: u.uS, uC: u.uC }, vertexShader: 'varying vec3 vP,vW; void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`${NOISE} varying vec3 vP,vW; uniform float uTime; uniform vec3 uL,uS,uC;
    void main(){ float r=length(vP.xz)/${R_PLANET.toFixed(1)}; float x=(r-1.17)/.45; float b=vn2(vec2(x*26.,.5))*.55+vn2(vec2(x*88.,3.))*.45; float gap=smoothstep(.02,.05,abs(x-.38))*smoothstep(.012,.03,abs(x-.7)); vec2 q=normalize(vP.xz)*r; float gr=fbm2(q*60.,4); float a=smoothstep(.0,.12,x)*smoothstep(1.,.75,x)*gap*smoothstep(.25,.75,b*.75+gr*.4); vec3 rd=normalize(vW-cameraPosition); float fwd=pow(max(dot(rd,uS),0.),7.); vec3 o=vW-uC; float shd=smoothstep(.9,1.05,length(o-uL*dot(o,uL))/3000.+step(0.,dot(o,uL))); float sp=smoothstep(.8,.93,h12(floor(q*1300.)))*.8;
      vec3 c=(vec3(.42,.31,.23)*(.35+b)+sp*vec3(.8,.6,.42))*(.25+.75*shd)+vec3(2.6,1.05,.32)*fwd*(.6+sp*2.); gl_FragColor=vec4(c,a*.5*(.6+.6*fwd)); }` })); band.renderOrder = 3; ring.add(band);
  const rk = rng(21), rockG = merge([0, 1, 2].map((i) => place(shard([1, 0.72, 0.85], { seed: i + 4, detail: 1, rough: 0.34 }), [i * 2.1 - 2, i % 2, 0]))); const N = 420, rocks = new THREE.InstancedMesh(rockG, painted({ tex: 'stone', color: 0x6a5648, space: 'object', scale: 0.4, rim: 1.4, vertexColors: false, opts: { fog: false } }), N); const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < N; i++) { const a = rk() * TAU, r = R_PLANET * (1.2 + 0.4 * rk()), s = 3 + 20 * rk() ** 5; m.compose(new THREE.Vector3(Math.cos(a) * r, rk.range(-22, 22), Math.sin(a) * r), q.setFromEuler(e.set(rk() * 6, rk() * 6, rk() * 6)), new THREE.Vector3(s, s, s)); rocks.setMatrixAt(i, m); }
  rocks.frustumCulled = false; ring.add(rocks);
  let tilt = null; const cen = centre.clone(), face0 = new THREE.Matrix3(), L0 = L.clone(), rx = new THREE.Matrix4(), r3 = new THREE.Matrix3(); u.uC.value = cen; const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  return { root, planet, halo, sky, ring, rocks, u, su,
    /** Turn the baked face toward a viewer position (normally called once). */
    aim(from) { Z.copy(from).sub(centre).normalize(); X.crossVectors(new THREE.Vector3(0, 1, 0), Z).normalize(); Y.crossVectors(Z, X); face0.set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z); this.tilt(0); },
    /** Swing the whole world about the ship's X axis, so it can hang under the open hatch. */
    tilt(a) { if (a === tilt) return; tilt = a; rx.makeRotationX(a); r3.setFromMatrix4(rx); cen.copy(centre).applyMatrix4(rx); L.copy(L0).applyMatrix4(rx); face.multiplyMatrices(r3, face0); planet.position.copy(cen); halo.position.copy(cen); ring.position.copy(cen); },
    craterPos(out = new THREE.Vector3()) { return out.copy(CRATER).applyMatrix3(face).multiplyScalar(R_PLANET).add(cen); },
    /** Face-space direction to a world point on the surface. */
    at(x, y, out = new THREE.Vector3()) { return out.set(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y))).applyMatrix3(face).multiplyScalar(R_PLANET).add(cen); },
    update(time) { u.uDrift.value = time * 0.00022; ring.rotation.y = time * 0.0035; },
    dispose() { for (const o of own) o.dispose(); root.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); o.material?.dispose(); }); } };
}
