#!/bin/bash
# Build a placement revision headlessly from the original delivery:
#   import .epro2 -> update PCB from schematic -> apply placement plan -> delete stale primitives
#   -> save -> native DRC summary -> editor screenshot -> export .epro2
#
# Usage: tools/eda/build.sh <original.epro2> <plan.json> <cleanup.json> <out_dir> <export_name>
# Requires: lceda-pro launcher on PATH, the Xvfb service, OFFLINE run mode.
# The work directory must be under a root the client may read (the temporary directory).
set -euo pipefail
SRC=$(readlink -f "$1"); PLAN=$(readlink -f "$2"); CLEAN=$(readlink -f "$3"); OUT=$(readlink -f "$4"); NAME=$5
JS=$(dirname "$(readlink -f "$0")")/js
WORK=${WORK:-$(mktemp -d "${TMPDIR:-/tmp}/eda-build.XXXXXX")}
mkdir -p "$WORK" "$OUT"
install -m 644 "$SRC" "$WORK/src.epro2"

field() { python3 -c 'import json,sys; d=json.load(sys.stdin); v=d
for k in sys.argv[1].split("."):
    v = v[int(k)] if isinstance(v, list) else v[k]
print(v if not isinstance(v, (dict, list)) else json.dumps(v, ensure_ascii=False))' "$1"; }
call() {  # call <session> <script> <args-json> <timeout-ms>
  local out
  out=$(lceda-pro invoke --session "$1" --code-file "$JS/$2" --args "$3" --timeout "${4:-600000}")
  if [ "$(printf '%s' "$out" | field ok)" != "True" ]; then echo "invoke $2 failed: $out" >&2; return 1; fi
  printf '%s' "$out" | field value
}

if [ -n "${RESUME_SID:-}" ]; then SID=$RESUME_SID; PRJ=${RESUME_PRJ:?}; else
echo "[1/7] import"
SID=$(lceda-pro open --headless true | field value.sessionId)
call "$SID" import.js "{\"src\":\"$WORK/src.epro2\",\"dest\":\"$WORK/project/\"}" 300000 >/dev/null
lceda-pro session close --session "$SID" >/dev/null || true
PRJ=$(find "$WORK/project" -name '*.eprj3' | head -1)
[ -n "$PRJ" ] || { echo "import produced no .eprj3" >&2; exit 1; }

echo "[2/7] open $PRJ"
SID=$(lceda-pro open --path "$PRJ" --headless true | field value.sessionId)
# The project loads asynchronously after `open`; poll until the PCB list is available.
for i in $(seq 1 60); do
  n=$(lceda-pro invoke --session "$SID" --timeout 150000 --code 'await eda.dmt_Project.waitForReady(undefined, 120000); const p = await eda.dmt_Pcb.getAllPcbsInfo(); return (p || []).length' | field value 2>/dev/null || echo 0)
  [ "$n" -ge 1 ] 2>/dev/null && break
  sleep 2
done

fi

echo "[3/7] update PCB from schematic"
call "$SID" eco.js '{}' > "$OUT/eco.json"
python3 - "$OUT/eco.json" <<'EOF'
import json, sys
r = json.load(open(sys.argv[1]))
if not r.get('importOk') or (not r.get('added') and not r.get('removed')):
    sys.exit(f"update from schematic did not apply (importOk={r.get('importOk')}, {r.get('ms')} ms); "
             "restart the editor with 'lceda-pro stop' and run again")
EOF

echo "[4/7] placement plan"
python3 - "$PLAN" > "$WORK/plan-args.json" <<'EOF'
import json, sys
print(json.dumps({'plan': json.load(open(sys.argv[1], encoding='utf-8')), 'clearRouting': True, 'label': 'placement plan'}))
EOF
call "$SID" apply-plan.js "$(cat "$WORK/plan-args.json")" > "$OUT/apply.json"

echo "[5/7] cleanup"
call "$SID" cleanup.js "$(cat "$CLEAN")" > "$OUT/cleanup.json"

echo "[6/7] DRC and screenshot"
call "$SID" drc-summary.js '{}' > "$OUT/drc.json"
call "$SID" render.js "{\"dir\":\"$OUT/\",\"name\":\"$NAME-editor.png\"}" > "$OUT/render.json" || true

echo "[7/7] export"
call "$SID" export.js "{\"name\":\"$NAME\",\"dir\":\"$OUT/\"}" > "$OUT/export.json"
lceda-pro session close --session "$SID" >/dev/null || true
echo "project: $PRJ"
echo "export : $OUT/$NAME.epro2"
