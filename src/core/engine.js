// Renderer, scenes, resize and adaptive resolution. No game rules here.
import * as THREE from 'three';
import { patchFog, G, SUN_DIR } from '../render/materials.js';
import { buildTextures, loadPainted } from '../render/textures.js';
import { Post } from '../render/post.js';

export function createEngine(canvas) {
  patchFog();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // Post does tone mapping + sRGB
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  buildTextures(renderer);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0304); scene.fog = new THREE.FogExp2(0x5a120a, 0.014);
  const camera = new THREE.PerspectiveCamera(90, 1, 0.08, 900); camera.rotation.order = 'YXZ';
  const vm = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(58, 1, 0.01, 20) };
  const post = new Post(renderer);
  const E = { ready: loadPainted(renderer), renderer, scene, camera, vm, post, time: 0, scale: 1, maxPixelRatio: 1.5, vmVisible: true };
  // Caps internal resolution near 1080p; the paint filter hides the difference.
  E.resize = () => { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, E.maxPixelRatio, Math.max(0.6, Math.sqrt(2.1e6 / (w * h)))) * E.scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); canvas.style.width = '100%'; canvas.style.height = '100%'; for (const c of [camera, vm.camera]) { c.aspect = w / h; c.updateProjectionMatrix(); } post.setSize(Math.floor(w * pr), Math.floor(h * pr)); };
  addEventListener('resize', E.resize); E.resize();
  let acc = 0, n = 0, cool = 0, good = 0, tries = 0; E.adaptive = true;
  E.render = (dt) => {
    E.time += dt; G.uTime.value = E.time; renderer.info.reset(); const c = E.cine; if (c) post.render(c.scene, c.camera, c.vm || null, E.time); else post.render(scene, camera, E.vmVisible ? vm : null, E.time);
  };
  /** Feed real frame time (s). Drops or raises internal resolution to hold 60fps. */
  E.pace = (real) => { if (!E.adaptive || real > 0.2) return; acc += real; n++; if (acc < 1.5) return; const avg = acc / n; acc = n = 0; if (cool-- > 0) return;
    if (avg > 0.0195) { good = 0; cool = 2; if (post.level > 1) post.setQuality(post.level - 1); else if (E.scale > 0.75) { E.scale -= 0.12; E.resize(); } else if (post.level > 0) post.setQuality(0); else if (E.scale > 0.6) { E.scale = Math.max(0.6, E.scale - 0.12); E.resize(); } }
    else if (avg < 0.0175 && tries < 4 && (E.scale < 1 || post.level < 3)) { if (++good >= 8) { good = 0; tries++; cool = 2; if (E.scale < 1) { E.scale = Math.min(1, E.scale + 0.12); E.resize(); } else post.setQuality(post.level + 1); } } else good = 0; };
  return E;
}
/** Standard light rig, shared by game, viewer and viewmodel so models look the same everywhere. */
export function addLights(scene, { shadows = true, size = 2048 } = {}) {
  const hemi = new THREE.HemisphereLight(0x6a4450, 0x5a2210, 1.25);
  const key = new THREE.DirectionalLight(0xff6a34, 2.9); key.position.copy(SUN_DIR).multiplyScalar(60);
  const fill = new THREE.DirectionalLight(0xffe0c4, 1.9); fill.position.set(-14, 26, 30);
  const cool = new THREE.DirectionalLight(0x5a6cff, 0.55); cool.position.set(30, 8, 12);
  if (shadows) { key.castShadow = true; key.shadow.mapSize.set(size, size); const c = key.shadow.camera; c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 160; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05; }
  scene.add(hemi, key, key.target, fill, fill.target, cool, cool.target);
  return { hemi, key, fill, cool, follow(p) { const s = 68 / size, x = Math.round(p.x / s) * s, z = Math.round(p.z / s) * s; key.target.position.set(x, p.y, z); key.position.set(x, p.y, z).addScaledVector(SUN_DIR, 80); fill.target.position.set(x, p.y, z); fill.position.set(x - 14, p.y + 26, z + 30); cool.target.position.set(x, p.y, z); cool.position.set(x + 30, p.y + 8, z + 12); } };
}
