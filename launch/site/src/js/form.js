// Waiting list form, enhanced: checks in place, sends with fetch, answers in a live region.
// Without JavaScript the same form posts to config.json -> form.endpoint and the service answers with a page.
// While no endpoint is configured, the list is kept by hand: the page holds a link to a ready-made mail instead of the
// fields, and the script adds the chosen colour. Without an address for mails, too, nothing is sent and the form says so.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The service takes a form that arrives within 800 ms after the page was opened for a machine's (server/core.mjs,
// MIN_FILL_MS) and answers 400 with the field "retry": the script waits until a full second has passed since the page was
// shown, and sends once more if the service asks for it.
const MIN_SHOWN_MS = 1000;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

function byMail(link, { mail, colours, form }) {
  const write = () => {
    const c = document.querySelector('[data-colour-input]:checked');
    const body = mail.body.replace('{color}', c ? colours[c.value] : form.colourNone);
    link.href = `mailto:${mail.to}?subject=${encodeURIComponent(mail.subject)}&body=${encodeURIComponent(body).replace(/%0A/g, '%0D%0A')}`;
  };
  document.addEventListener('change', (e) => { if (e.target.matches('[data-colour-input]')) write(); });
  addEventListener('pageshow', write);      // the browser may bring back an earlier choice
  write();
}

export function initForm(data, { onSent } = {}) {
  const form = document.getElementById('signup');
  if (!form) return;
  const s = data.form;
  if (data.mail) { byMail(form.querySelector('[data-mail]'), data); return; }
  const status = form.querySelector('[data-form-status]');
  const submit = form.querySelector('[data-submit]');
  const elapsed = form.querySelector('[data-elapsed]');
  const email = form.elements.email;
  const consent = form.elements.consent;
  const shown = performance.now();
  let busy = false;
  let sent = false;
  form.noValidate = true;   // the script checks and explains in place; without it the browser checks

  // With scripts the key stays usable, so the fields can be tried; that the list is not open stands there from the start (it is
  // in the HTML), that nothing was sent or saved comes with a try (brief, section 8: plain words, no pretence).
  const notOpen = data.endpoint ? '' : s.states.closed.match(/^[^.]*\./)[0];
  if (!data.endpoint) submit.disabled = false;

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
    if (problems.length) { status.textContent = notOpen; problems[0].focus(); return; }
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
