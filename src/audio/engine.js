// Live mixer: effect voices, positional audio, ducking, master chain. Works on a realtime or an offline context.
import { Music } from './music.js';

// ref: distance (m) at full level. v: voice limit. gap: minimum seconds between starts. send: reverb. duck: [amount, seconds] on the music.
const D = { ref: 6, v: 4, gap: 0.025, jit: 0.035, send: 0.12, g: 1 };
const M = {
  shotgun: { v: 3, send: 0.2, duck: [0.42, 0.3], jit: 0.02 }, shotgunRack: { v: 2 }, spikeFire: { v: 5, gap: 0.03, send: 0.08, duck: [0.14, 0.1] }, spikeHit: { v: 6, ref: 5 }, chainSpin: { v: 1, jit: 0.01, send: 0.04 }, meteorCall: { v: 1, duck: [0.35, 2] }, meteorFall: { v: 2, ref: 40, duck: [0.45, 2.2] }, meteorImpact: { v: 2, ref: 45, duck: [0.85, 1.8], send: 0.3 }, switch: { v: 2 }, dryFire: { v: 1, gap: 0.09 },
  parry: { v: 2, duck: [0.72, 0.8], jit: 0.015, send: 0.2 }, parryPerfect: { v: 2, duck: [0.85, 1.2], jit: 0.01, send: 0.25 }, blockHit: { v: 3, duck: [0.3, 0.25] }, shieldSaw: { ref: 9 }, shieldThrow: { v: 2 }, shieldStick: { ref: 12 }, chargeHit: { v: 2, duck: [0.55, 0.5] }, meleeHit: { v: 3, duck: [0.25, 0.2] }, execute: { v: 2, duck: [0.6, 0.6] },
  hitFlesh: { v: 6, gap: 0.03 }, hitArmor: { v: 5, gap: 0.03 }, headshot: { v: 3, ref: 12 }, gib: { v: 4, ref: 10, gap: 0.04 }, kill: { v: 3 }, explosion: { v: 4, ref: 18, duck: [0.5, 0.5], send: 0.25, gap: 0.05 }, step: { v: 3, jit: 0.07 }, land: { v: 2, duck: [0.18, 0.2] }, playerHurt: { v: 2, gap: 0.14 }, playerDeath: { v: 1, duck: [0.75, 3] },
  lavaBurn: { ref: 5 }, lavaAmb: { ref: 8 }, jungleAmb: { ref: 10 }, projectileFly: { ref: 4 }, pickupWeapon: { v: 1, duck: [0.4, 0.9] }, gateOpen: { v: 2, ref: 20, send: 0.25 }, gateClose: { v: 2, ref: 22, send: 0.25, duck: [0.4, 0.6] },
  raptorCry: { v: 4, ref: 9, gap: 0.12, jit: 0.07 }, raptorBite: { v: 3, ref: 7 }, raptorPounce: { v: 3, ref: 9 }, raptorDeath: { v: 3, ref: 9, gap: 0.06, jit: 0.07 }, spitterCry: { v: 3, ref: 10, gap: 0.15, jit: 0.06 }, spit: { v: 5, ref: 9 }, spitterDeath: { v: 2, ref: 9 }, ankyRoar: { v: 2, ref: 18, gap: 0.3, send: 0.25 }, ankyTail: { v: 2, ref: 11 }, ankySlam: { v: 2, ref: 18, duck: [0.45, 0.4] }, ankyDeath: { v: 2, ref: 18, duck: [0.4, 1.2] }, shellBreak: { v: 2, ref: 16, duck: [0.45, 0.4] },
  pteroScreech: { v: 3, ref: 18, gap: 0.2, send: 0.3 }, pteroBomb: { v: 4, ref: 12 }, pteroDeath: { v: 2, ref: 16, send: 0.3 }, rexRoar: { v: 1, ref: 60, duck: [0.75, 2.6], jit: 0.02, send: 0.25 }, rexBite: { v: 2, ref: 24, duck: [0.35, 0.4] }, rexStomp: { v: 3, ref: 28, duck: [0.3, 0.25] }, rexCannon: { v: 5, ref: 35, duck: [0.4, 0.4], gap: 0.06 }, rexBeam: { ref: 32 }, rexStagger: { v: 1, ref: 40, duck: [0.5, 1] }, rexDeath: { v: 1, ref: 80, duck: [0.92, 6] },
  uiHover: { v: 2, gap: 0.04, send: 0, jit: 0.05 }, uiSelect: { v: 2, send: 0 }, waveStart: { v: 1, duck: [0.35, 1.2] }, waveClear: { v: 1, duck: [0.35, 1.4] },
};
const metaCache = {}; const meta = (n) => (metaCache[n] ||= { ...D, ...M[n] });
const MAX_VOICES = 44, MUSIC = 1, VOICE = 1.5;
/** Outdoor stone: early slaps, then a dark tail. */
function roomTail(ctx) {
  const sr = ctx.sampleRate, n = Math.round(1.9 * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0, seed = 77 + c * 991; for (let i = 0; i < n; i++) { const t = i / sr; seed = (seed * 16807) % 2147483647; const w = seed / 1073741823.5 - 1, a = 1 - Math.exp(-2 * Math.PI * (700 + 5200 * Math.exp(-t / 0.3)) / sr); l += (w - l) * a; h += (l - h) * 0.0185; d[i] = (l - h) * Math.exp(-t / 0.42) * Math.min(1, t / 0.012) * 0.055 * Math.min(1, (1.9 - t) * 4); } for (const [t, g] of [[0.019, 0.3], [0.031, 0.24], [0.053, 0.2], [0.087, 0.15], [0.131, 0.11]]) d[Math.round((t + c * 0.0031) * sr)] += g; } return b;
}

export class Engine {
  constructor(ctx, lib) {
    this.ctx = ctx; this.lib = lib; this.sfxSet = lib.sfx; this.voices = new Set(); this.byName = {}; this.last = {}; this.pick = {}; this.loops = {}; this.lx = 0; this.ly = 0; this.lz = 0; this.k = 1; this.rate = 1; this.duckEnd = 0; this.duckAmt = 0;
    const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; }, lpf = () => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = 20000; n.Q.value = 0.6; return n; };
    const comp = (th, ratio, att, rel, knee) => { const n = ctx.createDynamicsCompressor(); n.threshold.value = th; n.ratio.value = ratio; n.attack.value = att; n.release.value = rel; n.knee.value = knee; return n; };
    // master: glue compressor, limiter, then a curve that cannot exceed 0.97
    this.master = g(0.85); const glue = comp(-12, 2.2, 0.012, 0.16, 8), trim = g(0.72), limiter = comp(-4, 20, 0.001, 0.07, 0), half = g(0.44), clip = ctx.createWaveShaper(), n = 8193, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = ((i / (n - 1)) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); } clip.curve = c;
    this.master.connect(glue); glue.connect(trim); trim.connect(limiter); limiter.connect(half); half.connect(clip); clip.connect(ctx.destination);
    this.musicVol = g(); this.musicVol.connect(this.master); this.sfxVol = g(); this.sfxVol.connect(this.master);
    this.musicLp = lpf(); this.musicLp.connect(this.musicVol); this.duckG = g(); this.duckG.connect(this.musicLp); this.sfxLp = lpf(); this.sfxTalk = g(); this.sfxLp.connect(this.sfxTalk); this.sfxTalk.connect(this.sfxVol);
    this.sfxIn = g(); this.sfxIn.connect(this.sfxLp); this.send = g(1); const room = ctx.createConvolver(); room.normalize = false; room.buffer = roomTail(ctx); this.send.connect(room); room.connect(this.sfxLp);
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
    head.connect(this.sfxIn); const s = Math.min(0.6, m.send + d / 120); if (s > 0.01) { const sg = ctx.createGain(); sg.gain.value = s; head.connect(sg); sg.connect(this.send); }
    return { in: g, g, pan, lp, out: head };
  }
  #dull(d, ref) { return Math.max(700, 20000 / (1 + (d / (22 + ref)) ** 1.6 * 3)); }
  #place(p, pos) { if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z); }

  sfx(name, { pos = null, vol = 1, rate = 1, at } = {}) {
    const set = this.sfxSet[name]; if (!set || !set.length || !(vol > 0)) return; const m = meta(name), t = this.#now(at);
    if (t - (this.last[name] ?? -9) < m.gap) return;
    if (pos) { const d = Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz); if (vol * m.ref / Math.max(m.ref, d) < 0.02) return; }
    this.last[name] = t; const list = (this.byName[name] ||= []);
    while (list.length >= m.v) this.#kill(list[0], t); if (this.voices.size >= MAX_VOICES) this.#kill(this.voices.values().next().value, t);
    let i = set.length > 1 ? (Math.random() * (set.length - 1)) | 0 : 0; if (set.length > 1 && i >= (this.pick[name] ?? -1) && this.pick[name] !== undefined) i++; this.pick[name] = i; const b = set[i]; if (!b) return;
    const c = this.#chain(m, pos, vol * (0.92 + Math.random() * 0.14), t), s = this.ctx.createBufferSource(); s.buffer = b.buf; s.playbackRate.value = rate * this.rate * (1 + (Math.random() * 2 - 1) * m.jit); s.connect(c.in); s.start(t, b.at, b.dur);
    const v = { s, c, name }; list.push(v); this.voices.add(v); s.onended = () => this.#drop(v);
    if (m.duck) { let k = vol; if (pos) k *= Math.min(1, m.ref / Math.max(m.ref, Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz))); if (k > 0.15) this.duck(m.duck[0] * Math.min(1, k), m.duck[1], t); }
  }
  #drop(v) { if (!this.voices.delete(v)) return; const l = this.byName[v.name], i = l.indexOf(v); if (i >= 0) l.splice(i, 1); v.c.out.disconnect(); }
  #kill(v, t) { v.c.g.gain.setTargetAtTime(0, t, 0.012); try { v.s.stop(t + 0.08); } catch { /* done */ } this.voices.delete(v); const l = this.byName[v.name], i = l.indexOf(v); if (i >= 0) l.splice(i, 1); v.s.onended = () => v.c.out.disconnect(); }

  /** Start, move or stop a loop. Give an id to run several copies of one name. */
  loop(name, on, { pos = null, vol = 1, id = '', rate = 1, at } = {}) {
    const key = name + '|' + id, cur = this.loops[key], t = this.#now(at);
    if (!on) { if (cur) { delete this.loops[key]; cur.c.g.gain.cancelScheduledValues(t); cur.c.g.gain.setTargetAtTime(0, t, 0.07); cur.s.stop(t + 0.5); cur.s.onended = () => cur.c.out.disconnect(); } return; }
    const m = meta(name);
    if (cur) { cur.c.g.gain.setTargetAtTime(vol * m.g, t, 0.05); cur.s.playbackRate.setTargetAtTime(rate * this.rate, t, 0.05); cur.r = rate; if (pos && cur.c.pan) { this.#place(cur.c.pan, pos); cur.c.lp.frequency.value = this.#dull(Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz), m.ref); } return; }
    const b = this.sfxSet[name]?.[0]; if (!b) return;
    const c = this.#chain(m, pos, vol, t), s = this.ctx.createBufferSource(); s.buffer = b.buf; s.loop = true; s.loopStart = b.at; s.loopEnd = b.at + b.dur; s.playbackRate.value = rate * this.rate; c.g.gain.setValueAtTime(0, t); c.g.gain.setTargetAtTime(vol * m.g, t, 0.04); s.connect(c.in); s.start(t, b.at + (at === undefined ? Math.random() * b.dur : 0)); this.loops[key] = { s, c, r: rate };
  }
  /** Drop cues of the music player: `musicRise` ends at t, everything else starts there. The music is let through again when the riff lands. */
  #cue(name, t) {
    const b = this.sfxSet[name]?.[0]; if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), rise = name === 'musicRise', from = rise ? Math.max(this.ctx.currentTime, t - b.dur) : t; s.buffer = b.buf; g.gain.value = rise ? 0.7 : 0.85; s.connect(g); g.connect(this.musicVol); s.start(from, b.at + (rise ? Math.max(0, b.dur - (t - from)) : 0), rise ? t - from : b.dur); s.onended = () => g.disconnect();
    if (rise) { const d = this.duckG.gain; d.cancelScheduledValues(t - 0.03); d.setTargetAtTime(1, t - 0.03, 0.008); this.duckEnd = t + 0.6; this.duckAmt = 1; }
  }
  /** Speak a line over the music. Returns its length in seconds, 0 if there is no such line. */
  voice(id) {
    const b = this.lib.voice[id]; if (!b) return 0; this.stopVoice(); const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b.buf; g.gain.value = VOICE; s.connect(g); g.connect(this.voiceVol); s.start(t + 0.02, b.at, b.dur); this.talk = { s, g };
    this.talkG.gain.setTargetAtTime(0.42, t, 0.06); this.sfxVoice(0.72, t); s.onended = () => { g.disconnect(); if (this.talk?.s === s) { this.talk = null; const n = this.ctx.currentTime; this.talkG.gain.setTargetAtTime(1, n, 0.3); this.sfxVoice(1, n); } }; return b.dur;
  }
  sfxVoice(k, t) { this.sfxTalk.gain.setTargetAtTime(k, t, 0.08); }
  stopVoice() { const v = this.talk; if (!v) return; this.talk = null; const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.03); v.s.stop(t + 0.2); this.talkG.gain.setTargetAtTime(1, t, 0.2); this.sfxVoice(1, t); }
  listener(pos, f) {
    this.lx = pos.x; this.ly = pos.y; this.lz = pos.z; const l = this.ctx.listener;
    if (l.positionX) { l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z; if (f) { l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } }
    else { l.setPosition(pos.x, pos.y, pos.z); if (f) l.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }
  duck(amount, sec = 0.4, at) {
    const t = this.#now(at), a = Math.max(0, Math.min(1, amount)), g = this.duckG.gain; if (!(a > 0) || (t < this.duckEnd && a < this.duckAmt)) return; this.duckAmt = a; this.duckEnd = t + sec * 0.6;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }
    g.setTargetAtTime(1 - a, t, 0.006); g.setTargetAtTime(1, t + 0.03 + sec * 0.4, Math.max(0.04, sec * 0.28));
  }
  /** k = time scale: 1 normal, towards 0 slower. Music sinks underwater, effects drop in pitch. */
  slowmo(k) {
    k = Math.max(0.05, Math.min(1, +k || 0)); if (Math.abs(k - this.k) < 0.004) return; this.k = k; this.rate = 0.5 + 0.5 * k; const t = this.ctx.currentTime;
    this.musicLp.frequency.setTargetAtTime(k > 0.98 ? 20000 : 350 + 9000 * k * k, t, 0.05); this.sfxLp.frequency.setTargetAtTime(k > 0.98 ? 20000 : 2200 + 14000 * k, t, 0.05); this.music.out.gain.setTargetAtTime(MUSIC * (0.6 + 0.4 * k), t, 0.05);
    for (const v of this.voices) v.s.playbackRate.setTargetAtTime(this.rate, t, 0.05); for (const id in this.loops) this.loops[id].s.playbackRate.setTargetAtTime(this.loops[id].r * this.rate, t, 0.05);
  }
  setVolumes({ master, music, sfx } = {}) { const t = this.ctx.currentTime, set = (n, v, k = 1) => { if (Number.isFinite(v)) n.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) ** 1.6 * k, t, 0.02); }; set(this.master, master, 0.85); set(this.musicVol, music); set(this.sfxVol, sfx); set(this.voiceVol, sfx); }
}
