// Dev: viewer.html?m=hero2/view&f=heroView&a={"pose":"title"}
import * as THREE from 'three';
import { createHero, heroGeometry } from './index.js';
export function heroView({ pose = 'title', gear = null, black = false } = {}) { const t = performance.now(), h = createHero(); console.log(`hero ${(performance.now() - t).toFixed(0)}ms geometry ${heroGeometry().ms.toFixed(0)}ms tris ${h.tris}`, Object.entries(heroGeometry().body).map(([k, g]) => `${k} ${g.index.count / 3 | 0}`).join(' ')); if (gear) h.gear(gear); if (black) h.root.traverse((o) => { if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: 0 }); }); window.H = h; return { root: h.root, update: (dt, p) => h.update(dt, { time: p.time, pose }) }; }
