// Far-off eyes: past about 12 m every enemy shows its kind by the light in its eyes. One draw call for all of them.
//  colour, half the gap between the eyes (m), size (m)
import * as THREE from 'three';
const KIND = { thrall: [[1, 0.36, 0.05], 0.04, 0.045], raptor: [[1, 0.8, 0.34], 0.07, 0.045], spitter: [[1, 0.07, 0.1], 0.11, 0.06], warhorn: [[1, 0.24, 0.04], 0.13, 0.08], anky: [[1, 0.5, 0.1], 0.16, 0.08], behemoth: [[1, 0.3, 0.05], 0.3, 0.16] };
const MAX = 40, _p = new THREE.Vector3();
export class FarEyes {
  constructor(scene) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.P = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.D = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const [n, a] of [['iP', this.P], ['iC', this.C], ['iD', this.D]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    g.instanceCount = 0; const m = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 iP, iC, iD; varying vec2 vQ; varying vec3 vC; varying vec2 vS; void main(){
        vec4 v = viewMatrix*vec4(iP.xyz,1.); float z = max(1.,-v.z), px = z*.0013; /* never thinner than about a pixel and a half */
        vec3 side = normalize((viewMatrix*vec4(iD.xyz,0.)).xyz); float gap = max(iC.w, px*1.7), s = max(iD.w, px*1.25);
        vec2 ext = vec2(gap+s*2.2, s*2.2); v.xyz += normalize(-v.xyz)*min(.7,z*.2); v.xy += position.xy*ext; vQ = position.xy*ext/s; vS = vec2(gap/s*mix(.35,1.,abs(side.x)), iP.w); vC = iC.rgb; gl_Position = projectionMatrix*v; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying vec2 vS; void main(){ vec2 a = vec2(abs(vQ.x)-vS.x, vQ.y); float d = dot(a,a); float k = exp(-d*2.6)*1.5 + exp(-d*.75)*.28; gl_FragColor = vec4((vC+vec3(.35)*exp(-d*7.))*k*vS.y, 0.); }` });
    const o = this.mesh = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; scene.add(o);
  }
  update(list, eye) {
    let n = 0; const P = this.P.array, C = this.C.array, D = this.D.array;
    for (const e of list) {
      const K = KIND[e.type]; if (!K || e.dead || !e.active || n >= MAX || e.rig.gore?.cut?.has('head')) continue; const h = (e._head ??= e.rig.hits.find((q) => q.part === 'head') || e.rig.hits[0]); h.bone.localToWorld(_p.copy(h.offset)); const dx = eye.x - _p.x, dz = eye.z - _p.z, d = Math.hypot(dx, dz) || 1, face = (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / d;
      const k = Math.min(1, Math.max(0, (d - 9) / 9)) * Math.min(1, Math.max(0, (face + 0.15) / 0.5)); if (k <= 0) continue; const i = n++ * 4;
      P[i] = _p.x + Math.sin(e.yaw) * e.radius * 0.3; P[i + 1] = _p.y; P[i + 2] = _p.z + Math.cos(e.yaw) * e.radius * 0.3; P[i + 3] = k * 1.25; C[i] = K[0][0]; C[i + 1] = K[0][1]; C[i + 2] = K[0][2]; C[i + 3] = K[1]; D[i] = Math.cos(e.yaw); D[i + 1] = 0; D[i + 2] = -Math.sin(e.yaw); D[i + 3] = K[2];
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) this.P.needsUpdate = this.C.needsUpdate = this.D.needsUpdate = true;
  }
}
