// Kharn from orbit: a storm-covered world at night. Fires of the war under the cloud, lightning inside it, one cold edge of sun.
import * as THREE from 'three';
import { NOISE, ADD } from './fxkit.js';
export const R = 30000;
export function createOrbit(tex) {
  const root = new THREE.Group(), centre = new THREE.Vector3(0, 0, -36000), sun = new THREE.Vector3(-0.93, 0.3, -0.42).normalize(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  const u = { tS: { value: tex.storm }, tF: { value: tex.front }, uT: { value: 0 }, uL: { value: sun }, uC: { value: centre }, uX: { value: X }, uY: { value: Y }, uZ: { value: Z }, uFire: { value: 1 }, uFlash: { value: 1 }, uClear: { value: 0 }, uNearD: { value: 0 }, uSunK: { value: 1 } };
  const aim = (from, spin = 0) => { Z.copy(from).sub(centre).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X); const c = Math.cos(spin), s = Math.sin(spin), x = X.clone(); X.multiplyScalar(c).addScaledVector(Y, s); Y.multiplyScalar(c).addScaledVector(x, -s); }; aim(new THREE.Vector3(0, 0, 0));
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 220, 140), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 vN, vV; uniform vec3 uC; void main(){ vec4 w = modelMatrix*vec4(position,1.); vN = normalize(position); vV = cameraPosition-w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: /* glsl */`${NOISE}
    uniform sampler2D tS, tF; uniform float uT, uFire, uFlash, uClear, uNearD, uSunK; uniform vec3 uL, uX, uY, uZ; varying vec3 vN, vV;
    vec2 rot(vec2 p, float a){ float c=cos(a), s=sin(a); return vec2(p.x*c-p.y*s, p.x*s+p.y*c); }
    float cloud(vec2 q){ float a = texture2D(tS, q*1.12+.5).r; float b = texture2D(tS, rot(q,1.9)*4.7+.21).r, c = texture2D(tS, rot(q,.7)*17.3+.4).r; float h = a*(.55+.45*b) + (b-.45)*.2 + (c-.45)*mix(.12,.22,uNearD); if (uNearD > .01) h += (texture2D(tS, rot(q,2.6)*71.+.4).r-.45)*.16*uNearD; return h; }
    void main(){ vec3 N = normalize(vN), V = normalize(vV); float nv = max(dot(N,V),0.); vec3 p = vec3(dot(N,uX),dot(N,uY),dot(N,uZ)); vec2 q = p.xy/sqrt(max(1.+p.z,.05)); vec3 Vt = vec3(dot(V,uX),dot(V,uY),dot(V,uZ)); vec2 dr = vec2(uT*.00006,0.); float drop = .0011/max(nv,.18);
      float h = cloud(q+dr); vec2 e = vec2(mix(.0016,.0005,uNearD),0.), lt = normalize(vec2(dot(uL,uX),dot(uL,uY))); float hx = cloud(q+dr+e.xy)-h, hy = cloud(q+dr+e.yx)-h; vec2 qg = q - Vt.xy*drop; // the ground lies below the cloud: it slides as we move
      float eye = smoothstep(.085,.03,length(q))*uClear; float cov = smoothstep(.2,.62,h)*(1.-eye*.75); float g = dot(N,uL), day = smoothstep(-.06,.3,g);
      vec3 n3 = normalize(vec3(-vec2(hx,hy)/e.x*.0042*mix(1.,.55,uNearD), 1.)); float rake = clamp(dot(n3, normalize(vec3(lt*1.2,.42)))*1.2-.12, 0., 1.5);
      // fires: sharp in the gaps, a dull glow through the cloud
      vec2 fu = qg*3.1+.5; float inb = smoothstep(.0,.05,fu.x)*smoothstep(1.,.95,fu.x)*smoothstep(0.,.05,fu.y)*smoothstep(1.,.95,fu.y); vec3 f0 = texture2D(tF,fu).rgb*inb + texture2D(tF, .05+.24*abs(fract(rot(qg,1.1)*1.9)*2.-1.)).rgb*.55*(1.-inb); vec3 fb = textureLod(tF,fu,4.6).rgb*inb + textureLod(tF, .05+.24*abs(fract(rot(qg,1.1)*1.9)*2.-1.),4.6).rgb*.5*(1.-inb); vec3 fb2 = textureLod(tF,fu,6.4).rgb*inb;
      if (uNearD > .01) { float mic = pow(vn2(qg*2600.),7.)*vn2(qg*700.); f0 += vec3(1.,.36,.08)*mic*3.*smoothstep(.02,.12,fb.r)*uNearD; }
      float tw = .75+.5*vn2(qg*900.+uT*1.7); vec3 fire = pow(f0,vec3(1.25,1.4,1.5))*vec3(5.2,3.4,1.8)*tw*(1.-cov*.93); vec3 under = (fb*vec3(1.25,.62,.32) + fb2*vec3(1.1,.45,.2))*(.25+.75*smoothstep(.75,.2,h))*(.3+.9*cov);
      vec3 col = vec3(.0016,.0018,.0022)*(1.-cov); col += cov*(vec3(.0045,.0062,.0092)*(.35+rake*1.25+h*.5)); col += cov*vec3(1.,1.02,1.08)*.62*rake*day*uSunK*(.3+h*.7); col += (fire+under*.55)*uFire*(1.-day*.8);
      if (uNearD > .01 && length(qg) < .04) { // bare rock under the keep, the fires stop at its foot
        vec2 k = qg/.017; k += (vec2(vn2(k*2.3+3.),vn2(k*2.3+9.))-.5)*.5 + (vec2(vn2(k*9.),vn2(k*9.+5.))-.5)*.12; float gr = fbm2(k*6.,5); col = mix(col, vec3(.006,.0068,.0082)*(.2+gr*gr*4.) + vec3(.07,.02,.004)*gr*gr*smoothstep(.55,1.05,length(k)), smoothstep(1.15,.9,length(k))); }
      // lightning: a cell lights up from inside, shaped by its own cloud
      for (int i=0;i<3;i++){ float sc = 9.+float(i)*8.; vec2 c = q*sc + float(i)*5.3; vec2 ci = floor(c); float r = h12(ci+float(i)*31.), bt = uT*(.55+.5*r)+r*17.; float on = step(.9, h12(ci+floor(bt)*1.37)); float ph = fract(bt); float fl = (exp(-ph*16.)+.7*exp(-abs(ph-.16)*30.))*on; float d = length(fract(c)-.5-(vec2(h12(ci+3.),h12(ci+7.))-.5)*.3); col += vec3(.62,.72,1.)*fl*exp(-d*d*26.)*(.1+h*h*1.6)*uFlash*.75*(1.-day); }
      // air
      float fr = pow(1.-nv, 4.2); col = mix(col, vec3(.012,.018,.03) + vec3(.55,.68,.95)*day*.55*uSunK, clamp(fr*.9,0.,.92)); col += vec3(.5,.62,.9)*pow(1.-nv,9.)*smoothstep(-.32,.12,g)*uSunK*1.5;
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
