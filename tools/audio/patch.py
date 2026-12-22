R='src/audio/'
def edit(f,reps):
    s=open(R+f).read()
    for a,b in reps:
        assert s.count(a)==1,(f,s.count(a),a[:90]); s=s.replace(a,b)
    open(R+f,'w').write(s)
s=open(R+'engine.js').read()
a=s.index("// ref: distance (m) at full level."); b=s.index("const metaCache"); s=s[:a]+s[b:]
s=s.replace("import { Music } from './music.js';\n","import { Music } from './music.js';\nimport { D, MIX, GROUP, OVER, MAX_VOICES, SURFACE, PLACES, ALIAS } from './mix.js';\n\n",1)
open(R+'engine.js','w').write(s)
edit('engine.js',[
("const meta = (n) => (metaCache[n] ||= { ...D, ...M[n] });\nconst MAX_VOICES = 32, MUSIC = 1,","const meta = (n) => (metaCache[n] ||= { ...D, ...MIX[n]?.[1], g: 10 ** ((MIX[n]?.[0] ?? -6) / 20) }), dB = (x) => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), cap = (s) => s[0].toUpperCase() + s.slice(1);\nconst MUSIC = 1,"),
("/** Outdoor stone: early slaps, then a dark tail. */\nfunction roomTail(ctx) {\n  const sr = ctx.sampleRate, n = Math.round(1.9 * sr)","/** The rooms: [length, decay, top Hz above the dark end, how fast the top goes, level, early slaps]. Open is stone outdoors, hall a high nave, tunnel a wet vault. */\nconst ROOMS = {\n  open: [1.9, 0.42, 700, 5200, 0.3, 0.055, [[0.019, 0.3], [0.031, 0.24], [0.053, 0.2], [0.087, 0.15], [0.131, 0.11]]],\n  hall: [3.2, 0.85, 800, 4300, 0.55, 0.042, [[0.023, 0.3], [0.037, 0.26], [0.061, 0.22], [0.094, 0.17], [0.142, 0.12]]],\n  tunnel: [1.6, 0.34, 600, 3000, 0.2, 0.075, [[0.007, 0.36], [0.012, 0.32], [0.019, 0.27], [0.029, 0.21], [0.043, 0.15]]],\n};\nfunction roomTail(ctx, kind) {\n  const [len, tau, lo, top, dark, amp, slaps] = ROOMS[kind], sr = ctx.sampleRate, n = Math.round(len * sr)"),
("(700 + 5200 * Math.exp(-t / 0.3))","(lo + top * Math.exp(-t / dark))"),
("Math.exp(-t / 0.42) * Math.min(1, t / 0.012) * 0.055 * Math.min(1, (1.9 - t) * 4)","Math.exp(-t / tau) * Math.min(1, t / 0.012) * amp * Math.min(1, (len - t) * 4)"),
("of [[0.019, 0.3], [0.031, 0.24], [0.053, 0.2], [0.087, 0.15], [0.131, 0.11]]) d[","of slaps) d["),
("solo: -9, on: false }; this.over = {};","solo: -9, on: false }; this.over = {}; this.sp = { kind: 'open', from: { open: 1 }, t: -9, sec: 0.01 }; this.rooms = {}; this.place = { want: null, bed: null, ground: 'stone', rain: 0 }; this.wet = { k: 0, own: false, set: -1 }; this.hurt = 0;"),
("     this.send = g(1); const room = ctx.createConvolver(); room.normalize = false; room.buffer = roomTail(ctx); this.send.connect(room); room.connect(this.sfxLp);","    this.send = g(1); this.#roomIn('open').gain.value = 1; // reverb sends go to the room we are in, see space()\n    this.bedG = g(); this.bedG.connect(this.sfxLp); this.sky = lpf(); this.sky.connect(this.bedG); // beds, and rain and thunder, which walls and roofs dull"),
("head.connect(m.p >= 4 ?","head.connect(m.bus === 'bed' ? (m.sky ? this.sky : this.bedG) : m.p >= 4 ?"),
("  sfx(name, { pos = null, vol = 1, rate = 1, at } = {}) {\n    const set","""  /** What a name means here: surfaces, weight and the old names. */
  #name(name, o) {
    if (SURFACE[name]) { if (name === 'step' && o.pos) return ['beastStep' + this.#ground('beastStep', o.on), 0.6, 1.5]; return [SURFACE[name] + this.#ground(SURFACE[name], o.on), 1, 1]; }
    if (name === 'hitFlesh') return [(o.on ? o.on === 'heavy' : (o.vol ?? 1) >= 0.6) ? 'hitFleshHeavy' : 'hitFleshLight', 1, 1]; if (name === 'shieldSaw' && !o.loop) return ['hitBone', 1, 0.8]; // the shield going through someone
    const a = ALIAS[name]; return !a ? [name, 1, 1] : typeof a === 'string' ? [a, 1, 1] : a;
  }
  #ground(base, on) { const s = cap(on || this.place.ground); return this.sfxSet[base + s] ? s : 'Stone'; }

  sfx(called, o = {}) {
    if (called === 'thunder') return this.thunder(o.vol ?? 1); const [name, gain, speed] = this.#name(called, o), pos = o.pos || null, vol = (o.vol ?? 1) * gain, rate = (o.rate ?? 1) * speed, at = o.at;
    const set"""),
("if (this.voices.size >= MAX_VOICES && !this.#room(this.voices, score, t)) return;","const max = Math.max(14, MAX_VOICES - Object.keys(this.loops).length); while (this.voices.size >= max) if (!this.#room(this.voices, score, t)) return;"),
("for (const n of OVER[name] || []) this.over[n] = t + 3;","for (const n of OVER[name] || []) this.over[n] = t + 3;\n    for (const [n, d, later] of m.also || []) this.sfx(n, { pos, vol: vol * dB(d), at: t + later }); if (m.tail) for (const kind in ROOMS) { const w = this.#inRoom(kind, t); if (w > 0.06) this.sfx('tail' + cap(kind), { vol: vol * Math.sqrt(w), at: t }); }"),
("real: m.real }; list","real: m.real, cine: m.cine }; list"),
("  /** Let go of every one-shot whose name starts with `prefix`, for a scene that is skipped. */\n  hush(prefix, t = this.ctx.currentTime) { for (const v of [...this.voices]) if (v.name.startsWith(prefix)) this.#kill(v, t, 0.09); }","""  /** Let go of the sounds of the opening, for when it is skipped. */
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
  }"""),
("  loop(name, on, { pos = null, vol = 1, id = '', rate = 1, at } = {}) {\n    const key","  loop(called, on, { pos = null, vol = 1, id = '', rate = 1, at } = {}) {\n    const [name, gain, speed] = this.#name(called, { loop: 1 }); vol *= gain; rate *= speed; const key"),
("v.name.","v.name.") if False else ("set(this.voiceVol, sfx); }\n}","set(this.voiceVol, sfx); }\n}\nconst PLACE_FILE = (bed) => 'amb-' + bed.slice(3).toLowerCase();"),
("const h = this.herd, key = 'swarmBed|'; if (!this.sfxSet.swarmBed?.[0]) return;","const h = this.herd, key = 'swarmBed|'; if (!this.sfxSet.swarmBed?.[0]) return; const top = meta('swarmBed').g;"),
("g.setTargetAtTime(0.85 * lvl, t, 0.18); g.setTargetAtTime(0.85 * Math.min(1, h.n), t + 0.6, 1.3);","g.setTargetAtTime(top * lvl, t, 0.18); g.setTargetAtTime(top * Math.min(1, h.n), t + 0.6, 1.3);"),
("g.gain.value = rise ? 0.7 : 0.85;","g.gain.value = meta(name).g;"),
])
s=open(R+'mix.js').read(); s=s.replace("rainLight: [-22, { ...bed,","rainLight: [-22, { ...bed, sky: 1,").replace("rainHeavy: [-18, { ...bed,","rainHeavy: [-18, { ...bed, sky: 1,").replace("bus: 'bed', send: 0.1,","bus: 'bed', sky: 1, send: 0.1,").replace("bus: 'bed', send: 0.05,","bus: 'bed', sky: 1, send: 0.05,").replace("bus 'bed': weather and ambience.","bus 'bed': weather and ambience, sky: dulled indoors."); open(R+'mix.js','w').write(s)
edit('library.js',[
("SPRITES = ['sfx-fight', 'sfx-beasts', 'sfx-war', 'ambience', 'voice'];","SPRITES = ['sfx-gun', 'sfx-hits', 'sfx-host', 'voice'], LATE = ['sfx-intro', 'amb-rain', 'amb-thunder', 'amb-storm']; // LATE: fetched one by one once the game is up"),
("this.tracks = new Map(); this.hints = null; }","this.tracks = new Map(); this.hints = null; this.queue = null; this.asked = new Set(); /** Called after each late file. */ this.onLate = null; }"),
("this.sprites[f] = { buf, z: origin(buf) - BASE }; } catch","this.#add(f, buf); } catch"),
("    for (const [n, [f, v, loop]] of Object.entries(SFX)) { const s = this.sprites[f]; if (s) this.sfx[n] = v.map(([at, dur]) => ({ buf: s.buf, at: at + s.z, dur, loop: !!loop })); }\n",""),
("dur }; return this;\n  }","""dur }; return this;
  }
  #add(f, buf) { const s = (this.sprites[f] = { buf, z: origin(buf) - BASE }); for (const [n, [file, v, loop]] of Object.entries(SFX)) if (file === f) this.sfx[n] = v.map(([at, dur]) => ({ buf: s.buf, at: at + s.z, dur, loop: !!loop })); }
  /** Fetch more effect files in the background, one after the other. Without names: everything the opening and the first zone need. */
  later(...files) {
    for (const f of files.length ? files : LATE) { if (this.asked.has(f) || this.sprites[f]) continue; this.asked.add(f); this.queue = (this.queue || Promise.resolve()).then(async () => { try { this.#add(f, await fetchAudio(`${ROOT}${f}.m4a`)); this.onLate?.(f); } catch (e) { this.asked.delete(f); console.warn('[audio]', e.message); } }); } return this.queue || Promise.resolve();
  }
  /** Ambience beds are long: keep only the named ones decoded. */
  keepBeds(beds) { for (const [n, [f]] of Object.entries(SFX)) if (n.startsWith('amb') && this.sprites[f] && !beds.includes(n)) { delete this.sprites[f]; delete this.sfx[n]; this.asked.delete(f); } }"""),
])
i=open(R+'index.js').read(); a=i.index('//   audio.voice(id)'); b=i.index('import { SFX }')
i=i[:a]+"""//   audio.voice(id)         speaks t01 to t19, returns seconds; audio.stopVoice() cuts it
//   audio.slowmo(k)         k is the time scale: 1 normal, 0.2 deep slow motion
//   audio.sfx(name, { pos, vol, rate, on })   on: 'stone' | 'mud' | 'water' | 'wood' for step, shellDrop, impact and beastStep; 'heavy' | 'light' for hitFlesh
//   audio.loop(name, on, { pos, vol, id })    pass id to run several copies (for example one per projectile)
//   audio.space('open' | 'hall' | 'tunnel')   gun tail, reverb and how much weather gets in, crossfaded
//   audio.ambience(place)   storm battlefield gorge ward nave cistern high throne, or a zone key; null for none. Also sets the ground for steps and the usual rain
//   audio.rain(0..1), audio.thunder(strength 0..1, delay?), audio.health(0..1) for the heartbeat; all may be called every frame
// Loudness and behaviour of every name: mix.js.
"""+i[b:]
open(R+'index.js','w').write(i)
edit('index.js',[
("import { SFX } from './manifest.js';","import { SFX } from './manifest.js';\nimport { ALIAS, SURFACE } from './mix.js';"),
("// Big moments steer the music: [seconds from the start of the sound to its blow, where the band comes back in]\nconst HELL_LAND = 5.4, FALL_LAND = 3.1;","const FALL_LAND = 3.9; // seconds until the giant hits the ground, where the band comes back in\nconst known = (n) => !!(SFX[n] || ALIAS[n] || SURFACE[n]);"),
("loops: new Map(), slow: 1 };","loops: new Map(), slow: 1, place: null, space: 'open', rain: null, health: 1 };"),
("eng = new Engine(ctx, lib);","eng = new Engine(ctx, lib); lib.onLate = () => eng.wake(); eng.space(want.space, 0.05); eng.ambience(want.place); if (want.rain !== null) eng.rain(want.rain); eng.health(want.health);"),
("names: Object.keys(SFX),","names: [...new Set([...Object.keys(SFX), ...Object.keys(ALIAS), ...Object.keys(SURFACE), 'hitFlesh', 'thunder'])],"),
("if (navigator.userActivation?.hasBeenActive) audio.resume();","if (navigator.userActivation?.hasBeenActive) audio.resume(); setTimeout(() => lib.later(), 300);"),
("if (name === 'hellTurn') { m.intensity(3); m.breakdown(t + HELL_LAND, t); } else if (name === 'behemothRoar') m.giant(true);","if (name === 'behemothRoar' || name === 'behemothAlert') m.giant(true);"),
("if (!SFX[name]) return; const k","if (!known(name)) return; const k"),
("if (left) eng.hush('intro');","if (left) eng.hush();"),
("  stopVoice: safe(","  space: safe((kind, seconds) => { want.space = kind || 'open'; eng?.space(want.space, seconds); }),\n  ambience: safe((name) => { want.place = name; eng?.ambience(name); }),\n  rain: safe((k) => { want.rain = k; eng?.rain(k); }),\n  thunder: safe((k, delay) => { if (running()) eng.thunder(k, delay); }),\n  health: safe((k) => { want.health = k; eng?.health(k); }),\n  stopVoice: safe("),
])
