// Falling rain: one instanced draw of long thin streaks in a box that wraps around the camera, plus splashes on the ground close by.
import * as THREE from 'three';
import { G } from '../render/materials.js';
import { rng } from '../core/util.js';
export function createRain(scene, { drops = 5200, splashes = 700 } = {}) {
  const r = rng(77), g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new Float32Array(drops * 4); for (let i = 0; i < a.length; i++) a[i] = r(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4));
  const u = { uTime: G.uTime, uAmt: { value: 1 }, uCol: { value: new THREE.Color(0.3, 0.34, 0.4) }, uFloor: { value: 0 } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 iR; uniform float uTime, uAmt; varying float vA; varying float vT; void main(){ vec3 B = vec3(34.,22.,34.); vec3 wind = normalize(vec3(.16,-1.,.09)); float sp = 19. + iR.w*8.; vec3 p = vec3(iR.x*B.x, iR.y*B.y, iR.z*B.z) + wind*uTime*sp; p = cameraPosition + mod(p - cameraPosition + B*.5, B) - B*.5; vec3 toC = cameraPosition - p; float d = length(toC); vec3 rt = normalize(cross(wind, toC)); float len = .42 + iR.w*.5; float w = .0032 + d*.00042; vT = position.y + .5; vA = (step(iR.w, uAmt*1.1))*smoothstep(.9,2.6,d)*smoothstep(17.,11.,d)*.2; vec3 q = p + rt*position.x*w*2. - wind*position.y*len; gl_Position = projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: 'uniform vec3 uCol; varying float vA, vT; void main(){ gl_FragColor = vec4(uCol, vA*smoothstep(0.,.3,vT)*smoothstep(1.,.5,vT)); }' });
  const mesh = new THREE.Mesh(g, m); g.instanceCount = drops; mesh.frustumCulled = false; mesh.renderOrder = 9; scene.add(mesh);
  return { mesh, u, set(amount, fog) { u.uAmt.value = amount; mesh.visible = amount > 0.02; u.uCol.value.setRGB(fog.r * 4 + 0.1, fog.g * 4 + 0.1, fog.b * 4 + 0.1); } };
}
