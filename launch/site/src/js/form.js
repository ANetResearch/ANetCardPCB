// The waiting list, enhanced. A small script of its own that runs before everything else on the page: the field works while the live card is
// still on its way. Without it the same form posts to config.json -> form.endpoint and the service answers with a page.
// The form stands twice (first screen, end of the page) and is one: what is typed in one stands in the other, and the thanks stand in both.
// What it shows is a class on the form: is-wrong, is-sending, is-told (the service said something), is-joined (signup.css).
// The page hears of it through the window event "anet:joined" (main.js: the card says THANK YOU).
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The service takes a form that arrives within 800 ms after the page was opened for a machine's (server/core.mjs, MIN_FILL_MS) and answers
// 400 with the field "retry": the script waits until a full second has passed since the page was shown, and sends once more if it is asked to.
const MIN_SHOWN_MS = 1000;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const shown = performance.now();
const $ = (s, r = document) => r.querySelector(s);

function start() {
  const data = JSON.parse($('#anet-data').textContent);
  const words = data.form;
  const forms = [...document.querySelectorAll('[data-signup]')];
  let busy = false;

  const field = (form) => form.elements.email;
  const setError = (form, msg) => {
    form.classList.toggle('is-wrong', !!msg);
    if (msg) field(form).setAttribute('aria-invalid', 'true'); else field(form).removeAttribute('aria-invalid');
    $('[data-error]', form).textContent = msg;
  };
  // An answer that nobody sees is none: on a small screen, or with the keyboard still open, the form comes into view first.
  const see = (el) => el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  // What the service answers takes the place of the small print; an empty text gives the place back.
  const tell = (form, msg, quiet = false) => {
    form.classList.toggle('is-told', !!msg && !quiet);
    $('[data-status]', form).textContent = msg;
    if (msg && !quiet) see($('[data-status]', form));
  };
  const joined = (on, email = '') => {
    for (const f of forms) {
      f.classList.toggle('is-joined', on);
      $('[data-ask]', f).inert = on;
      setError(f, ''); tell(f, '');
      // the address stays in one piece, with the full stop behind it: it goes to a line of its own when it has to, and breaks only when it is
      // longer than a line (the word joiner keeps it from breaking after a hyphen)
      const [before, after = ''] = words.written.split('{email}');
      const whole = document.createElement('span'), b = document.createElement('bdi');
      whole.className = 'signup__address'; b.textContent = email.replace(/-/g, '-\u2060');
      whole.append(b, after);
      $('[data-written]', f).replaceChildren(...(on ? [before, whole] : []));
      if (!on) field(f).value = '';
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

  async function submit(form) {
    if (busy || form.classList.contains('is-joined')) return;
    const input = field(form), email = input.value.trim();
    tell(form, '');
    if (!email) { setError(form, words.errors.missing); input.focus(); return; }
    if (!EMAIL.test(email) || input.validity.typeMismatch) { setError(form, words.errors.invalid); input.focus(); return; }
    setError(form, '');
    busy = true;
    form.classList.add('is-sending');
    input.readOnly = true;
    $('[data-submit]', form).setAttribute('aria-disabled', 'true');
    tell(form, words.states.sending, true);          // the key shows it, the words are for the ear
    let done = false;
    try {
      let { r, j } = await send(form, email);
      if (r.status === 400 && j.field === 'retry') { await wait(MIN_SHOWN_MS); ({ r, j } = await send(form, email)); }
      if (r.ok && (j.state === 'check-mail' || j.ok)) done = true;
      else if (r.status === 429 || j.state === 'busy') tell(form, words.states.busy);
      else if (j.state === 'invalid' && j.field === 'email') { tell(form, ''); setError(form, words.errors.invalid); }
      else tell(form, words.states.error);
    } catch {
      tell(form, words.states.network);
    }
    busy = false;
    form.classList.remove('is-sending');
    input.readOnly = false;
    $('[data-submit]', form).removeAttribute('aria-disabled');
    if (done) {
      joined(true, email);
      $('[data-thanks-line]', form).focus({ preventScroll: true });
      see($('[data-thanks]', form));
      if (window.ANET) window.ANET.joined = true;            // for main.js, if it comes later
      window.dispatchEvent(new CustomEvent('anet:joined'));
    } else if (form.classList.contains('is-wrong')) input.focus();
  }

  for (const form of forms) {
    form.noValidate = true;      // the script checks and explains in place; without it the browser checks
    const input = field(form);
    input.addEventListener('input', () => {
      if (form.classList.contains('is-wrong')) setError(form, '');
      if (form.classList.contains('is-told')) tell(form, '');
      for (const f of forms) if (f !== form) field(f).value = input.value;
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); submit(form); });
    $('[data-again]', form).addEventListener('click', () => { joined(false); input.focus({ preventScroll: true }); });
  }
}
start();
