// Loads and decodes the recordings in public/audio. Effects and voice load up front, music when it is needed.
import { BASE, CLICK, SFX, VOICE, MUSIC, LEVELS } from './manifest.js';

const RATE = 44100, ROOT = `${import.meta.env?.BASE_URL ?? '/'}audio/`, SPRITES = ['sfx-gun', 'sfx-hits', 'sfx-host', 'voice'], LATE = ['sfx-intro', 'amb-rain', 'amb-thunder', 'amb-jungle']; // LATE: fetched one by one once the game is up
/** Files the player dropped in public/audio/custom. The list is made by Vite, so a missing file is never requested. */
let own = []; try { own = Object.keys(import.meta.glob('/public/audio/custom/*.{mp3,m4a,ogg,wav,flac,json}')); } catch { /* running without Vite: built-in tracks only */ }
const customUrl = (path) => ROOT + path.split('/audio/')[1].split('/').map(encodeURIComponent).join('/');
const custom = (id) => own.find((p) => new RegExp(`/${id}\\.(mp3|m4a|ogg|wav|flac)$`, 'i').test(p));

const decoder = () => new OfflineAudioContext(1, 1, RATE);
async function fetchAudio(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return decoder().decodeAudioData(await r.arrayBuffer()); }
/** Browsers disagree on how much silence AAC gains at the start, so measure it from the sync click. */
function origin(buf) { const d = buf.getChannelData(0), n = Math.min(d.length, Math.round(0.24 * buf.sampleRate)); let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(d[i])); if (p < 0.1) return BASE; for (let i = 0; i < n; i++) if (Math.abs(d[i]) >= p * 0.6) return i / buf.sampleRate - CLICK + BASE; return BASE; }

const grid = (t0, bar, from, to) => Array.from({ length: Math.max(0, to - from - 1) }, (_, k) => t0 + (from + 1 + k) * bar);
/** Built-in track: sections from the manifest, shifted to where the audio really starts. */
function builtIn(id, buf) {
  const m = MUSIC[id], z = origin(buf), at = z + m.t0, bar = m.bpm ? 240 / m.bpm : 0, T = { id, buf, bar };
  if (m.sections) { T.sections = m.sections.map(([a, b, i, calm]) => ({ a: at + a * bar, b: at + b * bar, i, calm: !!calm, bars: grid(at, bar, a, b) })); if (m.start) T.start = at + m.start * bar; if (m.drop) T.drop = at + m.drop * bar; }
  else { T.begin = z; T.loop = m.loopBars ? m.loopBars.map((b) => at + b * bar) : [z + m.loop[0], z + Math.min(m.loop[1], buf.duration - z)]; T.fade = m.fade || 0; } return T;
}
/** Dropped-in track: beats and sections are detected here unless tracks.json gives them. */
async function dropIn(id, path, slot, hint = {}) {
  const buf = await fetchAudio(customUrl(path)), T = { id, buf, custom: true };
  if (!['level', 'boss', 'giant'].includes(slot) && !hint.sections) { const x = Math.min(1.5, buf.duration * 0.1); T.begin = 0; T.loop = [0, buf.duration]; T.fade = x; return level(T); }
  const given = Array.isArray(hint.sections) && hint.sections.length > 0, a = given && hint.bpm ? null : await analyse(buf, hint), bar = 240 / (hint.bpm || a.bpm); let bars = a?.bars;
  if (hint.bpm) { bars = []; for (let t = (hint.offset || 0) % bar; t < buf.duration; t += bar) bars.push(t); }
  const snap = (t) => { const n = bars.reduce((p, q) => (Math.abs(q - t) < Math.abs(p - t) ? q : p), bars[0]); return Math.abs(n - t) < bar * 0.3 ? n : t; };
  const S = given ? hint.sections.map((s) => ({ a: snap(+s.start || 0), b: Math.min(buf.duration, snap(+s.end || buf.duration)), i: Math.max(0, Math.min(3, Math.round(+s.intensity || 0))), calm: true })) : a.sections.map((s) => ({ a: s.start, b: s.end, i: s.intensity, calm: s.intensity === 0 && s.power < 0.6 }));
  T.bar = bar; T.bpm = 240 / bar; T.sections = S.filter((s) => s.b - s.a > bar * 0.9).map((s) => ({ ...s, bars: bars.filter((t) => t > s.a + bar * 0.5 && t < s.b - bar * 0.5) })); if (!T.sections.length) { T.begin = 0; T.loop = [0, buf.duration]; T.fade = 1.5; } return level(T);
}
/** Bring a dropped-in file to the loudness of the built-in tracks. */
function level(T) { const d = T.buf.getChannelData(0), w = 13230, e = []; for (let i = 0; i + w < d.length; i += w * 4) { let s = 0; for (let j = i; j < i + w; j += 3) s += d[j] * d[j]; e.push(s / (w / 3)); } e.sort((a, b) => b - a); const top = e.slice(0, Math.max(1, e.length >> 1)).reduce((a, b) => a + b, 0) / Math.max(1, e.length >> 1); T.gain = Math.max(0.1, Math.min(4, 0.17 / Math.sqrt(top + 1e-9))); return T; }
function analyse(buf, hint) {
  const ch = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i).slice());
  return new Promise((ok, no) => { const w = new Worker(new URL('./analyse.worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { w.terminate(); e.data.error ? no(new Error(e.data.error)) : ok(e.data); }; w.onerror = (e) => { w.terminate(); no(new Error(e.message || 'analysis failed')); }; w.postMessage({ ch, rate: buf.sampleRate, hint: { bpm: +hint.bpm || 0, offset: hint.offset ?? null } }, ch.map((c) => c.buffer)); });
}

export class Library {
  constructor() { this.sprites = {}; this.sfx = {}; this.voice = {}; this.tracks = new Map(); this.hints = null; this.queue = null; this.asked = new Set(); /** Called after each late file. */ this.onLate = null; }
  /** Effects, voice and the title track. progress(0..1) */
  async load(progress) {
    let done = 0; const step = () => progress?.(++done / (SPRITES.length + 1));
    const first = this.track('title').then(step, step);
    await Promise.all(SPRITES.map(async (f) => { try { const buf = await fetchAudio(`${ROOT}${f}.m4a`); this.#add(f, buf); } catch (e) { console.warn('[audio]', e.message); } step(); })); await first;
    const s = this.sprites.voice; if (s) for (const [n, [at, dur]] of Object.entries(VOICE)) this.voice[n] = { buf: s.buf, at: at + s.z, dur }; return this;
  }
  #add(f, buf) { const s = (this.sprites[f] = { buf, z: origin(buf) - BASE }); for (const [n, [file, v, loop]] of Object.entries(SFX)) if (file === f) this.sfx[n] = v.map(([at, dur]) => ({ buf: s.buf, at: at + s.z, dur, loop: !!loop })); }
  /** Fetch more effect files in the background, one after the other. Without names: everything the opening and the first zone need. */
  later(...files) {
    for (const f of files.length ? files : LATE) { if (this.asked.has(f) || this.sprites[f]) continue; this.asked.add(f); this.queue = (this.queue || Promise.resolve()).then(async () => { try { this.#add(f, await fetchAudio(`${ROOT}${f}.m4a`)); this.onLate?.(f); } catch (e) { this.asked.delete(f); console.warn('[audio]', e.message); } }); } return this.queue || Promise.resolve();
  }
  /** Ambience beds are long: keep only the named ones decoded. */
  keepBeds(beds) { for (const [n, [f]] of Object.entries(SFX)) if (n.startsWith('amb') && this.sprites[f] && !beds.includes(n)) { delete this.sprites[f]; delete this.sfx[n]; this.asked.delete(f); } }
  /** Name of the file behind a slot; `level` rotates through several built-in tracks. */
  id(slot, turn = 0) { return slot !== 'level' ? slot : custom('level') ? 'level' : LEVELS[turn % LEVELS.length]; }
  /** Promise of a decoded, sectioned track. */
  track(id) {
    let t = this.tracks.get(id); if (t) return t.promise; const slot = LEVELS.includes(id) ? 'level' : id, file = custom(slot); t = { value: null };
    const std = () => fetchAudio(`${ROOT}music-${id === 'level' ? LEVELS[0] : id}.m4a`).then((b) => builtIn(id === 'level' ? LEVELS[0] : id, b));
    t.promise = (file ? this.#hint(slot).then((h) => dropIn(id, file, slot, h)).catch((e) => { console.warn(`[audio] ${file} could not be used, playing the built-in track:`, e.message); return std(); }) : std()).then((v) => (t.value = v));
    t.promise.catch((e) => { this.tracks.delete(id); console.warn('[audio]', e.message); }); this.tracks.set(id, t); return t.promise;
  }
  ready(id) { return this.tracks.get(id)?.value || null; }
  /** Decoded music is large: keep only what is playing or coming next. */
  keep(ids) { for (const [k, t] of this.tracks) if (t.value && !ids.includes(k)) this.tracks.delete(k); }
  async #hint(slot) { this.hints ||= (async () => { const f = own.find((p) => p.endsWith('/tracks.json')); if (!f) return {}; try { return await (await fetch(customUrl(f))).json(); } catch (e) { console.warn('[audio] tracks.json is not valid JSON:', e.message); return {}; } })(); return (await this.hints)?.[slot] || {}; }
}
