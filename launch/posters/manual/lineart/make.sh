#!/bin/bash
# All drawings of the booklet from the exact model. CPU, one Blender at a time, each run well under a minute.
#   source <launch>/env.sh; bash lineart/make.sh [job ...]        (jobs: ui ortho stand standr prep; default all)
# ui draws the firmware pages of the booklet and must run before stand (the cover screen uses ui-rec-start).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
ART=$HERE/../art
RAW=${MANUAL_RAW:-/tmp/manual-raw}
ASSETS=${LAUNCH_ASSETS:-$(dirname "$LAUNCH_ROOT")/assets}
BL=${BLENDER:-$HOME/.local/opt/blender-5.2.6-linux-x64/blender}
mkdir -p "$RAW" "$ART"
run() { nice -n 5 "$BL" -b --factory-startup -P "$HERE/lineart.py" -- --assets "$ASSETS" --out "$RAW" "$@" 2>&1 | grep -E "LINEART|Error" || true; }
jobs=${*:-ui ortho stand standr prep}
for j in $jobs; do case $j in
  ui)
    node "$HERE/ui.mjs" "$RAW"
    python3 "$HERE/prep.py" uim "$RAW" "$ART" ;;
  ortho)
    run --view front --px 24 --thick 4.6 --thin 2.6
    run --view front --px 24 --pass mask
    run --view top --px 24 --thick 4.6 --thin 2.6
    run --view bottom --px 24 --thick 4.6 --thin 2.6 --caps BUTT
    run --view left --px 24 --thick 4.6 --thin 2.6
    run --view right --px 24 --thick 4.6 --thin 2.6
    run --view back --px 24 --thick 4.6 --thin 2.6 ;;
  stand)
    S="--view stand --az -30 --el 22 --lens 85 --px 20"
    run $S --thick 4.0 --thin 2.2
    run $S --pass mask
    run $S --pass screen --ui "$ART/ui-rec-start-zh.png" --name stand-zh
    run $S --pass screen --ui "$ART/ui-rec-start-en.png" --name stand-en ;;
  standr)
    S="--view stand --az 34 --el 28 --lens 85 --px 20 --tf 9 --name standr"
    run $S --thick 4.0 --thin 2.2
    run $S --pass mask ;;
  prep)
    python3 "$HERE/prep.py" lines "$RAW" "$ART" front top bottom left right back stand standr
    python3 "$HERE/prep.py" masks "$RAW" "$ART" front stand standr
    python3 "$HERE/prep.py" copy "$RAW" "$ART" front top bottom left right back stand standr stand-zh stand-en
    python3 "$HERE/prep.py" tints - "$ART"
    python3 "$HERE/prep.py" symbols "$HERE/../../../../enclosure/E4/geometry.json" "$ART"
    python3 "$HERE/prep.py" ui "$GEN/ui" "$ART" ;;
esac; done
echo MAKE-DONE
