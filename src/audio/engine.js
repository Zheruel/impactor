// Live mixer: effect voices, positional audio, ducking, master chain. Works on a realtime or an offline context.
import { Music } from './music.js';

// ref: distance (m) at full level. v: voice limit of the name. gap: minimum seconds between starts. send: reverb. duck: [amount, seconds] on the music.
// p: priority and bus, 4 the player's own hands and warnings, 3 threats, hits and kills, 2 the crowd, 1 its detail. grp: shared voice budget (GROUP). cut: [amount, seconds] on everything that is not p 4.
// heat: repeated use thins the low end a little, so a long fight stays punchy. real: ignores slow motion. swarm: far away it feeds the crowd bed instead of playing alone.
const D = { ref: 6, v: 4, gap: 0.025, jit: 0.035, send: 0.12, g: 1, p: 2 };
const GROUP = { swarm: 6, gore: 7, boom: 5, hit: 6 };
const M = {
  shotgun: { g: 1, p: 4, v: 3, send: 0.16, duck: [0.42, 0.26], cut: [0.64, 0.22], jit: 0.025, heat: 1 }, shotgunRack: { p: 4, v: 2 }, spikeFire: { g: 0.9, p: 4, v: 5, gap: 0.03, send: 0.08, duck: [0.14, 0.1], cut: [0.15, 0.06], heat: 0.25 }, spikeHit: { v: 5, ref: 5, p: 3, grp: 'hit' }, chainSpin: { v: 1, jit: 0.01, send: 0.04, p: 4 }, meteorCall: { v: 1, duck: [0.35, 2], p: 4 }, meteorFall: { v: 2, ref: 40, duck: [0.45, 2.2], p: 3 }, meteorImpact: { g: 0.85, v: 2, ref: 45, duck: [0.85, 1.8], send: 0.3, p: 4, cut: [0.7, 0.9] }, switch: { v: 2, p: 4 }, dryFire: { v: 1, gap: 0.09, p: 4 },
  parry: { g: 1.12, p: 4, v: 2, duck: [0.72, 0.6], cut: [0.65, 0.35], jit: 0.02, send: 0.2, heat: 0.5 }, parryPerfect: { g: 1.05, p: 4, v: 2, duck: [0.85, 1], cut: [0.8, 0.6], jit: 0.015, send: 0.25, heat: 0.5 }, parryCue: { g: 1.8, p: 4, v: 2, ref: 16, gap: 0.12, jit: 0.015, send: 0.06, duck: [0.4, 0.34], cut: [0.6, 0.38] }, blockHit: { g: 0.85, p: 4, v: 3, duck: [0.3, 0.25], cut: [0.35, 0.15] }, shieldUp: { p: 4 }, shieldSaw: { ref: 9 }, shieldThrow: { v: 2, p: 4 }, shieldCatch: { p: 4 }, shieldStick: { ref: 12, p: 3 }, chargeStart: { p: 4 }, chargeHit: { p: 4, v: 2, duck: [0.55, 0.5], cut: [0.5, 0.3] }, melee: { p: 4 }, meleeHit: { p: 4, v: 3, duck: [0.25, 0.2], cut: [0.3, 0.15] }, execute: { p: 4, v: 2, duck: [0.6, 0.6], cut: [0.5, 0.35] },
  hitFlesh: { v: 5, gap: 0.03, p: 3, grp: 'hit' }, hitArmor: { v: 4, gap: 0.03, p: 3, grp: 'hit' }, headshot: { p: 3, g: 1, v: 3, ref: 12, grp: 'gore' }, gib: { p: 3, g: 1, v: 4, ref: 10, gap: 0.05, grp: 'gore', heat: 0.3 }, kill: { p: 3, g: 1.25, v: 4, gap: 0.05, ref: 9, grp: 'gore' }, multiKill: { g: .58, p: 4, v: 1, gap: 0.35, duck: [0.6, 0.5], cut: [0.45, 0.35], send: 0.2 }, explosion: { p: 3, v: 4, ref: 18, duck: [0.4, 0.4], send: 0.25, gap: 0.05, grp: 'boom' }, step: { v: 3, jit: 0.07, p: 1 }, land: { v: 2, duck: [0.18, 0.2], p: 4 }, jump: { p: 4 }, playerHurt: { g: 0.85, p: 4, v: 2, gap: 0.14, cut: [0.35, 0.22] }, playerDeath: { v: 1, duck: [0.75, 3], p: 4, cut: [0.6, 2] },
  lavaBurn: { ref: 5 }, lavaAmb: { ref: 8 }, jungleAmb: { ref: 10 }, corruptLoop: { g: 1.5, ref: 30, in: 0.8, out: 1.1, send: 0.05 }, swarmBed: { ref: 26, send: 0.1 }, projectileFly: { ref: 4 }, pickupHealth: { p: 3 }, pickupArmor: { p: 3 }, pickupAmmo: { p: 3 }, pickupWeapon: { v: 1, duck: [0.4, 0.9], p: 4 }, gateOpen: { p: 3, v: 2, ref: 20, send: 0.25 }, gateClose: { v: 2, ref: 22, send: 0.25, duck: [0.4, 0.6], p: 3 },
  thrallCry: { v: 3, ref: 8, gap: 0.09, jit: 0.08, p: 1, grp: 'swarm', swarm: 0.2 }, thrallLeap: { v: 3, ref: 10, gap: 0.06, jit: 0.06, p: 3, grp: 'swarm', swarm: 0.12 }, thrallDeath: { g: 1.2, v: 4, ref: 8, gap: 0.045, jit: 0.08, p: 1, grp: 'gore', swarm: 0.12 },
  raptorCry: { v: 3, ref: 9, gap: 0.12, jit: 0.07, p: 2, grp: 'swarm', swarm: 0.28 }, raptorBite: { v: 3, ref: 9, p: 3 }, raptorPounce: { v: 3, ref: 11, p: 3 }, raptorDeath: { v: 3, ref: 9, gap: 0.06, jit: 0.07, p: 1, grp: 'gore', swarm: 0.16 }, spitterCry: { v: 3, ref: 10, gap: 0.15, jit: 0.06, grp: 'swarm', swarm: 0.2 }, spit: { v: 4, ref: 11, p: 3 }, spitterDeath: { v: 2, ref: 9, p: 1, grp: 'gore' }, ankyRoar: { v: 2, ref: 18, gap: 0.3, send: 0.25, p: 3 }, ankyTail: { v: 2, ref: 12, p: 3 }, ankySlam: { v: 2, ref: 18, duck: [0.45, 0.4], p: 3 }, ankyDeath: { v: 2, ref: 18, duck: [0.4, 1.2], p: 3 }, shellBreak: { v: 2, ref: 16, duck: [0.45, 0.4], p: 3 },
  pteroScreech: { v: 3, ref: 18, gap: 0.2, send: 0.3 }, pteroBomb: { v: 3, ref: 12, grp: 'boom', p: 3 }, pteroDeath: { v: 2, ref: 16, send: 0.3 }, rexRoar: { g: .7, v: 1, ref: 60, duck: [0.75, 2.6], jit: 0.02, send: 0.25, p: 4 }, rexBite: { v: 2, ref: 24, duck: [0.35, 0.4], p: 3 }, rexStomp: { v: 3, ref: 28, duck: [0.3, 0.25], p: 3 }, rexCannon: { v: 5, ref: 35, duck: [0.4, 0.4], gap: 0.06, p: 3 }, rexBeam: { ref: 32 }, rexStagger: { v: 1, ref: 40, duck: [0.5, 1], p: 4 }, rexDeath: { g: 0.8, v: 1, ref: 80, duck: [0.92, 6], p: 4, cut: [0.6, 3] },
  behemothRoar: { g: .5, v: 1, ref: 55, duck: [0.7, 2.2], jit: 0.02, send: 0.22, p: 4, gap: 0.6, cut: [0.45, 1.6] }, behemothStep: { g: .8, v: 2, ref: 20, jit: 0.05, send: 0.2, p: 3, gap: 0.12 }, behemothSweep: { v: 2, ref: 22, duck: [0.35, 0.5], p: 3 }, behemothQuake: { g: .7, v: 1, ref: 34, duck: [0.65, 1], send: 0.25, p: 4, cut: [0.5, 0.6] }, behemothCharge: { v: 1, ref: 30, duck: [0.35, 1], p: 3 }, behemothCannon: { v: 4, ref: 26, duck: [0.25, 0.2], gap: 0.05, jit: 0.05, p: 3, grp: 'boom', g: .75 }, behemothDeath: { g: .7, v: 1, ref: 70, jit: 0.01, send: 0.25, p: 4, cut: [0.55, 3] },
  hellTurn: { g: .62, v: 1, ref: 90, jit: 0, send: 0.05, p: 4, real: 1, cut: [0.45, 5.2] }, eruption: { p: 3, g: .8, v: 3, ref: 18, duck: [0.3, 0.4], jit: 0.07, send: 0.2, grp: 'boom', gap: 0.08 },
  urnBreak: { v: 3, ref: 9, gap: 0.05, jit: 0.07, p: 3 }, pillarFall: { v: 2, ref: 20, duck: [0.35, 0.5], send: 0.2, p: 3, gap: 0.1 },
  introEyes: { g: .6, v: 1, jit: 0, p: 4, duck: [0.3, 1] }, introCrust: { g: .7, v: 1, jit: 0, p: 4 }, introForge: { g: .7, v: 1, jit: 0, p: 4 }, introSwell: { g: .75, v: 1, jit: 0, p: 4, send: 0.2 }, introKing: { g: .75, v: 1, jit: 0, p: 4, duck: [0.4, 2.6] }, introReentry: { g: .8, p: 4, in: 0.25, out: 0.3 }, introRiser: { g: .8, v: 1, jit: 0, p: 4, send: 0.04, duck: [0.4, 2.4] },
  uiHover: { v: 2, gap: 0.04, send: 0, jit: 0.05, p: 4 }, uiSelect: { v: 2, send: 0, p: 4 }, waveStart: { v: 1, duck: [0.35, 1.2], p: 3 }, waveClear: { v: 1, duck: [0.35, 1.4], p: 3 },
};
/** A big moment makes these redundant for a few seconds. */
const OVER = { hellTurn: ['waveStart', 'rexRoar'], behemothRoar: ['waveStart'] };
const metaCache = {}; const meta = (n) => (metaCache[n] ||= { ...D, ...M[n] });
const MAX_VOICES = 32, MUSIC = 1, SFX = 0.92, VOICE = 1.5, FAR = 17, CUT_MIN = 0.2;
/** Outdoor stone: early slaps, then a dark tail. */
function roomTail(ctx) {
  const sr = ctx.sampleRate, n = Math.round(1.9 * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0, seed = 77 + c * 991; for (let i = 0; i < n; i++) { const t = i / sr; seed = (seed * 16807) % 2147483647; const w = seed / 1073741823.5 - 1, a = 1 - Math.exp(-2 * Math.PI * (700 + 5200 * Math.exp(-t / 0.3)) / sr); l += (w - l) * a; h += (l - h) * 0.0185; d[i] = (l - h) * Math.exp(-t / 0.42) * Math.min(1, t / 0.012) * 0.055 * Math.min(1, (1.9 - t) * 4); } for (const [t, g] of [[0.019, 0.3], [0.031, 0.24], [0.053, 0.2], [0.087, 0.15], [0.131, 0.11]]) d[Math.round((t + c * 0.0031) * sr)] += g; } return b;
}

export class Engine {
  constructor(ctx, lib) {
    this.ctx = ctx; this.lib = lib; this.sfxSet = lib.sfx; this.voices = new Set(); this.byName = {}; this.last = {}; this.pick = {}; this.loops = {}; this.lx = 0; this.ly = 0; this.lz = 0; this.k = 1; this.rate = 1; this.duckEnd = 0; this.duckAmt = 0; this.cutEnd = 0; this.cutAmt = 0; this.tired = 0; this.tiredT = 0; this.heat = {}; this.group = {}; this.herd = { e: 0, t: 0, n: 0, x: 0, y: 0, z: 0, solo: -9, on: false }; this.over = {};
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; }, lpf = () => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = 20000; n.Q.value = 0.6; return n; };
    const comp = (th, ratio, att, rel, knee) => { const n = ctx.createDynamicsCompressor(); n.threshold.value = th; n.ratio.value = ratio; n.attack.value = att; n.release.value = rel; n.knee.value = knee; return n; };
    // master: glue compressor, limiter, then a curve that cannot exceed 0.97
    this.master = g(0.85); const glue = comp(-12, 2.2, 0.012, 0.16, 8), trim = g(0.72), limiter = comp(-4, 20, 0.001, 0.07, 0), half = g(0.44), clip = ctx.createWaveShaper(), n = 8193, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); } clip.curve = c;
    this.master.connect(glue); glue.connect(trim); trim.connect(limiter); limiter.connect(half); half.connect(clip); clip.connect(ctx.destination);
    this.musicVol = g(); this.musicVol.connect(this.master); this.sfxVol = g(); this.sfxVol.connect(this.master);
    this.musicLp = lpf(); this.musicLp.connect(this.musicVol); this.duckG = g(); this.duckG.connect(this.musicLp); this.sfxLp = lpf(); this.sfxTalk = g(); this.sfxLp.connect(this.sfxTalk); const under = g(SFX); this.sfxTalk.connect(under); under.connect(this.sfxVol);
    this.sfxIn = g(); this.sfxIn.connect(this.sfxLp); // the player's own sounds and warnings go straight through
    this.field = g(); const press = comp(-20, 3.2, 0.004, 0.14, 10); this.cutG = g(); this.field.connect(press); press.connect(this.fieldTrim = g(0.26)); this.fieldTrim.connect(this.cutG); this.cutG.connect(this.sfxLp); // the crowd: pressed together, and out of the way when it matters
    this.threat = g(0.6); this.threat.connect(this.cutG); // giants, bites, shots and kills keep their full punch
     this.send = g(1); const room = ctx.createConvolver(); room.normalize = false; room.buffer = roomTail(ctx); this.send.connect(room); room.connect(this.sfxLp);
    this.voiceVol = g(); this.voiceVol.connect(this.master); this.talkG = g(); this.talkG.connect(this.duckG);
    this.music = new Music(ctx, this.talkG, lib); this.music.out.gain.value = MUSIC; this.music.onShot = (n, t) => this.#cue(n, t);
  }
  #now(at) { return at ?? this.ctx.currentTime; }

  #chain(m, pos, vol, t) {
    const { ctx } = this, g = ctx.createGain(); g.gain.value = vol * m.g; let head = g, pan = null, lp = null, d = 0;
    if (pos) {
      d = Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz); pan = ctx.createPanner(); pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = m.ref; pan.rolloffFactor = 1.15; pan.maxDistance = 1e4; this.#place(pan, pos, t);
      lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = this.#dull(d, m.ref); g.connect(lp); lp.connect(pan); head = pan;
    }
    head.connect(m.p >= 4 ? this.sfxIn : m.p === 3 ? this.threat : this.field); const s = Math.min(0.6, m.send + d / 120); if (s > 0.01) { const sg = ctx.createGain(); sg.gain.value = s; head.connect(sg); sg.connect(this.send); }
    return { in: g, g, pan, lp, out: head };
  }
  #dull(d, ref) { return Math.max(700, 20000 / (1 + (d / (22 + ref)) ** 1.6 * 3)); }
  #place(p, pos) { if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z); }

  sfx(name, { pos = null, vol = 1, rate = 1, at } = {}) {
    const set = this.sfxSet[name]; if (!set || !set.length || !(vol > 0)) return; const m = meta(name), t = this.#now(at);
    if (t - (this.last[name] ?? -9) < m.gap || t < (this.over[name] ?? 0)) return; const d = pos ? Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz) : 0, near = vol * m.ref / Math.max(m.ref, d); if (near < 0.02) return;
    if (m.swarm && d > FAR) { this.#stir(m.swarm * Math.min(1, vol), pos, t); if (t - this.herd.solo < 0.7) return; this.herd.solo = t; } // far off: one voice now and then, the bed does the rest
    const score = m.p + Math.min(1, near), list = (this.byName[name] ||= []), pack = m.grp && (this.group[m.grp] ||= []);
    if (list.length >= m.v && !this.#room(list, m.p >= 4 ? 9 : score, t)) return; if (pack && pack.length >= GROUP[m.grp] && !this.#room(pack, score, t)) { if (m.swarm) this.#stir(m.swarm, pos, t); return; } if (this.voices.size >= MAX_VOICES && !this.#room(this.voices, score, t)) return;
    this.last[name] = t; let i = set.length > 1 ? (Math.random() * (set.length - 1)) | 0 : 0; if (set.length > 1 && i >= (this.pick[name] ?? -1) && this.pick[name] !== undefined) i++; this.pick[name] = i; const b = set[i]; if (!b) return;
    const c = this.#chain(m, pos, vol * (0.92 + Math.random() * 0.14), t), s = this.ctx.createBufferSource(), k = m.real ? 1 : this.rate; s.buffer = b.buf; s.playbackRate.value = rate * k * (1 + (Math.random() * 2 - 1) * m.jit); s.connect(m.heat ? this.#lean(name, m, c, t) : c.in); s.start(t, b.at, b.dur);
    const v = { s, c, name, p: m.p, near, t, pack, real: m.real }; list.push(v); pack?.push(v); this.voices.add(v); s.onended = () => this.#drop(v);
    if (m.cut && near > 0.15) this.#cut(m.cut[0] * Math.min(1, near), m.cut[1], t); if (m.duck && near > 0.15) this.duck(m.duck[0] * Math.min(1, near), m.duck[1], t, true); for (const n of OVER[name] || []) this.over[n] = t + 3;
  }
  /** Make room by dropping the least important voice, older ones first. False: the new sound matters less than all of them. */
  #room(list, score, t) { let w = null, ws = 1e9; for (const v of list) { const q = v.p + Math.min(1, v.near) - Math.min(1.2, Math.max(0, t - v.t) * 0.8); if (q < ws) { ws = q; w = v; } } if (!w || ws > score) return false; this.#kill(w, t); return true; }
  /** Repeated shots lose a few dB below 110 Hz and vary in brightness; a pause brings the full weight back. */
  #lean(name, m, c, t) {
    const h = (this.heat[name] ||= { v: 0, t: 0 }); h.v *= Math.exp(-(t - h.t) / 2.6); h.t = t; const lo = this.ctx.createBiquadFilter(), hi = this.ctx.createBiquadFilter(); lo.type = 'lowshelf'; lo.frequency.value = 110; lo.gain.value = -Math.min(5, h.v * 1.7); hi.type = 'highshelf'; hi.frequency.value = 2600; hi.gain.value = (Math.random() * 2 - 1) * 1.6; h.v += m.heat; lo.connect(hi); hi.connect(c.in); return lo;
  }
  /** Push everything that is not the player's own down for a moment. */
  #cut(a, sec, t) { const g = this.cutG.gain; if (t < this.cutEnd && a <= this.cutAmt) return; this.cutAmt = a; this.cutEnd = t + sec * 0.7; this.#hold(g, t); g.setTargetAtTime(Math.max(CUT_MIN, 1 - a), t, 0.004); g.setTargetAtTime(1, t + sec * 0.55, Math.max(0.03, sec * 0.25)); }
  #hold(g, t) { if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); } }
  /** Distant swarm calls add up here. The bed swells with them, sits where they come from and dies away on its own. */
  #stir(e, pos, t) {
    const h = this.herd; h.e = Math.min(1.2, h.e * Math.exp(-Math.max(0, t - h.t) / 2.4) + e); h.t = t; if (pos) { const k = h.on ? 0.3 : 1; h.x += (pos.x - h.x) * k; h.y += (pos.y - h.y) * k; h.z += (pos.z - h.z) * k; } this.#bed(t);
  }
  #bed(t) {
    const h = this.herd, key = 'swarmBed|'; if (!this.sfxSet.swarmBed?.[0]) return; if (!h.on) { h.on = true; this.loop('swarmBed', true, { pos: h, vol: 0.0001, at: t }); this.bed = this.loops[key]; delete this.loops[key]; } const L = this.bed; if (!L) return; if (L.c.pan) this.#place(L.c.pan, h);
    const g = L.c.g.gain, lvl = Math.min(1, h.e + h.n); this.#hold(g, t); g.setTargetAtTime(0.85 * lvl, t, 0.18); g.setTargetAtTime(0.85 * Math.min(1, h.n), t + 0.6, 1.3);
  }
  /** Optional: how many small enemies are alive and around where. Keeps a low murmur under the fight. Call a few times a second at most. */
  crowd(n, pos) { const h = this.herd, v = Math.min(0.6, Math.max(0, n - 4) * 0.028); if (!h.on && v === 0) return; if (Math.abs(v - h.n) < 0.02 && !pos) return; h.n = v; if (pos) { h.x += (pos.x - h.x) * 0.3; h.y += (pos.y - h.y) * 0.3; h.z += (pos.z - h.z) * 0.3; } this.#bed(this.ctx.currentTime); }
  #out(v) { for (const l of [this.byName[v.name], v.pack]) { const i = l ? l.indexOf(v) : -1; if (i >= 0) l.splice(i, 1); } }
  #drop(v) { if (!this.voices.delete(v)) return; this.#out(v); v.c.out.disconnect(); }
  #kill(v, t, k = 0.012) { v.c.g.gain.setTargetAtTime(0, t, k); try { v.s.stop(t + k * 7); } catch { /* done */ } this.voices.delete(v); this.#out(v); v.s.onended = () => v.c.out.disconnect(); }

  /** Let go of every one-shot whose name starts with `prefix`, for a scene that is skipped. */
  hush(prefix, t = this.ctx.currentTime) { for (const v of [...this.voices]) if (v.name.startsWith(prefix)) this.#kill(v, t, 0.09); }

  /** Start, move or stop a loop. Give an id to run several copies of one name. */
  loop(name, on, { pos = null, vol = 1, id = '', rate = 1, at } = {}) {
    const key = name + '|' + id, cur = this.loops[key], t = this.#now(at);
    if (!on) { if (cur) { delete this.loops[key]; cur.c.g.gain.cancelScheduledValues(t); const k = meta(name).out || 0.07; cur.c.g.gain.setTargetAtTime(0, t, k); cur.s.stop(t + Math.max(0.5, k * 5)); cur.s.onended = () => cur.c.out.disconnect(); } return; }
    const m = meta(name);
    if (cur) { cur.c.g.gain.setTargetAtTime(vol * m.g, t, 0.05); cur.s.playbackRate.setTargetAtTime(rate * this.rate, t, 0.05); cur.r = rate; if (pos && cur.c.pan) { this.#place(cur.c.pan, pos); cur.c.lp.frequency.value = this.#dull(Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz), m.ref); } return; }
    const b = this.sfxSet[name]?.[0]; if (!b) return;
    const c = this.#chain(m, pos, vol, t), s = this.ctx.createBufferSource(); s.buffer = b.buf; s.loop = true; s.loopStart = b.at; s.loopEnd = b.at + b.dur; s.playbackRate.value = rate * this.rate; c.g.gain.setValueAtTime(0, t); c.g.gain.setTargetAtTime(vol * m.g, t, m.in || 0.04); s.connect(c.in); s.start(t, b.at + (at === undefined ? Math.random() * b.dur : 0)); this.loops[key] = { s, c, r: rate };
  }
  /** Drop cues of the music player: `musicRise` ends at t, everything else starts there. The music is let through again when the riff lands. */
  #cue(name, t) {
    const b = this.sfxSet[name]?.[0]; if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), rise = name === 'musicRise', from = rise ? Math.max(this.ctx.currentTime, t - b.dur) : t; s.buffer = b.buf; g.gain.value = rise ? 0.7 : 0.85; s.connect(g); g.connect(this.musicVol); s.start(from, b.at + (rise ? Math.max(0, b.dur - (t - from)) : 0), rise ? t - from : b.dur); s.onended = () => g.disconnect();
    if (rise) { const d = this.duckG.gain; d.cancelScheduledValues(t - 0.03); d.setTargetAtTime(1, t - 0.03, 0.008); this.duckEnd = t + 0.6; this.duckAmt = 1; }
  }
  /** Speak a line over the music. Returns its length in seconds, 0 if there is no such line. */
  voice(id) {
    const b = this.lib.voice[id]; if (!b) return 0; this.stopVoice(); const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b.buf; g.gain.value = VOICE; s.connect(g); g.connect(this.voiceVol); s.start(t + 0.02, b.at, b.dur); this.talk = { s, g };
    this.talkG.gain.setTargetAtTime(0.42, t, 0.06); this.sfxVoice(this.music.name === 'intro' ? 0.46 : 0.72, t); s.onended = () => { g.disconnect(); if (this.talk?.s === s) { this.talk = null; const n = this.ctx.currentTime; this.talkG.gain.setTargetAtTime(1, n, 0.3); this.sfxVoice(1, n); } }; return b.dur;
  }
  sfxVoice(k, t) { this.sfxTalk.gain.setTargetAtTime(k, t, 0.08); }
  stopVoice() { const v = this.talk; if (!v) return; this.talk = null; const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.03); v.s.stop(t + 0.2); this.talkG.gain.setTargetAtTime(1, t, 0.2); this.sfxVoice(1, t); }
  listener(pos, f) {
    this.lx = pos.x; this.ly = pos.y; this.lz = pos.z; const l = this.ctx.listener;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; if (f) { l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } }
    else { l.setPosition(pos.x, pos.y, pos.z); if (f) l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }
  /** Music makes room, then comes back: short ducks breathe, long ones slam back in on the beat. `auto`: from a sound effect, and weaker when they pile up. */
  duck(amount, sec = 0.4, at, auto = false) {
    const t = this.#now(at), g = this.duckG.gain; let a = Math.max(0, Math.min(1, amount)); if (auto && sec < 1.2) { this.tired *= Math.exp(-Math.max(0, t - this.tiredT) / 1.6); this.tiredT = t; const k = 1 / (1 + this.tired * 1.6); this.tired += a * sec; a *= k; }
    if (!(a > 0) || (t < this.duckEnd && a < this.duckAmt)) return; this.duckAmt = a; this.duckEnd = t + sec * 0.6; this.#hold(g, t); g.setTargetAtTime(1 - a, t, 0.006);
    const back = sec >= 1.2 ? this.music.beat(t + sec * 0.7) : 0; if (back) { this.duckEnd = back; g.setTargetAtTime(1.14, back - 0.012, 0.005); g.setTargetAtTime(1, back + 0.35, 0.5); } else g.setTargetAtTime(1, t + 0.03 + sec * 0.4, Math.max(0.04, sec * 0.28));
  }
  /** k = time scale: 1 normal, towards 0 slower. Music sinks underwater, effects drop in pitch. */
  slowmo(k) {
    k = Math.max(0.05, Math.min(1, +k || 0)); if (Math.abs(k - this.k) < 0.004) return; this.k = k; this.rate = 0.5 + 0.5 * k; const t = this.ctx.currentTime;
    this.musicLp.frequency.setTargetAtTime(k > 0.98 ? 20000 : 350 + 9000 * k * k, t, 0.05); this.sfxLp.frequency.setTargetAtTime(k > 0.98 ? 20000 : 2200 + 14000 * k, t, 0.05); this.music.out.gain.setTargetAtTime(MUSIC * (0.6 + 0.4 * k), t, 0.05);
    for (const v of this.voices) if (!v.real) v.s.playbackRate.setTargetAtTime(this.rate, t, 0.05); for (const id in this.loops) this.loops[id].s.playbackRate.setTargetAtTime(this.loops[id].r * this.rate, t, 0.05);
  }
  setVolumes({ master, music, sfx } = {}) { const t = this.ctx.currentTime, set = (n, v, k = 1) => { if (Number.isFinite(v)) n.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) ** 1.6 * k, t, 0.02); }; set(this.master, master, 0.85); set(this.musicVol, music); set(this.sfxVol, sfx); set(this.voiceVol, sfx); }
}
