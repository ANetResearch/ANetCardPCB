// What the tests stand on: the software of the card without a browser. A clock that moves only when run(ms) is called, a canvas that takes
// every call and draws nothing, ears that hear what the test says.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';

const screens = ['../../../../../studio/ui/screens.js', '../../../../.cache/ui/screens.js'].map((p) => new URL(p, import.meta.url)).find((u) => existsSync(u));
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === 'anet:screens') return { url: screens.href, shortCircuit: true };
    if (spec === 'anet:ui-assets') return { url: 'data:text/javascript,export const icons={mic:"mic.svg",bot:"bot.svg"},smiley="smiley.svg",boot="boot.webp";', shortCircuit: true };
    return next(spec, ctx);
  },
});

const canvas = (w = 640, h = 344) => { const c = { width: w, height: h, getContext: () => (c.g ??= context(c)) }; return c; };
const context = (c) => new Proxy({ canvas: c, globalAlpha: 1, font: '12px x' }, {
  get(o, k) {
    if (k in o) return o[k];
    if (k === 'measureText') return (s) => ({ width: String(s).length * 7 });
    if (k === 'fillText') return (s, x, y) => { if (!Number.isFinite(x + y)) throw new Error(`fillText(${s}, ${x}, ${y})`); (c.texts ??= []).push(String(s)); };
    if (k === 'createImageData' || k === 'getImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
    if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
    return (...a) => { for (const x of a) if (typeof x === 'number' && !Number.isFinite(x)) throw new Error(`${String(k)}(${a.join(', ')})`); };
  },
  set(o, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(k)} = ${v}`); o[k] = v; return true; },
});
globalThis.Path2D ??= class { constructor(d) { this.d = d; } };
globalThis.OffscreenCanvas ??= class { constructor(w, h) { return canvas(w, h); } };
globalThis.document ??= { createElement: () => canvas(), hidden: false };
globalThis.ImageData ??= class { constructor(d, w, h) { Object.assign(this, { data: d, width: w, height: h }); } };

const { Screen, W, H } = await import(screens.href);
const { CardOS } = await import('../index.js');
const { GAMES, Arcade } = await import('../games/index.js');
const { toy } = await import('./toys.mjs');

// games: 'toys' four small ones that remember what they were given (c.toys), 'real' those of the card. lost: so many times their code does not
// arrive; each: ms from one picture to the next, a number or a function
export function stand({ hear = 'talks', still = false, ask = 600, load = 0, writes = 500, text = 'Fixed the porch light.', lost = 0, games = 'toys', each = 1000 / 60, coarse = false, only = null } = {}) {
  let t = 1000, ids = 0;
  const toys = { small: toy('small', 'move'), run: toy('run', 'tap', { score: '{n} m' }), quiet: toy('quiet', 'move'), palace: toy('palace', 'walk') };
  const hours = [0.2, 0.42, 0.86, 1], list = games === 'real' ? GAMES : Object.entries(toys).map(([id, code], i) => ({ id, title: id, hour: hours[i], name: i, load: async () => { c.loaded.push(id); if (toys[id].lost-- > 0) throw new Error('offline'); return code; } })).filter((g) => !only || only.includes(g.id));
  const jobs = new Map(), add = (at, f) => { jobs.set(++ids, { at, f }); return ids; };
  const c = {
    frames: 0, painted: 0, events: [], said: [], toys, loaded: [],
    async run(ms) {
      const end = t + ms;
      for (;;) {
        for (let i = 0; i < 12; i++) await null;                                   // promises first
        let next = null;
        for (const [k, j] of jobs) if (j.at <= end + 0.001 && (!next || j.at < next.at)) next = { k, ...j };
        if (!next) break;
        jobs.delete(next.k); t = Math.max(t, next.at); next.f(t);
      }
      t = end;
      for (let i = 0; i < 12; i++) await null;
    },
  };
  const env = {
    now: () => t, date: () => new Date(2026, 11, 25, 21, 4, 0, t), hidden: () => c.hidden ?? false, canvas,
    frame: (f) => { c.frames++; return add(t + (typeof each === 'function' ? each() : each), f); }, unframe: (n) => jobs.delete(n), after: (f, ms) => add(t + ms, f), unafter: (n) => jobs.delete(n),
    coarse: () => coarse, games: async () => { if (lost-- > 0) throw new Error('offline'); return { GAMES: list, Arcade }; },
  };
  const sleep = (ms) => new Promise((ok) => add(t + ms, ok));
  const cv = canvas(W * 2, H * 2), g = cv.getContext('2d'), s = new Screen(g);
  s.icons = new Proxy({}, { get: () => ({ width: 24, height: 24 }) }); s.kindred = () => {};
  const screen = { canvas: cv, screen: s, W, H, scale: 2, paint(fn, page) { c.painted++; c.shows = page; cv.texts = []; fn(g, s); } };
  c.text = () => cv.texts.join(' ');                                        // what stands on the display
  // the roller and the switch of the bar
  let v = 0, m = false; const subs = [];
  const tell = () => subs.forEach((f) => f());
  const sound = { calls: [], isOn: () => v > 0 && !m, volume: () => v, muted: () => m, onChange: (f) => subs.push(f), setVolume(n) { v = n; m = false; tell(); }, setOn(x) { if (x && !v) v = 6; m = !x; tell(); },
    click() {}, tick() {}, snap() {}, mark() { sound.calls.push('mark'); }, play(w, o = {}) { sound.calls.push(w); sound.log.push([t, w, o.soft ?? 1]); }, log: [] };
  // ears
  const ears = { state: 'idle', progress: 0, log: [], text,
    async open() { ears.log.push('open'); if (ears.state === 'ready') return true; if (!ears.known) { ears.state = 'asking'; await sleep(ask); ears.known = true; } if (hear === 'denied') { ears.state = 'denied'; return false; } ears.state = 'ready'; if (load) sleep(load).then(() => { ears.progress = 1; }); else ears.progress = 1; return true; },
    start({ ago = 0 } = {}) { ears.log.push('start'); ears.at = t - ago; }, hush() { ears.log.push('hush'); }, level: () => 0.5, cancel() { ears.log.push('cancel'); }, close() { ears.log.push('close'); ears.state = 'idle'; },
    async stop() { ears.log.push('stop'); const ms = t - ears.at; while (ears.progress < 1) await sleep(50); await sleep(writes); if (hear === 'broken') ears.text = ''; return { text: ears.text, ms, lang: 'en', reason: hear === 'broken' ? 'model' : ears.text ? '' : 'silence', play: async () => { ears.log.push('play'); await sleep(ms); } }; } };
  let hue = 'cream';
  const os = new CardOS({
    screen, sound, still, env, colour: { get: () => hue, set: (n) => { hue = n; } },
    strings: { live: {}, os: {}, hero: { demo: [{ title: 'A', line: 'One line.' }, { title: 'B', line: 'Two lines, and a little more of it to fill the page.' }, { title: 'C', line: 'Three.' }, { title: 'D', line: 'Four.' }] } },
    emit: (type, d) => { if (type !== 'lights') c.events.push({ type, ...d, t }); }, say: (x) => c.said.push(x),
    ears: hear === 'none' ? null : hear === 'lost' ? async () => { throw new Error('offline'); } : async () => ears,
  });
  Object.assign(c, { os, ears, sound, colour: () => hue });
  Object.defineProperty(c, 't', { get: () => t });
  c.press = async (k, ms = 80, source = 'card') => { os.press(k, true, source); await c.run(ms); os.press(k, false, source); await c.run(20); };
  c.point = async (x, y, ms = 80, touch = false) => { const yes = os.point('down', x, y, touch); await c.run(ms); os.point('up', x, y, touch); await c.run(20); return yes; };
  c.last = (type) => c.events.filter((e) => e.type === type).at(-1);
  return c;
}
