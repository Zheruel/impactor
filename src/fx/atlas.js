// Sheets every effect draws from (public/tex/fx, made by src/fx/bake) and the shader code they share: light, shadow, fog, soft edges against the level.
//  vol0, vol1: two simulated flipbooks, 8 x 8 tiles. Rows 0-3 are a dust puff, rows 4-7 an explosion. vol0 = light arriving from right, left, above, below. vol1 = from the viewer, from behind, density, heat.
//  flame: looping fire, 8 x 4 tiles (heat). air: liquid in flight, 4 x 3 tiles (thickness). marks: 4 x 5 tiles of stains, scorch and bullet holes (R thickness or mask, G tone).
import * as THREE from 'three';
import { G } from '../render/materials.js';

const black = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };
const T0 = black();
/** Sheets, shared by reference with every material. */
export const TEX = { vol0: { value: T0 }, vol1: { value: T0 }, marks: { value: T0 }, air: { value: T0 }, flame: { value: T0 } };
/** Growth and rise of the simulated explosion over its 32 frames, relative to its final size. */
export const BOOM = { s: [0.311, 0.327, 0.36, 0.404, 0.428, 0.462, 0.479, 0.495, 0.513, 0.514, 0.519, 0.547, 0.564, 0.601, 0.622, 0.642, 0.68, 0.7, 0.72, 0.756, 0.773, 0.807, 0.832, 0.854, 0.884, 0.895, 0.923, 0.931, 0.955, 0.977, 0.981, 1], y: [0.05, 0.05, 0.053, 0.055, 0.06, 0.068, 0.078, 0.091, 0.108, 0.128, 0.154, 0.184, 0.214, 0.247, 0.282, 0.317, 0.353, 0.385, 0.418, 0.451, 0.484, 0.514, 0.544, 0.572, 0.6, 0.625, 0.65, 0.675, 0.695, 0.715, 0.736, 0.753] };

/** Light and view state shared by every effect shader. FX fills it in just before the scene is drawn. */
export const S = {
  uDepth: { value: T0 }, uPrev: { value: new THREE.Matrix4() }, uPrevZ: { value: new THREE.Vector4(0.1, 900, 0, 0) }, uPrevCam: { value: new THREE.Vector3() },
  uSkyUp: { value: new THREE.Color(0.1, 0.11, 0.13) }, uSkyDn: { value: new THREE.Color(0.02, 0.019, 0.017) }, uEnvK: { value: 0.55 }, uSkyMap: { value: new THREE.CubeTexture() }, uFxT: { value: 0 },
};

const url = (f) => `${import.meta.env?.BASE_URL ?? './'}tex/fx/${f}.webp`;
const image = (f) => new Promise((ok) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => { console.warn('texture missing', f); ok(null); }; i.src = url(f); });
/** Starts with the module, so the files are here long before the first effect. */
const files = typeof Image === 'undefined' ? null : Object.fromEntries(['vol0', 'vol1', 'marks', 'air', 'flame'].map((f) => [f, image(f)]));
let ready = null;
/** Uploads the sheets once. Resolves when they are on the GPU. */
export function loadAtlas(renderer) {
  return (ready ||= (async () => {
    const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy()), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
    const grey = (img, mips) => { const t = new THREE.Texture(img); t.format = THREE.RedFormat; t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mips ? aniso : 1; t.needsUpdate = true; return t; };
    for (const f of ['flame', 'air', 'marks', 'vol0', 'vol1']) {
      const img = await files[f]; if (!img) continue; const n = { vol0: 4, vol1: 4, marks: 2 }[f]; if (!n) { const t = grey(img, true); renderer.initTexture(t); TEX[f].value = t; continue; }
      const src = grey(img, false), rt = new THREE.WebGLRenderTarget(img.width, img.height / n, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso, format: n === 2 ? THREE.RGFormat : THREE.RGBAFormat });
      const m = (quad.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: src } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `uniform sampler2D t; varying vec2 u; float c(float i){ return texture2D(t,vec2(u.x,1.-(i+1.-u.y)/${n}.)).r; } void main(){ gl_FragColor=${n === 2 ? 'vec4(c(0.),c(1.),0.,1.)' : 'vec4(c(0.),c(1.),c(2.),c(3.))'}; }` }));
      const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(old); TEX[f].value = rt.texture; src.dispose(); m.dispose(); await new Promise((r) => setTimeout(r));
    }
    quad.geometry.dispose();
  })());
}

/** Average light of the sky above and of the ground below, read once from the prefiltered environment (a cube map whose smallest level is irradiance). */
export function readSky(renderer, env) {
  if (!env?.isCubeTexture) return; S.uSkyMap.value = env; const rt = new THREE.WebGLRenderTarget(2, 1, { type: THREE.FloatType, depthBuffer: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, blending: THREE.NoBlending, uniforms: { e: { value: env } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform samplerCube e; varying vec2 u; void main(){ gl_FragColor=textureLod(e,vec3(0.,u.x<.5?1.:-1.,0.),20.); }' })), s = new THREE.Scene(), px = new Float32Array(8), old = renderer.getRenderTarget(); q.frustumCulled = false; s.add(q);
  renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.readRenderTargetPixels(rt, 0, 0, 2, 1, px); renderer.setRenderTarget(old); rt.dispose(); q.material.dispose(); q.geometry.dispose(); if (px[0] + px[4] > 0) { S.uSkyUp.value.setRGB(px[0], px[1], px[2]); S.uSkyDn.value.setRGB(px[4], px[5], px[6]); }
}

const F = THREE.UniformsLib.fog;
/** Uniforms for a lit, fogged effect material. `extra` wins. */
export const uniforms = (extra = {}) => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 1000 }, uSunDir: F.uSunDir || G.uSunDir, uSunCol: G.uSunCol, uGlowDir: G.uGlowDir, uGlowCol: G.uGlowCol, uFogLow: G.uFogLow, ...S, ...extra });
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
/** Lit effect material. Colour is premultiplied: alpha 0 adds light, alpha 1 covers. */
export const material = (vertexShader, fragmentShader, extra, opts = {}) => { const u = uniforms(extra), m = new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, fog: true, lights: true, vertexShader, fragmentShader, ...opts }); m.uniforms = u; return m; };

/** Vertex shader: light reaching a point. */
export const LIGHT = /* glsl */`
#include <common>
#define dFdx(x) 0. // the light chunk is written for fragment shaders
#define dFdy(x) 0.
#include <lights_pars_begin>
#include <fog_pars_fragment>
uniform vec3 uSkyUp, uSkyDn; uniform float uEnvK, uFxT; varying vec4 vF;
#if NUM_DIR_LIGHT_SHADOWS > 0
  uniform highp sampler2DShadow directionalShadowMap[NUM_DIR_LIGHT_SHADOWS]; uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif
float keyShadow(vec3 wp){
  #if NUM_DIR_LIGHT_SHADOWS > 0
    vec4 c = directionalShadowMatrix[0]*vec4(wp,1.); c.xyz /= c.w; if (c.x<0.||c.x>1.||c.y<0.||c.y>1.||c.z>1.) return 1.; return texture(directionalShadowMap[0], vec3(c.xy, c.z-.0015));
  #else
    return 1.;
  #endif
}
vec3 skyFrom(float up){ vec3 a = mix(uSkyDn, uSkyUp, up*.5+.5)*uEnvK;
  #if NUM_HEMI_LIGHTS > 0
    a += mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, up*.5+.5)*RECIPROCAL_PI;
  #endif
  return a; }
void fogAt(vec3 mv){
  #ifdef USE_FOG
    vF = atmoFog(transpose(mat3(viewMatrix))*mv);
  #else
    vF = vec4(0.);
  #endif
}
/** Light from every side at a small thing. mv: view position, wp: world position. */
vec3 lightAll(vec3 mv, vec3 wp){ vec3 c = skyFrom(.35); float sh = keyShadow(wp);
  #if NUM_DIR_LIGHTS > 0
    for (int i=0;i<NUM_DIR_LIGHTS;i++) c += directionalLights[i].color*RECIPROCAL_PI*.55*(i==0?sh:1.);
  #endif
  #if NUM_POINT_LIGHTS > 0
    for (int i=0;i<NUM_POINT_LIGHTS;i++) { float d = length(pointLights[i].position-mv); c += pointLights[i].color*RECIPROCAL_PI*.5*getDistanceAttenuation(d, pointLights[i].distance, pointLights[i].decay); }
  #endif
  return c; }`;
/** Fragment shader: free distance between a world point and the level behind it, from last frame's depth moved to this frame. Works without a second pass. */
export const DEPTH = /* glsl */`
uniform highp sampler2D uDepth; uniform mat4 uPrev; uniform vec4 uPrevZ; uniform vec3 uPrevCam;
float zPrev(vec2 u){ if (u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.) return -1.; float d = textureLod(uDepth,u,0.).r; if (d<.02) return -1.; return uPrevZ.x*uPrevZ.y/max(uPrevZ.y-d*(uPrevZ.y-uPrevZ.x),1e-4); }
float room(vec3 wp){ vec4 c = uPrev*vec4(wp,1.); if (c.w<=.05) return 1e3; float z = zPrev(c.xy/c.w*.5+.5); return z<0.?1e3:z-c.w; }`;
/** Fragment shader: wet blood. n, v, l: normal, to viewer, to light (world space). sky, key: light colours. thin 0..1: light passes through. */
export const WET = /* glsl */`
uniform samplerCube uSkyMap; uniform vec3 uSkyUp, uSkyDn, uSunDir; uniform float uEnvK;
vec3 skyRef(vec3 d, float lod){ return textureLod(uSkyMap, d, lod).rgb*uEnvK; }
vec3 wetBlood(vec3 alb, vec3 n, vec3 v, vec3 l, vec3 key, vec3 amb, float rough, float thin, float lod){
  key *= 1.-rough*.35; float nl = max(dot(n,l),0.), nv = max(dot(n,v),.02); vec3 h = normalize(l+v); float nh = max(dot(n,h),0.), a = rough*rough, d = nh*nh*(a*a-1.)+1.; float F = .035+.965*pow(1.-nv,5.);
  vec3 c = alb*(amb + key*.3183*(nl*.8+.2)) + vec3(.15,.006,.004)*thin*(amb*.5+key*.12*(.4+.6*max(dot(-v,l),0.)));
  return c + key*nl*min(a*a/(3.1416*d*d)*(.035+.965*pow(1.-max(dot(v,h),0.),5.))*.25/max(nl*nv+.08,.08), 2.5) + skyRef(reflect(-v,n),lod)*F*.55*(1.-rough*.8); }`;
/** Glowing gas: heat 0..1 to light. Largest channel of tint is 1. */
export const FIRE = /* glsl */`
vec3 fireCol(float h, vec3 tint){ float i = h*h*(.3+.7*h); vec3 w = mix(tint*vec3(1.,.42,.22), tint, smoothstep(.05,.45,h)); w = mix(w, mix(tint,vec3(1.,.66,.26),.6), smoothstep(.5,1.2,h)); return w*i*5.4; }`;
