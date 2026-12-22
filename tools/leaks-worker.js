// Worker of tools/leaks.mjs: drives the game's own Player and Physics from given places in given directions and reports where it can stand.
import * as THREE from 'three';
import { Physics } from '../src/game/physics.js';
import { Player, T } from '../src/game/player.js';
import { Nav } from '../src/game/nav.js';
const noop = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : noop), apply: () => noop }), keys = new Set(), DT = 1 / 60;
let P, nav, near, G, jump = false, fell = false;
const input = { held: (k) => keys.has(k), hit: (k) => { if (k !== 'jump' || !jump) return false; jump = false; return true; }, pad: { x: 0, y: 0 }, pressed: {}, look: () => {} };

function start(d) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); const phys = new Physics(g); nav = Object.assign(Object.create(Nav.prototype), d.nav, { phys }); near = d.near; G = d.nav;
  const game = { input, phys, nav, audio: noop, fx: noop, vm: noop, ui: noop, combat: { radial() {}, prop() {}, softTarget: () => null }, enemies: { list: [] }, settings: { shake: 0, fov: 95 }, hitstop() {}, slowmo() {}, flash() {}, after() {}, respawnToGround() { fell = true; }, E: { time: 0 } }; P = new Player(game); P.hurt = () => {};
}
const cell = (x, z) => { const i = Math.floor(x) - G.x0, j = Math.floor(z) - G.z0; return i < 0 || j < 0 || i >= G.w || j >= G.h ? -1 : i + G.w * j; };
/** In the connected area, at its height? */ const home = (p) => { const o = cell(p.x, p.z); return o >= 0 && near[o] === 0 && Math.abs(G.y[o] - p.y) < 1.2; };

/** One try. mode 0: sprint, and jump at the first wall or drop. 1: running jump. 2: running jump, then a shield charge near the top. Returns [x, y, z] triples of places stood on, and whether the walk came home. */
function run(x, y, z, a, mode, out) {
  P.reset(); P.pos.set(x, y + 0.02, z); P.yaw = a; const fx = -Math.sin(a), fz = -Math.cos(a); P.fwd.set(fx, 0, fz); P.right.set(-fz, 0, fx); P.sprint = 1; P.vel.set(fx * T.sprint * (mode ? 1 : 0.4), 0, fz * T.sprint * (mode ? 1 : 0.4)); fell = false; keys.clear(); keys.add('fwd'); keys.add('sprint'); jump = mode > 0; let left = mode === 0, was = -1, air = 0, still = 0, lx = x, lz = z;
  for (let i = 0; i < 100; i++) {
    if (P.charge) P._charge(DT); else { const vx = P.vel.x, vz = P.vel.z; P._move(DT); if (left && i > 2 && (!P.grounded || P.vel.x * fx + P.vel.z * fz < (vx * fx + vz * fz) * 0.6)) { jump = true; left = false; } if (!P.grounded) { air++; if (mode === 2 && air === 16) P.charge = { t: 0, target: null, d: P.fwd.clone(), max: 0.24, hit: false }; } }
    P._hazards(DT); if (fell || P.pos.y < -24) return 2; const c = cell(P.pos.x, P.pos.z); if (c < 0) return 0;
    if (P.grounded && !P.charge && !P.inLava) { if (c !== was) { was = c; if (home(P.pos)) { if (i > 8 || mode === 0) return 1; } else out.push(P.pos.x, P.pos.y, P.pos.z); } }
    if (i % 12 === 11) { if (Math.hypot(P.pos.x - lx, P.pos.z - lz) < 0.15 && ++still > 1 && P.grounded) break; lx = P.pos.x; lz = P.pos.z; }
  }
  keys.clear(); for (let i = 0; i < 40 && !(i > 14 && P.grounded); i++) { P._move(DT); if (fell || P.pos.y < -24) return 2; } P._hazards(DT); if (P.inLava || !P.grounded) return 0; if (home(P.pos)) return 1; out.push(P.pos.x, P.pos.y, P.pos.z); return 0;
}
/** The nearest place behind (x, y, z), seen in direction a, where the whole body fits: nobody can start a run from inside a wall. */
const S = new THREE.Vector3(), ZERO = new THREE.Vector3();
function fit(x, y, z, a) {
  for (let b = 0; b < 2.6; b += 0.25) { const X = x + Math.sin(a) * b, Z = z + Math.cos(a) * b, c = cell(X, Z); if (c < 0 || near[c] || Math.abs(G.y[c] - y) > 2.2) continue; const g = P.g.phys.ground(X, G.y[c] + 1, Z, 2.5); if (!g) continue; S.set(X, g.y + 0.02, Z); P.g.phys.move(S, ZERO.set(0, 0, 0), T.radius, T.height, DT, false); if (Math.hypot(S.x - X, S.z - Z) < 0.02 && S.y - g.y < 0.6) return [S.x, S.y, S.z]; }
  return null;
}
/** Can the player leave this spot at all? */
function free(x, y, z) { for (let m = 0; m < 2; m++) for (let k = 0; k < 8; k++) { const a = k * 0.7854; P.reset(); P.pos.set(x, y + 0.02, z); P.yaw = a; P.fwd.set(-Math.sin(a), 0, -Math.cos(a)); P.right.set(Math.cos(a), 0, -Math.sin(a)); keys.clear(); keys.add('fwd'); jump = m > 0; for (let i = 0; i < 50; i++) { P._move(DT); if (Math.hypot(P.pos.x - x, P.pos.z - z) > 1.6) return true; } } return false; }

onmessage = ({ data: d }) => {
  if (d.pos) { start(d); postMessage({ ready: true }); return; }
  if (d.free) { const bad = []; for (let i = 0; i < d.free.length; i += 3) if (!free(d.free[i], d.free[i + 1], d.free[i + 2])) bad.push(i / 3); postMessage({ id: d.id, bad }); return; }
  const res = []; for (const [n, x, y, z, dirs] of d.jobs) { let back = false, drop = 0; const seen = new Set(), L = []; for (const k of dirs) for (let m = 0; m < 3; m++) { const at = n[0] === 'a' ? fit(x, y, z, k * 0.7854) : [x, y, z]; if (!at) { back = true; continue; } const out = [], r = run(...at, k * 0.7854, m, out); if (r === 1) back = true; if (r === 2) drop = [k, m]; for (let i = 0; i < out.length; i += 3) { const key = `${Math.floor(out[i])},${Math.floor(out[i + 1] / 1.5)},${Math.floor(out[i + 2])}`; if (!seen.has(key)) { seen.add(key); L.push([key, out[i], out[i + 1], out[i + 2], k, m]); } } } res.push([n, back, drop, L]); }
  postMessage({ id: d.id, res });
};
