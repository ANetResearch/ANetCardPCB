#!/bin/bash
# carry.sh <release>: runs on the host, called by publish.sh before the new release goes live.
#
# A page that was opened before the switch still asks for the files of its own release (scene, board, film, speech). Their
# names carry a hash, so they can stand beside the new ones: every file under assets/ that belonged to a release within the
# last 30 days is linked into the new release (hard links, no space). Older ones are left behind.
set -euo pipefail
cd "${ANET_CARD_ROOT:-/opt/anet-card}"
NEW=releases/$1 DAYS=30 SEEN=assets-seen.tsv NOW=$(date +%s)
[ -d "$NEW/assets" ] || { echo "carry      no assets in $NEW"; exit 1; }
if [ ! -e "$SEEN" ]; then { [ -d www/assets ] && (cd www/ && find assets -type f) | sed "s/\$/\t$NOW/"; } > "$SEEN" || true; fi
OWN=$(mktemp); trap 'rm -f "$OWN"' EXIT
(cd "$NEW" && find assets -type f) | sort > "$OWN"
awk -F'\t' -v now="$NOW" 'NR == FNR { own[$0] = 1; print $0 "\t" now; next } !($1 in own)' "$OWN" "$SEEN" > "$SEEN.new"
mv "$SEEN.new" "$SEEN"
n=0
while IFS= read -r f; do
  if [ ! -e "$NEW/$f" ] && [ -e "www/$f" ]; then install -d -m 755 "$NEW/$(dirname "$f")"; ln "www/$f" "$NEW/$f"; n=$((n + 1)); fi
done < <(awk -F'\t' -v since="$((NOW - DAYS * 86400))" '$2 >= since { print $1 }' "$SEEN")
echo "carry      $(wc -l < "$OWN") files of this release, $n of earlier ones"
