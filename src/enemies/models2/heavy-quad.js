// Drives a heavy four-legged creature: walk and gallop with planted feet, authored actions, lost legs, falling over. Used by the Bastion and the Behemoth.
import * as THREE from 'three';
import { Acts, Leg, Gait, Spring } from './heavy-rig.js';
import { clamp, lerp, damp, TAU } from '../../core/util.js';
/** Body offset, hips/spine/chest/neck/head turns, jaw, feet (f = front, h = hind; w width, y lift, z forward), tail, brace (1 = no gait sway), dead, step (progress of a pivot), extra channels a b c for the creature itself. */
export const QUAD = 'x y z pitch yaw roll sP sY cP cY cR nP nY hP hY hR jaw fw hw fLy fRy fLz fRz hLy hRy hLz hRz tP tY tR brace dead a b c shake'.split(' ');
export const FEET = ['legFL', 'legFR', 'hindL', 'hindR'];
const step = (keys, t, out) => { let v = 0, u = -1; for (let i = 0; i < keys.length; i += 4) { const a = keys[i], b = keys[i + 1], from = keys[i + 2], to = keys[i + 3]; if (t >= b) v = to; else if (t > a) { u = (t - a) / (b - a); v = lerp(from, to, u * u * (3 - 2 * u)); break; } else { v = i ? v : from; break; } } out.v = v; out.lift = u < 0 ? 0 : Math.sin(Math.PI * u); return out; };
/**
 * cfg: { acts, legs: [[4 bone names] x FL FR HL HR], home: [[x, y, z] ball of the foot], hip: [x, y, z] rest of `hips`, pivot: z the body turns about, tail: [bones], tailGain: [], open: jaw sculpted open by, gait: Gait options, walk: { bob, roll, yaw, lift }, eye, tele: [slots], sink: how far the body drops with a leg gone, steps: { action: { angle channel plan per foot } }, jawK, extra(dt, p, S) }.
 * steps[action] = [FL, FR, HL, HR] lists of [t0, t1, from, to] turns (radians) so feet pivot in real steps.
 */
export function quad(rig, B, cfg) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), F = V(), T = V(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qm = Q(), qf = Q(), qr = Q(), hq = Q(), M = new THREE.Matrix4(), W = cfg.walk, legs = cfg.legs.map((n) => new Leg(B, n)), home = cfg.home, gait = new Gait(home.map(([x, , z], i) => ({ x, z, off: [0.25, 0.75, 0, 0.5][i] })), cfg.gait), A = new Acts(QUAD, cfg.acts), C = A.C, o = A.out, cut = rig.gore.cut, bobF = new Spring(120, 9), bobH = new Spring(120, 9), jow = new Spring(80, 5.5), tl = cfg.tail.map(() => new Spring(44, 7)), st = { v: 0, lift: 0 }, gone = [0, 0, 0, 0], names = cfg.regions || FEET;
  const S = { time: 0, live: 1, mv: 0, run: 0, ph: 0, daz: 0, lame: 0, o, C, A, gait, bobF, bobH, jow, gone, aim: 0, br: 0 }; let aim = 0, aimP = 0, tele = 0; const px = cfg.hip[0], py = cfg.hip[1], pz = cfg.hip[2], piv = cfg.pivot;
  const body = (dt, p) => {
    const a = p.action, dead = a === 'death', fin = a === 'finish0' || a === 'finish1', still = dead || fin, s = rig.scale; A.step(a, p.t || 0, dt, dead ? 6 : fin ? 12 : 7.5); const time = (S.time = p.time || 0), live = (S.live = 1 - o[C.dead]), vz = still ? 0 : (p.speed || 0) / s, vx = still ? 0 : (p.strafe || 0) / s, sp = Math.abs(vz);
    const run = (S.run = damp(S.run, clamp((sp - cfg.runAt) / cfg.runAt), 6, dt)); gait.f[0].off = lerp(0.25, 0.5, run); gait.f[1].off = lerp(0.75, 1, run); gait.update(dt, vx, vz, still ? 0 : p.turn || 0); const mv = (S.mv = gait.move * live * (1 - o[C.brace])), ph = (S.ph = gait.phase * TAU);
    if (gait.landed && gait.move > 0.15) { const k = W.hit * (0.6 + run); if (gait.f[0].hit || gait.f[1].hit) bobF.v -= k; if (gait.f[2].hit || gait.f[3].hit) bobH.v -= k; jow.v += k * 3; for (const f of gait.f) if (f.hit) rig.onStep?.(f.x * s, f.z * s, k); } bobF.to(0, dt); bobH.to(0, dt); jow.to(0, dt);
    let dF = 0, dH = 0, sF = 0, sH = 0; for (let i = 0; i < 4; i++) { gone[i] = damp(gone[i], cut.has(names[i]) ? 1 : 0, 4, dt); if (i < 2) { dF += gone[i]; sF += gone[i] * (i ? -1 : 1); } else { dH += gone[i]; sH += gone[i] * (i & 1 ? -1 : 1); } } dF = Math.min(dF, 1.3) * live; dH = Math.min(dH, 1.3) * live; const lame = (S.lame = clamp(dF + dH)), K = cfg.sink;
    const daz = (S.daz = damp(S.daz, a === 'dazed' ? 1 : clamp(p.stun || 0) * 0.5, 5, dt)), br = (S.br = Math.sin(time * cfg.breath) * live), sway = Math.sin(time * 1.5) * daz, sn = Math.sin(ph), sf = Math.sin(ph - TAU * gait.f[0].off), hop = Math.sin(ph * 2) * lame * mv, hurt = (p.hurt || 0) * live, gal = run * mv, yaw = o[C.yaw];
    // The whole body turns about a point near the feet that stay put
    B.root.rotation.y = yaw; B.root.position.set(-Math.sin(yaw) * piv, 0, piv - Math.cos(yaw) * piv);
    const y = bobH.x + o[C.y] + br * W.breath + Math.cos(ph * 2) * W.bob * mv + hop * 0.05 - gal * W.bob - dH * K - dF * K * 0.25, len = cfg.len, front = (bobF.x - bobH.x) - dF * K * 0.95 + dH * K * 0.7;
    B.hips.position.set(px + o[C.x] + sn * W.sway * mv * (1 - run * 0.6) + sway * W.sway, py + y, pz + o[C.z] - hurt * 0.06 + Math.sin(ph * 2) * 0.04 * gal);
    B.hips.rotation.set(o[C.pitch] - front / len + Math.sin(ph * 2 + 0.6) * W.gallop * gal, Math.sin(ph + 0.4) * W.yaw * mv, o[C.roll] - sn * W.roll * mv * (1 - run * 0.4) + sway * 0.05 - sH * 0.1 * live - sF * 0.05 * live + o[C.shake] * Math.sin(time * 47) * 0.02);
    B.spine.rotation.set(o[C.sP] + br * 0.006 - Math.sin(ph * 2 + 0.2) * W.gallop * 0.7 * gal, o[C.sY] - Math.sin(ph + 0.4) * W.yaw * mv, sn * W.roll * 0.5 * mv); B.chest.rotation.set(o[C.cP] + bobF.x * 0.3 - Math.sin(ph * 2 - 0.3) * W.gallop * 0.6 * gal, o[C.cY] - Math.sin(ph + 0.4) * W.yaw * 0.8 * mv, o[C.cR] + (sn * 0.6 + sf * 0.7) * W.roll * mv * (1 - run * 0.5) - sF * 0.12 * live + sH * 0.06 * live + o[C.shake] * Math.sin(time * 51 + 1) * 0.02); const bs = cfg.belly || B.spine; bs.scale.set(1 + br * 0.012, 1 + br * 0.01, 1);
    const look = live * (1 - 0.75 * daz); aim = damp(aim, clamp(p.aimYaw || 0, -cfg.look, cfg.look) * look, 4, dt); aimP = damp(aimP, clamp(p.aimPitch || 0, -0.45, 0.45) * look, 4, dt); S.aim = aim; const lift = front / len;
    B.neck.rotation.set(o[C.nP] - aimP * 0.5 + lift * 1.05 - Math.sin(ph * 2 + 0.9) * W.nod * mv + br * 0.012, o[C.nY] + aim * 0.5 + sway * 0.16 + sn * 0.05 * mv, o[C.hR] * 0.35 + sway * 0.05);
    B.head.rotation.set(o[C.hP] - aimP * 0.5 + jow.x * 0.05 + Math.sin(ph * 2 + 0.2) * W.nod * 0.7 * mv + Math.sin(time * 0.57) * 0.018 * live, o[C.hY] + aim * 0.5 + Math.sin(time * 0.37) * 0.05 * live + o[C.shake] * Math.sin(time * 39) * 0.05, o[C.hR] * 0.65 + Math.sin(time * 1.5 + 0.9) * 0.1 * daz - aim * 0.1);
    B.jaw.rotation.x = clamp(-cfg.open + cfg.jawRest + o[C.jaw] * cfg.jawK + 0.025 * (0.5 + 0.5 * br) + Math.abs(jow.x) * 0.2 + hurt * 0.18 + daz * 0.05, -cfg.open - 0.02, cfg.jawK - cfg.open + 0.1);
    const n = cfg.tail.length; for (let i = 0; i < n; i++) { const g = cfg.tailGain[i], lag = tl[i].to((p.turn || 0) * 0.07 * (1 + i * 0.25) + Math.sin(ph - 0.5 - i * 0.45) * W.tail * mv + Math.sin(time * 0.7 - i * 0.55) * 0.04 * live, dt); B[cfg.tail[i]].rotation.set(A.late(C.tP, 0.016 * (i + 1)) * g - (i < 2 ? (o[C.pitch] - front / len) * 0.4 * live : 0) + bobH.x * 0.25 * (1 + i * 0.4) + cfg.tailRest[i] * live, A.late(C.tY, cfg.tailLag * (i + 1)) * g + lag, i ? 0 : -o[C.roll] * 0.25 * live + o[C.tR]); }
    cfg.extra?.(dt, p, S);
  };
  const limbs = (dt, p) => {
    const { mv, run, live, time } = S, D = o[C.dead], plan = cfg.steps?.[p.action], t = p.t || 0;
    for (let i = 0; i < 4; i++) { if (cut.has(names[i])) continue; const f = gait.f[i], fr = i < 2, x = i & 1 ? -1 : 1, hm = home[i], w = o[fr ? C.fw : C.hw], ly = o[[C.fLy, C.fRy, C.hLy, C.hRy][i]], lz = o[[C.fLz, C.fRz, C.hLz, C.hRz][i]]; let gx = f.x + x * w, gz = f.z + lz, gy = f.y * live * (1 + S.lame * 0.25) + ly, gyaw = f.yaw; const spread = 1 + (fr ? gone[i ^ 1] : gone[i ^ 1]) * -0.55 * live; gx *= spread;
      if (plan) { step(plan[i], t, st); const c = Math.cos(st.v), s = Math.sin(st.v), z0 = gz - piv; const nx = gx * c + z0 * s; gz = piv - gx * s + z0 * c; gx = nx; gy += st.lift * W.lift; gyaw += st.v; }
      gy = Math.max(0, gy); const sw = f.u >= 0 ? Math.sin(f.u * Math.PI) * mv : 0, push = Math.max(0, f.tr) * mv, off = clamp(gy * 1.3), flex = cfg.flex[fr ? 0 : 1];
      e.set(push * flex[0] + sw * flex[1] * (0.7 + run * 0.5) + off * flex[2] - clamp(-o[C.y] / cfg.hip[1]) * flex[3] * (1 - D), gyaw + x * 0.08, 0); qm.setFromEuler(e); e.set(push * 0.12 + sw * (f.u < 0.55 ? 0.5 : -0.3) + off * 0.4, gyaw + x * 0.12, 0); qf.setFromEuler(e); F.set(gx, hm[1] + gy + push * flex[0] * 0.1, gz);
      if (D > 0.001) { const q = cfg.lie[i]; B.hips.updateMatrix(); M.copy(B.hips.matrix); if (fr) { B.spine.updateMatrix(); M.multiply(B.spine.matrix); B.chest.updateMatrix(); M.multiply(B.chest.matrix); } B.root.updateMatrix(); M.premultiply(B.root.matrix); T.set(q[0], q[1], q[2]).applyMatrix4(M); T.y = Math.max(T.y, hm[1] * (q[6] || 0.8)); F.lerp(T, D); qr.setFromRotationMatrix(M); e.set(q[3], q[5] || 0, q[4]); qm.slerp(hq.setFromEuler(e).premultiply(qr), D); e.set(q[3] * 1.3, q[5] || 0, q[4]); qf.slerp(hq.setFromEuler(e).premultiply(qr), D); }
      legs[i].solve(F, qm, qf, x * (cfg.knee[fr ? 0 : 1] + 0.9 * clamp(-o[C.y] / cfg.hip[1] - (fr ? 0 : 0.05))), 0, 0); }
    tele = damp(tele, p.telegraph || 0, 16, dt); for (const k of cfg.tele) rig.m[k].userData.u.uTele.value = tele * (0.8 + 0.2 * Math.sin(time * 24)); rig.eyes.userData.eye.value = cfg.eye * live;
  };
  return { body, limbs, S };
}
