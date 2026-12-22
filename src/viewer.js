// Dev-only model viewer. ?m=<module path under src>&f=<export>&... See docs/CONTRACT.md.
import * as THREE from 'three';
import { createEngine, addLights } from './core/engine.js';
import { painted } from './render/materials.js';
import { createSky } from './render/skylight.js';
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d);
const E = createEngine(document.getElementById('c')); E.maxPixelRatio = num('pr', 1); E.adaptive = false; E.resize(); E.vmVisible = false; E.post.p.paint = num('paint', 0);
window.E = E; window.THREE = THREE; const mods = import.meta.glob('./**/*.js');
(async () => {
  await E.ready; const lights = addLights(E.scene, { env: E.env }); E.scene.fog.density = num('fog', 0.006); E.scene.add(createSky());
  const m = await mods[`./${q.get('m')}.js`](); const t0 = performance.now(); const fn = m[q.get('f') || 'default']; let args = q.has('a') ? JSON.parse(q.get('a')) : {}; const obj = await fn(args, E); const ms = performance.now() - t0;
  const root = obj.root || obj.mesh || obj; const n = num('n', 1);
  if (root.isObject3D && !root.parent) E.scene.add(root);
  if (!q.has('nofloor')) { const g = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), painted({ tex: 'mud', vertexColors: false, scale: 0.3 })); g.receiveShadow = true; E.scene.add(g); }
  const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  const dist = num('dist', Math.max(s.x, s.y, s.z) * 1.35), yaw = num('yaw', 35) * Math.PI / 180, pitch = num('pitch', 10) * Math.PI / 180; const at = q.has('at') ? new THREE.Vector3(...q.get('at').split(',').map(Number)) : c;
  E.camera.fov = num('fov', 45); E.camera.updateProjectionMatrix();
  E.camera.position.set(at.x + Math.sin(yaw) * Math.cos(pitch) * dist, at.y + Math.sin(pitch) * dist, at.z + Math.cos(yaw) * Math.cos(pitch) * dist); E.camera.lookAt(at); lights.follow(new THREE.Vector3(c.x, 0, c.z));
  const params = q.has('p') ? JSON.parse(q.get('p')) : {}; const T = num('t', -1); const step = (dt) => { if (obj.update) obj.update(dt, { time: E.time, ...params, ...(T >= 0 ? { t: T } : params.action ? { t: (E.time * 0.6) % 1 } : {}) }); };
  for (let i = 0; i < num('warm', 40); i++) { E.time += 1 / 60; step(1 / 60); }
  let last = performance.now(); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!q.has('still')) step(dt); if (q.has('spin')) root.rotation.y += dt * 0.6; E.render(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  document.getElementById('i').textContent = `${q.get('m')}:${q.get('f') || 'default'}  build ${ms.toFixed(0)}ms  tris ${(E.renderer.info.render.triangles / 1000).toFixed(1)}k  size ${s.x.toFixed(2)} x ${s.y.toFixed(2)} x ${s.z.toFixed(2)}`;
  setTimeout(() => { document.getElementById('i').textContent += `  frame-tris ${(E.renderer.info.render.triangles / 1000).toFixed(0)}k calls ${E.renderer.info.render.calls}`; window.READY = true; }, 350);
})().catch((e) => { console.error(e); document.getElementById('i').textContent = String(e.stack || e); window.READY = true; });
