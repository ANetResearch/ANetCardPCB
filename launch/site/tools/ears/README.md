# The recogniser of the first screen, from its source

`src/assets/speech/tinyasr-simd.bin` and `tinyasr-relaxed.bin` are two builds of one program: **tinyasr** with **tinylid** by
Dmytro Karaush, <https://github.com/dkaraush/tinyasr>, GNU General Public License, version 3 or later. They are WebAssembly modules
packed with gzip. A browser takes the second one when it knows relaxed SIMD (about a quarter faster), else the first one.

| File here | What it is |
|---|---|
| `tinyasr-39021c5.tar.gz` | The complete source of the program as its author publishes it: revision `39021c5372df3d311c9968583c60331e03ab097b` of 23 December 2026 (every file compared with the checksums of the repository). Left out are the models, the demonstration page and the builds of the author. |
| `end-of-take.patch` | Our one change, in `src/file.rs`: when the recording ends, the sentence is over. The original asks a second network whether the speaker has finished, which costs one or two more passes over the last sentence, and closes with "..." when it doubts. On the page a key is held while somebody speaks, so the answer is known. The words are the same; the time after the key is let go is about 40 % shorter. |
| `build.sh` | The commands that turn both into the two files. |

The worker that runs the program is `src/js/ears/worker.js` with `src/js/ears/engine.js`; both are published under the same licence. They
exchange messages with the rest of the page and share no code or memory with it.

## Build

```
rustup toolchain install 1.98.0 --profile minimal --target wasm32-unknown-unknown
tools/ears/build.sh
```

The program has no dependencies; nothing else is fetched. The build takes about one minute of processor time for each file. It writes no
paths of the machine into the files, so the result is the same in every folder:

| File | Bytes | SHA-256 | SHA-256, unpacked |
|---|---|---|---|
| `tinyasr-simd.bin` | 286,665 | `c26f192d10b489f2b2592e34307d69922013fb612e016f15455d80c9f2d0e9e2` | `13890bb2596436d22bb4d3e50b6577ea253f6f1b978f397b8d4c5938975d8412` |
| `tinyasr-relaxed.bin` | 284,371 | `79da11c6b98de85c09c3d164d4d216705b7f52d58aaccfba1e0b2418532a97cc` | `3735cc6f7619d19618bdde8b679dc1677d7ec7a416aed4eede81b5e34dddcd37` |

(The packed files are the same with GNU gzip 1.12; another version may pack differently, the unpacked sums hold.)

## A newer version

1. Fetch the source files of the new revision, compare them, pack them as `tinyasr-<revision>.tar.gz` and change the name in `build.sh`.
   Look whether `end-of-take.patch` still fits.
2. Build. Change revision, sizes and checksums in `tools/fetch-speech.mjs`, `src/assets/speech/README.md` and `LICENSE-tinyasr.txt`.
3. Read the new `include/tinyasr.h` and `include/tinylid.h` against `src/js/ears/engine.js`: the model format and the functions belong together.
