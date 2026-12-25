import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildMime, encodeWord, quotedPrintable, decodeQuotedPrintable, createMailer, smtpSend, parseAddress } from '../mail.mjs';
import { nodeSmtpSocket } from '../node.mjs';
import { startSmtpSink } from './smtp-sink.mjs';
import { tmpDir } from './helpers.mjs';

const MSG = {
  from: 'ANet Card <list@example.org>',
  to: 'ana@example.es',
  subject: 'Confirma tu dirección para la lista de ANet Card',
  text: 'Línea uno.\n.Una línea que empieza con punto.\n\nhttps://list.example.org/confirm?token=abcDEF_-123456789012345&lang=es\n'
    + 'x'.repeat(200) + '\nfin \n',
  headers: { 'List-Unsubscribe': '<https://list.example.org/leave?token=t&lang=es>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
};

function decodeWords(header) {
  return header.replace(/\r\n /g, '').replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
}

function bodyOf(mime) {
  return decodeQuotedPrintable(mime.split('\r\n\r\n').slice(1).join('\r\n\r\n')).replace(/\r\n/g, '\n');
}

test('MIME: headers, RFC 2047 subject, quoted-printable body that round-trips, line lengths', () => {
  const mime = buildMime(MSG, { date: new Date(Date.UTC(2026, 11, 24, 10, 0, 0)) });
  const [head] = mime.split('\r\n\r\n');
  assert.match(head, /^From: ANet Card <list@example\.org>$/m);
  assert.match(head, /^To: ana@example\.es$/m);
  assert.match(head, /^Date: Thu, 24 Dec 2026 10:00:00 \+0000$/m);
  assert.match(head, /^Message-ID: <[0-9a-f]{24}@example\.org>$/m);
  assert.match(head, /^Content-Transfer-Encoding: quoted-printable$/m);
  assert.match(head, /^List-Unsubscribe-Post: List-Unsubscribe=One-Click$/m);
  const subject = /^Subject: (.*(?:\r\n .*)*)/m.exec(head)[1];
  assert.equal(decodeWords(subject), MSG.subject);
  for (const line of mime.split('\r\n')) assert.ok(line.length <= 78, `line too long: ${line.length}`);
  assert.ok(!/[^\r]\n/.test(mime), 'CRLF line ends only');
  assert.equal(bodyOf(mime), MSG.text.replace(/\r\n/g, '\n'));
});

test('MIME: encodeWord splits long non-ASCII text on character boundaries', () => {
  const s = 'Política de privacidad — ¿qué guardamos? '.repeat(4);
  const enc = encodeWord(s);
  assert.ok(enc.split('\r\n ').every((w) => w.length <= 75));
  assert.equal(decodeWords(enc), s);
  assert.equal(encodeWord('plain ascii'), 'plain ascii');
  assert.equal(decodeQuotedPrintable(quotedPrintable('trailing space \n= sign')), 'trailing space \r\n= sign');
});

test('MIME: header injection and reserved headers are refused', () => {
  assert.throws(() => buildMime({ ...MSG, to: 'a@example.com\r\nBcc: b@example.com' }), /line break/);
  assert.throws(() => buildMime({ ...MSG, subject: 'Hi\nBcc: x@example.com' }), /line break/);
  assert.throws(() => buildMime({ ...MSG, headers: { 'X-A': 'ok\r\nBcc: x@example.com' } }), /line break/);
  assert.throws(() => buildMime({ ...MSG, headers: { Bcc: 'x@example.com' } }), /may not be set/);
  assert.throws(() => buildMime({ ...MSG, to: 'not an address' }), /not a mail address/);
  assert.deepEqual(parseAddress('"Card, Ltd" <a@example.org>'), { name: 'Card, Ltd', address: 'a@example.org' });
  assert.match(buildMime({ ...MSG, from: 'Card, Ltd <a@example.org>' }), /^From: "Card, Ltd" <a@example\.org>$/m);
  assert.match(buildMime({ ...MSG, from: 'Carte ANet Société <a@example.org>' }), /^From: =\?UTF-8\?B\?.+\?= <a@example\.org>$/m);
});

test('SMTP: plain submission to a local sink with AUTH PLAIN and dot-stuffing', async () => {
  const sink = await startSmtpSink({ users: { list: 'pw' } });
  try {
    await smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'none', allowInsecure: true,
      user: 'list', pass: 'pw' }, MSG);
    assert.equal(sink.messages.length, 1);
    const m = sink.messages[0];
    assert.equal(m.from, 'list@example.org');
    assert.deepEqual(m.to, ['ana@example.es']);
    assert.equal(m.authed, 'list');
    assert.equal(bodyOf(m.data), MSG.text.replace(/\r\n/g, '\n'));
    assert.match(sink.transcripts[0].join('\n'), /C: QUIT/);
  } finally {
    await sink.close();
  }
});

test('SMTP: refuses to run without TLS unless allowed, reports refusals without echoing the address', async () => {
  await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: 1, security: 'none' }, MSG), /without TLS is refused/);
  const sink = await startSmtpSink({ users: { list: 'pw' }, rejectRcpt: /ana@/ });
  try {
    await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'none', allowInsecure: true,
      user: 'list', pass: 'wrong' }, MSG), /SMTP AUTH refused: 535/);
    await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'none', allowInsecure: true,
      user: 'list', pass: 'pw' }, MSG), (e) => /SMTP RCPT refused: 550/.test(e.message) && !e.message.includes('ana@'));
    // STARTTLS mode against a server that does not offer it must fail rather than fall back to plain text.
    await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'starttls',
      user: 'list', pass: 'pw' }, MSG), /does not offer STARTTLS/);
  } finally {
    await sink.close();
  }
});

function makeCert() {
  const dir = tmpDir('cert');
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'key.pem'),
    '-out', path.join(dir, 'cert.pem'), '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'],
  { encoding: 'utf8' });
  if (r.status !== 0) return null;
  return { key: fs.readFileSync(path.join(dir, 'key.pem')), cert: fs.readFileSync(path.join(dir, 'cert.pem')) };
}

const cert = makeCert();

test('SMTP: STARTTLS on 587-style submission with certificate check and AUTH LOGIN', { skip: !cert && 'openssl not available' }, async () => {
  const sink = await startSmtpSink({ ...cert, offerStartTls: true, users: { list: 'pw' }, authMethods: 'LOGIN' });
  try {
    await smtpSend(nodeSmtpSocket({ ca: cert.cert }), { host: '127.0.0.1', port: sink.port, security: 'starttls',
      user: 'list', pass: 'pw' }, MSG);
    assert.equal(sink.messages.length, 1);
    assert.equal(sink.messages[0].secure, true);
    const t = sink.transcripts[0].join('\n');
    assert.ok(t.indexOf('C: STARTTLS') < t.indexOf('C: AUTH LOGIN'), 'credentials only after TLS');
    // Without the CA the self-signed certificate is refused.
    await assert.rejects(smtpSend(nodeSmtpSocket(), { host: '127.0.0.1', port: sink.port, security: 'starttls',
      user: 'list', pass: 'pw' }, MSG), /certificate/i);
  } finally {
    await sink.close();
  }
});

test('SMTP: implicit TLS on 465-style submission', { skip: !cert && 'openssl not available' }, async () => {
  const sink = await startSmtpSink({ ...cert, implicitTls: true, users: { list: 'pw' } });
  try {
    const mailer = createMailer({ MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PORT: String(sink.port), SMTP_SECURITY: 'tls',
      SMTP_USER: 'list', SMTP_PASS: 'pw' }, { smtpSocket: nodeSmtpSocket({ ca: cert.cert }) });
    await mailer.send(MSG);
    assert.equal(sink.messages.length, 1);
    assert.equal(sink.messages[0].secure, true);
  } finally {
    await sink.close();
  }
});

function fakeFetch(status = 202) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return new Response('{"id":"x","echo":"ana@example.es"}', { status });
  };
  return { fn, calls };
}

test('HTTP mail API (generic, Resend-shaped JSON)', async () => {
  const f = fakeFetch();
  const m = createMailer({ MAIL_PROVIDER: 'http', MAIL_API_URL: 'https://mail.example/emails', MAIL_API_KEY: 'k' }, { fetch: f.fn });
  await m.send({ ...MSG, replyTo: 'help@example.org' });
  assert.equal(f.calls[0].url, 'https://mail.example/emails');
  assert.equal(f.calls[0].init.headers.authorization, 'Bearer k');
  const body = JSON.parse(f.calls[0].init.body);
  assert.deepEqual(Object.keys(body).sort(), ['from', 'headers', 'reply_to', 'subject', 'text', 'to']);
  assert.deepEqual(body.to, ['ana@example.es']);
  assert.equal(body.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.ok(!('html' in body));
  const bad = fakeFetch(422);
  const m2 = createMailer({ MAIL_PROVIDER: 'http', MAIL_API_URL: 'https://mail.example/emails', MAIL_API_KEY: 'k' }, { fetch: bad.fn });
  await assert.rejects(m2.send(MSG), (e) => e.message === 'mail API answered HTTP 422');
});

test('Postmark and Mailgun presets switch tracking off', async () => {
  const p = fakeFetch(200);
  await createMailer({ MAIL_PROVIDER: 'postmark', MAIL_API_KEY: 'pk' }, { fetch: p.fn }).send(MSG);
  const pb = JSON.parse(p.calls[0].init.body);
  assert.equal(p.calls[0].url, 'https://api.postmarkapp.com/email');
  assert.equal(pb.TrackOpens, false);
  assert.equal(pb.TrackLinks, 'None');
  assert.equal(pb.TextBody, MSG.text);
  assert.ok(!('HtmlBody' in pb));
  assert.deepEqual(pb.Headers.map((h) => h.Name), ['List-Unsubscribe', 'List-Unsubscribe-Post']);
  const g = fakeFetch(200);
  await createMailer({ MAIL_PROVIDER: 'mailgun', MAIL_API_KEY: 'gk', MAILGUN_DOMAIN: 'mg.example.org',
    MAIL_API_URL: 'https://api.eu.mailgun.net' }, { fetch: g.fn }).send(MSG);
  assert.equal(g.calls[0].url, 'https://api.eu.mailgun.net/v3/mg.example.org/messages');
  const form = new URLSearchParams(g.calls[0].init.body);
  assert.equal(form.get('o:tracking'), 'no');
  assert.equal(form.get('o:tracking-opens'), 'no');
  assert.equal(form.get('o:tracking-clicks'), 'no');
  assert.equal(form.get('h:List-Unsubscribe-Post'), 'List-Unsubscribe=One-Click');
  assert.equal(form.get('html'), null);
});

test('createMailer explains missing settings', () => {
  assert.throws(() => createMailer({}), /MAIL_PROVIDER must be/);
  assert.throws(() => createMailer({ MAIL_PROVIDER: 'http' }), /MAIL_API_URL and MAIL_API_KEY/);
  assert.throws(() => createMailer({ MAIL_PROVIDER: 'smtp', SMTP_HOST: 'x' }), /not available on this platform/);
  assert.throws(() => createMailer({ MAIL_PROVIDER: 'smtp' }, { smtpSocket: () => {} }), /SMTP_HOST/);
  assert.throws(() => createMailer({ MAIL_PROVIDER: 'mailgun', MAIL_API_KEY: 'k' }), /MAILGUN_DOMAIN/);
});
