// The two flora shaders (leaf, wood) and their shadow versions. One vertex stage places and sways every plant on the GPU: trees (BatchedMesh), small plants (instanced pool) and static pieces (vines, roots).
import * as THREE from 'three';
import { TexLoader } from '../../core/textures.js';
import { G } from '../../render/materials.js';
import { RECT, SIZE } from './atlas.js';
const url = (f) => `${import.meta.env?.BASE_URL ?? './'}tex/${f}`;
/** uWind = direction x, z, steady strength, gust. */
export const W = { uWind: { value: new THREE.Vector4(0.8, 0.6, 1, 0) }, tLA: { value: null }, tLN: { value: null }, tTA: { value: null }, tTN: { value: null }, tMA: { value: null }, tMN: { value: null }, tFA: { value: null }, tFN: { value: null }, tGr: { value: null }, uSat: { value: 1.2 }, uTrans: { value: 1 } };
export async function loadTextures(E) {
  const L = new TexLoader(), ani = Math.min(8, E.renderer.capabilities.getMaxAnisotropy()), get = async (f, srgb, rep, a = 4) => { const t = await L.loadAsync(url(f)); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(ani, a); return t; };
  const [a, n, ta, tn, ma, mn, fa, fn, fall, lava] = await Promise.all([get('flora/leaf_a.webp', true, false), get('flora/leaf_n.webp', false, false), get('flora/bark_a.webp', true, true, 8), get('flora/bark_n.webp', false, true, 8), get('flora/carpet_a.webp', true, true), get('flora/carpet_n.webp', false, true), get('flora/meat_a.webp', true, true), get('flora/meat_n.webp', false, true), get('flora/fall.webp', false, true), get('flora/lava.webp', true, true)]);
  W.tLA.value = a; W.tLN.value = n; W.tTA.value = ta; W.tTN.value = tn; W.tMA.value = ma; W.tMN.value = mn; W.tFA.value = fa; W.tFN.value = fn; W.tGr.value ||= groundTable([]); return { fall, lava };
}
/** Ground under the big trees: one row per tree, heights relative to its base on 4 rings of 8 points, then the ring spacing. The vertex stage bends roots and trunk foot to it. */
export const RINGS = 4, SPOKES = 8;
export function groundTable(rows) { const w = RINGS * SPOKES + 1, h = Math.max(1, rows.length), d = new Float32Array(w * h); rows.forEach((q, i) => q && d.set(q, i * w)); const t = new THREE.DataTexture(d, w, h, THREE.RedFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }
/** Screen dither for cross-fades and soft edges. */
const DITHER = /* glsl */`float ign(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); }
`;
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
  #ifdef USE_BATCHING
    uniform highp sampler2D tGr;
    float gr(int k, int a, int row){ return texelFetch(tGr, ivec2((k-1)*8 + (a & 7), row), 0).r; }
    /** Height of the ground under a point of a tree, relative to its base. */
    float under(vec2 d, int row){ float s = texelFetch(tGr, ivec2(32, row), 0).r; if (s < .001) return 0.; float k = min(length(d)/s, 3.999), a = (atan(d.y, d.x)/6.2831853 + 1.)*8.; int i = int(k), j = int(a); float f = a - float(j); float hi = mix(gr(i+1,j,row), gr(i+1,j+1,row), f), lo = i == 0 ? 0. : mix(gr(i,j,row), gr(i,j+1,row), f); return mix(lo, hi, fract(k)); }
  #endif
  #ifdef IMP
    varying vec2 vL2; varying float vSel;
  #endif
  vec3 fP, fN;
  void place(){ vec4 C = aC*2.; vec3 o; vec4 I; float sw, h; fN = vec3(0.,1.,0.);
    #ifdef USE_BATCHING
      float bi = getIndirectIndex(gl_DrawID); mat4 M = getBatchingMatrix(bi); I = getBatchingColor(bi); int row = int(I.z); I.z = fract(I.z)*1.02; o = M[3].xyz; fP = (M*vec4(position,1.)).xyz; fN = mat3(M)*(normal/vec3(dot(M[0],M[0]),dot(M[1],M[1]),dot(M[2],M[2]))); h = max(fP.y - o.y, 0.); sw = h*h*uStiff; { float s = texelFetch(tGr, ivec2(32, row), 0).r, w = 1. - smoothstep(s*.4, s*2.6, h); if (w > 0.) fP.y += under(fP.xz - o.xz, row)*w; }
    #elif defined(POOL)
      o = iA.xyz; I = vec4(iB.yz, 0., iB.w); float cy = cos(iB.x), sy = sin(iB.x); vec3 U = vec3(iN.x, sqrt(max(0.,1.-dot(iN,iN))), iN.y), X = normalize(cross(U, vec3(-sy,0.,cy)+U.zxy*.001)), Z = cross(X, U); mat3 M = mat3(X,U,Z); h = max(position.y,0.)*iA.w; sw = h*h*uStiff/(1.+h*.35);
      vec3 lp = position; float dc = clamp(iB.y + C.w*.7, 0., 1.); float dr = C.z*C.z*uDroop*dc; lp.y -= dr*lp.y*1.1; lp.xz *= 1. - dr*.38; fP = o + M*lp*iA.w; fN = M*normal;
    #elif defined(IMP)
      o = iA.xyz; I = vec4(iB.y, iB.z, 0., iA.w); vec3 e = cameraPosition - o; e = normalize(vec3(e.x,0.,e.z)); fP = o + vec3(e.z,0.,-e.x)*position.x*iN.x + vec3(0.,position.y*iN.y,0.); fN = e; h = position.y*iN.y; sw = h*h*uStiff;
    #else
      o = position*.12; I = vec4(aS.x, fract(dot(floor(position.xz*.1), vec2(.37,.73))), 0., 1.); fP = position; fN = normal; h = 1.; sw = aS.y;
    #endif
    float ph = dot(o.xz, vec2(.11,.17)), w1 = sin(uTime*.7+ph) + .5*sin(uTime*1.63+ph*2.1), g = uWind.z*(.55+.35*w1) + uWind.w*(1.1+.5*sin(uTime*2.9+ph*3.));
    fP.xz += uWind.xy*sw*g; float q = dot(fP, vec3(1.3,1.9,1.1)) + C.y*20.; fP += vec3(sin(uTime*3.1+q), sin(uTime*4.3+q*1.7)*.7, cos(uTime*2.7+q*1.3))*C.z*uFl*(uWind.z*.5+uWind.w*2.);
    #ifdef LEAF
      if (C.y < smoothstep(.34,1.,I.x)*uLoss) fP = o - vec3(0.,60.,0.);
    #endif
    #ifdef DEPTHPASS
      fP -= normalize(fN)*.14; // the coarse shadow shape stays inside the fine one
    #endif
    vI = I; vC = C; vW = fP; vHt = h; vWN = fN = normalize(fN); }
`;
const VERT = (src, depth) => { let s = src.replace('#include <common>', `#include <common>\n${depth ? '' : ''}`).replace('void main() {', `uniform float uFl;\n${PLACE}\nvoid main() {\n place(); vL = uv;\n#ifdef IMP
 { vec3 e = cameraPosition - iA.xyz; float k = fract((atan(e.x, e.z) - iB.w)/6.2831853 + 2.)*8.; float a = floor(k), b = mod(a + 1., 8.); vSel = smoothstep(.35, .65, k - a); vL = vec2((iB.x + (a > 3.5 ? 1.-uv.x : uv.x))/uCells, (mod(a,4.) + uv.y)*.25); vL2 = vec2((iB.x + (b > 3.5 ? 1.-uv.x : uv.x))/uCells, (mod(b,4.) + uv.y)*.25); }
#endif`).replace('#include <begin_vertex>', 'vec3 transformed = fP;').replace('#include <batching_vertex>', '').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(fP,1.); gl_Position = projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(fP,1.);').replace('#include <color_vertex>', '').replace('#include <beginnormal_vertex>', '').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = mat3(viewMatrix)*fN;'); return s; };
/** Alpha that keeps its coverage in the distance: sharpened per pixel, scaled per mip. Feeds alpha-to-coverage. */
const ALPHA = /* glsl */`
  #ifdef IMP
 varying vec2 vL2; varying float vSel;
#define LDIM vec2(uCells*256.,1664.)
 uniform float uCells;
#else
#define LDIM vec2(${SIZE[0]}.,${SIZE[1]}.)
#endif
  #ifdef IMP
#define NK 0.
#else
#define NK .16
#endif
  float lMip;
  float leafA(vec2 uv, float a){ vec2 d = max(abs(dFdx(uv)), abs(dFdy(uv)))*LDIM; float l = clamp(log2(max(max(d.x,d.y),1.)), 0., 8.); lMip = l; a *= 1. + l*.05; return clamp((a-.5)/max(fwidth(a),.001)+.5, 0., 1.); }`;
const FPARS = /* glsl */`varying vec2 vL; varying vec4 vC, vI; varying vec3 vW, vWN; varying float vHt; const vec3 LU = vec3(.3,.55,.15); uniform float uTime, uRain; ${DITHER}`;
const TBN = /* glsl */`vec3 bump(vec3 N, vec2 uv, vec2 k){ vec3 p1 = dFdx(-vViewPosition), p2 = dFdy(-vViewPosition); vec2 d1 = dFdx(uv), d2 = dFdy(uv); vec3 a = cross(p2,N), b = cross(N,p1), t = a*d1.x+b*d2.x, bt = a*d1.y+b*d2.y; float im = 1./sqrt(max(max(dot(t,t),dot(bt,bt)),1e-14)); return normalize(N + (t*k.x+bt*k.y)*im); }`;
const setup = (m, u, kind, flags, frag) => { m.userData.u = u; m.defines = { ...(m.defines || {}), ...Object.fromEntries(flags.map((f) => [f, 1])) }; m.customProgramCacheKey = () => `flora-${kind}-${flags.join('')}`; m.onBeforeCompile = (s) => { Object.assign(s.uniforms, W, G, SKYL, u); s.vertexShader = VERT(s.vertexShader, !frag); s.fragmentShader = (frag || ((f) => f))(s.fragmentShader); }; return m; };
/** Light of the sky on leaves, measured once from the environment map: looking up and looking down (irradiance / pi). uEnv follows scene.environmentIntensity. */
export const SKYL = { uUp: { value: new THREE.Vector3(0.3, 0.33, 0.36) }, uDn: { value: new THREE.Vector3(0.05, 0.05, 0.05) }, uEnv: { value: 0.55 } };
export function measureSky(R, env) {
  if (!env) return; const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 4), g = new THREE.PlaneGeometry(2, 2), m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }), t = new THREE.WebGLRenderTarget(2, 2, { type: THREE.FloatType, depthBuffer: false }), px = new Float32Array(16), old = R.getRenderTarget(); s.environment = env; s.environmentIntensity = 1; m.fog = false; const q = new THREE.Mesh(g, m); s.add(q);
  for (const [k, y] of [['uUp', 1], ['uDn', -1]]) { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, y, 0.02); n.needsUpdate = true; cam.position.set(0, 0, 2); R.setRenderTarget(t); R.clear(); R.render(s, cam); R.readRenderTargetPixels(t, 0, 0, 1, 1, px); if (px[0] + px[1] + px[2] > 0) SKYL[k].value.set(px[0], px[1], px[2]); }
  R.setRenderTarget(old); t.dispose(); m.dispose(); g.dispose();
}
/** The picture's alpha marks creatures for the post stack: add instead of replace, so half covered pixels still read as world. */
function worldAlpha(m) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.OneFactor; m.blendDstAlpha = THREE.OneFactor; m.transparent = false; }
/** mode: 'BATCH' | 'POOL' | 'STATIC'. stiff: swing per squared metre of height. flut: leaf tremble in metres. loss: part of the leaves gone at full corruption. */
export function leafMaterial(mode, { stiff = 0.012, flut = 0.03, droop = 0.8, loss = 0.25 } = {}) {
  const u = { uStiff: { value: stiff }, uFl: { value: flut }, uDroop: { value: droop }, uLoss: { value: loss } }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
  worldAlpha(m);
  setup(m, u, 'leaf', ['LEAF', mode], (f) => f.replace('#include <common>', `#include <common>\n${FPARS} uniform sampler2D tLA, tLN, tMA; uniform float uSat, uTrans, uLoss; vec4 lN; float lT; vec3 lTC; ${ALPHA}`)
    .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\n${TBN}
      uniform vec3 uUp, uDn; uniform float uEnv; float lR;
      // cheap leaf light: diffuse, light through the blade, one wet highlight
      void RE_Direct_Leaf(const in IncidentLight L, const in vec3 P, const in vec3 N, const in vec3 V, const in vec3 C, const in LambertMaterial M, inout ReflectedLight R){ float nl = dot(N, L.direction), b = max(-nl, 0.)*.75 + pow(max(-dot(V, L.direction), 0.), 4.)*.7; nl = max(nl, 0.); vec3 H = normalize(L.direction + V); float nh = max(dot(N,H),0.), a = lR*lR, a2 = a*a, d = nh*nh*(a2-1.)+1.; R.directDiffuse += L.color*(M.diffuseColor*nl + lTC*b*lT + nl*min(a2/(d*d),12.)*.018)*RECIPROCAL_PI; }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf`)
    .replace('#include <lights_fragment_begin>', mode === 'BATCH' || mode === 'IMP' ? THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 )', '( 0 > 0 )') : '#include <lights_fragment_begin>') // crowns skip the small fires
    .replace('#include <map_fragment>', '').replace('#include <alphatest_fragment>', '')
    .replace('#include <color_fragment>', /* glsl */`
#ifdef IMP
 vec4 tx = mix(texture2D(tLA, vL), texture2D(tLA, vL2), vSel); lN = mix(texture2D(tLN, vL), texture2D(tLN, vL2), vSel); tx.rgb *= tx.rgb; bool dead = false, soft = false;
#else
 vec4 tx = texture2D(tLA, vL); bool dead = vL.y < ${(RECT.litter[1] + RECT.litter[3]).toFixed(5)} && (vL.x < ${RECT.beard[0].toFixed(5)} || vL.x > ${RECT.deadA[0].toFixed(5)}), soft = (vL.y < ${(RECT.litter[1] + RECT.litter[3]).toFixed(5)} && vL.x < ${RECT.litterB[0].toFixed(5)}) || (vL.x > ${RECT.moss[0].toFixed(5)} && vL.y > ${RECT.moss[1].toFixed(5)} && vL.y < ${(RECT.moss[1] + RECT.moss[3]).toFixed(5)});
#endif
#ifdef BATCH
 { vec2 e = vL*vec2(96.,144.); vec2 i = floor(e + sin(e.yx*1.7)*.6); float h = fract(sin(dot(i, vec2(12.9898,78.233)) + vC.y*17.)*43758.5453); tx.a *= step(.08 + .5*smoothstep(.25,.9,vI.x), h) ; }
#endif
 if (soft) { vec4 gn = textureLod(tMA, vW.xz*.23, 3.5); float e = dot(textureLod(tMA, vW.xz*.9, 2.).rgb + gn.rgb, LU)/.0329 - 2.; tx.a *= clamp(1. + e*1.5, .0, 1.5); tx.rgb *= .75 + .5*clamp(e + .5, 0., 1.); } diffuseColor.a = soft ? clamp(tx.a*1.5 + (ign()-.5)*.7 - .3, 0., 1.) : leafA(vL, tx.a); if (vI.w < .999) diffuseColor.a *= clamp(vI.w*1.3 + (ign()-.5)*.3 - .15, 0., 1.); if (diffuseColor.a < .04) discard;
#ifndef IMP
 lN = texture2D(tLN, vL);
#endif
      { float n = sin(vW.x*1.7+vC.y*9.)*sin(vW.y*2.1)*sin(vW.z*1.9+vC.y*5.), own = vC.w*.5, c = vI.x + own + (n*NK + (vC.y-.5)*.3)*smoothstep(0.,.25,vI.x)*(1.-smoothstep(.8,1.,vI.x)), l = dot(tx.rgb, LU);
        // green differs from plant to plant and from leaf to leaf: blue-green in the shade, a few fresh yellow ones
        float hp = fract(vI.y*7.31), hl = fract(vC.y*13.7 + vI.y*3.1), hue = clamp(hp*.55 + hl*.45, 0., 1.);
        vec3 g = mix(vec3(l), tx.rgb, uSat)*mix(vec3(.78,.91,.84), vec3(1.16,1.0,.70), hue*hue)*(.76 + .30*fract(vI.y*5.13) + .20*hl);
        vec3 wilt = vec3(.98,.76,.30)*l, burnt = mix(vec3(.50,.31,.17), vec3(.44,.17,.13), step(.72, hl))*l, coal = vec3(.17,.118,.098)*l + .0018;
#ifdef IMP
 g *= .62; if (lN.a < .25) { c = 0.; g = mix(g, vec3(l)*.55, smoothstep(.15,.7,vI.x)); }
#endif
        if (dead) { g = tx.rgb*(.34 + .5*hl); c = max(0., vI.x - .35)*1.5; wilt = burnt = g*.6; }
        g = mix(g, wilt, smoothstep(.1,.4,c)); g = mix(g, burnt, smoothstep(.32,.6,c)); g = mix(g, coal, smoothstep(.66,.95,c)*(1.-own*.6));
        float ao = vC.x, oc = clamp(ao,0.,1.); diffuseColor.rgb = g*mix(.30,1.,oc)*max(1.,ao)*mix(1.,.80,uRain); lT = lN.a*(1.-.8*smoothstep(.2,.6,c))*oc*oc*uTrans;
#ifdef BATCH
 lT *= .55; diffuseColor.rgb *= .9;
#endif
 lTC = pow(max(g,0.),vec3(.82))*vec3(1.02,1.30,.46); }`)
    .replace('#include <specularmap_fragment>', 'float specularStrength = 1.; lR = clamp(lN.b*mix(1.,.68,uRain*smoothstep(-.3,.6,vWN.y)) + smoothstep(.3,.8,vI.x)*.12 + lMip*.07, .16, 1.);')
    .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); { vec3 e = normalize(vViewPosition); if (dot(normal, e) < 0.) normal = -normal; } vec3 nonPerturbedNormal = normal;')
    .replace('#include <normal_fragment_maps>', mode === 'BATCH' ? 'if (lMip < 2.5) normal = bump(normal, vL, (lN.xy*2.-1.)*.9);' : 'normal = bump(normal, vL, (lN.xy*2.-1.)*vec2(1.,1.)*.9);')
    .replace('#include <aomap_fragment>', `{ float a = clamp(vC.x,0.,1.); vec3 e = normalize(vViewPosition), wn = transpose(mat3(viewMatrix))*normal; reflectedLight.indirectDiffuse += diffuseColor.rgb*mix(uDn, uUp, smoothstep(-.6,1.,wn.y))*uEnv*.8; reflectedLight.indirectDiffuse *= mix(.26,1.,a*a)*(1.+lT*.35);
      float f = .035 + .9*pow(1.-max(dot(normal,e),0.), 5.); vec3 r = transpose(mat3(viewMatrix))*reflect(-e, normal); reflectedLight.indirectDiffuse += uUp*uEnv*f*smoothstep(-.25,.7,r.y)*(1.-lR)*a*a*1.1; }`));
  return m;
}
/** Bark, roots, vines, bone and raw flesh in one shader. glow: ember light in the crevices of dead trees. */
export function woodMaterial(mode, { stiff = 0.00022, glow = 0 } = {}) {
  const u = { uStiff: { value: stiff }, uFl: { value: 0 }, uDroop: { value: 0 }, uLoss: { value: 0 }, uEmb: { value: glow } };
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  return setup(m, u, 'wood', ['WOOD', mode], (f) => f.replace('#include <common>', `#include <common>\n${FPARS} uniform sampler2D tTA, tTN, tMA, tMN, tFA, tFN; uniform vec3 uUp, uDn; uniform float uEmb, uEnv; vec2 wN; float wR, wF, wE, wM, wK;`)
    .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${TBN}`)
    .replace('#include <color_fragment>', /* glsl */`if (vI.w < .999 && ign() >= vI.w) discard; { float c = clamp(vI.x,0.,1.), has = step(.001, vC.y); const float ML = .0329, BL = .158, FL = .0372;
      // slow noise from the blurred moss tile: n1 in the world, n2 along the bark
      float n1 = dot(texture2D(tMA, vW.xz*.061+vW.y*vec2(.037,.053), 3.).rgb,LU)/ML, n2 = dot(texture2D(tMA, vL*.31+.3, 3.).rgb,LU)/ML, n3 = dot(texture2D(tMA, vW.xz*.021+vW.y*vec2(.011,.017)+.4, 2.).rgb,LU)/ML;
      // two layers of bark, one turned by 90 degrees, so no stripe or repeat shows
      vec2 r2 = vec2(vL.y*.71+.3, vL.x); vec3 b1 = texture2D(tTA, vL).rgb, b2 = texture2D(tTA, r2).rgb, m1 = texture2D(tTN, vL).xyz, m2 = texture2D(tTN, r2).xyz; float mk = smoothstep(-.12,.12, dot(b2-b1,LU) + (n1-1.)*.35);
      vec3 ba = mix(b1, b2, mk), bn = mix(m1, m2.yxz, mk); float bl = dot(ba,LU), big = dot(texture2D(tTA, vL*vec2(1.,.27)+vec2(0.,.4), 1.).rgb,LU)/BL, rel = clamp(bl/BL*mix(.45,1.5,smoothstep(.6,1.35,big)), .08, 2.4), up = smoothstep(-.2,.95,vWN.y);
      // long furrows and plates, large enough to read from 40 m
      vec2 uM = vL*vec2(.52,.17) + vec2(.13,.4) + (n1-1.)*.05; vec3 mb = texture2D(tTN, uM).xyz; float mg = dot(texture2D(tTA, uM).rgb,LU)/BL; rel = clamp(rel*mix(.42,1.28,smoothstep(.5,1.15,mg)), .08, 2.4);
      float dk = smoothstep(18.,60.,length(vViewPosition)); rel = pow(rel, 1. + .7*dk)*(1.-.22*dk); // far bark: darker, with more contrast, so the furrows survive the haze
      ba *= mix(vec3(.27,.225,.17), vec3(.56,.49,.39), clamp(n3*.8-.3+(n2-1.)*.4,0.,1.)); // dark wet wood to pale lichen grey
      vec3 an = abs(vWN), wx = dFdx(vW), wy = dFdy(vW); bool ty = an.y > .62, tx = an.x > an.z; vec2 mu = (ty ? vW.xz : tx ? vW.zy : vW.xy)*1.08, mx = (ty ? wx.xz : tx ? wx.zy : wx.xy)*1.08, my = (ty ? wy.xz : tx ? wy.zy : wy.xy)*1.08; vec3 ma = textureGrad(tMA, mu, mx, my).rgb, mn = textureGrad(tMN, mu, mx, my).xyz; float ml = dot(ma,LU)/ML, side = .5+.5*dot(vWN.xz, vec2(-.62,.78));
      wM = smoothstep(.34,.62, vC.y*(.46+.52*side) + up*.40*has + (n1-1.)*.55*has + (n2-1.)*.40*has + (ml-1.)*.05 - (rel-1.)*.12 - c*2.2);
      vec3 mc = ma*mix(vec3(1.75,1.5,1.9), vec3(2.6,1.95,1.75), clamp(n2*.7-.2,0.,1.))*(.55+.75*up)*mix(.45,1.45,smoothstep(.65,1.35,n1*.5+n2*.5));
      vec3 col = ba*vC.x*mix(.22,1.3,smoothstep(.25,1.35,rel)); float k = smoothstep(.12,.72,c); vec3 ch = vec3(.0205,.0158,.0138)*(.05+pow(min(rel,1.7),2.4)*1.05); ch += vec3(.030,.027,.025)*smoothstep(.45,1.,up)*smoothstep(.85,1.3,vC.x)*smoothstep(.5,1.4,rel); col = mix(col, ch*vC.x, k); col = mix(col, mc*min(1.45,vC.x*1.15), wM);
      float fine = 1./(1.+dot(fwidth(vL),vec2(1.))*90.); wR = mix(mix(mix(.95, bn.z*.95, fine), .92, wM), clamp(.80-.18*rel,.52,.9), k*(1.-wM)); wN = mix((bn.xy*2.-1.)*(1.7+k*.7)*fine, (mn.xy*2.-1.)*1.5, wM) + (mb.xy*2.-1.)*vec2(1.5,.7)*(1.-.45*wM); wK = k*(1.-wM);
      // raw muscle: fibres, pale tendons, dark veins
      vec2 fu = vL*mix(3.,1.,step(.5,vC.z)); vec3 fa = texture2D(tFA, fu).rgb, fn = texture2D(tFN, fu).xyz; float fk = dot(fa,LU)/FL, vein = dot(texture2D(tMA, fu*vec2(1.,.45)+.2, 2.5).rgb,LU)/ML; vein = 1.-smoothstep(.015,.075,abs(vein-1.02));
      float grow = smoothstep(.55,1.,c)*smoothstep(1.24,1.42, n1*.7+n2*.5+(1.-rel)*.2)*.85;
      wF = max(smoothstep(.3,.7,vC.z), grow*.9); vec3 fc = fa*mix(vec3(1.7,.13,.11), vec3(1.5,.47,.36), smoothstep(1.2,2.9,fk))*mix(.32,1.2,clamp(n2*.95-.25,0.,1.))*mix(.4,1.2,smoothstep(.5,1.15,vC.x))*mix(.35,1.45,smoothstep(.35,1.7,fk)); fc = mix(fc, vec3(.022,.003,.008), vein*.8); fc *= mix(1., .45, smoothstep(.8,1.,c)*.5*(1.-vC.z)); col = mix(col, fc*mix(vC.x,1.,.3), wF); wN = mix(wN, (fn.xy*2.-1.)*1.9, wF); wR = mix(wR, clamp(.14+.46*fn.z+.05*(1.-min(fk,1.)),.18,.55), wF);
      if (vC.w > .3) { float t = smoothstep(.55,.98,vC.w); col = mix(vec3(.085,.022,.014), vec3(.34,.285,.20), t)*(.55+.55*min(rel,1.4)); wN = (bn.xy*2.-1.)*.5; wR = .34; }
      float wet = uRain*(.45+.55*up); col *= mix(1., mix(.62,.85,wM), wet*(1.-wF)); wR = mix(wR, min(wR, mix(mix(.72,.50-.14*k,fine),.85,wM)), wet*.85);
      wE = uEmb*max(vI.z, 0.)*smoothstep(.42,.10,rel)*smoothstep(.75,1.25,n1+.3*sin(uTime*.7+vW.y*.8+n2*6.)*.4)*smoothstep(1.,.1,vHt*.07); diffuseColor.rgb = col; }`)
    .replace('#include <map_fragment>', '').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(wR, .14, 1.);')
    .replace('#include <normal_fragment_maps>', 'normal = bump(normal, vL, wN);')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(5.5,1.25,.14)*wE;')
    .replace('#include <aomap_fragment>', `{ float a = smoothstep(0.,.75,vC.x); vec3 wd = transpose(mat3(viewMatrix))*normal; float form = smoothstep(-.55,.95,dot(wd, vec3(-.45,.62,-.42)) + .35*wd.y); reflectedLight.indirectDiffuse *= a*mix(.62,1.75,form); reflectedLight.indirectDiffuse += diffuseColor.rgb*(uUp*vec3(.75,1.,.68) + uDn)*uEnv*a*.42; reflectedLight.indirectSpecular *= a*a; float nv = saturate(dot(normal, normalize(vViewPosition))); { float e = mix(.1, 1., smoothstep(.05,.5,nv)); reflectedLight.indirectSpecular *= e; reflectedLight.directSpecular *= e; reflectedLight.directDiffuse *= mix(.45, 1., smoothstep(.0,.35,nv)); } reflectedLight.indirectDiffuse += diffuseColor.rgb*wM*pow(1.-nv,2.)*.5*a; reflectedLight.indirectDiffuse += uUp*uEnv*a*(wK*.085*pow(1.-nv,3.)); // burnt edges stay readable against the dark
      if (wF > .01) { vec3 r = transpose(mat3(viewMatrix))*reflect(-normalize(vViewPosition), normalize(mix(nonPerturbedNormal, normal, .28))); float g = max(dot(r, vec3(-.36,.80,-.48)), 0.); reflectedLight.indirectSpecular += uUp*uEnv*wF*a*(pow(g, 50.)*1.7 + pow(g, 9.)*.3); } reflectedLight.indirectSpecular *= mix(.4,.65,wF); reflectedLight.directSpecular *= mix(.6,.55,wF)*(1.-.6*wK); }`));
}
export function depthMaterial(mode, leaf, src) { const u = src.userData.u, m = new THREE.MeshDepthMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = leaf ? THREE.DoubleSide : THREE.FrontSide;
  return setup(m, u, leaf ? 'leafD' : 'woodD', [leaf ? 'LEAF' : 'WOOD', mode, ...(!leaf && mode === 'BATCH' ? ['DEPTHPASS'] : [])], (f) => (leaf ? f.replace('#include <common>', '#include <common>\n varying vec2 vL; uniform sampler2D tLA;').replace('#include <map_fragment>', 'if (texture2D(tLA, vL).a < .42) discard;') : f)); }
