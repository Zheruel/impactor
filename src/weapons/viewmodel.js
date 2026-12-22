// First-person arms, Mawshield and guns. Every action is a list of target poses that springs chase, plus kicks layered on top.
import * as THREE from 'three';
import { clamp, damp, lerp, smoothstep, rand } from '../core/util.js';
import { SUN_DIR } from '../render/materials.js';
import { createArm, FORE } from './arms.js';
import { createShield } from './shield.js';
import { createJawbreaker, createRibcage, createExtinction } from './guns.js';
import { createFlash, createSparks, createSmoke, createShells } from './vmfx.js';
import { PoseSpring, Kick, Spring1 } from './springs.js';
import { mats, group } from './mats.js';
import { VM } from './relic.js';

/** Seconds from the call to the moment that matters. Gameplay should land its effects on these. */
export const TIMING = {
  parryPeak: 0.06, throwRelease: 0.12, catchSettle: 0.35, meleeHit: 0.1, meleeRecover: 0.42, chargeLock: 0.14, chargeHit: 0.05,
  shotgunOpen: 0.17, shotgunEject: 0.21, shotgunClose: 0.47, shotgunCycle: 0.75, spikeCycle: 0.075, slamHit: 0.4, slamRecover: 1.0, extinctionFire: 0.4, switchSwap: 0.15, switchTotal: 0.42,
};
const D = Math.PI / 180, V = (a) => new THREE.Vector3(...a);
/** Pose: p = position, r = [pitch, yaw, roll] degrees (applied yaw, pitch, roll), e = elbow anchor (right arm) or hand flex degrees h (left arm). */
const pose = (p, r, { e = null, h = null } = {}) => ({ p: V(p), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D, r[1] * D, r[2] * D, 'YXZ')), e: V(e || [0.56, -0.66, -0.14]), h: h ? new THREE.Quaternion().setFromEuler(new THREE.Euler(h[0] * D, h[1] * D, h[2] * D, 'YXZ')) : new THREE.Quaternion() });

// Right: gun transform. Gun forward is -Z.
export const RP = {
  jawbreaker: pose([0.92, -0.56, -0.95], [8, 18, 4], { e: [1.24, -0.8, -0.5] }), ribcage: pose([0.84, -0.6, -1.06], [8, 16, 8], { e: [1.22, -0.84, -0.6] }), extinction: pose([0.74, -0.71, -1.08], [-20, 14, -10], { e: [1.0, -1.0, -0.5] }),
  tuck: pose([0.42, -0.42, -0.62], [-10, 26, -14], { e: [0.7, -0.62, -0.05] }), sprint: pose([0.74, -0.62, -0.96], [-20, 30, 14], { e: [1.1, -0.95, -0.45] }), charge: pose([0.47, -0.46, -0.56], [28, 34, -24], { e: [0.75, -0.62, 0] }), down: pose([0.4, -0.95, -0.5], [-55, 20, -30], { e: [0.6, -1.0, -0.05] }),
  rack: pose([0.42, -0.31, -0.84], [15, 11, 24], { e: [0.8, -0.66, -0.3] }), rackShut: pose([0.6, -0.4, -0.88], [-6, 9, -2], { e: [0.95, -0.7, -0.35] }), brace: pose([0.82, -0.6, -0.8], [12, 16, 9], { e: [1.2, -0.85, -0.4] }),
  meleeWind: pose([0.62, -0.18, -0.5], [20, -32, -58], { e: [0.95, -0.5, -0.1] }), meleeHit: pose([0.0, -0.12, -0.98], [8, 62, -84], { e: [0.42, -0.42, -0.42] }), meleeOut: pose([-0.2, -0.3, -0.86], [-14, 82, -70], { e: [0.35, -0.55, -0.4] }),
  raise: pose([0.3, -0.06, -0.8], [14, 6, 10], { e: [0.66, -0.36, -0.42] }), slam: pose([0.16, -0.4, -0.86], [-82, 6, 0], { e: [0.5, -0.5, -0.35] }), slamOut: pose([0.2, -0.36, -0.82], [-60, 8, -4], { e: [0.52, -0.55, -0.3] }),
};
// Left: wrist position and forearm orientation. Shield sits on the back of the forearm (+Y).
export const LP = {
  idle: pose([-0.67, -0.53, -1.07], [14, -43, -32]), block: pose([-0.02, -0.17, -0.9], [36, -48, 66]), sprint: pose([-0.6, -0.57, -1.0], [10, -50, -18]), charge: pose([0.02, -0.2, -0.78], [22, -62, 78]), out: pose([-0.6, -0.5, -1.0], [26, -20, 24], { h: [22, 0, 0] }),
  parryWind: pose([-0.3, -0.38, -0.7], [8, -36, 0]), parry: pose([-0.01, -0.08, -1.02], [34, -52, 76]), parryBig: pose([0.05, -0.03, -1.12], [38, -58, 82]), parryOut: pose([-0.12, -0.2, -0.86], [30, -46, 58]),
  throwWind: pose([-0.62, -0.12, -0.5], [22, 14, -20]), throwHit: pose([-0.02, -0.06, -1.06], [14, -8, 8], { h: [24, 0, 0] }), throwOut: pose([0.16, -0.26, -0.9], [2, -42, 38], { h: [-14, 0, 0] }), catchReach: pose([-0.24, -0.14, -0.98], [34, -10, 20], { h: [22, 0, 0] }), catchHit: pose([-0.33, -0.34, -0.72], [16, -30, 6]),
  hookWind: pose([-0.52, -0.22, -0.52], [6, -4, 36]), hookHit: pose([0.03, -0.1, -1.0], [12, -26, 66]), hookOut: pose([0.12, -0.18, -0.92], [8, -50, 74]),
  hamWind: pose([-0.24, 0.2, -0.66], [62, -14, 40]), hamHit: pose([0.0, -0.24, -0.98], [-22, -20, 30]), hamOut: pose([0.02, -0.34, -0.9], [-30, -24, 28]), shove: pose([0.03, -0.1, -1.12], [24, -60, 82]), guard: pose([-0.56, -0.54, -0.95], [4, -46, -14]), slamDown: pose([-0.1, -0.44, -0.82], [-24, -44, 0]),
};
// Actions: [time, pose | null (= base pose), stiffness, damping]. Low damping overshoots.
const K = (...k) => k;
const LT = {
  parry: K([0, LP.parry, 58, 0.5], [0.13, LP.parryOut, 24, 0.55], [0.34, null, 15, 0.72]), parryBig: K([0, LP.parryBig, 60, 0.45], [0.17, LP.parryOut, 20, 0.5], [0.44, null, 13, 0.7]),
  throw: K([0, LP.throwWind, 46, 0.9], [0.075, LP.throwHit, 58, 0.62], [0.17, LP.throwOut, 24, 0.7], [0.36, null, 13, 0.75]), catch: K([0, LP.catchReach, 70, 1], [0.03, LP.catchHit, 42, 0.42], [0.2, null, 15, 0.6]),
  hook: K([0, LP.hookWind, 50, 0.9], [0.06, LP.hookHit, 62, 0.52], [0.16, LP.hookOut, 26, 0.7], [0.27, null, 14, 0.72]), hammer: K([0, LP.hamWind, 46, 0.85], [0.07, LP.hamHit, 60, 0.5], [0.17, LP.hamOut, 26, 0.6], [0.32, null, 13, 0.7]),
  pullBack: K([0, LP.guard, 26, 0.7], [0.2, null, 14, 0.75]), chargeStart: K([0, LP.guard, 40, 0.9], [0.06, LP.charge, 44, 0.5], [0.4, null, 20, 0.8]), chargeHit: K([0, LP.shove, 64, 0.45], [0.12, LP.charge, 22, 0.5], [0.34, null, 14, 0.7]),
  raiseGuard: K([0, LP.guard, 18, 0.8], [0.72, null, 12, 0.75]), slam: K([0, LP.hamWind, 24, 0.8], [0.3, LP.slamDown, 60, 0.5], [0.55, null, 12, 0.75]),
};
const RT = {
  rack: K([0, null, 20, 0.5], [0.12, RP.rack, 30, 0.62], [0.44, RP.rackShut, 44, 0.45], [0.55, null, 17, 0.55]), brace: K([0, RP.brace, 30, 0.55], [0.18, null, 15, 0.7]), throwSwing: K([0, RP.brace, 22, 0.7], [0.3, null, 13, 0.75]),
  melee: K([0, RP.meleeWind, 48, 0.9], [0.06, RP.meleeHit, 60, 0.55], [0.16, RP.meleeOut, 26, 0.7], [0.28, null, 13, 0.72]), slam: K([0, RP.raise, 17, 0.62], [0.33, RP.slam, 54, 0.5], [0.52, RP.slamOut, 16, 0.6], [0.72, null, 11, 0.75]), tuck: K([0, RP.charge, 30, 0.6], [0.3, null, 18, 0.8]),
};
const SHIELD_SCALE = 0.8, qRot = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)), GRIP = { gun: V([0, -0.055, 0.012]), staff: V([0, -0.005, 0.002]) }, PALM = V([0, -0.046, -0.108]);

export function createViewmodel(E) {
  const scene = E.vm.scene, rig = group(scene), M = mats('vm');
  // ---- lights: burning eclipse ahead, soft warm fill over the left shoulder, a little cold bounce on the right
  const hemi = new THREE.HemisphereLight(0x59626e, 0x1c1816, 0.75), key = new THREE.DirectionalLight(0xfff0dc, 2.6), fill = new THREE.DirectionalLight(0xe6e8ee, 1.25), cool = new THREE.DirectionalLight(0x86a0d8, 0.8); key.position.copy(SUN_DIR).setY(0.55).setX(0.35); fill.position.set(-1.0, 1.5, 0.55); cool.position.set(1, 0.3, -0.1);
  const coreL = new THREE.PointLight(0xff6a1c, 0, 1.6, 1.6), flashL = new THREE.PointLight(0xffa050, 0, 5, 1.4), extL = new THREE.PointLight(0xff7a28, 0, 5, 1.4), shardL = new THREE.PointLight(0xff6a20, 0, 1.6, 1.6); extL.position.set(0, 0.25, -0.45); scene.add(hemi, key, fill, cool, coreL, flashL, extL, shardL);
  scene.environment = makeEnv(E.renderer); scene.environmentIntensity = 0.55;
  // ---- parts
  const armL = createArm('L'), armR = createArm('R'), shield = createShield('vm'); rig.add(armL.root, armR.root);
  const mount = group(armL.bones.fore, [0, 0.135, -0.1]); mount.rotation.x = -Math.PI / 2; const shHold = group(mount); shHold.scale.setScalar(SHIELD_SCALE); shHold.rotation.z = 0.6; shHold.add(shield.root);
  const guns = { jawbreaker: createJawbreaker('vm'), ribcage: createRibcage('vm'), extinction: createExtinction('vm') }, gunRoot = group(rig); gunRoot.name = 'gun'; for (const k in guns) { gunRoot.add(guns[k].root); }
  const flash = createFlash(), sparks = createSparks(), smoke = createSmoke(), shells = createShells(rig); rig.add(flash.root, sparks.root, smoke.root);
  // ---- state
  let cur = 'jawbreaker', next = null, swT = 9, time = 0, stepPh = 0, lastLand = 0, landSum = 0, breath = 0, smokeT = 9, thrown = false, thT = 9, caT = 9, slT = 9, slamHitDone = true, rackT = 9, ejected = true, shut = true, walkW = 0, flashI = 0, extI = 0, fired = 0;
  const L = { s: new PoseSpring(), track: null, t: 0, w: 14, z: 0.7, base: pose([0, 0, 0], [0, 0, 0]), flex: new THREE.Quaternion() }, R = { s: new PoseSpring(), track: null, t: 0, w: 14, z: 0.7, base: pose([0, 0, 0], [0, 0, 0]), elbow: V([0.56, -0.66, -0.14]) };
  L.s.set(LP.idle.p, LP.idle.q); R.s.set(RP.down.p, RP.down.q); swT = TIMING.switchSwap; const bw = { block: 0, charge: 0, sprint: 0, out: 0 };
  const kPR = new Kick(19, 0.42), kRR = new Kick(17, 0.38), kPL = new Kick(18, 0.45), kRL = new Kick(17, 0.42), body = new Kick(13, 0.5), bodyR = new Kick(12, 0.45), sway = new Kick(13, 0.62), open = new Spring1(40, 0.42), buckle = new Spring1(38, 0.35);
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), shL = V([-0.62, -0.72, 0.05]), shR = V([0.66, -0.72, 0.1]), gunP = new THREE.Vector3(), gunQ = new THREE.Quaternion(), handQ = new THREE.Quaternion(), wrist = new THREE.Vector3(), foreQ = new THREE.Quaternion(), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(), UP = V([0, 1, 0]), FWD = V([0, 0, -1]);
  const play = (A, track) => { A.track = track; A.t = 0; };
  const mix = (out, to, w) => { if (w <= 0.0005) return; out.p.lerp(to.p, w); out.q.slerp(to.q, w); out.e.lerp(to.e, w); out.h.slerp(to.h, w); };
  const drive = (A, dt) => { let tgt = A.base; if (A.track) { A.t += dt; let k = A.track[0]; for (const c of A.track) if (c[0] <= A.t) k = c; tgt = k[1] || A.base; A.w = k[2]; A.z = k[3]; if (k === A.track[A.track.length - 1] && A.t > k[0] + 0.45) A.track = null; } else { A.w = damp(A.w, 14, 6, dt); A.z = damp(A.z, 0.75, 6, dt); } A.s.step(dt, tgt.p, tgt.q, A.w, A.z); return tgt; };
  const muzzleAt = (out) => guns[cur].muzzle.getWorldPosition(out);
  const show = (id) => { for (const k in guns) guns[k].root.visible = k === id; armR.hand(id === 'extinction' ? 'staff' : 'grip', 30); };

  const vm = {
    timing: TIMING, rig, get weapon() { return next || cur; }, poses: { RP, LP },
    switchTo(id) { if (!guns[id] || (id === cur && !next)) return 0; next = id; swT = 0; rackT = 9; R.track = null; kRL.kick(0.5, 0, 0.6); return TIMING.switchTotal; },
    fire(id = cur) {
      if (next && next === id) { cur = next; next = null; show(cur); }
      fired = 1; muzzleAt(flash.root.position); rig.worldToLocal(flash.root.position);
      if (id === 'ribcage') { const g = guns.ribcage.st; g.shake = 1; g.feed += 1; g.heat = Math.min(1.3, g.heat + 0.07); g.spin = Math.max(g.spin, 0.8); kPR.kick(rand(-0.12, 0.12), rand(0.2, 0.5), 2.1); kRR.kick(rand(1.6, 2.8), rand(-1.3, 1.3), rand(-2.4, 2.4)); bodyR.kick(0.05, rand(-0.06, 0.06), 0); kPL.kick(0, 0.03, 0.14); flash.fire(rand(0.55, 0.85), 0.055, 0.8); flashI = 4.5; flashL.color.set(0xffa050); if (Math.random() < 0.3) smoke.puff(flash.root.position, rand(-0.1, 0.1), 0.15, 0.1, 0.12, 0.5, 0.6, 0.14); smokeT = 0; }
      else if (id === 'extinction') vm.slam();
      else { // jawbreaker
        guns.jawbreaker.st.heat = Math.min(1.5, guns.jawbreaker.st.heat + 1); guns.jawbreaker.st.eye = 4; guns.jawbreaker.st.cock = 0; kPR.kick(0.25, 0.9, 5.6); kRR.kick(10.5, rand(-1.5, 0.6), rand(2, 4)); body.kick(0.1, 0.1, 1.35); bodyR.kick(1.3, rand(-0.25, 0.25), -0.7); kPL.kick(-0.5, -0.7, 1.9); kRL.kick(-2.4, 1.2, 2.6); buckle.v += 2.5; shield.st.spin += 5;
        flash.fire(1.25, 0.09); flashI = 7; flashL.color.set(0xff9a48); for (let i = 0; i < 5; i++) smoke.puff(v1.copy(flash.root.position).add(v2.set(rand(-0.05, 0.05), rand(-0.05, 0.05), rand(-0.1, 0.1))), rand(-0.35, 0.35), rand(0.05, 0.4), rand(-0.6, -0.1), rand(0.2, 0.34), rand(0.45, 0.95), 1, 0.24); sparks.burst(flash.root.position, v2.set(0, 0.15, -0.8), 12, 2.6, 0.5); play(R, RT.rack); rackT = 0; ejected = shut = false; smokeT = 0;
      }
    },
    /** Shield punches forward and across. perfect = longer reach, core flare, sparks. */
    parry(perfect = false) { play(L, perfect ? LT.parryBig : LT.parry); L.s.v.add(v1.set(1.6, 2.2, -3.2)); if (!R.track || rackT > 0.5) play(R, RT.brace); body.kick(0.12, 0.05, perfect ? -0.9 : -0.45); bodyR.kick(perfect ? -0.6 : -0.3, -0.5, perfect ? -0.9 : -0.4); shield.st.spin = perfect ? 60 : 34; if (perfect) { shield.st.flare = 2; extL.color.set(0xffc890); extI = 1.7; pending(0.055, 30, 3.8, 1); } else { shield.st.flare = 0.7; pending(0.055, 12, 2.4, 0.6); } },
    /** A blocked blow drives the shield back into the arm. */
    blockHit() { kPL.kick(rand(-0.6, 0.2), rand(-0.5, 0.3), 4.6); kRL.kick(rand(-5, -2), rand(-2, 2), rand(2, 5)); body.kick(rand(-0.15, 0.15), -0.2, 0.9); bodyR.kick(0.4, rand(-0.4, 0.4), rand(-0.6, 0.6)); buckle.v += 7; shield.st.flare = Math.max(shield.st.flare, 0.9); shield.st.spin += 16; pending(0, 14, 2.6); },
    throwShield() { play(L, LT.throw); play(R, RT.throwSwing); thrown = true; thT = 0; caT = 9; body.kick(-0.2, 0, 0.35); shield.st.spin = 30; armL.hand('fist', 30); },
    catchShield() { thrown = false; thT = 9; caT = 0; play(L, LT.catch); kPL.kick(-0.8, -1.0, 3.2); kRL.kick(-2, 3, 5); body.kick(-0.35, -0.25, 0.95); bodyR.kick(0.35, 0.5, 0.9); shield.st.spin = 46; shield.st.flare = 0.8; buckle.v += 5; armL.hand('fist', 45); pending(0.03, 9, 1.8); },
    /** i = 0 left hook, 1 right backhand, 2 left overhead hammer. */
    melee(i = 0) { const k = ((i % 3) + 3) % 3; if (k === 1) { play(R, RT.melee); play(L, LT.pullBack); rackT = 9; open.t = 0; bodyR.kick(0, 1.5, 0.8); } else { play(L, k ? LT.hammer : LT.hook); play(R, RT.brace); armL.hand('fist', 40); bodyR.kick(k ? -1.2 : 0, k ? 0 : -1.5, k ? 0.3 : -0.8); } meleeT = 0; body.kick(0, k === 2 ? 0.35 : 0, 0.3); },
    chargeStart() { play(L, LT.chargeStart); play(R, RT.tuck); body.kick(0, -0.5, 0.6); shield.st.spin = 30; buckle.v += 3; },
    chargeHit() { play(L, LT.chargeHit); L.s.v.z -= 4; body.kick(0, 0.25, -1.9); bodyR.kick(-1.2, 0.3, 0.9); kPR.kick(0.4, -0.6, -2.4); kRR.kick(-6, 2, -4); shield.st.flare = 1.5; shield.st.spin = 60; buckle.v += 9; pending(0.04, 26, 3.4); extL.color.set(0xff8a3c); extI = 2.2; },
    /** Overhead slam. With the meteor staff it calls the sky down, otherwise the shield hits the ground. */
    slam() { slT = 0; slamHitDone = false; if ((next || cur) === 'extinction') { play(R, RT.slam); play(L, LT.raiseGuard); guns.extinction.st.burst = 0.35; } else { play(L, LT.slam); play(R, RT.tuck); } body.kick(0, 0.45, 0.35); },
    muzzle: (out) => muzzleAt(out), light(color, intensity = 8) { extL.color.set(color); extI = Math.max(extI, Math.min(intensity * 0.22, 3.2)); },
    update,
  };
  let meleeT = 9; const pend = { t: 9, at: 0, n: 0, sp: 0, ring: 0 }; function pending(at, n, sp, ring = 0) { pend.t = 0; pend.at = at; pend.n = n; pend.sp = sp; pend.ring = ring; }

  const base = [hemi, fill, key].map((l) => l.color.clone()), sky = new THREE.Color(), RIM = VM.uRimColor.value, warm0 = new THREE.Color(0.84, 1.0, 1.16);
  /** The weapon sits in the world: its rim and ambient light follow the fog of the zone, and its white light counters the red grade so bone stays bone. */
  function mood(dt) {
    const fog = E.scene.fog?.color, k = 1 - Math.exp(-3 * dt), w = 0.45 + 0.55 * clamp(E.post?.p?.warmth ?? 1); if (fog) { const m = Math.max(fog.r, fog.g, fog.b, 0.02); sky.setRGB(fog.r / m, fog.g / m, fog.b / m); } else sky.set(0x8090b0);
    RIM.r += (0.3 + sky.r * 0.36 - RIM.r) * k; RIM.g += (0.36 + sky.g * 0.26 - RIM.g) * k; RIM.b += (0.42 + sky.b * 0.2 - RIM.b) * k;
    [hemi, fill, key].forEach((l, i) => { const c = base[i]; l.color.setRGB(c.r * lerp(1, warm0.r, w), c.g * lerp(1, warm0.g, w), c.b * lerp(1, warm0.b, w)); });
  }
  function update(dt, s) {
    dt = Math.min(dt, 0.05); mood(dt); time += dt; const speed = s.speed || 0, hp = s.health ?? 1; let sprint = s.sprint || 0; const blocking = s.blocking || 0, charging = s.charging || 0;
    // --- weapon swap
    if (next) { swT += dt; if (swT >= TIMING.switchSwap) { cur = next; next = null; show(cur); R.s.p.copy(RP.down.p); R.s.q.copy(RP.down.q); R.s.v.set(0, 0, 0); kRR.kick(3, 0, 2); if (cur === 'jawbreaker') { open.x = 1; open.t = 0; open.v = 0; } else if (cur === 'ribcage') { guns.ribcage.st.rate = 26; guns.ribcage.st.shake = 1; } else guns.extinction.st.burst = 0.7; } } else swT += dt;
    // --- base poses
    const out = thrown ? thT >= TIMING.throwRelease : (s.shieldOut && caT > 0.3); bw.block = damp(bw.block, blocking * (out ? 0 : 1), 26, dt); bw.charge = damp(bw.charge, charging, 24, dt); bw.sprint = damp(bw.sprint, sprint * (1 - Math.max(blocking, charging)), 9, dt); bw.out = damp(bw.out, out ? 1 : 0, 20, dt);
    const lb = L.base, l0 = LP.idle; lb.p.copy(l0.p); lb.q.copy(l0.q); lb.h.copy(l0.h); mix(lb, LP.sprint, bw.sprint); mix(lb, LP.out, bw.out); mix(lb, LP.block, bw.block); mix(lb, LP.charge, bw.charge);
    const rb = R.base, r0 = next ? RP.down : RP[cur]; rb.p.copy(r0.p); rb.q.copy(r0.q); rb.e.copy(r0.e); if (!next) { mix(rb, RP.sprint, bw.sprint * (cur === 'extinction' ? 0.45 : 1)); mix(rb, RP.tuck, bw.block * 0.55); mix(rb, RP.charge, bw.charge); }
    if (next) { R.w = 24; R.z = 0.9; } else if (swT < TIMING.switchSwap + 0.3 && !R.track) { R.w = 19; R.z = 0.55; }
    if (!L.track && (blocking > 0.5 || charging > 0.5)) { L.w = 30; L.z = 0.62; }
    const lt = drive(L, dt), rt = drive(R, dt); L.flex.slerp(lt.h, 1 - Math.exp(-28 * dt)); R.elbow.lerp(rt.e, 1 - Math.exp(-24 * dt));
    // --- shield state
    thT += dt; caT += dt; if (thrown && thT > 0.7 && s.shieldOut === false) thrown = false; mount.visible = !out; if (thrown) { if (thT >= 0.085) armL.hand('open', 45); if (thT > 0.5) armL.hand('claw', 8); } else if (out) armL.hand('claw', 10); else if (caT > 0.1) armL.hand('fist', 20);
    // --- shotgun rack
    if (rackT < 9) { rackT += dt; if (rackT >= TIMING.shotgunOpen && rackT < TIMING.shotgunClose) open.t = 1; if (!ejected && rackT >= TIMING.shotgunEject) { ejected = true; eject(); } if (!shut && rackT >= TIMING.shotgunClose) { shut = true; open.t = 0; open.v -= 12; kRR.kick(-5, 0, -3.5); kPR.kick(0, 1.0, -1.0); body.kick(0, -0.22, 0.12); } if (rackT > TIMING.shotgunClose + 0.09 && guns.jawbreaker.st.cock < 1) { guns.jawbreaker.st.cock = 1; kRR.kick(1.4, 0, 0.8); } if (rackT > TIMING.shotgunCycle) rackT = 9; } else { open.t = 0; guns.jawbreaker.st.cock = 1; }
    open.step(dt); if (open.x < 0) { open.x = 0; if (open.v < -2) { kRR.kick(open.v * -0.18, 0, open.v * 0.1); guns.jawbreaker.st.eye = 2.5; } open.v *= -0.3; } guns.jawbreaker.st.open = open.x; guns.jawbreaker.shells.visible = !(rackT > TIMING.shotgunEject && rackT < TIMING.shotgunClose - 0.09);
    // --- slam impact
    slT += dt; if (!slamHitDone && slT >= TIMING.slamHit) { slamHitDone = true; body.kick(0, -1.5, 0.5); bodyR.kick(-1.4, rand(-0.3, 0.3), rand(-0.8, 0.8)); if (cur === 'extinction') { guns.extinction.st.burst = 1; kRR.kick(5, 0, 2); muzzleAt(flash.root.position); rig.worldToLocal(flash.root.position); flash.fire(1.3, 0.12, 0.2); sparks.burst(flash.root.position, UP, 26, 2.6, 0.9); flashI = 6; flashL.color.set(0xff7a28); } else { shield.st.flare = 1.4; pending(0, 26, 3); } }
    // --- body motion: breathing, heavy bob, landing, look sway
    const moving = s.grounded === false ? 0 : clamp(speed / 7); walkW = damp(walkW, moving, 8, dt); const o = stepPh; stepPh += dt * speed * (1.12 - 0.12 * sprint); if (moving > 0.15 && Math.floor(stepPh / Math.PI) !== Math.floor(o / Math.PI)) { const sd = Math.floor(stepPh / Math.PI) % 2 ? 1 : -1; body.kick(sd * 0.06 * moving, -(0.2 + 0.2 * sprint) * moving, 0); bodyR.kick(-0.1 * moving, 0, sd * (0.16 + 0.2 * sprint) * moving); }
    const land = Math.max(0, s.landImpact || 0); if (land < 0.004) landSum = 0; if (land > lastLand) { const k = Math.min((land - lastLand) * 3.5, 1 - landSum); landSum += k; body.kick(0, -2.1 * k, 0.25 * k); bodyR.kick(-1.3 * k, 0, 0.3 * k); kRR.kick(-3.5 * k, 0, 1.5 * k); kRL.kick(-2.5 * k, 0, -2 * k); } lastLand = land;
    const idle = 1 - walkW * 0.75, tired = 1 + (1 - hp) * 1.2; breath += dt * (1.35 + (1 - hp) * 1.8); const br = Math.sin(breath) * 0.0065 * idle * tired, sn = Math.sin(stepPh), cs = Math.cos(stepPh), A = walkW * (1 + sprint * 0.9);
    const rx = clamp((s.lookDX || 0) / Math.max(dt, 0.004), -9, 9), ry = clamp((s.lookDY || 0) / Math.max(dt, 0.004), -7, 7); sway.step(dt, rx * -0.011, ry * 0.009, 0); body.step(dt); bodyR.step(dt); kPR.step(dt); kRR.step(dt); kPL.step(dt); kRL.step(dt);
    rig.position.set(body.x.x + cs * 0.011 * A + sway.x.x * 0.55, body.x.y + br - Math.abs(sn) * 0.013 * A + sway.x.y * 0.5 + (s.grounded === false ? 0.012 : 0), body.x.z + sn * sn * 0.006 * A); rig.rotation.set(bodyR.x.x * 0.35 + sway.x.y * 0.5, bodyR.x.y * 0.35 + sway.x.x * 0.55, bodyR.x.z * 0.3 + sway.x.x * 0.75 + cs * 0.012 * A);
    // --- right arm: gun leads, hand grips it, elbow trails
    gunP.copy(R.s.p).add(kPR.x); gunP.x += sway.x.x * 0.5 + cs * 0.006 * A; gunP.y += br * 0.6 + Math.sin(stepPh * 2 + 0.6) * 0.007 * A; gunP.z += Math.sin(stepPh + 0.5) * 0.02 * A * (0.5 + sprint); gunQ.setFromEuler(e1.set(kRR.x.x + sway.x.y * 0.9 + Math.sin(breath - 0.6) * 0.008 * idle, kRR.x.y + sway.x.x * 0.9, kRR.x.z + cs * 0.02 * A)).multiply(R.s.q);
    gunRoot.position.copy(gunP); gunRoot.quaternion.copy(gunQ); handQ.copy(gunQ).multiply(qRot); wrist.copy(cur === 'extinction' ? GRIP.staff : GRIP.gun).applyQuaternion(gunQ).add(gunP).sub(v1.copy(PALM).applyQuaternion(handQ));
    ez.copy(R.elbow).addScaledVector(kPR.x, 0.6).sub(wrist).normalize(); ey.copy(UP).applyQuaternion(handQ); ey.addScaledVector(ez, -ey.dot(ez)).normalize(); ex.crossVectors(ey, ez); foreQ.setFromRotationMatrix(m1.makeBasis(ex, ey, ez)); armR.solve(wrist, foreQ, handQ, shR); armR.update(dt, fired * 0.6 + (1 - hp) * 0.5, time); fired = damp(fired, 0, 8, dt);
    // --- left arm: forearm carries the shield
    v3.copy(L.s.p).add(kPL.x); v3.x += sway.x.x * 0.35 - cs * 0.007 * A; v3.y += br + Math.sin(stepPh * 2 - 0.5) * 0.008 * A; v3.z -= Math.sin(stepPh + 0.2) * 0.024 * A * (0.5 + sprint); q2.setFromEuler(e1.set(kRL.x.x * 0.6 + sway.x.y * 0.6 + Math.sin(breath - 1) * 0.01 * idle, kRL.x.y * 0.6 + sway.x.x * 0.6, kRL.x.z * 0.6 - cs * 0.018 * A)).multiply(L.s.q); q1.copy(q2).multiply(L.flex); armL.solve(v3, q2, q1, shL); armL.update(dt, (out ? 0.5 : 0) + (1 - hp) * 0.5, time);
    buckle.step(dt); shHold.position.z = -buckle.x * 0.05; shHold.rotation.x = buckle.x * 0.12; shield.st.target = 1.1 + bw.block * 9 + bw.charge * 26 + (s.meteorCharge || 0) * 2; shield.st.heat = 0.95 + bw.block * 0.25 + bw.charge * 0.7 + (s.meteorCharge || 0) * 0.3 + Math.sin(time * 1.7) * 0.06; shield.update(dt);
    // --- guns
    const g = guns[cur]; if (cur === 'ribcage') { g.st.spin = Math.max(s.spin || 0, g.st.spin - dt * 2.5); const rr = g.st.rate / 30; gunRoot.position.x += Math.sin(time * 71) * 0.0014 * rr; gunRoot.position.y += Math.sin(time * 63) * 0.0014 * rr; } if (cur === 'extinction') g.st.charge = s.meteorCharge || 0; g.update(dt, time);
    // --- effects
    pend.t += dt; if (pend.n && pend.t >= pend.at) { if (pend.ring) { const k = pend.ring; kRL.kick(-5 * k, 3 * k, -7 * k); kPL.kick(0, 0.5 * k, 2.4 * k); buckle.v += 9 * k; body.kick(0.15 * k, 0, 0.8 * k); bodyR.kick(0.5 * k, 0.4 * k, 0.8 * k); } shield.root.getWorldPosition(v1); rig.updateMatrixWorld(); rig.worldToLocal(v1); v1.z -= 0.1; sparks.burst(v1, v2.set(0.15, 0.5, -0.2), pend.n, pend.sp, 1); pend.n = 0; }
    smokeT += dt; if (smokeT > 0.12 && smokeT < 1.1 && cur !== 'extinction' && Math.random() < dt * 14) { muzzleAt(v1); rig.worldToLocal(v1); smoke.puff(v1, rand(-0.02, 0.02), 0.16, 0.02, 0.09, 0.8, 0.12, 0.13); }
    if (flash.root.visible && cur !== 'extinction') { muzzleAt(flash.root.position); rig.worldToLocal(flash.root.position); }
    flash.update(dt); sparks.update(dt); smoke.update(dt); shells.update(dt);
    flashI = damp(flashI, 0, 20, dt); extI = damp(extI, 0, 11, dt); flashL.intensity = flashI; flashL.position.copy(flash.root.position).add(v2.set(-0.02, 0.12, 0.12)); extL.intensity = extI; coreL.intensity = out ? 0 : 0.14 * shield.st.heat + shield.st.flare * 0.8; shield.root.getWorldPosition(coreL.position); coreL.position.z += 0.05; shardL.intensity = cur === 'extinction' ? 0.25 + (s.meteorCharge || 0) * 0.8 + guns.extinction.st.burst * 3 : 0; if (cur === 'extinction') muzzleAt(shardL.position);
    M.scar.uniforms.uHeat.value = 0.8 + (1 - hp) * 0.8 * (0.6 + 0.4 * Math.sin(time * 6)) + extI * 0.12 + bw.charge * 0.6;
  }
  function eject() { const j = guns.jawbreaker; for (let i = 0; i < 4; i++) { v1.set(((i % 2) * 2 - 1) * j.spread[0], j.breech.y + (i < 2 ? 1 : -1) * j.spread[1], -0.1); j.low.localToWorld(v1); rig.worldToLocal(v1); shells.eject(v1, gunQ, 0.95 + rand(0, 0.8), 1.5 + rand(0, 0.8), 0.05 + rand(0, 0.3)); } smoke.puff(v1, 0.05, 0.4, 0.1, 0.24, 0.6, 0.7, 0.26); sparks.burst(v1, UP, 8, 1.3, 0.6); kRR.kick(1.6, 0, 1.2); }
  // compile everything once so the first switch or shot does not hitch
  for (const k in guns) guns[k].root.visible = true; flash.root.visible = true; try { E.renderer.compile(scene, E.vm.camera); } catch { /* compile is only a warm-up */ } show(cur); flash.root.visible = false;
  return vm;
}
/** Small painted reflection map: dark sky, pale horizon ahead and a soft panel over the left shoulder, so iron has something to mirror in any zone. */
function makeEnv(renderer) {
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 d; void main(){ vec3 n=normalize(d); float h=n.y; vec3 c=mix(vec3(.045,.042,.040),vec3(.05,.055,.066),smoothstep(-.1,.6,h)); c+=vec3(.95,.82,.66)*exp(-abs(h-.05)*8.)*(.2+.8*smoothstep(.4,-1.,n.z)); c+=vec3(4.,3.1,2.1)*smoothstep(.93,.99,dot(n,normalize(vec3(.1,.3,-1.)))); c+=vec3(1.1,.8,.62)*smoothstep(.72,.95,dot(n,normalize(vec3(-.6,.75,.4)))); gl_FragColor=vec4(c,1.); }' });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), m)); const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); m.dispose(); return t;
}
