#!/usr/bin/env bash
# Build a routed revision through the lceda CLI: placement plan, routing, copper pours, native DRC, export.
# usage: route_build.sh <base .eprj3 folder project> <plan.json> <route args.json> <out dir> <name>
# Keep TMPDIR unchanged: the CLI finds its running service through it.
# The base is a folder project synchronised with the schematic (made by build.sh). OUT must be under the temp directory.
set -euo pipefail
BASE=$1 PLAN=$2 ARGS=$3 OUT=$4 NAME=$5
HERE=$(cd "$(dirname "$0")" && pwd); JS=$HERE/js; WORK=$(mktemp -d "${TMPDIR:-/tmp}/route-build.XXXXXX"); mkdir -p "$OUT"
cp -r "$BASE" "$WORK/project"; PRJ=$(find "$WORK/project" -name '*.eprj3' | head -1); SRC=$(find "$WORK/project" -name '*.epcb2' | head -1)
field() { python3 -c 'import json,sys; v=json.load(sys.stdin)
for k in sys.argv[1].split("."): v=v[k]
print(v if not isinstance(v,(dict,list)) else json.dumps(v,ensure_ascii=False))' "$1"; }
open_project() {
  SID=
  for _ in 1 2 3 4 5; do          # the client needs a moment after the previous session has closed
    SID=$(lceda-pro open --path "$PRJ" --headless true 2>/dev/null | field value.sessionId 2>/dev/null) && [ -n "$SID" ] && break; sleep 4
  done
  [ -n "$SID" ] || { echo "the project did not open" >&2; exit 1; }
  for _ in $(seq 1 60); do
    n=$(lceda-pro invoke --session "$SID" --timeout 30000 --code 'return ((await eda.dmt_Pcb.getAllPcbsInfo())||[]).length' 2>/dev/null | field value 2>/dev/null || echo 0)
    [ "$n" -ge 1 ] 2>/dev/null && return; sleep 2
  done
  echo "the PCB did not become available" >&2; exit 1
}
call() { local r; r=$(lceda-pro invoke --session "$SID" --code-file "$JS/$1" --args "$2" --timeout "${3:-300000}"); [ "$(printf '%s' "$r" | field ok)" = True ] || { echo "$1 failed: ${r:0:400}" >&2; exit 1; }; printf '%s' "$r" | field value; }
echo "[1/4] placement"; open_project
call apply-plan.js "$(python3 -c 'import json,sys; print(json.dumps({"plan": json.load(open(sys.argv[1])), "clearRouting": True, "label": "placement"}))' "$PLAN")" > "$OUT/apply.json"
lceda-pro session abort --session "$SID" > /dev/null          # saved by the script; the source is edited while closed
echo "[2/4] routing"; python3 "$HERE/inject_routing.py" "$ARGS" "$SRC"
echo "[3/4] pours and DRC"; open_project; call pour-drc.js '{"max":1000}' > "$OUT/drc.json"
call render.js "{\"dir\":\"$OUT/\",\"name\":\"editor-screenshot.png\"}" > "$OUT/render.json"
echo "[4/4] export"; call export.js "{\"name\":\"$NAME\",\"dir\":\"$OUT/\"}" > "$OUT/export.json"
lceda-pro session abort --session "$SID" > /dev/null
echo "project $PRJ"; echo "export  $OUT/$NAME.epro2"
