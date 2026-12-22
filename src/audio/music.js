// Plays recorded tracks by section. Intensity picks which looped section runs; every jump lands on a bar line of the recording.
//   Track with sections: { buf, bar, sections: [{ a, b, i, calm, bars }], start, drop }   (seconds in the buffer)
//   Track without:       { buf, begin, loop: [a, b], fade }
const XF = 0.012, LEVEL = [0.8, 0.98, 1.12, 1.26, 1.04], SLOTS = ['title', 'intro', 'level', 'boss', 'victory'], GIANT = 'giant', NEXT = { title: ['intro'], intro: ['level'], boss: ['victory'] };

export class Music {
  constructor(ctx, out, lib) {
    this.ctx = ctx; this.lib = lib; this.out = ctx.createGain(); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.Q.value = 0.5; this.tone.frequency.value = 20000; this.push = ctx.createGain(); this.tone.connect(this.push); this.push.connect(this.out); this.out.connect(out);
    this.name = null; this.track = null; this.seg = null; this.target = 0; this.level = 0; this.turn = 0; this.fought = false; this.swap = null; this.used = new Map(); this.held = 0; this.calls = 0; this.onShot = null; this.log = null; this.hole = null; this.home = null;
  }

  /** `level` called again after a fight moves on to the next level track. */
  play(name, at) {
    if (!SLOTS.includes(name)) return; const now = at ?? this.ctx.currentTime;
    if (name === this.name) { if (name === 'level' && this.fought) { this.fought = false; this.calls++; const id = this.lib.id('level', this.turn + 1); if (id !== this.track?.id && this.lib.ready(id)) { this.turn++; this.swap = this.lib.ready(id); this.wait = 0; } else this.lib.track(id).catch(() => {}); this.#ahead(); } return; }
    const had = this.name; this.name = name; this.swap = null; this.hole = null; this.home = null; this.fought = false; if (name === 'level') this.calls = 1; const id = this.lib.id(name, this.turn), go = (t, when) => { if (this.name !== name) return; if (this.seg) this.#end(this.seg, when, had ? 0.35 : 0.05); this.#begin(t, when + 0.03); this.#ahead(); };
    const t = this.lib.ready(id); if (t) go(t, now); else { if (this.seg) { this.#end(this.seg, now, 1.2); this.seg = null; } this.lib.track(id).then((x) => go(x, this.ctx.currentTime)).catch(() => {}); }
  }
  stop(fade = 1.6, at) { if (this.seg) this.#end(this.seg, at ?? this.ctx.currentTime, fade); this.seg = null; this.track = null; this.name = null; this.swap = null; this.hole = null; this.home = null; }
  /** 0 calm, 1 riff, 2 heavier, 3 peak. Rising lands on the next bar line, falling waits for the end of a phrase. */
  intensity(n) { this.target = Math.max(0, Math.min(3, Math.round(+n || 0))); if (this.target > 0) this.fought = true; else if (this.home) this.giant(false); }
  /** Cut to silence on the next beat, one bar of nothing but a riser, then the heaviest section. Returns when it lands. */
  drop(at, into = null) {
    const T = this.track, s = this.seg; if (!T?.sections || !s) return 0; const now = (at ?? this.ctx.currentTime) + 0.03, beat = T.bar / 4, cut = s.at + Math.ceil((now - s.at) / beat) * beat, land = cut + T.bar * (T.bar < 1.2 ? 2 : 1);
    this.#end(s, cut, 0.03); this.target = this.level = 3; const N = into || T, sec = N.sections.find((x) => x.i === 3 && Math.abs(x.a - N.drop) < 0.01) || this.#pick(N, 3); if (into) { this.track = N; this.swap = null; } this.#tone(3, sec, cut); this.#start(N, sec, land, XF); this.held = 0; this.onShot?.('musicDrop', cut); this.onShot?.('musicRise', land); this.log?.push(['drop', cut, land]); return land;
  }

  /** Get out of the way now and come back at full weight exactly at `land` (seconds on the audio clock). The section is chosen then, so a fight that ended meanwhile comes back calm. */
  breakdown(land, at, fade = 0.35) { const T = this.track, s = this.seg, now = at ?? this.ctx.currentTime; if (!T?.sections || (!s && !this.hole)) return 0; if (s) { this.#end(s, now + 0.01, fade); this.seg = null; } this.hole = { land }; this.log?.push(['hole', now, land]); return land; }
  /** The giant has its own slow, crushing riff. On: cut, a bar of silence, then it lands. Off: back to the level's track on the next bar. */
  giant(on, at) {
    if (!on) { const h = this.home; if (!h) return; this.home = null; if (this.hole) this.track = h; else if (this.track?.id === GIANT) this.swap = h; return; }
    if (this.name !== 'level' || this.home || this.hole) return; const T = this.track, G = this.lib.ready(GIANT); if (!T?.sections || !G?.sections || T.custom && !G.custom) { this.drop(at); return; } this.home = T; this.drop(at, G); this.#ahead();
  }
  /** First beat at or after t (bar line when `bar`), 0 if the music has no grid. */
  beat(t, bar = false) { const T = this.track, s = this.seg; if (!T?.sections || !s || t < s.at) return 0; const q = bar ? T.bar : T.bar / 4; return s.at + Math.ceil((t - s.at) / q - 1e-6) * q; }

  /** Decide everything that happens before `until`. Call often. */
  schedule(until) { let g = 0; if (this.hole && this.hole.land <= until && this.track) { const t = Math.max(this.hole.land, this.ctx.currentTime + 0.01); this.hole = null; if (this.target >= 2) { this.target = 3; } this.level = -1; this.#jump(this.track, this.target, t); } while (this.seg && g++ < 200) { const s = this.seg, t = s.k < s.sec.bars.length ? s.at + s.sec.bars[s.k] - s.sec.a : s.at + s.sec.b - s.sec.a; if (t - (this.track.fade || 0) > until) break; this.#bar(t, s.k >= s.sec.bars.length); } }

  #bar(t, end) {
    const T = this.track, s = this.seg; s.k++; this.held++;
    if (!T.sections) { if (end) { const [a, b] = T.loop; this.#end(s, t - T.fade, Math.max(0.03, T.fade), true); this.#start(T, { a, b, bars: [] }, t - T.fade, Math.max(XF, T.fade), true); } return; }
    if (this.swap && (this.target > 0 || this.track.id === GIANT || ++this.wait > 2)) { const n = this.swap; this.swap = null; this.#end(s, t, 0.05); this.track = n; this.#ahead(); this.#jump(n, this.target, t); return; }
    const want = this.target, up = want > this.level && (this.level === 0 || this.held >= 2), calm = want === 0 && this.level > 0, down = want < this.level && this.held >= 8 && (end || s.k % 4 === 0);
    if (up || calm || down) { this.#end(s, t, calm ? 0.6 : 0.04); this.#jump(T, want, t, calm ? 0.25 : XF); return; }
    if (!end) return; const on = T.sections.find((x) => x.i === this.level && Math.abs(x.a - s.sec.b) < 0.005); // the recording itself carries on
    if (on && on !== s.sec) { this.#use(on); this.seg = { ...s, sec: on, at: t, k: 0 }; this.log?.push(['on', t, this.level, on.a]); return; } this.#end(s, t, 0.03); this.#jump(T, this.level, t);
  }
  #jump(T, lvl, t, xf = XF) { if (lvl !== this.level) this.held = 0; this.level = lvl; const sec = this.#pick(T, lvl); this.#tone(lvl, sec, t); this.#start(T, sec, t, xf); }
  /** Least recently heard section of this intensity, or the nearest one that exists. */
  #pick(T, lvl) { for (const d of [0, 1, -1, 2, -2, 3, -3]) { const p = T.sections.filter((x) => x.i === lvl + d); if (p.length) return p.reduce((a, b) => ((this.used.get(b) || 0) < (this.used.get(a) || 0) ? b : a)); } return T.sections[0]; }
  #use(sec) { this.count = (this.count || 0) + 1; this.used.set(sec, this.count); }
  /** Calm without a quiet passage in the recording: the riff goes behind a wall. */
  #tone(lvl, sec, t) { const far = lvl === 0 && !sec.calm; this.tone.frequency.setTargetAtTime(far ? 420 : 20000, t, far ? 0.15 : 0.004); this.push.gain.setTargetAtTime(LEVEL[lvl] * (far ? 0.6 : 1), t, far ? 0.15 : 0.006); }
  #begin(T, t) {
    this.track = T; this.used.clear(); this.held = 0; if (!T.sections) { this.#tone(4, { calm: true }, t); this.#start(T, { a: T.begin, b: T.loop[1], bars: [] }, t, 0.02); return; }
    this.level = this.target; const sec = (this.level > 0 && T.start && T.sections.find((x) => Math.abs(x.a - T.start) < 0.01)) || this.#pick(T, this.level); this.#tone(this.level, sec, t); this.#start(T, sec, t, XF);
  }
  /** `sec.a` sounds exactly at `t`; the fade-in happens just before it (or after it, when `late`). */
  #start(T, sec, t, xf, late) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), v = T.gain || 1, lead = late ? 0 : Math.min(xf, sec.a), from = Math.max(this.ctx.currentTime, t - lead); s.buffer = T.buf; s.connect(g); g.connect(this.tone);
    if (late) g.gain.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => v * Math.sin(i / 32 * Math.PI / 2)), from, xf); else { g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(v, from + Math.max(0.004, xf)); }
    s.start(from, Math.max(0, sec.a + from - t)); this.#use(sec); this.seg = { s, g, v, sec, at: t, k: 0, from, xf: Math.max(0.004, xf) }; this.log?.push(['start', t, this.level, sec.a, T.id]);
  }
  #end(seg, t, fade, curve) {
    const p = seg.g.gain, a = Math.max(this.ctx.currentTime, t - (curve ? 0 : 0.004)), v = seg.v * Math.max(0, Math.min(1, (a - seg.from) / seg.xf)); p.cancelScheduledValues(a); p.setValueAtTime(v, a); // pin the level here, or the ramp would start back where the section began
    if (curve) p.setValueCurveAtTime(Float32Array.from({ length: 33 }, (_, i) => v * Math.cos(i / 32 * Math.PI / 2)), a + 0.001, fade); else p.linearRampToValueAtTime(0, a + fade); try { seg.s.stop(a + fade + 0.02); } catch { /* already over */ } seg.s.onended = () => seg.g.disconnect();
  }
  /** Decode what comes next and let go of what is behind. */
  #ahead() {
    const next = (NEXT[this.name] || []).map((n) => this.lib.id(n, this.turn)); if (this.name === 'level') { next.push(this.lib.id('level', this.turn + 1), GIANT); if (this.calls >= 3) next.push('boss'); }
    this.lib.keep([this.track?.id, this.swap?.id, this.home?.id, ...next]); for (const n of next) this.lib.track(n).catch(() => {});
  }
}
