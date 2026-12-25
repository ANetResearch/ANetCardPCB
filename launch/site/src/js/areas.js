// The only listener of the scroll on the page. It says when the page begins to move and where it has come to rest; in between nobody measures,
// draws, compiles or decodes anything.
//
//   const areas = initAreas({ emit, slots });     slots: the live areas, in the order of the page ([data-stage])
//   areas.moving      true from the first scroll event until the page rests
//   areas.now         { pose, slot, share } of the last rest: the live area that shows most, 0.6 of it (or of the window) at least. The one that had
//                     the card keeps it down to a quarter, so that nothing stops in the middle when somebody stops half-way. Otherwise pose and slot are null
//   areas.still(f)    calls f at once if the page rests, otherwise once at the next rest
//   areas.check()     looks again now: after a resize, a change of language, late fonts
//
// Events: move {} at the first scroll event after a rest; rest { pose, slot, share } when it stands (also when the area is the same as before).
// QUIET: ms without a scroll event. Not "scrollend": it comes after every notch of a wheel, so a page that is being scrolled would rest 25 times
const SHARE = 0.6, KEEP = 0.25, QUIET = 150;
export function initAreas({ emit, slots, bar = () => 0 }) {
  const none = { pose: null, slot: null, share: 0 }, areas = { moving: false, now: none };
  let waiting = [], timer = 0, at = 0;
  const look = () => {
    timer = 0;
    // all places are read in one go, and only here: nothing has been written before in this task
    const top = bar(), foot = innerHeight, room = Math.max(1, foot - top);
    let best = none, mine = none, seen = 0;
    for (const slot of slots) {
      const r = slot.getBoundingClientRect(), shows = Math.min(r.bottom, foot) - Math.max(r.top, top);
      if (shows <= 0 || !r.height) continue;
      const share = Math.min(1, shows / Math.min(r.height, room)), it = { pose: slot.dataset.stage, slot, share };
      if (share >= SHARE && shows > seen) { seen = shows; best = it; }
      if (slot === areas.now.slot && share >= KEEP) mine = it;
    }
    areas.moving = false; areas.now = best.slot ? best : mine;
    emit('rest', areas.now);
    const f = waiting; waiting = [];
    for (const g of f) g();
  };
  const wait = () => {
    const left = at + QUIET - performance.now(), was = at;
    if (left > 4) { timer = setTimeout(wait, left); return; }
    // a slow machine: the next frame brings its scroll event before this
    requestAnimationFrame(() => (at === was ? look() : wait()));
  };
  addEventListener('scroll', () => {
    at = performance.now();
    if (!areas.moving) { areas.moving = true; emit('move', {}); }
    if (!timer) timer = setTimeout(wait, QUIET);
  }, { passive: true });
  Object.assign(areas, { check: () => { if (!areas.moving) look(); }, still: (f) => { if (areas.moving) waiting.push(f); else f(); } });
  setTimeout(look, 0);
  return areas;
}
