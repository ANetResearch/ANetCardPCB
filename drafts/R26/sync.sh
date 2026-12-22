#!/usr/bin/env bash
# Update the PCB from the changed schematic through the lceda CLI and save the project.
# usage: sync.sh <folder project>   (under the temp directory; about 2 minutes)
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd); PRJ=$(find "$1" -name '*.eprj3' | head -1)
SID=$(lceda-pro open --path "$PRJ" --headless true | python3 -c "import json,sys; print(json.load(sys.stdin)['value']['sessionId'])")
trap 'lceda-pro session abort --session "$SID" > /dev/null' EXIT
for _ in $(seq 1 60); do
  n=$(lceda-pro invoke --session "$SID" --timeout 30000 --code 'return ((await eda.dmt_Pcb.getAllPcbsInfo())||[]).length' 2>/dev/null | python3 -c "import json,sys; print(json.load(sys.stdin).get('value') or 0)" 2>/dev/null || echo 0)
  [ "$n" -ge 1 ] && break; sleep 1
done
lceda-pro invoke --session "$SID" --timeout 300000 --code-file "$HERE/../../tools/eda/js/eco.js"; echo
lceda-pro invoke --session "$SID" --timeout 120000 --code 'return await eda.pcb_Document.save()'; echo
