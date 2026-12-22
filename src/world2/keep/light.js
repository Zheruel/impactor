// Baked light for the keep. A 3D grid of light probes (made offline by dev/bake.mjs, stored in public/tex/keep/light.bin.gz) holds, for every 1.6 m:
//   cold: skylight and sun bounce that reaches this point (amount + main direction)   warm: torch and brazier light, with real occlusion   sun: whether the key light reaches it.
// lit(material) makes any painted() / kit material use it instead of the open sky, so interiors are truly dark, doorways glow and shafts bounce.
import * as THREE from 'three';
import { G, SUN_DIR } from '../../render/materials.js';
export const VOL = { x: -72, y: -8, z: -690, nx: 90, ny: 21, nz: 215, cell: 1.6, cold: 3, warm: 12 };
/** Mean cold radiance under the open storm sky. */
export const REF = 0.18;
const V3 = THREE.Vector3, tex3 = () => { const t = new THREE.Data3DTexture(new Uint8Array([0, 128, 128, 128]), 1, 1, 1); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** Shared uniforms. uColdK / uWarmK scale the two layers, uFlashK adds lightning. */
export const K = {
  tLA: { value: tex3() }, tLB: { value: tex3() }, tLC: { value: tex3() }, uLO: { value: new V3(VOL.x, VOL.y, VOL.z) }, uLS: { value: new V3(1 / (VOL.nx * VOL.cell), 1 / (VOL.ny * VOL.cell), 1 / (VOL.nz * VOL.cell)) },
  uCold: { value: new THREE.Color(0.86, 0.98, 1.18) }, uWarm: { value: new THREE.Color(1, 0.49, 0.19) }, uColdK: { value: 1.6 }, uWarmK: { value: 0.92 }, uCamSky: { value: 1 }, uFlick: { value: 1 },
};
export const volume = { a: null, b: null, sun: null, ready: false };
/** Final touch on the baked light, done once at load. Stronger fire in the crater and the hall; the sky wells over the hall's nave (x, z, half axes, power) get the cold light and sun they would have without the storeys above. */
const WELLS = [[1, -454.4, 4.6, 5.4, 1], [0, -494, 9, 11.5, 1.1]];
function grade(bytes) {
  const { nx, ny, nz, cell } = VOL, n = nx * ny * nz, S = SUN_DIR, step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let k = 0; k < nz; k++) { const z = VOL.z + (k + 0.5) * cell; if (z > -432) break; if (z > -592 && z < -512) continue; for (let j = 0; j < ny; j++) { const y = VOL.y + (j + 0.5) * cell; for (let i = 0; i < nx; i++) {
    const x = VOL.x + (i + 0.5) * cell, o = i + nx * (j + ny * k), A = o * 4, B = (n + o) * 4; if (z < -592) { const R = Math.hypot(x, z + 640), q = step(50, 40, R) * (0.35 + 0.65 * step(-630, -662, z)); if (q > 0) bytes[B] = Math.min(255, bytes[B] * Math.sqrt(1 + 2.1 * q)); continue; }
    if (Math.abs(x) > 37 || y < -0.8) continue; bytes[B] = Math.min(255, bytes[B] * 1.22); if (Math.abs(x) > 15.6 || z < -508 || z > -434 || y > 24.5 || (Math.abs(x) > 8.6 && y > 12.4)) continue;
    let c = (bytes[A] / 255) ** 2 * VOL.cold, dx = ((bytes[A + 1] - 127.5) / 127.5) * c, dy = ((bytes[A + 2] - 127.5) / 127.5) * c, dz = ((bytes[A + 3] - 127.5) / 127.5) * c; const t = (24.5 - y) / S.y;
    for (const [wx, wz, a, b, p] of WELLS) { const X = wx - x, Y = 25.5 - y, Z = wz - z, l = Math.hypot(X, Y, Z), add = ((0.85 * p * Math.pow(Y / l, 1.6) * a * b) / (a * b + 0.3 * l * l)) * (Math.abs(x) > 8.6 ? 0.35 : 1); c += add; dx += (X / l) * add * 0.75; dy += (Y / l) * add * 0.75; dz += (Z / l) * add * 0.75; if (Math.abs(x) < 8.6 && Math.hypot((x + S.x * t - wx) / a, (z + S.z * t - wz) / b) < 0.95) bytes[n * 8 + o] = 255; }
    bytes[A] = Math.min(255, Math.sqrt(c / VOL.cold) * 255); bytes[A + 1] = 127.5 + (127.5 * dx) / c; bytes[A + 2] = 127.5 + (127.5 * dy) / c; bytes[A + 3] = 127.5 + (127.5 * dz) / c;
  } } }
  return bytes;
}
/** Raw volume layout: nx*ny*nz * RGBA8 (cold), then the same for warm light, then R8 sun visibility. */
export function setVolume(bytes) {
  const n = VOL.nx * VOL.ny * VOL.nz, a = bytes.subarray(0, n * 4), b = bytes.subarray(n * 4, n * 8), c = bytes.subarray(n * 8, n * 9); volume.a = a; volume.b = b; volume.sun = c; volume.ready = true;
  const mk = (d, u, f = THREE.RGBAFormat) => { const t = new THREE.Data3DTexture(d, VOL.nx, VOL.ny, VOL.nz); t.format = f; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; u.value.dispose(); u.value = t; }; mk(a, K.tLA); mk(b, K.tLB); mk(c, K.tLC, THREE.RedFormat);
}
export async function loadVolume() {
  if (volume.ready) return true;
  try { const r = await fetch(`${import.meta.env?.BASE_URL ?? './'}tex/keep/light.bin`); if (!r.ok || (r.headers.get('content-type') || '').includes('html')) throw new Error(r.status); let buf = new Uint8Array(await r.arrayBuffer()); if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); if (buf.length < VOL.nx * VOL.ny * VOL.nz * 9) throw new Error('size'); setVolume(grade(buf)); return true; } catch (e) { console.warn('keep: no baked light', e.message); const n = VOL.nx * VOL.ny * VOL.nz, d = new Uint8Array(n * 9).fill(128); for (let i = 0; i < n; i++) { d[i * 4] = Math.sqrt(REF / VOL.cold) * 255; d[n * 8 + i] = 255; d[(n + i) * 4] = 0; } setVolume(d); volume.ready = false; return false; }
}
/** Light at a point, for anything drawn with other materials (enemies, arms): { cold 0..1 (1 = open sky), warm, sun }. Writes into out, allocates nothing. */
export function lightAt(p, out) {
  out.cold = 1; out.warm = 0; out.sun = 1; if (!volume.a) return out; const { nx, ny, nz, cell } = VOL, i = Math.floor((p.x - VOL.x) / cell), j = Math.max(0, Math.min(ny - 1, Math.floor((p.y - VOL.y) / cell))), k = Math.floor((p.z - VOL.z) / cell); if (i < 0 || k < 0 || i >= nx || k >= nz) return out;
  const o = (i + nx * (j + ny * k)) * 4, a = volume.a[o] / 255, b = volume.b[o] / 255; out.cold = Math.min(1, (a * a * VOL.cold) / REF); out.warm = b * b * VOL.warm; out.sun = volume.sun[o / 4] / 255; return out;
}
/* Encoding. A: sqrt(L0 / cold), dir.xyz   B: sqrt(L0 / warm), dir.xyz   C: sun visibility. dir = first moment over mean radiance, -1..1. */
const PARS = /* glsl */`
  varying vec3 vKeepP; uniform highp sampler3D tLA, tLB, tLC; uniform vec3 uLO, uLS, uCold, uWarm; uniform float uColdK, uWarmK, uCamSky, uFlick;
  float kCold, kWarm, kSun, kSky; vec3 kCd, kWd;
  /** Irradiance / pi from mean radiance l and direction ratio d. */
  float kIrr(float l, vec3 d, vec3 n){ float r = clamp(length(d), 0., .98); float a = (1.-r)/(1.+r), p = 1.+2.*r, q = .5 + .5*dot(n, d)/max(r, 1e-3); return l*(a + (1.-a)*(p+1.)*pow(clamp(q,0.,1.), p)); }`;
const SAMPLE = /* glsl */`
  { vec3 gn = normalize(cross(dFdx(vKeepP), dFdy(vKeepP))); vec3 wn = normalize((vec4(normal, 0.)*viewMatrix).xyz); vec3 q = (vKeepP + wn*.75 + gn*.35 - uLO)*uLS; vec3 cl = clamp(q, vec3(.002), vec3(.998)); vec4 A = texture(tLA, cl), B = texture(tLB, cl);
    kCold = A.r*A.r*${VOL.cold.toFixed(1)}; kCold = (${REF.toFixed(3)}*pow(kCold/${REF.toFixed(3)}, kCold < ${REF.toFixed(3)} ? .5 : 1.) + .013)*uColdK; /* the eye adapts: deep shade is lifted, open sky is not */ kSun = smoothstep(.12,.75,texture(tLC, cl).r); kCd = A.gba*2.-1.; kWarm = pow(B.r*B.r*${VOL.warm.toFixed(1)}, .64)*uWarmK*uFlick; kWd = B.gba*2.-1.;
    float outK = smoothstep(0., .03, max(max(max(-q.x, q.x-1.), max(-q.z, q.z-1.)), (q.y-1.)*.4)); kCold = mix(kCold, ${REF.toFixed(3)}*uColdK, outK); kWarm *= 1.-outK; kSun = mix(kSun, 1., outK); kSky = clamp(kCold/(${REF.toFixed(3)}*max(uColdK,.001)), 0., 1.); }`;
const LIGHTS = () => {
  const C = THREE.ShaderChunk; // the key light keeps its shadow map near the camera and uses baked visibility beyond it; the other directional lights only reach places open to the sky
  return `${SAMPLE}\n${C.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
      directLight.color *= UNROLLED_LOOP_INDEX == 0 ? mix(max(smoothstep(0.,.25,kSun),.0), kSun, smoothstep(26., 40., length(vViewPosition))) : kSky*kSky;`)}
    { vec3 wn = normalize((vec4(normal, 0.)*viewMatrix).xyz), wr = normalize((vec4(reflect(-geometryViewDir, geometryNormal), 0.)*viewMatrix).xyz);
      irradiance = PI*(uCold*kIrr(kCold, kCd, wn) + uWarm*kIrr(kWarm, kWd, wn));
      float so = clamp(kIrr(kCold, kCd, wr)/${(REF * 1.4).toFixed(3)}, 0., 1.15); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness)*so + uWarm*kWarm*.35;
      float wl = length(kWd); if (wl > .02 && kWarm > .001) { vec3 L = normalize((viewMatrix*vec4(kWd,0.)).xyz); PhysicalMaterial pm = material; pm.roughness = max(pm.roughness, .3); reflectedLight.directSpecular += saturate(dot(geometryNormal, L))*uWarm*kWarm*wl*12.566*BRDF_GGX(L, geometryViewDir, geometryNormal, pm)*.8; } }`;
};
const FOG = /* glsl */`#ifdef USE_FOG
  { vec4 af = atmoFog(vFogRel); float fk = .5*(kSky + uCamSky); gl_FragColor.rgb = mix(gl_FragColor.rgb, af.rgb*mix(.16, 1., fk*fk) + uWarm*min(kWarm, 1.5)*.016, af.a); }
#endif`;
/** Make a material use the baked light. offset: vertex colour alpha picks a different part of the texture for every stone. topByAlpha: vertex alpha scales the `top` layer (mud over paving). */
export function lit(mat, { offset = false, topByAlpha = false } = {}) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() || '';
  mat.onBeforeCompile = (s, r) => {
    prev.call(mat, s, r); Object.assign(s.uniforms, K);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vKeepP;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { mat4 wm = modelMatrix;
      #ifdef USE_BATCHING
        wm = wm * batchingMatrix;
      #endif
      #ifdef USE_INSTANCING
        wm = wm * instanceMatrix;
      #endif
      vKeepP = (wm * vec4(transformed, 1.)).xyz; }`);
    if (offset) s.vertexShader = s.vertexShader.replace('vPN = normalize(mat3(pm) * objectNormal); }', 'vPN = normalize(mat3(pm) * objectNormal);\n#ifdef USE_COLOR_ALPHA\n vPP += floor(color.a*255.+.5)*vec3(1.37,2.11,1.73);\n#endif\n }');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <lights_fragment_begin>', LIGHTS()).replace('#include <lights_fragment_maps>', '').replace('#include <fog_fragment>', FOG);
    f = f.replaceAll('vec3(vPP.x*.043+.2, 0., vPP.z*.043)', 'vec3(vKeepP.x*.043+.2, 0., vKeepP.z*.043)'); if (topByAlpha) f = f.replace(')*.35) * uTopAmt;', ')*.35 + vColor.a*.9 - .55) * uTopAmt;');
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `keep-${key}-${+offset}${+topByAlpha}`; return mat;
}

// ------------------------------------------------------------------------------------------------ light shafts and dust
/** Volumetric beams: each is a box of lit air, sheared along the light. The fragment finds the exact thickness of air it looks through, so there are no planes to see.
 *  list: [{ o: [x,y,z] corner of the opening, u: [x,y,z], v: [x,y,z] edges, len, k }] */
export function createBeams(list, dir) {
  const n = list.length, g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5); g.index = b.index; g.setAttribute('position', b.attributes.position); const O = new Float32Array(n * 4), U = new Float32Array(n * 3), W = new Float32Array(n * 3), D = new Float32Array(n * 4);
  list.forEach((q, i) => { O.set([...q.o, q.k ?? 1], i * 4); U.set(q.u, i * 3); W.set(q.v, i * 3); D.set([-dir.x * q.len, -dir.y * q.len, -dir.z * q.len, q.len], i * 4); });
  g.setAttribute('iO', new THREE.InstancedBufferAttribute(O, 4)); g.setAttribute('iU', new THREE.InstancedBufferAttribute(U, 3)); g.setAttribute('iV', new THREE.InstancedBufferAttribute(W, 3)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uCol: { value: new THREE.Color(0.55, 0.64, 0.8) }, uK: { value: 0.026 } },
    vertexShader: `attribute vec4 iO, iD; attribute vec3 iU, iV; varying vec3 vP; varying vec3 vCam; varying vec3 vL; varying float vK; varying mat3 vInv; uniform float uTime; void main(){ mat3 M = mat3(iU, iV, iD.xyz); vec3 w = iO.xyz + M*position; vInv = inverse(M); vCam = vInv*(cameraPosition - iO.xyz); vP = position; vL = w; vK = iO.w; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `varying vec3 vP, vCam, vL; varying float vK; varying mat3 vInv; uniform vec3 uCol; uniform float uTime, uK;
      float h3(vec3 p){ p = fract(p*vec3(.1031,.103,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); } float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 d = vP - vCam; vec3 a = (0.-vCam)/d, b = (1.-vCam)/d, lo = min(a,b), hi = max(a,b); float t0 = max(max(lo.x,lo.y),max(lo.z,0.)), t1 = min(hi.x,min(hi.y,hi.z)); bool inside = all(greaterThan(vCam,vec3(0.)))&&all(lessThan(vCam,vec3(1.)));
        if (inside ? !gl_FrontFacing == false : !gl_FrontFacing) discard; if (t1 <= t0) discard; if (inside) t0 = 0.; float wl = length(vL - cameraPosition), th = (t1-t0)*wl; float s = 0.; for (int i = 0; i < 5; i++) { float t = mix(t0, t1, (float(i)+.5)/5.); vec3 q = vCam + d*t; vec3 w = cameraPosition + (vL-cameraPosition)*t; float e = smoothstep(0.,.22,q.x)*smoothstep(1.,.78,q.x)*smoothstep(0.,.22,q.y)*smoothstep(1.,.78,q.y); s += e*(1.-q.z*.62)*smoothstep(1.,.86,q.z)*(.55+.9*n3(w*.55+vec3(uTime*.05,-uTime*.03,uTime*.04)))*smoothstep(.3,2.5,wl*t); }
        float f = 1.-exp(-s/5.*th*uK*vK); gl_FragColor = vec4(uCol*f, 1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.name = 'beams'; return mesh;
}
/** Motes that drift in a box and shine only where the baked sun reaches. boxes: [[x0,x1,y0,y1,z0,z1,count]] */
export function createDust(boxes) {
  let n = 0; for (const b of boxes) n += b[6]; const p = new Float32Array(n * 3), s = new Float32Array(n * 3); let o = 0; for (const b of boxes) for (let i = 0; i < b[6]; i++, o++) { p.set([b[0] + Math.random() * (b[1] - b[0]), b[2] + Math.random() * (b[3] - b[2]), b[4] + Math.random() * (b[5] - b[4])], o * 3); s.set([Math.random(), Math.random(), Math.random()], o * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uPx: { value: 500 }, tLC: K.tLC, tLB: K.tLB, uLO: K.uLO, uLS: K.uLS, uWarm: K.uWarm },
    vertexShader: `attribute vec3 aS; uniform float uTime, uPx; uniform highp sampler3D tLC, tLB; uniform vec3 uLO, uLS, uWarm; varying vec3 vC; void main(){ vec3 p = position + vec3(sin(uTime*(.1+aS.x*.2)+aS.y*40.), sin(uTime*(.13+aS.y*.15)+aS.z*40.)*.6, cos(uTime*(.09+aS.z*.2)+aS.x*40.))*(.5+aS.z*.8); vec3 q = (p-uLO)*uLS; float sun = smoothstep(.3,.9,texture(tLC,q).r), w = texture(tLB,q).r; vec4 e = viewMatrix*vec4(p,1.); float d = -e.z; vC = (vec3(.62,.72,.9)*sun*.55 + uWarm*w*w*1.1)*(.25+.75*aS.x*aS.x)*smoothstep(.3,1.4,d)*smoothstep(17.,9.,d); gl_Position = projectionMatrix*e; gl_PointSize = clamp((.006+.012*aS.y*aS.y)*uPx/max(d,.1), 1., 7.); if (vC.b + vC.r < .01) gl_Position = vec4(2.,2.,2.,1.); }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 q = gl_PointCoord*2.-1.; float d = dot(q,q); if (d > 1.) discard; gl_FragColor = vec4(vC*(1.-d), 1.); }' });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.name = 'dust'; return mesh;
}
