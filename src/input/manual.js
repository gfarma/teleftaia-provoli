// Πληκτρολόγιο και αφή. Βγάζουν τις ίδιες κινήσεις με την κάμερα.
export const KEYS = { KeyJ: ['jab', 'L'], KeyK: ['cross', 'R'], KeyU: ['hook', 'L'], KeyI: ['hook', 'R'], KeyN: ['upper', 'L'], KeyM: ['upper', 'R'] };
const HOLD = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'duck', ArrowDown: 'duck', KeyW: 'guard', ArrowUp: 'guard', Space: 'guard' };

export class Manual {
  constructor(surface, buttons, onPunch) {
    this.held = new Set(); this.onPunch = onPunch; this.active = false; this.id = 0; this.last = { L: 0, R: 0 };
    addEventListener('keydown', (e) => { if (!this.active || e.repeat && !HOLD[e.code]) return; if (KEYS[e.code]) { this.#punch(...KEYS[e.code], e.shiftKey ? 'body' : 'head', .75); e.preventDefault(); } else if (HOLD[e.code]) { this.held.add(HOLD[e.code]); e.preventDefault(); } });
    addEventListener('keyup', (e) => HOLD[e.code] && this.held.delete(HOLD[e.code])); addEventListener('blur', () => this.held.clear());
    for (const b of buttons.querySelectorAll('[data-hold]')) { const n = b.dataset.hold; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); this.held.add(n); }); for (const x of ['pointerup', 'pointercancel']) b.addEventListener(x, () => this.held.delete(n)); }
    // Αφή: άγγιγμα = ευθεία, σύρσιμο στο πλάι = κροσέ, σύρσιμο πάνω = άπερκατ. Η αριστερή μισή οθόνη είναι το αριστερό χέρι.
    const from = new Map();
    surface.addEventListener('pointerdown', (e) => { if (!this.active) return; e.preventDefault(); from.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp, done: false }); });
    surface.addEventListener('pointermove', (e) => { const a = from.get(e.pointerId); if (!a || a.done) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; if (Math.hypot(dx, dy) < 26) return; a.done = true; this.#touch(a, Math.abs(dx) > Math.abs(dy) ? 'hook' : dy < 0 ? 'upper' : 'straight', dy > 0 && Math.abs(dy) > Math.abs(dx)); });
    for (const x of ['pointerup', 'pointercancel']) surface.addEventListener(x, (e) => { const a = from.get(e.pointerId); from.delete(e.pointerId); if (a && !a.done && x === 'pointerup') this.#touch(a, 'straight', false); });
  }
  #touch(a, kind, low) { const s = a.x < innerWidth / 2 ? 'L' : 'R'; this.#punch(kind === 'straight' ? (s === 'L' ? 'jab' : 'cross') : kind, s, low ? 'body' : 'head', .75); }
  #punch(kind, side, zone, power) { const now = performance.now(); if (now - this.last[side] < 230) return; this.last[side] = now; this.onPunch({ id: ++this.id, kind, side, zone, power: power + Math.random() * .2 }); }
  get state() { const h = this.held, slip = h.has('left') ? 1 : h.has('right') ? -1 : 0, duck = h.has('duck'); return { guard: h.has('guard') ? 1 : 0, tight: h.has('guard') ? 1 : 0, slip, duck, head: { x: slip * .8, y: duck ? -.95 : 0 } }; }
}
