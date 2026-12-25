// Nine looks: the film turns one card through all of them (reel.js); the small cards under it are the choice ([data-colour-input], main.js keeps it).
// While the film runs, the small card of the look that is seen is lit. A press turns the card to that look, and there it stays: the card leaves as it is,
// and at the moment when it is edge on, the film goes to the same moment of the other look, so that one card seems to turn. times: { look: [the turn
// begins, edge on, it stands, it turns away] } in seconds (launch/studio/films/site/web.py; the film has a key frame at each of them).
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initLooks({ reel, times, on, still }) {
  const box = document.querySelector('[data-looks]');
  if (!box || !times) return;
  const chips = new Map($$('[data-colour-input]', box).map((i) => [i.value, i.closest('label')]));
  const video = reel?.video, names = Object.keys(times), first = names[0];
  let shown = null, turn = 0, at = first;
  const light = (name) => { if (name === shown) return; chips.get(shown)?.classList.remove('is-shown'); shown = name; chips.get(name)?.classList.add('is-shown'); };
  // the look that is seen at a moment: from edge on to edge on; the first one stands at both ends of the film
  const seen = (t) => names.find((n) => { const [, edge, , off] = times[n]; return n === first ? t >= edge || t < off + 0.17 : t >= edge && t < next(n) + 0.17; }) ?? first;
  const next = (n) => { const i = names.indexOf(n); return times[names[(i + 1) % names.length]][0]; };                         // the back of a look belongs to it as well
  light(first);
  if (!video) return;

  const every = 'requestVideoFrameCallback' in video ? (f) => video.requestVideoFrameCallback((_, m) => f(m.mediaTime)) : (f) => requestAnimationFrame(() => f(video.currentTime));
  const watch = (t) => { if (!turn) { at = seen(t); light(at); } if (!video.paused) every(watch); };
  video.addEventListener('play', () => every(watch));

  // to a moment of the film; answers when its picture is there
  const seek = (t) => new Promise((ok) => {
    if (Math.abs(video.currentTime - t) < 0.01 && video.readyState >= 2) { ok(); return; }
    const done = () => { video.removeEventListener('seeked', done); clearTimeout(late); ok(); }, late = setTimeout(done, 900);
    video.addEventListener('seeked', done);
    video.currentTime = t;
  });
  // plays on until a moment has come
  const until = (t, mine) => new Promise((ok) => {
    const look = (now) => { if (mine !== turn) { ok(false); return; } if (now >= t - 0.021) { video.pause(); ok(true); } else every(look); };
    every(look);
    video.play().catch(() => ok(false));
    setTimeout(() => ok(mine === turn), 1500);
  });

  async function show(name) {
    const mine = ++turn;
    light(name);
    reel.want(false);
    if (!await reel.ready() || mine !== turn) return;
    const [, edge, stands] = times[name], from = times[at];
    if (still) { at = name; await seek(stands + 0.06); return; }
    if (at !== name || video.currentTime > times[name][3] + 0.02) {
      if (!video.seeking) { await seek(from[3]); if (mine !== turn) return; await until(from[3] + 4 / 24, mine); if (mine !== turn) return; }
      at = name;
      await seek(edge);
      if (mine !== turn) return;
      await until(stands + 0.05, mine);
    }
  }
  // the key of the film lets it go on from the look that stands
  video.addEventListener('play', () => { if (reel.wants()) turn = 0; });
  on('colour', ({ colour }) => { if (times[colour]) show(colour); });
  const had = $$('[data-colour-input]:checked', box)[0];
  if (had) show(had.value);
}
