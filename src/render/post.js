// Post stack: oil-paint (Kuwahara) -> multi-level bloom -> eclipse god rays -> graded, inked final image.
import * as THREE from 'three';
import { SUN_DIR } from './materials.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (uniforms, fs, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: `varying vec2 vUv;\n${fs}`, depthTest: false, depthWrite: false, ...extra });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    /** Live controls. Gameplay animates these. */
    this.p = { paint: 0.8, bloom: 1, rays: 1, exposure: 1.05, damage: 0, radial: 0, aberration: 0.0015, desat: 0, flash: 0, flashColor: new THREE.Color(1, 0.8, 0.5), lowHealth: 0, fade: 0, rage: 0, warmth: 1 };
    const t = { value: null }, px = { value: new THREE.Vector2() };
    this.kuw = pass({ t, px: { value: new THREE.Vector2() }, amt: { value: 0.8 } }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float amt;
      vec3 ok(vec3 c){ float s=c.r+c.g+c.b; return (s>=0.&&s<1e5)?min(c,vec3(60.)):vec3(0.); }
      vec3 S(vec2 o){ vec3 c=ok(texture2D(t,vUv+o*px).rgb); return c/(1.+max(c.r,max(c.g,c.b))); }
      void main(){ vec3 raw=ok(texture2D(t,vUv).rgb); vec3 m[4]; float v[4];
        vec2 q[4]; q[0]=vec2(-1,-1); q[1]=vec2(1,-1); q[2]=vec2(-1,1); q[3]=vec2(1,1); vec3 acc=vec3(0.); float ws=0.;
        for(int k=0;k<4;k++){ vec3 s=vec3(0.), s2=vec3(0.); for(int i=0;i<=3;i++) for(int j=0;j<=3;j++){ vec3 c=S(vec2(float(i),float(j))*q[k]); s+=c; s2+=c*c; } s/=16.; s2=abs(s2/16.-s*s); float w=1./(1.+pow(900.*(s2.r+s2.g+s2.b),4.)); acc+=s*w; ws+=w; }
        vec3 c=acc/max(ws,1e-5); c/=max(1.-max(c.r,max(c.g,c.b)),.012); gl_FragColor=vec4(mix(raw,c,amt),1.); }`);
    this.down = pass({ t: { value: null }, px, first: { value: 0 } }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(float x,float y){ vec3 c=texture2D(t,vUv+vec2(x,y)*px).rgb; float q=c.r+c.g+c.b; return (q>=0.&&q<1e5)?min(c,vec3(40.)):vec3(0.); }
      void main(){ vec3 c=s(0.,0.)*.125+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+(s(-2.,0.)+s(2.,0.)+s(0.,-2.)+s(0.,2.))*.0625+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125;
        if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.55,1.9,l); c=c/(1.+l*.045); } gl_FragColor=vec4(c,1.); }`);
    this.up = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, w: { value: 1 } }, /* glsl */`uniform sampler2D t; uniform vec2 px; uniform float w; vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px*1.4).rgb; }
      void main(){ gl_FragColor=vec4(w*(s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))/16.,1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
    this.final = pass({ t: { value: null }, tB: { value: null }, tR: { value: null }, sun: { value: new THREE.Vector3() }, res: { value: new THREE.Vector2() }, time: { value: 0 }, bloom: { value: 1 }, rays: { value: 1 }, exposure: { value: 1 }, damage: { value: 0 }, radial: { value: 0 }, aberration: { value: 0 }, desat: { value: 0 }, flash: { value: 0 }, flashColor: { value: this.p.flashColor }, lowHealth: { value: 0 }, fade: { value: 0 }, rage: { value: 0 }, warmth: { value: 1 } }, /* glsl */`
      uniform sampler2D t,tB,tR; uniform vec3 sun, flashColor; uniform vec2 res; uniform float time,bloom,rays,exposure,damage,radial,aberration,desat,flash,lowHealth,fade,rage,warmth;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      vec3 tone(vec3 x){ float l=max(x.r,max(x.g,x.b)); vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); float m=(l*(2.51*l+.03))/(l*(2.43*l+.59)+.14); vec3 b=x*(m/max(l,1e-4)); return clamp(mix(a,b,.55),0.,1.); }
      void main(){ vec2 c=vUv-.5; float r2=dot(c,c); float ab=(aberration+damage*.006+radial*.01)*(1.+3.*r2); vec3 col;
        if(radial>.002){ col=vec3(0.); float j=h(gl_FragCoord.xy); for(int i=0;i<10;i++){ float k=1.-radial*.11*(float(i)+j)/10.*smoothstep(.0,.35,r2*1.8); vec2 u=.5+c*k; col+=vec3(texture2D(t,u+c*ab).r,texture2D(t,u).g,texture2D(t,u-c*ab).b); } col/=10.; }
        else col=vec3(texture2D(t,vUv+c*ab).r,texture2D(t,vUv).g,texture2D(t,vUv-c*ab).b);
        col+=texture2D(tB,vUv).rgb*bloom*.2;
        if(sun.z>0.){ vec2 d=(sun.xy-vUv)/26.; vec2 u=vUv+d*h(gl_FragCoord.xy+time); vec3 g=vec3(0.); float w=1.; for(int i=0;i<24;i++){ g+=texture2D(tR,clamp(u,0.,1.)).rgb*w; w*=.94; u+=d; } col+=g*vec3(1.,.45,.2)*rays*sun.z*.032; }
        col*=exposure; col=tone(col);
        float l=dot(col,vec3(.3,.55,.15));
        // grade: ink-black shadows, blood mids, gold highlights. Cyan (parry) is protected so it always pops.
        float cy=smoothstep(.02,.22,min(col.g,col.b)-col.r); vec3 gr=mix(vec3(l),col,1.18); gr=mix(gr, mix(gr*vec3(1.05,.9,.88), gr*vec3(1.08,1.02,.9), smoothstep(.15,.8,l)), warmth); gr=pow(max(gr,0.),mix(vec3(1.12),vec3(1.1,1.16,1.18),warmth)); col=mix(gr,col*1.15,cy);
        float cs=n2(vUv*res/3.2)*.5+n2(vUv*res/vec2(1.6,5.))*.5; col*=1.+(cs-.5)*.075; col+= (h(gl_FragCoord.xy+fract(time)*91.)-.5)*.014;
        col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.1,.95,.9),desat);
        float vg=smoothstep(.95,.18,length(c*vec2(1.,.85))*1.25); col*=mix(.34,1.,vg);
        float edge=smoothstep(.22,.72,length(c)+ (n2(vUv*vec2(9.,6.)+time*.4)-.5)*.16); float beat=.65+.35*sin(time*5.5);
        col=mix(col,vec3(.5,.0,.0)*(.4+l),edge*clamp(damage+lowHealth*.7*beat,0.,1.)); col=mix(col,col*vec3(1.35,.8,.55)+vec3(.12,.03,0.)*edge,rage);
        col=mix(col,flashColor,flash); col*=1.-fade;
        col=mix(12.92*col,1.055*pow(max(col,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,col)); gl_FragColor=vec4(col,1.); }`);
    this.sv = new THREE.Vector3();
  }
  setSize(w, h) {
    const mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.dispose(); this.w = w; this.h = h; this.rt = mk(w, h, { depthBuffer: true, samples: 4 }); this.a = mk(w, h); this.mips = []; for (let i = 1; i <= 6; i++) this.mips.push(mk(w >> i, h >> i));
  }
  dispose() { if (this.rt) { this.rt.dispose(); this.a.dispose(); this.mips.forEach((m) => m.dispose()); } }
  blit(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); const ac = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scene, this.cam); this.r.autoClear = ac; }
  render(scene, camera, vm, time) {
    const r = this.r, p = this.p; r.setRenderTarget(this.rt); r.autoClear = true; r.render(scene, camera);
    if (vm) { r.autoClear = false; r.clearDepth(); r.render(vm.scene, vm.camera); r.autoClear = true; }
    let src = this.rt.texture;
    if (p.paint > 0.01) { this.kuw.uniforms.t.value = src; this.kuw.uniforms.px.value.set(1 / this.w, 1 / this.h).multiplyScalar(Math.max(0.75, this.h / 1100)); this.kuw.uniforms.amt.value = p.paint; this.blit(this.kuw, this.a); src = this.a.texture; }
    let s = src, sw = this.w, sh = this.h;
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = s; u.px.value.set(1 / sw, 1 / sh); u.first.value = i ? 0 : 1; this.blit(this.down, m); s = m.texture; sw = m.width; sh = m.height; });
    for (let i = this.mips.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = this.mips[i].texture; u.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); u.w.value = 0.95; this.blit(this.up, this.mips[i - 1], false); }
    const v = this.sv.copy(SUN_DIR).multiplyScalar(1000).add(camera.position).project(camera), f = this.final.uniforms;
    const inFront = SUN_DIR.dot(camera.getWorldDirection(new THREE.Vector3())); const off = Math.max(Math.abs(v.x), Math.abs(v.y)); f.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, inFront > 0 ? Math.max(0, 1 - Math.max(0, off - 0.8) / 0.9) : 0);
    f.t.value = src; f.tB.value = this.mips[0].texture; f.tR.value = this.mips[1].texture; f.res.value.set(this.w, this.h); f.time.value = time;
    for (const k of ['bloom', 'rays', 'exposure', 'damage', 'radial', 'aberration', 'desat', 'flash', 'lowHealth', 'fade', 'rage', 'warmth']) f[k].value = p[k];
    this.blit(this.final, null);
  }
}
