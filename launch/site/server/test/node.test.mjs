// node.mjs in process: which client address is used behind a proxy, and the answers the Node layer gives itself
// (methods the Fetch API refuses, request targets that do not parse, oversized bodies).
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { serve, clientIp, openDatabase } from '../node.mjs';
import { createMailer } from '../mail.mjs';
import { createService, loadConfig } from '../core.mjs';
import { loadCopy, loadPictures } from '../node.mjs';
import { baseEnv, joinBody, tmpDir, links } from './helpers.mjs';

function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function start(extra = {}) {
  const port = await freePort();
  const env = baseEnv({ ALLOW_HTTP: '1', HOST: '127.0.0.1', PORT: String(port), PUBLIC_URL: `http://127.0.0.1:${port}/`,
    LOG_LEVEL: 'silent', ...extra });
  const logs = [];
  const s = serve(env, { db: openDatabase(':memory:'), mailer: createMailer(env), copy: loadCopy(null).copy,
    log: (level, event) => logs.push({ level, event }) });
  await s.ready;
  return { ...s, base: `http://127.0.0.1:${port}`, port, logs };
}

const join = (base, headers = {}, i = 0) => fetch(`${base}/join`, {
  method: 'POST',
  headers: { origin: 'https://example.org', 'content-type': 'application/json', accept: 'application/json', ...headers },
  body: JSON.stringify(joinBody({ email: `p${i}@d${i}.example` })),
});

/** Sends raw bytes and returns the status line and headers of the answer. */
function raw(port, text) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, '127.0.0.1', () => sock.write(text));
    let buf = '';
    sock.on('data', (d) => { buf += d; });
    sock.on('end', () => resolve(buf));
    sock.on('error', reject);
    setTimeout(() => { sock.destroy(); resolve(buf); }, 2000);
  });
}

test('clientIp: only the right-most entry of the configured header, never X-Real-IP from the client', () => {
  const req = (headers) => ({ headers, socket: { remoteAddress: '127.0.0.1' } });
  const on = { TRUST_PROXY: '1' };
  assert.equal(clientIp(req({ 'x-real-ip': '6.6.6.6' }), on), '127.0.0.1', 'X-Real-IP from the client is ignored');
  assert.equal(clientIp(req({ 'x-real-ip': '6.6.6.6', 'x-forwarded-for': '6.6.6.6, 198.51.100.7' }), on), '198.51.100.7');
  assert.equal(clientIp(req({ 'x-forwarded-for': '198.51.100.7' }), {}), '127.0.0.1', 'without TRUST_PROXY no header counts');
  const named = { TRUST_PROXY: '1', TRUST_PROXY_HEADER: 'X-Real-IP' };
  assert.equal(clientIp(req({ 'x-real-ip': '198.51.100.8', 'x-forwarded-for': '6.6.6.6' }), named), '198.51.100.8');
});

test('behind a pass-through proxy a client cannot pick its own address with X-Real-IP (reviewer a1)', async () => {
  const s = await start({ TRUST_PROXY: '1' });
  try {
    const statuses = [];
    for (let i = 0; i < 12; i++) {
      // What Caddy forwards: the client's own X-Real-IP untouched, and X-Forwarded-For set to the client's address.
      statuses.push((await join(s.base, { 'x-real-ip': `10.0.${i}.1`, 'x-forwarded-for': `6.6.6.${i}, 203.0.113.5` }, i)).status);
    }
    assert.deepEqual(statuses, [...Array(10).fill(202), 429, 429]);
    // Another client (another right-most entry) is not affected.
    assert.equal((await join(s.base, { 'x-forwarded-for': '203.0.113.6' }, 50)).status, 202);
  } finally {
    await s.close();
  }
});

test('TRUST_PROXY_HEADER names a header that the proxy overwrites', async () => {
  const s = await start({ TRUST_PROXY: '1', TRUST_PROXY_HEADER: 'X-Real-IP' });
  try {
    for (let i = 0; i < 10; i++) assert.equal((await join(s.base, { 'x-real-ip': '198.51.100.20' }, i)).status, 202);
    assert.equal((await join(s.base, { 'x-real-ip': '198.51.100.20' }, 10)).status, 429);
    assert.equal((await join(s.base, { 'x-real-ip': '198.51.100.21' }, 11)).status, 202);
  } finally {
    await s.close();
  }
  const port = await freePort();
  assert.throws(() => serve(baseEnv({ ALLOW_HTTP: '1', PORT: String(port), TRUST_PROXY_HEADER: 'X Real: IP' }),
    { db: openDatabase(':memory:') }), /TRUST_PROXY_HEADER must be a header name/);
});

test('TRACE, a target that does not parse, and an oversized body get plain answers with the security headers', async () => {
  const s = await start();
  try {
    const trace = await raw(s.port, 'TRACE /join HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
    assert.match(trace, /^HTTP\/1\.1 405 /);
    assert.match(trace, /\r\nallow: GET, HEAD, POST, OPTIONS\r\n/i);
    assert.match(trace, /\r\ncontent-security-policy: default-src 'none'; frame-ancestors 'none'\r\n/i);
    assert.match(trace, /\r\nx-content-type-options: nosniff\r\n/i);
    const bad = await raw(s.port, 'GET http://[x/ HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n');
    assert.match(bad, /^HTTP\/1\.1 400 /);
    assert.match(bad, /\r\ncache-control: no-store\r\n/i);
    const big = await fetch(`${s.base}/join`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pad: 'x'.repeat(40000) }) }).catch(() => null);
    if (big) {
      assert.equal(big.status, 413);
      assert.equal(big.headers.get('x-content-type-options'), 'nosniff');
    }
    assert.ok(!s.logs.some((l) => l.level === 'error'), JSON.stringify(s.logs));
    assert.ok(s.logs.some((l) => l.event === 'node.method_refused'));
    assert.ok(s.logs.some((l) => l.event === 'node.bad_target'));
  } finally {
    await s.close();
  }
});

test('SQLite file: an address that left, or was erased, is in neither the database nor its WAL while open (reviewer a12)', async () => {
  const dir = tmpDir('wal');
  const file = path.join(dir, 'list.sqlite');
  const db = openDatabase(file);
  const env = baseEnv();
  const { config } = loadConfig(env);
  const mailer = createMailer(env);
  const deferred = [];
  const service = createService({ db, mailer, config, copy: loadCopy(null).copy, pictures: loadPictures() });
  const call = (method, url, init = {}) => service.handle(new Request(new URL(url, 'https://list.example.org/'), { method, ...init }),
    { ip: '198.51.100.3', defer: (p) => deferred.push(p) });
  const bytes = () => ['list.sqlite', 'list.sqlite-wal'].filter((f) => fs.existsSync(path.join(dir, f)))
    .map((f) => fs.readFileSync(path.join(dir, f)).toString('latin1')).join('');
  try {
    for (const email of ['walleaves@example.com', 'walerased@example.com']) {
      await call('POST', '/join', { headers: { origin: 'https://example.org', 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(joinBody({ email })) });
      while (deferred.length) await deferred.shift();
    }
    assert.ok(bytes().includes('walleaves@example.com'), 'the check sees addresses on the list');
    const { confirm, leave } = links(mailer.outbox[0]);
    const form = (link) => ({ headers: { origin: 'https://list.example.org', accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded' }, body: `token=${new URL(link).searchParams.get('token')}` });
    assert.equal((await call('POST', '/confirm', form(confirm))).status, 200);
    assert.equal((await call('POST', '/leave', form(leave))).status, 200);
    assert.ok(!bytes().includes('walleaves@example.com'), 'left address still readable');
    await service.erase('walerased@example.com');
    assert.ok(!bytes().includes('walerased@example.com'), 'erased address still readable');
  } finally {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
