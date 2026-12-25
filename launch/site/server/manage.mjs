#!/usr/bin/env node
// ANet Card waiting list: everyday commands on the host of the Node variant. Run as root; deploy/setup.sh installs it
// as "anet-list".
//
//   anet-list status              does the service run, how many addresses, what went wrong in the last week
//   anet-list mail                asks for the mailbox and its key, sends a test mail, saves both, starts the service
//   anet-list mail --stdin        the same from standard input: address, key and, if wanted, the sender's name, one per line
//   anet-list preview ADDRESS [en|fr|es|zh]
//                                 sends the thank-you mail to one address, exactly as people get it; its links lead to the real
//                                 pages, but nothing is written to the list, whatever is pressed there
//   anet-list export [csv|json]   the confirmed addresses, to standard output
//   anet-list erase ADDRESS       deletes one address with its consent record
//
// Options of "mail": --host=smtp.exmail.qq.com --port=465 --security=tls|starttls (default: by the port), --to=<address of
// the test mail, default: the mailbox itself>.
// The key is never shown, logged or passed as an argument. Settings: /etc/anet-list.env (ANET_LIST_ENV names another file)
// and site.env beside this folder, which deploy/publish.sh writes.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { execFileSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createMailer } from './mail.mjs';
import { loadConfig, thanksMessage, linkUrl, LANGS, PREVIEW_TOKEN } from './core.mjs';
import { loadCopy, loadPictures, nodeSmtpSocket, tlsOptionsFromEnv } from './node.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SECRETS = process.env.ANET_LIST_ENV || '/etc/anet-list.env';
const SITE = process.env.ANET_LIST_SITE_ENV || path.join(HERE, '..', 'site.env');
const UNIT = 'anet-list';
const ADDRESS = /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/;

function settings() {
  const read = (f) => (fs.existsSync(f) ? parseEnv(fs.readFileSync(f, 'utf8')) : {});
  return { ...read(SITE), ...read(SECRETS) };
}

/** One line KEY=value as node --env-file reads it back; quotes are chosen so that the value needs no escapes. */
export function envLine(key, value) {
  const v = String(value);
  if (/[\r\n]/.test(v)) throw new Error(`${key} must be one line`);
  if (/^[A-Za-z0-9_@%+=:,./-]*$/.test(v)) return `${key}=${v}`;
  const quote = ["'", '"', '`'].find((q) => !v.includes(q));
  if (!quote) throw new Error(`${key} contains all three kinds of quotes`);
  return `${key}=${quote}${v}${quote}`;
}

/** Puts values into the text of a settings file: a key that is there is replaced in its place, a new one goes to the end. */
export function withSettings(text, values) {
  const lines = text.replace(/\n*$/, '').split('\n');
  for (const [key, value] of Object.entries(values)) {
    const at = lines.findIndex((l) => new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`).test(l));
    if (at < 0) lines.push(envLine(key, value));
    else lines[at] = envLine(key, value);
  }
  return `${lines.join('\n').replace(/^\n+/, '')}\n`;
}

function save(values) {
  const now = fs.statSync(SECRETS);
  const tmp = `${SECRETS}.new`;
  fs.rmSync(tmp, { force: true });
  fs.writeFileSync(tmp, withSettings(fs.readFileSync(SECRETS, 'utf8'), values), { mode: 0o400 });
  fs.chownSync(tmp, now.uid, now.gid);
  fs.renameSync(tmp, SECRETS);
}

function ask(question, hidden = false) {
  return new Promise((resolve, reject) => {
    let muted = false;
    const output = new Writable({ write(chunk, encoding, done) { if (!muted) process.stdout.write(chunk, encoding); done(); } });
    const rl = readline.createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
    let answered = false;
    rl.question(question, (answer) => { answered = true; rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
    rl.on('close', () => { if (!answered) reject(new Error('stopped, nothing was saved')); });
    muted = hidden;
  });
}

const HINTS = [
  [/AUTH.*535|535/, 'The mailbox or its key was refused. Use the key for mail programs (Tencent: 客户端授权码), not the password of the web mail, and check that the IMAP/SMTP service of this mailbox is on.'],
  [/ENOTFOUND|EAI_AGAIN/, 'The name of the mail server cannot be resolved.'],
  [/timeout|ECONNREFUSED|closed/i, 'The mail server did not answer. Is the outgoing port open on this host?'],
  [/MAIL refused|RCPT refused|DATA refused/, 'The server accepted the key but not the mail: the sender must be the mailbox itself, and the daily limit must not be used up.'],
];

/** The reason of a refusal without the key, and what to do about it. */
function why(e, key) {
  const reason = String(e.message).split(key || '\0').join('[key]');
  const hint = HINTS.find(([re]) => re.test(reason));
  return `(${reason})${hint ? `\n${hint[1]}` : ''}`;
}

/** The transport of the service, with the settings of the service. */
function mailer(env) {
  const all = { ...process.env, ...env };
  return createMailer(all, { smtpSocket: nodeSmtpSocket(tlsOptionsFromEnv(all)) });
}

async function mail(options) {
  let address; let key; let name;
  if (options.stdin) {
    [address = '', key = '', name = ''] = fs.readFileSync(0, 'utf8').split('\n').map((s) => s.trim());
  } else {
    if (!process.stdin.isTTY) throw new Error('needs a terminal (ssh -t), or --stdin');
    address = await ask('Mailbox (complete address): ');
    key = await ask('Its key for mail programs (not shown): ', true);
    name = await ask('Name of the sender [ANet Card]: ');
  }
  if (!ADDRESS.test(address)) throw new Error('that is not a complete mail address');
  if (!key) throw new Error('the key is empty');
  name ||= 'ANet Card';
  const port = options.port || '465';
  const values = { // the security is written every time: one that a former mailbox left behind would stop the service
    MAIL_PROVIDER: 'smtp', SMTP_HOST: options.host || 'smtp.exmail.qq.com', SMTP_PORT: port,
    SMTP_SECURITY: options.security || (port === '465' ? 'tls' : 'starttls'),
    SMTP_USER: address, SMTP_PASS: key, MAIL_FROM: `${name} <${address}>`,
  };
  const to = options.to || address;
  const text = 'This is the test mail of the ANet Card waiting list. The mailbox and its key work; the service can send.\n';
  process.stdout.write(`Sending a test mail to ${to} ...\n`);
  try {
    await mailer({ ...settings(), ...values })
      .send({ from: values.MAIL_FROM, to, subject: 'ANet Card waiting list: test', text, headers: { 'Auto-Submitted': 'auto-generated' } });
  } catch (e) {
    throw new Error(`the test mail was not accepted; nothing was saved ${why(e, key)}`);
  }
  save(values);
  process.stdout.write(`Accepted. Saved in ${SECRETS}.\n`);
  if (options['no-start']) return;
  execFileSync('systemctl', ['enable', '--quiet', UNIT]);
  execFileSync('systemctl', ['restart', UNIT]);
  for (let i = 0; i < 20; i++) {
    if (await healthy()) { process.stdout.write('The service is running.\n'); return; }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`the service does not answer: journalctl -u ${UNIT} -n 20`);
}

async function preview(to = '', lang = 'en') {
  if (!ADDRESS.test(to) || !LANGS.includes(lang)) throw new Error(`usage: anet-list preview ADDRESS [${LANGS.join('|')}]`);
  const env = settings();
  if (env.MAIL_PROVIDER === 'smtp' && !env.SMTP_PASS) throw new Error('no mailbox yet: anet-list mail');
  const { config, problems } = loadConfig(env);
  if (problems.length) throw new Error(`configuration:\n  - ${problems.join('\n  - ')}`);
  const { copy } = loadCopy(env.MAIL_COPY_DIR || undefined);
  const link = (page) => linkUrl(config, page, { token: PREVIEW_TOKEN, lang });
  const message = thanksMessage({ config, copy, pictures: loadPictures(), lang, to, confirmUrl: link('confirm'), leaveUrl: link('leave') });
  try {
    await mailer(env).send(message);
  } catch (e) {
    throw new Error(`the mail was not accepted ${why(e, env.SMTP_PASS)}`);
  }
  console.log(`Sent to ${to}: "${message.subject}". Its links change nothing.`);
}

function local(env, name) {
  const prefix = env.PUBLIC_URL ? new URL(env.PUBLIC_URL).pathname : '/';
  return `http://127.0.0.1:${env.PORT || 8787}${prefix}${name}`;
}

async function healthy(env = settings()) {
  try {
    const r = await fetch(local(env, 'health'), { signal: AbortSignal.timeout(2000) });
    return r.ok && (await r.json()).ok === true;
  } catch {
    return false;
  }
}

async function status() {
  const env = settings();
  const up = await healthy(env);
  console.log(`service    ${up ? 'running' : 'NOT RUNNING'}`);
  console.log(`page       ${env.SITE_URL || 'not set'}`);
  console.log(`mail       ${env.SMTP_PASS ? `${env.MAIL_FROM} through ${env.SMTP_HOST}` : 'no mailbox yet: anet-list mail'}`);
  if (env.DB_PATH && fs.existsSync(env.DB_PATH)) {
    const db = new DatabaseSync(env.DB_PATH, { readOnly: true });
    const n = Object.fromEntries(db.prepare('SELECT status, COUNT(*) AS n FROM subscribers GROUP BY status').all().map((r) => [r.status, r.n]));
    console.log(`addresses  ${n.confirmed || 0} confirmed, ${n.pending || 0} waiting for the confirmation`);
    const week = db.prepare(`SELECT date(confirmed_at / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM subscribers
      WHERE status = 'confirmed' AND confirmed_at > ? GROUP BY day ORDER BY day`).all(Date.now() - 7 * 86_400_000);
    if (week.length) console.log(`last week  ${week.map((r) => `${r.day}: ${r.n}`).join(', ')}`);
    db.close();
  }
  try {
    const log = execFileSync('journalctl', ['-u', UNIT, '-p', 'warning', '--since', '-7d', '-n', '8', '-o', 'cat', '--no-pager'], { encoding: 'utf8' }).trim();
    if (log && !/^-- No entries --$/.test(log)) console.log(`warnings of the last week (the newest eight):\n${log}`);
  } catch { /* no journal on this host */ }
  if (!up) process.exitCode = 1;
}

async function exportList(format = 'csv') {
  if (!['csv', 'json'].includes(format)) throw new Error('csv or json');
  const env = settings();
  const r = await fetch(`${local(env, 'export')}?format=${format}`, { headers: { authorization: `Bearer ${env.EXPORT_SECRET}` } });
  if (!r.ok) throw new Error(`export refused: ${r.status}`);
  process.stdout.write(await r.text());
}

async function erase(email) {
  if (!email) throw new Error('usage: anet-list erase ADDRESS');
  const env = settings();
  const r = await fetch(local(env, 'erase'), {
    method: 'POST', headers: { authorization: `Bearer ${env.EXPORT_SECRET}`, 'content-type': 'application/json' }, body: JSON.stringify({ email }),
  });
  if (!r.ok) throw new Error(`refused: ${r.status}`);
  console.log(await r.text());
}

async function main(argv) {
  const options = Object.fromEntries(argv.filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.length ? v.join('=') : true]; }));
  const [command = 'status', arg, more] = argv.filter((a) => !a.startsWith('--'));
  if (command === 'status') return status();
  if (command === 'mail') return mail(options);
  if (command === 'preview') return preview(arg, more);
  if (command === 'export') return exportList(arg);
  if (command === 'erase') return erase(arg);
  throw new Error(`unknown command "${command}" (status, mail, preview, export, erase)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
