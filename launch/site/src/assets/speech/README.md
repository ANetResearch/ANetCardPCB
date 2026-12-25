# Speech model of the first screen

What the page fetches after the first press on A, to turn what a visitor says into words. Everything runs in the browser; no recording leaves
it. The code is in `src/js/ears/`.

The large files are not in git. `node tools/fetch-speech.mjs` fetches them from their public source at a fixed revision and checks them;
`node tools/fetch-speech.mjs --check` only looks. The two files of the program are in git; `tools/ears/` holds their source and makes them.

| File | Bytes | What it is | Source |
|---|---|---|---|
| `tinyasr-simd.bin` | 286,665 | the program, for browsers with SIMD | `tools/ears/` |
| `tinyasr-relaxed.bin` | 284,371 | the same for browsers with relaxed SIMD (one of the two is fetched) | `tools/ears/` |
| `silero-vad.bin` | 1,936,861 | finds the parts with a voice | `models/silero_vad.onnx.gz` |
| `tinylid.bin` | 3,877,996 | tells the language, 78 languages | `models/tinylid.bin.gz` |
| `words-en-es-it-pt.bin` | 32,201,841 | English, Spanish, Italian, Portuguese | `models/en-es-it-pt.tzf.gz` |
| `words-fr-de.bin` | 32,274,593 | French, German | `models/fr-de.tzf.gz` |
| `words-zh.bin` | 37,248,428 | Chinese (Mandarin), simplified or traditional characters | `models/zh.tzf.gz` |

Models: <https://github.com/dkaraush/tinyasr>, revision `39021c5372df3d311c9968583c60331e03ab097b`; the same files lie at
<https://huggingface.co/TelegramMessenger/TinyASR>. The files are packed with gzip as they come; they get other names here, not another
content. SHA-256 sums: `tools/fetch-speech.mjs`.

## What is fetched

- The English and the Spanish page: 38.3 MB. The French page: 38.4 MB. A Chinese page: 43.3 MB.
- A second word file follows when the browser is set to another language that one of the files knows (a browser set to Chinese on the English
  page: 37.2 MB more), never when the visitor saves data. The choice is made before anybody has spoken, so that no request tells what was said.
- `build.mjs` cuts each file into pieces of 1 MiB with hashed names. The page takes them from its own server and from the hosts in
  `config.json`, `speech.mirrors`, at the same time, checks the whole file (SHA-256) and keeps the pieces in the cache of the browser.
- When that is slow (below 900 KB/s after 2.5 s, or nothing at all), it also asks a public host of the undivided files for the same bytes as
  ranges (`speech.wholes`): ModelScope, which answers fast in China, where GitHub does not. For the languages in `speech.wholesFirst` the
  public host comes first and GitHub is the reserve. The files are byte for byte the same in all places; `tools/fetch-speech.mjs` takes the
  former name out of the head of two of them for that reason.

## Licences

| Part | Licence | Text |
|---|---|---|
| tinyasr, tinylid and all word files | GNU General Public License, version 3 or later | `LICENSE-tinyasr.txt` |
| Silero VAD | MIT | `LICENSE-silero-vad.txt` |

The word files were trained primarily on YODAS v3 (ESPnet, Creative Commons Attribution 3.0). The licence allows commercial use and copies on
our own servers; the source of what is published with it has to be public. That is this repository: the source of the program in `tools/ears/`,
the worker in `src/js/ears/worker.js` and `engine.js`. The rest of the page exchanges messages with the worker and stays under its own licence.
`build.mjs` puts both texts into `licenses.txt`.

## Another language

`src/js/ears/packs.js` says which file knows which language. The author publishes 35 more files of 30 to 40 MB for further languages: add the
file to `tools/fetch-speech.mjs` and its languages to `packs.js`.
