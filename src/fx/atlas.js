// Painted sprite sheets for every effect, brushed by a shader once at start-up into one RGBA texture:
// R = fire and smoke billows (2x2), G = flame tongues (4x2), B = blood (4x4, edge at 0.5), A = ground cracks x2, scorch, bullet hole (2x2).
import * as THREE from 'three';

const SIZE = 1024;
/** Shared by every effect material. */
export const ATLAS = { value: null };
const BAKE = /* glsl */`
precision highp float; varying vec2 u;
float h1(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
vec2 h22(vec2 p){ return vec2(h2(p),h2(p+17.3)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return vn(p)*.5+vn(p*2.1+5.)*.27+vn(p*4.3+9.)*.15+vn(p*9.+2.)*.08; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
/** Overlapping oriented brush dabs. Returns the centre of the stroke on top at p (xy), its bristle tone (z) and its random id (w). */
vec4 dab(vec2 p, float n, vec2 shape, float dir, float spread){ vec2 q=p*n, i=floor(q), f=fract(q); float best=-1.; vec4 o=vec4(p,.5,0.);
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=vec2(x,y); vec2 r=h22(i+g); float pr=h2(i+g+7.); vec2 d=rot(dir+(h2(i+g+11.)-.5)*spread)*(f-g-r); float br=vn(vec2(d.x*2.5+pr*9.,d.y*15.+pr*40.)); float m=1.-max(abs(d.x)/shape.x,abs(d.y)/(shape.y*(.75+.5*br))); if(m>0.&&pr>best){ best=pr; o=vec4((i+g+r)/n,br,pr); } } return o; }
/** Cauliflower of lobes. x = light 0..1, y = inside amount. */
vec2 cloud(vec2 p, float s){ p+=(vec2(fb(p*2.2+s),fb(p*2.2+s+31.))-.5)*.22; float z1=-9.,z2=-9.; vec2 n1=vec2(0.); float ins=-9.;
  for(int k=0;k<26;k++){ float f=float(k), a=f*2.39996+s, R=sqrt((f+.4)/26.)*.63, r=mix(.34,.17,f/26.)*(.75+.5*h1(f+s*3.)); vec2 c=vec2(cos(a),sin(a))*R*(.85+.3*h1(f*1.7+s)); vec2 d=p-c; float q=r*r-dot(d,d); ins=max(ins,(r-length(d))/r); if(q>0.){ float z=sqrt(q)+(1.-R)*.32+h1(f+s*7.)*.12; if(z>z1){ z2=z1; z1=z; n1=d/r; } else z2=max(z2,z); } }
  float crease=smoothstep(0.,.1,z1-z2); float bump=fb(p*7.+s*5.); float l=.5+.42*dot(n1,normalize(vec2(-.35,.9)))+(bump-.5)*.5; l*=mix(.08,1.,crease); l=mix(l,l*(1.15-length(n1)*.35),.8); return vec2(clamp(l,0.,1.),ins); }
float billow(vec2 p, float s){ vec4 a=dab(p,8.,vec2(1.05,.5),.6+s,2.6), b=dab(p+.31,16.,vec2(1.1,.42),1.4+s,2.2); vec2 c1=cloud(mix(p,a.xy,.85),s), c2=cloud(mix(p,b.xy-.31,.85),s); float l=mix(c1.x,c2.x,.55)+(a.z-.5)*.14+(b.z-.5)*.16; float in1=max(c1.y,c2.y-.12); if(in1<.02||length(p)>.97) return 0.; l=smoothstep(.1,.86,l); return .2+.8*l; }
float flame(vec2 p, float s){ vec4 a=dab(p*vec2(1.,.6),7.,vec2(1.15,.42),1.57,1.1); vec2 q=mix(p,a.xy*vec2(1.,1./.6),.75); float y=q.y*.5+.5, best=0., sec=0.;
  for(int k=0;k<6;k++){ float f=float(k)+s*7.; float top=k==0?.97:.42+.5*h1(f), off=k==0?0.:(h1(f+3.)-.5)*.95, base=(k==0?.4:.2+.13*h1(f+5.)); float v=y/top; if(v>1.||v<0.) continue; float cx=off*(.75+.5*v)+sin(v*(4.+3.*h1(f+1.))+f*2.)*.3*v+(h1(f+8.)-.5)*.35*v*v; float w=base*pow(1.-v,.72)*(.12+1.25*smoothstep(-.02,.3,v)); float d=(w-abs(q.x-cx))/max(w,.02); float m=d*(.75+.35*h1(f+2.)); if(m>best){ sec=best; best=m; } else sec=max(sec,m); }
  if(best<=.03||p.y<-.97) return 0.; float l=smoothstep(0.,.8,best)*(1.05-y*.62)*mix(.62,1.,smoothstep(.03,.2,best-sec))+(a.z-.5)*.24; return .2+.8*clamp(l,0.,1.); }
float seg(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 d=b-a; float k=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.); return length(p-a-d*k)-mix(ra,rb,k); }
float smin(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
/** Thrown liquid. Row 0 floor splats, row 1 thrown along +x, row 2 strings along x, row 3 blobs and drop clusters. */
float blood(vec2 p, float row, float s){ vec2 p0=p; p+=(vec2(fb(p*4.+s),fb(p*4.+s+9.))-.5)*.09; float d=9.;
  if(row<.5){ d=length(p*vec2(1.,1.1))-.27; for(int k=0;k<15;k++){ float f=float(k)+s*17.; float a=(float(k)+h1(f)*.8)*.4189, L=.34+.52*pow(h1(f+2.),1.6); vec2 e=vec2(cos(a),sin(a)); d=smin(d,seg(p,e*.16,e*L,.075+.05*h1(f+4.),.012),.13); d=smin(d,length(p-e*L)-.02-.035*h1(f+5.),.05); float R=L+.07+.22*h1(f+6.); if(R<.92) d=min(d,length(p-e*R)-.012-.03*h1(f+7.)); } }
  else if(row<1.5){ d=length((p+vec2(.62,0.))*vec2(.8,1.))-.2; for(int k=0;k<17;k++){ float f=float(k)+s*23.; float a=(h1(f)-.5)*1.25, L=.55+1.*pow(h1(f+2.),1.2); vec2 o=vec2(-.62,(h1(f+9.)-.5)*.18), e=vec2(cos(a),sin(a)); vec2 t=o+e*L; t.y=clamp(t.y,-.8,.8); d=smin(d,seg(p,o,t,.085+.03*h1(f+4.),.008),.09); d=smin(d,length(p-t)-.018-.03*h1(f+5.),.04); vec2 q=o+e*(L+.08+.25*h1(f+6.)); if(q.x<.93&&abs(q.y)<.88) d=min(d,seg(p,q,q+e*.05,.014+.02*h1(f+7.),.006)); } }
  else if(row<2.5){ for(int j=0;j<3;j++){ float g=float(j)+s*5.; float o=(float(j)-1.)*.34, x0=-.92+.35*h1(g+3.), x1=.92-.3*h1(g+4.); if(p.x>x0-.1&&p.x<x1+.1){ float t=clamp((p.x-x0)/(x1-x0),0.,1.); float cy=o*(1.-t*.5)+sin(t*(5.+3.*h1(g))+g*3.)*.14*(1.-.4*t); float w=(.1-.07*t)*(.35+1.3*fb(vec2(p.x*4.5+g*9.,g)))*smoothstep(0.,.12,t); d=min(d,length(vec2(p.x-clamp(p.x,x0,x1),p.y-cy))-w*1.2); } for(int k=0;k<4;k++){ float f=float(k)+g*13.; vec2 q=vec2(mix(-.7,.9,h1(f)),o*.6+(h1(f+1.)-.5)*.34); d=smin(d,length((p-q)*vec2(.6,1.))-.025-.05*h1(f+2.),.07); } } }
  else { for(int k=0;k<9;k++){ float f=float(k)+s*31.; float a=h1(f)*6.283, R=k<3?.2*h1(f+1.):.25+.55*h1(f+1.); d=smin(d,length((p-vec2(cos(a),sin(a))*R))-(k<3?.24+.12*h1(f+2.):.03+.1*h1(f+2.)),k<3?.14:.05); } }
  return length(p0)>1.35||max(abs(p0.x),abs(p0.y))>.97?0.:clamp(.5-d*5.,0.,1.); }
/** Tile 0 and 1: radial fracture, 2: scorch, 3: bullet hole. */
float ground(vec2 p, float s){ float r=length(p), v=0.; if(r>.985) return 0.;
  if(s<1.5){ vec2 q=p+(vec2(fb(p*6.+s),fb(p*6.+s+7.))-.5)*.05; float d=9.; float hub=s<.5?.12:.24; for(int k=0;k<9;k++){ float f=float(k)+s*19.+1.; float a=(float(k)+h1(f)*.7)*.698, L=.55+.42*h1(f+1.), w=.045+.035*h1(f+2.); vec2 c=vec2(cos(a),sin(a))*hub*.6; for(int j=1;j<=5;j++){ float t=float(j)/5.; float an=a+(h1(f*3.1+float(j))-.5)*.62; vec2 e=vec2(cos(an),sin(an))*mix(hub*.6,L,t); d=min(d,seg(q,c,e,w*(1.05-t+.2),w*(1.-t))); if(j==2||j==3){ float ba=an+(h1(f+float(j)*5.)>.5?1.:-1.)*(.5+.5*h1(f+float(j))); vec2 be=e+vec2(cos(ba),sin(ba))*(.14+.22*h1(f+float(j)*2.)); d=min(d,seg(q,e,be,w*.5,0.)); } c=e; } }
    d=min(d,r-hub*(.75+.5*fb(p*7.+s*3.))); return clamp(.5-d*9.,0.,1.); }
  float a=atan(p.y,p.x);
  if(s<2.5){ float st=vn(vec2(a*9.,r*1.6))*.6+vn(vec2(a*23.,r*3.+4.))*.4; st=max(st,vn(vec2((a+6.2832)*9.,r*1.6))*.6*smoothstep(3.,3.14,abs(a))); vec4 b=dab(p,11.,vec2(1.1,.4),a,.6); v=1.1-r*1.25+(st-.5)*1.15+(b.z-.5)*.25; return clamp(v,0.,1.)*smoothstep(.985,.9,r); }
  float R=.3*(.7+.6*vn(vec2(a*2.+9.,2.))); float hole=smoothstep(R+.03,R-.03,r); float d=9.; for(int k=0;k<7;k++){ float f=float(k)+77.; float an=(float(k)+h1(f)*.8)*.9; vec2 e=vec2(cos(an),sin(an)), m=e*(.42+.1*h1(f+3.))+vec2(-e.y,e.x)*(h1(f+4.)-.5)*.18; d=min(d,min(seg(p,e*.2,m,.05,.028),seg(p,m,e*(.6+.36*h1(f+1.)),.028,0.))); }
  float chip=smoothstep(.62,.5,r+(vn(p*5.+3.)-.5)*.5)*.42; return max(max(hole,chip),smoothstep(.02,-.01,d)*.85); }
void main(){ vec2 g=vec2(2.), c=floor(u*g), p=(fract(u*g)*2.-1.)/.97; float id=c.x+(1.-c.y)*2.; float R=billow(p,id*2.7+1.), A=ground(p,id);
  g=vec2(4.,2.); c=floor(u*g); p=(fract(u*g)*2.-1.)/.97; float G=flame(p,c.x+(1.-c.y)*4.+1.); g=vec2(4.); c=floor(u*g); p=(fract(u*g)*2.-1.)/.97; gl_FragColor=vec4(R,G,blood(p,3.-c.y,c.x+1.),A); }`;
/** Paints the sheets. Call once with the renderer; later calls do nothing. */
export function buildAtlas(renderer) {
  if (ATLAS.value) return; const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 });
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: BAKE }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), p0 = renderer.getRenderTarget(); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(p0); ATLAS.value = rt.texture; m.dispose(); q.geometry.dispose();
}

/** Scene fog evaluated once per vertex, with the game's own fog function. Writes vF = fog colour and amount. */
export const FOG_VS = `
#include <fog_pars_fragment>
varying vec4 vF;
void fogAt(vec3 mv){
  #ifdef USE_FOG
    vF = atmoFog(transpose(mat3(viewMatrix))*mv);
  #else
    vF = vec4(0.);
  #endif
}`;
export const fogUniforms = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);

/** Colour bands of painted fire. T is temperature 0..1+, c the tint with its largest channel at 1, k the light on cold smoke. Only the last band is bright enough to bloom hard. */
export const FIRE_GLSL = `
vec3 fire(float T, vec3 c, vec3 k, float w){
  float cold = step(c.r, c.b);
  vec3 hot = mix(vec3(c.r, c.g*.62+.36, c.b*.7+.05), vec3(.5,1.,.94), cold);
  vec3 wht = mix(vec3(1.,.86,.55), vec3(.88,1.,.98), cold);
  vec3 o = mix(k, c*c*.2, smoothstep(.16,.16+w,T));
  o = mix(o, c*.86, smoothstep(.36,.36+w,T));
  o = mix(o, hot*1.5, smoothstep(.6,.6+w,T));
  return mix(o, wht*3., smoothstep(.84,.84+w,T));
}`;
