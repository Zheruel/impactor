// Dev entries for the viewer. m=intro/view&f=space&nofloor&a={"cam":[x,y,z],"look":[x,y,z],"fov":50}
import * as THREE from 'three';
import { createSpace } from './space.js';
export async function space(args, E) {
  window.A = args;
  for (const l of [...E.scene.children]) E.scene.remove(l); E.scene.fog = null; E.post.p.rays = 0.3; const c = new THREE.Vector3(0, -2543, -2978); const s = createSpace(E.renderer, await loadTex(['satcrater', 'satgreen', 'satcloud', 'lava']), { centre: c }); s.aim(c.clone().add(new THREE.Vector3(0, 0.762, 0.648))); E.scene.add(s.root);
  E.go = (cam, look, fov = 50) => { const k = E.camera; k.near = 1; k.far = 20000; k.fov = fov; k.updateProjectionMatrix(); k.position.set(...cam); k.lookAt(...look); };
  return { root: s.root, update() { E.go(args.cam || [0, 0, 0], args.look || [0, -55, -1000], args.fov); window.V = s; s.update(E.time); } };
}
import { createShip, createHull } from './ship.js';
import { createBody } from './body.js';
import { loadTex } from './assets.js';
const clear = (E) => { for (const l of [...E.scene.children]) E.scene.remove(l); };
/** a: { cam, look, fov, S: ship state, noTex } */
export async function ship(args, E) {
  window.A = args;
  clear(E); E.scene.fog = new THREE.FogExp2(0x1c0806, 0.02); E.scene.background = new THREE.Color(0); const tx = await loadTex(['fossil']); const s = createShip(tx.fossil); E.scene.add(s.root); window.ship = s;
  return { root: s.root, update() { Object.assign(s.S, args.S || {}); const k = E.camera; k.near = 0.05; k.far = 200; k.fov = args.fov || 70; k.updateProjectionMatrix(); k.position.set(...(args.cam || [0, 2.2, 10])); k.lookAt(...(args.look || [0, 2.4, -10])); s.update(E.time, E.time * 0.5); } };
}
export async function hull(args, E) { clear(E); E.scene.fog = null; const s = createHull(); E.scene.add(s.root, new THREE.HemisphereLight(0x443355, 0x662211, 1)); return { update() { const k = E.camera; k.fov = 45; k.far = 900; k.updateProjectionMatrix(); k.position.set(...(args.cam || [120, 40, -120])); k.lookAt(0, 0, 0); } }; }
/** a: { pose: 'hands'|'hold', t: armour time } */
export async function body(args, E) {
  clear(E); const b = createBody(); window.body = b; E.scene.background = new THREE.Color(0x050203); b.camera.aspect = E.camera.aspect; b.camera.updateProjectionMatrix(); E.vm = b; E.vmVisible = true; E.render = (dt) => { E.time += dt; E.renderer.info.reset(); E.post.render(E.scene, E.camera, b, E.time); }; b.L.forge.intensity = 4; b.L.front.intensity = 1.6; b.L.fill.intensity = 0.8; b.armour(args.t ?? 9);
  if (args.pose === 'hold') { b.hold.add(b.shield.root); b.gunRoot.add(b.gun.root); b.arm('L', b.HOLD.L.p, b.HOLD.L.q); b.grip(b.HOLD.G.p, b.HOLD.G.q, b.HOLD.G.e); b.armR.hand('grip'); } else { b.arm('L', b.V([-0.17, -0.2, -0.72]), b.Q([52, 14, -16]), b.Q([-24, 0, 0])); b.arm('R', b.V([0.17, -0.2, -0.72]), b.Q([52, -14, 16]), b.Q([-24, 0, 0])); b.armL.hand('open'); b.armR.hand('open'); }
  return { update(dt) { b.armL.update(dt); b.armR.update(dt); b.shield.update(dt); b.gun.update(dt, E.time); } };
}
import { createDrop, height } from './drop.js';
/** a: { cam, look, hell, fov } */
export async function drop(args, E) {
  window.A = args;
  const d = createDrop(await loadTex(['canopy', 'lava', 'clouds', 'green', 'hell', 'satgreen', 'satcrater'])); window.h = height; const c = new THREE.Vector3(...(args.cam || [0, 150, -350])), pt = new THREE.Vector3(...(args.path || [0, 140, -350]));
  E.render = (dt) => { E.time += dt; E.renderer.info.reset(); E.post.p.rays = 0.35; E.post.render(d.scene, E.camera, null, E.time); }; const { G } = await import('../render/materials.js');
  return { update() { G.uTime.value = E.time; const k = E.camera; k.near = 0.5; k.far = 14000; k.fov = args.fov || 75; k.updateProjectionMatrix(); if (args.cam) c.set(...args.cam); k.position.copy(c); k.lookAt(...(args.look || [0, 60, -1100])); d.update(c, args.hell || 0, pt, 1); } };
}
