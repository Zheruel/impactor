// Public audio API. Real recordings from public/audio (sources in docs/CREDITS.md); names in docs/CONTRACT.md.
//   await audio.init()      loads and decodes effects and voice (progress via audio.onProgress = (0..1) => {}); safe before any user gesture
//   audio.resume()          call from a click or key press; also hooked to the first one automatically
//   audio.music(track)      title | intro | level | boss | victory; null fades out. Files in public/audio/custom replace the built-in ones
//   audio.intensity(0..3)   moves between sections of the track on bar lines
//   audio.drop()            cut, one bar of silence, then the heaviest riff. Happens by itself when the boss changes phase
//   audio.giant(on)         the giant's own riff. Happens by itself: on with the first behemothRoar of a fight, off with behemothDeath or intensity(0)
//   audio.crowd(n, pos)     optional: number of small enemies alive and their centre; keeps a murmur of the swarm under the fight
//   audio.voice(id)         speaks t01 to t16, returns seconds; audio.stopVoice() cuts it
//   audio.slowmo(k)         k is the time scale: 1 normal, 0.2 deep slow motion
//   audio.loop(name, on, { pos, vol, id })   pass id to run several copies (for example one per projectile)
import { SFX } from './manifest.js';
import { Library } from './library.js';
import { Engine } from './engine.js';

// Big moments steer the music: [seconds from the start of the sound to its blow, where the band comes back in]
const HELL_LAND = 5.4, FALL_LAND = 3.1;
let ctx = null, eng = null, lib = null, ready = null, timer = 0, roar = -9; const want = { track: null, level: 0, vol: {}, loops: new Map(), slow: 1 };
const running = () => eng && ctx.state === 'running', secs = () => performance.now() / 1000;

function build() {
  if (eng || !lib) return; const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
  try { ctx = new AC({ sampleRate: 44100, latencyHint: 'interactive' }); } catch { ctx = new AC(); }
  eng = new Engine(ctx, lib); eng.setVolumes(want.vol); eng.slowmo(want.slow); eng.music.intensity(want.level); if (want.track) eng.music.play(want.track); for (const [, o] of want.loops) eng.loop(o.name, true, o);
  timer = setInterval(() => { if (running()) eng.music.schedule(ctx.currentTime + (document.hidden ? 1.6 : 0.25)); }, 40);
}
const safe = (fn) => (...a) => { try { return fn(...a); } catch (e) { if (!safe.told) { safe.told = true; console.warn('[audio]', e); } } }; // sound must never take the game down

export const audio = {
  onProgress: null,
  names: Object.keys(SFX),
  init() {
    return (ready ||= (async () => {
      const go = () => audio.resume(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, go, { capture: true, passive: true });
      lib = await new Library().load((p) => audio.onProgress?.(p)); if (navigator.userActivation?.hasBeenActive) audio.resume();
    })().catch((e) => console.warn('[audio] disabled:', e)));
  },
  resume: safe(() => { build(); if (ctx && ctx.state !== 'running') return ctx.resume().catch(() => {}); }),
  suspend: safe(() => ctx?.suspend().catch(() => {})),
  sfx: safe((name, o) => { if (name === 'rexRoar' && (o?.vol ?? 1) === 1) roar = secs(); if (!running()) return; const m = eng.music, t = ctx.currentTime; eng.sfx(name, o); if (name === 'hellTurn') { m.intensity(3); m.breakdown(t + HELL_LAND, t); } else if (name === 'behemothRoar') m.giant(true); else if (name === 'behemothDeath') { if (m.home) m.breakdown(t + FALL_LAND, t, 0.12); else eng.duck(0.85, 3); m.giant(false); } }),
  listener: safe((pos, forward) => { if (eng && pos) eng.listener(pos, forward); }),
  loop: safe((name, on, o = {}) => { if (!SFX[name]) return; const k = name + '|' + (o.id ?? ''); if (eng) eng.loop(name, on, o); else if (on) want.loops.set(k, { ...o, name }); else want.loops.delete(k); }),
  music: safe((track) => { const left = want.track === 'intro' && track !== 'intro'; want.track = track || null; if (!eng) return; if (left) eng.hush('intro'); if (track) eng.music.play(track); else eng.music.stop(); }),
  intensity: safe((n) => { want.level = n; if (!eng) return; const m = eng.music; if (m.name === 'boss' && n >= 3 && running() && secs() - roar < 0.06) { roar = -9; m.drop(); } else m.intensity(n); }), // the king roars and goes to 3 in the same moment: a new phase
  giant: safe((on = true) => { if (running()) eng.music.giant(on); }),
  crowd: safe((n, pos) => { if (running()) eng.crowd(n, pos); }),
  drop: safe(() => { if (running()) eng.music.drop(); }),
  voice: safe((id) => (running() ? eng.voice(id) : 0)),
  stopVoice: safe(() => eng?.stopVoice()),
  duck: safe((amount, seconds) => { if (running()) eng.duck(amount, seconds); }),
  slowmo: safe((k) => { want.slow = k; eng?.slowmo(k); }),
  setVolumes: safe((v = {}) => { Object.assign(want.vol, v); eng?.setVolumes(v); }),
  /** For tools: the live context, engine and library. */
  get debug() { return { ctx, eng, lib, timer }; },
};
