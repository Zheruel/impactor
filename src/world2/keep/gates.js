// Five gates, each made for its place: two portcullises, two pairs of doors, and a sluice slab the crypt has started to digest.
import * as THREE from 'three';
import { makeGate } from '../kit.js';
import { GATES } from '../plan.js';
import { damp } from '../../core/util.js';
import { shard, merge, horn } from '../../sculpt/parts.js';
/** Hinged pair with the same interface as makeGate(). swing: opening angle (rad), negative swings toward +Z. */
function hinged(ctx, name, spec, leaves, { swing = 1.75, time = 3 } = {}) {
  const V = THREE.Vector3, g = { box: new THREE.Box3(new V(spec.x - spec.w / 2, spec.y - 0.5, spec.z - spec.d / 2), new V(spec.x + spec.w / 2, spec.y + spec.h, spec.z + spec.d / 2)), isOpen: false, k: 0, t: 0, set(open, instant = false) { g.isOpen = open; g.t = open ? 1 : 0; if (instant) { g.k = g.t; place(); } } };
  const place = () => { const e = g.k * g.k * (3 - 2 * g.k); for (const l of leaves) { l.rotation.y = l.userData.sign * swing * e; l.updateMatrixWorld(true); } }; ctx.onUpdate((dt) => { if (g.k === g.t) return; g.k = g.k < g.t ? Math.min(g.t, g.k + dt / time) : Math.max(g.t, g.k - dt / (time * 0.4)); place(); }); ctx.gates[name] = g; return g;
}
export function buildGates(B, ctx) {
  const put = (o, G) => { o.position.set(G.x, G.y, G.z); ctx.root.add(o); o.traverse((q) => { q.receiveShadow = true; }); return o; };
  makeGate(ctx, 'wardIn', GATES.wardIn, put(B.portcullis(9.3, 9.1, { arch: 3.4, bar: 0.17, step: 0.72 }), GATES.wardIn), { dist: 8.6, time: 3 });
  makeGate(ctx, 'hallsOut', GATES.hallsOut, put(B.portcullis(7.1, 7.1, { arch: 2.6, bar: 0.15, step: 0.6 }), GATES.hallsOut), { dist: 6.9, time: 2.6 });
  const D = B.doors(8.2, 9, { arch: 0.95, th: 0.34 }); D.group.position.set(0, 0, GATES.wardOut.z); ctx.root.add(D.group); hinged(ctx, 'wardOut', GATES.wardOut, D.leaves, { swing: 1.62 });
  // crypt: a slab in grooves, tendons across it
  { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BoxGeometry(6.1, 5, 0.55, 14, 12, 2), ctx.mats.get('stoneMv')), p = s.geometry.attributes.position; s.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.7), 3)); s.position.y = 2.5; const L = []; for (let i = 0; i < 9; i++) { const x = -2.8 + i * 0.7; L.push(horn([[x, 5, 0.3], [x * 0.9 + Math.sin(i * 3) * 0.5, 3.4, 0.42], [x * 0.7 + Math.sin(i * 5) * 0.7, 1.7, 0.4], [x * 0.95, 0.05, 0.34]], [0.16, 0.09, 0.07, 0.14], { sides: 7, segs: 16, ridges: 0.12 })); } const f = new THREE.Mesh(merge(L), ctx.mats.get('kfleshM')), iron = new THREE.Mesh(merge([1, 2.6, 4.2].map((y) => new THREE.BoxGeometry(6.1, 0.3, 0.1).translate(0, y, 0.31)).concat([1, 2.6, 4.2].map((y) => new THREE.BoxGeometry(6.1, 0.3, 0.1).translate(0, y, -0.31)))), ctx.mats.get('krustM')); g.add(s, f, iron); s.castShadow = true; const G = { ...GATES.cisternOut, y: -5.62 }; put(g, G); makeGate(ctx, 'cisternOut', GATES.cisternOut, g, { dist: 4.7, time: 3.2 }); }
  const K = B.doors(8.2, 9, { arch: 0.9, th: 0.5 }); K.group.position.set(0, 12, GATES.throneIn.z); for (const l of K.leaves) { const T = []; for (let i = 0; i < 6; i++) T.push(horn([[-l.userData.sign * (0.5 + i * 0.6), 7.4 - (3.6 - i * 0.6) * 0.16, 0.26], [-l.userData.sign * (0.5 + i * 0.6), 6.2, 0.44], [-l.userData.sign * (0.45 + i * 0.6), 4.7 + (i % 2) * 0.4, 0.3]], [0.22, 0.17, 0.01], { sides: 7, segs: 8 })); const m = new THREE.Mesh(merge(T), ctx.mats.get('kboneM')); l.add(m); } ctx.root.add(K.group); hinged(ctx, 'throneIn', GATES.throneIn, K.leaves, { swing: 1.62, time: 4 });
}
