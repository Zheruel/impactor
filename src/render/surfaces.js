// Scanned surface library. Every set is two tiling 1K textures in public/tex/pbr: <name>_a (albedo, sRGB) and <name>_n (normal x, normal y, roughness).
// mean = average linear albedo, so a surface can be recoloured without losing its real variation. nk = normal strength.
import * as THREE from 'three';
export const SETS = {
  rock: { mean: [0.106, 0.092, 0.079] }, cliff: { mean: [0.058, 0.05, 0.043] }, lichen: { mean: [0.076, 0.075, 0.062] }, mud: { mean: [0.045, 0.04, 0.031] }, leaves: { mean: [0.049, 0.043, 0.037] }, soil: { mean: [0.077, 0.064, 0.046] },
  gravel: { mean: [0.085, 0.081, 0.073] }, slate: { mean: [0.034, 0.032, 0.027] }, wall: { mean: [0.108, 0.093, 0.076] }, block: { mean: [0.033, 0.031, 0.027] }, flag: { mean: [0.068, 0.059, 0.05] }, cobble: { mean: [0.042, 0.037, 0.033] },
  rust: { mean: [0.047, 0.025, 0.015] }, plate: { mean: [0.057, 0.048, 0.04] }, bark: { mean: [0.04, 0.03, 0.021] }, moss: { mean: [0.051, 0.042, 0.026] },
  hide: { mean: [0.145, 0.131, 0.109], nk: 1.7 }, skin: { mean: [0.178, 0.154, 0.122], nk: 1.5 }, flesh: { mean: [0.141, 0.05, 0.044], nk: 1.6 }, bone: { mean: [0.329, 0.304, 0.248], nk: 1.3 }, iron: { mean: [0.046, 0.045, 0.042], nk: 1.4 }, char: { mean: [0.044, 0.043, 0.041], nk: 1.7 },
};
/** Older names used by models written before the library existed. */
export const ALIAS = { stone: 'rock', scales: 'hide', metal: 'iron', dirt: 'mud' };
export const setName = (n) => (SETS[n] ? n : ALIAS[n] || 'rock');
let aniso = 8, L = null; const wait = [];
function tex(file, srgb) {
  L ||= new THREE.TextureLoader(); const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  wait.push(new Promise((res) => L.load(`${import.meta.env?.BASE_URL ?? './'}tex/pbr/${file}.webp`, (q) => { t.image = q.image; t.needsUpdate = true; res(); }, undefined, () => { console.warn('texture missing', file); res(); }))); return t;
}
/** { a, n, mean, nk } for a set name (or old alias). Loads on first use; await texturesReady() before showing anything. */
export function surface(name) { const s = SETS[setName(name)]; if (!s.a) { s.a = tex(`${setName(name)}_a`, true); s.n = tex(`${setName(name)}_n`, false); s.meanV = new THREE.Vector3(...s.mean); s.nk ??= 1; } return s; }
export async function texturesReady() { let n = -1; while (n !== wait.length) { n = wait.length; await Promise.all(wait); } }
export function initSurfaces(renderer) { aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); }
