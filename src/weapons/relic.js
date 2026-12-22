// Close-up surface layers for the weapons: edge wear, grime in seams, scratches, bone cracks and engraving, on top of the shared painted() material.
import * as THREE from 'three';
import { painted } from '../render/materials.js';
import { rng, TAU } from '../core/util.js';

/** Stage light of the hero, built into his materials so the title does not add lights (that would recompile the whole level). View space: a cold key from the upper left, hot rims from behind. */
export const STAGE = { uKKey: { value: new THREE.Color(0.95, 1.05, 1.25) }, uKBack: { value: new THREE.Color(2.5, 0.85, 0.26) } };
/** Rim colour of everything in the first-person view. The viewmodel tints it toward the sky the player stands under. */
export const VM = { uRimColor: { value: new THREE.Color(0.5, 0.56, 0.72) } };

// ---- textures drawn once on a canvas
const N = 1024;
const cv = (w = N, h = N) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineCap = x.lineJoin = 'round'; return x; };
const wrap = (x, fn) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { x.setTransform(1, 0, 0, 1, a, b); fn(); } x.setTransform(1, 0, 0, 1, 0, 0); };
const path = (x, p) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); };
let relic = null;
/** R = cracks, G = scratches and nicks, B = chipped patches, A = soft stain around the cracks. Tiles. */
function relicTex() {
  if (relic) return relic;
  const r = rng(41), cr = cv(), sc = cv(), ch = cv(), st = cv(), lines = [];
  const walk = (x, y, a, n, w) => {
    const p = [[x, y]];
    for (let i = 0; i < n; i++) { a += r.range(-0.55, 0.55); x += Math.cos(a) * r.range(7, 17); y += Math.sin(a) * r.range(7, 17); p.push([x, y]); if (w > 2 && r() < 0.13) walk(x, y, a + r.sign() * r.range(0.5, 1.1), (n * 0.45) | 0, w * 0.6); }
    lines.push([p, w]);
  };
  for (let i = 0; i < 24; i++) walk(r() * N, r() * N, (r() < 0.5 ? 1 : -1) * Math.PI / 2 + r.range(-0.5, 0.5), r.int(12, 44), r.range(2.6, 6.5));
  for (const [p, w] of lines) {
    wrap(st, () => { for (const [k, al] of [[9, 0.1], [5.5, 0.14], [3, 0.22]]) { st.strokeStyle = `rgba(255,255,255,${al})`; st.lineWidth = w * k; path(st, p); st.stroke(); } });
    wrap(cr, () => { cr.strokeStyle = '#fff'; for (let i = 1; i < p.length; i++) { cr.lineWidth = Math.max(1, w * (1 - i / p.length) ** 0.7); path(cr, [p[i - 1], p[i]]); cr.stroke(); } });
  }
  for (let i = 0; i < 190; i++) {
    const x = r() * N, y = r() * N, a = (r() < 0.6 ? 1.1 : r() * 3.1) + r.range(-0.3, 0.3), l = r() < 0.35 ? r.range(6, 20) : r.range(40, 260), w = l < 20 ? r.range(3, 7) : r.range(1, 3.2), b = r.range(-0.12, 0.12) * l, al = r.range(0.25, 1), c = Math.cos(a), s = Math.sin(a);
    wrap(sc, () => { sc.strokeStyle = `rgba(255,255,255,${al})`; sc.lineWidth = w; sc.beginPath(); sc.moveTo(x, y); sc.quadraticCurveTo(x + c * l * 0.5 - s * b, y + s * l * 0.5 + c * b, x + c * l, y + s * l); sc.stroke(); });
  }
  for (let i = 0; i < 70; i++) {
    const x = r() * N, y = r() * N, R = r.range(6, 34) * (r() < 0.2 ? 1.8 : 1), n = r.int(6, 11), p = [];
    for (let j = 0; j < n; j++) { const a = (j / n) * TAU, q = R * r.range(0.45, 1.15); p.push([x + Math.cos(a) * q * 1.3, y + Math.sin(a) * q]); }
    wrap(ch, () => { ch.fillStyle = '#fff'; path(ch, p); ch.fill(); });
  }
  const D = [cr, sc, ch, st].map((x) => x.getImageData(0, 0, N, N).data), o = new Uint8Array(N * N * 4);
  for (let i = 0; i < o.length; i += 4) for (let k = 0; k < 4; k++) o[i + k] = D[k][i];
  relic = new THREE.DataTexture(o, N, N);
  Object.assign(relic, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  return relic;
}

// Engraving sheets, white = brass inlay.
const ENG = {};
const DRAW = {
  /** Side plate of the Jawbreaker: a coiled ammonite between tooth rows, framed by a double border. */
  plate(x, w, h) {
    x.strokeStyle = x.fillStyle = '#fff';
    for (const [m, l] of [[30, 16]]) { const c = 42; x.lineWidth = l; path(x, [[m + c, m], [w - m - c, m], [w - m, m + c], [w - m, h - m - c], [w - m - c, h - m], [m + c, h - m], [m, h - m - c], [m, m + c]]); x.closePath(); x.stroke(); }
    const cx = w * 0.5, cy = h * 0.5, R = h * 0.33, T = 2.6 * TAU, rad = (t) => R * Math.exp(-(T - t) * 0.155), P = (t, q) => [cx + Math.cos(t) * q, cy + Math.sin(t) * q], coil = [];
    for (let t = 0; t <= T; t += 0.06) coil.push(P(t, rad(t)));
    x.lineWidth = 17; path(x, coil); x.stroke(); x.lineWidth = 11;
    for (let t = T - TAU * 2.1; t < T; t += TAU / 13) { const a = rad(t) * 0.95, b = rad(t - TAU) * 1.1; path(x, [P(t, a), P(t - 0.1, (a + b) / 2), P(t - 0.04, b)]); x.stroke(); }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) for (const u of [-1, 1]) { const px = cx + s * (R + 62 + i * 74), L = 130 - i * 26, y0 = cy + u * h * 0.36; path(x, [[px - 30, y0], [px + 30, y0], [px + s * 7, y0 - u * L]]); x.closePath(); x.fill(); }
      x.lineWidth = 14; path(x, [[cx + s * (R + 26), cy], [cx + s * (R + 262), cy]]); x.stroke();
    }
  },
};
const engTex = (k) => {
  if (ENG[k]) return ENG[k];
  const x = cv(1024, 512); DRAW[k](x, 1024, 512); const t = new THREE.CanvasTexture(x.canvas);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return (ENG[k] = t);
};

// ---- hard edges
/** Bakes the distance to sharp convex (aKE) and concave (aKC) edges into the geometry, stored as 1 - metres, so geometry without them reads as "far from any edge". Returns non-indexed data with a trivial index; groups survive. */
export function bakeEdges(src, { angle = 27 } = {}) {
  const g = src.index ? src.toNonIndexed() : src, p = g.attributes.position.array, n = p.length / 9, cosA = Math.cos((angle * Math.PI) / 180), ids = new Int32Array(n * 3), hash = new Map();
  let id = 0;
  for (let i = 0; i < n * 3; i++) { const k = `${Math.round(p[i * 3] * 5e4)},${Math.round(p[i * 3 + 1] * 5e4)},${Math.round(p[i * 3 + 2] * 5e4)}`; let v = hash.get(k); if (v === undefined) hash.set(k, (v = id++)); ids[i] = v; }
  const fn = new Float32Array(n * 3), ct = new Float32Array(n * 3), edges = new Map();
  for (let t = 0; t < n; t++) {
    const o = t * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z);
    if (l < 1e-11) continue;
    for (let k = 0; k < 3; k++) { fn[t * 3 + k] = [x, y, z][k] / l; ct[t * 3 + k] = (p[o + k] + p[o + 3 + k] + p[o + 6 + k]) / 3; }
    for (let e = 0; e < 3; e++) { const a = ids[t * 3 + e], b = ids[t * 3 + ((e + 1) % 3)], k = a < b ? a * 4194304 + b : b * 4194304 + a, q = edges.get(k); if (q) q.push(t * 3 + e); else edges.set(k, [t * 3 + e]); }
  }
  const E = new Float32Array(n * 9), C = new Float32Array(n * 9);
  const mark = (A, te) => {
    const t = (te / 3) | 0, e = te % 3, o = t * 9, i0 = o + e * 3, i1 = o + ((e + 1) % 3) * 3, i2 = o + ((e + 2) % 3) * 3, dx = p[i1] - p[i0], dy = p[i1 + 1] - p[i0 + 1], dz = p[i1 + 2] - p[i0 + 2], ex = p[i2] - p[i0], ey = p[i2 + 1] - p[i0 + 1], ez = p[i2 + 2] - p[i0 + 2];
    A[i0 + e] = A[i1 + e] = 1; A[i2 + e] = 1 - Math.hypot(dy * ez - dz * ey, dz * ex - dx * ez, dx * ey - dy * ex) / (Math.hypot(dx, dy, dz) || 1);
  };
  for (const q of edges.values()) {
    if (q.length !== 2) continue;
    const a = ((q[0] / 3) | 0) * 3, b = ((q[1] / 3) | 0) * 3;
    if (fn[a] * fn[b] + fn[a + 1] * fn[b + 1] + fn[a + 2] * fn[b + 2] > cosA) continue;
    const s = (ct[b] - ct[a]) * fn[a] + (ct[b + 1] - ct[a + 1]) * fn[a + 1] + (ct[b + 2] - ct[a + 2]) * fn[a + 2], A = s < 0 ? E : C;
    mark(A, q[0]); mark(A, q[1]);
  }
  g.setAttribute('aKE', new THREE.BufferAttribute(E, 3)); g.setAttribute('aKC', new THREE.BufferAttribute(C, 3)); g.setIndex([...Array(n * 3).keys()]);
  return g;
}

// ---- layered material
const HEAD = /* glsl */`
  uniform sampler2D tKRel; uniform float uKRel, uKWear, uKAge; varying vec3 vKE, vKC; float kR, kM, kH, kAO, kW;
  #ifdef K_ENGRAVE
    uniform sampler2D tKEng; uniform vec4 uKEng;
  #endif
  vec4 kRelS(vec3 p, vec3 w){ return texture2D(tKRel,p.zy)*w.x+texture2D(tKRel,p.xz)*w.y+texture2D(tKRel,p.xy)*w.z; }
`;
const LAYER = {
  // forged black iron: oily dark skin, bare steel where it rubs, rust and soot where it cannot
  iron: /* glsl */`
    float nz=clamp(R.b*.45+pTone*1.1-.15,0.,1.), pat=smoothstep(.38,.6,big2*.6+pTone*.4+R.a*.15); kW=smoothstep(uKWear*(.05+1.5*nz*(.25+.75*pat)),0.,dE)*(.3+.7*pat); kW=max(kW*.95,smoothstep(.55,1.,R2.g)*.45*uKAge);
    float chip=R2.b*smoothstep(.35,.7,pTone)*uKAge, gr=clamp(smoothstep(.016*(.5+pTone),0.,dC)+(1.-pCav)*.5,0.,1.);
    diffuseColor.rgb*=.75+.5*R2.b;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.055,.035)*(.6+pTone),clamp(chip*.45+gr*.55*smoothstep(.45,.7,big2),0.,.7));
    diffuseColor.rgb*=1.-.65*gr; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.49,.50)*(.7+.6*pTone),kW);
    kR=mix(clamp(.34+.34*(1.-pTone)+gr*.3+chip*.2,.2,.95),.27,kW); kM=mix(.82-gr*.5,1.,kW); kH=-R2.g*.35-chip*.35-smoothstep(.002,.0,dC)*.4; kAO=1.-.55*gr;`,
  // brass and hell-gold: bright on the edges, brown patina in the lows
  gold: /* glsl */`
    kW=smoothstep(uKWear*(.3+1.2*pTone),0.,dE); float gr=clamp(smoothstep(.012,0.,dC)+(1.-pCav)*.7+R.b*.35,0.,1.);
    diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.6*pTone),vec3(.07,.035,.02),gr*.75); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.66,.32),kW*.8);
    kR=mix(.42+.3*gr,.24,kW); kM=mix(.9,1.,kW)-gr*.4; kH=-R2.g*.3; kAO=1.-.4*gr;`,
  // old bone: stained cracks, polished ridges, dirt in the pores
  bone: /* glsl */`
    kW=smoothstep(uKWear*(.3+1.2*pTone),0.,dE)*.7; float ck=smoothstep(.25,.8,R.r)*uKAge, stn=R.a*uKAge, gr=smoothstep(.012,0.,dC)*.8;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.45,.38,.27),clamp(stn*.8+gr+R2.b*.3,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.01,.007),ck*.92);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.76,.58),kW); diffuseColor.rgb*=1.-.3*R2.g*uKAge;
    kR=clamp(.38+.3*(1.-pTone)+.3*ck+.2*stn-kW*.12,.25,.95); kM=0.; kH=-ck*.7-R2.b*.12; kAO=1.-.5*ck;`,
  // ash-grey hide of a buried giant: pores, soot, thin old scars
  skin: /* glsl */`
    kW=0.; float ck=smoothstep(.3,.9,R2.r)*uKAge;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.4,.36,.35),clamp(R.a*.6*uKAge+R2.b*.3,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.035,.032),ck*.75);
    kR=clamp(.62-.2*pTone+R2.b*.2,.36,.95); kM=0.; kH=-ck*.4-R2.g*.2; kAO=1.;`,
};
const K_ENGRAVE = /* glsl */`
  #ifdef K_ENGRAVE
    vec2 eu=(vPP.zy-uKEng.xy)/(uKEng.zw-uKEng.xy); if(pn.x<0.) eu.x=1.-eu.x;
    float cut=texture2D(tKEng,eu).r*step(0.,eu.x)*step(eu.x,1.)*step(0.,eu.y)*step(eu.y,1.)*smoothstep(.75,.9,abs(pn.x)); cut*=.72+.28*smoothstep(.2,.5,pTone);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.25,.10)*(.35+1.1*pTone),cut*.92); kH-=cut*.3; kR=mix(kR,.5,cut); kM=mix(kM,.75,cut);
  #endif
`;
const STAGED = /* glsl */`
  { vec3 V=normalize(vViewPosition), kd=normalize(vec3(-.55,.62,.56)); float nv=saturate(dot(normal,V)), nk=saturate(dot(normal,kd)), sp=pow(saturate(dot(normal,normalize(kd+V))),mix(60.,8.,roughnessFactor));
    vec3 body=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))),.25); outgoingLight+=body*uKKey*nk*nk*(.35+.65*pCav)*kAO*1.15+mix(vec3(.05),diffuseColor.rgb,metalnessFactor)*uKKey*sp*1.6*kAO;
    float edge=pow(1.-nv,2.9), back=smoothstep(-.15,.75,abs(normal.x)*.75+normal.y*.65); outgoingLight+=uKBack*edge*back*(.35+.9*pTone)*(.4+.6*pCav); }
`;
/** Painted material plus the layers above. kind: 'iron' | 'gold' | 'bone' | 'skin'. engrave: { sheet, rect: [z0, y0, z1, y1] } inlays a drawing in old brass on faces that look along X. */
export function relicMat({ kind = 'iron', rel = 2.6, wear = 0.006, age = 1, engrave = null, vm = true, stage = false, ...o }) {
  const mat = painted({ space: 'object', ...o }), u = mat.userData.u, base = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  Object.assign(u, { tKRel: { value: relicTex() }, uKRel: { value: rel }, uKWear: { value: wear }, uKAge: { value: age } });
  if (engrave) Object.assign(u, { tKEng: { value: engTex(engrave.sheet) }, uKEng: { value: new THREE.Vector4(...engrave.rect) } });
  mat.customProgramCacheKey = () => `${key}-relic-${kind}-${!!engrave}-${vm}-${stage}`;
  mat.onBeforeCompile = (s, r) => {
    base(s, r); if (vm) s.uniforms.uRimColor = VM.uRimColor; if (stage) Object.assign(s.uniforms, STAGE);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aKE, aKC; varying vec3 vKE, vKC;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vKE=aKE; vKC=aKC;');
    s.fragmentShader = (engrave ? '#define K_ENGRAVE\n' : '') + (stage ? 'uniform vec3 uKKey, uKBack;\n' : '') + s.fragmentShader.replace('vec3 pDn;', `${HEAD} vec3 pDn;`)
      .replace('#include <roughnessmap_fragment>', `{ vec3 pn=normalize(vPN), w=pow(abs(pn),vec3(6.)); w/=w.x+w.y+w.z; vec4 R=kRelS(vPP*uKRel,w), R2=kRelS(vPP.zxy*uKRel*1.7+.31,w.zxy);
        float big2=texture2D(tP,vPP.zy*uScale*.31+.13).b, dE=1.-max(vKE.x,max(vKE.y,vKE.z)), dC=1.-max(vKC.x,max(vKC.y,vKC.z));
        ${LAYER[kind]} ${K_ENGRAVE} }\n #include <roughnessmap_fragment>`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor=kR; metalnessFactor=clamp(kM,0.,1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec2 dh=vec2(dFdx(kH),dFdy(kH))*.0016; normal=normalize(abs(det)*normal-sign(det)*(dh.x*r1+dh.y*r2)); }`)
      .replace('#include <opaque_fragment>', `outgoingLight*=kAO;\n ${stage ? STAGED : ''} #include <opaque_fragment>`);
  };
  return mat;
}
/** Same, for a finished Sculpt build: adds the edge attributes to its geometry in place. */
export function bakeBuilt(built, o) { const g = built.geometry, q = bakeEdges(g, o); for (const k in q.attributes) g.setAttribute(k, q.attributes[k]); g.setIndex(q.index); return built; }
