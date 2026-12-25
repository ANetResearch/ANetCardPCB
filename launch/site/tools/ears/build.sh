#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Makes src/assets/speech/tinyasr-simd.bin and tinyasr-relaxed.bin, the recogniser of the first screen, from its source (see README.md).
#   rustup toolchain install 1.98.0 --profile minimal --target wasm32-unknown-unknown
#   tools/ears/build.sh [folder for the work] [folder for the result]
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=${1:-$(mktemp -d)}; out=${2:-$here/../../src/assets/speech}
mkdir -p "$work" "$out"; work=$(cd "$work" && pwd); out=$(cd "$out" && pwd)
rm -rf "$work/source"; mkdir "$work/source"
tar xzf "$here/tinyasr-39021c5.tar.gz" -C "$work/source"
patch -d "$work/source" -p1 < "$here/end-of-take.patch"
cd "$work/source/web/wasm"
make() {   # name, features of the processor
  RUSTFLAGS="-C target-feature=$2 --remap-path-prefix=$work/source=tinyasr" CARGO_PROFILE_RELEASE_STRIP=true \
    cargo +1.98.0 build --release --target wasm32-unknown-unknown --target-dir "$work/$1"
  gzip -9 -n -c "$work/$1/wasm32-unknown-unknown/release/tinyasr_web.wasm" > "$out/tinyasr-$1.bin"
  echo "$(sha256sum < "$work/$1/wasm32-unknown-unknown/release/tinyasr_web.wasm" | cut -d' ' -f1)  $1, unpacked"
}
make simd +simd128
make relaxed +simd128,+relaxed-simd
cd "$out" && ls -l tinyasr-*.bin && sha256sum tinyasr-*.bin
