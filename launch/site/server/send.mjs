#!/usr/bin/env node
// ANet Card waiting list: sends one announcement (for example "orders are open") to every confirmed address.
// Works for both deployments, because it reads the owner export with fresh leave links:
//
//   node --env-file=/etc/anet-list.env server/send.mjs --message msg.json            dry run: shows the first mail
//   node --env-file=/etc/anet-list.env server/send.mjs --message msg.json --send     sends, one mail at a time
//
// The list comes from GET {PUBLIC_URL}export?format=json&links=1 (EXPORT_SECRET from the environment), or from a
// file saved earlier with --export file.json. msg.json: { "en": { "subject": "...", "body": "..." }, "fr": ..., "es": ..., "zh": ... }.
// Every mail gets the footer from the mail copy (with its own leave link), List-Unsubscribe and List-Unsubscribe-Post.
// --progress file.txt records SHA-256 hashes of the addresses already sent, so an interrupted run can be resumed.

import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createMailer } from './mail.mjs';
import { loadConfig, formatDate, LANGS } from './core.mjs';
import { loadCopy, nodeSmtpSocket } from './node.mjs';

function parseArgs(argv) {
  const out = { send: false, delayMs: 1000 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--send') out.send = true;
    else if (a === '--message') out.message = argv[++i];
    else if (a === '--export') out.export = argv[++i];
    else if (a === '--progress') out.progress = argv[++i];
    else if (a === '--delay-ms') out.delayMs = Number(argv[++i]);
    else throw new Error(`unknown argument ${a}`);
  }
  if (!out.message) throw new Error('--message msg.json is required');
  return out;
}

/** Checks the announcement: every language, one-line subjects, plain text, no placeholders. */
export function checkAnnouncement(msg) {
  const problems = [];
  for (const lang of LANGS) {
    const m = msg?.[lang];
    if (!m || typeof m.subject !== 'string' || typeof m.body !== 'string' || !m.subject.trim() || !m.body.trim()) {
      problems.push(`${lang}: needs subject and body`);
      continue;
    }
    if (/[\r\n]/.test(m.subject) || m.subject.length > 120) problems.push(`${lang}: subject must be one line of at most 120 characters`);
    if (/<[a-z!/][^>]*>/i.test(m.body)) problems.push(`${lang}: plain text only`);
    if (/\{[a-z_]+\}/.test(m.body + m.subject)) problems.push(`${lang}: placeholders are not filled in announcements`);
  }
  if (problems.length) throw new Error(`message: ${problems.join('; ')}`);
  return msg;
}

/** Builds the mail for one exported row. */
export function composeAnnouncement({ row, msg, copy, config, unsubscribeMailto }) {
  const lang = LANGS.includes(row.language) ? row.language : 'en';
  if (!row.leave_url) throw new Error('the export has no leave links (use links=1)');
  const footer = copy[lang].footer.replace(/\{([a-z_]+)\}/g, (all, k) => ({
    joined_date: formatDate(Date.parse(row.joined_at), lang), leave_url: row.leave_url, company_name: config.companyName,
    company_address: config.companyAddress, privacy_url: row.privacy_url || '', site: new URL(config.siteUrl).host,
  })[k] ?? all);
  const targets = [`<${row.leave_url}>`];
  if (unsubscribeMailto) targets.push(`<mailto:${unsubscribeMailto}?subject=unsubscribe>`);
  return {
    from: config.mailFrom, replyTo: config.replyTo || undefined, to: row.email,
    subject: msg[lang].subject, text: `${msg[lang].body.replace(/\s+$/, '')}\n\n-- \n${footer}`,
    headers: { 'List-Unsubscribe': targets.join(', '), 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click', 'Content-Language': lang },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = process.env;
  const { config, problems } = loadConfig(env);
  if (problems.length) throw new Error(`configuration:\n  - ${problems.join('\n  - ')}`);
  const msg = checkAnnouncement(JSON.parse(fs.readFileSync(args.message, 'utf8')));
  const { copy } = loadCopy();
  let data;
  if (args.export) {
    data = JSON.parse(fs.readFileSync(args.export, 'utf8'));
  } else {
    if (!config.exportSecret) throw new Error('EXPORT_SECRET is needed to fetch the list (or pass --export file.json)');
    const res = await fetch(new URL('export?format=json&links=1', config.publicUrl), {
      headers: { authorization: `Bearer ${config.exportSecret}` },
    });
    if (!res.ok) throw new Error(`export answered HTTP ${res.status}`);
    data = await res.json();
  }
  const rows = (data.rows || []).filter((r) => r.status === 'confirmed');
  const done = new Set(args.progress && fs.existsSync(args.progress)
    ? fs.readFileSync(args.progress, 'utf8').split('\n').filter(Boolean) : []);
  const hash = (e) => createHash('sha256').update(e).digest('hex');
  const todo = rows.filter((r) => !done.has(hash(r.email)));
  const byLang = Object.fromEntries(LANGS.map((l) => [l, todo.filter((r) => r.language === l).length]));
  console.log(`confirmed: ${rows.length}; to send: ${todo.length} (${LANGS.map((l) => `${l} ${byLang[l]}`).join(', ')})`);
  if (!todo.length) return;
  if (!args.send) {
    const first = composeAnnouncement({ row: todo[0], msg, copy, config, unsubscribeMailto: config.unsubscribeMailto });
    console.log('\nDry run. First mail, as it would be sent:\n');
    console.log(`Subject: ${first.subject}\n${Object.entries(first.headers).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${first.text}`);
    console.log('Add --send to send.');
    return;
  }
  const mailer = createMailer(env, { smtpSocket: nodeSmtpSocket(env.SMTP_CA_FILE ? { ca: fs.readFileSync(env.SMTP_CA_FILE) } : {}) });
  let sent = 0;
  let failed = 0;
  for (const row of todo) {
    try {
      await mailer.send(composeAnnouncement({ row, msg, copy, config, unsubscribeMailto: config.unsubscribeMailto }));
      sent++;
      if (args.progress) fs.appendFileSync(args.progress, `${hash(row.email)}\n`);
    } catch (e) {
      failed++;
      console.error(`failed (${row.language}): ${e.message}`);
    }
    if (args.delayMs > 0) await new Promise((r) => setTimeout(r, args.delayMs));
  }
  console.log(`sent: ${sent}; failed: ${failed}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
