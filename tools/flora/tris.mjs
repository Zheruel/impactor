// Triangles of every flora model per detail level. node tools/flora/tris.mjs
import { growTree, PROTO } from '../../src/world2/flora/grow.js'; import { growPlant, SPEC } from '../../src/world2/flora/plants.js';
const T = (g) => (g ? g.map((x) => Math.round(x.index.count / 3)).join('/') : '-'); const t0 = performance.now();
for (const k in PROTO) console.log(k, ...PROTO[k].slice(0, 2).map((s) => { const p = growTree(k, s); return `wood ${T(p.wood)} leaf ${T(p.leaf)} flesh ${T(p.flesh)}`; })); console.log('trees', Math.round(performance.now() - t0), 'ms');
for (const k in SPEC) console.log(k, Array.from({ length: SPEC[k].v }, (_, v) => T(growPlant(k, v))).join('  '), 'near', SPEC[k].near.join());
