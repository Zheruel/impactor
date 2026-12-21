// Hard-surface helpers used with Sculpt.attach() or on their own. All return indexed, normal-carrying BufferGeometry in model space.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, noise3 } from '../core/util.js';
const v3 = (p) => (p.isVector3 ? p.clone() : new THREE.Vector3(...p));

/** Tapered curved tube through points: horns, claws, teeth, ribs, vines, cables. radii: number[] same length as pts, or fn(t). flat squashes the cross-section. */
export function horn(pts, radii, { sides = 7, segs = 10, flat = 1, ridges = 0, twist = 0, capStart = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(v3)); const R = typeof radii === 'function' ? radii : (t) => { const f = t * (radii.length - 1), i = Math.min(Math.floor(f), radii.length - 2); return radii[i] + (radii[i + 1] - radii[i]) * (f - i); };
  const fr = curve.computeFrenetFrames(segs, false), pos = [], idx = [];
  for (let i = 0; i <= segs; i++) { const t = i / segs, p = curve.getPointAt(t), r = Math.max(R(t), 1e-4) * (1 + ridges * (i % 2 ? -1 : 1) * 0.5), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j < sides; j++) { const a = (j / sides) * Math.PI * 2 + twist * t, c = Math.cos(a) * r, s = Math.sin(a) * r * flat; pos.push(p.x + N.x * c + B.x * s, p.y + N.y * c + B.y * s, p.z + N.z * c + B.z * s); } }
  for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; idx.push(a, b, c, b, d, c); }
  if (capStart) { const p = curve.getPointAt(0), k = pos.length / 3; pos.push(p.x, p.y, p.z); for (let j = 0; j < sides; j++) idx.push(k, (j + 1) % sides, j); }
  { const p = curve.getPointAt(1), k = pos.length / 3, o = segs * sides; pos.push(p.x, p.y, p.z); for (let j = 0; j < sides; j++) idx.push(k, o + j, o + ((j + 1) % sides)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Straight spike from a to b. */
export const spike = (a, b, r, o = {}) => horn([a, v3(a).lerp(v3(b), 0.5), b], [r, r * 0.62, 0.002], { segs: 4, sides: 6, ...o });
/** Faceted chunk of rock, armour or crystal. scale = [x,y,z]. */
export function shard(scale = [1, 1, 1], { seed = 1, detail = 1, rough = 0.25, flat = true } = {}) {
  const r = rng(seed), o = r() * 100; let g = mergeVertices(new THREE.IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + rough * noise3(x * 1.7 + o, y * 1.7, z * 1.7) * 1.6; p.setXYZ(i, x * k * scale[0], y * k * scale[1], z * k * scale[2]); }
  if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g;
}
/** Extruded, bevelled plate from a 2D outline [[x,y],...]. Lies in XY, thickness along Z. bend curves it around Y. */
export function plate(outline, { depth = 0.05, bevel = 0.015, bend = 0, holes = [] } = {}) {
  const s = new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1]))); for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 6 }); g.deleteAttribute('uv'); g.translate(0, 0, -depth / 2);
  if (bend) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - bend * p.getX(i) ** 2); g.computeVertexNormals(); }
  g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g;
}
/** Move a geometry: place(g, [x,y,z], [rx,ry,rz], scale). Mutates and returns it. */
export function place(g, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...s)));
}
/** Mirror across X, fixing winding. */
export function mirrorX(g) { g = g.clone(); g.scale(-1, 1, 1); const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } g.computeVertexNormals(); return g; }
/** Merge geometries with position+normal(+color). Fills missing colors with white. */
export function merge(list) {
  const out = list.map((g) => { g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; });
  const m = mergeGeometries(out, false); m.setIndex(Array.from({ length: m.attributes.position.count }, (_, i) => i)); return m;
}
/** Bake a flat color into the geometry's color attribute. */
export function tint(g, color) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
