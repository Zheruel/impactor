// The Mawshield: a coiled ammonite, half buried in black stone, inside a spinning crown of tyrant teeth. Faces +Z, spins on Z.
import * as THREE from 'three';
import { horn, shard, place, merge, plate } from '../sculpt/parts.js';
import { rng, fbm3, noise3, clamp, smoothstep, damp, TAU } from '../core/util.js';
import { mats, lavaMat, paintGeo, mixHex, P, C, lathe, mesh, group } from './mats.js';

const R = 0.342, W = 1.43, WH = 4.3, RIBS = 27; // shell radius, whorl expansion per turn, turns, ribs per turn
const T1 = WH * TAU, Rout = (t) => R * W ** ((t - T1) / TAU);
const thick = (a) => 0.03 + a * 0.82; // half thickness of a whorl: inner turns stay proud of the rock
const cr = new THREE.Color();

/** Ammonite coil in the XY plane, outer radius about 0.36. Lower per/sides for ornaments. */
export function shell(per = 6, sides = 16, WHs = WH) {
  const n = Math.round(WHs * RIBS * per), pos = [], col = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = T1 - (1 - i / n) * WHs * TAU, ro = Rout(t), ri = (ro / W) * 0.95, a = (ro - ri) / 2, rc = (ro + ri) / 2; const lip = smoothstep(T1 - 0.42, T1, t), last = smoothstep(T1 - TAU * 1.15, T1 - TAU * 0.5, t), warm = 1 - smoothstep(0.05, 0.17, rc);
    const b = thick(a);
    for (let j = 0; j < sides; j++) {
      const s = (j / sides) * TAU, cs = Math.cos(s), sn = Math.sin(s); const ph = t * RIBS / TAU + 0.2 * (cs + 1) * (cs + 1) * 0.5;
      const rib = (0.5 + 0.5 * Math.cos(ph * TAU)) ** 0.95, sh = Math.abs(Math.atan2(sn, cs)); const knob = Math.exp(-(((sh - 0.95) / 0.34) ** 2)) * rib * rib * (0.25 + 0.75 * last);
      const chip = noise3(t * 1.9, cs * 2, sn * 2 + 5); const k = 1 + rib * 0.27 - 0.14 + knob * 0.2 + lip * 0.24 - Math.max(0, chip - 0.5) * 0.16;
      const sq = (v) => Math.sign(v) * Math.abs(v) ** 0.82; const r = rc + a * sq(cs) * (cs > 0 ? k : 1), z = b * sq(sn) * k; pos.push(Math.cos(t) * r, Math.sin(t) * r, z);
      const nn = fbm3(Math.cos(t) * r * 22, Math.sin(t) * r * 22, z * 22, 3); mixHex(cr, 0x261610, 0xeee0c4, rib * 0.85 + 0.12 + nn * 0.4 + knob * 0.4);
      if (nn > 0.2) cr.lerp(new THREE.Color(0x8a4a2a), clamp((nn - 0.2) * 1.6)); cr.lerp(new THREE.Color(0xd8420e), warm * 0.55); cr.lerp(new THREE.Color(0x241410), (1 - rib) * 0.55 + (cs < -0.45 ? 0.4 : 0)); col.push(cr.r, cr.g, cr.b);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Glowing groove where each whorl meets the last one, on both faces. Brightest near the core. */
function seam() {
  const n = 170, pos = [], col = [], idx = [];
  for (const side of [1, -1]) {
    const o0 = pos.length / 3;
    for (let i = 0; i <= n; i++) { const t = T1 * 0.02 + (i / n) * T1 * 0.975, ro = Rout(t), ri = (ro / W) * 0.985, a = (ro - ri) / 2, w = 0.005 + a * 0.24, zz = side * thick(a) * 0.5, v = 0.5 + 1.1 * (1 - i / n) ** 1.3;
      for (const q of [-1, 0, 1]) { const r = ri + w * q; pos.push(Math.cos(t) * r, Math.sin(t) * r, zz + (q ? 0 : side * a * 0.1)); col.push(v, v, v); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = o0 + i * 3 + j, b = a + 1, c = a + 3, d = c + 1; if (side < 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** The mouth of the shell: a flared lip full of small fangs around a molten throat. */
function maw() {
  const ro = Rout(T1), ri = (ro / W) * 0.95, a = (ro - ri) / 2, rc = (ro + ri) / 2, bone = []; const r = rng(4);
  for (let i = 0; i < 11; i++) { const s = (i / 11) * TAU + 0.2, c = Math.cos(s), n = Math.sin(s), q = a * 1.16; bone.push(horn([[rc + c * q, 0, n * q], [rc + c * q * 0.92, 0.03, n * q * 0.92], [rc + c * q * 0.55, 0.05 + r() * 0.02, n * q * 0.55]], [0.013, 0.01, 0.001], { sides: 5, segs: 4 })); }
  const g = paintGeo(merge(bone), P.bone(30)); const throat = new THREE.CircleGeometry(a * 1.12, 14).rotateX(-Math.PI / 2).translate(rc, -0.02, 0);
  const rot = T1 % TAU; g.rotateZ(rot); throat.rotateZ(rot); return { g, throat };
}
function matrix() { // broken disc of host rock that fills the gap between coil and crown
  const pos = [], idx = [], n = 60, rings = [0.1, 0.2, 0.27, 0.315, 0.345]; const g = new THREE.BufferGeometry();
  for (const side of [1, -1]) { const o0 = pos.length / 3; rings.forEach((r, ri) => { for (let j = 0; j < n; j++) { const a = (j / n) * TAU, h = 0.024 + 0.02 * noise3(Math.cos(a) * r * 22 + 3, Math.sin(a) * r * 22, side * 4) + (ri === 4 ? -0.014 : 0); pos.push(Math.cos(a) * r, Math.sin(a) * r, side * h); } });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = o0 + i * n + j, b = o0 + i * n + ((j + 1) % n), c = a + n, d = b + n; if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); f.setIndex([...Array(f.attributes.position.count).keys()]);
  return paintGeo(f, (x, y, z, nx, ny, nz, c) => mixHex(c, 0x1c1416, 0x6a4a3a, 0.35 + fbm3(x * 16, y * 16, z * 16, 3)));
}
function crown() { // spinning ring: iron band and uneven tyrant teeth, hooked the way it turns
  const r = rng(11), teeth = [], band = [lathe([[0.326, 0.026], [0.352, 0.03], [0.364, 0.018], [0.364, -0.018], [0.352, -0.03], [0.326, -0.026]], 48)], N = 15;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + r.range(-0.05, 0.05), L = (i % 3 === 0 ? 0.125 : 0.092) * r.range(0.88, 1.12), w = 0.03 * (L / 0.1) ** 0.6; const at = (rad, da, z = 0) => [Math.cos(a + da) * rad, Math.sin(a + da) * rad, z];
    teeth.push(paintGeo(horn([at(0.335, -0.02), at(0.352 + L * 0.45, 0.02), at(0.352 + L * 0.82, 0.12), at(0.352 + L, 0.23)], [w, w * 0.92, w * 0.5, 0.0015], { sides: 8, segs: 7, flat: 0.62 }), (x, y, z, nx, ny, nz, c) => { const q = clamp((Math.hypot(x, y) - 0.35) / L), n = fbm3(x * 40, y * 40, z * 40, 2); mixHex(c, 0x6a3a1a, C.tooth, q * 1.9 + n * 0.5 + 0.1); return q > 0.85 ? c.multiplyScalar(0.9) : c; }));
    band.push(place(shard([0.03, 0.036, 0.034], { seed: i + 2, detail: 0, rough: 0.2 }), at(0.353, -0.02), [0, 0, a]));
  }
  return { teeth: merge(teeth), band: paintGeo(merge(band), P.iron(20)) };
}
function clamps() { // black iron claws bolting shell to hub. Uneven on purpose.
  const out = [], bolts = [];
  for (const [a, s] of [[0.55, 1], [2.75, 1.15], [4.05, 0.85]]) for (const side of [1, -1]) {
    const pl = plate([[-0.03 * s, 0], [0.03 * s, 0], [0.022 * s, 0.085], [0.034 * s, 0.115], [0, 0.15 * s], [-0.03 * s, 0.11], [-0.018 * s, 0.07]], { depth: 0.012, bevel: 0.006 });
    out.push(place(pl, [Math.cos(a) * 0.372, Math.sin(a) * 0.372, side * 0.052], [side * 0.18, 0, a + Math.PI / 2]));
    bolts.push(place(lathe([[0.001, 0.016], [0.009, 0.014], [0.013, 0.004], [0.013, -0.01]], 6), [Math.cos(a) * 0.35, Math.sin(a) * 0.35, side * 0.064], [side < 0 ? Math.PI : 0, 0, 0]));
  }
  return { g: paintGeo(merge(out), P.iron(26)), bolts: paintGeo(merge(bolts), (x, y, z, nx, ny, nz, c) => c.set(C.gold)) };
}
const geos = {};
const build = (lod) => { if (geos[lod]) return geos[lod]; const m = maw(), cw = crown(), cl = clamps();
  const crust = [], r = rng(9); for (let i = 0; i < 14; i++) { const a = i * 2.4, q = 0.05 * Math.sqrt((i + 0.6) / 14), s = r() < 0.5 ? 1 : -1; for (const sd of [1, -1]) crust.push(place(shard([0.013, 0.011, 0.006], { seed: i + 20, detail: 0 }), [Math.cos(a) * q * 1.05, Math.sin(a) * q * 1.05, sd * (0.047 - q * 0.42)], [0, sd * 0.2 * s, a])); }
  return (geos[lod] = { shell: lod ? shell(3, 8) : shell(4, 11), seam: seam(), mawTeeth: m.g, throat: m.throat, matrix: matrix(), teeth: cw.teeth, band: cw.band, clamps: cl.g, bolts: cl.bolts, crust: paintGeo(merge(crust), (x, y, z, nx, ny, nz, c) => c.set(0x2a1a18)), core: new THREE.SphereGeometry(0.066, 20, 14).scale(1, 1, 0.8), blur: new THREE.RingGeometry(0.33, 0.475, 72, 1) }); };

const blurMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uRot: { value: 0 }, uHot: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uA,uRot,uHot; varying vec2 vP; float h(float n){ return fract(sin(n*91.7)*4375.5); } void main(){ float r=(length(vP)-.33)/.145, a=atan(vP.y,vP.x)-uRot; float s=pow(.5+.5*sin(a*15.),2.)*.5+.5; float st=h(floor(r*13.))*.6+.4; float e=smoothstep(1.,.45,r)*smoothstep(0.,.12,r);
    vec3 c=mix(vec3(.85,.6,.34),vec3(1.8,.6,.12),clamp(uHot+smoothstep(.75,1.,r)*.5,0.,1.)); gl_FragColor=vec4(c*(.45+st*.7),uA*e*s*(.12+.4*st*st)); }` });

/** Mawshield. api: root, spinner (tooth crown), set({ spin rad/s, heat, flare }), update(dt). */
export function createShield(kind = 'vm') {
  const g = build(kind === 'world' ? 1 : 0), M = mats(kind), root = group(), body = group(root), spinner = group(root);
  const core = lavaMat({ scale: 34, crust: 0.56, heat: 1, flow: 0.9 }), sm = lavaMat({ scale: 26, crust: 0.18, heat: 1, flow: 0.7, vertexColors: true }), bm = blurMat(); sm.side = THREE.DoubleSide;
  mesh(g.shell, M.shell, body); mesh(g.matrix, M.fossil, body); mesh(g.mawTeeth, M.bone, body); mesh(g.clamps, M.iron, body); mesh(g.bolts, M.iron, body); mesh(g.crust, M.fossil, body);
  mesh(g.throat, core, body); mesh(g.core, core, body); const s = mesh(g.seam, sm, body); s.castShadow = false;
  mesh(g.teeth, M.bone, spinner); mesh(g.band, M.iron, spinner); const bl = mesh(g.blur, bm, root); bl.castShadow = bl.receiveShadow = false; bl.renderOrder = 3;
  const st = { spin: 0, target: 0, heat: 1, flare: 0 };
  return { root, body, spinner, st, core, seam: sm,
    update(dt) { st.spin = damp(st.spin, st.target, 5, dt); st.flare = damp(st.flare, 0, 5, dt); spinner.rotation.z += st.spin * dt; const h = st.heat + st.flare * 2.4 + Math.min(Math.abs(st.spin) / 60, 0.6); core.uniforms.uHeat.value = 0.56 * h; sm.uniforms.uHeat.value = 1.1 * h;
      const b = smoothstep(12, 34, Math.abs(st.spin)); bm.uniforms.uA.value = b; bl.visible = b > 0.01; bm.uniforms.uRot.value = spinner.rotation.z; bm.uniforms.uHot.value = st.flare * 0.6 + st.heat - 1; },
  };
}
/** World copy for the thrown shield. Faces +Z, spins on Z. update(dt, spin 0..1): 1 = full saw speed. */
export function createShieldProp() {
  const sh = createShield('world'), root = group(); root.add(sh.root); let rot = 0;
  return { root, shield: sh, update(dt, spin = 1) { sh.st.target = 26 * spin; sh.st.heat = 1 + spin * 0.5; rot -= dt * spin * 13; sh.root.rotation.z = rot; sh.update(dt); } };
}
