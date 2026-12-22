// Helpers for the two huge creatures: fused multi-resolution sculpts, molten skin, flame cards, leg IK, planted gait, inertial pose blending.
import * as THREE from 'three';
import { painted, G as SHARED } from '../../render/materials.js';
import { getTextures } from '../../render/textures.js';
import { Sculpt } from '../../sculpt/sdf.js';
import { horn, shard, merge, tint, place } from '../../sculpt/parts.js';
import { clamp, lerp, fbm3, rng, smoothstep } from '../../core/util.js';
import { Flinch, MAXW, WOUND } from './shared-horde.js';

// ---------------------------------------------------------------- geometry
/** Combine several Sculpt.build() results that use the same bones into one skinned geometry, one group per slot. fx(x,y,z,nx,ny,nz,slot,boneName) -> [crack, bounceA, bounceB]. */
export function fuse(defs, builds, fx) {
  const slots = [...new Set(builds.flatMap((b) => b.slots))]; let nv = 0, ni = 0; for (const b of builds) { nv += b.geometry.attributes.position.count; ni += b.geometry.index.count; }
  const at = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), color: new Float32Array(nv * 3), skinIndex: new Uint16Array(nv * 4), skinWeight: new Float32Array(nv * 4) };
  const aFx = new Float32Array(nv * 3), idx = new Uint32Array(ni), base = []; let vo = 0;
  for (const b of builds) { base.push(vo); for (const k in at) at[k].set(b.geometry.attributes[k].array, vo * (k.startsWith('skin') ? 4 : 3)); vo += b.geometry.attributes.position.count; }
  const g = new THREE.BufferGeometry(); let io = 0; const slotOf = new Uint8Array(nv);
  slots.forEach((s, si) => { const start = io; builds.forEach((b, bi) => { const li = b.slots.indexOf(s); if (li < 0) return; const src = b.geometry.index.array; for (const gr of b.geometry.groups) if (gr.materialIndex === li) for (let i = 0; i < gr.count; i++) { const v = src[gr.start + i] + base[bi]; idx[io++] = v; slotOf[v] = si; } }); g.addGroup(start, io - start, si); });
  if (fx) { const P = at.position, N = at.normal; for (let i = 0; i < nv; i++) { const r = fx(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], slots[slotOf[i]], defs[at.skinIndex[i * 4]].name); if (r) { aFx[i * 3] = r[0]; aFx[i * 3 + 1] = r[1] || 0; aFx[i * 3 + 2] = r[2] || 0; } } }
  for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k], k.startsWith('skin') ? 4 : 3)); g.setAttribute('aFx', new THREE.BufferAttribute(aFx, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  const index = Object.fromEntries(defs.map((d, i) => [d.name, i]));
  const instantiate = (materials, extras = []) => {
    const root = new THREE.Group(), bones = {}, mesh = new THREE.SkinnedMesh(g, slots.map((s) => { if (!materials[s]) throw new Error(`no material for slot ${s}`); return materials[s]; }));
    const list = defs.map((d) => { const o = new THREE.Bone(); o.name = d.name; bones[d.name] = o; return o; });
    defs.forEach((d, i) => { const q = d.parent ? defs[index[d.parent]].pos : [0, 0, 0]; list[i].position.set(d.pos[0] - q[0], d.pos[1] - q[1], d.pos[2] - q[2]); list[i].userData.rest = list[i].position.clone(); list[i].userData.model = new THREE.Vector3(...d.pos); (d.parent ? bones[d.parent] : mesh).add(list[i]); });
    mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); const bs = g.boundingSphere.clone(); bs.radius *= 1.3; mesh.boundingSphere = bs; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    const ex = extras.map(([geo, mat]) => { const m = new THREE.SkinnedMesh(geo, mat); m.bind(mesh.skeleton, mesh.bindMatrix); m.boundingSphere = bs; m.castShadow = m.receiveShadow = false; m.renderOrder = 5; root.add(m); return m; });
    return { root, mesh, bones, extras: ex };
  };
  return { geometry: g, slots, defs, index, instantiate };
}
/** Predator skull, about 1 m long, facing +Z, centred. Cached. */
let _skull = null;
export function skull() {
  if (_skull) return _skull; const s = new Sculpt({ cell: 0.1 });
  s.ellipsoid('root', [0, 0.08, -0.18], [0.3, 0.27, 0.34], { k: 0.1 }).limb('root', [0, 0.02, 0.1], [0, -0.06, 0.48], 0.2, 0.12, { k: 0.12 });
  s.sym((x) => { s.limb('root', [x * 0.26, 0.0, -0.1], [x * 0.17, -0.08, 0.25], 0.08, 0.06, { k: 0.06 }); s.limb('root', [x * 0.08, 0.27, 0.05], [x * 0.28, 0.2, 0.0], 0.08, 0.06, { k: 0.05 }); s.ball('root', [x * 0.19, 0.11, 0.17], 0.115, { carve: true, k: 0.03 }); s.ball('root', [x * 0.06, 0.03, 0.56], 0.05, { carve: true, k: 0.02 }); });
  const b = s.build({ skinned: false, paint: (i, c) => c.setRGB(0.3, 0.19, 0.1).multiplyScalar(0.55 + 0.6 * clamp(i.ny * 0.5 + 0.5)) }).geometry; const L = [b];
  s.sym((x) => { for (let i = 0; i < 4; i++) L.push(tint(horn([[x * (0.16 - i * 0.02), -0.12, 0.2 + i * 0.09], [x * (0.17 - i * 0.02), -0.28 - (i === 2 ? 0.07 : 0), 0.24 + i * 0.09]], [0.035, 0.004], { sides: 4, segs: 1 }), 0xcaa873)); });
  return (_skull = merge(L));
}
/** Chain of iron links hung between two points with sag (m). */
export function chain(a, b, sag, link = 0.16, thick = 0.032) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n0 = 24, pts = []; for (let i = 0; i <= n0; i++) { const t = i / n0, p = A.clone().lerp(B, t); p.y -= sag * 4 * t * (1 - t); pts.push(p); }
  const c = new THREE.CatmullRomCurve3(pts), n = Math.max(2, Math.round(c.getLength() / (link * 1.35))), out = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, g = new THREE.TorusGeometry(link * 0.55, thick, 4, 7).deleteAttribute('uv'); g.scale(1.45, 0.85, 1); q.setFromUnitVectors(X, c.getTangentAt(t)); q2.setFromAxisAngle(X, i % 2 ? Math.PI / 2 : 0); out.push(g.applyMatrix4(m.compose(c.getPointAt(t), q.multiply(q2), new THREE.Vector3(1, 1, 1)))); }
  return merge(out);
}
/** Lathe-turned solid along +Z: rings = [[z, radius], ...]. */
export function turned(rings, sides = 14) { const g = new THREE.LatheGeometry(rings.map(([z, r]) => new THREE.Vector2(Math.max(r, 1e-3), z)), sides); g.deleteAttribute('uv'); g.rotateX(Math.PI / 2); g.computeVertexNormals(); return g; }
/** Colour variation baked per vertex: base colour times painterly noise. */
export function weather(g, base, { seed = 0, amt = 0.35, f = 2.5, rust = null, rustAmt = 0.6, edge = 0 } = {}) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3), c = new THREE.Color(base), r = new THREE.Color(rust ?? base); const nn = g.attributes.normal;
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amt * 1.6 * fbm3(x * f + seed, y * f, z * f, 3); let m = rust === null ? 0 : smoothstep(0.0, 0.35, fbm3(x * f * 0.8 + 9 + seed, y * f * 0.8, z * f * 0.8, 3) + 0.05) * rustAmt; const e = 1 + edge * Math.max(0, nn ? nn.getY(i) : 0); a[i * 3] = lerp(c.r, r.r, m) * k * e; a[i * 3 + 1] = lerp(c.g, r.g, m) * k * e; a[i * 3 + 2] = lerp(c.b, r.b, m) * k * e; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** Horn with growth rings, grime in the grooves and a charred tip. */
export function boneHorn(pts, radii, { sides = 8, segs = 16, ridges = 0.16, base = 0xb08a58, tip = 0x1c100c, root = 0x3a2016, seed = 1, flat = 1 } = {}) {
  const g = horn(pts, radii, { sides, segs, ridges, flat }), n = g.attributes.position.count, p = g.attributes.position, a = new Float32Array(n * 3), B = new THREE.Color(base), T = new THREE.Color(tip), R = new THREE.Color(root), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const r = i >= (segs + 1) * sides ? (i === n - 1 ? segs : 0) : Math.floor(i / sides), t = r / segs; c.copy(R).lerp(B, smoothstep(0.0, 0.22, t)).lerp(T, smoothstep(0.5, 1, t) * 0.92); c.multiplyScalar((r % 2 ? 0.62 : 1.05) * (1 + 0.55 * fbm3(p.getX(i) * 3 + seed, p.getY(i) * 3, p.getZ(i) * 3, 2))); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
/** Generic chunk of meat for gibs, unit-ish size, centred. */
let _meat = null;
export function meat() {
  if (_meat) return _meat; const s = new Sculpt({ cell: 0.13 }); s.ellipsoid('root', [0, 0, 0], [0.42, 0.3, 0.5], { k: 0.2 }).ball('root', [0.25, 0.12, 0.2], 0.26, { k: 0.15 }).ball('root', [-0.25, -0.05, -0.25], 0.25, { k: 0.15 }); s.displace((x, y, z) => fbm3(x * 5, y * 5, z * 5, 2) * 0.08, 0.08);
  const g = s.build({ skinned: false, paint: (i, c) => c.setRGB(0.13, 0.012, 0.008).multiplyScalar(1 + 0.8 * fbm3(i.x * 4, i.y * 4, i.z * 4, 2)) }).geometry; return (_meat = merge([g, tint(horn([[-0.2, 0, -0.6], [0, 0.05, 0], [0.15, 0, 0.75]], [0.1, 0.07, 0.11], { sides: 6, segs: 4 }), 0xcfae7c)]));
}

// ---------------------------------------------------------------- materials
/** painted() plus hand-placed magma cracks (aFx.x mask), baked light bounce (aFx.yz) and a parry telegraph glow. Live uniforms: uCrack (how far cracks open), uHot (brightness), uBounceA/B (colour), uTele (0..1). */
export function molten({ crackScale = 0.24, crack = 0.4, hot = 1, tele = 1, teleMask = false, ...o } = {}) {
  const m = painted({ space: 'object', ...o }), u = m.userData.u, base = m.onBeforeCompile, key = m.customProgramCacheKey;
  Object.assign(u, { tCrk: { value: getTextures().stone }, uCrkS: { value: crackScale }, uCrack: { value: crack }, uHot: { value: hot }, uBounceA: { value: new THREE.Color(0) }, uBounceB: { value: new THREE.Color(0) }, uTele: { value: 0 }, uTeleK: { value: tele }, uTeleM: { value: teleMask ? 1 : 0 } });
  m.customProgramCacheKey = () => `${key()}-molten`;
  m.onBeforeCompile = (s, r) => {
    base(s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aFx; varying vec3 vFx;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vFx = aFx;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFx; uniform sampler2D tCrk; uniform float uCrkS, uCrack, uHot, uTele, uTeleK, uTeleM; uniform vec3 uBounceA, uBounceB; float cLine, cHalo;
      float cav(vec3 p, vec3 w){ return texture2D(tCrk,p.zy).a*w.x + texture2D(tCrk,p.xz).a*w.y + texture2D(tCrk,p.xy).a*w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 cw = pow(abs(normalize(vPN)), vec3(6.)); cw /= cw.x+cw.y+cw.z; float a = cav(vPP*uCrkS, cw), b = cav(vPP*uCrkS*2.3+.31, cw); float th = clamp(vFx.x*uCrack, 0., 1.3);
          cLine = max(1.-smoothstep(th*.12, th*.6+.004, a), (1.-smoothstep(th*.05, th*.36+.004, b))*.8) * smoothstep(.04,.2,th); cHalo = (1.-smoothstep(0., .5+th*.3, a)) * smoothstep(.02,.3,th); diffuseColor.rgb *= mix(1., .22, max(cHalo*.8, cLine)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fl = .72 + .28*sin(uTime*1.9 - vPP.y*1.6 + vPP.z*1.1) ; float e = cLine; totalEmissiveRadiance += (vec3(1.,.07,.008)*.9*sqrt(max(e,0.)) + vec3(1.,.3,.03)*2.4*e*e + vec3(1.,.72,.25)*2.6*pow(e,6.)*min(uCrack*1.4,1.)) * uHot * fl + vec3(1.,.09,.01)*cHalo*.1*uHot*uCrack;
          float tn = .35+1.1*pTone; totalEmissiveRadiance += (uBounceA*vFx.y + uBounceB*vFx.z*(1.-uTeleM)) * tn * (.4+.6*pCav); totalEmissiveRadiance += vec3(.0357,1.,.745) * uTele * uTeleK * mix(1., vFx.z, uTeleM) * (.6 + 1.1*pTone); }`);
  };
  return m;
}
/** Tones down painted()'s uHeat so it lights the crevices without bleaching a whole giant. k: crevice strength, b: overall wash. */
export function tame(m, k = 0.5, b = 0.05) {
  const base = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => `${key()}-h${k}-${b}`;
  m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('vec3(1.,.62,.2), uHeat)', 'vec3(1.,.34,.05), uHeat)').replace(/\(cr\*[\d.]+ \+ [\d.]+\*uHeat\*uHeat\)/, `(pow(cr, 1.7)*${(k * 5).toFixed(3)} + ${b.toFixed(3)}*uHeat*uHeat)`); }; return m;
}
/** Adds shot wounds to a painted() or molten() material: torn hide, wet meat, bone in the deepest part. Driven by woundRig(). melt: the material has magma cracks to put out. */
export function gored(m, melt = true) {
  const u = m.userData.u, base = m.onBeforeCompile, key = m.customProgramCacheKey; Object.assign(u, { uW: { value: Array.from({ length: MAXW }, () => new THREE.Vector4(0, 0, 0, 1)) }, uWn: { value: 0 } }); m.customProgramCacheKey = () => `${key()}-gored${melt}`;
  m.onBeforeCompile = (s, r) => { base(s, r); Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('uEdge * pow(', 'uEdge * (1. - wR) * pow(').replace('uRimPower * fr', 'uRimPower * (1. - wR) * fr').replace('#include <common>', `#include <common>\n uniform vec4 uW[${MAXW}]; uniform float uWn; float wR; ${WOUND}`)
      .replace('#include <roughnessmap_fragment>', `{ wR = 0.; if (uWn > 0.) { float d = woundAt(vPP), dn = d + (pTone - .5)*.42, ink = smoothstep(-.75, .05, d + (pTone - .62)*1.5) * step(-.9, d); float lip = smoothstep(-.02, .05, dn) * (1. - smoothstep(.07, .16, dn)); wR = smoothstep(.05, .13, dn); float bn = smoothstep(.62, .72, dn + (pCav - .5)*.2);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .005, .004)*(.5 + pTone), ink*.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .2, .14), lip*.8); vec3 raw = mix(vec3(.03, .001, .001), vec3(.45, .025, .014), smoothstep(.3, .72, pTone*.6 + pCav*.4)) * mix(1., .55, smoothstep(0., .5, d)); diffuseColor.rgb = mix(mix(diffuseColor.rgb, raw, wR), vec3(.3, .22, .15)*(.55 + .7*pTone), bn); ${melt ? 'cLine *= 1. - wR; cHalo *= 1. - wR;' : ''} } }
        #include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .3 + .2*pTone, wR);`); }; return m;
}
const wM0 = new THREE.Matrix4(), wV0 = new THREE.Vector3(), wD0 = new THREE.Vector3(), wX0 = new THREE.Vector3(), snaps = new WeakMap();
/** Gives a giant rig hurtAt(part, worldPoint, dir, amount): wounds on the gored() materials in mats, and a spring flinch on the bones in springs. */
export function woundRig(rig, mats, springs, { r = 0.2, max = 0.5, kick = 5 } = {}) {
  const mesh = rig.mesh, geo = mesh.geometry, W = Array.from({ length: MAXW }, () => new THREE.Vector4(0, 0, 0, 1)); for (const m of mats) m.userData.u.uW.value = W; let n = 0; rig.flinch = new Flinch(rig.bones, springs);
  let snap = snaps.get(geo); if (!snap) { const P = geo.attributes.position, st = Math.max(1, Math.floor(P.count / 2200)), a = []; for (let i = 0; i < P.count; i += st) a.push(P.getX(i), P.getY(i), P.getZ(i)); snaps.set(geo, (snap = new Float32Array(a))); }
  rig.hurtAt = (part, pt, dir, amount = 0.5) => {
    let best = null, bd = 1e9; for (const h of rig.hits) { h.bone.localToWorld(wV0.copy(h.offset)); const d = wV0.distanceTo(pt) - h.r + (part && h.part !== part ? 0.4 : 0); if (d < bd) { bd = d; best = h; } } const bi = best ? mesh.skeleton.bones.indexOf(best.bone) : -1; if (bi < 0) return;
    // World point back to the rest pose, then onto the hide.
    wM0.multiplyMatrices(best.bone.matrixWorld, mesh.skeleton.boneInverses[bi]).invert(); wV0.copy(pt).applyMatrix4(wM0); let mi = 0, md = 1e9; for (let i = 0; i < snap.length; i += 3) { const d = (snap[i] - wV0.x) ** 2 + (snap[i + 1] - wV0.y) ** 2 + (snap[i + 2] - wV0.z) ** 2; if (d < md) { md = d; mi = i; } } wV0.lerp(wD0.set(snap[mi], snap[mi + 1], snap[mi + 2]), 0.8);
    const r0 = r * (0.7 + 0.75 * Math.sqrt(amount)); let w = null; for (let i = 0; i < n; i++) if (Math.hypot(W[i].x - wV0.x, W[i].y - wV0.y, W[i].z - wV0.z) < W[i].w * 0.85) { w = W[i]; w.w = Math.min(max, Math.cbrt(w.w ** 3 + r0 ** 3)); break; }
    if (!w) { if (n < MAXW) w = W[n++]; else { w = W[0]; for (const o of W) if (o.w < w.w) w = o; } w.set(wV0.x, wV0.y, wV0.z, r0); } for (const m of mats) m.userData.u.uWn.value = n; rig.wounds = n; if (!dir) return;
    let b = best.bone, k = amount * kick; for (let i = 0; i < 4 && b?.isBone; i++) { b.getWorldPosition(wV0); wD0.copy(pt).sub(wV0); if (wD0.lengthSq() < 0.01) wD0.set(0, 0.1, 0); wX0.crossVectors(wD0.normalize(), dir); const l = wX0.length(); if (l > 0.05) rig.flinch.push(b.name, wX0.divideScalar(l), k * (0.45 + 0.55 * l)); k *= 0.55; b = b.parent; }
  };
  const up = rig.update; rig.update = (dt, p) => { up(dt, p.time === undefined ? { ...p, time: 0 } : p); if (p.action !== 'death') rig.flinch.apply(dt); }; return rig;
}
/** Unlit HDR material that takes its colour from vertex colours; .color is the live multiplier. */
export const vglow = (opts = {}) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, ...opts }); m.toneMapped = false; return m; };
/** Paint a geometry with an HDR gradient: fn(x,y,z) -> [r,g,b]. */
export function hdr(g, fn) { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = typeof fn === 'function' ? fn(p.getX(i), p.getY(i), p.getZ(i)) : fn; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }

// ---------------------------------------------------------------- fire
/** Skinned upright flame and ember cards in one draw call. list: [{ bone, pos, w, h, group 0..7, ember? }]. uFire[group] scales each group. Group 3 burns parry-cyan. */
export function flameGeo(list, boneIndex) {
  const n = list.length, pos = new Float32Array(n * 12), si = new Uint16Array(n * 16), sw = new Float32Array(n * 16), aF = new Float32Array(n * 16), aG = new Float32Array(n * 12), idx = []; const r = rng(77);
  list.forEach((f, i) => { const seed = r() * 50; [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach((c, j) => { const v = i * 4 + j; pos.set(f.pos, v * 3); si[v * 4] = boneIndex[f.bone]; sw[v * 4] = 1; aF.set([c[0], c[1], f.w, f.h], v * 4); aG.set([seed, f.group || 0, f.ember ? 1 : 0], v * 3); }); idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('aF', new THREE.BufferAttribute(aF, 4)); g.setAttribute('aG', new THREE.BufferAttribute(aG, 3)); g.setIndex(idx); return g;
}
export function flameMat() {
  const u = { uTime: SHARED.uTime, uFire: { value: new Float32Array(8) }, uLean: { value: new THREE.Vector3() } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `#include <common>
      #include <skinning_pars_vertex>
      attribute vec4 aF; attribute vec3 aG; uniform float uFire[8]; uniform vec3 uLean; uniform float uTime; varying vec2 vU; varying vec3 vG; varying float vI;
      void main(){ vec3 transformed = position;
        #include <skinbase_vertex>
        #include <skinning_vertex>
        vec4 wp = modelMatrix * vec4(transformed, 1.); float I = uFire[int(aG.y + .5)]; vec3 toC = cameraPosition - wp.xyz; vec3 side = normalize(vec3(toC.z, 0., -toC.x)); vU = aF.xy; vG = aG; vI = I;
        float s = min(I, 1.6); if (aG.z < .5) { float fl = .86 + .2*sin(uTime*7.+aG.x*9.) + .1*sin(uTime*17.+aG.x*5.); wp.xyz += side*aF.x*aF.z*(.55+.45*s) + vec3(0.,1.,0.)*(aF.y - .1)*aF.w*s*fl + uLean*aF.y*aF.y*aF.w; wp.xyz += normalize(toC)*aF.z*.5; }
        else { float l = fract(uTime*(.22+.2*fract(aG.x*3.7)) + aG.x); vec3 o = vec3(sin(aG.x*7.+uTime*1.3+l*5.)*.5, l*aF.w, cos(aG.x*11.+uTime+l*4.)*.5) + uLean*l*aF.w*.6; vec3 up = normalize(cross(toC, side)); float r = aF.z*(1.-l)*step(.01,I)*smoothstep(0.,.1,l); wp.xyz += o + (side*aF.x + up*(aF.y*2.-1.))*r; vI = I*(1.-l*l); }
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vG; varying float vI; uniform float uTime;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ if (vI < .01) discard; vec3 c;
        if (vG.z > .5) { float d = length(vec2(vU.x, vU.y*2.-1.)); c = vec3(1.,.35,.06)*4.*smoothstep(1.,.2,d)*vI; }
        else { float t = uTime*1.7 + vG.x; vec2 p = vec2(vU.x*1.3+vG.x, vU.y*2.1 - t); float q = n(p)*.6 + n(p*2.3+4.)*.3 + n(p*4.7)*.15; float x = vU.x + (q-.52)*1.5*vU.y; float w = pow(1.-vU.y, .75)*(.35+.65*smoothstep(0.,.18,vU.y)); float d = 1. - abs(x)/max(w*.8,.001) - smoothstep(.35,1.,vU.y)*q*.9; float a = smoothstep(0.,.18,d); float core = smoothstep(.25,.95,d*(1.25-vU.y));
          c = mix(vec3(.75,.05,.005), vec3(1.,.33,.03)*2.1, smoothstep(.1,.5,d)); c = mix(c, vec3(1.,.74,.3)*3.6, core); c *= a*min(vI,1.); if (abs(vG.y - 3.) < .5) c = vec3(.0357,1.,.745)*(.25+1.6*core)*a*min(vI,1.)*1.6; }
        gl_FragColor = vec4(c, 1.); }` });
  m.toneMapped = false; return m;
}

export const setFire = (m, ...v) => { const f = m.uniforms.uFire.value; for (let i = 0; i < 8; i++) f[i] = v[i] || 0; };

// ---------------------------------------------------------------- animation
/** Named channels with inertial blending: when the action changes, the visible pose decays smoothly into the new curve, so strikes stay crisp. */
export class Pose {
  constructor(names) { this.c = Object.fromEntries(names.map((n, i) => [n, i])); const n = names.length; this.v = new Float32Array(n); this.o = new Float32Array(n); this.out = new Float32Array(n); this.first = true; }
  begin() { this.v.fill(0); }
  end(dt, cut, rate = 8) { const { v, o, out } = this, k = Math.exp(-rate * dt); if (cut && !this.first) for (let i = 0; i < v.length; i++) o[i] = out[i] - v[i]; this.first = false; for (let i = 0; i < v.length; i++) { o[i] *= k; out[i] = v[i] + o[i]; } }
}
export class Spring { constructor(k = 60, c = 9) { this.k = k; this.c = c; this.x = 0; this.v = 0; } to(t, dt) { const n = dt > 0.02 ? 3 : 1, h = dt / n; for (let i = 0; i < n; i++) { this.v += ((t - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; } }

const _M = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _k = new THREE.Vector3(), _pole = new THREE.Vector3();
const _qp = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _qr = new THREE.Quaternion();
export function modelMat(bone, out) { bone.updateMatrix(); out.copy(bone.matrix); let p = bone.parent; while (p && p.isBone) { p.updateMatrix(); out.premultiply(p.matrix); p = p.parent; } return out; }
const basis = (dir, nrm, out) => { _d.copy(dir).normalize(); _n.copy(nrm).addScaledVector(_d, -_d.dot(nrm)).normalize(); _k.crossVectors(_n, _d); _M.makeBasis(_n, _d, _k); return out.setFromRotationMatrix(_M); };
/** Hip-knee-ankle IK with a metatarsal and a foot. Everything in model space, so feet stay planted while the body rolls. */
export class Leg {
  constructor(bones, [hip, knee, ankle, foot]) {
    this.b = [bones[hip], bones[knee], bones[ankle], bones[foot]]; const [h, k, a, f] = this.b.map((b) => b.userData.model); this.l1 = h.distanceTo(k); this.l2 = k.distanceTo(a); this.meta0 = f.clone().sub(a); this.foot0 = f.clone();
    const d1 = k.clone().sub(h), d2 = a.clone().sub(k), n = new THREE.Vector3().crossVectors(d1, d2).normalize(); const ha = a.clone().sub(h).normalize(); this.pole0 = d1.clone().addScaledVector(ha, -ha.dot(d1)).normalize();
    this.r1 = basis(d1, n, new THREE.Quaternion()).invert(); this.r2 = basis(d2, n, new THREE.Quaternion()).invert(); this.knee = new THREE.Vector3(); this.hip = new THREE.Vector3();
  }
  /** foot: model-space ball position. qm: metatarsal world rotation. qf: foot world rotation. splay: pushes the knee outward (+x). */
  solve(foot, qm, qf, splay = 0, up = 0) {
    const [hip, knee, ankle, ft] = this.b; modelMat(hip.parent, _M); _M.decompose(_p, _qp, _s); const P = this.hip.copy(hip.position).applyMatrix4(_M);
    const T = _a.copy(this.meta0).applyQuaternion(qm).negate().add(foot); const D = _b.copy(T).sub(P); let d = D.length(); const mx = (this.l1 + this.l2) * 0.998; if (d > mx) { D.multiplyScalar(mx / d); d = mx; } const mn = Math.abs(this.l1 - this.l2) + 0.05; if (d < mn) { D.multiplyScalar(mn / d); d = mn; }
    _pole.copy(this.pole0); _pole.x += splay; _pole.y += up; _pole.applyQuaternion(_qp); D.multiplyScalar(1 / d); _pole.addScaledVector(D, -D.dot(_pole)).normalize();
    const a = (this.l1 * this.l1 - this.l2 * this.l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, this.l1 * this.l1 - a * a)); const K = this.knee.copy(P).addScaledVector(D, a).addScaledVector(_pole, h);
    const d1 = _s.copy(K).sub(P), d2 = _p.copy(P).addScaledVector(D, d).sub(K); const n = _pole.crossVectors(d1, d2); if (n.lengthSq() < 1e-8) n.set(1, 0, 0); const nn = _a.copy(n).normalize();
    basis(d1, nn, _q1).multiply(this.r1); basis(d2, nn, _q2).multiply(this.r2);
    hip.quaternion.copy(_qi.copy(_qp).invert()).multiply(_q1); knee.quaternion.copy(_qi.copy(_q1).invert()).multiply(_q2); ankle.quaternion.copy(_qi.copy(_q2).invert()).multiply(qm); ft.quaternion.copy(_qi.copy(qm).invert()).multiply(qf);
  }
}
/** Feet that stay glued to the ground at any combination of forward, strafe and turn speed. feet: [{ x, z, off }] homes and phase offsets. */
export class Gait {
  constructor(feet, { duty = [0.64, 0.5], stride = () => 2, lift = () => 0.4, idle = 0.6, tol = 0.3, vmax = 10 } = {}) { Object.assign(this, { duty, stride, lift, idle, tol, vmax }); this.phase = 0; this.move = 0; this.freq = 0; this.d = duty[0]; this.len = 1; this.landed = 0; this.f = feet.map((f) => ({ hx: f.x, hz: f.z, off: f.off, x: f.x, z: f.z, y: 0, yaw: 0, u: -1, sx: f.x, sz: f.z, sy: 0, hit: false, tr: 0 })); }
  update(dt, vx, vz, w) {
    const F = this.f; let r = 0, far = false, air = false; for (const f of F) { r += Math.hypot(f.hx, f.hz) / F.length; if (Math.hypot(f.x - f.hx, f.z - f.hz) > this.tol || Math.abs(f.yaw) > 0.25) far = true; if (f.u >= 0) air = true; }
    const v = Math.hypot(vx, vz) + Math.abs(w) * r, moving = v > 0.08; const k = clamp(v / this.vmax); this.d = lerp(this.duty[0], this.duty[1], k); this.len = this.stride(v); let fr = moving ? Math.max(v / this.len, 0.35) : far || air ? this.idle : 0; this.freq += (fr - this.freq) * (1 - Math.exp(-8 * dt)); if (!fr) this.freq = 0; this.move += ((moving ? clamp(v / 1.2) : 0) - this.move) * (1 - Math.exp(-4 * dt)); this.phase = (this.phase + this.freq * dt) % 1; this.landed = 0;
    const Ts = this.d / Math.max(moving ? this.freq : 1, 0.3) * 0.5, L = this.lift(v);
    for (const f of F) { const ph = (this.phase + f.off) % 1; f.hit = false;
      if (ph > this.d && this.freq > 0) { if (f.u < 0) { f.sx = f.x; f.sz = f.z; f.sy = f.yaw; } const u = (f.u = (ph - this.d) / (1 - this.d)), e = u * u * (3 - 2 * u); f.x = lerp(f.sx, f.hx + (moving ? (vx + w * f.hz) * Ts : 0), e); f.z = lerp(f.sz, f.hz + (moving ? (vz - w * f.hx) * Ts : 0), e); f.yaw = lerp(f.sy, moving ? w * Ts : 0, e); f.y = L * Math.sin(Math.PI * Math.pow(u, 0.75)) * (moving ? 1 : 0.6); }
      else { if (f.u >= 0) { f.u = -1; f.hit = true; this.landed++; } f.y = 0; const x = f.x; f.x -= (vx + w * f.z) * dt; f.z -= (vz - w * x) * dt; f.yaw -= w * dt; }
      f.tr = clamp((f.hz - f.z) / Math.max(this.len * this.d * 0.5, 0.3), -1, 1); }
  }
}
