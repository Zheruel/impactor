// Dev page for the effects: fx-test.html?e=<effect>. Click to play it again, keys 1-9 change the camera distance.
//  &strip=0,0.05,0.1,...  renders those moments (seconds after the start) into one contact sheet. &tile=480x270 &cols=4 &cam=x,y,z &at=x,y,z &fov=60 &mood=dark &rain=1
//  &bench=1  plays a heavy fight and reports CPU and GPU time with and without effects.
import * as THREE from 'three';
import { createEngine, addLights } from '../core/engine.js';
import { painted, G } from '../render/materials.js';
import { createSky } from '../render/skylight.js';
import { Physics } from '../game/physics.js';
import { texturesReady } from '../render/surfaces.js';
import { noise3, fbm3 } from '../core/util.js';
import { Sculpt } from '../sculpt/sdf.js';
import { Gore } from '../enemies/gore.js';
import { FX } from './fx.js';
import { LENS, LENS_GLSL } from './lens.js';
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? parseFloat(q.get(k)) : d), vec = (k, d) => new THREE.Vector3(...(q.has(k) ? q.get(k).split(',').map(Number) : d)), V = THREE.Vector3, info = document.getElementById('i');
const tile = (q.get('tile') || '480x270').split('x').map(Number), strip = q.get('strip')?.split(',').map(Number), cv = document.getElementById('c');
const E = createEngine(cv); E.maxPixelRatio = num('pr', 1); E.adaptive = false; E.vmVisible = false; E.post.p.paint = 0; window.E = E; window.THREE = THREE;
if (strip) { E.resize = () => {}; E.renderer.setPixelRatio(1); E.renderer.setSize(tile[0], tile[1], false); cv.style.display = 'none'; for (const c of [E.camera, E.vm.camera]) { c.aspect = tile[0] / tile[1]; c.updateProjectionMatrix(); } E.post.setSize(tile[0], tile[1]); } else E.resize();
// The same edit that post.js needs (see LENS_GLSL).
{ const f = E.post.final; if (!f.uniforms.tLens) { f.uniforms.tLens = LENS.t; f.uniforms.lensK = LENS.k; f.fragmentShader = f.fragmentShader.replace('uniform vec3 flashColor;', `${LENS_GLSL.uniforms} uniform vec3 flashColor;`).replace('vec2 uv=vUv;', `vec2 uv=vUv; ${LENS_GLSL.shift}`).replace('col*=exposure;', `${LENS_GLSL.tint} col*=exposure;`); } }

function level(s) {
  const geo = [], add = (g, mat, x = 0, y = 0, z = 0, ry = 0) => { g.rotateY(ry).translate(x, y, z); const m = new THREE.Mesh(g, mat); m.receiveShadow = m.castShadow = true; s.add(m); const n = g.index ? g.toNonIndexed() : g; geo.push(n.attributes.position.array); return m; };
  const g = new THREE.PlaneGeometry(90, 90, 180, 180).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, noise3(x * 0.35, z * 0.35, 1) * 0.10 + noise3(x * 1.1, z * 1.1, 5) * 0.025); } g.computeVertexNormals(); add(g, painted({ tex: 'mud', vertexColors: false, scale: 0.3 })).castShadow = false;
  add(new THREE.BoxGeometry(7, 4, 0.6), painted({ tex: 'wall', vertexColors: false, scale: 0.35 }), 0, 1.9, -4.2); add(new THREE.BoxGeometry(0.6, 4, 5), painted({ tex: 'block', vertexColors: false, scale: 0.35 }), -3.8, 1.9, -2); add(new THREE.BoxGeometry(1.6, 1.8, 0.12), painted({ tex: 'bark', vertexColors: false, scale: 0.6 }), 4.6, 0.9, -2.6, -0.5); add(new THREE.BoxGeometry(1.4, 1.6, 0.1), painted({ tex: 'plate', vertexColors: false, scale: 0.6, metal: 0.8 }), 6.4, 0.8, -1.6, -0.7);
  let n = 0; for (const a of geo) n += a.length; const all = new Float32Array(n); n = 0; for (const a of geo) { all.set(a, n); n += a.length; } const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.BufferAttribute(all, 3)); return c;
}
let body = null;
/** A crude creature to cut up. */
function dummy() {
  if (!body) { const s = new Sculpt({ cell: 0.04, bones: [{ name: 'body', pos: [0, 1.1, 0] }, { name: 'neck', parent: 'body', pos: [0, 1.6, 0.3] }, { name: 'head', parent: 'neck', pos: [0, 1.9, 0.55] }, { name: 'armL', parent: 'body', pos: [0.38, 1.45, 0.15] }, { name: 'handL', parent: 'armL', pos: [0.62, 0.95, 0.4] }, { name: 'armR', parent: 'body', pos: [-0.38, 1.45, 0.15] }, { name: 'handR', parent: 'armR', pos: [-0.62, 0.95, 0.4] }] }); s.ellipsoid('body', [0, 1.2, 0], [0.4, 0.5, 0.45], { k: 0.15 }).limb('neck', [0, 1.5, 0.25], [0, 1.85, 0.5], 0.22, 0.16, { k: 0.12 }).ellipsoid('head', [0, 1.95, 0.7], [0.17, 0.17, 0.32], { k: 0.08 }); s.sym((x, k) => s.limb(`arm${k}`, [0.36 * x, 1.45, 0.15], [0.62 * x, 0.95, 0.4], 0.14, 0.09, { k: 0.08 }).limb(`hand${k}`, [0.62 * x, 0.95, 0.4], [0.6 * x, 0.6, 0.8], 0.1, 0.05, { k: 0.05 })); for (const x of [-1, 1]) s.limb('body', [0.22 * x, 1, 0], [0.28 * x, 0.08, 0], 0.22, 0.1, { k: 0.12 }); s.displace((x, y, z) => fbm3(x * 5, y * 5, z * 5, 3) * 0.05, 0.05); body = s.build({ paint: (i, c) => c.setHex(0x5b5347).multiplyScalar(0.75 + 0.35 * i.ny) }); }
  const mat = painted({ tex: 'hide', space: 'object', scale: 1.3, gore: true }), r = body.instantiate({ skin: mat }), gore = new Gore({ mesh: r.mesh, bones: r.bones, mats: [mat], regions: { armL: { bones: ['armL', 'handL'], r: 0.14 }, armR: { bones: ['armR', 'handR'], r: 0.14 }, head: { bones: ['neck', 'head'], r: 0.19 } } }); return { root: r.root, gore, update() { gore.after(); } };
}
const UP = new V(0, 1, 0), F = new V(0, 0, -1);
/** Each: what it shows, camera position and target, and what happens at time 0. */
const SHOW = {
  blood: { cam: [2.3, 1.5, 1.6], at: [0, 1.05, -0.8], go: (f) => f.blood(new V(0, 1.4, 0), new V(0.25, 0.35, -0.8), 3) },
  hit: { cam: [1.4, 1.5, 2.4], at: [0, 1.2, 0], go: (f) => { for (let i = 0; i < 6; i++) f.blood(new V((i % 3) * 0.1 - 0.1, 1.3 + (i >> 1) * 0.08, 0), new V(0, 0.35, -0.8), 0.7); } },
  wall: { cam: [1.2, 1.6, -0.6], at: [0, 1.2, -3.9], go: (f) => f.blood(new V(0, 1.6, -2.4), new V(0.1, 0.25, -1), 4) },
  spurt: { cam: [2.2, 1.5, 2.2], at: [0.5, 0.9, 0], go: (f, x) => { const o = (x.o ||= new THREE.Object3D()); o.position.set(0, 1.4, 0); o.quaternion.setFromUnitVectors(UP, new V(0.8, 0.5, 0.1).normalize()); E.scene.add(o); f.spurt(o, 3); } },
  pool: { cam: [0.9, 1.6, 2.2], at: [0, 0, 0], go: (f) => f.pool(new V(0, 0.1, 0), 0.9) },
  burst: { cam: [2.8, 1.7, 3.2], at: [0, 0.9, -0.6], go: (f) => f.burst(new V(0, 1.2, 0), new V(0.2, 0, -1).normalize(), 1.6, { height: 1.9 }) },
  limb: { cam: [2.8, 1.7, 3.4], at: [0.6, 0.7, -0.4], go: (f, x) => { if (x.c) E.scene.remove(x.c.root); const c = (x.c = dummy()); E.scene.add(c.root); c.root.updateMatrixWorld(true); const cut = (n, v, w) => { const h = c.gore.sever(n); f.limb(h, v, w); f.spurt(h.stump, 3); f.blood(h.point, v.clone().normalize(), 2.6); }; cut('head', new V(2.2, 3.4, -1.2), 9); cut('armR', new V(-1.6, 2.2, 1.4), 12); } },
  shots: { cam: [0.6, 1.6, 0.4], at: [0.2, 1.2, -4], go: (f) => { const m = new V(0.3, 1.3, -0.4); f.muzzle(m, F); f.light(m, [4, 1.7, 0.5], 110, 0.09, 24); for (let i = 0; i < 14; i++) { const p = new V(0.2 + (Math.random() - 0.5) * 1.3, 1.3 + (Math.random() - 0.5) * 1.1, -3.9); f.tracer(m, p); f.impact(p, new V(0, 0, 1), { surface: 'stone' }); } } },
  mud: { cam: [0.5, 1.5, 1.4], at: [0, 0.1, -1], go: (f) => { for (let i = 0; i < 9; i++) { const p = new V((Math.random() - 0.5) * 1.4, 0, -1 + (Math.random() - 0.5)); p.y = f.phys.ground(p.x, 2, p.z).y; f.impact(p, UP, { surface: 'mud' }); } } },
  wood: { cam: [3.6, 1.3, -0.4], at: [4.6, 0.9, -2.6], go: (f) => { for (let i = 0; i < 8; i++) hitAt(f, new V(3.7, 1.3, -0.6), new V(4.6 + (Math.random() - 0.5) * 0.9, 0.9 + (Math.random() - 0.5), -2.6), 'wood'); } },
  iron: { cam: [5.2, 1.3, 0.4], at: [6.4, 0.8, -1.6], go: (f) => { for (let i = 0; i < 8; i++) hitAt(f, new V(5.2, 1.3, 0.2), new V(6.4 + (Math.random() - 0.5) * 0.7, 0.8 + (Math.random() - 0.5) * 0.9, -1.6), 'iron'); } },
  water: { cam: [0.4, 1.0, 1.3], at: [0, 0.3, -1], go: (f) => { for (let i = 0; i < 5; i++) f.impact(new V((Math.random() - 0.5) * 1.4, 0.02, -1 + (Math.random() - 0.5) * 0.8), UP, { surface: 'water' }); } },
  explosion: { cam: [0.5, 1.8, 8], at: [0, 1.7, 0], go: (f) => f.explosion(new V(0, 0.6, 0), num('size', 1.4)) },
  fire: { cam: [0.4, 1.7, 6], at: [0.3, 1.2, 0], go: (f, x) => { if (x.on) return; x.on = true; f.fire(new V(-2.2, 1.6, 0), { kind: 'torch', light: 9 }); f.fire(new V(-0.6, 0.6, 0), { kind: 'brazier', light: 20 }); f.fire(new V(2.2, 0.05, -0.5), { kind: 'wreck', light: 40 }); } },
  column: { cam: [0, 1.8, 40], at: [0, 14, 0], go: (f, x) => { if (x.on) return; x.on = true; f.column(new V(0, 0, 0), { height: 34, radius: 3 }); f.fire(new V(0, 0, 0), { kind: 'wreck', size: 2.2 }); } },
  parry: { cam: [0, 1.75, 1.4], at: [0, 1.5, -1], go: (f) => f.parry(new V(0, 1.55, 0.3), F, true) },
  wave: { cam: [0, 1.8, 12], at: [0, 0.6, 0], go: (f) => f.hazardWave(new V(0, 0, 0), 17, 15) },
  shot: { cam: [2.2, 1.7, 6], at: [0, 1.4, 0], go: (f, x) => { x.s = [{ pos: new V(-5, 1.5, 0), vel: new V(11, 0, 1), size: 0.26, parryable: true }, { pos: new V(-5, 2.1, -1), vel: new V(11, 0, 1), size: 0.26 }, { pos: new V(-4, 0.9, 1), vel: new V(9, 0, 1), size: 0.3, back: true, perfect: true }]; }, tick: (f, x, dt) => { for (const s of x.s || []) { s.pos.addScaledVector(s.vel, dt); f.shot(s, dt); } } },
  spawn: { cam: [0.5, 1.8, 6], at: [0, 1.0, 0], go: (f) => f.spawn(new V(0, 0, 0), 1) },
  smoke: { cam: [0.5, 1.8, 7], at: [0, 1.0, 0], go: (f) => f.smoke(new V(0, 0, 0), 8, { spread: 1.4, size: 1.4 }) },
  lens: { cam: [0, 1.7, 3], at: [0, 1.3, -4], go: (f) => f.lens(1) },
  rain: { cam: [0, 1.7, 4], at: [0, 1.0, -4], go: (f) => { f.weather.set({ rain: 1, mist: 0.8, ash: 0.4, wind: { x: 3, z: 1 }, seconds: 0 }); if (q.has('bolt')) f.weather.strike(1); } },
  ash: { cam: [0, 1.7, 4], at: [0, 1.4, -4], go: (f) => f.weather.set({ ash: 1, mist: 1, rain: 0, seconds: 0 }) },
};
function hitAt(f, a, b, s) { const d = b.clone().sub(a).normalize(), h = f.phys.raycast(a, d, 12); if (h) f.impact(h.point, h.normal, { surface: s }); }
(async () => {
  await E.ready; const lights = addLights(E.scene, { env: E.env }); if (q.get('mood') === 'dark') { lights.key.intensity = 0.25; E.scene.environmentIntensity = 0.18; } E.scene.fog.density = num('fog', 0.012); E.scene.add(createSky()); const phys = new Physics(level(E.scene)); phys.setGates({}); lights.follow(new V(0, 0, 0)); await texturesReady();
  const fx = (window.fx = new FX(E, phys)); await fx.ready; const name = q.get('e') || 'blood', s = SHOW[name] || SHOW.blood, x = {}, c = E.camera; c.fov = num('fov', 62); c.position.copy(vec('cam', s.cam)); c.lookAt(vec('at', s.at)); c.updateProjectionMatrix(); if (q.has('rain')) fx.weather.set({ rain: num('rain', 1), mist: 0.6, seconds: 0 });
  fx.warm(new V(0, 1, 0)); const w0 = name === 'limb' ? dummy() : null; if (w0) { E.scene.add(w0.root); w0.root.updateMatrixWorld(true); fx.limb(w0.gore.sever('armL'), new V(), 1); } fx.update(0.016); E.scene.updateMatrixWorld(true); await E.renderer.compileAsync(E.scene, c); E.render(0.016); if (w0) E.scene.remove(w0.root); fx.clear(); if (!q.has('rain') && name !== 'rain') fx.weather.set({ rain: 0, ash: 0, mist: 0, seconds: 0 }); fx.weather.p.rain = q.has('rain') ? 1 : 0; fx.weather.p.ash = 0; E.render(0.016); const programs = E.renderer.info.programs.length;
  const step = (dt) => { s.tick?.(fx, x, dt); x.c?.update?.(dt); fx.update(dt); };
  if (q.has('bench')) return bench(fx, x, programs);
  if (strip) {
    const cols = num('cols', Math.min(4, strip.length)), rows = Math.ceil(strip.length / cols), o = document.getElementById('s'), g = o.getContext('2d'); o.style.display = 'block'; o.width = cols * tile[0]; o.height = rows * tile[1]; o.style.width = `${o.width}px`; o.style.height = `${o.height}px`; for (let i = 0; i < num('warm', 0); i++) step(1 / 60); s.go(fx, x); let t = 0;
    for (let i = 0; i < strip.length; i++) { while (t < strip[i] - 1e-4) { const dt = Math.min(1 / 90, strip[i] - t); step(dt); t += dt; E.time += dt; if (strip[i] - t < 0.03) E.render(0); } if (!strip[i]) step(0.0001); E.render(0); g.drawImage(cv, (i % cols) * tile[0], Math.floor(i / cols) * tile[1], tile[0], tile[1]); g.fillStyle = '#ffcf9a'; g.font = '12px monospace'; g.fillText(`${strip[i].toFixed(2)}s`, (i % cols) * tile[0] + 6, Math.floor(i / cols) * tile[1] + 14); }
    const np = E.renderer.info.programs.length; info.textContent = `${name} sprites ${fx.sp.n} bits ${fx.bits.n} chunks ${fx.chunks.active} calls ${E.renderer.info.render.calls} shaders +${np - programs}`; window.READY = true; return;
  }
  document.getElementById('m').innerHTML = Object.keys(SHOW).map((k) => `<a href="?e=${k}">${k}</a>`).join(''); const play = () => s.go(fx, x); play(); addEventListener('pointerdown', (e) => { if (e.target.tagName !== 'A') play(); }); let last = performance.now(), slow = num('slow', 1); const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000) * slow; last = now; step(dt); E.render(dt); info.textContent = `${name}  sprites ${fx.sp.g.instanceCount} bits ${fx.bits.n}`; requestAnimationFrame(loop); }; requestAnimationFrame(loop); setTimeout(() => (window.READY = true), num('ready', 500));
})().catch((e) => { console.error(e); info.textContent = String(e.stack || e); window.READY = true; });

/** Heavy fight: crowd dying, shotgun, explosions, fires, storm. GPU time is the difference between frames with and without effects, each closed with a one pixel read. */
async function bench(fx, x, programs) {
  const c = E.camera, gl = E.renderer.getContext(), px = new Uint8Array(4), sec = num('sec', 8), R = (a, b) => a + (b - a) * Math.random(), at = () => new V(R(-3, 4), R(0.8, 1.5), R(-3.2, 1)); c.position.set(0.5, 1.75, 4.5); c.lookAt(0.3, 1, -2); fx.weather.set({ rain: 1, ash: 0.5, mist: 0.8, seconds: 0 }); fx.fire(new V(2.5, 0, -2), { kind: 'wreck', light: 30 }); fx.fire(new V(-2.6, 0.8, -1.5), { kind: 'brazier' }); fx.column(new V(-10, 0, -40), {}); for (let i = 0; i < 24; i++) fx.pool(new V(R(-3, 3), 0.1, R(-3, 2)), 0.7);
  const F2 = new V(0, 0, -1), cpu = [], full = [], bare = []; let t = 0, ns = 0, nx = 0, nb = 0, n = 0, calls = 0; const all = [fx.sp.mesh, fx.bits.mesh, fx.strands.mesh, fx.trails.mesh, fx.decals.mesh, fx.weather.group, ...fx.chunks.sets.map((s) => s.mesh)]; const timed = () => { gl.finish(); const a = performance.now(); E.render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - a; };
  while (t < sec) {
    const dt = 1 / 60; t += dt; if ((ns -= dt) <= 0) { ns = 0.7; const m = new V(0.4, 1.5, 4); fx.muzzle(m, F2); for (let i = 0; i < 12; i++) { const p = new V(R(-1.5, 1.5), R(0.5, 2.5), -3.9); fx.tracer(m, p); if (i % 3) fx.blood(at(), new V(0, 0.35, -0.7), 1); else fx.impact(p, new V(0, 0, 1), { surface: 'stone' }); } } if ((nb -= dt) <= 0) { nb = 1.1; fx.burst(at(), F2, 1.5, { height: 1.9 }); } if ((nx -= dt) <= 0) { nx = 2.6; fx.explosion(new V(R(-2, 2), 0.5, R(-3, 0)), 1.2); fx.hazardWave(new V(0, 0, -2), 14, 14); fx.parry(new V(0, 1.6, 3), F2, true); }
    const a = performance.now(); fx.update(dt); cpu.push(performance.now() - a); if (n++ % 3 === 0) { timed(); full.push(Math.min(timed(), timed(), timed())); calls = E.renderer.info.render.calls; for (const o of all) { o.userData.v = o.visible; o.visible = false; } timed(); bare.push(Math.min(timed(), timed(), timed())); calls -= E.renderer.info.render.calls; for (const o of all) o.visible = o.userData.v; } else E.render(0); if (n % 10 === 0) await new Promise((r) => setTimeout(r));
  }
  const avg = (a) => a.reduce((p, v) => p + v, 0) / a.length, top = (a) => [...a].sort((p, v) => p - v)[(a.length * 0.95) | 0], d = full.map((v, i) => v - bare[i]); window.BENCH = { size: [E.post.w, E.post.h], cpuAvg: +avg(cpu).toFixed(2), cpu95: +top(cpu).toFixed(2), gpuAvg: +avg(d).toFixed(2), gpuMedian: +[...d].sort((p, v) => p - v)[d.length >> 1].toFixed(2), gpu95: +top(d).toFixed(2), frame: +avg(full).toFixed(2), bare: +avg(bare).toFixed(2), calls, sprites: fx.sp.n, bits: fx.bits.n, chunks: fx.chunks.active, decals: fx.decals.count, shadersCompiledInPlay: E.renderer.info.programs.length - programs }; info.textContent = JSON.stringify(window.BENCH); window.READY = true;
}
