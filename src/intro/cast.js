// Who and what stands in front of the lens: the Impactor seen from outside, the fossil throne he slept in, the crust that breaks off him,
// drifting haze, the fire he wears when he falls, and the last king.
import * as THREE from 'three';
import { painted, clonePainted, G } from '../render/materials.js';
import { horn, merge, place, shard, plate } from '../sculpt/parts.js';
import { mats, paintGeo, mixHex } from '../weapons/mats.js';
import * as relic from '../weapons/relic.js';
import { createHero } from '../weapons/hero.js';
import { shell } from '../weapons/shield.js';
import { rng, fbm3, noise3, clamp, smoothstep, TAU } from '../core/util.js';
import { NOISE } from './glsl.js';

const E0 = new THREE.Euler(), V1 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), M4 = new THREE.Matrix4(), S1 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** The hero carries his own stage light in his materials. The film dims and colours it per shot and hands it back afterwards. */
const ST = relic.STAGE, ST0 = ST && { key: ST.uKKey.value.clone(), back: ST.uKBack.value.clone() };
export const stage = (key, back) => { if (!ST) return; ST.uKKey.value.setRGB(...key); ST.uKBack.value.setRGB(...back); };
export const stageOff = () => { if (!ST) return; ST.uKKey.value.copy(ST0.key); ST.uKBack.value.copy(ST0.back); };
const ANKLE = 0.13; // height of the ankle joint in the hero's bind pose

/** The hero as an actor: full control of his joints, his eyes and the fire in his cracks, without touching the copy the title screen uses. */
export function createActor() {
  const hero = createHero(), root = new THREE.Group(), B = hero.bones, kits = [mats('hero'), mats('world')], own = [], swap = new Map(); root.add(hero.root);
  const copy = (m) => { if (!m) return m; if (!swap.has(m)) { const c = m.userData?.u ? clonePainted(m) : m.clone(); if (c.uniforms?.uTime) c.uniforms.uTime = G.uTime; swap.set(m, c); own.push(c); } return swap.get(m); };
  const mine = kits.flatMap((k) => [k.eye, k.scar, k.armor, k.bone, k.skin, k.leather]).filter(Boolean), got = (n) => kits.map((k) => swap.get(k[n])).find(Boolean);
  hero.root.traverse((o) => { o.frustumCulled = false; if (!o.isMesh) return; o.castShadow = true; if (Array.isArray(o.material)) o.material = o.material.map((m) => (mine.includes(m) ? copy(m) : m)); });
  const eye = got('eye'), scar = got('scar'), dim = [eye, scar].map((m) => { if (!m) return () => {}; if (m.color) { const c = m.color.clone(); return (k) => m.color.copy(c).multiplyScalar(k); } const u = m.uniforms?.uHeat, h = u?.value; return (k) => { if (u) u.value = h * k; }; }), glow = [...swap.values()].filter((m) => m.userData?.u), glow0 = glow.map((m) => m.userData.u.uGlow?.value ?? 0);
  const pelvis0 = B.pelvis ? new THREE.Vector3(0, 1.2, 0) : null, foot = new THREE.Vector3();
  const plant = () => { hero.root.position.y = 0; root.updateMatrixWorld(true); let y = 1e9, k = 1; for (const n of ['footL', 'footR']) if (B[n]) { y = Math.min(y, root.worldToLocal(foot.setFromMatrixPosition(B[n].matrixWorld)).y); k = B[n].matrixWorld.getMaxScaleOnAxis() / root.matrixWorld.getMaxScaleOnAxis(); } if (y < 1e8) hero.root.position.y = ANKLE * k - y; };
  return { root, hero, bones: B,
    /** Weapons in hand or empty fists. */
    armed(on) { hero.shield && (hero.shield.root.visible = on); hero.gun && (hero.gun.root.visible = on); },
    /** eyes and cracks: 0 = dead stone, 1 = as in the game. */
    burn(eyes, cracks) { dim[0](eyes); dim[1](Math.max(0.004, cracks)); glow.forEach((m, i) => m.userData.u.uGlow && (m.userData.u.uGlow.value = glow0[i] * cracks)); },
    /** The hero's own standing pose with gun on the shoulder and shield low. head: extra [pitch, yaw]. */
    stand(dt, time, head) { hero.update(dt, { time, pose: 'title' }); if (hero.heap) hero.heap.visible = false; if (head && B.head) { B.head.rotation.x += head[0]; B.head.rotation.y += head[1]; } plant(); },
    /** Joint angles by name, [x, y, z] in radians from the bind pose (arms hanging out at 35 degrees). lift moves the pelvis. */
    pose(P, lift = 0) { if (hero.heap) hero.heap.visible = false; for (const n in B) B[n].rotation.set(...(P[n] || [0, 0, 0])); if (B.chest) B.chest.scale.setScalar(1); if (pelvis0) B.pelvis.position.copy(pelvis0).y += lift; plant(); },
    dispose() { own.forEach((m) => m.dispose()); hero.root.traverse((o) => { o.skeleton?.dispose(); if (o.isInstancedMesh) o.dispose(); }); } };
}

const boneP = (f, a = 0x2a1c14, b = 0xc9b189) => (x, y, z, nx, ny, nz, c) => { const n = fbm3(x * f, y * f, z * f, 3), s = noise3(y * f * 5 + n * 3, x, z) * 0.5 + 0.5; return mixHex(c, a, b, 0.4 + n * 0.8 + s * 0.3); };
const rockP = (f) => (x, y, z, nx, ny, nz, c) => mixHex(c, 0x15100f, 0x6c5c50, 0.38 + fbm3(x * f, y * f, z * f, 4) * 0.9 + (Math.sin(y * 21 + fbm3(x * 2, y * 2, z * 2, 2) * 6) > 0.4 ? 0.14 : 0));

/** The niche he was fossilised in: a fan of ribs, one huge ammonite behind his head, broken strata round his legs. Faces +Z, floor at y = 0. */
export function createThrone(M) {
  const root = new THREE.Group(), r = rng(77), add = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const ribs = []; for (let i = -7; i <= 7; i++) { const a = i * 0.215, s = Math.sin(a), c = Math.cos(a), L = 3.5 - Math.abs(i) * 0.1 + (i % 2 ? 0.55 : 0) + r.range(-0.15, 0.15); const P = (k, z) => [s * k * 1.06, 2.55 + c * k * 1.08, z]; ribs.push(horn([P(0.7, -1.0), P(L * 0.42, -1.25), P(L * 0.78, -0.95), P(L, -0.2 + r.range(-0.1, 0.15))], [0.2, 0.19, 0.12, 0.008], { sides: 9, segs: 22, flat: 1.35, ridges: 0.05 })); }
  add(paintGeo(merge(ribs), boneP(1.8)), M.bone);
  { const g = shell(7, 14, 3); g.scale(3.5, 3.5, 2.2); g.translate(0, 2.75, -1.35); add(g, M.bone); }
  const rock = []; for (let i = 0; i < 46; i++) { const a = r.range(-1.75, 1.75) + Math.PI, R = r.range(0.95, 2.7), h = r.range(0.5, 1.5) * (0.65 + 0.55 * R) * (Math.abs(a - Math.PI) > 1.2 ? 0.6 : 1); rock.push(place(shard([r.range(0.28, 0.62), h, r.range(0.26, 0.5)], { seed: 400 + i, detail: 2, rough: 0.2 }), [Math.sin(a) * R, h * 0.35, Math.cos(a) * R * 0.75 - 0.15], [r.range(-0.25, 0.25), r() * 3, -Math.sin(a) * r.range(0.1, 0.45)])); }
  for (const [R, y, h] of [[3.1, 0.0, 0.32], [2.35, 0.26, 0.3]]) { const o = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, k = R * (1 + 0.05 * Math.sin(i * 2.7)); o.push([Math.cos(a) * k, Math.sin(a) * k * 0.8]); } rock.push(place(plate(o, { depth: h, bevel: 0.05 }), [0, y + h * 0.5 - 0.1, 0], [-Math.PI / 2, 0, 0])); }
  for (const g of rock) g.deleteAttribute('uv'); add(paintGeo(merge(rock), rockP(1.4)), M.slab);
  return { root, top: 0.46 };
}

/** Stone crust on his body that bursts off. release(t) with t in seconds from the first crack. */
export function createCrust(mat) {
  const N = 150, r = rng(9), g = merge([shard([1, 0.8, 0.5], { seed: 3, detail: 1, rough: 0.3 })]); paintGeo(g, rockP(2)); const im = new THREE.InstancedMesh(g, mat, N); im.frustumCulled = false; im.castShadow = true;
  const P = Array.from({ length: N }, () => { // on the surface of a rough body: legs, belly, chest, shoulders, arms
    const k = r(), s = r.sign(), a = r() * TAU; let c, rad; if (k < 0.24) { c = [s * 0.21, r.range(0.15, 1.0), 0]; rad = 0.15; } else if (k < 0.62) { c = [r.range(-0.12, 0.12), r.range(1.15, 1.95), 0]; rad = 0.3; } else if (k < 0.78) { c = [s * 0.46, r.range(1.86, 2.08), 0]; rad = 0.2; } else { const u = r(); c = [s * (0.42 + 0.36 * u), 1.85 - 0.6 * u, 0]; rad = 0.13; }
    const n = [Math.sin(a), r.range(-0.25, 0.4), Math.cos(a)], z = r.range(0.05, 0.13) * (k > 0.24 && k < 0.62 ? 1.25 : 1); return { p: [c[0] + n[0] * rad, c[1] + n[1] * rad * 0.4, c[2] + n[2] * rad * 0.8], n, z, e: [r() * 6, r() * 6, r() * 6], w: [r.range(-7, 7), r.range(-7, 7), r.range(-7, 7)], v: r.range(1.1, 3.6), t: Math.abs(c[1] - 1.7) * 0.75 + r() * 0.5 };
  });
  return { mesh: im,
    release(t) { for (let i = 0; i < N; i++) { const q = P[i], d = Math.max(0, t - q.t), jit = t > 0 && d === 0 ? Math.sin(t * 90 + i) * 0.004 : 0; V1.set(q.p[0] + q.n[0] * q.v * d + jit, q.p[1] + (0.7 + q.n[1]) * q.v * 0.6 * d - 4.9 * d * d, q.p[2] + (q.n[2] + 0.3) * q.v * d); const low = q.z * 0.4; let sp = d; if (V1.y < low) { V1.y = low; sp = Math.min(d, 0.75); } im.setMatrixAt(i, M4.compose(V1, Q1.setFromEuler(E0.set(q.e[0] + q.w[0] * sp, q.e[1] + q.w[1] * sp, q.e[2] + q.w[2] * sp)), S1.setScalar(q.z))); } im.instanceMatrix.needsUpdate = true; },
    dispose() { im.dispose(); g.dispose(); } };
}

/** Soft smoke on a card that always faces the lens. Used behind a figure to cut it out, and in front to pass the lens. */
export function createHaze(color = 0xffffff, add = false) {
  const u = { uTime: G.uTime, uC: { value: new THREE.Color(color) }, uA: { value: 0 }, uS: { value: Math.random() * 9 }, uV: { value: 0.12 }, uK: { value: 1.6 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.); vec2 s=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz)); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }', fragmentShader: /* glsl */`${NOISE} uniform float uTime,uA,uS,uV,uK; uniform vec3 uC; varying vec2 vQ;
    void main(){ float r=length(vQ); vec3 p=vec3(vQ*uK+vec2(uS,-uTime*uV),uS+uTime*uV*.4); float n=fbm(p+fbm(p*1.3+4.,3)*.9,5); float a=smoothstep(1.,.1,r)*smoothstep(.25,.85,n+.12); a*=uA; ${add ? 'gl_FragColor=vec4(uC*a,1.);' : 'gl_FragColor=vec4(uC*(.45+n*.9),a);'} }` })); m.frustumCulled = false; m.renderOrder = 8;
  return { mesh: m, u, dispose() { m.geometry.dispose(); m.material.dispose(); } };
}

/** The coat of fire round a falling giant: torn ribbons that wrap back from the shield. Opens along +Y; the nose is at the origin. */
export function createSheath(n = 130) {
  const r = rng(3), SEG = 14, pos = [], idx = []; for (let i = 0; i <= SEG; i++) pos.push(-1, i / SEG, 0, 1, i / SEG, 0); for (let i = 0; i < SEG; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const a = new Float32Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const wide = i % 6 === 0; a.set([(i / n) * TAU * 7.03 + r() * 0.2, r.range(0.7, 1.25), r.range(4, 13), r() * 50], i * 4); b.set([wide ? r.range(0.3, 0.6) : r.range(0.035, 0.16), r.range(0, 0.35), wide ? 0.16 : r.range(0.4, 1.3), r.range(0.7, 1.5)], i * 4); } g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const u = { uTime: { value: 0 }, uA: { value: 0 } }, root = new THREE.Group();
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: /* glsl */`${NOISE} attribute vec4 iA,iB; uniform float uTime; varying vec2 vU; varying float vG,vS;
    // ribbons between him and the lens are thinned out, so he stays a black shape
    vec3 path(float s){ float a=iA.x+s*.35; float w=(vn(vec3(s*3.-uTime*2.4,iA.w,0.))-.5)*.5*s; float R=iA.y*1.25*sqrt(s+iB.y*.12)*(1.+.35*s)+w; return vec3(cos(a)*R,s*iA.z-.25+iB.y*.3,sin(a)*R); }
    void main(){ float s=position.y; vU=vec2(position.x,s); vec3 ro=normalize(mat3(modelViewMatrix)*vec3(cos(iA.x),0.,sin(iA.x))); vG=iB.z*mix(1.,.05,smoothstep(-.1,.45,ro.z)); vS=iA.w; vec4 p=modelViewMatrix*vec4(path(s),1.), q=modelViewMatrix*vec4(path(s+.03),1.); vec2 d=normalize(q.xy/-q.z-p.xy/-p.z+1e-6); p.xy+=vec2(-d.y,d.x)*position.x*iB.x*(.35+1.5*s); gl_Position=projectionMatrix*p; }`,
    fragmentShader: /* glsl */`${NOISE} uniform float uTime,uA; varying vec2 vU; varying float vG,vS; void main(){ float s=vU.y; float n=fbm(vec3(vU.x*1.3+vS,s*9.-uTime*9.,vS),4); float e=smoothstep(1.,.0,abs(vU.x)+(n-.5)*.9); float k=e*smoothstep(.3,.75,n+.25*(1.-s))*smoothstep(1.,.25,s)*smoothstep(0.,.05,s)*vG; vec3 c=mix(vec3(1.,.12,.012),vec3(1.,.5,.12),smoothstep(.7,.0,s))*k*1.7+vec3(1.,.8,.5)*k*k*exp(-s*5.)*1.8; gl_FragColor=vec4(c*uA,1.); }` })); m.frustumCulled = false; m.renderOrder = 12; root.add(m);
  const bow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; vec4 c=modelViewMatrix*vec4(0.,-.1,0.,1.); c.xy+=position.xy*2.3; gl_Position=projectionMatrix*c; }', fragmentShader: /* glsl */`${NOISE} uniform float uTime,uA; varying vec2 vQ; void main(){ float r=length(vQ); float n=fbm(vec3(vQ*3.,uTime*3.),4); float g=pow(max(1.-r,0.),2.6)*(.5+n); gl_FragColor=vec4((vec3(1.,.16,.02)*g*.5+vec3(1.,.6,.25)*pow(max(1.-r*1.5,0.),4.)*.9)*uA,1.); }` })); bow.frustumCulled = false; bow.renderOrder = 11; root.add(bow);
  return { root, u, dispose() { g.dispose(); m.material.dispose(); bow.geometry.dispose(); bow.material.dispose(); } };
}

/** Sparks and ash streaming past a point. dir: flow direction. Used in the break-out and round the king. */
export function createSparks(n = 260, { box = [4, 4, 4], flow = [0.3, 1.2, 0], size = 0.012, color = [6, 1.9, 0.35], life = 3 } = {}) {
  const r = rng(n), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r(), r(), r(), r()], i * 4); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uTime: G.uTime, uA: { value: 1 }, uB: { value: new THREE.Vector3(...box) }, uF: { value: new THREE.Vector3(...flow) }, uS: { value: size }, uC: { value: new THREE.Vector3(...color) }, uL: { value: life } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: /* glsl */`attribute vec4 iA; uniform vec3 uB,uF; uniform float uTime,uS,uL; varying vec2 vQ; varying float vL; void main(){ vQ=position.xy; float t=fract(uTime/uL*(.6+.8*iA.w)+iA.x*7.3); vec3 p=(iA.xyz-.5)*uB+uF*(t-.3)*uL*(.5+iA.y); p+=vec3(sin(t*9.+iA.w*30.),sin(t*7.+iA.y*40.),cos(t*8.+iA.z*30.))*.08*length(uF); vL=smoothstep(0.,.12,t)*smoothstep(1.,.45,t)*(.35+.65*iA.w); vec3 f=normalize(mat3(modelViewMatrix)*uF); vec4 mv=modelViewMatrix*vec4(p,1.); vec2 d=normalize(f.xy+1e-4); mv.xy+=(d*position.x*(1.+min(length(uF)*1.4,3.5)*(1.-abs(f.z)))+vec2(-d.y,d.x)*position.y)*uS*(.5+iA.z); gl_Position=projectionMatrix*mv; }`, fragmentShader: 'uniform vec3 uC; uniform float uA; varying vec2 vQ; varying float vL; void main(){ float a=smoothstep(1.,.1,length(vQ)); gl_FragColor=vec4(uC*a*vL*uA,1.); }' })); m.frustumCulled = false; m.renderOrder = 11;
  return { mesh: m, u, dispose() { g.dispose(); m.material.dispose(); } };
}

/** The last king. Resolves to null if the model cannot be loaded, and the shot falls back to the crater alone. */
export async function createKing() {
  try { const { createRex } = await import('../enemies/models/rex.js'), rig = createRex(), root = new THREE.Group(); root.add(rig.root); rig.root.traverse((o) => { o.frustumCulled = false; o.castShadow = false; });
    return { root, rig, pose(dt, time, t) { rig.update(dt, { time, speed: 0, strafe: 0, turn: 0, grounded: true, action: t > 0 && t < 1 ? 'roar' : null, t: clamp(t), aimYaw: 0, aimPitch: 0, hurt: 0, hurtSide: 1, stun: 0, telegraph: 0 }); }, dispose() { rig.dispose?.(); } };
  } catch (e) { console.warn('intro: no king', e); return null; }
}
export const fossilMats = () => ({ bone: painted({ tex: 'bone', space: 'object', scale: 0.7, rough: 0.62, bump: 1.25, contrast: 1.2, rim: 0.35 }), slab: painted({ tex: 'stone', space: 'object', scale: 0.7, rough: 0.78, bump: 1.25, contrast: 1.1, rim: 0.25 }) });
