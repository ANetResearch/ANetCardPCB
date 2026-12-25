// Sound of the page: on from the start, in the voice of the films (the pack: launch/media/sounds, made by launch/studio/audio/sounds.py).
//
// Two kinds of sound. Keys, steps, knocks and most sounds of the games are computed here from short lists of parts (sound-map.js): noise bursts, struck bodies,
// the pulse voice of a sound chip, bars, moving air. They need no file and no waiting, begin sharply, and no two presses are alike. What is played on the
// glockenspiel and the felt piano of the films lies in one small file, which is fetched when the page says so (load(), when the first screen stands) and unpacked
// after the first press; until then the same notes are computed.
//
// Rules, so that nobody else needs any:
// - Browsers let a page be heard only after the first press, tap or key on it. Until then nothing is made, and what would have sounded is left out, not caught up on.
// - One state: a volume from 0 to 10 (the roller of the card) and muted (the switch in the bar). Who switches the sound off finds it off on the next page as well (this tab only).
// - What the card does by itself (soft below 0.5) is a whisper, and goes silent 20 s after the last press of a hand.
// - While somebody talks (play('talk') to play('talk-end')) only keys are heard.
// - At most twelve voices; the same sound not twice within 28 ms; small differences in pitch and level. A name that does not exist is silent.
import FILE from '../assets/sound/sounds.mp3';
import { CLIPS, NAMES, PARTS, SYNC } from './sound-map.js';

const FIRST = 6;                       // where the roller stands at first, 0..10
const KEEP = 'anet.sound';
const DB = [-99, -26, -21.5, -17.5, -14, -11, -8, -5.5, -3.5, -1.5, 0];     // ten steps, all of them to be heard on a small loudspeaker
const LOUD = 1;                        // the roller at 10: a key is then as loud as in the films, at 6 it is 5 dB softer
const VOICES = 12, AGAIN = 28;         // ms
const LATE = 250;                      // ms: a sound that would come later than that after its cause is left out
const REST = 30000;                    // ms without a sound: the audio of the machine is let go
const ALONE = [8000, 20000];           // ms after the last press of a hand: from here on the card grows quieter, from here on it is silent
const TAIL = 0.21;                     // s: the microphone listens that long after the key (ears/index.js), then the note of letting go comes

let level = FIRST;
let silent = false;                    // muted: the roller keeps its place
try { silent = sessionStorage.getItem(KEEP) === 'off'; } catch { /* no storage: the page begins with sound */ }
const listeners = new Set();
export const isOn = () => level > 0 && !silent;
export const volume = () => level;
export const muted = () => silent;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

let ctx = null;
let master = null, keys = null, rest = null, room = null;      // volume; the bus of the keys; the bus of everything else, quiet while somebody talks; the room
const gain = () => (isOn() ? LOUD * 10 ** (DB[level] / 20) : 0);
const now = () => performance.now();
const allowed = () => navigator.userActivation?.hasBeenActive ?? true;

// ---- the machine ------------------------------------------------------------------------------------------------------------
let waits = [];                        // sounds asked for while the audio starts
let sleep = 0;
function ensure() {
  if (!isOn() || !allowed()) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    const node = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    // many small sounds at once stay below the limit: straight up to 0.6, then bent softly, never above -1 dB
    const lid = ctx.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) { const x = (i - 512) / 256, y = Math.abs(x); curve[i] = Math.sign(x) * (y < 0.6 ? y : 0.6 + 0.29 * Math.tanh((y - 0.6) / 0.29)); }
    lid.curve = curve;
    lid.connect(ctx.destination);
    master = node(gain(), node(0.5, lid));                                      // the curve reaches from -2 to 2
    keys = node(1, master); rest = node(1, master);
    ctx.addEventListener?.('statechange', () => {
      if (ctx.state !== 'running') return;
      if (!isOn()) { ctx.suspend(); return; }                                     // it was switched off while it woke up
      const w = waits; waits = []; for (const [at, f] of w) if (now() - at < LATE) f();
    });
    unpack();
    later(() => { if (!room) { room = ctx.createConvolver(); room.normalize = false; room.buffer = wood(); room.connect(rest); } });
  }
  if (ctx.state !== 'running') ctx.resume()?.catch?.(() => {});                 // at rest, or taken away by a call: it comes back with the next press
  clearTimeout(sleep);
  sleep = setTimeout(() => { if (ctx.state === 'running' && !voices.length) ctx.suspend(); }, REST);
  return ctx;
}
const later = (f) => (window.requestIdleCallback ?? ((g) => setTimeout(g, 60)))(f);
// f: makes the sound, at once or as soon as the audio runs
function begin(f) { if (!ensure()) return; if (ctx.state === 'running') f(); else waits = [...waits.filter(([at]) => now() - at < LATE), [now(), f]]; }

// The first press opens the audio, even when it makes no sound itself: some browsers allow that only inside a press.
let hand = -1e9;
function pressed(e) {
  if (!e.isTrusted) return;
  hand = now();
  if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;            // a finger that has only begun to scroll wakes nothing
  if (ctx?.state !== 'running') ensure();
}
if (typeof window !== 'undefined' && window.addEventListener) {
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, pressed, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && ctx?.state === 'running') setTimeout(() => { if (document.hidden) ctx.suspend(); }, 400); });
}

function change(v, m) {
  v = Math.max(0, Math.min(10, Math.round(v)));
  if (v === level && m === silent) return;
  level = v; silent = m;
  try { if (isOn()) sessionStorage.removeItem(KEEP); else sessionStorage.setItem(KEEP, 'off'); } catch { /* it holds for this page */ }
  if (ctx) master.gain.setTargetAtTime(gain(), ctx.currentTime, 0.012);
  if (!ensure() && ctx) setTimeout(() => { if (!isOn()) ctx.suspend(); }, 120);
  listeners.forEach((f) => f(isOn()));
}
// the roller: 0..10; turning it ends the silence
export const setVolume = (v) => change(v, false);
// the switch: on where the roller stands (or in the middle, when it stands at 0), off without moving it
export const setOn = (v) => change(v && !level ? FIRST : level, !v && level > 0);

// ---- the file ---------------------------------------------------------------------------------------------------------------
let file = null, tries = 0;
const clips = new Map();
let unpacked = null;
function fetchFile() {
  return (file ??= fetch(FILE, { priority: 'low' }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).catch(() => { file = null; tries++; return null; }));
}
const thrifty = () => !!navigator.connection?.saveData;                         // who saves data hears the computed notes
// The page calls this when its first screen stands and it has nothing better to do. Without it the file comes with the first press.
export function load() { if (isOn() && !thrifty()) fetchFile(); }
// Decoders put a little silence of their own in front: the click at the beginning says how much.
function unpack() {
  if (tries > 2 || thrifty()) return Promise.resolve();
  return (unpacked ??= fetchFile().then((b) => b && ctx.decodeAudioData(b)).then((all) => {
    if (!all) { unpacked = null; setTimeout(() => { if (isOn()) unpack(); }, 8000); return; }
    const R = all.sampleRate, x = all.getChannelData(0);
    let sum = 0, mid = 0;
    for (let i = 0; i < 0.1 * R; i++) { sum += x[i] * x[i]; mid += i * x[i] * x[i]; }
    const shift = sum ? mid / sum / R - SYNC : 0;
    for (const [name, [at, length]] of Object.entries(CLIPS)) {
      const n = Math.round(length * R), b = ctx.createBuffer(1, n, R), y = b.getChannelData(0), from = Math.max(0, Math.round((at + shift) * R));
      y.set(x.subarray(from, from + n));
      for (let i = 0; i < 24; i++) { y[i] *= i / 24; y[n - 1 - i] *= i / 24; }
      clips.set(name, b);
    }
  }).catch(() => { unpacked = null; tries = 9; }));                             // a decoder that cannot read it: the notes are computed
}
// for tests: resolves when the file has been unpacked
export const ready = () => (ctx ? unpack() : Promise.resolve());

// ---- parts ------------------------------------------------------------------------------------------------------------------
// The same arithmetic as in sounds.py (there the parts are explained). A pitch is a step of the scale C D E G A, 0 is middle C.
let dice = 0x9e3779b9;
const rnd = () => { dice ^= dice << 13; dice ^= dice >>> 17; dice ^= dice << 5; return (dice >>> 0) / 4294967296; };
const hiss = () => (rnd() + rnd() + rnd() - 1.5) * 2;
const semis = (i) => 12 * Math.floor(i / 5) + [0, 2, 4, 7, 9][((i % 5) + 5) % 5];
const pitch = (s) => { const k = Math.floor(s); return 261.6256 * 2 ** ((semis(k) + (s - k) * (semis(k + 1) - semis(k))) / 12); };

function biquad(x, high, f, R) {
  const w = (2 * Math.PI * f) / R, c = Math.cos(w), a = Math.sin(w) * Math.SQRT1_2, n = 1 + a, b0 = (high ? 1 + c : 1 - c) / 2 / n, b1 = (high ? -2 : 2) * b0, a1 = (-2 * c) / n, a2 = (1 - a) / n;
  let p = 0, q = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + p; p = b1 * v - a1 * y + q; q = b0 * v - a2 * y; x[i] = y; }
  return x;
}
// Envelopes and steady tones are recurrences: a few multiplications for each sample, no sine and no exponential.
const KINDS = {
  // burst: rise, dying, from, to, level
  n(R, rise, d, lo, hi, a) {
    const x = new Float32Array(Math.ceil((rise + 7 * d + 0.004) * R)), up = Math.floor(rise * R), k = Math.exp(-1 / (d * R));
    let e = a;
    for (let i = 0; i < x.length; i++) { if (i < up) x[i] = (hiss() * a * i) / up; else { x[i] = hiss() * e; e *= k; } }
    return biquad(biquad(x, true, lo, R), false, hi, R);
  },
  // body: pitch, dying, level, bend, rise
  s(R, f, d, a, bend = 0, rise = 0) {
    const x = new Float32Array(Math.ceil((rise + 7 * d) * R)), w = (2 * Math.PI * f) / R, k = Math.exp(-1 / (d * R)), up = Math.floor(rise * R), c = 2 * k * Math.cos(w), kk = k * k;
    let y0 = 0, y1 = a * k * Math.sin(w), e = 1;
    if (bend) for (let i = 0; i < x.length; i++) { x[i] = a * e * Math.sin(w * (i + bend * d * R * (1 - e))); e *= k; }
    else for (let i = 0; i < x.length; i++) { x[i] = y0; const y = c * y1 - kk * y0; y0 = y1; y1 = y; }
    for (let i = 0; i < up; i++) x[i] *= i / up;
    return x;
  },
  // pulse: step, length, level, duty, decay, sustain, release, bright, from step, glide, tremolo
  p(R, step, dur, a, duty, decay, sustain, release, bright, from, glide = 0.03, tremolo = 0) {
    const n = Math.floor((dur + release) * R), x = new Float32Array(n), to = pitch(step), k = from == null ? 1 : pitch(from) / to, H = Math.floor(bright / (to * Math.max(1, k))), h = [];
    for (let i = 1; i <= H; i++) h.push((2 / (i * Math.PI)) * Math.sin(Math.PI * i * duty) * Math.exp(-0.5 * ((i * to * k) / bright) ** 2));
    const w = (2 * Math.PI * to) / R, turn = 2 * Math.cos(w), ke = Math.exp(-1 / (decay * R)), kg = Math.exp(-1 / (glide * R)), up = 0.004 * R, end = Math.floor(dur * R), lk = Math.log(k);
    let ph = w * k, c0 = 1, c1 = Math.cos(w), e = 1, g = 1;
    for (let i = 0; i < n; i++) {
      let c = c1;
      if (from == null) { const z = turn * c1 - c0; c0 = c1; c1 = z; } else { c = Math.cos(ph); g *= kg; ph += w * Math.exp(lk * g); }
      let y = 0, u = 1, v = c;                                                  // all partials from one cosine
      for (let j = 0; j < H; j++) { y += h[j] * v; const z = 2 * c * v - u; u = v; v = z; }
      y *= a * 0.5 * (sustain + (1 - sustain) * e); e *= ke;
      if (i < up) y *= i / up;
      if (i > end) y *= (n - i) / (n - end);
      if (tremolo) y *= 0.55 - 0.45 * Math.cos((2 * Math.PI * tremolo * i) / R);
      x[i] = y;
    }
    return x;
  },
  // air: quality, level, [second, Hz, level, ...]
  w(R, q, a, path) {
    const n = Math.floor(path[path.length - 3] * R), x = new Float32Array(n), k = 1 / q;
    let j = 0, c = 0, a1 = 0, lev = 0, up = 0, s0 = 0, s1 = 0, s2 = 0, s3 = 0;
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) {                                                       // the pitch moves every 32 samples, the level with every sample
        const t = i / R; while (j < path.length - 6 && path[j + 3] < t) j += 3;
        const z = (t - path[j]) / (path[j + 3] - path[j]);
        c = Math.tan((Math.PI * Math.min(path[j + 1] * (path[j + 4] / path[j + 1]) ** z, 0.45 * R)) / R); a1 = 1 / (1 + c * (c + k));
        const to = path[j + 2] + (path[j + 5] - path[j + 2]) * z; up = i ? (to - lev) / 32 : 0;
      }
      lev += up;
      let b = a1 * (s0 + c * (hiss() - s1)), l = s1 + c * b; s0 = 2 * b - s0; s1 = 2 * l - s1;       // two band-passes one after the other
      b = a1 * (s2 + c * (b * k - s3)); l = s3 + c * b; s2 = 2 * b - s2; s3 = 2 * l - s3;
      x[i] = b * k * lev * a;
    }
    return x;
  },
};
// bar: step, level, dying at C5, hardness: the three partials of a bar that lies free, and the mallet
function bar(at, step, a, d, hard) {
  const f = pitch(step), out = [['n', at, 0.0002, 0.0015, 1500, 7000, a * 0.1 * hard], ['s', at, f, (d *= (523.25 / f) ** 0.4), a]];
  for (const [r, k, v] of [[2.756, 0.3, 0.24], [5.404, 0.11, 0.12]]) if (f * r < 9500) out.push(['s', at, f * r, d * k, a * v * hard]);
  return out;
}
function make(parts, shift = 0) {
  const R = ctx.sampleRate, done = [];
  for (const [kind, at, ...v] of parts.flatMap((p) => (p[0] === 'b' ? bar(p[1], p[2] + shift, ...p.slice(3)) : [p]))) {
    if (kind === 'p') { v[0] += shift; if (v[8] != null) v[8] += shift; }
    done.push([Math.round(at * R), KINDS[kind](R, ...v)]);
  }
  const b = ctx.createBuffer(1, Math.max(...done.map(([at, x]) => at + x.length)) + 1, R), y = b.getChannelData(0), n = y.length;
  for (const [at, x] of done) for (let i = 0; i < x.length; i++) y[at + i] += x[i];
  for (let i = 0; i < 96 && i < n; i++) y[n - 1 - i] *= i / 96;
  return b;
}
// The room of the page, small and of wood: noise that dies away, the high part sooner, and a few early echoes.
function wood() {
  const R = ctx.sampleRate, n = Math.round(0.7 * R), b = ctx.createBuffer(2, n, R), k = [140, 500, 1500, 3400, 7000].map((f) => 1 - Math.exp((-2 * Math.PI * f) / R)), die = [0.68, 0.6, 0.44, 0.28].map((s) => Math.exp(-6.91 / (s * R))), open = Math.exp(-1 / (0.005 * R));
  for (const side of [0, 1]) {
    const y = b.getChannelData(side), l = [0, 0, 0, 0, 0], e = [3.8, 3.1, 2.4, 1.7];
    let sum = 0, shut = 1;
    for (let i = 0; i < n; i++) {
      const x = hiss(); let v = 0;
      for (let j = 0; j < 5; j++) { l[j] += k[j] * (x - l[j]); if (j) { v += (l[j] - l[j - 1]) * e[j - 1]; e[j - 1] *= die[j - 1]; } }
      shut *= open; v *= (1 - shut) * Math.min(1, (n - i) / (0.1 * R));
      y[i] = v; sum += v * v;
    }
    sum = 1 / Math.sqrt(sum);
    for (let i = 0; i < n; i++) y[i] *= sum;
    for (const [ms, a, lean] of [[10, 0.42, 0.3], [13, 0.36, -0.5], [17, 0.27, 0.6], [21, 0.2, -0.25], [27, 0.14, 0.4]]) for (let i = -1; i < 2; i++) y[Math.round((ms / 1000) * R) + i] += a * (i ? 0.25 : 0.5) * (side ? 1 - lean : 1 + lean);
  }
  return b;
}

// ---- voices -----------------------------------------------------------------------------------------------------------------
let voices = [];
const last = new Map(), made = new Map();
let talking = 0, idles = 0;
const many = (name) => (/-(down|up)$|^wheel|^step|^type/.test(name) ? 4 : 1);
// one of a few takes of a computed sound, not the same twice in a row; they are made one by one, as they are needed
function take(name, step) {
  const k = `${name} ${step}`, list = made.get(k) ?? []; made.set(k, list);
  if (list.length < many(name)) { list.push(make(PARTS[name][2], step)); list.at = list.length - 1; } else if (list.length > 1) list.at = (list.at + 1 + Math.floor(rnd() * (list.length - 1))) % list.length;
  return list[list.at];
}
const sketch = (notes) => notes.flatMap(([at, step, a]) => [['b', at, step, 0.17 * a, 0.26, 0.8], ['p', at, step, 0.06, 0.1 * a, 0.25, 0.09, 0.3, 0.14, 5000]]);

// name: of the pack; step: of the scale; soft 0..1; lean: pitch as a factor; wait: s
function sound(name, { step = 0, soft = 1, lean = 1, wait = 0, key = false } = {}) {
  const clip = Object.hasOwn(CLIPS, name) && CLIPS[name], part = Object.hasOwn(PARTS, name) && PARTS[name];
  if (!clip && !part) return;
  let v = soft;
  if (soft < 0.5) { v *= 0.55 * Math.max(0, Math.min(1, (ALONE[1] - now() + hand) / (ALONE[1] - ALONE[0]))); if (v < 0.01) return; }      // the card is alone
  begin(() => {
    const t0 = now();
    if (t0 - (last.get(name) ?? -1e9) < AGAIN) return;
    last.set(name, t0);
    if (talking && t0 > talking) hush(false);
    const c = ctx, t = c.currentTime + 0.002 + wait, s = c.createBufferSource(), g = c.createGain();
    let loud, send, wide;
    if (part) { s.buffer = take(name, step); loud = Array.isArray(part[0]) ? part[0][step] : part[0]; send = part[1]; wide = part[2].some((p) => p[0] === 'b' || p[0] === 'p') ? 0.0015 : 0.014; }
    else if (clips.has(name)) { s.buffer = clips.get(name); loud = clip[2]; send = clip[3]; wide = 0; }
    else { const k = `${name} *`; if (!made.has(k)) made.set(k, make(sketch(clip[5]))); s.buffer = made.get(k); loud = clip[4]; send = clip[3]; wide = 0; }
    s.playbackRate.value = lean * (1 + (rnd() * 2 - 1) * wide);
    g.gain.value = v * loud * 10 ** (((rnd() * 2 - 1) * (wide > 0.01 ? 0.9 : 0.4)) / 20);
    s.connect(g).connect(key ? keys : rest);
    if (send && room) { const r = c.createGain(); r.gain.value = send; g.connect(r).connect(room); }
    if (voices.length >= VOICES) { const old = voices.reduce((a, b) => (b.v < a.v || (b.v === a.v && b.t < a.t) ? b : a)); old.g.gain.setTargetAtTime(0, t, 0.004); old.s.stop(t + 0.03); voices = voices.filter((x) => x !== old); }
    const me = { s, g, t, v: v * loud };
    voices.push(me);
    s.onended = () => { voices = voices.filter((x) => x !== me); };
    s.start(t);
  });
}
// everything but the keys goes quiet while somebody talks, at most as long as a take lasts
function hush(on) {
  talking = on ? now() + 32000 : 0;
  if (ctx) rest.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, on ? 0.02 : 0.06);
}

// The sounds of a game are made while nothing else happens, so that none of them costs a picture when it comes for the first time (at most about 10 ms each). Not needed, but kind.
const GAMES = {
  run: 'step jump land take near hit splash pulse wind cat hundred friend bell',
  quiet: 'ping pulse ring window words full wind cat alarm take near hit land page',
  palace: 'note tick flame puff clang thunder think lamp-on lamp-off door take step jump land splash hit count cat wind',
  small: 'step jump land take splash count',
};
export function prepare(game) {
  if (!ctx) return;                                                             // before the first press nothing is made
  const list = (GAMES[game] ?? '').split(' ').flatMap((n) => NAMES[n] ?? [n]).flatMap((n) => (Array.isArray(PARTS[n]?.[0]) ? PARTS[n][0].map((_, i) => [n, i]) : PARTS[n] ? [[n, 0]] : []));
  const next = () => { const one = list.find(([n, i]) => !made.has(`${n} ${i}`)); if (!one || !ctx) return; take(...one); later(next); };
  later(next);
}

// ---- what the page calls ----------------------------------------------------------------------------------------------------
// A key. down: pressed; up: released (higher, quieter). kind: a b up down left right start select, 'cross' for any arm of the cross key, 'pill' for the wide keys of the page.
// soft: 0..1, for the keys that the card presses itself.
const CAPS = { a: 'a', b: 'a', pill: 'page', page: 'page', start: 'small', select: 'small', small: 'small' };
const LEAN = { b: 0.955, up: 1.02, down: 0.98, left: 0.99, right: 1.01, select: 0.965 };
export function click(down = true, kind = 'a', soft = 1) {
  if (!down && talking && CAPS[kind] === 'a') hush(false);
  sound(`${CAPS[kind] ?? 'cross'}-${down ? 'down' : 'up'}`, { soft, lean: LEAN[kind] ?? 1, key: true });
}
// One step of the roller: a fine, dry tick, a little higher from step to step.
export const tick = (step = level) => sound('wheel', { lean: 1 + (step - 5) * 0.018, key: true });
// The switch at the side: it slides, then the detent takes it.
export const snap = (on = true) => sound(on ? 'switch-on' : 'switch-off', { key: true });
// The four-note mark: degrees 1, 5, 9 and 10 of the scale (C5, G5, D6, E6), as at the end of every film.
export const MARK = [523.25, 783.99, 1174.66, 1318.51];
export const BEAT = 0.105;
export const mark = () => sound('mark');

// Everything else by its name. n: which one, how many (the games count: a run of finds becomes a tune). soft: when the card plays by itself.
export function play(what, { n = 0, soft = 1 } = {}) {
  n = Math.max(0, Math.round(n) || 0);
  if (what === 'talk') { if (soft >= 0.5) hush(true); sound('talk', { soft, key: true }); return; }                      // the card alone only plays that it listens
  if (what === 'talk-end') { hush(false); sound('talk-end', { soft, wait: soft >= 0.5 ? TAIL : 0 }); return; }
  if (what === 'joined') { sound('a-down', { soft: 0.7 * soft }); sound('mark', { soft, wait: 0.05 }); return; }        // the list has a new name on it: the closing of the films
  if (what === 'hundred') { if (n && n % 10 === 0) sound('mark', { soft: Math.min(soft, 0.7) }); else sound(what, { soft, step: (n + 7) % 8 }); return; }
  if (what === 'pulse') { sound(what, { soft, lean: n % 4 ? 1 : 0.84 }); return; }
  if (what === 'dip') { sound('dip', { soft }); return; }
  const pair = NAMES[what], steps = Array.isArray(PARTS[what]?.[0]) ? PARTS[what][0].length : 1;
  if (pair) { sound(pair[what === 'step' || what === 'tick' ? n & 1 : Math.min(n, 1)], { soft }); return; }
  // a scale: up to its end; what is counted goes on in the upper half
  sound(what, { soft, step: n < steps ? n : what === 'take' || what === 'count' ? steps - 5 + (n % 5) : steps - 1 });
}
