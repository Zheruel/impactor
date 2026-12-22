// Materials of the keep. All of them use the baked light (light.js). Vertex colours sit around 0.6, so stones can be both darker and lighter than the scan.
import * as THREE from 'three';
import { painted, G } from '../../render/materials.js';
import { lit } from './light.js';
const P = (o, l) => lit(painted({ rim: 0, ...o }), l);
export function defineMats(mats) {
  const D = {
    stone: () => P({ tex: 'rock', scale: 0.42, color: 0xe9eef2, bump: 1.25, contrast: 1.12, wet: 0.75 }, { offset: true }),            // dressed blocks
    stoneD: () => P({ tex: 'cliff', scale: 0.23, color: 0xffffff, bump: 1.3, contrast: 0.72, wet: 0.7 }, { offset: true }),                                // darker, bedded stone: piers, trims, vault ribs
    stoneM: () => P({ tex: 'lichen', scale: 0.4, color: 0xf0f2ee, bump: 1.2, wet: 0.65, top: { color: 0x1c2a0e, tex: 'moss', amount: 0.85 } }, { offset: true }), // weathered: rampart, outside, wall tops
    paving: () => P({ tex: 'rock', scale: 0.36, color: 0xd6d8da, bump: 1.0, wet: 0.6 }, { offset: true }),
    core: () => P({ tex: 'slate', scale: 0.34, color: 0xf4f4f4, bump: 1.6, wet: 1 }),                                                    // rubble core of broken walls
    basalt: () => P({ tex: 'cliff', scale: 0.21, color: 0x9a8576, bump: 1.7, contrast: 1.1, rough: 1, wet: 0.05 }),                // burnt floor of the crater
    ground: () => P({ tex: 'mud', scale: 0.33, color: 0xb8a896, bump: 1, rough: 0.95, wet: 0.16, top: { color: 0x2a2825, tex: 'gravel', amount: 1 } }, { topByAlpha: true }),                  // churned mud, gravel where vertex alpha says so
    crag: () => P({ tex: 'cliff', scale: 0.1, color: 0xf0f2f4, bump: 1.6, rough: 1, wet: 0.18, top: { color: 0x12140b, tex: 'moss', amount: 0.6 } }),
    canopy: () => P({ tex: 'moss', scale: 0.3, color: 0xb6e070, bump: 2.6, rough: 1, wet: 0.1 }),
    kbone: () => P({ tex: 'bone', scale: 0.5, color: 0xb4a890, bump: 1.5, contrast: 1.35, wet: 0.8, wear: 0.4 }),
    kwood: () => P({ tex: 'bark', scale: 1.7, color: 0xd6ccc2, bump: 0.55, contrast: 0.75, wet: 0.45 }),
    kiron: () => P({ tex: 'iron', scale: 0.9, color: 0xcfd2d8, metal: 0.7, wet: 0.6, bump: 1.2 }),
    krust: () => P({ tex: 'rust', scale: 0.8, color: 0xffeee4, metal: 0.35, wet: 0.7, bump: 1.2 }),
    kflesh: () => P({ tex: 'flesh', scale: 0.5, color: 0x8c4a42, bump: 1.5, rough: 0.5, wet: 0.3, contrast: 1.35 }),
    kcloth: () => P({ tex: 'soil', scale: 1.1, color: 0xffffff, bump: 0.5, wet: 0.6, opts: { side: THREE.DoubleSide } }),
    krubble: () => P({ tex: 'gravel', scale: 0.42, color: 0xa4a4a4, bump: 1.5, wet: 1 }),
  };
  // twins for things that move: texture sticks to the object
  const O = (o) => lit(painted({ rim: 0, space: 'object', native: 1, film: 0.45, ...o }));
  D.kwoodM = () => O({ tex: 'bark', scale: 1.7, bump: 0.55, color: 0x857c74 }); D.krustM = () => O({ tex: 'rust', scale: 0.8, color: 0x9a8c84, metal: 0.35, bump: 1.2 }); D.kironM = () => O({ tex: 'iron', scale: 0.9, color: 0x8a8c90, metal: 0.7 }); D.kfleshM = () => O({ tex: 'flesh', scale: 0.7, color: 0x5a3c36, bump: 1.6, rough: 0.5, film: 0.9 }); D.kboneM = () => O({ tex: 'bone', scale: 0.6, color: 0x6a604f, bump: 1.4 }); D.kveil = () => { const m = lit(painted({ rim: 0, space: 'object', native: 1, tex: 'flesh', scale: 0.6, color: 0x7a3a32, bump: 1.7, rough: 0.4, film: 0.9 })), f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${k}-veil`; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uTime = G.uTime; if (!/uniform float[^;]*uTime/.test(s.fragmentShader)) s.fragmentShader = `uniform float uTime;\n${s.fragmentShader}`; s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n { float t = vColor.g*vColor.g; totalEmissiveRadiance += vec3(2.6,.42,.04)*t*(.82+.18*sin(uTime*1.7+vPP.y*.7))*(.35+pTone); }`); }; return m; }; // skin with fire behind it: vertex green = how thin it is
  D.stoneMv = () => O({ tex: 'rock', scale: 0.42, color: 0x8e9296, bump: 1.25 });
  // molten rock: dark crust drifting on light. Vertex red = heat
  D.magma = () => { const q = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); q.onBeforeCompile = (s) => { s.uniforms.uTime = G.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vMg;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMg = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vMg; uniform float uTime; float mh(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); } float mn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z); }`).replace('#include <color_fragment>', `{ vec3 p = vMg*.8 + vec3(uTime*.05, uTime*.16, uTime*.04); float n = mn(p*.9)*.45 + mn(p*2.3+7.)*.35 + mn(p*6.1)*.2, v = abs(n-.5)*2., h = clamp(vColor.r*1.5 - smoothstep(.02,.34,v)*.92 - .16*mn(p*.35+3.), 0., 1.); diffuseColor.rgb = mix(vec3(.018,.010,.008), vec3(1.5,.16,.012), smoothstep(.05,.5,h)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(4.2,1.15,.12), smoothstep(.45,1.,h)); }`); }; q.customProgramCacheKey = () => 'keep-magma'; return q; };
  for (const k in D) mats.def(k, D[k]);
}
