// Lines through the air. Strands: ropes of blood that stretch, thin out and break into beads. Trails: pellets, fire streams, burning tails and the hot edge of ground waves. Two draw calls.
import * as THREE from 'three';
import { TEX, LIGHT, DEPTH, WET, FIRE, material } from './atlas.js';
import { flush } from './sprites.js';
const rnd = (a, b) => a + (b - a) * Math.random();
const seg = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
const inst = (g, max, name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
/** Shared vertex code: a camera-facing piece between two points with its own width at each end, with round ends of `cap` widths. */
const PLACE = /* glsl */`vec4 pa = viewMatrix*vec4(iA.xyz,1.), pb = viewMatrix*vec4(iB.xyz,1.); float zn = -.1; vec3 dd = pb.xyz-pa.xyz; bool hide = pa.z>zn&&pb.z>zn; if (pa.z>zn&&pb.z<zn) pa.xyz += dd*((zn-pa.z)/dd.z); else if (pb.z>zn&&pa.z<zn) pb.xyz += -dd*((zn-pb.z)/-dd.z);
  dd = pb.xyz-pa.xyz; float L = max(length(dd),1e-5); vec3 dn = dd/L, mid = mix(pa.xyz,pb.xyz,position.y); vec3 sd = normalize(cross(dn, mid)+vec3(1e-6));`;

const PTS = 11, SUB = 3, cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
export class Strands {
  constructor(max = 44) {
    this.max = max; this.i = 0; this.S = Array.from({ length: max }, () => ({ on: false, n: 0, t: 0, life: 1, p: new Float32Array(PTS * 3), v: new Float32Array(PTS * 3), r: new Float32Array(PTS), cut: new Uint8Array(PTS), floor: -1e9 })); const g = (this.g = seg()), T = max * PTS * SUB; this.a = ['iA', 'iB', 'iE'].map((n) => inst(g, T, n)); this.onLand = null; this.onBreak = null;
    this.mesh = new THREE.Mesh(g, material(/* glsl */`attribute vec4 iA, iB, iE; varying vec2 vU; varying vec3 vW; flat varying vec4 vE; flat varying vec3 vL, vX, vY; ${LIGHT} void main(){ ${PLACE} float w = mix(iA.w,iB.w,position.y), wide = max(w,-mid.z*.0011); vec3 p = mid + sd*position.x*wide + dn*(position.y*2.-1.)*wide; vU = vec2(position.x, ((position.y*2.-1.)*wide + position.y*L)/L); vE = vec4(iE.xy, wide/L, min(1.,w/wide*1.2)); mat3 toW = transpose(mat3(viewMatrix)); vX = toW*sd; vY = toW*dn; vW = cameraPosition+toW*p; vL = lightAll(mid, cameraPosition+toW*mid); gl_Position = projectionMatrix*vec4(p,1.); fogAt(p); if (hide) gl_Position = vec4(2.,2.,2.,1.); }`,
      /* glsl */`varying vec2 vU; varying vec3 vW; varying vec4 vF; flat varying vec4 vE; flat varying vec3 vL, vX, vY; ${DEPTH} ${WET} void main(){ float o = vU.y<0.?vU.y/vE.z:vU.y>1.?(vU.y-1.)/vE.z:0., r = length(vec2(vU.x,o)); if (r>1.) discard; vec3 v = normalize(cameraPosition-vW), n = normalize(vX*vU.x+vY*o*.6+v*sqrt(max(1.-r*r,.03))); vec3 c = wetBlood(vec3(.045,.0028,.002), n, v, uSunDir, vL*1.7, vL*.6, .15, smoothstep(.5,1.,r)*.45, 4.); float a = smoothstep(1.,.8,r)*vE.w*vE.x*smoothstep(.15,.5,length(cameraPosition-vW)); c = mix(c,vF.rgb,vF.a); gl_FragColor = vec4(c*a,a); }`, {})); this.mesh.frustumCulled = false; this.mesh.renderOrder = 11;
  }
  /** A rope thrown from x, y, z. d: unit direction. The head flies at `speed`, the tail at a third of it. */
  add(x, y, z, dx, dy, dz, speed, r, floor, whip = 1) {
    const s = this.S[(this.i = (this.i + 1) % this.max)], n = 6 + ((Math.random() * (PTS - 6)) | 0), cx = rnd(-1, 1) * whip, cy = rnd(-0.6, 1) * whip, cz = rnd(-1, 1) * whip, w = rnd(1.5, 4), ph = rnd(0, 6); s.on = true; s.n = n; s.t = 0; s.life = rnd(0.9, 1.7); s.floor = floor;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), j = i * 3, k = speed * (1 - (whip < 0.5 ? 0.2 : 0.5) * u), q = Math.sin(u * w + ph) * 1.5; s.p[j] = x - dx * u * 0.12; s.p[j + 1] = y - dy * u * 0.12; s.p[j + 2] = z - dz * u * 0.12; s.v[j] = dx * k + cx * q; s.v[j + 1] = dy * k + cy * q; s.v[j + 2] = dz * k + cz * q; s.r[i] = r * (0.55 + 0.75 * Math.abs(Math.sin(u * 7 + ph * 3))) * (i === 0 ? 1.4 : 1 - u * 0.45); s.cut[i] = 0; }
  }
  clear() { for (const s of this.S) s.on = false; this.g.instanceCount = 0; }
  update(dt) {
    let m = 0; const [A, B, E] = this.a; for (const s of this.S) {
      if (!s.on) continue; s.t += dt; if (s.t > s.life) { s.on = false; continue; } const { p, v, r, cut, n } = s, k = Math.exp(-0.45 * dt); let alive = 0;
      for (let i = 0; i < n; i++) { if (cut[i] === 2) continue; alive++; const j = i * 3; v[j] *= k; v[j + 1] = v[j + 1] * k - 11.5 * dt; v[j + 2] *= k; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt; if (p[j + 1] < s.floor) { cut[i] = 2; if (this.onLand) this.onLand(p[j], s.floor, p[j + 2], r[i], v[j], v[j + 2]); } } if (!alive) { s.on = false; continue; }
      const fade = Math.min(1, (s.life - s.t) * 5); for (let i = 0; i < n; i++) {
        if (cut[i] === 2) continue; const j = i * 3; let q = i + 1, w0 = r[i], w1 = r[i] * 0.75, bx = p[j] - v[j] * 0.003, by = p[j + 1] - v[j + 1] * 0.003, bz = p[j + 2] - v[j + 2] * 0.003, whole = false;
        if (q < n && cut[i] === 0 && cut[q] !== 2) { const l = Math.hypot(p[j] - p[j + 3], p[j + 1] - p[j + 4], p[j + 2] - p[j + 5]), th = Math.min(1, 0.05 / (l + 0.02)); if (th < 0.13 + (i % 3) * 0.04) cut[i] = 1; else { const c = 0.3 + 0.7 * th; w0 *= c; w1 = r[q] * c; bx = p[j + 3]; by = p[j + 4]; bz = p[j + 5]; whole = true; } }
        if (whole) { const a = i && !cut[i - 1] ? j - 3 : j, d = q + 1 < n && cut[q + 1] !== 2 ? j + 6 : j + 3, neck = 0.55 + 0.4 * ((i * 0.618) % 1); let x0 = p[j], y0 = p[j + 1], z0 = p[j + 2], r0 = w0; for (let h = 1; h <= SUB; h++) { const u = h / SUB, x1 = cr(p[a], p[j], p[j + 3], p[d], u), y1 = cr(p[a + 1], p[j + 1], p[j + 4], p[d + 1], u), z1 = cr(p[a + 2], p[j + 2], p[j + 5], p[d + 2], u), r1 = (w0 + (w1 - w0) * u) * (h < SUB ? neck : 1); A.setXYZW(m, x0, y0, z0, r0); B.setXYZW(m, x1, y1, z1, r1); E.setXYZW(m, fade, 0, 0, 0); m++; x0 = x1; y0 = y1; z0 = z1; r0 = r1; } continue; }
        A.setXYZW(m, p[j], p[j + 1], p[j + 2], w0); B.setXYZW(m, bx, by, bz, w1); E.setXYZW(m, fade, 0, 0, 0); m++;
      }
    }
    this.g.instanceCount = m; for (const a of this.a) flush(a, m);
  }
}

const RP = 12;
/** Modes: 0 pellet streak, 1 stream of fire, 2 clean tail, 3 burning tail, 4 hot edge on the ground. */
export class Trails {
  constructor(max = 620, ribbons = 40) {
    this.max = max; this.n = 0; const g = (this.g = seg()); this.a = ['iA', 'iB', 'iC', 'iE'].map((n) => inst(g, max, n)); this.T = Array.from({ length: 64 }, () => ({ x: 0, y: 0, z: 0, X: 0, Y: 0, Z: 0, t: 0, d: 1, w: 0, r: 1, g: 1, b: 1, m: 0 })); this.ti = 0; this.R = Array.from({ length: ribbons }, () => ({ on: false, key: null, p: new Float32Array(RP * 3), n: 0, w: 1, r: 1, g: 1, b: 1, m: 2, idle: 0, acc: 0, len: RP }));
    this.mesh = new THREE.Mesh(g, material(/* glsl */`attribute vec4 iA, iB, iC, iE; varying vec2 vU; varying float vLen; flat varying vec4 vC, vE; ${LIGHT} void main(){ ${PLACE} float w = mix(iA.w,iB.w,position.y), wide = max(w,-mid.z*(iE.x==0.?.0006:.0011)); if (iE.x==4.) sd = normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 p = mid+sd*position.x*wide; vU = vec2(position.x, mix(iE.y,iE.z,position.y)); vLen = L*position.y+iE.w*3.; vC = iC; vC.a *= min(1.,w/wide*1.3); vE = iE; fogAt(p); gl_Position = projectionMatrix*vec4(p,1.); if (hide) gl_Position = vec4(2.,2.,2.,1.); }`,
      /* glsl */`uniform sampler2D vol1; uniform float uFxT; varying vec2 vU; varying float vLen; varying vec4 vF; flat varying vec4 vC, vE; ${FIRE} float puff(vec2 p){ return texture2D(vol1, vec2((fract(p.x)*.7+.15+3.)/8., 1.-(4.+.15+fract(p.y)*.7)/8.)).a; } float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(fract(sin(i*41.3)*4375.5),fract(sin((i+1.)*41.3)*4375.5),f); }
        void main(){ float m = vE.x, x = abs(vU.x), h = 0.; vec3 c;
          if (m<.5) { h = (1.-x)*vU.y*.8; c = mix(vC.rgb,vec3(1.,.8,.55),.5)*h*2.2; }
          else if (m<1.5) { float q = n1(vLen*2.1-uFxT*26.)*.5+n1(vLen*5.3-uFxT*41.+vU.x*2.)*.35+n1(vLen*11.-uFxT*60.)*.15; float e = 1.-smoothstep(.25+.6*q,.45+.62*q,x); h = e*(1.15-x*.8)*(.55+.6*q); c = fireCol(h,vC.rgb)*.75; }
          else if (m<2.5) { h = pow(1.-x,1.6)*vU.y*vU.y; c = mix(vC.rgb,vec3(1.),h*.35)*h*1.7; }
          else if (m<3.5) { float q = n1(vLen*4.+vE.w*9.-uFxT*7.)*.6+n1(vLen*11.+vU.x*3.)*.4; h = clamp((vU.y*1.1-x*.7+(q-.5)*.9),0.,1.)*vU.y; c = fireCol(h*.85,vC.rgb)*.8; }
          else { float q = n1(vLen*2.7+vE.w)*.6+n1(vLen*8.3-uFxT*3.)*.4; h = smoothstep(1.,0.,x*(1.6-q))*smoothstep(.18,.6,q+.12); c = fireCol(.35+.5*h,vC.rgb)*h; }
          c *= vC.a*(1.-vF.a*.7); if (c.r+c.g+c.b<.004) discard; gl_FragColor = vec4(c,0.); }`, { vol1: TEX.vol1 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
  }
  line(x, y, z, X, Y, Z, c, w, d, m) { const t = this.T[(this.ti = (this.ti + 1) % this.T.length)], k = Math.max(c[0], c[1], c[2]); t.x = x; t.y = y; t.z = z; t.X = X; t.Y = Y; t.Z = Z; t.t = t.d = d; t.w = w; t.r = c[0] / k; t.g = c[1] / k; t.b = c[2] / k; t.m = m; }
  /** Call every frame with the thing's position. `key` is any object that lives as long as the thing does. */
  ribbon(key, p, c, w, dt, mode = 2, len = RP) {
    let r = null, free = null; for (const q of this.R) { if (q.on && q.key === key) { r = q; break; } if (!q.on && !free) free = q; } if (!r) { if (!free) return; r = free; r.on = true; r.key = key; r.n = 0; r.acc = 0; } const k = Math.max(c[0], c[1], c[2]); r.r = c[0] / k; r.g = c[1] / k; r.b = c[2] / k; r.w = w; r.m = mode; r.idle = 0; r.len = Math.min(len, RP);
    if (r.n) { const dx = p.x - r.p[0], dy = p.y - r.p[1], dz = p.z - r.p[2]; if (dx * dx + dy * dy + dz * dz > 400) r.n = 0; } r.acc += dt; if (r.n < 2 || r.acc > 0.012) { r.acc = 0; r.p.copyWithin(3, 0, (RP - 1) * 3); r.n = Math.min(r.n + 1, r.len); } r.p[0] = p.x; r.p[1] = p.y; r.p[2] = p.z; if (r.n === 1) { r.p[3] = p.x; r.p[4] = p.y; r.p[5] = p.z; r.n = 2; }
  }
  /** One piece for this frame. */
  piece(ax, ay, az, aw, bx, by, bz, bw, r, g, b, k, m, u0, u1, s) { if (this.n >= this.max) return; const n = this.n++; this.a[0].setXYZW(n, ax, ay, az, aw); this.a[1].setXYZW(n, bx, by, bz, bw); this.a[2].setXYZW(n, r, g, b, k); this.a[3].setXYZW(n, m, u0, u1, s); }
  clear() { for (const r of this.R) { r.on = false; r.key = null; } for (const t of this.T) t.t = 0; this.n = 0; }
  update(dt) {
    for (const t of this.T) { if (t.t <= 0) continue; const k = t.t / t.d; if (t.m === 1) this.piece(t.x, t.y, t.z, t.w * 0.6, t.X, t.Y, t.Z, t.w, t.r, t.g, t.b, 1, 1, 0, 1, 0); else { const l = Math.hypot(t.X - t.x, t.Y - t.y, t.Z - t.z), span = Math.min(1, 5 / Math.max(l, 1)), h = Math.min(1, (1 - k) * 1.8 + Math.min(0.9, 4 / Math.max(l, 1))), q = Math.max(0, h - span); this.piece(t.x + (t.X - t.x) * q, t.y + (t.Y - t.y) * q, t.z + (t.Z - t.z) * q, t.w * 0.3, t.x + (t.X - t.x) * h, t.y + (t.Y - t.y) * h, t.z + (t.Z - t.z) * h, t.w, t.r, t.g, t.b, 1, 0, 0, 1, 0); } t.t -= dt; }
    for (const r of this.R) { if (!r.on) continue; r.idle += dt; if (r.idle > 0.03 && dt > 0.002) { if (--r.n < 2) { r.on = false; r.key = null; continue; } } const p = r.p, N = r.n; for (let i = 0; i < N - 1; i++) { const u1 = 1 - i / (N - 1), u0 = 1 - (i + 1) / (N - 1), j = i * 3; this.piece(p[j + 3], p[j + 4], p[j + 5], r.w * u0, p[j], p[j + 1], p[j + 2], r.w * u1, r.r, r.g, r.b, 1, r.m, u0, u1, i * 0.13); } }
    this.g.instanceCount = this.n; for (const a of this.a) flush(a, this.n); this.n = 0;
  }
}
