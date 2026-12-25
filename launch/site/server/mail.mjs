// ANet Card waiting list: mail transports. Plain text only, UTF-8, no tracking of any kind.
//
//   MAIL_PROVIDER=smtp      SMTP submission (port 465 implicit TLS or 587 STARTTLS, AUTH PLAIN or LOGIN).
//                           The socket comes from the platform: node.mjs passes node:net/node:tls,
//                           worker.mjs passes cloudflare:sockets.
//   MAIL_PROVIDER=http      Generic HTTP mail API: POST JSON { from, to, reply_to, subject, text, headers }
//                           with "Authorization: Bearer MAIL_API_KEY" to MAIL_API_URL (this is the shape of
//                           Resend's /emails endpoint; a small relay of your own can accept the same).
//   MAIL_PROVIDER=postmark  Postmark /email with open and link tracking switched off.
//   MAIL_PROVIDER=mailgun   Mailgun /v3/<domain>/messages with all tracking switched off.
//   MAIL_PROVIDER=memory    Keeps messages in an array (tests).
//
// Every transport receives { from, replyTo, to, subject, text, headers } and resolves when the provider accepted it.

const enc = new TextEncoder();

// ---------------------------------------------------------------------------------------------------------------
// MIME

function hasNonAscii(s) {
  return /[^\x20-\x7e]/.test(s);
}

function b64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** RFC 2047 encoded words (base64), split on character boundaries so that each word stays under 76 characters. */
export function encodeWord(text) {
  if (!hasNonAscii(text)) return text;
  const words = [];
  let chunk = '';
  for (const ch of text) {
    if (enc.encode(chunk + ch).length > 39) {
      words.push(chunk);
      chunk = '';
    }
    chunk += ch;
  }
  if (chunk) words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${b64(enc.encode(w))}?=`).join('\r\n ');
}

/** Splits "Name <addr@example.org>" into its parts. */
export function parseAddress(value) {
  const m = /^\s*(?:"?([^"<]*?)"?\s*)?<([^<>\s]+@[^<>\s]+)>\s*$/.exec(value || '');
  if (m) return { name: (m[1] || '').trim(), address: m[2] };
  const bare = (value || '').trim();
  if (/^[^\s<>@]+@[^\s<>@]+$/.test(bare)) return { name: '', address: bare };
  throw new Error('not a mail address');
}

function formatAddress(value) {
  const { name, address } = parseAddress(value);
  if (!name) return address;
  if (hasNonAscii(name)) return `${encodeWord(name)} <${address}>`;
  return /[()<>\[\]:;@\\,."]/.test(name) ? `"${name.replace(/["\\]/g, '\\$&')}" <${address}>` : `${name} <${address}>`;
}

/** Quoted-printable (RFC 2045) of UTF-8 text with CRLF line ends and soft breaks at 76 characters. */
export function quotedPrintable(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  for (const line of lines) {
    const bytes = enc.encode(line);
    let cur = '';
    const tokens = [];
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      const last = i === bytes.length - 1;
      if ((b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !last)) tokens.push(String.fromCharCode(b));
      else tokens.push(`=${b.toString(16).toUpperCase().padStart(2, '0')}`);
    }
    for (const tk of tokens) {
      if (cur.length + tk.length > 75) {
        out.push(`${cur}=`);
        cur = '';
      }
      cur += tk;
    }
    out.push(cur);
  }
  return out.join('\r\n');
}

function rfc5322Date(d) {
  return d.toUTCString().replace(/GMT$/, '+0000');
}

function randomId() {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const FORBIDDEN_HEADERS = new Set(['from', 'to', 'subject', 'date', 'message-id', 'mime-version', 'content-type',
  'content-transfer-encoding', 'reply-to', 'bcc', 'cc']);

function checkMessage(msg) {
  for (const key of ['from', 'to', 'subject', 'text']) {
    if (typeof msg[key] !== 'string' || !msg[key]) throw new Error(`message.${key} is missing`);
  }
  for (const [k, v] of Object.entries({ from: msg.from, to: msg.to, subject: msg.subject, replyTo: msg.replyTo || '',
    ...(msg.headers || {}) })) {
    if (/[\r\n]/.test(String(v)) || /[\r\n:]/.test(k)) throw new Error(`header ${k} contains a line break`);
  }
  for (const k of Object.keys(msg.headers || {})) {
    if (FORBIDDEN_HEADERS.has(k.toLowerCase())) throw new Error(`header ${k} may not be set as an extra header`);
  }
  parseAddress(msg.to);
  parseAddress(msg.from);
}

/** Folds a long header after its commas (RFC 5322 2.2.3); lines stay under 998 characters in any case. */
function fold(line) {
  if (line.length <= 78) return line;
  return line.replace(/, (?=<)/g, ',\r\n ');
}

/** Builds the complete RFC 5322 message (CRLF line ends). */
export function buildMime(msg, { date = new Date(), messageId } = {}) {
  checkMessage(msg);
  const domain = parseAddress(msg.from).address.split('@')[1];
  const headers = [
    `From: ${formatAddress(msg.from)}`,
    `To: ${formatAddress(msg.to)}`,
    ...(msg.replyTo ? [`Reply-To: ${formatAddress(msg.replyTo)}`] : []),
    `Subject: ${encodeWord(msg.subject)}`,
    `Date: ${rfc5322Date(date)}`,
    `Message-ID: ${messageId || `<${randomId()}@${domain}>`}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: quoted-printable',
    ...Object.entries(msg.headers || {}).map(([k, v]) => fold(`${k}: ${v}`)),
  ];
  const body = quotedPrintable(msg.text);
  return `${headers.join('\r\n')}\r\n\r\n${body}${body.endsWith('\r\n') ? '' : '\r\n'}`;
}

// ---------------------------------------------------------------------------------------------------------------
// SMTP submission over a platform socket
//
// socketFactory({ host, port, tls: boolean, servername }) -> Promise<{
//   readLine(): Promise<string>, write(text): Promise<void>, startTls(): Promise<void>, close(): void }>

async function readReply(sock, timeoutMs) {
  const lines = [];
  for (;;) {
    let timer;
    const line = await Promise.race([
      sock.readLine(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('SMTP timeout')), timeoutMs); }),
    ]).finally(() => clearTimeout(timer));
    if (line === null) throw new Error('SMTP connection closed');
    const m = /^(\d{3})([ -])(.*)$/.exec(line);
    if (!m) throw new Error('SMTP reply not understood');
    lines.push(m[3]);
    if (m[2] === ' ') return { code: Number(m[1]), lines };
  }
}

async function command(sock, line, expect, timeoutMs, label = line.split(' ')[0]) {
  if (line !== null) await sock.write(`${line}\r\n`);
  const reply = await readReply(sock, timeoutMs);
  if (!expect.includes(reply.code)) {
    // Only the reply code and the enhanced status code (RFC 3463): servers often echo the recipient in the text,
    // and this message ends up in the log.
    const enhanced = /^([245]\.\d{1,3}\.\d{1,3})\b/.exec(reply.lines[0] || '')?.[1];
    throw new Error(`SMTP ${label} refused: ${reply.code}${enhanced ? ` ${enhanced}` : ''}`);
  }
  return reply;
}

/** Sends one message by SMTP submission. opts: host, port, security ('tls'|'starttls'|'none'), user, pass, helo. */
export async function smtpSend(socketFactory, opts, msg) {
  const mime = buildMime(msg);
  const envelopeFrom = opts.envelopeFrom || parseAddress(msg.from).address;
  const rcpt = parseAddress(msg.to).address;
  const timeout = opts.timeoutMs || 20000;
  const security = opts.security || (Number(opts.port) === 465 ? 'tls' : 'starttls');
  if (security === 'none' && !opts.allowInsecure) throw new Error('SMTP without TLS is refused (SMTP_SECURITY=none needs SMTP_ALLOW_INSECURE=1)');
  const sock = await socketFactory({ host: opts.host, port: Number(opts.port), tls: security === 'tls', servername: opts.host });
  try {
    await command(sock, null, [220], timeout, 'greeting');
    const helo = opts.helo || envelopeFrom.split('@')[1];
    let ehlo = await command(sock, `EHLO ${helo}`, [250], timeout);
    if (security === 'starttls') {
      if (!ehlo.lines.some((l) => /^STARTTLS\b/i.test(l))) throw new Error('SMTP server does not offer STARTTLS');
      await command(sock, 'STARTTLS', [220], timeout);
      await sock.startTls();
      ehlo = await command(sock, `EHLO ${helo}`, [250], timeout);
    }
    if (opts.user) {
      const auth = ehlo.lines.find((l) => /^AUTH\b/i.test(l)) || '';
      if (/\bPLAIN\b/i.test(auth) || !/\bLOGIN\b/i.test(auth)) {
        await command(sock, `AUTH PLAIN ${b64(enc.encode(`\u0000${opts.user}\u0000${opts.pass || ''}`))}`, [235], timeout, 'AUTH');
      } else {
        await command(sock, 'AUTH LOGIN', [334], timeout, 'AUTH');
        await command(sock, b64(enc.encode(opts.user)), [334], timeout, 'AUTH');
        await command(sock, b64(enc.encode(opts.pass || '')), [235], timeout, 'AUTH');
      }
    }
    await command(sock, `MAIL FROM:<${envelopeFrom}>`, [250], timeout, 'MAIL');
    await command(sock, `RCPT TO:<${rcpt}>`, [250, 251], timeout, 'RCPT');
    await command(sock, 'DATA', [354], timeout);
    const stuffed = mime.replace(/\r\n\./g, '\r\n..').replace(/^\./, '..');
    await command(sock, `${stuffed}.`, [250], timeout, 'DATA');
    try { await command(sock, 'QUIT', [221], 5000); } catch { /* the message is accepted already */ }
  } finally {
    sock.close();
  }
}

// ---------------------------------------------------------------------------------------------------------------
// HTTP APIs

async function checkHttp(res, name) {
  if (res.ok) return;
  // The body is not logged: some providers echo the recipient address in error bodies.
  throw new Error(`${name} answered HTTP ${res.status}`);
}

function httpTransport(env, fetchFn) {
  if (!env.MAIL_API_URL || !env.MAIL_API_KEY) throw new Error('MAIL_PROVIDER=http needs MAIL_API_URL and MAIL_API_KEY');
  return async (msg) => {
    checkMessage(msg);
    const res = await fetchFn(env.MAIL_API_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.MAIL_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: msg.from, to: [msg.to], ...(msg.replyTo ? { reply_to: msg.replyTo } : {}),
        subject: msg.subject, text: msg.text, headers: msg.headers || {},
      }),
    });
    await checkHttp(res, 'mail API');
  };
}

function postmarkTransport(env, fetchFn) {
  if (!env.MAIL_API_KEY) throw new Error('MAIL_PROVIDER=postmark needs MAIL_API_KEY (server token)');
  const url = env.MAIL_API_URL || 'https://api.postmarkapp.com/email';
  return async (msg) => {
    checkMessage(msg);
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'x-postmark-server-token': env.MAIL_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        From: msg.from, To: msg.to, ...(msg.replyTo ? { ReplyTo: msg.replyTo } : {}), Subject: msg.subject,
        TextBody: msg.text, Headers: Object.entries(msg.headers || {}).map(([Name, Value]) => ({ Name, Value })),
        TrackOpens: false, TrackLinks: 'None', MessageStream: env.MAIL_STREAM || 'outbound',
      }),
    });
    await checkHttp(res, 'Postmark');
  };
}

function mailgunTransport(env, fetchFn) {
  if (!env.MAIL_API_KEY || !env.MAILGUN_DOMAIN) throw new Error('MAIL_PROVIDER=mailgun needs MAIL_API_KEY and MAILGUN_DOMAIN');
  const base = (env.MAIL_API_URL || 'https://api.mailgun.net').replace(/\/$/, '');
  return async (msg) => {
    checkMessage(msg);
    const form = new URLSearchParams();
    form.set('from', msg.from);
    form.set('to', msg.to);
    if (msg.replyTo) form.set('h:Reply-To', msg.replyTo);
    form.set('subject', msg.subject);
    form.set('text', msg.text);
    for (const [k, v] of Object.entries(msg.headers || {})) form.set(`h:${k}`, v);
    form.set('o:tracking', 'no');
    form.set('o:tracking-opens', 'no');
    form.set('o:tracking-clicks', 'no');
    const res = await fetchFn(`${base}/v3/${encodeURIComponent(env.MAILGUN_DOMAIN)}/messages`, {
      method: 'POST',
      headers: { authorization: `Basic ${btoa(`api:${env.MAIL_API_KEY}`)}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
    await checkHttp(res, 'Mailgun');
  };
}

/**
 * Creates the mailer from the environment.
 * @param {object} env
 * @param {object} [platform] { fetch, smtpSocket, transports: { name: (env) => send } }
 */
export function createMailer(env, platform = {}) {
  const provider = (env.MAIL_PROVIDER || '').toLowerCase();
  const fetchFn = platform.fetch || ((...a) => globalThis.fetch(...a));
  let send;
  if (platform.transports && platform.transports[provider]) {
    send = platform.transports[provider](env);
  } else if (provider === 'smtp') {
    if (!platform.smtpSocket) throw new Error('MAIL_PROVIDER=smtp is not available on this platform');
    if (!env.SMTP_HOST) throw new Error('MAIL_PROVIDER=smtp needs SMTP_HOST');
    const opts = {
      host: env.SMTP_HOST, port: Number(env.SMTP_PORT || 587), security: env.SMTP_SECURITY || undefined,
      user: env.SMTP_USER || '', pass: env.SMTP_PASS || '', helo: env.SMTP_HELO || '',
      envelopeFrom: env.MAIL_ENVELOPE_FROM || '', allowInsecure: env.SMTP_ALLOW_INSECURE === '1',
    };
    send = (msg) => smtpSend(platform.smtpSocket, opts, msg);
  } else if (provider === 'http') {
    send = httpTransport(env, fetchFn);
  } else if (provider === 'postmark') {
    send = postmarkTransport(env, fetchFn);
  } else if (provider === 'mailgun') {
    send = mailgunTransport(env, fetchFn);
  } else if (provider === 'memory') {
    const outbox = [];
    return { outbox, send: async (msg) => { checkMessage(msg); outbox.push({ ...msg, mime: buildMime(msg) }); } };
  } else {
    throw new Error(`MAIL_PROVIDER must be smtp, http, postmark, mailgun or memory (got "${provider}")`);
  }
  return { send };
}

/** Decodes a quoted-printable body (used by the tests and the file sink to read links back). */
export function decodeQuotedPrintable(body) {
  const joined = body.replace(/=\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < joined.length; i++) {
    if (joined[i] === '=' && /^[0-9A-F]{2}$/i.test(joined.slice(i + 1, i + 3))) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...enc.encode(joined[i]));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
