// Keyboard, mouse (pointer lock) and gamepad, exposed as actions. Edge-triggered presses are buffered briefly so nothing gets eaten.
const KEY = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyQ: 'throw', KeyE: 'melee', KeyF: 'melee', Digit1: 'w1', Digit2: 'w2', Digit3: 'w3', KeyR: 'reload' };
const MOUSE = ['fire', 'throw', 'block'];
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.down = {}; this.pressed = {}; this.dx = 0; this.dy = 0; this.wheel = 0; this.sens = 1; this.invertY = false; this.enabled = false; this.onUnlock = null; this.pad = { x: 0, y: 0 }; this.padDown = {}; this.now = 0;
    addEventListener('keydown', (e) => { if (e.repeat) return; const a = KEY[e.code]; if (a && this.enabled) { e.preventDefault(); this._press(a); } });
    addEventListener('keyup', (e) => { const a = KEY[e.code]; if (a) this.down[a] = false; });
    addEventListener('mousedown', (e) => { if (this.enabled && !this.unlocked && document.pointerLockElement !== canvas) { this.lock(); return; } if (this.enabled) this._press(MOUSE[e.button]); }); addEventListener('mouseup', (e) => { this.down[MOUSE[e.button]] = false; });
    addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('blur', () => { this.down = {}; });
    addEventListener('wheel', (e) => { if (this.enabled) this.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('mousemove', (e) => { if (this.enabled && (document.pointerLockElement === canvas || this.unlocked)) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) { this.dx += e.movementX; this.dy += e.movementY; } } });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas && this.enabled && !this.unlocked) this.onUnlock?.(); });
  }
  _press(a) { if (!a) return; this.down[a] = true; this.pressed[a] = this.now; }
  /** True once per press; presses stay valid for `buffer` seconds. */
  hit(a, buffer = 0.12) { const t = this.pressed[a]; if (t === undefined || this.now - t > buffer) return false; delete this.pressed[a]; return true; }
  held(a) { return !!this.down[a]; }
  lock() { this.enabled = true; try { const p = this.canvas.requestPointerLock?.({ unadjustedMovement: true }); p?.catch?.(() => this.canvas.requestPointerLock?.()?.catch?.(() => {})); } catch { this.canvas.requestPointerLock?.(); } }
  unlock() { this.enabled = false; this.down = {}; this.pressed = {}; if (document.pointerLockElement) document.exitPointerLock(); }
  look(out) { const k = 0.0021 * this.sens; out.x = this.dx * k; out.y = this.dy * k * (this.invertY ? -1 : 1); this.dx = this.dy = 0; return out; }
  poll(realNow, dt) {
    /* Buffer clock: advances at most 50 ms per frame, so a press made during a slow frame is never lost. */
    this.now += Math.min(realNow - (this.last ?? realNow), 0.05); this.last = realNow; const g = navigator.getGamepads?.()[0]; if (!g || !this.enabled) { this.pad.x = this.pad.y = 0; return; }
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84); this.pad.x = dz(g.axes[0]); this.pad.y = dz(g.axes[1]);
    const rx = dz(g.axes[2]), ry = dz(g.axes[3]); this.dx += Math.sign(rx) * rx * rx * 1750 * dt; this.dy += Math.sign(ry) * ry * ry * 1150 * dt;
    const map = [[0, 'jump'], [2, 'reload'], [3, 'melee'], [5, 'throw'], [6, 'block'], [7, 'fire'], [10, 'sprint'], [4, 'melee'], [11, 'melee']];
    for (const [i, a] of map) { const on = !!g.buttons[i]?.pressed; if (on && !this.padDown[i]) { if (a === 'next') this.wheel++; else this._press(a); } if (!on && this.padDown[i]) this.down[a] = false; this.padDown[i] = on; }
  }
}
