// Waiting list form, enhanced: checks in place, sends with fetch, answers in a live region.
// Without JavaScript the same form posts to config.json -> form.endpoint and the service answers with a page.
// While no endpoint is configured, nothing is sent and the form says so.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The service takes a form that arrives within 800 ms after the page was opened for a machine's (server/core.mjs,
// MIN_FILL_MS) and answers 400 with the field "retry": the script waits until a full second has passed since the page was
// shown, and sends once more if the service asks for it.
const MIN_SHOWN_MS = 1000;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function initForm(data, { onSent } = {}) {
  const form = document.getElementById('signup');
  if (!form) return;
  const s = data.form;
  const status = form.querySelector('[data-form-status]');
  const submit = form.querySelector('[data-submit]');
  const elapsed = form.querySelector('[data-elapsed]');
  const email = form.elements.email;
  const consent = form.elements.consent;
  const shown = performance.now();
  let busy = false;
  let sent = false;
  form.noValidate = true;   // the script checks and explains in place; without it the browser checks

  // With scripts the key stays usable, so the fields can be tried; the sentence that the list is not open stays visible
  // from the start (brief, section 8: the form says so in plain words and does not pretend to save).
  if (!data.endpoint) { submit.disabled = false; status.textContent = s.states.closed; }

  const setError = (input, msg) => {
    const out = form.querySelector(`[data-error-for="${input.name}"]`);
    if (msg) { input.setAttribute('aria-invalid', 'true'); out.textContent = msg; } else { input.removeAttribute('aria-invalid'); out.textContent = ''; }
  };
  email.addEventListener('input', () => { if (email.getAttribute('aria-invalid')) setError(email, ''); });
  consent.addEventListener('change', () => { if (consent.checked) setError(consent, ''); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || sent) return;
    const value = email.value.trim();
    const problems = [];
    if (!value) { setError(email, s.errors.emailMissing); problems.push(email); }
    else if (!EMAIL.test(value) || email.validity.typeMismatch) { setError(email, s.errors.emailInvalid); problems.push(email); }
    else setError(email, '');
    if (!consent.checked) { setError(consent, s.errors.consentMissing); problems.push(consent); } else setError(consent, '');
    if (problems.length) { status.textContent = data.endpoint ? '' : s.states.closed; problems[0].focus(); return; }
    if (!data.endpoint) { status.textContent = ''; requestAnimationFrame(() => { status.textContent = s.states.closed; }); return; }

    busy = true;
    submit.setAttribute('aria-disabled', 'true');
    status.textContent = s.states.sending;
    // one request; the time since the page was shown is taken anew for each
    const send = async () => {
      await wait(Math.ceil(MIN_SHOWN_MS - (performance.now() - shown)));      // timers drop fractions of a millisecond
      elapsed.value = String(Math.round(performance.now() - shown));
      const body = new URLSearchParams();
      for (const [k, v] of new FormData(form)) if (typeof v === 'string') body.append(k, k === 'email' ? v.trim() : v);
      // a service that does not answer within 15 s counts as a network problem, so "Sending…" never stays for good
      const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined;
      const r = await fetch(data.endpoint, {
        method: 'POST', body, credentials: 'omit', mode: 'cors', cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin', signal,
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      });
      let j = {};
      try { j = await r.json(); } catch { /* not JSON */ }
      return { r, j };
    };
    try {
      let { r, j } = await send();
      if (r.status === 400 && j.field === 'retry') { await wait(MIN_SHOWN_MS); ({ r, j } = await send()); }
      if (r.ok && (j.state === 'check-mail' || j.ok)) {
        status.textContent = s.states.checkMail.replace('{email}', value);
        form.classList.add('is-sent');
        sent = true;
        email.readOnly = true;      // one address, one mail: a second press would send a second sign-up
        onSent?.();
      } else if (r.status === 429 || j.state === 'busy') {
        status.textContent = s.states.busy;
      } else if (j.state === 'invalid' && j.field === 'email') {
        setError(email, s.errors.emailInvalid); status.textContent = ''; email.focus();
      } else if (j.state === 'invalid' && j.field === 'consent') {
        setError(consent, s.errors.consentMissing); status.textContent = ''; consent.focus();
      } else {
        status.textContent = s.states.error;
      }
    } catch {
      status.textContent = s.states.network;
    } finally {
      busy = false;
      if (sent) { submit.disabled = true; submit.setAttribute('aria-disabled', 'true'); } else submit.removeAttribute('aria-disabled');
    }
  });
}
