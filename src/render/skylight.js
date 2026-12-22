// The storm sky: image based light for every surface, and the picture behind the level.
import * as THREE from 'three';
import { TexLoader } from '../core/textures.js';
import { G } from './materials.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
const url = (f) => `${import.meta.env?.BASE_URL ?? './'}tex/sky/${f}`;
export const SKY = { map: { value: null } };
/** Loads the sky and returns a prefiltered environment texture. */
export async function loadSky(renderer) {
  const [hdr, pic] = await Promise.all([new HDRLoader().loadAsync(url('storm.hdr')), new TexLoader().loadAsync(url('storm.webp'))]);
  pic.wrapS = THREE.RepeatWrapping; pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 4; SKY.map.value = pic;
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(hdr).texture; pm.dispose(); hdr.dispose(); return env;
}
/** Sky dome: slow scanned storm clouds, a torn bright patch at the light, fire under the clouds toward uGlowDir. Follows the camera. */
export function createSky() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { t: SKY.map, uTime: G.uTime, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uGlowDir: G.uGlowDir, uGlowCol: G.uGlowCol, uFog: { value: new THREE.Color(0x1a1e24) }, uDark: { value: 0.5 }, uFlashSky: { value: 0 } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; gl_Position.z = p.w*.999999; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform sampler2D t; uniform float uTime, uDark, uFlashSky; uniform vec3 uSunDir, uSunCol, uGlowDir, uGlowCol, uFog;
      vec3 S(float az, float el){ return textureGrad(t, vec2(az/6.28318, 1. - (1.5708-el)/1.6875), vec2(.0004,0.), vec2(0.,.001)).rgb*3.; }
      void main(){ vec3 d = normalize(vD); float el = asin(clamp(d.y,-1.,1.)), az = atan(d.x,-d.z), e = max(el, .015); vec3 a = S(az*1. + uTime*.0009, e), b = S(az + 2.4 + uTime*.0021, min(e*1.25+.03, 1.55)); vec3 c = min(a, b*1.4+.03); float l = dot(c, vec3(.3,.55,.15));
        c = mix(vec3(l), c, .45) * vec3(.82,.92,1.06); c = c*c/(c+.55) * uDark; float s = max(dot(d,uSunDir),0.); c += uSunCol*(pow(s,8.)*.35+pow(s,60.)*.8)*(.25+l*.9);
        float g = pow(max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),uGlowDir),0.),2.5); c += uGlowCol*g*(exp(-max(el,0.)*7.)*1.3 + exp(-max(el,0.)*2.2)*l*1.1); c += vec3(.7,.8,1.)*uFlashSky*(.15+l);
        c = mix(uFog*(.75+.25) + uGlowCol*g*.8 + uSunCol*pow(s,6.)*.16, c, smoothstep(-.02,.2,el)); gl_FragColor = vec4(c,1.); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
}
