import { analyse, prepare } from './analyse.js';
onmessage = ({ data: { ch, rate, hint } }) => { try { const { bpm, bars, sections, steady } = analyse(prepare(ch, rate), hint); postMessage({ bpm, bars, sections, steady }); } catch (e) { postMessage({ error: e.message || String(e) }); } };
