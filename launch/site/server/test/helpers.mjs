// Shared helpers for the tests: an in-memory service with a fake clock and a memory outbox.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase, loadCopy, loadPictures } from '../node.mjs';
import { createService, loadConfig } from '../core.mjs';
import { createMailer, decodeQuotedPrintable } from '../mail.mjs';

export const SECRET = 'export-secret-0123456789abcdef0123456789';
export const T0 = Date.UTC(2026, 11, 24, 10, 0, 0);

export function baseEnv(extra = {}) {
  return {
    SITE_URL: 'https://example.org/card/',
    PUBLIC_URL: 'https://list.example.org/',
    ALLOWED_ORIGINS: 'https://example.org',
    HASH_KEY: 'hash-key-0123456789abcdef0123456789abcdef',
    EXPORT_SECRET: SECRET,
    MAIL_FROM: 'ANet Card <list@example.org>',
    COMPANY_NAME: 'Example Card Ltd',
    COMPANY_ADDRESS: '1 Example Road\\n00000 Example Town\\nExampleland',
    CONSENT_VERSIONS: '2026-12-24,2027-01',
    MAIL_PROVIDER: 'memory',
    DEFER_JITTER_MS: '0', // the tests flush deferred work themselves; e2e.test.mjs runs with the default
    ...extra,
  };
}

export function tmpDir(label) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `anet-list-${label}-`));
}

/** An app with a controllable clock. app.clock.t can be changed between requests. */
export function makeApp(envExtra = {}, opts = {}) {
  const env = baseEnv(envExtra);
  const { config, problems } = loadConfig(env);
  if (problems.length) throw new Error(problems.join('; '));
  const db = opts.db || openDatabase(':memory:');
  const mailer = opts.mailer || createMailer(env);
  const clock = { t: opts.t ?? T0 };
  const logs = [];
  const service = createService({
    db, mailer, config, copy: opts.copy || loadCopy(null).copy, pictures: opts.pictures || loadPictures(), now: () => clock.t,
    log: (level, event, details) => logs.push({ level, event, details }),
  });
  const deferred = [];
  async function call(method, pathAndQuery, { body, headers = {}, ip = '203.0.113.7', json = true } = {}) {
    const h = new Headers(headers);
    if (json && !h.has('accept')) h.set('accept', 'application/json');
    let payload = body;
    if (body && typeof body === 'object' && !(body instanceof URLSearchParams) && !(body instanceof FormData)
      && !(body instanceof Uint8Array)) {
      payload = JSON.stringify(body);
      if (!h.has('content-type')) h.set('content-type', 'application/json');
    }
    const req = new Request(new URL(pathAndQuery, 'https://list.example.org/'), { method, headers: h, body: payload });
    const res = await service.handle(req, { ip, defer: (p) => deferred.push(p) });
    return res;
  }
  /**
   * Opens a confirm or leave link the way a person does: GET shows a page with one key, pressing it posts the token.
   * Returns the answer to the post (or the GET answer when the link leads to no page, e.g. an expired link).
   */
  async function press(link, { ip, json = true, headers = {} } = {}) {
    const page = await call('GET', link, { ip, json: false, headers: { accept: 'text/html' } });
    if (!(page.headers.get('content-type') || '').startsWith('text/html')) {
      return json ? call('GET', link, { ip, headers }) : page;
    }
    const html = await page.text();
    // The page of an address that is confirmed already has no key; a program may post the link all the same.
    const again = /<main data-over>/.test(html);
    const action = again ? link : /<form method="post" action="([^"]+)"/.exec(html)[1].replace(/&amp;/g, '&');
    const token = again ? new URL(link).searchParams.get('token') : /name="token" value="([^"]+)"/.exec(html)[1];
    return call('POST', action, { ip, json, body: new URLSearchParams({ token }),
      headers: { origin: 'https://list.example.org', ...(json ? {} : { accept: 'text/html' }), ...headers } });
  }
  async function flush() {
    while (deferred.length) await deferred.shift();
  }
  return { env, config, db, mailer, clock, logs, service, call, press, flush, deferred };
}

export const ORIGIN = { origin: 'https://example.org' };

export function joinBody(extra = {}) {
  return { email: 'lea@example.com', language: 'en', colour: 'smoke', consent: true, consent_version: '2026-12-24',
    source: '/card/en/', elapsed: 9000, ...extra };
}

/** Extracts the confirm and leave links from a message of the memory outbox. */
export function links(msg) {
  const text = msg.text;
  const confirm = /https:\/\/list\.example\.org\/confirm\?[^\s]+/.exec(text)?.[0];
  const leave = /https:\/\/list\.example\.org\/leave\?[^\s]+/.exec(text)?.[0];
  return { confirm, leave };
}

export { decodeQuotedPrintable };
