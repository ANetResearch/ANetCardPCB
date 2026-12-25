// The film: a key on its cover, and the player of the browser in a room of its own (<dialog>, styles/sections.css, .cinema). Nothing plays by itself.
// Escape, the key at the upper right and a press beside the picture lead back; the browser gives the focus back to the cover.
import { setSign } from './signs.js';
import { ms, wait } from './time.js';

const $ = (s, r = document) => r.querySelector(s);
const root = document.documentElement;

export function initFilm({ on }) {
  const cover = $('[data-film-play]'), box = $('[data-cinema]'), video = box && $('[data-film-video]', box);
  if (!cover || !video) return;
  const label = $('[data-film-label]', cover), sign = $('.sign', cover);
  let going = false, seen = false, other = false;
  cover.addEventListener('click', () => {
    if (box.open) return;
    // the first picture is there already: the cover, or on a narrow window the tall one that belongs to the tall film
    const narrow = [...video.querySelectorAll('source[media]')].some((s) => matchMedia(s.media).matches);
    video.poster = (narrow && video.dataset.posterTall) || $('img', cover)?.currentSrc || '';
    if (other) { other = false; video.load(); } else if (video.ended) video.currentTime = 0;
    box.showModal();
    root.classList.add('is-cinema');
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
  box.addEventListener('close', () => { video.pause(); box.classList.remove('is-closing'); root.classList.remove('is-cinema'); });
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
