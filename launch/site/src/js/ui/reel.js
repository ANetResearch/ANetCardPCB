// Films that move by themselves, without sound: [data-reel="name"], a picture and over it a <video> (template/page.mjs, reel()).
//
//   comes      when its place is less than a window away; not for readers who save data or asked for less motion: they keep the picture
//   moves      while a third of it is in view, the page is in front and no other film plays
//   its key    [data-reel-key="name"] stops it and lets it go on; it stands there as soon as the film does
//   narrow     a phone has a film of its own (<source media>); turned on its side, it gets the other one
//
//   const reels = initReels({ on, near, still, light });  reels.looks → { box, video, want(true | false), wants(), ready() }
import { setSign } from './signs.js';

const $ = (s, r = document) => r.querySelector(s);
const PART = 0.34;

export function initReels({ on, near, still, light }) {
  const all = {};
  let busy = false;                                                          // another film is playing in its room
  for (const box of document.querySelectorAll('[data-reel]')) {
    const name = box.dataset.reel, video = $('video', box), key = $(`[data-reel-key="${name}"]`);
    if (!video || !$('source', video)) continue;
    let asked = false, seen = false, wanted = !still && !light;
    const go = () => {
      if (wanted && seen && !busy && !document.hidden) { fetchIt(); if (video.paused) video.play().catch(() => {}); } else if (!video.paused) video.pause();
      if (key) { const p = wanted; setSign($('.sign', key), p ? 'pause' : 'play'); key.setAttribute('aria-pressed', String(!p)); }
    };
    const fetchIt = () => { if (!asked) { asked = true; video.preload = 'auto'; video.load(); } };
    // its length is known, so it can be sent to a moment; while it is on its way to one it has no picture, but it is ready all the same
    const ready = () => { fetchIt(); return video.readyState >= 1 ? Promise.resolve(true) : new Promise((ok) => { video.addEventListener('loadedmetadata', () => ok(true), { once: true }); setTimeout(() => ok(false), 8000); }); };
    video.muted = true;                                                      // the attribute alone does not count for a video that a script has touched
    video.addEventListener('loadeddata', () => { box.classList.add('has-film'); if (key) key.hidden = false; });
    if (!still && !light) near(box, '100%', fetchIt);
    new IntersectionObserver(([i]) => { seen = i.intersectionRatio >= PART; go(); }, { threshold: [0, PART] }).observe(box);
    document.addEventListener('visibilitychange', go);
    on('cinema', ({ open }) => { busy = open; go(); });
    key?.addEventListener('click', () => { wanted = !wanted; go(); });
    // turned from upright to wide: the other film, at the same moment
    for (const m of new Set([...video.querySelectorAll('source[media]')].map((s) => s.media))) matchMedia(m).addEventListener('change', () => {
      if (!asked) return;
      const at = video.currentTime;
      video.load();
      video.addEventListener('loadedmetadata', () => { video.currentTime = at; go(); }, { once: true });
    });
    all[name] = { box, video, want: (v) => { wanted = v; go(); }, wants: () => wanted, ready };
  }
  return all;
}
