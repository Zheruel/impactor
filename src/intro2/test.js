// Dev entry: viewer.html?m=intro2/test&f=film&nofloor  (then window.F.seek(t); F.render())   &a={"play":1,"from":0} runs it with timing   src/intro2/sheet.mjs makes contact sheets
import * as THREE from 'three';
import { createIntro } from './index.js';
export async function film(args, E) {
  const t0 = performance.now(), it = await createIntro(E, { audio: args.sound ? (await import('../audio/index.js')).audio : null }); window.F = it; console.log(`build ${(performance.now() - t0).toFixed(0)}ms: ${it.marks.slice(1).map(([n, t], i) => `${n} ${(t - it.marks[i][1]).toFixed(0)}`).join(', ')}`);
  E.scene.clear(); E.scene.fog = null; const own = { v: !args.play }; window.OWN = own;
  if (args.play) { const ft = []; window.FT = ft; let prev = 0; it.start(() => { window.DONE = true; }); if (args.from) it.seek(args.from); if (args.fire !== 0) window.AUTO = true; E.render = (dt) => { if (window.DONE) return; const n = performance.now(); if (prev) { ft.push([it.time, n - prev, E.renderer.info.render.triangles, E.renderer.info.render.calls, E.renderer.info.programs.length]); } prev = n; it.update(dt); it.render(dt); }; } else { it.seek(args.t ?? 3); E.render = () => {}; }
  return { root: new THREE.Group(), update() {} };
}
