// What happens when the page has come to rest (areas.js), in the order it has to happen. Everything here is quick; the live card (stage.js)
// hears of the same rest after this and finds the display as it has to be.
//
//   the first screen       its software takes the display (os.enter), and gives it back when another area comes to rest, or none (os.leave)
//   gesture, asks, kindred the scene stands as it begins, and plays after a moment; once in a visit, then it stands as it ends. It comes back when
//                          somebody points at the card or taps it, or asks for a part of it (event replay)
//   what is left           keeps on its flat display what stood there last (flat.keep): a poster never shows the display of another area
//   while the page moves   both clocks stand (os.hold, card.hold)
// Events: hears move, rest, replay, lang; sends left { pose, slot } when an area has given the display away.
const MOMENT = 250;                    // ms at rest before a scene begins
const AGAIN = 1200;                    // ms: a pointer that was there when the scene ended does not start it anew

export function initScenes({ on, os, card, flat, areas, still = false }) {
  const seen = new Set();              // the areas whose scene has been played
  let now = { pose: null, slot: null }, timer = 0, due = false, ended = 0, covered = false;
  const begin = () => { timer = 0; due = false; card.play(now.pose); };
  const soon = () => { clearTimeout(timer); due = true; timer = setTimeout(begin, MOMENT); };
  const play = (pose, from = 0) => { if (pose !== now.pose || pose === 'hero') return; clearTimeout(timer); timer = 0; due = false; card.play(pose, { from }); };

  on('move', () => { clearTimeout(timer); timer = 0; os.hold?.(true); card.hold(true); });
  const rest = ({ pose = null, slot = null }) => {
    os.hold?.(false); card.hold(false);
    if (covered) return;
    if (slot === now.slot) { if (due) soon(); return; }
    clearTimeout(timer); timer = 0; due = false;
    if (now.pose === 'hero') os.leave(); else if (now.pose && card.settle()) seen.add(now.pose);
    if (now.slot) { flat.keep(now.slot); card.emit('left', now); }
    now = { pose, slot };
    flat.show(slot);
    if (pose === 'hero') { card.give(); os.enter(); } else if (!pose) return; else if (still || seen.has(pose)) card.end(pose); else { card.begin(pose); soon(); }
  };
  on('rest', rest);
  // The whole window is the card (js/deck): whatever the page does behind it, the software keeps the display
  on('deck', (e) => { covered = e.on; if (!covered) areas.check(); });
  if (areas.now.slot && !areas.moving) rest(areas.now);            // the page has come to rest before this script was ready
  on('replay', ({ pose, from = 0 }) => play(pose, from));
  on('step', ({ on: running }) => { if (!running) ended = performance.now(); });
  on('lang', () => { if (now.pose === 'asks') card.askAgain(false); else card.askReset(); });

  // movement that has ended comes back under a pointer or a finger
  if (!still) for (const slot of document.querySelectorAll('[data-stage="gesture"], [data-stage="kindred"]')) {
    const pose = slot.dataset.stage, over = document.createElement('i');
    over.className = 'slot__over'; over.setAttribute('aria-hidden', 'true'); over.setAttribute('data-own', '');
    slot.append(over);
    const again = () => { if (pose === now.pose && !areas.moving && card.t === Infinity && performance.now() - ended > AGAIN) play(pose); };
    over.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') again(); });
    over.addEventListener('click', again);
  }
}
