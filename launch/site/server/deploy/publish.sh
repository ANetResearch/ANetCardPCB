#!/bin/bash
# Builds the landing page for a host of its own and puts page and waiting list there. Run on the workstation:
#
#   publish.sh <ssh target> <name>            for example: publish.sh root@card.example.org card.example.org
#   publish.sh <ssh target> <name> --form     the same with the sign-up form open: only when "anet-list status" says running
#
# Without --form the page keeps the list by mail (README.md of the site, "Form"). The page is made in a folder of its own and
# goes live by the change of one link; the last three versions stay on the host for the way back.
set -euo pipefail

TARGET=${1:?usage: publish.sh <ssh target> <name> [--form]}
NAME=${2:?usage: publish.sh <ssh target> <name> [--form]}
FORM=${3:-}
[[ $NAME =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$ ]] || { echo "not a host name: $NAME" >&2; exit 2; }
SITE=$(cd "$(dirname "$0")/../.." && pwd)
OUT=$(mktemp -d)
trap 'find "${OUT:?}" -delete' EXIT
STAMP=$(date -u +%Y%m%d-%H%M%S)

# ---- page --------------------------------------------------------------------------------------------------------------------
cd "$SITE"
SITE_ORIGIN=https://$NAME BASE=/ OUT_DIR=$OUT/page FORM_ENDPOINT=$([ "$FORM" = --form ] && echo "https://$NAME/api/list/join") \
  node build.mjs --release
find "$OUT/page" -type f \( -name '*.html' -o -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.txt' -o -name '*.xml' -o -name '*.json' -o -name '*.vtt' \) \
  -size +1k -exec gzip -9 -k -n {} +

# ---- service: code, mail texts, public settings ------------------------------------------------------------------------------
mkdir -p "$OUT/list/src/copy"
rsync -a --exclude /server/data --exclude /server/test --exclude /server/mail/art --exclude 'wrangler*' --exclude 'copy.generated.mjs' server "$OUT/list/"
cp src/copy/mail-*.json "$OUT/list/src/copy/"        # every language the page has
NAME=$NAME node --disable-warning=ExperimentalWarning --input-type=module -e '
  import fs from "node:fs";
  import { envLine } from "./server/manage.mjs";
  const c = JSON.parse(fs.readFileSync("config.json", "utf8")), site = `https://${process.env.NAME}`;
  const versions = Object.keys(JSON.parse(fs.readFileSync("consent-lock.json", "utf8")));
  console.log("# Public settings of the waiting list, written by launch/site/server/deploy/publish.sh. Secrets: /etc/anet-list.env.");
  for (const [k, v] of Object.entries({ SITE_URL: `${site}/`, PUBLIC_URL: `${site}/api/list/`, ALLOWED_ORIGINS: site,
    COMPANY_NAME: c.company.name, COMPANY_ADDRESS: c.company.address, SITE_FILING: c.legal?.icp || "", CONSENT_VERSIONS: versions.join(",") })) console.log(envLine(k, v));
' > "$OUT/list/site.env"

# ---- to the host -------------------------------------------------------------------------------------------------------------
BEFORE=$(ssh "$TARGET" 'install -d -m 755 /opt/anet-card /opt/anet-card/releases /opt/anet-card/list; if [ -e /opt/anet-card/www ]; then echo there; fi')
# by content, not by time: what the host has already is linked there and not sent again
rsync -rlpc --chmod=D755,F644 ${BEFORE:+--link-dest=/opt/anet-card/www/} "$OUT/page/" "$TARGET:/opt/anet-card/releases/$STAMP/"
rsync -a --delete --chmod=D755,F644 "$OUT/list/" "$TARGET:/opt/anet-card/list/"
ssh "$TARGET" "set -e; cd /opt/anet-card
  bash list/server/deploy/carry.sh $STAMP
  ln -sfn releases/$STAMP www.new && mv -T www.new www
  ls -1d releases/20*-* | sort | head -n -3 | while read -r d; do find \"/opt/anet-card/\${d:?}\" -delete; done
  bash list/server/deploy/setup.sh $NAME"
echo "published  $STAMP"
