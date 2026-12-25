// SPDX-License-Identifier: GPL-3.0-or-later
// Speech to text for the first screen, in a worker of its own: fetches the model, listens to the recordings, answers with words.
// In:  { t: 'load', assets, base, mirrors, wholes, late, lang, tongues } · { t: 'sound', id, pcm } · { t: 'end', id } · { t: 'drop', id }
// Out: { t: 'progress', value } · { t: 'ready' } · { t: 'failed', why } · { t: 'text', id, text, lang, from, to, reason }
import { Loader } from './load.js';
import { Engine, relaxed } from './engine.js';
import { heard, line } from './text.js';
import { PACKS, alsoFor, fileOf, packFor } from './packs.js';

const PARTS = { wasm: relaxed() ? 'tinyasr-relaxed.bin' : 'tinyasr-simd.bin', vad: 'silero-vad.bin', lid: 'tinylid.bin' };
const RATE = 16000, TELL = 4, TELL_ALSO = 8;                       // seconds of voice that tell the language, and the most that is needed
const say = (t, more = {}) => postMessage({ t, ...more });

let loader = null, engine = null, lang = 'en', hant = false;
let first = null, second = null, base = null, more = null;          // the pack of the page and that of the browser's language, and when they are there

// ---- the model -------------------------------------------------------------------------------------------------------------------------
let need = [], per = {}, told = -1, at = 0;
function progress(whole = false) {
  let got = 0, size = 0; for (const n of need) if (per[n]) { got += per[n].got; size += per[n].size; }
  const v = whole ? 1 : size ? Math.min(got / size, 0.99) : 0, now = performance.now();
  if (v === told || (!whole && v < 0.99 && now - at < 120)) return;
  told = v; at = now; say('progress', { value: v });
}

async function prepare() {
  need = [PARTS.wasm, PARTS.vad, fileOf(first), PARTS.lid];
  const [wasm, vad, pack, lid] = await loader.get(need), e = await Engine.make(wasm, vad);
  await e.addPack(first, pack); await e.addTongues(lid);
  need.forEach((n) => loader.forget(n));
  engine = e; progress(true); say('ready'); loader.tidy();
}
async function extend() {
  if (!second) return;
  await base; const name = fileOf(second), [pack] = await loader.get([name]);
  await engine.addPack(second, pack); loader.forget(name);
}
const load = () => { base = prepare(); more = extend(); more.catch(() => {}); return base; };

// ---- recordings ------------------------------------------------------------------------------------------------------------------------
// A take is written while it is still going on, as soon as the model is there: after the key has been let go only its last sentence is left.
const takes = []; let busy = false;
const wait = () => new Promise((ok) => setTimeout(ok));              // lets the messages in that have come meanwhile

async function work() {
  if (busy) return;
  busy = true;
  try { await base; } catch { /* every take is answered below */ }
  while (takes.length) {
    const k = takes[0]; let r = null;
    if (!k.fresh.length && !k.over) break;
    try { if (!engine) throw new Error('no model'); r = await step(k); } catch (e) {
      k.pen = null;
      if (engine && !k.again) {                                        // a trap leaves the module in an unknown state: a new one, and the recording from the start
        k.again = true; k.fed = 0; engine = null;
        try { await load(); } catch { /* answered on the next round */ }
        continue;
      }
      r = { text: '', reason: 'model', why: String(e?.message || e) };
    }
    if (r && takes[0] === k) { takes.shift(); say('text', { id: k.id, ...r }); }
    await wait();
  }
  busy = false;
}

// the next stretch of a take; the answer when it was the last one
async function step(k) {
  const over = k.over;
  if (k.fresh.length) { const all = new Float32Array(k.pcm.length + k.fresh.reduce((n, b) => n + b.length, 0)); all.set(k.pcm); let i = k.pcm.length; for (const b of k.fresh) { all.set(b, i); i += b.length; } k.pcm = all; k.fresh = []; }
  if (!k.pen) {
    if (!over && k.pcm.length < TELL * RATE) return null;
    const voice = engine.voice(k.pcm), seconds = voice.length / RATE;
    if (!over && seconds < TELL) return null;
    if (seconds < 0.18) return { text: '', reason: 'silence' };
    if (k.other && !over) return null;
    const c = await choose(voice.subarray(0, TELL_ALSO * RATE));
    if (k.gone) return null;
    if (!c.pack) { k.other = true; return over ? { text: '', lang: c.tongue, reason: 'silence' } : null; }     // asked once more at the end
    k.tongue = c.tongue; k.pen = engine.write(c.pack, c.tongue); k.fed = 0;
  }
  if (k.fed < k.pcm.length) { k.pen.push(k.pcm.subarray(k.fed)); k.fed = k.pcm.length; }
  if (!over) return null;
  const words = k.pen.end(), text = line(words, k.tongue); k.pen = null;
  if (!heard(text, engine.voice(k.pcm).length / RATE)) return { text: '', lang: two(k.tongue), reason: 'silence' };
  return { text, lang: two(k.tongue), from: words[0].start, to: words.at(-1).end, reason: '' };
}

// Which language was that? That of the page is the likeliest, also when it is spoken with an accent; another one needs a clear answer.
async function choose(voice) {
  const p = engine.guess(voice), own = PACKS[first], also = second ? PACKS[second] : [], score = {};
  for (const l in p) score[l] = p[l] * (l === lang ? 12 : 1);
  let best = lang, sum = 0; for (const l in score) { sum += score[l]; if (score[l] > (score[best] || 0)) best = l; }
  if (also.includes(best)) {
    if (!engine.packs[second]) { need = [fileOf(second)]; progress(); try { await more; } catch { return { tongue: best, pack: null }; } finally { progress(true); } }
    return { tongue: code(second, best), pack: second };
  }
  // a language that we have no pack for: nothing when that is certain, else it was that of the page
  if (!own.includes(best)) { if (score[best] / sum > 0.8 && voice.length > 1.2 * RATE) return { tongue: best, pack: null }; best = lang; }
  return { tongue: code(first, best), pack: first };
}
const two = (l) => l.slice(0, 2);
const code = (pack, l) => (l === 'zh' ? (hant ? 'zh-Hant' : 'zh-Hans') : engine.packs[pack].langs.find((x) => two(x) === l));

onmessage = ({ data: m }) => {
  const k = takes.find((x) => x.id === m.id);
  if (m.t === 'load' && !loader) {
    loader = new Loader({ assets: m.assets, base: m.base, mirrors: m.mirrors, wholes: m.wholes, late: m.late, onBytes: (x) => { per = x; progress(); } });
    lang = two(m.lang); first = packFor(lang); second = alsoFor(m.tongues, first); hant = /^zh-(tw|hk|mo|hant)/i.test(m.tongues.find((t) => /^zh/i.test(t)) || '');
    if (!m.assets[fileOf(second)]) second = null;
    load().catch((e) => say('failed', { why: String(e?.message || e) }));
  } else if (m.t === 'sound') {
    if (k) k.fresh.push(m.pcm); else takes.push({ id: m.id, pcm: new Float32Array(0), fresh: [m.pcm], fed: 0, pen: null, over: false });
    work();
  } else if (m.t === 'end' && k) { k.over = true; work(); }
  else if (m.t === 'drop' && k) { takes.splice(takes.indexOf(k), 1); k.gone = true; k.pen?.drop(); k.pen = null; }
};
