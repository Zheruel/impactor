// ui-test.html?s=hud|low|hits|parry|boss|title|settings|controls|pause|psettings|pcontrols|death|victory|loading|font|logo|perf
import { createUI, text, logo } from './index.js';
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
  giant() { hud({ combo: 24, weapon: 'ribcage', ammo: 120, maxAmmo: 300 }); ui.boss('SHRINE-BEARER', 0.8, 1, 1); setTimeout(() => ui.boss('SHRINE-BEARER', 0.52, 1, 1), 300); ui.subtitle('TETHYS', 'The jungle is dying around you. Hell is calling in the debt.', 60); ui.prompt('HOLD [RMB] THEN [LMB] SHIELD CHARGE'); },
  multi() { hud({ combo: 11 }); for (let i = 0; i < +(q.get('n') || 5); i++) ui.hitmarker('kill'); },
  start() { ui.title(menus); setTimeout(() => ui.hideTitle(), 1200); }, enter() { ui.loading(0.93, 'X'); setTimeout(() => { ui.loading(1, 'IMPACT'); ui.title(menus); }, 1200); },
  boss() { hud({ weapon: 'extinction', meteor: 1, combo: 12 }); ui.boss('ORRATYRANT', 0.85, 2); setTimeout(() => ui.boss('ORRATYRANT', 0.55, 2), 300); ui.banner('THE SUMMIT', 'SOMETHING OLD IS AWAKE.', 60); },
  banner() { hud({ combo: 0 }); ui.banner('BONE CAUSEWAY', 'THEY BUILT IT FROM THEIR DEAD.', 60); },
  title() { ui.title(menus); }, settings() { ui.title(menus); ui.page('settings'); }, controls() { ui.title(menus); ui.page('controls'); },
  pause() { ui.pause(menus); }, psettings() { ui.pause(menus); ui.page('settings'); }, pcontrols() { ui.pause(menus); ui.page('controls'); },
  death() { ui.death({ onRetry: log('retry') }); }, victory() { ui.victory({ time: 1421, kills: 148, parries: 61, perfect: 23, accuracy: 0.71, damageTaken: 412, secrets: 3, secretsAll: 7, rank: q.get('rank') || 'S' }, { onAgain: log('again') }); },
  loading() { ui.loading(+(q.get('p') ?? 0.62), 'EXHUMING BONES'); },
  logo() { add(20, 60, logo({ width: 1160 })); },
  font() { add(20, 30, text('ABCDEFGHIJKLM', { size: 72 })); add(120, 30, text('NOPQRSTUVWXYZ', { size: 72 })); add(220, 30, text('0123456789 .,:;!?\'"-+/()%&×<>', { size: 48 })); add(300, 30, text('ABCDEFGHIJKLMNOPQRSTUVWXYZ', { size: 40, face: 'text' })); add(360, 30, text('THE QUICK BROWN FOX JUMPS OVER THE LAZY DINOSAUR 0123456789', { size: 18 })); add(395, 30, text('CYAN FIRE IS UNSTABLE. MEET IT WITH THE SHIELD, AND SEND IT HOME.', { size: 15 })); add(430, 30, text('KILLS 128   ACCURACY 74%   TIME 12:08', { size: 26 })); add(480, 40, text('ORRATYRANT', { size: 90 })); add(600, 40, text('THE SUMMIT', { size: 60 })); },
  perf() { hud(); const N = 2000, t = performance.now(); for (let i = 0; i < N; i++) { st.health = 100 - (i >> 3) % 100; st.ammo = 32 - (i >> 2) % 32; st.meteor = (i % 400) / 400; st.spread = Math.abs(Math.sin(i * 0.2)); st.combo = (i >> 4) % 40; st.shield = (i % 90) / 90; ui.hud(st); } const busy = (performance.now() - t) / N, t2 = performance.now(); for (let i = 0; i < N * 10; i++) ui.hud(st); console.log('hud ms/frame busy', busy.toFixed(4), 'idle', ((performance.now() - t2) / N / 10).toFixed(5)); },
})[s]();
window.READY = true;
