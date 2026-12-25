// ANet Card waiting list: Cloudflare Worker with D1.
// Bindings: DB (D1 database). Variables and secrets: see README.md and wrangler.toml.example.
// Copy and header pictures of the mail are bundled from copy.generated.mjs, which build-copy.mjs writes before every deploy.

import { createService, loadConfig } from './core.mjs';
import { createMailer } from './mail.mjs';
import copy, { pictures } from './copy.generated.mjs';

/** D1 binding -> storage adapter used by core.mjs. */
export function d1Adapter(D1) {
  const bind = (sql, p) => {
    const s = D1.prepare(sql);
    return p.length ? s.bind(...p.map((v) => (v === undefined ? null : v))) : s;
  };
  return {
    async run(sql, p = []) {
      const r = await bind(sql, p).run();
      return { changes: Number(r?.meta?.changes ?? 0) };
    },
    async get(sql, p = []) {
      return (await bind(sql, p).first()) ?? undefined;
    },
    async all(sql, p = []) {
      return (await bind(sql, p).all())?.results ?? [];
    },
    // D1 runs a batch as one transaction: all statements or none.
    async batch(list) {
      const results = await D1.batch(list.map(([sql, p = []]) => bind(sql, p)));
      return results.map((r) => r?.results ?? []);
    },
  };
}

/** SMTP socket for mail.mjs on Workers (cloudflare:sockets; outbound port 25 is blocked, 465 and 587 work). */
function workerSmtpSocket() {
  return async ({ host, port, tls: implicit }) => {
    const { connect } = await import('cloudflare:sockets');
    let socket = connect({ hostname: host, port }, { secureTransport: implicit ? 'on' : 'starttls', allowHalfOpen: false });
    let reader = socket.readable.getReader();
    let writer = socket.writable.getWriter();
    const decoder = new TextDecoder();
    const encoder = new TextEncoder();
    let buffer = '';
    return {
      async readLine() {
        for (;;) {
          const i = buffer.indexOf('\n');
          if (i >= 0) {
            const line = buffer.slice(0, i).replace(/\r$/, '');
            buffer = buffer.slice(i + 1);
            return line;
          }
          const { done, value } = await reader.read();
          if (done) return null;
          buffer += decoder.decode(value, { stream: true });
        }
      },
      async write(text) {
        await writer.write(encoder.encode(text));
      },
      async startTls() {
        reader.releaseLock();
        writer.releaseLock();
        socket = socket.startTls();
        reader = socket.readable.getReader();
        writer = socket.writable.getWriter();
      },
      close() {
        try { socket.close(); } catch { /* ignore */ }
      },
    };
  };
}

function log(level, event, details = {}) {
  const line = JSON.stringify({ level, event, ...details });
  if (level === 'error' || level === 'warn') console.error(line);
  else console.log(line);
}

let cached = null;
function service(env) {
  if (cached && cached.env === env) return cached.service;
  const { config, problems } = loadConfig(env);
  let mailer;
  if ((env.MAIL_PROVIDER || '').toLowerCase() === 'memory') problems.push('MAIL_PROVIDER=memory is for tests only');
  try {
    mailer = createMailer(env, { smtpSocket: workerSmtpSocket() });
  } catch (e) {
    problems.push(e.message);
  }
  if (problems.length) throw new Error(`configuration: ${problems.join('; ')}`);
  if (!env.DB) throw new Error('configuration: the D1 binding DB is missing');
  const s = createService({ db: d1Adapter(env.DB), mailer, config, copy, pictures, log });
  cached = { env, service: s };
  return s;
}

export default {
  async fetch(request, env, ctx) {
    let s;
    try {
      s = service(env);
    } catch (e) {
      log('error', 'worker.config', { reason: e.message });
      return new Response('Service not configured.\n', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    return s.handle(request, {
      ip: request.headers.get('cf-connecting-ip') || '',
      defer: (p) => ctx.waitUntil(Promise.resolve(p).catch(() => {})),
    });
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(service(env).cleanup());
  },
};
