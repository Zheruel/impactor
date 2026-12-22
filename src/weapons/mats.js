// Materials and small geometry helpers shared by the viewmodel, the thrown shield and the hero.
import * as THREE from 'three';
import { glowMat, G } from '../render/materials.js';
import { relicMat, bakeEdges } from './relic.js';
import { Sculpt } from '../sculpt/sdf.js';
import { merge } from '../sculpt/parts.js';
import { fbm3, noise3, clamp } from '../core/util.js';

export const C = {
  bone: 0xb0ab88, boneDark: 0x4a4230, boneBurnt: 0x32241a, tooth: 0xdcd6b4, iron: 0x2b2b30, ironDark: 0x141316, ironHot: 0x8a4a2c,
  skin: 0x9a8f8c, skinDark: 0x5a4a4a, scar: 0xff7a1c, leather: 0x4a2a1c, stone: 0x5e4c46, moss: 0x5d6426, gold: 0x94703c, blood: 0x7a1208,
};
const cache = {};
/** kind 'vm' = close to the camera (dense texture), 'world' = thrown shield, 'hero' = the full body, with his own stage light. */
export function mats(kind = 'vm') {
  if (cache[kind]) return cache[kind];
  const vm = kind === 'vm', k = vm ? 1 : 0.55, rim = vm ? 1 : 1.15;
  const m = (o) => relicMat({ rim, vm, stage: kind === 'hero', ...o, scale: o.scale * k, rel: (o.rel || 2.6) * k, wear: (o.wear || 0.006) / k });
  return (cache[kind] = {
    bone: m({ kind: 'bone', tex: 'bone', scale: 3.2, rel: 3.1, rough: 0.6, bump: 1.1, contrast: 1.15, wear: 0.004 }),
    fossil: m({ kind: 'bone', tex: 'stone', scale: 3.0, rel: 2.8, rough: 0.72, bump: 1.2, contrast: 1.25, wear: 0.006 }),
    shell: m({ kind: 'bone', tex: 'bone', scale: 2.6, rel: 2.6, rough: 0.5, bump: 1.0, contrast: 1.1 }),
    iron: m({ kind: 'iron', tex: 'metal', scale: 3.6, rel: 3.0, bump: 0.7, contrast: 0.9, wear: 0.0065 }),
    plate: m({ kind: 'iron', tex: 'metal', scale: 3.6, rel: 3.0, bump: 0.6, contrast: 0.8, wear: 0.0055, engrave: { sheet: 'plate', rect: [0.092, 0.03, -0.122, 0.142] } }),
    gold: m({ kind: 'gold', tex: 'metal', scale: 5, rel: 4, bump: 0.6, contrast: 0.8, wear: 0.004 }),
    skin: m({ kind: 'skin', tex: 'flesh', film: 0.3, scale: 2.6, rel: 1.9, bump: 0.55, contrast: 0.75, rim: rim * 0.8 }),
    armor: m({ kind: 'bone', tex: 'stone', scale: 2.2, rel: 2.4, rough: 0.7, bump: 1.2, contrast: 1.2, wear: 0.008 }),
    leather: m({ kind: 'skin', tex: 'bark', scale: 3.5, rough: 0.8, bump: 0.9 }),
    scar: lavaMat({ scale: vm ? 46 : 24, crust: 0.42, heat: 0.9, flow: 0.5 }), ember: glowMat(0xff5a10, 4.5), eye: glowMat(0xff8a18, 4), dark: new THREE.MeshBasicMaterial({ color: 0x020101 }),
  });
}
const NOISE = /* glsl */`
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb3(vec3 p){ return vn3(p)*.55+vn3(p*2.1+3.)*.28+vn3(p*4.3+9.)*.17; }`;
/** Molten rock. crust 0..1 = how much black skin floats on it. Live: mat.uniforms.uHeat (1 = normal). Vertex color.r scales brightness when vertexColors. */
export function lavaMat({ scale = 14, crust = 0.45, heat = 1, flow = 0.25, vertexColors = false } = {}) {
  const mat = new THREE.ShaderMaterial({ vertexColors, uniforms: { uTime: G.uTime, uHeat: { value: heat }, uScale: { value: scale }, uCrust: { value: crust }, uFlow: { value: flow } },
    vertexShader: `#include <common>
 #include <skinning_pars_vertex>
 varying vec3 vP; varying vec3 vN; varying vec3 vV; varying float vI; void main(){ vP=position; vI=1.; vec3 transformed=position, objectNormal=normal;
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <skinning_vertex>

      #ifdef USE_COLOR
        vI=color.r;
      #endif
      vec4 mv=modelViewMatrix*vec4(transformed,1.); vN=normalize(normalMatrix*objectNormal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime,uHeat,uScale,uCrust,uFlow; varying vec3 vP,vN,vV; varying float vI; ${NOISE}
      void main(){ vec3 p=vP*uScale; float t=uTime*uFlow; float w=fb3(p+vec3(0.,0.,t)); float n=fb3(p*1.6+w*2.2-vec3(t*1.3,t,0.)); float c=1.-abs(n*2.-1.); c=pow(c,3.);
        float cr=smoothstep(uCrust-.12,uCrust+.2,w*.62+c*.5); float f=pow(1.-max(dot(vN,vV),0.),2.); float h=(cr*(1.+c*1.6)+f*.35*uCrust)*uHeat*vI;
        vec3 col=vec3(.05,.012,.008)*(1.-cr)+vec3(1.,.16,.015)*h*1.8+vec3(1.,.5,.08)*h*h*1.1+vec3(1.,.85,.5)*max(h-1.35,0.)*1.6; gl_FragColor=vec4(col,1.); }` });
  mat.toneMapped = false; return mat;
}
/** Colour a geometry with fn(x,y,z,nx,ny,nz,out:Color). */
const _c = new THREE.Color();
export function paintGeo(g, fn) {
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), _c) || _c; a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const cA = new THREE.Color(), cB = new THREE.Color();
export const mixHex = (out, a, b, t) => out.copy(cA.set(a)).lerp(cB.set(b), clamp(t));
/** Standard paint jobs: (x,y,z,...) -> colour. f = noise frequency. */
export const P = {
  bone: (f = 18) => (x, y, z, nx, ny, nz, c) => { const n = fbm3(x * f, y * f, z * f, 3); mixHex(c, C.boneDark, C.bone, 0.62 + n * 1.1); if (n < -0.25) c.lerp(cA.set(C.boneBurnt), clamp((-0.25 - n) * 4)); return c; },
  iron: (f = 14) => (x, y, z, nx, ny, nz, c) => { const n = fbm3(x * f + 7, y * f, z * f, 3); mixHex(c, C.ironDark, C.iron, 0.6 + n); if (n > 0.3) c.lerp(cA.set(C.ironHot), (n - 0.3) * 1.6); return c; },
  strata: (f = 60, ax = 1) => (x, y, z, nx, ny, nz, c) => { const v = ax === 0 ? x : ax === 1 ? y : z; const n = fbm3(x * 9, y * 9, z * 9, 3), s = noise3(v * f + n * 2.4, 3.1, 0.7) * 0.5 + 0.5; mixHex(c, C.stone, C.bone, s * 0.8 + n * 0.3); if (s < 0.25) c.lerp(cA.set(C.ironDark), 0.6); return c; },
};
/** Build a one-off, unskinned SDF mesh: sdf(cell, s => {...}, paint) -> BufferGeometry with colours. */
export function sdf(cell, fn, paint) {
  const s = new Sculpt({ cell }); fn(s); const g = s.build({ paint, skinned: false }).geometry; g.clearGroups(); return g;
}
/** Lathe around Z. pts: [[r, z], ...], in either direction: the faces always point outward. Flat bands stay crisp because every segment is its own strip when hard = true. */
export function lathe(pts, sides = 12, { hard = true, phase = 0 } = {}) {
  let area = 0; for (let i = 1; i < pts.length; i++) area += (pts[i][0] + pts[i - 1][0]) * (pts[i][1] - pts[i - 1][1]); if (area > 0) pts = [...pts].reverse();
  const pos = [], idx = []; const ring = (r, z) => { const o = pos.length / 3; for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2 + phase; pos.push(Math.cos(a) * r, Math.sin(a) * r, z); } return o; };
  let prev = hard ? -1 : ring(...pts[0]);
  for (let i = 1; i < pts.length; i++) { const a = hard ? ring(...pts[i - 1]) : prev, b = ring(...pts[i]); prev = b; for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; idx.push(a + j, b + j, a + k, a + k, b + j, b + k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Merge finished hard-surface parts and bake their edges for wear and grime. */
export const forge = (...parts) => bakeEdges(merge(parts.flat()));
export const mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (parent) parent.add(o); return o; };
export const group = (parent, pos) => { const g = new THREE.Group(); if (pos) g.position.set(...pos); if (parent) parent.add(g); return g; };
