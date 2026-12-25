// The commands of the owner on the host (manage.mjs): settings file, mailbox and its key.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';
import { envLine, withSettings } from '../manage.mjs';
import { startSmtpSink } from './smtp-sink.mjs';
import { readMail } from './mime.mjs';
import { baseEnv, makeApp } from './helpers.mjs';

const MANAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'manage.mjs');

test('settings are written as node --env-file reads them, in place, and nothing else changes', () => {
  const values = { SMTP_PASS: `a'b c#d"e`, MAIL_FROM: 'ANet Card <card@example.org>', HASH_KEY: 'ab+/=', EMPTY: '' };
  const before = '# kept\nHASH_KEY=old\n\nPORT=8787\n';
  const text = withSettings(before, values);
  assert.deepEqual({ ...parseEnv(text) }, { ...values, PORT: '8787' });
  assert.ok(text.startsWith('# kept\nHASH_KEY=ab+/=\n\nPORT=8787\n'));
  assert.equal(withSettings(text, values), text);
  assert.throws(() => envLine('A', 'two\nlines'), /one line/);
  assert.throws(() => envLine('A', `'"\` `), /quotes/);
});

function certificate(dir) {
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'key.pem'), '-out', path.join(dir, 'cert.pem'),
    '-days', '2', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  return r.status === 0;
}

test('mail: a refused key saves nothing; an accepted one is saved with mode 400; the key is never printed', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anet-manage-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  if (!certificate(dir)) return t.skip('openssl not available');
  const sink = await startSmtpSink({ key: fs.readFileSync(path.join(dir, 'key.pem')), cert: fs.readFileSync(path.join(dir, 'cert.pem')), implicitTls: true,
    users: { 'card@example.org': 'right-key' } });
  t.after(() => sink.close());
  const file = path.join(dir, 'list.env');
  // The settings of a former mailbox: another security, and the certificate of a private mail server.
  const before = `HASH_KEY=keep\nPORT=8787\nSMTP_SECURITY=starttls\nSMTP_CA_FILE=${path.join(dir, 'cert.pem')}\n`;
  fs.writeFileSync(file, before, { mode: 0o400 });
  const run = (input) => new Promise((resolve) => {
    const child = execFile(process.execPath, ['--disable-warning=ExperimentalWarning', MANAGE, 'mail', '--stdin', '--no-start', '--host=localhost', `--port=${sink.port}`, '--security=tls'],
      { env: { ...process.env, ANET_LIST_ENV: file } }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, said: stdout + stderr }));
    child.stdin.end(input);
  });
  const refused = await run('card@example.org\nwrong-key\n');
  assert.equal(refused.code, 1, refused.said);
  assert.match(refused.said, /nothing was saved/);
  assert.match(refused.said, /535/);
  assert.ok(!refused.said.includes('wrong-key'));
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  const accepted = await run('card@example.org\nright-key\n');
  assert.equal(accepted.code, 0, accepted.said);
  assert.ok(!accepted.said.includes('right-key'));
  const saved = parseEnv(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.HASH_KEY, 'keep');
  assert.equal(saved.SMTP_PASS, 'right-key');
  assert.equal(saved.SMTP_SECURITY, 'tls', 'what the test mail used is what the service gets');
  assert.equal(saved.MAIL_FROM, 'ANet Card <card@example.org>');
  assert.equal(fs.statSync(file).mode & 0o777, 0o400);
  assert.equal(sink.messages.length, 1);
  assert.deepEqual(sink.messages[0].to, ['card@example.org']);
  const bad = await run('not an address\nx\n');
  assert.equal(bad.code, 1);
});

test('preview: the thank-you mail goes to one address; its links lead to real pages and change nothing', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'anet-preview-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const sink = await startSmtpSink({ users: { 'card@example.org': 'right-key' } });
  t.after(() => sink.close());
  const { MAIL_PROVIDER, ...site } = baseEnv();
  const file = path.join(dir, 'list.env');
  const siteFile = path.join(dir, 'site.env');
  const write = (key) => fs.writeFileSync(file, ['MAIL_PROVIDER=smtp', 'SMTP_HOST=127.0.0.1', `SMTP_PORT=${sink.port}`, 'SMTP_SECURITY=none',
    'SMTP_ALLOW_INSECURE=1', 'SMTP_USER=card@example.org', `SMTP_PASS=${key}`, `MAIL_COPY_DIR=${path.join(dir, 'none')}`, ''].join('\n'));
  fs.writeFileSync(siteFile, `${Object.entries(site).map(([k, v]) => envLine(k, v)).join('\n')}\n`);
  const run = (...args) => new Promise((resolve) => {
    execFile(process.execPath, ['--disable-warning=ExperimentalWarning', MANAGE, 'preview', ...args],
      { env: { PATH: process.env.PATH, ANET_LIST_ENV: file, ANET_LIST_SITE_ENV: siteFile } },
      (error, stdout, stderr) => resolve({ code: error ? error.code : 0, said: stdout + stderr }));
  });
  write('right-key');
  for (const args of [[], ['not-an-address'], ['lea@example.com', 'de']]) {
    const r = await run(...args);
    assert.equal(r.code, 1);
    assert.match(r.said, /usage: anet-list preview ADDRESS \[en\|fr\|es\|zh\]/);
  }
  const sent = await run('lea@example.com', 'fr');
  assert.equal(sent.code, 0, sent.said);
  assert.equal(sink.messages.length, 1);
  assert.deepEqual(sink.messages[0].to, ['lea@example.com']);
  const mail = readMail(sink.messages[0].data);
  assert.equal(mail.pictures.length, 1);
  assert.match(mail.text, /^Merci de nous avoir\u00a0rejoints\./);
  const [confirm, leave] = ['confirm', 'leave'].map((k) => new RegExp(`https://list\\.example\\.org/${k}\\?\\S+`).exec(mail.text)[0]);
  assert.match(mail.headers['list-unsubscribe'], /token=preview/);
  // The service answers these links like real ones and does not look at the list.
  const app = makeApp();
  const rows = () => ['subscribers', 'tokens', 'consent_log', 'mailboxes', 'rate'].map((x) => app.db.get(`SELECT COUNT(*) n FROM ${x}`).n).join();
  for (const [link, title, state] of [[confirm, 'Une dernière touche.', 'confirmed'], [leave, 'Quitter la liste\u202f?', 'left']]) {
    const page = await app.call('GET', link, { json: false });
    assert.equal(page.status, 200);
    assert.ok((await page.text()).includes(`<h1>${title}</h1>`));
    assert.deepEqual(await (await app.press(link)).json(), { ok: true, state });
  }
  const oneClick = await app.call('POST', leave, { json: false, body: 'List-Unsubscribe=One-Click', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(oneClick.status, 200);
  assert.equal(rows(), '0,0,0,0,0');
  // A refused key is explained and never shown.
  write('wrong-key');
  const refused = await run('lea@example.com');
  assert.equal(refused.code, 1);
  assert.match(refused.said, /not accepted \(SMTP AUTH refused: 535 5\.7\.8\)/);
  assert.ok(!refused.said.includes('wrong-key'));
});
