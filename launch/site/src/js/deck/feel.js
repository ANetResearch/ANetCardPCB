// What the hands feel: a tick when a key goes down, a fainter one when it comes up, and the motor of the card, whose times are written here for the sounds of
// the games. Android: navigator.vibrate. An iPhone has no such call for pages; there the switch of a form gives a tick when it is turned over, so a hidden one
// is (newer versions of iOS leave it silent). The motor is also seen: the live card trembles (event rumble, scene/stage.js), on every machine.
const MOTOR = {                         // sound of a game: [ms on, off, on …], px of trembling
  hit: [[60], 3.2], over: [[90, 60, 140], 3], thunder: [[160], 3.4], clang: [[40], 2.2], alarm: [[45, 45, 45], 1.6], hush: [[70], 1.4],
  land: [[14], 0.8], take: [[16], 0], near: [[10], 0], jump: [[8], 0], place: [[28], 1], home: [[30, 50, 30, 50, 60], 1.4], best: [[25, 40, 25, 40, 70], 1.6],
  hundred: [[25, 40, 25], 1], slot: [[34], 1.6], count: [[14], 0.5], bell: [[18], 0], door: [[22], 0.8], ring: [[16], 0],
  talk: [[26], 0.9], written: [[18, 50, 30], 0.9], switch: [[24], 1.2],
};
export function createFeel(emit) {
  let until = 0, tick = null;
  const shake = (list) => { try { return navigator.vibrate?.(list) ?? false; } catch { return false; } };
  // the label is pressed, not the switch itself: only that is felt
  function apple() {
    if (!tick) {
      tick = document.createElement('label'); tick.hidden = true; tick.setAttribute('aria-hidden', 'true');
      const box = document.createElement('input'); box.type = 'checkbox'; box.setAttribute('switch', ''); box.tabIndex = -1;
      tick.append(box); tick.addEventListener('click', (e) => e.stopPropagation()); document.body.append(tick);
    }
    tick.click();
  }
  const ios = !navigator.vibrate && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  return {
    // a key: not while the motor runs, a new call would end it
    key(down) { if (ios) apple(); else if (performance.now() > until) shake(down ? 14 : 6); },
    motor(name) {
      const m = MOTOR[name]; if (!m) return;
      const ms = m[0].reduce((a, b) => a + b, 0);
      if (performance.now() < until && ms < 60) return;                       // the stronger one goes on
      until = performance.now() + ms;
      if (!shake(m[0]) && ios && ms >= 25) apple();
      if (m[1]) emit('rumble', { ms: Math.max(150, ms * 1.6), force: m[1] });
    },
  };
}
