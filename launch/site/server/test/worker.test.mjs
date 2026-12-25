// The Worker entry point, run in Node against a stand-in for the D1 binding (node:sqlite underneath, with D1's
// statement API and its refusal of undefined values). This tests worker.mjs and its D1 adapter; it does not
// replace a run on workerd (see README.md, "Checked so far").
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { baseEnv, joinBody, ORIGIN, SECRET } from './helpers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SERVER = path.join(HERE, '..');

class FakeStatement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }
  bind(...params) {
    for (const p of params) if (p === undefined) throw new Error('D1_TYPE_ERROR: Type \'undefined\' not supported');
    return new FakeStatement(this.db, this.sql, params);
  }
  async first() {
    return this.db.prepare(this.sql).get(...this.params) ?? null;
  }
  async all() {
    return { success: true, results: this.db.prepare(this.sql).all(...this.params), meta: {} };
  }
  async run() {
    const r = this.db.prepare(this.sql).run(...this.params);
    return { success: true, results: [], meta: { changes: Number(r.changes) } };
  }
}

function fakeD1() {
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(SERVER, 'schema.sql'), 'utf8'));
  return {
    raw: db,
    prepare: (sql) => new FakeStatement(db, sql),
    // D1 runs a batch as one transaction.
    batch: async (statements) => {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => ({ success: true, results: db.prepare(s.sql).all(...s.params), meta: {} }));
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
}

test('worker.mjs: join, confirm, one-click leave, export and the scheduled clean-up on a D1 binding', async () => {
  // MAIL_COPY_DIR points at a folder without copy, so the fixtures are bundled and the expected texts are stable.
  const built = spawnSync(process.execPath, [path.join(SERVER, 'build-copy.mjs')], { encoding: 'utf8', cwd: SERVER,
    env: { ...process.env, MAIL_COPY_DIR: path.join(HERE, 'no-copy-here') } });
  assert.equal(built.status, 0, built.stderr);
  assert.ok(fs.existsSync(path.join(SERVER, 'copy.generated.mjs')));
  const worker = (await import('../worker.mjs')).default;

  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    sent.push({ url, body: JSON.parse(init.body) });
    return new Response('{}', { status: 200 });
  };
  try {
    const DB = fakeD1();
    const env = { ...baseEnv({ MAIL_PROVIDER: 'http', MAIL_API_URL: 'https://mail.example/emails', MAIL_API_KEY: 'k' }), DB };
    const waits = [];
    const ctx = { waitUntil: (p) => waits.push(p) };
    const req = (method, url, { body, headers = {} } = {}) => new Request(new URL(url, 'https://list.example.org/'), {
      method, body: body && JSON.stringify(body),
      headers: { accept: 'application/json', 'cf-connecting-ip': '198.51.100.20', ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
    });

    const r = await worker.fetch(req('POST', '/join', { body: joinBody({ language: 'fr' }), headers: ORIGIN }), env, ctx);
    assert.equal(r.status, 202);
    await Promise.all(waits);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].body.subject, 'Merci d’avoir rejoint la liste d’attente ANet Card');
    const [picture] = sent[0].body.attachments;
    assert.ok(sent[0].body.html.includes(`src="cid:${picture.content_id}"`));
    const header = fs.readFileSync(path.join(SERVER, 'mail', 'header.jpg'));
    assert.ok(Buffer.from(picture.content, 'base64').equals(header), 'the picture is in the bundle');
    const confirm = /https:\/\/list\.example\.org\/confirm\?\S+/.exec(sent[0].body.text)[0];
    const leave = /https:\/\/list\.example\.org\/leave\?\S+/.exec(sent[0].body.text)[0];
    assert.equal(sent[0].body.headers['List-Unsubscribe'], `<${leave}>`);

    // Opening the link shows the page with the key; only the post confirms.
    const page = await worker.fetch(req('GET', confirm, { headers: { accept: 'text/html' } }), env, ctx);
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /^text\/html/);
    assert.match(await page.text(), /<button type="submit">Confirmer mon adresse<\/button>/);
    const shown = await worker.fetch(req('GET', '/card.jpg'), env, ctx);
    assert.ok(Buffer.from(await shown.arrayBuffer()).equals(header));
    assert.equal(DB.raw.prepare('SELECT status FROM subscribers').get().status, 'pending');
    const c = await worker.fetch(new Request(confirm, { method: 'POST', body: new URLSearchParams({ token: new URL(confirm).searchParams.get('token') }),
      headers: { accept: 'application/json', origin: 'https://list.example.org', 'cf-connecting-ip': '198.51.100.20' } }), env, ctx);
    assert.deepEqual(await c.json(), { ok: true, state: 'confirmed' });
    assert.deepEqual(DB.raw.prepare('SELECT event FROM consent_log').all().map((r) => r.event), ['confirmed']);

    const e = await worker.fetch(req('GET', '/export?format=csv', { headers: { authorization: `Bearer ${SECRET}` } }), env, ctx);
    assert.equal(e.status, 200);
    assert.match(await e.text(), /^email,status/);

    const l = await worker.fetch(new Request(leave, { method: 'POST', body: 'List-Unsubscribe=One-Click',
      headers: { 'content-type': 'application/x-www-form-urlencoded' } }), env, ctx);
    assert.equal(l.status, 200);
    assert.match(await l.text(), /^Vous n’êtes plus sur la liste d’attente ANet Card/);
    assert.equal(DB.raw.prepare('SELECT COUNT(*) n FROM subscribers').get().n, 0);
    assert.deepEqual(DB.raw.prepare('SELECT event FROM consent_log ORDER BY id').all().map((r) => r.event), ['confirmed', 'left']);

    const swait = [];
    await worker.scheduled({ cron: '17 3 * * *' }, env, { waitUntil: (p) => swait.push(p) });
    const res = await Promise.all(swait);
    assert.equal(typeof res[0].pending, 'number');

    // The network address arrives in CF-Connecting-IP and is stored only as a daily salted hash.
    const dump = JSON.stringify(DB.raw.prepare('SELECT * FROM rate').all());
    assert.ok(!dump.includes('198.51.100.20'));

    const broken = await worker.fetch(req('GET', '/health'), { DB }, ctx);
    assert.equal(broken.status, 503, 'an incomplete configuration answers 503 and says nothing more');
  } finally {
    globalThis.fetch = realFetch;
  }
});
