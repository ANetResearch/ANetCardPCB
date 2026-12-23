#!/usr/bin/env bash
# Rebuild the pours, run the native DRC and the schematic ERC, and export the project through the lceda CLI (about 2 minutes).
# usage: finish.sh <folder project after sync.sh> <out dir under the temp directory> <name> [erc|images]     erc, images: only the schematic check, images also saves the sheets
set -euo pipefail
JS=$(cd "$(dirname "$0")/../../tools/eda/js" && pwd); PRJ=$(find "$1" -name '*.eprj3' | head -1); OUT=$2; NAME=$3; mkdir -p "$OUT"
field() { python3 -c 'import json,sys; v=json.load(sys.stdin)
for k in sys.argv[1].split("."): v=v[k]
print(v if not isinstance(v,(dict,list)) else json.dumps(v,ensure_ascii=False))' "$1"; }
SID=$(lceda-pro open --path "$PRJ" --headless true | field value.sessionId); trap 'lceda-pro session abort --session "$SID" > /dev/null' EXIT
for _ in $(seq 1 60); do
  n=$(lceda-pro invoke --session "$SID" --timeout 30000 --code 'return ((await eda.dmt_Pcb.getAllPcbsInfo())||[]).length' 2>/dev/null | field value 2>/dev/null || echo 0)
  [ "$n" -ge 1 ] 2>/dev/null && break; sleep 1
done
call() { local r; r=$(lceda-pro invoke --session "$SID" --code-file "$JS/$1" --args "$2" --timeout 300000); [ "$(printf '%s' "$r" | field ok)" = True ] || { echo "$1 failed: ${r:0:400}" >&2; exit 1; }; printf '%s' "$r" | field value; }
call sch-check.js "{\"dir\":\"$OUT/\",\"name\":\"$NAME\",\"images\":$([ "${4:-}" = images ] && echo true || echo false)}" > "$OUT/erc.json"
[ -n "${4:-}" ] && exit 0
call pour-drc.js '{"max":1000}' > "$OUT/drc.json"
call render.js "{\"dir\":\"$OUT/\",\"name\":\"editor-screenshot.png\"}" > "$OUT/render.json"
call export.js "{\"name\":\"$NAME\",\"dir\":\"$OUT/\"}" > "$OUT/export.json"
