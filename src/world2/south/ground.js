// The southern terrain: one height grid cut into chunks, one material that blends six scanned grounds by slope, height, noise and painted weights.
import * as THREE from 'three';
import { G } from '../../render/materials.js';
import { surface } from '../../render/surfaces.js';
import { clamp, fbm3, noise3, smoothstep } from '../../core/util.js';
import { southY, southEdge, polyline, PL, TRENCH, CRATERS, SOUTH, GORGE, riverZ, ZONES, SEAM_Z, STREAM, corrupt, lowBank } from '../plan.js';
import { CHUNK } from '../kit.js';

/** Where tall grass stands in Bone Valley (0..1): wide drifts, away from trails and burnt ground. */
export const grassField = (x, z) => (z > -151 || z < -286 ? 0 : smoothstep(-0.1, 0.08, fbm3(x * 0.031 + 4, 17, z * 0.031, 3)) * smoothstep(0.55, 0.15, corrupt(x, z)));
/** Footpaths beaten by herds: [polyline, strength]. */
export const TRACKS = [
  [[[2, -14], [1, -30], [2, -46]], 0.45], [[[3, -46], [34, -61], [51, -84], [45, -118], [8, -144], [0, -156]], 0.8], [[[0, -156], [2, -176], [0, -205], [-1, -240], [1, -266], [0, -300]], 1], [[[-2, -160], [-40, -168], [-72, -176], [-84, -200], [-70, -226], [-78, -256], [-30, -270], [-3, -280]], 0.9], [[[3, -160], [46, -170], [84, -178], [88, -206], [74, -226], [84, -252], [34, -268], [3, -278]], 0.9], [[[0, -338], [0, -350]], 0.8],
];
const lateral = (L, x, z) => { let best = 1e9, sd = 0; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, q = ex * ex + ez * ez; if (q < best) { best = q; sd = Math.sign(ex * dz - ez * dx) * Math.sqrt(q); } } return sd; };

/** Terrain vertex in the trench walls snaps to the wall's foot or lip, so the walls stay straight and steep. */
function snap(x, z, out) {
  out[0] = x; out[1] = z; return; const T = TRENCH; for (const L of T.lines) { const d = polyline(L, x, z); if (d < T.half - 0.75 || d > T.half + T.wall + 0.6) continue; if (PL.s < 1 || PL.s > PL.len - 1) continue; const e = 0.05, gx = (polyline(L, x + e, z) - d) / e, gz = (polyline(L, x, z + e) - d) / e, l = Math.hypot(gx, gz) || 1, mid = T.half + T.wall / 2, want = d < mid ? T.half - 0.02 : T.half + T.wall + 0.02; const k = clamp(want - d, -0.62, 0.62); out[0] = x + (gx / l) * k; out[1] = z + (gz / l) * k; return; }
}

function groundMaterial() {
  const S = { mud: surface('mud'), leaves: surface('leaves'), gravel: surface('gravel'), soil: surface('soil'), cliff: surface('cliff'), moss: surface('moss') }; const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); mat.name = 'ground';
  const u = {}; for (const k in S) { u[`a_${k}`] = { value: S[k].a }; u[`n_${k}`] = { value: S[k].n }; } mat.userData.u = u; mat.customProgramCacheKey = () => 'ground';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec4 aW; attribute vec4 aX; varying vec3 vPP; varying vec3 vPN; varying vec4 vW; varying vec4 vX;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vPP = (modelMatrix*vec4(position,1.)).xyz; vPN = normal; vW = aW; vX = aX;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPP; varying vec3 vPN; varying vec4 vW; varying vec4 vX; uniform float uRain, uTime, uFine;
      ${Object.keys(S).map((k) => `uniform sampler2D a_${k}, n_${k};`).join(' ')}
      const vec3 LUM = vec3(.3,.55,.15); vec3 gN; float gR, gPud, gAO, hell = 0., hot = 0., mossK = 0., gFall = 0.; const float lessPud = 1.;
      // two rotated copies mixed by a slow mask hide the repeat
      void lay(sampler2D ta, sampler2D tn, vec2 p, float sc, float m, out vec3 a, out vec3 n){ vec2 q = p*sc, r = mat2(.8,.6,-.6,.8)*p*sc*.71 + 3.7; a = mix(texture2D(ta,q).rgb, texture2D(ta,r).rgb, m); vec3 n1 = texture2D(tn,q).xyz, n2 = texture2D(tn,r).xyz; vec2 d2 = transpose(mat2(.8,.6,-.6,.8))*(n2.xy*2.-1.); n = vec3(mix(n1.xy*2.-1., d2, m), mix(n1.z,n2.z,m)); }
      float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', `{ vec3 pn = normalize(vPN); vec2 P = vPP.xz; float n1 = texture2D(a_mud, P*.021).g*11., n2 = texture2D(a_gravel, P*.0071+.3).g*7., n3 = texture2D(a_soil, P*.093+.7).g*8.; float mk = smoothstep(.35,.75,n1*.55+n2*.25);
        float vd = length(vViewPosition);
        vec4 W = vW; float rockW = smoothstep(.84,.70, pn.y + (n3-.5)*.14 + (n1-.5)*.08); // steep ground is bare rock
        float soilW = smoothstep(.95,.84, pn.y + (n1-.5)*.1)*(1.-rockW); float grav = clamp(W.y*1.5 - .3 + (n3-.5)*.9, 0., 1.), leaf = clamp(W.x*1.7 - .5 + (n1-.5)*1.2 + (n3-.5)*.5, 0., 1.)*(1.-soilW*.7);
        // wheel ruts and churned tracks
        float lt = vX.x + (n3-.5)*.35 + (n1-.5)*.8, tk = vX.y*smoothstep(4.2,1.6,abs(vX.x)); float rut = smoothstep(1.9,.5,abs(lt)+(n2-.5)*1.2)*smoothstep(.45,.7,n3*.6+n1*.4)*tk*.6; float churn = smoothstep(2.6,.8,abs(lt))*tk; leaf *= 1.-churn*.9; grav *= 1.-churn*.45;
        vec3 a, n, A, N; lay(a_mud, n_mud, P, .36, mk, A, N); A *= vec3(.86,.84,.86); float hA = dot(A,LUM)*16.;
        #define MIXIN(TA,TN,SC,WT,MEAN,TINT) if (WT > .02) { lay(TA,TN,P,SC,1.-mk,a,n); a *= TINT; float hb = dot(a,LUM)/MEAN; float w = smoothstep(.0,.35, WT*1.35 - .5 + (hb-hA)*.16 + (WT-.5)*.4); A = mix(A,a,w); N = mix(N,n,w); hA = mix(hA,hb,w); }
        MIXIN(a_soil,n_soil,.4,(clamp(soilW + (n2-.55)*1.1,0.,1.)*(1.-W.w)),.064,vec3(.62,.6,.6))
        MIXIN(a_leaves,n_leaves,.42,leaf,.043,vec3(.92,.86,.8))
        MIXIN(a_gravel,n_gravel,.5,grav,.081,vec3(.72,.74,.78))
        float live = (1.-smoothstep(.12,.5,W.z+(n3-.5)*.3)); float mossW = live*clamp(W.x*1.5 - churn*1.1 - grav*.6 + (n2-.5)*1.3 + (n1-.5)*.6, 0., 1.);
        MIXIN(a_moss,n_moss,.55,mossW,.043,vec3(.5,.86,.3)) mossK = smoothstep(.3,.7,mossW)*(1.-rockW);
        if (rockW > .02) { vec3 w3 = abs(pn); w3 = w3*w3*w3; w3 /= w3.x+w3.y+w3.z; vec3 q = vPP*.24; vec3 ra = texture2D(a_cliff,q.zy).rgb*w3.x + texture2D(a_cliff,q.xz).rgb*w3.y + texture2D(a_cliff,q.xy).rgb*w3.z; { vec3 g = vPP.zxy*vec3(.071,.083,.077)+.3; vec3 rb = texture2D(a_cliff,g.xy).rgb*w3.x + texture2D(a_cliff,g.yz).rgb*w3.y + texture2D(a_cliff,g.zx+.4).rgb*w3.z; float lb = dot(rb,LUM)*19.; ra = mix(ra, rb, smoothstep(.35,.65,n2+(n3-.5)*.6)*.8)*clamp(.45+.6*lb,.4,1.5)*.82; } vec3 rx = texture2D(n_cliff,q.zy).xyz, ry = texture2D(n_cliff,q.xz).xyz, rz = texture2D(n_cliff,q.xy).xyz; float er = 1.-smoothstep(.3,.7,vX.w+(n3-.5)*.8); if (er > .01) { vec3 e = vPP*.42; float gm = er*live*smoothstep(.35,.75,W.x*.7+(n1-.5)*.9+(n3-.5)*.5+pn.y*.25); ra = mix(ra, (texture2D(a_soil,e.zy).rgb*w3.x + texture2D(a_soil,e.xz).rgb*w3.y + texture2D(a_soil,e.xy).rgb*w3.z)*vec3(.56,.5,.45), er); if (gm > .02) ra = mix(ra, (texture2D(a_moss,e.zy).rgb*w3.x + texture2D(a_moss,e.xz).rgb*w3.y + texture2D(a_moss,e.xy).rgb*w3.z)*vec3(.6,1.05,.36), gm); rx = mix(rx, texture2D(n_soil,e.zy).xyz, er); ry = mix(ry, texture2D(n_soil,e.xz).xyz, er); rz = mix(rz, texture2D(n_soil,e.xy).xyz, er); } float w = smoothstep(.15,.6, rockW + (dot(ra,LUM)*19.-.5)*.3); float falls = smoothstep(-290.,-298.,vPP.z)*smoothstep(-1.,-5.,vPP.y); ra *= mix(1., .34 + .3*smoothstep(.4,.9,n1), falls); A = mix(A, ra*1.25, w); gFall = falls*w; vec3 rn = vec3(0.,ry.x*2.-1.,0.); vec3 wn = vec3(0.,rx.y*2.-1.,rx.x*2.-1.)*w3.x + vec3(ry.x*2.-1.,0.,ry.y*2.-1.)*w3.y + vec3(rz.x*2.-1.,rz.y*2.-1.,0.)*w3.z; gN = mix(vec3(N.x,0.,N.y), wn*1.5, w); gR = mix(N.z, rx.z*w3.x+ry.z*w3.y+rz.z*w3.z, w); } else { gN = vec3(N.x,0.,N.y); gR = N.z; }
        float big = mix(1., .55+.45*n1+.35*n2, .75); A *= big; // broad tonal variation
        hell = smoothstep(.3,.75, W.z+(n3-.5)*.5+(n1-.5)*.3)*lessPud; if (hell > .01) { vec3 ca, cn; lay(a_cliff,n_cliff,P,.31,mk,ca,cn); float cl = dot(ca,LUM)*19.; A = mix(A, mix(vec3(.036,.030,.025)*(.55+cl*.5), vec3(.066,.055,.043)*(.75+cl*.28), smoothstep(.4,.8,n2*.6+n3*.4)), hell*.92); if (rockW < .02) { gN = mix(gN, vec3(cn.x,0.,cn.y)*.85, hell); gR = mix(gR, cn.z*.9, hell); } hot = hell*smoothstep(.42,.12,cl)*smoothstep(.62,.9,W.z+(n2-.5)*.7)*smoothstep(26.,6.,vd)*(1.-rockW); }
        A *= mix(1., .55, clamp(rut,0.,1.)); 
        // standing water: low, level ground first, then ruts
        float lev = smoothstep(.955,.992,pn.y); float hh = .5*n1 + .32*n2 + .18*n3; float lvl = W.w*.6*(1.-hell*.7) + uRain*.42 + max(rut,0.)*.34; gPud = lev*smoothstep(.0,.13, lvl - hh*1.12 - (hA-.8)*.05)*step(.001,uRain)*(1.-rockW); float damp = lev*smoothstep(-.32,.05, lvl - hh*1.12);
        float wet = uRain*(.55+.45*smoothstep(-.1,.7,pn.y)); A *= mix(1., .62, wet)*mix(1.,.7,damp); A *= vX.z*mix(vec3(1.95,1.78,1.46), vec3(1.42,1.33,1.12), hell); gAO = vX.z; A = mix(A, A*vec3(.35,.32,.28), gPud);
        gR = mix(gR, min(gR,.66), wet*.8); gR = mix(gR, max(gR*.8, .42), damp*.8*(1.-gPud)); 
        // rain rings on open water close by
        vec2 rg = vec2(0.); if (gPud > .3 && vd < 16.) { for (int k = 0; k < 2; k++) { vec2 c = P*(2.2+float(k)*1.3) + float(k)*7.3; vec2 id = floor(c); float t = fract(uTime*(.9+hash(id+3.)*.6) + hash(id)); vec2 o = c - id - (.3+.4*vec2(hash(id+1.),hash(id+2.))); float d = length(o); float w = sin((d - t*.42)*46.)*smoothstep(.08,.0,abs(d-t*.42))*(1.-t); rg += o/max(d,.01)*w; } rg *= .05*smoothstep(14.,5.,vd); }
        gN = gN*(1.-gPud*.96)*1.05 + vec3(rg.x,0.,rg.y)*gPud; gR = mix(gR, max(gR,.86), mossK*(1.-gFall)); gR = mix(gR, gR*.45, gFall); gR = mix(gR, .11, gPud);
        // rut relief from the profile itself
        { vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float H = -rut*.075; vec3 nn = normalize(vNormal), R1 = cross(dy,nn), R2 = cross(nn,dx); float det = dot(dx,R1); vec3 gr = sign(det)*(dFdx(H)*R1 + dFdy(H)*R2)/max(abs(det),1e-7); float l = length(gr); gr *= min(1., .9/max(l,1e-4)); gN -= (transpose(mat3(viewMatrix))*gr)*smoothstep(26.,9.,vd)*(1.-gPud); }
        diffuseColor.rgb = A; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(gR, .04, 1.); { vec3 nx = dFdx(gN), ny = dFdy(gN); roughnessFactor = sqrt(min(1., roughnessFactor*roughnessFactor + min(.35, (dot(nx,nx)+dot(ny,ny))*.6*(1.-gPud)))); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.,.16,.02)*hot*(.5+.25*sin(uTime*1.3+vPP.x*.7+vPP.z*.5));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = mix(.14, .16, gPud); material.specularColor *= mix(vec3(.26), vec3(.7,.82,.95), gPud)*mix(1., .3, mossK*(1.-gPud)); // hills and trees hide most of the bright horizon')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .5/(1.+9.*dot(reflectedLight.directSpecular,vec3(.33))); // wet mud shines softly, it never glitters')
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float fr = pow(1.-saturate(dot(normal,V)), 4.); vec3 rw = transpose(mat3(viewMatrix))*reflect(-V,normal); float gl = pow(max(dot(normalize(vec3(rw.x,0.,rw.z)+1e-4),uGlowDir),0.),3.); outgoingLight += (fogColor*(.55+.9*max(rw.y,0.)) + uGlowCol*gl*.8)*fr*gPud*.75; }\n#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 dv = mat3(viewMatrix)*gN; if (gPud > .001) normal = normalize(mix(normal, (viewMatrix*vec4(0.,1.,0.,0.)).xyz, gPud)); normal = normalize(normal + (dv - normal*dot(dv,normal))); }');
  };
  return mat;
}

/** Black water: near mirror with slow ripples and rain rings. flow moves the ripples downstream. */
export function waterMaterial({ flow = [0, 0], foam = 0, color = 0x050606 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0, envMapIntensity: 1.25 }); m.name = 'water'; const u = { uFlow: { value: new THREE.Vector2(...flow) }, uFoam: { value: foam }, tR: { value: surface('mud').n } }; m.userData.u = u; m.customProgramCacheKey = () => 'water2';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vPP;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vPP = (modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vPP; uniform vec2 uFlow; uniform float uFoam, uTime, uRain; uniform sampler2D tR; float wF; float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n { vec2 f = uFlow*uTime; float a = texture2D(tR, vPP.xz*vec2(.09,.2) - f*.09).x, b = texture2D(tR, vPP.xz*vec2(.23,.4) - f*.2).y; wF = smoothstep(.62,.8, a*.6+b*.5)*uFoam; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16,.18,.19), wF*.55); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(.05, .6, wF);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = .2; material.specularColor *= vec3(.78,1.,.92);')
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float fr = pow(1.-saturate(dot(normal,V)), 4.); vec3 rw = transpose(mat3(viewMatrix))*reflect(-V,normal); float gl = pow(max(dot(normalize(vec3(rw.x,0.,rw.z)+1e-4),uGlowDir),0.),3.); outgoingLight += (fogColor*(.55+.9*max(rw.y,0.)) + uGlowCol*gl*.8)*fr*(1.-wF)*.75; }\n#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec2 P = vPP.xz, f = uFlow*uTime; float vd = length(vViewPosition); vec2 r = (texture2D(tR,P*.05-f*.05+uTime*.006).xy-.5)*.35 + (texture2D(tR,P*.21-f*.2-uTime*.012).xy-.5)*(.16+.5*length(uFlow)); if (vd < 24.) for (int k = 0; k < 3; k++) { vec2 c = P*(1.3+float(k)*.9)+float(k)*5.1; vec2 id = floor(c); float t = fract(uTime*(.8+hash(id+3.)*.6)+hash(id)); vec2 o = c-id-(.3+.4*vec2(hash(id+1.),hash(id+2.))); float d = length(o); r += o/max(d,.01)*sin((d-t*.45)*42.)*smoothstep(.09,0.,abs(d-t*.45))*(1.-t)*.22*uRain*smoothstep(24.,8.,vd); } vec3 wn = normalize(vec3(r.x*.35,1.,r.y*.35)); normal = normalize(mat3(viewMatrix)*wn); }`); };
  return m;
}

/** Running water. Geometry needs aDep (metres of water over the bed): thin at the banks, broken white over shallows, dark and streaked in the deep. Flows along +X. */
export function riverMaterial({ speed = 1, foam = 1, calm = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a100d, roughness: 0.12, metalness: 0, envMapIntensity: 0.22, transparent: true, depthWrite: false }); m.name = 'river'; const u = { tR: { value: surface('mud').n }, tS: { value: surface('gravel').a }, uSp: { value: speed }, uFm: { value: foam }, uCalm: { value: calm } }; m.userData.u = u; m.customProgramCacheKey = () => 'river';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aDep; varying vec3 vPP; varying vec3 vDep;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vPP = (modelMatrix*vec4(transformed,1.)).xyz; vDep = aDep;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vPP, vDep; uniform float uTime, uRain, uSp, uFm, uCalm; uniform sampler2D tR, tS; float wF, wA; vec2 wR;
      float h1(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n1(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n { float t = uTime*uSp, d = vDep.x; vec2 q = vec2(vDep.y, vDep.z)*vec2(1.7,1.35); vec2 w = vec2(n1(q*.31), n1(q*.27+9.))*1.6; // q: metres along and across the current
        float s1 = n1(vec2(q.x*.34 - t*.9, q.y*1.5) + w), s2 = n1(vec2(q.x*.9 - t*1.7, q.y*3.6) + w*1.7), s3 = n1(vec2(q.x*2.6 - t*3.2, q.y*6.5) + w*2.); float st = s1*.5 + s2*.33 + s3*.17;
        float shoal = smoothstep(.55,.12,d), edge = smoothstep(.16,.03,d); st = mix(st, texture2D(tS, q*vec2(.12,.3) - vec2(t*.14,0.)).g*7., .22); wF = smoothstep(.6,.82, st + shoal*.13 + edge*(.12+.16*sin(t*1.3+q.x*.9+s1*6.)))*(.35+.65*max(shoal,.35)); wF = max(wF, smoothstep(.42,.7, st + .35*smoothstep(-52.,-70.,vPP.x)*step(vPP.z,-290.))*smoothstep(-46.,-64.,vPP.x)*step(vPP.z,-290.)); wF = clamp(wF*uFm,0.,1.);
        vec3 bed = mix(texture2D(tS, vPP.xz*.32).rgb*vec3(.34,.33,.24), vec3(.020,.018,.012), uCalm); vec3 deep = vec3(.010,.019,.015); diffuseColor.rgb = mix(bed, deep, smoothstep(.05,.7,d)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34,.40,.385), wF*.75); wA = smoothstep(-.02,.13,d + (s2-.5)*.08);
        diffuseColor.a = clamp(max(wA*mix(.72,.97,smoothstep(.05,.45,d)), wF*wA), 0., 1.); wR = vec2(n1(vec2(q.x*1.9 - t*2.1, q.y*2.6)+w) - s3, n1(vec2(q.x*2.6 - t*2.7, q.y*3.4)+w+5.) - s2)*exp(-length(vViewPosition)*.018); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(.2,.12,uCalm), .8, wF);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularF90 = .22*(1.-wF); material.specularColor *= vec3(.7,.95,.9);')
      .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float fr = pow(1.-saturate(dot(normal,V)), 3.); vec3 rw = transpose(mat3(viewMatrix))*reflect(-V,normal); outgoingLight += fogColor*vec3(.8,1.,.95)*smoothstep(.02,.75,rw.y+.12)*mix(fr, max(fr, .1+.9*fr), uCalm)*(1.-wF)*mix(.3,.85,uCalm); }\n#include <opaque_fragment>`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec2 P = vPP.xz; float vd = length(vViewPosition); float tf = uTime*uSp; vec2 dq = vec2(vDep.y, vDep.z); vec2 fine = (texture2D(tR, dq*vec2(.31,.5) - vec2(tf*.33,0.)).xy - .5) + (texture2D(tR, dq*vec2(.83,1.2) + vec2(-tf*.62,.37)).xy - .5)*.8; vec2 r = wR*(.45+.5*smoothstep(.7,.1,vDep.x)) + fine*2.6*exp(-vd*.03); r *= 1.-.82*uCalm; if (vd < 18.) for (int k = 0; k < 2; k++) { vec2 c = P*(1.3+float(k)*.9)+float(k)*5.1; vec2 id = floor(c); float t = fract(uTime*(.8+h1(id+3.)*.6)+h1(id)); vec2 o = c-id-(.3+.4*vec2(h1(id+1.),h1(id+2.))); float d = length(o); r += o/max(d,.01)*sin((d-t*.45)*42.)*smoothstep(.09,0.,abs(d-t*.45))*(1.-t)*.22*uRain*smoothstep(18.,6.,vd); } normal = normalize(mat3(viewMatrix)*normalize(vec3(r.x*.24,1.,r.y*.24))); }`); };
  return m;
}
/** Grid of water cells with their depth. level(x, z), along(x, z) and across(x, z) in metres. */
export function riverMesh(x0, x1, z0, z1, step, level, along, across) {
  const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), p = [], n = [], a = [], idx = [], id = new Int32Array((nx + 1) * (nz + 1)).fill(-1), D = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * step, z = z0 + j * step; D[i + j * (nx + 1)] = level(x, z) - southY(x, z, false); }
  const v = (i, j) => { const k = i + j * (nx + 1); if (id[k] < 0) { const x = x0 + i * step, z = z0 + j * step; id[k] = p.length / 3; p.push(x, level(x, z), z); n.push(0, 1, 0); a.push(D[k], along(x, z), across(x, z)); } return id[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * (nx + 1); if (Math.max(D[k], D[k + 1], D[k + nx + 1], D[k + nx + 2]) < -0.03) continue; const A = v(i, j), B = v(i + 1, j), C = v(i, j + 1), E = v(i + 1, j + 1); idx.push(A, C, B, B, C, E); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aDep', new THREE.Float32BufferAttribute(a, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

/** Builds terrain meshes and collision. Returns { y(x, z) } */
export async function buildGround(ctx) {
  const mat = groundMaterial(), { x0, x1, z0, z1 } = SOUTH, nx = x1 - x0, nz = z1 - z0, W = nx + 3, H = nz + 3, X = new Float32Array(W * H), Z = new Float32Array(W * H), Y = new Float32Array(W * H), E = new Float32Array(W * H), o2 = [0, 0];
  for (let j = 0; j < H; j++) { for (let i = 0; i < W; i++) { const k = i + j * W; snap(x0 + i - 1, z0 + j - 1, o2); X[k] = o2[0]; Z[k] = o2[1]; E[k] = southEdge(o2[0], o2[1]); Y[k] = southY(o2[0], o2[1], E[k] < 12); } if (j % 40 === 0) await ctx.tick(); }
  const all = ZONES.filter((q) => q.owner === 'south'); const root = new THREE.Group(); root.name = 'terrain'; ctx.root.add(root);
  const wx = (k, x, y, z, e, a, x4) => { // weights: leaves, gravel, scorch, water ; track lateral, track strength, ao, -
    const f = z > -150 ? 1 : 0.72 + 0.28 * smoothstep(-172, -150, z); const f1 = fbm3(x * 0.045, 2, z * 0.045, 2); let leaf = (0.42 + 0.58 * f) * (0.78 + 0.6 * f1) + smoothstep(0, 9, e) * 0.35, grav = 0.12 + 0.35 * Math.max(0, fbm3(x * 0.06, 9, z * 0.06, 2)), sc = 0, wat = 0.25;
    if (z > -36) { const d = Math.hypot(x, z + 1); sc = smoothstep(9, 2, d) * 0.55 * (0.5 + 0.9 * noise3(x * 0.3, 7, z * 0.3)); leaf = Math.max(leaf, 0.62 + 0.4 * noise3(x * 0.13, 3, z * 0.13)) * smoothstep(2.5, 8.5, d + 2.5 * noise3(x * 0.22, 5, z * 0.22)); wat += 0.02; grav *= 0.2; }
    if (z < -150 && z > -290) { wat -= 0.09; leaf = Math.max(leaf, grassField(x, z) * 1.05); for (const c of CRATERS) { const d = Math.hypot(x - c[0], z - c[1]) / c[2]; if (d < 1.7) { wat += smoothstep(0.8, 0.2, d) * 0.5; } } for (const L of TRENCH.lines) { const d = polyline(L, x, z); if (d < TRENCH.half) { wat += 0.2; leaf *= 0.45; } } }
    if (z < -292) { const gor = smoothstep(-7, -11, y); grav = Math.max(grav, gor * 0.95, smoothstep(-336, -342, z) * 0.7); leaf *= 1 - gor; if (gor > 0.5) { const rd = Math.abs(z - riverZ(x)); wat += smoothstep(9, 4, rd) * 0.3 - 0.15; } }
    if (z > -146) { const d = polyline(STREAM, x, z); if (d < 5) { wat += smoothstep(4, 1.6, d) * 0.5; grav = Math.max(grav * 0.4, 0.22 * smoothstep(4, 2, d)); leaf *= smoothstep(1.4, 3.4, d); } } const cor = e < 60 ? corrupt(x, z) : 0; sc = Math.max(sc * 0.62, cor); leaf *= 1 - 0.75 * cor;
    const o = k * 4; a[o] = clamp(leaf) * 255; a[o + 1] = clamp(grav) * 255; a[o + 2] = clamp(sc) * 255; a[o + 3] = clamp(wat) * 255;
    let b = 99, st = 0; if (e < 6) for (const [L, s] of TRACKS) { const l = lateral(L, x, z); if (Math.abs(l) < Math.abs(b)) { b = l; st = s; } } x4[o] = clamp(b, -8, 8); x4[o + 1] = st; x4[o + 3] = Math.max(smoothstep(-284, -294, z), 0.75 * smoothstep(0.1, 0.5, fbm3(x * 0.05, 4, z * 0.05, 2))); };
  const L = CHUNK, idx = (n, m, st, sk) => { // grid indices with a skirt ring
    const a = [], w = n + 1; for (let j = 0; j < m; j += st) for (let i = 0; i < n; i += st) { const i1 = Math.min(n, i + st), j1 = Math.min(m, j + st), A = i + j * w, B = i1 + j * w, C = i + j1 * w, D = i1 + j1 * w; a.push(A, C, B, B, C, D); }
    const S = w * (m + 1); const edge = (p, q, sp, sq, f) => { if (f) a.push(p, q, sp, q, sq, sp); else a.push(p, sp, q, q, sp, sq); }; for (let i = 0; i < n; i += st) { const i1 = Math.min(n, i + st); edge(i, i1, S + i, S + i1, true); edge(i + m * w, i1 + m * w, S + w + i, S + w + i1, false); } for (let j = 0; j < m; j += st) { const j1 = Math.min(m, j + st), q = S + 2 * w; edge(j * w, j1 * w, q + j, q + j1, false); edge(n + j * w, n + j1 * w, q + m + 1 + j, q + m + 1 + j1, true); } return a; };
  const lods = [];
  for (let cz = z1; cz > z0; cz -= L) for (let cx = x0; cx < x1; cx += L) {
    const n = Math.min(L, x1 - cx), m = Math.min(L, cz - z0), w = n + 1, N = w * (m + 1), T = N + 2 * w + 2 * (m + 1), pos = new Float32Array(T * 3), nor = new Float32Array(T * 3), aw = new Uint8Array(T * 4), ax = new Float32Array(T * 4), bi = cx - x0 + 1, bj = cz - m - z0 + 1; let near = 1e9;
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const g = bi + i + (bj + j) * W, k = i + j * w, x = X[g], y = Y[g], z = Z[g]; near = Math.min(near, E[g]); pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      const ax1 = X[g + 1] - X[g - 1], ay1 = Y[g + 1] - Y[g - 1], az1 = Z[g + 1] - Z[g - 1], bx = X[g + W] - X[g - W], by = Y[g + W] - Y[g - W], bz = Z[g + W] - Z[g - W]; let a = az1 * by - ay1 * bz, b = ax1 * bz - az1 * bx, c = ay1 * bx - ax1 * by; if (b < 0) { a = -a; b = -b; c = -c; } const l = 1 / Math.hypot(a, b, c); nor[k * 3] = a * l; nor[k * 3 + 1] = b * l; nor[k * 3 + 2] = c * l;
      wx(k, x, y, z, E[g], aw, ax); const r = 3, gi = bi + i, gj = bj + j, yy = (q, t) => Y[Math.min(W - 1, Math.max(0, gi + q)) + Math.min(H - 1, Math.max(0, gj + t)) * W]; const av = (yy(r, 0) + yy(-r, 0) + yy(0, r) + yy(0, -r)) / 4; ax[k * 4 + 2] = clamp(1 - Math.max(0, av - y) * 0.42 + Math.min(0, av - y) * -0.1, 0.4, 1.1); }
    const copy = (d, s) => { pos[d * 3] = pos[s * 3]; pos[d * 3 + 1] = pos[s * 3 + 1] - 1.6; pos[d * 3 + 2] = pos[s * 3 + 2]; for (let q = 0; q < 3; q++) nor[d * 3 + q] = nor[s * 3 + q]; for (let q = 0; q < 4; q++) { aw[d * 4 + q] = aw[s * 4 + q]; ax[d * 4 + q] = ax[s * 4 + q]; } };
    for (let i = 0; i < w; i++) { copy(N + i, i); copy(N + w + i, i + m * w); } for (let j = 0; j <= m; j++) { copy(N + 2 * w + j, j * w); copy(N + 2 * w + m + 1 + j, n + j * w); }
    const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), aW: new THREE.BufferAttribute(aw, 4, true), aX: new THREE.BufferAttribute(ax, 4) }; const make = (st) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx(n, m, st)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
    const inPlay = near < 10, steps = inPlay ? [1, 2, 4] : [2, 4, 6]; const geos = steps.map(make), mesh = new THREE.Mesh(geos[0], mat); mesh.receiveShadow = true; mesh.castShadow = inPlay; mesh.name = 'terrain'; mesh.matrixAutoUpdate = false; root.add(mesh); lods.push({ play: inPlay, mesh, geos, x: cx + n / 2, z: cz - m / 2 }); await ctx.tick();
  }
  ctx.onUpdate((dt, t, p) => { for (let i = 0; i < lods.length; i++) { const o = lods[i], d = Math.max(Math.abs(o.x - p.x), Math.abs(o.z - p.z)) - 30; const g = o.geos[d < 10 ? 0 : d < 60 ? 1 : 2]; if (o.play) o.mesh.castShadow = d < 12; if (o.mesh.geometry !== g) o.mesh.geometry = g; o.mesh.visible = d < 230 || (p.z < -556 && p.y > 9 && o.z < -140 && Math.abs(o.x) < 130); } });
  // collision: the same grid where the player can get close, then an invisible fence halfway up the banks
  const C = ctx.col, id = new Int32Array(W * H).fill(-1), keep = (g) => E[g] < 5.4 - 4 * lowBank(X[g], Z[g]); for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const g = i + j * W; if (!(keep(g) || keep(g - 1) || keep(g + 1) || keep(g - W) || keep(g + W))) continue; id[g] = C._v(X[g], Y[g], Z[g]); }
  for (let j = 1; j < H - 2; j++) for (let i = 1; i < W - 2; i++) { const a = id[i + j * W], b = id[i + 1 + j * W], c = id[i + (j + 1) * W], d = id[i + 1 + (j + 1) * W]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) C.idx.push(a, c, b, b, c, d); }
  const iso = (x, z) => { return southEdge(x, z) - 4.2 + 3.6 * lowBank(x, z); }; // marching squares over the edge distance
  for (let z = SEAM_Z + 1; z < 40; z += 2) for (let x = -122; x < 122; x += 2) { const a = iso(x, z), b = iso(x + 2, z), c = iso(x + 2, z + 2), d = iso(x, z + 2), pts = []; const cut = (p, q, ax, az, bx, bz) => { if (p < 0 !== q < 0) { const t = p / (p - q); pts.push([ax + (bx - ax) * t, az + (bz - az) * t]); } }; cut(a, b, x, z, x + 2, z); cut(b, c, x + 2, z, x + 2, z + 2); cut(c, d, x + 2, z + 2, x, z + 2); cut(d, a, x, z + 2, x, z); for (let i = 0; i + 1 < pts.length; i += 2) { const y = southY(pts[i][0], pts[i][1], false); C.quad([pts[i][0], y - 6, pts[i][1]], [pts[i + 1][0], y - 6, pts[i + 1][1]], [pts[i + 1][0], y + 14, pts[i + 1][1]], [pts[i][0], y + 14, pts[i][1]]); } }
}
