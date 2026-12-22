// Dev viewer entry. ?m=world/view&f=createWorldView&nofloor&a={"pos":[x,y,z],"look":[x,y,z],"mood":"pit","closed":true}. Without pos the viewer camera is kept.
import * as THREE from 'three';
import { buildWorld, moodAt } from './index.js';
export async function createWorldView(args, E) {
  for (const l of E.scene.children.filter((o) => o.isLight || (o.type === 'Object3D' && !o.children.length))) E.scene.remove(l); // the world brings its own rig
  const world = await buildWorld(E); E.world = world; const cam = E.camera, p = new THREE.Vector3(), look = new THREE.Vector3();
  /** E.go([x,y,z],[lx,ly,lz], mood?) moves the camera from the console or shot.mjs --eval. */
  E.go = (pos, to, mood, k) => { if (k !== undefined) world.corrupt('courtyard', k); args.pos = pos; args.look = to; p.set(...pos); look.set(...to); world.update(0.05, E.time, p); world.setMoodNow(mood || moodAt(pos[2]), !!mood); for (let i = 0; i < 40; i++) world.update(0.05, E.time, p); };
  if (args.pos) E.go(args.pos, args.look || [args.pos[0] + 1, args.pos[1] + 2.4, args.pos[2] - 10], args.mood, args.k); if (args.closed) for (const k in world.gates) world.gates[k].set(false, true);
  const root = new THREE.Group(); root.name = 'view';
  return { root: world.root, update(dt) { if (args.pos) { p.set(...args.pos); if (cam.fov !== (args.fov || 90)) { cam.fov = args.fov || 90; cam.updateProjectionMatrix(); } cam.position.copy(p); cam.lookAt(look); } else p.copy(cam.position); world.update(dt, E.time, p); } };
}
