// The two flora shaders (leaf, wood) and their shadow versions. One vertex stage places and sways every plant on the GPU: trees (BatchedMesh), small plants (instanced pool) and static pieces (vines, roots).
import * as THREE from 'three';
import { G } from '../../render/materials.js';
import { surface } from '../../render/surfaces.js';
import { MIP } from './atlas.js';
const url = (f) => `${import.meta.env?.BASE_URL ?? './'}tex/${f}`;
/** uWind = direction x, z, steady strength, gust. */
export const W = { uWind: { value: new THREE.Vector4(0.8, 0.6, 1, 0) }, tLA: { value: null }, tLN: { value: null }, tTA: { value: null }, tTN: { value: null }, uSat: { value: 1.2 }, uTrans: { value: 1 } };
export async function loadTextures(E) {
  const L = new THREE.TextureLoader(), ani = Math.min(8, E.renderer.capabilities.getMaxAnisotropy()), get = async (f, srgb, rep, a = 4) => { const t = await L.loadAsync(url(f)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(ani, a); return t; };
  const [a, n, ta, tn, fall, lava] = await Promise.all([get('flora/leaf_a.webp', true, false), get('flora/leaf_n.webp', false, false), get('pbr/trunk_a.webp', true, true, 8), get('pbr/trunk_n.webp', false, true, 8), get('flora/fall.webp', false, true), get('flora/lava.webp', true, true)]);
  W.tLA.value = a; W.tLN.value = n; W.tTA.value = ta; W.tTN.value = tn; surface('moss'); surface('flesh'); return { fall, lava };
}
const PLACE = /* glsl */`
  attribute vec4 aC; uniform float uTime, uStiff, uDroop, uLoss; uniform vec4 uWind;
  #if defined(POOL) || defined(IMP)
    attribute vec4 iA, iB; attribute vec2 iN;
  #endif
  #ifdef IMP
    uniform float uCells;
  #endif
  #ifdef STATIC
    attribute vec2 aS;
  #endif
  varying vec2 vL; varying vec4 vC, vI; varying vec3 vW, vWN; varying float vHt;
  vec3 fP, fN;
  void place(){ vec4 C = aC*2.; vec3 o; vec4 I; float sw, h; fN = vec3(0.,1.,0.);
    #ifdef USE_BATCHING
      float bi = getIndirectIndex(gl_DrawID); mat4 M = getBatchingMatrix(bi); I = getBatchingColor(bi); o = M[3].xyz; fP = (M*vec4(position,1.)).xyz; fN = mat3(M)*(normal/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]))); h = max(fP.y - o.y, 0.); sw = h*h*uStiff;
    #elif defined(POOL)
      o = iA.xyz; I = vec4(iB.yz, 0., iA.w); float cy = cos(iB.x), sy = sin(iB.x); vec3 U = vec3(iN.x, sqrt(max(0.,1.-dot(iN,iN))), iN.y), X = normalize(cross(U, vec3(-sy,0.,cy)+U.zxy*.001)), Z = cross(X, U); mat3 M = mat3(X,U,Z); h = max(position.y,0.)*iA.w; sw = h*h*uStiff/(1.+h*.35);
      vec3 lp = position; float dc = clamp(iB.y + C.w*.7, 0., 1.); float dr = C.z*C.z*uDroop*dc; lp.y -= dr*lp.y*1.1; lp.xz *= 1. - dr*.38; fP = o + M*lp*iA.w; fN = M*normal;
    #elif defined(IMP)
      o = iA.xyz; I = vec4(iB.y, iB.z, 0., 1.); vec3 e = cameraPosition - o; e = normalize(vec3(e.x,0.,e.z)); fP = o + vec3(e.z,0.,-e.x)*position.x*iN.x + vec3(0.,position.y*iN.y,0.); fN = e; h = position.y*iN.y; sw = h*h*uStiff;
    #else
      o = position*.12; I = vec4(aS.x, fract(dot(floor(position.xz*.1), vec2(.37,.73))), 0., 1.); fP = position; fN = normal; h = 1.; sw = aS.y;
    #endif
    float ph = dot(o.xz, vec2(.11,.17)), w1 = sin(uTime*.7+ph) + .5*sin(uTime*1.63+ph*2.1), g = uWind.z*(.55+.35*w1) + uWind.w*(1.1+.5*sin(uTime*2.9+ph*3.));
    fP.xz += uWind.xy*sw*g; float q = dot(fP, vec3(1.3,1.9,1.1)) + C.y*20.; fP += vec3(sin(uTime*3.1+q), sin(uTime*4.3+q*1.7)*.7, cos(uTime*2.7+q*1.3))*C.z*uFl*(uWind.z*.5+uWind.w*2.);
    #ifdef LEAF
      if (C.y < smoothstep(.34,1.,I.x)*uLoss) fP = o - vec3(0.,60.,0.);
    #endif
    vI = I; vC = C; vW = fP; vHt = h; vWN = fN = normalize(fN); }
`;
const VERT = (src, depth) => { let s = src.replace('#include <common>', `#include <common>\n${depth ? '' : ''}`).replace('void main() {', `uniform float uFl;\n${PLACE}\nvoid main() {\n place(); vL = uv;\n#ifdef IMP\n vL = vec2((iB.x + mix(uv.x, 1.-uv.x, iB.w))/uCells, uv.y);\n#endif`).replace('#include <begin_vertex>', 'vec3 transformed = fP;').replace('#include <batching_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(fP,1.); gl_Position = projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(fP,1.);').replace('#include <color_vertex>', '').replace('#include <beginnormal_vertex>', '').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = mat3(viewMatrix)*fN;'); return s; };
/** Alpha that keeps its coverage in the distance: sharpened per pixel, scaled per mip. Feeds alpha-to-coverage. */
const ALPHA = /* glsl */`
  #ifdef IMP
#define LDIM vec2(uCells*320.,512.)
 uniform float uCells;
#else
#define LDIM vec2(2048.,2560.)
#endif
  #ifdef IMP
#define NK 0.
#else
#define NK .16
#endif
  float lMip;
  float leafA(vec2 uv, float a){ vec2 d = max(abs(dFdx(uv)), abs(dFdy(uv)))*LDIM; float l = clamp(log2(max(max(d.x,d.y),1.)), 0., 8.); lMip = l; a *= 1. + l*.05; return clamp((a-.5)/max(fwidth(a),.001)+.5, 0., 1.); }`;
const FPARS = /* glsl */`varying vec2 vL; varying vec4 vC, vI; varying vec3 vW, vWN; varying float vHt; const vec3 LU = vec3(.3,.55,.15); uniform float uTime, uRain;`;
const TBN = /* glsl */`vec3 bump(vec3 N, vec2 uv, vec2 k){ vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 d1 = dFdx(uv), d2 = dFdy(uv); vec3 a = cross(p2,N), b = cross(N,p1), t = a*d1.x+b*d2.x, bt = a*d1.y+b*d2.y; float im = 1./sqrt(max(max(dot(t,t),dot(bt,bt)),1e-14)); return normalize(N + (t*k.x+bt*k.y)*im); }`;
const setup = (m, u, kind, flags, frag) => { m.userData.u = u; m.defines = { ...(m.defines || {}), ...Object.fromEntries(flags.map((f) => [f, 1])) }; m.customProgramCacheKey = () => `flora-${kind}-${flags.join('')}`; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, W, G, SKYL, u); s.vertexShader = VERT(s.vertexShader, !frag); s.fragmentShader = (frag || ((f) => f))(s.fragmentShader); }; return m; };
/** Light of the sky on leaves, measured once from the environment map: looking up and looking down (irradiance / pi). uEnv follows scene.environmentIntensity. */
export const SKYL = { uUp: { value: new THREE.Vector3(0.3, 0.33, 0.36) }, uDn: { value: new THREE.Vector3(0.05, 0.05, 0.05) }, uEnv: { value: 0.55 } };
export function measureSky(R, env) {
  if (!env) return; const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4), g = new THREE.PlaneGeometry(2, 2), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), t = new THREE.WebGLRenderTarget(2, 2, { type: THREE.FloatType, depthBuffer: false }), px = new Float32Array(16), old = R.getRenderTarget(); s.environment = env; s.environmentIntensity = 1; m.fog = false; const q = new THREE.Mesh(g, m); s.add(q);
  for (const [k, y] of [['uUp', 1], ['uDn', -1]]) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, y, 0.02); n.needsUpdate = true; cam.position.set(0, 0, 2); R.setRenderTarget(t); R.clear(); R.render(s, cam); R.readRenderTargetPixels(t, 0, 0, 1, 1, px); if (px[0] + px[1] + px[2] > 0) SKYL[k].value.set(px[0], px[1], px[2]); }
  R.setRenderTarget(old); t.dispose(); m.dispose(); g.dispose();
}
/** mode: 'BATCH' | 'POOL' | 'STATIC'. stiff: swing per squared metre of height. flut: leaf tremble in metres. loss: part of the leaves gone at full corruption. */
export function leafMaterial(mode, { stiff = 0.012, flut = 0.03, droop = 0.8, loss = 0.25 } = {}) {
  const u = { uStiff: { value: stiff }, uFl: { value: flut }, uDroop: { value: droop }, uLoss: { value: loss } }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
  // the picture's alpha marks creatures for the post stack: add instead of replace, so leaves always read as world
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; m.transparent = false;
  setup(m, u, 'leaf', ['LEAF', mode], (f) => f.replace('#include <common>', `#include <common>\n${FPARS} uniform sampler2D tLA, tLN; uniform float uSat, uTrans, uLoss; vec4 lN; float lT; vec3 lTC; ${ALPHA}`)
    .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${TBN}
      uniform vec3 uUp, uDn; uniform float uEnv; float lR;
      // cheap leaf light: diffuse, light through the blade, one wet highlight
      void RE_Direct_Leaf(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in LambertMaterial M, inout ReflectedLight R){ float nl = dot(N, L.direction), b = max(-nl, 0.)*.75 + pow(max(-dot(V, L.direction), 0.), 4.)*.7; nl = max(nl, 0.); vec3 H = normalize(L.direction + V); float nh = max(dot(N,H),0.), a = lR*lR, a2 = a*a, d = nh*nh*(a2-1.)+1.; R.directDiffuse += L.color*(M.diffuseColor*nl + lTC*b*lT + nl*min(a2/(d*d),12.)*.018)*RECIPROCAL_PI; }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf`)
    .replace('#include <lights_fragment_begin>', mode === 'BATCH' || mode === 'IMP' ? THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 )', '( 0 > 0 )') : '#include <lights_fragment_begin>') // crowns skip the small fires
    .replace('#include <map_fragment>', '').replace('#include <alphatest_fragment>', '')
    .replace('#include <color_fragment>', /* glsl */`vec4 tx = texture2D(tLA, vL);
#ifdef IMP
 tx.rgb *= tx.rgb;
#endif
 
#ifdef BATCH
 { vec2 e = vL*vec2(96.,120.); vec2 i = floor(e + sin(e.yx*1.7)*.6); float h = fract(sin(dot(i, vec2(12.9898,78.233)) + vC.y*17.)*43758.5453); tx.a *= step(.08 + .5*smoothstep(.25,.9,vI.x), h) ; }
#endif
 diffuseColor.a = leafA(vL, tx.a); if (diffuseColor.a < .04) discard; lN = texture2D(tLN, vL);
      { float n = sin(vW.x*1.7+vC.y*9.)*sin(vW.y*2.1)*sin(vW.z*1.9+vC.y*5.), own = vC.w*.5, c = vI.x + own + (n*NK + (vC.y-.5)*.3)*smoothstep(0.,.25,vI.x)*(1.-smoothstep(.8,1.,vI.x)), l = dot(tx.rgb, LU);
        vec3 g = mix(vec3(l), tx.rgb, uSat)*mix(vec3(.50,.78,.62), vec3(.92,.95,.58), fract(vI.y*7.3+vC.y*.45)); c += (1.-smoothstep(.02,.1,tx.a-.45))*0.;
        vec3 wilt = vec3(1.45,.92,.27)*l, burnt = vec3(.95,.22,.13)*l*.8 + vec3(.006,.001,.0), coal = vec3(.26,.2,.18)*l + .003;
        
#ifdef IMP
 g *= .62; if (lN.a < .25) { c = 0.; g = mix(g, vec3(l)*.55, smoothstep(.15,.7,vI.x)); }
#endif
 g = mix(g, wilt, smoothstep(.1,.42,c)); g = mix(g, burnt, smoothstep(.34,.62,c)); g = mix(g, coal, smoothstep(.78,1.,c)*(1.-own*.6));
        float ao = vC.x; diffuseColor.rgb = g*mix(.22,1.,clamp(ao,0.,1.))*max(1.,ao)*mix(1.,.82,uRain); lT = lN.a*(1.-.75*smoothstep(.2,.7,c))*clamp(ao,.15,1.)*uTrans; lTC = pow(max(g,0.),vec3(.8))*vec3(1.25,1.5,.45); }`)
    .replace('#include <specularmap_fragment>', 'float specularStrength = 1.; lR = clamp(lN.b*mix(1.,.68,uRain*smoothstep(-.3,.6,vWN.y)) + smoothstep(.3,.8,vI.x)*.12 + lMip*.07, .16, 1.);')
    .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); { vec3 e = normalize(vViewPosition); if (dot(normal, e) < 0.) normal = -normal; } vec3 nonPerturbedNormal = normal;')
    .replace('#include <normal_fragment_maps>', 'normal = bump(normal, vL, (lN.xy*2.-1.)*vec2(1.,1.)*.9);')
    .replace('#include <aomap_fragment>', `{ float a = clamp(vC.x,0.,1.); vec3 e = normalize(vViewPosition), wn = transpose(mat3(viewMatrix))*normal; reflectedLight.indirectDiffuse += diffuseColor.rgb*mix(uDn, uUp, smoothstep(-.6,1.,wn.y))*uEnv*.8; reflectedLight.indirectDiffuse *= mix(.35,1.,a)*(1.+lT*.4);
      float f = .035 + .9*pow(1.-max(dot(normal,e),0.), 5.); vec3 r = transpose(mat3(viewMatrix))*reflect(-e, normal); reflectedLight.indirectDiffuse += uUp*uEnv*f*smoothstep(-.25,.7,r.y)*(1.-lR)*a*a*1.1; }`));
  return m;
}
/** Bark, roots, vines and raw flesh in one shader. glow: ember light in the crevices of dead trees. */
export function woodMaterial(mode, { stiff = 0.00022, glow = 0 } = {}) {
  const moss = surface('moss'), flesh = surface('flesh'), u = { uStiff: { value: stiff }, uFl: { value: 0 }, uDroop: { value: 0 }, uLoss: { value: 0 }, tMA: { value: moss.a }, tMN: { value: moss.n }, tFA: { value: flesh.a }, tFN: { value: flesh.n }, uMM: { value: moss.meanV }, uEmb: { value: glow } };
  return setup(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), u, 'wood', ['WOOD', mode], (f) => f.replace('#include <common>', `#include <common>\n${FPARS} uniform sampler2D tTA, tTN, tMA, tMN, tFA, tFN; uniform vec3 uMM; uniform float uEmb; vec2 wN; float wR, wF, wE, wM;`)
    .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${TBN}`)
    .replace('#include <color_fragment>', /* glsl */`{ vec3 ba = texture2D(tTA, vL).rgb, bn = texture2D(tTN, vL).xyz; float c = clamp(vI.x,0.,1.), bl = dot(ba,LU), rel = clamp(bl/.075, .12, 2.2), ml0 = dot(uMM,LU);
      vec2 mu = vL*vec2(1.9,1.7); vec3 ma = texture2D(tMA, mu).rgb, mn = texture2D(tMN, mu).xyz; float ml = dot(ma,LU)/ml0, n1 = dot(texture2D(tMA, vW.xz*.061+vW.y*vec2(.037,.053)).rgb,LU)/ml0, n2 = dot(texture2D(tMA, vL*.31+.3).rgb,LU)/ml0;
      ba = mix(vec3(bl), ba, .95)*vec3(.70,.62,.48)*mix(.75,1.15,clamp(n1-.4,0.,1.)); float up = smoothstep(-.2,.95,vWN.y);
      wM = smoothstep(.38,.72, vC.y*.95*(.55+.45*n1) + up*.5*step(.001,vC.y) + (n1-1.)*.45*step(.001,vC.y) + (ml-1.)*.16 - (rel-1.)*.1 - c*2.2);
      vec3 mc = vec3(.062,.088,.012)*(.25+.75*ml)*mix(vec3(.75,.9,1.),vec3(1.25,1.1,.7),clamp(n2-.5,0.,1.));
      vec3 col = ba*vC.x*mix(.45,1.1,smoothstep(.35,1.25,rel)); float k = smoothstep(.12,.72,c); vec3 ch = vec3(.017,.0135,.0125)*(.06+pow(min(rel,1.5),2.)*.95); col = mix(col, ch*vC.x, k); col = mix(col, mc*min(1.3,vC.x*1.1), wM); wR = mix(mix(bn.z, .9, wM), .62+.2*rel*.5, k*(1.-wM)); wN = mix((bn.xy*2.-1.)*(2.5+k*.9), (mn.xy*2.-1.)*1.6, wM);
      vec2 fu = vL*vec2(1.6,1.1); vec3 fa = texture2D(tFA, fu).rgb, fn = texture2D(tFN, fu).xyz; float fl = dot(fa,LU); float grow = smoothstep(.55,1.,c)*smoothstep(1.02,1.35, n1*.7+n2*.5+(1.-rel)*.12);
      wF = max(smoothstep(.3,.7,vC.z + (fl-.08)*1.6*(1.-vC.z)), grow*.85); float fk = fl/.075; vec3 fc = mix(vec3(.045,.004,.005), vec3(.165,.019,.017), smoothstep(.3,1.6,fk)); fc = mix(fc, vec3(.30,.13,.10), smoothstep(1.7,2.9,fk)*.4)*mix(.7,1.2,clamp(n2-.3,0.,1.)); fc *= mix(1., .32, smoothstep(.8,1.,c)*.6*(1.-vC.z)); col = mix(col, fc*mix(vC.x,1.,.4), wF); wN = mix(wN, (fn.xy*2.-1.)*2.2, wF); wR = mix(wR, .2+.2*fn.z, wF);
      float wet = uRain*(.45+.55*up); col *= mix(1., mix(.6,.8,wM), wet*(1.-wF)); wR = mix(wR, min(wR, mix(.42,.8,wM)), wet*.8);
      wE = uEmb*max(vI.z, 0.)*smoothstep(.62,.18,rel)*smoothstep(.75,1.25,n1+.3*sin(uTime*.7+vW.y*.8+n2*6.)*.4)*smoothstep(1.,.1,vHt*.07); diffuseColor.rgb = col; }`)
    .replace('#include <map_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(wR, .14, 1.);')
    .replace('#include <normal_fragment_maps>', 'normal = bump(normal, vL, wN);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(5.5,1.25,.14)*wE;')
    .replace('#include <aomap_fragment>', '{ float a = smoothstep(0.,.75,vC.x); vec3 wd = transpose(mat3(viewMatrix))*normal; float form = smoothstep(-.55,.95,dot(wd, vec3(-.45,.62,-.42)) + .35*wd.y); reflectedLight.indirectDiffuse *= a*mix(.4,1.55,form); reflectedLight.indirectSpecular *= a*a; float nv = saturate(dot(normal, normalize(vViewPosition))); reflectedLight.indirectDiffuse += diffuseColor.rgb*wM*pow(1.-nv,2.)*.25*a; }'));
}
export function depthMaterial(mode, leaf, src) { const u = src.userData.u, m = new THREE.MeshDepthMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = leaf ? THREE.DoubleSide : THREE.FrontSide;
  return setup(m, u, leaf ? 'leafD' : 'woodD', [leaf ? 'LEAF' : 'WOOD', mode], (f) => (leaf ? f.replace('#include <common>', '#include <common>\n varying vec2 vL; uniform sampler2D tLA;').replace('#include <map_fragment>', 'if (texture2D(tLA, vL).a < .42) discard;') : f)); }
