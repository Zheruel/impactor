// Shrikewing: ragged-winged pterosaur bomber. Its open ribcage is a hatch full of molten eggs. Origin at the body centre.
import * as THREE from 'three';
import { horn, merge } from '../../sculpt/parts.js';
import { painted, PAL } from '../../render/materials.js';
import { TAU, clamp, damp, lerp, smoothstep, noise3, fbm3, ridge3 } from '../../core/util.js';
import { Assembly, Mixer, PARRY, assembleRig, centred, channels, claw, compile, extend, finePiece, gibMats, meatChunk, sheet, withFx } from './shared-small.js';

const V3 = THREE.Vector3;
const WING = [['arm', [0.14, 0.12, 0.26]], ['fore', [0.74, 0.22, 0.06]], ['fing1', [1.32, 0.17, 0.46]], ['fing2', [1.92, 0.11, 0.2]], ['fing3', [2.32, 0.05, -0.16]], ['tip', [2.52, 0, -0.55]]];
const EGG = [[0, -0.11, 0.2, 0.125], [0.035, -0.125, -0.02, 0.115], [-0.03, -0.09, -0.22, 0.095]];
const BONES = [
  { name: 'body', pos: [0, 0, 0], axis: [0, 0, 1] }, { name: 'neck1', parent: 'body', pos: [0, 0.08, 0.4] }, { name: 'neck2', parent: 'neck1', pos: [0, 0.17, 0.64] }, { name: 'head', parent: 'neck2', pos: [0, 0.25, 0.86], axis: [0, 0, 1] }, { name: 'jaw', parent: 'head', pos: [0, 0.2, 0.92], axis: [0, 0, 1] },
  { name: 'tail1', parent: 'body', pos: [0, 0.02, -0.5] }, { name: 'tail2', parent: 'tail1', pos: [0, 0.02, -0.84] }, { name: 'tail3', parent: 'tail2', pos: [0, 0.02, -1.18] }, ...EGG.map((e, i) => ({ name: `egg${i}`, parent: 'body', pos: e.slice(0, 3) })),
  ...['L', 'R'].flatMap((S) => { const x = S === 'L' ? 1 : -1, at = (p) => [p[0] * x, p[1], p[2]]; return [
    ...WING.slice(0, 5).map(([n, p], i) => ({ name: n + S, parent: i ? WING[i - 1][0] + S : 'body', pos: at(p), axis: new V3(...WING[i + 1][1]).sub(new V3(...p)).multiply(new V3(x, 1, 1)).toArray() })),
    ...[0, 1, 2].map((i) => ({ name: `sail${i}${S}`, parent: WING[i][0] + S, pos: at(WING[i][1]) })), { name: `cage${S}`, parent: 'body', pos: [x * 0.045, 0.13, 0] },
    { name: `thigh${S}`, parent: 'body', pos: [x * 0.1, -0.04, -0.42] }, { name: `shin${S}`, parent: `thigh${S}`, pos: [x * 0.17, -0.13, -0.66] }, { name: `foot${S}`, parent: `shin${S}`, pos: [x * 0.17, -0.08, -0.96] },
  ]; }),
];
const C = { ink: 0x140c0e, ash: 0x352524, bone: 0xdcc296, pale: 0xb0906a, blood: 0x8a140d, red: 0xb81f12, wine: 0x4a0c12, claw: 0x231817 };
const col = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, new THREE.Color(v)]));

// -------------------------------------------------------------- wing membrane
/** Leathery sail: dark skin, struts and veins, burnt holes, shredded hem. The eclipse shines through it. uVein = heat in the veins. */
const leather = (mat) => extend(mat, 'leather', { uVein: { value: new THREE.Color(0.5, 0.08, 0.01) } }, (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aMem; varying vec2 vMem;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vMem = aMem;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec2 vMem; uniform vec3 uVein; float wVein, wEdge;
      float wh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); } float wn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wh(i),wh(i+vec2(1,0)),f.x), mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x), f.y); }
      float wf(vec2 p){ return wn(p)*.55 + wn(p*2.1+7.)*.3 + wn(p*4.3+3.)*.15; }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vMem; float s = q.x*10., v = q.y; float w = wf(vec2(s*1.3, v*3.)); float strut = abs(fract(s*.8 + (w-.5)*.35 + v*.25)-.5)*2.; float br = abs(wf(vec2(s*2.2+4., v*4.5))-.5);
        wVein = max(1.-smoothstep(.0,.11,strut), (1.-smoothstep(.0,.03,br))*.7);
        float hole = wf(vec2(s*1.05+11.3, v*2.6+2.1)); float th = .315 + .1*smoothstep(.45,1.,v); float hem = v + (wf(vec2(s*3.1, 1.7))-.5)*.5 + .16*(strut-.35); float a = min(hole - th, (.985 - hem)*.7); if (q.x < .03) a = max(a, .2*(1.-v)); if (a < 0.) discard;
        wEdge = 1.-smoothstep(0.,.045,a); vec3 skin = mix(vec3(.028,.01,.011), vec3(.1,.018,.014), w); skin = mix(skin, vec3(.02,.008,.009), wVein*.85); diffuseColor.rgb = mix(skin, vec3(.012,.006,.006), wEdge*.8); }`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= .12; reflectedLight.directDiffuse *= .55;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 L = normalize(mat3(viewMatrix)*uSunDir); float tr = pow(saturate(dot(-normalize(vViewPosition), L)*.5+.5), 3.); totalEmissiveRadiance += vec3(.13,.008,.002) * tr * (1.-wVein)*(1.-wEdge) * smoothstep(.35,.75,pTone); totalEmissiveRadiance += uVein * (wVein * smoothstep(1.,.1,vMem.y) * .8 + smoothstep(.45,1.,wEdge) * .7); }`);
});
function wingSheet(x) {
  const S = x > 0 ? 'L' : 'R', P = WING.map((w) => new V3(...w[1])), seg = [], N = 26, NV = 7; let tot = 0; for (let i = 0; i < 5; i++) { const l = P[i].distanceTo(P[i + 1]); seg.push([tot, l]); tot += l; }
  const trail = new THREE.CatmullRomCurve3([[0.12, -0.03, -0.78], [0.55, 0.0, -0.66], [1.1, 0.03, -0.62], [1.62, 0.04, -0.66], [2.12, 0.02, -0.66], [2.53, 0, -0.56]].map((p) => new V3(...p))), rows = [], tmp = new V3(), L = new V3(), T = new V3();
  for (let i = 0; i <= N; i++) {
    const s = i / N, d = s * tot; let k = 0; while (k < 4 && d > seg[k][0] + seg[k][1]) k++; const u = (d - seg[k][0]) / seg[k][1]; L.lerpVectors(P[k], P[k + 1], u); trail.getPoint(s, T); const lead = [[k, 1]], near = 0.16;
    if (u < near && k > 0) { const f = 0.5 - u / near / 2; lead[0][1] = 1 - f; lead.push([k - 1, f]); } else if (u > 1 - near && k < 4) { const f = 0.5 - (1 - u) / near / 2; lead[0][1] = 1 - f; lead.push([k + 1, f]); }
    const row = []; for (let j = 0; j <= NV; j++) {
      const v = j / NV; tmp.lerpVectors(L, T, v); tmp.y += Math.sin(v * Math.PI) * 0.035; const body = (1 - smoothstep(0.02, 0.2, s)) * (0.25 + 0.75 * v), w = {}; const add = (n, a) => { if (a > 0.004) w[n] = (w[n] || 0) + a; }; add('body', body);
      const sl = v ** 1.4 * 0.9; for (const [b, a] of lead) { const g = a * (1 - body), sb = b < 3 ? `sail${b}${S}` : null; if (sb) { add(sb, g * sl); add(WING[b][0] + S, g * (1 - sl)); } else { add(`sail2${S}`, g * sl * 0.25); add(WING[b][0] + S, g * (1 - sl * 0.25)); } }
      row.push({ p: [tmp.x * x, tmp.y, tmp.z], w: Object.entries(w).sort((a, b) => b[1] - a[1]), m: [s, v] });
    } rows.push(row);
  }
  return sheet(rows, BONES);
}
function tailVane() { const rows = [], bones = ['tail3', 'tail3', 'tail3']; for (let i = 0; i <= 5; i++) { const z = [-1.2, -1.3, -1.42, -1.55, -1.68, -1.95][i], h = [0.01, 0.1, 0.24, 0.17, 0.07, 0.0][i], row = []; for (let j = -2; j <= 2; j++) row.push({ p: [0, 0.02 + (j / 2) * h, z + Math.abs(j) * [0, 0.02, 0.06, -0.02, 0, 0][i]], w: [[bones[0], 1]], m: [0.42 + i * 0.05 + j * 0.01, 0.2 + Math.abs(j) * 0.34] }); rows.push(row); } return sheet(rows, BONES); }
/** Joins indexed skinned sheets into one geometry (one draw call). */
function join(gs) { const out = new THREE.BufferGeometry(), idx = []; let o = 0; for (const g of gs) { for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; } for (const k in gs[0].attributes) { const a0 = gs[0].attributes[k], T = a0.array.constructor, arr = new T(o * a0.itemSize); let p = 0; for (const g of gs) { arr.set(g.attributes[k].array, p); p += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, a0.itemSize)); } out.setIndex(idx); out.computeBoundingSphere(); return out; }

// -------------------------------------------------------------- sculpt
function skull(cell = 0.021) {
  return finePiece(cell, (s) => {
    const b = 'root'; s.limb(b, [0, 0.27, 0.84], [0, 0.28, 1.02], 0.085, 0.066, { k: 0.05 }).limb(b, [0, 0.275, 1.0], [0, 0.2, 1.52], 0.056, 0.02, { k: 0.04 }).limb(b, [0, 0.31, 1.02], [0, 0.235, 1.46], 0.026, 0.014, { k: 0.02 }).limb(b, [0, 0.205, 1.5], [0, 0.135, 1.6], 0.022, 0.008, { k: 0.02 });
    s.limb(b, [0, 0.33, 0.96], [0, 0.45, 0.72], 0.036, 0.024, { k: 0.03 }); s.sym((x) => { s.limb(b, [x * 0.05, 0.34, 0.86], [x * 0.062, 0.325, 1.03], 0.028, 0.022, { k: 0.016 }).limb(b, [x * 0.062, 0.325, 1.03], [x * 0.022, 0.28, 1.2], 0.022, 0.01, { k: 0.016 }).ball(b, [x * 0.068, 0.29, 1.0], 0.03, { carve: true, k: 0.012 }).ellipsoid(b, [x * 0.05, 0.255, 1.18], [0.018, 0.018, 0.07], { carve: true, k: 0.01 }); });
  }, (i, c, f) => { const n = fbm3(i.x * 18, i.y * 18, i.z * 18, 3); c.copy(col.bone).lerp(col.pale, 0.3 + n * 0.4); c.lerp(col.ink, smoothstep(1.0, 0.86, i.z + n * 0.1 - i.ny * 0.03) * 0.93); c.lerp(col.ink, smoothstep(1.4, 1.54, i.z + n * 0.05) * 0.85); c.lerp(col.ink, smoothstep(0.07, 0.034, Math.hypot(Math.abs(i.x) - 0.062, i.y - 0.292, (i.z - 1.0) * 0.8)) * 0.95); if (i.ny < -0.55) { c.copy(col.blood); f[1] = 0.25; } if (Math.abs(noise3(i.x * 14, i.y * 14, i.z * 4)) < 0.07) c.multiplyScalar(0.45); f[0] = smoothstep(1.2, 1.5, i.z); f[2] = 0.35; return c; }, [(x, y, z) => fbm3(x * 28, y * 28, z * 28, 2) * 0.005, 0.005]);
}
const beak = (cell = 0.021) => finePiece(cell, (s) => { const b = 'root'; s.sym((x) => s.limb(b, [x * 0.055, 0.205, 0.9], [x * 0.008, 0.155, 1.44], 0.026, 0.013, { k: 0.02 })); s.limb(b, [0, 0.195, 0.94], [0, 0.16, 1.3], 0.024, 0.014, { k: 0.03 }); }, (i, c, f) => { c.copy(col.bone).lerp(col.ink, smoothstep(1.02, 0.9, i.z) * 0.85); c.lerp(col.ink, smoothstep(1.3, 1.42, i.z) * 0.8); if (i.ny > 0.35) { c.copy(col.blood); f[1] = 0.6; } f[0] = smoothstep(1.15, 1.4, i.z); f[2] = 0.4; return c; });
function base() {
  const A = new Assembly(BONES, 0.04, 0.05), s = A.s;
  // Body is only a back, a pelvis and a keel: the belly is an open cage.
  s.limb('body', [0, 0.13, 0.36], [0, 0.1, -0.3], 0.085, 0.066, { k: 0.05, tag: 'back' }).ellipsoid('body', [0, 0.02, -0.42], [0.1, 0.095, 0.16], { k: 0.06 }).ellipsoid('body', [0, 0.1, 0.36], [0.15, 0.1, 0.12], { k: 0.06, tag: 'back' }).limb('body', [0, -0.02, 0.42], [0, -0.27, 0.28], 0.06, 0.036, { k: 0.05, tag: 'keel' }).limb('body', [0, -0.27, 0.28], [0, -0.24, -0.16], 0.034, 0.018, { k: 0.03, tag: 'keel' });
  s.limb('neck1', [0, 0.09, 0.38], [0, 0.17, 0.64], 0.08, 0.056, { k: 0.04 }).limb('neck2', [0, 0.17, 0.64], [0, 0.26, 0.87], 0.056, 0.062, { k: 0.04 });
  const tl = [[0, 0.02, -0.48, 0.07], [0, 0.02, -0.84, 0.038], [0, 0.02, -1.18, 0.026], [0, 0.02, -1.62, 0.014]]; for (let i = 0; i < 3; i++) s.limb(`tail${i + 1}`, tl[i], tl[i + 1], tl[i][3], tl[i + 1][3], { k: 0.03 });
  s.sym((x, S) => {
    const p = WING.map((w) => [w[1][0] * x, w[1][1], w[1][2]]), r = [0.075, 0.045, 0.046, 0.03, 0.02, 0.009]; for (let i = 0; i < 5; i++) s.limb(WING[i][0] + S, p[i], p[i + 1], r[i], r[i + 1], { k: 0.03 });
    s.limb('body', [x * 0.05, 0.16, 0.1], [x * 0.16, 0.13, 0.27], 0.05, 0.075, { k: 0.03, tag: 'red' }).limb(`arm${S}`, [x * 0.2, 0.15, 0.22], [x * 0.52, 0.2, 0.12], 0.062, 0.034, { k: 0.02, tag: 'red' }).limb(`arm${S}`, [x * 0.2, 0.09, 0.22], [x * 0.56, 0.17, 0.1], 0.05, 0.026, { k: 0.02, tag: 'red' }).limb(`fore${S}`, [x * 0.8, 0.22, 0.09], [x * 1.12, 0.19, 0.33], 0.046, 0.026, { k: 0.018, tag: 'red' }).ball(`fing1${S}`, p[2], 0.055, { k: 0.03 });
    s.limb('body', [x * 0.04, 0.0, 0.42], [x * 0.09, -0.12, 0.32], 0.04, 0.03, { k: 0.02, tag: 'red' });
    s.limb(`thigh${S}`, [x * 0.09, -0.03, -0.4], [x * 0.17, -0.13, -0.66], 0.066, 0.032, { k: 0.03, tag: 'red' }).limb(`shin${S}`, [x * 0.17, -0.13, -0.66], [x * 0.17, -0.08, -0.96], 0.036, 0.022, { k: 0.02 }).ellipsoid(`foot${S}`, [x * 0.17, -0.085, -0.98], [0.035, 0.026, 0.045], { k: 0.02 });
  });
  s.displace((x, y, z) => (ridge3(x * 7, y * 9, z * 6, 2) - 0.6) * 0.014 + fbm3(x * 24, y * 24, z * 24, 2) * 0.004, 0.013);
  A.part('skin', 'head', skull()).part('skin', 'jaw', beak());
  EGG.forEach((e, i) => { const g = new THREE.IcosahedronGeometry(1, 2).deleteAttribute('uv'); g.scale(e[3] * 0.84, e[3] * 0.84, e[3] * 1.12); g.translate(e[0], e[1], e[2]); g.computeVertexNormals(); A.part('hard', `egg${i}`, g, { color: 0x3a1208, fx: [0, 1.5, 0.2] }); });
  // Crest: tall ragged blade.
  const bone = { color: 0xcaa97a }, dark = { color: C.claw, fx: [1, 0, 0.8] }, ash = { color: 0x43302a, fx: [0, 0, 0.5] };
  A.part('hard', 'head', horn([[0, 0.32, 0.98], [0, 0.5, 0.78], [0, 0.64, 0.5], [0, 0.66, 0.14]], [0.036, 0.055, 0.045, 0.001], { sides: 6, segs: 9, flat: 0.28, ridges: 0.12 }), ash).part('hard', 'head', horn([[0, 0.42, 0.84], [0, 0.48, 0.62], [0, 0.45, 0.4]], [0.03, 0.026, 0.001], { sides: 5, segs: 5, flat: 0.3 }), ash);
  for (const [x, S] of [[1, 'L'], [-1, 'R']]) {
    A.part('glow', 'head', new THREE.IcosahedronGeometry(0.021, 1).deleteAttribute('uv').scale(0.8, 0.7, 1.4).rotateX(0.2).translate(x * 0.06, 0.294, 1.004));
    A.part('hard', 'head', horn([[x * 0.055, 0.29, 0.9], [x * 0.13, 0.33, 0.78], [x * 0.17, 0.4, 0.62]], [0.024, 0.017, 0.001], { sides: 5, segs: 5, flat: 0.6 }), ash);
    for (let i = 0; i < 6; i++) { const u = i / 5, z = lerp(1.08, 1.46, u), bx = x * lerp(0.046, 0.016, u), y = lerp(0.225, 0.19, u), h = [0.035, 0.05, 0.04, 0.06, 0.045, 0.05][i]; A.part('hard', 'head', claw([[bx, y, z], [bx * 1.25, y - h * 0.5, z + 0.01], [bx * 1.15, y - h, z + 0.004]], 0.011, { segs: 2, sides: 4 }), { color: 0xe6d2a4, fx: [0.8, 0, 0.3] }); if (i < 5) A.part('hard', 'jaw', claw([[bx * 0.8, y - 0.035, z - 0.03], [bx * 1.4, y - 0.01, z - 0.02], [bx * 1.4, y + 0.015, z - 0.03]], 0.01, { segs: 2, sides: 4 }), { color: 0xe6d2a4, fx: [0.8, 0, 0.3] }); }
    // Rib doors, hinged on the spine.
    for (let i = 0; i < 6; i++) { const z = 0.3 - i * 0.115, k = [0.86, 1, 1.03, 0.98, 0.86, 0.66][i]; A.part('hard', `cage${S}`, horn([[x * 0.035, 0.13, z + 0.02], [x * 0.17 * k, 0.07, z], [x * 0.215 * k, -0.08, z - 0.01], [x * 0.15 * k, -0.21 * (0.6 + 0.4 * k), z + 0.015], [x * 0.03, -0.27 * (0.55 + 0.45 * k), z + 0.045]], [0.018, 0.022, 0.02, 0.016, 0.004], { sides: 5, segs: 9, flat: 0.75 }), bone); }
    // Wing hand: three hooks at the wrist, spurs on the leading edge.
    for (const [dx, dz, l] of [[-0.05, 0.02, 0.17], [0.0, 0.04, 0.22], [0.06, 0.02, 0.18]]) A.part('hard', `fing1${S}`, claw([[x * (1.32 + dx), 0.18, 0.47 + dz], [x * (1.32 + dx * 1.6), 0.21, 0.47 + dz + l * 0.55], [x * (1.32 + dx * 1.7), 0.14, 0.47 + dz + l], [x * (1.32 + dx * 1.4), 0.04, 0.47 + dz + l * 0.95]], 0.024), dark);
    A.part('hard', `fore${S}`, horn([[x * 0.74, 0.22, 0.06], [x * 0.74, 0.27, -0.06], [x * 0.77, 0.3, -0.2]], [0.036, 0.024, 0.001], { sides: 5, segs: 4 }), ash).part('hard', `fing2${S}`, horn([[x * 1.9, 0.11, 0.2], [x * 1.99, 0.13, 0.31], [x * 2.09, 0.12, 0.34]], [0.024, 0.014, 0.001], { sides: 4, segs: 3 }), ash);
    for (const [dx, l] of [[-0.04, 0.15], [0, 0.18], [0.04, 0.15]]) A.part('hard', `foot${S}`, claw([[x * (0.17 + dx * 0.5), -0.09, -1.0], [x * (0.17 + dx), -0.075, -1.0 - l * 0.5], [x * (0.17 + dx), -0.12, -1.0 - l * 0.9], [x * (0.17 + dx), -0.2, -1.0 - l * 0.85]], 0.018), dark);
  }
  for (const [z, l] of [[0.34, 0.15], [0.2, 0.19], [0.05, 0.17], [-0.1, 0.14], [-0.25, 0.11]]) A.part('hard', 'body', horn([[0, 0.18, z], [0, 0.18 + l * 0.7, z - l * 0.6], [0, 0.18 + l * 0.95, z - l * 1.4]], [0.03, 0.021, 0.001], { sides: 4, segs: 3, flat: 0.45 }), ash);
  return A;
}
function paintBody(i, c, f) {
  const n = fbm3(i.x * 6, i.y * 6, i.z * 6, 3); c.copy(col.blood).lerp(col.red, clamp(0.3 + n)); const hide = smoothstep(-0.25, 0.35, i.ny + n * 0.6 + (i.tag === 'back' ? 0.3 : 0) - (i.tag === 'red' ? 0.35 : 0)); c.lerp(col.ink, hide * 0.94); f[2] = 0.45 * (1 - hide);
  if (/fing/.test(i.bone)) { c.copy(col.pale).lerp(col.ink, smoothstep(-0.2, 0.25, n + i.ny * 0.2 - 0.1) * 0.85); f[2] = 0.2; } if (/tail|shin|foot/.test(i.bone)) c.lerp(col.ink, 0.6); if (i.tag === 'keel') c.copy(col.bone).lerp(col.blood, clamp(0.3 + n)); if (/body/.test(i.bone) && i.ny < -0.3 && i.y < 0.12 && Math.abs(i.z) < 0.34 && i.tag !== 'keel') { c.copy(col.blood); f[1] = 0.55; } if (i.ao < 0.42) c.lerp(col.wine, 0.42 - i.ao); return c;
}

// -------------------------------------------------------------- animation tables
const CH = channels(['bp', 'br', 'bw', 'by', 'bz', 'np', 'nw', 'dp', 'dr', 'jaw', 'amp', 'rate', 'lift', 'liftR', 'fold', 'foldR', 'twist', 'droop', 'cage', 'egg', 'leg', 'tp', 'tw', 'look', 'shake', 'level', 'vein', 'crash']);
const I = CH.id;
/* bp/br/bw body pitch (+nose down), roll, yaw. amp/rate add to flap amplitude and speed. lift = both wings up, fold = wings swept into a W, *R = extra on the right wing only, droop = tips hang (+) or curl up (-).
   cage = rib doors open, egg = egg heat, leg = 0 trailing..1 dangling forward, level = 1 cancels cruise pitch, crash = splayed on the ground. */
const ACT = compile(CH, {
  dive: { bp: [0, 0, 0.18, -0.5, 0.4, 0.75, 0.74, 0.6, 0.88, -0.45, 1, 0], by: [0, 0, 0.18, 0.15, 0.4, 0, 1, 0], amp: [0, 0, 0.12, 0.25, 0.25, -0.2, 0.35, -1, 0.78, -1, 0.9, 0.2, 1, 0], rate: [0, 0, 0.12, 1, 0.3, 0, 1, 0], lift: [0, 0, 0.18, 0.85, 0.4, 0.3, 0.76, 0.2, 0.87, 0.7, 1, 0], fold: [0, 0, 0.18, 0.1, 0.4, 0.95, 0.76, 0.85, 0.88, -0.05, 1, 0], twist: [0, 0, 0.4, 0.1, 0.76, 0.1, 0.88, -0.5, 1, 0], droop: [0, 0, 0.2, -0.2, 0.4, 0.05, 0.88, -0.35, 1, 0], np: [0, 0, 0.18, 0.2, 0.4, -0.25, 0.72, -0.1, 0.88, 0.3, 1, 0], jaw: [0, 0, 0.18, 0.7, 0.4, 0.15, 0.6, 0.35, 0.68, 1, 0.75, 0, 1, 0], leg: [0, 0, 0.4, -0.4, 0.6, -0.4, 0.74, 1.2, 0.85, 1, 1, 0], level: [0, 0, 0.3, 1, 0.8, 1, 1, 0], tp: [0, 0, 0.4, 0.1, 0.88, -0.3, 1, 0], vein: [0, 0, 0.3, 0.8, 0.8, 0.8, 1, 0] },
  bomb: { bp: [0, 0, 0.4, -0.12, 0.52, -0.2, 0.62, 0.15, 1, 0], by: [0, 0, 0.4, -0.08, 0.5, -0.1, 0.62, 0.22, 1, 0], amp: [0, 0, 0.4, -0.15, 0.5, -0.45, 0.6, 0.35, 1, 0], rate: [0, 0, 0.5, -0.4, 0.62, 1.2, 1, 0], lift: [0, 0, 0.35, 0.25, 0.5, 0.75, 0.62, -0.1, 1, 0], cage: [0, 0, 0.15, 0.1, 0.4, 0.85, 0.5, 1.1, 0.68, 1, 0.85, 0.1, 1, 0], egg: [0, 0, 0.42, 1, 0.5, 1.2, 0.56, 0.3, 1, 0], np: [0, 0, 0.4, 0.2, 0.55, 0.25, 1, 0], dp: [0, 0, 0.4, 0.4, 0.55, 0.4, 1, 0], jaw: [0, 0, 0.42, 0.4, 0.52, 0.9, 0.7, 0.2, 1, 0], leg: [0, 0, 0.35, 0.9, 0.6, 1.1, 1, 0], tp: [0, 0, 0.4, -0.35, 0.65, 0.2, 1, 0], shake: [0, 0, 0.3, 0.3, 0.48, 1, 0.54, 0, 1, 0], vein: [0, 0, 0.45, 1, 0.7, 0.3, 1, 0] },
  shriek: { bp: [0, 0, 0.22, 0.25, 0.4, -0.55, 0.82, -0.45, 1, 0], by: [0, 0, 0.22, -0.12, 0.4, 0.12, 1, 0], amp: [0, 0, 0.2, 0.1, 0.36, -0.75, 0.8, -0.72, 1, 0], rate: [0, 0, 0.4, 1.5, 0.8, 1.5, 1, 0], lift: [0, 0, 0.22, -0.35, 0.4, 0.62, 0.82, 0.55, 1, 0], fold: [0, 0, 0.22, 0.4, 0.4, -0.1, 0.82, -0.08, 1, 0], droop: [0, 0, 0.22, 0.3, 0.4, -0.3, 0.8, -0.25, 1, 0], twist: [0, 0, 0.4, -0.45, 0.8, -0.4, 1, 0], np: [0, 0, 0.22, 0.35, 0.4, -0.05, 0.82, 0.05, 1, 0], dp: [0, 0, 0.22, 0.3, 0.4, 0.3, 0.82, 0.3, 1, 0], jaw: [0, 0, 0.22, 0, 0.38, 1.4, 0.8, 1.25, 0.95, 0.1, 1, 0], leg: [0, 0, 0.4, 1, 0.82, 0.9, 1, 0], cage: [0, 0, 0.4, 0.35, 0.8, 0.3, 1, 0], egg: [0, 0, 0.4, 0.5, 0.8, 0.4, 1, 0], shake: [0, 0, 0.35, 0, 0.42, 1, 0.78, 0.9, 0.9, 0, 1, 0], vein: [0, 0, 0.42, 1.3, 0.8, 1, 1, 0], level: [0, 0, 0.4, 0.5, 0.8, 0.5, 1, 0] },
  stagger: { bp: [0, 0, 0.14, -0.7, 0.45, 0.4, 0.75, -0.2, 1, 0], br: [0, 0, 0.14, 0.7, 0.42, -0.55, 0.7, 0.25, 1, 0], bw: [0, 0, 0.14, 0.4, 0.5, -0.25, 1, 0], by: [0, 0, 0.12, 0.05, 0.42, -0.35, 0.75, 0.05, 1, 0], amp: [0, 0, 0.1, -0.7, 0.45, -0.5, 0.65, 0.45, 1, 0], rate: [0, 0, 0.5, 0, 0.62, 1.8, 1, 0], lift: [0, 0, 0.14, 0.5, 0.42, 0.9, 0.62, 0.1, 1, 0], liftR: [0, 0, 0.14, -0.8, 0.45, 0.3, 0.7, 0, 1, 0], fold: [0, 0, 0.14, 0.5, 0.42, 0.35, 0.65, 0, 1, 0], foldR: [0, 0, 0.14, 0.4, 0.45, -0.2, 1, 0], droop: [0, 0, 0.14, 0.3, 0.42, 0.55, 0.65, 0, 1, 0], np: [0, 0, 0.14, -0.6, 0.45, 0.6, 1, 0], nw: [0, 0, 0.14, 0.6, 0.45, -0.4, 1, 0], dr: [0, 0, 0.14, 0.6, 0.45, -0.4, 1, 0], jaw: [0, 0, 0.12, 1.1, 0.5, 0.4, 1, 0], leg: [0, 0, 0.14, 1.3, 0.6, 0.6, 1, 0], tp: [0, 0, 0.14, 0.5, 0.45, -0.4, 1, 0], tw: [0, 0, 0.14, -0.5, 0.45, 0.5, 1, 0], cage: [0, 0, 0.14, 0.4, 0.4, 0.1, 1, 0] },
  death: { level: [0, 0, 0.2, 1, 1, 1], bp: [0, 0, 0.08, -0.7, 0.3, 0.9, 0.55, 0.5, 0.72, 0.65, 0.82, 0.05, 0.88, 0.12, 1, 0.08], br: [0, 0, 0.1, 0.5, 0.72, 12.2, 0.82, 12.566, 1, 12.566], bw: [0, 0, 0.3, 0.4, 0.72, -0.5, 0.82, -0.35, 1, -0.35], by: [0, 0, 0.74, 0, 0.8, -0.04, 0.86, 0.05, 0.93, 0, 1, 0], amp: [0, 0, 0.08, -1, 1, -1], lift: [0, 0, 0.08, 0.9, 0.25, 0.85, 0.7, 1.0, 0.8, -0.12, 0.86, 0.1, 0.93, -0.05, 1, -0.05], liftR: [0, 0, 0.1, -0.7, 0.3, 0.1, 0.7, -0.15, 0.8, 0.02, 1, 0.02], fold: [0, 0, 0.1, 0.4, 0.4, 0.6, 0.7, 0.5, 0.82, 0.12, 1, 0.14], foldR: [0, 0, 0.1, 0.5, 0.4, 0, 0.7, 0.2, 0.82, 0.55, 1, 0.55], droop: [0, 0, 0.1, 0.3, 0.3, -0.5, 0.72, -0.45, 0.82, 0.06, 1, 0.05], np: [0, 0, 0.1, -0.8, 0.4, -0.3, 0.72, -0.4, 0.83, 0.22, 1, 0.2], nw: [0, 0, 0.1, 0.6, 0.72, -0.5, 0.84, 0.35, 1, 0.35], dp: [0, 0, 0.1, -0.3, 0.72, -0.2, 0.84, 0.0, 1, 0.0], dr: [0, 0, 0.1, 0.5, 0.72, 0.2, 0.84, 0.75, 1, 0.75], jaw: [0, 0, 0.08, 1.4, 0.5, 0.9, 0.8, 0.2, 0.86, 0.7, 1, 0.6], leg: [0, 0, 0.1, 1.3, 0.5, 0.6, 0.82, -0.1, 1, -0.1], tp: [0, 0, 0.1, 0.5, 0.5, 0.3, 0.82, -0.05, 1, -0.04], tw: [0, 0, 0.4, 0.4, 0.72, 0.5, 0.84, 0.15, 1, 0.15], cage: [0, 0, 0.1, 0.7, 0.72, 0.4, 0.82, 0.55, 1, 0.5], egg: [0, 0, 0.1, 0.8, 0.8, 0.5, 1, -1], look: [0, 0, 0.1, -1, 1, -1], vein: [0, 0, 0.1, 1, 0.8, 0, 1, -1], crash: [0, 0, 0.74, 0, 0.84, 1, 1, 1] },
});
const MARKS = { dive: 0.7, bomb: 0.52, shriek: 0.38, stagger: 0.14, death: 0.8 };

let cache = null;
function assets() {
  if (cache) return cache; const A = base();
  cache = { built: A.build(paintBody), sheet: join([wingSheet(1), wingSheet(-1), tailVane()]), skin: withFx(painted({ tex: 'flesh', space: 'object', scale: 1.4, rough: 0.55, contrast: 1.1, rim: 0.9 })), hard: withFx(painted({ tex: 'bone', space: 'object', scale: 1.8, rough: 0.6, bump: 0.7, rim: 1.1 })), wing: leather(painted({ tex: 'flesh', space: 'object', scale: 0.8, rough: 0.85, contrast: 0.8, bump: 0.6, rim: 0.1, vertexColors: false, opts: { side: THREE.DoubleSide } })) };
  const M = gibMats(), pc = (g, a, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = noise3(i * 0.37) > 0 ? a : b; c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const wingBone = pc(centred(merge([horn([[0, 0, 0], [0.55, 0.1, -0.2], [1.1, 0.05, 0.15]], [0.06, 0.045, 0.04], { sides: 6, segs: 8 }), horn([[1.08, 0.05, 0.15], [1.4, 0.0, 0.0], [1.7, -0.05, -0.35]], [0.04, 0.026, 0.004], { sides: 5, segs: 6 })])), col.red, col.blood), cage = pc(centred(merge([0, 1, 2, 3].map((i) => horn([[0, 0.14, i * 0.11], [0.17, 0.06, i * 0.11], [0.2, -0.09, i * 0.11], [0.04, -0.26, i * 0.11 + 0.04]], [0.018, 0.022, 0.018, 0.004], { sides: 5, segs: 7 })))), col.bone, col.pale), hd = centred(merge([skull(0.034), beak(0.03), pc(horn([[0, 0.32, 0.98], [0, 0.5, 0.78], [0, 0.64, 0.5], [0, 0.66, 0.14]], [0.036, 0.055, 0.045, 0.001], { sides: 6, segs: 9, flat: 0.28 }), col.ash, col.ink)]));
  cache.gibs = [{ geometry: hd, material: M.meat, size: 0.4 }, { geometry: wingBone, material: M.meat, size: 0.7 }, { geometry: wingBone, material: M.meat, size: 0.7 }, { geometry: cage, material: M.bone, size: 0.28 }, { geometry: meatChunk(0.18, 41), material: M.meat, size: 0.18 }, { geometry: meatChunk(0.13, 47), material: M.meat, size: 0.13 }, { geometry: meatChunk(0.1, 53, { bone: false }), material: M.meat, size: 0.1 }];
  return cache;
}
const HITS = [['head', [0, 0.28, 0.98], 0.15, 'head'], ['head', [0, 0.22, 1.28], 0.11, 'head'], ['neck1', [0, 0.14, 0.56], 0.13, 'body'], ['body', [0, 0.06, 0.24], 0.26, 'body'], ['body', [0, -0.1, 0.04], 0.24, 'weak'], ['body', [0, 0.02, -0.36], 0.2, 'body'], ['armL', [0.46, 0.18, 0.16], 0.2, 'limb'], ['armR', [-0.46, 0.18, 0.16], 0.2, 'limb'], ['foreL', [1.05, 0.18, 0.14], 0.24, 'limb'], ['foreR', [-1.05, 0.18, 0.14], 0.24, 'limb'], ['fing1L', [1.65, 0.12, 0.12], 0.24, 'limb'], ['fing1R', [-1.65, 0.12, 0.12], 0.24, 'limb'], ['tail2', [0, 0.02, -0.95], 0.12, 'limb']];
const LOOK = [{ scale: 1, tint: null, eye: PAL.ember }, { scale: 1.12, tint: { skin: 0xffd4c0 }, eye: 0xffa030 }, { scale: 0.92, tint: { skin: 0xd8b8c0 }, eye: 0xff3010 }];

export function createPtero(args = {}) {
  const A = assets(), L = LOOK[clamp((args.variant ?? 0) | 0, 0, 2)];
  const rig = assembleRig({ built: A.built, mats: { skin: A.skin, hard: A.hard, wing: A.wing }, skins: { wing: A.sheet }, eye: [L.eye, 7], scale: L.scale, tint: L.tint, hits: HITS, marks: MARKS, radius: 0.7, height: 0.9, gibs: A.gibs,
    sockets: { mouth: ['head', [0, 0.19, 1.5]], egg: ['body', [0, -0.32, 0.12], [Math.PI / 2, 0, 0]], tail: ['tail3', [0, 0.02, -1.6]] } });
  const b = rig.bones, m = rig.m, mix = new Mixer(CH, ACT, 7), eye0 = rig.eyes.color.clone(), seed = Math.random() * 50, W = [1, -1].map((x) => { const S = x > 0 ? 'L' : 'R'; return { x, arm: b[`arm${S}`], fore: b[`fore${S}`], f1: b[`fing1${S}`], f2: b[`fing2${S}`], f3: b[`fing3${S}`], sail: [0, 1, 2].map((i) => b[`sail${i}${S}`]), sl: new Float32Array(3), sv: new Float32Array(3), cage: b[`cage${S}`], thigh: b[`thigh${S}`], shin: b[`shin${S}`], foot: b[`foot${S}`], pz: 0 }; }), tails = [b.tail1, b.tail2, b.tail3], tl = new Float32Array(3), tv = new Float32Array(3), eggS = new Float32Array([1, 1, 1]);
  let ph = Math.random() * TAU, vs = 0, bank = 0, pitch = -0.4, glide = 0, stun = 0, ay = 0, ap = 0, tele = 0, lastT = 0, cur = 0, vy = 0; b.head.scale.setScalar(1.15);
  rig.update = (dt, p) => {
    const time = (p.time || 0) + seed, at = p.t || 0, act = p.action, V = mix.update(dt, act, at), speed = p.speed || 0, turn = p.turn || 0, dead = act === 'death' ? smoothstep(0.02, 0.15, at) : 0, live = 1 - dead, crash = V[I.crash];
    vs = damp(vs, speed, 4, dt); bank = damp(bank, clamp(-turn * (0.25 + speed * 0.03) - (p.strafe || 0) * 0.07, -0.95, 0.95) * live, 5, dt); stun = damp(stun, (p.stun || 0) * live, 8, dt); ay = damp(ay, p.aimYaw || 0, 8, dt); ap = damp(ap, p.aimPitch || 0, 8, dt); vy = damp(vy, p.climb || 0, 5, dt); const hurt = (p.hurt || 0) * live, hs = p.hurtSide || 1;
    // Hover = big slow strokes with the body hung upright. Fast = long glides with bursts of flapping.
    const fast = clamp(vs / 9), gl = smoothstep(6, 10, vs) * smoothstep(-0.35, 0.15, Math.sin(time * 1.05)) * clamp(1 - vy * 0.3) * (act ? 0 : 1); glide = damp(glide, gl, 4, dt); const amp = clamp(lerp(0.74, 0.56, fast) * (1 - glide * 0.9) + V[I.amp] - stun * 0.2, 0, 1.05) * live, f = Math.max(0.4, lerp(1.55, 1.9, fast) * (1 - glide * 0.55) + V[I.rate] + stun * 0.7);
    ph = (ph + f * TAU * dt * (Math.cos(ph) < 0 ? 1.22 : 0.84)) % TAU; // quick power stroke, slower recovery
    const e = Math.sin(ph), up = Math.max(0, Math.cos(ph)), dn = Math.max(0, -Math.cos(ph)), sh = V[I.shake] * Math.sin(time * 51), sh2 = V[I.shake] * Math.sin(time * 43 + 1), fl = noise3(time * 7, 3), st = Math.sin(time * 3) * stun;
    pitch = damp(pitch, lerp(-0.62, 0.1, fast) - clamp(vy * 0.05, -0.3, 0.3), 3.5, dt); const bp = pitch * (1 - V[I.level]) + V[I.bp] - e * amp * 0.07 - hurt * 0.3 + sh * 0.015;
    b.body.position.set(st * 0.12, V[I.by] - Math.sin(ph - 0.35) * amp * 0.17 + (1 - amp) * Math.sin(time * 1.4) * 0.04 * live - hurt * 0.12, V[I.bz]); b.body.rotation.set(bp, V[I.bw] + hs * hurt * 0.25, V[I.br] + bank + st * 0.2 + Math.sin(time * 0.9) * 0.05 * live - hs * hurt * 0.35);
    // Neck soaks up the body motion so the skull stays locked on.
    const lk = live * (1 + V[I.look]), c = -(bp - V[I.bp] * 0.5) * live - Math.sin(ph - 0.35) * amp * 0.12, yaw = clamp(ay, -1.4, 1.4) * lk, pit = -clamp(ap, -1, 1) * lk;
    b.neck1.rotation.set(c * 0.4 + V[I.np] * 0.5 + pit * 0.3 + stun * 0.25, V[I.nw] * 0.5 + yaw * 0.35 + hs * hurt * 0.2, -bank * 0.35); b.neck2.rotation.set(c * 0.35 + V[I.np] * 0.5 + pit * 0.3 + stun * 0.2, V[I.nw] * 0.5 + yaw * 0.3 + hs * hurt * 0.2, -bank * 0.3 + st * 0.3); b.head.rotation.set(c * 0.25 + V[I.dp] + pit * 0.4 + sh * 0.025 + noise3(time * 0.8, 5) * 0.06 * live, yaw * 0.35 + sh2 * 0.04 + hs * hurt * 0.4, V[I.dr] - bank * 0.25 + st * 0.3 + noise3(time * 0.5, 8) * 0.12 * live);
    b.jaw.rotation.x = V[I.jaw] * 0.5 + live * (0.07 + 0.05 * Math.sin(time * 2.2) + stun * 0.3) * (1 - clamp(V[I.jaw] * 2)) + hurt * 0.4 + sh * 0.03;
    for (const w of W) {
      const x = w.x, R = x < 0 ? 1 : 0, lift = V[I.lift] + V[I.liftR] * R - hs * x * hurt * 0.35, fold = V[I.fold] + V[I.foldR] * R + fast * 0.1 + glide * 0.12 + Math.max(0, x * bank) * 0.25 + hurt * 0.25, dr = V[I.droop], gust = fl * (0.03 + glide * 0.04) * live, F = fold + up * amp * 0.32;
      w.arm.rotation.set(V[I.twist] + (dn * 0.34 - up * 0.2) * amp + glide * 0.05, x * (F * 0.55 - 0.05), x * (0.1 + e * amp * 0.78 + lift + glide * 0.1 + gust - crash * 0.12)); w.fore.rotation.set(0, x * -F * 1.05, x * (-0.12 - up * amp * 0.42 + Math.sin(ph - 0.5) * amp * 0.2 - dr * 0.5 - lift * 0.18 + crash * 0.04));
      w.f1.rotation.set(0, x * F * 1.75, x * (-0.08 + Math.sin(ph - 1.15) * amp * 0.38 - dr * 0.5 + gust + crash * 0.06)); w.f2.rotation.set(0, x * F * 0.25, x * (0.02 + Math.sin(ph - 1.6) * amp * 0.34 - dr * 0.4 + glide * 0.12 + gust * 1.5 + sh * 0.02 + crash * 0.03)); w.f3.rotation.set(0, x * F * 0.2, x * (0.04 + Math.sin(ph - 2.0) * amp * 0.34 - dr * 0.4 + glide * 0.18 + gust * 2 + sh2 * 0.03));
      // Membrane: trailing edge is dragged by the air, so it bellies against every stroke and flutters in a dive.
      const zz = w.arm.rotation.z * x, vel = clamp((zz - w.pz) / Math.max(dt, 1e-3), -9, 9); w.pz = zz; for (let i = 0; i < 3; i++) { const tgt = clamp(-vel * (0.055 + i * 0.012), -0.5, 0.5) + glide * 0.12 + 0.04 + V[I.lift] * 0.05 + noise3(time * (5 + 5 * fast), i * 5 + x, 2) * (0.06 + 0.08 * fast + V[I.fold] * 0.1) * (1 - crash) + sh * 0.05; const sub = dt > 0.02 ? 2 : 1, h = dt / sub; for (let k = 0; k < sub; k++) { w.sv[i] += ((tgt - w.sl[i]) * (420 - i * 70) - w.sv[i] * 22) * h; w.sl[i] += w.sv[i] * h; } w.sail[i].rotation.x = w.sl[i] * (1 - crash * 0.8); }
      w.cage.rotation.z = x * (V[I.cage] * 0.62 + Math.max(0, Math.sin(time * 2.1)) * 0.035 * live + sh * 0.03); const hang = clamp(V[I.leg] + (1 - fast) * 0.75 * live, -0.5, 1.6) * (1 - crash); w.thigh.rotation.set(-hang * 0.75 + Math.sin(ph - 0.8 + x * 0.4) * amp * 0.12, x * 0.1, x * 0.12); w.shin.rotation.x = hang * 0.35 - 0.1 + Math.sin(ph - 1.4) * amp * 0.12; w.foot.rotation.x = -hang * 0.8 + 0.1 * Math.sin(time * 1.7 + x);
    }
    for (let i = 0; i < 3; i++) { tl[i] = damp(tl[i], i ? tl[i - 1] : clamp(turn * 0.12, -0.4, 0.4) * live, 8, dt); tv[i] = damp(tv[i], i ? tv[i - 1] : bp * live, 7, dt); tails[i].rotation.set(V[I.tp] * 0.5 + (tv[i] - bp * live) * 0.5 - pitch * 0.18 * (1 - V[I.level]) + Math.sin(ph - 1 - i * 0.7) * amp * 0.09, V[I.tw] * 0.5 - tl[i] + Math.sin(time * 1.3 - i * 0.7) * 0.09 * live, 0); }
    // Eggs: one falls at the bomb mark, then slowly regrows.
    if (act === 'bomb') { if (lastT < MARKS.bomb && at >= MARKS.bomb && at - lastT < 0.5) { eggS[cur] = 0; cur = (cur + 1) % 3; } lastT = at; } else lastT = 1; for (let i = 0; i < 3; i++) { eggS[i] = Math.min(1, eggS[i] + dt * 0.4); const hot = i === cur ? V[I.egg] : V[I.egg] * 0.3, s = eggS[i] * (1 + 0.05 * Math.sin(time * 3.2 + i * 2) * live + Math.max(0, hot) * 0.22) + 0.001, o = b[`egg${i}`], r0 = o.userData.rest; o.scale.setScalar(s); o.position.set(r0.x, r0.y - (i === cur ? clamp(V[I.egg]) * 0.1 : 0), r0.z); }
    tele = damp(tele, clamp(p.telegraph || 0) * live, 16, dt); const tk = tele * 2.4 * (0.85 + 0.15 * Math.sin(time * 31)); m.skin.userData.u.uTele.value.copy(PARRY).multiplyScalar(tk); m.hard.userData.u.uTele.value.copy(PARRY).multiplyScalar(tk);
    const heat = Math.max(0, (1.0 + 0.18 * Math.sin(time * 3.1) + V[I.egg] * 1.3) * (1 - dead * smoothstep(0.6, 1, at) * 0.9)); m.hard.userData.u.uEmber.value.setRGB(1.05 * heat, 0.2 * heat, 0.02 * heat); m.skin.userData.u.uEmber.value.setRGB(0.6 * heat, 0.09 * heat, 0.01 * heat); const vn = Math.max(0, 0.35 + V[I.vein] * 1.1); m.wing.userData.u.uVein.value.setRGB(0.9 * vn, 0.15 * vn, 0.02 * vn);
    rig.eyes.color.copy(eye0).multiplyScalar((1 + V[I.shake] * 0.6 + tele * 0.5) * (1 - 0.97 * dead * smoothstep(0.6, 0.95, at)));
  };
  rig.update(1 / 60, { time: 0, t: 0 }); return rig;
}
