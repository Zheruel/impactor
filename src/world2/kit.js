// Shared building kit for both halves of the level: collision, batching by chunk, scanned props, fire, smoke, materials.
//
//   ctx = { E, scene, root, col: Collider, batch: Batcher, props: Props, fires: Fires, mats: Mats, gates, zones, breakables, totems, secrets, pickups, hazards, rand, tick(), onUpdate(fn) }
//
// Build order: a half fills col / batch / props / fires, then index.js calls finish() on each once. World space everywhere: 1 unit = 1 m, +Y up, march toward -Z.
import * as THREE from 'three';
import { TexLoader } from '../core/textures.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import { G, painted } from '../render/materials.js';
import { surface } from '../render/surfaces.js';
import { rng } from '../core/util.js';
const V = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V(), _s = new V(), _c = new THREE.Color(), _n3 = new THREE.Matrix3(), _sph = new THREE.Sphere();
export const CHUNK = 60;
/** Makes a painted() material usable in a BatchedMesh (props.define). World space triplanar mapping follows each instance's own transform. Call on a fresh material, before first use. */
export function batchable(mat) { const f = mat.onBeforeCompile, k = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => `${k}-batch`; mat.onBeforeCompile = (s, r) => { f(s, r); s.vertexShader = s.vertexShader.replace('mat4 pm = modelMatrix;', 'mat4 pm = modelMatrix;\n#ifdef USE_BATCHING\n pm = modelMatrix * batchingMatrix;\n#endif'); }; return mat; }
/** Matrix from position, euler rotation (XYZ order, radians) and scale (number or [x,y,z]). */
export function mat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { return new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), Array.isArray(s) ? _s.set(...s) : _s.setScalar(s)); }

// ------------------------------------------------------------------------------------------------ collision
/** Collects low poly triangles for the player, enemies and bullets. Everything walkable needs its top face pointing up; keep solids closed or open-bottomed. */
export class Collider {
  constructor() { this.pos = []; this.idx = []; this.n = 0; }
  _v(x, y, z) { this.pos.push(x, y, z); return this.n++; }
  tri(a, b, c) { const i = this.n; this._v(...a); this._v(...b); this._v(...c); this.idx.push(i, i + 1, i + 2); return this; }
  /** Quad with corners in counter-clockwise order seen from its front. */
  quad(a, b, c, d) { const i = this.n; this._v(...a); this._v(...b); this._v(...c); this._v(...d); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this; }
  /** Box centred on (x, y, z), size w x h x d, euler rotation. bottom: false leaves the underside open (solid down to the ground). */
  box(x, y, z, w, h, d, { rx = 0, ry = 0, rz = 0, bottom = true } = {}) {
    _m.copy(mat4(x, y, z, rx, ry, rz)); const o = this.n; for (let i = 0; i < 8; i++) { _p.set((i & 1 ? 0.5 : -0.5) * w, (i & 2 ? 0.5 : -0.5) * h, (i & 4 ? 0.5 : -0.5) * d).applyMatrix4(_m); this._v(_p.x, _p.y, _p.z); }
    const F = [[2, 6, 7, 3], [4, 5, 7, 6], [1, 0, 2, 3], [5, 1, 3, 7], [0, 4, 6, 2]]; if (bottom) F.push([0, 1, 5, 4]); for (const f of F) this.idx.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[3]); return this;
  }
  /** Box standing on floor height y0 (y0 is its bottom). */
  block(x, y0, z, w, h, d, o) { return this.box(x, y0 + h / 2, z, w, h, d, o); }
  /** Vertical prism over a convex outline [[x, z], ...], from y0 to y1. */
  prism(outline, y0, y1, { bottom = false, top = true } = {}) {
    let a = 0; const n = outline.length; for (let i = 0; i < n; i++) { const p = outline[i], q = outline[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } const O = a > 0 ? [...outline].reverse() : outline, o = this.n; // counter-clockwise seen from above
    for (const p of O) { this._v(p[0], y0, p[1]); this._v(p[0], y1, p[1]); } for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.idx.push(o + i * 2, o + j * 2, o + j * 2 + 1, o + i * 2, o + j * 2 + 1, o + i * 2 + 1); }
    for (let i = 1; i < n - 1; i++) { if (top) this.idx.push(o + 1, o + i * 2 + 1, o + i * 2 + 3); if (bottom) this.idx.push(o, o + i * 2 + 2, o + i * 2); } return this;
  }
  /** Upright cylinder standing on y0. */
  cyl(x, y0, z, r, h, sides = 7, o) { const L = []; for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2; L.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); } return this.prism(L, y0, y0 + h, o); }
  /** Round beam between two points: logs, ribs, fallen columns. */
  beam(a, b, r, sides = 5) {
    const A = new V(...a), B = new V(...b), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > 0.9 ? new V(1, 0, 0) : new V(0, 1, 0), s = new V().crossVectors(u, d).normalize(), t = new V().crossVectors(d, s), o = this.n;
    for (const P of [A, B]) for (let i = 0; i < sides; i++) { const k = (i / sides) * Math.PI * 2, c = Math.cos(k) * r, e = Math.sin(k) * r; this._v(P.x + s.x * c + t.x * e, P.y + s.y * c + t.y * e, P.z + s.z * c + t.z * e); }
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.idx.push(o + i, o + j, o + j + sides, o + i, o + j + sides, o + i + sides); if (i > 0 && i < sides - 1) this.idx.push(o, o + i + 1, o + i, o + sides, o + sides + i, o + sides + i + 1); } return this;
  }
  /** Grid of heights fn(x, z) -> y (or null for a hole) over a rectangle. */
  heightfield(fn, x0, x1, z0, z1, step = 1) {
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step), id = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz, y = fn(x, z); if (y !== null) id[i + j * (nx + 1)] = this._v(x, y, z); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = id[i + j * (nx + 1)], b = id[i + 1 + j * (nx + 1)], c = id[i + (j + 1) * (nx + 1)], d = id[i + 1 + (j + 1) * (nx + 1)]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; this.idx.push(a, c, b, b, c, d); } return this;
  }
  /** Any low poly geometry. */
  geo(g, m = null) { const p = g.attributes.position, o = this.n; for (let i = 0; i < p.count; i++) { _p.fromBufferAttribute(p, i); if (m) _p.applyMatrix4(m); this._v(_p.x, _p.y, _p.z); } const flip = m && m.determinant() < 0; if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) flip ? this.idx.push(o + a[i], o + a[i + 2], o + a[i + 1]) : this.idx.push(o + a[i], o + a[i + 1], o + a[i + 2]); } else for (let i = 0; i < p.count; i += 3) this.idx.push(o + i, o + i + (flip ? 2 : 1), o + i + (flip ? 1 : 2)); return this; }
  /** Invisible vertical fence along [[x, z], ...]. */
  fence(pts, y0, y1, closed = false) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); } return this; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1)); this.pos = this.idx = null; return g; }
}

// ------------------------------------------------------------------------------------------------ materials
/** Weathered timber with real grain along the piece (uv.v). Vertex colour tints it: 1 = grey weathered, 0.4 = wet dark, 0.1 = burnt. */
export const woodMaterial = (o) => grainMaterial('wood', { color: 0x8c867e, ...o });
/** Same for tree bark ('trunk'): uv.v runs up the tree. desat 0..1 greys the scan, bump scales its normals. Works in props.define() as it is. */
export function grainMaterial(set, { color = 0xffffff, desat = 0, bump = 1.3, moss = 0.6 } = {}) {
  const L = new TexLoader(), t = (f, srgb) => { const x = L.load(`${import.meta.env?.BASE_URL ?? './'}tex/pbr/${set}_${f}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = THREE.SRGBColorSpace; return x; };
  const m = new THREE.MeshStandardMaterial({ map: t('a', true), color, vertexColors: true, roughness: 1, metalness: 0 }), u = { tWN: { value: t('n', false) }, uDes: { value: desat }, uBm: { value: bump }, uMs: { value: moss } }; m.userData.needsUv = true; m.userData.u = u; m.customProgramCacheKey = () => 'grain';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, G); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vWN; varying vec3 vPP;').replace('#include <fog_vertex>', '#include <fog_vertex>\n { mat4 pm = modelMatrix;\n#ifdef USE_BATCHING\n pm = modelMatrix * batchingMatrix;\n#endif\n vWN = normalize(mat3(pm)*normal); vPP = (pm*vec4(transformed,1.)).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vWN, vPP; uniform sampler2D tWN; uniform float uRain, uDes, uBm, uMs; vec3 wn; float wWet;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n { wn = texture2D(tWN, vMapUv).xyz; float l = dot(diffuseColor.rgb, vec3(.3,.55,.15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l), uDes); float up = smoothstep(-.3,.7,vWN.y); wWet = uRain*(.4+.6*up); diffuseColor.rgb *= mix(1.,.5,wWet); float gr = texture2D(tWN, vPP.xz*.11+vPP.y*.07).x; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.5,.55,.42), smoothstep(.45,.6,gr)*uMs); }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(wn.z, min(wn.z, .45), wWet*.8);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition); vec2 d1 = dFdx(vMapUv), d2 = dFdy(vMapUv); vec3 a = cross(dp2,normal), b = cross(normal,dp1); vec3 tg = a*d1.x + b*d2.x, bt = a*d1.y + b*d2.y; float im = 1./sqrt(max(max(dot(tg,tg),dot(bt,bt)),1e-12)); vec2 k = (wn.xy*2.-1.)*uBm; normal = normalize(normal + (tg*k.x + bt*k.y)*im); }`); };
  return m;
}
/** Shared material table. mats.get(name) builds on first use. Add your own with mats.def(name, () => material). World space, scan colours, rain-wet. */
export class Mats {
  constructor() {
    this.made = {}; const P = painted;
    this.defs = {
      // stone
      block: () => P({ tex: 'block', scale: 0.28, color: 0xd8dade }), wall: () => P({ tex: 'wall', scale: 0.3, color: 0x9a9da2 }), rock: () => P({ tex: 'rock', scale: 0.2, color: 0x8d9094, bump: 1.2 }), cliff: () => P({ tex: 'cliff', scale: 0.12, color: 0xcfd2d6, bump: 1.4 }),
      slate: () => P({ tex: 'slate', scale: 0.3, color: 0xffffff }), flag: () => P({ tex: 'flag', scale: 0.32, color: 0xb0b2b6 }), cobble: () => P({ tex: 'cobble', scale: 0.4, color: 0xd0d2d4 }), lichen: () => P({ tex: 'lichen', scale: 0.25, color: 0xc0c2c0 }),
      mossy: () => P({ tex: 'block', scale: 0.28, color: 0xc8cace, top: { color: 0x1c2012, tex: 'moss', amount: 0.85 } }),
      // earth
      mud: () => P({ tex: 'mud', scale: 0.35 }), soil: () => P({ tex: 'soil', scale: 0.35, color: 0xb0aca6 }), gravel: () => P({ tex: 'gravel', scale: 0.45, color: 0xb4b4b4 }),
      // wood
      wood: () => woodMaterial(), // needs UVs along the grain: use Shape.beam / Shape.log from shape.js
      timber: () => P({ tex: 'bark', scale: 0.55, color: 0xb9b0a6, bump: 0.9, wet: 0.8 }), bark: () => P({ tex: 'bark', scale: 0.32, color: 0xb4aca4, bump: 1.6, top: { color: 0x15180e, tex: 'moss', amount: 0.7 } }), char: () => P({ tex: 'char', scale: 0.5, color: 0x6a6664, bump: 1.4, wet: 0.7 }),
      // metal: rust and forged iron
      iron: () => P({ tex: 'iron', scale: 0.7, color: 0xa8abb0, metal: 0.75, wet: 0.7 }), rust: () => P({ tex: 'rust', scale: 0.6, color: 0xc4b8b0, metal: 0.35, wet: 0.8 }), plate: () => P({ tex: 'plate', scale: 0.5, color: 0xb0b0b0, metal: 0.6, wet: 0.7 }),
      // remains
      bone: () => P({ tex: 'bone', scale: 0.45, color: 0x8a8276, bump: 1.2, wet: 0.8, top: { color: 0x20200f, tex: 'moss', amount: 0.35 } }), flesh: () => P({ tex: 'flesh', scale: 0.6, color: 0x8a6a62, bump: 1.4, rough: 0.6 }), hide: () => P({ tex: 'hide', scale: 0.5, color: 0x3a342e, bump: 1.5, wet: 0.9 }),
      cloth: () => P({ tex: 'soil', scale: 0.9, color: 0x5a4a44, bump: 0.5, opts: { side: THREE.DoubleSide } }), rope: () => P({ tex: 'soil', scale: 2, color: 0x8a7a64, bump: 0.8 }),
    };
  }
  def(name, make) { this.defs[name] ||= make; return this; }
  get(name) { if (typeof name !== 'string') return name; const f = this.defs[name]; if (!this.made[name]) { if (!f) throw new Error(`kit: no material ${name}`); (this.made[name] = f()).name = name; } return this.made[name]; }
}

// ------------------------------------------------------------------------------------------------ batching
/** Merges static geometry into one mesh per chunk, material and view distance. Vertex colours: geometry's own `color` times the `color` option.
 *  batch.add(geometry, 'timber', matrix, { color: 0x888888, far: 150, shadow: true })
 *  far: metres at which the whole chunk piece disappears (use 45 clutter, 90 props, 150 mid, 260 big silhouettes, 999 always). Geometry and matrix are copied at finish(), do not mutate them after adding. */
export class Batcher {
  constructor(root, mats) { this.root = root; this.mats = mats; this.bins = new Map(); this.meshes = []; }
  add(geo, mat, m = null, { color = null, far = 150, shadow = true, receive = true, chunk = null } = {}) {
    const M = this.mats.get(mat); if (!geo.boundingSphere) geo.computeBoundingSphere(); _p.copy(geo.boundingSphere.center); if (m) _p.applyMatrix4(m); const cz = chunk ?? `${Math.floor(_p.x / CHUNK)},${Math.floor(_p.z / CHUNK)}`, key = `${M.uuid}|${cz}|${far}|${+shadow}${+receive}`;
    let b = this.bins.get(key); if (!b) this.bins.set(key, (b = { M, far, shadow, receive, v: 0, i: 0, list: [] })); b.list.push(geo, m, color === null ? null : new THREE.Color(color)); b.v += geo.attributes.position.count; b.i += geo.index ? geo.index.count : geo.attributes.position.count; return this;
  }
  /** Adds a ready mesh that should be culled with the rest (animated cloth, water). */
  mesh(mesh, far = 200) { this.root.add(mesh); mesh.updateMatrixWorld(true); if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere(); const s = mesh.geometry.boundingSphere.clone().applyMatrix4(mesh.matrixWorld); this.meshes.push({ mesh, far, x: s.center.x, z: s.center.z, r: s.radius }); return mesh; }
  finish() {
    for (const b of this.bins.values()) {
      const pos = new Float32Array(b.v * 3), nor = new Float32Array(b.v * 3), col = new Float32Array(b.v * 3), idx = b.v > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), uvs = b.list.some((g) => g?.isBufferGeometry && g.attributes.uv) && b.M.userData.needsUv ? new Float32Array(b.v * 2) : null; let v = 0, i = 0;
      for (let k = 0; k < b.list.length; k += 3) {
        const g = b.list[k], m = b.list[k + 1], c = b.list[k + 2], p = g.attributes.position, n = g.attributes.normal, gc = g.attributes.color, N = p.count, e = m?.elements, cr = c ? c.r : 1, cg = c ? c.g : 1, cb = c ? c.b : 1; if (m) _n3.getNormalMatrix(m); const f = _n3.elements, pa = p.array, na = n.array, plain = !p.isInterleavedBufferAttribute && p.itemSize === 3 && !p.normalized && !n.normalized && !n.isInterleavedBufferAttribute;
        for (let j = 0; j < N; j++) { const o = (v + j) * 3; let x, y, z, a, q, r; if (plain) { x = pa[j * 3]; y = pa[j * 3 + 1]; z = pa[j * 3 + 2]; a = na[j * 3]; q = na[j * 3 + 1]; r = na[j * 3 + 2]; } else { x = p.getX(j); y = p.getY(j); z = p.getZ(j); a = n.getX(j); q = n.getY(j); r = n.getZ(j); }
          if (m) { pos[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const X = f[0] * a + f[3] * q + f[6] * r, Y = f[1] * a + f[4] * q + f[7] * r, Z = f[2] * a + f[5] * q + f[8] * r, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1); nor[o] = X * l; nor[o + 1] = Y * l; nor[o + 2] = Z * l; } else { pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = a; nor[o + 1] = q; nor[o + 2] = r; }
          if (gc) { col[o] = gc.getX(j) * cr; col[o + 1] = gc.getY(j) * cg; col[o + 2] = gc.getZ(j) * cb; } else { col[o] = cr; col[o + 1] = cg; col[o + 2] = cb; } if (uvs && g.attributes.uv) { uvs[(v + j) * 2] = g.attributes.uv.getX(j); uvs[(v + j) * 2 + 1] = g.attributes.uv.getY(j); } }
        const flip = m && m.determinant() < 0; if (g.index) { const a = g.index.array, L = g.index.count; if (flip) for (let j = 0; j < L; j += 3) { idx[i++] = a[j] + v; idx[i++] = a[j + 2] + v; idx[i++] = a[j + 1] + v; } else for (let j = 0; j < L; j++) idx[i++] = a[j] + v; } else for (let j = 0; j < N; j += 3) { idx[i++] = v + j; idx[i++] = v + j + (flip ? 2 : 1); idx[i++] = v + j + (flip ? 1 : 2); } v += N;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (uvs) g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, b.M); mesh.name = `${b.M.name}@${b.far}`; mesh.castShadow = b.shadow; mesh.receiveShadow = b.receive; mesh.matrixAutoUpdate = false; this.root.add(mesh); this.meshes.push({ mesh, far: b.far, x: g.boundingSphere.center.x, z: g.boundingSphere.center.z, r: g.boundingSphere.radius });
    }
    this.bins.clear();
  }
  /** Hides pieces beyond their view distance, and everything north of minZ (walls hide it, the skyline stands in). Cheap, call every frame. */
  cull(p, minZ = -1e9) { for (let i = 0; i < this.meshes.length; i++) { const o = this.meshes[i], dx = o.x - p.x, dz = o.z - p.z, R = o.far + o.r; o.mesh.visible = !o.off && o.z > minZ && dx * dx + dz * dz < R * R; } }
}

// ------------------------------------------------------------------------------------------------ scanned props
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
/** Material for scanned props: their own textures, darkened and glossed by rain, buried in mud at the foot, tinted per instance. mud: height in metres (of the unscaled model) that mud climbs. */
export function scanMaterial(src, { mud = 0.12, wet = 1, tint = 0xffffff, alpha = 0, rough = 1, detail = null, detailScale = 0.6 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, roughnessMap: src.roughnessMap, metalness: 0, roughness: rough, color: tint, alphaTest: alpha, side: alpha ? THREE.DoubleSide : THREE.FrontSide }); const u = { uMud: { value: mud }, uWetS: { value: wet } }, D = detail ? surface(detail) : null; if (D) Object.assign(u, { tDa: { value: D.a }, tDn: { value: D.n }, uDm: { value: D.meanV }, uDs: { value: detailScale } }); m.userData.u = u; m.customProgramCacheKey = () => `scan-${alpha > 0}-${!!D}`;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u, G);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying float vH; varying vec3 vWN; varying vec3 vWP;').replace('#include <fog_vertex>', `#include <fog_vertex>
      { mat3 bm = mat3(modelMatrix); vWP = position;
      #ifdef USE_BATCHING
        bm = bm * mat3(batchingMatrix); vWP = (batchingMatrix * vec4(position, 1.)).xyz;
      #endif
      #ifdef USE_INSTANCING
        bm = bm * mat3(instanceMatrix);
      #endif
      vH = (bm * position).y; vWN = normalize(bm * normal); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vH; varying vec3 vWN; varying vec3 vWP; uniform float uMud, uWetS, uRain; float sWet;' + (D ? ' uniform sampler2D tDa, tDn; uniform vec3 uDm; uniform float uDs; vec3 dN; float dR;' : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>\n ${D ? `{ vec3 w = abs(normalize(vWN)); w = w*w*w; w /= w.x+w.y+w.z; vec3 p = vWP*uDs; float lm = dot(texture2D(tDa,p.zy).rgb*w.x + texture2D(tDa,p.xz).rgb*w.y + texture2D(tDa,p.xy).rgb*w.z, vec3(.3,.55,.15))/dot(uDm, vec3(.3,.55,.15)); vec3 a = texture2D(tDn,p.zy).xyz, b = texture2D(tDn,p.xz).xyz, c = texture2D(tDn,p.xy).xyz; dN = vec3(0.,a.y*2.-1.,a.x*2.-1.)*w.x + vec3(b.x*2.-1.,0.,b.y*2.-1.)*w.y + vec3(c.x*2.-1.,c.y*2.-1.,0.)*w.z; dR = a.z*w.x+b.z*w.y+c.z*w.z; diffuseColor.rgb *= clamp(lm, .3, 1.9); }` : ''} { float l = dot(diffuseColor.rgb, vec3(.3,.55,.15)); float md = smoothstep(uMud*1.6, uMud*.2, vH + (l-.12)*uMud*2.) * step(.001, uMud); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.034,.029,.022)*(.6+l*3.), md*.88); sWet = uRain*uWetS*(.4+.6*smoothstep(-.4,.5,vWN.y)); diffuseColor.rgb *= mix(1., .55, sWet); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n ' + (D ? 'roughnessFactor = max(roughnessFactor, dR);' : '') + ' roughnessFactor = mix(roughnessFactor, min(roughnessFactor, ' + (D ? '.55' : '.4') + '), sWet*.8);');
    if (D) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 dv = mat3(viewMatrix)*dN; normal = normalize(normal + (dv - normal*dot(dv,normal))*1.1); }'); };
  return m;
}
const ALPHA = { fern_02: 0.45, grass_medium_01: 0.35 }, cache = new Map();
const base = () => import.meta.env?.BASE_URL ?? './';
/** Loads one scan: { name, parts: [{ name, geometry (metres, base at y = 0, centred in x/z), size: Vector3 }], material }. lods: extra detail levels as triangle fractions. */
export function loadScan(name) {
  if (!cache.has(name)) cache.set(name, (async () => {
    const [g] = await Promise.all([loader.loadAsync(`${base()}scan/${name}.glb`), MeshoptSimplifier.ready]); g.scene.updateMatrixWorld(true); const parts = []; let src = null;
    g.scene.traverse((o) => { if (!o.isMesh) return; const q = o.geometry, n = q.attributes.position.count, out = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv']) { const a = q.attributes[k], s = a.itemSize, arr = new Float32Array(n * s); for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) arr[i * s + c] = a.getComponent(i, c); out.setAttribute(k, new THREE.BufferAttribute(arr, s)); } // un-quantise
      const uvt = o.material.map; if (uvt && (uvt.repeat.x !== 1 || uvt.repeat.y !== 1 || uvt.offset.x || uvt.offset.y)) { uvt.updateMatrix(); out.attributes.uv.applyMatrix3(uvt.matrix); }
      out.setIndex(new THREE.BufferAttribute(new Uint32Array(q.index.array), 1)); out.applyMatrix4(o.matrixWorld); out.computeBoundingBox(); const b = out.boundingBox, c = b.getCenter(new V()); out.translate(-c.x, -b.min.y, -c.z); out.computeBoundingBox(); out.computeBoundingSphere();
      parts.push({ name: o.name, geometry: out, size: out.boundingBox.getSize(new V()), src: o.material }); src ||= o.material; });
    for (const p of parts) for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = p.src[k]; if (t) { t.repeat.set(1, 1); t.offset.set(0, 0); t.updateMatrix(); t.anisotropy = 4; } }
    return { name, parts, src, alpha: ALPHA[name] || 0 };
  })());
  return cache.get(name);
}
export function simplify(geo, ratio, err = 0.05) { const p = geo.attributes.position, t = Math.max(12, Math.floor((geo.index.count * ratio) / 3)) * 3, [idx] = MeshoptSimplifier.simplify(new Uint32Array(geo.index.array), p.array, 3, t, err, ['LockBorder'].slice(1)); const g = new THREE.BufferGeometry(); const map = new Map(), order = []; const ni = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { let k = map.get(idx[i]); if (k === undefined) { map.set(idx[i], (k = order.length)); order.push(idx[i]); } ni[i] = k; } for (const n of ['position', 'normal', 'uv']) { const a = geo.attributes[n]; if (!a) continue; const s = a.itemSize, o = new Float32Array(order.length * s); for (let i = 0; i < order.length; i++) for (let c = 0; c < s; c++) o[i * s + c] = a.array[order[i] * s + c]; g.setAttribute(n, new THREE.BufferAttribute(o, s)); } g.setIndex(new THREE.BufferAttribute(ni, 1)); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; return g; }

/** Scanned prop instances. One draw call per scan material (BatchedMesh with per-instance culling and three detail levels).
 *  await props.load(['rock_07', ...]) then props.add('rock_07', partIndexOrName, matrix, { color, far: 90, near: 14, shadow }) */
export class Props {
  constructor(root) { this.root = root; this.scans = {}; this.items = new Map(); this.sets = []; this.last = new V(1e9, 0, 0); this.opt = {}; }
  async load(names, opt = {}) { for (const n of names) this.opt[n] = { ...this.opt[n], ...opt }; await Promise.all(names.map(async (n) => { this.scans[n] = await loadScan(n); })); }
  /** Registers your own repeated model: geometry with position, normal, color. lods: 1 to 3 geometries, near to far (or parts: [[near, mid, far], ...] for variants). material: a painted() material passed through batchable(). */
  define(name, lods, material) { const parts = (Array.isArray(lods[0]) ? lods : [lods]).map((L, i) => { const g = L[0]; g.computeBoundingBox(); for (const q of L) q.computeBoundingSphere(); return { name: `${name}_${i}`, geometry: g, size: g.boundingBox.getSize(new V()), src: material, lods: [L[0], L[1] || L[0], L[2] || L[1] || L[0]] }; }); this.scans[name] = { name, parts, src: material, material, alpha: 0 }; return this; }
  size(name, part = 0) { return this._part(name, part).size; }
  _part(name, part) { const s = this.scans[name]; if (!s) throw new Error(`kit: scan ${name} not loaded`); return typeof part === 'number' ? s.parts[part % s.parts.length] : s.parts.find((p) => p.name.includes(part)); }
  add(name, part, matrix, { color = 0xffffff, far = 100, near = 16, shadow = true } = {}) { const p = this._part(name, part), key = `${name}|${+shadow}|${p.src.uuid}`; let L = this.items.get(key); if (!L) this.items.set(key, (L = { scan: this.scans[name], src: p.src, shadow, list: [] })); L.list.push({ p, m: matrix, c: color, far, near }); return this; }
  finish() {
    for (const { scan, src, shadow, list } of this.items.values()) {
      const o = this.opt[scan.name] || {}, mat = scan.material || scanMaterial(src, { alpha: scan.alpha, ...o }); mat.name = scan.name; const used = [...new Set(list.map((i) => i.p))], lod = new Map(); let nv = 0, ni = 0;
      for (const p of used) { if (!p.lods) { const n = p.geometry.index.count / 3; p.lods = [p.geometry]; if (n > 700 && !scan.alpha) p.lods.push(simplify(p.geometry, 0.3, 0.02), simplify(p.geometry, Math.max(0.05, 120 / n), 0.12)); else if (n > 500) p.lods.push(simplify(p.geometry, 0.45, 0.2), simplify(p.geometry, 0.15, 0.5)); else p.lods.push(p.geometry, p.geometry); } for (const g of new Set(p.lods)) { nv += g.attributes.position.count; ni += g.index.count; } }
      const B = new THREE.BatchedMesh(list.length, nv, ni, mat); B.name = `scan:${scan.name}`; B.castShadow = shadow; B.receiveShadow = true; B.sortObjects = false; B.frustumCulled = false;
      for (const p of used) { const ids = new Map(); lod.set(p, p.lods.map((g) => { if (!ids.has(g)) ids.set(g, B.addGeometry(g)); return ids.get(g); })); }
      const n = list.length, S = { mesh: B, n, x: new Float32Array(n), z: new Float32Array(n), far: new Float32Array(n), near: new Float32Array(n), g: new Int32Array(n * 3), cur: new Int8Array(n).fill(-2) };
      for (let i = 0; i < n; i++) { const it = list[i], L = lod.get(it.p), id = B.addInstance(L[0]); B.setMatrixAt(id, it.m); B.setColorAt(id, _c.set(it.c)); const e = it.m.elements, sc = Math.hypot(e[0], e[1], e[2]); S.x[i] = e[12]; S.z[i] = e[14]; S.far[i] = it.far; S.near[i] = it.near * Math.max(1, sc * Math.min(3, it.p.geometry.boundingSphere.radius) * 0.5); S.g.set(L, i * 3); }
      this.root.add(B); this.sets.push(S);
    }
    this.items.clear();
  }
  /** Picks detail levels and hides far instances. Runs only when the player moved 3 m. */
  update(p, force = false) { if (!force && (p.x - this.last.x) ** 2 + (p.z - this.last.z) ** 2 < 9) return; this.last.copy(p);
    for (const S of this.sets) for (let i = 0; i < S.n; i++) { const d = Math.hypot(S.x[i] - p.x, S.z[i] - p.z), l = d > S.far[i] ? -1 : d < S.near[i] ? 0 : d < S.near[i] * 2.6 ? 1 : 2; if (l === S.cur[i]) continue; if (l < 0) S.mesh.setVisibleAt(i, false); else { if (S.cur[i] < 0) S.mesh.setVisibleAt(i, true); S.mesh.setGeometryIdAt(i, S.g[i * 3 + l]); } S.cur[i] = l; } }
}

// ------------------------------------------------------------------------------------------------ fire and smoke
/** Flames, embers, smoke columns and at most six real point lights that travel to the fires nearest the player.
 *  fires.add(x, y, z, { size: 1, light: 1, flame: true, smoke: 0, color, on: true }) returns a handle { on, x, y, z, k } (set handle.on to switch it).
 *  size 0.25 torch, 0.6 brazier, 1.5 wreck, 4 burning hulk. light multiplies brightness (0 = no real light). smoke: column height in metres.
 *  fires.smoke(x, y, z, { height, width, dark, lean }) a smoke column on its own. fires.glow(x, y, z, size, strength) a soft halo for fires far away. */
export class Fires {
  constructor(scene, max = 6) { this.scene = scene; this.max = max; this.list = []; this.columns = []; this.halos = []; this.lights = []; this.time = 0;
    for (let i = 0; i < max; i++) { const l = new THREE.PointLight(0xff7a2c, 0, 24, 1.9); l.position.set(0, -500, 0); scene.add(l); this.lights.push({ l, f: null, k: 0 }); } this.best = new Array(max).fill(null); this.bd = new Float32Array(max); }
  add(x, y, z, { size = 1, light = 1, flame = true, smoke = 0, color = 0xff7428, on = true, range = 0, wide = 0 } = {}) { const f = { x, y, z, size, light, flame, on, wide, k: on ? 1 : 0, color: new THREE.Color(color), range: range || 10 + size * 9, ph: this.list.length * 7.13, first: 0, n: 0 }; this.list.push(f); if (smoke) this.smoke(x, y + size * 1.4, z, { height: smoke, width: size * 1.6 }); return f; }
  smoke(x, y, z, { height = 40, width = 3, dark = 1, lean = 0.45 } = {}) { this.columns.push({ x, y, z, height, width, dark, lean }); return this; }
  glow(x, y, z, size, strength = 1) { this.halos.push({ x, y, z, size, strength }); return this; }
  finish() {
    const quad = new THREE.PlaneGeometry(1, 1), noise = `float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); } float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); } float fb(vec2 p){ return n2(p)*.5+n2(p*2.03+7.)*.27+n2(p*4.1+3.)*.15+n2(p*8.3)*.08; }`;
    // flames: a few crossed billboards per fire
    const F = this.list.filter((f) => f.flame), per = (f) => (f.wide ? 1 : f.size < 0.5 ? 2 : f.size < 1.2 ? 3 : 6); let n = 0; for (const f of F) { f.first = n; f.n = per(f); n += f.n; }
    if (n) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = new Float32Array(n * 4), b = new Float32Array(n * 4); const r = rng(5); for (const f of F) for (let i = 0; i < f.n; i++) { const o = (f.first + i) * 4, sp = f.n > 1 ? f.size * 0.55 : 0, an = (i / f.n) * 6.28 + r(); a[o] = f.x + Math.cos(an) * sp * r(); a[o + 1] = f.y; a[o + 2] = f.z + Math.sin(an) * sp * r(); a[o + 3] = f.size * (f.n > 1 ? r.range(0.65, 1.15) : 1); b[o] = r() * 40; b[o + 1] = r.range(0.8, 1.25); b[o + 2] = f.k; b[o + 3] = f.wide; }
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); this.fb = new THREE.InstancedBufferAttribute(b, 4); this.fb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iB', this.fb); g.instanceCount = n;
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uDens: this.uDens = { value: 0.014 } },
        vertexShader: `attribute vec4 iA, iB; varying vec2 vU; varying vec2 vS; varying float vF, vW; uniform float uTime, uDens; void main(){ vW = iB.w; vec3 c = iA.xyz; vec3 toC = cameraPosition - c; float d = length(toC); vec3 rt = normalize(vec3(toC.z,0.,-toC.x)+1e-4); float w = iA.w*1.7*max(iB.w,1.), h = iA.w*(iB.w > 0. ? 1.7 : 2.5)*iB.y*(.85+.15*sin(uTime*5.+iB.x)); vec3 p = c + rt*position.x*w + vec3(0.,(position.y+.46)*h,0.) + normalize(toC)*iA.w*.2; vU = position.xy + .5; vS = vec2(iB.x, iA.w); vF = iB.z * exp(-pow(d*uDens*.5,1.4)); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); if (iB.z < .01) gl_Position = vec4(2.,2.,2.,1.); }`,
        fragmentShader: `varying vec2 vU; varying vec2 vS; varying float vF, vW; uniform float uTime; ${noise} void main(){ vec2 u = vU; float sp = 1.5/sqrt(max(vS.y,.2));
          if (vW > 0.) { float x = u.x*vW*1.5 + vS.x*3., t = uTime*1.35; float bend = (fb(vec2(x*.7, u.y*1.6 - t*1.1))-.5)*.9*u.y; float n = fb(vec2((x+bend)*1.9, u.y*1.5 - t*1.5)), tall = .16 + .84*smoothstep(.28,.72, n2(vec2(x*.8, t*.42+vS.x))); float side = smoothstep(0.,.28,vU.x)*smoothstep(1.,.72,vU.x), y = u.y/max(tall*side,.02); float k = (1.-y)*(.55+.75*n) - (1.-n)*.5*y; float a = smoothstep(.0,.34,k)*side*smoothstep(.02,.3,u.y); if (a < .01) discard; float q = smoothstep(.05,.8,k); vec3 c = mix(vec3(.6,.055,.006), vec3(2.1,.5,.06), smoothstep(0.,.5,q)); c = mix(c, vec3(3.,1.5,.42), smoothstep(.55,1.,q)); gl_FragColor = vec4(c*a*vF*.72, a*vF*.3); return; } u.x += (fb(vec2(u.x*2.3+vS.x, u.y*2.-uTime*sp*1.1))-.5)*.62*u.y; vec2 q = vec2(u.x*3.2+vS.x*3.1, u.y*2.1-uTime*sp*1.55); float f = fb(q); f = f*.7+.3*fb(q*2.1+vec2(3.,-uTime*sp)); float body = 1.-abs(u.x-.5)*2.; body = smoothstep(0.,.75,body)*smoothstep(0.,.07,u.y); float k = body*(1.25-u.y*1.05) - (1.-f)*.92*(.45+u.y*.9); float a = smoothstep(.02,.3,k)*smoothstep(1.,.62,vU.y)*smoothstep(0.,.16,vU.x)*smoothstep(1.,.84,vU.x); if (a < .01) discard; float t = smoothstep(.02,.72,k)*(.45+.55*a); vec3 c = mix(vec3(.55,.05,.006), vec3(1.9,.52,.07), smoothstep(0.,.45,t)); c = mix(c, vec3(3.1,1.75,.6), smoothstep(.45,1.,t)); gl_FragColor = vec4(c*a*vF*1.15, a*vF*.62); }` });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; this.scene.add(mesh); this.flames = mesh; }
    // smoke: stacked soft puffs that scroll up the column, lit from below, drifting with the wind
    if (this.columns.length) { const P = 11, N = this.columns.length * P, g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = new Float32Array(N * 4), b = new Float32Array(N * 4), c = new Float32Array(N * 2); this.columns.sort((p, q) => p.z - q.z); this.columns.forEach((s, j) => { for (let i = 0; i < P; i++) { const o = (j * P + i) * 4; a.set([s.x, s.y, s.z, s.height], o); b.set([s.width, i / P, s.dark, s.lean], o); c.set([(j * 3.7) % 17, P], (j * P + i) * 2); } });
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 2)); g.instanceCount = N;
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uDens: this.uDens2 = { value: 0.014 }, uFogC: this.uFogC = { value: new THREE.Color() } },
        vertexShader: `attribute vec4 iA, iB; attribute vec2 iC; varying vec2 vU; varying vec4 vS; varying float vF, vL; uniform float uTime, uDens; void main(){ vL = iB.x; float t = fract(iB.y + uTime*.55/iA.w*2.); float h = pow(t, 1.25)*iA.w; vec3 c = iA.xyz + vec3(iB.w*h*(.55+.45*t) + sin(t*9.+iC.x*3.)*iB.x*.5, h, iB.w*h*.35 + cos(t*7.+iC.x)*iB.x*.4); float s = iB.x*(1.1 + t*iA.w*.12) + 1.; vec3 toC = cameraPosition - c; float d = length(toC); vec3 f = toC/d, rt = normalize(vec3(f.z,0.,-f.x)), up = cross(f, rt); float an = iC.x*9. + iB.y*31. + t*1.2; vec2 q = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy; vec3 p = c + (rt*q.x + up*q.y)*s*1.7; vU = position.xy*2.; vS = vec4(t, iC.x + iB.y*13., iB.z, h); float fog = exp(-pow(d*uDens*.62,1.3)); vF = fog; float a = smoothstep(0.,.05,t)*pow(1.-t,1.3)*smoothstep(1.5,7.,d); vS.z *= a; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); if (a*fog < .004) gl_Position = vec4(2.,2.,2.,1.); }`,
        fragmentShader: `varying vec2 vU; varying vec4 vS; varying float vF, vL; uniform float uTime; uniform vec3 uFogC; ${noise} void main(){ float r = dot(vU,vU); if (r > 1.) discard; float n = fb(vU*1.25 + vS.y*3.); float d = smoothstep(1.,.1,r)*smoothstep(.22,.72,n + .32*(1.-r)); float a = d*vS.z*.72; if (a < .004) discard; vec3 c = mix(vec3(.012,.011,.011), uFogC*.62, smoothstep(0.,.8,vS.x)*.75 + .12*n); c += vec3(.3,.075,.014)*exp(-vS.w*.8)*(.2+n)*min(1.,vL*.35); c = mix(uFogC, c, .25+.75*vF); gl_FragColor = vec4(c, a*(.35+.65*vF)); }` });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; this.scene.add(mesh); }
    // halos: far fires seen through fog
    const H = [...this.halos, ...this.list.filter((f) => f.flame && f.light > 0).map((f) => ({ x: f.x, y: f.y + f.size * 0.8, z: f.z, size: f.size * 5 + 1.5, strength: 0.1 * f.light }))];
    if (H.length) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = new Float32Array(H.length * 4), b = new Float32Array(H.length); H.forEach((h, i) => { a.set([h.x, h.y, h.z, h.size], i * 4); b[i] = h.strength; }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(b, 1)); g.instanceCount = H.length;
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uTime: G.uTime, uDens: this.uDens3 = { value: 0.014 } }, vertexShader: 'attribute vec4 iA; attribute float iS; varying vec2 vU; varying float vS; uniform float uTime, uDens; void main(){ vec4 c = viewMatrix*vec4(iA.xyz,1.); float d = length(c.xyz); vS = iS*(.85+.15*sin(uTime*7.+iA.x)*sin(uTime*4.3+iA.z))*exp(-pow(d*uDens*.33,1.3))*smoothstep(1.,9.,d); c.xy += position.xy*iA.w*2.; vU = position.xy*2.; gl_Position = projectionMatrix*c; }', fragmentShader: 'varying vec2 vU; varying float vS; void main(){ float r = length(vU); float a = pow(max(1.-r,0.),2.6); gl_FragColor = vec4(vec3(1.,.36,.09)*a*vS, 1.); }' });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 7; this.scene.add(mesh); }
  }
  setDensity(d, c) { if (this.uDens) this.uDens.value = d; if (this.uDens2) { this.uDens2.value = d; this.uFogC.value.copy(c); } if (this.uDens3) this.uDens3.value = d; }
  update(dt, time, p) {
    this.time = time; const N = this.max, best = this.best, bd = this.bd; for (let i = 0; i < N; i++) { best[i] = null; bd[i] = 1e9; } let dirty = false;
    for (const f of this.list) { const want = f.on ? 1 : 0; if (f.k !== want) { f.k = f.k < want ? Math.min(1, f.k + dt * 1.6) : Math.max(0, f.k - dt * 1.6); if (f.flame && this.fb) { for (let i = 0; i < f.n; i++) this.fb.array[(f.first + i) * 4 + 2] = f.k; dirty = true; } } if (!f.light || f.k < 0.01) continue;
      let d = Math.hypot(f.x - p.x, f.z - p.z) - f.size * 6; for (const L of this.lights) if (L.f === f) d -= 3; if (d > 85) continue; for (let i = 0; i < N; i++) if (d < bd[i]) { for (let j = N - 1; j > i; j--) { bd[j] = bd[j - 1]; best[j] = best[j - 1]; } bd[i] = d; best[i] = f; break; } }
    if (dirty) this.fb.needsUpdate = true;
    for (const L of this.lights) { const keep = L.f && best.includes(L.f); if (keep) { best[best.indexOf(L.f)] = null; L.k = Math.min(1, L.k + dt * 2.5); } else L.k = Math.max(0, L.k - dt * 3.5); L.keep = keep; }
    for (const L of this.lights) { if (!L.keep && L.k <= 0) { L.f = null; for (let i = 0; i < N; i++) if (best[i]) { L.f = best[i]; best[i] = null; L.l.color.copy(L.f.color); L.l.distance = L.f.range; break; } }
      const f = L.f; if (!f) { L.l.intensity = 0; continue; } const fl = 0.8 + 0.2 * Math.sin(time * 9.1 + f.ph) * Math.sin(time * 5.7 + f.ph * 2) + 0.1 * Math.sin(time * 23 + f.ph); L.l.intensity = f.light * f.k * L.k * fl * (14 + f.size * 46); L.l.position.set(f.x + Math.sin(time * 6.3 + f.ph) * 0.05 * f.size, f.y + f.size * 1.1 + 0.25, f.z + Math.cos(time * 5.1 + f.ph) * 0.05 * f.size); }
  }
}

/** Context handed to buildSouth and buildKeep. */
export function createContext(E, root) {
  const mats = new Mats(), ups = []; let last = performance.now();
  return { E, scene: E.scene, root, mats, col: new Collider(), batch: new Batcher(root, mats), props: new Props(root), fires: new Fires(E.scene), gates: {}, zones: {}, breakables: [], totems: [], secrets: [], pickups: [], hazards: [], updates: ups,
    /** Per frame callback (dt, time, playerPos). No allocation inside. */ onUpdate(f) { ups.push(f); },
    /** Lets the browser breathe; call between heavy steps. */ async tick(force = false) { if (force || performance.now() - last > 24) { await new Promise((r) => setTimeout(r)); last = performance.now(); } } };
}
/** Gate record: call from either half. meshes: Object3D that slides by `lift` metres (default: up by its height). */
export function makeGate(ctx, name, spec, object, { axis = 'y', dist = spec.h + 0.5, time = 2.2 } = {}) {
  const lo = new V(spec.x - spec.w / 2, spec.y - 0.5, spec.z - spec.d / 2), hi = new V(spec.x + spec.w / 2, spec.y + spec.h, spec.z + spec.d / 2); if (spec.axis === 'x') { lo.set(spec.x - spec.d / 2, spec.y - 0.5, spec.z - spec.w / 2); hi.set(spec.x + spec.d / 2, spec.y + spec.h, spec.z + spec.w / 2); }
  const g = { box: new THREE.Box3(lo, hi), isOpen: false, object, k: 0, t: 0, set(open, instant = false) { g.isOpen = open; g.t = open ? 1 : 0; if (instant) { g.k = g.t; place(); } } }, home = object.position[axis]; const place = () => { const e = g.k * g.k * (3 - 2 * g.k); object.position[axis] = home + dist * e + (g.k > 0 && g.k < 1 ? Math.sin(g.k * 90) * 0.012 : 0); object.updateMatrixWorld(true); };
  ctx.onUpdate((dt) => { if (g.k === g.t) return; g.k = g.k < g.t ? Math.min(g.t, g.k + dt / time) : Math.max(g.t, g.k - dt / (time * 0.4)); place(); }); ctx.gates[name] = g; return g;
}
