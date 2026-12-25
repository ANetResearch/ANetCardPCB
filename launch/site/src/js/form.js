// The waiting list, enhanced. A small script of its own that runs before everything else on the page: the field works while the live card is
// still on its way. Without it the same form posts to config.json -> form.endpoint and the service answers with a page.
// The form stands twice (first screen, end of the page) and is one: what is typed in one stands in the other, and the thanks stand in both.
//
// What it shows is a class on the form (styles/signup.css, keys.css); how long each of them takes stands in styles/motion.css:
//   is-wrong     the address is none: the slot shakes its head, and the reason stands in the line above it
//   is-sending   the key is down;  is-long: it takes longer than a moment, so the five lamps run
//   is-told      the service said something, in the place of the small print
//   is-done      the check is drawn in the key;  is-joined: the thanks stand in the place of the form
// The page hears of it through the window events "anet:joined" { form } (the card says THANK YOU, js/ui/thanks.js brings the smile) and
// "anet:another" (somebody wants to use another address). "anet:lang" { data }: the words are said again in the new language.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The service takes a form that arrives within 800 ms after the page was opened for a machine's (server/core.mjs, MIN_FILL_MS) and answers
// 400 with the field "retry": the script waits until a full second has passed since the page was shown, and sends once more if it is asked to.
const MIN_SHOWN_MS = 1000;
const shown = performance.now();
const $ = (s, r = document) => r.querySelector(s);
const wait = (t) => new Promise((ok) => setTimeout(ok, t));
const time = (name) => { const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return (parseFloat(v) || 0) * (/[\d.]s$/.test(v) ? 1000 : 1); };

function start() {
  let data = JSON.parse($('#anet-data').textContent);
  const forms = [...document.querySelectorAll('[data-signup]')];
  const says = new Map(forms.map((f) => [f, { wrong: '', told: '' }]));      // names of texts, so that they can be said again in another language
  const sent = new Set();                                                    // addresses that have been written to during this visit
  let busy = false, joined = '';

  const field = (form) => form.elements.email;
  // An answer that nobody sees is none: on a small screen, or with the keyboard still open, the form comes into view first.
  const see = (el) => el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

  const wrong = (form, name) => {
    const say = says.get(form), line = $('[data-error]', form), slot = $('[data-slot]', form);
    form.classList.toggle('is-wrong', !!name);
    slot.classList.remove('is-shaking');
    if (name) {
      line.textContent = data.form.errors[name];
      field(form).setAttribute('aria-invalid', 'true');
      void slot.offsetWidth;                                                 // from the start each time
      slot.classList.add('is-shaking');
    } else {
      field(form).removeAttribute('aria-invalid');
      if (say.wrong) setTimeout(() => { if (!say.wrong) line.textContent = ''; }, time('--duration-quick'));      // it fades first
    }
    say.wrong = name;
  };
  // What the service answers takes the place of the small print; '' gives the place back. quiet: only for the ear, the key shows it
  const tell = (form, name, quiet = false) => {
    says.get(form).told = name;
    form.classList.toggle('is-told', !!name && !quiet);
    $('[data-status]', form).textContent = name ? data.form.states[name] : '';
    if (name && !quiet) see($('[data-status]', form));
  };
  const thank = (email) => {
    joined = email;
    for (const f of forms) {
      f.classList.toggle('is-joined', !!email);
      f.classList.remove('is-done');
      $('[data-ask]', f).inert = !!email;
      wrong(f, ''); tell(f, '');
      if (!email) field(f).value = '';
    }
    write();
  };
  // The address stays in one piece, with the full stop behind it: it goes to a line of its own when it has to, and breaks only when it is longer
  // than a line (the word joiner keeps it from breaking after a hyphen).
  const write = () => {
    for (const f of forms) {
      const [before, after = ''] = data.form.written.split('{email}');
      const whole = document.createElement('span'), b = document.createElement('bdi');
      whole.className = 'signup__address'; b.textContent = joined.replace(/-/g, '-\u2060');
      whole.append(b, after);
      $('[data-written]', f).replaceChildren(...(joined ? [before, whole] : []));
    }
  };

  async function send(form, email) {
    await wait(Math.ceil(MIN_SHOWN_MS - (performance.now() - shown)));      // timers drop fractions of a millisecond
    $('[data-elapsed]', form).value = String(Math.round(performance.now() - shown));
    const body = new URLSearchParams();
    for (const [k, v] of new FormData(form)) if (typeof v === 'string') body.set(k, v);
    body.set('email', email);
    // the choice of "Four colors." goes with both forms, wherever it was made
    const c = $('[data-colour-input]:checked');
    if (c) body.set('colour', c.value);
    // a service that does not answer within 15 s counts as a fault of the network, so the key never stays down for good
    const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined;
    const r = await fetch(data.endpoint, {
      method: 'POST', body, credentials: 'omit', mode: 'cors', cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin', signal,
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    });
    let j = {};
    try { j = await r.json(); } catch { /* not JSON */ }
    return { r, j };
  }
  // the name of what came of it: '' it is done, 'invalid', or one of form.states
  async function result(form, email) {
    if (sent.has(email.toLowerCase())) return '';                            // the letter is on its way already
    try {
      let { r, j } = await send(form, email);
      if (r.status === 400 && j.field === 'retry') { await wait(MIN_SHOWN_MS); ({ r, j } = await send(form, email)); }
      if (r.ok && (j.state === 'check-mail' || j.ok)) { sent.add(email.toLowerCase()); return ''; }
      if (r.status === 429 || j.state === 'busy') return 'busy';
      return j.state === 'invalid' && j.field === 'email' ? 'invalid' : 'error';
    } catch { return 'network'; }
  }

  async function submit(form) {
    if (busy || joined) return;
    const input = field(form), email = input.value.trim(), key = $('[data-submit]', form);
    tell(form, '');
    if (!email) { wrong(form, 'missing'); input.focus(); return; }
    if (!EMAIL.test(email) || input.validity.typeMismatch) { wrong(form, 'invalid'); input.focus(); return; }
    wrong(form, '');
    busy = true;
    form.classList.add('is-sending');
    input.readOnly = true;
    key.setAttribute('aria-disabled', 'true');
    if (matchMedia('(hover: none)').matches) input.blur();                   // the keyboard of a telephone makes room for the answer
    tell(form, 'sending', true);
    // Button loading, transitions.dev: a wait is shown only when it is one, and then long enough to be seen
    let long = 0;
    const late = setTimeout(() => { long = performance.now(); form.classList.add('is-long'); }, time('--wait-shown'));
    const came = await result(form, email);
    clearTimeout(late);
    if (long) await wait(time('--wait-least') - (performance.now() - long));
    if (!came) {
      form.classList.add('is-done');
      form.classList.remove('is-long');
      await wait(time('--duration-very-slow'));                              // the check is drawn
    }
    busy = false;
    form.classList.remove('is-sending', 'is-long');
    input.readOnly = false;
    key.removeAttribute('aria-disabled');
    if (!came) {
      thank(email);
      if (window.ANET) window.ANET.joined = true;                            // for main.js, if it comes later
      window.dispatchEvent(new CustomEvent('anet:joined', { detail: { form } }));
      $('[data-thanks-line]', form).focus({ preventScroll: true });
      see($('[data-thanks]', form));
    } else if (came === 'invalid') { tell(form, ''); wrong(form, came); input.focus(); } else tell(form, came);
  }

  for (const form of forms) {
    form.noValidate = true;      // the script checks and explains in place; without it the browser checks
    const input = field(form);
    input.addEventListener('input', () => {
      if (says.get(form).wrong) wrong(form, '');
      if (form.classList.contains('is-told')) tell(form, '');
      for (const f of forms) if (f !== form) field(f).value = input.value;
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(form); });
    $('[data-again]', form).addEventListener('click', () => {
      thank('');
      if (window.ANET) window.ANET.joined = false;
      window.dispatchEvent(new CustomEvent('anet:another'));
      input.focus({ preventScroll: true });
    });
  }
  addEventListener('anet:lang', (e) => {
    data = e.detail.data;
    write();
    for (const [f, { wrong: w, told }] of says) {
      if (w) $('[data-error]', f).textContent = data.form.errors[w];
      if (told) $('[data-status]', f).textContent = data.form.states[told];
    }
  });
}
start();
