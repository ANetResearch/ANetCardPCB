// End to end: node.mjs runs as its own process with a SQLite file and sends real SMTP to a local fake sink.
// The test talks to it over HTTP like a browser, a mail client and the owner would.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSmtpSink } from './smtp-sink.mjs';
import { readMail } from './mime.mjs';
import { tmpDir, SECRET } from './helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NODE_MJS = path.join(HERE, '..', 'node.mjs');

function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function waitFor(fn, ms = 10000) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      const v = await fn();
      if (v) return v;
    } catch { /* not yet */ }
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 50));
  }
}

function linksOf(raw) {
  const mail = readMail(raw);
  const body = mail.text;
  return {
    mail, body,
    confirm: /http:\/\/127\.0\.0\.1:\d+\/confirm\?\S+/.exec(body)?.[0],
    leave: /http:\/\/127\.0\.0\.1:\d+\/leave\?\S+/.exec(body)?.[0],
  };
}

test('node.mjs end to end with a fake SMTP sink', async (t) => {
  const dir = tmpDir('e2e');
  // Like Postfix, the sink echoes the refused address in its reply; the service must not log that text.
  const sink = await startSmtpSink({ users: { list: 'sink-password' }, rejectRcpt: /^bounce/,
    rejectReply: (to) => `550 5.1.1 <${to}>: Recipient address rejected: User unknown in virtual mailbox table` });
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    PATH: process.env.PATH,
    HOST: '127.0.0.1', PORT: String(port), DB_PATH: path.join(dir, 'list.sqlite'), ALLOW_HTTP: '1',
    SITE_URL: 'http://127.0.0.1:9/card/', PUBLIC_URL: `${base}/`, ALLOWED_ORIGINS: 'http://127.0.0.1:9',
    HASH_KEY: 'e2e-hash-key-0123456789abcdef0123456789', EXPORT_SECRET: SECRET,
    MAIL_FROM: 'ANet Card <list@example.org>', COMPANY_NAME: 'Example Card Ltd', COMPANY_ADDRESS: '1 Example Road\\nExample Town',
    CONSENT_VERSIONS: '2026-12-24', UNSUBSCRIBE_MAILTO: 'leave@example.org', MAIL_COPY_DIR: path.join(HERE, 'no-copy-here'),
    MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(sink.port), SMTP_SECURITY: 'none', SMTP_ALLOW_INSECURE: '1',
    SMTP_USER: 'list', SMTP_PASS: 'sink-password',
  };
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', NODE_MJS], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let logs = '';
  child.stdout.on('data', (d) => { logs += d; });
  child.stderr.on('data', (d) => { logs += d; });
  t.after(async () => {
    if (child.exitCode === null) child.kill('SIGTERM'); // our own child, by its handle (explicit PID)
    await sink.close();
  });

  await waitFor(async () => (await fetch(`${base}/health`)).ok);
  const origin = { origin: 'http://127.0.0.1:9' };

  // 1. fetch with JSON
  let r = await fetch(`${base}/join`, { method: 'POST', headers: { ...origin, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: 'Lea@Example.com', language: 'en', colour: 'lilac-grey', consent: true, consent_version: '2026-12-24',
      source: '/card/en/', website: '', elapsed: 8000 }) });
  assert.equal(r.status, 202);
  assert.deepEqual(await r.json(), { ok: true, state: 'check-mail' });
  assert.equal(r.headers.get('access-control-allow-origin'), 'http://127.0.0.1:9');

  // 2. plain HTML form without JavaScript
  r = await fetch(`${base}/join`, { method: 'POST', redirect: 'manual', headers: { ...origin, accept: 'text/html' },
    body: new URLSearchParams({ email: 'ana@example.es', language: 'es', colour: 'cream', consent: 'on', consent_version: '2026-12-24',
      source: '/card/es/', website: '' }) });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'http://127.0.0.1:9/card/es/list/check-mail/');

  // 3. foreign origin and honeypot
  r = await fetch(`${base}/join`, { method: 'POST', headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'x@example.com', consent: true, consent_version: '2026-12-24' }) });
  assert.equal(r.status, 403);
  r = await fetch(`${base}/join`, { method: 'POST', headers: { ...origin, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: 'bot@example.com', consent: true, consent_version: '2026-12-24', website: 'buy now' }) });
  assert.equal(r.status, 202);

  // 4. oversized body is cut off by the Node layer
  r = await fetch(`${base}/join`, { method: 'POST', headers: { ...origin, 'content-type': 'application/json' },
    body: JSON.stringify({ pad: 'x'.repeat(40000) }) }).catch((e) => ({ status: 'reset', e }));
  assert.ok(r.status === 413 || r.status === 'reset', String(r.status));

  // 4b. a recipient the mail server refuses
  r = await fetch(`${base}/join`, { method: 'POST', headers: { ...origin, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: 'bounce.lea.private@example.com', consent: true, consent_version: '2026-12-24', elapsed: 5000 }) });
  assert.equal(r.status, 202);
  await waitFor(() => logs.includes('"mail.failed"'));
  assert.match(logs, /"reason":"SMTP RCPT refused: 550 5\.1\.1"/);

  await waitFor(() => sink.messages.length >= 2);
  await new Promise((res) => setTimeout(res, 300));
  assert.equal(sink.messages.length, 2, 'no mail for the honeypot or the foreign origin');
  const en = sink.messages.find((m) => m.to[0] === 'lea@example.com');
  const es = sink.messages.find((m) => m.to[0] === 'ana@example.es');
  assert.ok(en && es);
  assert.equal(en.authed, 'list');
  assert.match(en.data, /^List-Unsubscribe: <http:\/\/127\.0\.0\.1:\d+\/leave\?token=[^>]+>,\r\n <mailto:leave@example\.org\?subject=unsubscribe>$/m);
  assert.match(en.data, /^List-Unsubscribe-Post: List-Unsubscribe=One-Click$/m);
  const L = linksOf(en.data);
  const LS = linksOf(es.data);
  assert.match(L.body, /Example Card Ltd\n1 Example Road\nExample Town/);
  assert.match(LS.body, /^Gracias por\u00a0unirte\./);
  assert.ok(L.mail.html.includes(`href="${L.confirm.replace(/&/g, '&amp;')}"`) && L.mail.html.includes(`href="${L.leave.replace(/&/g, '&amp;')}"`));
  assert.ok(L.mail.pictures[0].bytes.equals(fs.readFileSync(path.join(HERE, '..', 'mail', 'header.jpg'))), 'the picture arrives whole');
  assert.ok(en.data.length < 200_000, `the whole mail has ${en.data.length} bytes`);

  // 5. confirm from the mail client: the link shows a page with one key, and only pressing it confirms
  r = await fetch(L.confirm, { redirect: 'manual', headers: { accept: 'text/html' } });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /^default-src 'none'; img-src 'self'; .*form-action 'self' http:\/\/127\.0\.0\.1:9;/);
  const page = await r.text();
  assert.match(page, /<h1>One last key\.<\/h1>/);
  const picture = await fetch(/<img src="([^"]+)"/.exec(page)[1]);
  assert.equal(picture.headers.get('content-type'), 'image/jpeg');
  assert.equal(picture.headers.get('cache-control'), 'public, max-age=86400');
  assert.equal(picture.headers.get('content-length'), String((await picture.arrayBuffer()).byteLength));
  const action = /<form method="post" action="([^"]+)"/.exec(page)[1].replace(/&amp;/g, '&');
  const pageToken = /name="token" value="([^"]+)"/.exec(page)[1];
  r = await fetch(`${base}/export?format=json&status=pending`, { headers: { authorization: `Bearer ${SECRET}` } });
  assert.ok((await r.json()).rows.some((x) => x.email === 'lea@example.com'), 'a GET of the link confirmed nothing');
  r = await fetch(action, { method: 'POST', redirect: 'manual', headers: { origin: base, accept: 'text/html' },
    body: new URLSearchParams({ token: pageToken }) });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'http://127.0.0.1:9/card/en/list/confirmed/');
  r = await fetch(LS.confirm, { method: 'POST', headers: { accept: 'application/json' } });
  assert.deepEqual(await r.json(), { ok: true, state: 'confirmed' });

  // 6. owner export, CSV and JSON
  r = await fetch(`${base}/export?format=csv`, { headers: { authorization: 'Bearer nope' } });
  assert.equal(r.status, 401);
  r = await fetch(`${base}/export?format=csv`, { headers: { authorization: `Bearer ${SECRET}` } });
  const csv = await r.text();
  assert.equal(csv.trim().split('\r\n').length, 3);
  assert.match(csv, /lea@example\.com,confirmed,en,lilac-grey,2026-12-24,\/card\/en\//);
  r = await fetch(`${base}/export?format=json&links=1`, { headers: { authorization: `Bearer ${SECRET}` } });
  const exported = await r.json();
  assert.equal(exported.count, 2);
  assert.ok(exported.rows.every((x) => /\/leave\?token=/.test(x.leave_url)));

  // 7. RFC 8058 one-click from a mail provider (no Origin, no cookies)
  r = await fetch(L.leave, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'List-Unsubscribe=One-Click' });
  assert.equal(r.status, 200);
  assert.match(await r.text(), /^You are off the ANet Card waiting list\./);
  r = await fetch(L.leave, { redirect: 'manual', headers: { accept: 'text/html' } });
  assert.equal(r.headers.get('location'), 'http://127.0.0.1:9/card/en/list/left/', 'second click still says left');

  // 7b. while the service still runs, the address that left is in neither the database file nor its write-ahead log
  const files = () => Buffer.concat(['list.sqlite', 'list.sqlite-wal'].filter((f) => fs.existsSync(path.join(dir, f)))
    .map((f) => fs.readFileSync(path.join(dir, f)))).toString('latin1');
  assert.ok(!files().includes('lea@example.com'), 'left address still readable in list.sqlite or list.sqlite-wal');
  assert.ok(files().includes('ana@example.es'), 'the check can see addresses that are still on the list');

  // 8. command line: clean-up and deletion on request, against the same database file
  const cli = (...args) => spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', NODE_MJS, ...args], { env, encoding: 'utf8' });
  const cl = cli('cleanup');
  assert.equal(cl.status, 0, cl.stderr);
  assert.equal(JSON.parse(cl.stdout.trim().split('\n').pop()).pending, 0);
  const er = cli('erase', 'ANA@example.es');
  assert.equal(er.status, 0, er.stderr);
  assert.deepEqual(JSON.parse(er.stdout.trim().split('\n').pop()), { subscribers: 1, tokens: 3, proof: 1 });
  const chk = cli('check');
  assert.equal(chk.status, 0, chk.stderr);
  assert.match(chk.stdout, /configuration: complete/);
  assert.match(chk.stdout, /mail picture en: \d+ KB\nmail picture zh: \d+ KB/);
  const bad = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', NODE_MJS, 'check'], { env: { PATH: process.env.PATH }, encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /SITE_URL is missing/);

  // 9. nothing personal in the logs or in the database beyond what is needed
  child.kill('SIGTERM');
  await new Promise((res) => child.once('exit', res));
  for (const needle of ['lea@example.com', 'ana@example.es', 'bounce.lea.private', 'sink-password', SECRET]) {
    assert.ok(!logs.includes(needle), `logs contain ${needle}`);
  }
  const dbBytes = Buffer.concat(['list.sqlite', 'list.sqlite-wal'].filter((f) => fs.existsSync(path.join(dir, f)))
    .map((f) => fs.readFileSync(path.join(dir, f)))).toString('latin1');
  const confirmToken = new URL(L.confirm).searchParams.get('token');
  const leaveToken = new URL(L.leave).searchParams.get('token');
  // secure_delete overwrites deleted rows, so addresses that left or were erased are gone from the file itself.
  for (const needle of [confirmToken, leaveToken, 'ana@example.es', 'lea@example.com', 'Lea@Example.com']) {
    assert.ok(!dbBytes.includes(needle), `database file contains ${needle}`);
  }
});
