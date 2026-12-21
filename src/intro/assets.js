// Painted textures for the opening, loaded from public/tex/intro. A missing file resolves to null and the caller falls back to pure shader work.
import * as THREE from 'three';
const loader = new THREE.TextureLoader();
export async function loadTex(names, base = `${import.meta.env?.BASE_URL ?? './'}tex/intro/`) {
  const out = {}; await Promise.all(names.map(async (n) => { try { const t = await loader.loadAsync(`${base}${n}.webp`); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; out[n] = t; } catch { out[n] = null; } })); return out;
}
