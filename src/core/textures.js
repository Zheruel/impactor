// Drop-in for THREE.TextureLoader that decodes away from the main thread, so uploading a picture does not hold a frame.
import * as THREE from 'three';
const HOW = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
const plain = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url; });
/** Fills t with the picture at url. */
export async function fill(t, url) {
  const r = await fetch(url); if (!r.ok || (r.headers.get('content-type') || '').includes('html')) throw new Error(`${url}: ${r.status}`);
  try { t.image = await createImageBitmap(await r.blob(), HOW); t.flipY = false; } catch { t.image = await plain(url); t.flipY = true; } t.needsUpdate = true; return t;
}
export class TexLoader {
  load(url, done, _, fail) { const t = new THREE.Texture(); fill(t, url).then(() => done?.(t), (e) => (fail ? fail(e) : console.warn('texture missing', url))); return t; }
  loadAsync(url) { return fill(new THREE.Texture(), url); }
}
