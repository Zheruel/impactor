// First person arms for the film: the game's own arms, gun and shield (src/weapons2), posed directly as a function of time instead of through springs.
import * as THREE from 'three';
import { createArm, HAND, FORE } from '../weapons2/hands.js';
import { createShield, ARM } from '../weapons2/shield.js';
import { createGun } from '../weapons2/gun.js';
import { GP, LP, HP, pose } from '../weapons2/poses.js';
import { TRIGGER_HAND } from '../weapons2/viewmodel.js';
import { LIVE } from '../weapons2/mats.js';
import { noise3, clamp, lerp } from '../core/util.js';
import { createLens } from './fxkit.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const POSE = {
  idle: LP.idle, low: pose([-0.3, -0.5, -0.36], [20, -20, 10]), block: LP.block, wall: pose([0.02, -0.2, -0.42], [14, -70, 82]), brace: pose([0.05, -0.215, -0.37], [16, -74, 86]), open: pose([-0.05, -0.3, -0.44], [10, -58, 70]),
  mud: pose([-0.19, -0.13, -0.5], [30, -10, 8], { h: [34, 0, 0] }), push: pose([-0.21, -0.25, -0.42], [52, -8, 6], { h: [24, 0, 0] }),
  gun: GP.idle, gunBack: GP.back, gunCharge: GP.charge, gunDown: GP.down, gunWind: pose([0.27, -0.27, -0.3], [16, 14, -34], { e: [0.46, -0.3, 0.05] }),
  hMud: pose([0.2, -0.1, -0.53], [30, 12, -10], { h: [36, 0, 0] }), hPush: pose([0.22, -0.25, -0.42], [52, 9, -6], { h: [24, 0, 0] }), hLow: HP.low, hOff: pose([0.4, -0.75, -0.2], [-30, 10, -20]), lOff: pose([-0.4, -0.75, -0.2], [-30, -10, 20]),
};
let rig = null;
/** Shared by the film and the landing. Building is cheap once the game has made its own viewmodel. */
export function getArms(E) {
  if (rig) return rig; const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.01, 20), root = new THREE.Group(); scene.add(root); scene.environment = E.env; scene.environmentIntensity = 0.4;
  const key = new THREE.DirectionalLight(0xc4d2ec, 1), fill = new THREE.DirectionalLight(0xaab6c8, 0.3), front = new THREE.PointLight(0xffa060, 0, 6, 1.4), hemi = new THREE.HemisphereLight(0x8796ad, 0x2a2420, 0.3); key.position.set(-0.6, 1.1, 0.2); fill.position.set(0.8, 0.3, 0.9); front.position.set(0, 0.05, -1.4); scene.add(key, fill, front, hemi);
  const armL = createArm('L'), armR = createArm('R'), gun = createGun(), shield = createShield(), gunRoot = new THREE.Group(), mount = new THREE.Group(), lens = createLens(); root.add(armL.root, armR.root, gunRoot); gunRoot.add(gun.root); armL.bones.fore.add(mount); mount.add(shield.root); scene.add(lens.mesh);
  mount.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(-1, 0, 0), new V3(0, 0, 1), new V3(0, 1, 0))); mount.position.set(ARM.x, -ARM.z, -ARM.elbow); scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
  const gripQ = new Q4(), gripP = new V3(), PALM = new V3(0, -0.0235, -0.064); { const g = new V3(...TRIGGER_HAND.axis).normalize().applyAxisAngle(new V3(1, 0, 0), TRIGGER_HAND.cock), u = new V3(0, g.z, -g.y), Y = new V3(1, 0, 0).multiplyScalar(Math.cos(TRIGGER_HAND.roll)).addScaledVector(u, Math.sin(TRIGGER_HAND.roll)), Z = g.clone().cross(Y); gripQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(g, Y, Z)); gripP.set(...TRIGGER_HAND.center).addScaledVector(Y, TRIGGER_HAND.side).sub(PALM.clone().applyQuaternion(gripQ)); }
  const p = new V3(), q = new Q4(), h = new Q4(), e = new V3(), hq = new Q4(), w = new V3(), ex = new V3(), ey = new V3(), ez = new V3(), fq = new Q4(), m = new THREE.Matrix4(), shL = new V3(-0.24, -0.34, 0.12), shR = new V3(0.26, -0.34, 0.14), eu = new THREE.Euler(), jq = new Q4(), UP = new V3(0, 1, 0);
  const mix = (a, b, k) => { p.lerpVectors(a.p, b.p, k); q.slerpQuaternions(a.q, b.q, k); e.lerpVectors(a.e, b.e, k); h.slerpQuaternions(a.h, b.h, k); };
  const jit = (t, s, a) => { p.x += noise3(t * 13, s) * a; p.y += noise3(t * 14, s + 3) * a; p.z += noise3(t * 11, s + 6) * a; q.multiply(jq.setFromEuler(eu.set(noise3(t * 12, s + 9) * a * 3, noise3(t * 10, s + 12) * a * 2, noise3(t * 13, s + 15) * a * 3))); };
  rig = { scene, camera, root, key, fill, front, hemi, lens, gun, shield, armL, armR, LIVE,
    /** Left arm between two poses. */
    left(a, b = a, k = 0, { t = 0, shake = 0, dx = 0, dy = 0, dz = 0, hand = 'bar', hand2 = hand } = {}) { mix(POSE[a], POSE[b], k); p.x += dx; p.y += dy + Math.sin(t * 1.3) * 0.004; p.z += dz; jit(t, 2, shake); armL.solve(p, q, hq.copy(q).multiply(h), shL); armL.blend(HAND[hand], HAND[hand2], k); armL.update(0, shake * 12); armL.root.visible = true; },
    /** Right hand with the gun. */
    right(a, b = a, k = 0, { t = 0, shake = 0, dx = 0, dy = 0, dz = 0 } = {}) { mix(POSE[a], POSE[b], k); p.x += dx; p.y += dy + Math.sin(t * 1.3 + 0.6) * 0.004; p.z += dz; jit(t, 31, shake); gunRoot.visible = true; gunRoot.position.copy(p); gunRoot.quaternion.copy(q); hq.copy(gripQ).premultiply(q); w.copy(gripP).applyQuaternion(q).add(p); ez.copy(e).sub(w).normalize(); ey.copy(UP).applyQuaternion(hq); ey.addScaledVector(ez, -ey.dot(ez)).normalize(); ex.crossVectors(ey, ez); fq.setFromRotationMatrix(m.makeBasis(ex, ey, ez)); armR.solve(w, fq, hq, shR); armR.blend(HAND.grip, HAND.grip, 0); armR.update(0, shake * 12); },
    /** Right hand empty. */
    bare(a, b = a, k = 0, { t = 0, shake = 0, dx = 0, dy = 0, dz = 0, hand = 'open', hand2 = hand } = {}) { mix(POSE[a], POSE[b], k); p.x += dx; p.y += dy; p.z += dz; jit(t, 31, shake); gunRoot.visible = false; armR.solve(p, q, hq.copy(q).multiply(h), shR); armR.blend(HAND[hand], HAND[hand2], k); armR.update(0, shake * 12); },
    blood(fresh, dry = fresh * 0.4) { LIVE.uFresh.value = clamp(fresh); LIVE.uDry.value = clamp(dry); }, wet(k) { LIVE.uWet.value = k; },
    frame(aspect, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0) { camera.aspect = aspect; camera.updateProjectionMatrix(); root.position.set(dx, dy, dz); root.rotation.set(rx, ry, rz); } };
  void FORE; void lerp; return rig;
}
