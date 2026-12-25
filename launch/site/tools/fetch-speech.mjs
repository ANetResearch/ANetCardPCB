// Fetches the speech model of the first screen into src/assets/speech/ (about 107 MB, not in git). Every file comes from its public
// source at a fixed revision and is checked (SHA-256); what is there and right stays.        node tools/fetch-speech.mjs [--check] [folder]
// Sources, versions and licences: src/assets/speech/README.md. The program that runs the model lies in git; tools/ears/ makes it.
import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';

const GIT = 'https://raw.githubusercontent.com/dkaraush/tinyasr/39021c5372df3d311c9968583c60331e03ab097b/models/';
const HF = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/7a22af6ecb5b28aab96afb92be6b528b079a4d7d/models/';
const MS = 'https://modelscope.cn/models/TelegramMessenger/TinyASR/resolve/master/models/';
const FILES = {
  'words-en-es-it-pt.bin': { from: 'en-es-it-pt.tzf.gz', at: [GIT, HF], size: 32201841, sha256: '7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20' },
  'words-fr-de.bin': { from: 'fr-de.tzf.gz', at: [GIT, HF], size: 32274593, sha256: 'bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226' },
  'words-zh.bin': { from: 'zh.tzf.gz', at: [GIT, MS], size: 37248428, sha256: '533cd1ccf30fc6f4e0308dfa81f80f0323bacc51a927c1850a24e7a8e176bb59' },
  'tinylid.bin': { from: 'tinylid.bin.gz', at: [GIT, MS], size: 3877996, sha256: '40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876' },
  'silero-vad.bin': { from: 'silero_vad.onnx.gz', at: [GIT, HF], size: 1936861, sha256: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13' },
};
const args = process.argv.slice(2), only = args.includes('--check'), dir = path.resolve(args.find((a) => !a.startsWith('-')) || path.join(import.meta.dirname, '../src/assets/speech'));
const sum = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
// Some of the packed files carry their former name in the head and others do not; without it the same content is the same file everywhere, also
// on the public host that the page takes ranges from (config.json, speech.wholes).
function plain(file) {
  const b = fs.readFileSync(file);
  if (b[0] !== 0x1f || b[1] !== 0x8b || !(b[3] & 8)) return;
  let p = 10; if (b[3] & 4) p += 2 + b.readUInt16LE(p);
  p = b.indexOf(0, p) + 1; if (b[3] & 16) p = b.indexOf(0, p) + 1; if (b[3] & 2) p += 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 2, 3]), b.subarray(p)]));
}
const right = (f, w) => fs.existsSync(f) && fs.statSync(f).size === w.size && sum(f) === w.sha256;

async function get(url, file, size) {
  const r = await fetch(url, { signal: AbortSignal.timeout(900000) });
  if (!r.ok) throw new Error(`answer ${r.status}`);
  const out = fs.openSync(file, 'w'); let n = 0;
  try { for await (const part of r.body) { n += part.length; if (n > size + 64) throw new Error('longer than expected'); fs.writeSync(out, part); } } finally { fs.closeSync(out); }
}

let missing = 0;
fs.mkdirSync(dir, { recursive: true });
for (const [name, w] of Object.entries(FILES)) {
  const file = path.join(dir, name), part = `${file}.part`;
  if (right(file, w)) { console.log(`${name}: there`); continue; }
  if (only) { missing++; console.log(`${name}: missing or not the right one`); continue; }
  let done = false;
  for (const at of [...w.at, ...w.at]) {
    try { await get(at + w.from, part, w.size); plain(part); if (!right(part, w)) throw new Error('wrong check sum'); fs.renameSync(part, file); done = true; console.log(`${name}: fetched, ${(w.size / 1048576).toFixed(1)} MiB, checked`); break; } catch (e) { console.log(`${name}: ${new URL(at).host}: ${e.message}`); }
  }
  fs.rmSync(part, { force: true });
  if (!done) missing++;
}
if (missing) { console.error(`${missing} of ${Object.keys(FILES).length} files are missing: the page writes its example lines instead of what a visitor says.`); process.exit(1); }
