// The look of the game: scanned, physically based surfaces lit by a real storm sky, rain-wet, with wounds that open to meat and bone.
import * as THREE from 'three';
import { surface } from './surfaces.js';
import { getTextures } from './textures.js';
/** Old detail textures (normal xy, tone, cavity) for models that patch this shader with triS / tP. */
const OLD = { stone: 'stone', scales: 'scales', hide: 'scales', skin: 'scales', bone: 'bone', metal: 'metal', iron: 'metal', bark: 'bark', moss: 'moss', flesh: 'flesh', dirt: 'dirt' };

/** World direction TOWARD the light: a low break in the storm, ahead and to the left. */
export const SUN_DIR = new THREE.Vector3(-0.48, 0.5, -0.72).normalize();
export const PAL = {
  blood: 0x4a0503, ember: 0xff5a14, gold: 0xc79a55, ink: 0x07080a, stone: 0x6a675f, bone: 0xb9ab8c, lava: 0xff4a08,
  parry: 0x35ffe0, // reserved: ONLY things the player can parry use this colour
};
/** Uniforms shared by every material. */
export const G = {
  uTime: { value: 0 }, uSunDir: { value: SUN_DIR }, uFine: { value: 1 }, // uFine 0 skips the close-up detail layer (weak laptops)
  uRain: { value: 0.75 },   // 0 dry .. 1 soaked. World surfaces darken, shine and collect puddles
  uSunCol: { value: new THREE.Color(0.62, 0.68, 0.8) }, // colour of the light shaft in the fog
  uGlowDir: { value: new THREE.Vector3(0.1, 0, -1).normalize() }, uGlowCol: { value: new THREE.Color(0, 0, 0) }, // far fire: warms the fog on one side
  uFogLow: { value: new THREE.Vector2(0.11, 0.75) }, // ground mist: falloff per metre, extra density at y = 0
  uRimColor: { value: new THREE.Color(0.6, 0.66, 0.78) }, uRimPower: { value: 1 },
};
let patched = false;
/** Replaces three's fog with height fog that brightens toward the light and glows toward far fires. Runs once, before any material compiles. */
export function patchFog() {
  if (patched) return; patched = true; const C = THREE.ShaderChunk, L = THREE.UniformsLib.fog;
  for (const k of ['uSunDir', 'uSunCol', 'uGlowDir', 'uGlowCol', 'uFogLow']) { L[k] = G[k]; for (const s of Object.values(THREE.ShaderLib)) if (s.uniforms?.fogColor) s.uniforms[k] = G[k]; }
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRel;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogRel = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vFogRel;
    #ifndef PBR_U
      uniform vec3 uSunDir;
    #endif
    uniform vec3 uSunCol, uGlowDir, uGlowCol; uniform vec2 uFogLow;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
    vec4 atmoFog(vec3 rel){ float d = length(rel); vec3 v = rel / max(d, .001);
      #ifdef FOG_EXP2
        float dens = fogDensity;
      #else
        float dens = 1. / fogFar;
      #endif
      float h0 = cameraPosition.y, h1 = h0 + rel.y, k = uFogLow.x, dh = (h1 - h0) * k; float low = exp(-max(min(h0,h1),0.)*k) * (abs(dh) > .01 ? (1.-exp(-abs(dh)))/abs(dh) : 1.);
      float f = 1. - exp(-pow(d * dens * (.55 + uFogLow.y * low), 1.25)); float s = max(dot(v, uSunDir), 0.), g = max(dot(normalize(vec3(v.x,0.,v.z)), uGlowDir), 0.) * exp(-abs(v.y)*5.);
      vec3 c = fogColor * (.75 + .5 * smoothstep(-.1,.5,v.y)) + uSunCol * (pow(s, 6.) * .16 + pow(s, 40.) * .2) + uGlowCol * pow(g, 3.);
      return vec4(c, clamp(f, 0., 1.)); }
  #endif`;
  C.fog_fragment = '#ifdef USE_FOG\n { vec4 af = atmoFog(vFogRel); gl_FragColor.rgb = mix(gl_FragColor.rgb, af.rgb, af.a); }\n#endif';
}

/** Number of live wounds per creature. */
export const WOUNDS = 12;
const WET = { flesh: 0.9, hide: 0.35, scales: 0.35, skin: 0.3 }, WEAR = { metal: 1, iron: 1, plate: 1, rust: 0.6, stone: 0.4, bone: 0.35, bark: 0.2 }, NATIVE = new Set(['metal', 'iron', 'plate', 'rust', 'flesh', 'char']);
/**
 * painted({...}) -> MeshStandardMaterial with triplanar scanned detail. The base material for everything solid (the name is historic).
 *  tex: a set from surfaces.js: rock cliff lichen mud leaves soil gravel slate wall block flag cobble rust plate bark moss hide skin flesh bone iron char.
 *  color: multiplies the surface. native 0..1: 1 keeps the scan's own colour, 0 uses only its light and dark and takes the hue from color x vertex colour (creatures).
 *  rough, metal: rough scales the scanned roughness around 0.85. vertexColors defaults true; set false for plain geometry.
 *  scale: texture repeats per metre. space: 'world' (static level) | 'object' (anything that moves, skinned or not).
 *  bump: normal strength. contrast: how strongly the scan modulates colour. rim: faint sky light on silhouettes (0.6 normal).
 *  top: optional { color, tex, amount } layer on up-facing surfaces (moss, mud, ash). glow: optional { color, amount, pulse } emitted from crevices.
 *  film: 0..1 wet film on creatures. wet: 0..1 how much rain this world surface takes (default 1 in world space). wear: 0..1 rubbed-bright edges.
 *  gore: true gives the material wounds (creature skin; object space only): see addWound in gore.js. inside: 'flesh' | 'char' what a wound shows.
 * Live uniforms at mat.userData.u: uFlash, uHeat, uDissolve, uGlow, uGlowColor, uFilmK, uRubK, uBlood (0..1 soaked in blood), uW (wounds).
 * uEdge > 0 marks a creature: slight back light with distance, and its alpha tells the post stack it is a creature.
 */
export function painted({ tex = 'rock', color = 0xffffff, native = null, rough = 0.85, metal = 0, scale = 0.35, space = 'world', bump = 1, contrast = 1, rim = 0.6, vertexColors = true, top = null, glow = null, film = null, wet = null, wear = null, gore = false, inside = 'flesh', opts = {} } = {}) {
  const S = surface(tex), T = top ? surface(top.tex || 'moss') : null, I = gore ? surface(inside) : null, B = gore ? surface('bone') : null, world = space === 'world';
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors, ...opts });
  const u = {
    tP: { value: world ? null : getTextures()[OLD[tex] || 'stone'] }, tA: { value: S.a }, tN: { value: S.n }, uMean: { value: S.meanV }, uNative: { value: native ?? (world || NATIVE.has(tex) ? 1 : 0.12) }, uScale: { value: scale }, uBump: { value: bump * S.nk }, uContrast: { value: contrast }, uRim: { value: rim },
    uFilmK: { value: film ?? (world ? 0 : WET[tex] ?? 0.1) }, uWetK: { value: wet ?? (world ? 1 : 0) }, uRubK: { value: wear ?? WEAR[tex] ?? 0 }, uEdge: { value: 0 }, uFlash: { value: 0 }, uHeat: { value: 0 }, uDissolve: { value: 0 }, uBlood: { value: 0 },
    uGlow: { value: glow?.amount ?? 0 }, uGlowColor: { value: new THREE.Color(glow?.color ?? 0xff5010) }, uPulse: { value: glow?.pulse ?? 0 },
    tTopA: { value: T?.a ?? null }, tTopN: { value: T?.n ?? null }, uTopMean: { value: T?.meanV ?? new THREE.Vector3(1, 1, 1) }, uTopColor: { value: new THREE.Color(top?.color ?? 0) }, uTopAmt: { value: top?.amount ?? 0 },
  };
  if (gore) { u.tIn = { value: I.a }; u.tInN = { value: I.n }; u.tBone = { value: B.a }; u.uW = { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)) }; }
  mat.userData.u = u; mat.customProgramCacheKey = () => `pbr-${world}-${!!top}-${gore}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vPP; varying vec3 vPN; ${world ? '' : 'varying mat3 vPM;'} ${gore ? `uniform vec4 uW[${WOUNDS}];` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${gore ? `{ float dig = 0.; for (int i = 0; i < ${WOUNDS}; i++) if (uW[i].w > 0.) { float q = length(position - uW[i].xyz) / uW[i].w; dig = max(dig, uW[i].w * .55 * smoothstep(1., .15, q)); } transformed -= normal * dig; }` : ''}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        ${world ? `{ mat4 pm = modelMatrix;
          #ifdef USE_INSTANCING
            pm = modelMatrix * instanceMatrix;
          #endif
          vPP = (pm * vec4(transformed, 1.)).xyz; vPN = normalize(mat3(pm) * objectNormal); }`
        : `{ vPP = position; vPN = normal; mat3 pm = mat3(1.);
          #ifdef USE_SKINNING
            pm = mat3(skinMatrix);
          #endif
          #ifdef USE_INSTANCING
            pm = mat3(instanceMatrix) * pm; vPP += instanceMatrix[3].xyz * .37;
          #endif
          vPM = normalMatrix * pm; }`}`);
    s.fragmentShader = `#define PBR_U\n${s.fragmentShader}`.replace('#include <common>', `#include <common>
      varying vec3 vPP; varying vec3 vPN; ${world ? '' : 'varying mat3 vPM;'}
      uniform sampler2D tA, tN; uniform vec3 uMean, uGlowColor, uRimColor, uSunDir; uniform float uFine, uNative, uFilmK, uWetK, uRain, uRubK, uEdge, uScale, uBump, uContrast, uRim, uFlash, uHeat, uDissolve, uBlood, uGlow, uPulse, uTime, uRimPower;
      ${top ? 'uniform sampler2D tTopA, tTopN; uniform vec3 uTopColor, uTopMean; uniform float uTopAmt;' : ''} ${gore ? `uniform sampler2D tIn, tInN, tBone; uniform vec4 uW[${WOUNDS}];` : ''}
      const vec3 LU = vec3(.3,.55,.15);
      ${world ? '' : `uniform sampler2D tP; vec4 triS(sampler2D t, vec3 p, vec3 n, vec3 w, out vec3 dn){ vec4 a=texture2D(t,p.zy), b=texture2D(t,p.xz), c=texture2D(t,p.xy); vec2 na=a.xy*2.-1., nb=b.xy*2.-1., nc=c.xy*2.-1.; dn = vec3(0.,na.y,na.x)*w.x + vec3(nb.x,0.,nb.y)*w.y + vec3(nc.x,nc.y,0.)*w.z; return a*w.x+b*w.y+c*w.z; }`}
      vec3 tri(sampler2D t, vec3 p, vec3 w){ vec3 c = vec3(0.); if (w.x > .02) c += texture2D(t,p.zy).rgb*w.x; if (w.y > .02) c += texture2D(t,p.xz).rgb*w.y; if (w.z > .02) c += texture2D(t,p.xy).rgb*w.z; return c; }
      vec4 triN(sampler2D t, vec3 p, vec3 w, vec3 sg){ vec3 n = vec3(0.); float r = 0.; vec3 q;
        if (w.x > .02) { q = texture2D(t,p.zy).xyz; n += vec3(0., q.y*2.-1., q.x*2.-1.)*w.x; r += q.z*w.x; } if (w.y > .02) { q = texture2D(t,p.xz).xyz; n += vec3(q.x*2.-1., 0., q.y*2.-1.)*w.y; r += q.z*w.y; } if (w.z > .02) { q = texture2D(t,p.xy).xyz; n += vec3(q.x*2.-1., q.y*2.-1., 0.)*w.z; r += q.z*w.z; } return vec4(n, r); }
      vec3 pDn; float pTone, pCav, pRgh, pMac, pCurv, pWet, pIn, pTopM, pPud;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 pn = normalize(vPN), w = pow(abs(pn), vec3(6.)); w /= w.x+w.y+w.z; w = max(w - .02, 0.); w /= w.x+w.y+w.z; vec3 P = vPP*uScale;
          vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w, sign(pn)); vec3 big = tri(tA, P*.173+.37, w); pDn = n.xyz; pRgh = n.w; pTopM = 0.; pIn = 0.; pPud = 0.;
          float ml = dot(uMean, LU), bl = dot(big, LU)/ml; pMac = clamp(bl*.5, 0., 1.); a *= mix(1., clamp(bl, .4, 1.9), .45); // large scale variation hides the tiling
          { vec2 uq = w.x > w.y && w.x > w.z ? vPP.zy : w.y > w.z ? vPP.xz : vPP.xy; vec3 gx = dFdx(vPP), gy = dFdy(vPP); float tx = max(length(gx), length(gy))*uScale*4300.; if (uFine > .5 && tx < 2.5) { float fk = smoothstep(2.5,.8,tx); vec2 fu = uq*uScale*4.3+.41; float fl = dot(textureLod(tA, fu, 0.).rgb, LU)/ml; vec3 fn = textureLod(tN, fu, 0.).xyz*2.-1.; a *= mix(1., clamp(.35+.65*fl,.5,1.6), fk*.7); pDn += (w.x > w.y && w.x > w.z ? vec3(0.,fn.y,fn.x) : w.y > w.z ? vec3(fn.x,0.,fn.y) : vec3(fn.xy,0.))*fk*.5; } }
          float lm = dot(a, LU)/ml; pTone = clamp(lm*.5, 0., 1.); pCav = smoothstep(.12, .85, lm);
          vec3 tint = mix(vec3(pow(max(lm,.02), uContrast)), a/uMean, .3), own = a * mix(1., pow(max(lm,.05), uContrast-1.), step(.01, abs(uContrast-1.)));
          diffuseColor.rgb = mix(diffuseColor.rgb * tint, diffuseColor.rgb * own * 1.35, uNative);
          { vec3 cx = dFdx(-vViewPosition), cy = dFdy(-vViewPosition); pCurv = dot(dFdx(vNormal),cx)/max(dot(cx,cx),1e-9) + dot(dFdy(vNormal),cy)/max(dot(cy,cy),1e-9); pCurv = clamp(pCurv, -60., 60.); if (!(abs(pCurv) <= 60.)) pCurv = 0.;
            diffuseColor.rgb *= 1. - .4*smoothstep(2.,26.,-pCurv); ${world ? '' : 'float wr = uRubK * smoothstep(5.,34.,pCurv) * smoothstep(.35,.62, pTone + (pMac-.5)*.3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*2.2 + .03, wr*.7); pRgh = mix(pRgh, .34, wr*.6);'} }
          ${top ? `{ vec3 ta = tri(tTopA, P*1.7, w); vec4 tn = triN(tTopN, P*1.7, w, sign(pn)); float tl = dot(ta,LU)/dot(uTopMean,LU); pTopM = smoothstep(.42,.72, pn.y + (tl*.5-.5)*.5 + (bl*.5-.5)*.9 - (lm*.5-.5)*.35) * uTopAmt; diffuseColor.rgb = mix(diffuseColor.rgb, uTopColor*mix(vec3(tl),ta/uTopMean,.5), pTopM); pDn = mix(pDn, tn.xyz, pTopM); pRgh = mix(pRgh, tn.w, pTopM); }` : ''}
          ${world ? `// Rain: soaked surfaces go dark and glossy, level ground collects standing water.
          pWet = uRain*uWetK*(.45+.55*smoothstep(-.3,.6,pn.y)); { float lev = smoothstep(.93,.995,pn.y); vec3 pq = tri(tA, vec3(vPP.x*.043+.2, 0., vPP.z*.043), vec3(0.,1.,0.)); pPud = lev*uWetK*smoothstep(.5,.72, uRain*.6 + (.5-dot(pq,LU)/ml*.5)*.7 + (.5-lm*.5)*.25); }
          diffuseColor.rgb *= mix(1., .55, pWet)*mix(1., .5, pPud);` : `pWet = uFilmK*(.4+.6*(1.-pCav))*(.4+.6*pMac);`}
          ${gore ? `// Wounds: ragged holes in the hide, wet muscle inside, bone where they are deep. The hide around them is soaked.
          { float best = 9., rad = 0.; for (int i = 0; i < ${WOUNDS}; i++) if (uW[i].w > 0.) { float q = length(vPP - uW[i].xyz)/uW[i].w; if (q < best) { best = q; rad = uW[i].w; } }
            float rag = (lm*.5-.5)*.55 + (bl*.5-.5)*.5; float q = best + rag; pIn = smoothstep(.72,.62,q); float soak = max(smoothstep(1.9,.7,q), uBlood*smoothstep(.75,.2, pTone*.6+pMac*.7-uBlood*.45));
            vec3 bc = vec3(.055,.0035,.0025); diffuseColor.rgb = mix(diffuseColor.rgb, bc*(.5+lm*.5), soak*.88); pWet = max(pWet, soak*.75);
            if (pIn > .003) { vec3 F = vPP*2.1; vec3 fc = tri(tIn, F, w); vec4 fn = triN(tInN, F, w, vec3(1.)); vec3 inC = fc*vec3(1.15,.8,.75)*mix(1.,.28,smoothstep(.45,0.,q)); float bn = smoothstep(.07,.14,rad)*smoothstep(.34,.2,q+(dot(fc,LU)-.06)*2.5); inC = mix(inC, tri(tBone, vPP*3., w)*vec3(.95,.62,.5), bn*.85); inC *= mix(.25,1.,smoothstep(.72,.5,q)); diffuseColor.rgb = mix(diffuseColor.rgb, inC, pIn); pDn = mix(pDn, fn.xyz*1.6, pIn); pRgh = mix(pRgh, .32, pIn); pWet = mix(pWet, .95, pIn); pCav = mix(pCav, .7, pIn); } }` : ''}
          if (uDissolve > 0.) { if (pTone*1.2 < uDissolve*1.2-.05) discard; } }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(pRgh * roughnessFactor / .85, .06, 1.); roughnessFactor = mix(roughnessFactor, min(roughnessFactor, ${world ? '.42' : '.26'}), pWet*.75); roughnessFactor = mix(roughnessFactor, .05, pPud); { vec3 nx = dFdx(pDn), ny = dFdy(pDn); roughnessFactor = sqrt(min(1., roughnessFactor*roughnessFactor + min(.3, (dot(nx,nx)+dot(ny,ny))*.6*uBump*(1.-pPud)))); } // detail finer than a pixel becomes roughness, not sparkle`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n metalnessFactor *= 1. - max(pTopM, pIn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 dv = ${world ? 'mat3(viewMatrix)' : 'vPM'} * pDn; ${world ? 'dv *= 1.-pPud*.93;' : ''} normal = normalize(normal + (dv - normal*dot(dv,normal)) * uBump); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cr = pow(1.-pCav, 2.); float pl = 1. - uPulse*.5*(1.+sin(uTime*2.6 + vPP.y*1.7 + vPP.x)); totalEmissiveRadiance += uGlowColor * uGlow * cr * 3.2 * pl;
          totalEmissiveRadiance += mix(vec3(1.,.1,.01), vec3(1.,.55,.16), uHeat) * uHeat * (cr*2.6 + .06*uHeat*uHeat);
          if (uDissolve > 0.) totalEmissiveRadiance += vec3(1.,.25,.04)*4.*smoothstep(.08,0.,pTone*1.2-(uDissolve*1.2-.05)); }`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float nv = saturate(dot(normal,V)); outgoingLight *= mix(1., .35+.65*pCav, .55*(1.-pPud));
          float side = smoothstep(-.35,.75,dot(normal,normalize(mat3(viewMatrix)*uSunDir))), upw = (transpose(mat3(viewMatrix))*normal).y; outgoingLight += uRimColor*uRim*uRimPower*pow(1.-nv,4.)*side*(.05+diffuseColor.rgb)*${world ? '.35' : '1.1'}*pCav;
          if (uEdge > .001) { float dk = smoothstep(3.,24.,length(vViewPosition)); outgoingLight += uRimColor*uEdge*pow(1.-nv, mix(3.,1.5,dk))*smoothstep(-.6,.5,upw+side*.5)*(.34+.62*dk) + diffuseColor.rgb*uEdge*(.18+.5*dk); outgoingLight += vec3(1.,.2,.022)*uHeat*(pow(1.-nv, mix(4.5,2.4,dk))*mix(.8,1.15,dk) + .012*dk + mix(.3,.4,dk)*pow(1.-pCav,2.)); }
          outgoingLight = mix(outgoingLight, outgoingLight*2.2 + vec3(.5,.34,.24)*(.15+pTone)*(.4+.6*nv), uFlash*mix(.35,1.,smoothstep(2.,9.,length(vViewPosition)))); }
        #include <opaque_fragment>
        #ifdef OPAQUE
          if (uEdge > .001) gl_FragColor.a = .2;
        #endif`);
  };
  return mat;
}
/** Clone a material with its own live uniforms (per-enemy flash, heat, wounds). Shares textures and the compiled program. */
export function clonePainted(mat) {
  const ud = mat.userData, src = ud.u, u = {}; mat.userData = {}; const m = mat.clone(); mat.userData = ud; // clone() would JSON-copy the textures in userData
  for (const k in src) { const v = src[k].value; u[k] = { value: Array.isArray(v) ? v.map((q) => q.clone().set(0, 0, 0, 0)) : v?.isColor ? v.clone() : v }; }
  m.customProgramCacheKey = mat.customProgramCacheKey; const obc = mat.onBeforeCompile; m.userData = { ...mat.userData, u };
  m.onBeforeCompile = (s, r) => { obc(s, r); Object.assign(s.uniforms, u); }; return m;
}
/** Unlit HDR glow material: eyes, cores, molten metal. intensity > 1 blooms. */
export const glowMat = (color, intensity = 3, opts = {}) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...opts }); m.toneMapped = false; return m; };
