// What the card's display shows, at which moment: the card model of the page.
// The first screen belongs to the software of the card (os/index.js): enter() when it becomes the current section, leave() when another
// one does. All other sections are driven from here, by the scroll (the section and its step: main.js watches the stage areas) and by the
// reader's keys (the keys of the page, the keyboard, the keys of the 3D card). The pages are the firmware's, drawn by screen.js
// (launch/studio/ui/screens.js); this file sets the lights and tells the live region. It runs with and without WebGL: without the live card
// its display is mapped onto the posters (main.js).
//
//   section    page on the display                                   lights     keys of the 3D card
//   hero       the software: clock, menu, diary, game, talking ...    its own    all of them, handed on
//   gesture    hold: talk 0:00 · talk: talk, clock running · letgo: the record page is typed · page: the whole page
//   asks       the approval request; Deny first; cross key chooses, A or START confirms, B or SELECT later
//   kindred    lock on both cards; then 7316 on both; both A; one face comes in, half of it on each display
//   privacy    off
//   inside, colours, list: the boot lockup, as in the four-colour reference
//
// Events (main.js forwards them to the scene): lights { mode, level }, key { key, down, source }, kindred { phase }.
// Lights: off | listen | request | kindred; level 0..1 while listening. In the first screen the lights are os.leds().
import { Turn } from '../os/turn.js';
import { turned, slide, entryPage, typeOn } from '../os/pages.js';
import { fill, hhmm, dayText } from '../os/strings.js';
import { C } from '../screen.js';

const clockText = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const clockNow = () => { const d = new Date(); return { time: hhmm(d), date: dayText(d), face: 'smiley' }; };
// the answer to the request: the decision, then what follows from it, a line for each on wide screens (sections.css)
const answerLines = (text = '') => (text.match(/[^.]+(\.|$)/g) || []).flatMap((s, i) => {
  const e = document.createElement(i ? 'span' : 'strong');
  e.textContent = s.trim();
  return i ? [' ', e] : [e];
});
// a voice: two slow sines and a little noise, 0..1
const voice = (ms) => Math.min(1, Math.max(0.06, 0.42 + 0.34 * Math.sin(ms / 260) * Math.sin(ms / 710) + 0.16 * Math.sin(ms / 97 + Math.sin(ms / 400))));
const ANSWER_STANDS = 6000;            // the answer is read, then the request comes back, so that the reader can try the other one
const LATER = 2400;                    // B: the request leaves the display for so long

// A display and the page on it. A page comes through the one before (soft) or stands at once.
class Pane {
  constructor(screen, still) { this.d = screen; this.still = still; this.turn = new Turn(screen); this.raf = 0; screen.late?.(() => { if (this.page) this.paint(); }); }
  // name, opts: a page of screens.js; or name and a function that draws
  put(name, opts, { soft = false, dir = 1 } = {}) {
    if (soft && !this.still) this.turn.start(performance.now(), dir);
    this.name = name; this.page = typeof opts === 'function' ? opts : (g, s) => s[name]({ lang: 'en', ...opts });
    this.paint();
  }
  paint() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.d.paint((g, s) => this.turn.paint(g, s, performance.now(), this.page), this.name);
    if (this.turn.on) this.raf = requestAnimationFrame(() => this.paint());
  }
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
    this.section = null;
    this.step = null;
    this.ask = { focus: 0, sent: false };
    this.answer = { from: 0, at: -1e9, sentAt: 0 };
    this.anim = 0;
    this.timeout = 0;
    this.lights = 'off';
    this.level = 0;
    this.gestureA = false;
    this.kin = { phase: 'apart', t: 0, driven: false, played: false };
  }

  get data() { return this.x.data; }
  // what the display itself shows is in English on every page (brief, section 5); texts beside it are in the reader's
  // language. data.display holds the English strings, data.* the page's.
  get disp() { return this.x.data.display || this.x.data; }
  get os() { return this.x.os; }
  // somebody holds A in the first screen (the scene asks when the live card arrives)
  get held() { return this.section === 'hero' && !!this.os?.pressed('a'); }
  emit(type, detail) { this.x.emit(type, detail); }
  setLights(mode, level = 0) {
    this.level = level;
    if (this.lights !== mode) { this.lights = mode; this.emit('lights', { mode, level }); }
  }

  stopAnim() { cancelAnimationFrame(this.anim); this.anim = 0; clearTimeout(this.timeout); }
  // a small loop, only while something on the display moves
  loop(fn, every = 0) {
    this.stopAnim();
    const t0 = performance.now();
    let last = -Infinity;
    const step = (t) => {
      if (t - last < every) { this.anim = requestAnimationFrame(step); return; }
      last = t;
      if (fn(Math.max(0, t - t0)) !== false) this.anim = requestAnimationFrame(step); else this.anim = 0;
    };
    this.anim = requestAnimationFrame(step);
  }
  // the page that the gesture writes: typed at 28 letters a second, moving up as it grows; or whole, from its first line on
  written(typed, how) {
    const p = this.disp.page, page = { entry: { own: false, written: true, title: p.title, time: p.meta, line: p.lines.join(' ') }, typed: typed ? 0 : 1e9, first: 0, first0: 0, t0: -999, writing: typed, at: performance.now() + 200, rate: 28 };
    this.pane.put('record', (g, s) => { s.clear(); entryPage(g, s, { pageOpen: page, playing: null }, performance.now()); }, how);
    if (typed) this.loop(() => { const all = typeOn(page, performance.now()); if (all) page.writing = false; this.pane.paint(); return !all; });
  }

  lock(soft = false) { this.pane.put('lock', clockNow(), { soft, dir: -1 }); }
  gestureKey(down) { if (this.gestureA !== down) { this.gestureA = down; this.emit('key', { key: 'a', down, source: 'gesture' }); } }

  // The section (and step) under the reader changed.
  show(section, step) {
    const was = this.section, first = was === null;
    this.section = section; this.step = step;
    if (section !== 'gesture') this.gestureKey(false);
    if (section === 'hero') {
      if (was === 'hero') return;
      this.stopAnim(); this.pane.stop(); this.setLights('off');
      this.os?.enter();
      return;
    }
    if (was === 'hero') this.os?.leave();
    this.stopAnim();
    // the same card goes on to the next section: its display changes softly, as between two of its own pages
    const soft = { soft: !first };
    switch (section) {
      case 'gesture':
        if (step === 'hold') { this.gestureKey(true); this.pane.put('talk', { clock: 0, level: 0.1, time: '0:00' }, was === 'gesture' ? {} : soft); this.setLights('listen', 0.15); }
        else if (step === 'talk') {
          this.gestureKey(true);
          if (this.x.still) { this.pane.put('talk', { clock: 0, level: 0.5, time: '0:07' }); this.setLights('listen', 0.5); }
          else this.loop((ms) => { const l = voice(ms); this.level = l; this.setLights('listen', l); this.pane.put('talk', { clock: ms / 1000, level: l, time: clockText(ms + 4000) }, { soft: this.pane.name !== 'talk' }); }, 40);
        } else if (step === 'letgo') { this.gestureKey(false); this.setLights('off'); this.written(!this.x.still, soft); }
        else { this.gestureKey(false); this.setLights('off'); this.written(false, soft); }
        break;
      case 'asks': this.askAgain(soft.soft && was !== 'asks'); break;
      case 'kindred': this.kindredEnter(); break;
      case 'privacy': this.pane.put('off', (g, s) => s.clear(), soft); this.setLights('off'); break;
      default: this.pane.put('boot', {}, this.pane.name === 'boot' ? {} : soft); this.setLights('off');
    }
    if (section !== 'asks') this.x.say(this.describe());
  }

  describe() {
    const L = this.data.live, D = this.data;
    if (this.section === 'gesture' && this.step === 'talk') return L.displayTalk;
    if (this.section === 'gesture' && this.step === 'page') return fill(L.displayPage, { title: D.page.title });
    if (this.section === 'asks') return fill(L.request, { agent: D.asks.agent, risk: D.asks.risk, left: D.asks.left, summary: D.asks.summary, choice: D.asks.options[this.ask.focus] });
    return '';
  }

  // ---- the request --------------------------------------------------------------------------------------------------
  get result() { return this.x.$('[data-asks-result]'); }
  // The request comes (again): Deny is chosen, nothing has been answered, and the page beside it says nothing.
  askAgain(soft = true) {
    this.ask = { focus: 0, sent: false };
    this.answer = { from: 0, at: -1e9, sentAt: 0 };
    if (this.result) this.result.textContent = '';
    this.drawAsk({ soft });
    this.setLights('request');
    this.x.say(this.describe());
  }
  drawAsk(how = {}) {
    const a = this.disp.asks, w = (this.d.W - 32) / 2, tile = (i) => [12 + i * (w + 8), 118, w, 28, 8];
    this.pane.put('approval', (g, s) => {
      const now = performance.now(), t = (now - this.answer.at) / 140, sent = this.answer.sentAt ? Math.min(1, (now - this.answer.sentAt) / 220) : 0;
      s.approval({ lang: 'en', agent: a.agent, left: a.left, risk: 1, summary: a.summary, options: a.options, focus: -1 });
      // the chosen answer, black on white; it slides from one to the other
      turned(g, slide(tile(this.answer.from), tile(this.ask.focus), t), () => a.options.forEach((o, i) => s.center('read', tile(i)[0] + w / 2, 119.5, o, C.bg)), sent > 0 && sent < 0.5 ? 1.5 : 0);
      // the notice stands in the place of the line of keys
      if (sent) { g.fillStyle = C.bg; g.fillRect(0, 148, this.d.W, 24); g.save(); g.globalAlpha = sent; s.center('ui', this.d.W / 2, 151 + 5 * (1 - sent), a.sent, C.fg); g.restore(); }
    }, how);
    this.onAsk?.();
  }
  askMoves(ms) { if (this.x.still) this.pane.paint(); else this.loop((t) => { this.pane.paint(); return t < ms; }); }

  askKey(key) {
    if (this.ask.sent) return;
    const { data } = this.x, a = data.asks, out = this.result;
    if (key === 'left' || key === 'up' || key === 'right' || key === 'down') {
      const to = key === 'left' || key === 'up' ? 0 : a.options.length - 1;
      if (to !== this.ask.focus) { this.answer = { from: this.ask.focus, at: performance.now(), sentAt: 0 }; this.ask.focus = to; }
      this.drawAsk(); this.askMoves(170);
      this.x.say(fill(data.live.choice, { choice: a.options[this.ask.focus] }));
      return;
    }
    if (key === 'a' || key === 'start') {
      this.ask.sent = true;
      const result = this.ask.focus === 0 ? a.resultDeny : a.resultAllow;
      // one announcement: the result, which is also the visible line beside the card (it has no live region of its own)
      if (out) out.replaceChildren(...answerLines(result));
      this.x.say(result || fill(data.live.sent, { choice: a.options[this.ask.focus] }));
      this.x.sound.mark();
      this.setLights('off');
      this.answer.sentAt = performance.now();
      this.drawAsk();
      this.askMoves(260);
      this.timeout = setTimeout(() => { if (this.section === 'asks') this.askAgain(); }, ANSWER_STANDS);
      return;
    }
    if (key === 'b' || key === 'select') {   // later: the request leaves the display and comes back
      this.stopAnim();
      this.ask.sent = true;
      this.lock(true);
      this.setLights('off');
      if (out) out.textContent = a.resultLater || '';
      this.x.say(data.live.later);
      this.timeout = setTimeout(() => { if (this.section === 'asks') this.askAgain(); }, LATER);
    }
  }

  // ---- Kindred --------------------------------------------------------------------------------------------------
  // phases: apart (lock on both) -> touch -> code (7316, no face yet) -> pressed -> one (the face comes in from both edges)
  // With the live card, two.js drives the phases (kindredPhase); without it, kindredEnter plays them on a timer.
  async ensureSecond() {
    if (!this.d2) {
      this.d2 = await this.x.createScreen({ scale: this.d.scale });
      this.pane2 = new Pane(this.d2, this.x.still);
      this.emit('display', { which: 2, canvas: this.d2.canvas, screen: this.d2 });
    }
    return this.d2;
  }
  async kindredEnter() {
    await this.ensureSecond();
    if (this.section !== 'kindred') return;
    if (this.kin.driven) { this.kindredDraw(true); return; }
    if (this.x.still || this.kin.played) { this.kindredPhase('one', 1); return; }
    // the poster shows the cards together: play the displays only
    this.kindredPhase('apart');
    const seq = [['code', 500], ['pressed', 1300]];
    let i = 0;
    const nextStep = () => {
      if (this.section !== 'kindred' || this.kin.driven) return;
      if (i < seq.length) { const [ph, ms] = seq[i++]; this.timeout = setTimeout(() => { this.kindredPhase(ph); nextStep(); }, ms); }
      else this.timeout = setTimeout(() => this.kindredFace(), 500);
    };
    nextStep();
  }
  kindredFace() {
    if (this.x.still) { this.kindredPhase('one', 1); return; }
    this.loop((ms) => { const t = Math.min(1, ms / 700); this.kindredPhase('one', 1 - Math.pow(1 - t, 3)); return t < 1; });
  }
  // phase: apart | touch | code | pressed | one; t: how far the halves of the face have come (one)
  kindredPhase(phase, t = 0) {
    const was = this.kin.phase;
    this.kin.phase = phase; this.kin.t = t;
    if (phase === 'one' && t >= 1) this.kin.played = true;
    this.setLights(phase === 'apart' ? 'off' : 'kindred');
    this.kindredDraw(phase === 'code' && was !== 'code');
    if (phase !== was) {
      this.emit('kindred', { phase });
      if (phase === 'code') this.x.say(fill(this.data.live.kindred, { code: this.data.kindred.code }));
    }
  }
  kindredDraw(soft = false) {
    if (!this.d2 || this.section === 'hero') return;
    const k = this.disp.kindred, { phase, t } = this.kin;
    if (phase === 'apart' || phase === 'touch') {
      const now = clockNow();
      this.pane.put('lock', now, { soft, dir: 0 });
      this.pane2.put('lock', now);
      return;
    }
    const tt = phase === 'one' ? t : 0;
    // the face is hidden until its halves come in from the edges where the cards touch
    this.pane.put('kindred', (g, s) => s.kindred('near', { title: k.title, code: k.code, ask: k.askSam, keys: k.keys, t: tt }), { soft, dir: 0 });
    this.pane2.put('kindred', (g, s) => s.kindred('far', { title: k.title, code: k.code, ask: k.askLea, keys: k.keys, t: tt }), { soft, dir: 0 });
  }

  // ---- keys -------------------------------------------------------------------------------------------------------
  // A key on the page, the keyboard or the 3D card. key: up down left right a b select start roller.
  // source: 'card', 'keyboard', 'page', or the section of a page control.
  press(key, down, source = 'page') {
    const where = source === 'card' || source === 'keyboard' || source === 'page' ? this.section : source;
    if (this.section === 'hero' && where === 'hero') { this.os?.press(key, down, source === 'hero' ? 'page' : source); return; }
    if (key === 'roller') { this.os?.press(key, down, source); return; }
    this.emit('key', { key, down, source });
    this.x.sound.click(down, key === 'a' || key === 'b' ? 'a' : 'cross');
    if (where === 'asks' && this.section === 'asks' && down) this.askKey(key);
  }
}
