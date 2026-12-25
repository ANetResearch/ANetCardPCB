// ANet Card waiting list: the logic shared by the Cloudflare Worker (worker.mjs) and the Node server (node.mjs).
// Platform-neutral: uses only Web standards (Request, Response, URL, Web Crypto, TextEncoder, Intl).
//
// Storage goes through a small adapter: { run(sql, params) -> {changes}, get(sql, params) -> row | undefined,
// all(sql, params) -> rows, and optionally batch([[sql, params], ...]) -> rows per statement, run as one transaction,
// and purge() to clear deleted data out of journals }; each may return a value or a promise. Mail goes through
// { send(message) }.

export const LANGS = ['en', 'fr', 'es'];
export const COLOURS = ['cream', 'two-tone', 'lilac-grey', 'smoke'];
export const STATES = ['check-mail', 'confirmed', 'left', 'link-expired', 'invalid', 'busy', 'error'];

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const MAX_JOIN_BODY = 4096; // bytes
const MAX_LEAVE_BODY = 1024;
const MAX_FIELDS = 24;
const TOKEN_RE = /^[A-Za-z0-9_-]{22}$/; // 16 random bytes, base64url without padding
const VERSION_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/;
const PLACEHOLDER_RE = /\{([a-z_]+)\}/g;

// ---------------------------------------------------------------------------------------------------------------
// Configuration (from the environment only; nothing secret is ever read from a file in the repository)

const DEFAULTS = {
  PRIVACY_URL: '{site}{lang}/privacy/',
  RESULT_URL: '{site}{lang}/list/{state}/',
  PENDING_DAYS: 14, // unconfirmed addresses and confirmation links live this long
  LEAVE_LINK_DAYS: 400, // a leave link keeps working at least this long (CAN-SPAM asks for 30 days)
  RETAIN_PROOF_DAYS: 1095, // proof of consent and withdrawal is kept this long after the last event
  RETAIN_CONFIRMED_DAYS: 730, // a confirmed address is deleted this long after joining, unless a campaign started by then
  CAMPAIGN_GRACE_DAYS: 30, // every confirmed address is deleted this long after CAMPAIGN_END
  SUPPRESS_DAYS: 60, // after a never-confirmed address is removed or erased, no confirmation mail goes to its mailbox
  RATE_NET_HOUR: 10, // sign-up requests per network (IPv4 address, IPv6 /64) and hour
  RATE_NET_DAY: 40, // sign-up requests per network and day
  RATE_WIDE_HOUR: 30, // sign-up requests per IPv4 /24 or IPv6 /48 and hour
  RATE_WIDE_DAY: 120, // sign-up requests per IPv4 /24 or IPv6 /48 and day
  RATE_ISP_HOUR: 100, // sign-up requests per IPv6 /32 and hour
  RATE_ISP_DAY: 400, // sign-up requests per IPv6 /32 and day
  RATE_DOMAIN_HOUR: 20, // sign-up requests per recipient domain and hour
  RATE_PROVIDER_HOUR: 150, // the same for the large mailbox providers in LARGE_MAIL_DOMAINS
  RATE_ADDR_DAY: 3, // confirmation mails per mailbox and day
  RATE_ADDR_GAP_S: 120, // at most one confirmation mail per mailbox in this many seconds
  RATE_ADDR_TOTAL: 5, // confirmation mails per mailbox while unconfirmed; the count expires PENDING_DAYS after the last
  RATE_MAIL_HOUR: 300, // accepted sign-up requests per hour in total (circuit breaker; at most this many mails)
  RATE_MAIL_DAY: 2000, // the same per UTC day; set it below what the mail provider allows in a day
  RATE_TOKEN_HOUR: 60, // failed confirm and leave lookups (unknown or expired links) per network and hour
  RATE_ADMIN_HOUR: 10, // failed export or erase authorisations per network and hour
  DEFER_JITTER_MS: 2000, // the address part of a sign-up starts after a random delay up to this, after the answer
  MIN_FILL_MS: 800, // time trap: a form sent faster than this after it was shown is asked to be sent again
  HONEYPOT_FIELD: 'website',
};

// Mailbox providers with many real users, which get the higher per-domain limit (RATE_PROVIDER_HOUR).
// LARGE_MAIL_DOMAINS adds more, comma-separated.
const LARGE_PROVIDERS = ['gmail.com', 'googlemail.com', 'outlook.com', 'outlook.fr', 'outlook.es', 'hotmail.com', 'hotmail.fr',
  'hotmail.es', 'live.com', 'live.fr', 'live.com.mx', 'msn.com', 'yahoo.com', 'yahoo.fr', 'yahoo.es', 'yahoo.com.mx',
  'yahoo.com.ar', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me', 'protonmail.com', 'gmx.com', 'gmx.de',
  'gmx.net', 'gmx.fr', 'web.de', 't-online.de', 'orange.fr', 'wanadoo.fr', 'free.fr', 'sfr.fr', 'laposte.net', 'mail.com',
  'fastmail.com', 'zoho.com', 'yandex.com'];

const REQUIRED = ['SITE_URL', 'PUBLIC_URL', 'HASH_KEY', 'MAIL_FROM', 'COMPANY_NAME', 'COMPANY_ADDRESS'];

function intEnv(env, key) {
  const raw = env[key];
  if (raw === undefined || raw === null || raw === '') return DEFAULTS[key];
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) throw new Error(`${key} must be a non-negative number`);
  return n;
}

/** A calendar date (YYYY-MM-DD, taken as the end of that UTC day) or a full ISO 8601 time; null when unset. */
function dateEnv(env, key, problems) {
  const raw = (env[key] || '').trim();
  if (!raw) return null;
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? Date.parse(`${raw}T23:59:59.999Z`)
    : /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(raw) ? Date.parse(raw) : NaN;
  if (!Number.isFinite(ms)) {
    problems.push(`${key} must be a date such as 2027-06-30`);
    return null;
  }
  return ms;
}

function baseUrl(raw, key, allowHttp, problems) {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && !(allowHttp && u.protocol === 'http:')) {
      problems.push(`${key} must use https (set ALLOW_HTTP=1 only for local tests)`);
    }
    u.search = '';
    u.hash = '';
    if (!u.pathname.endsWith('/')) u.pathname += '/';
    return u.href;
  } catch {
    problems.push(`${key} is not a valid URL`);
    return null;
  }
}

/** Reads and checks the configuration. Returns { config, problems }; the service refuses to start on problems. */
export function loadConfig(env = {}) {
  const problems = [];
  for (const key of REQUIRED) if (!env[key] || !String(env[key]).trim()) problems.push(`${key} is missing`);
  const allowHttp = env.ALLOW_HTTP === '1';
  const config = {
    allowHttp,
    siteUrl: env.SITE_URL ? baseUrl(env.SITE_URL, 'SITE_URL', allowHttp, problems) : null,
    publicUrl: env.PUBLIC_URL ? baseUrl(env.PUBLIC_URL, 'PUBLIC_URL', allowHttp, problems) : null,
    hashKey: env.HASH_KEY || '',
    exportSecret: env.EXPORT_SECRET || '',
    mailFrom: env.MAIL_FROM || '',
    replyTo: env.MAIL_REPLY_TO || '',
    unsubscribeMailto: env.UNSUBSCRIBE_MAILTO || '',
    companyName: (env.COMPANY_NAME || '').trim(),
    companyAddress: (env.COMPANY_ADDRESS || '').replace(/\\n/g, '\n').trim(),
    privacyUrl: env.PRIVACY_URL || DEFAULTS.PRIVACY_URL,
    resultUrl: env.RESULT_URL || DEFAULTS.RESULT_URL,
    consentVersions: (env.CONSENT_VERSIONS || '').split(',').map((s) => s.trim()).filter(Boolean),
    allowNoOrigin: env.ALLOW_NO_ORIGIN === '1',
    welcomeMail: env.WELCOME_MAIL === '1',
    honeypot: env.HONEYPOT_FIELD || DEFAULTS.HONEYPOT_FIELD,
    campaignStart: dateEnv(env, 'CAMPAIGN_START', problems),
    campaignEnd: dateEnv(env, 'CAMPAIGN_END', problems),
    largeDomains: new Set([...LARGE_PROVIDERS, ...(env.LARGE_MAIL_DOMAINS || '').split(',')
      .map((s) => s.trim().toLowerCase()).filter(Boolean)]),
  };
  if (config.campaignStart !== null && config.campaignEnd !== null && config.campaignEnd < config.campaignStart) {
    problems.push('CAMPAIGN_END is before CAMPAIGN_START');
  }
  for (const key of Object.keys(DEFAULTS)) {
    if (typeof DEFAULTS[key] !== 'number') continue;
    try {
      config[key] = intEnv(env, key);
    } catch (e) {
      problems.push(e.message);
    }
  }
  if (config.hashKey && config.hashKey.length < 32) problems.push('HASH_KEY must have at least 32 characters');
  if (config.exportSecret && config.exportSecret.length < 32) {
    problems.push('EXPORT_SECRET must have at least 32 characters (leave it unset to switch export off)');
  }
  for (const [key, value] of [['MAIL_FROM', config.mailFrom], ['MAIL_REPLY_TO', config.replyTo],
    ['COMPANY_NAME', config.companyName], ['UNSUBSCRIBE_MAILTO', config.unsubscribeMailto]]) {
    if (/[\r\n]/.test(value)) problems.push(`${key} must be one line`);
  }
  if (config.mailFrom && !/<?[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>?\s*$/.test(config.mailFrom)) {
    problems.push('MAIL_FROM must contain an address, for example "ANet Card <list@example.org>"');
  }
  const origins = (env.ALLOWED_ORIGINS || (config.siteUrl ? new URL(config.siteUrl).origin : ''))
    .split(',').map((s) => s.trim()).filter(Boolean);
  config.allowedOrigins = new Set();
  for (const o of origins) {
    try {
      const u = new URL(o);
      if (u.origin !== o.replace(/\/$/, '')) throw new Error();
      config.allowedOrigins.add(u.origin);
    } catch {
      problems.push(`ALLOWED_ORIGINS entry "${o}" is not an origin such as https://example.org`);
    }
  }
  if (!config.allowedOrigins.size) problems.push('ALLOWED_ORIGINS is empty');
  for (const key of ['PRIVACY_URL', 'RESULT_URL']) {
    const t = key === 'PRIVACY_URL' ? config.privacyUrl : config.resultUrl;
    for (const [, name] of t.matchAll(PLACEHOLDER_RE)) {
      if (!['site', 'lang', 'state'].includes(name)) problems.push(`${key} has an unknown placeholder {${name}}`);
    }
  }
  if (!config.resultUrl.includes('{state}')) problems.push('RESULT_URL must contain {state}');
  return { config, problems };
}

// ---------------------------------------------------------------------------------------------------------------
// Mail copy (src/copy/mail-<lang>.json, or the fixtures until those exist)

const COPY_FIELDS = {
  'confirm.subject': [],
  'confirm.body': ['date', 'site', 'days', 'confirm_url', 'leave_url', 'company_name', 'company_address', 'privacy_url'],
  footer: ['joined_date', 'leave_url', 'company_name', 'company_address', 'privacy_url', 'site'],
  'welcome.subject': [],
  'welcome.body': ['joined_date', 'leave_url', 'company_name', 'company_address', 'privacy_url', 'site'],
  left: [],
};
const COPY_REQUIRED = { 'confirm.body': ['confirm_url', 'leave_url', 'company_name', 'company_address'],
  footer: ['leave_url', 'company_name', 'company_address'],
  'welcome.body': ['leave_url', 'company_name', 'company_address'] };
// The welcome mail (sent after confirmation) is optional in the copy; it is required only when WELCOME_MAIL=1.
const COPY_OPTIONAL = new Set(['welcome.subject', 'welcome.body']);

const ACTION_KEYS = ['title', 'text', 'button'];

// Built-in texts of the confirm and leave pages; a key `action` in the mail copy may replace any of them.
// French follows France typography (no-break space after short words where the copy does so).
const ACTION_COPY = {
  en: {
    confirm: { title: 'Confirm your address.', button: 'Confirm',
      text: 'Press the key below to add this address to the ANet Card waiting list. Until you do, it is not on the list.' },
    leave: { title: 'Leave the list.', button: 'Leave the list',
      text: 'Press the key below to remove this address from the ANet Card waiting list. It is deleted at once.' },
    back: 'Back to ANet Card',
  },
  fr: {
    confirm: { title: 'Confirmez votre adresse.', button: 'Confirmer',
      text: 'Appuyez sur la touche ci\u2011dessous pour inscrire cette adresse sur la liste d’attente ANet Card. Tant que vous n’avez pas appuyé, elle n’y figure pas.' },
    leave: { title: 'Quitter la liste.', button: 'Quitter la liste',
      text: 'Appuyez sur la touche ci\u2011dessous pour retirer cette adresse de la liste d’attente ANet Card. Elle est supprimée aussitôt.' },
    back: 'Retour à\u00a0l’accueil',
  },
  es: {
    confirm: { title: 'Confirma tu dirección.', button: 'Confirmar',
      text: 'Aprieta el botón de abajo para agregar esta dirección a la lista de ANet Card. Mientras no lo hagas, no está en la lista.' },
    leave: { title: 'Salir de la lista.', button: 'Salir de la lista',
      text: 'Aprieta el botón de abajo para quitar esta dirección de la lista de ANet Card. Se borra en el acto.' },
    back: 'Volver a ANet Card',
  },
};

/** Checks the mail copy of all languages; throws with a list of every problem found. */
export function validateCopy(copy, { welcome = false } = {}) {
  const problems = [];
  for (const lang of LANGS) {
    const c = copy?.[lang];
    if (!c || typeof c !== 'object') {
      problems.push(`${lang}: missing`);
      continue;
    }
    for (const [path, allowed] of Object.entries(COPY_FIELDS)) {
      const value = path.split('.').reduce((o, k) => (o ? o[k] : undefined), c);
      if (COPY_OPTIONAL.has(path) && !welcome && value === undefined) continue;
      if (typeof value !== 'string' || !value.trim()) {
        problems.push(`${lang}.${path}: missing`);
        continue;
      }
      const used = new Set([...value.matchAll(PLACEHOLDER_RE)].map((m) => m[1]));
      for (const name of used) if (!allowed.includes(name)) problems.push(`${lang}.${path}: unknown placeholder {${name}}`);
      for (const name of COPY_REQUIRED[path] || []) if (!used.has(name)) problems.push(`${lang}.${path}: needs {${name}}`);
      if (path.endsWith('.subject') && (/[\r\n]/.test(value) || value.length > 120)) {
        problems.push(`${lang}.${path}: must be one line of at most 120 characters`);
      }
      if (/<[a-z!/][^>]*>/i.test(value)) problems.push(`${lang}.${path}: plain text only, no HTML`);
    }
    // Optional texts of the two pages the service shows itself (GET on a confirm or leave link).
    if (c.action !== undefined) {
      for (const kind of ['confirm', 'leave']) {
        for (const key of ACTION_KEYS) {
          const value = c.action?.[kind]?.[key];
          if (value === undefined) continue;
          if (typeof value !== 'string' || !value.trim()) problems.push(`${lang}.action.${kind}.${key}: must be text`);
          else if (/[<>]|\{[a-z_]+\}/.test(value)) problems.push(`${lang}.action.${kind}.${key}: plain text without placeholders`);
        }
      }
      if (c.action?.back !== undefined && (typeof c.action.back !== 'string' || /[<>]/.test(c.action.back))) {
        problems.push(`${lang}.action.back: plain text`);
      }
    }
  }
  if (problems.length) throw new Error(`mail copy: ${problems.join('; ')}`);
  return copy;
}

function fill(template, values) {
  return template.replace(PLACEHOLDER_RE, (all, name) => (name in values ? String(values[name]) : all));
}

const DATE_LOCALES = { en: 'en-US', fr: 'fr-FR', es: 'es' };
export function formatDate(ms, lang) {
  return new Intl.DateTimeFormat(DATE_LOCALES[lang] || 'en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(ms);
}

// ---------------------------------------------------------------------------------------------------------------
// Small helpers

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

const hmacKeys = new Map();
async function hmacHex(key, text) {
  let k = hmacKeys.get(key);
  if (!k) {
    k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    if (hmacKeys.size > 16) hmacKeys.clear();
    hmacKeys.set(key, k);
  }
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(text)));
}

function base64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A random 128-bit token, base64url (22 characters). */
export function randomToken() {
  return base64url(crypto.getRandomValues(new Uint8Array(16)));
}

async function constantTimeEqual(a, b) {
  // Compare digests, so neither the length nor the content of the secret leaks through timing.
  const [x, y] = await Promise.all([sha256Hex(`cmp:${a}`), sha256Hex(`cmp:${b}`)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

const LOCAL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/;
const LABEL_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

/** Normalises an e-mail address (trim, lower case, IDN domain to ASCII); returns null if it is not acceptable. */
export function normalizeEmail(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.normalize('NFC').trim();
  if (!s || s.length > 254 || /[\s\u0000-\u001f\u007f]/.test(s)) return null;
  const at = s.lastIndexOf('@');
  if (at < 1 || at === s.length - 1) return null;
  const local = s.slice(0, at);
  let domain = s.slice(at + 1).toLowerCase().replace(/\.$/, '');
  if (local.length > 64 || !LOCAL_RE.test(local)) return null;
  if (/[^\x21-\x7e]/.test(domain)) {
    try {
      domain = new URL(`http://${domain}/`).hostname;
    } catch {
      return null;
    }
  }
  const labels = domain.split('.');
  if (labels.length < 2 || domain.length > 253 || !labels.every((l) => LABEL_RE.test(l))) return null;
  const tld = labels[labels.length - 1];
  if (!/^([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(tld)) return null;
  const email = `${local.toLowerCase()}@${domain}`;
  return email.length <= 254 ? email : null;
}

/** Parses an IPv4 or IPv6 address: { v: 4, parts: [4 numbers] } or { v: 6, groups: [8 numbers] }, or null. */
function parseIp(ip) {
  if (typeof ip !== 'string' || !ip) return null;
  let s = ip.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(s);
  if (mapped) s = mapped[1];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(s)) {
    const parts = s.split('.').map(Number);
    return parts.every((p) => p <= 255) ? { v: 4, parts } : null;
  }
  if (!/^[0-9a-f:.]+$/i.test(s) || !s.includes(':')) return null;
  if (s.split('::').length > 2) return null;
  const [head, tail] = s.split('::');
  const h = head ? head.split(':') : [];
  let t = tail !== undefined && tail !== '' ? tail.split(':') : [];
  const fix = (arr) => arr.flatMap((g) => {
    if (g.includes('.')) {
      const p = g.split('.').map(Number);
      return [((p[0] << 8) | p[1]).toString(16), ((p[2] << 8) | p[3]).toString(16)];
    }
    return [g];
  });
  const hh = fix(h);
  t = fix(t);
  const missing = 8 - hh.length - t.length;
  if (tail === undefined ? missing !== 0 : missing < 1) return null;
  const groups = [...hh, ...Array(tail === undefined ? 0 : missing).fill('0'), ...t];
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/i.test(g))) return null;
  return { v: 6, groups: groups.map((g) => parseInt(g, 16)) };
}

const v6prefix = (groups, n) => groups.slice(0, n).map((g) => g.toString(16)).join(':');

/** The network part of a client address: the whole IPv4 address, or the /64 prefix of an IPv6 address. */
export function networkOf(ip) {
  const a = parseIp(ip);
  if (!a) return 'unknown';
  return a.v === 4 ? `4:${a.parts.join('.')}` : `6:${v6prefix(a.groups, 4)}::/64`;
}

/**
 * Every bucket a client address counts in: [kind, key] with kind 'net' (IPv4 address, IPv6 /64), 'wide'
 * (IPv4 /24, IPv6 /48) and 'isp' (IPv6 /32).
 */
export function networkKeys(ip) {
  const a = parseIp(ip);
  if (!a) return [['net', 'unknown']];
  if (a.v === 4) return [['net', `4:${a.parts.join('.')}`], ['wide', `4:${a.parts.slice(0, 3).join('.')}.0/24`]];
  return [['net', `6:${v6prefix(a.groups, 4)}::/64`], ['wide', `6:${v6prefix(a.groups, 3)}::/48`],
    ['isp', `6:${v6prefix(a.groups, 2)}::/32`]];
}

const DOTLESS_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/**
 * The mailbox an address most likely lands in, for rate limits only (mail always goes to the address as given):
 * a "+tag" is dropped, and for Gmail the dots and the googlemail.com alias as well.
 */
export function canonicalMailbox(email) {
  const at = email.lastIndexOf('@');
  let local = email.slice(0, at);
  let domain = email.slice(at + 1);
  const plus = local.indexOf('+');
  if (plus > 0) local = local.slice(0, plus);
  if (DOTLESS_DOMAINS.has(domain)) {
    local = local.replace(/\./g, '');
    domain = 'gmail.com';
  }
  return `${local}@${domain}`;
}

/** An error text that is safe to log: anything that looks like a mail address is replaced. */
export function safeReason(e) {
  return String(e?.message || e).replace(/[^\s<>()\[\]"',;:]+@[^\s<>()\[\]"',;:]+/g, '[address]').slice(0, 200);
}

function truthy(v) {
  return v === true || (typeof v === 'string' && ['yes', 'on', 'true', '1'].includes(v.trim().toLowerCase()));
}

function str(v, max) {
  if (typeof v === 'number') v = String(v);
  if (typeof v !== 'string') return '';
  return v.length > max ? null : v.trim();
}

async function readLimited(request, max) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      try { await reader.cancel(); } catch { /* ignore */ }
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.byteLength;
  }
  return out;
}

class HttpError extends Error {
  constructor(status, state, field) {
    super(state);
    this.status = status;
    this.state = state;
    this.field = field;
  }
}

async function parseBody(request, max) {
  const bytes = await readLimited(request, max);
  if (bytes === null) throw new HttpError(413, 'invalid', 'size');
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  let fields;
  if (type === 'application/json') {
    let data;
    try {
      data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes) || '{}');
    } catch {
      throw new HttpError(400, 'invalid', 'body');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'invalid', 'body');
    fields = Object.entries(data);
  } else if (type === 'application/x-www-form-urlencoded' || type === '') {
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new HttpError(400, 'invalid', 'body');
    }
    fields = [...new URLSearchParams(text)];
  } else if (type === 'multipart/form-data') {
    let form;
    try {
      form = await new Response(bytes, { headers: { 'content-type': request.headers.get('content-type') } }).formData();
    } catch {
      throw new HttpError(400, 'invalid', 'body');
    }
    fields = [...form].filter(([, v]) => typeof v === 'string');
  } else {
    throw new HttpError(415, 'invalid', 'type');
  }
  if (fields.length > MAX_FIELDS) throw new HttpError(400, 'invalid', 'body');
  const out = Object.create(null);
  for (const [k, v] of fields) if (!(k in out)) out[k] = v;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The service

/** Headers on every answer of the service (node.mjs uses them for its own answers too). */
export const BASE_HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// The confirm and leave pages: paper ground, ink, one round berry key with its label beside it.
const PAGE_STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
html{background:#ECE7DD;color:#1C1B1F;font:400 19px/1.55 Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;display:flex;align-items:center}
main{width:100%;max-width:40rem;margin:0 auto;padding:3rem 1.5rem}
.mark{margin:0 0 2.5rem;font-weight:750;letter-spacing:-0.02em;font-size:1rem}
h1{margin:0 0 1rem;font-weight:780;letter-spacing:-0.03em;font-size:clamp(1.9rem,6vw,2.6rem);line-height:1.1}
p{margin:0 0 2rem;max-width:34em}
form{margin:0 0 2.5rem}
button{display:inline-flex;align-items:center;gap:0.9rem;min-height:56px;padding:0 1rem 0 0;border:0;background:none;color:inherit;font:inherit;font-weight:650;cursor:pointer;border-radius:999px}
.key{display:inline-grid;place-items:center;width:56px;height:56px;border-radius:50%;background:#8E2643;color:#ECE7DD;font-weight:780;font-size:1.15rem;box-shadow:inset 0 -3px 0 rgba(0,0,0,.22),0 2px 3px rgba(28,27,31,.18);transition:transform 150ms ease-out,box-shadow 150ms ease-out}
button:active .key{transform:translateY(2px);box-shadow:inset 0 -1px 0 rgba(0,0,0,.22),0 1px 1px rgba(28,27,31,.18)}
button:focus-visible{outline:3px solid #8E2643;outline-offset:4px}
a{color:#8E2643;text-underline-offset:0.18em}
a:focus-visible{outline:3px solid #8E2643;outline-offset:3px;border-radius:2px}
.back{font-size:1rem;color:#5C5852;margin:0}
@media (prefers-reduced-motion:reduce){.key{transition:none}}
`;

/**
 * @param {object} deps
 * @param {object} deps.db       storage adapter (see top of file); optional batch(list) runs [sql, params] pairs in one
 *                               transaction and returns their rows; optional purge() flushes deleted data from journals
 * @param {object} deps.mailer   { send({ from, replyTo, to, subject, text, headers }) }
 * @param {object} deps.config   result of loadConfig(env).config
 * @param {object} deps.copy     { en, fr, es } mail copy, checked with validateCopy
 * @param {function} [deps.now]  clock in ms (tests)
 * @param {function} [deps.log]  log(level, event, details) — never receives addresses, tokens or network addresses
 */
export function createService({ db, mailer, config, copy, now = () => Date.now(), log = () => {} }) {
  validateCopy(copy, { welcome: config.welcomeMail });
  const cfg = config;
  const saltCache = { day: '', salt: '' };

  const q = {
    run: async (sql, p = []) => (await db.run(sql, p)) || { changes: 0 },
    get: async (sql, p = []) => (await db.get(sql, p)) || undefined,
    all: async (sql, p = []) => (await db.all(sql, p)) || [],
    /** Runs the statements in one transaction where the storage offers it (D1 batch, SQLite BEGIN/COMMIT). */
    batch: async (list) => {
      if (db.batch) return (await db.batch(list)).map((rows) => rows || []);
      const out = [];
      for (const [sql, p] of list) out.push(await db.all(sql, p || []));
      return out;
    },
    purge: async () => {
      if (db.purge) await db.purge();
    },
  };

  const site = cfg.siteUrl;
  const siteHost = site ? new URL(site).host : '';
  const publicOrigin = cfg.publicUrl ? new URL(cfg.publicUrl).origin : '';
  const urlFor = (template, lang, state = '') => fill(template, { site, lang, state });
  const resultUrl = (lang, state) => urlFor(cfg.resultUrl, LANGS.includes(lang) ? lang : 'en', state);
  const privacyUrl = (lang) => urlFor(cfg.privacyUrl, lang);
  const serviceUrl = (path, params) => {
    const u = new URL(path, cfg.publicUrl);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.href;
  };

  /**
   * Work that must not delay the answer: starts after the current request has been answered, after a random delay up
   * to jitterMs, so that its load does not fall on a request the same client sends right after.
   */
  const later = (what, fn, jitterMs = 0) => new Promise((r) => setTimeout(r, jitterMs ? Math.random() * jitterMs : 0))
    .then(fn).catch((e) => {
    log('error', `${what}.failed`, { reason: safeReason(e) });
  });

  // --- rate limits --------------------------------------------------------------------------------------------

  async function dailySalt(t) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (saltCache.day === day) return saltCache.salt;
    await q.run('INSERT OR IGNORE INTO salts (day, salt) VALUES (?, ?)', [day, randomToken() + randomToken()]);
    const row = await q.get('SELECT salt FROM salts WHERE day = ?', [day]);
    saltCache.day = day;
    saltCache.salt = row.salt;
    return row.salt;
  }

  async function hashOf(key, t) {
    return (await hmacHex(await dailySalt(t), key)).slice(0, 32);
  }

  async function networkHash(ip, t) {
    return hashOf(networkOf(ip), t);
  }

  /** Counts one event in a fixed window; returns { ok, n }: ok while the count is within the limit. */
  async function count(key, windowMs, limit, t) {
    const w = Math.floor(t / windowMs) * windowMs;
    const row = await q.get(
      'INSERT INTO rate (k, w, n) VALUES (?, ?, 1) ON CONFLICT (k, w) DO UPDATE SET n = n + 1 RETURNING n',
      [key, w]);
    const n = row?.n ?? 1;
    return { ok: n <= limit, n };
  }

  async function allow(key, windowMs, limit, t) {
    return (await count(key, windowMs, limit, t)).ok;
  }

  async function peek(key, windowMs, t) {
    const w = Math.floor(t / windowMs) * windowMs;
    const row = await q.get('SELECT n FROM rate WHERE k = ? AND w = ?', [key, w]);
    return row?.n ?? 0;
  }

  const NET_LIMITS = {
    net: ['RATE_NET_HOUR', 'RATE_NET_DAY'],
    wide: ['RATE_WIDE_HOUR', 'RATE_WIDE_DAY'],
    isp: ['RATE_ISP_HOUR', 'RATE_ISP_DAY'],
  };

  /** Sign-up limits for every bucket of the client address. Returns 0 when allowed, else the Retry-After seconds. */
  async function networkLimited(ip, t) {
    let retry = 0;
    for (const [kind, key] of networkKeys(ip)) {
      const h = await hashOf(key, t);
      const [hourKey, dayKey] = NET_LIMITS[kind];
      const okHour = await allow(`join:h:${kind}:${h}`, HOUR, cfg[hourKey], t);
      const okDay = await allow(`join:d:${kind}:${h}`, DAY, cfg[dayKey], t);
      if (!okDay) retry = Math.max(retry, 3600 * 6);
      else if (!okHour) retry = Math.max(retry, 3600);
    }
    return retry;
  }

  // Failed token lookups only: a valid link is never refused, however many arrive from one network.
  async function tokenLimited(ip, t) {
    return (await peek(`tok:${await networkHash(ip, t)}`, HOUR, t)) >= cfg.RATE_TOKEN_HOUR;
  }

  async function tokenFailed(ip, t) {
    await allow(`tok:${await networkHash(ip, t)}`, HOUR, Number.MAX_SAFE_INTEGER, t);
  }

  // --- responses ----------------------------------------------------------------------------------------------

  function corsHeaders(request) {
    const origin = request.headers.get('origin');
    if (origin && cfg.allowedOrigins.has(origin)) return { 'access-control-allow-origin': origin, vary: 'Origin' };
    return { vary: 'Origin' };
  }

  function wantsJson(request) {
    const accept = (request.headers.get('accept') || '').toLowerCase();
    const type = (request.headers.get('content-type') || '').toLowerCase();
    return accept.includes('application/json') || type.startsWith('application/json');
  }

  function json(request, status, body, extra = {}) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...BASE_HEADERS, ...corsHeaders(request), 'content-type': 'application/json; charset=utf-8', ...extra },
    });
  }

  function text(status, body, extra = {}) {
    return new Response(body, { status, headers: { ...BASE_HEADERS, 'content-type': 'text/plain; charset=utf-8', ...extra } });
  }

  /** The answer for fetch (JSON) or for a plain HTML form (303 to a result page of the site). */
  function result(request, status, state, lang, extra = {}) {
    if (wantsJson(request)) {
      const body = { ok: status < 400, state };
      if (extra.field) body.field = extra.field;
      return json(request, status, body, extra.headers);
    }
    return new Response(null, {
      status: 303,
      headers: { ...BASE_HEADERS, location: resultUrl(lang, state), ...(extra.headers || {}) },
    });
  }

  function originAllowed(request, { allowMissing, self = false }) {
    const ok = (o) => cfg.allowedOrigins.has(o) || (self && o === publicOrigin);
    const origin = request.headers.get('origin');
    if (origin) return ok(origin);
    const referer = request.headers.get('referer');
    if (referer) {
      try {
        return ok(new URL(referer).origin);
      } catch {
        return false;
      }
    }
    return allowMissing;
  }

  let pageCsp = null;
  async function pageHeaders() {
    if (!pageCsp) {
      const digest = await crypto.subtle.digest('SHA-256', enc.encode(PAGE_STYLE));
      let bin = '';
      for (const b of new Uint8Array(digest)) bin += String.fromCharCode(b);
      // form-action covers the 303 that follows the post, which goes to the result pages of the site.
      const targets = new Set(["'self'"]);
      for (const u of [resultUrl('en', 'confirmed'), site]) {
        try { targets.add(new URL(u).origin); } catch { /* ignore */ }
      }
      pageCsp = `default-src 'none'; style-src 'sha256-${btoa(bin)}'; form-action ${[...targets].join(' ')}; `
        + "frame-ancestors 'none'; base-uri 'none'";
    }
    // same-origin, not no-referrer: with no-referrer browsers send "Origin: null" on the form post.
    return { ...BASE_HEADERS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': pageCsp,
      'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex' };
  }

  function actionText(lang, kind) {
    const own = copy[lang]?.action || {};
    const base = ACTION_COPY[lang] || ACTION_COPY.en;
    return { ...base[kind], ...(own[kind] || {}), back: own.back || base.back };
  }

  /** The page behind a confirm or leave link: one key that posts the token. A GET alone changes nothing. */
  async function actionPage(kind, lang, token) {
    const c = actionText(lang, kind);
    const action = serviceUrl(kind, { lang });
    const home = site ? `${site}${lang}/` : '';
    const html = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(c.title.replace(/\.$/, ''))} · ANet Card</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<main>
<p class="mark">ANet Card</p>
<h1>${escapeHtml(c.title)}</h1>
<p>${escapeHtml(c.text)}</p>
<form method="post" action="${escapeHtml(action)}">
<input type="hidden" name="token" value="${escapeHtml(token)}">
<button type="submit"><span class="key" aria-hidden="true">A</span><span>${escapeHtml(c.button)}</span></button>
</form>
${home ? `<p class="back"><a href="${escapeHtml(home)}">${escapeHtml(c.back)}</a></p>` : ''}
</main>
</body>
</html>
`;
    return new Response(html, { status: 200, headers: await pageHeaders() });
  }

  // --- mail ---------------------------------------------------------------------------------------------------

  function unsubscribeHeaders(leaveUrl) {
    const targets = [`<${leaveUrl}>`];
    if (cfg.unsubscribeMailto) targets.push(`<mailto:${cfg.unsubscribeMailto}?subject=unsubscribe>`);
    return { 'List-Unsubscribe': targets.join(', '), 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
  }

  function confirmMail(lang, to, { confirmUrl, leaveUrl, t }) {
    const c = copy[lang];
    const values = {
      date: formatDate(t, lang), site: siteHost, days: cfg.PENDING_DAYS, confirm_url: confirmUrl, leave_url: leaveUrl,
      company_name: cfg.companyName, company_address: cfg.companyAddress, privacy_url: privacyUrl(lang),
    };
    return {
      from: cfg.mailFrom, replyTo: cfg.replyTo || undefined, to,
      subject: fill(c.confirm.subject, values), text: fill(c.confirm.body, values),
      headers: { ...unsubscribeHeaders(leaveUrl), 'Auto-Submitted': 'auto-generated', 'Content-Language': lang },
    };
  }

  function welcomeMail(lang, to, { leaveUrl, joinedAt }) {
    const c = copy[lang];
    const values = {
      joined_date: formatDate(joinedAt, lang), site: siteHost, leave_url: leaveUrl,
      company_name: cfg.companyName, company_address: cfg.companyAddress, privacy_url: privacyUrl(lang),
    };
    return {
      from: cfg.mailFrom, replyTo: cfg.replyTo || undefined, to,
      subject: fill(c.welcome.subject, values), text: fill(c.welcome.body, values),
      headers: { ...unsubscribeHeaders(leaveUrl), 'Content-Language': lang },
    };
  }

  async function sendMail(kind, lang, message) {
    try {
      await mailer.send(message);
      log('info', 'mail.sent', { kind, lang });
    } catch (e) {
      // Only the error text, with anything that looks like an address removed (SMTP servers echo recipients).
      log('error', 'mail.failed', { kind, lang, reason: safeReason(e) });
    }
  }

  // --- endpoints ----------------------------------------------------------------------------------------------

  async function join(request, ctx) {
    const t = now();
    if (!originAllowed(request, { allowMissing: cfg.allowNoOrigin })) {
      log('warn', 'join.origin_refused');
      return json(request, 403, { ok: false, state: 'error', field: 'origin' });
    }
    let fields;
    try {
      fields = await parseBody(request, MAX_JOIN_BODY);
    } catch (e) {
      if (e instanceof HttpError) return result(request, e.status, e.state, 'en', { field: e.field });
      throw e;
    }
    const langRaw = str(fields.language ?? fields.lang, 8);
    const lang = LANGS.includes(langRaw) ? langRaw : 'en';

    const retry = await networkLimited(ctx.ip, t);
    if (retry) {
      log('info', 'join.network_limited');
      return result(request, 429, 'busy', lang, { headers: { 'retry-after': String(retry) } });
    }

    // The honeypot answers exactly like a successful sign-up and does nothing.
    const honey = fields[cfg.honeypot];
    if (honey !== undefined && honey !== '' && honey !== null) {
      log('info', 'join.trapped');
      return result(request, 202, 'check-mail', lang);
    }
    // A form sent faster than a person can fill it is not silently dropped: the page is asked to send it again.
    const elapsedRaw = str(fields.elapsed ?? fields.t, 20);
    const elapsed = elapsedRaw ? Number(elapsedRaw) : NaN;
    if (Number.isFinite(elapsed) && elapsed < cfg.MIN_FILL_MS) {
      log('info', 'join.too_fast');
      return result(request, 400, 'invalid', lang, { field: 'retry' });
    }

    const rawEmail = str(fields.email, 320);
    const email = rawEmail ? normalizeEmail(rawEmail) : null;
    if (!email) return result(request, 400, 'invalid', lang, { field: 'email' });
    if (!truthy(fields.consent)) return result(request, 400, 'invalid', lang, { field: 'consent' });
    const version = str(fields.consent_version, 32);
    if (!version || !VERSION_RE.test(version)
      || (cfg.consentVersions.length && !cfg.consentVersions.includes(version))) {
      return result(request, 400, 'invalid', lang, { field: 'consent_version' });
    }
    const colourRaw = str(fields.colour ?? fields.color, 20);
    const colour = COLOURS.includes(colourRaw) ? colourRaw : null;
    const source = sourcePath(str(fields.source, 300));

    // Per recipient domain: the same two statements for every valid request, so the time says nothing.
    const domain = canonicalMailbox(email).split('@')[1];
    const domainLimit = cfg.largeDomains.has(domain) ? cfg.RATE_PROVIDER_HOUR : cfg.RATE_DOMAIN_HOUR;
    if (!(await allow(`dom:h:${await hmacHex(cfg.hashKey, `domain:${domain}`)}`, HOUR, domainLimit, t))) {
      log('warn', 'join.domain_limited');
      return result(request, 429, 'busy', lang, { headers: { 'retry-after': '3600' } });
    }

    // Circuit breaker for the whole service. Every accepted request counts, whether a mail follows or not, so the
    // counter does not show whether an address is already on the list.
    for (const [key, span, name] of [['mail:h', HOUR, 'RATE_MAIL_HOUR'], ['mail:d', DAY, 'RATE_MAIL_DAY']]) {
      const budget = await count(key, span, cfg[name], t);
      if (budget.ok) continue;
      if (budget.n === cfg[name] + 1) log('error', 'join.mail_budget_exhausted', { limit: cfg[name], per: span === DAY ? 'day' : 'hour' });
      else log('info', 'join.mail_budget_exhausted');
      const wait = span === HOUR ? 3600 : Math.ceil((span - (t % span)) / 1000);
      return result(request, 429, 'busy', lang, { headers: { 'retry-after': String(wait) } });
    }

    // Everything that depends on the address happens after the answer, so new, pending and confirmed addresses
    // are answered in the same time with the same words.
    ctx.defer(later('join', () => enlist({ email, lang, colour, version, source, t }), cfg.DEFER_JITTER_MS));
    return result(request, 202, 'check-mail', lang);
  }

  async function mailboxHash(email) {
    return hmacHex(cfg.hashKey, `mailbox:${canonicalMailbox(email)}`);
  }

  /** The address part of a sign-up, run after the answer. */
  async function enlist({ email, lang, colour, version, source, t }) {
    const emailHash = await hmacHex(cfg.hashKey, `email:${email}`);
    const box = await mailboxHash(email);
    // Limits per mailbox (plus-tags and Gmail dots count as one), not per spelling of the address.
    const okDay = await allow(`addr:d:${box}`, DAY, cfg.RATE_ADDR_DAY, t);
    const okGap = await allow(`addr:g:${box}`, cfg.RATE_ADDR_GAP_S * 1000, 1, t);
    if (!okDay || !okGap) {
      log('info', 'join.address_limited');
      return;
    }
    // Reserve one mail for the mailbox in one statement: refused while it is suppressed or has had RATE_ADDR_TOTAL.
    const reserved = await q.get(
      `INSERT INTO mailboxes (hash, mails, last_mail_at) VALUES (?, 1, ?)
       ON CONFLICT (hash) DO UPDATE SET mails = mails + 1, last_mail_at = excluded.last_mail_at
       WHERE mailboxes.mails < ? AND COALESCE(mailboxes.suppressed_until, 0) <= ?
       RETURNING mails`, [box, t, cfg.RATE_ADDR_TOTAL, t]);
    if (!reserved) {
      log('info', 'join.address_limited');
      return;
    }
    // New address: insert. Pending address: a new mail with new links goes out; each confirmation link carries
    // the consent data of its own request. Confirmed address: nothing changes and nothing is sent.
    const row = await q.get(
      `INSERT INTO subscribers (email_hash, email, status, language, colour, consent_version, source, joined_at)
       VALUES (?, ?, 'pending', ?, ?, ?, ?, ?)
       ON CONFLICT (email_hash) DO UPDATE SET email = excluded.email, language = excluded.language,
         colour = excluded.colour, consent_version = excluded.consent_version, source = excluded.source,
         joined_at = excluded.joined_at
       WHERE subscribers.status = 'pending'
       RETURNING id`,
      [emailHash, email, lang, colour, version, source, t]);
    if (!row) {
      await q.run('UPDATE mailboxes SET mails = mails - 1 WHERE hash = ? AND mails > 0', [box]);
      return;
    }
    const confirmToken = randomToken();
    const leaveToken = randomToken();
    await q.batch([
      [`INSERT INTO tokens (hash, subscriber_id, purpose, created_at, expires_at, language, colour, consent_version, source,
          requested_at) VALUES (?, ?, 'confirm', ?, ?, ?, ?, ?, ?, ?)`,
      [await sha256Hex(confirmToken), row.id, t, t + cfg.PENDING_DAYS * DAY, lang, colour, version, source, t]],
      ["INSERT INTO tokens (hash, subscriber_id, purpose, created_at, expires_at) VALUES (?, ?, 'leave', ?, ?)",
        [await sha256Hex(leaveToken), row.id, t, t + cfg.LEAVE_LINK_DAYS * DAY]],
    ]);
    await sendMail('confirm', lang, confirmMail(lang, email, {
      confirmUrl: serviceUrl('confirm', { token: confirmToken, lang }),
      leaveUrl: serviceUrl('leave', { token: leaveToken, lang }),
      t,
    }));
  }

  function sourcePath(raw) {
    if (!raw) return null;
    try {
      const u = new URL(raw, site || 'https://invalid.example/');
      if (raw.startsWith('/') || cfg.allowedOrigins.has(u.origin) || (site && u.origin === new URL(site).origin)) {
        return u.pathname.slice(0, 200);
      }
    } catch { /* ignore */ }
    return null;
  }

  async function tokenRow(token, purposes) {
    if (!TOKEN_RE.test(token || '')) return null;
    const row = await q.get(
      `SELECT t.hash, t.purpose, t.subscriber_id, t.language AS t_language, t.colour AS t_colour,
              t.consent_version AS t_consent_version, t.source AS t_source, t.requested_at AS t_requested_at,
              s.status, s.language, s.email_hash, s.joined_at
         FROM tokens t LEFT JOIN subscribers s ON s.id = t.subscriber_id
        WHERE t.hash = ? AND t.expires_at > ?`,
      [await sha256Hex(token), now()]);
    if (!row || !purposes.includes(row.purpose)) return null;
    if (row.purpose !== 'spent' && !row.status) return null;
    return row;
  }

  /** Reads token, language and the one-click marker from the query and, for POST, from the body. */
  async function linkInput(request) {
    const url = new URL(request.url);
    const out = {
      lang: LANGS.includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : 'en',
      token: url.searchParams.get('token'),
      oneClick: false,
    };
    if (request.method === 'POST') {
      if (!originAllowed(request, { allowMissing: true, self: true })) {
        out.response = json(request, 403, { ok: false, state: 'error', field: 'origin' });
        return out;
      }
      let fields;
      try {
        fields = await parseBody(request, MAX_LEAVE_BODY);
      } catch (e) {
        if (!(e instanceof HttpError)) throw e;
        out.response = result(request, e.status, e.state, out.lang, { field: e.field });
        return out;
      }
      out.oneClick = fields['List-Unsubscribe'] === 'One-Click';
      if (!out.token && typeof fields.token === 'string') out.token = fields.token;
      if (LANGS.includes(fields.lang)) out.lang = fields.lang;
    }
    return out;
  }

  /** Unknown or expired link: counted against the network, then answered. */
  async function linkFailed(request, ctx, t, lang, oneClick) {
    if (await tokenLimited(ctx.ip, t)) {
      return oneClick ? text(429, 'Too many requests.\n', { 'retry-after': '3600' })
        : result(request, 429, 'busy', lang, { headers: { 'retry-after': '3600' } });
    }
    await tokenFailed(ctx.ip, t);
    return oneClick ? text(404, 'Unknown or expired link.\n') : result(request, 404, 'link-expired', lang);
  }

  async function confirm(request, ctx) {
    const t = now();
    const input = await linkInput(request);
    if (input.response) return input.response;
    const row = await tokenRow(input.token, ['confirm']);
    if (!row) return linkFailed(request, ctx, t, input.lang, false);
    const lang = row.t_language || row.language;
    if (row.status === 'confirmed') return result(request, 200, 'confirmed', row.language);
    // Opening the link shows a page with one key; mail scanners that follow links therefore confirm nothing.
    if (request.method === 'GET') return actionPage('confirm', lang, input.token);
    await confirmSubscriber(row, t, ctx);
    return result(request, 200, 'confirmed', lang);
  }

  async function confirmSubscriber(row, t, ctx) {
    const id = row.subscriber_id;
    const welcomeToken = cfg.welcomeMail ? randomToken() : null;
    // One transaction: the status, the consent data of this very link, the proof and the welcome link change together,
    // so a leave that runs at the same time sees either the pending or the confirmed address, never half of it.
    const statements = [
      // The consent data of the link that was opened (null only for links from before tokens carried it).
      [`UPDATE subscribers SET status = 'confirmed', confirmed_at = ?,
          language = CASE WHEN ? IS NULL THEN language ELSE ? END,
          colour = CASE WHEN ? IS NULL THEN colour ELSE ? END,
          consent_version = CASE WHEN ? IS NULL THEN consent_version ELSE ? END,
          source = CASE WHEN ? IS NULL THEN source ELSE ? END,
          joined_at = COALESCE(?, joined_at)
        WHERE id = ? AND status = 'pending'
        RETURNING email, language, joined_at`,
      [t, row.t_requested_at, row.t_language, row.t_requested_at, row.t_colour, row.t_requested_at, row.t_consent_version,
        row.t_requested_at, row.t_source, row.t_requested_at, id]],
      [`INSERT INTO consent_log (email_hash, event, at, requested_at, consent_version, language, source)
        SELECT email_hash, 'confirmed', confirmed_at, joined_at, consent_version, language, source FROM subscribers s
         WHERE s.id = ? AND s.status = 'confirmed' AND s.confirmed_at = ?
           AND NOT EXISTS (SELECT 1 FROM consent_log c WHERE c.email_hash = s.email_hash AND c.event = 'confirmed'
                           AND c.at = s.confirmed_at)`, [id, t]],
    ];
    if (welcomeToken) {
      statements.push([`INSERT INTO tokens (hash, subscriber_id, purpose, created_at, expires_at)
        SELECT ?, id, 'leave', ?, ? FROM subscribers WHERE id = ? AND status = 'confirmed' AND confirmed_at = ?`,
      [await sha256Hex(welcomeToken), t, t + cfg.LEAVE_LINK_DAYS * DAY, id, t]]);
    }
    const [updated] = await q.batch(statements);
    const s = updated[0];
    if (!s) return; // confirmed a moment ago by another request, or removed meanwhile
    log('info', 'confirm.done', { lang: s.language });
    if (welcomeToken) {
      ctx.defer(later('welcome', async () => {
        // Not to an address that left between the confirmation and now.
        if (!(await q.get("SELECT 1 AS ok FROM subscribers WHERE id = ? AND status = 'confirmed'", [id]))) return;
        await sendMail('welcome', s.language, welcomeMail(s.language, s.email, {
          leaveUrl: serviceUrl('leave', { token: welcomeToken, lang: s.language }), joinedAt: s.joined_at,
        }));
      }));
    }
  }

  async function leave(request, ctx) {
    const t = now();
    const input = await linkInput(request);
    if (input.response) return input.response;
    const { oneClick } = input;
    const row = await tokenRow(input.token, ['leave', 'spent']);
    if (!row) return linkFailed(request, ctx, t, input.lang, oneClick);
    const rowLang = row.language || input.lang;
    if (row.purpose === 'spent') {
      return oneClick ? text(200, `${copy[rowLang]?.left || copy.en.left}\n`) : result(request, 200, 'left', rowLang);
    }
    // GET shows the page with the key "Leave the list"; the RFC 8058 one-click POST of mail programs acts at once.
    if (request.method === 'GET') return actionPage('leave', rowLang, input.token);
    const was = await removeSubscriber(row.subscriber_id, t);
    log('info', 'leave.done', { lang: rowLang, was: was || 'gone', oneClick });
    if (oneClick) return text(200, `${copy[rowLang]?.left || copy.en.left}\n`);
    return result(request, 200, 'left', rowLang);
  }

  /** Removes one subscriber; returns the status it had ('pending', 'confirmed') or null if it was gone already. */
  async function removeSubscriber(id, t, { reason = null } = {}) {
    const [, , , deleted] = await q.batch([
      // Proof of withdrawal for a confirmed address, decided inside the same transaction as the deletion.
      [`INSERT INTO consent_log (email_hash, event, at, source)
        SELECT email_hash, 'left', ?, ? FROM subscribers WHERE id = ? AND status = 'confirmed'`, [t, reason, id]],
      ["DELETE FROM tokens WHERE subscriber_id = ? AND purpose = 'confirm'", [id]],
      ["UPDATE tokens SET subscriber_id = NULL, purpose = 'spent' WHERE subscriber_id = ? AND purpose = 'leave'", [id]],
      ['DELETE FROM subscribers WHERE id = ? RETURNING status, email', [id]],
    ]);
    const gone = deleted[0];
    // A never-confirmed address removed through its own link: no new confirmation mails to that mailbox for a while,
    // so that removing an unwanted sign-up does not invite the next one.
    if (gone && gone.status === 'pending') await suppress(gone.email, t);
    await q.purge();
    return gone ? gone.status : null;
  }

  async function suppress(email, t) {
    if (!cfg.SUPPRESS_DAYS) return;
    await q.run(`INSERT INTO mailboxes (hash, mails, suppressed_until) VALUES (?, 0, ?)
      ON CONFLICT (hash) DO UPDATE SET suppressed_until = excluded.suppressed_until`,
    [await mailboxHash(email), t + cfg.SUPPRESS_DAYS * DAY]);
  }

  async function authorised(request, ctx) {
    if (!cfg.exportSecret) return { response: text(404, 'Not found.\n') };
    const t = now();
    const nh = await networkHash(ctx.ip, t);
    if ((await peek(`adm:${nh}`, HOUR, t)) >= cfg.RATE_ADMIN_HOUR) {
      return { response: text(429, 'Too many failed attempts.\n', { 'retry-after': '3600' }) };
    }
    const header = request.headers.get('authorization') || '';
    const m = /^Bearer\s+(\S+)$/.exec(header);
    if (!m || !(await constantTimeEqual(m[1], cfg.exportSecret))) {
      await allow(`adm:${nh}`, HOUR, Number.MAX_SAFE_INTEGER, t);
      log('warn', 'admin.refused');
      return { response: text(401, 'Unauthorised.\n', { 'www-authenticate': 'Bearer' }) };
    }
    return {};
  }

  async function exportList(request, ctx) {
    const auth = await authorised(request, ctx);
    if (auth.response) return auth.response;
    const url = new URL(request.url);
    const format = url.searchParams.get('format') || 'csv';
    const status = url.searchParams.get('status') || 'confirmed';
    const links = url.searchParams.get('links') === '1';
    if (!['csv', 'json'].includes(format) || !['confirmed', 'pending', 'all'].includes(status)) {
      return text(400, 'format must be csv or json; status must be confirmed, pending or all.\n');
    }
    const rows = await exportRows({ status, links });
    log('info', 'export.done', { format, status, links, count: rows.length });
    const stamp = new Date(now()).toISOString().slice(0, 10);
    if (format === 'json') {
      return new Response(JSON.stringify({ exported_at: new Date(now()).toISOString(), count: rows.length, rows }, null, 1), {
        status: 200,
        headers: { ...BASE_HEADERS, 'content-type': 'application/json; charset=utf-8',
          'content-disposition': `attachment; filename="anet-list-${stamp}.json"` },
      });
    }
    return new Response(toCsv(rows, links), {
      status: 200,
      headers: { ...BASE_HEADERS, 'content-type': 'text/csv; charset=utf-8',
        'content-disposition': `attachment; filename="anet-list-${stamp}.csv"` },
    });
  }

  const EXPORT_COLUMNS = ['email', 'status', 'language', 'colour', 'consent_version', 'source', 'joined_at', 'confirmed_at'];

  function csvCell(v) {
    let s = v === null || v === undefined ? '' : String(v);
    // Cells that a spreadsheet would read as a formula get one leading apostrophe (OWASP "CSV injection"). A value that
    // itself starts with an apostrophe gets one too, so the rule is exact: remove one leading apostrophe, if there
    // is one, to get the value back. For mailings use the JSON export, which is not escaped.
    if (/^[=+\-@\t\r|%']/.test(s)) s = `'${s}`;
    return /[",\r\n']/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function toCsv(rows, links) {
    const cols = links ? [...EXPORT_COLUMNS, 'leave_url', 'privacy_url'] : EXPORT_COLUMNS;
    return `${[cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\r\n')}\r\n`;
  }

  async function exportRows({ status = 'confirmed', links = false } = {}) {
    const where = status === 'all' ? '' : 'WHERE status = ?';
    const rows = await q.all(
      `SELECT id, email, status, language, colour, consent_version, source, joined_at, confirmed_at
         FROM subscribers ${where} ORDER BY id`, status === 'all' ? [] : [status]);
    const t = now();
    const out = [];
    for (const r of rows) {
      const o = {
        email: r.email, status: r.status, language: r.language, colour: r.colour || '',
        consent_version: r.consent_version, source: r.source || '',
        joined_at: new Date(r.joined_at).toISOString(),
        confirmed_at: r.confirmed_at ? new Date(r.confirmed_at).toISOString() : '',
      };
      if (links) {
        // A fresh leave link per row, for the owner's own mailing; only its hash is stored.
        const token = randomToken();
        await q.run('INSERT INTO tokens (hash, subscriber_id, purpose, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
          [await sha256Hex(token), r.id, 'leave', t, t + cfg.LEAVE_LINK_DAYS * DAY]);
        o.leave_url = serviceUrl('leave', { token, lang: r.language });
        o.privacy_url = privacyUrl(r.language);
      }
      out.push(o);
    }
    return out;
  }

  async function eraseRequest(request, ctx) {
    const auth = await authorised(request, ctx);
    if (auth.response) return auth.response;
    let fields;
    try {
      fields = await parseBody(request, MAX_LEAVE_BODY);
    } catch (e) {
      if (e instanceof HttpError) return text(e.status, 'Bad request.\n');
      throw e;
    }
    const email = normalizeEmail(str(fields.email, 320) || '');
    if (!email) return text(400, 'A valid email field is needed.\n');
    const counts = await erase(email);
    return new Response(JSON.stringify({ ok: true, ...counts }), {
      status: 200, headers: { ...BASE_HEADERS, 'content-type': 'application/json; charset=utf-8' },
    });
  }

  /**
   * Deletion on request: removes the address, its tokens and its consent record. What stays is a suppression entry
   * (a keyed hash of the mailbox and a date, no address) for SUPPRESS_DAYS, so that the next stranger's sign-up does
   * not start the mails again at once.
   */
  async function erase(email) {
    const norm = normalizeEmail(email);
    if (!norm) throw new Error('not a valid address');
    const t = now();
    const h = await hmacHex(cfg.hashKey, `email:${norm}`);
    const [tok, subs, proof] = await q.batch([
      ['DELETE FROM tokens WHERE subscriber_id IN (SELECT id FROM subscribers WHERE email_hash = ?) RETURNING 1 AS x', [h]],
      ['DELETE FROM subscribers WHERE email_hash = ? RETURNING 1 AS x', [h]],
      ['DELETE FROM consent_log WHERE email_hash = ? RETURNING 1 AS x', [h]],
    ]);
    await suppress(norm, t);
    await q.purge();
    const counts = { subscribers: subs.length, tokens: tok.length, proof: proof.length };
    log('info', 'erase.done', { subscribers: counts.subscribers, proof: counts.proof });
    return counts;
  }

  /** Daily clean-up; safe to run more often. */
  async function cleanup() {
    const t = now();
    const cutoff = t - cfg.PENDING_DAYS * DAY;
    const today = new Date(t).toISOString().slice(0, 10);
    const res = {};
    res.pendingTokens = (await q.run(
      "DELETE FROM tokens WHERE subscriber_id IN (SELECT id FROM subscribers WHERE status = 'pending' AND joined_at < ?)",
      [cutoff])).changes;
    res.pending = (await q.run("DELETE FROM subscribers WHERE status = 'pending' AND joined_at < ?", [cutoff])).changes;

    // Confirmed addresses: no later than CAMPAIGN_GRACE_DAYS after CAMPAIGN_END, or RETAIN_CONFIRMED_DAYS after
    // joining when no campaign had started by then (as the privacy notice says). Each deletion leaves a 'left' proof.
    const campaignOver = cfg.campaignEnd !== null && t >= cfg.campaignEnd + cfg.CAMPAIGN_GRACE_DAYS * DAY;
    const keepDays = cfg.RETAIN_CONFIRMED_DAYS * DAY;
    const where = `status = 'confirmed' AND (? = 1 OR (joined_at < ? AND (? IS NULL OR ? > joined_at + ?)))`;
    const wp = [campaignOver ? 1 : 0, t - keepDays, cfg.campaignStart, cfg.campaignStart, keepDays];
    const [, , , expired] = await q.batch([
      [`INSERT INTO consent_log (email_hash, event, at, source) SELECT email_hash, 'left', ?, 'retention'
         FROM subscribers WHERE ${where}`, [t, ...wp]],
      [`DELETE FROM tokens WHERE purpose = 'confirm' AND subscriber_id IN (SELECT id FROM subscribers WHERE ${where})`, wp],
      [`UPDATE tokens SET subscriber_id = NULL, purpose = 'spent'
         WHERE purpose = 'leave' AND subscriber_id IN (SELECT id FROM subscribers WHERE ${where})`, wp],
      [`DELETE FROM subscribers WHERE ${where} RETURNING 1 AS x`, wp],
    ]);
    res.retired = expired.length;

    res.tokens = (await q.run('DELETE FROM tokens WHERE expires_at <= ?', [t])).changes;
    res.mailboxes = (await q.run(
      'DELETE FROM mailboxes WHERE COALESCE(last_mail_at, 0) < ? AND COALESCE(suppressed_until, 0) <= ?', [cutoff, t])).changes;
    res.rate = (await q.run('DELETE FROM rate WHERE w < ?', [t - 2 * DAY])).changes;
    res.salts = (await q.run('DELETE FROM salts WHERE day <> ?', [today])).changes;
    if (saltCache.day !== today) saltCache.day = '';
    res.proof = (await q.run(
      `DELETE FROM consent_log WHERE email_hash IN (
         SELECT email_hash FROM consent_log GROUP BY email_hash HAVING MAX(at) < ?)
       AND email_hash NOT IN (SELECT email_hash FROM subscribers)`,
      [t - cfg.RETAIN_PROOF_DAYS * DAY])).changes;
    await q.purge();
    log('info', 'cleanup.done', res);
    return res;
  }

  function preflight(request) {
    const origin = request.headers.get('origin');
    if (!origin || !cfg.allowedOrigins.has(origin)) return new Response(null, { status: 403, headers: { vary: 'Origin' } });
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': 'content-type, accept',
        'access-control-max-age': '86400',
        vary: 'Origin',
      },
    });
  }

  const prefix = cfg.publicUrl ? new URL(cfg.publicUrl).pathname.replace(/\/$/, '') : '';

  /** Handles one request. ctx: { ip, defer(promise) }. */
  async function handle(request, ctx = {}) {
    const c = { ip: ctx.ip || '', defer: ctx.defer || ((p) => p.catch(() => {})) };
    let path = new URL(request.url).pathname;
    if (prefix && path.startsWith(`${prefix}/`)) path = path.slice(prefix.length);
    const m = request.method;
    try {
      switch (path) {
        case '/join':
          if (m === 'OPTIONS') return preflight(request);
          if (m === 'POST') return await join(request, c);
          break;
        case '/confirm':
        case '/leave':
          // HEAD (link checkers) neither acts nor looks anything up.
          if (m === 'HEAD') return new Response(null, { status: 200, headers: BASE_HEADERS });
          if (m === 'GET' || m === 'POST') return await (path === '/confirm' ? confirm : leave)(request, c);
          break;
        case '/export':
          if (m === 'GET') return await exportList(request, c);
          break;
        case '/erase':
          if (m === 'POST') return await eraseRequest(request, c);
          break;
        case '/health':
          if (m === 'GET') return json(request, 200, { ok: true });
          break;
        default:
          return text(404, 'Not found.\n');
      }
      return text(405, 'Method not allowed.\n', { allow: allowFor(path) });
    } catch (e) {
      log('error', 'request.failed', { path, reason: safeReason(e) });
      return result(request, 500, 'error', 'en');
    }
  }

  function allowFor(path) {
    return { '/join': 'POST, OPTIONS', '/confirm': 'GET, HEAD, POST', '/leave': 'GET, HEAD, POST', '/export': 'GET',
      '/erase': 'POST', '/health': 'GET' }[path] || '';
  }

  return { handle, cleanup, erase, exportRows, _networkHash: networkHash };
}
