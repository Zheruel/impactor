// Kharn from orbit: a green living world under storm cloud, and the thing that is eating it: burning veins and dead black land that spread from one crater over a third of the globe.
import * as THREE from 'three';
import { NOISE, ADD } from './fxkit.js';
export const R = 30000;
export function createOrbit(tex) {
  const root = new THREE.Group(), centre = new THREE.Vector3(0, 0, -36000), sun = new THREE.Vector3(-0.8, 0.36, 0.34).normalize(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const u = { tS: { value: tex.storm }, tF: { value: tex.front }, tK: { value: tex.kharn }, tW: { value: tex.wound }, tC: { value: tex.canopy }, uT: { value: 0 }, uL: { value: sun }, uC: { value: centre }, uX: { value: X }, uY: { value: Y }, uZ: { value: Z }, uFire: { value: 1 }, uFlash: { value: 1 }, uClear: { value: 0 }, uNearD: { value: 0 }, uSunK: { value: 1 } };
  const aim = (from, spin = 0) => { Z.copy(from).sub(centre).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X); const c = Math.cos(spin), s = Math.sin(spin), x = X.clone(); X.multiplyScalar(c).addScaledVector(Y, s); Y.multiplyScalar(c).addScaledVector(x, -s); }; aim(new THREE.Vector3(0, 0, 0));
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 220, 140), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN, vV; uniform vec3 uC; void main(){ vec4 w = modelMatrix*vec4(position,1.); vN = normalize(position); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`${NOISE}
    uniform sampler2D tS, tF, tK, tW, tC; uniform float uT, uFire, uFlash, uClear, uNearD, uSunK; uniform vec3 uL, uX, uY, uZ; varying vec3 vN, vV;
    vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(p.x*c-p.y*s, p.x*s+p.y*c); }
    float cloud(vec2 q){ float a = texture2D(tS, q*1.12+.5).r; float b = texture2D(tS, rot(q,1.9)*4.7+.21).r, c = texture2D(tS, rot(q,.7)*17.3+.4).r; float h = a*(.55+.45*b) + (b-.45)*.2 + (c-.45)*mix(.12,.22,uNearD); if (uNearD > .01) h += (texture2D(tS, rot(q,2.6)*71.+.4).r-.45)*.16*uNearD; return h; }
    void main(){ vec3 N = normalize(vN), V = normalize(vV); float nv = max(dot(N,V),0.); vec3 p = vec3(dot(N,uX),dot(N,uY),dot(N,uZ)); vec2 q = p.xy/sqrt(max(1.+p.z,.05)); vec3 Vt = vec3(dot(V,uX),dot(V,uY),dot(V,uZ)); vec2 dr = vec2(uT*.00006,0.); float drop = .0011/max(nv,.18);
      float h = cloud(q+dr); vec2 e = vec2(mix(.0016,.0005,uNearD),0.), lt = normalize(vec2(dot(uL,uX),dot(uL,uY))); float hx = cloud(q+dr+e.xy)-h, hy = cloud(q+dr+e.yx)-h; vec2 qg = q - Vt.xy*drop; // the ground lies below the cloud: it slides as we move
      float g = dot(N,uL), day = smoothstep(-.12,.42,g);
      // where hell has got to: the veins of one wound, seen at two sizes
      vec2 wq = qg + (vec2(vn2(qg*5.),vn2(qg*5.+7.))-.5)*.07; vec2 fu = wq*.98+.5; float inb = smoothstep(.0,.1,fu.x)*smoothstep(1.,.9,fu.x)*smoothstep(0.,.1,fu.y)*smoothstep(1.,.9,fu.y); vec3 f0 = texture2D(tF,fu).rgb*inb, fb = textureLod(tF,fu,3.6).rgb*inb, fb2 = textureLod(tF,fu,5.6).rgb*inb; float rr0 = length(wq);
      float rot0 = clamp(smoothstep(.02,.16,fb2.r*1.15+fb.r*.5) , 0., 1.); rot0 = max(rot0, smoothstep(.16,.06,rr0)); float veins = smoothstep(.02,.2,fb.r+fb2.r*.35);
      float eye = smoothstep(.34,.1,length(q))*mix(.55,1.,uClear); float cov = smoothstep(.34,.78,h)*(1.-eye*.85); 
      // the land: forest, rivers, shallow seas
      vec2 ku = qg*.5+vec2(.5,.5); vec3 la = texture2D(tK, ku).rgb; if (uNearD > .01) la *= mix(vec3(1.), texture2D(tK, rot(ku,.8)*5.3).rgb*5.5, .35*uNearD); float sea = smoothstep(.0,.035, la.b-la.g*.98); la = mix(la*vec3(.72,1.12,.62)*1.05, la*vec3(.62,.86,1.05)*.8, sea); vec2 ke = vec2(.0016,0.); float rl = dot(texture2D(tK,ku+ke).rgb-texture2D(tK,ku-ke).rgb,vec3(.33))*lt.x + dot(texture2D(tK,ku+ke.yx).rgb-texture2D(tK,ku-ke.yx).rgb,vec3(.33))*lt.y; la *= 1.-clamp(rl*5.,-.45,.6)*(1.-sea);
      vec3 dead = vec3(.0155,.0125,.0115)*(.5+fbm2(qg*60.,4)*1.1); vec3 gnd = mix(la, dead, rot0*(1.-sea*.55)*.95); gnd += vec3(.05,.007,.006)*veins*(1.-rot0*.4)*(1.-sea)*.5;
      vec3 n3 = normalize(vec3(-vec2(hx,hy)/e.x*.0042*mix(1.,.55,uNearD), 1.)); float rake = clamp(dot(n3, normalize(vec3(lt*1.2,.62)))*1.1-.05, 0., 1.5);
      float tw = .75+.5*vn2(qg*900.+uT*1.7); vec3 fire = pow(f0,vec3(1.3,1.45,1.5))*vec3(4.6,2.7,1.2)*tw; if (uNearD > .01) { float mic = pow(vn2(qg*2600.),7.)*vn2(qg*700.); fire += vec3(1.,.36,.08)*mic*2.*smoothstep(.05,.2,fb.r)*uNearD; }
      float ra = rr0+(fbm2(wq*42.,4)-.5)*.02, mol = smoothstep(.05,.035,ra); vec3 lk = texture2D(tW, wq*17.+.5).rgb; fire = mix(fire, lk*lk*vec3(5.,2.2,.9)*(.25+smoothstep(.04,.0,ra)*1.6)+vec3(1.4,.36,.06)*smoothstep(.45,.75,fbm2(wq*120.+uT*.01,4)+smoothstep(.026,.0,ra)*.45), mol); fire += vec3(1.,.24,.03)*exp(-abs(ra-.043)*190.)*.8;
      vec3 under = fb*vec3(1.1,.4,.12) + fb2*vec3(.7,.2,.05);
      vec3 col = gnd*(vec3(1.,1.04,1.1)*day*1.15*uSunK + vec3(.022,.028,.04)); col += sea*(1.-rot0)*pow(max(dot(reflect(-V,N),uL),0.),26.)*vec3(.5,.56,.62)*day*uSunK; col += fire*(1.-cov*.9)*uFire*(1.-day*.42);
      vec2 so = lt*.004; float shd = smoothstep(.4,.8,cloud(q+dr+so*1.5)); col *= 1.-shd*.4*(1.-cov)*day; vec3 cl = vec3(.0045,.0062,.0092)*(.5+h) + vec3(.5,.54,.6)*rake*day*uSunK*(.35+h*.75) + under*uFire*(.35+.65*smoothstep(.9,.35,h))*(1.-day*.7)*.8; col = mix(col, cl, cov);
      // black smoke dragged off the wound by the wind
      float sk = smoothstep(.5,.85, fbm2(rot(q,.4)*vec2(5.,15.)+vec2(uT*.004,0.),5) + rot0*.28 - .12)*rot0*.75; col = mix(col, vec3(.008,.008,.009)+under*.1*uFire, sk*(1.-smoothstep(.07,.03,rr0)*.7));
      // lightning: a cell lights up from inside, shaped by its own cloud
      for (int i=0;i<3;i++){ float sc = 9.+float(i)*8.; vec2 c = q*sc + float(i)*5.3; vec2 ci = floor(c); float r = h12(ci+float(i)*31.), bt = uT*(.55+.5*r)+r*17.; float on = step(.93, h12(ci+floor(bt)*1.37)); float ph = fract(bt); float fl = (exp(-ph*16.)+.7*exp(-abs(ph-.16)*30.))*on; float d = length(fract(c)-.5-(vec2(h12(ci+3.),h12(ci+7.))-.5)*.3); col += vec3(.62,.72,1.)*fl*exp(-d*d*26.)*(.1+h*h*1.6)*uFlash*.6*(1.-day*.75)*cov; }
      // air
      float fr = pow(1.-nv, 4.2); col = mix(col, vec3(.012,.018,.03) + vec3(.42,.56,.78)*day*.5*uSunK, clamp(fr*mix(.9,.42,uNearD),0.,.88)); col += vec3(.5,.62,.9)*pow(1.-nv,9.)*smoothstep(-.32,.12,g)*uSunK*1.5;
      gl_FragColor = vec4(col,1.); }` }));
  planet.position.copy(centre); planet.frustumCulled = false;
  const halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.035, 160, 90), new THREE.ShaderMaterial({ ...ADD, side: THREE.BackSide, uniforms: u, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform vec3 uL, uC; uniform float uSunK; varying vec3 vW; void main(){ vec3 rd = normalize(vW-cameraPosition), o = uC-cameraPosition; float t = dot(o,rd); vec3 c = cameraPosition+rd*t-uC; float h = length(c)/${R.toFixed(1)}-1.; vec3 N = normalize(c); float day = smoothstep(-.3,.25,dot(N,uL)); float a = exp(-max(h,0.)*260.)*smoothstep(.034,.02,h)*step(0.,t); gl_FragColor = vec4((vec3(.32,.45,.75)*a*day*1.1 + vec3(1.,1.05,1.1)*exp(-max(h,0.)*900.)*step(0.,t)*pow(day,2.)*1.6)*uSunK + vec3(.02,.026,.04)*a, 0.); }` })); halo.position.copy(centre); halo.frustumCulled = false; halo.renderOrder = 1;
  const sky = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; gl_Position.z = p.w*.9999999; }', fragmentShader: /* glsl */`${NOISE} varying vec3 vD; vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
    float st(vec3 d,float s,float k){ vec3 p=d*s,i=floor(p),r=h33(i); float q=length(p-i-.2-.6*r); return smoothstep(.08,.0,q)*step(k,r.x)*(.12+2.4*pow(r.y,9.)); }
    void main(){ vec3 d = normalize(vD); float s = st(d,120.,.86)+st(d,210.,.84)*.5; gl_FragColor = vec4(vec3(.0012,.0015,.0022)+vec3(.85,.92,1.)*s*.8,1.); }` })); sky.frustumCulled = false; sky.renderOrder = -5; root.add(sky, planet, halo);
  return { root, planet, u, centre, sun, aim,
    /** Point above the surface at face coordinates (x right, y up, radians-ish) and altitude in metres. */
    over(x, y, alt, out = new THREE.Vector3()) { return out.set(0, 0, 0).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, Math.sqrt(Math.max(0, 1 - x * x - y * y))).multiplyScalar(R + alt).add(centre); },
    place(c) { centre.copy(c); planet.position.copy(c); halo.position.copy(c); },
    update(t) { u.uT.value = t; }, dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } };
}
