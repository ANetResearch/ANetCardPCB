// Sound of the page: off by default, switched by the reader. Key clicks and the four-note mark, synthesised with
// Web Audio (no files). The AudioContext is made only inside a user gesture, after the reader switched sound on.
let ctx = null;
let on = false;
let master = null;
const listeners = new Set();

function ensure() {
  if (!on) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const isOn = () => on;
export function setOn(v) {
  on = !!v;
  if (on) ensure();
  else if (ctx && ctx.state === 'running') ctx.suspend();
  listeners.forEach((f) => f(on));
}
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };

let noiseBuf = null;
function noise(c) {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, Math.ceil(c.sampleRate * 0.05), c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let s = 0x9e3779b9;
  for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967296) * 2 - 1; }
  return noiseBuf;
}

// A rubber-dome key: a short band-passed tick and a soft low thump. down: pressed; up: released (higher, quieter).
export function click(down = true, kind = 'a') {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + 0.002;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = (down ? 3200 : 4300) * (kind === 'pill' ? 1.25 : kind === 'cross' ? 0.85 : 1);
  bp.Q.value = 1.4;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(down ? 0.32 : 0.18, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
  src.connect(bp).connect(g).connect(master);
  src.start(t);
  src.stop(t + 0.04);
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(down ? 150 : 190, t);
  o.frequency.exponentialRampToValueAtTime(80, t + 0.03);
  const og = c.createGain();
  og.gain.setValueAtTime(0, t);
  og.gain.linearRampToValueAtTime(down ? 0.22 : 0.08, t + 0.003);
  og.gain.exponentialRampToValueAtTime(0.0006, t + 0.035);
  o.connect(og).connect(master);
  o.start(t);
  o.stop(t + 0.05);
}

// The four-note mark: degrees 1, 5, 9 and 10 of the scale (C5, G5, D6, E6), a soft square wave, the last note held.
export function mark() {
  const c = ensure();
  if (!c) return;
  const notes = [523.25, 783.99, 1174.66, 1318.51];
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  lp.Q.value = 0.3;
  lp.connect(master);
  let t = c.currentTime + 0.03;
  notes.forEach((f, i) => {
    const last = i === notes.length - 1;
    const len = last ? 0.42 : 0.095;
    const o = c.createOscillator();
    o.type = 'square';
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.006);
    g.gain.setValueAtTime(0.055, t + len * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(lp);
    o.start(t);
    o.stop(t + len + 0.02);
    t += last ? 0 : 0.11;
  });
}
