// Live mixer: effect voices, positional audio, ducking, master chain. Works on a realtime or an offline context.
import { Music } from './music.js';
import { D, MIX, GROUP, OVER, MAX_VOICES, SURFACE, PLACES, ALIAS } from './mix.js';


const TOP = 10; // what 0 dB in the mix sheet means on the way into the master chain
const metaCache = {}; const meta = (n) => (metaCache[n] ||= { ...D, ...MIX[n]?.[1], g: 10 ** (((MIX[n]?.[0] ?? -16) + TOP) / 20) }), dB = (x) => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), cap = (s) => s[0].toUpperCase() + s.slice(1);
const MUSIC = 1, SFX = 0.92, VOICE = 2, FAR = 17, CUT_MIN = 0.2;
/** The rooms: [length, decay, top Hz above the dark end, how fast the top goes, level, early slaps]. Open is stone outdoors, hall a high nave, tunnel a wet vault. */
const ROOMS = {
  open: [1.9, 0.42, 700, 5200, 0.3, 0.055, [[0.019, 0.3], [0.031, 0.24], [0.053, 0.2], [0.087, 0.15], [0.131, 0.11]]],
  hall: [3.2, 0.85, 800, 4300, 0.55, 0.042, [[0.023, 0.3], [0.037, 0.26], [0.061, 0.22], [0.094, 0.17], [0.142, 0.12]]],
  tunnel: [1.6, 0.34, 600, 3000, 0.2, 0.075, [[0.007, 0.36], [0.012, 0.32], [0.019, 0.27], [0.029, 0.21], [0.043, 0.15]]],
};
function roomTail(ctx, kind) {
  const [len, tau, lo, top, dark, amp, slaps] = ROOMS[kind], sr = ctx.sampleRate, n = Math.round(len * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0, seed = 77 + c * 991; for (let i = 0; i < n; i++) { const t = i / sr; seed = (seed * 16807) % 2147483647; const w = seed / 1073741823.5 - 1, a = 1 - Math.exp(-2 * Math.PI * (lo + top * Math.exp(-t / dark)) / sr); l += (w - l) * a; h += (l - h) * 0.0185; d[i] = (l - h) * Math.exp(-t / tau) * Math.min(1, t / 0.012) * amp * Math.min(1, (len - t) * 4); } for (const [t, g] of slaps) d[Math.round((t + c * 0.0031) * sr)] += g; } return b;
}

export class Engine {
  constructor(ctx, lib) {
    this.ctx = ctx; this.lib = lib; this.sfxSet = lib.sfx; this.voices = new Set(); this.byName = {}; this.last = {}; this.pick = {}; this.loops = {}; this.lx = 0; this.ly = 0; this.lz = 0; this.k = 1; this.rate = 1; this.duckEnd = 0; this.duckAmt = 0; this.cutEnd = 0; this.cutAmt = 0; this.tired = 0; this.tiredT = 0; this.heat = {}; this.group = {}; this.herd = { e: 0, t: 0, n: 0, x: 0, y: 0, z: 0, solo: -9, on: false }; this.over = {}; this.sp = { kind: 'open', from: { open: 1 }, t: -9, sec: 0.01 }; this.rooms = {}; this.place = { want: null, bed: null, ground: 'stone', rain: 0 }; this.wet = { k: 0, own: false, set: -1 }; this.hurt = 0;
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
    this.send = g(1); this.#roomIn('open').gain.value = 1; // reverb sends go to the room we are in, see space()
    this.bedG = g(); this.bedG.connect(this.sfxLp); this.sky = lpf(); this.sky.connect(this.bedG); // beds, and rain and thunder, which walls and roofs dull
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
    head.connect(m.bus === 'bed' ? (m.sky ? this.sky : this.bedG) : m.p >= 4 ? this.sfxIn : m.p === 3 ? this.threat : this.field); const s = Math.min(0.6, m.send + d / 120); if (s > 0.01) { const sg = ctx.createGain(); sg.gain.value = s; head.connect(sg); sg.connect(this.send); }
    return { in: g, g, pan, lp, out: head };
  }
  #dull(d, ref) { return Math.max(700, 20000 / (1 + (d / (22 + ref)) ** 1.6 * 3)); }
  #place(p, pos) { if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y, pos.z); }

  /** What a name means here: surfaces, weight and the old names. */
  #name(name, o) {
    if (SURFACE[name]) { if (name === 'step' && o.pos) return ['beastStep' + this.#ground('beastStep', o.on), 0.6, 1.5]; return [SURFACE[name] + this.#ground(SURFACE[name], o.on), 1, 1]; }
    if (name === 'hitFlesh') return [(o.on ? o.on === 'heavy' : (o.vol ?? 1) >= 0.6) ? 'hitFleshHeavy' : 'hitFleshLight', 1, 1]; if (name === 'shieldSaw' && !o.loop) return ['hitBone', 1, 0.8]; // the shield going through someone
    const a = ALIAS[name]; return !a ? [name, 1, 1] : typeof a === 'string' ? [a, 1, 1] : a;
  }
  #ground(base, on) { const s = cap(on || this.place.ground); return this.sfxSet[base + s] ? s : 'Stone'; }

  sfx(called, o = {}) {
    if (called === 'thunder') return this.thunder(o.vol ?? 1); const [name, gain, speed] = this.#name(called, o), pos = o.pos || null, vol = (o.vol ?? 1) * gain, rate = (o.rate ?? 1) * speed, at = o.at;
    const set = this.sfxSet[name]; if (!set || !set.length || !(vol > 0)) return; const m = meta(name), t = this.#now(at);
    if (t - (this.last[name] ?? -9) < m.gap || t < (this.over[name] ?? 0)) return; const d = pos ? Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz) : 0, near = vol * m.ref / Math.max(m.ref, d); if (near < 0.02) return;
    if (m.swarm && d > FAR) { this.#stir(m.swarm * Math.min(1, vol), pos, t); if (t - this.herd.solo < 0.7) return; this.herd.solo = t; } // far off: one voice now and then, the bed does the rest
    const score = m.p + Math.min(1, near), list = (this.byName[name] ||= []), pack = m.grp && (this.group[m.grp] ||= []);
    if (list.length >= m.v && !this.#room(list, m.p >= 4 ? 9 : score, t)) return; if (pack && pack.length >= GROUP[m.grp] && !this.#room(pack, score, t)) { if (m.swarm) this.#stir(m.swarm, pos, t); return; } const max = Math.max(14, MAX_VOICES - Object.keys(this.loops).length); while (this.voices.size >= max) if (!this.#room(this.voices, score, t)) return;
    this.last[name] = t; let i = set.length > 1 ? (Math.random() * (set.length - 1)) | 0 : 0; if (set.length > 1 && i >= (this.pick[name] ?? -1) && this.pick[name] !== undefined) i++; this.pick[name] = i; const b = set[i]; if (!b) return;
    const c = this.#chain(m, pos, vol * (0.92 + Math.random() * 0.14), t), s = this.ctx.createBufferSource(), k = m.real ? 1 : this.rate; s.buffer = b.buf; s.playbackRate.value = rate * k * (1 + (Math.random() * 2 - 1) * m.jit); s.connect(m.heat ? this.#lean(name, m, c, t) : c.in); s.start(t, b.at, b.dur);
    const v = { s, c, name, p: m.p, near, t, pack, real: m.real, cine: m.cine }; list.push(v); pack?.push(v); this.voices.add(v); s.onended = () => this.#drop(v);
    if (m.cut && near > 0.15) this.#cut(m.cut[0] * Math.min(1, near), m.cut[1], t); if (m.duck && near > 0.15) this.duck(m.duck[0] * Math.min(1, near), m.duck[1], t, true); for (const n of OVER[name] || []) this.over[n] = t + 3;
    if (m.also && !pos && name.startsWith('step') && this.place.want?.brush && Math.random() < 0.16) this.sfx('leaves', { vol: 0.5 + Math.random() * 0.5, at: t + 0.05 }); for (const [n, d, later] of m.also || []) this.sfx(n, { pos, vol: vol * dB(d), at: t + later }); if (m.tail) for (const kind in ROOMS) { const w = this.#inRoom(kind, t); if (w > 0.06) this.sfx('tail' + cap(kind), { vol: vol * Math.sqrt(w), at: t }); }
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
    const h = this.herd, key = 'swarmBed|'; if (!this.sfxSet.swarmBed?.[0]) return; const top = meta('swarmBed').g; if (!h.on) { h.on = true; this.loop('swarmBed', true, { pos: h, vol: 0.0001, at: t }); this.bed = this.loops[key]; delete this.loops[key]; } const L = this.bed; if (!L) return; if (L.c.pan) this.#place(L.c.pan, h);
    const g = L.c.g.gain, lvl = Math.min(1, h.e + h.n); this.#hold(g, t); g.setTargetAtTime(top * lvl, t, 0.18); g.setTargetAtTime(top * Math.min(1, h.n), t + 0.6, 1.3);
  }
  /** Optional: how many small enemies are alive and around where. Keeps a low murmur under the fight. Call a few times a second at most. */
  crowd(n, pos) { const h = this.herd, v = Math.min(0.6, Math.max(0, n - 4) * 0.028); if (!h.on && v === 0) return; if (Math.abs(v - h.n) < 0.02 && !pos) return; h.n = v; if (pos) { h.x += (pos.x - h.x) * 0.3; h.y += (pos.y - h.y) * 0.3; h.z += (pos.z - h.z) * 0.3; } this.#bed(this.ctx.currentTime); }
  #out(v) { for (const l of [this.byName[v.name], v.pack]) { const i = l ? l.indexOf(v) : -1; if (i >= 0) l.splice(i, 1); } }
  #drop(v) { if (!this.voices.delete(v)) return; this.#out(v); v.c.out.disconnect(); }
  #kill(v, t, k = 0.012) { v.c.g.gain.setTargetAtTime(0, t, k); try { v.s.stop(t + k * 7); } catch { /* done */ } this.voices.delete(v); this.#out(v); v.s.onended = () => v.c.out.disconnect(); }

  /** Let go of the sounds of the opening, for when it is skipped. */
  hush(t = this.ctx.currentTime) { for (const v of [...this.voices]) if (v.cine) this.#kill(v, t, 0.09); }

  /** How much of us is in this room, 0..1. */
  #inRoom(kind, t) { const s = this.sp, x = clamp((t - s.t) / s.sec); return (s.from[kind] || 0) * (1 - x) + (s.kind === kind ? x : 0); }
  #roomIn(kind) { return (this.rooms[kind] ||= (() => { const { ctx } = this, g = ctx.createGain(), c = ctx.createConvolver(); g.gain.value = 0; c.normalize = false; c.buffer = roomTail(ctx, kind); this.send.connect(g); g.connect(c); c.connect(this.sfxLp); return g; })()); }
  /** 'open' | 'hall' | 'tunnel': reverb, gun tails and how much of the weather gets in, crossfaded over `sec`. */
  space(kind, sec = 1.6, at) {
    if (!ROOMS[kind] || kind === this.sp.kind) return; const t = this.#now(at), from = {}; for (const k in ROOMS) from[k] = this.#inRoom(k, t); this.sp = { kind, from, t, sec: Math.max(0.05, sec) }; this.#roomIn(kind);
    for (const k in this.rooms) { const p = this.rooms[k].gain; this.#hold(p, t); p.setTargetAtTime(k === kind ? 1 : 0, t, sec / 3); } this.sky.frequency.setTargetAtTime(kind === 'open' ? 20000 : kind === 'hall' ? 750 : 420, t, sec / 3); this.#rainMix();
  }
  /** Bed of a place (names in PLACES, null for silence). Sets the ground for steps and, until rain() is called, how hard it rains. */
  ambience(name) {
    const p = PLACES[name] || null, w = this.place; if (p === w.want) return; w.want = p; if (p) { w.ground = p.ground; if (!this.wet.own) this.wet.k = p.rain; } else if (!this.wet.own) this.wet.k = 0; this.wake();
  }
  /** Start what was waiting for its file. The library calls this after each late file. */
  wake() {
    const w = this.place, bed = w.want?.bed ?? null; if (bed && !this.sfxSet[bed]) this.lib.later?.(PLACE_FILE(bed)); if (bed !== w.bed && (!bed || this.sfxSet[bed])) { if (w.bed) this.loop(w.bed, false, { id: 'place' }); if (bed) { this.loop(bed, true, { id: 'place' }); this.lib.keepBeds?.([bed, PLACES[w.want.next]?.bed]); if (w.want.next) this.lib.later?.(PLACE_FILE(PLACES[w.want.next].bed)); } w.bed = bed; } this.wet.set = -1; this.#rainMix();
  }
  /** 0 dry, 1 downpour. Once called, places no longer set it. */
  rain(k) { this.wet.own = true; this.wet.k = clamp(+k || 0); this.#rainMix(); }
  #rainMix() {
    const k = this.wet.k, inside = this.sp.kind === 'open' ? 1 : 0.4, key = Math.round(k * 40) + inside; if (key === this.wet.set || !this.sfxSet.rainLight) return; this.wet.set = key; const heavy = clamp((k - 0.3) / 0.6), L = inside * Math.min(1, k * 2.2) * (1 - 0.6 * heavy), H = inside * heavy;
    for (const [n, v] of [['rainLight', L], ['rainHeavy', H]]) if (v > 0.02) this.loop(n, true, { id: 'sky', vol: v }); else this.loop(n, false, { id: 'sky' });
  }
  /** Thunder for a strike of strength 0..1: close ones crack at once, weak ones roll in late. delay in seconds overrides that. */
  thunder(k = 0.5, delay) { k = clamp(+k || 0); const t = this.ctx.currentTime + (delay ?? 0.06 + (1 - k) * 2.6); if (k >= 0.7) this.sfx('thunderNear', { vol: 0.5 + 0.5 * k, at: t }); this.sfx('thunderFar', { vol: 0.5 + 0.7 * k, at: t + (k >= 0.7 ? 0.45 : 0) }); }
  /** Health 0..1. Below a third the heart is heard, faster and louder as it falls. */
  health(f) {
    const k = f > 0 && f < 0.34 ? 1 - f / 0.34 : 0; if (Math.abs(k - this.hurt) < 0.03 && !!k === !!this.hurt) return; this.hurt = k; if (k) this.loop('heartbeat', true, { id: 'me', vol: 0.45 + 0.55 * k, rate: 1 + 0.35 * k }); else this.loop('heartbeat', false, { id: 'me' });
  }

  /** Start, move or stop a loop. Give an id to run several copies of one name. */
  loop(called, on, { pos = null, vol = 1, id = '', rate = 1, at } = {}) {
    const [name, gain, speed] = this.#name(called, { loop: 1 }); vol *= gain; rate *= speed; const key = name + '|' + id, cur = this.loops[key], t = this.#now(at);
    if (!on) { if (cur) { delete this.loops[key]; cur.c.g.gain.cancelScheduledValues(t); const k = meta(name).out || 0.07; cur.c.g.gain.setTargetAtTime(0, t, k); cur.s.stop(t + Math.max(0.5, k * 5)); cur.s.onended = () => cur.c.out.disconnect(); } return; }
    const m = meta(name);
    if (cur) { cur.c.g.gain.setTargetAtTime(vol * m.g, t, 0.05); cur.s.playbackRate.setTargetAtTime(rate * this.rate, t, 0.05); cur.r = rate; if (pos && cur.c.pan) { this.#place(cur.c.pan, pos); cur.c.lp.frequency.value = this.#dull(Math.hypot(pos.x - this.lx, pos.y - this.ly, pos.z - this.lz), m.ref); } return; }
    const b = this.sfxSet[name]?.[0]; if (!b) return;
    const c = this.#chain(m, pos, vol, t), s = this.ctx.createBufferSource(); s.buffer = b.buf; s.loop = true; s.loopStart = b.at; s.loopEnd = b.at + b.dur; s.playbackRate.value = rate * this.rate; c.g.gain.setValueAtTime(0, t); c.g.gain.setTargetAtTime(vol * m.g, t, m.in || 0.04); s.connect(c.in); s.start(t, b.at + (at === undefined ? Math.random() * b.dur : 0)); this.loops[key] = { s, c, r: rate };
  }
  /** Drop cues of the music player: `musicRise` ends at t, everything else starts there. The music is let through again when the riff lands. */
  #cue(name, t) {
    const b = this.sfxSet[name]?.[0]; if (!b) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), rise = name === 'musicRise', from = rise ? Math.max(this.ctx.currentTime, t - b.dur) : t; s.buffer = b.buf; g.gain.value = meta(name).g; s.connect(g); g.connect(this.musicVol); s.start(from, b.at + (rise ? Math.max(0, b.dur - (t - from)) : 0), rise ? t - from : b.dur); s.onended = () => g.disconnect();
    if (rise) { const d = this.duckG.gain; d.cancelScheduledValues(t - 0.03); d.setTargetAtTime(1, t - 0.03, 0.008); this.duckEnd = t + 0.6; this.duckAmt = 1; }
  }
  /** Speak a line over the music. Returns its length in seconds, 0 if there is no such line. */
  voice(id) {
    const b = this.lib.voice[id]; if (!b) return 0; this.stopVoice(); const t = this.ctx.currentTime, s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b.buf; g.gain.value = VOICE; s.connect(g); g.connect(this.voiceVol); s.start(t + 0.02, b.at, b.dur); this.talk = { s, g };
    this.talkG.gain.setTargetAtTime(0.42, t, 0.06); this.sfxVoice(this.music.name === 'intro' ? 0.46 : 0.6, t); s.onended = () => { g.disconnect(); if (this.talk?.s === s) { this.talk = null; const n = this.ctx.currentTime; this.talkG.gain.setTargetAtTime(1, n, 0.3); this.sfxVoice(1, n); } }; return b.dur;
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
const PLACE_FILE = (bed) => 'amb-' + bed.slice(3).toLowerCase();
