// The ears of the first screen: the microphone while A is held, and the words that were said. Everything happens in the browser: the sound
// goes from the microphone to this page, to a worker (worker.js) and nowhere else. Fetched with the first press on A.
//   const ears = createEars({ lang, assets, mirrors, wholes, late, base, onState })        assets, mirrors, wholes, late: data.speech of the build
//   ears.state: idle | asking | ready | denied | unsupported | failed        ears.progress: 0..1, the model
//   await ears.open()      inside a press: asks for the microphone; true when it may listen. Then the model is fetched.
//   ears.start()  ears.level()  await ears.stop()  ears.cancel()  ears.hush()  ears.close()
import workerUrl from './worker.js?worker';
import { BLOCK, tap } from './mic.js';
import { RATE } from './resample.js';
import { fileOf, packFor } from './packs.js';

const LONGEST = 30 * RATE, TAIL = 200, REST = 60000, SLEEP = 180000;    // at most 30 s; 0.2 s more than the key; the microphone goes after 60 s, the model after 3 min
const SOME = 12;                                                         // blocks of 40 ms that go to the worker together
const now = () => performance.now();
const AC = () => window.AudioContext || window.webkitAudioContext;

export function createEars({ lang = 'en', assets = {}, mirrors = [], wholes = [], late = '', base = '/', onState = () => {} } = {}) {
  const fit = able();
  let state = fit ? 'idle' : 'unsupported', progress = 0, loud = 0;
  let stream = null, ctx = null, off = null, opening = null, rest = 0, sleep = 0;
  let worker = null, take = null, voice = null, ids = 0, wish = 0, fails = 0, last = [];
  const waiting = new Map();

  function able() {
    const need = [navigator.mediaDevices?.getUserMedia, AC(), window.Worker, window.WebAssembly, window.DecompressionStream, window.crypto?.subtle, assets[fileOf(packFor(lang))]];
    return need.every(Boolean) && WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
  }
  const tell = (s = state, p = progress) => { if (s === state && p === progress) return; state = s; progress = p; onState(state, progress); };

  // ---- microphone ----------------------------------------------------------------------------------------------------------------------
  function open() {
    if (!fit || fails > 1) return Promise.resolve(false);                                             // after a failure the next press tries once more
    clearTimeout(sleep);
    if (live()) { fetchModel(); later(); return Promise.resolve(true); }
    return (opening ??= listen().finally(() => { opening = null; }));
  }
  const live = () => !!off && stream?.getAudioTracks()[0]?.readyState === 'live';
  const context = () => (ctx ??= new (AC())({ latencyHint: 'interactive' }));

  async function listen() {
    const mine = ++wish;
    tell('asking');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (mine !== wish) { s.getTracks().forEach((t) => t.stop()); return false; }                    // the first screen has been left while the browser asked
      stream = s;
      const end = await tap(s, context, hear);
      if (mine !== wish) { end(); return false; }
      off = end;
    } catch (e) {
      if (mine !== wish) return false;
      release();
      tell(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'unsupported');       // no microphone, or another program holds it: the next press asks again
      return false;
    }
    stream.getAudioTracks()[0].onended = cut;
    tell('ready'); fetchModel(); later();
    return true;
  }

  function release() {
    clearTimeout(rest);
    stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); });
    off?.(); stream = off = null; loud = 0; last = [];
    if (ctx && !voice) ctx.suspend().catch(() => {});
    if (state === 'ready' || state === 'asking') tell('idle');
    if (worker) rested();
  }
  // the microphone goes while somebody talks (another tab, unplugged): what has been said until then is the take
  function cut() { if (take) take.full = true; release(); if (take?.done) finish(); }
  const later = () => { clearTimeout(rest); rest = setTimeout(() => { if (take) later(); else release(); }, REST); };

  // ---- recording ---------------------------------------------------------------------------------------------------------------------------
  function hear(block) {
    let s = 0; for (let i = 0; i < block.length; i++) s += block[i] * block[i];
    const db = 10 * Math.log10(s / block.length + 1e-9), v = Math.min(1, Math.max(0, (db + 58) / 42));      // -58 dB: silent room, -16 dB: loud
    loud += (v - loud) * (v > loud ? 0.6 : 0.22);
    if (!take || take.full) { last.push([now(), block]); if (last.length > 20) last.shift(); return; }   // the last 0.8 s: a take begins when the key goes down, not when it counts as held
    take.blocks.push(block); take.n += block.length;
    if (take.n >= LONGEST) take.full = true;
    if (take.done && (take.full || now() >= take.end)) finish();
    else if (take.blocks.length - take.sent >= SOME) send(take);
  }
  const join = (blocks) => { const pcm = new Float32Array(blocks.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of blocks) { pcm.set(b, at); at += b.length; } return pcm; };
  // the worker writes along while somebody is talking; this page keeps its own copy for listening to it
  function send(t) {
    if (!worker || t.sent === t.blocks.length) return;
    const pcm = join(t.blocks.slice(t.sent)); t.sent = t.blocks.length;
    worker.postMessage({ t: 'sound', id: t.id, pcm }, [pcm.buffer]);
  }
  const forget = (id) => { waiting.delete(id); worker?.postMessage({ t: 'drop', id }); };

  // ago: how long the key is down already
  function start({ ago = 350 } = {}) {
    if (!fit) return;
    if (take?.done) finish(); else if (take) cancel();                                                // the key again at once: the first take is written all the same
    hush(); clearTimeout(sleep); later();
    const blocks = last.filter(([t]) => t > now() - Math.min(ago, 700)).map(([, b]) => b); last = [];
    take = { id: ++ids, blocks, n: blocks.length * BLOCK, sent: 0, end: 0, full: false, done: null };
    if (!live()) open();                                                                             // the microphone has been given back meanwhile
  }

  // the end of a take: 0.2 s after the key, because the last word is still on its way
  function stop() {
    const t = take;
    if (!t) return Promise.resolve(nothing('cancelled'));
    if (t.result) return t.result;
    t.result = new Promise((ok) => { t.done = ok; });
    if (t.full || !live()) finish(); else { t.end = now() + TAIL; t.timer = setTimeout(() => { if (take === t) finish(); }, TAIL + 250); }
    return t.result;
  }

  function finish() {
    const t = take;
    take = null; clearTimeout(t.timer); later();
    if (state === 'failed') { t.done(nothing('model')); return; }
    if (t.n < 0.3 * RATE) { forget(t.id); t.done(nothing('silence')); return; }
    fetchModel(); send(t);
    waiting.set(t.id, { done: t.done, blocks: t.blocks });
    worker.postMessage({ t: 'end', id: t.id });
  }

  function cancel() {
    if (take) { const t = take; take = null; clearTimeout(t.timer); forget(t.id); t.done?.(nothing('cancelled')); later(); return; }
    const [id, w] = [...waiting].pop() || [];
    if (w) { forget(id); w.done(nothing('cancelled')); }
  }
  const nothing = (reason, more = '') => ({ text: '', ms: 0, lang: more || lang, reason, play: () => Promise.resolve(), stop() {} });

  // ---- words ---------------------------------------------------------------------------------------------------------------------------------
  function fetchModel() {
    if (worker) return;
    worker = new Worker(workerUrl);
    worker.onmessage = ({ data: m }) => {
      if (m.t === 'progress') tell(state, m.value);
      else if (m.t === 'ready') fails = 0;
      else if (m.t === 'failed') fail();
      else if (m.t === 'text') {
        const w = waiting.get(m.id); if (!w) return;
        waiting.delete(m.id); rested();
        if (!m.text) { w.done(nothing(m.reason, m.lang)); return; }
        const pcm = join(w.blocks), sound = pcm.slice(Math.max(0, Math.round((m.from - 0.3) * RATE)), Math.round((m.to + 0.4) * RATE));       // silence cut at both ends
        w.done({ text: m.text, lang: m.lang, ms: Math.round((sound.length / RATE) * 1000), reason: '', play: (o) => play(sound, o), stop: () => { if (voice?.sound === sound) hush(); } });
      }
    };
    worker.onerror = (e) => { e.preventDefault?.(); fail(); };
    worker.postMessage({ t: 'load', assets, mirrors, wholes, late, base: new URL(base, location.href).href, lang, tongues: navigator.connection?.saveData ? [] : [...(navigator.languages || [navigator.language])] });
  }
  function fail() { fails++; tell('failed', 0); worker?.terminate(); worker = null; release(); for (const w of waiting.values()) w.done(nothing('model')); waiting.clear(); if (take?.done) finish(); }
  // the model needs 100 MB of memory: when nobody has used the ears for a while it goes, and comes back out of the cache
  function rested() { clearTimeout(sleep); sleep = setTimeout(() => { if (waiting.size || take || live()) rested(); else { worker?.terminate(); worker = null; } }, SLEEP); }

  // ---- the visitor's own voice ------------------------------------------------------------------------------------------------------------------
  async function play(sound, { volume = 1 } = {}) {
    hush();
    if (navigator.audioSession && !take) release();                                                 // Safari plays quietly as long as the microphone is open
    const mine = voice = { sound };
    context();
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    if (voice !== mine) return;
    let top = 0, sum = 0; for (const x of sound) { top = Math.max(top, Math.abs(x)); sum += x * x; }
    const gain = Math.min(0.9 / (top + 1e-6), 0.16 / (Math.sqrt(sum / sound.length) + 1e-6), 12) * volume;       // a quiet take is lifted
    const buf = ctx.createBuffer(1, sound.length, RATE), src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    buf.copyToChannel(sound, 0); src.buffer = buf; src.connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.02);
    await new Promise((ok) => { mine.end = () => { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, ctx.currentTime, 0.015); try { src.stop(ctx.currentTime + 0.08); } catch { /* over */ } ok(); }; src.onended = ok; src.start(t); });
    if (voice === mine) { voice = null; if (!live()) ctx.suspend().catch(() => {}); }
  }
  function hush() { const v = voice; voice = null; v?.end?.(); }

  // the first screen has been left: the red dot goes out at once
  function close() { wish++; if (take) cancel(); hush(); release(); if (worker) rested(); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && live()) cut(); });

  return { get state() { return state; }, get progress() { return progress; }, open, start, level: () => loud, stop, cancel, hush, close };
}
