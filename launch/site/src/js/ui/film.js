// The films: a key ([data-film-play="name"]), and the player of the browser in a room of its own (<dialog data-cinema="name">, styles/sections.css,
// .cinema). A film with sound never plays by itself. Escape, the key at the upper right and a press beside the picture lead back; the browser gives the
// focus back to the key. While a film plays, the pictures that move by themselves stand still (reel.js: the event "cinema").
import { setSign } from './signs.js';
import { ms, wait } from './time.js';

const $ = (s, r = document) => r.querySelector(s);
const root = document.documentElement;

export function initFilm({ on, emit }) {
  for (const cover of document.querySelectorAll('[data-film-play]')) {
    const box = $(`[data-cinema="${cover.dataset.filmPlay}"]`), video = box && $('[data-film-video]', box);
    if (video) film(cover, box, video, { on, emit });
  }
}

function film(cover, box, video, { on, emit }) {
  const label = $('[data-film-label]', cover), sign = $('.sign', cover);
  let going = false, seen = false, other = false;
  cover.addEventListener('click', () => {
    if (box.open) return;
    // the first picture is there already: the cover, or on a narrow window the tall one that belongs to the tall film
    const narrow = [...video.querySelectorAll('source[media]')].some((s) => matchMedia(s.media).matches);
    video.poster = (narrow && video.dataset.posterTall) || video.dataset.posterWide || $('img', cover)?.currentSrc || '';
    if (other) { other = false; video.load(); } else if (video.ended) video.currentTime = 0;
    box.showModal();
    root.classList.add('is-cinema');
    emit('cinema', { open: true });
    video.play().catch(() => {});                                       // refused: the player stands there with its own key
    video.focus({ preventScroll: true });
  });
  const close = async () => {
    if (!box.open || going) return;
    going = true;
    video.pause();
    box.classList.add('is-closing');
    await wait(ms('--duration-quick'));
    box.close();
    going = false;
  };
  box.addEventListener('close', () => { video.pause(); box.classList.remove('is-closing'); root.classList.remove('is-cinema'); emit('cinema', { open: false }); });
  box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('[data-cinema-close]')) close(); });
  // once it has been seen to its end, the key offers it again
  video.addEventListener('ended', () => { seen = true; label.textContent = cover.dataset.again; setSign(sign, 'again'); });
  // another language is another film, and nobody has seen that one yet; its files are named by the page already (words.js). It is asked for when
  // the key is pressed and not before: load() goes to the host of the film at once, whatever preload="none" says
  on('lang', () => {
    if (box.open) close();
    other = true;
    if (seen) { seen = false; setSign(sign, 'play'); }
  });
}
