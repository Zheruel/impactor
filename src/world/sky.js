// Everything beyond the level: the eclipse, blood clouds, volcano horizon, falling meteors and the giants walking the skyline.
import * as THREE from 'three';
import { Sculpt } from '../sculpt/sdf.js';
import { rng, TAU, fbm3, clamp } from '../core/util.js';
import { G, SUN_DIR } from '../render/materials.js';
import { W, HZ, HAZE, silhouetteMat, worldMat } from './shaders.js';
import { valleyY } from './layout.js';

const vec = (v) => `vec3(${v.x.toFixed(6)},${v.y.toFixed(6)},${v.z.toFixed(6)})`;
const R = new THREE.Vector3().crossVectors(SUN_DIR, new THREE.Vector3(0, 1, 0)).normalize(), U = new THREE.Vector3().crossVectors(R, SUN_DIR).normalize();
export const ECLIPSE_RADIUS = 0.285; // radians

/** uEdge = angular reach of Hell's stain around the eclipse (radians), uBias = how much further it reaches on the side away from the living valley. */
export const SKY = { uEdge: { value: 0.6 }, uBias: { value: 0.1 }, uDay: W.uDay, uCorona: { value: 1 }, uStorm: W.uStorm };
function dome() {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...HZ, ...SKY, uTime: G.uTime, tNoise: W.tNoise, tValley: W.tValley },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; gl_Position.z = p.w*.999999; }',
    fragmentShader: /* glsl */`varying vec3 vD; uniform float uTime, uCorona, uEdge, uBias, uDay, uStorm; uniform sampler2D tNoise, tValley; ${HAZE} const float ER=${ECLIPSE_RADIUS.toFixed(4)};
      vec4 N(vec2 p){ return texture2D(tNoise,p); } vec4 Z(vec2 p){ return textureLod(tNoise,p,0.); } // Z: no mip seam where the azimuth wraps
      float ridgeline(float a, float f, float s){ return smoothstep(3.14159,2.7,abs(a))*(Z(vec2(a*f+s,.31+s)).r*.75 + Z(vec2(a*f*3.7+s,.77)).g*.25); }
      float cone(float a, float c, float w, float h){ float x=abs(a-c)/w; return h*max(0.,1.-pow(x,.72))*step(x,1.) ; }
      void main(){ vec3 d = normalize(vD); vec3 S=${vec(SUN_DIR)}, R=${vec(R)}, U=${vec(U)}; float cs = dot(d,S), ang = acos(clamp(cs,-1.,1.)); float el = asin(clamp(d.y,-1.,1.)); float az = atan(d.x,-d.z);
        float th = atan(dot(d,U),dot(d,R)); vec2 cir = vec2(cos(th),sin(th)); float near = exp(-max(ang-ER,0.)*2.1);
        vec2 pl = d.xz/(max(d.y,0.)+.16); vec2 q = vec2(pl.x*.05, pl.y*.13); vec4 w = N(q*.6 + uTime*.0011); float hz = smoothstep(.0,.16,d.y);
        // Where Hell has stained the sky: a torn edge around the eclipse, reaching further on the side it already owns.
        vec2 fp = vec2(dot(d,R),dot(d,U)); float angS = mix(length(fp*vec2(.74,1.2)), ang, max(smoothstep(.55,1.05,uEdge), step(cs,0.))); vec2 tw = N(fp*.23+.1).rg-.5; angS += (1.-smoothstep(.4,.75,uEdge))*smoothstep(.17,.0,d.y)*.34; float torn = (N(fp*vec2(.42,.95)+tw*.3+.3).r-.5)*1.05 + (N(fp*vec2(1.1,2.6)+tw*.5+.6).g-.5)*.42; torn *= mix(.4,1.,smoothstep(.4,1.,uEdge));
        float hell = 1.-smoothstep(-.12,.13, angS - uEdge - uBias*(-dot(normalize(vec3(d.x,0.,d.z)+1e-4),vec3(.9,0.,.436))) + torn);
        vec2 q1 = q + (w.rg-.5)*.13 + vec2(uTime*.0016,0.); float c1 = N(q1).r*.62 + N(q1*3.1+.2).b*.38; vec2 ld = normalize(vec2(.1,-1.))*.035; float c1l = N(q1+vec2(ld.x*.4,ld.y)).r*.62 + N(q1*3.1+.2+ld*1.4).b*.38; float lit = clamp((c1-c1l)*7.+.32,0.,1.);
        vec2 q2 = vec2(pl.x*.021, pl.y*.075)*1.9 + (w.gr-.5)*.2 + vec2(-uTime*.0009,.4); float c2 = N(q2).g*.6 + N(q2*2.7).r*.4;
        // Hell: near-black wine overhead, blood streaks, a furnace glow hugging the disc.
        vec3 hc = mix(vec3(.11,.009,.006), vec3(.006,.0015,.004), smoothstep(-.02,.72,d.y)); hc += vec3(.30,.022,.006)*exp(-max(ang-ER,0.)*3.1)*.8 + vec3(1.,.2,.03)*exp(-max(ang-ER,0.)*8.)*.36;
        float m1 = smoothstep(.47,.66,c1)*hz, m2 = smoothstep(.42,.7,c2)*hz; vec3 cdark = mix(vec3(.008,.002,.004), vec3(.035,.004,.004), near), clit = mix(vec3(.075,.006,.005), vec3(1.05,.17,.028), pow(near,2.3));
        hc = mix(hc, mix(cdark, clit*.8, lit*.75), m2*.72); hc = mix(hc, mix(cdark, clit, lit*lit), m1*.88);
        // The living sky: deep blue, cream towers of cloud, gold low down on the sunlit side.
        float sunSide = pow(max(dot(normalize(vec2(d.x,d.z)+1e-4), normalize(vec2(S.x,S.z))),0.),2.); vec3 lc = mix(vec3(.33,.43,.62), vec3(.035,.09,.26), smoothstep(.0,.62,d.y)); lc = mix(lc, vec3(.80,.60,.36), exp(-max(d.y,0.)*7.)*(.30+.55*sunSide));
        float t1 = smoothstep(.44,.6,c1 + .07*smoothstep(.35,.06,d.y))*hz; float body = N(q1*5.3+.4).b; vec3 cl = mix(vec3(.17,.23,.38), vec3(.95,.86,.72), clamp(lit*.9+(body-.5)*.9,0.,1.)); lc = mix(lc, cl, t1*.86); lc = mix(lc, vec3(.62,.66,.74), smoothstep(.52,.75,c2)*hz*.35); lc *= uDay;
        // The storm over the arena: a lid of black-green cloud, torn thin behind the king so that he stands against pale light.
        if (uStorm > .001) { vec2 sp = d.xz/(max(d.y,0.)+.22); vec4 s0 = N(sp*.055+vec2(uTime*.0022,uTime*.0009)); vec2 sq = sp*vec2(.10,.13)+(s0.rg-.5)*.34+vec2(uTime*.003,0.); float s1 = N(sq).r*.6+N(sq*2.7+.3).b*.4, s2 = N(sq+vec2(.0,-.045)).r*.6+N(sq*2.7+.3+vec2(0.,-.08)).b*.4; float relief = clamp((s1-s2)*6.+.45,0.,1.);
          float gl = exp(-pow(max(length((vec2(dot(d,R),dot(d,U))-vec2(-.03,.16))*vec2(.92,1.)),0.)/.62,2.)) * step(0.,cs); float thin = smoothstep(.62,.36,s1); vec3 sc = mix(vec3(.010,.017,.015), vec3(.055,.078,.066), relief*(.35+.65*smoothstep(.9,.1,d.y))); sc += vec3(.62,.74,.58)*gl*(.35+.9*thin)*(.6+.6*relief) + vec3(1.25,1.15,.72)*gl*gl*thin*thin*.9; sc = mix(sc, vec3(.17,.23,.19)*(1.+1.4*gl), exp(-max(d.y,0.)*6.)*.75);
          float lt = uTime*.31; float fb = pow(max(sin(lt*6.2831)*sin(lt*2.17+1.3),0.),24.)*(.6+.4*sin(uTime*47.)); vec2 lp = vec2(sin(floor(lt)*4.1)*1.6, .35); float ld = exp(-length(vec2(az,el)-lp)*2.6); sc += vec3(.55,.66,.58)*fb*ld*(.3+1.1*relief); lc = mix(lc, sc, uStorm); }
        // The border burns: cloud edges catch fire where the two meet.
        float brd = hell*(1.-hell)*4.; vec3 col = mix(lc, hc, hell); col = mix(col, mix(vec3(.10,.01,.015), mix(vec3(1.,.24,.06),vec3(1.7,.10,.03),uStorm), lit), brd*(.2+.5*max(t1,m1)+.3*uStorm)*smoothstep(.02,.22,d.y)); float veil = mix(1., smoothstep(.25,.9,hell), uStorm);
        // Corona: ragged molten tongues torn off a black disc.
        float rr = (ang-ER)/ER; vec4 f0 = N(cir*.36 + vec2(uTime*.004,-uTime*.003)), f1 = N(cir*(.55+rr*.12)*1.35 - cir*uTime*.011 + f0.rg*.16), f2 = N(cir*(.9+rr*.2)*2.9 - cir*uTime*.03 + f1.rb*.1);
        float reach = .08 + 1.5*pow(clamp(f0.r*1.6-.32,0.,1.),2.4) + .24*f1.g; float tong = 1.-smoothstep(0.,1.,rr/max(reach,.03)); tong *= smoothstep(.25,.75, f1.r*.8+f2.g*.55 + (1.-smoothstep(0.,.35,rr/reach))*.55 - .16);
        float ringL = exp(-abs(rr)*(52.+30.*f1.b)); float out_ = smoothstep(-.012,.006,rr + (f2.r-.5)*.02); vec3 cor = mix(vec3(1.05,.09,.012), vec3(3.3,1.02,.13), smoothstep(.25,1.,tong))*tong*1.35 + vec3(7.,3.3,1.1)*ringL*(.35+1.1*f0.g) + vec3(1.1,.18,.02)*exp(-max(rr,0.)*5.)*.34;
        float cov = 1.-m1*.55*smoothstep(-.05,.35,rr); col = mix(col, col*.4, smoothstep(.9,0.,rr)*.6*veil) + cor*out_*uCorona*cov*veil;
        float disc = 1.-smoothstep(-.02,.0,rr+(f2.r-.5)*.016); vec4 v0 = N(vec2(dot(d,R),dot(d,U))*1.35+.2); float vein = smoothstep(.055,.0,v0.a)*smoothstep(.45,.7,v0.b)*smoothstep(-.75,-.1,rr); col = mix(col, vec3(.0035,.0012,.002)+vec3(1.,.09,.01)*vein*.55, disc*veil);
        float shred = smoothstep(.54,.7,Z(vec2(az*.55+uTime*.0025, el*3.2+.13)+(w.rg-.5)*.05).r)*smoothstep(.42,.05,el); col = mix(col, mix(vec3(.02,.003,.004), vec3(.5,.06,.01), smoothstep(-.3,.12,rr)*near), shred*.62*hell);
        // Horizon. Burnt side: broken peaks, volcanoes, lesser temples. Living side: layered green ranges with thread waterfalls.
        vec3 hzc = hazeCol(d, cameraPosition.y); float hl = smoothstep(.35,.65,hell), sh = uStorm*(1.-hl)*smoothstep(-.25,.3,-dot(normalize(vec3(d.x,0.,d.z)+1e-4),vec3(.9,0.,.436)));
        float h3 = .035+.075*ridgeline(az,.42,.1); float vol = max(cone(az,-.78,.42,.2), max(cone(az,1.02,.5,.235)*step(.0,az), cone(az,-1.95,.5,.21))); float hh3 = max(h3,vol);
        float e3 = smoothstep(.0035,-.0035,el-hh3+(Z(vec2(az*3.,el*2.)).b-.5)*.012); vec3 m3 = mix(hzc*.52, vec3(.055,.008,.008), .55);
        for(int i=0;i<3;i++){ float c = i==0?-.78:i==1?1.02:-1.95; float ht = i==0?.2:i==1?.235:.21; float up=(el-ht); float dx=az-c; vec4 pn=Z(vec2(dx*1.1+c, up*.8-uTime*.006)); float plume = smoothstep(.0,.05,up+.03)*smoothstep(.6,.05,up)*smoothstep(.05+up*.65,.0,abs(dx+(pn.r-.5)*.25*up*3.-up*.22)); col = mix(col, vec3(.035,.006,.007)+vec3(.9,.13,.02)*exp(-up*13.)*(.5+pn.b), plume*(.55+.45*pn.r)*(1.-disc)*hl);
          float run = Z(vec2(dx*5.+c+N(vec2(el*6.,c)).r*.35, .2)).a; float lavaR = smoothstep(.1,.0,run)*smoothstep(ht-.15,ht,el)*smoothstep(.17,.02,abs(dx))*smoothstep(.35,.6,pn.b+.12); m3 += vec3(2.3,.42,.04)*lavaR*(.6+.4*sin(uTime*.9+el*70.+c)); m3 += vec3(1.8,.4,.05)*exp(-abs(up)*60.)*exp(-abs(dx)*26.); }
        col = mix(col, m3, e3*hl); col = mix(col, vec3(.045,.062,.054), smoothstep(.003,-.003,el-h3)*sh);
        float h2 = .018+.055*ridgeline(az,1.1,.6); float za = mod(az*1.0+.21,.62)-.31; float idz = floor((az+.21)/.62); float zh = (.055+.03*fract(sin(idz*91.7)*43.7)); float zig = zh*(1.-floor(min(abs(za)/.105,1.)*6.)/6.); h2 = max(h2, zig*step(abs(za),.105)*step(.3,abs(az))*hl);
        float e2 = smoothstep(.002,-.002,el-h2); col = mix(col, mix(hzc*.75, vec3(.03,.005,.006), .72), e2*hl);
        float h1 = .004+.03*ridgeline(az,2.6,.9)+.012*Z(vec2(az*9.,.5)).b; float e1 = smoothstep(.002,-.002,el-h1); col = mix(col, mix(hzc*.8,vec3(.018,.004,.005),.62), e1*hl); col = mix(col, vec3(.018,.027,.022), e1*sh);
        // Living side: the painted green lowlands, mirrored around the horizon.
        vec4 vt = textureLod(tValley, vec2(az*1.15+.21, clamp((el+.17)/.40,.003,.997)), 1.); vt.rgb = mix(vt.rgb, dot(vt.rgb,vec3(.3,.5,.2))*vec3(.62,.86,.72), uStorm*.7); vec3 vc = mix(vt.rgb*vt.rgb*.4+vt.rgb*.75, hzc, smoothstep(-.04,.09,el)*.35+.08)*uDay; col = mix(col, vc, vt.a*(1.-hl)*(1.-sh));
        col = mix(col, hzc, smoothstep(.055,-.035,el)*mix(.0,.93,hl));
        gl_FragColor = vec4(col,1.); }` });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), mat); m.frustumCulled = false; m.renderOrder = 50; m.matrixAutoUpdate = false; return m;
}

/** Endless meteors streaking down behind the level: instanced quads, all motion in the vertex shader. */
function meteors(n = 14) {
  const r = rng(77), A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set([r.range(-1.5, 1.5), r(), r.range(0.045, 0.1), r.range(0.6, 1.5)], i * 4); B.set([r.range(-0.5, 0.1), r.range(420, 620), r.range(5, 11), r()], i * 4); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, tNoise: W.tNoise },
    vertexShader: `attribute vec4 iA, iB; uniform float uTime; varying vec2 vU; varying float vL, vS; void main(){ float t = fract(uTime*iA.z + iA.y); float cyc = floor(uTime*iA.z + iA.y); float az = iA.x + (fract(sin(cyc*17.3+iB.w*91.)*437.)-.5)*.8; float D = iB.y; vec3 dir = normalize(vec3(sin(iB.x-.35)*1.0,-1.15,.12)); vec3 st = vec3(sin(az)*D, 330., -cos(az)*D); vec3 head = st + dir*t*480.; float len = iB.z*17.*smoothstep(0.,.12,t);
      vec3 c = vec3(cameraPosition.x,0.,cameraPosition.z) + head - dir*position.x*len; vec3 to = normalize(cameraPosition-c); vec3 sd = normalize(cross(dir,to)); c += sd*position.y*iB.z*.55; vU = vec2(position.x, position.y); vL = smoothstep(0.,.06,t)*smoothstep(1.,.9,t)*iA.w; vS = iB.w; gl_Position = projectionMatrix*viewMatrix*vec4(c,1.); }`,
    fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec2 vU; varying float vL, vS; void main(){ float n = texture2D(tNoise, vec2(vU.x*.8-uTime*.5+vS, vU.y*.12+vS)).r; float w = mix(.95,.12,pow(clamp(vU.x,0.,1.),.6)) * (.55+.8*n); float b = smoothstep(w, w*.1, abs(vU.y))*pow(clamp(1.-vU.x,0.,1.),1.6); float hd = smoothstep(.055,.0,length(vec2(vU.x-.03,vU.y*.09))); vec3 c = mix(vec3(1.1,.12,.012), vec3(2.6,.9,.14), b)*b*.8 + vec3(6.,3.,1.)*hd; gl_FragColor = vec4(c*vL*.8,1.); }` });
  mat.uniforms.uStorm = SKY.uStorm; mat.uniforms.uEdge = SKY.uEdge; mat.vertexShader = mat.vertexShader.replace('uniform float uTime;','uniform float uTime, uStorm, uEdge;').replace('*iA.w; vS','*iA.w*mix(1.,smoothstep(.3,1.6,uEdge),uStorm); vS'); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 60; return m;
}

/** Long-necked giant, about 34 m tall. Faces +Z. fine = painted herd animal, otherwise a cheap silhouette. */
function giantGeometry(fine) {
  const B = [{ name: 'hip', pos: [0, 15, 0] }, { name: 'n1', parent: 'hip', pos: [0, 17, 7] }, { name: 'n2', parent: 'n1', pos: [0, 23, 12] }, { name: 'n3', parent: 'n2', pos: [0, 30, 15] }, { name: 't1', parent: 'hip', pos: [0, 15, -7] }, { name: 't2', parent: 't1', pos: [0, 13, -16] }, { name: 't3', parent: 't2', pos: [0, 11.4, -23] }, { name: 'fl', parent: 'hip', pos: [2.6, 13, 5] }, { name: 'fr', parent: 'hip', pos: [-2.6, 13, 5] }, { name: 'bl', parent: 'hip', pos: [2.8, 13, -5] }, { name: 'br', parent: 'hip', pos: [-2.8, 13, -5] }];
  const s = new Sculpt({ bones: B, cell: fine ? 0.85 : 0.95, blend: 2 }); s.ellipsoid('hip', [0, 14.2, 0.4], [4.3, 4.7, 8.2], { k: 2 }).ellipsoid('hip', [0, 16.2, -3.4], [3.3, 3.8, 4.8], { k: 2 }).ellipsoid('hip', [0, 16.4, 4], [2.9, 3.4, 4], { k: 2 }).ellipsoid('hip', [0, 11.6, 0], [3.4, 2.8, 6], { k: 2 });
  s.limb('n1', [0, 15.7, 5.6], [0, 19.6, 10], 3.0, 2.2, { k: 2 }).limb('n1', [0, 19.6, 10], [0, 23.5, 12.3], 2.2, 1.7, { k: 1.6 }).limb('n2', [0, 23.5, 12.3], [0, 30.4, 15.0], 1.7, 1.12, { k: 1.2 }).limb('n3', [0, 30.4, 15.0], [0, 33, 16.8], 1.12, 1.05, { k: 0.8 }).ellipsoid('n3', [0, 33.5, 17.4], [1.15, 1.15, 1.6], { k: 0.6 }).limb('n3', [0, 33.1, 18.3], [0, 32.3, 20.6], 0.95, 0.72, { k: 0.6 }).ellipsoid('n3', [0, 34.3, 18.1], [0.55, 0.7, 0.9], { k: 0.5 });
  s.limb('t1', [0, 15, -7], [0, 12.6, -16], 2.7, 1.45, { k: 2 }).limb('t2', [0, 12.6, -16], [0, 11.2, -23], 1.45, 0.85, { k: 1 }).limb('t3', [0, 11.2, -23], [0, 11.6, -33], 0.85, 0.18, { k: 0.8 });
  for (const [b, x, z, m] of [['fl', 2.7, 5, 1], ['fr', -2.7, 5, 1], ['bl', 2.9, -5, 1.12], ['br', -2.9, -5, 1.12]]) s.limb(b, [x, 14, z], [x * 1.08, 7.4, z + 0.7], 2.3 * m, 1.35 * m, { k: 1.6 }).limb(b, [x * 1.08, 7.4, z + 0.7], [x * 1.05, 1.6, z - 0.1], 1.4 * m, 1.15 * m, { k: 0.8 }).ellipsoid(b, [x * 1.05, 0.7, z + 0.25], [1.5, 0.95, 1.7], { k: 0.6 });
  s.displace((x, y, z) => (y > 16.5 && Math.abs(x) < 0.7 ? 0.6 * Math.max(0, Math.sin(z * 1.9)) : 0) + 0.22 * fbm3(x * 0.4, y * 0.4, z * 0.4, 2) - 0.12 * Math.max(0, Math.sin(y * 1.7 + z * 0.6)) * (y > 5 && y < 16 ? 1 : 0.4), 0.9);
  const back = new THREE.Color(0x3d5140), mid = new THREE.Color(0x7d8562), pale = new THREE.Color(0xd9cfa6), rust = new THREE.Color(0xa8502a), dark = new THREE.Color(0x222b26);
  return s.build({ paint: fine ? (i, c) => { const h = i.y > 17 && i.z > 6 ? 0.5 + i.ny * 0.5 : (i.y - 8.5) / 10.5; const stripe = Math.sin(i.z * 0.95 + i.y * 0.55 + fbm3(i.x * 0.3, i.y * 0.3, i.z * 0.3, 2) * 3); c.copy(pale).lerp(mid, clamp(h * 1.5)).lerp(back, clamp((h - 0.45) * 2.2)); if (h > 0.3) c.lerp(dark, clamp((stripe - 0.45) * 2) * 0.75); if (i.y > 24 && i.z > 9) c.lerp(rust, clamp((stripe + 0.1) * 1.4) * 0.8); if (i.y > 34) c.copy(rust); if (i.z > 18.4 && i.y > 30) c.lerp(pale, 0.7); if (i.y < 2) c.lerp(dark, 0.7); return c; } : null });
}
/** Wheeling flocks: each bird is six triangles, all motion in the vertex shader. */
function flocks(list) {
  const r = rng(63), A = [], B = []; for (const f of list) for (let i = 0; i < f.n; i++) { A.push(f.x + r.range(-9, 9), f.y + r.range(-7, 7), f.z + r.range(-9, 9), f.r * r.range(0.75, 1.25)); B.push(r() * TAU, r.range(0.75, 1.3) * f.v, f.s * r.range(0.8, 1.2), r()); }
  const g = new THREE.InstancedBufferGeometry(); // body spindle and two swept wings, wingtip factor in x
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.06, 1.15, 0.16, 0, 0, -0.16, 0, 0, 0, 0, -0.8, 0.12, 0, 0.35, 0.12, 0, -0.35, 1.0, 0, 0.12, 2.3, 0, -0.55, -0.12, 0, 0.35, -0.12, 0, -0.35, -1.0, 0, 0.12, -2.3, 0, -0.55, 0, 0.32, -0.25], 3)); g.setIndex([0, 1, 2, 3, 2, 1, 4, 5, 6, 5, 7, 6, 8, 10, 9, 9, 10, 11, 0, 2, 12, 0, 12, 1]);
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...HZ, uTime: G.uTime }, vertexShader: 'attribute vec4 iA, iB; uniform float uTime; varying vec3 vFogRel; varying float vW; void main(){ float a = iB.x + uTime*iB.y*.12; float gl = smoothstep(-.2,.5,sin(uTime*.37+iB.w*40.)); float fl = sin(uTime*(5.5+iB.w*2.)+iB.w*30.)*gl; vec3 p = position; float t = abs(p.x); p.y += t*(fl*.55+.12) - t*t*.05; float bk = -.35; p.xy = mat2(cos(bk),sin(bk),-sin(bk),cos(bk))*p.xy; vec3 f = vec3(-sin(a),0.,cos(a)), rt = vec3(cos(a),0.,sin(a)); vec3 c = iA.xyz + vec3(cos(a)*iA.w, sin(a*2.+iB.w*9.)*3., sin(a)*iA.w); vec3 w = c + (rt*p.x + vec3(0.,1.,0.)*p.y + f*p.z)*iB.z; vW = t; vFogRel = w-cameraPosition; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.); }', fragmentShader: `${HAZE} varying vec3 vFogRel; varying float vW; void main(){ vec3 c = mix(vec3(.07,.045,.03), vec3(.34,.19,.09), smoothstep(.2,1.8,vW)); gl_FragColor = vec4(c,1.); vec4 h = haze(vFogRel*.7); gl_FragColor.rgb = mix(c, h.rgb, h.a); }` })); m.frustumCulled = false; m.name = 'flocks'; return m;
}

export function buildSky(E, root) {
  const sky = new THREE.Group(); const d = dome(), mt = meteors(); sky.add(d, mt); root.add(sky);
  const giants = [], near = giantGeometry(true), far = giantGeometry(false), hide = worldMat({ tex: 'scales', space: 'object', scale: 0.12, rough: 0.8, bump: 0.8, contrast: 0.7, rim: 0.7 });
  const add = (b, mat, x, z, y, k, head, v, o) => { const g = b.instantiate({ skin: mat }); g.mesh.castShadow = false; g.mesh.receiveShadow = false; g.root.position.set(x, y, z); g.root.rotation.y = head; g.root.scale.setScalar(k); root.add(g.root); giants.push({ g, x, z, head, v, k, ph: x * 0.37 + z, ...o }); };
  // The herd in the valley: [x, z, scale, heading, neck pose]
  for (const [x, z, k, h, low] of [[53, -42, 1.5, 3.6, 0], [88, -72, 1.65, 4.2, 1], [45, -19, 0.62, 4.2, 1], [120, -30, 1.4, 3.6, 0], [68, -96, 1.0, 2.0, 1], [112, -178, 1.3, 4.4, 1], [142, -204, 1.6, 4.0, 0], [104, -216, 0.7, 4.6, 1]]) add(near, hide, x, z, valleyY(x, z) - 0.2, k, h, 0, { low, herd: true });
  // The damned ones pacing the burnt horizon.
  for (const [x, z, y, k, h, v] of [[-150, -190, -6, 1.15, 1.35, 1.1], [-215, -330, -10, 2.0, 1.75, 1.2], [40, -470, -10, 1.8, -1.8, 0.9]]) add(far, silhouetteMat({ dark: 0.86, base: y, height: 26 * k }), x, z, y, k, h, v, { low: 0 });
  const fl = flocks([{ x: 46, y: 34, z: -78, r: 26, n: 13, v: 1, s: 1.5 }, { x: 96, y: 46, z: -120, r: 34, n: 16, v: 0.8, s: 1.8 }, { x: -44, y: 52, z: -92, r: 30, n: 9, v: 0.9, s: 1.7 }, { x: 150, y: 30, z: -250, r: 40, n: 14, v: 0.8, s: 2.2 }]); root.add(fl);
  let rotK = 0; const blend = (k) => { rotK = k; };
  const upd = (dt, time) => { for (const o of giants) { const b = o.g.bones; let w = time * (0.62 / o.k) + o.ph, S = o.v ? 0.3 : 0; if (o.herd) { const e = clamp((rotK - 0.3) / 0.7), D = 150 * e * e * (1.6 - 0.6 * e) * (0.8 + 0.4 * ((o.ph * 7.3) % 1 + 1) % 1), turn = clamp((rotK - 0.26 - ((o.ph * 3.1) % 0.06)) / 0.1), away = o.x > 100 ? 1.2 : 1.75; let da = away - o.head; da = Math.atan2(Math.sin(da), Math.cos(da)); const x = o.x + Math.sin(away) * D, z = o.z + Math.cos(away) * D; o.g.root.rotation.y = o.head + da * turn * turn * (3 - 2 * turn); if (D > 0) { w = (D * 0.42) / o.k + o.ph; S = 0.42 * turn; } o.g.root.visible = rotK < 0.97; if (D !== o.D) { o.D = D; o.g.root.position.set(x, valleyY(x, z) - 0.2, z); } } if (o.v) { const run = ((time * o.v + o.ph * 3) % 160) - 80; o.g.root.position.set(o.x + Math.sin(o.head) * run, o.g.root.position.y, o.z + Math.cos(o.head) * run); }
      b.fl.rotation.x = Math.sin(w) * S; b.br.rotation.x = Math.sin(w + 0.5) * S; b.fr.rotation.x = Math.sin(w + Math.PI) * S; b.bl.rotation.x = Math.sin(w + Math.PI + 0.5) * S; b.hip.position.y = 15 + (o.v ? Math.sin(w * 2) * 0.25 : 0); b.hip.rotation.z = o.v ? Math.sin(w) * 0.03 : 0; const br = Math.sin(time * 0.55 + o.ph); b.hip.scale.set(1 + br * 0.008, 1 + br * 0.006, 1);
      const g = o.low ? 0.5 + 0.5 * Math.sin(time * 0.13 + o.ph) : 0.12 + 0.12 * Math.sin(time * 0.17 + o.ph), n = g * g * (3 - 2 * g); b.n1.rotation.x = Math.sin(w * 0.5) * 0.05 + n * 0.75; b.n2.rotation.x = Math.sin(w * 0.5 - 0.8) * 0.06 + n * 0.62; b.n3.rotation.x = Math.sin(w * 0.5 - 1.6) * 0.1 - n * 0.35; b.n1.rotation.y = Math.sin(time * 0.11 + o.ph) * 0.3; b.n2.rotation.y = Math.sin(time * 0.11 + o.ph - 0.6) * 0.24; b.n3.rotation.y = Math.sin(time * 0.11 + o.ph - 1.2) * 0.3;
      b.t1.rotation.y = Math.sin(w * 0.45) * 0.14; b.t2.rotation.y = Math.sin(w * 0.45 - 0.9) * 0.22; b.t3.rotation.y = Math.sin(w * 0.45 - 1.8) * 0.34; } };
  return { group: sky, dome: d, meteors: mt, update: upd, blend };
}
