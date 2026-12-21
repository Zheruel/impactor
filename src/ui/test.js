// ui-test.html?s=hud|low|hits|parry|boss|title|settings|controls|pause|psettings|pcontrols|death|victory|loading|font|logo|perf
import { createUI, text, logo } from './index.js';
import { BONE } from './font.js';
const q = new URLSearchParams(location.search), s = q.get('s') || 'hud', ui = createUI(document.getElementById('ui')); window.ui = ui;
const st = { health: 73, maxHealth: 100, armor: 50, maxArmor: 100, weapon: q.get('w') || 'jawbreaker', ammo: 14, maxAmmo: 32, shells: 14, spikes: 120, meteor: +(q.get('m') ?? 0.7), melee: 2, shield: 0.75, shieldOut: false, blocking: false, combo: 7, spread: +(q.get('spread') ?? 0.2) }; window.st = st;
const hud = (o) => { Object.assign(st, o); ui.showHud(true); ui.hud(st); }, log = (n) => (...a) => console.log(n, JSON.stringify(a)), every = (f, ms) => { f(); setInterval(f, ms); }, menus = { onStart: log('start'), onSettings: log('onSettings'), onChange: log('change'), onResume: log('resume'), onRestart: log('restart'), onQuit: log('quit'), settings: {} };
ui.onSound = log('sound'); if (q.get('bg') === 'bright') document.getElementById('bg').style.background = 'linear-gradient(#ffb060,#ff6a1c 45%,#e8d8c0 60%,#b04018)';
const add = (y, x, e) => { e.style.position = 'absolute'; e.style.left = `calc(var(--u)*${x})`; e.style.top = `calc(var(--u)*${y})`; document.getElementById('ui').append(e); };
({
  hud() { hud(); ui.prompt('[RMB] BLOCK. TAP IT AS THE SHOT LANDS TO PARRY.'); ui.pickup('+4 SHELLS'); ui.pickup('+25 HEALTH'); },
  low() { hud({ health: 14, armor: 0, ammo: 0, shells: 0, meteor: 1, melee: 0, shield: 0.2, shieldOut: true, combo: 0 }); },
  hits() { hud({ blocking: !!q.get('blk'), combo: 19 }); every(() => { ui.hitmarker(q.get('k') || 'kill'); ui.damageFrom(1.2, 30); ui.damageFrom(-2.4, 12); ui.damageFrom(0, 20); }, 1200); setTimeout(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = +(q.get('at') || 70); }), 100); },
  parry() { hud({ blocking: true }); every(() => ui.parry(q.get('p') !== '0'), 1000); setTimeout(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = +(q.get('at') || 190); }), 60); },
  boss() { hud({ weapon: 'extinction', meteor: 1, combo: 12 }); ui.boss('KHARNOTYRANT', 0.55, 2); ui.banner('THE SUMMIT', 'SOMETHING OLD IS AWAKE.', 60); },
  banner() { hud({ combo: 0 }); ui.banner('BONE CAUSEWAY', 'THEY BUILT IT FROM THEIR DEAD.', 60); },
  title() { ui.title(menus); }, settings() { ui.title(menus); ui.page('settings'); }, controls() { ui.title(menus); ui.page('controls'); },
  pause() { ui.pause(menus); }, psettings() { ui.pause(menus); ui.page('settings'); }, pcontrols() { ui.pause(menus); ui.page('controls'); },
  death() { ui.death({ onRetry: log('retry') }); }, victory() { ui.victory({ time: 1421, kills: 148, parries: 61, perfect: 23, accuracy: 0.71, damageTaken: 412, rank: q.get('rank') || 'S' }, { onAgain: log('again') }); },
  loading() { ui.loading(+(q.get('p') ?? 0.62), 'EXHUMING BONES'); },
  logo() { add(20, 60, logo({ width: 1160 })); },
  font() { add(20, 30, text('ABCDEFGHIJKLM', { size: 84 })); add(135, 30, text('NOPQRSTUVWXYZ', { size: 84 })); add(250, 30, text('0123456789 .,:;!?\'"-+/()%&×<>', { size: 56 })); add(340, 30, text('THE QUICK BROWN FOX JUMPS OVER THE LAZY DINOSAUR 0123456789', { size: 18 })); add(400, 30, text('KILLS 128   ACCURACY 74%   TIME 12:08', { size: 26 })); add(460, 40, text('EXTINCT', { size: 200, bevel: BONE, slash: 3 })); },
  perf() { hud(); const N = 2000, t = performance.now(); for (let i = 0; i < N; i++) { st.health = 100 - (i >> 3) % 100; st.ammo = 32 - (i >> 2) % 32; st.meteor = (i % 400) / 400; st.spread = Math.abs(Math.sin(i * 0.2)); st.combo = (i >> 4) % 40; st.shield = (i % 90) / 90; ui.hud(st); } const busy = (performance.now() - t) / N, t2 = performance.now(); for (let i = 0; i < N * 10; i++) ui.hud(st); console.log('hud ms/frame busy', busy.toFixed(4), 'idle', ((performance.now() - t2) / N / 10).toFixed(5)); },
})[s]();
window.READY = true;
