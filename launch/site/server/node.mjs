#!/usr/bin/env node
// ANet Card waiting list: Node 22 server with node:sqlite.
//
//   node --env-file=/etc/anet-list.env server/node.mjs            serve (default 127.0.0.1:8787)
//   node --env-file=/etc/anet-list.env server/node.mjs check      check configuration, mail copy and pictures, then exit
//   node --env-file=/etc/anet-list.env server/node.mjs cleanup    run the daily clean-up once
//   node --env-file=/etc/anet-list.env server/node.mjs erase ADDR delete one address and its consent record
//
// Configuration comes from the environment only (see README.md). Run it behind a TLS reverse proxy.

import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createService, loadConfig, validateCopy, LANGS, BASE_HEADERS } from './core.mjs';
import { createMailer, buildMime } from './mail.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY = 16 * 1024;
const METHODS = new Set(['GET', 'HEAD', 'POST', 'OPTIONS']);

// Columns added to tables of an earlier schema.sql (CREATE TABLE IF NOT EXISTS does not add them).
const MIGRATIONS = {
  tokens: { language: 'TEXT', colour: 'TEXT', consent_version: 'TEXT', source: 'TEXT', requested_at: 'INTEGER' },
};

// ---------------------------------------------------------------------------------------------------------------

/** Opens (and creates) the SQLite database and returns the storage adapter used by core.mjs. */
export function openDatabase(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  // secure_delete: deleted rows are overwritten with zeros. The write-ahead log would still hold the old pages until
  // a checkpoint, so purge() (after every deletion) checkpoints and truncates it; journal_size_limit keeps it small.
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL; PRAGMA secure_delete = ON;'
    + ' PRAGMA journal_size_limit = 1048576;');
  db.exec(fs.readFileSync(path.join(HERE, 'schema.sql'), 'utf8'));
  for (const [table, columns] of Object.entries(MIGRATIONS)) {
    const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [name, type] of Object.entries(columns)) {
      if (!have.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
    }
  }
  // A table made before the page had a fourth language refuses it.
  if (/CHECK \(language IN/.test(db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'subscribers'").get().sql)) {
    db.exec(`BEGIN IMMEDIATE; ${fs.readFileSync(path.join(HERE, 'migrations', 'languages.sql'), 'utf8')} COMMIT;`);
    if (file !== ':memory:') db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }
  const cache = new Map();
  const stmt = (sql) => {
    let s = cache.get(sql);
    if (!s) {
      s = db.prepare(sql);
      cache.set(sql, s);
    }
    return s;
  };
  const clean = (p) => p.map((v) => (v === undefined ? null : v));
  return {
    raw: db,
    run: (sql, p = []) => {
      const r = stmt(sql).run(...clean(p));
      return { changes: Number(r.changes) };
    },
    get: (sql, p = []) => stmt(sql).get(...clean(p)),
    all: (sql, p = []) => stmt(sql).all(...clean(p)),
    batch: (list) => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const out = list.map(([sql, p = []]) => stmt(sql).all(...clean(p)));
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    purge: () => {
      if (file !== ':memory:') db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    },
    close: () => db.close(),
  };
}

/**
 * Mail copy: src/copy/mail-<lang>.json when present (or MAIL_COPY_DIR), otherwise server/fixtures.
 * dir === null: fixtures only (tests).
 */
export function loadCopy(dir = process.env.MAIL_COPY_DIR || path.join(HERE, '..', 'src', 'copy')) {
  const copy = {};
  const sources = {};
  for (const lang of LANGS) {
    const real = dir === null ? null : path.join(dir, `mail-${lang}.json`);
    const file = real && fs.existsSync(real) ? real : path.join(HERE, 'fixtures', `mail-${lang}.json`);
    copy[lang] = JSON.parse(fs.readFileSync(file, 'utf8'));
    sources[lang] = path.relative(process.cwd(), file) || file;
  }
  validateCopy(copy);
  return { copy, sources };
}

/** The header pictures of the mail and of the pages behind its links (made with mail/art/): header.jpg, and header-<lang>.jpg where the display speaks another language. */
export function loadPictures() {
  const one = (name, file) => ({ type: 'image/jpeg', name, data: new Uint8Array(fs.readFileSync(path.join(HERE, 'mail', file))) });
  const own = LANGS.filter((lang) => fs.existsSync(path.join(HERE, 'mail', `header-${lang}.jpg`)));
  return { en: one('card.jpg', 'header.jpg'), ...Object.fromEntries(own.map((lang) => [lang, one(`card-${lang}.jpg`, `header-${lang}.jpg`)])) };
}

/** SMTP socket for mail.mjs on Node: implicit TLS or plain TCP with a later STARTTLS upgrade. */
export function nodeSmtpSocket(tlsOptions = {}) {
  return ({ host, port, tls: implicit, servername: name }) => new Promise((resolve, reject) => {
    const servername = name && !net.isIP(name) ? name : undefined; // SNI may not carry an IP address (RFC 6066)
    let sock;
    let buffer = '';
    const waiting = [];
    const lines = [];
    let closed = false;
    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i).replace(/\r$/, '');
        buffer = buffer.slice(i + 1);
        if (waiting.length) waiting.shift()(line);
        else lines.push(line);
      }
    };
    const onClose = () => {
      closed = true;
      while (waiting.length) waiting.shift()(null);
    };
    const attach = (s) => {
      s.on('data', onData);
      s.on('close', onClose);
      s.on('error', () => onClose());
      s.setTimeout(30000, () => s.destroy());
    };
    const api = {
      readLine: () => (lines.length ? Promise.resolve(lines.shift()) : closed ? Promise.resolve(null)
        : new Promise((r) => waiting.push(r))),
      write: (text) => new Promise((res, rej) => sock.write(text, (e) => (e ? rej(e) : res()))),
      startTls: () => new Promise((res, rej) => {
        sock.removeListener('data', onData);
        sock.removeListener('close', onClose);
        const upgraded = tls.connect({ socket: sock, host, servername, ...tlsOptions }, () => res());
        upgraded.once('error', rej);
        sock = upgraded;
        attach(sock);
      }),
      close: () => { try { sock.end(); } catch { /* ignore */ } },
    };
    const onConnect = () => {
      sock.removeListener('error', reject);
      attach(sock);
      resolve(api);
    };
    sock = implicit ? tls.connect({ host, port, servername, ...tlsOptions }, onConnect) : net.connect({ host, port }, onConnect);
    sock.once('error', reject);
  });
}

/** Development transport: writes each message as an .eml file. */
function fileTransport(env) {
  const dir = env.MAIL_DIR;
  if (!dir) throw new Error('MAIL_PROVIDER=file needs MAIL_DIR');
  fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  return async (msg) => {
    const name = `${Date.now()}-${process.pid}-${++n}.eml`;
    fs.writeFileSync(path.join(dir, name), buildMime(msg), { mode: 0o600 });
  };
}

export function tlsOptionsFromEnv(env) {
  const o = {};
  if (env.SMTP_CA_FILE) o.ca = fs.readFileSync(env.SMTP_CA_FILE);
  return o;
}

/**
 * The client address. Without TRUST_PROXY=1 it is the socket address. With TRUST_PROXY=1 it is the right-most entry of
 * the header TRUST_PROXY_HEADER (default X-Forwarded-For): the entry our own proxy wrote. Entries to its left can be
 * sent by the client itself, and so can every other header (X-Real-IP among them); none of them is read.
 */
export function clientIp(req, env) {
  if (env.TRUST_PROXY === '1') {
    const name = (env.TRUST_PROXY_HEADER || 'x-forwarded-for').toLowerCase();
    const raw = req.headers[name];
    const value = Array.isArray(raw) ? raw.join(',') : raw;
    if (typeof value === 'string' && value) {
      const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) return parts[parts.length - 1];
    }
  }
  return req.socket.remoteAddress || '';
}

function logger(env) {
  const quiet = env.LOG_LEVEL === 'silent';
  return (level, event, details = {}) => {
    if (quiet) return;
    const line = JSON.stringify({ t: new Date().toISOString(), level, event, ...details });
    (level === 'error' || level === 'warn' ? process.stderr : process.stdout).write(`${line}\n`);
  };
}

/** Builds everything from an environment object. Throws with a readable list when the configuration is incomplete. */
export function build(env = process.env, overrides = {}) {
  const { config, problems } = loadConfig(env);
  if (env.TRUST_PROXY_HEADER && !/^[A-Za-z0-9-]{1,64}$/.test(env.TRUST_PROXY_HEADER)) {
    problems.push('TRUST_PROXY_HEADER must be a header name such as X-Forwarded-For');
  }
  const { copy, sources } = overrides.copy ? { copy: overrides.copy, sources: {} }
    : loadCopy(env.MAIL_COPY_DIR || undefined);
  const pictures = overrides.pictures || loadPictures();
  let mailer;
  if (['memory', 'file'].includes((env.MAIL_PROVIDER || '').toLowerCase()) && env.ALLOW_HTTP !== '1' && !overrides.mailer) {
    problems.push('MAIL_PROVIDER=memory or file is for local tests only (needs ALLOW_HTTP=1)');
  }
  try {
    mailer = overrides.mailer || createMailer(env, {
      smtpSocket: nodeSmtpSocket(tlsOptionsFromEnv(env)),
      transports: { file: fileTransport },
    });
  } catch (e) {
    problems.push(e.message);
  }
  if (problems.length) throw new Error(`configuration:\n  - ${problems.join('\n  - ')}`);
  const db = overrides.db || openDatabase(env.DB_PATH || path.join(HERE, 'data', 'list.sqlite'));
  const log = overrides.log || logger(env);
  const service = createService({ db, mailer, config, copy, pictures, log, now: overrides.now });
  return { service, db, mailer, config, sources, pictures, log };
}

/** Starts the HTTP server. Returns { server, close(), pending } for tests. */
export function serve(env = process.env, overrides = {}) {
  const app = build(env, overrides);
  const pending = new Set();
  const defer = (p) => {
    const q = Promise.resolve(p).catch(() => {}).finally(() => pending.delete(q));
    pending.add(q);
  };
  const host = env.HOST || '127.0.0.1';
  const port = Number(env.PORT || 8787);
  const plain = (res, status, body, extra = {}) => {
    if (res.headersSent) return res.end();
    res.writeHead(status, { ...BASE_HEADERS, 'content-type': 'text/plain; charset=utf-8', ...extra });
    res.end(body);
  };
  const server = http.createServer((req, res) => {
    // Methods the Fetch API refuses (TRACE, CONNECT, ...) are answered here, without a log entry at error level.
    if (!METHODS.has(req.method)) {
      app.log('info', 'node.method_refused');
      req.resume();
      return plain(res, 405, 'Method not allowed.\n', { allow: 'GET, HEAD, POST, OPTIONS', connection: 'close' });
    }
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        req.pause();
        plain(res, 413, 'Request too large.\n', { connection: 'close' });
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on('end', async () => {
      if (tooLarge) return;
      const base = app.config.publicUrl;
      let target;
      try {
        target = new URL(req.url, base);
      } catch {
        app.log('info', 'node.bad_target');
        return plain(res, 400, 'Bad request.\n', { connection: 'close' });
      }
      try {
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) {
          if (Array.isArray(v)) v.forEach((x) => headers.append(k, x));
          else if (v !== undefined) headers.set(k, v);
        }
        const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
        const request = new Request(new URL(target.pathname + target.search, base), { method: req.method, headers, body });
        const response = await app.service.handle(request, { ip: clientIp(req, env), defer });
        const out = {};
        response.headers.forEach((v, k) => { out[k] = v; });
        res.writeHead(response.status, out);
        res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
      } catch (e) {
        app.log('error', 'node.failed', { reason: String(e?.message || e).replace(/\S+@\S+/g, '[address]').slice(0, 200) });
        plain(res, 500, 'Internal error.\n');
      }
    });
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 10000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 64;

  const runCleanup = () => app.service.cleanup().catch((e) => app.log('error', 'cleanup.failed', { reason: e.message }));
  runCleanup();
  const timer = setInterval(runCleanup, 3600_000); // hourly; the clean-up is idempotent, so "daily" is the worst case
  timer.unref();

  const ready = new Promise((resolve) => server.listen(port, host, () => resolve(server.address())));
  const close = async () => {
    clearInterval(timer);
    await new Promise((r) => server.close(() => r()));
    await Promise.allSettled([...pending]);
    if (!overrides.db) app.db.close();
  };
  return { server, ready, close, pending, app };
}

// ---------------------------------------------------------------------------------------------------------------
// Command line

async function main(argv) {
  const [cmd = 'serve', arg] = argv;
  if (cmd === 'check') {
    const app = build(process.env);
    console.log('configuration: complete');
    for (const [lang, file] of Object.entries(app.sources)) console.log(`mail copy ${lang}: ${file}`);
    for (const [lang, p] of Object.entries(app.pictures)) console.log(`mail picture ${lang}: ${Math.round(p.data.length / 1000)} KB`);
    console.log(`export: ${app.config.exportSecret ? 'enabled' : 'disabled (EXPORT_SECRET not set)'}`);
    app.db.close();
    return;
  }
  if (cmd === 'cleanup') {
    const app = build(process.env);
    console.log(JSON.stringify(await app.service.cleanup()));
    app.db.close();
    return;
  }
  if (cmd === 'erase') {
    if (!arg) throw new Error('usage: node.mjs erase ADDRESS');
    const app = build(process.env);
    console.log(JSON.stringify(await app.service.erase(arg)));
    app.db.close();
    return;
  }
  if (cmd !== 'serve') throw new Error(`unknown command "${cmd}" (serve, check, cleanup, erase)`);
  const s = serve(process.env);
  const addr = await s.ready;
  s.app.log('info', 'listening', { host: addr.address, port: addr.port });
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.once(sig, async () => {
      await s.close();
      process.exit(0);
    });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
