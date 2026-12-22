#!/bin/sh
# Build one enclosure revision: solids, fit check, web data and packages.
# usage: tools/case/build.sh <board .epro2> <board revision id> <case id, e.g. E1>
# CASE_WORK keeps the single STEP and STL files in that folder.
# PYTHONPATH may point at a private install of tools/case/requirements.txt.
set -eu
cd "$(dirname "$0")/../.."
src=$1; rev=$2; id=$3
out=enclosure/$id; lid=$(echo "$id" | tr 'A-Z' 'a-z')
work=${CASE_WORK:-$(mktemp -d)}
[ -n "${CASE_WORK:-}" ] && mkdir -p "$work" || trap 'rm -rf "$work"' EXIT
python3 tools/site/model3d.py "$rev" "$src" "$work" --zones drafts/R23/zones.json
cp tools/case/parts.json tools/case/sequence.json tools/case/harness.json "$work"/
python3 tools/case/enclosure.py "$src" --board3d "$work/$rev-3d.json" --out "$work"
# the fit check and the web export only read the solids and run side by side
python3 tools/case/fit.py "$work" --board3d "$work/$rev-3d.json" & fit=$!
python3 tools/case/web.py "$work" --id "$lid" --out "$out/web"
wait "$fit"
mkdir -p "$out/reports"
cp "$work/reports/"*.json "$out/reports/"
cp "$work/geometry.json" "$out/"
python3 tools/case/pack.py "$work" "$out" "YaKa-Case-$id" "$lid"
