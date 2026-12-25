// What the card's display shows, at which moment: the card model of the page, and the clock of its scenes.
// The first screen belongs to the software of the card (os/index.js). Every other area with a live card has a scene of a few seconds that is
// played once, when the page has come to rest there (run.js says when), and then stands. Its clock runs here, not in the live card: a scene
// plays without WebGL as well, on the display that is drawn over the poster (flat.js), and the live card (stage.js) follows it from where it is.
// The pages are the firmware's, drawn by screen.js (launch/studio/ui/screens.js).
//
//   area       before          its scene                                                        afterwards      keys of the 3D card
//   gesture    display asleep  A goes down, talk, let go, the page is typed: 5.4 s              the page        none
//   asks       display asleep  the request lights up: 0.25 s                                    the request     cross key chooses, A or START confirms, B or SELECT later
//   kindred    one face        they part, meet, touch, 7316, both A, the face: 5.3 s             one face        none
//
//   card.begin(pose)               how the scene begins, at once
//   card.play(pose, { from })      from: ms, or the name of a step ('hold', 'talk', 'letgo')
//   card.end(pose)                 how it ends, at once
//   card.hold(on)                  the page moves (true): the clock stands, nothing is drawn
//   card.pose, card.t              whose scene it is, ms since its beginning (-1 before it, Infinity afterwards)
//
// Events (main.js hands them to the scene): lights { mode, level }, key { key, down, source: 'self' }, step { pose, step, on } (on: false when the
// scene has ended), kindred { phase }.
// Lights: off | listen | request | kindred; level 0..1 while listening. In the first screen the lights are os.leds().
import { Turn } from '../os/turn.js';
import { turned, slide, entryPage } from '../os/pages.js';
import { TONGUE, fill, hhmm, dayText } from '../os/strings.js';
import { C } from '../screen.js';

// ms
export const GESTURE = { hold: 0, talk: 1000, letgo: 3200, page: 3650, end: 5400 };
export const KINDRED = { back: 1100, apart: 1400, touch: 3200, code: 3500, a1: 4000, a2: 4250, up: 240, face: 4550, end: 5300 };
const LIGHT = 250;                     // a display that has been asleep comes on
const ENDS = { gesture: GESTURE.end, asks: LIGHT, kindred: KINDRED.end };
const ASLEEP = '#020203';              // the display that is off, as it looks in the lit room
const ANSWER_STANDS = 6000;            // the answer is read, then the request comes back, so that the reader can try the other one
const LATER = 2400;                    // B: the request leaves the display for so long
const SOFT = 0.4;                      // the sounds of what the card does by itself

const clockText = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
const clockNow = () => { const d = new Date(); return { time: hhmm(d), date: dayText(d), face: 'smiley' }; };
// the answer to the request: the decision, then what follows from it, a line for each on wide screens (sections.css)
const answerLines = (text = '') => (text.match(/[^.。]+([.。]|$)/g) || []).flatMap((s, i) => {
  const e = document.createElement(i ? 'span' : 'strong');
  e.textContent = s.trim();
  return i ? [TONGUE.gap, e] : [e];
});
// a voice: two slow sines and a little noise, 0..1
const voice = (ms) => Math.min(1, Math.max(0.06, 0.42 + 0.34 * Math.sin(ms / 260) * Math.sin(ms / 710) + 0.16 * Math.sin(ms / 97 + Math.sin(ms / 400))));
const clamp = (v) => Math.min(1, Math.max(0, v));

// A display and the page on it. A page comes through the one before (soft) or stands at once.
class Pane {
  constructor(screen, still) { this.d = screen; this.still = still; this.turn = new Turn(screen); this.raf = 0; screen.late?.(() => { if (this.page) this.paint(); }); }
  // name, opts: a page of screens.js; or name and a function that draws
  put(name, opts, { soft = false, dir = 1 } = {}) {
    if (soft && !this.still) this.turn.start(performance.now(), dir);
    this.name = name; this.page = typeof opts === 'function' ? opts : (g, s) => s[name]({ lang: TONGUE.lang, ...opts });
    this.paint();
  }
  paint() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.d.paint((g, s) => this.turn.paint(g, s, performance.now(), this.page), this.name);
    if (this.turn.on) this.raf = requestAnimationFrame(() => this.paint());
  }
  // a change that runs is finished at once
  settle() { if (this.raf || this.turn.on) { this.turn.stop(); if (this.page) this.paint(); } }
  // another one has the display
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.turn.stop(); this.page = null; }
}

export class CardModel {
  // screen: the display (screen.js); ctx: { data, still, emit, say, sound, createScreen, $, os }
  constructor(screen, ctx) {
    this.d = screen;
    this.d2 = null;                  // the second card's display, made for Kindred
    this.x = ctx;
    this.pane = new Pane(screen, ctx.still);
    this.pose = null; this.t = -1; this.step = null; this.stands = false;
    this.ask = { focus: 0, sent: false };
    this.answer = { from: 0, at: -1e9, sentAt: 0 };
    this.raf = this.anim = this.timeout = 0; this.waiting = null;
    this.lights = 'off';
    this.level = 0;
    this.a = false;                  // the scene has key A down
    this.done = new Set();           // moments of the running scene that have been
    this.beat = this.beat.bind(this);
  }

  get data() { return this.x.data; }
  // what the display itself shows is in the display's language, texts beside it in the reader's. data.display holds the one, data.* the other.
  get disp() { return this.x.data.display || this.x.data; }
  get os() { return this.x.os; }
  // when what happens in the scenes, for those who follow them (stage.js)
  get times() { return { gesture: GESTURE, asks: { end: LIGHT }, kindred: KINDRED }; }
  // the area that has the display: 'hero', one of the scenes, or null
  get section() { return this.pose; }
  // somebody holds A in the first screen (the scene asks when the live card arrives)
  get held() { return this.pose === 'hero' && !!this.os?.pressed('a'); }
  get running() { return this.t >= 0 && this.t < Infinity; }
  emit(type, detail) { this.x.emit(type, detail); }
  sound(name, soft = 1) { this.x.sound.play?.(name, { soft }); }
  setLights(mode, level = 0) {
    this.level = level;
    if (this.lights !== mode) { this.lights = mode; this.emit('lights', { mode, level }); }
  }
  keyA(down) { if (this.a !== down) { this.a = down; this.emit('key', { key: 'a', down, source: 'self' }); } }
  say(text) { if (text) this.x.say(text); }

  // ---- the scenes -------------------------------------------------------------------------------------------------------
  // the first screen: its software has the display from now on
  give() { this.stop(); this.pose = 'hero'; this.t = -1; this.pane.stop(); this.setLights('off'); }
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0; clearTimeout(this.timeout); this.timeout = 0; this.waiting = null;
    cancelAnimationFrame(this.anim); this.anim = 0;
    this.keyA(false); this.done.clear();
  }
  tell(step, on) { this.step = step; this.emit('step', { pose: this.pose, step, on }); }

  begin(pose) {
    this.stop(); this.pose = pose; this.t = -1;
    if (pose === 'kindred') { this.setLights('kindred'); this.faces(1); this.ensureSecond(); return; }
    if (pose === 'asks') this.askReset();
    this.setLights(pose === 'asks' ? 'request' : 'off');
    this.pane.put('asleep', (g) => { g.fillStyle = ASLEEP; g.fillRect(0, 0, this.d.W, this.d.H); });
  }
  play(pose, { from = 0 } = {}) {
    if (this.x.still) { this.end(pose); return; }
    const at = typeof from === 'string' ? GESTURE[from] ?? 0 : from;
    this.stop(); this.pose = pose; this.t = at; this.last = 0;
    if (pose === 'kindred') this.ensureSecond();
    this.raf = requestAnimationFrame(this.beat);
  }
  end(pose) {
    this.stop(); this.pose = pose; this.t = Infinity;
    if (pose === 'gesture') { this.setLights('off'); this.written(Infinity); this.tell('page', false); }
    else if (pose === 'asks') this.askAgain(false);
    else if (pose === 'kindred') { this.setLights('kindred'); this.faces(1); this.ensureSecond(); this.tell('one', false); }
  }
  // The reader goes on. A scene that has been seen for the most part leaves its last picture behind, another one its first: it will begin again.
  // Returns whether it has been seen
  settle() {
    const pose = this.pose, seen = this.t >= 0.6 * (ENDS[pose] ?? 0);
    if (!ENDS[pose]) return true;
    if (this.running) { if (seen) this.end(pose); else this.begin(pose); }
    clearTimeout(this.timeout); this.timeout = 0; this.waiting = null;
    if (pose === 'asks' && seen && this.ask.sent) this.askAgain(false);           // the request has come back
    this.pane.settle(); this.pane2?.settle();
    return seen;
  }
  hold(on) {
    this.stands = on;
    if (on) { cancelAnimationFrame(this.raf); this.raf = 0; if (this.anim) { cancelAnimationFrame(this.anim); this.anim = 0; this.stale = true; } return; }
    const f = this.waiting; this.waiting = null; f?.();
    if (this.stale) { this.stale = false; if (this.pose && this.pose !== 'hero') this.pane.paint(); }
    if (this.running && !this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.beat); }
  }
  // after a while, but not while the page moves
  after(ms, f) { clearTimeout(this.timeout); this.timeout = setTimeout(() => { this.timeout = 0; if (this.stands) this.waiting = f; else f(); }, ms); }

  beat(now) {
    this.raf = 0;
    if (this.stands || !this.running) return;
    if (this.last) this.t += Math.min(250, now - this.last);       // a tab that was hidden does not count
    this.last = now;
    const pose = this.pose;
    this[pose]?.(this.t);
    if (this.pose !== pose || !this.running) return;               // something else has come
    if (this.t >= ENDS[pose]) { this.end(pose); return; }
    this.raf = requestAnimationFrame(this.beat);
  }
  // fn once in this scene, as soon as its time has come
  once(name, at, fn) { if (this.t >= at && !this.done.has(name)) { this.done.add(name); fn(); } }

  // ---- hold, talk, let go -----------------------------------------------------------------------------------------------------
  // The recording is as long as the page says that is left of it: its clock runs ahead, as in a film. The live card presses A.
  gesture(t) {
    const G = GESTURE;
    if (t < G.letgo) {
      const talks = t >= G.talk;
      this.once('hold', 0, () => { if (t < G.talk) this.tell('hold', true); this.keyA(true); this.sound('talk', SOFT); this.said = -1; });
      this.once('talk', G.talk, () => { this.tell('talk', true); this.say(this.data.live.displayTalk); });
      const u = clamp((t - G.talk) / (G.letgo - G.talk)), l = talks ? voice(t) : 0.12, all = this.length;
      this.setLights('listen', l);
      if (t - this.said >= 38 || this.said < 0) {                  // the waves of the voice: 25 pictures a second
        const soft = this.pane.name !== 'talk'; this.said = t;
        this.pane.put('talk', { clock: t / 1000, level: l, time: clockText(talks ? 1 + (all - 1) * u * u * (3 - 2 * u) : 0) }, { soft, dir: 0 });
      }
      return;
    }
    this.once('letgo', G.letgo, () => { this.tell('letgo', true); this.keyA(false); this.setLights('off'); this.sound('talk-end', SOFT); this.said = t; this.pane.put('talk', { clock: t / 1000, level: 0.1, time: clockText(this.length) }); });
    if (t < G.page) return;
    // the page, letter by letter, as much of it as the display holds: so it ends as it stands afterwards, from its first line on
    this.once('page', G.page, () => { this.sheet = null; this.written(0, true); this.letters = 0; });
    const room = this.sheet.lines?.slice(0, 3).reduce((n, l) => n + l.length + 1, 0) ?? 60, n = Math.floor(clamp((t - G.page - 100) / (G.end - G.page - 220)) * room);
    if (n !== this.letters) { this.letters = n; this.written(n); }
  }
  // s, from the line under the title ("Mar 12 · 1:48")
  get length() { const m = /(\d+):(\d\d)\s*$/.exec(this.disp.page.meta) || [0, 0, 8]; return m[1] * 60 + +m[2]; }
  // n: letters that are there; Infinity: the whole page
  written(n, soft = false) {
    const p = this.disp.page, whole = n === Infinity;
    if (whole || !this.sheet) this.sheet = { entry: { own: false, written: true, title: p.title, time: p.meta, line: p.lines.join(TONGUE.gap) }, first: 0, first0: 0, t0: -999 };
    const page = this.sheet;
    page.typed = whole ? 1e9 : n; page.writing = !whole;
    this.pane.put('record', (g, s) => { s.clear(); entryPage(g, s, { pageOpen: page, playing: null }, performance.now()); }, { soft });
  }

  // ---- the request ------------------------------------------------------------------------------------------------------------
  get result() { return this.x.$('[data-asks-result]'); }
  asks(t) {
    this.once('comes', 0, () => { this.askReset(); this.setLights('request'); this.sound('request', SOFT); });
    this.drawAsk({}, clamp(t / LIGHT));
  }
  askReset() {
    this.ask = { focus: 0, sent: false };
    this.answer = { from: 0, at: -1e9, sentAt: 0 };
    if (this.result) this.result.textContent = '';
  }
  // The request comes (again): Deny is chosen, nothing has been answered, and the page beside it says nothing.
  askAgain(soft = true) {
    this.askReset();
    this.drawAsk({ soft });
    this.setLights('request');
    this.say(this.describe());
  }
  describe() {
    const L = this.data.live, D = this.data;
    return fill(L.request, { agent: D.asks.agent, risk: D.asks.risk, left: D.asks.left, summary: D.asks.summary, choice: D.asks.options[this.ask.focus] });
  }
  // lit: 0..1, how far the display has come on
  drawAsk(how = {}, lit = 1) {
    const a = this.disp.asks, w = (this.d.W - 32) / 2, tile = (i) => [12 + i * (w + 8), 118, w, 28, 8];
    this.pane.put('approval', (g, s) => {
      const now = performance.now(), t = (now - this.answer.at) / 140, sent = this.answer.sentAt ? Math.min(1, (now - this.answer.sentAt) / 220) : 0;
      s.approval({ lang: TONGUE.lang, agent: a.agent, left: a.left, risk: 1, summary: a.summary, options: a.options, focus: -1 });
      // the chosen answer, black on white; it slides from one to the other
      turned(g, slide(tile(this.answer.from), tile(this.ask.focus), t), () => a.options.forEach((o, i) => s.center('read', tile(i)[0] + w / 2, 119.5, o, C.bg)), sent > 0 && sent < 0.5 ? 1.5 : 0);
      // the notice stands in the place of the line of keys
      if (sent) { g.fillStyle = C.bg; g.fillRect(0, 148, this.d.W, 24); g.save(); g.globalAlpha = sent; s.center('ui', this.d.W / 2, 151 + 5 * (1 - sent), a.sent, C.fg); g.restore(); }
      if (lit < 1) { g.save(); g.globalAlpha = 1 - lit; g.fillStyle = ASLEEP; g.fillRect(0, 0, this.d.W, this.d.H); g.restore(); }
    }, how);
    this.onAsk?.();
  }
  askMoves(ms) {
    cancelAnimationFrame(this.anim); this.anim = 0;
    if (this.x.still) { this.pane.paint(); return; }
    const t0 = performance.now(), step = () => { this.pane.paint(); this.anim = performance.now() - t0 < ms ? requestAnimationFrame(step) : 0; };
    this.anim = requestAnimationFrame(step);
  }

  askKey(key) {
    if (this.running || this.t < 0) this.end('asks');                 // the key is quicker than the light
    if (this.ask.sent) return;
    const { data } = this, a = data.asks, out = this.result;
    if (key === 'left' || key === 'up' || key === 'right' || key === 'down') {
      const to = key === 'left' || key === 'up' ? 0 : a.options.length - 1;
      if (to !== this.ask.focus) { this.answer = { from: this.ask.focus, at: performance.now(), sentAt: 0 }; this.ask.focus = to; }
      this.drawAsk(); this.askMoves(170);
      this.say(fill(data.live.choice, { choice: a.options[this.ask.focus] }));
      return;
    }
    if (key === 'a' || key === 'start') {
      this.ask.sent = true;
      const allow = this.ask.focus > 0, result = allow ? a.resultAllow : a.resultDeny;
      // one announcement: the result, which is also the visible line beside the card (it has no live region of its own)
      if (out) out.replaceChildren(...answerLines(result));
      this.say(result || fill(data.live.sent, { choice: a.options[this.ask.focus] }));
      this.sound(allow ? 'allow' : 'deny');
      this.setLights('off');
      this.answer.sentAt = performance.now();
      this.drawAsk();
      this.askMoves(260);
      this.after(ANSWER_STANDS, () => { if (this.pose === 'asks') this.askAgain(); });
      return;
    }
    if (key === 'b' || key === 'select') {   // later: the request leaves the display and comes back
      cancelAnimationFrame(this.anim); this.anim = 0;
      this.ask.sent = true;
      this.pane.put('lock', clockNow(), { soft: true, dir: -1 });
      this.setLights('off');
      this.sound('later');
      if (out) out.textContent = a.resultLater || '';
      this.say(data.live.later);
      this.after(LATER, () => { if (this.pose === 'asks') this.askAgain(); });
    }
  }

  // ---- Kindred --------------------------------------------------------------------------------------------------
  // one face over both displays; it goes back to the edges and each shows its own clock while the cards part; they touch, both show the
  // number; both A keys, one after the other; the face comes in again. How the cards move: scenes.js
  async ensureSecond() {
    this.second ??= this.x.createScreen({ scale: this.d.scale }).then((d) => {
      this.d2 = d; this.pane2 = new Pane(d, this.x.still);
      this.pane2.put('kindred', this.face('far', 1));
      this.emit('display', { which: 2, canvas: d.canvas, screen: d });
      return d;
    });
    return this.second;
  }
  face(side, t) { const k = this.disp.kindred, ask = side === 'near' ? k.askSam : k.askLea; return (g, s) => s.kindred(side, { title: k.title, code: k.code, ask, keys: k.keys, t }); }
  // t: how far the halves of the face have come in, 0..1
  faces(t, soft = false) { const how = { soft, dir: 0 }; this.pane.put('kindred', this.face('near', t), how); this.pane2?.put('kindred', this.face('far', t), how); }
  kindred(t) {
    const K = KINDRED, tell = (phase) => this.emit('kindred', { phase });
    this.once('rest', 0, () => { this.setLights('kindred'); this.tell('rest', true); if (t < K.back) this.faces(1); });
    if (t >= K.back && t < K.apart) { this.faces(1 - clamp((t - K.back) / (K.apart - K.back - 40)) ** 2); return; }
    this.once('apart', K.apart, () => { this.setLights('off'); this.tell('apart', true); tell('apart'); const now = clockNow(); this.pane.put('lock', now, { soft: true, dir: 0 }); this.pane2?.put('lock', now, { soft: true, dir: 0 }); });
    this.once('touch', K.touch, () => { this.setLights('kindred'); this.tell('touch', true); tell('touch'); this.sound('touch', SOFT); });
    this.once('code', K.code, () => { this.tell('code', true); tell('code'); this.faces(0, true); this.say(fill(this.data.live.kindred, { code: this.data.kindred.code })); });
    this.once('a1', K.a1, () => this.keyA(true));
    this.once('a1up', K.a1 + K.up, () => this.keyA(false));
    if (t < K.face) return;
    this.once('face', K.face, () => { this.tell('face', true); tell('one'); this.sound('save', SOFT); });
    this.faces(1 - (1 - clamp((t - K.face) / 640)) ** 3);
  }

  // ---- keys -------------------------------------------------------------------------------------------------------
  // A key on the page, the keyboard or the 3D card. key: up down left right a b select start roller.
  // source: 'card', 'keyboard', 'page', or the section of a page control.
  press(key, down, source = 'page') {
    const where = source === 'card' || source === 'keyboard' || source === 'page' ? this.pose : source;
    if (this.pose === 'hero' && where === 'hero') { this.os?.press(key, down, source === 'hero' ? 'page' : source); return; }
    if (key === 'roller') { this.os?.press(key, down, source); return; }
    this.emit('key', { key, down, source });
    this.x.sound.click(down, key);
    if (where === 'asks' && this.pose === 'asks' && down) this.askKey(key);
  }
}
