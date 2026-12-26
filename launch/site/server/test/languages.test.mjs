// The languages: the service speaks those of the page, and what is particular about Chinese.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { LANGS, COLOURS, formatDate, loadConfig } from '../core.mjs';
import { loadCopy, loadPictures, openDatabase } from '../node.mjs';
import { LANGUAGE } from '../mail/template.mjs';
import { makeApp, joinBody, links, baseEnv, tmpDir, ORIGIN, T0 } from './helpers.mjs';
import { readMail } from './mime.mjs';

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const table = path.join(SITE, 'src', 'languages.mjs');

test('the languages are those of the page, and each has its letters, its copy and its date', { skip: fs.existsSync(table) ? false : 'the page is not there' }, async () => {
  const { ORDER } = await import(table);
  assert.deepEqual(LANGS, ORDER);
  assert.deepEqual(Object.keys(LANGUAGE), LANGS);
  for (const lang of LANGS) assert.ok(fs.existsSync(path.join(SITE, 'src', 'copy', `mail-${lang}.json`)), lang);
  assert.deepEqual(LANGS.map((lang) => formatDate(Date.UTC(2026, 11, 5), lang)), ['December 5, 2026', '5 décembre 2026', '5 de diciembre de 2026', '2026年12月5日']);
});

test('a sign-up on the Chinese page: mail, picture, link pages and result pages are Chinese', async () => {
  const app = makeApp();
  const r = await app.call('POST', '/join', { json: false, headers: { ...ORIGIN, accept: 'text/html' },
    body: new URLSearchParams({ email: 'lea@qq.com', language: 'zh', consent: 'yes', consent_version: '2026-12-24', source: '/card/zh/' }) });
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'https://example.org/card/zh/list/check-mail/');
  await app.flush();
  const msg = app.mailer.outbox[0];
  const { text, html, pictures, headers } = readMail(msg.mime);
  assert.equal(msg.subject, '谢谢加入 ANet Card 等候名单');
  assert.match(msg.mime, /^Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=\r?$/m);
  assert.equal(headers['content-language'], 'zh');
  assert.match(text, /^谢谢加入等候名单。\n\n[\s\S]+\n\n确认邮箱地址：\nhttps:\/\/list\.example\.org\/confirm\?/);
  assert.match(html, /<html lang="zh-CN"/);
  assert.doesNotMatch(html, /letter-spacing/, 'no tracking between characters');
  const picture = loadPictures().zh;
  assert.ok(pictures[0].bytes.equals(Buffer.from(picture.data)), 'the display in the picture speaks Chinese');
  const { confirm, leave } = links(msg);
  const page = await (await app.call('GET', confirm, { json: false })).text();
  assert.match(page, /<html lang="en">[\s\S]*<img src="https:\/\/list\.example\.org\/card\.jpg"[\s\S]*href="https:\/\/example\.org\/card\/zh\/privacy\/"/);
  const served = await app.call('GET', '/card-zh.jpg', { json: false });
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/jpeg');
  assert.ok(Buffer.from(await served.arrayBuffer()).equals(Buffer.from(picture.data)));
  assert.equal((await app.call('POST', '/card-zh.jpg', { json: false })).status, 405);
  assert.equal((await app.call('GET', '/card-xx.jpg', { json: false })).status, 404);
  const c = await app.press(confirm, { json: false });
  assert.equal(c.headers.get('location'), 'https://example.org/card/zh/list/confirmed/');
  const l = await app.press(leave, { json: false });
  assert.equal(l.headers.get('location'), 'https://example.org/card/zh/list/left/');
});

test('Chinese characters stay whole on their way: subject, sender and long lines', async () => {
  const { copy } = loadCopy();
  const app = makeApp({ MAIL_FROM: 'ANet Card 等候名单 <list@example.org>' }, { copy });
  await app.call('POST', '/join', { body: joinBody({ language: 'zh' }), headers: ORIGIN });
  await app.flush();
  const { mime } = app.mailer.outbox[0];
  assert.ok(mime.split('\r\n').every((line) => line.length <= 78 || /^List-|^ <|^Content-Type/.test(line)), 'no line is longer than a mail server likes');
  for (const [, word] of mime.matchAll(/=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=/g)) {
    assert.doesNotMatch(Buffer.from(word, 'base64').toString('utf8'), /\ufffd/, 'an encoded word ends between two characters');
  }
  assert.doesNotMatch(readMail(mime).text, /\ufffd/);
});

test('a list begun with three languages takes the fourth, and nobody on it is lost', async () => {
  const file = path.join(tmpDir('languages'), 'list.sqlite');
  const schema = fs.readFileSync(path.join(SITE, 'server', 'schema.sql'), 'utf8');
  const before = schema.replace(/language        TEXT    NOT NULL,[^\n]*/, "language        TEXT    NOT NULL CHECK (language IN ('en', 'fr', 'es')),");
  assert.notEqual(before, schema);
  const old = new DatabaseSync(file);
  old.exec(before);
  // the present software wrote these: one confirmed, one pending with its link, one that has left
  const add = old.prepare('INSERT INTO subscribers (id, email_hash, email, status, language, colour, consent_version, source, joined_at, confirmed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  add.run(3, 'h3', 'lea@example.com', 'confirmed', 'fr', null, '2026-12-24', '/card/fr/', T0, T0 + 1);
  add.run(7, 'h7', 'ana@example.es', 'pending', 'es', 'cream', '2026-12-24', '/card/es/', T0, null);
  old.exec("INSERT INTO tokens (hash, subscriber_id, purpose, created_at, expires_at) VALUES ('t7', 7, 'confirm', 1, 2)");
  assert.throws(() => add.run(8, 'h8', 'li@example.com', 'pending', 'zh', null, 'x', null, T0, null), /CHECK/);
  const rows = old.prepare('SELECT * FROM subscribers ORDER BY id').all();
  old.close();
  for (const again of [false, true]) {
    const db = openDatabase(file);
    assert.deepEqual(db.all('SELECT * FROM subscribers WHERE id < 8 ORDER BY id'), rows, again ? 'the second start changes nothing' : 'every row as it was');
    assert.equal(db.get("SELECT COUNT(*) n FROM sqlite_master WHERE type = 'index' AND name = 'subscribers_status_joined'").n, 1);
    assert.equal(db.get('SELECT subscriber_id s FROM tokens').s, 7);
    if (!again) db.run('INSERT INTO subscribers (id, email_hash, email, status, language, consent_version, joined_at) VALUES (8, ?, ?, ?, ?, ?, ?)', ['h8', 'li@example.com', 'pending', 'zh', 'x', T0]);
    else assert.equal(db.get('SELECT language l FROM subscribers WHERE id = 8').l, 'zh');
    assert.throws(() => db.run("INSERT INTO subscribers (email_hash, email, status, language, consent_version, joined_at) VALUES ('h3', 'x', 'pending', 'en', 'x', 1)"), /UNIQUE/, 'one row per address, still');
    db.close();
  }
});

test('the service knows every look that the page offers', async () => {
  const page = await import('../../src/template/page.mjs');
  for (const look of Object.keys(page.LOOKS)) assert.ok(COLOURS.includes(look), look);
  const app = makeApp();
  await app.call('POST', '/join', { body: joinBody({ colour: 'obsidian' }), headers: ORIGIN });
  await app.flush();
  assert.equal(app.db.get('SELECT colour FROM subscribers').colour, 'obsidian');
});

test('the large mailbox providers of China have the higher limit', async () => {
  const { config } = loadConfig(baseEnv());
  for (const domain of ['qq.com', 'foxmail.com', '163.com', '126.com', '139.com', 'sina.com', 'aliyun.com']) assert.ok(config.largeDomains.has(domain), domain);
});
