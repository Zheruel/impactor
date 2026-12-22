// Dev viewer entry. viewer.html?m=world2/test&f=createWorldView&nofloor&a={"pos":[x,z],"yaw":deg,"pitch":deg,"mood":"trenches"}. pos may be [x,z] (eye height on the ground) or [x,y,z].
import * as THREE from 'three';
import { buildWorld, moodAt } from './index.js';
import { southY } from './plan.js';
import { Physics } from '../game/physics.js';
import { checkSouth, walkSouth } from './check.js';
const EYE = 1.86;
export async function createWorldView(args, E) {
  for (const l of E.scene.children.filter((o) => o.isLight || (o.type === 'Object3D' && !o.children.length) || (o.isMesh && o.geometry.type === 'SphereGeometry'))) E.scene.remove(l); // the world brings its own rig
  const world = await buildWorld(E); E.world = world; const phys = new Physics(world.collision); phys.setGates(world.gates); E.phys = phys; const cam = E.camera, p = new THREE.Vector3(); let yaw = 0, pitch = 0, tm = 3; E.adaptive = false; E.vmVisible = false;
  const setFov = () => { const v = (2 * Math.atan(Math.tan((args.fov || 95) * Math.PI / 360) / cam.aspect) * 180) / Math.PI; if (Math.abs(cam.fov - v) > 0.01) { cam.fov = v; cam.updateProjectionMatrix(); } };
  const aim = () => { setFov(); cam.position.copy(p); cam.rotation.set(pitch, yaw, 0); cam.updateMatrixWorld(true); };
  /** E.go([x,z]|[x,y,z], yawDeg, pitchDeg, mood). Yaw 0 looks north (-Z), positive turns left. */
  E.go = (pos, y = 0, pi = 0, mood) => { args.pos = pos; yaw = (y * Math.PI) / 180; pitch = (pi * Math.PI) / 180; if (pos.length === 3) p.set(...pos); else { const g = phys.ground(pos[0], pos[2] ?? 60, pos[1], 120); const f = phys.floor(pos[0], pos[1], 60, -20); p.set(pos[0], (f ?? g?.y ?? southY(pos[0], pos[1])) + EYE, pos[1]); } world.setMoodNow(mood || moodAt(p.z)); aim(); world.props?.update(p, true); world.ctx.props.update(p, true); for (let i = 0; i < 30; i++) world.update(0.05, (tm += 0.05), p); };
  /** Triangles and draw calls in 8 directions at a point. */
  E.stats = (pos, mood) => { const R = E.renderer, out = []; for (let i = 0; i < 8; i++) { E.go(pos, i * 45, -4, mood); E.render(0.016); out.push([Math.round(R.info.render.triangles / 1000), R.info.render.calls]); } return out; };
  /** All gates open and totems broken, or back. */ E.open = (on = true) => { for (const k in world.gates) world.gates[k].set(on, true); for (const t of world.totems) on ? t.break() : t.restore(); };
  E.check = () => { const r = checkSouth(E); E.map = r.map; delete r.map; return r; };
  E.walk = (n) => walkSouth(E, n);
  E.go(args.pos || [0, 5], args.yaw || 0, args.pitch || 0, args.mood); if (args.open) E.open(); if (args.closed) for (const k in world.gates) world.gates[k].set(false, true); const root = new THREE.Group();
  return { root, update(dt) { aim(); world.update(dt, (tm += dt), p); } };
}
