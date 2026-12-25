// The interface of the page: bar, languages, sound key, questions, film, thanks, the clicks of the keys, the signs that change their shape.
//
//   const ui = initUi({ data, on, emit, say, sound })
//     data          the strings of the scripts (#anet-data): one object that stays, with other content after a change of the language
//     on, emit      the events of the page;  say(text): the live region
//     ui.soundAt    when the key in the bar was last used (performance.now()): the roller of the card turns with it, and nobody has touched the card
//   event "lang" { lang, data }: the words have changed, in this very task. Whoever has written something writes it again.
// Movement: styles/motion.css has the numbers, time.js reads them. Signs: signs.js. The form has a script of its own (../form.js).
import { initBar } from './bar.js';
import { initLanguages } from './languages.js';
import { initQuestions } from './questions.js';
import { initFilm } from './film.js';
import { initReels } from './reel.js';
import { initLooks } from './looks.js';
import { initBook } from './book.js';
import { initThanks } from './thanks.js';
import { setSign, loadMorph } from './signs.js';

const $ = (s, r = document) => r.querySelector(s);

export function initUi({ data, on, emit, say, sound, near, still, light }) {
  const ui = { soundAt: -1e9 };
  initBar();
  initLanguages({ data, emit, say, sound });
  initQuestions();
  initFilm({ on, emit });
  const reels = initReels({ on, near, still, light });
  initLooks({ reel: reels.looks, times: data.looks, on, still });
  initBook({ on, sound, still, near });
  initThanks({ sound });

  // The sound key: the roller of the card moves it as well.
  const key = $('[data-sound]');
  if (key) {
    const show = () => { key.setAttribute('aria-pressed', String(sound.isOn())); setSign($('.sign', key), sound.isOn() ? 'sound-on' : 'sound-off'); };
    key.hidden = false;
    show();
    sound.onChange(() => { show(); emit('sound', { on: sound.isOn() }); });
    key.addEventListener('click', () => {
      ui.soundAt = performance.now();
      sound.setOn(!sound.isOn());
      if (sound.isOn()) sound.click(true, 'pill');
      say(sound.isOn() ? data.live.soundOn : data.live.soundOff);
    });
  }

  // The pause key of the play mode (js/scene/play.js): two bars while a game runs, the triangle while it stands.
  const pause = $('[data-play-pause]');
  if (pause) on('play', ({ halted }) => { pause.setAttribute('aria-pressed', String(!!halted)); setSign($('.sign', pause), halted ? 'play' : 'pause'); });

  // The keys of the page that have no card logic sound like rubber, too, when sound is on.
  const RUBBER = '.key:not([data-hold-a]):not([data-card-key]):not([data-press]), .wide, .film__open, .playkey', PILL = '.wide, .film__open, .playkey';
  const click = (down) => (e) => { const k = e.target.closest?.(RUBBER); if (k) sound.click(down, k.matches(PILL) ? 'pill' : 'a'); };
  addEventListener('pointerdown', click(true), { passive: true });
  addEventListener('pointerup', click(false), { passive: true });

  // the code for the change of shape comes when the page has nothing else to do; until then a sign is simply the other one
  const later = window.requestIdleCallback ?? ((f) => setTimeout(f, 600));
  const load = () => later(() => loadMorph(), { timeout: 4000 });
  if (document.readyState === 'complete') load(); else addEventListener('load', load, { once: true });
  return ui;
}
