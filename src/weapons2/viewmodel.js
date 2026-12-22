// First-person arms, Gravemaker and Mawshield. Poses and timings live in poses.js; every motion runs through springs, with kicks layered on top, so actions overlap and interrupt without pops.
import * as THREE from 'three';
import { clamp, damp, lerp, rand, smoothstep } from '../core/util.js';
import { SUN_DIR, G as WORLD } from '../render/materials.js';
import { createArm, HAND, FORE } from './hands.js';
import { createShield, ARM } from './shield.js';
import { createGun, GUN } from './gun.js';
import { createFlash, createSmoke, createSparks, createShells } from './fx.js';
import { PoseSpring, Kick, Spring1 } from './springs.js';
import { LIVE, C, gear } from './mats.js';
import { Assembly, loft } from './hard.js';
import { noise3 } from '../core/util.js';
import { GP, LP, HP, LT, RT, FIN, TIMING, pose } from './poses.js';
export { createShieldProp } from './shield.js';
const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
export const TRIGGER_HAND = { roll: 0.45, side: 0.0205, center: [0.0, -0.046, 0.004], axis: [0, -0.9, 0.43], cock: 0.24 }; // how far the hand sits round the back of the grip, palm distance, grip centre in gun space
const LEVER = { f: [[0.3, 0.7, 0.4, 0.08], [0.62, 0.92, 0.55, 0.01], [0.66, 0.92, 0.55, -0.01], [0.72, 0.9, 0.5, -0.04]], t: [0.2, 0.5, 0.1, 0.35, 0.4] };
/** What the trigger finger does on its own. */
const TRIG = [0.34, 0.8, 0.42, 0.12], PULL = [0.38, 1.08, 0.62, 0.1];

/** Lever angle over the cycle: [time, 0 shut .. 1 open]. OPEN is the last round, the breech stays back. */
const CYCLE = [[TIMING.leverAt, 0], [0.225, 0.1], [0.295, 1.05], [0.32, 0.97], [0.385, 1], [0.415, 0.93], [TIMING.leverShut - 0.006, 0]], OPEN = [[TIMING.leverAt, 0], [0.225, 0.1], [0.295, 1.05], [0.32, 0.97], [0.45, 1], [0.6, 0.62]];
const curve = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return lerp(k[i - 1][1], k[i][1], u * u * (3 - 2 * u)); } return k[k.length - 1][1]; };

export function createViewmodel(E) {
  const scene = E.vm.scene, cam = E.vm.camera, rig = new THREE.Group(), R3 = E.renderer; scene.add(rig); rig.name = 'viewmodel';
  // ---- light: the storm sky turned with the player's head, the cold key where it stands in the world, a weak bounce from the ground
  const hemi = new THREE.HemisphereLight(0x8796ad, 0x2a2420, 0.35), key = new THREE.DirectionalLight(0xc4d2ec, 2.6), fill = new THREE.DirectionalLight(0xaab6c8, 0.55), flashL = new THREE.PointLight(0xffa050, 0, 6, 1.7), extL = new THREE.PointLight(0xffffff, 0, 5, 1.5), amb = { c: new THREE.Color(1, 1, 1), k: 1, key: 1, tc: new THREE.Color(1, 1, 1), tk: 1, tkey: 1 }, hemi0 = hemi.color.clone(), key0 = key.color.clone(), fill0 = fill.color.clone();
  fill.position.set(-0.5, 0.9, 0.8); extL.position.set(0, 0.2, -0.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); { const c = key.shadow.camera; c.left = c.bottom = -0.62; c.right = c.top = 0.62; c.near = 0.2; c.far = 3; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.0012; key.shadow.radius = 2.2; key.shadow.autoUpdate = false; c.layers.set(1); } scene.add(hemi, key, key.target, fill, flashL, extL); key.target.position.set(0, -0.16, -0.55); if (E.env) scene.environment = E.env;
    // ---- parts
  const armL = createArm('L'), armR = createArm('R'), gun = createGun(), shield = createShield(), gunRoot = new THREE.Group(), mount = new THREE.Group(), hold = new THREE.Group(); rig.add(armL.root, armR.root, gunRoot); gunRoot.add(gun.root); armL.bones.fore.add(mount); mount.add(hold); hold.add(shield.root);
  mount.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(-1, 0, 0), new V3(0, 0, 1), new V3(0, 1, 0))); mount.position.set(ARM.x, -ARM.z, -ARM.elbow);
  const flash = createFlash(), smoke = createSmoke(), sparks = createSparks(), shells = createShells(rig, { metal: gear('metal', { blood: [0, 0, 0, 0, 0.4] }), leather: gear('leather', { blood: [0, 0, 0, 0, 0.4] }) }, C); gun.muzzle.add(flash.root); scene.add(smoke.root, sparks.root); armL.bones.hand.add(shells.held); { const w = -FORE; shells.held.position.set(0.034, -0.049, w - 0.112 - w); shells.held.rotation.set(0.12, -0.35, 0); }
  const horn = hornPiece(); horn.visible = false; armR.bones.hand.add(horn);
  // ---- hand on the grip, in gun space
  const gripQ = new Q4(), gripP = new V3(), PALM = new V3(0, -0.0235, -0.064); { const g = new V3(...TRIGGER_HAND.axis).normalize().applyAxisAngle(new V3(1, 0, 0), TRIGGER_HAND.cock), u = new V3(0, g.z, -g.y), Y = new V3(1, 0, 0).multiplyScalar(Math.cos(TRIGGER_HAND.roll)).addScaledVector(u, Math.sin(TRIGGER_HAND.roll)), Z = g.clone().cross(Y); gripQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(g, Y, Z)); gripP.set(...TRIGGER_HAND.center).addScaledVector(Y, TRIGGER_HAND.side).sub(PALM.clone().applyQuaternion(gripQ)); }
  // ---- state
  const S = () => ({ s: new PoseSpring(), track: null, t: 0, w: 14, z: 0.7, base: pose([0, 0, 0], [0, 0, 0]), flex: new Q4(), elbow: new V3(0.32, -0.36, 0.0) }), L = S(), R = S(), F = S(); L.s.set(LP.idle.p, LP.idle.q); R.s.set(GP.down.p, GP.down.q); F.s.set(HP.low.p, HP.low.q);
  const bw = { block: 0, charge: 0, sprint: 0, out: 0, air: 0, wall: 0, empty: 0 }, kP = new Kick(17, 0.36), kR = new Kick(15, 0.34), kPL = new Kick(17, 0.42), kRL = new Kick(16, 0.4), kArm = new Kick(11, 0.4), body = new Kick(12, 0.5), bodyR = new Kick(11, 0.45), sway = new Kick(12, 0.62), lag = new Kick(8.5, 0.5), lev = new Spring1(46, 0.5), ham = new Spring1(60, 0.45), gate = new Spring1(40, 0.6), buckle = new Spring1(34, 0.3), ring = new Spring1(15, 0.12);
  let time = 0, shotT = 9, rounds = 6, last = false, fast = 1, ejected = true, clackA = true, clackB = true, rackT = 9, smokeT = 9, thrown = false, thT = 9, caT = 9, fin = null, finT = 0, finHand = 0, gunFree = 0, stepPh = 0, walkW = 0, breath = 0, landSum = 0, lastLand = 0, flashI = 0, extI = 0, idleT = 0, nextInspect = 16, inspT = 9, trig = 0, squeeze = 0, slamT = 9, meleeT = 9, finIdx = 0, finHL = 0, finHR = 0, dryT = 9;
  const rel = { on: false, n: 0, k: 0, t: 0, phase: 0, done: 0 }; // 1 raise, 2 feeding, 3 close
  const v1 = new V3(), v2 = new V3(), v3 = new V3(), q1 = new Q4(), q2 = new Q4(), q3 = new Q4(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), gunP = new V3(), gunQ = new Q4(), handQ = new Q4(), wrist = new V3(), foreQ = new Q4(), ex = new V3(), ey = new V3(), ez = new V3(), shL = new V3(-0.24, -0.34, 0.12), shR = new V3(0.26, -0.34, 0.14), UP = new V3(0, 1, 0), up = new V3(0, 1, 0), fwd = new V3(0, 0, -1), qPrev = new Q4(), pPrev = new V3(), dQ = new Q4(), dP = new V3(), tmpPose = pose([0, 0, 0], [0, 0, 0]), tiny = new THREE.WebGLRenderTarget(1, 1), blind = new THREE.PerspectiveCamera(), shape = JSON.parse(JSON.stringify(HAND.grip)); let haveCam = false; blind.layers.set(5);
  const pend = { t: 9, at: 0, n: 0, sp: 0, k: 0, y: 0.17 };
  const play = (A, track) => { A.track = track; A.t = 0; }, mix = (o, to, w) => { if (w <= 0.0005) return; o.p.lerp(to.p, w); o.q.slerp(to.q, w); o.e.lerp(to.e, w); o.h.slerp(to.h, w); }, copy = (o, a) => { o.p.copy(a.p); o.q.copy(a.q); o.e.copy(a.e); o.h.copy(a.h); };
  const drive = (A, dt) => { let tgt = A.base; if (A.track) { A.t += dt * (A === R ? fast : 1); let k = A.track[0]; for (let i = 0; i < A.track.length; i++) if (A.track[i][0] <= A.t) k = A.track[i]; tgt = k[1] || A.base; A.w = k[2] * (A === R ? Math.sqrt(fast) : 1); A.z = k[3]; if (k === A.track[A.track.length - 1] && A.t > k[0] + 0.5) A.track = null; } else { A.w = damp(A.w, 13, 5, dt); A.z = damp(A.z, 0.75, 6, dt); } A.s.step(dt, tgt.p, tgt.q, A.w, A.z); return tgt; };
  const toRig = (v) => rig.worldToLocal(v), muzzleAt = (o) => gun.muzzle.getWorldPosition(o), pending = (at, n, sp, k = 0) => { pend.t = 0; pend.at = at; pend.n = n; pend.sp = sp; pend.k = k; pend.y = 0.17; }, active = () => { idleT = 0; if (inspT < 9) { inspT = 9; if (R.track === RT.inspect) R.track = null; if (L.track === LT.look) L.track = null; } };
  LT.look = [[0, LP.aside, 8, 0.9], [2.5, null, 9, 0.8]];

  /** The shot itself: gas, light, sparks, smoke. power scales the violence. */
  function blast(power = 1) {
    gun.root.updateWorldMatrix(true, false); muzzleAt(v1); v2.set(0, 0, -1).applyQuaternion(gunRoot.getWorldQuaternion(q1)); flash.fire(0.92 + power * 0.1); flashI = 9 * power; flashL.color.setRGB(1, 0.56, 0.24); smokeT = 0; v3.copy(v2).addScaledVector(up, 0.12); sparks.burst(v1, v3, (30 * power) | 0, 5.2, 0.34, 0.34, 0.0026); sparks.burst(v1, v3, 10, 2.2, 0.75, 0.7, 0.003);
    for (let i = 0; i < 7; i++) { const s = 0.08 + i * 0.055; v3.copy(v1).addScaledVector(v2, s); smoke.puff(v3, v2.x * (2.4 - i * 0.12) + rand(-0.3, 0.3), v2.y * 2.2 + rand(-0.18, 0.4), v2.z * (2.4 - i * 0.14) + rand(-0.2, 0.2), rand(0.15, 0.24), rand(0.8, 1.8), rand(0.45, 0.65), rand(1.8, 3), 0.1); }
    for (let i = 0; i < 2; i++) smoke.puff(v1, v2.x * 0.3 + (i ? 0.5 : -0.5), v2.y * 0.3 + 0.12, v2.z * 0.3, 0.05, 0.5, 0.4, 3.4, 0.6);
    LIVE.uFresh.value = Math.max(0, LIVE.uFresh.value - 0.004);
  }
  function recoil(k = 1) {
    // The gun drives straight back into the wrist, then the muzzle climbs; the arm follows a beat later, the shoulders last.
    kP.kick(rand(-0.12, 0.2) * k, 0.62 * k, 3.5 * k); kR.kick(5.6 * k, rand(-0.7, 0.2) * k, rand(0.8, 1.7) * k); kArm.kick(0.15 * k, 0.35 * k, 1.5 * k); body.kick(0.05 * k, 0.12 * k, 0.72 * k); bodyR.kick(0.75 * k, rand(-0.2, 0.2) * k, -0.45 * k); kPL.kick(-0.2 * k, -0.45 * k, 1.05 * k); kRL.kick(-1.4 * k, 0.8 * k, 1.5 * k); buckle.v += 1.6 * k; ring.v += 26 * k; squeeze = 1;
  }
  const vm = {
    timing: TIMING, rig, gun, shield, arms: { L: armL, R: armR }, poses: { GP, LP, HP }, get weapon() { return 'gravemaker'; }, get reloading() { return rel.on; }, get rounds() { return rounds; }, set rounds(n) { rounds = n; }, get busy() { return !!fin; },
    /** Kept for the old call sites: there is only one gun. Brings it up from below. */
    switchTo() { fin = null; finHand = 0; rel.on = false; rel.phase = 0; shotT = 9; thrown = false; R.track = null; R.s.set(GP.down.p, GP.down.q); kR.kick(1.2, 0, 0.8); return TIMING.switchTotal; },
    fire() { active(); if (rel.on) vm.cancelReload(); fin || play(R, rounds <= 1 ? RT.fireLast : RT.fire); fast = 1; last = rounds <= 1 && !fin; rounds = Math.max(0, rounds - 1); shotT = 0; ejected = clackA = clackB = false; trig = 1; ham.t = 0; ham.x = 0; ham.v = 0; blast(1); recoil(1); },
    /** Hammer falls on nothing. */
    dryFire() { active(); trig = 1; dryT = 0; kR.kick(-0.35, 0, 0.2); kP.kick(0, -0.05, -0.12); },
    /** Load n shells by hand. Returns the full duration. Shell i seats at reloadStart + i * reloadEach + reloadInsert. */
    reload(n = 1) { active(); n = Math.max(1, Math.min(6, n | 0)); Object.assign(rel, { on: true, n, k: 0, t: 0, phase: 1, done: 0, wasEmpty: rounds === 0 }); R.track = null; return TIMING.reloadStart + n * TIMING.reloadEach + TIMING.reloadEnd; },
    /** Stop loading now. Shells already seated stay. Returns seconds until the gun can fire. */
    cancelReload() { if (!rel.on) return 0; if (rel.phase === 3 && rel.t > 0.2) { return Math.max(0, TIMING.reloadEnd - rel.t); } const needRack = rel.wasEmpty && rel.done > 0; rel.phase = 0; rel.on = false; shells.held.visible = false; if (needRack) { rackT = 0; clackA = clackB = false; fast = 1.7; play(R, RT.rack); } return needRack ? TIMING.reloadCancel + 0.12 : TIMING.reloadCancel; },
    parry(perfect = false) { active(); if (rel.on) vm.cancelReload(); play(L, perfect ? LT.parryBig : LT.parry); fast = 1; play(R, RT.shove); L.s.v.add(v1.set(0.7, 1.2, -2)); body.kick(0.05, 0.05, perfect ? -1.15 : -0.8); bodyR.kick(perfect ? -0.55 : -0.35, -0.5, -0.6); pending(TIMING.parryPeak, perfect ? 34 : 18, perfect ? 3.6 : 2.6, perfect ? 1.25 : 0.8); },
    blockHit() { active(); kPL.kick(rand(-0.3, 0.1), rand(-0.3, 0.12), 2.3); kRL.kick(rand(-2.6, -1), rand(-1.4, 1.4), rand(1, 3)); body.kick(rand(-0.08, 0.08), -0.12, 0.55); bodyR.kick(0.35, rand(-0.3, 0.3), rand(-0.5, 0.5)); buckle.v += 6; ring.v += 14; pending(0, 16, 2.6); },
    throwShield() { active(); if (rel.on) vm.cancelReload(); play(L, LT.throw); fast = 1; play(R, RT.brace); thrown = true; thT = 0; caT = 9; body.kick(-0.1, 0, 0.2); },
    catchShield() { thrown = false; thT = 9; caT = 0; play(L, LT.catch); kPL.kick(-0.4, -0.5, 1.8); kRL.kick(-1.4, 1.6, 2.8); body.kick(-0.18, -0.12, 0.6); bodyR.kick(0.3, 0.4, 0.7); buckle.v += 5; pending(0.03, 10, 1.7); },
    /** 0 shield hook, 1 stock and hammer across the face, 2 shield edge from above. */
    melee(i = 0) { active(); if (rel.on) vm.cancelReload(); meleeT = 0; const k = ((i % 3) + 3) % 3; fast = 1; if (k === 1) { play(R, RT.butt); play(L, LT.aside); bodyR.kick(0, 1.2, 0.7); } else { play(L, k ? LT.hammer : LT.hook); play(R, RT.brace); bodyR.kick(k ? -1 : 0, k ? 0 : -1.2, k ? 0.2 : -0.6); } body.kick(0, k === 2 ? 0.2 : 0, 0.2); },
    chargeStart() { active(); if (rel.on) vm.cancelReload(); play(L, LT.chargeStart); play(R, RT.brace); body.kick(0, -0.3, 0.4); buckle.v += 3; },
    chargeHit() { play(L, LT.chargeHit); L.s.v.z -= 2; body.kick(0, 0.15, -1.1); bodyR.kick(-0.9, 0.25, 0.7); kP.kick(0.2, -0.3, -1.3); kR.kick(-3, 1, -2); buckle.v += 8; pending(0.04, 26, 3.2, 1); },
    slam() { active(); slamT = 0; play(L, LT.slam); play(R, RT.slam); body.kick(0, 0.3, 0.25); },
    /** Look the gun over. Also starts by itself after a while without input. */
    inspect() { if (fin || rel.on) return 0; active(); inspT = 0; play(R, RT.inspect); play(L, LT.look); return TIMING.inspect; },
    /** kind: thrall raptor spitter warhorn anky behemoth. variant 0 or 1. Returns the duration; beats at 0.18, 0.5 and 0.72 of it. */
    finisher(kind, variant = 0) { const f = FIN[kind] || FIN.thrall; active(); if (rel.on) vm.cancelReload(); fin = f.v[variant % 2]; fin.dur = f.dur; finT = 0; finIdx = finHL = finHR = 0; finHand = fin.free ? 1 : 0; shotT = rackT = 9; ejected = clackA = clackB = true; lev.t = 0; L.track = R.track = null; copyKey(L, 'L', L.s); copyKey(R, 'R', R.s); if (fin.free) { F.s.p.copy(wrist); F.s.q.copy(foreQ); F.s.v.set(0, 0, 0); F.s.o.set(0, 0, 0); copyKey(F, 'R', F.s); } return f.dur; },
    /** Wet the hands, gun and shield. k 0..1 is added. */
    blood(k = 0.3) { LIVE.uFresh.value = Math.min(1, LIVE.uFresh.value + k); LIVE.uDry.value = Math.min(1, LIVE.uDry.value + k * 0.12); }, clean() { LIVE.uFresh.value = LIVE.uDry.value = 0; },
    muzzle: (o) => muzzleAt(o), light(color, intensity = 8) { extL.color.set(color); extI = Math.max(extI, Math.min(intensity * 0.16, 2.6)); },
    /** Ambient of the place: colour tints sky light, k scales it (1 = open storm, 0.25 = crypt). keyK scales the cold key (0 indoors). */
    setAmbient(color, k = 1, keyK = k) { amb.tc.set(color ?? 0xffffff); amb.tk = k; amb.tkey = keyK; }, update,
  };
  const start = { L: pose([0, 0, 0], [0, 0, 0]), R: pose([0, 0, 0], [0, 0, 0]), F: pose([0, 0, 0], [0, 0, 0]) }; function copyKey(A, _k, s) { const o = A === L ? start.L : A === R ? start.R : start.F; o.p.copy(s.p); o.q.copy(s.q); o.e.copy(R.elbow); o.h.copy(A.flex); }
  /** Sample a finisher track. */
  function sample(track, from, rest, t, out) { let a = from, ta = 0; for (let i = 0; i < track.length; i++) { const k = track[i], b = k[1] || rest; if (t <= k[0] || i === track.length - 1) { let u = clamp((t - ta) / Math.max(k[0] - ta, 1e-4)); u = k[2] === 'hit' ? u ** 2.3 : k[2] === 'out' ? 1 - (1 - u) ** 2.4 : u * u * (3 - 2 * u); out.p.lerpVectors(a.p, b.p, u); out.q.slerpQuaternions(a.q, b.q, u); out.e.lerpVectors(a.e, b.e, u); out.h.slerpQuaternions(a.h, b.h, u); return; } a = b; ta = k[0]; } }
  const EV = { blood: (k) => vm.blood(k * 0.75), spark: (k) => { shield.root.getWorldPosition(v1); v1.z -= 0.16; sparks.burst(v1, v2.set(0, 0.4, 0.5), 30 * k, 3, 0.9, 0.4); kPL.kick(0, -0.2, 1.6 * k); buckle.v += 7 * k; body.kick(0, -0.2 * k, 0.6 * k); }, thud: (k) => { body.kick(0, -0.15 * k, -0.35 * k); bodyR.kick(-0.3 * k, 0, 0.3 * k); buckle.v += 3 * k; }, bone: (k) => { body.kick(rand(-0.1, 0.1), -0.2 * k, -0.4 * k); bodyR.kick(-0.4 * k, rand(-0.4, 0.4) * k, rand(-0.6, 0.6) * k); kPL.kick(0, 0, 0.7 * k); }, shot: (k) => { trig = 1; ham.x = ham.t = 0; blast(k); recoil(0.85 * k); rounds = Math.max(0, rounds - 1); }, lever: () => { rackT = 0; ejected = clackA = clackB = false; fast = 1; }, horn1: () => { horn.visible = true; }, horn0: () => { horn.visible = false; } };

  function mood(dt) {
    const k = 1 - Math.exp(-3 * dt); amb.c.lerp(amb.tc, k); amb.k += (amb.tk - amb.k) * k; amb.key += (amb.tkey - amb.key) * k; if (E.env && scene.environment !== E.env) scene.environment = E.env; scene.environmentIntensity = 0.62 * amb.k; hemi.color.copy(hemi0).multiply(amb.c); hemi.intensity = 0.4 * amb.k; key.color.copy(key0).lerp(v3c.copy(key0).multiply(amb.c), 0.4); key.intensity = 2.6 * amb.key; fill.color.copy(fill0).multiply(amb.c); fill.intensity = 0.55 * (0.35 + 0.65 * amb.k);
    const q = E.camera.getWorldQuaternion(q1), p = E.camera.getWorldPosition(v1); q2.copy(q).invert(); scene.environmentRotation.setFromQuaternion(q2); key.position.copy(SUN_DIR).applyQuaternion(q2).multiplyScalar(1.4).add(key.target.position); up.copy(UP).applyQuaternion(q2);
    // camera motion since the last frame, seen from the camera: keeps smoke, sparks and shells in the world
    if (!haveCam || p.distanceToSquared(pPrev) > 4) { haveCam = true; dQ.identity(); dP.set(0, 0, 0); } else { dQ.copy(q2).multiply(qPrev); dP.copy(pPrev).sub(p).applyQuaternion(q2); } qPrev.copy(q); pPrev.copy(p); smoke.up.copy(up); sparks.up.copy(up); shells.up.copy(up); smoke.drift(dQ, dP); sparks.drift(dQ, dP); shells.drift(dQ, dP);
    const su = smoke.u; su.uKey.value.copy(key.position).sub(key.target.position).normalize(); su.uKeyC.value.setRGB(0.42, 0.46, 0.53).multiplyScalar(amb.key); su.uAmbC.value.setRGB(0.1, 0.106, 0.118).multiply(amb.c).multiplyScalar(0.3 + 0.7 * amb.k);
  } const v3c = new THREE.Color();

  /** Reaching far, the upper arm hangs down and out of view instead of filling the frame. */
  const shO = new V3(), shoulder = (base, w, sd) => { const k = smoothstep(0.42, 0.72, -w.z); return shO.set(base.x + sd * 0.14 * k, base.y - 0.5 * k, base.z - 0.3 * k); };
  function update(dt, s) {
    dt = Math.min(dt, 0.05); time += dt; mood(dt); const speed = s.speed || 0, hp = s.health ?? 1, blocking = s.blocking || 0, charging = s.charging || 0, sprint = s.sprint || 0, air = s.grounded === false ? 1 : 0; if (typeof s.rounds === 'number' && !rel.on && shotT > 0.1) rounds = s.rounds;
    if (blocking > 0.3 || charging > 0.3 || speed > 0.5 || air || Math.abs(s.lookDX || 0) + Math.abs(s.lookDY || 0) > 0.004) active(); idleT += dt; if (idleT > nextInspect && !fin && !rel.on && shotT > 3) { vm.inspect(); nextInspect = rand(18, 30); } inspT += dt;
    // --- finisher clock
    let ft = 0; if (fin) { finT += dt; ft = finT / fin.dur; while (finIdx < fin.ev.length && ft >= fin.ev[finIdx][0]) { const ev = fin.ev[finIdx++]; EV[ev[1]](ev[2]); } if (ft >= 1) { fin = null; finHand = 0; horn.visible = false; L.w = R.w = 15; } }
    // --- resting poses
    const out = thrown ? thT >= TIMING.throwRelease : !!(s.shieldOut && caT > 0.3); bw.block = damp(bw.block, out || fin ? 0 : blocking, 24, dt); bw.charge = damp(bw.charge, charging, 22, dt); bw.sprint = damp(bw.sprint, sprint * (1 - Math.max(blocking, charging)) * (rel.on || shotT < 0.6 ? 0 : 1), 8, dt); bw.out = damp(bw.out, out ? 1 : 0, 18, dt); bw.air = damp(bw.air, air, 7, dt); bw.wall = damp(bw.wall, (s.wall || 0) * (rel.on || fin ? 0 : 1), 11, dt); bw.empty = damp(bw.empty, rounds === 0 && !rel.on && !fin && shotT > 0.45 ? 1 : 0, 9, dt);
    const lb = L.base; copy(lb, LP.idle); mix(lb, LP.air, bw.air); mix(lb, LP.sprint, bw.sprint); mix(lb, LP.out, bw.out); mix(lb, LP.block, bw.block); mix(lb, LP.charge, bw.charge);
    const rb = R.base; copy(rb, GP.idle); mix(rb, GP.air, bw.air); mix(rb, GP.empty, bw.empty); mix(rb, GP.sprint, bw.sprint); mix(rb, GP.block, bw.block * 0.85); mix(rb, GP.charge, bw.charge); mix(rb, GP.wall, bw.wall);
    // --- reload
    gate.t = 0; if (rel.on) reloadStep(dt); else if (shells.held.visible) shells.held.visible = false;
    if (!L.track && !rel.on && !fin && (blocking > 0.5 || charging > 0.5)) { L.w = 28; L.z = 0.6; }
    if (fin) { sample(fin.L, start.L, lb, ft, tmpPose); L.s.step(dt, tmpPose.p, tmpPose.q, 62, 0.72); L.flex.slerp(tmpPose.h, 1 - Math.exp(-26 * dt)); const free = fin.free; if (free) { finHand = ft > free[0] && ft < free[1] ? 1 : 0; sample(fin.R, start.F, HP.low, ft, tmpPose); F.s.step(dt, tmpPose.p, tmpPose.q, 62, 0.72); F.flex.slerp(tmpPose.h, 1 - Math.exp(-26 * dt)); R.s.step(dt, finHand ? GP.down.p : rb.p, finHand ? GP.down.q : rb.q, finHand ? 13 : 17, 0.8); } else { sample(fin.R, start.R, rb, ft, tmpPose); R.s.step(dt, tmpPose.p, tmpPose.q, 58, 0.72); R.elbow.lerp(tmpPose.e, 1 - Math.exp(-20 * dt)); } }
    else { const lt = drive(L, dt), rt = drive(R, dt); L.flex.slerp(lt.h, 1 - Math.exp(-24 * dt)); R.elbow.lerp(rt.e, 1 - Math.exp(-20 * dt)); }
    gunFree = damp(gunFree, finHand, finHand ? 26 : 15, dt);
    // --- lever, bolt and hammer after a shot
    shotT += dt; rackT += dt; dryT += dt; meleeT += dt; slamT += dt; let l = 0; const cyc = shotT < 0.8 ? shotT : rackT < 0.42 ? rackT * fast * 0.95 + TIMING.leverAt : 9;
    if (cyc < 0.8) { l = curve(cyc, last && shotT < 0.8 ? OPEN : CYCLE);
      if (!clackA && cyc >= 0.295) { clackA = true; kR.kick(-1.5, 0.3, 0.9); kP.kick(0, -0.28, -0.4); kArm.kick(0, -0.3, -0.3); body.kick(0, -0.1, -0.08); ham.t = 1; ham.v += 14; ring.v += 10; } if (!ejected && cyc >= TIMING.shellAt) { ejected = true; ejectShell(); }
      if (!clackB && cyc >= TIMING.leverShut && !(last && shotT < 0.8)) { clackB = true; kR.kick(-1.7, -0.2, -1.1); kP.kick(0, -0.1, -0.7); kArm.kick(0, -0.45, -0.25); body.kick(0, -0.22, -0.12); bodyR.kick(-0.35, 0, 0.12); ring.v -= 14; squeeze = 0.6; } }
    else if (rounds === 0 && !fin && !rel.on) l = 0.62; else if (rel.on && rel.wasEmpty && rel.phase < 3) l = 0.62; lev.t = l; if (cyc < 0.8) { lev.x = l; lev.v = 0; } else lev.step(dt); const lx = cyc < 0.8 ? l : lev.x;
    if (shotT > 0.6 && rackT > 0.5) { ham.t = rounds === 0 ? 1 : 0.92; if (dryT < 0.3) { ham.t = dryT < 0.16 ? 0 : 1; } } ham.step(dt); trig = damp(trig, 0, dryT < 0.1 || shotT < 0.09 ? 0 : 16, dt); gate.step(dt); gun.set(lx, clamp(ham.x, -0.05, 1.15), clamp(gate.x, 0, 1.1), trig);
    // --- body: breath, stride, landing, look sway
    const moving = air ? 0 : clamp(speed / 7); walkW = damp(walkW, moving, 7, dt); const o = stepPh; stepPh += dt * speed * (1.02 - 0.1 * sprint); if (moving > 0.15 && Math.floor(stepPh / Math.PI) !== Math.floor(o / Math.PI)) { const sd = Math.floor(stepPh / Math.PI) % 2 ? 1 : -1; body.kick(sd * 0.03 * moving, -(0.11 + 0.12 * sprint) * moving, 0); bodyR.kick(-0.08 * moving, 0, sd * (0.12 + 0.16 * sprint) * moving); ring.v += sd * 5; buckle.v += 0.5 * moving; }
    const land = Math.max(0, s.landImpact || 0); if (land < 0.004) landSum = 0; if (land > lastLand) { const k = Math.min((land - lastLand) * 3.5, 1 - landSum); landSum += k; body.kick(0, -1.15 * k, 0.12 * k); bodyR.kick(-0.9 * k, 0, 0.2 * k); kR.kick(-2 * k, 0, 0.9 * k); kRL.kick(-1.8 * k, 0, -1.4 * k); ring.v += 16 * k; buckle.v += 3 * k; } lastLand = land;
    const still = 1 - walkW * 0.75, tired = 1 + (1 - hp) * 1.3; breath += dt * (1.25 + (1 - hp) * 1.8); const br = Math.sin(breath) * 0.0034 * still * tired, sn = Math.sin(stepPh), cs = Math.cos(stepPh), A = walkW * (1 + sprint * 0.9), ax = noise3(time * 0.55, 1.7, 0) * 0.0045 * still * tired, ay = noise3(time * 0.48, 7.1, 0) * 0.004 * still * tired;
    const rx = clamp((s.lookDX || 0) / Math.max(dt, 0.004), -9, 9), ry = clamp((s.lookDY || 0) / Math.max(dt, 0.004), -7, 7); sway.step(dt, rx * -0.0075, ry * 0.0065, 0); lag.step(dt, rx * -0.013, ry * 0.011, 0); body.step(dt); bodyR.step(dt); kP.step(dt); kR.step(dt); kPL.step(dt); kRL.step(dt); kArm.step(dt);
    rig.position.set(body.x.x + cs * 0.0062 * A + sway.x.x * 0.5, body.x.y + br - Math.abs(sn) * 0.0074 * A + sway.x.y * 0.5 + bw.air * 0.006, body.x.z + sn * sn * 0.004 * A); rig.rotation.set(bodyR.x.x * 0.3 + sway.x.y * 0.55, bodyR.x.y * 0.3 + sway.x.x * 0.6, bodyR.x.z * 0.28 + sway.x.x * 0.7 + cs * 0.01 * A); rig.updateMatrix();
    // --- gun and right arm
    gunP.copy(R.s.p).add(kP.x); gunP.x += lag.x.x * 0.35 + cs * 0.0035 * A; gunP.y += br * 0.6 + Math.sin(stepPh * 2 + 0.6) * 0.0042 * A; gunP.z += Math.sin(stepPh + 0.5) * 0.011 * A * (0.5 + sprint); gunQ.setFromEuler(e1.set(kR.x.x + lag.x.y * 1.25 + ay * 2 + Math.sin(breath - 0.6) * 0.005 * still, kR.x.y + lag.x.x * 1.25 + ax * 2, kR.x.z + lag.x.x * 0.8 + cs * 0.018 * A)).multiply(R.s.q); gunRoot.position.copy(gunP); gunRoot.quaternion.copy(gunQ); gunRoot.visible = gunFree < 0.985 || !fin;
    // hand: rides the lever a little, opens as the claw swings out
    const hl = clamp(lx, 0, 1.05); q1.setFromAxisAngle(ex.set(1, 0, 0), hl * 0.3); handQ.copy(gripQ).premultiply(q1); wrist.copy(gripP).applyQuaternion(q1); wrist.y -= hl * 0.006; wrist.z -= hl * 0.012; handQ.premultiply(gunQ); wrist.applyQuaternion(gunQ).add(gunP);
    if (gunFree > 0.001) { v2.copy(F.s.p); wrist.lerp(v2, smoothstep(0, 1, gunFree)); q2.copy(F.s.q).multiply(F.flex); handQ.slerp(q2, smoothstep(0, 1, gunFree)); }
    ez.copy(R.elbow).addScaledVector(kArm.x, 0.05).add(kArm.x).sub(wrist).normalize(); ey.copy(UP).applyQuaternion(handQ); ey.addScaledVector(ez, -ey.dot(ez)).normalize(); ex.crossVectors(ey, ez); foreQ.setFromRotationMatrix(m1.makeBasis(ex, ey, ez)); if (gunFree > 0.001) foreQ.slerp(F.s.q, smoothstep(0, 1, gunFree)); armR.solve(wrist, foreQ, handQ, shoulder(shR, wrist, 1));
    const gw = 1 - clamp(gunFree * 1.6 - 0.3); if (gw > 0.5) { const A0 = HAND.grip, B0 = LEVER; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) shape.f[i][j] = lerp(A0.f[i][j], B0.f[i][j], hl); for (let j = 0; j < 5; j++) shape.t[j] = lerp(A0.t[j], B0.t[j], hl * 0.6); for (let j = 0; j < 4; j++) shape.f[0][j] = lerp(lerp(TRIG[j], PULL[j], clamp(trig)), B0.f[0][j], hl); armR.pose(shape, fin ? 26 : 60); } else if (fin?.hr) { let n = fin.hr[0][1]; for (let i = 0; i < fin.hr.length; i++) if (ft >= fin.hr[i][0]) n = fin.hr[i][1]; armR.pose(n, 34); } squeeze = damp(squeeze, 0, 7, dt); armR.update(dt, squeeze + (1 - hp) * 0.3);
    // --- left arm and shield
    v3.copy(L.s.p).add(kPL.x); v3.x += lag.x.x * 0.3 - cs * 0.004 * A; v3.y += br + Math.sin(stepPh * 2 - 0.5) * 0.0045 * A; v3.z -= Math.sin(stepPh + 0.2) * 0.013 * A * (0.5 + sprint); q2.setFromEuler(e1.set(kRL.x.x * 0.55 + lag.x.y * 0.7 + Math.sin(breath - 1) * 0.006 * still, kRL.x.y * 0.55 + lag.x.x * 0.7, kRL.x.z * 0.55 - cs * 0.014 * A)).multiply(L.s.q); q3.copy(q2).multiply(L.flex); armL.solve(v3, q2, q3, shoulder(shL, v3, -1));
    thT += dt; caT += dt; if (thrown && thT > 0.7 && s.shieldOut === false) thrown = false; mount.visible = !out; if (fin?.hl) { let n = fin.hl[0][1]; for (let i = 0; i < fin.hl.length; i++) if (ft >= fin.hl[i][0]) n = fin.hl[i][1]; armL.pose(n, 34); } else if (!rel.on) { if (thrown) armL.pose(thT > 0.095 ? (thT > 0.5 ? 'relax' : 'open') : 'bar', thT > 0.5 ? 7 : 45); else if (out) armL.pose('relax', 8); else armL.pose('bar', caT < 0.3 ? 40 : 18); } armL.update(dt, clamp(bw.block * 0.7 + Math.abs(buckle.x) * 3));
    buckle.step(dt); ring.step(dt); hold.position.z = clamp(buckle.x * 0.04, -0.015, 0.02); hold.rotation.set(buckle.x * 0.1, buckle.x * 0.07, 0);
    // --- impacts that land a moment after the call
    if (slamT < 1 && slamT - dt < TIMING.slamHit && slamT >= TIMING.slamHit) { body.kick(0, -0.9, 0.3); bodyR.kick(-1, rand(-0.2, 0.2), rand(-0.6, 0.6)); buckle.v += 8; pending(0, 34, 4.6); pend.y = -0.03; }
    pend.t += dt; if (pend.n && pend.t >= pend.at) { rig.updateMatrixWorld(true); if (pend.k) { const k = pend.k; kRL.kick(-2.6 * k, 1.6 * k, -3.6 * k); kPL.kick(0, 0.2 * k, 1.5 * k); kP.kick(0.1 * k, 0.15 * k, 0.9 * k); kR.kick(1.6 * k, 0, 1.4 * k); buckle.v += 9 * k; body.kick(0.06 * k, 0, 0.62 * k); bodyR.kick(0.45 * k, 0.3 * k, 0.6 * k); extL.color.setRGB(1, 0.88, 0.74); extI = Math.max(extI, 0.55 * k); } shield.root.getWorldPosition(v1); v1.z -= 0.05; v1.y += pend.y; sparks.burst(v1, v2.set(rand(-0.3, 0.3), 0.55, 0.15), pend.n * 1.5, pend.sp, 0.95, 0.42, 0.0026); pend.n = 0; }
    // --- smoke off the bores and out of the open breech
    rig.updateMatrixWorld(true); smokeT += dt; if (smokeT > 0.05 && smokeT < 2.3) { const rate = 38 * (1 - smokeT / 2.3) ** 1.3; if (Math.random() < dt * rate) { const lo = Math.random() < 0.5; v1.set(rand(-0.005, 0.005), (lo ? GUN.lower : GUN.upper) * 0.001, -0.602); gunRoot.localToWorld(v1); v2.set(0, 0, -1).transformDirection(gunRoot.matrixWorld); const f = 0.1 + 0.55 * Math.exp(-smokeT * 5); smoke.puff(v1, v2.x * f + rand(-0.02, 0.02), v2.y * f + 0.03, v2.z * f, rand(0.03, 0.05), rand(1, 1.9), 0.4 * (1 - smokeT / 2.6), rand(2.6, 4.4)); } }
    if (cyc > 0.27 && cyc < 0.48 && Math.random() < dt * 26) { gunRoot.localToWorld(v1.set(rand(-0.01, 0.01), 0.056, -0.18)); smoke.puff(v1, rand(-0.05, 0.05), 0.16, 0.06, 0.028, 0.7, 0.3, 2.4); }
    shells.update(dt, smoke); smoke.update(dt); sparks.update(dt); flash.late(0); if (flash.root.visible) flash.update(dt, cam);
    const fh = flash.heat; flashL.intensity = flashI * 0.55; if (flashI > 0.01) { gun.muzzle.getWorldPosition(flashL.position); v2.set(0, 0, -1).transformDirection(gunRoot.matrixWorld); flashL.position.addScaledVector(v2, 0.09); } smoke.u.uFl.value.set(flashL.position.x, flashL.position.y, flashL.position.z, flashI * 0.12 + fh * 0.1); flashI = damp(flashI, 0, 19, dt); extL.intensity = extI; extI = damp(extI, 0, 10, dt); flash.late(dt);
    // --- blood dries in about a minute, rain rinses it off in two
    const rain = (s.rain ?? WORLD.uRain.value) * (s.indoors ? 0 : 1); LIVE.uWet.value = damp(LIVE.uWet.value, rain * 0.6, 0.6, dt); const fr = LIVE.uFresh, dr = LIVE.uDry; if (fr.value > 0) { const d = fr.value * (1 - Math.exp(-dt * (0.03 + 0.012 * (1 - rain)))) + dt * 0.002; fr.value = Math.max(0, fr.value - d); dr.value = Math.min(1, dr.value + d * 0.85); } if (dr.value > 0) dr.value = Math.max(0, dr.value - dt * (0.0012 + rain * 0.009));
    if (vm.shadows !== false && R3.shadowMap.enabled && amb.key > 0.02) shadowPass();
  }
  // Shadows are drawn here, not inside the frame: the post stack squeezes the depth range while it draws the arms and that would spoil the map.
  // A camera that sees only the lights (layer 5) makes three update the map and draw nothing else.
  function shadowPass() { const rt = R3.getRenderTarget(), ac = R3.autoClear; key.shadow.needsUpdate = true; R3.setRenderTarget(tiny); R3.autoClear = false; R3.render(scene, blind); R3.setRenderTarget(rt); R3.autoClear = ac; }
  function ejectShell() { gun.root.updateWorldMatrix(true, false); gunRoot.localToWorld(v1.set(0, 0.052, -0.178)); gunRoot.getWorldQuaternion(q1); v2.set(-0.42 + rand(-0.1, 0.08), 1.62 + rand(-0.1, 0.15), 0.5 + rand(-0.1, 0.1)).applyQuaternion(q1); v3.set(rand(9, 14), rand(-3, 3), rand(4, 9)).applyQuaternion(q1); rig.updateMatrixWorld(); toRig(v1); shells.eject(v1, q1, v2, v3); }
  /** Puts the wrist where the shell in the fingers points into the loading gate. back = metres short of the gate along the shell. */
  function atGate(o, ps, back, side) { copy(o, ps); q3.copy(ps.q).multiply(ps.h); v1.set(0, 0, -0.066).applyQuaternion(shells.held.quaternion).add(shells.held.position); v2.set(0, 0, -1).applyQuaternion(shells.held.quaternion).applyQuaternion(q3); v3.set(-0.029, -0.004, -0.158).applyQuaternion(R.s.q).add(R.s.p); o.p.copy(v3).sub(v1.applyQuaternion(q3)).addScaledVector(v2, -back); o.p.x -= side; }
  function reloadStep(dt) {
    const T = TIMING; rel.t += dt; const inn = L.base, gb = R.base; if (rel.phase === 1) { copy(gb, GP.load); R.w = 15; R.z = 0.72; copy(inn, LP.belt); L.w = 19; L.z = 0.85; armL.pose('shell', 14); shells.held.visible = rel.t > 0.16; if (rel.t >= T.reloadStart) { rel.phase = 2; rel.t -= T.reloadStart; } }
    if (rel.phase === 2) { const u = rel.t / T.reloadEach, i = T.reloadInsert / T.reloadEach; copy(gb, u > i - 0.1 && u < i + 0.16 ? GP.loadIn : GP.load); R.w = 24; R.z = 0.55; armL.pose(u > i - 0.02 && u < i + 0.2 ? 'push' : 'shell', 26);
      if (u < 0.14) { copy(inn, LP.belt); L.w = 24; } else if (u < 0.42) { atGate(inn, LP.gate0, 0.07, 0.04); L.w = 32; } else if (u < i - 0.02) { atGate(inn, LP.gate1, 0.0, 0); L.w = 44; } else if (u < i + 0.17) { atGate(inn, LP.gate2, -0.055, 0); L.w = 56; } else { copy(inn, LP.belt); L.w = 26; } L.z = 0.8; gate.t = u > 0.45 && u < i + 0.1 ? 1 : 0; shells.held.visible = u < i || (u > 0.93 && rel.k + 1 < rel.n);
      if (rel.done === rel.k && rel.t >= T.reloadInsert) { rel.done++; rounds = Math.min(6, rounds + 1); kP.kick(0.2, 0.09, 0.1); kR.kick(0.35, -0.55, -0.5); squeeze = 0.5; ring.v += 5; } if (rel.t >= T.reloadEach) { rel.t -= T.reloadEach; rel.k++; if (rel.k >= rel.n) { rel.phase = 3; shells.held.visible = false; if (rel.wasEmpty) { rackT = 0; clackA = clackB = false; fast = 1; } else kR.kick(-0.8, 0, -1); play(R, RT.rack); } } }
    if (rel.phase === 3) { copy(inn, LP.idle); L.w = 15; L.z = 0.7; if (rel.t >= T.reloadEnd) { rel.on = false; rel.phase = 0; } }
  }
  for (const l of [hemi, key, fill, flashL, extL]) l.layers.enable(5); rig.traverse((o) => { if (o.isMesh && o.castShadow) o.layers.enable(1); });
  // Compile everything now so the first shot, reload or finisher does not hitch.
  const warm = [flash.root, horn, smoke.root, sparks.root, shells.held]; for (const o of warm) o.visible = true; try { R3.compile(scene, cam); } catch { /* only a warm-up */ } for (const o of warm) o.visible = false; ham.x = ham.t = 0.92; vm.parts = { armL, armR, gun, shield, flash, smoke, sparks, shells, horn, lights: { hemi, key, fill, flashL, extL } }; return vm;
}
/** The horn the player snaps off a Warhorn. */
function hornPiece() { const R = []; for (let j = 0; j <= 14; j++) { const t = j / 14, r = 0.03 * (1 - t) ** 0.8 + 0.0016, y = -0.026, x = (t - 0.26) * 0.34, z = -0.066 - 0.05 * (t - 0.3) ** 2 * 6; R.push(Array.from({ length: 12 }, (_, k) => { const a = (-k / 12) * 6.2832, q = r * (1 + 0.07 * noise3(t * 9, a * 1.5, 2) + (j === 0 ? 0.25 * noise3(a * 3, 1, 1) : 0)); return [x + (j === 0 ? 0.02 * noise3(a * 2, 5, 1) : 0), y + Math.cos(a) * q, z + Math.sin(a) * q]; })); } const A = new Assembly().add('fossil', loft(R), { c: (x) => (x < -0.06 ? [0.16, 0.05, 0.035] : [0.12, 0.1, 0.075]), r: 0.5, w: 0 }); const m = new THREE.Mesh(A.geometry('fossil'), gear('fossil', {})); m.castShadow = true; m.frustumCulled = false; return m; }
