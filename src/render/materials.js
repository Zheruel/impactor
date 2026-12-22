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
  uFine: { value: 1 }, // 0 skips the close-up detail layer (weak laptops)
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
 *  film: 0..1 wet film (blood, slime, sweat) that catches light in glints. wear: 0..1 rubbed-bright convex edges on moving things. Both default by tex.
 *  opts: extra MeshStandardMaterial parameters.
 * Per-material live uniforms at mat.userData.u: uFlash (0..1 white-hot hit flash), uHeat (0..1 heats crevices to orange), uDissolve (0..1 burns away), uGlow (crack glow amount), uGlowColor, uFilmK, uRubK.
 * uEdge > 0 marks a creature: it gets a back light that grows with distance, and its alpha tells the post stack to keep it sharp and separate it from the background.
 */
const FILM = { flesh: 0.8, scales: 0.5, metal: 0.12, bone: 0.12 }, WEAR = { metal: 1, stone: 0.6, bone: 0.35, bark: 0.25 };
export function painted({ tex = 'stone', color = 0xffffff, rough = 0.85, metal = 0, scale = 0.35, space = 'world', bump = 1, contrast = 1, rim = 0.6, vertexColors = true, top = null, glow = null, film = FILM[tex] ?? 0, wear = WEAR[tex] ?? 0, opts = {} } = {}) {
  const T = getTextures();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors, ...opts });
  const u = {
    tP: { value: T[tex] }, uScale: { value: scale }, uBump: { value: bump }, uContrast: { value: contrast }, uRim: { value: rim }, uFilmK: { value: film }, uRubK: { value: wear },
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
      uniform sampler2D tP; uniform float uFine, uFilmK, uRubK, uEdge, uScale, uBump, uContrast, uRim, uFlash, uHeat, uDissolve, uGlow, uPulse, uTime, uRimPower; uniform vec3 uGlowColor, uRimColor, uSunDir;
      ${top ? 'uniform sampler2D tTop; uniform vec3 uTopColor; uniform float uTopAmt;' : ''}
      vec4 triS(sampler2D t, vec3 p, vec3 n, vec3 w, out vec3 dn){ vec4 a=texture2D(t,p.zy), b=texture2D(t,p.xz), c=texture2D(t,p.xy);
        vec2 na=a.xy*2.-1., nb=b.xy*2.-1., nc=c.xy*2.-1.; dn = vec3(0.,na.y,na.x)*w.x + vec3(nb.x,0.,nb.y)*w.y + vec3(nc.x,nc.y,0.)*w.z; return a*w.x+b*w.y+c*w.z; }
      vec3 pDn; float pTone, pCav, pTopM, pMac, pCurv;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 pn = normalize(vPN); vec3 w = pow(abs(pn), vec3(5.)); w /= w.x+w.y+w.z; vec4 t = triS(tP, vPP*uScale, pn, w, pDn); vec3 d2; vec4 big = triS(tP, vPP*uScale*.23+.37, pn, w, d2);
          // Broad weathering that never lines up with the tiles: one skewed, very large sample steers value, wear and gloss.
          pMac = smoothstep(.28,.72, texture2D(tP, vec2(vPP.x*.83+vPP.y*.61-vPP.z*.29, vPP.z*.91+vPP.y*.47+vPP.x*.35)*uScale*.061+.19).b);
          pTone = mix(t.b, big.b, .22+.3*pMac); pCav = t.a; pDn += d2*.6;
          // Close up: a finer layer of the same surface, only where its texels are large enough to see.
          { vec2 uq = w.x > w.y && w.x > w.z ? vPP.zy : w.y > w.z ? vPP.xz : vPP.xy; vec3 gx = dFdx(vPP)*uScale*4.7, gy = dFdy(vPP)*uScale*4.7; float tx = max(length(gx), length(gy))*1024.; if (uFine > .5 && tx < 3.) { vec2 qx = w.x > w.y && w.x > w.z ? gx.zy : w.y > w.z ? gx.xz : gx.xy, qy = w.x > w.y && w.x > w.z ? gy.zy : w.y > w.z ? gy.xz : gy.xy; vec4 fd = textureGrad(tP, uq*uScale*4.7+.41, qx, qy); float fk = smoothstep(3.,1.,tx); vec2 fn = (fd.xy*2.-1.)*.55*fk; pDn += w.x > w.y && w.x > w.z ? vec3(0.,fn.y,fn.x) : w.y > w.z ? vec3(fn.x,0.,fn.y) : vec3(fn.x,fn.y,0.); pTone += (fd.b-.5)*.34*fk; pCav *= mix(1., .55+.45*fd.a, fk); } }
          float k = 1. + (pTone - .5) * 1.7 * uContrast; diffuseColor.rgb *= max(k, .05) * mix(1., .45 + .7*pCav, .7*min(uContrast,1.2)) * (.74+.46*pMac);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.18,.98,.8), smoothstep(.45,.8,pTone)*.5); pTopM = 0.;
          // Curvature of the form (1/m): hollows collect grime, exposed edges are rubbed bright in broken patches.
          { vec3 cx = dFdx(-vViewPosition), cy = dFdy(-vViewPosition); pCurv = dot(dFdx(vNormal),cx)/max(dot(cx,cx),1e-9) + dot(dFdy(vNormal),cy)/max(dot(cy,cy),1e-9); pCurv = clamp(pCurv, -60., 60.); if (!(abs(pCurv) <= 60.)) pCurv = 0.;
            diffuseColor.rgb *= 1. - .45*smoothstep(2.,26.,-pCurv); float wr = ${world ? '0.' : 'uRubK * smoothstep(5.,34.,pCurv) * smoothstep(.42,.66, pTone + (pMac-.5)*.3)'}; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.7 + .035, wr*.75); pCav = mix(pCav, 1., wr*.5); }
          ${top ? `vec3 d3; vec4 m = triS(tTop, vPP*uScale*1.6, pn, w, d3); pTopM = smoothstep(.35,.75, pn.y + (m.b-.5)*.9 + (big.b-.5)*.8) * uTopAmt; diffuseColor.rgb = mix(diffuseColor.rgb, uTopColor*(.35+1.3*m.b), pTopM); pDn = mix(pDn, d3, pTopM);` : ''}
          if (uDissolve > 0.) { float dz = pTone*.6 + pCav*.4; if (dz < uDissolve*1.15-.05) discard; } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (.74 + .42*pCav) + (.5-pTone)*.3 + (.5-pMac)*.22, .1, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 dv = ${world ? 'mat3(viewMatrix)' : 'vPM'} * pDn; normal = normalize(normal + (dv - normal*dot(dv,normal)) * uBump); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float cr = pow(1.-pCav, 2.2); float pl = 1. - uPulse*.5*(1.+sin(uTime*2.6 + vPP.y*1.7 + vPP.x)); totalEmissiveRadiance += uGlowColor * uGlow * cr * 3.2 * pl;
          totalEmissiveRadiance += mix(vec3(1.,.12,.01), vec3(1.,.62,.2), uHeat) * uHeat * (cr*3.2 + .1*uHeat*uHeat);
          if (uDissolve > 0.) { float dz = pTone*.6+pCav*.4 - (uDissolve*1.15-.05); totalEmissiveRadiance += vec3(1.,.3,.05)*5.*smoothstep(.1,0.,dz); } }`)
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float nv = saturate(dot(normal,V)), fr = pow(1.-nv, 3.2); vec3 L = normalize(mat3(viewMatrix)*uSunDir); float side = smoothstep(${world ? '.05,.9' : '-.35,.75'},dot(normal,L));
          // Reflections: sky above, ground below, the glow of the eclipse between them. Follows the mood because it reads the hemisphere light.
          vec3 Nf = normalize(mix(normal, normalize(vNormal)*(gl_FrontFacing ? 1. : -1.), .5*uFilmK)), Rw = transpose(mat3(viewMatrix))*reflect(-V, Nf); float nf = saturate(dot(Nf,V));
          float wet = uFilmK * (.35 + .65*smoothstep(.62,.25,pCav)) * (.35+.65*pMac), rg = mix(roughnessFactor, .2, wet); vec3 sky = vec3(.1), gnd = vec3(.03);
          #if NUM_HEMI_LIGHTS > 0
            sky = hemisphereLights[0].skyColor*.3; gnd = hemisphereLights[0].groundColor*.12;
          #endif
          vec3 env = mix(gnd, sky, smoothstep(-.35,.55,Rw.y)) + uRimColor*(.25+.75*uRimPower)*pow(saturate(dot(Rw,uSunDir)), mix(42.,3.,rg))*mix(1.5,.35,rg);
          vec3 F0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor); vec3 Fe = F0 + (max(vec3(1.-rg),F0)-F0)*pow(1.-nf,5.); outgoingLight += env * Fe * (.3+.7*pCav) * ${world ? '.6' : '1.25'};
          #if NUM_DIR_LIGHTS > 0
            if (wet > .02) { float litK = min(1., dot(reflectedLight.directDiffuse, vec3(4.))) * smoothstep(18.,5.,length(vViewPosition)); for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 ld = directionalLights[i].direction; float nh = saturate(dot(Nf, normalize(ld+V))); outgoingLight += directionalLights[i].color * (pow(nh,150.)*.34 + pow(nh,24.)*.03) * saturate(dot(Nf,ld)*3.) * wet * litK; } }
          #endif
          ${world ? 'outgoingLight += uRimColor * diffuseColor.rgb * uRim * uRimPower * fr * side * 2.6 * (.45+.9*pTone) * (1.-pTopM*.4);' : `outgoingLight += uRimColor * uRim * uRimPower * fr * (.08 + 1.7*side) * (.45+.9*pTone) * (.3+.7*pCav) * (1.-pTopM*.4);
          if (uEdge > .001) { float dk = smoothstep(4.,26.,length(vViewPosition)); float upw = (transpose(mat3(viewMatrix))*normal).y; vec3 back = mix(uRimColor/max(max(uRimColor.r,max(uRimColor.g,uRimColor.b)),.05), vec3(1.,.9,.76), .72); outgoingLight += back * uEdge * pow(1.-nv, mix(3.2,1.7,dk)) * smoothstep(-.35,.7,upw+side*.5) * (.35+1.1*pTone) * mix(.75,1.1,dk) + diffuseColor.rgb * uEdge * (.1 + .9*dk); }`}
          // Hit flash. It keeps the form, and a giant that fills the view must not white out the screen.
          outgoingLight = mix(outgoingLight, vec3(2.4,1.5,.9)*(.3+.95*pTone)*(.45+.55*nv), uFlash*mix(.3,1.,smoothstep(2.,9.,length(vViewPosition)))); }
        #include <opaque_fragment>
        #ifdef OPAQUE
          if (uEdge > .001) gl_FragColor.a = .2;
        #endif`);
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
