// Core of the horde rigs: one-draw demon material (wounds, stumps, bone/iron/flesh), mesh simplifier with three LODs in one buffer,
// spring flinches, dismemberment and rig assembly. Used by raptor, spitter, ptero, thrall and behemoth.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sculpt } from '../../sculpt/sdf.js';
import { getTextures } from '../../render/textures.js';
import { painted, clonePainted } from '../../render/materials.js';
import { clamp, rng, noise3, fbm3 } from '../../core/util.js';
import { extend, fibreFrames } from './shared-small.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, _c = new THREE.Color();
export const MAXW = 6; // live wounds per creature

// ---------------------------------------------------------------- material
export const WOUND = `
  float woundAt(vec3 p){ float d = -9.; for (int i = 0; i < ${MAXW}; i++) { if (float(i) >= uWn) break; vec3 q = p - uW[i].xyz; q.y *= q.y < 0. ? .62 : 1.12; d = max(d, 1. - length(q) / uW[i].w); } return d; }`;
/**
 * The one material every horde creature is drawn with. Per-vertex: aFx = (telegraph, ember (negative: only in the texture's cracks), gloss, 0 flesh | 1 bone/horn | 2 iron), aReg = (region id, region weight, 1 eye | 2 core, spare).
 * Extra uniforms on userData.u: uTele, uEmber, uEyes, uCore (colours), uW/uWn (wounds in bind space), uCut (severed-region bits), uFill (self-light that keeps pale tops readable), uChar (0..1 burnt black).
 */
export function demonMat({ tex = 'flesh', scale = 1.5, rough = 0.6, bump = 1.15, contrast = 1.05, rim = 0.8, fill = 0.3, color = 0xffffff, boneScale = 2.1, ironScale = 1.3, cap = 0.34 } = {}) {
  const T = getTextures(), m = painted({ tex, space: 'object', scale, rough, bump, contrast, rim, color });
  const W = Array.from({ length: MAXW }, () => new THREE.Vector4(0, 0, 0, 1));
  return extend(m, 'horde2', { tBone: { value: T.bone }, tIron: { value: T.metal }, uKS: { value: new THREE.Vector2(boneScale / scale, ironScale / scale) }, uTele: { value: new THREE.Color(0, 0, 0) }, uEmber: { value: new THREE.Color(0, 0, 0) }, uEyes: { value: new THREE.Color(4, 1, 0.2) }, uCore: { value: new THREE.Color(5, 1.4, 0.2) }, uW: { value: W }, uWn: { value: 0 }, uCut: { value: 0 }, uFill: { value: fill }, uChar: { value: 0 }, uCap: { value: cap } }, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aFx, aReg; attribute vec3 aTexP; attribute vec4 aTexQ; varying vec4 vFx; varying vec4 vBP; varying float vGlow; varying float vUpN; uniform vec4 uW[${MAXW}]; uniform float uWn, uCut; ${WOUND}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float rid = abs(aReg.x), on = rid > .5 ? step(.5, mod(floor(uCut / exp2(rid - 1.) + .001), 2.)) : 0.; vBP = vec4(position, aReg.x < 0. ? 0. : aReg.y * on); if (aReg.x < 0.) transformed *= on;
          vGlow = aReg.z; if (aReg.z > .5 && aReg.z < 1.5) transformed += normal * clamp(length((modelViewMatrix * vec4(0., 1., 0., 1.)).xyz) * .0011 - .004, 0., .05);
          if (uWn > 0. && aReg.x >= 0. && aFx.w < 1.5) { float d = clamp(woundAt(position), 0., 1.); if (d > 0.) { float r = 0.; for (int i = 0; i < ${MAXW}; i++) if (float(i) < uWn) r = max(r, uW[i].w * step(distance(position, uW[i].xyz), uW[i].w)); transformed -= normal * d * r * .42; } } }`);
    // Fibre-aligned texturing: every limb has its own texture frame, so strands run along the muscle.
    s.vertexShader = s.vertexShader.replace(/}\s*$/, ` vFx = aFx; vUpN = normalize(transpose(mat3(viewMatrix)) * transformedNormal).y; { vec4 q = normalize(aTexQ); vPP = aTexP; vPN = normal + 2.*cross(q.xyz, cross(q.xyz, normal) + q.w*normal);
      vec3 a = q.xyz*2.; float x=q.x*a.x, y=q.y*a.y, z=q.z*a.z, xy=q.x*a.y, xz=q.x*a.z, yz=q.y*a.z, wx=q.w*a.x, wy=q.w*a.y, wz=q.w*a.z;
      vPM = vPM * transpose(mat3(1.-y-z, xy+wz, xz-wy, xy-wz, 1.-x-z, yz+wx, xz+wy, yz-wx, 1.-x-y)); } }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFx; varying vec4 vBP; varying float vGlow; varying float vUpN; uniform vec3 uTele, uEmber, uEyes, uCore; uniform vec2 uKS; uniform sampler2D tBone, tIron; uniform vec4 uW[${MAXW}]; uniform float uWn, uFill, uChar, uCap; ${WOUND}
      float wRaw, wBone, wLip, wH;`);
    // Texture by surface kind: flesh, bone or iron.
    f = f.replace('vec3 pDn; float pTone', `vec4 triK(vec3 p, vec3 n, vec3 w, out vec3 dn){ if (vFx.w > 1.5) return triS(tIron, p*uKS.y, n, w, dn); if (vFx.w < .02) return triS(tP, p, n, w, dn); if (vFx.w > .98) return triS(tBone, p*uKS.x, n, w, dn);
        vec3 da, db; vec4 a = triS(tP, p, n, w, da), b = triS(tBone, p*uKS.x, n, w, db); float k = smoothstep(.3, .7, vFx.w + (b.b - a.b)*.5); dn = mix(da, db, k); return mix(a, b, k); }
      vec3 pDn; float pTone`).replace('triS(tP, vPP*uScale, pn, w, pDn)', 'triK(vPP*uScale, pn, w, pDn)').replace('triS(tP, vPP*uScale*.23+.37, pn, w, d2)', 'triK(vPP*uScale*.23+.37, pn, w, d2)');
    s.fragmentShader = f.replace('uEdge * pow(', 'uEdge * .4 * (1. - wRaw) * pow(').replace('uRimPower * fr', 'uRimPower * (1. - wRaw) * fr').replace('#include <roughnessmap_fragment>', `
        { wRaw = 0.; wBone = 0.; wLip = 0.; wH = 0.; float ink = 0.; float cut = smoothstep(.03, .3, vBP.w + (pTone - .5)*.25);
          if (uWn > 0.) { float d = woundAt(vBP.xyz), dn = d + (pTone - .5)*.42; ink = smoothstep(-.75, .05, d + (pTone - .62)*1.5) * step(-.9, d) * .85; wLip = smoothstep(-.02, .05, dn) * (1. - smoothstep(.07, .16, dn)); wRaw = smoothstep(.05, .13, dn); wBone = smoothstep(.56, .66, dn + (pCav - .5)*.2); wH = smoothstep(0., .5, d); }
          if (vFx.w > 1.5) { wRaw *= .25; wBone = 0.; ink *= .5; }
          wRaw = max(wRaw, cut); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .006, .004) * (.5 + pTone), ink * .8);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .24, .17), wLip * .8); vec3 raw = mix(vec3(.035, .001, .001), vec3(.5, .028, .016), smoothstep(.3, .72, pTone*.6 + pCav*.4)) * mix(1., .5, wH * (1. - cut)); diffuseColor.rgb = mix(diffuseColor.rgb, raw, wRaw);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .55, .4) * (.55 + .7*pTone), wBone); diffuseColor.rgb *= 1. - uChar*(.75 + .2*pTone); if (vGlow > .5) diffuseColor.rgb *= .04;
          else { // years of rot: stains, black cracks, and a ceiling so bone never burns out to white
            float bk = smoothstep(.2, .85, vFx.w) * step(vFx.w, 1.5), keep = 1. - wRaw; vec3 q = vBP.xyz * uScale; float s1 = texture2D(tBone, q.xy*.43 + q.z*.29).b, s2 = texture2D(tP, q.zy*.36 - q.x*.23).b;
            float st = smoothstep(.4, .62, s1*.5 + s2*.5 + (.5 - pCav)*.35), cr = smoothstep(.62, .2, pCav); diffuseColor.rgb *= mix(vec3(1.), vec3(.4, .24, .14), st * keep * mix(.45, .85, bk)); diffuseColor.rgb *= 1. - cr * keep * mix(.5, .82, bk);
            float l = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), cap = uCap * mix(1., .85, bk); diffuseColor.rgb *= cap * (1. - exp(-l / cap)) / max(l, 1e-4); } }
        #include <roughnessmap_fragment>`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if (vFx.w > 1.5) { metalnessFactor = .72 * smoothstep(.2, .6, pCav); roughnessFactor *= .72; } roughnessFactor = mix(roughnessFactor, .2 + .2*pTone + .14*wRaw, max(vFx.z, wRaw * (1. - wBone*.6)));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uTele * vFx.x * (.15 + 1.2*pTone*pTone) * mix(.32, 1., smoothstep(2., 11., length(vViewPosition))) + uEmber * (vFx.y > 0. ? vFx.y * (.03 + 2.6*pow(1. - pCav, 2.4)) : -vFx.y * 3.4 * pow(1. - pCav, 2.4)) + vec3(.09, .002, .001) * wRaw * (1. - wBone) * pTone;`)
      // Undersides fall into black, so forms keep their shape under the flat court light.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float k = mix(.26, 1., smoothstep(-.75, .45, vUpN)); reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; reflectedLight.directSpecular *= k * (1. - .7*wRaw); reflectedLight.indirectSpecular *= k; }`)
      .replace('#include <opaque_fragment>', `{ outgoingLight += diffuseColor.rgb * uFill * mix(vec3(.5, .34, .32), vec3(1., .93, .84), smoothstep(-.6, .7, vUpN));
          if (vGlow > .5) { float fr = pow(saturate(dot(normal, normalize(vViewPosition))), 1.4); outgoingLight = vGlow > 1.5 ? uCore * (.025 + 1.1*smoothstep(.5, .74, pTone + (fr - .5)*.2)) * (.25 + .7*fr) : uEyes * (.35 + .75*fr); } }
        #include <opaque_fragment>`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ float h = -wH * .05; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(h)*r1 + dFdy(h)*r2); if (wH > 0. && wH < 1.) { vec3 nw = normalize(abs(det)*normal - gr); normal = normalize(mix(normal, nw, .7)); } }
        #include <normal_fragment_maps>`);
  });
}
/** Clone for one creature: own colours, own wounds. */
export function cloneDemon(mat) { const m = clonePainted(mat), u = m.userData.u; u.uW.value = Array.from({ length: MAXW }, () => new THREE.Vector4(0, 0, 0, 1)); u.uKS = mat.userData.u.uKS; return m; }

// ---------------------------------------------------------------- chunks: { n, pos, nrm, col, si, sw, fx, reg, idx, lod }
/** Dark creases, bright worn edges: bakes mesh curvature into the vertex colours so forms stay crisp under flat light. */
function crisp(c, k, spread = 2) {
  const n = c.n, sum = new Float32Array(n), cnt = new Uint8Array(n), P = c.pos, N = c.nrm, I = c.idx;
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)]; const dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2], l = Math.hypot(dx, dy, dz) || 1; sum[a] += (N[a * 3] * dx + N[a * 3 + 1] * dy + N[a * 3 + 2] * dz) / l; sum[b] -= (N[b * 3] * dx + N[b * 3 + 1] * dy + N[b * 3 + 2] * dz) / l; cnt[a]++; cnt[b]++; }
  let cur = sum.map((v, i) => v / (cnt[i] || 1)); const own = cur.slice();
  for (let s = 0; s < spread; s++) { const nx = new Float32Array(n), w = new Uint8Array(n); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + ((e + 1) % 3)]; nx[a] += cur[b]; nx[b] += cur[a]; w[a]++; w[b]++; } for (let i = 0; i < n; i++) nx[i] = (nx[i] / (w[i] || 1) + cur[i]) * 0.5; cur = nx; }
  for (let i = 0; i < n; i++) { const v = cur[i] * 0.6 + own[i] * 0.4, f = v > 0 ? Math.max(0.16, 1 - v * k * 5) : Math.min(1.75, 1 - v * k * 2.6); for (let j = 0; j < 3; j++) c.col[i * 3 + j] *= f; }
}
/** Runs a sculpt and returns a painted chunk. paint(info, color, fx[4]). tris: simplify to this count, keeping creases and colour edges. */
function sculptChunk(s, paint, tris, sharp) {
  const fx = [], f = [0, 0, 0, 0]; const m = s._mesh((i, c) => { f[0] = f[1] = f[2] = f[3] = 0; const r = paint(i, c, f); fx.push(f[0], f[1], f[2], f[3]); return r; }, 'x');
  const c = { n: m.pos.length / 3, pos: m.pos, nrm: m.nrm, col: m.col, si: m.si, sw: m.sw, fx: new Float32Array(fx), idx: m.idx }; crisp(c, sharp); return tris ? compact(c, simplify(c, [tris])[0]) : c;
}
function compact(c, idx) {
  const map = new Int32Array(c.n).fill(-1), use = []; for (const i of idx) if (map[i] < 0) { map[i] = use.length; use.push(i); }
  const o = { n: use.length, idx: idx.map((i) => map[i]), lod: c.lod }; for (const [k, w] of [['pos', 3], ['nrm', 3], ['col', 3], ['si', 4], ['sw', 4], ['fx', 4], ['reg', 4], ['tp', 3], ['tq', 4]]) if (c[k]) { const a = o[k] = new c[k].constructor(use.length * w); for (let i = 0; i < use.length; i++) for (let j = 0; j < w; j++) a[i * w + j] = c[k][use[i] * w + j]; } return o;
}
/** Rigid sculpted piece (skull, jaw, armour): fine voxels, simplified to a budget. Returns BufferGeometry with color and aFx. */
export function piece(cell, tris, fn, paint, disp = null, sharp = 1) {
  const s = new Sculpt({ cell }); fn(s); if (disp) s.displace(disp[0], disp[1]); const c = sculptChunk(s, paint, tris, sharp), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(c.nrm, 3)); g.setAttribute('color', new THREE.BufferAttribute(c.col, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(c.fx, 4)); g.setIndex(c.idx); return g;
}

// ---------------------------------------------------------------- simplifier
/** Quadric edge collapse onto existing vertices, so every LOD shares one vertex buffer. targets: falling triangle counts. drop(faceVertex, level) removes small parts at a level. Returns one index array per target. */
export function simplify(c, targets, drop = null, imp = null) {
  const { pos: P, nrm: N, col: C, idx: I, n } = c, nf0 = I.length / 3, W = new Int32Array(n), key = new Map(), at = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`; let w = key.get(k); if (w === undefined) { key.set(k, (w = at.length)); at.push([]); } W[i] = w; at[w].push(i); }
  const m = at.length, X = new Float64Array(m * 3), K = new Float32Array(m * 3), Q = new Float64Array(m * 10), A = new Float64Array(m), stamp = new Int32Array(m), dead = new Uint8Array(m), vf = Array.from({ length: m }, () => []), F = Int32Array.from(I), live = new Uint8Array(nf0); let alive = 0;
  for (let w = 0; w < m; w++) { const i = at[w][0]; for (let j = 0; j < 3; j++) { X[w * 3 + j] = P[i * 3 + j]; K[w * 3 + j] = Math.sqrt(C[i * 3 + j]); } }
  const plane = (w, a, b, cc, d, s) => { const o = w * 10; Q[o] += a * a * s; Q[o + 1] += a * b * s; Q[o + 2] += a * cc * s; Q[o + 3] += a * d * s; Q[o + 4] += b * b * s; Q[o + 5] += b * cc * s; Q[o + 6] += b * d * s; Q[o + 7] += cc * cc * s; Q[o + 8] += cc * d * s; Q[o + 9] += d * d * s; };
  const nrmOf = (a, b, d) => { const ax = X[b * 3] - X[a * 3], ay = X[b * 3 + 1] - X[a * 3 + 1], az = X[b * 3 + 2] - X[a * 3 + 2], bx = X[d * 3] - X[a * 3], by = X[d * 3 + 1] - X[a * 3 + 1], bz = X[d * 3 + 2] - X[a * 3 + 2]; return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]; };
  const edges = new Map();
  for (let f = 0; f < nf0; f++) { const a = W[F[f * 3]], b = W[F[f * 3 + 1]], d = W[F[f * 3 + 2]]; if (a === b || b === d || a === d) continue; const [x, y, z] = nrmOf(a, b, d), l = Math.hypot(x, y, z); if (l < 1e-14) continue; live[f] = 1; alive++; vf[a].push(f); vf[b].push(f); vf[d].push(f);
    const nx = x / l, ny = y / l, nz = z / l, dd = -(nx * X[a * 3] + ny * X[a * 3 + 1] + nz * X[a * 3 + 2]); const iw = imp ? imp[F[f * 3]] : 1; for (const w of [a, b, d]) { plane(w, nx, ny, nz, dd, (l / 6) * iw); A[w] += (l / 6) * iw; } for (const [u, v] of [[a, b], [b, d], [d, a]]) { const k = u < v ? u * m + v : v * m + u; edges.set(k, (edges.get(k) || 0) + 1); } }
  // binary heap in parallel arrays
  const hc = [], hv = [], hu = [], hs = [], ht = []; const swap = (i, j) => { for (const h of [hc, hv, hu, hs, ht]) { const t = h[i]; h[i] = h[j]; h[j] = t; } };
  const push = (cst, v, u) => { let i = hc.length; hc.push(cst); hv.push(v); hu.push(u); hs.push(stamp[v]); ht.push(stamp[u]); while (i > 0) { const p = (i - 1) >> 1; if (hc[p] <= hc[i]) break; swap(i, p); i = p; } };
  const pop = () => { const last = hc.length - 1; swap(0, last); hc.pop(); hv.pop(); hu.pop(); hs.pop(); ht.pop(); let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let b = i; if (l < last && hc[l] < hc[b]) b = l; if (r < last && hc[r] < hc[b]) b = r; if (b === i) break; swap(i, b); i = b; } };
  const cost = (v, u) => { const x = X[u * 3], y = X[u * 3 + 1], z = X[u * 3 + 2]; let e = 0; for (const w of [v, u]) { const o = w * 10; e += Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9]; }
    const dx = X[v * 3] - x, dy = X[v * 3 + 1] - y, dz = X[v * 3 + 2] - z, l2 = dx * dx + dy * dy + dz * dz; const k0 = K[v * 3] - K[u * 3], k1 = K[v * 3 + 1] - K[u * 3 + 1], k2 = K[v * 3 + 2] - K[u * 3 + 2]; return Math.max(0, e) + A[v] * (l2 * 0.0025 + (k0 * k0 + k1 * k1 + k2 * k2) * l2 * 0.05); };
  const edge = (a, b) => { const x = cost(a, b), y = cost(b, a); if (x <= y) push(x, a, b); else push(y, b, a); };
  for (const [k, cn] of edges) { const a = Math.floor(k / m), b = k % m; if (cn === 1) { const f = vf[a].find((q) => vf[b].includes(q)), [x, y, z] = nrmOf(W[F[f * 3]], W[F[f * 3 + 1]], W[F[f * 3 + 2]]); const ex = X[b * 3] - X[a * 3], ey = X[b * 3 + 1] - X[a * 3 + 1], ez = X[b * 3 + 2] - X[a * 3 + 2]; let px = ey * z - ez * y, py = ez * x - ex * z, pz = ex * y - ey * x; const l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l; const d = -(px * X[a * 3] + py * X[a * 3 + 1] + pz * X[a * 3 + 2]), s = (ex * ex + ey * ey + ez * ez) * 0.5; plane(a, px, py, pz, d, s); plane(b, px, py, pz, d, s); } }
  for (const k of edges.keys()) edge(Math.floor(k / m), k % m);
  const mark = new Int32Array(m).fill(-1); let mk = 0; const out = [];
  const collapse = (v, u) => {
    mk++; let common = 0; for (const f of vf[u]) if (live[f]) for (let j = 0; j < 3; j++) mark[W[F[f * 3 + j]]] = mk; const seen = new Set(); for (const f of vf[v]) if (live[f]) for (let j = 0; j < 3; j++) { const w = W[F[f * 3 + j]]; if (w !== v && w !== u && mark[w] === mk && !seen.has(w)) { seen.add(w); common++; } } if (common > 2) return;
    for (const f of vf[v]) { if (!live[f]) continue; const a = W[F[f * 3]], b = W[F[f * 3 + 1]], d = W[F[f * 3 + 2]]; if (a === u || b === u || d === u) continue; const o = nrmOf(a, b, d), q = nrmOf(a === v ? u : a, b === v ? u : b, d === v ? u : d), lo = Math.hypot(...o), lq = Math.hypot(...q); if (lq < 1e-12 || (o[0] * q[0] + o[1] * q[1] + o[2] * q[2]) < 0.2 * lo * lq) return; }
    for (const f of vf[v]) { if (!live[f]) continue; let has = false; for (let j = 0; j < 3; j++) if (W[F[f * 3 + j]] === u) has = true; if (has) { live[f] = 0; alive--; continue; } for (let j = 0; j < 3; j++) { const i = F[f * 3 + j]; if (W[i] !== v) continue; let best = at[u][0], bd = -9; for (const q of at[u]) { const d = N[q * 3] * N[i * 3] + N[q * 3 + 1] * N[i * 3 + 1] + N[q * 3 + 2] * N[i * 3 + 2]; if (d > bd) { bd = d; best = q; } } F[f * 3 + j] = best; } vf[u].push(f); }
    vf[u] = vf[u].filter((f) => live[f]); for (let j = 0; j < 10; j++) Q[u * 10 + j] += Q[v * 10 + j]; A[u] += A[v]; dead[v] = 1; vf[v] = []; stamp[u]++; mk++; for (const f of vf[u]) for (let j = 0; j < 3; j++) { const w = W[F[f * 3 + j]]; if (w !== u && mark[w] !== mk) { mark[w] = mk; edge(u, w); } }
  };
  targets.forEach((goal, lv) => {
    if (drop) for (let f = 0; f < nf0; f++) if (live[f] && drop(F[f * 3], lv)) { live[f] = 0; alive--; }
    while (alive > goal && hc.length) { const v = hv[0], u = hu[0], ok = !dead[v] && !dead[u] && hs[0] === stamp[v] && ht[0] === stamp[u]; pop(); if (ok) collapse(v, u); }
    const r = []; for (let f = 0; f < nf0; f++) if (live[f]) r.push(F[f * 3], F[f * 3 + 1], F[f * 3 + 2]); out.push(r);
  }); return out;
}

// ---------------------------------------------------------------- forge
/** Torn stump: meat dome with a snapped bone and hanging strips. axis points out of the wound. */
function stump(at, axis, r, seed, flat = 1, n = 7, raw = false) {
  const R = rng(seed), d = new V3(...axis).normalize(), a = new V3(1, 0, 0); if (Math.abs(d.x) > 0.8) a.set(0, 1, 0); const u = new V3().crossVectors(d, a).normalize(), v = new V3().crossVectors(d, u), pos = [], col = [], fx = [], idx = [];
  const rings = raw ? [[-0.3, 1.0, [0.08, 0.004, 0.004], 0], [0.02, 0.95, [0.3, 0.015, 0.012], 0], [0.1, 0.7, [0.62, 0.05, 0.03], 0], [0.04, 0.45, [0.3, 0.012, 0.01], 0], [0.14, 0.24, [0.7, 0.5, 0.36], 1], [0.1, 0.02, [0.6, 0.42, 0.3], 1]] : [[-0.55, 0.9, [0.16, 0.01, 0.01], 0], [-0.05, 1.02, [0.34, 0.03, 0.02], 0], [0.12, 0.8, [0.6, 0.05, 0.03], 0], [0.02, 0.42, [0.2, 0.01, 0.01], 0], [0.05, 0.3, [0.5, 0.3, 0.2], 1], [0.72, 0.24, [0.78, 0.6, 0.44], 1], [0.5, 0.1, [0.16, 0.02, 0.02], 0]];
  rings.forEach(([h, k, c, b], j) => { for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, jag = raw ? R.range(-0.05, 0.05) : j === 5 ? R.range(-0.25, 0.3) : j === 2 || j === 1 ? R.range(-0.16, 0.16) : 0, rr = r * k * (1 + (j < 3 ? R.range(-0.12, 0.12) : 0)), p = new V3(...at).addScaledVector(d, (h + jag) * r).addScaledVector(u, Math.cos(t) * rr).addScaledVector(v, Math.sin(t) * rr * flat); pos.push(p.x, p.y, p.z); col.push(...c); fx.push(0, 0, b ? 0.3 : 1, b); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const p = j * n + i, q = j * n + ((i + 1) % n); idx.push(p, q, p + n, q, q + n, p + n); }
  for (let k = 0; k < 4; k++) { const t = R() * 6.28, l = r * R.range(0.5, 1.1), b = new V3(...at).addScaledVector(u, Math.cos(t) * r * 0.85).addScaledVector(v, Math.sin(t) * r * 0.85 * flat), e = b.clone().addScaledVector(d, l).addScaledVector(u, Math.cos(t) * l * 0.35).addScaledVector(v, Math.sin(t) * l * 0.35), o = pos.length / 3, w = r * 0.2; for (const [x, y] of [[1, 0], [-0.5, 0.8], [-0.5, -0.8]]) { pos.push(b.x + (u.x * x + v.x * y) * w, b.y + (u.y * x + v.y * y) * w, b.z + (u.z * x + v.z * y) * w); } pos.push(e.x, e.y, e.z); for (let i = 0; i < 4; i++) { col.push(0.5, 0.03, 0.02); fx.push(0, 0, 1, 0); } idx.push(o, o + 1, o + 3, o + 1, o + 2, o + 3, o + 2, o, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); outward(g, new V3(...at).addScaledVector(d, -0.3 * r)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 4)); return g;
}
/** Flips a convex-ish geometry inside-out if its faces look toward c. */
function outward(g, c) { const P = g.attributes.position, N = g.attributes.normal; let s = 0; for (let i = 0; i < P.count; i++) s += (P.getX(i) - c.x) * N.getX(i) + (P.getY(i) - c.y) * N.getY(i) + (P.getZ(i) - c.z) * N.getZ(i); if (s < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return g; }

/**
 * Describes one species. bones: Sculpt bone list (+ optional axis for texture frames). sculpt(s): body primitives. paint(info, color, fx). body: { cell, blend, tris, sharp }.
 * regions: { name: { bones: [first, ...], r: stump radius, at?: [x,y,z], axis?: [x,y,z], flat? } } — parts that can be torn off.
 */
export class Species {
  constructor({ bones, body, sculpt, paint, regions = {} }) {
    this.bones = bones; this.ix = Object.fromEntries(bones.map((b, i) => [b.name, i])); this.pos = Object.fromEntries(bones.map((b) => [b.name, b.pos])); this.regions = regions; this.regNames = Object.keys(regions); this.regId = Object.fromEntries(this.regNames.map((k, i) => [k, i + 1]));
    const s = new Sculpt({ bones, cell: body.cell, blend: body.blend }); sculpt(s); this.body = sculptChunk(s, paint, body.tris, body.sharp ?? 1); this.body.lod = 9; this.list = [];
    this.boneReg = new Int8Array(bones.length); for (const k of this.regNames) for (const b of regions[k].bones) this.boneReg[this.ix[b]] = this.regId[k];
  }
  /** opts: color (hex | Color | fn(x,y,z)), fx [tele, ember, gloss, kind] or fn, glow (1 eye, 2 core), lod (last LOD that still shows it, default all). */
  part(bone, geometry, opts = {}) { this.list.push({ bone, geometry, ...opts }); return this; }
  _chunk(p) {
    const g = p.geometry; if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count, pos = new Float32Array(g.attributes.position.array), nrm = new Float32Array(g.attributes.normal.array), col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), fx = new Float32Array(n * 4), reg = new Float32Array(n * 4), b = this.ix[p.bone], own = g.attributes.color, of = g.attributes.aFx; if (b === undefined) throw new Error(`part bone "${p.bone}"`);
    for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; _c.set(typeof p.color === 'function' ? p.color(x, y, z) : p.color ?? 0xffffff); if (own) { _c.r *= own.getX(i); _c.g *= own.getY(i); _c.b *= own.getZ(i); } col.set([_c.r, _c.g, _c.b], i * 3); const e = of ? [of.getX(i), of.getY(i), of.getZ(i), of.getW(i)] : typeof p.fx === 'function' ? p.fx(x, y, z) : p.fx; if (e) fx.set(e, i * 4); reg[i * 4] = p.cap ? -p.cap : 0; reg[i * 4 + 2] = p.glow || 0; }
    return { n, pos, nrm, col, si, sw, fx, reg, idx: g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i), lod: p.lod ?? 9, imp: p.imp ?? (p.cap ? 0.5 : 3) };
  }
  /** Builds geometry with all LODs. extra: parts for this variant only. lods: [tris1, tris2]. */
  build(extra = [], lods = [5000, 1500]) {
    const caps = [], cn = this.capSides ?? 7; this.cuts = {};
    for (const k of this.regNames) { const r = this.regions[k], first = r.bones[0], def = this.bones[this.ix[first]], at = r.at ?? def.pos, par = this.pos[def.parent], ax = r.axis ?? [at[0] - par[0], at[1] - par[1], at[2] - par[2]]; this.cuts[k] = { at, ax, raw: r.raw, r: r.r, flat: r.flat ?? 1 }; caps.push({ bone: def.parent, geometry: stump(at, ax, r.r, 7 + this.regId[k] * 13, r.flat, r.raw ? 11 : cn, r.raw), cap: this.regId[k] }); }
    const chunks = [this.body, ...[...this.list, ...extra, ...caps].map((p) => this._chunk(p))]; const n = chunks.reduce((s, c) => s + c.n, 0), all = { n, pos: new Float32Array(n * 3), nrm: new Float32Array(n * 3), col: new Float32Array(n * 3), si: new Uint16Array(n * 4), sw: new Float32Array(n * 4), fx: new Float32Array(n * 4), reg: new Float32Array(n * 4), idx: [] }, lodOf = new Uint8Array(n), imp = new Float32Array(n).fill(1); let o = 0;
    for (const c of chunks) { for (const [k, w] of [['pos', 3], ['nrm', 3], ['col', 3], ['si', 4], ['sw', 4], ['fx', 4]]) all[k].set(c[k], o * w); if (c.reg) all.reg.set(c.reg, o * 4); lodOf.fill(c.lod, o, o + c.n); if (c.imp) imp.fill(c.imp, o, o + c.n); for (let i = 0; i < c.idx.length; i++) all.idx.push(c.idx[i] + o); o += c.n; }
    for (let i = 0; i < n; i++) { if (all.reg[i * 4] < 0) continue; let best = 0, bw = 0; const w = {}; for (let k = 0; k < 4; k++) { const q = all.sw[i * 4 + k], r = this.boneReg[all.si[i * 4 + k]]; if (q && r) { w[r] = (w[r] || 0) + q; if (w[r] > bw) { bw = w[r]; best = r; } } } all.reg[i * 4] = best; all.reg[i * 4 + 1] = bw; }
    const L = [all.idx, ...simplify(all, lods, (v, lv) => lodOf[v] < lv + 1, imp)], ranges = []; const idx = new Uint32Array(L.reduce((s, l) => s + l.length, 0)); o = 0; for (const l of L) { idx.set(l, o); ranges.push([o, l.length]); o += l.length; }
    const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', 'pos', 3], ['normal', 'nrm', 3], ['color', 'col', 3], ['skinIndex', 'si', 4], ['skinWeight', 'sw', 4], ['aFx', 'fx', 4], ['aReg', 'reg', 4]]) g.setAttribute(k, new THREE.BufferAttribute(all[k === 'position' ? 'pos' : a], w));
    const { tp, tq } = fibreFrames(this.bones, all.pos, all.si, all.sw); all.tp = tp; all.tq = tq; g.setAttribute('aTexP', new THREE.BufferAttribute(tp, 3)); g.setAttribute('aTexQ', new THREE.BufferAttribute(tq, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    // Coarse vertex list for snapping wounds onto the hide.
    const seen = new Set(L[2]), snap = []; for (const i of seen) if (all.reg[i * 4] >= 0 && all.reg[i * 4 + 2] === 0) snap.push(i);
    const B = { geometry: g, ranges, tris: ranges.map((r) => r[1] / 3), boneDefs: this.bones, species: this, all, imp, L, cuts: this.cuts, regId: this.regId, snap: { n: snap.length, p: new Float32Array(snap.flatMap((i) => [all.pos[i * 3], all.pos[i * 3 + 1], all.pos[i * 3 + 2]])), b: new Uint16Array(snap.map((i) => { let k = 0; for (let j = 1; j < 4; j++) if (all.sw[i * 4 + j] > all.sw[i * 4 + k]) k = j; return all.si[i * 4 + k]; })) }, limbs: {} };
    return B;
  }
}
/** Cuts a region out of a build as a loose, centred piece with its own torn end. Cached on the build. */
export function limbOf(B, name, scale) {
  const hit = B.limbs[name]; if (hit) return hit; const id = B.regId[name], a = B.all, I = B.L[0], idx = []; for (let t = 0; t < I.length; t += 3) { let k = 0; for (let j = 0; j < 3; j++) if (a.reg[I[t + j] * 4] === id && a.reg[I[t + j] * 4 + 1] > 0.45) k++; if (k === 3) idx.push(I[t], I[t + 1], I[t + 2]); }
  let c = compact({ ...a, imp: null }, idx); if (idx.length / 3 > 1000) { const w = new Float32Array(c.n), m = new Map(); idx.forEach((v, i) => m.set(c.idx[i], B.imp[v])); for (const [k, v] of m) w[k] = v; c = compact(c, simplify(c, [1000], null, w)[0]); }
  const cut = B.cuts[name], ring = [0, 0, 0]; let rn = 0, rr = 0; for (let i = 0; i < c.n; i++) if (c.reg[i * 4 + 1] < 0.7) { rn++; for (let j = 0; j < 3; j++) ring[j] += c.pos[i * 3 + j]; } const at = rn > 3 ? ring.map((v) => v / rn) : cut.at; if (rn > 3) { for (let i = 0; i < c.n; i++) if (c.reg[i * 4 + 1] < 0.7) rr += Math.hypot(c.pos[i * 3] - at[0], c.pos[i * 3 + 1] - at[1], c.pos[i * 3 + 2] - at[2]) / rn; }
  const cap = cut.raw ? stump(at, cut.ax.map((v) => -v), 0.001, 1) : stump(at, cut.ax.map((v) => -v), rr ? rr * 0.95 : cut.r * 0.92, 91 + id, cut.flat), cn = cap.attributes.position.count, n = c.n + cn; for (let i = 0; i < c.n; i++) { const w = clamp((c.reg[i * 4 + 1] - 0.45) / 0.5); if (w < 1) { c.col[i * 3] = c.col[i * 3] * w + 0.4 * (1 - w); c.col[i * 3 + 1] = c.col[i * 3 + 1] * w + 0.03 * (1 - w); c.col[i * 3 + 2] = c.col[i * 3 + 2] * w + 0.02 * (1 - w); c.fx[i * 4 + 2] = Math.max(c.fx[i * 4 + 2], 1 - w); } }
  const g = new THREE.BufferGeometry(), put = (k, w, src, extra) => { const o = new Float32Array(n * w); o.set(src); if (extra) o.set(extra, c.n * w); g.setAttribute(k, new THREE.BufferAttribute(o, w)); return o; }; const p = put('position', 3, c.pos, cap.attributes.position.array); put('normal', 3, c.nrm, cap.attributes.normal.array); put('color', 3, c.col, cap.attributes.color.array); put('aFx', 4, c.fx, cap.attributes.aFx.array); put('aTexP', 3, c.tp, cap.attributes.position.array); const tq = put('aTexQ', 4, c.tq); for (let i = c.n; i < n; i++) tq[i * 4 + 3] = 1; const rg = new Float32Array(n * 4); for (let i = 0; i < c.n; i++) rg[i * 4 + 2] = c.reg[i * 4 + 2]; g.setAttribute('aReg', new THREE.BufferAttribute(rg, 4));
  g.setIndex([...c.idx, ...Array.from(cap.index.array, (i) => i + c.n)]); const root = B.species.pos[B.species.regions[name].bones[0]]; g.translate(-root[0], -root[1], -root[2]); g.computeBoundingBox(); const ctr = g.boundingBox.getCenter(new V3()); g.translate(-ctr.x, -ctr.y, -ctr.z); g.scale(scale, scale, scale); g.computeBoundingSphere(); const sz = g.boundingBox.getSize(new V3());
  return (B.limbs[name] = { geometry: g, center: ctr, size: Math.min(0.5, Math.max(0.12, Math.min(sz.x, sz.y, sz.z) * scale * 0.9)) });
}

// ---------------------------------------------------------------- flinch springs
const _w = new V3(), _r = new V3(), _ax = new V3(), _q = new Q4(), _q2 = new Q4(), _p = new V3();
/** Additive angular springs on chosen bones. push() on a hit, apply() after the pose is set and before IK. */
export class Flinch {
  constructor(bones, names, k = 210, c = 13) { this.k = k; this.c = c; this.list = names.filter((n) => bones[n]).map((n) => ({ n, b: bones[n], x: new V3(), v: new V3(), on: false, m: 1 })); this.by = Object.fromEntries(this.list.map((s) => [s.n, s])); this.hip = { x: new V3(), v: new V3() }; this.live = false; }
  push(name, axis, mag) { const s = this.by[name]; if (!s) return; s.b.parent.getWorldQuaternion(_q).invert(); s.v.addScaledVector(_p.copy(axis).applyQuaternion(_q), mag); const l = s.v.length(); if (l > 24) s.v.multiplyScalar(24 / l); s.on = this.live = true; }
  apply(dt) {
    if (!this.live) return; let any = false; const n = Math.max(1, Math.ceil(dt / 0.014)), h = dt / n;
    for (const s of this.list) { if (!s.on) continue; for (let i = 0; i < n; i++) { s.v.addScaledVector(s.x, -this.k * h).multiplyScalar(1 - this.c * h); s.x.addScaledVector(s.v, h); } const a = s.x.length(); if (a > 1.1) s.x.multiplyScalar(1.1 / a); if (a < 0.002 && s.v.lengthSq() < 0.01) { s.on = false; s.x.set(0, 0, 0); s.v.set(0, 0, 0); continue; } any = true; s.b.quaternion.premultiply(_q.setFromAxisAngle(_ax.copy(s.x).divideScalar(a || 1), Math.min(a, 1.1))); }
    const H = this.hip; for (let i = 0; i < n; i++) { H.v.addScaledVector(H.x, -150 * h).multiplyScalar(1 - 13 * h); H.x.addScaledVector(H.v, h); } if (H.x.lengthSq() + H.v.lengthSq() > 1e-5) any = true; this.live = any;
  }
}

// ---------------------------------------------------------------- rig
/**
 * Assembles a live creature. Returns the usual rig plus hurtAt, sever, setLod, lod, flinch, cut (Set of severed regions).
 * cfg: { mat, scale, tint, eye: [color, k], core: [r,g,b], hits, sockets, marks, radius, height, gibs, springs: [bones], limbMat, limbFor(boneName) -> region, boneScale: { bone: k } }
 */
export function rigUp(B, cfg) {
  const { scale = 1 } = cfg, m = cloneDemon(cfg.mat), u = m.userData.u, S = B.species; if (cfg.tint) m.color.set(cfg.tint); u.uEyes.value.set(cfg.eye[0]).multiplyScalar(cfg.eye[1]); if (cfg.core) u.uCore.value.setRGB(...cfg.core);
  const root = new THREE.Group(), mesh = new THREE.SkinnedMesh(B.geometry, m), bones = {}, list = S.bones.map((b) => { const o = new THREE.Bone(); o.name = b.name; bones[b.name] = o; return o; });
  S.bones.forEach((b, i) => { const p = b.parent ? S.pos[b.parent] : [0, 0, 0]; list[i].position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]); (b.parent ? bones[b.parent] : mesh).add(list[i]); list[i].userData.rest = list[i].position.clone(); list[i].userData.model = new V3(...b.pos); });
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.boundingSphere = B.geometry.boundingSphere.clone(); mesh.boundingSphere.radius *= 1.45; mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(scale); root.add(mesh);
  const sk = {}; for (const k in cfg.sockets || {}) { const [bone, p, rot] = cfg.sockets[k], o = new THREE.Object3D(), q = S.pos[bone]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (rot) o.rotation.set(...rot); bones[bone].add(o); sk[k] = o; }
  const hits = cfg.hits.map(([bone, p, r, part]) => { const q = S.pos[bone]; return { bone: bones[bone], name: bone, offset: new V3(p[0] - q[0], p[1] - q[1], p[2] - q[2]), r: r * scale, part, off: false }; });
  const rig = { root, mesh, bones, mats: [m], m, radius: cfg.radius * scale, height: cfg.height * scale, scale, eyes: { color: u.uEyes.value }, sockets: sk, marks: cfg.marks, gibs: cfg.gibs, hits, lod: 0, tris: B.tris, cut: new Set(), hitDir: new V3(0, 0, -1), flinch: new Flinch(bones, cfg.springs || []), built: B, wounds: 0, shrink: [] };
  const R = B.ranges, low = R[R.length - 1]; mesh.onBeforeRender = (r, s, c, g) => { const a = R[rig.lod]; g.setDrawRange(a[0], a[1]); }; mesh.onBeforeShadow = (r, o, c, sc, g) => g.setDrawRange(low[0], low[1]);
  rig.setLod = (n) => { rig.lod = clamp(n | 0, 0, R.length - 1); };
  let last = null; const region = (b) => { let i = S.ix[b]; for (;;) { const r = S.boneReg[i]; if (r) return S.regNames[r - 1]; const p = S.bones[i].parent; if (!p) return null; i = S.ix[p]; } };
  /** Opens or deepens a wound where the shot landed and kicks the bones that were hit. amount ~0.15 (pellet) .. 1.5 (cannon). */
  rig.hurtAt = (part, pt, dir, amount = 0.5) => {
    let best = null, bd = 1e9; for (const h of hits) { if (h.off) continue; h.bone.localToWorld(_w.copy(h.offset)); const d = _w.distanceTo(pt) - h.r + (part && h.part !== part ? 0.25 : 0); if (d < bd) { bd = d; best = h; } } if (!best) return; last = best;
    // Bind-space position: undo the bone's world transform, then snap to the hide.
    const q = S.pos[best.name]; best.bone.worldToLocal(_r.copy(pt)); let x = _r.x + q[0], y = _r.y + q[1], z = _r.z + q[2]; const sp = B.snap, bi = S.ix[best.name]; let mi = -1, md = 1e9; for (let i = 0; i < sp.n; i++) { const dx = sp.p[i * 3] - x, dy = sp.p[i * 3 + 1] - y, dz = sp.p[i * 3 + 2] - z, d = dx * dx + dy * dy + dz * dz + (sp.b[i] === bi ? 0 : 0.01); if (d < md) { md = d; mi = i; } } if (mi >= 0) { const k = 0.8; x += (sp.p[mi * 3] - x) * k; y += (sp.p[mi * 3 + 1] - y) * k; z += (sp.p[mi * 3 + 2] - z) * k; }
    const W = u.uW.value, r0 = (cfg.woundR ?? 0.07) * (0.7 + 0.75 * Math.sqrt(amount)), cap = cfg.woundMax ?? 0.2; let w = null; for (let i = 0; i < rig.wounds; i++) if (Math.hypot(W[i].x - x, W[i].y - y, W[i].z - z) < W[i].w * 0.85) { w = W[i]; w.w = Math.min(cap, Math.cbrt(w.w ** 3 + r0 ** 3)); w.x += (x - w.x) * 0.3; w.y += (y - w.y) * 0.3; w.z += (z - w.z) * 0.3; break; }
    if (!w) { if (rig.wounds < MAXW) w = W[rig.wounds++]; else { w = W[0]; for (const o of W) if (o.w < w.w) w = o; } w.set(x, y, z, r0); } u.uWn.value = rig.wounds;
    if (!dir) return; rig.hitDir.copy(dir); root.getWorldQuaternion(_q2).invert(); rig.hitDir.applyQuaternion(_q2); // local: +z = shot from behind
    let b = best.bone, k = amount * (cfg.flinch ?? 19); for (let i = 0; i < 4 && b?.isBone; i++) { b.getWorldPosition(_w); _r.copy(pt).sub(_w); if (_r.lengthSq() < 0.01) _r.set(0, 0.1, 0); _r.normalize(); _ax.crossVectors(_r, dir); const l = _ax.length(); if (l > 0.05) rig.flinch.push(b.name, _ax.clone().divideScalar(l), k * (0.45 + 0.55 * l)); k *= 0.55; b = b.parent; }
    const H = rig.flinch.hip; H.v.addScaledVector(_p.copy(rig.hitDir), amount * 1.6); if (/thigh|shin|meta|toes|knee|foot|ankle|leg/i.test(best.name)) { H.v.y -= amount * 3.4; rig.buckle = (best.name.endsWith('L') ? 1 : -1) * Math.min(1, amount * 1.2); } H.v.clampLength(0, 5); rig.flinch.live = true;
  };
  /** Tears a region off: 'head', 'limb' (nearest to the last hit), 'tail' or an exact region name. Returns a loose piece or null. */
  rig.sever = (part) => {
    let k = part; if (!S.regions[k]) { const open = S.regNames.filter((n) => !rig.cut.has(n)); const want = last && region(last.name); if (part === 'limb') k = want && want !== 'head' && open.includes(want) ? want : open.filter((n) => /arm|wing/.test(n))[0] ?? open.filter((n) => /leg/.test(n))[0]; else k = cfg.alias?.[part]; } if (!k || !S.regions[k] || rig.cut.has(k)) return null;
    const b = bones[S.regions[k].bones[0]], piece = limbOf(B, k, scale * (cfg.boneScale?.[k] ?? 1)); b.updateWorldMatrix(true, false); const position = b.localToWorld(piece.center.clone()), quaternion = b.getWorldQuaternion(new Q4()); rig.cut.add(k); u.uCut.value = [...rig.cut].reduce((s, n) => s + 2 ** (B.regId[n] - 1), 0); rig.shrink.push(b); b.scale.setScalar(0.001);
    for (const h of hits) { let o = h.bone; while (o?.isBone) { if (o === b) { h.off = true; break; } o = o.parent; } } rig.onSever?.(k); return { geometry: piece.geometry, material: cfg.limbMat, position, quaternion, size: piece.size, part: k };
  };
  /** Call at the end of every update: keeps severed bones collapsed. */
  rig.seal = () => { for (const b of rig.shrink) b.scale.setScalar(0.001); };
  rig.dispose = () => { m.dispose(); mesh.skeleton.dispose(); root.removeFromParent(); }; return rig;
}

// ---------------------------------------------------------------- hard parts
/** Overlapping carapace plate: curved shield with a keel, a thick lip and a chipped rear edge. at = front edge centre, dir = toward the rear, up = outward. */
export function scute(at, dir, up, len, wid, { arch = 0.45, thick = 0.02, keel = 0.25, chip = 0.18, seed = 1, taper = 0.75, lift = 0.12 } = {}) {
  const R = rng(seed), at0 = new V3(...at), d = new V3(...dir).normalize(), n = new V3(...up), s = new V3().crossVectors(d, n).normalize(); n.crossVectors(s, d).normalize(); const nu = 6, nv = 4, pos = [], P = (u, v, h) => { const x = (u - 0.5) * 2, w = wid * (1 - (1 - taper) * v) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, v + 0.25))), e = v >= 1 ? 1 + (1 - Math.abs(x) ** 1.6) * 0.22 : v; return new V3(...at).addScaledVector(d, len * e).addScaledVector(s, x * w * 0.5).addScaledVector(n, h - arch * wid * 0.5 * x * x + keel * wid * 0.22 * Math.max(0, 1 - Math.abs(x) * 3) * (0.4 + v) + lift * len * v * v); };
  const top = [], bot = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const e = j === nv ? 1 - R() * chip : j / nv, q = P(i / nu, e, 0); top.push(q); bot.push(P(i / nu, e - (j === nv ? 0.02 : 0), -thick - (j === nv ? thick * 0.4 : 0))); }
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z), id = (j, i) => j * (nu + 1) + i, quad = (a, b, c, e) => { tri(a, b, c); tri(a, c, e); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) quad(top[id(j, i)], top[id(j + 1, i)], top[id(j + 1, i + 1)], top[id(j, i + 1)]);
  for (let i = 0; i < nu; i++) { quad(top[id(nv, i)], bot[id(nv, i)], bot[id(nv, i + 1)], top[id(nv, i + 1)]); quad(bot[id(nv, i)], bot[id(nv - 1, i)], bot[id(nv - 1, i + 1)], bot[id(nv, i + 1)]); quad(bot[id(0, i)], top[id(0, i)], top[id(0, i + 1)], bot[id(0, i + 1)]); }
  for (let j = 0; j < nv; j++) { quad(top[id(j, 0)], bot[id(j, 0)], bot[id(j + 1, 0)], top[id(j + 1, 0)]); quad(top[id(j, nu)], top[id(j + 1, nu)], bot[id(j + 1, nu)], bot[id(j, nu)]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); g.computeVertexNormals(); const o = creased(g, 0.62, new V3(...at).addScaledVector(d, len * 0.5).addScaledVector(n, -wid)), Q = o.attributes.position, col = [], q = new V3(); for (let i = 0; i < Q.count; i++) { q.fromBufferAttribute(Q, i).sub(at0); const x = Math.abs(q.dot(s)) / (wid * 0.5 * taper), v = q.dot(d) / len, e = Math.max(clamp((x - 0.72) * 3.2), clamp((v - 0.72) * 3.2), clamp((0.14 - v) * 5), clamp((0.16 - x) * 5) * 0.6), w = 0.62 + 1.25 * e * (0.75 + 0.5 * noise3(q.x * 9, q.y * 9, q.z * 9)); col.push(w, w, w); } o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o;
}
/** Recomputes normals with hard creases: faces closer than cos share a smooth normal, others stay sharp. inside: a point behind the surface, to fix winding. */
export function creased(g, cos = 0.6, inside = null) {
  const P = g.attributes.position, I = g.index.array, nf = I.length / 3, FN = [], map = new Map(), key = (i) => `${Math.round(P.getX(i) * 4e3)},${Math.round(P.getY(i) * 4e3)},${Math.round(P.getZ(i) * 4e3)}`, a = new V3(), b = new V3(), c = new V3(); let s = 0;
  for (let f = 0; f < nf; f++) { a.fromBufferAttribute(P, I[f * 3]); b.fromBufferAttribute(P, I[f * 3 + 1]); c.fromBufferAttribute(P, I[f * 3 + 2]); const n = b.clone().sub(a).cross(c.clone().sub(a)); FN.push(n); if (inside) s += n.dot(a.clone().sub(inside)); for (let j = 0; j < 3; j++) { const k = key(I[f * 3 + j]); if (!map.has(k)) map.set(k, []); map.get(k).push(f); } }
  const flip = inside && s < 0; if (flip) FN.forEach((n) => n.negate()); const U = FN.map((n) => n.clone().normalize()), pos = [], nrm = [];
  for (let f = 0; f < nf; f++) for (const j of flip ? [0, 2, 1] : [0, 1, 2]) { const i = I[f * 3 + j], n = new V3(); for (const q of map.get(key(i))) if (U[q].dot(U[f]) > cos) n.add(FN[q]); n.normalize(); pos.push(P.getX(i), P.getY(i), P.getZ(i)); nrm.push(n.x, n.y, n.z); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); o.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i)); return o;
}
/** Shade helper for horns: dark root, pale body, scorched tip. from/to are the horn's ends. */
export function hornShade(from, to, pale = 0xd8c6a4, dark = 0x2a1a14, tip = 0.35) { const a = new V3(...from), d = new V3(...to).sub(a), l = d.lengthSq(), p = new THREE.Color(pale).multiply(new THREE.Color(0.5, 0.46, 0.42)), k = new THREE.Color(dark), o = new THREE.Color(), q = new V3(); return (x, y, z) => { const t = clamp(q.set(x, y, z).sub(a).dot(d) / l), n = noise3(x * 30, y * 30, z * 30) * 0.12; o.copy(p).lerp(k, Math.max(clamp(1 - (t + n) / 0.16) * 0.85, clamp((t + n - (1 - tip)) / tip) * 0.8)); return o; }; }
export const mottle = (hex, k = 0.25, s = 24) => { const a = new THREE.Color(hex), o = new THREE.Color(); return (x, y, z) => o.copy(a).multiplyScalar(1 + fbm3(x * s, y * s, z * s, 2) * k); };

// ---------------------------------------------------------------- falls and get-ups shared by every two-legged creature
/**
 * Pose tables in the common channel names (hy hz hp hr hw sp sw np nw dp dr jaw au ao el tp tw air Lx..Rz Lt Rt mt look). h = hip height, lie = hip height when lying on { back, side, front }.
 * Death kinds: back (blown over backwards), spin (whipped round, drops on its side), collapse (legs give out, chin hits the floor), launch (tumbles through the air, rolls to a stop).
 * Also flail (alive and airborne, t in seconds) and getup (lands, skids, scrambles up).
 */
export function fallActs(h, { back = 0.3 * h, side = 0.3 * h, front = 0.34 * h } = {}) {
  const B = back - h, S = side - h, F = front - h, u = h;
  return {
    back: { air: [0, 0, 0.12, 0.5, 0.26, 1, 1, 1], hy: [0, 0, 0.1, 0.05 * u, 0.24, 0.02 * u, 0.42, B, 0.5, B + 0.1 * u, 0.6, B, 1, B], hz: [0, 0, 0.1, -0.14 * u, 0.42, -0.65 * u, 0.6, -0.9 * u, 1, -0.92 * u], hp: [0, 0, 0.1, -0.75, 0.24, -1.7, 0.42, -2.85, 0.52, -3.05, 0.62, -2.98, 1, -3.0], hr: [0, 0, 0.42, 0.12, 0.7, 0.3, 1, 0.34], sp: [0, 0, 0.08, -0.5, 0.3, 0.35, 0.44, -0.3, 0.6, -0.05, 1, 0], np: [0, 0, 0.08, 0.6, 0.24, -0.5, 0.44, 0.5, 0.58, 0.05, 1, 0.1], nw: [0, 0, 0.44, 0.1, 0.62, 0.42, 1, 0.45], dp: [0, 0, 0.08, 0.4, 0.26, -0.4, 0.46, 0.3, 0.62, -0.2, 1, -0.25], dr: [0, 0, 0.44, 0, 0.62, 0.4, 1, 0.5], jaw: [0, 0, 0.08, 1.1, 0.42, 0.9, 0.5, 0.2, 0.62, 0.8, 1, 0.9], au: [0, 0, 0.1, 1.2, 0.42, 1.6, 0.56, 0.2, 0.7, 0.7, 1, 0.5], ao: [0, 0, 0.1, 1.2, 0.42, 1.3, 0.6, 1.0, 1, 1.2], el: [0, 0, 0.12, -0.7, 0.5, 0.5, 0.66, -0.1, 1, 0.3], tp: [0, 0, 0.1, 0.5, 0.42, 0.6, 0.6, 0.1, 1, 0.05], tw: [0, 0, 0.42, 0.3, 0.6, -0.3, 1, -0.2],
      Lz: [0, 0, 0.24, 0.5 * u, 0.42, 0.3 * u, 0.6, 0.1 * u, 0.72, 0.24 * u, 1, 0.12 * u], Ly: [0, 0, 0.24, 0.4 * u, 0.42, 0.1 * u, 0.56, 0.45 * u, 0.7, 0.3 * u, 1, 0.42 * u], Lx: [0, 0, 0.42, 0.12 * u, 0.7, 0.28 * u, 1, 0.36 * u], Rz: [0, 0, 0.24, 0.25 * u, 0.42, 0.42 * u, 0.6, 0.0, 0.72, 0.16 * u, 1, 0.02 * u], Ry: [0, 0, 0.24, 0.3 * u, 0.42, 0.25 * u, 0.58, 0.5 * u, 0.74, 0.38 * u, 1, 0.5 * u], Rx: [0, 0, 0.42, 0.1 * u, 0.7, 0.18 * u, 1, 0.24 * u], Lt: [0, 0, 0.3, 0.9, 0.6, -0.3, 1, 0.8], Rt: [0, 0, 0.3, 0.6, 0.6, 0.9, 1, 0.9], mt: [0, 0, 0.4, 0.7, 1, 0.6], look: [0, 0, 0.12, -1, 1, -1] },
    spin: { air: [0, 0, 0.28, 0.1, 0.46, 1, 1, 1], hy: [0, 0, 0.12, -0.08 * u, 0.28, -0.22 * u, 0.5, S, 0.57, S + 0.07 * u, 0.66, S, 1, S], hz: [0, 0, 0.14, -0.2 * u, 0.5, -0.35 * u, 1, -0.4 * u], hw: [0, 0, 0.14, 1.6, 0.32, 3.9, 0.5, 5.2, 0.66, 5.6, 1, 5.62], hp: [0, 0, 0.12, -0.3, 0.3, 0.15, 0.5, 0.04, 1, 0], hr: [0, 0, 0.14, -0.35, 0.32, 0.6, 0.5, 1.5, 0.58, 1.38, 0.68, 1.5, 1, 1.5], sp: [0, 0, 0.12, -0.35, 0.5, 0.2, 0.62, -0.1, 1, 0.1], sw: [0, 0, 0.12, 0.7, 0.32, 0.5, 0.5, -0.4, 0.66, 0.1, 1, 0], np: [0, 0, 0.12, -0.5, 0.36, 0.3, 0.54, -0.3, 1, -0.2], nw: [0, 0, 0.12, 0.9, 0.34, 0.6, 0.52, -0.5, 0.66, -0.05, 1, -0.1], dp: [0, 0, 0.12, 0.3, 0.5, -0.2, 1, 0], dr: [0, 0, 0.12, 0.7, 0.4, -0.3, 0.55, 0.2, 1, 0.1], jaw: [0, 0, 0.1, 1.2, 0.46, 0.7, 0.54, 0.2, 0.66, 0.7, 1, 0.75], au: [0, 0, 0.14, 1.1, 0.46, 0.9, 0.62, 0.1, 1, 0.3], ao: [0, 0, 0.14, 1.5, 0.34, 1.4, 0.5, -0.3, 1, -0.3], el: [0, 0, 0.14, -0.6, 0.5, 0.1, 0.7, 0.5, 1, 0.4], tp: [0, 0, 0.14, 0.4, 0.5, 0, 1, 0], tw: [0, 0, 0.14, -0.9, 0.34, -0.7, 0.54, 0.35, 0.7, -0.05, 1, 0],
      Lz: [0, 0, 0.46, 0.3 * u, 0.62, 0.1 * u, 0.74, 0.18 * u, 1, 0.14 * u], Ly: [0, 0, 0.46, 0.3 * u, 0.62, 0.14 * u, 0.74, 0.22 * u, 1, 0.16 * u], Lx: [0, 0, 0.46, 0.14 * u, 0.6, 0, 1, 0], Rz: [0, 0, 0.46, -0.25 * u, 0.62, -0.1 * u, 1, -0.18 * u], Ry: [0, 0, 0.46, 0.22 * u, 0.62, 0.1 * u, 1, 0.14 * u], Rx: [0, 0, 0.46, -0.1 * u, 1, -0.1 * u], Lt: [0, 0, 0.46, 0.9, 1, 1], Rt: [0, 0, 0.46, 0.8, 1, 0.9], mt: [0, 0, 0.46, 0.8, 1, 0.7], look: [0, 0, 0.12, -1, 1, -1] },
    collapse: { air: [0, 0, 0.26, 0, 0.44, 0.7, 0.56, 1, 1, 1], hy: [0, 0, 0.12, -0.16 * u, 0.24, -0.1 * u, 0.44, F * 0.96, 0.52, F + 0.04 * u, 0.62, F, 1, F], hz: [0, 0, 0.24, 0.05 * u, 0.44, 0.25 * u, 0.7, 0.42 * u, 1, 0.44 * u], hp: [0, 0, 0.12, 0.1, 0.24, -0.1, 0.42, 0.5, 0.56, 0.0, 1, -0.02], hr: [0, 0, 0.12, 0.14, 0.26, -0.18, 0.46, 0.16, 0.7, 0.3, 1, 0.32], hw: [0, 0, 0.3, -0.15, 0.7, 0.3, 1, 0.34], sp: [0, 0, 0.12, 0.2, 0.28, -0.25, 0.44, 0.12, 0.6, 0.02, 1, 0.04], sw: [0, 0, 0.3, 0.2, 0.6, -0.1, 1, -0.1], np: [0, 0, 0.12, 0.3, 0.28, -0.35, 0.44, -0.1, 0.52, 0.3, 0.62, 0.22, 1, 0.26], nw: [0, 0, 0.28, -0.3, 0.52, 0.2, 0.7, 0.5, 1, 0.55], dp: [0, 0, 0.14, 0.3, 0.28, -0.2, 0.5, -0.5, 0.62, -0.2, 1, -0.22], dr: [0, 0, 0.28, 0.4, 0.52, -0.2, 0.7, 0.7, 1, 0.8], jaw: [0, 0, 0.12, 0.6, 0.28, 0.9, 0.5, 0.1, 0.66, 0.5, 1, 0.6], au: [0, 0, 0.26, 0.6, 0.44, 1.2, 0.56, 1.3, 1, 1.2], ao: [0, 0, 0.26, 0.6, 0.5, 1.3, 1, 1.4], el: [0, 0, 0.3, 0.3, 0.52, -0.8, 1, -0.7], tp: [0, 0, 0.26, 0.4, 0.44, 0.7, 0.6, 0.05, 1, 0.02], tw: [0, 0, 0.3, 0.3, 0.62, -0.25, 1, -0.2],
      Lz: [0, 0, 0.44, -0.1 * u, 0.6, -0.35 * u, 1, -0.4 * u], Ly: [0, 0, 0.44, -F * 0.8, 0.6, -F * 1.0, 1, -F * 1.0], Lx: [0, 0, 0.44, 0.3 * u, 1, 0.5 * u], Rz: [0, 0, 0.44, 0.2 * u, 0.6, 0.35 * u, 1, 0.34 * u], Ry: [0, 0, 0.44, -F * 0.8, 0.6, -F * 1.0, 1, -F * 1.0], Rx: [0, 0, 0.44, 0.3 * u, 1, 0.42 * u], Lt: [0, 0, 0.5, 1.1, 1, 1.2], Rt: [0, 0, 0.5, 0.2, 1, 0.2], mt: [0, 0, 0.5, 0.8, 1, 0.8], look: [0, 0, 0.12, -1, 1, -1] },
    launch: { air: [0, 0.6, 0.06, 1, 1, 1], hy: [0, 0, 0.14, -0.2 * u, 0.32, B + 0.12 * u, 0.42, B, 0.5, S + 0.16 * u, 0.62, S, 0.68, S + 0.05 * u, 0.76, S, 1, S], hp: [0, 0, 0.1, -1.1, 0.34, -3.9, 0.5, -5.5, 0.66, -6.28, 1, -6.28], hr: [0, 0, 0.2, 0.3, 0.42, 0.2, 0.56, 1.0, 0.68, 1.56, 0.78, 1.46, 1, 1.5], hw: [0, 0, 0.5, 0.3, 0.8, 0.8, 1, 0.85], sp: [0, 0, 0.08, 0.6, 0.3, -0.3, 0.42, 0.45, 0.6, -0.25, 0.76, 0.1, 1, 0.08], sw: [0, 0, 0.3, 0.4, 0.6, -0.3, 1, 0], np: [0, 0, 0.08, 0.6, 0.28, -0.5, 0.42, 0.5, 0.6, -0.4, 0.76, -0.1, 1, -0.12], nw: [0, 0, 0.3, 0.6, 0.55, -0.5, 0.76, 0.1, 1, 0.1], dp: [0, 0, 0.1, 0.5, 0.4, -0.4, 0.6, 0.3, 1, -0.1], dr: [0, 0, 0.3, -0.6, 0.6, 0.5, 1, 0.2], jaw: [0, 0, 0.1, 1.2, 0.4, 0.6, 0.48, 0.1, 0.7, 0.8, 1, 0.8], au: [0, 0, 0.1, 1.6, 0.4, 0.8, 0.56, 1.7, 0.8, 0.3, 1, 0.3], ao: [0, 0, 0.1, 1.6, 0.4, 1.2, 0.6, 0.6, 0.8, -0.3, 1, -0.3], el: [0, 0, 0.1, -1, 0.4, 0.2, 0.6, -0.8, 0.85, 0.4, 1, 0.4], tp: [0, 0, 0.12, 0.7, 0.36, -0.3, 0.55, 0.5, 0.75, 0, 1, 0], tw: [0, 0, 0.3, -0.6, 0.6, 0.5, 0.8, 0, 1, 0],
      Lz: [0, 0, 0.12, 0.6 * u, 0.3, 0.1 * u, 0.5, 0.5 * u, 0.7, 0.1 * u, 1, 0.16 * u], Ly: [0, 0, 0.12, 0.5 * u, 0.3, 0.2 * u, 0.5, 0.45 * u, 0.7, 0.12 * u, 1, 0.18 * u], Lx: [0, 0, 0.3, 0.3 * u, 0.7, 0, 1, 0], Rz: [0, 0, 0.12, 0.3 * u, 0.3, -0.3 * u, 0.5, 0.2 * u, 0.7, -0.14 * u, 1, -0.18 * u], Ry: [0, 0, 0.12, 0.25 * u, 0.3, 0.4 * u, 0.5, 0.3 * u, 0.7, 0.12 * u, 1, 0.14 * u], Rx: [0, 0, 0.3, 0.3 * u, 0.7, -0.08 * u, 1, -0.1 * u], Lt: [0, 0, 0.2, 1, 0.5, -0.4, 1, 1], Rt: [0, 0, 0.2, -0.4, 0.5, 1, 1, 0.9], mt: [0, 0, 0.3, 0.8, 1, 0.7], look: [0, -0.5, 0.1, -1, 1, -1] },
    flail: { air: [0, 0.7, 0.08, 1, 1, 1], hy: [0, 0, 0.3, -0.12 * u, 1, -0.2 * u], hp: [0, 0, 0.2, -0.7, 0.6, -1.5, 1.2, -2.4], hr: [0, 0, 0.3, 0.5, 0.8, 0.9], hw: [0, 0, 0.8, 0.7], sp: [0, 0, 0.1, 0.4, 0.35, -0.3, 0.7, 0.3], np: [0, 0, 0.1, 0.5, 0.35, -0.4, 0.7, 0.4], jaw: [0, 0, 0.1, 1.2, 1, 1.1], au: [0, 0, 0.1, 1.3, 1, 1.4], ao: [0, 0, 0.1, 1.5, 1, 1.4], el: [0, 0, 0.1, -0.7, 1, -0.3], tp: [0, 0, 0.2, 0.5, 0.6, -0.3, 1, 0.3], Lz: [0, 0, 0.1, 0.4 * u, 1, 0.2 * u], Ly: [0, 0, 0.1, 0.35 * u, 1, 0.3 * u], Lx: [0, 0, 0.2, 0.2 * u, 1, 0.2 * u], Rz: [0, 0, 0.1, 0.1 * u, 1, 0.2 * u], Ry: [0, 0, 0.1, 0.3 * u, 1, 0.35 * u], Rx: [0, 0, 0.2, 0.2 * u, 1, 0.2 * u], Lt: [0, 0, 0.2, 0.8, 1, 0.8], Rt: [0, 0, 0.2, 0.8, 1, 0.8], mt: [0, 0, 0.2, 0.7, 1, 0.7], look: [0, -0.6, 1, -0.8] },
    getup: { air: [0, 1, 0.42, 1, 0.66, 0.15, 0.74, 0, 1, 0], hy: [0, B * 0.9, 0.08, S, 0.2, S + 0.06 * u, 0.32, S, 0.5, S * 0.86, 0.72, -0.34 * u, 1, 0], hz: [0, -0.1 * u, 0.3, -0.16 * u, 0.7, -0.05 * u, 1, 0], hp: [0, -1.5, 0.14, -0.4, 0.3, 0, 0.55, 0.14, 0.75, -0.12, 1, 0], hr: [0, 0.9, 0.12, 1.5, 0.3, 1.36, 0.5, 0.8, 0.72, 0.1, 0.85, -0.08, 1, 0], hw: [0, 0.5, 0.3, 0.6, 0.7, 0.1, 1, 0], sp: [0, 0.2, 0.12, -0.3, 0.4, 0.25, 0.7, -0.1, 1, 0], np: [0, 0.3, 0.12, -0.5, 0.45, 0.45, 0.72, 0.2, 1, 0], nw: [0, 0, 0.14, 0.4, 0.45, -0.3, 0.8, 0.25, 0.9, -0.2, 1, 0], dp: [0, 0, 0.45, -0.3, 1, 0], dr: [0, 0, 0.14, 0.5, 0.6, -0.4, 0.82, 0.5, 0.9, -0.3, 1, 0], jaw: [0, 1, 0.1, 0.2, 0.45, 0.8, 0.8, 0.5, 1, 0], au: [0, 1.4, 0.14, 0.3, 0.45, 0.9, 0.7, 0.2, 1, 0], ao: [0, 1.4, 0.2, 0, 0.45, 0.9, 1, 0], el: [0, -0.5, 0.2, 0.3, 0.5, -0.6, 1, 0], tp: [0, 0.4, 0.2, 0, 0.5, 0.5, 1, 0], tw: [0, 0.4, 0.14, -0.4, 0.5, 0.4, 1, 0],
      Lz: [0, 0.3 * u, 0.2, 0.2 * u, 0.5, 0.3 * u, 0.66, 0.1 * u, 1, 0], Ly: [0, 0.4 * u, 0.2, 0.15 * u, 0.5, 0.4 * u, 0.66, 0.34 * u, 1, 0], Lx: [0, 0.1 * u, 0.3, 0, 1, 0], Rz: [0, 0, 0.2, -0.15 * u, 0.5, -0.1 * u, 1, 0], Ry: [0, 0.3 * u, 0.2, 0.15 * u, 0.5, 0.35 * u, 0.66, 0.34 * u, 1, 0], Rx: [0, 0.1 * u, 0.3, -0.05 * u, 1, 0], Lt: [0, 0.8, 0.5, 0.6, 0.8, 0, 1, 0], Rt: [0, 0.8, 0.5, 0.6, 0.8, 0, 1, 0], mt: [0, 0.7, 0.5, 0.6, 1, 0.2], look: [0, -1, 0.6, -0.6, 1, 0] },
  };
}
/** Keeps only the channels a species has, so shared tables fit every creature. */
export const fit = (ch, defs) => Object.fromEntries(Object.entries(defs).map(([a, t]) => [a, Object.fromEntries(Object.entries(t).filter(([k]) => ch.id[k] !== undefined))]));
/** Picks what to play this frame: death kinds, mid-air flailing and the get-up after a landing. state = {} kept by the rig. */
export function director(st, dt, p, hitDir) {
  let a = p.action || null, t = p.t || 0; st.flip = 1;
  if (a === 'death') { if (!st.dead) { st.dead = p.deathKind && ['back', 'spin', 'collapse', 'launch'].includes(p.deathKind) ? p.deathKind : ['back', 'spin', 'collapse'][(Math.random() * 3) | 0]; st.fwd = hitDir.z > 0.35; if (st.dead === 'back' && st.fwd) st.dead = 'collapse'; } st.flip = st.fwd && st.dead === 'launch' ? -1 : 1; return Object.assign(st, { a: st.dead, t, raw: a }); } st.dead = null;
  if (p.airborne) { st.air = (st.air || 0) + dt; st.down = true; return Object.assign(st, { a: 'flail', t: st.air, raw: a }); }
  if (st.air) { st.air = 0; st.up = 0; }
  if (st.down) { if (a === 'stagger') return Object.assign(st, { a: 'getup', t, raw: a }); st.up = (st.up || 0) + dt / 0.7; if (!a && st.up < 1) return Object.assign(st, { a: 'getup', t: st.up, raw: a }); st.down = false; }
  return Object.assign(st, { a, t, raw: a });
}

const cP = new V3(), cQ = new Q4(), cJ = new V3(), cD = new V3(), cA = new V3(), cN = new Q4(), cI = new Q4(), UPY = new V3(0, 1, 0);
/** Ground contact for a loose chain (neck, tail, arm) in any orientation. ends[i] = next joint relative to bones[i]; floors[i] = height that end rests at. drape 0..1 also lets it sag down onto the floor. path = bones from the root to the chain's parent. */
export function chainFloor(path, bones, ends, floors, k, drape = 0) {
  if (k <= 0) return; cP.set(0, 0, 0); cQ.identity(); for (const b of path) { cP.add(cJ.copy(b.position).applyQuaternion(cQ)); cQ.multiply(b.quaternion); }
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i]; cP.add(cJ.copy(b.position).applyQuaternion(cQ)); cI.copy(cQ).invert(); cN.copy(cQ).multiply(b.quaternion); cD.copy(ends[i]).applyQuaternion(cN); const l = cD.length(), now = Math.asin(clamp(cD.y / l, -1, 1)), want = Math.asin(clamp((floors[i] - cP.y) / l, -1, 0.98)); let d = want - now; d = d > 0 ? d * k : Math.max(-1.1, d) * drape * k;
    if (Math.abs(d) > 1e-3) { cA.crossVectors(cD, UPY); if (cA.lengthSq() < 1e-6) cA.set(1, 0, 0); cA.normalize(); cN.premultiply(_q.setFromAxisAngle(cA, d)); b.quaternion.copy(cI).multiply(cN); }
    cP.add(cD.copy(ends[i]).applyQuaternion(cN)); cQ.copy(cN); // next bone starts at its own offset from this joint
    if (i < bones.length - 1) cP.sub(cJ.copy(bones[i + 1].position).applyQuaternion(cQ));
  }
}
/** Joint offsets for chainFloor: names in order plus the tip point. */
export const chainEnds = (defs, names, tip) => names.map((n, i) => { const a = defs.find((d) => d.name === n).pos, b = i + 1 < names.length ? defs.find((d) => d.name === names[i + 1]).pos : tip; return new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]); });

/** Smooth lumpy ball for glowing organs and eyes. */
export function blob(at, r, detail = 2, lump = 0.15, freq = 2.4, seed = 0) { const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + lump * noise3(x * freq + seed, y * freq, z * freq); P.setXYZ(i, x * k * r[0] + at[0], y * k * r[1] + at[1], z * k * r[2] + at[2]); } g.computeVertexNormals(); return g; }
/** Shared material for torn-off pieces: eyes and organs burnt out. */
export function deadMat(mat) { const m = cloneDemon(mat), u = m.userData.u; u.uEyes.value.setRGB(0.25, 0.05, 0.02); u.uCore.value.setRGB(0.5, 0.14, 0.03); return m; }

// ---------------------------------------------------------------- hard-surface kit (stone, iron, cloth, chain)
/** Chipped block: bevelled box with broken corners. */
export function block(c, half, { seed = 1, bevel = 0.08, chip = 0.12, rot = null } = {}) {
  const R = rng(seed), g = new THREE.BoxGeometry(2, 2, 2, 3, 2, 3).deleteAttribute('uv').deleteAttribute('normal'), P = g.attributes.position, m = Math.min(...half), nz = R() * 90; for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i)], e = v.filter((q) => Math.abs(q) > 0.99).length; const n = noise3(v[0] * 1.7 + nz, v[1] * 1.7, v[2] * 1.7), k = (e >= 2 ? bevel : 0) + (e >= 2 && n > 0.25 ? chip * (n + 0.4) : 0) + n * 0.02; P.setXYZ(i, v[0] * (half[0] - (Math.abs(v[0]) > 0.99 ? k * m : 0)), v[1] * (half[1] - (Math.abs(v[1]) > 0.99 ? k * m : 0)), v[2] * (half[2] - (Math.abs(v[2]) > 0.99 ? k * m : 0))); }
  const M = new THREE.Matrix4().compose(new V3(...c), new Q4().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new V3(1, 1, 1)); g.applyMatrix4(M); g.setIndex(Array.from(g.index.array)); return creased(g, 0.8, new V3(...c));
}
/** Lathe column between two points. prof: [[t, r], ...]. broken: jagged top. */
export function column(a, b, prof, sides = 8, { broken = 0, seed = 3, cos = 0.75 } = {}) {
  const R = rng(seed), A = new V3(...a), d = new V3(...b).sub(A), L = d.length(); d.normalize(); const u = new V3(Math.abs(d.x) > 0.8 ? 0 : 1, Math.abs(d.x) > 0.8 ? 1 : 0, 0).cross(d).normalize(), v = new V3().crossVectors(d, u), pos = [], idx = []; prof.forEach(([t, r], j) => { for (let i = 0; i < sides; i++) { const an = ((i + 0.5) / sides) * Math.PI * 2, h = t * L + (broken && j === prof.length - 1 ? R.range(-broken, broken) : 0), p = A.clone().addScaledVector(d, h).addScaledVector(u, Math.cos(an) * r).addScaledVector(v, Math.sin(an) * r); pos.push(p.x, p.y, p.z); } });
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < sides; i++) { const p = j * sides + i, q = j * sides + ((i + 1) % sides); idx.push(p, q, p + sides, q, q + sides, p + sides); } const c = pos.length / 3, e = A.clone().addScaledVector(d, L * prof[prof.length - 1][0] - (broken ? broken : 0)); pos.push(...a, e.x, e.y, e.z); for (let i = 0; i < sides; i++) { idx.push(c, (i + 1) % sides, i); const o = (prof.length - 1) * sides; idx.push(c + 1, o + i, o + ((i + 1) % sides)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return creased(g, cos, A.addScaledVector(d, L * 0.5));
}
/** Closed ring along points (iron bands, shackles, hoops). r = tube size, flat squashes it outward. */
export function hoop(pts, r, { closed = true, sides = 5, segs = 20, flat = 0.5, cos = 0.55, center = [0, 0, 0] } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed), C = new V3(...center), pos = [], idx = [], t = new V3(), o = new V3(), w = new V3(); const n = closed ? segs : segs + 1; for (let i = 0; i < n; i++) { const p = cv.getPointAt(i / segs); cv.getTangentAt(i / segs, t); o.copy(p).sub(C).addScaledVector(t, -o.dot(t)).normalize(); w.crossVectors(t, o); for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2 + Math.PI / sides; pos.push(p.x + o.x * Math.cos(a) * r * flat + w.x * Math.sin(a) * r, p.y + o.y * Math.cos(a) * r * flat + w.y * Math.sin(a) * r, p.z + o.z * Math.cos(a) * r * flat + w.z * Math.sin(a) * r); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = ((i + 1) % n) * sides + j, d = ((i + 1) % n) * sides + ((j + 1) % sides); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const q = creased(g, cos), P = q.attributes.position, N = q.attributes.normal; let s = 0; // orientation check against the nearest curve point
  for (let i = 0; i < P.count; i += 7) { w.fromBufferAttribute(P, i); let bd = 1e9; for (let k = 0; k <= 24; k++) { cv.getPointAt(k / 24, o); const d = o.distanceToSquared(w); if (d < bd) { bd = d; t.copy(o); } } s += w.sub(t).dot(o.fromBufferAttribute(N, i)); } if (s < 0) { const a = q.index.array; for (let i = 0; i < a.length; i += 3) { const x = a[i]; a[i] = a[i + 1]; a[i + 1] = x; } for (let i = 0; i < N.array.length; i++) N.array[i] *= -1; } return q;
}
/** Chain of flat links hanging from a point. */
export function chainLinks(from, to, n, r = 0.09, sag = 0) { const A = new V3(...from), B = new V3(...to), out = [], d = B.clone().sub(A), l = d.length() / n; for (let i = 0; i < n; i++) { const c = A.clone().lerp(B, (i + 0.5) / n); c.y -= sag * Math.sin((Math.PI * (i + 0.5)) / n); const a = i % 2 ? [r, 0] : [0, r]; out.push(hoop([[a[0], l * 0.42, a[1]], [a[0], -l * 0.42, a[1]], [-a[0] * 0.2, -l * 0.66, -a[1] * 0.2], [-a[0], -l * 0.42, -a[1]], [-a[0], l * 0.42, -a[1]], [a[0] * 0.2, l * 0.66, a[1] * 0.2]], r * 0.34, { sides: 4, segs: 8, flat: 1 }).translate(c.x, c.y, c.z)); } return out; }
/** Two-sided torn cloth strip hanging from an edge. a, b: top corners; drop: vector down; frays along the bottom. */
export function rag(a, b, drop, { nx = 6, ny = 7, seed = 1, wave = 0.08, fray = 0.35 } = {}) { const R = rng(seed), A = new V3(...a), X = new V3(...b).sub(A), D = new V3(...drop), N = new V3().crossVectors(X, D).normalize(), pos = [], nrm = [], idx = [], P = []; const len = Array.from({ length: nx + 1 }, () => 1 - R() * fray); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = (j / ny) * len[i]; P.push(A.clone().addScaledVector(X, u + (u - 0.5) * -0.12 * v).addScaledVector(D, v).addScaledVector(N, Math.sin(u * 9 + seed + v * 2) * wave * (0.3 + v))); }
  for (const s of [1, -1]) { const o = pos.length / 3; for (const p of P) { pos.push(p.x + N.x * 0.006 * s, p.y + N.y * 0.006 * s, p.z + N.z * 0.006 * s); nrm.push(N.x * s, N.y * s, N.z * s); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (j > ny * 0.45 && R() < 0.1) continue; const q = o + j * (nx + 1) + i, w = nx + 1; if (s > 0) idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); else idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx); return g; }
