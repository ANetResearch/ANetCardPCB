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
  fs.writeFileSync(file, 'HASH_KEY=keep\nPORT=8787\n', { mode: 0o400 });
  const run = (input) => new Promise((resolve) => {
    const child = execFile(process.execPath, ['--disable-warning=ExperimentalWarning', MANAGE, 'mail', '--stdin', '--no-start', '--host=localhost', `--port=${sink.port}`, '--security=tls'],
      { env: { ...process.env, ANET_LIST_ENV: file, NODE_EXTRA_CA_CERTS: path.join(dir, 'cert.pem') } }, (error, stdout, stderr) => resolve({ code: error ? error.code : 0, said: stdout + stderr }));
    child.stdin.end(input);
  });
  const refused = await run('card@example.org\nwrong-key\n');
  assert.equal(refused.code, 1, refused.said);
  assert.match(refused.said, /nothing was saved/);
  assert.match(refused.said, /535/);
  assert.ok(!refused.said.includes('wrong-key'));
  assert.equal(fs.readFileSync(file, 'utf8'), 'HASH_KEY=keep\nPORT=8787\n');
  const accepted = await run('card@example.org\nright-key\n');
  assert.equal(accepted.code, 0, accepted.said);
  assert.ok(!accepted.said.includes('right-key'));
  const saved = parseEnv(fs.readFileSync(file, 'utf8'));
  assert.equal(saved.HASH_KEY, 'keep');
  assert.equal(saved.SMTP_PASS, 'right-key');
  assert.equal(saved.MAIL_FROM, 'ANet Card <card@example.org>');
  assert.equal(fs.statSync(file).mode & 0o777, 0o400);
  assert.equal(sink.messages.length, 1);
  assert.deepEqual(sink.messages[0].to, ['card@example.org']);
  const bad = await run('not an address\nx\n');
  assert.equal(bad.code, 1);
});
