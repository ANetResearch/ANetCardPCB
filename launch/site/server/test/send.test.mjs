import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkAnnouncement, composeAnnouncement } from '../send.mjs';
import { loadCopy } from '../node.mjs';
import { loadConfig } from '../core.mjs';
import { baseEnv, tmpDir } from './helpers.mjs';

const SEND = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'send.mjs');
const MSG = {
  en: { subject: 'Orders for ANet Card are open', body: 'Orders are open.\n' },
  fr: { subject: 'Les commandes de l’ANet Card sont ouvertes', body: 'Les commandes sont ouvertes.\n' },
  es: { subject: 'Ya se puede pedir ANet Card', body: 'Los pedidos están abiertos.\n' },
  zh: { subject: 'ANet Card 开放订购', body: '现在可以订购了。\n' },
};
const ROW = { email: 'ana@example.es', status: 'confirmed', language: 'es', joined_at: '2026-12-24T10:00:00.000Z',
  leave_url: 'https://list.example.org/leave?token=AAAAAAAAAAAAAAAAAAAAAA&lang=es', privacy_url: 'https://example.org/card/es/privacy/' };

test('announcements: checked strictly', () => {
  checkAnnouncement(MSG);
  assert.throws(() => checkAnnouncement({ ...MSG, fr: undefined }), /fr: needs subject and body/);
  assert.throws(() => checkAnnouncement({ ...MSG, en: { subject: 'a\nb', body: '<b>x</b> {name}' } }),
    (e) => /one line/.test(e.message) && /plain text/.test(e.message) && /placeholders/.test(e.message));
});

test('announcements: footer with the row\'s own leave link and one-click headers', () => {
  const { config } = loadConfig(baseEnv({ UNSUBSCRIBE_MAILTO: 'leave@example.org' }));
  const m = composeAnnouncement({ row: ROW, msg: MSG, copy: loadCopy(null).copy, config, unsubscribeMailto: config.unsubscribeMailto });
  assert.equal(m.to, 'ana@example.es');
  assert.equal(m.subject, 'Ya se puede pedir ANet Card');
  assert.match(m.text, /^Los pedidos están abiertos\.\n\n-- \nRecibes este correo porque te uniste a la lista de espera de ANet Card el 24 de diciembre de 2026\./);
  assert.ok(m.text.includes(ROW.leave_url));
  assert.match(m.text, /Example Card Ltd\n1 Example Road/);
  assert.equal(m.headers['List-Unsubscribe'], `<${ROW.leave_url}>, <mailto:leave@example.org?subject=unsubscribe>`);
  assert.equal(m.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  const zh = composeAnnouncement({ row: { ...ROW, language: 'zh' }, msg: MSG, copy: loadCopy(null).copy, config });
  assert.match(zh.text, /^现在可以订购了。\n\n-- \n收到这封邮件，是因为这个地址于 2026年12月24日加入了 ANet Card 等候名单。/);
  assert.throws(() => composeAnnouncement({ row: { ...ROW, leave_url: '' }, msg: MSG, copy: loadCopy(null).copy, config }), /leave links/);
});

test('send.mjs dry run from a saved export prints the first mail and sends nothing', () => {
  const dir = tmpDir('send');
  fs.writeFileSync(path.join(dir, 'msg.json'), JSON.stringify(MSG));
  fs.writeFileSync(path.join(dir, 'export.json'), JSON.stringify({ rows: [ROW, { ...ROW, email: 'p@example.com', status: 'pending' }] }));
  const r = spawnSync(process.execPath, ['--disable-warning=ExperimentalWarning', SEND, '--message', path.join(dir, 'msg.json'),
    '--export', path.join(dir, 'export.json')], { env: { PATH: process.env.PATH, ...baseEnv({ MAIL_PROVIDER: 'http', MAIL_COPY_DIR: path.join(dir, 'none') }) }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /confirmed: 1; to send: 1 \(en 0, fr 0, es 1, zh 0\)/);
  assert.match(r.stdout, /Dry run/);
  assert.match(r.stdout, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
});

test('send.mjs --send delivers by SMTP, records progress and resumes without sending twice', async () => {
  const { startSmtpSink } = await import('./smtp-sink.mjs');
  const { spawn } = await import('node:child_process');
  const sink = await startSmtpSink();
  const dir = tmpDir('send2');
  try {
    fs.writeFileSync(path.join(dir, 'msg.json'), JSON.stringify(MSG));
    fs.writeFileSync(path.join(dir, 'export.json'), JSON.stringify({ rows: [ROW, { ...ROW, email: 'lea@example.com', language: 'en' }] }));
    const env = { PATH: process.env.PATH, ...baseEnv({ MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(sink.port),
      SMTP_SECURITY: 'none', SMTP_ALLOW_INSECURE: '1', MAIL_COPY_DIR: path.join(dir, 'none') }) };
    const run = () => new Promise((resolve) => {
      const c = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', SEND, '--message', path.join(dir, 'msg.json'),
        '--export', path.join(dir, 'export.json'), '--progress', path.join(dir, 'progress.txt'), '--delay-ms', '0', '--send'], { env });
      let out = '';
      c.stdout.on('data', (d) => { out += d; });
      c.stderr.on('data', (d) => { out += d; });
      c.on('exit', (code) => resolve({ code, out }));
    });
    const first = await run();
    assert.equal(first.code, 0, first.out);
    assert.match(first.out, /sent: 2; failed: 0/);
    assert.deepEqual(sink.messages.map((m) => m.to[0]).sort(), ['ana@example.es', 'lea@example.com']);
    assert.match(sink.messages[0].data, /^List-Unsubscribe-Post: List-Unsubscribe=One-Click\r$/m);
    const progress = fs.readFileSync(path.join(dir, 'progress.txt'), 'utf8');
    assert.ok(!progress.includes('@'), 'progress file holds hashes, not addresses');
    const second = await run();
    assert.match(second.out, /to send: 0/);
    assert.equal(sink.messages.length, 2);
  } finally {
    await sink.close();
  }
});
