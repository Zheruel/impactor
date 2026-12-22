// GPU-generated tileable detail textures. RG = tangent normal, B = painted tone (0.5 neutral), A = cavity/roughness (1 = open/rough, 0 = crevice/wet).
import * as THREE from 'three';

const COMMON = /* glsl */`
precision highp float; varying vec2 vUv; uniform float uKind;
vec2 h2(vec2 p, float per){ p = mod(p, per); p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float h1(vec2 p, float per){ p = mod(p, per); return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x), mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x), f.y); }
float fbm(vec2 p, float per){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p,per); p*=2.; per*=2.; a*=.5; } return s; }
float ridge(vec2 p, float per){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*(1.-abs(vn(p,per)*2.-1.)); p*=2.; per*=2.; a*=.5; } return s; }
// F1, F2, cell id
vec3 voro(vec2 p, float per, float jit){ vec2 i=floor(p), f=fract(p); float d1=9., d2=9., id=0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h2(i+g,per)*jit+(1.-jit)*.5; float d=length(g+o-f); if(d<d1){ d2=d1; d1=d; id=h1(i+g+3.,per);} else if(d<d2) d2=d; }
  return vec3(d1,d2,id); }
// Broad painterly dabs: overlapping oriented strokes, tileable.
float dabs(vec2 p, float per){ vec2 i=floor(p), f=fract(p); float best=-1., v=.5;
  for(int y=-2;y<=2;y++) for(int x=-2;x<=2;x++){ vec2 g=vec2(x,y); vec2 r=h2(i+g,per); float pr=h1(i+g+7.,per); vec2 d=g+r-f; float a=(h1(i+g+11.,per)-.5)*1.6+.5; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;
    float br=vn(vec2(d.x*2.+pr*9., d.y*22.+pr*40.), 512.); float m=1.-max(abs(d.x)/1.35, abs(d.y)/(.42+.1*br)); if(m>0. && pr>best){ best=pr; v=mix(h1(i+g+23.,per), br, .35);} }
  return v; }
`;
// Each returns vec3(height, tone, cavity)
const KINDS = {
  stone: `vec3 f(vec2 u){ vec3 v=voro(u*5.+fbm(u*6.,6.)*.6,5.,.9); float crack=smoothstep(.0,.09,v.y-v.x); float r=ridge(u*8.,8.); float n=fbm(u*10.,10.); float d=dabs(u*9.,9.);
    float h=.45*n+.3*r+.25*crack; return vec3(h, .28+.32*d+.35*n+.12*crack-.06, crack*(.45+.55*n)); }`,
  scales: `vec3 f(vec2 u){ vec2 p=u*22.; p.y*=1.; vec3 v=voro(p+fbm(u*5.,5.)*.9,22.,.72); float dome=1.-smoothstep(0.,.75,v.x); float gap=smoothstep(.02,.2,v.y-v.x); float n=fbm(u*8.,8.); float d=dabs(u*7.,7.);
    return vec3(dome*.75+gap*.25, .22+.3*v.z+.22*d+.3*n*gap, gap*(.55+.45*n)); }`,
  bone: `vec3 f(vec2 u){ float g=fbm(vec2(u.x*4.,u.y*28.),4.*7.); float g2=ridge(vec2(u.x*3.,u.y*18.),54.); vec3 v=voro(u*24.,24.,1.); float pit=smoothstep(.04,.16,v.x+ .25*fbm(u*9.,9.)-.1); float d=dabs(u*6.,6.);
    vec3 c=voro(u*4.+fbm(u*8.,8.)*.8,4.,1.); float crack=smoothstep(.0,.035,c.y-c.x); return vec3(.35*g+.25*g2+.2*pit+.2*crack, .3+.3*g+.25*d+.12*crack, pit*crack*(.6+.4*g)); }`,
  metal: `vec3 f(vec2 u){ float n=fbm(u*7.,7.); float ham=voro(u*11.,11.,.9).x; vec3 s=voro(vec2(u.x*3.,u.y*40.)+n,120.,1.); float scr=smoothstep(.0,.05,s.y-s.x); float pit=smoothstep(.35,.62,fbm(u*16.,16.)); float d=dabs(u*8.,8.);
    return vec3(.5*ham+.2*scr+.3*pit, .3+.25*n+.2*d+.1*scr+.1*pit, .35+.45*pit+.2*n); }`,
  bark: `vec3 f(vec2 u){ float w=fbm(u*5.,5.); float r=ridge(vec2(u.x*14.+w*2.,u.y*3.),42.); vec3 v=voro(vec2(u.x*12.+w*2.,u.y*3.),12.,.9); float pl=smoothstep(.0,.22,v.y-v.x); float d=dabs(u*8.,8.);
    return vec3(.55*pl+.45*r, .18+.3*r+.2*d+.25*pl, pl*(.4+.6*w)); }`,
  moss: `vec3 f(vec2 u){ float n=fbm(u*14.,14.); float c=1.-voro(u*26.+n,26.,1.).x; float big=fbm(u*4.,4.); float d=dabs(u*12.,12.);
    return vec3(.55*c+.45*n, .15+.35*c+.25*d+.25*big, .3+.7*c*n*1.5); }`,
  flesh: `vec3 f(vec2 u){ float n=fbm(u*6.,6.); float fib=ridge(vec2(u.x*5.+n,u.y*22.),110.); vec3 v=voro(u*9.+n,9.,1.); float d=dabs(u*7.,7.);
    return vec3(.6*fib+.4*v.x, .2+.35*fib+.25*d+.2*n, .15+.5*fib*v.x); }`,
  dirt: `vec3 f(vec2 u){ float n=fbm(u*9.,9.); vec3 v=voro(u*18.,18.,1.); float peb=(1.-smoothstep(.0,.5,v.x))*smoothstep(.55,1.,v.z); float d=dabs(u*8.,8.); vec3 c=voro(u*6.+n*.7,6.,1.); float crack=smoothstep(.0,.06,c.y-c.x);
    return vec3(.6*n+.2*peb+.22*crack, .2+.3*n+.25*d+.15*peb*v.z+.12*crack, crack*(.4+.6*n)); }`,
};
let cache = null; const targets = {};
const VSQ = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const PAINTED = ['stone', 'scales', 'bone', 'metal', 'bark', 'moss', 'flesh', 'dirt'];
/** normal strength, and how much of the old procedural pattern stays on top (scales over wrinkled hide, grain on bone, fibres in flesh). */
const MIX = { stone: [1, 0], scales: [0.9, 0.55], bone: [0.55, 0.6], metal: [1, 0.25], bark: [1, 0], moss: [1, 0.25], flesh: [0.8, 0.45], dirt: [1, 0] };
/** Blends the scanned surfaces in public/tex/mat (CC0, ambientCG) into the SAME textures, so every existing material upgrades in place. */
export async function loadPainted(renderer) {
  const base = `${import.meta.env?.BASE_URL ?? './'}tex/mat/`, L = new THREE.TextureLoader();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.Camera(), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad);
  await Promise.all(PAINTED.map(async (k) => {
    let t; try { t = await L.loadAsync(`${base}${k}.webp`); } catch { console.warn('texture missing', k); return; }
    t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; const [nk, old] = MIX[k]; const keep = targets[k].clone(); renderer.initRenderTarget?.(keep);
    const copy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: targets[k].texture } }, vertexShader: VSQ, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }' });
    const p0 = renderer.getRenderTarget(); quad.material = copy; renderer.setRenderTarget(keep); renderer.render(sc, cam); copy.dispose();
    quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: t }, o: { value: keep.texture }, nk: { value: nk }, old: { value: old } }, vertexShader: VSQ,
      fragmentShader: `uniform sampler2D t, o; uniform float nk, old; varying vec2 vUv; void main(){ vec2 u = vec2(clamp(vUv.x, .0005, .9995)*.5, vUv.y); vec4 a = texture2D(t, u); float c = texture2D(t, u + vec2(.5, 0.)).r; vec4 q = texture2D(o, vUv);
        vec2 n = (a.xy*2.-1.)*nk + (q.xy*2.-1.)*old; n = clamp(n, -1., 1.); float tone = clamp(a.z + (q.z-.5)*old, 0., 1.); gl_FragColor = vec4(n*.5+.5, tone, clamp(c*mix(1., .35+.75*q.a, old), 0., 1.)); }` });
    renderer.setRenderTarget(targets[k]); renderer.render(sc, cam); renderer.setRenderTarget(p0); quad.material.dispose(); t.dispose(); keep.dispose();
  }));
}
/** Returns { stone, scales, bone, metal, bark, moss, flesh, dirt } textures. Call once with the renderer before creating materials. */
export function buildTextures(renderer, size = 1024) {
  if (cache) return cache;
  cache = {};
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const cam = new THREE.Camera(); const sc = new THREE.Scene(); sc.add(quad);
  const prev = renderer.getRenderTarget();
  for (const [k, src] of Object.entries(KINDS)) {
    const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
    quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `${COMMON}\n${src}\nvoid main(){ float e=1./${size.toFixed(1)}; vec3 c=f(vUv); float hx=f(vUv+vec2(e,0.)).x-f(vUv-vec2(e,0.)).x; float hy=f(vUv+vec2(0.,e)).x-f(vUv-vec2(0.,e)).x; vec3 n=normalize(vec3(-hx,-hy,.1)); gl_FragColor=vec4(n.xy*.5+.5, clamp(c.y,0.,1.), clamp(c.z,0.,1.)); }` });
    renderer.setRenderTarget(rt); renderer.render(sc, cam); quad.material.dispose(); cache[k] = rt.texture; targets[k] = rt;
  }
  renderer.setRenderTarget(prev);
  return cache;
}
export const getTextures = () => { if (!cache) throw new Error('buildTextures(renderer) must run first'); return cache; };
