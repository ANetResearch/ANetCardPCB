// Tests for the findings of the review of 2026-12-24 (retention, links opened by scanners, mailbox limits, coarse
// network limits, logs, suppression, one-click volume, answer timing, races, consent replay, budget oracle, CSV).
// Each test reproduces the reviewer's scenario and checks the repaired behaviour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalMailbox, networkKeys, safeReason } from '../core.mjs';
import { openDatabase, loadCopy } from '../node.mjs';
import { smtpSend } from '../mail.mjs';
import { nodeSmtpSocket } from '../node.mjs';
import { startSmtpSink } from './smtp-sink.mjs';
import { makeApp, joinBody, links, ORIGIN, SECRET, T0 } from './helpers.mjs';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const SELF = { origin: 'https://list.example.org' };

const count = (app, sql, p = []) => app.db.get(sql, p).n;
const events = (app) => app.db.all('SELECT event, source FROM consent_log ORDER BY id').map((r) => `${r.event}${r.source === 'retention' ? ':retention' : ''}`);

async function joinAndConfirm(app, extra = {}, ip = '198.51.100.1') {
  await app.call('POST', '/join', { body: joinBody(extra), headers: ORIGIN, ip });
  await app.flush();
  const msg = app.mailer.outbox[app.mailer.outbox.length - 1];
  const r = await app.press(links(msg).confirm, { ip });
  assert.deepEqual(await r.json(), { ok: true, state: 'confirmed' });
  return links(msg);
}

/** Posts a link's token like the key on the page does (no GET first). */
function post(app, link, { ip = '198.51.100.2', json = true } = {}) {
  const u = new URL(link);
  return app.call('POST', u.pathname + u.search, { ip, json, headers: SELF, body: new URLSearchParams({}) });
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Retention of confirmed addresses, as the privacy notice says

test('retention: a confirmed address is deleted 24 months after joining, with a proof of the end', async () => {
  const app = makeApp();
  const { leave } = await joinAndConfirm(app);
  const exported = await (await app.call('GET', '/export?format=json&links=1', { headers: { authorization: `Bearer ${SECRET}` } })).json();
  app.clock.t = T0 + 729 * DAY;
  assert.equal((await app.service.cleanup()).retired, 0);
  assert.equal(count(app, 'SELECT COUNT(*) n FROM subscribers'), 1);
  app.clock.t = T0 + 730 * DAY + 1;
  const res = await app.service.cleanup();
  assert.equal(res.retired, 1);
  assert.equal(count(app, 'SELECT COUNT(*) n FROM subscribers'), 0, 'the address is gone');
  assert.deepEqual(events(app), ['confirmed', 'left:retention']);
  assert.equal(count(app, "SELECT COUNT(*) n FROM tokens WHERE subscriber_id IS NOT NULL"), 0);
  assert.equal((await app.call('GET', leave)).status, 404, 'the first leave link expired after LEAVE_LINK_DAYS');
  assert.ok(exported.rows[0].leave_url);
  assert.equal(count(app, 'SELECT COUNT(*) n FROM tokens'), 0, 'export links of day 0 expired too');
  app.clock.t = T0 + 800 * DAY;
  assert.equal((await app.service.cleanup()).retired, 0, 'idempotent');
});

test('retention: CAMPAIGN_END deletes every confirmed address 30 days after the campaign', async () => {
  const app = makeApp({ CAMPAIGN_START: '2027-05-01', CAMPAIGN_END: '2027-06-30' });
  await joinAndConfirm(app);
  await joinAndConfirm(app, { email: 'ana@example.es', language: 'es' }, '198.51.100.9');
  const end = Date.parse('2027-06-30T23:59:59.999Z');
  app.clock.t = end + 29 * DAY;
  assert.equal((await app.service.cleanup()).retired, 0);
  app.clock.t = end + 30 * DAY;
  assert.equal((await app.service.cleanup()).retired, 2);
  assert.deepEqual(events(app), ['confirmed', 'confirmed', 'left:retention', 'left:retention']);
});

test('retention: when a campaign started within the 24 months, the address waits for the campaign end instead', async () => {
  // Joined 2026-12-24; the campaign starts 2028-06-01 (within 24 months) and ends 2029-01-31.
  const app = makeApp({ CAMPAIGN_START: '2028-06-01', CAMPAIGN_END: '2029-01-31' });
  await joinAndConfirm(app);
  app.clock.t = T0 + 740 * DAY; // past 24 months, campaign running
  assert.equal((await app.service.cleanup()).retired, 0);
  app.clock.t = Date.parse('2029-03-03T00:00:00Z');
  assert.equal((await app.service.cleanup()).retired, 1);
  // A campaign that starts only after the 24 months does not extend anything.
  const late = makeApp({ CAMPAIGN_START: '2029-06-01' });
  await joinAndConfirm(late);
  late.clock.t = T0 + 731 * DAY;
  assert.equal((await late.service.cleanup()).retired, 1);
  assert.ok(makeApp().config.campaignEnd === null);
  assert.throws(() => makeApp({ CAMPAIGN_END: 'soon' }), /CAMPAIGN_END must be a date/);
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Opening a link (GET) changes nothing; the key on the page does

test('GET of a confirm or leave link shows a page with one key and changes nothing; mail scanners cannot act', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ language: 'fr' }), headers: ORIGIN });
  await app.flush();
  const { confirm, leave } = links(app.mailer.outbox[0]);
  for (const accept of ['text/html', '*/*', 'application/json']) {
    const r = await app.call('GET', confirm, { headers: { accept }, json: false });
    assert.equal(r.status, 200, accept);
    assert.match(r.headers.get('content-type'), /^text\/html; charset=utf-8$/);
    const html = await r.text();
    // In English for every reader; the way back leads to the reader's own language.
    assert.match(html, /<html lang="en">/);
    assert.match(html, /<h1>One last key\.<\/h1>/);
    assert.match(html, /<form method="post" action="https:\/\/list\.example\.org\/confirm\?lang=fr" data-alone>/);
    assert.match(html, /<button type="submit">Confirm my address<\/button>/);
    assert.match(html, /<img src="https:\/\/list\.example\.org\/card\.jpg" /);
    assert.match(html, /href=&quot;https:\/\/example\.org\/card\/fr\/&quot;/);
    assert.doesNotMatch(html, /https?:\/\/(?!list\.example\.org|example\.org)/, 'nothing from elsewhere');
    const csp = r.headers.get('content-security-policy');
    assert.match(csp, /^default-src 'none'; img-src 'self'; font-src data:; style-src 'sha256-[A-Za-z0-9+/=]+'; script-src 'sha256-[A-Za-z0-9+/=]+' 'sha256-[A-Za-z0-9+/=]+'; connect-src 'self'; form-action 'self' https:\/\/example\.org; frame-ancestors 'none'; base-uri 'none'$/);
    for (const [tag, n] of [['style', 1], ['script', 2]]) { // exactly these, and their hashes are the ones the policy allows
      const found = [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))];
      assert.equal(found.length, n, tag);
      assert.ok(csp.includes(`${tag}-src ${found.map((x) => `'sha256-${createHash('sha256').update(x[1]).digest('base64')}'`).join(' ')};`), tag);
    }
    assert.equal(r.headers.get('cache-control'), 'no-store');
    // same-origin: browsers then send the real Origin on the post (with no-referrer they send "Origin: null").
    assert.equal(r.headers.get('referrer-policy'), 'same-origin');
    const l = await app.call('GET', leave, { headers: { accept }, json: false });
    assert.equal(l.status, 200);
    const lh = await l.text();
    assert.match(lh, /<button type="submit">Quitter la liste<\/button>/);
    assert.doesNotMatch(lh, /data-alone>/, 'the key for leaving never presses itself');
  }
  assert.equal((await app.call('HEAD', leave)).status, 200);
  assert.equal(app.db.get('SELECT status FROM subscribers').status, 'pending', 'nothing was confirmed');
  assert.equal(count(app, 'SELECT COUNT(*) n FROM consent_log'), 0);
  // The key on the page posts the token; then it is confirmed.
  const c = await app.press(confirm, { json: false });
  assert.equal(c.status, 303);
  assert.equal(c.headers.get('location'), 'https://example.org/card/fr/list/confirmed/');
  // A scanner opening the leave link of a confirmed member removes nobody.
  await app.call('GET', leave, { headers: { accept: 'text/html' }, json: false });
  assert.equal(count(app, 'SELECT COUNT(*) n FROM subscribers'), 1);
  // Mail programs (RFC 8058) still leave in one request, and so does the key on the page.
  const one = await app.call('POST', leave, { json: false, body: 'List-Unsubscribe=One-Click',
    headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(one.status, 200);
  assert.equal(count(app, 'SELECT COUNT(*) n FROM subscribers'), 0);
  // A foreign origin cannot post a token.
  const app2 = makeApp();
  await app2.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app2.flush();
  const u = new URL(links(app2.mailer.outbox[0]).confirm);
  const evil = await app2.call('POST', u.pathname + u.search, { headers: { origin: 'https://evil.example' } });
  assert.equal(evil.status, 403);
  assert.equal(app2.db.get('SELECT status FROM subscribers').status, 'pending');
});

test('the page for leaving exists in every language, both pages with the texts of the mail copy, escaped', async () => {
  for (const [lang, title, button, done] of [['en', 'Leave the list?', 'Leave the list', 'You are off the list.'],
    ['fr', 'Quitter la liste\u202f?', 'Quitter la liste', 'Vous n’êtes plus sur la liste.'],
    ['es', '¿Salir de la lista?', 'Salir de la lista', 'Ya no estás en la lista.'], ['zh', '退出名单？', '退出名单', '已退出名单。']]) {
    const app = makeApp({ SITE_FILING: 'ICP <1>' });
    await app.call('POST', '/join', { body: joinBody({ language: lang }), headers: ORIGIN });
    await app.flush();
    const html = await (await app.call('GET', links(app.mailer.outbox[0]).leave, { json: false })).text();
    assert.ok(html.includes(`<h1>${title}</h1>`), lang);
    assert.ok(html.includes(`<button type="submit">${button}</button>`), lang);
    assert.ok(html.includes(`data-done="&lt;h1&gt;${done}&lt;/h1&gt;`), lang);
    assert.ok(html.includes('href="https://beian.miit.gov.cn/" hreflang="zh-CN" rel="noreferrer"><span lang="zh-CN">ICP &lt;1&gt;</span></a>'), 'filing number, when there is one');
  }
  const copy = structuredClone(loadCopy(null).copy);
  copy.en.action.confirm.button = 'Yes, "add" me';
  const app = makeApp({}, { copy });
  await app.call('POST', '/join', { body: joinBody(), headers: ORIGIN });
  await app.flush();
  const html = await (await app.call('GET', links(app.mailer.outbox[0]).confirm, { json: false })).text();
  assert.match(html, /<button type="submit">Yes, &quot;add&quot; me<\/button>/);
  assert.doesNotMatch(html, /beian/, 'no filing number, no link');
});

test('the page with the letter: a second visit shows the letter again and posts nothing; the filing number reads as on the home page', async () => {
  const app = makeApp({ SITE_FILING: '皖ICP备2026009765号-3' });
  await app.call('POST', '/join', { body: joinBody({ language: 'zh' }), headers: ORIGIN });
  await app.flush();
  const { confirm, leave } = links(app.mailer.outbox[0]);
  const first = await (await app.call('GET', confirm, { json: false })).text();
  assert.match(first, /<article class="letter" aria-label="A letter from InkSong" hidden>/, 'the letter waits for the confirmation');
  assert.match(first, /CEO, Chatchat Technology \(HK\) Limited/);
  assert.ok(first.includes('title="皖ICP备2026009765号-3"><span>ICP 2026009765-3</span><span lang="zh-CN" aria-hidden="true">皖ICP备2026009765号-3</span></a>'));
  assert.doesNotMatch(first.replace(/皖ICP备2026009765号-3/g, ''), /[\u3400-\u9fff]/, 'English for every reader');
  assert.ok((await (await app.call('GET', leave, { json: false })).text()).includes('rel="noreferrer"><span lang="zh-CN">皖ICP备2026009765号-3</span></a>'), 'the Chinese page keeps the official form');
  await app.press(confirm);
  const again = await app.call('GET', confirm, { json: false });
  assert.equal(again.status, 200);
  const html = await again.text();
  assert.match(html, /<main data-over>/);
  assert.match(html, /<h1>You are on the list\.<\/h1>/);
  assert.doesNotMatch(html, /<form|name="token"/);
  assert.equal(count(app, 'SELECT COUNT(*) n FROM consent_log'), 1);
});

// ---------------------------------------------------------------------------------------------------------------
// 4. Limits per mailbox, not per spelling; per recipient domain

test('canonicalMailbox folds plus-tags and Gmail dots; mail still goes to the address as given', async () => {
  assert.equal(canonicalMailbox('victim+7@gmail.com'), 'victim@gmail.com');
  assert.equal(canonicalMailbox('v.i.c.t.i.m@googlemail.com'), 'victim@gmail.com');
  assert.equal(canonicalMailbox('lea.martin+card@example.com'), 'lea.martin@example.com');
  assert.equal(canonicalMailbox('+only@example.com'), '+only@example.com');
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ email: 'Lea.Martin+Card@Example.com' }), headers: ORIGIN });
  await app.flush();
  assert.equal(app.mailer.outbox[0].to, 'lea.martin+card@example.com');
});

test('plus-tag and dot variants of one Gmail mailbox get no more mails than one address (reviewer a2)', async () => {
  const app = makeApp();
  const variants = [...Array.from({ length: 40 }, (_, i) => `victim+${i}@gmail.com`),
    'v.ictim@gmail.com', 'vi.ctim@gmail.com', 'vic.tim@googlemail.com', 'v.i.c.t.i.m@gmail.com', 'victim.@gmail.com', 'victim@googlemail.com'];
  const statuses = {};
  for (let i = 0; i < variants.length; i++) {
    const email = variants[i];
    if (email === 'victim.@gmail.com') continue; // not a valid address
    const r = await app.call('POST', '/join', { body: joinBody({ email }), headers: ORIGIN, ip: `2001:db8:${100 + i}:1::1` });
    statuses[r.status] = (statuses[r.status] || 0) + 1;
    app.clock.t += 3 * 60_000; // more than the 120 s gap each time
    await app.flush();
  }
  assert.deepEqual(statuses, { 202: 45 }, 'the answers stay neutral');
  assert.equal(app.mailer.outbox.length, 3, 'RATE_ADDR_DAY mails for the one mailbox, not 45');
  app.clock.t = T0 + 4 * DAY;
  for (let i = 0; i < 6; i++) {
    await app.call('POST', '/join', { body: joinBody({ email: `victim+x${i}@gmail.com` }), headers: ORIGIN, ip: `2001:db8:200:${i}::1` });
    app.clock.t += 3 * 60_000;
    await app.flush();
  }
  assert.equal(app.mailer.outbox.length, 5, 'RATE_ADDR_TOTAL for the mailbox in all while nothing is confirmed');
});

test('per recipient domain: 20 sign-ups an hour, 150 for large mailbox providers', async () => {
  const app = makeApp();
  const ask = (email, i) => app.call('POST', '/join', { body: joinBody({ email }), headers: ORIGIN, ip: `2001:db8:${i}::1` });
  for (let i = 0; i < 20; i++) assert.equal((await ask(`role${i}@small.example`, i)).status, 202);
  const r = await ask('role20@small.example', 20);
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { ok: false, state: 'busy' });
  for (let i = 0; i < 25; i++) assert.equal((await ask(`person${i}@gmail.com`, 100 + i)).status, 202, `gmail ${i}`);
  app.clock.t += HOUR;
  assert.equal((await ask('role21@small.example', 300)).status, 202, 'the next hour it opens again');
  await app.flush();
});

// ---------------------------------------------------------------------------------------------------------------
// 5. Coarse network buckets

test('networkKeys: IPv4 address and /24; IPv6 /64, /48 and /32', () => {
  assert.deepEqual(networkKeys('203.0.113.7'), [['net', '4:203.0.113.7'], ['wide', '4:203.0.113.0/24']]);
  assert.deepEqual(networkKeys('2001:db8:aa:5::1'), [['net', '6:2001:db8:aa:5::/64'], ['wide', '6:2001:db8:aa::/48'],
    ['isp', '6:2001:db8::/32']]);
  assert.deepEqual(networkKeys('nonsense'), [['net', 'unknown']]);
});

test('one IPv6 /48 cannot use up the hourly mail budget; real visitors still get in (reviewer a13)', async () => {
  const app = makeApp();
  const statuses = {};
  for (let s = 0; s < 31; s++) {
    for (let i = 0; i < 10; i++) {
      const r = await app.call('POST', '/join', { body: joinBody({ email: `trap${s}x${i}@target${s}.example` }), headers: ORIGIN,
        ip: `2001:db8:aa:${s.toString(16)}::${i + 1}` });
      statuses[r.status] = (statuses[r.status] || 0) + 1;
    }
  }
  await app.flush();
  assert.deepEqual(statuses, { 202: 30, 429: 280 }, 'RATE_WIDE_HOUR per /48');
  assert.equal(app.mailer.outbox.length, 30);
  const real = await app.call('POST', '/join', { body: joinBody({ email: 'real@example.com' }), headers: ORIGIN, ip: '198.51.100.40' });
  assert.equal(real.status, 202, 'a real visitor is not locked out');
  // IPv4: 30 per /24 and hour.
  const v4 = makeApp();
  let ok = 0;
  for (let i = 1; i <= 35; i++) {
    const r = await v4.call('POST', '/join', { body: joinBody({ email: `p${i}@d${i}.example` }), headers: ORIGIN, ip: `203.0.113.${i}` });
    if (r.status === 202) ok++;
  }
  assert.equal(ok, 30);
  // IPv6 /32: 100 an hour over all its /48s.
  const isp = makeApp();
  ok = 0;
  for (let n = 0; n < 5; n++) {
    for (let i = 0; i < 25; i++) {
      const r = await isp.call('POST', '/join', { body: joinBody({ email: `q${n}x${i}@e${n}x${i}.example` }), headers: ORIGIN,
        ip: `2001:db8:${(n + 1).toString(16)}:${i.toString(16)}::1` });
      if (r.status === 202) ok++;
    }
  }
  assert.equal(ok, 100);
  await v4.flush();
  await isp.flush();
});

test('the tripped mail budget is logged once at error level', async () => {
  const app = makeApp({ RATE_MAIL_HOUR: '3' });
  for (let i = 0; i < 6; i++) {
    await app.call('POST', '/join', { body: joinBody({ email: `b${i}@d${i}.example` }), headers: ORIGIN, ip: `192.0.2.${i + 1}` });
  }
  await app.flush();
  const trips = app.logs.filter((l) => l.event === 'join.mail_budget_exhausted');
  assert.equal(trips.length, 3);
  assert.deepEqual(trips.map((l) => l.level), ['error', 'info', 'info']);
});

// ---------------------------------------------------------------------------------------------------------------
// 6. No address in the logs, whatever the mail server answers

test('an SMTP refusal that echoes the address leaves only the reply code in the error and the log', async () => {
  const sink = await startSmtpSink({ rejectRcpt: /^bounce/,
    rejectReply: (to) => `550 5.1.1 <${to}>: Recipient address rejected: User unknown in virtual mailbox table` });
  try {
    const msg = { from: 'ANet Card <list@example.org>', to: 'bounce.lea.private@example.com', subject: 'x', text: 'y' };
    await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'none', allowInsecure: true }, msg),
      (e) => e.message === 'SMTP RCPT refused: 550 5.1.1');
  } finally {
    await sink.close();
  }
  // Any other provider error text is cleaned before it is logged.
  assert.equal(safeReason(new Error('rejected <lea@example.com>: unknown; also "ana@example.es"')),
    'rejected <[address]>: unknown; also "[address]"');
  const app = makeApp({}, { mailer: { send: async (m) => { throw new Error(`550 5.1.1 <${m.to}>: Recipient address rejected`); } } });
  await app.call('POST', '/join', { body: joinBody({ email: 'bounce.lea.private@example.com' }), headers: ORIGIN });
  await app.flush();
  const fail = app.logs.find((l) => l.event === 'mail.failed');
  assert.equal(fail.details.reason, '550 5.1.1 <[address]>: Recipient address rejected');
  assert.ok(!JSON.stringify(app.logs).includes('bounce.lea.private'));
});

// ---------------------------------------------------------------------------------------------------------------
// 7. Removing an unwanted sign-up does not invite the next one

test('a stranger who removes every unwanted sign-up gets fewer mails, not more (reviewer a3)', async () => {
  const run = async (clicks) => {
    const app = makeApp();
    for (let k = 0; k < 14 * 8; k++) { // every 3 hours for 14 days
      app.clock.t = T0 + k * 3 * HOUR;
      const before = app.mailer.outbox.length;
      await app.call('POST', '/join', { body: joinBody({ email: 'stranger@example.net' }), headers: ORIGIN, ip: `198.51.100.${k % 200}` });
      await app.flush();
      if (clicks && app.mailer.outbox.length > before) {
        const r = await app.press(links(app.mailer.outbox[app.mailer.outbox.length - 1]).leave, { ip: '203.0.113.50' });
        assert.deepEqual(await r.json(), { ok: true, state: 'left' });
      }
    }
    return app;
  };
  const ignores = await run(false);
  const clicks = await run(true);
  assert.equal(ignores.mailer.outbox.length, 5);
  assert.equal(clicks.mailer.outbox.length, 1, 'one mail, then the mailbox is suppressed for SUPPRESS_DAYS');
  assert.equal(count(clicks, 'SELECT COUNT(*) n FROM subscribers'), 0);
  assert.ok(!JSON.stringify(clicks.db.all('SELECT * FROM mailboxes')).includes('stranger'), 'only a keyed hash is kept');
  // After SUPPRESS_DAYS the person can sign up again.
  clicks.clock.t = T0 + 61 * DAY;
  await clicks.service.cleanup();
  await clicks.call('POST', '/join', { body: joinBody({ email: 'stranger@example.net' }), headers: ORIGIN, ip: '198.51.100.250' });
  await clicks.flush();
  assert.equal(clicks.mailer.outbox.length, 2);
});

test('erasure on request keeps a suppression entry, so the mails do not start again at once', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ email: 'victim@example.net' }), headers: ORIGIN });
  await app.flush();
  const r = await app.call('POST', '/erase', { body: { email: 'victim@example.net' }, headers: { authorization: `Bearer ${SECRET}` } });
  assert.deepEqual(await r.json(), { ok: true, subscribers: 1, tokens: 2, proof: 0 });
  app.clock.t += HOUR;
  await app.call('POST', '/join', { body: joinBody({ email: 'victim+again@example.net' }), headers: ORIGIN, ip: '198.51.100.77' });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 1, 'no new mail to the erased mailbox');
  assert.equal(count(app, 'SELECT COUNT(*) n FROM mailboxes WHERE suppressed_until > ?', [app.clock.t]), 1);
});

// ---------------------------------------------------------------------------------------------------------------
// 8. Valid links are never refused

test('70 one-click unsubscribes from one mail provider address within an hour all succeed (reviewer a10)', async () => {
  const app = makeApp({ RATE_NET_HOUR: '1000', RATE_NET_DAY: '1000', RATE_WIDE_HOUR: '1000', RATE_WIDE_DAY: '1000' });
  const leaves = [];
  for (let i = 0; i < 70; i++) {
    await app.call('POST', '/join', { body: joinBody({ email: `m${i}@d${i % 7}.example` }), headers: ORIGIN, ip: `192.0.2.${i + 1}` });
    await app.flush();
    const l = links(app.mailer.outbox[i]);
    await app.press(l.confirm, { ip: `192.0.2.${i + 1}` });
    leaves.push(l.leave);
    if (i % 15 === 14) app.clock.t += HOUR + 1; // the per-domain limit
  }
  assert.equal(count(app, "SELECT COUNT(*) n FROM subscribers WHERE status = 'confirmed'"), 70);
  const tally = {};
  for (const leave of leaves) {
    const r = await app.call('POST', leave, { ip: '209.85.220.41', json: false, body: 'List-Unsubscribe=One-Click',
      headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    tally[r.status] = (tally[r.status] || 0) + 1;
  }
  assert.deepEqual(tally, { 200: 70 });
  assert.equal(count(app, 'SELECT COUNT(*) n FROM subscribers'), 0);
  // Failed lookups are still limited.
  for (let i = 0; i < 60; i++) await app.call('GET', `/leave?token=${'B'.repeat(21)}${i % 10}`, { ip: '209.85.220.41' });
  assert.equal((await app.call('GET', `/leave?token=${'C'.repeat(22)}`, { ip: '209.85.220.41' })).status, 429);
});

// ---------------------------------------------------------------------------------------------------------------
// 9 and 12. The answer and the counters do not depend on the address

function recordingDb() {
  const db = openDatabase(':memory:');
  const seen = [];
  const wrap = (name) => (sql, p) => { seen.push(sql.replace(/\s+/g, ' ').trim()); return db[name](sql, p); };
  return { db: { raw: db.raw, run: wrap('run'), get: wrap('get'), all: wrap('all'),
    batch: (list) => { for (const [sql] of list) seen.push(sql.replace(/\s+/g, ' ').trim()); return db.batch(list); } }, seen };
}

test('before the answer, the same statements run for a member and a stranger, none about the address (reviewer a4)', async () => {
  const { db, seen } = recordingDb();
  const app = makeApp({}, { db });
  await joinAndConfirm(app);
  const before = async (email, ip) => {
    seen.length = 0;
    const r = await app.call('POST', '/join', { body: joinBody({ email }), headers: ORIGIN, ip });
    const list = [...seen];
    assert.equal(r.status, 202);
    await app.flush();
    return list;
  };
  app.clock.t += HOUR;
  const member = await before('lea@example.com', '198.51.100.11');
  const stranger = await before('nobody@example.com', '198.51.100.12');
  assert.deepEqual(member, stranger);
  assert.ok(member.length > 0);
  for (const sql of member) assert.doesNotMatch(sql, /subscribers|tokens|mailboxes/, sql);
});

test('the hourly counter grows the same for a member and a stranger (reviewer a5)', async () => {
  const fits = async (probe) => {
    const app = makeApp({ RATE_MAIL_HOUR: '20' });
    await joinAndConfirm(app);
    app.clock.t += HOUR; // a fresh hour
    await app.call('POST', '/join', { body: joinBody({ email: probe }), headers: ORIGIN, ip: '198.51.100.30' });
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const r = await app.call('POST', '/join', { body: joinBody({ email: `own${i}@own${i}.example` }), headers: ORIGIN, ip: `192.0.2.${i + 1}` });
      if (r.status === 202) n++;
    }
    await app.flush();
    return n;
  };
  assert.equal(await fits('lea@example.com'), await fits('unknown@example.com'));
  assert.equal(await fits('unknown@example.com'), 19);
});

// ---------------------------------------------------------------------------------------------------------------
// 10. Confirm and leave at the same moment, on storage that answers asynchronously like D1

function asyncDb() {
  const db = openDatabase(':memory:');
  const later = (f) => new Promise((r) => setTimeout(() => r(f()), Math.random() * 3));
  return {
    raw: db.raw,
    run: (s, p) => later(() => db.run(s, p)),
    get: (s, p) => later(() => db.get(s, p)),
    all: (s, p) => later(() => db.all(s, p)),
    batch: (list) => later(() => db.batch(list)), // one transaction, as D1's batch
  };
}

test('confirm and leave of one pending address at the same time always leave a true record (reviewer a8)', async () => {
  const tally = {};
  for (let i = 0; i < 80; i++) {
    const db = asyncDb();
    const app = makeApp({}, { db });
    await app.call('POST', '/join', { headers: ORIGIN, body: joinBody() });
    await app.flush();
    const L = links(app.mailer.outbox[0]);
    const [rc, rl] = await Promise.all([post(app, L.confirm, { ip: '192.0.2.1' }), post(app, L.leave, { ip: '192.0.2.2' })]);
    await app.flush();
    const ev = db.raw.prepare('SELECT event FROM consent_log ORDER BY id').all().map((r) => r.event).join('+') || 'none';
    const subs = db.raw.prepare('SELECT COUNT(*) n FROM subscribers').get().n;
    const orphan = db.raw.prepare(`SELECT COUNT(*) n FROM tokens WHERE subscriber_id IS NOT NULL
      AND subscriber_id NOT IN (SELECT id FROM subscribers)`).get().n;
    assert.ok([200, 404].includes(rc.status), `confirm ${rc.status}`); // 404 when the leave was complete first
    assert.equal(rl.status, 200);
    assert.equal(subs, 0, 'the leave always wins in the end');
    assert.ok(ev === 'none' || ev === 'confirmed+left', `log=${ev}`);
    assert.equal(orphan, 0);
    assert.equal(app.mailer.outbox.length, 1);
    tally[ev] = (tally[ev] || 0) + 1;
  }
  test.diagnostic?.(JSON.stringify(tally));
});

// ---------------------------------------------------------------------------------------------------------------
// 11. The confirmation link confirms what its own request asked for

test('a later request by a third party cannot rewrite what the person confirms (reviewer a9)', async () => {
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ language: 'en', colour: 'smoke', consent_version: '2026-12-24', source: '/card/en/' }),
    headers: ORIGIN, ip: '198.51.100.1' });
  await app.flush();
  const first = links(app.mailer.outbox[0]);
  app.clock.t += 10 * 60_000;
  await app.call('POST', '/join', { body: joinBody({ language: 'fr', colour: 'cream', consent_version: '2027-01', source: '/elsewhere/' }),
    headers: ORIGIN, ip: '203.0.113.99' });
  await app.flush();
  assert.equal(app.mailer.outbox.length, 2);
  app.clock.t += 10 * 60_000;
  const r = await app.press(first.confirm);
  assert.deepEqual(await r.json(), { ok: true, state: 'confirmed' });
  const row = app.db.get('SELECT language, colour, consent_version, source, joined_at FROM subscribers');
  assert.deepEqual({ ...row }, { language: 'en', colour: 'smoke', consent_version: '2026-12-24', source: '/card/en/', joined_at: T0 });
  const proof = app.db.get('SELECT language, consent_version, source, requested_at FROM consent_log');
  assert.deepEqual({ ...proof }, { language: 'en', consent_version: '2026-12-24', source: '/card/en/', requested_at: T0 });
  // The second link is now spent for confirming (the address is confirmed) and changes nothing.
  await app.press(links(app.mailer.outbox[1]).confirm);
  assert.equal(app.db.get('SELECT language FROM subscribers').language, 'en');
  assert.equal(count(app, 'SELECT COUNT(*) n FROM consent_log'), 1);
});

// ---------------------------------------------------------------------------------------------------------------
// 14. CSV escaping is exact

test('CSV: one leading apostrophe marks an escaped cell, also for values that start with an apostrophe (reviewer a7)', async () => {
  const app = makeApp({ RATE_DOMAIN_HOUR: '100' });
  const addresses = ['-2+3@x.com', "'=1+1@x.com", '=1+1@y.com', 'plain@x.com'];
  let i = 0;
  for (const email of addresses) {
    await app.call('POST', '/join', { body: joinBody({ email }), headers: ORIGIN, ip: `192.0.2.${++i}` });
    await app.flush();
    await app.press(links(app.mailer.outbox[app.mailer.outbox.length - 1]).confirm);
  }
  const csv = await (await app.call('GET', '/export?format=csv', { headers: { authorization: `Bearer ${SECRET}` }, json: false })).text();
  const cells = csv.trim().split('\r\n').slice(1).map((l) => (l.startsWith('"') ? l.slice(1, l.indexOf('",')) : l.split(',')[0]));
  assert.deepEqual(cells, ["'-2+3@x.com", "''=1+1@x.com", "'=1+1@y.com", 'plain@x.com']);
  const unescape = (c) => (c.startsWith("'") ? c.slice(1) : c);
  assert.deepEqual(cells.map(unescape), addresses, 'removing one apostrophe gives every value back');
});
