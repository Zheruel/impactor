// World-only materials: noise and relief textures, extended painted() stone, lava, flames, silhouettes.
import * as THREE from 'three';
import { painted, G, SUN_DIR } from '../render/materials.js';
import { reliefCanvas, leafCanvas } from './drawings.js';
import { L, HEART } from './layout.js';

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

export const W = { tNoise: { value: null }, tRelief: { value: null }, tFloor: { value: null }, tValley: { value: null }, uWind: { value: 1 }, uShaft: { value: 1 }, uDay: { value: 1 }, uStorm: { value: 0 }, uHell: { value: 0 }, uShow: { value: new THREE.Vector2(1, 1) }, uPx: { value: 720 } };
const col = (h) => ({ value: new THREE.Color(h) });
/** Haze shared by everything in the world: A = colour ahead / toward Hell, B = colour toward the living side, S = glow around the eclipse, P = (density, shift). */
export const HZ = { uHzA: col(0x3c0f08), uHzB: col(0x6a8a90), uHzS: col(0xff5a14), uHzP: { value: new THREE.Vector4(0.0056, 0, 0, 0) } };
export const HAZE = `uniform vec3 uHzA, uHzB, uHzS; uniform vec4 uHzP; const vec3 LIFE = vec3(.72,0.,.69);
  vec3 hazeCol(vec3 v, float h){ float low = exp(-max(h,0.)*.09); float s = max(dot(v, vec3(${SUN_DIR.x.toFixed(5)},${SUN_DIR.y.toFixed(5)},${SUN_DIR.z.toFixed(5)})),0.); float k = smoothstep(-.3,.55, dot(v,LIFE) + uHzP.y); return mix(uHzA,uHzB,k)*(.62+.42*low) + uHzS*(pow(s,5.)*.34 + pow(s,30.)*.5); }
  vec4 haze(vec3 rel){ float d = length(rel); vec3 v = rel/max(d,.001); float h = cameraPosition.y + rel.y; float low = exp(-max(h,0.)*.11); return vec4(hazeCol(v,h), 1. - exp(-pow(max(d-uHzP.z,0.)*uHzP.x*(.62+.75*low),1.35))); }`;
const FOG_END = '{ vec4 hz = haze(vFogRel); gl_FragColor.rgb = mix(gl_FragColor.rgb, hz.rgb, hz.a); }';
/** Corruption: ragged front, veins that climb with it, black sap. Mirrors corrupt() in layout.js. */
const ROT = `float rotAt(vec3 p){ float n = (texture2D(tNoise, p.xz*.011 + p.y*.006).r-.5); float x = p.x+n*26., z = p.z+n*30.; float side = smoothstep(16.,-22.,x)*(1.-smoothstep(-90.,-98.,z)); return clamp((smoothstep(-24.,-62.,z)*side*.95 + smoothstep(-188.,-206.,z))*(1.-smoothstep(30.,44.,x)),0.,1.); }`;
/** The corruption front of the arena, shared by every world material: xyz = where it starts, w = its radius in metres (below -50 = asleep). */
export const FR = { uFr: { value: new THREE.Vector4(HEART.x, HEART.y, HEART.z, -60) } };
/** Fake sky for wet stone: horizon, zenith, glow of the eclipse ring. */
export const EV = { uEnvA: { value: new THREE.Color(0x2a3a34) }, uEnvB: { value: new THREE.Color(0x0a1614) }, uEnvS: { value: new THREE.Color(0) } };
/** frontAt: metres the front has moved past a point (negative = still to come). inArena: 1 inside the arena walls, where fires and glowing carvings wait for it. */
export const FRONT = `uniform vec4 uFr; float frontAt(vec3 p){ if (uFr.w < -50.) return -99.; float n = textureLod(tNoise, p.xz*.0085+.4, 0.).r-.5, m = textureLod(tNoise, p.xz*.06+p.y*.013, 1.).b-.5; return uFr.w - length(p.xz-uFr.xz) - abs(p.y-2.)*.3 + n*30. + m*8. - smoothstep(58.,92.,p.x)*220. - 400.*max(smoothstep(-190.,-198.,p.z)*(1.-smoothstep(14.,20.,p.y)), smoothstep(-214.,-224.,p.z)); }
  float inArena(vec3 p){ return step(p.z,-92.6)*step(-181.,p.z)*step(abs(p.x),46.); } float dapple(vec3 p, float s){ if (p.z > -92.6 || p.z < -186. || s > 9.) return 1.; vec2 q = p.xz - vec2(.154,-.72)/.95*p.y; float a = textureLod(tNoise, q*.0125+vec2(.13,.52), 0.).r, b = textureLod(tNoise, q*.043+.2, 0.).b; return mix(mix(.2,1.45, smoothstep(.475,.57, a+(b-.5)*.22)), 1., smoothstep(-1.,9.,s)); }
  float litAt(vec3 p, float s){ return mix(1., smoothstep(0.,8.,s), inArena(p)); }`;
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
/** World-tree: it tears in two along a crooked seam above the idol's head. Returns how molten the torn surface is. Vertices are in world space. */
const SPLIT = `uniform vec4 uFr; float splitAt(inout vec3 p){ float c = sin(p.y*.31)*.7 + sin(p.y*.83+1.)*.35, x = p.x - c, h = smoothstep(70.,90.,p.y); float o = smoothstep(4.,46.,uFr.w)*h; float sd = smoothstep(-.9,.9,x)*2.-1.; float dy = max(p.y-70.,0.); p.x += sd*o*(1.6 + dy*.16); p.y -= abs(sd)*o*dy*.05; return (1.-smoothstep(.2,1.7,abs(x)))*smoothstep(0.,.35,o); }`;
/** What the front does to stone, bark and earth: a white-hot edge, light thrown ahead of it, charring, then veins that open and cool from orange to blood. */
const BURN = (magma) => `{ vec3 an = abs(normalize(vPN)); vec2 vu = an.y > .72 ? vPP.xz : an.x > an.z ? vPP.zy : vPP.xy; vec4 wn = texture2D(tNoise, vu*.05+.31);
  float burn = smoothstep(-.5,4.5, fs + (wn.b-.5)*5.); float lm = dot(diffuseColor.rgb, vec3(.35,.5,.15));
  diffuseColor.rgb = mix(diffuseColor.rgb, lm*mix(vec3(.38,.27,.26), vec3(1.5,1.12,1.08), step(.01,uWet)), burn);
  float area = smoothstep(.50,.68, texture2D(tNoise, vPP.xz*.0135+vPP.y*.011+.62).r); float op = smoothstep(1.,18.,fs), fresh = exp(-max(fs,0.)/16.);
  float e1 = texture2D(tNoise, vu*vec2(.046,.04) + (wn.rg-.5)*.13).a, e2 = texture2D(tNoise, vu*.13 + (wn.gb-.5)*.15).a; float up = smoothstep(.6,.9,an.y); float w1 = (.012+mix(.062,.036,up)*area)*op; float v1 = smoothstep(w1+.004, w1*.2, e1)*op*(.06+.94*area*area), v2 = smoothstep(.034*op*area+.002, .0, e2)*op*area*area*.45;
  float hot = clamp(fresh*1.2 + area*.12 - (1.-area)*.2, 0., 1.); float pl = .78+.22*sin(uTime*1.5 - vPP.y*.8 + wn.r*9.);
  float vv0 = clamp(v1+v2,0.,1.), cr0 = pow(vv0,5.); totalEmissiveRadiance += (mix(vec3(.42,.006,.004), vec3(1.5,.16,.03), cr0)*vv0*vv0 + vec3(3.4,.9,.11)*hot*hot*vv0)*pl${magma ? '*1.5' : ''}; diffuseColor.rgb *= 1.-.6*smoothstep(.3,.0,e1)*op*area;
  float close = mix(.22,1.,smoothstep(3.,20.,distance(vPP,cameraPosition))); float ln = exp(-pow((fs-.5)/.55,2.)); totalEmissiveRadiance += (vec3(4.2,1.15,.16)*ln*smoothstep(.45,.75,wn.b+.15) + raw*vec3(1.5,.36,.07)*(fs < 0. ? exp(fs/4.) : exp(-fs/2.5))*1.7)*close; }`;
/** Wet black stone: puddles and a cheap reflection of the current sky. */
const WETFS = `{ vec3 vv = normalize(vPP - cameraPosition), gn = normalize(vPN); float pd = smoothstep(.50,.60, texture2D(tNoise, vPP.xz*.031+.13).r + (texture2D(tNoise, vPP.xz*.21).b-.5)*.16)*smoothstep(.8,.95,gn.y); vec3 wn2 = normalize(mix(normalize(transpose(mat3(viewMatrix))*normal), gn, .55+.42*pd)); vec3 rr = reflect(vv, wn2); rr.y = abs(rr.y);
  float fr = .025 + .975*pow(1.-clamp(-dot(vv,wn2),0.,1.),5.); vec3 sk = mix(uEnvA, uEnvB, smoothstep(.0,.55,rr.y)); float ag = acos(clamp(dot(rr, uSunDir),-1.,1.)); sk += uEnvS*(exp(-abs(ag-.285)*16.) + .16*exp(-max(ag-.285,0.)*3.5))*step(.0,1.); float dry = 1.-.72*smoothstep(4.,20.,fs); outgoingLight = outgoingLight*(1.-.55*pd) + sk*fr*mix(.22,1.,step(.95,uWet))*uWet*(.28+.9*pd)*dry; }`;
/** UV rect [u0,v0,u1,v1] of a relief cell. col,row counted from the top left of a 4 x 4 atlas; span in cells. */
export const cell = (c, r, w = 1, h = 1, pad = 0.004) => [c / 4 + pad, 1 - (r + h) / 4 + pad, (c + w) / 4 - pad, 1 - r / 4 - pad];

/**
 * Extends a painted() material with baked light. Geometry attribute `bake` = (warm bounce light, magma crack strength).
 * relief: 0..n strength of the carved atlas on `uv`; grooveGlow lights the grooves. sway: leaf wind. through: backlit leaf translucency.
 */
export function worldMat(params, { relief = 0, grooveGlow = 0, sway = 0, through = 0, magma = false, rot = false, wet = 0, split = false, after = false } = {}) {
  const mat = painted(params), obc = mat.onBeforeCompile, key = mat.customProgramCacheKey(), flags = `${relief > 0}|${sway > 0}|${through > 0}|${magma}|${rot}|${wet > 0}|${split}|${after}`, w = { uWet: { value: wet }, uRelief: { value: relief }, uGroove: { value: grooveGlow }, uSway: { value: sway }, uThrough: { value: through } };
  mat.userData.w = w; mat.customProgramCacheKey = () => `${key}|world|${flags}`;
  mat.onBeforeCompile = (s, r) => {
    obc(s, r); Object.assign(s.uniforms, w, HZ, FR, EV, { tFloor: W.tFloor, tNoise: W.tNoise, tRelief: W.tRelief, uWind: W.uWind, uStorm: W.uStorm });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec2 bake; varying vec2 vBk; ${relief ? 'varying vec2 vRUv;' : ''} ${sway ? 'uniform float uTime, uSway, uWind;' : ''} ${split ? `varying float vSp; ${SPLIT}` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vBk = bake; ${relief ? 'vRUv = uv;' : ''} ${split ? 'vSp = splitAt(transformed);' : ''}
      ${sway ? `{ vec3 wp = (modelMatrix * ${'\n#ifdef USE_INSTANCING\n instanceMatrix *\n#endif\n'} vec4(position,1.)).xyz; float a = uSway * bake.y; float g = sin(uTime*.7 + wp.x*.09 + wp.z*.07)*.6 + sin(uTime*1.9 + wp.x*.31 - wp.z*.23)*.3 + sin(uTime*4.3+wp.x*1.7+wp.y)*.1; transformed.x += g*a*uWind; transformed.z += g*a*.6*uWind; transformed.y -= abs(g)*a*.25*uWind; }` : ''}`);
    if (sway) s.vertexShader = s.vertexShader.replace('vBk = bake;', 'vBk = vec2(bake.x, 0.);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vBk; uniform sampler2D tNoise, tRelief, tFloor; uniform float uRelief, uGroove, uThrough, uWet, uStorm; ${relief ? 'varying vec2 vRUv;' : ''} ${split ? 'varying float vSp;' : ''} ${HAZE} ${FRONT} ${rot ? ROT : ''} ${wet ? 'uniform vec3 uEnvA, uEnvB, uEnvS;' : ''}`)
      .replace('#include <fog_fragment>', FOG_END)
      .replace('#include <lights_physical_fragment>', `
        float fs = frontAt(vPP), lit = litAt(vPP, fs);
        ${after ? 'if (fs < 7.) discard;' : ''}
        ${!through && !after ? `vec3 raw = diffuseColor.rgb; if (fs > -22.) ${BURN(magma)}` : ''}
        ${split ? 'if (vSp > .62 && uFr.w > 8.) discard; totalEmissiveRadiance += mix(vec3(.9,.02,.008), vec3(3.4,.8,.1), smoothstep(.3,.62,vSp))*vSp*(.15+smoothstep(.45,.8,texture2D(tNoise, vPP.xy*vec2(.07,.012)+vPP.z*.03).g)*1.2)*(.8+.2*sin(uTime*1.9+vPP.y*.7)); if (uFr.w > -50.) diffuseColor.rgb *= 1.-vSp*.8;' : ''}
        ${!magma && !sway ? 'totalEmissiveRadiance += mix(vec3(1.5,.09,.012), vec3(4.4,1.35,.2), clamp(vBk.y*.8,0.,1.)*smoothstep(.35,.7,texture2D(tNoise, vPP.xy*.09+vPP.z*.05).r)) * vBk.y * (.12+1.1*smoothstep(.34,.0,texture2D(tNoise, vPP.xy*.075+vPP.zy*.02+(texture2D(tNoise, vPP.xy*.16).rg-.5)*.12).a)+.35*smoothstep(1.2,1.9,vBk.y)) * smoothstep(-15.,4.,uFr.w) * (.82+.18*sin(uTime*2.1+vPP.y*.5));' : ''}
        ${rot && !through ? `diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3,.5,.2))*vec3(.66,.80,.70), uStorm*.6); { float cr = rotAt(vPP); if (cr > .015) { vec3 an = abs(normalize(vPN)); vec2 vu = an.y > .72 ? vPP.xz : an.x > an.z ? vPP.zy : vPP.xy; vec4 wn = texture2D(tNoise, vu*.045+.17); float e1 = texture2D(tNoise, vu*vec2(.052,.036) + (wn.rg-.5)*.14).a, e2 = texture2D(tNoise, vu*vec2(.15,.1) + (wn.gb-.5)*.16).a;
          float climb = smoothstep(cr*40.+3., cr*40.-7., vPP.y); float k = smoothstep(.03,.3,cr)*(1.-.8*smoothstep(.8,1.,cr))*climb; float v1 = smoothstep(.075*k,.0,e1)*k, v2 = smoothstep(.06*k,.0,e2)*k*.55; float sap = smoothstep(.34*k,.03,e1)*k; float l = dot(diffuseColor.rgb, vec3(.35,.5,.15)); float dead = smoothstep(.12,.8,cr + (wn.b-.5)*.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60,.53,.52)*l*.85, dead*.92); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012,.004,.006), sap*.88); roughnessFactor = mix(roughnessFactor, .16, sap*.8); totalEmissiveRadiance += vec3(1.25,.045,.012)*(v1 + v2*.6)*(.7+.3*sin(uTime*1.6 - vPP.y*.9 + wn.r*8.)); } }` : ''}
        ${relief ? `{ vec4 rl = texture2D(tRelief, vRUv); vec3 q0 = dFdx(vPP), q1 = dFdy(vPP); vec2 s0 = dFdx(vRUv), s1 = dFdy(vRUv); vec3 rN = normalize(vPN); vec3 a = cross(q1, rN), b = cross(rN, q0); vec3 rT = a*s0.x + b*s1.x, rB = a*s0.y + b*s1.y;
          float inv = inversesqrt(max(max(dot(rT,rT), dot(rB,rB)), 1e-12)); vec2 rn = (rl.xy*2.-1.) * uRelief; vec3 rd = (rT*rn.x + rB*rn.y)*inv; normal = normalize(normal + mat3(viewMatrix)*rd);
          float cv = rl.a - .5; diffuseColor.rgb *= clamp(1. + cv*2.6, .16, 1.75); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.5,1.18,.8), smoothstep(.08,.3,cv)); roughnessFactor = clamp(roughnessFactor - cv*.5, .1, 1.);
          totalEmissiveRadiance += mix(vec3(1.,.2,.02), vec3(.9,.03,.012), inArena(vPP)) * uGroove * lit * mix(1., .12+1.1*smoothstep(.42,.62,texture2D(tNoise, vPP.xz*.021+vPP.y*.03+.4).r), inArena(vPP)) * smoothstep(-.06,-.3,cv) * (1.6 + .5*sin(uTime*1.7+vPP.x*.6+vPP.y*.5)); }` : ''}
        ${magma ? `if (vBk.y < -.01) { float lv = -vBk.y * (1.-smoothstep(-1.,4.,fs)) - smoothstep(-1.,4.,fs); vec3 fl = texture2D(tFloor, vPP.xz*.17).rgb; vec3 f2 = texture2D(tFloor, vPP.xz*.047+.3).rgb; float hgt = dot(fl, vec3(.4)); diffuseColor.rgb = mix(diffuseColor.rgb, fl*(.7+2.2*f2)*vec3(1.75,2.5,1.25)*mix(vec3(1.), vec3(.075,.14,.10), inArena(vPP)), smoothstep(-.05,.3, lv - .3 + hgt)); }
        if (vBk.y > .004) { vec2 q = vPP.xz*.062; vec4 nz = texture2D(tNoise, q*1.7+.3); float e1 = texture2D(tNoise, q + (nz.rg-.5)*.11).a, e2 = texture2D(tNoise, q*2.63 + (nz.gr-.5)*.1).a; float k = clamp(vBk.y,0.,1.2);
          float m = smoothstep(.17*k, .02*k, e1)*1. + smoothstep(.13*k, .0, e2)*.55*smoothstep(.25,.8,k); m *= smoothstep(.18,.5, nz.b + k*.35); float halo = smoothstep(.62*k, 0., e1)*k; float pl = .75 + .25*sin(uTime*1.3 + vPP.x*.5 + vPP.z*.37 + nz.r*9.);
          diffuseColor.rgb *= 1. - .72*halo; totalEmissiveRadiance += (vec3(.9,.1,.01)*halo*.22 + mix(vec3(1.3,.16,.01), vec3(3.2,1.25,.28), m*m)*m*1.5)*pl; }` : ''}
        { float bk = vBk.x * lit; totalEmissiveRadiance += diffuseColor.rgb * mix(vec3(1.,.16,.03), vec3(1.,.42,.13), clamp(bk*.55,0.,1.)) * bk * (2.3 + .25*sin(uTime*2.3+vPP.x*.4+vPP.z*.6)); }
        ${through ? `{ vec3 raw0 = diffuseColor.rgb; ${rot ? 'float cr = smoothstep(.2,.75,rotAt(vPP)); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb,vec3(.33))*vec3(.62,.20,.16), cr);' : ''} diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3,.6,.1))*vec3(.50,1.02,.66), uStorm*.7*(1.-smoothstep(-2.,6.,fs))); vec3 vd = normalize(vPP - cameraPosition); if (abs(dot(normalize(cross(dFdx(vPP), dFdy(vPP))), vd)) < .3) discard;
          if (fs > -9.) { float q = texture2D(tNoise, vPP.xz*.31 + vPP.y*.17).b, q2 = texture2D(tNoise, vPP.zy*.09+.3).r; float b = (fs + (q2-.5)*14.)/11.; if (q*.8+.1 < b) discard; float ed = smoothstep(.26,.0, q*.8+.1-b)*step(-.4,b); vec3 aut = dot(diffuseColor.rgb,vec3(.4))*vec3(2.1,.62,.10); diffuseColor.rgb = mix(diffuseColor.rgb, aut, smoothstep(-.75,-.1,b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.01,.004,.003), smoothstep(.0,.5,b)); totalEmissiveRadiance += vec3(4.2,1.05,.12)*ed*ed*1.2 + raw0*vec3(1.6,.55,.15)*exp(-abs(fs)/6.); } float s = pow(max(dot(vd, uSunDir),0.), 4.); totalEmissiveRadiance += diffuseColor.rgb*(vec3(1.25,1.05,.35)*s*.8 + uStorm*vec3(.75,1.5,.8)*pow(max(dot(vd, normalize(vec3(.06,.42,-1.))),0.),5.)*2.6*(1.-smoothstep(-4.,4.,fs)) + mix(.17,.62,uStorm))*uThrough; }` : ''}
        #include <lights_physical_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n ${after ? '' : 'reflectedLight.directDiffuse *= dapple(vPP, fs); reflectedLight.directSpecular *= dapple(vPP, fs);'}`)
      .replace('#include <opaque_fragment>', `${wet ? WETFS : ''}\n#include <opaque_fragment>`);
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
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, tNoise: W.tNoise, uShow: W.uShow, ...FR },
    vertexShader: `attribute vec4 iF; uniform vec2 uShow; uniform sampler2D tNoise; ${FRONT} varying vec2 vUv; varying float vSd, vFd; void main(){ float on = litAt(iF.xyz, frontAt(iF.xyz))*(iF.z < -182. ? uShow.x : iF.z > -90. ? uShow.y : 1.); vUv = uv; vSd = fract(sin(dot(iF.xz,vec2(12.98,78.2)))*437.5); vec3 c = iF.xyz; vec3 to = cameraPosition - c; to.y = 0.; float d = length(to); to /= max(d,.01); vec3 rt = vec3(to.z,0.,-to.x); vFd = exp(-d*.006); vec3 p = c + (rt*position.x*1.15 + vec3(0.,1.,0.)*(position.y+.42)*1.7)*iF.w*on; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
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
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime, tNoise: W.tNoise, uStorm: W.uStorm, uHell: W.uHell }, vertexShader: 'varying vec3 vFogRel; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU; uniform sampler2D tNoise; uniform float uTime, uStorm, uHell; void main(){ float n = texture2D(tNoise, vec2(vU.x*1.3, vU.y*.28 + uTime*.11)).g, m = texture2D(tNoise, vec2(vU.x*3.1+.3, vU.y*.5 + uTime*.19)).b; float e = smoothstep(0.,.22,vU.x + (m-.5)*.3)*smoothstep(1.,.78,vU.x - (m-.5)*.3); float st = smoothstep(.25,.75,n*.7+m*.4); vec3 c = mix(vec3(.16,.27,.48), vec3(.86,.93,1.05), st + (1.-vU.y)*.25); c = mix(c, dot(c,vec3(.33))*vec3(.42,.52,.46), uStorm); c *= mix(vec3(1.), vec3(.55,.05,.03), uHell); gl_FragColor = vec4(c, e*(.62+.38*st)); ${FOG_END} }` });
}
/** Water of the arena that becomes lava when the front reaches it. fall: sheet (uv.x across 0..1, uv.y = metres along the flow), otherwise a pool surface (uv.x = metres to the rim). */
export function turnMat({ fall = false, speed = 1 } = {}) {
  return new THREE.ShaderMaterial({ transparent: fall, side: THREE.DoubleSide, depthWrite: !fall, uniforms: { ...HZ, ...FR, ...EV, uTime: G.uTime, tNoise: W.tNoise }, vertexShader: 'varying vec3 vFogRel, vW; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n uniform sampler2D tNoise; ${FRONT} varying vec3 vFogRel, vW; varying vec2 vU; uniform float uTime; uniform vec3 uEnvA, uEnvB, uEnvS; void main(){ float s = frontAt(vW)+15., k = smoothstep(-2.,5.,s); vec3 v = normalize(vFogRel); vec3 c; float a = 1.;
      ${fall ? `float t = uTime*${(6 * speed).toFixed(2)}*mix(1.,.34,k); float n = texture2D(tNoise, vec2(vU.x*.55, (vU.y-t)*.022)).g, m = texture2D(tNoise, vec2(vU.x*1.7+.3, (vU.y-t*1.25)*.05)).b, q = texture2D(tNoise, vec2(vU.x*.9+.7, (vU.y-t*.8)*.035)).a; float e = smoothstep(0.,.16,vU.x+(m-.5)*.26)*smoothstep(1.,.84,vU.x-(m-.5)*.26); float st = smoothstep(.3,.8,n*.65+m*.45); vec3 wc = mix(uEnvA*.55, vec3(.52,.60,.54), st*st*.85+.06); vec3 lc = mix(vec3(1.5,.09,.012), vec3(4.4,1.45,.2), smoothstep(.25,.85,n*.6+m*.5)); lc = mix(lc, vec3(.05,.01,.006), smoothstep(.16,.03,q)*.8); c = mix(wc, lc, k); a = e*mix(.55+.45*st, 1., k);`
        : `vec4 a0 = texture2D(tNoise, vW.xz*.09+uTime*.012), b0 = texture2D(tNoise, vW.xz*.23-uTime*.02+a0.rg*.1); vec3 rr = reflect(v, normalize(vec3((a0.r-.5)*.22,1.,(b0.r-.5)*.22))); rr.y = abs(rr.y); float fr = .05+.95*pow(1.-clamp(-v.y,0.,1.),4.); vec3 wc = mix(vec3(.004,.010,.009), mix(uEnvA,uEnvB,smoothstep(0.,.5,rr.y)) + uEnvS*exp(-abs(acos(clamp(dot(rr,vec3(${SUN_DIR.x.toFixed(4)},${SUN_DIR.y.toFixed(4)},${SUN_DIR.z.toFixed(4)})),-1.,1.))-.285)*16.), fr); wc = mix(wc*.55, vec3(.16,.21,.18), smoothstep(.16,.0,vU.x+(b0.r-.5)*.3)*.55); float e1 = texture2D(tNoise, vW.xz*.055+(a0.rg-.5)*.14+uTime*.004).a; float h = smoothstep(.17,.0,e1)*.95+max(a0.r*1.5-.86,0.); vec3 lc = mix(vec3(.035,.008,.006), mix(vec3(1.3,.07,.01), vec3(4.,1.15,.14), clamp(h*.8,0.,1.)), smoothstep(.08,.5,h)); c = mix(wc, lc, k);`}
      c += vec3(4.,1.1,.16)*exp(-pow((s-1.4)/1.3,2.))*.8; gl_FragColor = vec4(c, a); ${FOG_END} }` });
}
/** Blood banner with a bone sigil taken from the relief atlas. Attributes: aB = (across, down, seed), aN = outward normal, aC = (cell u, cell v, sigil height / banner height). */
export function bannerMat() {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, ...FR, uTime: G.uTime, tNoise: W.tNoise, tRelief: W.tRelief }, vertexShader: 'attribute vec3 aB, aN; attribute vec4 aC; uniform vec4 uFr; varying vec2 vS; uniform float uTime; varying vec3 vFogRel; varying vec2 vU; varying vec3 vB; varying float vSh; void main(){ float p = uTime*1.5 + aB.z*9.; float w = aB.y*aB.y; float f = sin(p + aB.y*4.2 + aB.x*1.5)*.34 + sin(p*1.7 + aB.y*7. - aB.x*3.)*.12; vec3 q = position + aN*(f*w*1.1 + sin(aB.x*15.7+aB.z*7.)*.07 + .1); if (aC.w > 0.) { float un = smoothstep(2.,20., uFr.w - length(position.xz-uFr.xz) - aB.z*8.); q.y += aB.y*aC.w*(1.-un); q -= aN*step(un,.001)*3.; } vSh = cos(p + aB.y*4.2 + aB.x*1.5)*w*.55 + cos(aB.x*15.7+aB.z*7.)*.38; vS = vec2(aB.x, (aB.y-.37)/aC.z+.5); vU = aC.xy + vec2(vS.x, 1.-vS.y)*.25; vB = aB; vFogRel = q-cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU, vS; varying vec3 vB; varying float vSh; uniform sampler2D tNoise, tRelief; void main(){ vec4 n = texture2D(tNoise, vec2(vB.x*.5+vB.z, vB.y*.8)); float tail = 1. - .16*abs(sin(vB.x*9.42+vB.z*3.)) - n.r*.16; if (vB.y > tail || (n.a < .035 && vB.y > .45)) discard; vec4 rl = texture2D(tRelief, vU); float sig = smoothstep(.60,.70,rl.b)*step(.1,vS.x)*step(vS.x,.9)*step(.1,vS.y)*step(vS.y,.9); vec3 c = mix(vec3(.30,.012,.014)*(.6+.7*n.g), vec3(.40,.31,.20)*(.7+.5*n.b), sig); float rim = smoothstep(.05,.0,min(vB.x,1.-vB.x)); c = mix(c, vec3(.45,.26,.07), rim*.8); c *= (.52 + .5*vSh) * mix(1.,.55,vB.y) * 1.25; vec3 v = normalize(vFogRel); float s = pow(max(-v.z,0.),4.); c += vec3(.55,.035,.012)*(1.-sig)*s*(.5+.5*vSh)*.5; gl_FragColor = vec4(max(c,0.),1.); ${FOG_END} }` });
}
/** Slanted sun shafts. uv.x across, uv.y along. */
export function shaftMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, tNoise: W.tNoise, uShaft: W.uShaft }, vertexShader: `attribute vec4 iA, iB; varying vec2 vU; varying float vK, vS, vP; void main(){ vP = step(.5,iB.w); vec3 dir = normalize(vec3(${(SUN_DIR.x * 1.6).toFixed(3)},.95,-.72)); vec3 c = iA.xyz + dir*position.y*iB.x; vec3 to = normalize(cameraPosition-c); vec3 sd = normalize(cross(dir,to)); vec3 p = c + sd*position.x*iA.w; vU = vec2(position.x+.5, position.y); vS = iB.y; float d = length(cameraPosition-c); vK = iB.z*smoothstep(1.5+iB.w,9.+iB.w*2.6,d); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'uniform sampler2D tNoise; uniform float uTime, uShaft; varying vec2 vU; varying float vK, vS, vP; void main(){ float n = texture2D(tNoise, vec2(vU.x*.35+vS*3.1+uTime*.004, vU.y*.05+uTime*.006)).r, m = texture2D(tNoise, vec2(vU.x*1.4+vS, vU.y*.22-uTime*.01)).b; float e = sin(3.1416*clamp(vU.x,0.,1.)); float a = e*e*smoothstep(0.,.25,vU.y)*smoothstep(1.,.45,vU.y)*smoothstep(.32,.7,n)*(.65+.6*m); gl_FragColor = vec4(mix(vec3(1.,.82,.45),vec3(.92,.94,.70),vP)*a*vK*uShaft, 1.); }' });
}

/** Painted cutout card for far scenery: unlit, hazed. */
export function matteMat(map, gain = 1) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, t: { value: map }, uK: { value: gain }, uDay: W.uDay, uStorm: W.uStorm, uHell: W.uHell }, vertexShader: 'varying vec3 vFogRel; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vU = uv; vFogRel = w.xyz-cameraPosition; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `${HAZE}\n varying vec3 vFogRel; varying vec2 vU; uniform sampler2D t; uniform float uK, uDay, uStorm, uHell; void main(){ vec4 c = texture2D(t, vU); if (c.a < .5) discard; c.rgb = mix(c.rgb, dot(c.rgb,vec3(.3,.5,.2))*vec3(.55,.8,.66), uStorm*.75); c.rgb *= mix(vec3(1.), vec3(.9,.12,.08), uHell); vec4 hz = haze(vFogRel*.62); gl_FragColor = vec4(mix(c.rgb*uK*uDay, hz.rgb, min(hz.a,.8)), 1.); }` });
}

/** The slot a jaw gate rises from: broken black crust over a deep crack, thin hot seams. uHot 0..2. */
export function slotMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uTime: G.uTime, tNoise: W.tNoise, uHot: { value: 0.4 } }, vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vU = uv; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D tNoise; uniform float uTime, uHot; varying vec3 vW; varying vec2 vU; void main(){ vec4 n = texture2D(tNoise, vW.xz*.09+vW.y*.1), m = texture2D(tNoise, vW.xz*.37); float d = abs(vU.y-.5)*2. + (n.r-.5)*.9 + (m.b-.5)*.35; float body = smoothstep(.95,.55,d); vec3 view = normalize(cameraPosition-vW); vec2 par = view.xz/max(view.y,.25)*.05; float e = texture2D(tNoise, (vW.xz-par)*.13+(n.gb-.5)*.12).a, e2 = texture2D(tNoise, (vW.xz-par*2.)*.31+(n.rg-.5)*.1).a; float seam = smoothstep(.085,.0,e) + smoothstep(.06,.0,e2)*.5; float core = smoothstep(.55,.0,d); vec3 c = vec3(.012,.008,.008)*(.5+m.r) + mix(vec3(.9,.05,.008), vec3(3.4,.95,.12), seam*core)*seam*core*uHot*(.8+.2*sin(uTime*2.+vW.x)); gl_FragColor = vec4(c, body*.96); }` });
}
