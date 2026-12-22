// The Mawshield: a coiled ammonite, half buried in black stone, inside a spinning crown of tyrant teeth. Faces +Z, spins on Z.
import * as THREE from 'three';
import { horn, shard, place, merge, plate } from '../sculpt/parts.js';
import { forge } from './mats.js';
import { rng, fbm3, noise3, clamp, smoothstep, damp, TAU } from '../core/util.js';
import { mats, lavaMat, paintGeo, mixHex, P, C, lathe, mesh, group } from './mats.js';

const R = 0.302, W = 1.43, WH = 4.3, RIBS = 27; // shell radius, whorl expansion per turn, turns, ribs per turn
const T1 = WH * TAU, Rout = (t) => R * W ** ((t - T1) / TAU);
const thick = (a) => 0.03 + a * 0.82; // half thickness of a whorl: inner turns stay proud of the rock
const cr = new THREE.Color();

/** Ammonite coil in the XY plane, outer radius about 0.32. Lower per/sides for ornaments. */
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
      const nn = fbm3(Math.cos(t) * r * 22, Math.sin(t) * r * 22, z * 22, 3); mixHex(cr, 0x120d0a, 0x9a9478, rib * 0.8 + 0.04 + nn * 0.4 + knob * 0.7);
      if (nn > 0.2) cr.lerp(new THREE.Color(0x4a3a26), clamp((nn - 0.2) * 1.6)); cr.lerp(new THREE.Color(0x5a1c08), warm * 0.6); cr.lerp(new THREE.Color(0x241410), (1 - rib) * 0.55 + (cs < -0.45 ? 0.4 : 0)); col.push(cr.r, cr.g, cr.b);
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
    for (let i = 0; i <= n; i++) { const t = T1 * 0.02 + (i / n) * T1 * 0.975, ro = Rout(t), ri = (ro / W) * 0.985, a = (ro - ri) / 2, w = 0.005 + a * 0.24, zz = side * thick(a) * 0.5, v = 0.02 + 1.5 * (1 - i / n) ** 2.4;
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
  const pos = [], idx = [], n = 60, rings = [0.1, 0.18, 0.24, 0.285, 0.315]; const g = new THREE.BufferGeometry();
  for (const side of [1, -1]) { const o0 = pos.length / 3; rings.forEach((r, ri) => { for (let j = 0; j < n; j++) { const a = (j / n) * TAU, h = 0.024 + 0.02 * noise3(Math.cos(a) * r * 22 + 3, Math.sin(a) * r * 22, side * 4) + (ri === 4 ? -0.014 : 0); pos.push(Math.cos(a) * r, Math.sin(a) * r, side * h); } });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = o0 + i * n + j, b = o0 + i * n + ((j + 1) % n), c = a + n, d = b + n; if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); f.setIndex([...Array(f.attributes.position.count).keys()]);
  return paintGeo(f, (x, y, z, nx, ny, nz, c) => mixHex(c, 0x100d0d, 0x453c32, 0.35 + fbm3(x * 16, y * 16, z * 16, 3)));
}
const toothP = (r0, L) => (x, y, z, nx, ny, nz, c) => { const q = clamp((Math.hypot(x, y) - r0) / L), n = fbm3(x * 40, y * 40, z * 40, 2); return mixHex(c, 0x3a2412, C.tooth, q * 2.1 + n * 0.45 + 0.08); };
const iron = P.iron(20), brass = (x, y, z, nx, ny, nz, c) => c.set(C.gold);
function crown() { // the saw: a heavy black ring with sockets, and uneven tyrant teeth hooked the way it turns
  const r = rng(11), teeth = [], N = 13, bolts = [], band = [lathe([[0.312, 0.022], [0.33, 0.036], [0.362, 0.036], [0.374, 0.024], [0.374, -0.024], [0.362, -0.036], [0.33, -0.036], [0.312, -0.022]], 60)];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU + r.range(-0.035, 0.035), L = (i % 3 === 0 ? 0.152 : 0.118) * r.range(0.9, 1.1), w = 0.038 * (L / 0.12) ** 0.6, at = (rad, da, z = 0) => [Math.cos(a + da) * rad, Math.sin(a + da) * rad, z];
    teeth.push(paintGeo(horn([at(0.35, -0.02), at(0.366 + L * 0.42, 0.02), at(0.366 + L * 0.8, 0.11), at(0.366 + L, 0.225)], [w, w * 0.94, w * 0.52, 0.0012], { sides: 10, segs: 10, flat: 0.55 }), toothP(0.366, L)));
    for (const s of [1, -1]) { // each tooth is held by a forked iron socket
      band.push(place(plate([[-0.036, -0.026], [0.036, -0.026], [0.043, 0.012], [0.03, 0.036], [0.018, 0.008], [-0.018, 0.008], [-0.03, 0.036], [-0.043, 0.012]], { depth: 0.01, bevel: 0.004 }), at(0.352, -0.012, s * 0.037), [0, 0, a - Math.PI / 2]));
      const m = a + Math.PI / N; bolts.push(place(lathe([[0.0005, 0.011], [0.0075, 0.01], [0.0115, 0.003], [0.0115, -0.008]], 7), [Math.cos(m) * 0.346, Math.sin(m) * 0.346, s * 0.038], [s < 0 ? Math.PI : 0, 0, 0]));
    }
  }
  return { teeth: merge(teeth), band: forge(paintGeo(merge(band), iron)), bolts: paintGeo(merge(bolts), brass) };
}
function clamps() { // black iron on the shell: three uneven claws from the rim, and a cage around the heart
  const out = [], bolts = [];
  for (const [a, s] of [[0.55, 1], [2.75, 1.2], [4.35, 0.9]]) for (const side of [1, -1]) {
    const pl = plate([[-0.036 * s, 0], [0.036 * s, 0], [0.024 * s, 0.07], [0.036 * s, 0.1], [0.012 * s, 0.118], [0, 0.165 * s], [-0.014 * s, 0.116], [-0.034 * s, 0.098], [-0.02 * s, 0.062]], { depth: 0.014, bevel: 0.005 });
    out.push(place(pl, [Math.cos(a) * 0.322, Math.sin(a) * 0.322, side * 0.05], [side * 0.16, 0, a + Math.PI / 2]));
    for (const [q, h] of [[0.302, 0.064], [0.232, 0.075]]) bolts.push(place(lathe([[0.0005, 0.014], [0.009, 0.012], [0.013, 0.003], [0.013, -0.012]], 6), [Math.cos(a) * q, Math.sin(a) * q, side * h], [side < 0 ? Math.PI : 0, 0, 0]));
  }
  for (const side of [1, -1]) {
    const hub = lathe([[0.07, 0.05], [0.076, 0.062], [0.088, 0.062], [0.097, 0.05], [0.1, 0.03]], 28); if (side < 0) hub.rotateX(Math.PI); out.push(hub);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, c = Math.cos(a), n = Math.sin(a); out.push(horn([[c * 0.092, n * 0.092, side * 0.055], [c * 0.076, n * 0.076, side * 0.08], [Math.cos(a + 0.25) * 0.044, Math.sin(a + 0.25) * 0.044, side * 0.088]], [0.0125, 0.011, 0.001], { sides: 7, segs: 7, flat: 0.8 })); }
  }
  return { g: forge(paintGeo(merge(out), iron)), bolts: paintGeo(merge(bolts), brass) };
}
const geos = {};
const build = (lod) => { if (geos[lod]) return geos[lod]; const m = maw(), cw = crown(), cl = clamps();
  return (geos[lod] = { shell: lod ? shell(3, 8) : shell(4, 11), seam: seam(), mawTeeth: m.g, throat: m.throat, matrix: matrix(), teeth: cw.teeth, band: cw.band, clamps: cl.g, bolts: forge(cl.bolts), rimBolts: forge(cw.bolts), core: new THREE.SphereGeometry(0.07, 24, 16).scale(1, 1, 0.85), blur: new THREE.RingGeometry(0.36, 0.52, 72, 1) }); };

const blurMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uRot: { value: 0 }, uHot: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform float uA,uRot,uHot; varying vec2 vP; float h(float n){ return fract(sin(n*91.7)*4375.5); } void main(){ float r=(length(vP)-.36)/.16, a=atan(vP.y,vP.x)-uRot; float s=pow(.5+.5*sin(a*13.),2.)*.5+.5; float st=h(floor(r*13.))*.6+.4; float e=smoothstep(1.,.45,r)*smoothstep(0.,.12,r);
    vec3 c=mix(vec3(.85,.6,.34),vec3(1.8,.6,.12),clamp(uHot+smoothstep(.75,1.,r)*.5,0.,1.)); gl_FragColor=vec4(c*(.45+st*.7),uA*e*s*(.12+.4*st*st)); }` });

/** Mawshield. api: root, spinner (tooth crown), set({ spin rad/s, heat, flare }), update(dt). */
export function createShield(kind = 'vm') {
  const g = build(kind === 'vm' ? 0 : 1), M = mats(kind), root = group(), body = group(root), spinner = group(root);
  const core = lavaMat({ scale: 34, crust: 0.56, heat: 1, flow: 0.9 }), sm = lavaMat({ scale: 26, crust: 0.18, heat: 1, flow: 0.7, vertexColors: true }), bm = blurMat(); sm.side = THREE.DoubleSide;
  mesh(g.shell, M.shell, body); mesh(g.matrix, M.fossil, body); mesh(g.mawTeeth, M.bone, body); mesh(g.clamps, M.iron, body); mesh(g.bolts, M.gold, body);
  mesh(g.throat, core, body); mesh(g.core, core, body); const s = mesh(g.seam, sm, body); s.castShadow = false;
  mesh(g.teeth, M.bone, spinner); mesh(g.band, M.iron, spinner); mesh(g.rimBolts, M.gold, spinner); const bl = mesh(g.blur, bm, root); bl.castShadow = bl.receiveShadow = false; bl.renderOrder = 3;
  const st = { spin: 0, target: 0, heat: 1, flare: 0 };
  return { root, body, spinner, st, core, seam: sm,
    update(dt) { st.spin = damp(st.spin, st.target, 5, dt); st.flare = damp(st.flare, 0, 5, dt); spinner.rotation.z += st.spin * dt; const h = st.heat + st.flare * 2.4 + Math.min(Math.abs(st.spin) / 60, 0.6); core.uniforms.uHeat.value = 0.5 * h; sm.uniforms.uHeat.value = 0.8 * h;
      const b = smoothstep(12, 34, Math.abs(st.spin)); bm.uniforms.uA.value = b; bl.visible = b > 0.01; bm.uniforms.uRot.value = spinner.rotation.z; bm.uniforms.uHot.value = st.flare * 0.6 + st.heat - 1; },
  };
}
/** World copy for the thrown shield. Faces +Z, spins on Z. update(dt, spin 0..1): 1 = full saw speed. */
export function createShieldProp() {
  const sh = createShield('world'), root = group(); root.add(sh.root); let rot = 0;
  return { root, shield: sh, update(dt, spin = 1) { sh.st.target = 26 * spin; sh.st.heat = 1 + spin * 0.5; rot -= dt * spin * 13; sh.root.rotation.z = rot; sh.update(dt); } };
}
