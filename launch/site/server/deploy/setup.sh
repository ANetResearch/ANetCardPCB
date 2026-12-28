#!/bin/bash
# Prepares one Linux host for the landing page and its waiting list, both under one name. Run on the host, as root:
#
#   setup.sh <name>         user, folders, settings with fresh secrets, service unit, web server on port 80
#   setup.sh <name> tls     asks Let's Encrypt for the certificate of <name>, then opens the page on port 443
#
# Safe to run again: what is there is kept, settings and secrets above all. Needs nginx, certbot, openssl and Node 22.13 or
# newer. publish.sh brings the files and calls this script. Nothing that belongs to other sites of the host is changed: the
# site gets files of its own, and the web server is only reloaded after its configuration has passed the test.
set -euo pipefail

NAME=${1:?usage: setup.sh <name> [tls]}
STEP=${2:-}
[[ $NAME =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || { echo "not a host name: $NAME" >&2; exit 2; }
[ "$(id -u)" = 0 ] || { echo "run as root" >&2; exit 2; }
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=/opt/anet-card
ACME=/var/www/certbot
CERT=/etc/letsencrypt/live/$NAME
SITE=/etc/nginx/sites-available/landing-$NAME        # "landing-": sorts after existing sites, so none loses its place as default

node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' \
  || { echo "Node 22.13 or newer is needed" >&2; exit 1; }

# ---- user, folders, settings -------------------------------------------------------------------------------------------------
id anet-list >/dev/null 2>&1 || useradd --system --home-dir /var/lib/anet-list --shell /usr/sbin/nologin anet-list
install -d -m 755 "$ROOT" "$ROOT/releases" "$ACME"
install -d -m 700 -o anet-list -g anet-list /var/lib/anet-list
if [ ! -e /etc/anet-list.env ]; then
  (umask 077; cat > /etc/anet-list.env.new <<EOF
# Secrets and settings of this host for the waiting list (launch/site/server/README.md, section 6). Mailbox: "anet-list mail".
HASH_KEY=$(openssl rand -base64 48)
EXPORT_SECRET=$(openssl rand -base64 48)
DB_PATH=/var/lib/anet-list/list.sqlite
PORT=8787
TRUST_PROXY=1
# Most mails a day that the service sends.
RATE_MAIL_DAY=350
EOF
  )
  chown anet-list:anet-list /etc/anet-list.env.new
  chmod 400 /etc/anet-list.env.new
  mv /etc/anet-list.env.new /etc/anet-list.env
  echo "settings   /etc/anet-list.env written, with fresh secrets"
fi

# ---- service -----------------------------------------------------------------------------------------------------------------
install -m 644 "$HERE/anet-list.service" /etc/systemd/system/anet-list.service
printf '#!/bin/sh\nexec /usr/bin/node --disable-warning=ExperimentalWarning %s/list/server/manage.mjs "$@"\n' "$ROOT" > /usr/local/sbin/anet-list
chmod 755 /usr/local/sbin/anet-list
systemctl daemon-reload
systemctl is-active --quiet anet-list && systemctl restart anet-list && echo "service    restarted"

# ---- certificate -------------------------------------------------------------------------------------------------------------
if [ "$STEP" = tls ] && [ ! -e "$CERT/fullchain.pem" ]; then
  certbot certonly --non-interactive --agree-tos --webroot -w "$ACME" -d "$NAME" --deploy-hook 'systemctl reload nginx'
fi

# ---- web server --------------------------------------------------------------------------------------------------------------
install -m 644 "$HERE/nginx-headers.conf" /etc/nginx/snippets/anet-card-headers.conf
install -m 644 "$HERE/nginx-page.conf" /etc/nginx/snippets/anet-card-page.conf
# Every language the page has leads its readers to it; English is what the bare address shows to all others.
LEAD=$(cd "$ROOT/www" 2>/dev/null && for d in [a-z][a-z]/index.html; do l=${d%%/*}; [ -e "$d" ] && [ "$l" != en ] && printf ' ~*^%s "%s";' "$l" "$l"; done) || true
{
  cat <<EOF
# Landing page of ANet Card with its waiting list. Written by launch/site/server/deploy/setup.sh; changes belong there.
map \$http_accept_language \$anet_card_lang { default "";$LEAD }
server {
    listen 80;
    listen [::]:80;
    server_name $NAME;
    access_log off;
    location /.well-known/acme-challenge/ { root $ACME; }
    location / { return 301 https://\$host\$request_uri; }
}
EOF
  [ -e "$CERT/fullchain.pem" ] && cat <<EOF
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name $NAME;
    ssl_certificate     $CERT/fullchain.pem;
    ssl_certificate_key $CERT/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:anetcard:2m;
    ssl_session_timeout 1d;
    # Further sites under paths of their own, if they are there (the pattern does not mind a missing file).
    include snippets/anet-tidings.con[f];
    include snippets/anet-pages.con[f];
    include snippets/anet-card-page.conf;
}
EOF
  true
} > "$SITE.new"
[ -e "$SITE" ] && cp -p "$SITE" "$SITE.old"
mv "$SITE.new" "$SITE"
ln -sfn "$SITE" "/etc/nginx/sites-enabled/landing-$NAME"
if said=$(nginx -t 2>&1); then
  rm -f "$SITE.old"
  systemctl reload nginx
else
  echo "$said" >&2
  if [ -e "$SITE.old" ]; then mv "$SITE.old" "$SITE"; else rm -f "/etc/nginx/sites-enabled/landing-$NAME" "$SITE"; fi
  echo "web server configuration refused; the former state is back" >&2
  exit 1
fi
echo "web server $([ -e "$CERT/fullchain.pem" ] && echo "https://$NAME/" || echo "port 80 only, no certificate yet: setup.sh $NAME tls")"
