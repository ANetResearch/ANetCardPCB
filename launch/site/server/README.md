# ANet Card waiting list: reference service

A small service that keeps the waiting list for the ANet Card landing page. It runs in one of two ways with the same
logic (`core.mjs`):

- **Cloudflare Workers with D1** (`worker.mjs`): no server to maintain; the daily clean-up runs as a cron trigger.
- **Node 22 with SQLite** (`node.mjs`): one process behind a TLS reverse proxy on any Linux host.

What it does: double opt-in sign-up with plain-text mail in English, French and Spanish; confirm and leave links that
open a small page with one key (opening a link alone changes nothing); one-click leaving for mail programs (RFC 8058);
an export for the owner; deletion on request; a daily clean-up that also ends the retention of confirmed addresses. What it does not do: cookies, tracking pixels, tracked
links, HTML mail, third-party scripts, captchas, or any logging of addresses or network addresses.

Contents: [1 Owner decisions](#1-what-the-owner-must-decide) · [2 Cloudflare](#2-deployment-a-cloudflare-workers-with-d1) ·
[3 Node](#3-deployment-b-node-22-on-a-linux-host) · [4 Mail](#4-mail-provider-and-dns) · [5 Site contract](#5-contract-with-the-landing-page) ·
[6 Configuration](#6-configuration-reference) · [7 Operation](#7-operation) · [8 Data](#8-data-kept-and-for-how-long) ·
[9 Security](#9-security-measures-and-known-limits) · [10 Tests](#10-tests)

## 1. What the owner must decide

Nothing can go live until these are settled. Each maps to a setting.

| Decision | Setting | Notes |
| --- | --- | --- |
| **Controller**: the legal entity that keeps the list, with a postal address. Decided: Chatchat Technology (HK) Limited, Room A5, 7/F, Astoria Building, No. 34 Ashley Road, Tsim Sha Tsui, Kowloon, Hong Kong | `COMPANY_NAME`, `COMPANY_ADDRESS` | Printed in every mail (CAN-SPAM requires a valid postal address; GDPR Art. 13 requires the controller's identity). The same entity and address stand in the foot of the page and in the privacy notice (`config.json` -> `company.*`): change both places together. Open: EU and UK representatives (GDPR Art. 27) are a legal question. |
| **Domains**: where the page lives and where this service answers | `SITE_URL`, `PUBLIC_URL`, `ALLOWED_ORIGINS` | Recommended: the service on a sub-domain of the site's domain, for example `list.example.org`. Links in mails point to `PUBLIC_URL`. |
| **Sender address** | `MAIL_FROM`, optional `MAIL_REPLY_TO`, `UNSUBSCRIBE_MAILTO` | An address on a domain you control, with SPF, DKIM and DMARC set up at the mail provider. Replies should reach a person. |
| **Hosting**: Cloudflare or an own server | section 2 or 3 | Cloudflare D1 keeps point-in-time history (Time Travel, 30 days on paid plans, 7 on free), so deleted addresses remain in that history for that long. Say so in the privacy notice, or use the Node variant. |
| **Mail provider** and its country | `MAIL_PROVIDER` and section 4 | Needs a data processing agreement (GDPR Art. 28). An EU-hosted provider avoids transfer questions. Open and click tracking must be off (the presets switch it off). |
| **Consent text version** | `CONSENT_VERSIONS` | The form sends the version of the consent text it showed. Archive the exact text of every version; the service stores only the version. |
| **Retention** | `PENDING_DAYS` (14), `RETAIN_CONFIRMED_DAYS` (730), `CAMPAIGN_START`, `CAMPAIGN_END`, `CAMPAIGN_GRACE_DAYS` (30), `RETAIN_PROOF_DAYS` (1095), `LEAVE_LINK_DAYS` (400), `SUPPRESS_DAYS` (60) | Must match the privacy notice and the form text word for word. The notice promises deletion of confirmed addresses "no later than 30 days after the campaign ends, or 24 months after you joined if no campaign has started by then": set `CAMPAIGN_START` when the campaign starts and `CAMPAIGN_END` as soon as its end is known (section 8). Note: an earlier research draft said 7 days for unconfirmed addresses; this service and the brief use 14. |
| **Who holds the export secret** and where exports are kept | `EXPORT_SECRET` | An export is a file of personal data. Delete it after use. |
| **Result pages on the site** | `RESULT_URL` | See section 5.3. |
| **Welcome mail** after confirmation | `WELCOME_MAIL=1` | Off by default. The page promises "one mail to confirm, one when it can be backed, at most one a month in between"; a welcome mail is one more. If it is switched on, all three languages need `welcome` in their mail texts. |

## 2. Deployment A: Cloudflare Workers with D1

Needs: a Cloudflare account with the site's domain as a zone, Node 22, and about 20 minutes. All commands run in
`launch/site/server/`. Wrangler is not part of the site's dependencies; `npx` fetches the pinned version.

```sh
cd launch/site/server
npx --yes wrangler@4.177.0 login
npx --yes wrangler@4.177.0 d1 create anet-list            # prints database_id
cp wrangler.toml.example wrangler.toml                     # wrangler.toml is not committed; fill in every OWNER value
npx --yes wrangler@4.177.0 d1 execute anet-list --remote --file schema.sql

# Secrets: never in wrangler.toml, never in the repository.
openssl rand -base64 48 | npx --yes wrangler@4.177.0 secret put HASH_KEY
openssl rand -base64 48 | npx --yes wrangler@4.177.0 secret put EXPORT_SECRET   # note it in your password manager first
npx --yes wrangler@4.177.0 secret put MAIL_API_KEY                               # or SMTP_PASS for MAIL_PROVIDER=smtp

npx --yes wrangler@4.177.0 deploy                         # runs build-copy.mjs first (mail texts are bundled)
curl -s https://list.example.org/health                   # {"ok":true}
```

To keep the export secret, generate it first (`openssl rand -base64 48`), store it, then paste it into
`wrangler secret put EXPORT_SECRET`. `HASH_KEY` must never change after the first sign-up (see section 7.5).

A D1 database created from an `schema.sql` older than 2026-12-24 (second revision) lacks the consent columns of
`tokens`; add them once with `ALTER TABLE tokens ADD COLUMN language TEXT;` and the same for `colour TEXT`,
`consent_version TEXT`, `source TEXT` and `requested_at INTEGER`, then run `schema.sql` again (it creates the new
table `mailboxes`). The Node variant does this by itself at start.

If the configuration is incomplete the Worker answers `503 Service not configured.` and writes the list of missing
settings to its log (`npx wrangler@4.177.0 tail`). Re-deploy after the mail texts in `src/copy/mail-*.json` change.

Cron: `wrangler.toml.example` sets `17 3 * * *` (03:17 UTC daily) for the clean-up.

## 3. Deployment B: Node 22 on a Linux host

### 3.1 Page and list on one host, with the scripts in `deploy/`

For a Debian or Ubuntu host with nginx, certbot and Node 22.13 or newer. The page is served at `https://<name>/`, the service at
`https://<name>/api/list/`. From the workstation, in `launch/site/`:

```sh
server/deploy/publish.sh root@card.example.org card.example.org            # build, copy, set up; the list is still kept by mail
ssh -t root@card.example.org bash /opt/anet-card/list/server/deploy/setup.sh card.example.org tls    # certificate, once
ssh -t root@card.example.org anet-list mail                                # asks for the mailbox and its key, sends a test mail
server/deploy/publish.sh root@card.example.org card.example.org --form     # from now on with the form
```

| File | Content |
| --- | --- |
| `publish.sh` | Builds the page for the name, compresses the texts, copies page and service, changes one link (`/opt/anet-card/www`), keeps the last three versions, runs `setup.sh`. The form is built in only with `--form`. |
| `setup.sh` | On the host: user `anet-list`, folders, `/etc/anet-list.env` with fresh secrets, service unit, a site of its own for nginx. It can run again at any time: secrets and settings stay, other sites are not touched, and a configuration that nginx refuses is taken back. |
| `anet-list.service` | The unit: a user without rights, a read-only system, 300 MB of memory. |
| `nginx-page.conf`, `nginx-headers.conf` | Page, long life for `/assets/`, security headers, the way to the service. No access log, and an error log for emergencies only, because the privacy notice says that no address of a visitor is recorded. `export` and `erase` are closed to the outside. |

Public settings (`site.env`: addresses, company, consent versions) are written by `publish.sh` from `config.json` and `consent-lock.json`.
Secrets and the mailbox stay in `/etc/anet-list.env` on the host.

The commands of the owner on the host, as root:

```sh
anet-list                          # does it run, how many addresses, what went wrong in the last week
anet-list mail                     # another mailbox or another key; nothing is saved unless the test mail is accepted
anet-list export csv > list.csv    # the confirmed addresses; delete the file after use
anet-list erase someone@example.com
```

Before the form opens, check that the privacy notice names what is true for this host: who runs it, where it stands, and who
delivers the mails.

### 3.2 By hand, with a proxy of your choice

Needs: Node 22.13 or newer (node:sqlite without a flag), a reverse proxy with TLS (Caddy shown), and about 20 minutes.
No npm packages are needed.

```sh
sudo useradd --system --home /var/lib/anet-list --create-home anet-list
sudo install -m 400 -o anet-list -g anet-list /dev/null /etc/anet-list.env   # readable by the service user only
sudoedit /etc/anet-list.env                                                  # contents below
cd "$SITE/server"                                                           # SITE: this folder (launch/site) on the host
sudo -u anet-list node --disable-warning=ExperimentalWarning --env-file=/etc/anet-list.env node.mjs check
```

`/etc/anet-list.env` (generate both secrets with `openssl rand -base64 48`):

```sh
SITE_URL=https://example.org/card/
PUBLIC_URL=https://list.example.org/
ALLOWED_ORIGINS=https://example.org
HASH_KEY=<48 random bytes, base64>
EXPORT_SECRET=<48 random bytes, base64>
MAIL_FROM='ANet Card <list@example.org>'
COMPANY_NAME='Chatchat Technology (HK) Limited'
COMPANY_ADDRESS='Room A5, 7/F, Astoria Building\nNo. 34 Ashley Road, Tsim Sha Tsui\nKowloon, Hong Kong'
CONSENT_VERSIONS=2026-12-24.2
DB_PATH=/var/lib/anet-list/list.sqlite
TRUST_PROXY=1
MAIL_PROVIDER=smtp
SMTP_HOST=smtp.example.org
SMTP_PORT=465
SMTP_USER=list@example.org
SMTP_PASS=<password>
```

`/etc/systemd/system/anet-list.service`:

```ini
[Unit]
Description=ANet Card waiting list
After=network-online.target
Wants=network-online.target

[Service]
User=anet-list
WorkingDirectory=<absolute path of launch/site/server>
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning --env-file=/etc/anet-list.env node.mjs
Restart=on-failure
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=/var/lib/anet-list

[Install]
WantedBy=multi-user.target
```

Node reads `--env-file` as the service user, which is why the file belongs to `anet-list` with mode 400.

```sh
sudo systemctl daemon-reload && sudo systemctl enable --now anet-list
curl -s http://127.0.0.1:8787/health      # {"ok":true}
```

Caddy (`/etc/caddy/Caddyfile`), without an access log so that no network addresses are written to disk:

```
list.example.org {
	reverse_proxy 127.0.0.1:8787
}
```

`TRUST_PROXY=1` makes the service take the client address from the right-most entry of `X-Forwarded-For`, which
Caddy (and nginx with `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`) writes itself. Entries to its
left, and every other header, can be chosen by the client and are never read; in particular `X-Real-IP` is ignored,
because Caddy passes a client's own `X-Real-IP` through unchanged. To use another header, set
`TRUST_PROXY_HEADER=X-Real-IP` and make the proxy overwrite it on every request (Caddy:
`reverse_proxy 127.0.0.1:8787 { header_up X-Real-IP {remote_host} }`; nginx: `proxy_set_header X-Real-IP $remote_addr;`).
Set `TRUST_PROXY` only when the service listens on 127.0.0.1 behind your own proxy; without it every client counts
as the proxy's address. The process runs the clean-up at start
and every hour (it is idempotent; "daily" is the upper bound). Commands for the same database:

```sh
sudo -u anet-list node --env-file=/etc/anet-list.env node.mjs cleanup
sudo -u anet-list node --env-file=/etc/anet-list.env node.mjs erase someone@example.com
```

Backup: copy `list.sqlite` with `sqlite3 list.sqlite ".backup /safe/place/list-$(date +%F).sqlite"`, keep at most
as long as the privacy notice says, and remember that a backup still contains addresses that have left since.

Retention: set `CAMPAIGN_START=YYYY-MM-DD` in the env file when the campaign starts and `CAMPAIGN_END=YYYY-MM-DD` when
its end is known, then restart. The hourly clean-up deletes every confirmed address `CAMPAIGN_GRACE_DAYS` (30) after
`CAMPAIGN_END`, and deletes addresses that joined more than `RETAIN_CONFIRMED_DAYS` (730) ago when no campaign had
started by then. Without `CAMPAIGN_END` an address that joined less than 24 months before `CAMPAIGN_START` is kept
until `CAMPAIGN_END` is set, so set it.

## 4. Mail provider and DNS

| `MAIL_PROVIDER` | Settings | Checked here |
| --- | --- | --- |
| `smtp` | `SMTP_HOST`, `SMTP_PORT` (465 implicit TLS, 587 STARTTLS), `SMTP_USER`, `SMTP_PASS`, optional `SMTP_SECURITY` (`tls`, `starttls`), `SMTP_CA_FILE` (Node), `MAIL_ENVELOPE_FROM`, `SMTP_HELO` | Node: plain, STARTTLS with certificate check, implicit TLS and AUTH PLAIN/LOGIN against a local test server. Worker (`cloudflare:sockets`): plain TCP on local workerd only; TLS on Workers not tried. Port 25 is blocked on Workers. |
| `http` | `MAIL_API_URL`, `MAIL_API_KEY` | Sends `{from, to:[...], reply_to, subject, text, headers}` with `Authorization: Bearer`; this is the shape of Resend's `/emails`. A relay of your own can accept the same. Request shape tested against a fake. |
| `postmark` | `MAIL_API_KEY` (server token), optional `MAIL_STREAM` | `TrackOpens: false`, `TrackLinks: "None"`. Request shape tested against a fake. |
| `mailgun` | `MAIL_API_KEY`, `MAILGUN_DOMAIN`, optional `MAIL_API_URL` (`https://api.eu.mailgun.net` for the EU region) | `o:tracking`, `o:tracking-opens`, `o:tracking-clicks` = `no`. Request shape tested against a fake. |

**Tencent Enterprise Mail** (`smtp`, `smtp.exmail.qq.com`, port 465): the user name is the complete address, `SMTP_PASS` is the key for mail programs
(客户端授权码), not the password of the web mail, and the sender has to be the mailbox itself. The key also opens the mailbox for reading, so use a
mailbox that holds nothing else. The basic plan sends 500 mails a day to recipients who have never written, counted for the whole company:
keep `RATE_MAIL_DAY` below that and send the announcement (section 7.2) in daily parts or through another provider.

`memory` (tests) and `file` with `MAIL_DIR` (local development, Node only) are refused unless `ALLOW_HTTP=1`.

DNS for the sender domain, as the provider specifies: SPF (`TXT v=spf1 include:... -all`), DKIM (the provider's key),
DMARC (`_dmarc TXT v=DMARC1; p=quarantine; rua=mailto:...`). Large mailbox providers accept one-click leaving only
when the DKIM signature covers `List-Unsubscribe` and `List-Unsubscribe-Post`; the usual providers sign all headers,
but check one received mail ("Show original").

Every mail from this service is `text/plain; charset=utf-8`, quoted-printable, with `List-Unsubscribe` (the leave
link, and `UNSUBSCRIBE_MAILTO` if set) and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. The confirmation mail
also carries `Auto-Submitted: auto-generated` and contains no promotion: it names the request, the confirmation link,
what will be sent, the link to remove the address at once, the controller and the privacy notice.

## 5. Contract with the landing page

### 5.1 The form

`config.json` -> `form.endpoint` is `PUBLIC_URL` + `join`, for example `https://list.example.org/join`.

```html
<form method="post" action="https://list.example.org/join">
  <input type="email" name="email" required maxlength="254" autocomplete="email">
  <input type="hidden" name="language" value="en">          <!-- en | fr | es -->
  <input type="hidden" name="colour" value="smoke">         <!-- cream | two-tone | lilac-grey | smoke -->
  <input type="hidden" name="consent_version" value="2026-12-24.2">   <!-- config.json form.consentVersion -->
  <input type="hidden" name="source" value="/card/en/">     <!-- path of the page -->
  <input type="checkbox" name="consent" value="yes" required>   <!-- unticked -->
  <div hidden><input name="website" tabindex="-1" autocomplete="off"></div>   <!-- honeypot, stays empty -->
  <button>Tell me when it's ready</button>
</form>
```

| Field | Rule |
| --- | --- |
| `email` | Required. At most 254 characters; ASCII local part; an international domain is converted to its ASCII form. |
| `consent` | Required: `yes`, `on`, `true`, `1` or JSON `true`. |
| `consent_version` | Required; must be one of `CONSENT_VERSIONS` when that is set. |
| `language` | `en`, `fr`, `es`; anything else becomes `en`. Chooses the mail language and the result page. |
| `colour` | One of the four colourways or nothing. |
| `source` | A path, or a URL on an allowed origin (only its path is kept). |
| `website` | Honeypot (name set by `HONEYPOT_FIELD`). If it is filled, the answer is the normal success and nothing happens. |
| `elapsed` | Optional, set by script: milliseconds since the form became visible. Below `MIN_FILL_MS` (800) nothing is stored or sent and the answer is `400 {"ok":false,"state":"invalid","field":"retry"}`: the page should ask the visitor to press the key again (a second press a moment later is accepted). Without JavaScript the field is absent and the check does not apply. |

Accepted bodies: `application/x-www-form-urlencoded` (plain form), `multipart/form-data`, `application/json`; at most
4 KB and 24 fields.

### 5.2 Answers for script (fetch)

Send `Accept: application/json` (or a JSON body). Answers are JSON with CORS for the allowed origins:

| Status | Body | Meaning |
| --- | --- | --- |
| 202 | `{"ok":true,"state":"check-mail"}` | Always the same for a valid request: a new, pending or already confirmed address, one limited per mailbox or suppressed, or a request caught by the honeypot. |
| 400 | `{"ok":false,"state":"invalid","field":"email"}` | `field` is `email`, `consent`, `consent_version`, `body`, or `retry` (sent faster than `MIN_FILL_MS`; nothing was stored, the page should ask for a second press). |
| 403 | `{"ok":false,"state":"error","field":"origin"}` | The request did not come from an allowed origin. |
| 413, 415 | `{"ok":false,"state":"invalid","field":"size"/"type"}` | Too large, or an unsupported content type. |
| 429 | `{"ok":false,"state":"busy"}` + `Retry-After` | Too many requests from this network, too many this hour for the recipient's mail domain, or the hourly budget of the whole service is used up. |
| 500 | `{"ok":false,"state":"error"}` | Unexpected fault (logged without personal data). |

Links in mails: `GET /confirm?token=...` and `GET /leave?token=...` never change anything. For a valid link they
answer `200` with a small page of the service (in the language of the sign-up, `Content-Security-Policy` with a
style hash, no script, nothing from elsewhere) that has one berry A key, "Confirm" or "Leave the list", which posts
the token to the same path. Mail security scanners that open links therefore confirm and remove nobody. A link that is
already used answers at once (`confirmed`, `left`); an unknown or expired one answers `link-expired` (404).
`POST /confirm` and `POST /leave` (form or JSON field `token`, or the token in the query) act and answer like the
form: JSON for script, otherwise 303 to a result page. `POST /leave` with the body `List-Unsubscribe=One-Click`
(RFC 8058, sent by mail programs) acts at once and answers in plain text. `HEAD` on either path answers 200 and
does nothing. Valid links are never refused for volume; only failed lookups count against `RATE_TOKEN_HOUR`.

### 5.3 Answers for a plain form without JavaScript

Without `Accept: application/json`, every answer except 403 (and the key page of a link, section 5.2) is a
`303 See Other` to a page of the site:
`RESULT_URL`, default `{site}{lang}/list/{state}/`, for example `https://example.org/card/fr/list/confirmed/`.
The site therefore needs, per language, the pages `check-mail`, `confirmed`, `left`, `link-expired`, `invalid`,
`busy` and `error` (or one page per language with a section per state: `RESULT_URL={site}{lang}/list/#{state}` and
CSS `:target`). After the key on a link page is pressed, the answer follows the same rule, in the language of the
sign-up. The mail texts should say "open this link and press the key" rather than "it takes effect at once".

### 5.4 Mail texts

The service reads `src/copy/mail-en.json`, `mail-fr.json` and `mail-es.json` when they exist, otherwise
`server/fixtures/mail-*.json`. Format (all keys required, plain text, `\n` for line breaks):

```json
{
  "lang": "en",
  "confirm": { "subject": "One line, at most 120 characters", "body": "... {confirm_url} ... {leave_url} ..." },
  "welcome": { "subject": "...", "body": "... {leave_url} ..." },
  "footer": "Footer of every later mail: ... {joined_date} ... {leave_url} ...",
  "left": "One line shown after a one-click unsubscribe from a mail program."
}
```

| Text | Placeholders allowed (required in bold) |
| --- | --- |
| `confirm.body` | **`{confirm_url}`**, **`{leave_url}`**, **`{company_name}`**, **`{company_address}`**, `{date}`, `{site}`, `{days}`, `{privacy_url}` |
| `footer` | **`{leave_url}`**, **`{company_name}`**, **`{company_address}`**, `{joined_date}`, `{privacy_url}`, `{site}` |
| `welcome.subject`, `welcome.body` (optional; required with `WELCOME_MAIL=1`) | as `footer` |

Optional key `action`: the texts of the two link pages, `{"confirm": {"title", "text", "button"}, "leave": {...},
"back": "..."}`, plain text without placeholders; every key left out keeps the built-in text (English, French and
Spanish are built in). Other keys in these files (for example `pages`, the texts of the result pages) are ignored by
the service.
`node node.mjs check` and `build-copy.mjs` refuse unknown or missing placeholders, HTML and over-long subjects, and
print which file was used for each language.

## 6. Configuration reference

Everything comes from the environment. Secrets (`HASH_KEY`, `EXPORT_SECRET`, `MAIL_API_KEY`, `SMTP_PASS`) are never
written into a file of the repository.

| Variable | Default | Meaning |
| --- | --- | --- |
| `SITE_URL` | required | Base URL of the landing page, with its base path. |
| `PUBLIC_URL` | required | Base URL of this service; may contain a path prefix (`https://example.org/api/list/`). |
| `ALLOWED_ORIGINS` | origin of `SITE_URL` | Comma-separated origins allowed to post the form. |
| `HASH_KEY` | required, 32+ characters | Key for the address hashes. Never change it once the list has entries. |
| `EXPORT_SECRET` | unset = export and erase endpoints off | Bearer secret for `/export` and `/erase`, 32+ characters. |
| `MAIL_FROM`, `MAIL_REPLY_TO`, `UNSUBSCRIBE_MAILTO` | `MAIL_FROM` required | Sender, reply address, optional mailto target for `List-Unsubscribe`. |
| `COMPANY_NAME`, `COMPANY_ADDRESS` | required | Controller; `\n` separates address lines. |
| `PRIVACY_URL` | `{site}{lang}/privacy/` | Privacy notice per language. |
| `RESULT_URL` | `{site}{lang}/list/{state}/` | Result pages (section 5.3). |
| `CONSENT_VERSIONS` | unset = any well-formed version | Accepted consent text versions (`config.json` -> `form.consentVersion`). Set it. |
| `WELCOME_MAIL` | off | `1` sends the `welcome` text once, right after the first confirmation, with its own leave link. |
| `PENDING_DAYS` | 14 | Life of an unconfirmed address and of a confirmation link. |
| `LEAVE_LINK_DAYS` | 400 | Life of a leave link. |
| `RETAIN_CONFIRMED_DAYS` | 730 | A confirmed address is deleted this long after joining, unless a campaign started by then. |
| `CAMPAIGN_START`, `CAMPAIGN_END` | unset | Dates (`2027-06-30`, taken as the end of that UTC day). See section 3, "Retention". |
| `CAMPAIGN_GRACE_DAYS` | 30 | Every confirmed address is deleted this long after `CAMPAIGN_END`. |
| `RETAIN_PROOF_DAYS` | 1095 | Proof of consent and withdrawal, counted from the last event, once the address has left. |
| `SUPPRESS_DAYS` | 60 | After a never-confirmed address is removed through its link, or any address is erased, its mailbox gets no confirmation mail for this long (the answer stays neutral). `0` switches it off. |
| `RATE_NET_HOUR`, `RATE_NET_DAY` | 10, 40 | Sign-up requests per network (IPv4 address or IPv6 /64). |
| `RATE_WIDE_HOUR`, `RATE_WIDE_DAY` | 30, 120 | Sign-up requests per IPv4 /24 or IPv6 /48. |
| `RATE_ISP_HOUR`, `RATE_ISP_DAY` | 100, 400 | Sign-up requests per IPv6 /32. |
| `RATE_DOMAIN_HOUR`, `RATE_PROVIDER_HOUR` | 20, 150 | Sign-up requests per recipient mail domain and hour; the second for the large mailbox providers (Gmail, Outlook, Yahoo, iCloud, GMX, Orange and others, listed in `core.mjs`). `LARGE_MAIL_DOMAINS` adds domains to that list. |
| `RATE_ADDR_DAY`, `RATE_ADDR_GAP_S`, `RATE_ADDR_TOTAL` | 3, 120, 5 | Confirmation mails per mailbox: per day, minimum gap, in all while unconfirmed (the count expires `PENDING_DAYS` after the last mail). A mailbox is the address without a `+tag`, and for Gmail also without dots. |
| `RATE_MAIL_HOUR` | 300 | Accepted sign-up requests per hour for the whole service (at most that many mails). |
| `RATE_MAIL_DAY` | 2000 | The same per UTC day. Set it below what the mail provider allows in a day. |
| `RATE_TOKEN_HOUR` | 60 | Failed confirm and leave lookups (unknown or expired links) per network and hour. Valid links are never refused. |
| `RATE_ADMIN_HOUR` | 10 | Failed export or erase authorisations per network and hour. |
| `DEFER_JITTER_MS` | 2000 | Random delay before the address part of a sign-up runs (after the answer). |
| `MIN_FILL_MS`, `HONEYPOT_FIELD` | 800, `website` | Time trap (answered with `field: "retry"`) and honeypot (answered like a success). |
| `ALLOW_NO_ORIGIN` | off | Accept sign-ups with neither `Origin` nor `Referer` (non-browser clients). |
| `ALLOW_HTTP` | off | Allow `http:` URLs and the test mail transports. Local tests only. |
| Node only: `HOST`, `PORT`, `DB_PATH`, `TRUST_PROXY`, `TRUST_PROXY_HEADER`, `MAIL_COPY_DIR`, `LOG_LEVEL=silent` | `127.0.0.1`, 8787, `server/data/list.sqlite`, off, `X-Forwarded-For` | See section 3 for the proxy settings. |

## 7. Operation

### 7.1 Export (owner)

```sh
curl -sS -H "Authorization: Bearer $EXPORT_SECRET" "https://list.example.org/export?format=csv" -o list.csv
curl -sS -H "Authorization: Bearer $EXPORT_SECRET" "https://list.example.org/export?format=json&status=all" -o list.json
```

`format=csv|json`, `status=confirmed` (default) `|pending|all`, `links=1` adds a fresh `leave_url` and the
`privacy_url` per row for a mailing of your own. Columns: `email, status, language, colour, consent_version, source,
joined_at, confirmed_at` (ISO 8601, UTC). The CSV is for viewing in a spreadsheet: a cell that a spreadsheet could
read as a formula (starting with `=`, `+`, `-`, `@`, `|`, `%`, a tab or a line break), and a cell that itself starts
with `'`, is prefixed with one `'`; remove exactly one leading `'` to get the value back. For a mailing use the JSON
export (or `send.mjs`), which is not escaped. The secret is accepted only in the `Authorization` header, never in the
URL.

### 7.2 The announcement ("it can be backed now")

`send.mjs` sends one plain-text mail per confirmed address, each with the footer from the mail texts, its own leave
link and the one-click headers. It works with both deployments because it reads the export.

```sh
cat > announce.json <<'EOF'
{ "en": { "subject": "...", "body": "..." }, "fr": { "subject": "...", "body": "..." }, "es": { "subject": "...", "body": "..." } }
EOF
node --env-file=/etc/anet-list.env send.mjs --message announce.json                       # dry run: prints the first mail
node --env-file=/etc/anet-list.env send.mjs --message announce.json --progress sent.txt --send
```

It needs the same `MAIL_*`, `COMPANY_*`, `SITE_URL`, `PUBLIC_URL` and `EXPORT_SECRET` settings (with Cloudflare, put
them in a local env file with mode 600). `--export list.json` uses a saved export instead; `--delay-ms` (default 1000)
paces the sending; `--progress` keeps SHA-256 hashes of the addresses already sent so that an interrupted run resumes
without duplicates. Promise kept on the page: at most one mail a month before the campaign.

### 7.3 Deletion on request

A person who writes to the privacy address is removed completely, including the proof of consent:

```sh
curl -sS -H "Authorization: Bearer $EXPORT_SECRET" -H 'content-type: application/json' \
  -d '{"email":"someone@example.com"}' https://list.example.org/erase
# {"ok":true,"subscribers":1,"tokens":2,"proof":1}
node --env-file=/etc/anet-list.env node.mjs erase someone@example.com     # Node variant, same result
```

What stays after an erasure is one suppression entry: a keyed hash of the mailbox and a date, no address. For
`SUPPRESS_DAYS` (60) the mailbox gets no confirmation mail, so that a stranger cannot start the mails again the next
minute. If the person wants to join again within that time, no confirmation mail reaches them until it ends.

Leaving through a link deletes the address at once but keeps the proof (hash, times, consent version) for
`RETAIN_PROOF_DAYS`. A never-confirmed address removed through its link is suppressed the same way.

### 7.4 Logs

One JSON line per event (`join.trapped`, `join.too_fast`, `join.address_limited`, `join.suppressed`,
`join.domain_limited`, `mail.sent`, `confirm.done`, `leave.done`, `export.done`, `cleanup.done`, `mail.failed`,
`node.method_refused`, `node.bad_target`, ...) with the language and counts only. No address, token, network address
or secret is logged. A failed mail is logged as `mail.failed` with the SMTP stage and reply code only (for example
`SMTP RCPT refused: 550 5.1.1`) or the HTTP status of the provider; the reply text is never logged, because mail
servers echo the recipient in it, and any other error text has address-like parts replaced by `[address]`.

Alert: `join.mail_budget_exhausted` is written once at level `error` when the hourly or the daily budget trips (`per`: `hour` or `day`;
later refusals in the same window at `info`). Route `error` lines to a person (systemd: `journalctl -p err -u anet-list`; Workers:
`wrangler tail --status error` or a Logpush filter).

### 7.5 Keys

`HASH_KEY` keys the address hashes; changing it makes existing rows unreachable for new sign-ups, leaving and erasure.
`EXPORT_SECRET` can be changed at any time (`wrangler secret put` or edit the env file and restart).

## 8. Data kept, and for how long

For the privacy notice. All times are UTC.

| Data | Where | Kept |
| --- | --- | --- |
| Address, language, colour, consent version, source path, time of request, time of confirmation | `subscribers` | Unconfirmed: `PENDING_DAYS` (14) after the last confirmation mail. Confirmed: until the person leaves or is erased, and no later than `CAMPAIGN_GRACE_DAYS` (30) after `CAMPAIGN_END`, or `RETAIN_CONFIRMED_DAYS` (24 months) after joining when no campaign had started by then. |
| Keyed hash of the address, time of confirmation and of the request, consent version, language, source path; time of leaving (source `retention` when the clean-up ended it) | `consent_log` | `RETAIN_PROOF_DAYS` (3 years) after the last event, once the address is no longer on the list. Erased on request. |
| SHA-256 hashes of confirmation and leave links; with each confirmation link the language, colour, consent version, source path and time of its request | `tokens` | Until they expire (14 and 400 days). |
| Keyed hash of the mailbox (address without `+tag`; Gmail without dots), number of confirmation mails, time of the last one, end of a suppression | `mailboxes` | `PENDING_DAYS` (14) after the last confirmation mail, and at least until a suppression ends (`SUPPRESS_DAYS`, 60, after a never-confirmed address was removed or any address was erased). |
| Counters keyed by a hash of the mailbox, of its domain, or of the network address and its /24, /48 and /32 prefixes | `rate` | 2 days. |
| One random salt per UTC day for the network hashes | `salts` | Until the next clean-up after midnight; afterwards yesterday's network hashes cannot be recomputed. |

Not stored anywhere: IP addresses, user agents, cookies, opens, clicks. The Node variant uses SQLite `secure_delete`,
so a deleted address is overwritten in the database file, and after every leave, erasure and clean-up it checkpoints
and truncates the write-ahead log (`list.sqlite-wal`), which would otherwise hold the old page until a later
checkpoint. The address is therefore readable in the files only during the request that deletes it. Blocks the file
system freed may still hold old data until they are reused; backups and D1's own history (Time Travel) are outside
this guarantee and keep the address as long as they are kept.

## 9. Security measures and known limits

Measures:

- Double opt-in; tokens are 128 random bits (Web Crypto), stored only as SHA-256 hashes, single purpose, with expiry.
- The sign-up answer is identical for new, pending, confirmed and limited addresses and for the honeypot. Before the
  answer the service runs only work that does not depend on the address (validation, the network, domain and budget
  counters); looking the address up, the per-mailbox limits, the writes and the mail all run after the answer
  (`waitUntil` on Workers, a timer on Node), after a random delay of up to `DEFER_JITTER_MS` (2 s), so that their
  load does not fall predictably on a request the same client sends right after. The hourly budget counts every accepted request, whether a mail follows
  or not, so it does not show whether an address is on the list either.
- A request for an already confirmed address changes nothing. A request for a pending address sends new links but
  cannot change what an earlier link confirms: each confirmation link carries the consent data of its own request.
- Opening a link (GET, HEAD) changes nothing; the key on the link page, or a one-click POST, acts (section 5.2).
- Confirmation and leaving are single transactions (D1 `batch`, SQLite `BEGIN IMMEDIATE`), so a confirm and a leave
  at the same moment always leave a true record (`confirmed` then `left`, or nothing).
- Rate limits per network (daily salted hash; IPv4 address and /24, IPv6 /64, /48 and /32), per recipient domain,
  per mailbox (per day, gap, total while unconfirmed; `+tag` and Gmail dots fold into one mailbox), a suppression of
  mailboxes whose unwanted sign-up was removed, a budget for the whole service per hour and per day, a limit on failed link
  lookups and on failed owner authorisations.
- Strict CORS: only `ALLOWED_ORIGINS`, no credentials; posts from other origins (also `Origin: null`) are refused.
- Input limits: body size, number of fields, strict UTF-8, address syntax, enumerated values, header-injection checks
  on every mail header.
- Security headers on every answer: `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'`,
  `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`.
- Behind a proxy only the right-most `X-Forwarded-For` entry (or a header the proxy overwrites) is read (section 3).
- The Node layer answers methods outside GET, HEAD, POST and OPTIONS with 405, unparsable request targets with 400,
  and oversized bodies with 413, all with the security headers and without error log lines.

Known limits, stated plainly:

- Leaving from a mail takes the link and one press of the key on the page (mail programs that offer "Unsubscribe"
  use the one-click POST and need nothing more). A scanner that also presses buttons would still act; none of the
  common ones does.
- The work after the answer still uses the server. Measured on 2026-12-24 over HTTP against `node.mjs` on a busy
  shared host (load 10 to 17), 120 to 150 confirmed and as many unknown addresses: the answer time of the probed
  request itself classified 146 of 300 and 122 of 240 single requests correctly (chance level). A request sent right
  after the probe was slower after an unknown address: 77 of 120 correct without the random delay, 68 of 120 with
  it (not significant at that sample size). One useful sample per address every 120 seconds, and every probe of an
  unknown address sends that person a mail.
- The hourly budget (300) can still be used up by somebody who controls addresses in more than three IPv6 /32 or ten
  IPv4 /24 at once; real visitors then get `busy` for the rest of the hour. A proof-of-work step for unusual volume
  is not built; the alert in section 7.4 tells the owner.
- A person who removed an unwanted sign-up, or was erased, and then wants to join within `SUPPRESS_DAYS` gets the
  normal answer but no mail; the privacy notice should say so. There is no command to lift a suppression early.
- The per-domain limit answers `busy`; the result page for `busy` speaks of "your network", which is not exact here.
- Fixed windows: at the edge of a window up to twice the hourly limit can pass. Network counters start afresh at UTC
  midnight, when the salt changes.
- On D1, statements outside a `batch` are separate; the sign-up reserves a mail per mailbox in one atomic upsert, so
  parallel requests cannot pass `RATE_ADDR_TOTAL`. A storage adapter without `batch` (only the tests' plain ones)
  runs the statements one after another, without that guarantee.
- The address is lower-cased as a whole, and addresses with a non-ASCII local part are refused (no SMTPUTF8).
- SMTP on Workers over TLS, and the real Resend, Postmark and Mailgun APIs, have not been tried (section 4).

## 10. Tests

```sh
cd launch/site/server && npm test          # node --test test/*.test.mjs; about 10 to 20 seconds; no network
```

| File | Covers |
| --- | --- |
| `test/core.test.mjs` | Address and network normalisation, configuration and mail-copy checks, the full sign-up / confirm / leave flow by fetch, by plain form and by multipart, RFC 8058, neutral answers in every case, traps, all rate limits, input limits, CORS, expired and malformed links, export (CSV injection, links, lock-out), erase, clean-up, logs without personal data, path prefix. |
| `test/mail.test.mjs` | MIME building (RFC 2047, quoted-printable, CRLF, line lengths, header injection); SMTP against a local fake server in plain, STARTTLS and implicit TLS with certificate checks (generated with `openssl`; skipped if it is missing); HTTP presets. |
| `test/findings.test.mjs` | The findings of the review of 2026-12-24, each with the reviewer's scenario: retention after 24 months and after `CAMPAIGN_END`, GET of links changes nothing (three languages, copy override), plus-tag and Gmail-dot variants, per-domain limit, IPv4 /24 and IPv6 /48 and /32 buckets against budget exhaustion, the error alert, no address in SMTP errors or logs, suppression after removal and erasure, 70 one-click unsubscribes from one address, identical statements before the answer for member and stranger, the budget counter as an oracle, confirm and leave racing on asynchronous storage, consent data bound to the link, exact CSV escaping. |
| `test/node.test.mjs` | `node.mjs` in process: `clientIp` behind a proxy (forged `X-Real-IP`, right-most `X-Forwarded-For`, `TRUST_PROXY_HEADER`), 405 for TRACE, 400 for an unparsable target, headers on Node-level answers, the SQLite file and its WAL after leave and erasure. |
| `test/worker.test.mjs` | `worker.mjs` with a stand-in D1 binding: sign-up, confirm, export, one-click leave, scheduled clean-up, refusal of an incomplete configuration. |
| `test/e2e.test.mjs` | `node.mjs` as its own process with a SQLite file and SMTP to a fake sink, driven over HTTP: fetch and plain form, foreign origin, honeypot, oversized body, a recipient the SMTP server refuses with an echoing reply, the link page and its key, export, one-click leave, the database file and WAL while the service runs, the `cleanup`, `erase` and `check` commands; afterwards the logs and the database file are searched for addresses and tokens. |
| `test/send.test.mjs` | Announcement checks, footer and headers, dry run, sending by SMTP and resuming without duplicates. |

Checked in addition on 2026-12-24 (not part of `npm test`): `wrangler dev --local` (wrangler 4.177.0, workerd, local
D1) with the schema applied by `wrangler d1 execute`: sign-up by fetch and by form, CORS refusal, mail through the
`http` transport to a local capture server, confirmation, CSV export, one-click leave, the scheduled handler, the
network limit (429 after 10 requests in the hour), SMTP through `cloudflare:sockets` to the fake sink (plain TCP), and
the welcome mail with `WELCOME_MAIL=1`.
