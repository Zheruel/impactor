// Shader helpers shared by the opening: hash-free-of-sin noise, plus a tiny GPU baker for the planet maps.
import * as THREE from 'three';
export const NOISE = /* glsl */`
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x),mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x),mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y),f.z); }
float vn2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
const mat3 ROT=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn(p); n+=a; p=ROT*p*2.03+7.1; a*=.5; } return s/n; }
float fbm2(vec2 p,int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn2(p); n+=a; p=mat2(.8,.6,-.6,.8)*p*2.04+3.7; a*=.5; } return s/n; }
float rdg(vec3 p,int o){ float a=.5,s=0.,n=0.,w=1.; for(int i=0;i<o;i++){ float r=1.-abs(vn(p)*2.-1.); r*=r; s+=a*r*w; n+=a; w=clamp(r*1.6,0.,1.); p=ROT*p*2.07+3.3; a*=.5; } return s/n; }
vec2 vor(vec3 p){ vec3 i=floor(p),f=fract(p); float a=9.,b=9.; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 r=g+h33(i+g)-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return sqrt(vec2(a,b)); }
`;
/** Black disc with a torn corona. ci: unit direction round the disc, rr: distance outside its edge in radii. */
export const ECLIPSE = /* glsl */`vec3 eclipse(vec3 col,vec2 ci,float rr,float time,float corona){ if(rr<9.){ float t=time*.03; float f0=fbm(vec3(ci*1.5,t*.6),4), f1=fbm(vec3(ci*(4.2+rr*.5),rr*1.1-t*2.4),5), f2=vn(vec3(ci*17.,rr*3.-t*5.)); float reach=.12+3.1*pow(clamp(f0*1.65-.45,0.,1.),2.); float ton=1.-smoothstep(0.,1.,rr/reach); ton*=smoothstep(.32,.72,f1*.85+f2*.22+(1.-smoothstep(0.,.35,rr/reach))*.5-.12); float ring=exp(-abs(rr)*(46.+26.*f2)); float o=smoothstep(-.012,.006,rr+(f2-.5)*.016);
        float ray=pow(vn(vec3(ci*7.,2.)),3.)*exp(-max(rr,0.)*1.1); vec3 cor=mix(vec3(1.05,.1,.014),vec3(3.6,1.35,.32),smoothstep(.2,1.,ton))*ton*.75+vec3(7.,3.8,1.6)*ring*(.35+1.1*f0)+vec3(1.1,.19,.03)*exp(-max(rr,0.)*3.4)*.13+vec3(.9,.25,.05)*ray*.1; col+=cor*o*corona; float disc=1.-smoothstep(-.02,0.,rr); col=mix(col,vec3(.002,.001,.0015),disc); }
 return col; }`;
export const VS_UV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Render fs into a new square texture. Drawn in tiles so one heavy pass never stalls the GPU. */
export function bake(renderer, size, fs, uniforms = {}, { type = THREE.UnsignedByteType, mips = true } = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type, depthBuffer: false, generateMipmaps: mips, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: mips ? THREE.LinearFilter : THREE.NearestFilter, anisotropy: mips ? 8 : 1 });
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VS_UV, fragmentShader: `varying vec2 vUv;\n${NOISE}\n${fs}`, depthTest: false, depthWrite: false });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); q.frustumCulled = false; const sc = new THREE.Scene(); sc.add(q);
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(prev); mat.dispose(); q.geometry.dispose(); return rt;
}
