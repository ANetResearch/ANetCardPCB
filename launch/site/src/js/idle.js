// Work that nobody waits for: compiling, unpacking, fetching ahead. One piece after the other, each in a moment in which the browser has nothing else
// to do, never while the page moves, never within 200 ms after a hand has touched anything, never in a tab that is not seen.
//
//   const idle = initIdle({ areas });      idle(f) → Promise of f(). A piece should not take longer than a picture of the screen (16 ms)
const QUIET = 200;
const HANDS = ['pointerdown', 'pointerup', 'keydown', 'wheel', 'touchstart'];

export function initIdle({ areas }) {
  const row = [];
  let touched = -QUIET, asked = false;
  for (const type of HANDS) addEventListener(type, () => { touched = performance.now(); }, { passive: true, capture: true });
  const free = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1000 }) : (f) => requestAnimationFrame(() => setTimeout(f, 50));
  const ask = () => { if (!asked && row.length) { asked = true; free(turn); } };
  function turn() {
    if (document.hidden) { document.addEventListener('visibilitychange', () => free(turn), { once: true }); return; }
    if (areas.moving) { areas.still(() => free(turn)); return; }
    const wait = touched + QUIET - performance.now();
    if (wait > 0) { setTimeout(() => free(turn), wait); return; }
    asked = false;
    const { f, ok, no } = row.shift();
    try { ok(f()); } catch (e) { no(e); }
    ask();
  }
  return (f) => new Promise((ok, no) => { row.push({ f, ok, no }); ask(); });
}
