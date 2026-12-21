// The look of the game: painted triplanar materials, atmospheric fog and shared light constants.
import * as THREE from 'three';
import { getTextures } from './textures.js';

/** World direction TOWARD the eclipse. It hangs dead ahead (-Z) for the whole level, so everything is backlit. */
export const SUN_DIR = new THREE.Vector3(0.1, 0.27, -1).normalize();
export const PAL = {
  blood: 0xc3140a, ember: 0xff5a14, gold: 0xffb545, ink: 0x0b0607, stone: 0x4a3a38, bone: 0xd8bd8e, lava: 0xff4a08,
  parry: 0x35ffe0, // reserved: ONLY things the player can parry use this colour
};
/** Uniforms shared by every painted material. */
export const G = {
  uTime: { value: 0 }, uRimColor: { value: new THREE.Color(1.0, 0.27, 0.07) }, uRimPower: { value: 1.0 },
  uSunDir: { value: SUN_DIR },
};

const glv = (v) => `vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
let patched = false;
/** Replaces three's fog with height fog that burns toward the eclipse. Runs once, before any material compiles. */
export function patchFog() {
  if (patched) return; patched = true; const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogRel;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogRel = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying vec3 vFogRel;
    #ifdef FOG_EXP2
      uniform float fogDensity;
    #else
      uniform float fogNear; uniform float fogFar;
    #endif
    vec4 atmoFog(vec3 rel){ float d = length(rel); vec3 v = rel / max(d, .001); float h = cameraPosition.y + rel.y;
      #ifdef FOG_EXP2
        float dens = fogDensity;
      #else
        float dens = 1. / fogFar;
      #endif
      float low = exp(-max(h, 0.) * .11); float f = 1. - exp(-pow(d * dens * (.62 + .75 * low), 1.35));
      float s = max(dot(v, ${glv(SUN_DIR)}), 0.); vec3 c = fogColor * (.55 + .5 * low) + fogColor * vec3(1.9, 1.5, 1.2) * pow(s, 5.) * .7 + (fogColor * 1.6 + vec3(.5, .2, .06)) * pow(s, 28.) * .6;
      return vec4(c, clamp(f, 0., 1.)); }
  #endif`;
  C.fog_fragment = '#ifdef USE_FOG\n { vec4 af = atmoFog(vFogRel); gl_FragColor.rgb = mix(gl_FragColor.rgb, af.rgb, af.a); }\n#endif';
}

/**
 * painted({...}) -> MeshStandardMaterial with triplanar painted detail. The base material for everything solid.
 *  tex: 'stone'|'scales'|'bone'|'metal'|'bark'|'moss'|'flesh'|'dirt'
 *  color, rough, metal: base values. vertexColors defaults true (Sculpt/parts geometry carries colors); set false for plain geometry.
 *  scale: texture repeats per metre. space: 'world' (static level) | 'object' (anything that moves, skinned or not).
 *  bump: normal strength. contrast: how strongly the painted tone modulates colour.
 *  rim: eclipse rim-light strength. top: optional { color, tex, amount } layer on up-facing surfaces (moss, ash).
 *  glow: optional crack glow { color, amount, pulse } emitted from texture crevices (magma cracks).
 *  opts: extra MeshStandardMaterial parameters.
 * Per-material live uniforms at mat.userData.u: uFlash (0..1 white-hot hit flash), uHeat (0..1 heats crevices to orange), uDissolve (0..1 burns away), uGlow (crack glow amount), uGlowColor.
 */
export function painted({ tex = 'stone', color = 0xffffff, rough = 0.85, metal = 0, scale = 0.35, space = 'world', bump = 1, contrast = 1, rim = 0.6, vertexColors = true, top = null, glow = null, opts = {} } = {}) {
  const T = getTextures();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors, ...opts });
  const u = {
    tP: { value: T[tex] }, uScale: { value: scale }, uBump: { value: bump }, uContrast: { value: contrast }, uRim: { value: rim },
    uEdge: { value: 0 }, uFlash: { value: 0 }, uHeat: { value: 0 }, uDissolve: { value: 0 }, uGlow: { value: glow?.amount ?? 0 }, uGlowColor: { value: new THREE.Color(glow?.color ?? 0xff5010) }, uPulse: { value: glow?.pulse ?? 0 },
    tTop: { value: top ? T[top.tex || 'moss'] : null }, uTopColor: { value: new THREE.Color(top?.color ?? 0) }, uTopAmt: { value: top?.amount ?? 0 },
  };
  mat.userData.u = u;
  const world = space === 'world';
  mat.customProgramCacheKey = () => `painted-${world}-${!!top}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vPP; varying vec3 vPN; ${world ? '' : 'varying mat3 vPM;'}`)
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
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPP; varying vec3 vPN; ${world ? '' : 'varying mat3 vPM;'}
      uniform sampler2D tP; uniform float uEdge, uScale, uBump, uContrast, uRim, uFlash, uHeat, uDissolve, uGlow, uPulse, uTime, uRimPower; uniform vec3 uGlowColor, uRimColor, uSunDir;
      ${top ? 'uniform sampler2D tTop; uniform vec3 uTopColor; uniform float uTopAmt;' : ''}
      vec4 triS(sampler2D t, vec3 p, vec3 n, vec3 w, out vec3 dn){ vec4 a=texture2D(t,p.zy), b=texture2D(t,p.xz), c=texture2D(t,p.xy);
        vec2 na=a.xy*2.-1., nb=b.xy*2.-1., nc=c.xy*2.-1.; dn = vec3(0.,na.y,na.x)*w.x + vec3(nb.x,0.,nb.y)*w.y + vec3(nc.x,nc.y,0.)*w.z; return a*w.x+b*w.y+c*w.z; }
      vec3 pDn; float pTone, pCav, pTopM;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 pn = normalize(vPN); vec3 w = pow(abs(pn), vec3(5.)); w /= w.x+w.y+w.z; vec4 t = triS(tP, vPP*uScale, pn, w, pDn); vec3 d2; vec4 big = triS(tP, vPP*uScale*.23+.37, pn, w, d2);
          pTone = mix(t.b, big.b, .35); pCav = t.a; pDn += d2*.6; float k = 1. + (pTone - .5) * 1.7 * uContrast; diffuseColor.rgb *= max(k, .05) * mix(1., .45 + .7*pCav, .7*min(uContrast,1.2)); 
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.18,.98,.8), smoothstep(.45,.8,pTone)*.5); pTopM = 0.;
          ${top ? `vec3 d3; vec4 m = triS(tTop, vPP*uScale*1.6, pn, w, d3); pTopM = smoothstep(.35,.75, pn.y + (m.b-.5)*.9 + (big.b-.5)*.8) * uTopAmt; diffuseColor.rgb = mix(diffuseColor.rgb, uTopColor*(.35+1.3*m.b), pTopM); pDn = mix(pDn, d3, pTopM);` : ''}
          if (uDissolve > 0.) { float dz = pTone*.6 + pCav*.4; if (dz < uDissolve*1.15-.05) discard; } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (.62 + .6*pCav) + (pTone-.5)*.18, .06, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 dv = ${world ? 'mat3(viewMatrix)' : 'vPM'} * pDn; normal = normalize(normal + (dv - normal*dot(dv,normal)) * uBump); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cr = pow(1.-pCav, 2.2); float pl = 1. - uPulse*.5*(1.+sin(uTime*2.6 + vPP.y*1.7 + vPP.x)); totalEmissiveRadiance += uGlowColor * uGlow * cr * 3.2 * pl;
          totalEmissiveRadiance += mix(vec3(1.,.12,.01), vec3(1.,.62,.2), uHeat) * uHeat * (cr*3.2 + .1*uHeat*uHeat);
          if (uDissolve > 0.) { float dz = pTone*.6+pCav*.4 - (uDissolve*1.15-.05); totalEmissiveRadiance += vec3(1.,.3,.05)*5.*smoothstep(.1,0.,dz); } }`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float fr = pow(1.-saturate(dot(normal,V)), 3.2); vec3 L = normalize(mat3(viewMatrix)*uSunDir); float side = smoothstep(-.35,.75,dot(normal,L));
          outgoingLight += uRimColor * uRim * uRimPower * fr * (.12 + 1.9*side) * (.45+.9*pTone) * (1.-pTopM*.4); outgoingLight += vec3(1.,.46,.17) * uEdge * pow(1.-saturate(dot(normal,V)), 1.8) * (.6+.8*pTone); outgoingLight = mix(outgoingLight, vec3(2.4,1.5,.9), uFlash); }
        #include <opaque_fragment>`);
  };
  return mat;
}
/** Clone a painted material with its own live uniforms (for per-enemy flash/heat/dissolve). Shares the compiled program. */
export function clonePainted(mat) {
  const ud = mat.userData, src = ud.u, u = {}; mat.userData = {}; const m = mat.clone(); mat.userData = ud; // clone() would JSON-copy the textures in userData
  for (const k in src) { const v = src[k].value; u[k] = { value: v?.isColor ? v.clone() : v }; }
  m.customProgramCacheKey = mat.customProgramCacheKey; const obc = mat.onBeforeCompile; m.userData = { ...mat.userData, u };
  m.onBeforeCompile = (s, r) => { obc(s, r); Object.assign(s.uniforms, u); }; return m;
}
/** Unlit HDR glow material: eyes, cores, molten metal. intensity > 1 blooms. */
export const glowMat = (color, intensity = 3, opts = {}) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...opts }); m.toneMapped = false; return m; };
