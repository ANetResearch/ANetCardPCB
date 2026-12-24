#!/usr/bin/env bash
# Prepare a headless Linux machine (x86-64) for the launch studio. Root rights are not needed.
#
#   bash bootstrap.sh <folder> [options]       install what is missing into <folder>, write env.sh
#   bash bootstrap.sh --check [<folder>]       report only: nothing is written, nothing is downloaded
#
#   --only=a,b         these parts only         node browser fonts python blender samples cc0 product
#   --skip=a,b         all parts except these
#   --blender=FILE     use this Blender 5.2 instead of downloading one
#   --material=DIR     generated scenes, voices and layers     (default <folder>/gen)
#   --out=DIR          finished films and pictures             (default <folder>/out)
#   --env=FILE         where the environment is written        (default env.sh beside this script, ignored by git)
#
# Every part is examined first and left alone if it is complete; the script may be run again at any time and then keeps the folders
# and the Blender named before. Downloads are pinned to a version and compared with a check sum before they are unpacked. Without a
# folder, --check examines the current environment (env.sh beside this script, or the variables of the shell). Space: about 2.2 GB,
# of which Blender takes 1.2 GB. For texts, calendar and campaign page --only=python is sufficient.
#
#   node      HyperFrames, GSAP, Playwright, Three.js in the versions of package.json; link studio/node_modules
#   browser   chrome-headless-shell, the build with which the campaign was rendered
#   fonts     Inter, Noto Sans SC, Fusion Pixel 12 px
#   python    NumPy, OpenCV, Pillow, PyYAML, pypdf, fontTools, Jinja; OpenCV for the Python of Blender
#   blender   Blender 5.2 LTS
#   samples   the notes of VSCO 2 Community Edition that audio/engine.py plays
#   cc0       light and wood textures of Poly Haven that the sets of blender/ use
#   product   the card itself, made from this repository: case, prints, board model, display pages
#
# System programs (Python, Node.js, ffmpeg, ...) are examined, not installed. Exit code 0: complete; 1: something is missing; 2: wrong call.
set -euo pipefail

STUDIO=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)
REPO=$(cd "$STUDIO/../.." && pwd -P)

CHROME_VERSION=156.0.8078.4
CHROME_SHA=c3e50596aef52c58f8fda3c6b3411c33d34c88b177b3ed1c2243359fd3b8ba20
BLENDER_VERSION=5.2.6
BLENDER_SHA=cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e
BLENDER_FROM="https://download.blender.org/release https://mirrors.dotsrc.org/blender/release https://ftp.nluug.nl/pub/graphics/blender/release
  https://mirrors.tuna.tsinghua.edu.cn/blender/release https://mirrors.aliyun.com/blender/release https://mirror.nju.edu.cn/blender/release"
FONT_VERSION=5.3.2                                  # @fontsource-variable/inter and /noto-sans-sc
PIXEL_VERSION=2026.11.10
PIXEL_ZIP_SHA=aa6b4da3f80d95af45f41d74b37db0fa3a832d7f428adeb7234b4758d50bbae9
PIXEL_SHA=7e93fedda2c55bb37badb2262aaf43b08e3cb5976a0e3de2d90986ce59fe902e
PIXEL=fusion-pixel-12px-proportional-zh_hans.ttf
PYTHON_PACKAGES="numpy==2.5.5 opencv-python-headless==5.1.0.95 pillow==12.3.0 PyYAML==6.0.5 pypdf==6.14.2 fonttools==4.69.1 brotli==1.2.1 Jinja2==3.1.6"
SAMPLES=sgossner/VSCO-2-CE
SAMPLES_COMMIT=440300901dfe9275fd84e0b7763af1f8443ae62e
SAMPLES_COUNT=70
SAMPLES_WANTED='^(Keys/Upright Nr1/UR1_[A-G]#?[1-7]_(pp|mf)_RR1|Strings/Cello Section/susvib/susvib_[A-G]#?[0-9]_v1_1|Strings/Viola Section/susvib/ViolaEns_susvib_[A-G]#?[0-9]_v1_1|Strings/Violin Section/susVib/VlnEns_susVib_[A-G]#?[0-9]_v1|Percussion/Glock/glock_medium_[A-G]#?[0-9])\.wav$'
CC0="36724313c0fc66dab126ff90f081b85a0b1ef47be65eda1417bd20b033f0573f  hdri/studio_small_09.hdr
128a17aa4b184752f8db938d7a6c02269e8521a7a6963f3170cb25d478dc1e9a  hdri/wooden_lounge.hdr
00597d2a2174b7803c10bd2d690922e170bb614bce6c98c9c9b688698f1d234d  hdri/comfy_cafe.hdr
ff811f97ab46f1148f2753451fd9d64abf0ab9101e85922ed9f45fc3595a3cf2  tex/dark_wood_diff.jpg
09eb42a24aeadcd5dd04d19f89d8df4116fd9cdbd405d0dab17e263b54ece133  tex/dark_wood_rough.jpg
624c7262c726cbc7da8ad02941dc6c95dec104fdc20e2804560ea112814b1d5d  tex/dark_wood_nor_gl.jpg
165cdba449d56ea8e9675116622b95d7af372b7d7c47b8a98a03fcc630f1d51c  tex/wood_table_worn_diff.jpg
4263780c4b7737b8714eefcbda1b43c28f8e1e0ee2b797c125521cbe6e3889dd  tex/wood_table_worn_rough.jpg
a90aaa321194fb41d6e44776c6ee88134e4be416051357a3c9e323cc447c4cf0  tex/wood_table_worn_nor_gl.jpg
278ed3382b3a28a95861a84ccf4f3b591abf96a203698152064d65fcc6425271  tex/american_walnut_veneer_diff.jpg
9a4df282cf8ea10e005c2c28abc77ee5287793738c1e1db619b600c9e9caa4f8  tex/american_walnut_veneer_rough.jpg
1a78784fc40a10f72582cd91dadce3ba2dbe9ab08f8622c909d1c0647162a130  tex/american_walnut_veneer_nor_gl.jpg"
CASE=e4 REV=r29                                     # what blender/product.py builds by default

usage() { sed -n '2,/^set /{/^set /d;s/^# \{0,1\}//;p}' "${BASH_SOURCE[0]}"; }
die() { echo "bootstrap: $*" >&2; exit 2; }

# ---- arguments ---------------------------------------------------------------------------------------------------------
CHECK=0 ROOT= ONLY= SKIP= OWN_BLENDER= GEN= OUT= ENV_FILE=$STUDIO/env.sh
for a in "$@"; do
  case $a in
    --check) CHECK=1 ;;
    --only=*) ONLY=${a#*=} ;;
    --skip=*) SKIP=${a#*=} ;;
    --blender=*) OWN_BLENDER=$(realpath -m -- "${a#*=}") ;;
    --material=*) GEN=$(realpath -m -- "${a#*=}") ;;
    --out=*) OUT=$(realpath -m -- "${a#*=}") ;;
    --env=*) ENV_FILE=$(realpath -m -- "${a#*=}") ;;
    -h | --help) usage; exit 0 ;;
    -*) die "unknown option $a (see --help)" ;;
    *) [ -z "$ROOT" ] || die "one folder only"; ROOT=$(realpath -m -- "$a") ;;
  esac
done
[ "$CHECK" = 1 ] || [ -n "$ROOT" ] || { usage; exit 2; }
[ "$(uname -s) $(uname -m)" = "Linux x86_64" ] || die "written for Linux on x86-64, this is $(uname -s) $(uname -m)"
for p in ${ONLY//,/ } ${SKIP//,/ }; do
  case " node browser fonts python blender samples cc0 product " in *" $p "*) ;; *) die "unknown part $p (see --help)" ;; esac
done
wanted() { case ",${ONLY:-$1}," in *",$1,"*) ;; *) return 1 ;; esac; case ",$SKIP," in *",$1,"*) return 1 ;; esac; }

# ---- places ------------------------------------------------------------------------------------------------------------
kept() {                                            # the value of an earlier run, if env.sh was written for the same folder
  [ -f "$ENV_FILE" ] || return 0
  (set +eu; LAUNCH_NODE= LAUNCH_ROOT= LAUNCH_OUT= BLENDER=; . "$ENV_FILE" >/dev/null 2>&1; [ "$LAUNCH_NODE" = "$ROOT/node" ] && printf %s "${!1}")
  return 0
}
if [ -n "$ROOT" ]; then
  LAUNCH_NODE=$ROOT/node
  LAUNCH_HF_HOME=$ROOT/home                         # HyperFrames writes here instead of the real home folder
  # the place where Playwright keeps this browser: art/raster.mjs and blender/export_board.mjs look for it by this name
  CHROME=$ROOT/home/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell
  LAUNCH_GSAP=$ROOT/node/node_modules/gsap/dist/gsap.min.js
  LAUNCH_FONTS=$ROOT/fonts/node_modules
  LAUNCH_PIXEL_FONT=$ROOT/fonts/pixel/$PIXEL
  PYTHONPATH=$ROOT/python
  VSCO_DIR=$ROOT/assets/vsco
  LAUNCH_ASSETS=$ROOT/assets
  LAUNCH_ROOT=${GEN:-$(kept LAUNCH_ROOT)} LAUNCH_OUT=${OUT:-$(kept LAUNCH_OUT)} BLENDER=${OWN_BLENDER:-$(kept BLENDER)}
  LAUNCH_ROOT=${LAUNCH_ROOT:-$ROOT/gen} LAUNCH_OUT=${LAUNCH_OUT:-$ROOT/out}
  [ -n "$OWN_BLENDER" ] || [ -x "$BLENDER" ] || BLENDER=$ROOT/blender-$BLENDER_VERSION-linux-x64/blender
  HYPERFRAMES=$ROOT/node/node_modules/.bin/hyperframes
else                                                # examine what the shell or env.sh says
  if [ -f "$ENV_FILE" ]; then set +u; . "$ENV_FILE"; set -u; fi
  CHROME=${HYPERFRAMES_BROWSER_PATH:-${CHROME:-}}
  : "${LAUNCH_NODE:=}" "${LAUNCH_GSAP:=}" "${LAUNCH_FONTS:=}" "${LAUNCH_PIXEL_FONT:=}" "${PYTHONPATH:=}" "${VSCO_DIR:=}" "${LAUNCH_ROOT:=}"
  LAUNCH_ASSETS=${LAUNCH_ASSETS:-${LAUNCH_ROOT:+$(dirname "$LAUNCH_ROOT")/assets}}
  BLENDER=${OWN_BLENDER:-${BLENDER:-$HOME/.local/opt/blender-$BLENDER_VERSION-linux-x64/blender}}
  HYPERFRAMES=$(type -ap hyperframes | grep -v "^$STUDIO/film/bin/" | head -1 || true)
fi
export CHROME LAUNCH_NODE LAUNCH_FONTS LAUNCH_PIXEL_FONT LAUNCH_ROOT LAUNCH_HF_HOME="${LAUNCH_HF_HOME:-$HOME}"
export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_NO_AUTO_INSTALL=1 HYPERFRAMES_SKIP_SKILLS=1

# ---- helpers -----------------------------------------------------------------------------------------------------------
BAD=0
say() { printf '%-9s %-10s %s\n' "$1" "$2" "$3"; }
at_least() { [ "$(printf '%s\n%s\n' "$1" "$2" | sort -V | head -1)" = "$1" ]; }          # at_least <wanted> <found>
field() { python3 -I -c 'import json,sys; d = json.load(open(sys.argv[1])); print(d.get("dependencies", {}).get(sys.argv[2]) or d.get(sys.argv[2]) or "")' "$1" "$2" 2>/dev/null || true; }
missing_libraries() { ldd "$1" 2>/dev/null | awk '/not found/ {print $1}' | sort -u | tr '\n' ' '; }
bundled_python() { local d; d=$(dirname "$(readlink -f "$BLENDER")"); ls "$d"/5.2/python/bin/python3.* 2>/dev/null | grep -E '/python3\.[0-9]+$' | head -1; }

fetch() {                                           # <address> <file> <SHA-256>: a file with the right sum is kept, a wrong one never used
  if [ -f "$2" ] && echo "$3  $2" | sha256sum --check --status; then return 0; fi
  mkdir -p "$(dirname "$2")"
  curl --fail --location --silent --show-error --retry 3 --connect-timeout 20 --user-agent launch-studio/1 --output "$2.part" "$1" || { rm -f "$2.part"; return 1; }
  echo "$3  $2.part" | sha256sum --check --status || { rm -f "$2.part"; echo "bootstrap: the check sum of $1 differs" >&2; return 1; }
  mv "$2.part" "$2"
}

# ---- examine: every function sets NOTE and returns 0 if the part is complete ------------------------------------------------
ok_node() {
  local p v w rest=
  NOTE=
  for p in hyperframes gsap playwright three; do
    w=$(field "$STUDIO/package.json" $p)
    case $p in
      hyperframes) v=$([ -n "$HYPERFRAMES" ] && [ -e "$HYPERFRAMES" ] && field "$(dirname "$(dirname "$(readlink -f "$HYPERFRAMES")")")/package.json" version || true) ;;
      gsap) v=$(field "$(dirname "$(dirname "$LAUNCH_GSAP")")/package.json" version) ;;
      playwright) v=$(field "$LAUNCH_NODE/node_modules/playwright/package.json" version) ;;
      three) v=$(field "$(dirname "$(dirname "$(dirname "$LAUNCH_GSAP")")")/three/package.json" version) ;;
    esac
    NOTE+="${NOTE:+, }$p ${v:-missing}"
    [ "$v" = "$w" ] || rest+=" $p $w"
  done
  [ -e "$STUDIO/node_modules/playwright/package.json" ] || { NOTE+="; no link studio/node_modules"; return 1; }
  [ -z "$rest" ] || { NOTE+="; wanted:$rest"; return 1; }
}
ok_browser() {
  NOTE="chrome-headless-shell $CHROME_VERSION"
  [ -n "$CHROME" ] && [ -x "$CHROME" ] || return 1
  local lack v
  lack=$(missing_libraries "$CHROME")
  [ -z "$lack" ] || { NOTE="system libraries missing: $lack"; return 1; }
  v=$("$CHROME" --version 2>/dev/null | grep -oE '[0-9]+(\.[0-9]+){3}' || true)
  [ -n "$v" ] || { NOTE="$CHROME does not start"; return 1; }
  NOTE="chrome-headless-shell $v"
  [ "$v" = "$CHROME_VERSION" ] || NOTE+=" (the campaign was rendered with $CHROME_VERSION; type may differ by single pixels)"
}
ok_fonts() {
  local a b
  a=$(field "$LAUNCH_FONTS/@fontsource-variable/inter/package.json" version)
  b=$(field "$LAUNCH_FONTS/@fontsource-variable/noto-sans-sc/package.json" version)
  NOTE="Inter ${a:-missing}, Noto Sans SC ${b:-missing}, Fusion Pixel "
  if [ -f "$LAUNCH_PIXEL_FONT" ] && echo "$PIXEL_SHA  $LAUNCH_PIXEL_FONT" | sha256sum --check --status; then NOTE+=$PIXEL_VERSION; else NOTE+="missing ($PIXEL_VERSION)"; return 1; fi
  [ "$a $b" = "$FONT_VERSION $FONT_VERSION" ] || { NOTE+="; wanted: Inter and Noto Sans SC $FONT_VERSION"; return 1; }
}
ok_python() {
  NOTE=$(PYTHONPATH=$PYTHONPATH python3 - <<'PY' 2>/dev/null || true
import importlib
have, lack = [], []
for name, module in (('NumPy', 'numpy'), ('OpenCV', 'cv2'), ('Pillow', 'PIL'), ('PyYAML', 'yaml'), ('pypdf', 'pypdf'), ('fontTools', 'fontTools'), ('Jinja', 'jinja2')):
    try:
        have.append(f'{name} {importlib.import_module(module).__version__}')
    except Exception:  # noqa: BLE001 - whatever stops the import, the package cannot be used
        lack.append(name)
print(', '.join(have) + ('; missing: ' + ', '.join(lack) if lack else ''))
PY
  )
  # fontTools cuts the font files of the web pages (page/fonts, posters/cards/tools); films and posters do without it
  case $NOTE in "" ) NOTE="no package can be loaded"; return 1 ;; *"missing: fontTools") NOTE+=" (only for cutting the fonts of the web pages)" ;; *missing:*) return 1 ;; esac
}
ok_blender() {
  NOTE="Blender $BLENDER_VERSION"
  [ -x "$BLENDER" ] || return 1
  local lack v py
  lack=$(missing_libraries "$BLENDER")
  [ -z "$lack" ] || { NOTE="system libraries missing: $lack"; return 1; }
  v=$("$BLENDER" --version 2>/dev/null | awk 'NR == 1 {print $2}')
  NOTE="Blender ${v:-does not start}"
  case $v in 5.2.*) ;; *) NOTE+=", wanted 5.2"; return 1 ;; esac
  py=$(bundled_python)
  # NumPy, OpenImageIO and OpenColorIO come with Blender; OpenCV is lent from the packages of the system's Python
  if "$py" -I -c 'import sys, numpy, OpenImageIO, PyOpenColorIO; sys.path += sys.argv[1].split(":"); import cv2' "$PYTHONPATH" 2>/dev/null; then
    NOTE+="; its Python has OpenImageIO, OpenColorIO, OpenCV"
  else NOTE+="; its Python does not find OpenCV (part python)"; return 1; fi
}
ok_samples() {
  local n=0
  [ -z "$VSCO_DIR" ] || n=$(ls "$VSCO_DIR" 2>/dev/null | sed 's/__/\//g; s/_\(Section\|Nr1\)/ \1/' | grep -cE "$SAMPLES_WANTED" || true)
  NOTE="$n of $SAMPLES_COUNT notes of VSCO 2 Community Edition"
  [ "$n" -ge "$SAMPLES_COUNT" ]
}
ok_cc0() {
  local n
  n=$( (cd "$LAUNCH_ASSETS/cc0" 2>/dev/null && echo "$CC0" | sha256sum --check --quiet 2>/dev/null | wc -l) || echo 12)
  NOTE="$((12 - n)) of 12 files of Poly Haven"
  [ -n "$LAUNCH_ASSETS" ] && [ "$n" = 0 ]
}
ok_product() {
  local f lack= old=
  for f in case/$CASE.json case/$CASE.bin art/schemes.json art/warm-front.png art/pcb-top.png art/pcb-bottom.png board/board-$REV.glb \
           ui/boot.png ui/white.png ui/black.png ui/rec-zh.png ui/rec-en.png ui/ask-zh.png ui/ask-en.png; do
    [ -s "$LAUNCH_ASSETS/$f" ] || lack+=" $f"
  done
  [ -f "$LAUNCH_ROOT/ui/zh/rec/0000.png" ] || lack+=" display pages in ${LAUNCH_ROOT:-LAUNCH_ROOT}/ui"
  [ -z "$lack" ] || { NOTE=${lack# }; return 1; }
  cmp -s "$LAUNCH_ASSETS/case/$CASE.json" "$REPO/enclosure/${CASE^^}/web/$CASE.json" || { NOTE="case/$CASE.json differs from the repository"; return 1; }
  for f in "$REPO/enclosure/${CASE^^}/web/$CASE"-*.svg; do [ "$f" -nt "$LAUNCH_ASSETS/art/schemes.json" ] && old+=" $(basename "$f")"; done
  NOTE="case ${CASE^^}, board ${REV^^}, prints, display pages"
  [ -z "$old" ] || NOTE+="; prints changed since then:$old (delete assets/art and run this part again)"
}

# ---- install -----------------------------------------------------------------------------------------------------------
get_node() {
  local how=install
  mkdir -p "$ROOT/node"
  cp "$STUDIO/package.json" "$ROOT/node/"
  if [ -f "$STUDIO/package-lock.json" ]; then cp "$STUDIO/package-lock.json" "$ROOT/node/"; how=ci; fi
  (cd "$ROOT/node" && npm $how --ignore-scripts --no-audit --no-fund --loglevel=error --cache "$ROOT/cache/npm")
  # Modules of studio/ui, studio/art and studio/blender import Playwright by name and look for it beside themselves.
  if [ ! -e "$STUDIO/node_modules" ]; then ln -sfn "$ROOT/node/node_modules" "$STUDIO/node_modules"; fi
}
get_browser() {
  local d to
  d=$(dirname "$CHROME") to=$(dirname "$(dirname "$CHROME")")
  fetch "https://storage.googleapis.com/chrome-for-testing-public/$CHROME_VERSION/linux64/chrome-headless-shell-linux64.zip" "$ROOT/cache/chrome.zip" $CHROME_SHA || return 1
  mkdir -p "$to"
  unzip -q -o "$ROOT/cache/chrome.zip" -d "$to"
  chmod +x "$d/chrome-headless-shell"
}
get_fonts() {
  mkdir -p "$ROOT/fonts/pixel"
  npm install --prefix "$ROOT/fonts" --save-exact --ignore-scripts --no-audit --no-fund --loglevel=error --cache "$ROOT/cache/npm" \
    "@fontsource-variable/inter@$FONT_VERSION" "@fontsource-variable/noto-sans-sc@$FONT_VERSION"
  fetch "https://github.com/TakWolf/fusion-pixel-font/releases/download/$PIXEL_VERSION/fusion-pixel-font-12px-proportional-ttf-v$PIXEL_VERSION.zip" "$ROOT/cache/pixel.zip" $PIXEL_ZIP_SHA || return 1
  unzip -q -o "$ROOT/cache/pixel.zip" "$PIXEL" OFL.txt 'LICENSES/*' -d "$ROOT/fonts/pixel"
}
get_python() {
  python3 -m pip --version >/dev/null 2>&1 || { echo "bootstrap: pip is missing (package python3-pip)" >&2; return 1; }
  # pip takes the addresses of a server in their order and waits for each: IPv4 first, so that a dead IPv6 route costs no minutes
  # shellcheck disable=SC2086 - a list of packages
  python3 - install --quiet --upgrade --target "$ROOT/python" --cache-dir "$ROOT/cache/pip" --disable-pip-version-check $PYTHON_PACKAGES <<'PY'
import runpy, socket, sys
found = socket.getaddrinfo
socket.getaddrinfo = lambda *a, **k: sorted(found(*a, **k), key=lambda r: r[0] != socket.AF_INET)
sys.argv[0] = 'pip'
runpy.run_module('pip', run_name='__main__', alter_sys=True)
PY
}
get_blender() {
  local m name=blender-$BLENDER_VERSION-linux-x64
  [ -z "$OWN_BLENDER" ] || { echo "bootstrap: $OWN_BLENDER is not a complete Blender 5.2" >&2; return 1; }
  [ -x "$BLENDER" ] && return 0                     # only OpenCV was missing
  for m in $BLENDER_FROM; do
    fetch "$m/Blender5.2/$name.tar.xz" "$ROOT/cache/$name.tar.xz" $BLENDER_SHA && break
  done
  [ -f "$ROOT/cache/$name.tar.xz" ] || return 1
  tar --extract --xz --no-same-owner --file "$ROOT/cache/$name.tar.xz" --directory "$ROOT"
}
get_samples() {                                     # the list of the commit names every file by its hash, so each note is compared with it
  local C=$ROOT/cache
  mkdir -p "$VSCO_DIR" "$C"
  curl --fail --location --silent --show-error --retry 3 --connect-timeout 20 --user-agent launch-studio/1 --output "$C/samples.json" \
    "https://api.github.com/repos/$SAMPLES/git/trees/$SAMPLES_COMMIT?recursive=1"
  compare_samples "$C/samples.curl" || true          # writes the list of the notes that are missing or damaged
  if [ -s "$C/samples.curl" ]; then
    curl --parallel --parallel-max 6 --fail --location --silent --show-error --retry 3 --connect-timeout 20 --user-agent launch-studio/1 --config "$C/samples.curl"
  fi
  compare_samples "$C/samples.curl"
  rm -f "$C/samples.json" "$C/samples.curl"
}
compare_samples() {
  python3 -I - "$SAMPLES/$SAMPLES_COMMIT" "$SAMPLES_WANTED" "$VSCO_DIR" "$ROOT/cache/samples.json" "$1" <<'PY'
import hashlib, json, os, re, sys, urllib.parse
where, wanted, out, tree, todo = sys.argv[1:]
rows = []
for x in json.load(open(tree, encoding='utf-8'))['tree']:
    if not re.match(wanted, x['path']) and x['path'] != 'LICENSE':
        continue
    f = os.path.join(out, x['path'].replace('/', '__').replace(' ', '_'))
    if os.path.exists(f):
        b = open(f, 'rb').read()
        if hashlib.sha1(b'blob %d\0' % len(b) + b).hexdigest() == x['sha']:
            continue
        os.remove(f)
    rows.append(f'url = "https://raw.githubusercontent.com/{where}/{urllib.parse.quote(x["path"])}"\noutput = "{f}"\n')
open(todo, 'w', encoding='utf-8').write(''.join(rows))
sys.exit(1 if rows else 0)
PY
}
get_cc0() {
  local sum file name kind
  while read -r sum file; do
    name=$(basename "$file"); name=${name%.*}
    case $file in
      hdri/*) fetch "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/${name}_2k.hdr" "$LAUNCH_ASSETS/cc0/$file" "$sum" || return 1 ;;
      tex/*) kind=${name##*_}; [ "$kind" != gl ] || kind=nor_gl
        fetch "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/${name%_"$kind"}/${name}_2k.jpg" "$LAUNCH_ASSETS/cc0/$file" "$sum" || return 1 ;;
    esac
  done <<<"$CC0"
}
get_product() {
  local A=$LAUNCH_ASSETS W=$ROOT/cache/board l
  ok_node && ok_browser && ok_python || { echo "bootstrap: the card is made with the parts node, browser and python" >&2; return 1; }
  mkdir -p "$A/art" "$A/board" "$A/ui" "$W/boards" "$LAUNCH_ROOT/ui"
  [ -e "$A/case" ] || ln -s "$REPO/enclosure/${CASE^^}/web" "$A/case"                       # the meshes of the case, as they are
  # Board: geometry and both faces from the project file of the board, exported with the code of the project site.
  python3 - "$REPO" "$REV" "$W/boards" <<'PY'
import json, os, sys
repo, rev, out = sys.argv[1:]
sys.path.insert(0, os.path.join(repo, 'tools', 'site'))
import model3d
r = next(x for x in json.load(open(os.path.join(repo, 'site', 'revisions.json'), encoding='utf-8'))['revisions'] if x['id'] == rev)
model3d.build(rev, os.path.join(repo, r['epro2']), os.path.join(repo, r['zones']), out)
PY
  for l in "$REPO"/site/static/*; do ln -sfn "$l" "$W/$(basename "$l")"; done
  ln -sfn "$(readlink -f "$(dirname "$(dirname "$(dirname "$LAUNCH_GSAP")")")/three")" "$W/three"
  cp "$STUDIO/blender/export_board.html" "$W/export.html"
  python3 - "$W" "$STUDIO/blender/export_board.mjs" "$A/board/board-$REV.glb" "$REV" <<'PY'
import functools, http.server, os, subprocess, sys, threading
folder, tool, out, rev = sys.argv[1:]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=folder))
threading.Thread(target=s.serve_forever, daemon=True).start()
# export_board.mjs looks for the browser in the home folder: the one of this installation
sys.exit(subprocess.run(['node', tool, f'http://127.0.0.1:{s.server_address[1]}/', out, rev], env=dict(os.environ, HOME=os.environ['LAUNCH_HF_HOME']), stdout=subprocess.DEVNULL).returncode)
PY
  # Prints of the nine styles and the two faces of the board, 48 pixels for each millimetre.
  python3 "$STUDIO/art/make_art.py" "$A/art" 48 >/dev/null
  python3 -I - "$W/boards" "$REV" "$A/art" <<'PY'
import json, sys
src, rev, out = sys.argv[1:]
d = json.load(open(f'{src}/{rev}-3d.json', encoding='utf-8'))
jobs = [dict(src=f'{src}/{rev}-{f}.svg', out=f'{out}/pcb-{f}.png', w=round(d['width'] * 48), h=round(d['height'] * 48), bg='#141516') for f in ('top', 'bottom')]
json.dump(jobs, open(f'{out}/jobs-pcb.json', 'w'))
PY
  node "$STUDIO/../posters/product/tools/raster-art.mjs" "$A/art/jobs.json" >/dev/null
  node "$STUDIO/../posters/product/tools/raster-art.mjs" "$A/art/jobs-pcb.json" >/dev/null
  # Display pages of the firmware, four times their size.
  python3 "$STUDIO/ui/pages.py" "$LAUNCH_ROOT/ui/jobs.json" >/dev/null
  node "$STUDIO/ui/render.mjs" "$LAUNCH_ROOT/ui/jobs.json" "$LAUNCH_ROOT/ui" 4
  cp "$LAUNCH_ROOT/ui/boot.png" "$A/ui/boot.png"
  PYTHONPATH=$PYTHONPATH python3 -c 'import sys; from PIL import Image; [Image.new("RGB", (320, 172), c).save(f"{sys.argv[1]}/{c}.png") for c in ("white", "black")]' "$A/ui"
  for l in zh en; do
    cp "$LAUNCH_ROOT/ui/$l/rec/0074.png" "$A/ui/rec-$l.png"                                # recording, 00:12
    cp "$LAUNCH_ROOT/ui/$l/ask/0-290.png" "$A/ui/ask-$l.png"                               # request, 4:50 left
    ln -sfn "$(realpath "$LAUNCH_ROOT/ui/$l/rec")" "$A/ui/rec-$l"                           # cardfilm.py
    ln -sfn "$(realpath "$LAUNCH_ROOT/ui/$l/ask")" "$A/ui/ask-$l"                           # askshot.py
  done
}

# ---- run ---------------------------------------------------------------------------------------------------------------
command -v python3 >/dev/null || die "Python 3.12 is required, also for this script"
lack=
NOTE="Python $(python3 -c 'import platform; print(platform.python_version())')"
at_least 3.12 "${NOTE#* }" || lack+=" Python-3.12"
if [ "$ONLY" != python ]; then                      # the part python needs nothing else
  for c in node npm ffmpeg ffprobe curl tar xz unzip sha256sum; do command -v $c >/dev/null || lack+=" $c"; done
  if command -v node >/dev/null; then v=$(node --version); NOTE+=", Node.js ${v#v}"; at_least 22.19 "${v#v}" || lack+=" Node.js-22.19"; fi
  if command -v ffmpeg >/dev/null; then
    v=$(ffmpeg -hide_banner -version | grep -oE 'version n?[0-9.]+' | grep -oE '[0-9.]+' || echo 0); NOTE+=", ffmpeg $v"
    at_least 6 "$v" || lack+=" ffmpeg-6"
    case $(ffmpeg -hide_banner -encoders 2>/dev/null) in *libx264*) ;; *) lack+=" ffmpeg-with-libx264" ;; esac
  fi
fi
if [ -n "$lack" ]; then say system missing "$NOTE; wanted:$lack"; BAD=1; else say system ok "$NOTE"; fi
[ "$CHECK" = 1 ] || [ -z "$lack" ] || die "install the programs named above first; nothing was changed"

for p in node browser fonts python blender samples cc0 product; do
  wanted $p || { say $p skipped ""; continue; }
  NOTE=
  if ok_$p; then say $p ok "$NOTE"
  elif [ "$CHECK" = 1 ]; then say $p missing "$NOTE"; BAD=1
  else
    say $p installing ""
    set +e; (set -e; get_$p); v=$?; set -e            # outside of a condition, so that a part stops at its first error
    if [ $v = 0 ] && ok_$p; then say $p ok "$NOTE"; else ok_$p || true; say $p failed "$NOTE"; BAD=1; fi
  fi
done

# Not needed for a film or a poster, named so that nobody searches for them later.
if [ "$ONLY" != python ]; then
  [ -f /usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc ] || say note "" "media/index.py writes the label on covers with the system font Noto Sans CJK (package fonts-noto-cjk)"
  [ -f "${GRAVITEX_TOKEN_FILE:-$HOME/.config/anet/gravitex.token}" ] || say note "" "ai/ needs keys of the model services in ~/.config/anet (see ai/gravitex.py); rendering works without them"
  [ -n "$LAUNCH_ROOT" ] && [ -d "$LAUNCH_ROOT/cards" ] || say note "" "generated scenes and voices are not part of the repository; copy them to ${LAUNCH_ROOT:-the folder LAUNCH_ROOT} before cutting films"
fi

# ---- environment -------------------------------------------------------------------------------------------------------
if [ "$CHECK" = 0 ]; then
  mkdir -p "$ROOT/bin" "$ROOT/home" "$LAUNCH_ROOT" "$LAUNCH_OUT" "$(dirname "$ENV_FILE")"
  if [ -x "$BLENDER" ] && [ -d "$ROOT/python/cv2" ]; then
    # The Python of Blender brings its own NumPy; of the packages in python/ it may see OpenCV only.
    mkdir -p "$ROOT/python-blender"
    ln -sfn ../python/cv2 "$ROOT/python-blender/cv2"
    ln -sfn "$BLENDER" "$ROOT/bin/blender"
    printf '#!/bin/sh\n# The Python of Blender (NumPy, OpenImageIO, OpenColorIO) with OpenCV\nexec env PYTHONPATH=%q %q "$@"\n' "$ROOT/python-blender" "$(bundled_python)" >"$ROOT/bin/blender-python"
    chmod +x "$ROOT/bin/blender-python"
  fi
  {
    echo "# Environment of the launch studio, written by bootstrap.sh:  source env.sh"
    echo "export HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_NO_AUTO_INSTALL=1 HYPERFRAMES_SKIP_SKILLS=1"
    printf 'export HYPERFRAMES_BROWSER_PATH=%q\n' "$CHROME"
    echo 'export CHROME=$HYPERFRAMES_BROWSER_PATH PRODUCER_HEADLESS_SHELL_PATH=$HYPERFRAMES_BROWSER_PATH'
    printf 'export LAUNCH_HF_HOME=%q LAUNCH_NODE=%q LAUNCH_GSAP=%q\n' "$LAUNCH_HF_HOME" "$LAUNCH_NODE" "$LAUNCH_GSAP"
    printf 'export LAUNCH_FONTS=%q LAUNCH_PIXEL_FONT=%q\n' "$LAUNCH_FONTS" "$LAUNCH_PIXEL_FONT"
    printf 'export PYTHONPATH=%q BLENDER=%q\n' "$PYTHONPATH" "$BLENDER"
    printf 'export VSCO_DIR=%q SCORE_CACHE=%q\n' "$VSCO_DIR" "$ROOT/cache/score"
    printf 'export LAUNCH_ASSETS=%q\n' "$LAUNCH_ASSETS"
    printf 'export LAUNCH_ROOT=%q LAUNCH_OUT=%q\n' "$LAUNCH_ROOT" "$LAUNCH_OUT"
    echo 'export GEN=$LAUNCH_ROOT GRAVITEX_LEDGER=${GRAVITEX_LEDGER:-$LAUNCH_ROOT/ledger.jsonl}'
    echo "# film/bin stands first: its front end of HyperFrames captures only the pictures that change"
    printf 'case :$PATH: in *:%q:*) ;; *) export PATH=%q:%q:%q:$PATH ;; esac\n' "$STUDIO/film/bin" "$STUDIO/film/bin" "$ROOT/node/node_modules/.bin" "$ROOT/bin"
  } >"$ENV_FILE"
  [ "$BAD" = 1 ] || rm -rf -- "$ROOT/cache/npm" "$ROOT/cache/pip" "$ROOT/cache/board" "$ROOT/cache/chrome.zip" "$ROOT/cache/pixel.zip" "$ROOT/cache/blender-$BLENDER_VERSION-linux-x64.tar.xz"
  printf '\nenvironment         source %s\ngenerated material  %s\nfinished files      %s\n' "$ENV_FILE" "$LAUNCH_ROOT" "$LAUNCH_OUT"
fi
exit $BAD
