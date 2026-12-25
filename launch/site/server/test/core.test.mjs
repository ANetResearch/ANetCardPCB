import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEmail, networkOf, loadConfig, validateCopy, randomToken } from '../core.mjs';
import { loadCopy } from '../node.mjs';
import { makeApp, baseEnv, joinBody, links, ORIGIN, SECRET, T0 } from './helpers.mjs';

const DAY = 86_400_000;

// ---------------------------------------------------------------------------------------------------------------
// Pure helpers

test('normalizeEmail accepts ordinary addresses and normalises them', () => {
  assert.equal(normalizeEmail('  Lea.Martin+card@Example.COM '), 'lea.martin+card@example.com');
  assert.equal(normalizeEmail('josé@bücher.example'), null, 'non-ASCII local part is refused');
  assert.equal(normalizeEmail('jose@bücher.example'), 'jose@xn--bcher-kva.example');
  assert.equal(normalizeEmail("o'neil@example.ie"), "o'neil@example.ie");
});

test('normalizeEmail refuses malformed and hostile input', () => {
  for (const bad of ['', 'a', '@example.com', 'a@', 'a@b', 'a@@b.com', 'a..b@example.com', '.a@example.com',
    'a@example.com\r\nBcc: x@evil.example', 'a b@example.com', '"a"@example.com', 'a@-example.com', 'a@example.c',
    `${'a'.repeat(65)}@example.com`, `a@${'b'.repeat(250)}.com`, 'a@example.com.', 'a@exa_mple.com', 'a@1.2.3.4',
    null, 42, { email: 'x' }]) {
    const r = normalizeEmail(bad);
    if (bad === 'a@example.com.') assert.equal(r, 'a@example.com');
    else assert.equal(r, null, `should refuse ${JSON.stringify(bad)}`);
  }
});

test('networkOf groups IPv4 by address and IPv6 by /64', () => {
  assert.equal(networkOf('203.0.113.7'), '4:203.0.113.7');
  assert.equal(networkOf('::ffff:203.0.113.7'), '4:203.0.113.7');
  assert.equal(networkOf('2001:db8:1:2:3:4:5:6'), '6:2001:db8:1:2::/64');
  assert.equal(networkOf('2001:db8:1:2::99'), '6:2001:db8:1:2::/64');
  assert.equal(networkOf('[2001:0db8:0001:0002::1]'), '6:2001:db8:1:2::/64');
  assert.equal(networkOf('fe80::1%eth0'), '6:fe80:0:0:0::/64');
  assert.equal(networkOf('::1'), '6:0:0:0:0::/64');
  for (const bad of ['', 'x', '999.1.1.1', '1:2:3', '1::2::3', 'abc', undefined]) assert.equal(networkOf(bad), 'unknown');
});

test('randomToken has 128 bits in 22 base64url characters and does not repeat', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const t = randomToken();
    assert.match(t, /^[A-Za-z0-9_-]{22}$/);
    seen.add(t);
  }
  assert.equal(seen.size, 2000);
});

test('loadConfig reports every missing or unsafe setting', () => {
  const { problems } = loadConfig({});
  for (const key of ['SITE_URL', 'PUBLIC_URL', 'HASH_KEY', 'MAIL_FROM', 'COMPANY_NAME', 'COMPANY_ADDRESS']) {
    assert.ok(problems.some((p) => p.startsWith(key)), key);
  }
  const p2 = loadConfig(baseEnv({ HASH_KEY: 'short', EXPORT_SECRET: 'short', SITE_URL: 'http://example.org/',
    ALLOWED_ORIGINS: 'https://example.org/path', MAIL_FROM: 'x\r\nBcc: y', RESULT_URL: '{site}{nope}' })).problems;
  for (const needle of ['HASH_KEY', 'EXPORT_SECRET', 'SITE_URL must use https', 'ALLOWED_ORIGINS entry', 'MAIL_FROM must be one line',
    'unknown placeholder {nope}', 'RESULT_URL must contain {state}']) {
    assert.ok(p2.some((p) => p.includes(needle)), needle);
  }
  assert.deepEqual(loadConfig(baseEnv()).problems, []);
  assert.deepEqual([...loadConfig(baseEnv({ ALLOWED_ORIGINS: '' })).config.allowedOrigins], ['https://example.org']);
});

test('the real mail copy in src/copy, where it exists, passes the same checks as the build', () => {
  const { sources } = loadCopy();
  for (const lang of ['en', 'fr', 'es']) assert.ok(sources[lang], lang);
});

test('the mail copy is complete in three languages and the checker catches mistakes', () => {
  const { copy } = loadCopy(null, { welcome: true });
  validateCopy(copy);
  const broken = structuredClone(copy);
  broken.fr.confirm.body = broken.fr.confirm.body.replace('{confirm_url}', '{confirm_link}');
  broken.es.footer = '<p>{leave_url}</p> {company_name} {company_address}';
  delete broken.en.left;
  assert.throws(() => validateCopy(broken), (e) => /fr\.confirm\.body: unknown placeholder \{confirm_link\}/.test(e.message)
    && /fr\.confirm\.body: needs \{confirm_url\}/.test(e.message) && /es\.footer: plain text only/.test(e.message)
    && /en\.left: missing/.test(e.message));
});

// ---------------------------------------------------------------------------------------------------------------
// Sign-up, confirmation, leaving

test('join, confirm and leave by fetch (JSON)', async () => {
  const app = makeApp();
  const res = await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  assert.equal(res.status, 202);
  assert.deepEqual(await res.json(), { ok: true, state: 'check-mail' });
  assert.equal(res.headers.get('access-control-allow-origin'), 'https://example.org');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  await app.flush();
  assert.equal(app.mailer.outbox.length, 1);
  const msg = app.mailer.outbox[0];
  assert.equal(msg.to, 'lea@example.com');
  assert.equal(msg.subject, 'Confirm your address for the ANet Card list');
  assert.match(msg.text, /December 24, 2026/);
  assert.match(msg.text, /within 14 days/);
  assert.match(msg.text, /Example Card Ltd\n1 Example Road\n00000 Example Town/);
  assert.match(msg.text, /Privacy notice: https:\/\/example\.org\/card\/en\/privacy\//);
  assert.doesNotMatch(msg.text, /\{[a-z_]+\}/, 'no placeholder left');
  const { confirm, leave } = links(msg);
  assert.ok(confirm && leave);
  assert.equal(msg.headers['List-Unsubscribe'], `<${leave}>`);
  assert.equal(msg.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.equal(msg.headers['Auto-Submitted'], 'auto-generated');
  assert.match(msg.mime, /^Content-Type: text\/plain; charset=utf-8$/m);
  assert.doesNotMatch(msg.mime, /text\/html|<img/i, 'plain text only, nothing that could track opens');

  // Only hashes of the tokens are stored.
  const confirmToken = new URL(confirm).searchParams.get('token');
  const stored = app.db.all('SELECT hash, purpose FROM tokens');
  assert.equal(stored.length, 2);
  assert.ok(stored.every((r) => /^[0-9a-f]{64}$/.test(r.hash) && r.hash !== confirmToken));
  assert.ok(!JSON.stringify(app.db.all('SELECT * FROM tokens')).includes(confirmToken));

  const before = app.db.get('SELECT status, language, colour, consent_version, source, joined_at FROM subscribers');
  assert.deepEqual({ ...before }, { status: 'pending', language: 'en', colour: 'smoke', consent_version: '2026-12-24',
    source: '/card/en/', joined_at: T0 });

  app.clock.t = T0 + 3600_000;
  const c = await app.press(confirm);
  assert.equal(c.status, 200);
  assert.deepEqual(await c.json(), { ok: true, state: 'confirmed' });
  const after = app.db.get('SELECT status, confirmed_at FROM subscribers');
  assert.equal(after.status, 'confirmed');
  assert.equal(after.confirmed_at, T0 + 3600_000);
  const proof = app.db.all('SELECT event, at, requested_at, consent_version, language, source FROM consent_log');
  assert.deepEqual(proof.map((r) => ({ ...r })), [{ event: 'confirmed', at: T0 + 3600_000, requested_at: T0,
    consent_version: '2026-12-24', language: 'en', source: '/card/en/' }]);

  // A second click does no harm and records nothing new.
  const c2 = await app.press(confirm);
  assert.deepEqual(await c2.json(), { ok: true, state: 'confirmed' });
  assert.equal(app.db.get('SELECT COUNT(*) n FROM consent_log').n, 1);

  const l = await app.press(leave);
  assert.deepEqual(await l.json(), { ok: true, state: 'left' });
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0, 'the address is deleted');
  assert.deepEqual(app.db.all('SELECT event FROM consent_log ORDER BY id').map((r) => r.event), ['confirmed', 'left']);
  assert.ok(!JSON.stringify(app.db.all('SELECT * FROM consent_log')).includes('lea@'), 'proof holds no address');
  const l2 = await app.press(leave);
  assert.deepEqual(await l2.json(), { ok: true, state: 'left' }, 'old link still says "left"');
  const c3 = await app.press(confirm);
  assert.equal(c3.status, 404, 'confirm link is dead after leaving');
});

test('plain HTML form without JavaScript gets 303 redirects to result pages of the site', async () => {
  const app = makeApp();
  const form = new URLSearchParams({ email: 'marie@example.fr', language: 'fr', colour: 'cream', consent: 'on',
    consent_version: '2026-12-24', source: 'https://example.org/card/fr/', website: '' });
  const res = await app.call('POST', '/join', { body: form, headers: { ...ORIGIN, accept: 'text/html' }, json: false });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), 'https://example.org/card/fr/list/check-mail/');
  await app.flush();
  const msg = app.mailer.outbox[0];
  assert.equal(msg.subject, 'Confirmez votre adresse pour la liste ANet Card');
  assert.match(msg.text, /24 décembre 2026/);
  assert.match(msg.text, /14\u00a0jours\u00a0:/, 'French spacing before the colon');
  assert.match(msg.mime, /^Subject: Confirmez votre adresse pour la liste ANet Card\r$/m, 'ASCII subject stays readable');
  assert.equal(app.db.get('SELECT source FROM subscribers').source, '/card/fr/');
  const { confirm, leave } = links(msg);
  assert.match(confirm, /lang=fr/);
  const c = await app.press(confirm, { json: false });
  assert.equal(c.status, 303);
  assert.equal(c.headers.get('location'), 'https://example.org/card/fr/list/confirmed/');
  const l = await app.press(leave, { json: false });
  assert.equal(l.headers.get('location'), 'https://example.org/card/fr/list/left/');
  const bad = await app.call('GET', '/confirm?token=AAAAAAAAAAAAAAAAAAAAAA&lang=es', { json: false });
  assert.equal(bad.headers.get('location'), 'https://example.org/card/es/list/link-expired/');
});

test('multipart form posts work and Spanish mail uses the Spanish copy', async () => {
  const app = makeApp();
  const fd = new FormData();
  for (const [k, v] of Object.entries(joinBody({ email: 'ana@example.es', language: 'es', consent: 'yes' }))) fd.set(k, String(v));
  const res = await app.call('POST', '/join', { body: fd, headers: ORIGIN });
  assert.equal(res.status, 202);
  await app.flush();
  assert.equal(app.mailer.outbox[0].subject, 'Confirma tu dirección para la lista de ANet Card');
  assert.match(app.mailer.outbox[0].text, /24 de diciembre de 2026/);
  assert.match(app.mailer.outbox[0].mime, /^Subject: =\?UTF-8\?B\?/m, 'non-ASCII subject is RFC 2047 encoded');
});

test('RFC 8058 one-click POST works without Origin and answers in plain text', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ language: 'es' }), headers: ORIGIN });
  await app.flush();
  const { confirm, leave } = links(app.mailer.outbox[0]);
  await app.press(confirm);
  const res = await app.call('POST', leave, { body: 'List-Unsubscribe=One-Click', json: false,
    headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('location'), null, 'no redirect for one-click');
  assert.match(await res.text(), /Has salido de la lista/);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0);
  // A foreign origin may not post to /leave.
  const evil = await app.call('POST', leave, { body: 'List-Unsubscribe=One-Click', json: false,
    headers: { origin: 'https://evil.example', 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(evil.status, 403);
  // The site's own leave form may send the token in the body.
  const app2 = makeApp();
  await app2.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app2.flush();
  const tok = new URL(links(app2.mailer.outbox[0]).leave).searchParams.get('token');
  const r2 = await app2.call('POST', '/leave', { body: new URLSearchParams({ token: tok }), headers: ORIGIN, json: false });
  assert.equal(r2.status, 303);
  assert.equal(r2.headers.get('location'), 'https://example.org/card/en/list/left/');
});

test('leaving before confirming deletes the pending address and records no consent', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app.flush();
  const { leave } = links(app.mailer.outbox[0]);
  const r = await app.press(leave);
  assert.equal(r.status, 200);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM consent_log').n, 0);
});

// ---------------------------------------------------------------------------------------------------------------
// Neutral answers and abuse

test('the answer does not reveal whether an address is new, pending, confirmed, limited or caught by the honeypot', async () => {
  const app = makeApp();
  const answers = [];
  const ask = async (body, ip) => {
    const r = await app.call('POST', '/join', { body, headers: ORIGIN, ip });
    answers.push({ status: r.status, body: await r.text(), headers: [...r.headers].sort().join('|') });
  };
  await ask(joinBody(), '198.51.100.1'); // new
  app.clock.t += 5 * 60_000;
  await ask(joinBody(), '198.51.100.2'); // pending -> resend
  await app.flush();
  await app.press(links(app.mailer.outbox[0]).confirm);
  app.clock.t += 5 * 60_000;
  await ask(joinBody(), '198.51.100.3'); // confirmed
  await ask(joinBody({ email: 'other@example.com' }), '198.51.100.4'); // new
  await ask(joinBody({ email: 'other@example.com' }), '198.51.100.5'); // within the per-address gap
  await ask(joinBody({ email: 'bot@example.com', website: 'http://spam.example' }), '198.51.100.6'); // honeypot
  await app.flush();
  for (const a of answers) assert.deepEqual(a, answers[0]);
  assert.deepEqual(app.mailer.outbox.map((m) => m.to), ['lea@example.com', 'lea@example.com', 'other@example.com']);
  assert.equal(app.db.get("SELECT COUNT(*) n FROM subscribers WHERE email IN ('bot@example.com')").n, 0);
  assert.equal(app.db.get("SELECT status FROM subscribers WHERE email = 'lea@example.com'").status, 'confirmed',
    'a new request does not reset a confirmed address');
});

test('a request for a confirmed address cannot change its language, colour or consent record', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app.flush();
  await app.press(links(app.mailer.outbox[0]).confirm);
  app.clock.t += DAY;
  await app.call('POST', '/join', { body: joinBody({ language: 'fr', colour: 'cream', consent_version: '2027-01' }),
    headers: ORIGIN, ip: '198.51.100.9' });
  const row = app.db.get('SELECT language, colour, consent_version, joined_at FROM subscribers');
  assert.deepEqual({ ...row }, { language: 'en', colour: 'smoke', consent_version: '2026-12-24', joined_at: T0 });
});

test('the time trap applies only when the elapsed field is present, and asks the page to send again', async () => {
  const app = makeApp();
  const body = joinBody();
  delete body.elapsed;
  await app.call('POST', '/join', { body, headers: ORIGIN });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 1, 'no JavaScript, no elapsed field: accepted');
  // Faster than MIN_FILL_MS (800 ms): not a silent success, but "send again", and nothing is stored or sent.
  const fast = await app.call('POST', '/join', { body: joinBody({ email: 'fast@example.com', elapsed: 300 }), headers: ORIGIN });
  assert.equal(fast.status, 400);
  assert.deepEqual(await fast.json(), { ok: false, state: 'invalid', field: 'retry' });
  await app.flush();
  assert.equal(app.db.get("SELECT COUNT(*) n FROM subscribers WHERE email = 'fast@example.com'").n, 0);
  const again = await app.call('POST', '/join', { body: joinBody({ email: 'fast@example.com', elapsed: 1200 }), headers: ORIGIN });
  assert.equal(again.status, 202, 'the second press, a moment later, is accepted');
  await app.flush();
  assert.equal(app.mailer.outbox.length, 2);
});

test('per-address limit: at most RATE_ADDR_DAY mails a day and one per gap, with the same answer', async () => {
  const app = makeApp();
  for (let i = 0; i < 6; i++) {
    const r = await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN, ip: `198.51.100.${10 + i}` });
    assert.equal(r.status, 202);
    app.clock.t += 3 * 60_000;
  }
  await app.flush();
  assert.equal(app.mailer.outbox.length, 3);
  app.clock.t = T0 + DAY + 1000;
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN, ip: '198.51.100.99' });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 4, 'the next day the address may receive mail again');
  // Every one of the confirmation links works until it expires.
  const r = await app.press(links(app.mailer.outbox[0]).confirm);
  assert.equal(r.status, 200);
});

test('an address that never confirms gets at most RATE_ADDR_TOTAL mails, then expires', async () => {
  const app = makeApp();
  for (let d = 0; d < 4; d++) {
    for (let i = 0; i < 3; i++) {
      app.clock.t = T0 + d * DAY + i * 10 * 60_000;
      await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN, ip: `198.51.100.${d * 3 + i}` });
    }
  }
  await app.flush();
  assert.equal(app.mailer.outbox.length, 5);
  const lastMail = T0 + DAY + 10 * 60_000; // three mails on day 0, the fourth and fifth on day 1
  assert.equal(app.db.get('SELECT joined_at FROM subscribers').joined_at, lastMail);
  app.clock.t = lastMail + 14 * DAY + 1;
  await app.service.cleanup();
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0);
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN, ip: '198.51.100.200' });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 6, 'after the clean-up a new sign-up starts afresh');
});

test('per-network limit: 429 after RATE_NET_HOUR requests; other networks unaffected; IPv6 counted per /64', async () => {
  const app = makeApp();
  for (let i = 0; i < 10; i++) {
    const r = await app.call('POST', '/join', { body: joinBody({ email: `p${i}@example.com` }), headers: ORIGIN, ip: '192.0.2.50' });
    assert.equal(r.status, 202);
  }
  const r = await app.call('POST', '/join', { body: joinBody({ email: 'p10@example.com' }), headers: ORIGIN, ip: '192.0.2.50' });
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { ok: false, state: 'busy' });
  assert.ok(Number(r.headers.get('retry-after')) > 0);
  const other = await app.call('POST', '/join', { body: joinBody({ email: 'q@example.com' }), headers: ORIGIN, ip: '192.0.2.51' });
  assert.equal(other.status, 202);
  for (let i = 0; i < 10; i++) {
    await app.call('POST', '/join', { body: joinBody({ email: `v${i}@example.com` }), headers: ORIGIN, ip: `2001:db8:5:6::${i + 1}` });
  }
  const v6 = await app.call('POST', '/join', { body: joinBody({ email: 'v99@example.com' }), headers: ORIGIN, ip: '2001:db8:5:6:ffff::1' });
  assert.equal(v6.status, 429, 'the same /64 shares one counter');
  // The limit applies to traps as well, so a bot cannot hammer the endpoint for free.
  const trap = await app.call('POST', '/join', { body: joinBody({ website: 'x' }), headers: ORIGIN, ip: '192.0.2.50' });
  assert.equal(trap.status, 429);
  // The rate table holds only hashes: no address, no network address.
  const dump = JSON.stringify(app.db.all('SELECT * FROM rate')) + JSON.stringify(app.db.all('SELECT * FROM salts'));
  for (const needle of ['192.0.2', '2001:db8', '@example.com']) assert.ok(!dump.includes(needle), needle);
});

test('the network hash changes every UTC day and old salts are deleted', async () => {
  const app = makeApp();
  const h1 = await app.service._networkHash('192.0.2.1', T0);
  const h1b = await app.service._networkHash('192.0.2.1', T0 + 3600_000);
  const h2 = await app.service._networkHash('192.0.2.1', T0 + DAY);
  assert.equal(h1, h1b);
  assert.notEqual(h1, h2);
  app.clock.t = T0 + DAY;
  await app.service.cleanup();
  assert.deepEqual(app.db.all('SELECT day FROM salts').map((r) => r.day), ['2026-12-25']);
});

test('global mail budget stops sending and answers busy', async () => {
  const app = makeApp({ RATE_MAIL_HOUR: '2' });
  for (let i = 0; i < 2; i++) await app.call('POST', '/join', { body: joinBody({ email: `g${i}@example.com` }), headers: ORIGIN, ip: `192.0.2.${i}` });
  const r = await app.call('POST', '/join', { body: joinBody({ email: 'g9@example.com' }), headers: ORIGIN, ip: '192.0.2.9' });
  assert.equal(r.status, 429);
  await app.flush();
  assert.equal(app.mailer.outbox.length, 2);
});

test('the daily mail budget holds across hours, counts no refused hour, and starts afresh at midnight UTC', async () => {
  const app = makeApp({ RATE_MAIL_DAY: '3', RATE_MAIL_HOUR: '2' });
  let n = 0;
  const join = () => app.call('POST', '/join', { body: joinBody({ email: `d${n}@example.com` }), headers: ORIGIN, ip: `192.0.2.${++n}` });
  const day = Math.floor(T0 / DAY) * DAY;
  app.clock.t = day + 3_600_000;
  assert.deepEqual([(await join()).status, (await join()).status, (await join()).status], [202, 202, 429]);
  app.clock.t = day + 2 * 3_600_000;
  assert.equal((await join()).status, 202);
  const full = await join();
  assert.equal(full.status, 429);
  assert.equal(full.headers.get('retry-after'), String(22 * 3600));
  app.clock.t = day + DAY;
  assert.equal((await join()).status, 202);
  await app.flush();
  assert.equal(app.mailer.outbox.length, 4);
  assert.deepEqual(app.logs.filter((l) => l.event === 'join.mail_budget_exhausted' && l.level === 'error').map((l) => l.details.per), ['hour', 'day']);
});

test('input validation: email, consent, consent version, language and colour', async () => {
  const app = makeApp();
  const cases = [
    [{ email: 'not-an-address' }, 'email'],
    [{ email: 'a@example.com\r\nBcc: victim@example.net' }, 'email'],
    [{ email: 'x'.repeat(400) + '@example.com' }, 'email'],
    [{ email: ['a@example.com'] }, 'email'],
    [{ consent: false }, 'consent'],
    [{ consent: 'no' }, 'consent'],
    [{ consent_version: '' }, 'consent_version'],
    [{ consent_version: '2025-01-01' }, 'consent_version'],
    [{ consent_version: '../../etc' }, 'consent_version'],
  ];
  for (const [over, field] of cases) {
    const r = await app.call('POST', '/join', { body: joinBody(over), headers: ORIGIN });
    assert.equal(r.status, 400, JSON.stringify(over));
    assert.deepEqual(await r.json(), { ok: false, state: 'invalid', field });
  }
  await app.call('POST', '/join', { body: joinBody({ language: 'de', colour: 'gold', source: 'https://evil.example/x' }), headers: ORIGIN });
  await app.flush();
  const row = app.db.get('SELECT language, colour, source FROM subscribers');
  assert.deepEqual({ ...row }, { language: 'en', colour: null, source: null });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 1);
});

test('body limits and content types', async () => {
  const app = makeApp();
  const big = await app.call('POST', '/join', { body: joinBody({ pad: 'x'.repeat(5000) }), headers: ORIGIN });
  assert.equal(big.status, 413);
  const plain = await app.call('POST', '/join', { body: 'email=a@example.com', headers: { ...ORIGIN, 'content-type': 'text/plain' } });
  assert.equal(plain.status, 415);
  const arr = await app.call('POST', '/join', { body: '[1,2]', headers: { ...ORIGIN, 'content-type': 'application/json' } });
  assert.equal(arr.status, 400);
  const broken = await app.call('POST', '/join', { body: '{"email":', headers: { ...ORIGIN, 'content-type': 'application/json' } });
  assert.equal(broken.status, 400);
  const badUtf8 = await app.call('POST', '/join', { body: new Uint8Array([0x65, 0x3d, 0xff, 0xfe]),
    headers: { ...ORIGIN, 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(badUtf8.status, 400);
  const many = {};
  for (let i = 0; i < 30; i++) many[`f${i}`] = '1';
  const r = await app.call('POST', '/join', { body: { ...joinBody(), ...many }, headers: ORIGIN });
  assert.equal(r.status, 400);
  const proto = await app.call('POST', '/join', { body: '{"__proto__":{"email":"x@example.com"},"consent":true,"consent_version":"2026-12-24"}',
    headers: { ...ORIGIN, 'content-type': 'application/json' } });
  assert.equal(proto.status, 400, 'prototype keys do not supply fields');
  await app.flush();
  assert.equal(app.mailer.outbox.length, 0);
});

test('strict CORS: preflight, foreign origins, missing origin, Referer fallback', async () => {
  const app = makeApp();
  const pre = await app.call('OPTIONS', '/join', { headers: { ...ORIGIN, 'access-control-request-method': 'POST' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://example.org');
  assert.equal(pre.headers.get('access-control-allow-credentials'), null);
  const preEvil = await app.call('OPTIONS', '/join', { headers: { origin: 'https://evil.example' } });
  assert.equal(preEvil.status, 403);
  assert.equal(preEvil.headers.get('access-control-allow-origin'), null);
  const evil = await app.call('POST', '/join', { body: joinBody(), headers: { origin: 'https://evil.example' } });
  assert.equal(evil.status, 403);
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
  const sub = await app.call('POST', '/join', { body: joinBody(), headers: { origin: 'https://example.org.evil.example' } });
  assert.equal(sub.status, 403);
  const none = await app.call('POST', '/join', { body: joinBody() });
  assert.equal(none.status, 403, 'no Origin and no Referer is refused by default');
  const nullOrigin = await app.call('POST', '/join', { body: joinBody(), headers: { origin: 'null' } });
  assert.equal(nullOrigin.status, 403);
  const ref = await app.call('POST', '/join', { body: joinBody(), headers: { referer: 'https://example.org/card/en/' } });
  assert.equal(ref.status, 202);
  const app2 = makeApp({ ALLOW_NO_ORIGIN: '1' });
  const none2 = await app2.call('POST', '/join', { body: joinBody() });
  assert.equal(none2.status, 202);
  await app.flush();
  assert.equal(app.mailer.outbox.length, 1);
});

test('confirmation links: malformed, unknown, expired, HEAD from link checkers', async () => {
  const app = makeApp();
  for (const q of ['', '?token=', '?token=abc', `?token=${'A'.repeat(22)}`, `?token=${'A'.repeat(23)}`, "?token=' OR 1=1 --"]) {
    const r = await app.call('GET', `/confirm${q}`);
    assert.equal(r.status, 404, q);
    assert.deepEqual(await r.json(), { ok: false, state: 'link-expired' });
  }
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app.flush();
  const { confirm } = links(app.mailer.outbox[0]);
  const head = await app.call('HEAD', confirm);
  assert.equal(head.status, 200);
  assert.equal(app.db.get('SELECT status FROM subscribers').status, 'pending', 'HEAD does not confirm');
  app.clock.t = T0 + 14 * DAY + 1;
  const late = await app.press(confirm);
  assert.equal(late.status, 404);
  assert.equal(app.db.get('SELECT status FROM subscribers').status, 'pending');
});

test('token endpoints are rate limited per network', async () => {
  const app = makeApp({ RATE_TOKEN_HOUR: '5' });
  for (let i = 0; i < 5; i++) assert.equal((await app.call('GET', `/confirm?token=${randomToken()}`, { ip: '192.0.2.77' })).status, 404);
  assert.equal((await app.call('GET', `/confirm?token=${randomToken()}`, { ip: '192.0.2.77' })).status, 429);
  assert.equal((await app.call('GET', `/leave?token=${randomToken()}`, { ip: '192.0.2.77' })).status, 429);
  assert.equal((await app.call('GET', `/leave?token=${randomToken()}`, { ip: '192.0.2.78' })).status, 404);
});

// ---------------------------------------------------------------------------------------------------------------
// Owner functions

async function confirmedApp(addresses, envExtra) {
  const app = makeApp(envExtra);
  let i = 0;
  for (const email of addresses) {
    await app.call('POST', '/join', { body: joinBody({ email, language: ['en', 'fr', 'es'][i % 3] }), headers: ORIGIN, ip: `192.0.2.${100 + i}` });
    i++;
  }
  await app.flush();
  for (const m of app.mailer.outbox.slice(0, -1)) await app.press(links(m).confirm);
  return app;
}

test('export: secret required, CSV and JSON, confirmed only by default, formula cells defused', async () => {
  const app = await confirmedApp(['a@example.com', '=cmd|calc@example.com', 'pending@example.com']);
  assert.equal((await app.call('GET', '/export')).status, 401);
  assert.equal((await app.call('GET', '/export', { headers: { authorization: 'Bearer wrong' } })).status, 401);
  assert.equal((await app.call('GET', `/export?token=${SECRET}`)).status, 401, 'secret in the query string is not accepted');
  const auth = { authorization: `Bearer ${SECRET}` };
  const csv = await app.call('GET', '/export?format=csv', { headers: auth, json: false });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-type'), /^text\/csv/);
  assert.match(csv.headers.get('content-disposition'), /attachment; filename="anet-list-2026-12-24\.csv"/);
  const lines = (await csv.text()).trim().split('\r\n');
  assert.equal(lines[0], 'email,status,language,colour,consent_version,source,joined_at,confirmed_at');
  assert.equal(lines.length, 3, 'header and two confirmed rows');
  assert.ok(lines[1].startsWith('a@example.com,confirmed,en,smoke,2026-12-24,/card/en/,2026-12-24T10:00:00.000Z,'));
  assert.ok(lines[2].startsWith(`"'=cmd|calc@example.com"`), lines[2]);
  const js = await app.call('GET', '/export?format=json&status=all', { headers: auth });
  const data = await js.json();
  assert.equal(data.count, 3);
  assert.deepEqual(data.rows.map((r) => r.status), ['confirmed', 'confirmed', 'pending']);
  assert.equal((await app.call('GET', '/export?format=xml', { headers: auth })).status, 400);
});

test('export with fresh leave links for the owner\'s own mailing; the links work', async () => {
  const app = await confirmedApp(['a@example.com', 'b@example.com', 'c@example.com']);
  const r = await app.call('GET', '/export?format=json&links=1', { headers: { authorization: `Bearer ${SECRET}` } });
  const { rows } = await r.json();
  assert.equal(rows.length, 2);
  assert.match(rows[1].leave_url, /^https:\/\/list\.example\.org\/leave\?token=[A-Za-z0-9_-]{22}&lang=fr$/);
  assert.equal(rows[1].privacy_url, 'https://example.org/card/fr/privacy/');
  const l = await app.press(rows[1].leave_url);
  assert.deepEqual(await l.json(), { ok: true, state: 'left' });
  assert.equal(app.db.get("SELECT COUNT(*) n FROM subscribers WHERE email = 'b@example.com'").n, 0);
});

test('export is off without EXPORT_SECRET and locks out after repeated failures', async () => {
  const off = makeApp({ EXPORT_SECRET: '' });
  assert.equal((await off.call('GET', '/export', { headers: { authorization: `Bearer ${SECRET}` } })).status, 404);
  const app = makeApp();
  for (let i = 0; i < 10; i++) await app.call('GET', '/export', { headers: { authorization: `Bearer guess${i}` } });
  const r = await app.call('GET', '/export', { headers: { authorization: `Bearer ${SECRET}` } });
  assert.equal(r.status, 429, 'locked for this network for the hour');
  const other = await app.call('GET', '/export', { headers: { authorization: `Bearer ${SECRET}` }, ip: '192.0.2.200' });
  assert.equal(other.status, 200);
});

test('deletion on request removes the address, its tokens and its consent record', async () => {
  const app = await confirmedApp(['a@example.com', 'b@example.com', 'x@example.com']);
  const r = await app.call('POST', '/erase', { body: { email: 'A@Example.com' }, headers: { authorization: `Bearer ${SECRET}` } });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, subscribers: 1, tokens: 2, proof: 1 });
  assert.equal(app.db.get("SELECT COUNT(*) n FROM subscribers WHERE email = 'a@example.com'").n, 0);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM consent_log').n, 1);
  assert.equal((await app.call('POST', '/erase', { body: { email: 'b@example.com' } })).status, 401);
  assert.deepEqual(await app.service.erase('nobody@example.com'), { subscribers: 0, tokens: 0, proof: 0 });
});

test('daily clean-up: unconfirmed after 14 days, expired links, old counters, old proof', async () => {
  const app = await confirmedApp(['keep@example.com', 'left@example.com', 'pending@example.com']);
  await app.press(links(app.mailer.outbox[1]).leave);
  app.clock.t = T0 + 13 * DAY;
  let res = await app.service.cleanup();
  assert.equal(res.pending, 0, 'not yet');
  app.clock.t = T0 + 14 * DAY + 1;
  res = await app.service.cleanup();
  assert.equal(res.pending, 1);
  assert.deepEqual(app.db.all('SELECT email FROM subscribers').map((r) => r.email), ['keep@example.com']);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM rate WHERE w < ?', [app.clock.t - 2 * DAY]).n, 0);
  assert.equal(app.db.get("SELECT COUNT(*) n FROM tokens WHERE purpose = 'confirm'").n, 0, 'confirmation links expired');
  assert.ok(app.db.get("SELECT COUNT(*) n FROM tokens WHERE purpose = 'leave'").n >= 1, 'leave links stay');
  app.clock.t = T0 + 1096 * DAY;
  res = await app.service.cleanup();
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0, 'the member was retired after RETAIN_CONFIRMED_DAYS');
  const left = app.db.all('SELECT event, source FROM consent_log ORDER BY id').map((r) => `${r.event}:${r.source}`);
  assert.deepEqual(left, ['confirmed:/card/en/', 'left:retention'],
    'proof of the address that left at once is gone after three years; the retired member\'s proof is younger and stays');
  assert.equal(app.db.get('SELECT COUNT(*) n FROM tokens').n, 0, 'all links past LEAVE_LINK_DAYS are gone');
});

test('mail failure is logged without the address and does not change the answer', async () => {
  const app = makeApp({}, { mailer: { send: async () => { throw new Error('provider down'); } } });
  const r = await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  assert.equal(r.status, 202);
  await app.flush();
  const fail = app.logs.find((l) => l.event === 'mail.failed');
  assert.ok(fail);
  assert.ok(!JSON.stringify(app.logs).includes('lea@example.com'), 'logs never contain addresses');
  assert.ok(!JSON.stringify(app.logs).includes('203.0.113.7'), 'logs never contain network addresses');
});

test('the answer is sent before the address is looked at and before the mail is delivered', async () => {
  let release;
  const app = makeApp({}, { mailer: { send: () => new Promise((r) => { release = r; }) } });
  const r = await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  assert.equal(r.status, 202);
  assert.equal(app.deferred.length, 1);
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 0, 'nothing about the address is written before the answer');
  while (!release) await new Promise((r2) => setTimeout(r2, 1));
  assert.equal(app.db.get('SELECT COUNT(*) n FROM subscribers').n, 1);
  release();
  await app.flush();
});

test('routing: unknown paths, wrong methods, a path prefix, health', async () => {
  const app = makeApp();
  assert.equal((await app.call('GET', '/nope')).status, 404);
  const m = await app.call('GET', '/join');
  assert.equal(m.status, 405);
  assert.equal(m.headers.get('allow'), 'POST, OPTIONS');
  assert.equal((await app.call('DELETE', '/leave')).status, 405);
  assert.deepEqual(await (await app.call('GET', '/health')).json(), { ok: true });
  const pre = makeApp({ PUBLIC_URL: 'https://example.org/api/list/' });
  const r = await pre.call('POST', 'https://example.org/api/list/join', { body: joinBody(), headers: ORIGIN });
  assert.equal(r.status, 202);
  await pre.flush();
  assert.match(pre.mailer.outbox[0].text, /https:\/\/example\.org\/api\/list\/confirm\?token=/);
});

test('WELCOME_MAIL=1 sends one welcome mail with its own leave link after the first confirmation only', async () => {
  const app = makeApp({ WELCOME_MAIL: '1' });
  await app.call('POST', '/join', { body: joinBody({ language: 'es' }), headers: ORIGIN });
  await app.flush();
  const { confirm } = links(app.mailer.outbox[0]);
  await app.press(confirm);
  await app.press(confirm);
  await app.flush();
  assert.equal(app.mailer.outbox.length, 2);
  const w = app.mailer.outbox[1];
  assert.equal(w.subject, 'Ya estás en la lista de ANet Card');
  assert.match(w.text, /24 de diciembre de 2026/);
  const leave = links(w).leave;
  assert.ok(leave && leave !== links(app.mailer.outbox[0]).leave);
  assert.equal(w.headers['List-Unsubscribe'], `<${leave}>`);
  assert.equal(w.headers['Auto-Submitted'], undefined);
  assert.deepEqual(await (await app.press(leave)).json(), { ok: true, state: 'left' });
  const off = makeApp();
  await off.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await off.flush();
  await off.press(links(off.mailer.outbox[0]).confirm);
  await off.flush();
  assert.equal(off.mailer.outbox.length, 1, 'off by default');
  const broken = { en: { ...loadCopy(null).copy.en, welcome: undefined }, fr: loadCopy(null).copy.fr, es: loadCopy(null).copy.es };
  assert.throws(() => makeApp({ WELCOME_MAIL: '1' }, { copy: broken }), /en\.welcome\.subject: missing/);
});

test('UNSUBSCRIBE_MAILTO adds a second List-Unsubscribe target', async () => {
  const app = makeApp({ UNSUBSCRIBE_MAILTO: 'leave@example.org' });
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app.flush();
  assert.match(app.mailer.outbox[0].headers['List-Unsubscribe'], /^<https:\/\/list\.example\.org\/leave\?[^>]+>, <mailto:leave@example\.org\?subject=unsubscribe>$/);
});
