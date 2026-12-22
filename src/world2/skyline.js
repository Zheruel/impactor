// The keep as a silhouette in the storm, visible from the whole march. Uses the same masses as the real one, drawn with the real fog up to a cap, so near and far versions meet without a visible swap.
import * as THREE from 'three';
import { merge } from '../sculpt/parts.js';
import { noise3 } from '../core/util.js';
import { SKYLINE } from './plan.js';
import { G } from '../render/materials.js';
function mass([x, z, w, d, y0, y1, kind]) {
  const h = y1 - y0, out = []; const at = (g, X, Y, Z) => out.push(g.translate(X, Y, Z));
  if (kind === 'wall') { at(new THREE.BoxGeometry(w, h, d), x, y0 + h / 2, z); for (let i = 0; i < w / 5; i++) if (noise3(i * 1.7, x) > -0.55) at(new THREE.BoxGeometry(2.6, 2.2, d), x - w / 2 + 2 + i * 5, y1 + 1, z); }
  else if (kind === 'hall') { at(new THREE.BoxGeometry(w, h * 0.68, d), x, y0 + h * 0.34, z); const s = new THREE.CylinderGeometry(0.001, w * 0.74, h * 0.34, 4, 1).rotateY(Math.PI / 4); s.scale(1, 1, d / w); at(s, x, y0 + h * 0.83, z); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) { at(new THREE.BoxGeometry(3, h * 0.62, 3), x + q * (w / 2 + 5), y0 + h * 0.31, z - d / 2 + 8 + i * 15); at(new THREE.ConeGeometry(2, 9, 4), x + q * (w / 2 + 5), y0 + h * 0.62 + 4, z - d / 2 + 8 + i * 15); } }
  else if (kind === 'spire') { at(new THREE.CylinderGeometry(w * 0.4, w * 0.62, h * 0.7, 8), x, y0 + h * 0.35, z); at(new THREE.CylinderGeometry(w * 0.52, w * 0.42, h * 0.05, 8), x, y0 + h * 0.72, z); at(new THREE.ConeGeometry(w * 0.4, h * 0.27, 8), x + 0.6, y0 + h * 0.865, z); for (let i = 0; i < 4; i++) at(new THREE.ConeGeometry(1.1, h * 0.13, 5), x + Math.cos(i * 1.57 + 0.78) * w * 0.5, y0 + h * 0.79, z + Math.sin(i * 1.57 + 0.78) * w * 0.5); }
  else { const g = new THREE.CylinderGeometry(w * 0.46, w * 0.56, h, 11, 7, false), p = g.attributes.position; if (kind === 'broken') for (let i = 0; i < p.count; i++) { const Y = p.getY(i); if (Y > h * 0.3) p.setY(i, Y - Math.max(0, 0.55 + noise3(p.getX(i) * 0.23 + x, 1, p.getZ(i) * 0.23)) * h * 0.28 * ((Y / h) * 2 - 0.2)); } at(g, x, y0 + h / 2, z); if (kind === 'tower') { at(new THREE.CylinderGeometry(w * 0.56, w * 0.5, h * 0.08, 11), x, y1, z); for (let i = 0; i < 8; i++) if (noise3(i * 2.3, x) > -0.4) at(new THREE.BoxGeometry(w * 0.18, h * 0.07, w * 0.14).rotateY(-i * 0.785).translate(Math.cos(i * 0.785) * w * 0.5, 0, Math.sin(i * 0.785) * w * 0.5), x, y1 + h * 0.07, z); } }
  return out;
}
/** North of this the real inner keep is drawn, south of it only its silhouette (see Batcher.cull). */
export const FAR_HALF_SHOWS = -336;
export function createSkyline() {
  const u = { uFogC: { value: new THREE.Color() }, uDens: { value: 0.014 }, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uGlowDir: G.uGlowDir, uGlowCol: G.uGlowCol, uTime: G.uTime, uFogLow: G.uFogLow, uCap: { value: 0.56 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vR; varying vec3 vN; varying float vY; void main(){ vec3 p = (modelMatrix*vec4(position,1.)).xyz; vR = p - cameraPosition; vN = normal; vY = p.y; vec4 c = projectionMatrix*viewMatrix*vec4(p,1.); gl_Position = c; }',
    fragmentShader: `varying vec3 vR, vN; varying float vY; uniform vec3 uFogC, uSunDir, uSunCol, uGlowDir, uGlowCol; uniform vec2 uFogLow; uniform float uDens, uCap; void main(){ float d = length(vR); vec3 v = vR/d; float k = uFogLow.x, dh = vR.y*k; float low = exp(-max(min(cameraPosition.y,cameraPosition.y+vR.y),0.)*k)*(abs(dh)>.01?(1.-exp(-abs(dh)))/abs(dh):1.); float f = 1.-exp(-pow(d*uDens*(.55+uFogLow.y*low),1.25)); float cap = mix(1., uCap, smoothstep(-8., 20., vY)); cap = mix(cap, uCap - .1, smoothstep(30.,90.,vY)); f = min(f, cap);
      float s = max(dot(v,uSunDir),0.), g = max(dot(normalize(vec3(v.x,0.,v.z)),uGlowDir),0.)*exp(-abs(v.y)*5.); vec3 fc = uFogC*(.75+.5*smoothstep(-.1,.5,v.y)) + uSunCol*(pow(s,6.)*.16+pow(s,40.)*.2) + uGlowCol*pow(g,3.); vec3 c = vec3(.0025,.003,.0035)*(1.2+max(dot(vN,uSunDir),0.)*2.5); gl_FragColor = vec4(mix(c, fc, f), 1.); }` });
  m.polygonOffset = true; m.polygonOffsetFactor = 4; m.polygonOffsetUnits = 200;
  // front wall and the masses behind it are separate: the front hands over to the real wall early, the rest stays until the player is inside
  const root = new THREE.Group(), part = (L) => { const k = new THREE.Mesh(merge(L.flatMap(mass)), m); k.frustumCulled = false; k.renderOrder = -9; root.add(k); return k; }; root.name = 'skyline'; const front = part(SKYLINE.filter((s) => s[1] > -400)), back = part(SKYLINE.filter((s) => s[1] <= -400)); front.position.set(0, -3.5, -5); front.scale.x = 0.99; // just inside the real wall, so it never shows above it
  return { root, material: m, update(p) { front.visible = p.z > -215; back.visible = p.z > FAR_HALF_SHOWS; } };
}
