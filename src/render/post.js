// Post stack. Scene + arms (4x MSAA, one shared depth buffer) -> half-res occlusion and contact shadows -> compose -> flow field ->
// directional oil paint (anisotropic Kuwahara) -> bloom, god rays -> figure/ground separation, tone, grade.
import * as THREE from 'three';
import { SUN_DIR, G } from './materials.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (uniforms, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: `varying vec2 vUv;\n${fs}`, depthTest: false, depthWrite: false, ...extra });
const U = (value = null) => ({ value });
/** The arms are drawn into this near slice of the depth buffer, so they never clip into walls and every pass can tell them apart. */
const ARMS = 0.02;
/** Finite, non-negative, bounded. One NaN or infinite pixel would spread through bloom and blur and turn the whole screen black. */
const OK = 'vec3 ok(vec3 c){ float s=c.r+c.g+c.b; return (s>=0.&&s<1e5)?clamp(c,0.,60.):vec3(0.); }';
/** 4x4 ordered pattern: a 4x4 box blur removes it completely, so half and quarter size passes leave no hatching. */
const NOISE = `const float BAY[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); float bay(vec2 p){ return (BAY[(int(p.y)&3)*4+(int(p.x)&3)]+.5)/16.; }
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
/** Depth helpers. uS / uV = (1/P00, 1/P11, near, far) of the world camera and of the arms camera. */
const DEPTH = `uniform highp sampler2D tD; uniform vec4 uS, uV; const float ARMS=${ARMS};
  float lin(float d, vec4 P){ return P.z*P.w/max(P.w-d*(P.w-P.z),1e-5); }
  float zAt(vec2 u, bool arms){ float d=texture2D(tD,u).r; bool a=d<ARMS; return a!=arms?1e4:a?lin(d/ARMS,uV):lin(d,uS); }`;

/** Quality presets for the adaptive scaler. ao / contact = samples, paint = samples per side of a brush sector (0 = off), rays = samples, bloom = levels, msaa = samples. */
export const QUALITY = [
  { ao: 0, contact: 0, paint: 0, rays: 0, bloom: 5, msaa: 2, shimmer: 0 },
  { ao: 6, contact: 0, paint: 2, rays: 12, bloom: 6, msaa: 4, shimmer: 0 },
  { ao: 8, contact: 5, paint: 3, rays: 16, bloom: 6, msaa: 4, shimmer: 1 },
  { ao: 14, contact: 8, paint: 3, rays: 24, bloom: 6, msaa: 4, shimmer: 1 },
];

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    /** Live controls. Gameplay animates these. */
    this.p = { paint: 0.5, clarity: 0.7, bloom: 1, rays: 1, exposure: 1.05, damage: 0, radial: 0, aberration: 0.0015, desat: 0, flash: 0, flashColor: new THREE.Color(1, 0.8, 0.5), lowHealth: 0, fade: 0, rage: 0, warmth: 1, ao: 1, separation: 1, shimmer: 1 };
    this.q = { ...QUALITY[3] }; this.level = 3; this.keys = new WeakMap(); this.v = new THREE.Vector3(); this.d = new THREE.Vector3();
    const cam = { tD: U(), uS: U(new THREE.Vector4()), uV: U(new THREE.Vector4()) }; this.camU = cam;

    // 1. Occlusion (R), contact shadow (G), linear depth (B), arms flag (A).
    this.ao = pass({ ...cam, uL: U(new THREE.Vector3()), uPx: U(new THREE.Vector2()), uN: U(14), uC: U(8) }, /* glsl */`${DEPTH} ${NOISE} uniform vec3 uL; uniform vec2 uPx; uniform int uN, uC;      vec2 sn(vec2 u){ return (floor(u/uPx)+.5)*uPx; } // positions must come from texel centres, or flat floors grow stripes
      vec3 at(vec2 u, float z, vec4 P){ return vec3((u*2.-1.)*P.xy*z,-z); }
      void main(){ vec2 u0=sn(vUv+uPx*.25); float d=texture2D(tD,u0).r; bool arms=d<ARMS; vec4 P=arms?uV:uS; float z=arms?lin(d/ARMS,uV):lin(d,uS); float flag=arms?1.:0.;
        if(uN==0||z>160.){ gl_FragColor=vec4(1.,1.,min(z,6e4),flag); return; }
        vec3 p=at(u0,z,P); vec2 ex=vec2(uPx.x,0.), ey=vec2(0.,uPx.y); float zl=zAt(u0-ex,arms), zr=zAt(u0+ex,arms), zd=zAt(u0-ey,arms), zu=zAt(u0+ey,arms);
        vec3 dx=abs(zl-z)<abs(zr-z)?p-at(u0-ex,zl,P):at(u0+ex,zr,P)-p, dy=abs(zd-z)<abs(zu-z)?p-at(u0-ey,zd,P):at(u0+ey,zu,P)-p; vec3 n=normalize(cross(dx,dy)+vec3(0.,0.,1e-9));
        float R=arms?.07:min(1.5,.5+z*.06), r2=R*R; vec2 pr=.5*R/(P.xy*z); pr*=min(1.,.16/max(pr.y,1e-4)); float rnd=bay(gl_FragCoord.xy), a0=rnd*6.2831853, sum=0.; float bias=arms?.001:.004+z*.0012;
        for(int i=0;i<16;i++){ if(i>=uN) break; float k=(float(i)+.35+.5*rnd)/float(uN); float a=a0+float(i)*2.3999632; vec2 u=sn(u0+vec2(cos(a),sin(a))*pr*k*sqrt(k)); float zs=zAt(u,arms); vec3 v=at(u,zs,P)-p; float vv=dot(v,v), f=max(1.-vv/r2,0.); sum+=f*f*max(dot(v,n)-bias,0.)/sqrt(vv+1e-5); }
        float ao=clamp(1.-sum*3.6/float(uN),0.,1.);
        float con=1.; if(uC>0&&z<45.){ float len=arms?.05:.28+z*.022, th=arms?.03:.22+z*.03; float nl=dot(n,uL); if(nl>.04){ for(int i=0;i<8;i++){ if(i>=uC) break; float k=(float(i)+.3+.7*rnd)/float(uC); vec3 q=p+n*(bias*2.+len*.03)+uL*len*k*k; if(q.z>-.02) break; vec2 u=(q.xy/(P.xy*-q.z))*.5+.5; if(u.x<0.||u.x>1.||u.y<0.||u.y>1.) break; float dz=-q.z-zAt(u,arms); if(dz>bias*.8+len*k*k*.04&&dz<th){ con=min(con,.35+.65*k); break; } } con=mix(1.,con,smoothstep(.04,.3,nl)*(1.-smoothstep(28.,45.,z))); } }
        if(!(ao>=0.)) ao=1.; if(!(con>=0.)) con=1.; gl_FragColor=vec4(ao,con,min(z,6e4),flag); }`);
    this.aoBlur = pass({ t: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=texture2D(t,vUv); vec2 s=c.rg; float w=1., k=1./(.03+c.b*.035);
      for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec4 q=texture2D(t,vUv+vec2(x,y)*px); float g=max(0.,1.-abs(q.b-c.b)*k)*step(abs(q.a-c.a),.5); s+=q.rg*g; w+=g; } gl_FragColor=vec4(s/w,c.ba); }`);

    // 2. Occluded image. Alpha tells the brush how large its strokes may be here (0 = leave this pixel alone).
    this.compose = pass({ t: U(), tA: U(), ...cam, hp: U(new THREE.Vector2()), uAo: U(1) }, /* glsl */`${DEPTH} ${OK} uniform sampler2D t,tA; uniform vec2 hp; uniform float uAo;
      void main(){ vec4 raw=texture2D(t,vUv); vec3 c=ok(raw.rgb); float d=texture2D(tD,vUv).r; bool arms=d<ARMS; float z=arms?lin(d/ARMS,uV):lin(d,uS); float mob=raw.a>=0.?clamp((1.-raw.a)*1.25,0.,1.):0.;
        vec2 g=vUv/hp-.5, f=fract(g); g=(floor(g)+.5)*hp; vec2 s=vec2(0.); float w=1e-4, k=1./(.02+z*.03); s+=1e-4;
        for(int i=0;i<4;i++){ vec2 o=vec2(i==1||i==3?1.:0., i>1?1.:0.); vec4 q=texture2D(tA,g+o*hp); vec2 b=mix(1.-f,f,o); float e=(b.x*b.y+.02)*max(1e-4,1.-abs(q.b-z)*k); s+=q.rg*e; w+=e; } s/=w;
        float far=smoothstep(45.,130.,z), l=max(c.r,max(c.g,c.b)); float hold=1.-smoothstep(.9,2.6,l); // fire and glowing cracks are light sources: nothing darkens them
        float ao=mix(1.,pow(s.x,1.5),uAo*(1.-far)*hold), con=mix(1.,s.y,uAo*.8*hold); vec3 al=c/(.35+l); c*=mix(vec3(ao),vec3(1.),al*.22*(1.-mob))*con;
        float brush=arms?.55:mix(.62,1.25,smoothstep(8.,80.,z)); brush=mix(brush,.62*smoothstep(17.,3.5,z),arms?0.:mob); gl_FragColor=vec4(c,brush); }`);

    // 3. Flow field: which way the forms run. Structure tensor at half size, blurred to quarter size.
    this.flow = pass({ t: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; float S(float x,float y){ vec3 c=texture2D(t,vUv+vec2(x,y)*px*1.5).rgb; float l=dot(c,vec3(.35,.5,.15)); return sqrt(l/(1.+l)); }
      void main(){ float a=S(-1.,-1.),b=S(0.,-1.),c=S(1.,-1.),d=S(-1.,0.),e=S(1.,0.),f=S(-1.,1.),g=S(0.,1.),i=S(1.,1.); vec2 q=vec2(c+2.*e+i-a-2.*d-f, f+2.*g+i-a-2.*b-c); gl_FragColor=vec4(q.x*q.x,q.y*q.y,q.x*q.y,1.); }`);
    this.flowBlur = pass({ t: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ vec4 s=vec4(0.); for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 o=vec2(x,y); s+=texture2D(t,vUv+o*px*1.7)*exp(-dot(o,o)*.32); } gl_FragColor=s/max(s.a,1e-4); }`);

    // 4. Brush. Four sectors aligned with the flow, stretched along it; the calmest sector wins, so edges stay cut and strokes follow the form.
    this.kuw = pass({ t: U(), tF: U(), px: U(new THREE.Vector2()), amt: U(0.8), uN: U(3) }, /* glsl */`uniform sampler2D t,tF; uniform vec2 px; uniform float amt; uniform int uN;
      vec3 S(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return sqrt(c/(1.+max(c.r,max(c.g,c.b)))); }
      void main(){ vec4 raw=texture2D(t,vUv); float k=raw.a, a=amt*smoothstep(.04,.4,k); if(a<.01){ gl_FragColor=vec4(raw.rgb,1.); return; }
        vec3 J=texture2D(tF,vUv).rgb; float df=J.x-J.y, dl=sqrt(df*df+4.*J.z*J.z), an=clamp(dl/(J.x+J.y+1e-4),0.,1.)*smoothstep(0.,.0025,J.x+J.y); vec2 T=vec2(-2.*J.z,df+dl); T=dot(T,T)>1e-10?normalize(T):vec2(0.,1.); T=mix(vec2(.6,.8),T,step(1e-3,an)); vec2 N=vec2(-T.y,T.x);
        float n=float(uN), R=3.5*k; vec2 A=T*R*(1.+2.1*an)/n, B=N*R*(1.-.35*an)/n; vec3 acc=vec3(0.); float ws=0.; vec3 c0=S(vec2(0.));
        for(int q=0;q<4;q++){ vec2 sg=vec2(q==1||q==3?1.:-1., q>1?1.:-1.); vec3 s=c0, s2=c0*c0; float m=1.; for(int i=0;i<3;i++){ if(i>=uN) break; for(int j=0;j<3;j++){ if(j>=uN) break; vec3 c=S(A*sg.x*(float(i)+.6)+B*sg.y*(float(j)+.6)); s+=c; s2+=c*c; m+=1.; } }
          s/=m; s2=abs(s2/m-s*s); float v=(s2.r+s2.g+s2.b)/(dot(s,s)*.6+.012), w=1./(1.+pow(v*85.,3.)); acc+=s*w; ws+=w; }
        vec3 c=acc/max(ws,1e-5); c*=c; c/=max(1.-max(c.r,max(c.g,c.b)),.012); gl_FragColor=vec4(mix(raw.rgb,c,a),1.); }`);

    // 5. Bloom chain.
    this.down = pass({ t: U(), px: U(new THREE.Vector2()), first: U(0) }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float first; ${OK} vec3 s(float x,float y){ return ok(texture2D(t,vUv+vec2(x,y)*px).rgb); }
      void main(){ vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;
        if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(1.1,3.2,l); c=c/(1.+l*.045); } gl_FragColor=vec4(c,1.); }`);
    this.up = pass({ t: U(), px: U(new THREE.Vector2()), w: U(1) }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float w; vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px*1.4).rgb; }
      void main(){ gl_FragColor=vec4(w*(s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.,1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
    // God rays start only from open sky around the eclipse: muzzle flashes, shards and fires in front of it must not streak.
    this.sky = pass({ t: U(), ...cam, uL: U(new THREE.Vector3()), px: U(new THREE.Vector2()) }, /* glsl */`${DEPTH} ${OK} uniform sampler2D t; uniform vec3 uL; uniform vec2 px;
      void main(){ vec3 v=normalize(vec3((vUv*2.-1.)*uS.xy,-1.)); float k=smoothstep(.84,.95,dot(v,uL)); vec3 s=vec3(0.); if(k>0.) for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i==1||i==3?1.:0.,i>1?1.:0.)*2.-1.)*px; s+=ok(texture2D(t,u).rgb)*smoothstep(130.,200.,zAt(u,false))*step(zAt(u,false),9e3); } s*=.25*k; float l=max(s.r,max(s.g,s.b)); s*=smoothstep(1.1,3.2,l)*min(1.,5./max(l,1e-3)); gl_FragColor=vec4(s,1.); }`);
    this.ray = pass({ t: U(), sun: U(new THREE.Vector3()), uN: U(24) }, /* glsl */`uniform sampler2D t; uniform vec3 sun; uniform int uN; ${NOISE}
      void main(){ float n=float(uN); vec2 d=(sun.xy-vUv)/(n+2.); vec2 u=vUv+d*bay(gl_FragCoord.xy); vec3 g=vec3(0.); float w=1., k=pow(.94,24./n); for(int i=0;i<24;i++){ if(i>=uN) break; g+=texture2D(t,clamp(u,0.,1.)).rgb*w; w*=k; u+=d; } gl_FragColor=vec4(g*24./n,1.); }`);

    this.box = pass({ t: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor=.25*(texture2D(t,vUv-.5*px)+texture2D(t,vUv+1.5*px)+texture2D(t,vUv+vec2(1.5,-.5)*px)+texture2D(t,vUv+vec2(-.5,1.5)*px)); }`);

    // 6. Who stands in front of what: blurred value of the ground (R/G) and of the enemies (B/A) around every pixel, at 1/8 size.
    this.sepA = pass({ t: U(), tM: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t,tM; uniform vec2 px; void main(){ vec4 s=vec4(0.); for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 u=vUv+(vec2(x,y)-1.5)*2.*px; vec3 c=texture2D(t,u).rgb; float l=dot(c,vec3(.3,.55,.15)); l=l/(1.+l); float a=texture2D(tM,u).a, m=a>=0.?clamp((1.-a)*1.25,0.,1.):0.; s+=vec4(l*(1.-m),1.-m,l*m,m); } gl_FragColor=s/16.; }`);
    this.sepB = pass({ t: U(), px: U(new THREE.Vector2()) }, /* glsl */`uniform sampler2D t; uniform vec2 px; void main(){ vec4 s=vec4(0.); float w=0.; for(int i=-4;i<=4;i++){ float x=float(i), g=exp(-x*x*.21); s+=texture2D(t,vUv+px*x)*g; w+=g; } gl_FragColor=s/w; }`);

    this.final = pass({ ...cam, t: U(), tB: U(), tR: U(), tA: U(), tM: U(), tS: U(), tH: U(), sunK: U(0), res: U(new THREE.Vector2()), time: U(0), bloom: U(1), rays: U(1), clarity: U(1), exposure: U(1), damage: U(0), radial: U(0), aberration: U(0), desat: U(0), flash: U(0), flashColor: U(this.p.flashColor), lowHealth: U(0), fade: U(0), rage: U(0), warmth: U(1), separation: U(1), shimmer: U(1) }, /* glsl */`
      uniform sampler2D t,tB,tR,tA,tM,tS,tH; uniform vec3 flashColor; uniform vec2 res; uniform float sunK,time,bloom,rays,clarity,exposure,damage,radial,aberration,desat,flash,lowHealth,fade,rage,warmth,separation,shimmer;
      ${DEPTH} ${NOISE} const vec3 LUM=vec3(.3,.55,.15);
      vec3 tone(vec3 x){ float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x*(m/max(l,1e-4)); return clamp(mix(a,b,.55),0.,1.); }
      void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec4 G=texture2D(tA,vUv); { float d=texture2D(tD,vUv).r; G.a=d<ARMS?1.:0.; G.b=d<ARMS?lin(d/ARMS,uV):lin(d,uS); } vec2 uv=vUv;
        if(shimmer>0.&&G.a<.5){ vec3 q=texture2D(tH,vUv-vec2(0.,.045)).rgb; float ht=smoothstep(.12,1.1,q.r)*smoothstep(1.4,2.6,q.r/max(q.b,.02))*smoothstep(1.5,9.,G.b); if(ht>.01) uv+=(vec2(n2(vec2(vUv.x*70.,vUv.y*46.-time*3.4)),n2(vec2(vUv.x*70.+9.,vUv.y*46.-time*3.4)))-.5)*vec2(.0036,.0022)*ht*shimmer; }
        float ab=aberration*4.*r2+(damage*.006+radial*.01)*(1.+3.*r2); vec3 col;
        if(radial>.002){ col=vec3(0.); float j=h(gl_FragCoord.xy); for(int i=0;i<10;i++){ float k=1.-radial*.11*(float(i)+j)/10.*smoothstep(.0,.35,r2*1.8); vec2 u=.5+c*k; col+=vec3(texture2D(t,u+c*ab).r,texture2D(t,u).g,texture2D(t,u-c*ab).b); } col/=10.; }
        else if(ab>.0004) col=vec3(texture2D(t,uv+c*ab).r,texture2D(t,uv).g,texture2D(t,uv-c*ab).b); else col=texture2D(t,uv).rgb;
        { vec2 q=1./res; vec3 a=texture2D(t,uv+vec2(q.x,0.)).rgb+texture2D(t,uv-vec2(q.x,0.)).rgb+texture2D(t,uv+vec2(0.,q.y)).rgb+texture2D(t,uv-vec2(0.,q.y)).rgb; vec2 w=q*6.; vec3 b=texture2D(t,uv+w).rgb+texture2D(t,uv-w).rgb+texture2D(t,uv+vec2(w.x,-w.y)).rgb+texture2D(t,uv+vec2(-w.x,w.y)).rgb;
          float l0=dot(col,LUM)+.01, l1=dot(a,LUM)*.25+.01, l2=dot(b,LUM)*.25+.01; float s=pow(clamp(l0/l1,.4,2.5),.75*clarity)*pow(clamp(l0/l2,.35,2.8),.32*clarity); col*=clamp(s,.5,mix(1.28,1.04,smoothstep(10.,30.,G.b)*(1.-G.a))); } // cuts dark lines deeper than it lifts bright ones, so edges never turn into pale outlines
        col+=texture2D(tB,uv).rgb*bloom*.13; if(sunK>0.) col+=texture2D(tR,vUv).rgb*vec3(1.,.45,.2)*rays*sunK*.017; col*=exposure;
        // Figure and ground: push an enemy and the patch of world behind it apart in value.
        float mob=texture2D(tM,uv).a; mob=mob>=0.?clamp((1.-mob)*1.25,0.,1.):0.;
        { vec4 S=texture2D(tS,vUv); float far=smoothstep(3.,14.,G.b), near=1.-exp(-S.a*mix(4.,9.,far)); if(separation>0.&&near>.02&&G.a<.5){ float bg=S.r/max(S.g,.02), en=S.b/max(S.a,.004); float s=clamp((en-bg)*5.+mix(.75,-.75,smoothstep(.3,.55,bg)),-1.,1.); col*=exp2(separation*s*mix(-.7*near*mix(.3,1.,far), .3+.55*far+.3*warmth, mob)); } }
        // Play space (both ends of warmth; the moods between have enough light of their own): open up the darks from a few metres out (never the arms, crevices or creatures), so enemies read as shapes in front of it.
        float hot=smoothstep(.2,1.,warmth), room=smoothstep(2.,8.,G.b)*(1.-.8*smoothstep(38.,75.,G.b))*(1.-G.a)*(1.-.85*mob)*(1.-.75*smoothstep(.3,.6,warmth)*(1.-smoothstep(.86,1.,warmth))); { float d0=dot(col,LUM); col*=1.+mix(.9,1.5,hot)*room/(1.+d0*d0*700.); }
        col=tone(col); float l=dot(col,LUM);
        // Contrast: ink blacks with a soft toe, so shapes in the dark stay readable.
        col=mix(col,col*col*(3.-2.*col),mix(.5,.62,hot)+.3*mob); col*=.55+.45*smoothstep(0.,.045,l);
        col+=mix(vec3(.005,.009,.006),vec3(.036,.0026,.0022),hot)*room*G.r*G.r*(.45+.55*smoothstep(6.,30.,G.b))*(.5+.5*smoothstep(0.,.02,l))*(1.-smoothstep(.03,.2,l)); l=dot(col,LUM);
        // Grade. cold = living court: deep green shadows, pale gold light. hell = black and blood; orange survives only where something really burns. Cyan (parry) is left alone.
        float cy=smoothstep(.02,.22,min(col.g,col.b)-col.r), mx=max(col.r,max(col.g,col.b)); float red=clamp((col.r-max(col.g,col.b))/max(mx,.01),0.,1.), lit=smoothstep(.55,.98,mx);
        vec3 cold=mix(vec3(l),col,1.05); cold*=mix(vec3(.78,1.03,.86),vec3(1.10,1.03,.84),smoothstep(.03,.5,l)); 
        vec3 hell=mix(vec3(l),col,1.12); float bl=smoothstep(.22,.6,red)*(1.-lit)*(1.-.85*mob); hell=mix(hell,max(l,dot(hell,LUM))*vec3(1.38,1.,.74),mob*.62*smoothstep(.02,.16,l)*(1.-lit)*smoothstep(.1,.4,red)); // enemies keep their bone and flesh while the world drowns in red
         hell.g*=1.-.86*bl; hell.b=mix(hell.b,hell.r*.035,bl*.8); hell*=1.-.34*bl; hell*=mix(vec3(1.03,.95,.97),vec3(1.04,1.,.95),smoothstep(.1,.7,l));
        vec3 gr=max(mix(cold,hell,hot),0.); col=mix(gr,col*1.12,cy);
        float mid=smoothstep(.015,.2,l)*(1.-.6*l); float cs=n2(vUv*res/3.2)*.5+n2(vUv*res/vec2(1.6,5.))*.5; col*=1.+(cs-.5)*.07*mid; col*=1.+(h(gl_FragCoord.xy+fract(time)*91.)-.5)*.045*mid;
        col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.1,.95,.9),desat);
        float vg=smoothstep(.98,.2,length(c*vec2(1.,.85))*1.25); col*=mix(.42,1.,vg);
        float edge=smoothstep(.22,.72,length(c)+ (n2(vUv*vec2(9.,6.)+time*.4)-.5)*.16); float beat=.65+.35*sin(time*5.5);
        col=mix(col,vec3(.5,.0,.0)*(.4+l),edge*clamp(damage+lowHealth*.7*beat,0.,1.)); col=mix(col,col*vec3(1.35,.8,.55)+vec3(.12,.03,0.)*edge,rage);
        col=mix(col,flashColor,flash); col*=1.-fade;
        col=mix(12.92*col,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col)); gl_FragColor=vec4(col+(h(gl_FragCoord.xy+7.)-.5)/255.,1.); }`);
  }
  /** 0 (weak laptop) .. 3 (full). Takes effect on the next frame; only a change of MSAA rebuilds the targets. Fields of post.q can also be set one by one. */
  setQuality(n) { this.level = Math.max(0, Math.min(3, n | 0)); const m = this.q.msaa; Object.assign(this.q, QUALITY[this.level]); G.uFine.value = this.level > 1 ? 1 : 0; if (this.rt && m !== this.q.msaa) this.setSize(this.w, this.h); return this.level; }
  setSize(w, h) {
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }), hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
    this.dispose(); this.w = w; this.h = h; const depthTexture = new THREE.DepthTexture(Math.max(2, w | 0), Math.max(2, h | 0), THREE.UnsignedIntType); this.rt = mk(w, h, { depthBuffer: true, samples: this.q.msaa, depthTexture });
    this.a = mk(w, h); this.b = mk(w, h); this.o0 = mk(hw, hh, near); this.o1 = mk(hw, hh, near); this.f0 = mk(hw, hh); this.f1 = mk(w >> 2, h >> 2); this.g = mk(w >> 2, h >> 2); this.g0 = mk(w >> 2, h >> 2); this.s0 = mk(w >> 3, h >> 3); this.s1 = mk(w >> 3, h >> 3);
    this.mips = []; for (let i = 1; i <= 6; i++) this.mips.push(mk(w >> i, h >> i)); this.all = [this.rt, this.a, this.b, this.o0, this.o1, this.f0, this.f1, this.g, this.g0, this.s0, this.s1, ...this.mips]; this.fresh = true;
  }
  dispose() { if (!this.rt) return; this.rt.depthTexture.dispose(); for (const t of this.all) t.dispose(); this.rt = null; }
  blit(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }
  /** World-space direction toward the shadow-casting key light of a scene (the eclipse if there is none). */
  _light(scene, out) { let k = this.keys.get(scene); if (!k || !k.parent) { k = null; for (const c of scene.children) if (c.isDirectionalLight && c.castShadow) { k = c; break; } if (k) this.keys.set(scene, k); } return k ? out.subVectors(k.position, k.target.position).normalize() : out.copy(SUN_DIR); }
  render(scene, camera, vm, time) {
    const r = this.r, p = this.p, q = this.q, w = this.w, h = this.h, gl = r.getContext(), T = this.rt.texture; r.setRenderTarget(this.rt); r.autoClear = true; r.render(scene, camera);
    if (vm) { r.autoClear = false; gl.depthRange(0, ARMS); try { r.render(vm.scene, vm.camera); } finally { gl.depthRange(0, 1); r.autoClear = true; } }
    const C = this.camU, cam = (u, c) => u.value.set(1 / c.projectionMatrix.elements[0], 1 / c.projectionMatrix.elements[5], c.near, c.far); C.tD.value = this.rt.depthTexture; cam(C.uS, camera); cam(C.uV, vm ? vm.camera : camera);
    let u = this.ao.uniforms; this._light(scene, u.uL.value).transformDirection(camera.matrixWorldInverse); u.uPx.value.set(1 / w, 1 / h); u.uN.value = p.ao > 0.01 ? q.ao : 0; u.uC.value = q.contact; this.blit(this.ao, this.o0); let A = this.o0;
    if (u.uN.value) { this.aoBlur.uniforms.t.value = A.texture; this.aoBlur.uniforms.px.value.set(1 / A.width, 1 / A.height); this.blit(this.aoBlur, this.o1); A = this.o1; }
    u = this.compose.uniforms; u.t.value = T; u.tA.value = A.texture; u.hp.value.set(1 / A.width, 1 / A.height); u.uAo.value = Math.min(1, p.ao); this.blit(this.compose, this.a); let src = this.a.texture;
    if (p.paint > 0.01 && q.paint > 0) {
      u = this.flow.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); this.blit(this.flow, this.f0); u = this.flowBlur.uniforms; u.t.value = this.f0.texture; u.px.value.set(1 / this.f0.width, 1 / this.f0.height); this.blit(this.flowBlur, this.f1);
      u = this.kuw.uniforms; u.t.value = src; u.tF.value = this.f1.texture; u.px.value.set(1 / w, 1 / h).multiplyScalar(Math.max(0.75, h / 1000)); u.amt.value = Math.min(1, p.paint * 1.5); u.uN.value = q.paint; this.blit(this.kuw, this.b); src = this.b.texture;
    }
    const n = Math.min(q.bloom, this.mips.length); let s = src, sw = w, sh = h; u = this.down.uniforms;
    for (let i = 0; i < n; i++) { const m = this.mips[i]; u.t.value = s; u.px.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; this.blit(this.down, m); s = m.texture; sw = m.width; sh = m.height; }
    u = this.up.uniforms; for (let i = n - 1; i > 0; i--) { const m = this.mips[i]; u.t.value = m.texture; u.px.value.set(1 / m.width, 1 / m.height); u.w.value = 0.95; this.blit(this.up, this.mips[i - 1], false); }
    const v = this.v.copy(SUN_DIR).multiplyScalar(1000).add(camera.position).project(camera), f = this.final.uniforms, front = SUN_DIR.dot(camera.getWorldDirection(this.d)), off = Math.max(Math.abs(v.x), Math.abs(v.y)); const sunK = front > 0 && q.rays > 0 && p.rays > 0.01 ? Math.max(0, 1 - Math.max(0, off - 0.8) / 0.9) : 0;
    if (sunK > 0) { u = this.sky.uniforms; u.t.value = src; u.px.value.set(1 / w, 1 / h); u.uL.value.copy(SUN_DIR).transformDirection(camera.matrixWorldInverse); this.blit(this.sky, this.g0); u = this.ray.uniforms; u.t.value = this.g0.texture; u.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, 1); u.uN.value = q.rays; this.blit(this.ray, this.g); u = this.box.uniforms; u.t.value = this.g.texture; u.px.value.set(1 / this.g.width, 1 / this.g.height); this.blit(this.box, this.g0); }
    if (p.separation > 0) { u = this.sepA.uniforms; u.t.value = src; u.tM.value = T; u.px.value.set(1 / w, 1 / h); this.blit(this.sepA, this.s0); u = this.sepB.uniforms; u.t.value = this.s0.texture; u.px.value.set(1 / this.s0.width, 0); this.blit(this.sepB, this.s1); u.t.value = this.s1.texture; u.px.value.set(0, 1 / this.s0.height); this.blit(this.sepB, this.s0); }
    f.t.value = src; f.tB.value = this.mips[0].texture; f.tR.value = this.g0.texture; f.tA.value = A.texture; f.tM.value = T; f.tS.value = this.s0.texture; f.tH.value = this.mips[3].texture; f.sunK.value = sunK; f.res.value.set(w, h); f.time.value = time;
    for (const k of ['bloom', 'rays', 'clarity', 'exposure', 'damage', 'radial', 'aberration', 'desat', 'flash', 'lowHealth', 'fade', 'rage', 'warmth', 'separation']) f[k].value = p[k];
    f.shimmer.value = q.shimmer * p.shimmer; this.blit(this.final, null);
  }
}
