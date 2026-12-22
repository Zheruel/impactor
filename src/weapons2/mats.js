// Close-up materials for things held in front of the camera. One shader family ("gear") with five surfaces: metal, wood, leather, fossil, skin.
// All share: scanned detail, a baked occlusion volume, wear on machined edges, wet and drying blood, rain film and beads. See Assembly in hard.js for the attributes.
import * as THREE from 'three';
import { surface } from '../render/surfaces.js';
import { G } from '../render/materials.js';
import { detailTexture, engraving } from './tex.js';
/** Live state shared by every viewmodel material. fresh / dry = blood on the hands, gun and shield; wet = rain film. */
export const LIVE = { uFresh: { value: 0 }, uDry: { value: 0 }, uWet: { value: 0 }, uAmb: { value: 1 } };
const SCAN = { metal: 'iron', wood: 'rust', leather: 'skin', fossil: 'rock', skin: 'skin' }, SCALE = { metal: 3.4, wood: 3, leather: 7, fossil: 3.2, skin: 7.5 }, BUMP = { metal: 0.42, wood: 0, leather: 0.9, fossil: 0.75, skin: 0.55 };
const empty3 = () => { const t = new THREE.Data3DTexture(new Uint8Array([115, 115]), 1, 1, 1); t.format = THREE.RGFormat; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
let none = null;

const HEAD = /* glsl */`varying vec3 vPP, vPN; varying mat3 vPM; varying vec4 vAux;
  uniform sampler2D tA, tN, tD, tE; uniform sampler3D tO; uniform vec3 uMean, uOlo, uOinv; uniform vec4 uEng, uSoot, uBloodDir; uniform float uScale, uBump, uFresh, uDry, uWet, uBloodK, uTime, uAoK;
  #ifdef VOLN
    uniform sampler3D tV; uniform vec3 uVlo, uVinv; uniform float uVflip;
  #endif
  #ifdef RELIEF
    uniform sampler2D tR; uniform vec4 uRel;
  #endif
  const vec3 LU = vec3(.3,.55,.15); float gAO, gSpecAO, gWrap;
  vec3 tri(sampler2D t, vec3 p, vec3 w){ vec3 c = vec3(0.); if (w.x > .02) c += texture2D(t,p.zy).rgb*w.x; if (w.y > .02) c += texture2D(t,p.xz).rgb*w.y; if (w.z > .02) c += texture2D(t,p.xy).rgb*w.z; return c; }
  vec4 tri4(sampler2D t, vec3 p, vec3 w){ vec4 c = vec4(0.); if (w.x > .02) c += texture2D(t,p.zy)*w.x; if (w.y > .02) c += texture2D(t,p.xz)*w.y; if (w.z > .02) c += texture2D(t,p.xy)*w.z; return c; }
  vec4 triN(sampler2D t, vec3 p, vec3 w){ vec3 n = vec3(0.); float r = 0.; vec3 q; if (w.x > .02) { q = texture2D(t,p.zy).xyz; n += vec3(0., q.y*2.-1., q.x*2.-1.)*w.x; r += q.z*w.x; } if (w.y > .02) { q = texture2D(t,p.xz).xyz; n += vec3(q.x*2.-1., 0., q.y*2.-1.)*w.y; r += q.z*w.y; } if (w.z > .02) { q = texture2D(t,p.xy).xyz; n += vec3(q.x*2.-1., q.y*2.-1., 0.)*w.z; r += q.z*w.z; } return vec4(n, r); }
  /** Bump from a scalar height in metres, using screen derivatives. */
  vec3 bumpH(vec3 n, float h){ vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); vec3 g = sign(det)*(dFdx(h)*r1 + dFdy(h)*r2); return normalize(abs(det)*n - g); }`;

// Each surface fills: col, rgh, met, dn (object-space normal offset), hgt (bump height, metres).
const SURF = {
  metal: /* glsl */`
    float brass = step(.5, vAux.w)*step(vAux.w, 1.5), eng = step(2.5, vAux.w)*step(vAux.w, 3.5), bright = step(1.5, vAux.w)*step(vAux.w, 2.5), hole = step(3.5, vAux.w);
    vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w), nf = triN(tN, P*2.7+.4, w); float lm = dot(a,LU)/dot(uMean,LU); vec4 d1 = tri4(tD, vPP*6.1, w), d2 = tri4(tD, vPP*2.1+.37, w), d3 = tri4(tD, vPP*14.3+.2, w); dn = (n.xyz*.55 + nf.xyz*.5)*mix(1.,.3,bright)*mix(1.,.5,brass);
    float mott = d2.g*.6 + d1.g*.4, open = 1.-smoothstep(.47,.62,occ), dirt = smoothstep(.5,.74, occ + (d1.b-.5)*.22 + (mott-.5)*.3);
    // Edges: a hairline of thinned oxide everywhere, bare steel only where hands and holsters reach, broken up by the grain.
    float ln = smoothstep(.35,1.,vAux.z), gate = smoothstep(.5,.7, mott + (d3.g-.5)*.35 + (open-.6)*.22), wear = ln*gate*(.45+.55*smoothstep(.35,.6,d1.b)), thin = ln*(.3+.4*open)*(.6+.8*d3.g);
    float rub = smoothstep(.55,.78, mott + (d1.b-.5)*.2 + (open-.6)*.15)*(1.-dirt); float scr = max(d1.r*smoothstep(.45,.62,d2.g), d3.r*.5*smoothstep(.5,.7,d1.g));
    vec3 bare = mix(vec3(.33,.315,.29), vec3(.46,.31,.13), brass); col = diffuseColor.rgb*(.55+.45*lm)*(.62+.8*mott); col *= mix(mix(vec3(.9,.98,1.1), vec3(1.16,1.,.84), smoothstep(.35,.65,d2.g+(d3.g-.5)*.2)), vec3(1.), max(brass,bright));
    col = mix(col, mix(vec3(.105,.093,.08), bare*.8, max(brass, bright)), clamp(rub*.5 + thin, 0., .85)); col = mix(col, bare, clamp(wear*.85 + scr*(.38+.3*bright), 0., 1.));
    met = vAux.x; rgh = vAux.y + (.5-mott)*.42 + (d3.b-.5)*.12 + (1.-lm)*.06; rgh = mix(rgh, .3+.14*d1.b, wear*.7); rgh += scr*.1;
    { float smg = tri4(tD, vPP*3.3+.71, w).g; rgh = mix(rgh, rgh*.55, smoothstep(.54,.68,smg)*(1.-dirt)*.75); } // oily hand marks
    float rust = smoothstep(.54,.72, dirt*.5 + (.5-d2.g)*.8 + d1.b*.34) * (1.-brass) * (1.-bright*.6) * (1.-wear); vec3 rc = mix(vec3(.028,.014,.0085), vec3(.095,.04,.016), d3.b); col = mix(col, rc, rust*.7); met = mix(met, .1, rust*.8); rgh = mix(rgh, .84, rust); dn *= 1.+rust*1.2;
    if (brass > .5) { float tar = smoothstep(.62,.36, mott + (d3.g-.5)*.4); col = mix(col, vec3(.055,.036,.016), tar*.75*(1.-wear)); rgh = mix(rgh, .62, tar*.7); }
    col = mix(col, mix(vec3(.013,.0105,.0085), vec3(.017,.022,.015), brass), dirt*.88); met *= 1.-dirt*.85; rgh = mix(rgh, .72, dirt*.8); // packed grease
    if (eng > .5 && w.x > .8) { vec2 uv = (vec2(-vPP.z, vPP.y)-uEng.xy)/uEng.zw; float fl = vPP.x < 0. ? -1. : 1.; if (fl < 0.) uv.x = 1.-uv.x; if (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) { vec4 e = texture2D(tE, uv); vec2 en = e.xy*2.-1.; float keep = 1.-.72*smoothstep(.5,.7, d2.g*.75+d1.g*.25); dn = dn*.5 + vec3(0., en.y, -en.x*fl)*2.6*keep; float ink = (1.-e.z)*(.3+.7*keep); col = mix(col, vec3(.2,.185,.16)*(.6+.8*mott), e.z*.62*(1.-dirt)*(.45+.55*d1.g)); col = mix(col, vec3(.009,.0075,.006), ink*.93); rgh = mix(mix(rgh,.4,.4), .85, ink); met *= 1.-ink*.8; } }
    if (hole > .5) { col = vec3(.006); met = 0.; rgh = .95; dn = vec3(0.); }
    { float s = smoothstep(uSoot.x, uSoot.y, -vPP.z + (mott-.5)*.12); col = mix(col, vec3(.012,.011,.0105)*(.6+d1.b), s*uSoot.z*(1.-wear*.6)); rgh = mix(rgh, .82, s*uSoot.z*.75); met = mix(met, .3, s*uSoot.z*.8); }`,
  wood: /* glsl */`
    vec3 gd = vAux.w > .5 ? normalize(vec3(0.,.92,.4)) : vec3(0.,0.,1.); float al = dot(vPP, gd); vec3 cr = vPP - gd*al; float cy = vAux.w > .5 ? dot(cr, normalize(vec3(0.,-.4,.92))) : cr.y; vec2 q = vec2(cr.x, cy);
    float wob = texture2D(tD, vec2(al*1.3, q.x*2.+q.y*3.)).g - .5; float rr = length(q - vec2(.03,.046)) + wob*.012; float ring = sin(rr*1150.)*.5+.5; ring = ring*ring;
    float f1 = texture2D(tD, vec2(q.x*9.+q.y*7.3+wob*.05, al*.42)).g, f2 = texture2D(tD, vec2(q.x*31.+q.y*26., al*1.1+.3)).b; vec4 d1 = tri4(tD, vPP*5.3, w), d2 = tri4(tD, vPP*2.2+.2, w);
    vec3 dk = vec3(.017,.0088,.0052), md = vec3(.062,.029,.0145), lt = vec3(.125,.063,.031); col = mix(dk, md, clamp(f1*1.15-.05+ring*.25,0.,1.)); col = mix(col, lt, smoothstep(.55,.85,f1*.6+f2*.45)*.6);
    float ck = texture2D(tD, vec2(q.x*5.+q.y*4.1+.13+wob*.08, al*.23+.61)).g; float cw = .012 + .03*smoothstep(.5,.7,d2.g); float crk = (1.-smoothstep(cw*.4, cw, abs(ck-.52)))*smoothstep(.42,.6,d2.g);
    float pol = smoothstep(.45,.7,d1.g*.5+d2.g*.5); col = mix(col*.72, col*1.25, pol*.6); col = mix(col, vec3(.2,.125,.075), vAux.z*smoothstep(.45,.7,d1.g+.12)*.8); // corners rubbed to raw wood
    col *= diffuseColor.rgb; col = mix(col, vec3(.004,.003,.0025), crk*.92); rgh = .6 - pol*.24 + f2*.12 + crk*.3; met = 0.; hgt = (f2-.5)*.00022 + (f1-.5)*.0003 - crk*.00045; col = mix(col, col*.35, d1.r*.5); hgt -= d1.r*.0002; float dirt = smoothstep(.55,.75,occ); col *= 1.-dirt*.6; rgh = mix(rgh, .85, dirt*.6);`,
  leather: /* glsl */`
    vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w); float lm = dot(a,LU)/dot(uMean,LU); vec4 d1 = tri4(tD, vPP*6.7, w), d2 = tri4(tD, vPP*2.6+.2, w); dn = n.xyz; float mott = d2.g*.55+d1.g*.45;
    col = diffuseColor.rgb*(.35+.65*lm)*(.65+.7*mott); float wr = smoothstep(.35,.75, vAux.z*.8+(mott-.5)*1.3); col = mix(col, vec3(.13,.085,.055)*(.6+.5*lm), wr*.6*(.4+vAux.z)); col = mix(col, vec3(.14,.1,.07), d1.r*.4); rgh = clamp(vAux.y + (.5-mott)*.45, .3, .95); met = 0.; float dirt = smoothstep(.52,.75,occ+(d1.b-.5)*.2); col = mix(col, vec3(.014,.011,.009), dirt*.75); rgh = mix(rgh,.9,dirt*.7);`,
  fossil: /* glsl */`
    vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w); float lm = dot(a,LU)/dot(uMean,LU); vec4 d1 = tri4(tD, vPP*5.3, w), d2 = tri4(tD, vPP*1.7+.1, w); dn = n.xyz; float mott = d2.g*.6+d1.g*.4;
    vec3 stain = mix(vec3(.55,.42,.3), vec3(1.1,1.06,.98), smoothstep(.3,.68,mott)); col = diffuseColor.rgb*(.45+.55*lm)*stain; col = mix(col, vec3(.26,.235,.19)*(.7+.3*lm), vAux.z*smoothstep(.4,.7,d1.g+.1)*.8); // fresh chips show pale stone
    float vein = 1.-smoothstep(.0,.035,abs(tri4(tD, vPP*2.9+.55, w).g-.5)); col = mix(col, col*.4, vein*.55); hgt = -vein*.0004; float cav = smoothstep(.5,.72,occ+(1.-lm)*.12+(d1.b-.5)*.16+(.5-vCav)*.9); float pol = smoothstep(.55,.8,vCav+(mott-.5)*.6); col = mix(col, col*1.5+.012, pol*.6); col = mix(col, vec3(.021,.016,.011), cav*.85); met = vAux.x*(1.-cav); rgh = clamp(vAux.y + (.5-mott)*.5 + (d1.b-.5)*.15 - pol*.16, .24, .95); { float sc = d1.r*smoothstep(.4,.6,d2.g); col = mix(col, vec3(.3,.28,.24), sc*.5); } rgh = mix(rgh, .88, cav);`,
  skin: /* glsl */`
    vec3 a = tri(tA, P, w); vec4 n = triN(tN, P, w); float lm = dot(a,LU)/dot(uMean,LU); vec4 d1 = tri4(tD, vPP*7.1, w), d2 = tri4(tD, vPP*2.4+.4, w); dn = n.xyz; float mott = d2.g*.55+d1.g*.45; float cv = vCav;
    col = diffuseColor.rgb*mix(1.,lm,.4)*mix(vec3(.8,.76,.76), vec3(1.14,1.05,1.), smoothstep(.3,.7,mott)); col = mix(col, col*vec3(1.12,.72,.66), smoothstep(.55,.75,d1.g)*.35); col *= mix(vec3(.5,.4,.37), vec3(1.), smoothstep(.0,.46,cv)); col = mix(col, col*1.16+.004, smoothstep(.56,.85,cv)*.5);
    float grime = smoothstep(.46,.98, (.62-cv)*.8 + mott*.8 + (d1.b-.5)*.4 + vAux.z*.45); col = mix(col, vec3(.026,.02,.0155)*(.6+.6*d1.b), grime*.62); rgh = vAux.y + (.5-mott)*.22 + (1.-cv)*.12; rgh = mix(rgh, .8, grime*.8); met = 0.; col = mix(col, vec3(.2,.055,.04), d1.r*smoothstep(.6,.72,d2.g)*.5);`,
};
SURF.woodY = SURF.wood.replace('vec3(0.,0.,1.); float al', 'vec3(0.,1.,0.); float al').replace(': cr.y; vec2 q', ': cr.z; vec2 q'); // planks: grain along Y
SCAN.woodY = 'rust'; SCALE.woodY = 3; BUMP.woodY = 0;
/**
 * gear(kind, opts) -> material. opts: ao { tex, lo, inv } from occlusion(), vol { tex, lo, inv, flip } object-space normals (skin), eng [f0, y0, df, dy] engraved rectangle in metres,
 * soot [f0, f1, amount], blood [nx, ny, nz, offset, k] where blood gathers (dot(position, n) + offset, -1..1), scale, bump.
 */
export function gear(kind, { ao = null, vol = null, relief = null, eng = [0, 0, 1, 1], soot = [9, 10, 0], blood = [0, 0, 0, 0, 1], scale = SCALE[kind], bump = BUMP[kind], skinned = false, side = THREE.FrontSide } = {}) {
  const S = surface(SCAN[kind]); none ||= empty3(); const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side });
  const u = { tA: { value: S.a }, tN: { value: S.n }, uMean: { value: S.meanV }, tD: { value: detailTexture() }, tE: { value: kind === 'metal' ? engraving() : null }, tO: { value: ao?.tex || none }, uOlo: { value: ao?.lo || new THREE.Vector3() }, uOinv: { value: ao?.inv || new THREE.Vector3() }, uAoK: { value: ao ? 1 : 0 }, uEng: { value: new THREE.Vector4(...eng) }, uSoot: { value: new THREE.Vector4(...soot, 0) }, uBloodDir: { value: new THREE.Vector4(...blood.slice(0, 4)) }, uBloodK: { value: blood[4] ?? 1 }, uScale: { value: scale }, uBump: { value: bump * S.nk }, ...LIVE };
  if (vol) Object.assign(u, { tV: { value: vol.tex }, uVlo: { value: vol.lo }, uVinv: { value: vol.inv }, uVflip: { value: vol.flip ? -1 : 1 } });
  m.userData.u = u; m.defines.GEAR = 1; if (vol) m.defines.VOLN = 1; if (relief) { m.defines.RELIEF = 1; u.tR = { value: relief.tex }; u.uRel = { value: relief.rect }; } const sk = kind === 'skin'; m.customProgramCacheKey = () => `gear-${kind}-${!!vol}-${!!relief}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTime: G.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aux; varying vec3 vPP, vPN; varying mat3 vPM; varying vec4 vAux;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { vPP = position; vPN = normal; vAux = aux; mat3 pm = mat3(1.);
      #ifdef USE_SKINNING
        pm = mat3(skinMatrix);
      #endif
      vPM = normalMatrix * pm; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <lights_physical_pars_fragment>', sk ? THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF', 'vec3 wl = vec3(.32,.13,.08); float ndl = dot( geometryNormal, directLight.direction ); irradiance = directLight.color * saturate((vec3(ndl)+wl)/(1.+wl)); reflectedLight.directDiffuse += irradiance * diffuseBRDF') : '#include <lights_physical_pars_fragment>')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 col = vec3(0.), dn = vec3(0.); float rgh = .5, met = 0., hgt = 0., vCav = .5, beadN = 0., film = 0., bcov = 0.; vec3 volN = vec3(0.);
        { vec3 pn = normalize(vPN);
          #ifdef RELIEF
            { vec4 rt = texture2D(tR, (vPP.xy-uRel.xy)*uRel.zw); volN = rt.xyz*2.-1.; volN = normalize(mix(pn, volN, smoothstep(.2,.5,vPN.z))); pn = volN; vCav = rt.a; }
          #endif
          #ifdef VOLN
            vec3 vq = vPP; vq.x *= uVflip; vec4 vt = texture(tV, (vq-uVlo)*uVinv); volN = vt.xyz*2.-1.; volN.x *= uVflip; if (dot(volN,volN) > .2) { volN = normalize(volN); pn = volN; } else volN = pn; { float vf = smoothstep(.034, .004, vPP.z); volN = normalize(mix(normalize(vPN), volN, vf)); pn = volN; vCav = mix(.5, vt.a, vf); }
          #endif
          vec3 w = pow(abs(pn), vec3(6.)); w /= w.x+w.y+w.z; w = max(w-.02, 0.); w /= w.x+w.y+w.z; vec3 P = vPP*uScale; vec2 oc = texture(tO, (vPP + pn*.0015 - uOlo)*uOinv).rg; float occ = mix(.45, oc.g, uAoK); gAO = clamp(1.-(occ-.46)*2.3, .06, 1.); gAO *= gAO;
          ${SURF[kind]}
          dn *= uBump;
          // Blood: a threshold on tiling noise, so it breaks into runs and flecks. Fresh is glossy and red-black, dry is brown and dull.
          float bk = max(uFresh, uDry)*uBloodK; if (bk > .003) { vec4 b1 = tri4(tD, vPP*vec3(4.3,2.6,4.3)+.13, w), b2 = tri4(tD, vPP*11.+.7, w); float bias = clamp(dot(vPP, uBloodDir.xyz)+uBloodDir.w, -1., 1.); float th = b1.g*.72 + b2.g*.2 + b2.b*.08 + bias*.16; float fr = uFresh*uBloodK, lv = mix(.84,.43,pow(bk,.8)); float cov = smoothstep(lv, lv+.05, th), thick = smoothstep(lv, lv+.22, th); float lf = mix(.84,.43,pow(max(fr,.0001),.8)), wetB = smoothstep(lf, lf+.06, th)*step(.003,fr); float spat = smoothstep(.62,.8, b2.a)*step(1.-bk*.9, b1.g+.25); cov = max(cov, spat*.9); wetB = max(wetB, spat*step(.02,fr));
            vec3 fresh = mix(vec3(.062,.0026,.0018), vec3(.02,.0011,.0009), thick), dry = mix(vec3(.032,.0095,.006), vec3(.012,.0045,.0033), thick); vec3 bc = mix(dry, fresh, wetB); col = mix(col, bc, cov*mix(.86,.97,thick)); met *= 1.-cov; rgh = mix(rgh, mix(.74,.24,wetB), cov); dn *= 1.-cov*thick*.4; bcov = cov; hgt = mix(hgt, thick*.0007, cov*wetB); }
          // Rain: a thin film on everything, beads on faces that look at the sky.
          if (uWet > .01) { film = uWet*(.35+.65*smoothstep(.3,.7,tri4(tD, vPP*3.1+.9, w).g)); vec3 q = vPP*(${sk ? '9.' : '7.5'}); float bd = tri4(tD, q, w).a; float up = smoothstep(-.35,.5,(transpose(mat3(viewMatrix))*normalize(vPM*pn)).y); beadN = smoothstep(.12,.5,bd)*up*smoothstep(.2,.7,uWet)*(1.-bcov*.8); hgt += bd*.0007*up*uWet*(1.-bcov*.7); rgh = mix(rgh, min(rgh, .3+rgh*.25), film*.7*(1.-bcov*.7)); rgh = mix(rgh, .17, beadN*.7); col *= 1.-film*.22*(1.-met); }
          diffuseColor.rgb = col; gSpecAO = clamp(gAO*1.25, 0., 1.); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(rgh, .045, 1.); { vec3 nx = dFdx(dn), ny = dFdy(dn); roughnessFactor = sqrt(min(1., roughnessFactor*roughnessFactor + min(.25, (dot(nx,nx)+dot(ny,ny))*.35))); }')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = clamp(met, 0., 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if defined(VOLN) || defined(RELIEF)
          normal = normalize(vPM*volN);
        #endif
        { vec3 dv = vPM*dn; normal = normalize(normal + dv - normal*dot(dv,normal)); normal = bumpH(normal, hgt); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gSpecAO; reflectedLight.directSpecular *= mix(.35,1.,gSpecAO); reflectedLight.directDiffuse *= mix(.55,1.,gAO);`);
  };
  return m;
}
/** Palette, linear albedo. */
export const C = {
  steel: [0.05, 0.05, 0.053], steelB: [0.07, 0.068, 0.066], iron: [0.085, 0.08, 0.075], bright: [0.2, 0.19, 0.175], brass: [0.25, 0.155, 0.06], wood: [1, 1, 1],
  leather: [0.05, 0.029, 0.017], leatherD: [0.026, 0.018, 0.013], bone: [0.2, 0.172, 0.13], fossil: [0.115, 0.098, 0.078], fossilD: [0.05, 0.044, 0.038], waxed: [0.075, 0.02, 0.014], cloth: [0.09, 0.075, 0.058],
};
