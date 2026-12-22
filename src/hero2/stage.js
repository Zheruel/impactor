// The two pictures he stands in: the title (the causeway before the Gate Beast's burning mouth) and the ending (the floor of the crater, molten fall and burning temple behind).
//   const s = stage(E, game, 'title' | 'victory')   sets mood, light, hero, mist and leaves
//   s.update(dt, time)                              call every frame before world.update; moves camera and hero
//   s.focus                                         Vector3 to give world.update as the player position
//   s.leave()                                       puts light and scene back
import * as THREE from 'three';
import { KEEP, ADD, NOISE, filmTextures } from '../intro2/fxkit.js';
import { rng, smoothstep } from '../core/util.js';
const V = THREE.Vector3, D = Math.PI / 180;
/** hero: x, z, turn. cam: metres from the hero (x, height, z). yaw / pitch in degrees, fov vertical at 16:9. push: metres forward over 40 s. */
export const STAGES = {
  title: { hero: [0, -364.2, 2], cam: [0.35, 0.5, 8.5], yaw: 1.2, pitch: 8.7, fov: 33.5, push: 0.7, sway: 0.42, focus: [0, -374], base: 'ward',
    mood: { fog: [0.05, 0.066, 0.07], dens: 0.0088, hemi: 0.36, env: 0.42, key: 3.3, glow: [0.16, 0.055, 0.014], rain: 0.85, haze: 0.4, dark: 0.72 },
    rim: { c: [1, 0.4, 0.13], k: 8, from: [3.5, 0.2, -14] }, fill: { c: [0.62, 0.76, 1], k: 2.1, from: [-13, 9, 11] }, mist: [[0, 0.1, -4.2, 26, 2.2, 0.42, 0.7], [0, 0, -14, 46, 4.2, 0.45, 0.8], [0, 0, -34, 74, 9, 0.42, 0.35]], glow: [0, 6, -48, 30, 22, 0.28], leaves: true, ember: 5 },
  victory: { hero: [0, -640, -22], cam: [-1.75, 0.55, 5.3], yaw: -2.5, pitch: 13, fov: 50, push: 0.5, sway: 0.25, focus: [0, -648], base: 'throne',
    mood: { hemi: 0.34, env: 0.42, key: 3.4, rain: 0.35, glow: [0.2, 0.062, 0.014] },
    rim: { c: [1, 0.42, 0.13], k: 9, from: [-6, -0.9, -16] }, fill: { c: [0.7, 0.8, 1], k: 2.2, from: [-10, 9, 12] }, mist: [[3, 0, -9, 40, 3, 0.3, 0.8]], glow: null, leaves: false, ember: 11 },
};
const QUAD = 'varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
let kit = null;
/** Mist sheets, glow and foreground leaves. Built once, shared by both stages. */
function build() {
  if (kit) return kit; const root = new THREE.Group(); root.name = 'stage'; const uT = { value: 0 }, plane = new THREE.PlaneGeometry(1, 1), sheets = [];
  for (let i = 0; i < 3; i++) { const u = { uT, uS: { value: i * 7.3 }, uK: { value: 0.5 }, uHot: { value: 1 }, uSize: { value: new THREE.Vector2(20, 4) } }, m = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...KEEP, uniforms: u, vertexShader: QUAD, fragmentShader: `${NOISE} uniform float uT, uS, uK, uHot; uniform vec2 uSize; varying vec2 vU; varying vec3 vW; void main(){ vec2 p = (vU-.5)*uSize; float n = fbm2(p*.23+vec2(uT*.09+uS, -uT*.05),4), m = fbm2(p*.6+vec2(-uT*.13, uS-uT*.1),3); float a = smoothstep(.28,.85, n*.75+m*.42)*smoothstep(1.,.12,vU.y+(n-.5)*.35)*smoothstep(0.,.1,vU.y)*smoothstep(0.,.2,vU.x)*smoothstep(1.,.8,vU.x)*uK; float h = exp(-p.x*p.x/(uSize.x*uSize.x*.022))*uHot; vec3 c = mix(vec3(.05,.064,.07), vec3(.5,.17,.045), h); gl_FragColor = vec4(c*a, a*.8); }` })); m.frustumCulled = false; m.renderOrder = 4 - i; sheets.push(m); root.add(m); }
  const glow = new THREE.Mesh(plane, new THREE.ShaderMaterial({ ...ADD, depthTest: true, uniforms: { uT, uK: { value: 0.5 } }, vertexShader: QUAD, fragmentShader: `${NOISE} uniform float uT, uK; varying vec2 vU; varying vec3 vW; void main(){ vec2 p = (vU-.5)*2.; float d = length(p); float k = pow(max(0.,1.-d),2.2)*(.75+.25*fbm2(p*3.+vec2(0.,-uT*.4),3)); gl_FragColor = vec4(vec3(1.,.3,.07)*k*uK, 0.); }` })); glow.frustumCulled = false; glow.renderOrder = 1; root.add(glow);
  // leaves close to the lens: dark, soft, wet along the edge the fire catches
  const r = rng(31), A = [], B = [], g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1, 5, 5), P = q.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, -0.35 * P.getX(i) ** 2 - 0.2 * (P.getY(i) + 0.5) ** 2); q.translate(0, 0.5, 0); g.index = q.index; g.setAttribute('position', P); g.setAttribute('uv', q.attributes.uv);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 8; A.push(s * (1.32 + r() * 0.42 - u * 0.04), -0.98 + u * 0.62 + r.range(-0.1, 0.1), -2.35 - r() * 0.8, r.range(0.5, 0.95)); B.push(Math.floor(r() * 3), -s * r.range(0.25, 1.15), r.range(-0.5, 0.5), r() * 6.28); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4; const lu = { tL: { value: null }, uT, uX: { value: 1 } };
  const leaves = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...KEEP, side: THREE.DoubleSide, uniforms: lu, vertexShader: 'attribute vec4 iA, iB; uniform float uT, uX; varying vec2 vU; varying float vK; void main(){ vec3 q = position*iA.w; float w = sin(uT*.9+iB.w)*.05+sin(uT*2.3+iB.w*2.)*.015, a = iB.y+w, c = cos(iB.z), s = sin(iB.z); q.xz = mat2(c,-s,s,c)*q.xz; c = cos(a); s = sin(a); q.xy = mat2(c,s,-s,c)*q.xy; vec3 p = vec3(iA.x*uX, iA.y, iA.z)+q; vK = smoothstep(.0,1.,uv.y); vU = (uv*.96+.02+vec2(mod(iB.x,2.), 1.-floor(iB.x*.5)))*.5; gl_Position = projectionMatrix*vec4(p,1.); }', fragmentShader: 'uniform sampler2D tL; varying vec2 vU; varying float vK; void main(){ vec4 t = texture2D(tL,vU,2.2); float a = smoothstep(.12,.72,t.a); if (a < .01) discard; vec3 c = t.rgb*vec3(.24,.32,.27)*(.3+.7*vK) + vec3(.02,.007,.002)*vK*(1.-t.a*.6); gl_FragColor = vec4(c*a, a); }' })); leaves.frustumCulled = false; leaves.renderOrder = 20; leaves.visible = false; root.add(leaves); filmTextures().then((t) => { lu.tL.value = t.leaves; });
  return (kit = { root, uT, sheets, glow, leaves, lu });
}
export function stage(E, game, kind) {
  const S = STAGES[kind], w = game.world, L = w.lights, h = game.hero, K = build(), c = E.camera, focus = new V(S.focus[0], 0, S.focus[1]), at = new V(S.hero[0], w.zones[S.base].center.y, S.hero[1]), keep = { cool: [L.cool.color.clone(), L.cool.intensity], fill: [L.fill.color.clone(), L.fill.intensity], follow: L.follow, fov: c.fov }; let em = 0, on = true;
  const g = game.phys.ground(at.x, at.y + 3, at.z, 12); if (g) at.y = g.y; focus.y = at.y + 1.6;
  const mood = `stage-${kind}`; w.moods[mood] = { ...w.moods[S.base], ...S.mood }; w.setMoodNow(mood);
  h.root.visible = true; h.root.position.copy(at); h.root.rotation.set(0, S.hero[2] * D, 0); h.update(0, { time: 0, pose: kind });
  const put = (l, d) => { l.target.position.copy(at); l.position.set(at.x + d.from[0], at.y + d.from[1], at.z + d.from[2]); }, dress = (l, d) => { l.color.setRGB(...d.c); l.intensity = d.k; };
  dress(L.cool, S.rim); dress(L.fill, S.fill); L.follow = (p) => { keep.follow.call(L, p); put(L.cool, S.rim); put(L.fill, S.fill); };
  E.scene.add(K.root); K.sheets.forEach((m, i) => { const q = S.mist[i]; m.visible = !!q; if (!q) return; m.position.set(at.x + q[0], at.y + q[1] + q[4] / 2 - 0.1, at.z + q[2]); m.scale.set(q[3], q[4], 1); const u = m.material.uniforms; u.uSize.value.set(q[3], q[4]); u.uK.value = q[5]; u.uHot.value = q[6]; }); K.glow.visible = !!S.glow; if (S.glow) { K.glow.position.set(at.x + S.glow[0], at.y + S.glow[1], at.z + S.glow[2]); K.glow.scale.set(S.glow[3], S.glow[4], 1); K.glow.material.uniforms.uK.value = S.glow[5]; }
  const p = new V(), api = { kind, mood, focus, at, S,
    update(dt, t) {
      if (!on) return; K.uT.value = t; K.leaves.visible = S.leaves && !!K.lu.tL.value;
      // wider windows see more to the sides, narrower ones step back so he never leaves the frame
      const asp = c.aspect || 16 / 9, back = asp < 1.5 ? 1.5 / asp : 1, k = smoothstep(0, 40, t) * S.push, a = Math.sin(t * 0.13) * S.sway; K.lu.uX.value = asp / (16 / 9);
      p.set(at.x + S.cam[0] * back + a, at.y + S.cam[1] + Math.sin(t * 0.31) * 0.035, at.z + (S.cam[2] - k) * back); c.position.copy(p); if (c.fov !== S.fov) { c.fov = S.fov; c.updateProjectionMatrix(); } c.rotation.set((S.pitch + Math.sin(t * 0.23) * 0.15) * D, S.yaw * D + Math.atan2(a, S.cam[2] + 6), 0, 'YXZ');
      h.update(dt, { time: t, pose: kind }); em += dt * S.ember; while (em > 1) { em--; p.set(at.x + (Math.random() - 0.5) * 9, at.y + 0.15, at.z - 1.5 - Math.random() * 7); game.fx.embers(p, 1, { spread: 0.5, up: 1.6, life: 3 }); }
    },
    leave() { if (!on) return; on = false; for (const n of ['cool', 'fill']) { L[n].color.copy(keep[n][0]); L[n].intensity = keep[n][1]; } L.follow = keep.follow; K.root.removeFromParent(); h.root.visible = false; h.root.rotation.set(0, 0, 0); c.fov = keep.fov; c.updateProjectionMatrix(); },
  }; api.update(0, 0); return api;
}
