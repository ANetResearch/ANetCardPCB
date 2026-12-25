// Sound of the page: on from the start. Key clicks, the ticks of the volume roller, the four-note mark and the small sounds of the
// game, all made with Web Audio (no files). Browsers let a page be heard only after the first press, tap or key on it: until then
// nothing is made, and what would have sounded is left out, not caught up on. The roller of the card and the switch in the bar are
// one state: a volume from 0 to 10, and muted. Who switches the sound off finds it off on the next page as well (this tab only).
let ctx = null;
const FIRST = 6;                       // where the roller stands at first, 0..10
const KEEP = 'anet.sound';
let level = FIRST;
let silent = false;                    // muted: the roller keeps its place
try { silent = sessionStorage.getItem(KEEP) === 'off'; } catch { /* no storage: the page begins with sound */ }
let master = null;
const listeners = new Set();
const DB = [-99, -26, -21.5, -17.5, -14, -11, -8, -5.5, -3.5, -1.5, 0];     // ten steps, all of them to be heard on a small loudspeaker
const gain = () => (isOn() ? 1.7 * 10 ** (DB[level] / 20) : 0);

export const isOn = () => level > 0 && !silent;
export const volume = () => level;
export const muted = () => silent;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

const allowed = () => navigator.userActivation?.hasBeenActive ?? true;
function ensure() {
  if (!isOn() || !allowed()) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = gain();
    // many small sounds at once stay below the limit: straight up to 0.6, then bent softly
    const lid = ctx.createWaveShaper(), curve = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) { const x = (i - 512) / 256, y = Math.abs(x); curve[i] = Math.sign(x) * (y < 0.6 ? y : 0.6 + 0.4 * Math.tanh((y - 0.6) / 0.4)); }
    lid.curve = curve;
    const half = ctx.createGain(); half.gain.value = 0.5;           // the curve reaches from -2 to 2
    master.connect(half).connect(lid).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume();
    // a mouse wheel is no gesture for the browser: the first key or click after it lets the sound begin
    if (!ensure.waits) {
      ensure.waits = true;
      const go = () => { ctx.resume(); for (const e of ['pointerup', 'keydown']) removeEventListener(e, go, true); ensure.waits = false; };
      for (const e of ['pointerup', 'keydown']) addEventListener(e, go, true);
    }
  }
  return ctx;
}

function change(v, m) {
  v = Math.max(0, Math.min(10, Math.round(v)));
  if (v === level && m === silent) return;
  level = v; silent = m;
  try { if (isOn()) sessionStorage.removeItem(KEEP); else sessionStorage.setItem(KEEP, 'off'); } catch { /* it holds for this page */ }
  const c = ensure();
  if (c) master.gain.setTargetAtTime(gain(), c.currentTime, 0.012);
  else if (ctx && ctx.state === 'running') { master.gain.setTargetAtTime(0, ctx.currentTime, 0.012); setTimeout(() => { if (!isOn()) ctx.suspend(); }, 120); }
  listeners.forEach((f) => f(isOn()));
}
// the roller: 0..10; turning it ends the silence
export const setVolume = (v) => change(v, false);
// the switch: on where the roller stands (or in the middle, when it stands at 0), off without moving it
export const setOn = (v) => change(v && !level ? FIRST : level, !v && level > 0);

let noiseBuf = null;
function noise(c) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.5), c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let s = 0x9e3779b9;
  for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967296) * 2 - 1; }
  return noiseBuf;
}
// a tone that slides from f0 to f1 and dies away; a little noise through a band
function tone(c, t, type, f0, f1, len, vol, attack = 0.004) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + len + 0.02);
}
function hiss(c, t, f0, f1, q, len, vol, attack = 0.002) {
  const n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
  n.buffer = noise(c);
  b.type = 'bandpass'; b.Q.value = q;
  b.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) b.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0008, t + len);
  n.connect(b).connect(g).connect(master);
  n.start(t); n.stop(t + len + 0.02);
}

// A rubber-dome key: a short band-passed tick and a soft low thump. down: pressed; up: released (higher, quieter).
// soft: 0..1, for the keys that the card presses itself.
export function click(down = true, kind = 'a', soft = 1) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.002;
  hiss(c, t, (down ? 3200 : 4300) * (kind === 'pill' ? 1.25 : kind === 'cross' ? 0.85 : 1), (down ? 3200 : 4300) * (kind === 'pill' ? 1.25 : kind === 'cross' ? 0.85 : 1), 1.4, 0.022, (down ? 0.32 : 0.18) * soft);
  tone(c, t, 'sine', down ? 150 : 190, 80, 0.035, (down ? 0.22 : 0.08) * soft, 0.003);
}

// One step of the roller: a fine, dry tick, a little higher from step to step.
export function tick(step = level) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.002;
  hiss(c, t, 5200 + step * 160, 5200 + step * 160, 3.2, 0.012, 0.3, 0.001);
  tone(c, t, 'triangle', 1500 + step * 45, 1100, 0.014, 0.07, 0.001);
}

// The switch at the side: a harder snap than a key.
export function snap(on = true) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.002;
  hiss(c, t, 2300, 1700, 1.1, 0.03, 0.4, 0.001);
  tone(c, t, 'sine', on ? 210 : 170, 90, 0.045, 0.24, 0.002);
}

// The four-note mark: degrees 1, 5, 9 and 10 of the scale (C5, G5, D6, E6), a soft square wave, the last note held.
export const MARK = [523.25, 783.99, 1174.66, 1318.51];
export const BEAT = 0.11;
export function mark() {
  const c = ensure();
  if (!c) return;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  lp.Q.value = 0.3;
  lp.connect(master);
  let t = c.currentTime + 0.03;
  MARK.forEach((f, i) => {
    const last = i === MARK.length - 1;
    const len = last ? 0.42 : 0.095;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.072, t + 0.006);
    g.gain.setValueAtTime(0.072, t + len * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(lp);
    o.start(t);
    o.stop(t + len + 0.02);
    t += last ? 0 : BEAT;
  });
}

// ---- the game ----------------------------------------------------------------------------------------------------------
// n: how many things have been found: they climb a scale of five notes, so that a day becomes a tune. soft: when the card plays.
const FIVE = [523.25, 587.33, 659.26, 783.99, 880];
export function play(what, { n = 0, soft = 1 } = {}) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.002, v = 0.5 * soft;
  if (what === 'jump') tone(c, t, 'square', 190, 420, 0.13, 0.13 * v);
  else if (what === 'land') { tone(c, t, 'sine', 130, 70, 0.07, 0.3 * v); hiss(c, t, 700, 500, 0.8, 0.04, 0.12 * v); }
  else if (what === 'step') hiss(c, t, 1300 + (n & 1) * 250, 900, 1.6, 0.024, 0.17 * v);
  else if (what === 'take') { const f = FIVE[n % 5] * (n % 10 > 4 ? 2 : 1); tone(c, t, 'triangle', f, f, 0.09, 0.22 * v); tone(c, t + 0.07, 'triangle', f * 1.5, f * 1.5, 0.22, 0.2 * v); }
  else if (what === 'splash') { hiss(c, t, 1700, 420, 0.7, 0.32, 0.5 * v, 0.006); tone(c, t + 0.03, 'sine', 420, 160, 0.16, 0.16 * v); tone(c, t + 0.13, 'sine', 620, 300, 0.09, 0.09 * v); }
  else if (what === 'dip') { hiss(c, t, 900, 260, 0.7, 0.42, 0.6 * v, 0.01); tone(c, t, 'sine', 300, 90, 0.3, 0.22 * v); }
  else if (what === 'place') { [0, 2, 4].forEach((i) => tone(c, t + i * 0.035, 'triangle', FIVE[i] / 2, FIVE[i] / 2, 0.7, 0.09 * v, 0.05)); }
  else if (what === 'home') [523.25, 659.26, 783.99, 1174.66].forEach((f, i) => tone(c, t + i * 0.16, 'triangle', f / 2, f / 2, 0.8, 0.14 * v, 0.02));
  else if (what === 'count') tone(c, t, 'triangle', FIVE[n % 5] * (n % 10 > 4 ? 2 : 1), FIVE[n % 5] * (n % 10 > 4 ? 2 : 1), 0.06, 0.1 * v);
}
