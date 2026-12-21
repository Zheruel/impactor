// World-only materials: noise and relief textures, extended painted() stone, lava, flames, silhouettes.
import * as THREE from 'three';
import { painted, G, SUN_DIR } from '../render/materials.js';
import { reliefCanvas, leafCanvas } from './drawings.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
function bake(renderer, size, fragmentShader, uniforms = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  const m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); q.frustumCulled = false; s.add(q);
  const prev = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(prev); m.dispose(); q.geometry.dispose(); return rt.texture;
}
/** Tileable noise. R fbm, G ridged, B fine fbm, A distance to the nearest cell border (8 cells per tile). */
const noiseFS = /* glsl */`precision highp float; varying vec2 vUv;
  float h1(vec2 p,float per){ p=mod(p,per); return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); } vec2 h2(vec2 p,float per){ p=mod(p,per); return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
  float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i,per),h1(i+vec2(1,0),per),f.x),mix(h1(i+vec2(0,1),per),h1(i+vec2(1,1),per),f.x),f.y); }
  float fbm(vec2 p,float per){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p,per); p=p*2.+per*.13; per*=2.; a*=.5; } return s; }
  float rid(vec2 p,float per){ float a=.5,s=0.; for(int i=0;i<6;i++){ float v=1.-abs(vn(p,per)*2.-1.); s+=a*v*v; p*=2.; per*=2.; a*=.5; } return s; }
  float cell(vec2 p,float per){ vec2 n=floor(p),f=fract(p),mg,mr; float md=8.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j),r=g+h2(n+g,per)-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
    md=8.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j),r=g+h2(n+g,per)-f; if(dot(mr-r,mr-r)>.00001) md=min(md,dot(.5*(mr+r),normalize(r-mr))); } return md; }
  void main(){ vec2 w=vec2(fbm(vUv*8.,8.),fbm(vUv*8.+4.,8.))-.5; gl_FragColor=vec4(fbm(vUv*4.,4.), rid(vUv*4.,4.), fbm(vUv*16.,16.), clamp(cell(vUv*8.+w*.9,8.)*2.,0.,1.)); }`;
/** Height map -> RG normal, B height, A cavity (0.5 flat, lower = carved in). */
const reliefFS = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; const float e=1./2048.;
  float s(vec2 u){ return texture2D(t,u).r; }
  float b(vec2 u,float r){ float a=s(u)*2.; for(int i=0;i<8;i++){ float k=float(i)*.7854; vec2 d=vec2(cos(k),sin(k))*r*e; a+=s(u+d)+s(u+d*.5); } return a/18.; }
  void main(){ float h=b(vUv,5.); vec2 g=vec2(b(vUv+vec2(e*2.,0.),4.)-b(vUv-vec2(e*2.,0.),4.), b(vUv+vec2(0.,e*2.),4.)-b(vUv-vec2(0.,e*2.),4.)); float wide=b(vUv,18.);
    vec3 n=normalize(vec3(-g*4.5,1.)); gl_FragColor=vec4(n.xy*.5+.5,h,clamp(.5+(h-wide)*1.3,0.,1.)); }`;

export const W = { tNoise: { value: null }, tRelief: { value: null }, tFloor: { value: null }, tValley: { value: null }, uWind: { value: 1 }, uShaft: { value: 1 }, uDay: { value: 1 }, uPx: { value: 720 } };
const col = (h) => ({ value: new THREE.Color(h) });
/** Haze shared by everything in the world: A = colour ahead / toward Hell, B = colour toward the living side, S = glow around the eclipse, P = (density, shift). */
export const HZ = { uHzA: col(0x3c0f08), uHzB: col(0x6a8a90), uHzS: col(0xff5a14), uHzP: { value: new THREE.Vector4(0.0056, 0, 0, 0) } };
export const HAZE = `uniform vec3 uHzA, uHzB, uHzS; uniform vec4 uHzP; const vec3 LIFE = vec3(.72,0.,.69);
  vec3 hazeCol(vec3 v, float h){ float low = exp(-max(h,0.)*.09); float s = max(dot(v, vec3(${SUN_DIR.x.toFixed(5)},${SUN_DIR.y.toFixed(5)},${SUN_DIR.z.toFixed(5)})),0.); float k = smoothstep(-.3,.55, dot(v,LIFE) + uHzP.y); return mix(uHzA,uHzB,k)*(.62+.42*low) + uHzS*(pow(s,5.)*.34 + pow(s,30.)*.5); }
  vec4 haze(vec3 rel){ float d = length(rel); vec3 v = rel/max(d,.001); float h = cameraPosition.y + rel.y; float low = exp(-max(h,0.)*.11); return vec4(hazeCol(v,h), 1. - exp(-pow(d*uHzP.x*(.62+.75*low),1.35))); }`;
const FOG_END = '{ vec4 hz = haze(vFogRel); gl_FragColor.rgb = mix(gl_FragColor.rgb, hz.rgb, hz.a); }';
/** Corruption: ragged front, veins that climb with it, black sap. Mirrors corrupt() in layout.js. */
const ROT = `float rotAt(vec3 p){ float n = (texture2D(tNoise, p.xz*.011 + p.y*.006).r-.5); float x = p.x+n*26., z = p.z+n*30.; float side = smoothstep(16.,-22.,x)*(1.-smoothstep(-90.,-98.,z)); return clamp((smoothstep(-24.,-62.,z)*side*.95 + smoothstep(-122.,-156.,z))*(1.-smoothstep(30.,44.,x)),0.,1.); }`;
const load = (name, opts = {}) => new Promise((res) => new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL ?? './'}tex/world/${name}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; Object.assign(t, opts); res(t); }, undefined, () => res(null)));
/** Painted textures: leaves (2x2 atlas), dead branch, mesa with falls, valley panorama, jungle floor. */
export const PIC = {};
export async function buildWorldTextures(renderer) {
  if (W.tNoise.value) return;
  W.tNoise.value = bake(renderer, 512, noiseFS);
  const src = new THREE.CanvasTexture(reliefCanvas()); src.generateMipmaps = false; src.minFilter = THREE.LinearFilter; W.tRelief.value = bake(renderer, 2048, reliefFS, { t: { value: src } }); src.dispose();
  [PIC.leaves, PIC.dead, PIC.falls, PIC.valley, PIC.floor] = await Promise.all([load('leaves.webp'), load('dead.webp'), load('falls.webp'), load('valley.webp', { wrapS: THREE.MirroredRepeatWrapping }), load('floor.webp', { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })]);
  if (!PIC.leaves) { PIC.leaves = new THREE.CanvasTexture(leafCanvas()); PIC.leaves.anisotropy = 8; }
  const px = (r, g, b, a) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }; PIC.dead ||= px(20, 14, 14, 255); PIC.falls ||= px(60, 80, 40, 0); PIC.valley ||= px(60, 90, 60, 0); PIC.floor ||= px(70, 90, 40, 255);
  W.tFloor.value = PIC.floor; W.tValley.value = PIC.valley;
}
/** UV rect [u0,v0,u1,v1] of a relief cell. col,row counted from the top left of a 4 x 4 atlas; span in cells. */
export const cell = (c, r, w = 1, h = 1, pad = 0.004) => [c / 4 + pad, 1 - (r + h) / 4 + pad, (c + w) / 4 - pad, 1 - r / 4 - pad];

/**
 * Extends a painted() material with baked light. Geometry attribute `bake` = (warm bounce light, magma crack strength).
 * relief: 0..n strength of the carved atlas on `uv`; grooveGlow lights the grooves. sway: leaf wind. through: backlit leaf translucency.
 */
export function worldMat(params, { relief = 0, grooveGlow = 0, sway = 0, through = 0, magma = false, rot = false } = {}) {
  const mat = painted(params), obc = mat.onBeforeCompile, key = mat.customProgramCacheKey(), flags = `${relief > 0}|${sway > 0}|${through > 0}|${magma}|${rot}`, w = { uRelief: { value: relief }, uGroove: { value: grooveGlow }, uSway: { value: sway }, uThrough: { value: through } };
  mat.userData.w = w; mat.customProgramCacheKey = () => `${key}|world|${flags}`;
  mat.onBeforeCompile = (s, r) => {
    obc(s, r); Object.assign(s.uniforms, w, HZ, { tFloor: W.tFloor, tNoise: W.tNoise, tRelief: W.tRelief, uWind: W.uWind });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec2 bake; varying vec2 vBk; ${relief ? 'varying vec2 vRUv;' : ''} ${sway ? 'uniform float uTime, uSway, uWind;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vBk = bake; ${relief ? 'vRUv = uv;' : ''}
      ${sway ? `{ vec3 wp = (modelMatrix * ${'\n#ifdef USE_INSTANCING\n instanceMatrix *\n#endif\n'} vec4(position,1.)).xyz; float a = uSway * bake.y; float g = sin(uTime*.7 + wp.x*.09 + wp.z*.07)*.6 + sin(uTime*1.9 + wp.x*.31 - wp.z*.23)*.3 + sin(uTime*4.3+wp.x*1.7+wp.y)*.1; transformed.x += g*a*uWind; transformed.z += g*a*.6*uWind; transformed.y -= abs(g)*a*.25*uWind; }` : ''}`);
    if (sway) s.vertexShader = s.vertexShader.replace('vBk = bake;', 'vBk = vec2(bake.x, 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vBk; uniform sampler2D tNoise, tRelief, tFloor; uniform float uRelief, uGroove, uThrough; ${relief ? 'varying vec2 vRUv;' : ''} ${HAZE} ${rot ? ROT : ''}`)
      .replace('#include <fog_fragment>', FOG_END)
      .replace('#include <lights_physical_fragment>', `
        ${rot && !through ? `{ float cr = rotAt(vPP); if (cr > .015) { vec3 an = abs(normalize(vPN)); vec2 vu = an.y > .72 ? vPP.xz : an.x > an.z ? vPP.zy : vPP.xy; vec4 wn = texture2D(tNoise, vu*.045+.17); float e1 = texture2D(tNoise, vu*vec2(.052,.036) + (wn.rg-.5)*.14).a, e2 = texture2D(tNoise, vu*vec2(.15,.1) + (wn.gb-.5)*.16).a;
          float climb = smoothstep(cr*40.+3., cr*40.-7., vPP.y); float k = smoothstep(.03,.3,cr)*(1.-.8*smoothstep(.8,1.,cr))*climb; float v1 = smoothstep(.075*k,.0,e1)*k, v2 = smoothstep(.06*k,.0,e2)*k*.55; float sap = smoothstep(.34*k,.03,e1)*k; float l = dot(diffuseColor.rgb, vec3(.35,.5,.15)); float dead = smoothstep(.12,.8,cr + (wn.b-.5)*.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60,.53,.52)*l*.85, dead*.92); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.004,.006), sap*.88); roughnessFactor = mix(roughnessFactor, .16, sap*.8); totalEmissiveRadiance += vec3(1.25,.045,.012)*(v1 + v2*.6)*(.7+.3*sin(uTime*1.6 - vPP.y*.9 + wn.r*8.)); } }` : ''}
        ${relief ? `{ vec4 rl = texture2D(tRelief, vRUv); vec3 q0 = dFdx(vPP), q1 = dFdy(vPP); vec2 s0 = dFdx(vRUv), s1 = dFdy(vRUv); vec3 rN = normalize(vPN); vec3 a = cross(q1, rN), b = cross(rN, q0); vec3 rT = a*s0.x + b*s1.x, rB = a*s0.y + b*s1.y;
          float inv = inversesqrt(max(max(dot(rT,rT), dot(rB,rB)), 1e-12)); vec2 rn = (rl.xy*2.-1.) * uRelief; vec3 rd = (rT*rn.x + rB*rn.y)*inv; normal = normalize(normal + mat3(viewMatrix)*rd);
          float cv = rl.a - .5; diffuseColor.rgb *= clamp(1. + cv*2.6, .16, 1.75); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.5,1.18,.8), smoothstep(.08,.3,cv)); roughnessFactor = clamp(roughnessFactor - cv*.5, .1, 1.);
          totalEmissiveRadiance += vec3(1.,.2,.02) * uGroove * smoothstep(-.06,-.3,cv) * (1.6 + .5*sin(uTime*1.7+vPP.x*.6+vPP.y*.5)); }` : ''}
        ${magma ? `if (vBk.y < -.01) { float lv = -vBk.y; vec3 fl = texture2D(tFloor, vPP.xz*.17).rgb; vec3 f2 = texture2D(tFloor, vPP.xz*.047+.3).rgb; float hgt = dot(fl, vec3(.4)); diffuseColor.rgb = mix(diffuseColor.rgb, fl*(.7+2.2*f2)*vec3(1.75,2.5,1.25), smoothstep(-.05,.3, lv - .3 + hgt)); }
        if (vBk.y > .004) { vec2 q = vPP.xz*.062; vec4 nz = texture2D(tNoise, q*1.7+.3); float e1 = texture2D(tNoise, q + (nz.rg-.5)*.11).a, e2 = texture2D(tNoise, q*2.63 + (nz.gr-.5)*.1).a; float k = clamp(vBk.y,0.,1.2);
          float m = smoothstep(.17*k, .02*k, e1)*1. + smoothstep(.13*k, .0, e2)*.55*smoothstep(.25,.8,k); m *= smoothstep(.18,.5, nz.b + k*.35); float halo = smoothstep(.62*k, 0., e1)*k; float pl = .75 + .25*sin(uTime*1.3 + vPP.x*.5 + vPP.z*.37 + nz.r*9.);
          diffuseColor.rgb *= 1. - .72*halo; totalEmissiveRadiance += (vec3(.9,.1,.01)*halo*.22 + mix(vec3(1.3,.16,.01), vec3(3.2,1.25,.28), m*m)*m*1.5)*pl; }` : ''}
        { float bk = vBk.x; totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.,.16,.03), vec3(1.,.42,.13), clamp(bk*.55,0.,1.)) * bk * (2.3 + .25*sin(uTime*2.3+vPP.x*.4+vPP.z*.6)); }
        ${through ? `{ ${rot ? 'float cr = smoothstep(.2,.75,rotAt(vPP)); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb,vec3(.33))*vec3(.62,.20,.16), cr);' : ''} vec3 vd = normalize(vPP - cameraPosition); if (abs(dot(normalize(cross(dFdx(vPP), dFdy(vPP))), vd)) < .3) discard; float s = pow(max(dot(vd, uSunDir),0.), 4.); totalEmissiveRadiance += diffuseColor.rgb*(vec3(1.25,1.05,.35)*s*.8 + .17)*uThrough; }` : ''}
        #include <lights_physical_fragment>`);
  };
  return mat;
}

/** Animated lava. flow = [x,z] metres per second. crust 0..1 = how much of the surface has skinned over. uv.x = metres to the shore. */
export function lavaMat({ flow = [0, 0.25], crust = 0.5, scale = 1, gain = 1 } = {}) {
  return new THREE.ShaderMaterial({ fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: G.uTime, tNoise: W.tNoise, ...HZ, uFlow: { value: new THREE.Vector2(...flow) }, uCrust: { value: crust }, uScale: { value: scale }, uGain: { value: gain } },
    vertexShader: `#include <fog_pars_vertex>\n varying vec3 vW; varying vec2 vS; uniform float uTime; void main(){ vec4 wp = modelMatrix*vec4(position,1.); wp.y += (sin(wp.x*.7+uTime*.8)+sin(wp.z*.55-uTime*.6))*.045; vW = wp.xyz; vS = uv; vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;\n #include <fog_vertex>\n }`,
    fragmentShader: `#include <common>\n varying vec3 vFogRel; ${HAZE}\n varying vec3 vW; varying vec2 vS; uniform sampler2D tNoise; uniform float uTime, uCrust, uScale, uGain; uniform vec2 uFlow;
      vec3 hot(float h){ return h<.45 ? mix(vec3(.16,.008,.002), vec3(1.25,.13,.008), h/.45) : h<.8 ? mix(vec3(1.25,.13,.008), vec3(2.9,.78,.07), (h-.45)/.35) : mix(vec3(2.9,.78,.07), vec3(3.6,1.25,.2), (h-.8)/.2); }
      void main(){ vec2 p = vW.xz*uScale, f = uFlow*uTime*uScale; vec4 n0 = texture2D(tNoise, p*.021 - f*.021 + uTime*.0016); vec2 wv = (n0.rg-.5);
        float e1 = texture2D(tNoise, (p-f)*.028 + wv*.16).a, e2 = texture2D(tNoise, (p-f*1.25)*.083 + wv*.22 + .37).a; vec4 n1 = texture2D(tNoise, (p-f*1.1)*.12 + wv*.3);
        float shore = 1.-smoothstep(0.,1.5,vS.x + (n1.r-.5)*1.2); float open = n0.r*1.5 - uCrust*1.05 + shore*.55;
        float w1 = .1+.3*max(open,0.), c1 = smoothstep(w1, .0, e1), c2 = smoothstep(.26,.0,e2)*(.32+.5*max(open,0.)); float h = max(c1, c2) + max(open,0.)*.55 + shore*.12;
        float pulse = .9 + .1*sin(uTime*1.1 + vW.x*.3 + vW.z*.21); h = clamp(h*(.72+.55*n1.r)*pulse, 0., 1.);
        vec3 crustC = vec3(.045,.016,.012)*(.4+1.5*n1.b)*(.6+.8*n1.g); float solid = 1.-smoothstep(.06,.34,h); vec3 col = mix(hot(h), crustC + vec3(.5,.035,.003)*pow(1.-e1,5.)*.5, solid)*mix(uGain,1.,solid);
        gl_FragColor = vec4(col,1.); ${FOG_END} }` });
}

/** Brazier flames: one instanced quad each, turned toward the camera around Y. instance attribute iF = (x, y, z, size). */
export function flameMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, tNoise: W.tNoise },
    vertexShader: `attribute vec4 iF; varying vec2 vUv; varying float vSd, vFd; void main(){ vUv = uv; vSd = fract(sin(dot(iF.xz,vec2(12.98,78.2)))*437.5); vec3 c = iF.xyz; vec3 to = cameraPosition - c; to.y = 0.; float d = length(to); to /= max(d,.01); vec3 rt = vec3(to.z,0.,-to.x); vFd = exp(-d*.006); vec3 p = c + (rt*position.x*1.15 + vec3(0.,1.,0.)*(position.y+.42)*1.7)*iF.w; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uTime; uniform sampler2D tNoise; varying vec2 vUv; varying float vSd, vFd; void main(){ vec2 u = vUv; float y = clamp(u.y,.001,1.); float t = uTime*(.55+.2*vSd) + vSd*7.; float n = texture2D(tNoise, vec2(u.x*.35+vSd, y*.3 - t*.55)).r, m = texture2D(tNoise, vec2(u.x*.8-vSd, y*.55 - t*.95)).b; float x = (u.x-.5)*2. + (n-.5)*1.5*y + (m-.5)*.6*y;
      float w = mix(.62,.05,pow(y,.75))*smoothstep(0.,.14,y); float body = smoothstep(w,w*.15,abs(x)); body *= smoothstep(1.,.45,y + (m-.5)*.9 + (n-.5)*.5); float core = body*smoothstep(.75,.0,y)*smoothstep(w,0.,abs(x)); vec3 c = mix(vec3(1.5,.18,.015), vec3(3.6,1.35,.22), core)*body*1.35; gl_FragColor = vec4(c*vFd,1.); }` });
}

/** Unlit haze-soaked silhouettes for things far away. uDark = how black the shape reads through the haze. */
export function silhouetteMat({ dark = 0.7, base = 0, height = 60, skinning = false } = {}) {
  return new THREE.ShaderMaterial({ uniforms: { ...HZ, uDark: { value: dark }, uBase: { value: base }, uH: { value: height } },
    vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n varying vec3 vW, vN; void main(){ vec3 objectNormal = normal; vec3 transformed = position;\n #include <skinbase_vertex>\n #include <skinnormal_vertex>\n #include <skinning_vertex>\n vec4 q = vec4(transformed,1.);\n #ifdef USE_INSTANCING\n q = instanceMatrix*q; objectNormal = mat3(instanceMatrix)*objectNormal;\n #endif\n vec4 wp = modelMatrix*q; vW = wp.xyz; vN = normalize(mat3(modelMatrix)*objectNormal); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `${HAZE}\n uniform float uDark, uBase, uH; varying vec3 vW, vN; void main(){ vec3 v = normalize(vW-cameraPosition); vec3 S = vec3(${SUN_DIR.x.toFixed(5)},${SUN_DIR.y.toFixed(5)},${SUN_DIR.z.toFixed(5)}); float s = max(dot(v,S),0.);
      vec3 hzc = hazeCol(v, vW.y); float h = clamp((vW.y-uBase)/uH,0.,1.); float k = uDark*smoothstep(-.05,.5,h); vec3 c = mix(hzc, mix(vec3(.02,.006,.007), hzc*.16, .4), k);
      float fr = pow(1.-abs(dot(normalize(vN),v)),2.5); c += vec3(1.,.2,.04)*fr*(.06+.75*s*s)*.6*smoothstep(-.4,.6,dot(normalize(vN),S)); gl_FragColor = vec4(c,1.); }` });
}

/** River and pools: deep blue with gold and sky glints. uv.x = metres to the bank, uv.y = metres downstream. */
export function waterMat({ speed = 1 } = {}) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime, tNoise: W.tNoise, uSpeed: { value: speed } }, vertexShader: 'varying vec3 vFogRel; varying vec3 vW; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec3 vW; varying vec2 vU; uniform sampler2D tNoise; uniform float uTime, uSpeed; void main(){ vec3 v = normalize(vFogRel); vec2 q = vec2(vU.x*.05, vU.y*.03 - uTime*.035*uSpeed); vec4 a = texture2D(tNoise, q), b = texture2D(tNoise, q*2.7 + a.rg*.12 + vec2(0.,-uTime*.03)); float fr = pow(1.-abs(v.y),4.); vec3 c = mix(vec3(.012,.05,.11), vec3(.10,.22,.42), fr*.8 + a.r*.25); float gl = smoothstep(.58,.8,b.b*.6+a.g*.5); c += vec3(.55,.72,1.)*gl*(.35+.9*fr); float s = max(dot(reflect(v,normalize(vec3((a.r-.5)*.5,1.,(b.r-.5)*.5))), vec3(${SUN_DIR.x.toFixed(4)},${SUN_DIR.y.toFixed(4)},${SUN_DIR.z.toFixed(4)})),0.); c += vec3(1.5,.95,.5)*pow(s,40.); c = mix(c, vec3(.7,.8,.92), smoothstep(1.6,.1,vU.x + (b.r-.5)*2.)*.5); gl_FragColor = vec4(c,1.); ${FOG_END} }` });
}
/** Falling water: streaked sheet with torn edges. uv 0..1, y up. */
export function fallMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime, tNoise: W.tNoise }, vertexShader: 'varying vec3 vFogRel; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU; uniform sampler2D tNoise; uniform float uTime; void main(){ float n = texture2D(tNoise, vec2(vU.x*1.3, vU.y*.28 + uTime*.11)).g, m = texture2D(tNoise, vec2(vU.x*3.1+.3, vU.y*.5 + uTime*.19)).b; float e = smoothstep(0.,.22,vU.x + (m-.5)*.3)*smoothstep(1.,.78,vU.x - (m-.5)*.3); float st = smoothstep(.25,.75,n*.7+m*.4); vec3 c = mix(vec3(.16,.27,.48), vec3(.86,.93,1.05), st + (1.-vU.y)*.25); gl_FragColor = vec4(c, e*(.62+.38*st)); ${FOG_END} }` });
}
/** Blood banner with a bone sigil taken from the relief atlas. Attributes: aB = (across, down, seed), aN = outward normal, aC = (cell u, cell v, sigil height / banner height). */
export function bannerMat() {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime, tNoise: W.tNoise, tRelief: W.tRelief }, vertexShader: 'attribute vec3 aB, aN; attribute vec4 aC; varying vec2 vS; uniform float uTime; varying vec3 vFogRel; varying vec2 vU; varying vec3 vB; varying float vSh; void main(){ float p = uTime*1.5 + aB.z*9.; float w = aB.y*aB.y; float f = sin(p + aB.y*4.2 + aB.x*1.5)*.34 + sin(p*1.7 + aB.y*7. - aB.x*3.)*.12; vec3 q = position + aN*(f*w*1.1 + sin(aB.x*15.7+aB.z*7.)*.07 + .1); vSh = cos(p + aB.y*4.2 + aB.x*1.5)*w*.55 + cos(aB.x*15.7+aB.z*7.)*.38; vS = vec2(aB.x, (aB.y-.37)/aC.z+.5); vU = aC.xy + vec2(vS.x, 1.-vS.y)*.25; vB = aB; vFogRel = q-cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU, vS; varying vec3 vB; varying float vSh; uniform sampler2D tNoise, tRelief; void main(){ vec4 n = texture2D(tNoise, vec2(vB.x*.5+vB.z, vB.y*.8)); float tail = 1. - .16*abs(sin(vB.x*9.42+vB.z*3.)) - n.r*.16; if (vB.y > tail || (n.a < .035 && vB.y > .45)) discard; vec4 rl = texture2D(tRelief, vU); float sig = smoothstep(.60,.70,rl.b)*step(.1,vS.x)*step(vS.x,.9)*step(.1,vS.y)*step(vS.y,.9); vec3 c = mix(vec3(.30,.012,.014)*(.6+.7*n.g), vec3(.62,.50,.34)*(.7+.5*n.b), sig); float rim = smoothstep(.05,.0,min(vB.x,1.-vB.x)); c = mix(c, vec3(.45,.26,.07), rim*.8); c *= (.52 + .5*vSh) * mix(1.,.55,vB.y) * 1.25; vec3 v = normalize(vFogRel); float s = pow(max(-v.z,0.),4.); c += vec3(.55,.035,.012)*(1.-sig)*s*(.5+.5*vSh)*.5; gl_FragColor = vec4(max(c,0.),1.); ${FOG_END} }` });
}
/** Slanted sun shafts. uv.x across, uv.y along. */
export function shaftMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, tNoise: W.tNoise, uShaft: W.uShaft }, vertexShader: `attribute vec4 iA, iB; varying vec2 vU; varying float vK, vS; void main(){ vec3 dir = normalize(vec3(${(SUN_DIR.x * 1.6).toFixed(3)},.95,-.72)); vec3 c = iA.xyz + dir*position.y*iB.x; vec3 to = normalize(cameraPosition-c); vec3 sd = normalize(cross(dir,to)); vec3 p = c + sd*position.x*iA.w; vU = vec2(position.x+.5, position.y); vS = iB.y; float d = length(cameraPosition-c); vK = iB.z*smoothstep(1.5,9.,d); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'uniform sampler2D tNoise; uniform float uTime, uShaft; varying vec2 vU; varying float vK, vS; void main(){ float n = texture2D(tNoise, vec2(vU.x*.35+vS*3.1+uTime*.004, vU.y*.05+uTime*.006)).r, m = texture2D(tNoise, vec2(vU.x*1.4+vS, vU.y*.22-uTime*.01)).b; float e = sin(3.1416*clamp(vU.x,0.,1.)); float a = e*e*smoothstep(0.,.25,vU.y)*smoothstep(1.,.55,vU.y)*smoothstep(.32,.7,n)*(.65+.6*m); gl_FragColor = vec4(vec3(1.,.82,.45)*a*vK*uShaft, 1.); }' });
}

/** Painted cutout card for far scenery: unlit, hazed. */
export function matteMat(map, gain = 1) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, t: { value: map }, uK: { value: gain }, uDay: W.uDay }, vertexShader: 'varying vec3 vFogRel; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU; uniform sampler2D t; uniform float uK, uDay; void main(){ vec4 c = texture2D(t, vU); if (c.a < .5) discard; vec4 hz = haze(vFogRel*.62); gl_FragColor = vec4(mix(c.rgb*uK*uDay, hz.rgb, min(hz.a,.8)), 1.); }` });
}
