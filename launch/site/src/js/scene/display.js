// What the card's display shows, at which moment: the card model of the page.
// It is driven by the scroll (the section and its step: main.js watches the stage areas) and by the reader's keys
// (the page keys, the keyboard, the keys of the 3D card). It draws real firmware pages through screen.js
// (launch/studio/ui/screens.js) and the two Kindred design pages, sets the lights and tells the live region.
// It runs with and without WebGL: without the live card its display is mapped onto the posters (main.js).
//
//   section    page on the display                                   lights     keys of the 3D card
//   hero       lock (clock, smiley); held A: talk page, level moving  listen     A down while held
//              and the clock running; let go: the record page is typed beside the card and on the display
//   gesture    hold: talk 0:00 · talk: talk, clock running · letgo: the record page is typed · page: the whole page
//   asks       the approval request; Deny first; cross key chooses, A confirms (toast), B later
//   kindred    lock on both cards; then 7316 and half a smiley on each display; both A; the halves become one face
//   privacy    off (the card lies face down)
//   inside, colours, list: the boot lockup, as in the four-colour reference
//
// Events (main.js forwards them to the scene): lights { mode, level }, key { key, down, source }, written { line },
// kindred { phase }. Lights: off | listen | request | kindred; level 0..1 while listening.

const clockText = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const nowText = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fill = (s, o) => String(s).replace(/\{(\w+)\}/g, (_, k) => (o[k] ?? ''));
// the answer to the request: the decision, then what follows from it, a line for each on wide screens (sections.css)
const answerLines = (text = '') => (text.match(/[^.]+(\.|$)/g) || []).flatMap((s, i) => {
  const e = document.createElement(i ? 'span' : 'strong');
  e.textContent = s.trim();
  return i ? [' ', e] : [e];
});
// a voice: two slow sines and a little noise, 0..1
const voice = (ms) => Math.min(1, Math.max(0.06, 0.42 + 0.34 * Math.sin(ms / 260) * Math.sin(ms / 710) + 0.16 * Math.sin(ms / 97 + Math.sin(ms / 400))));

export class CardModel {
  // screen: the display (screen.js); ctx: { data, still, emit, say, sound, createScreen, stage, $ }
  constructor(screen, ctx) {
    this.d = screen;
    this.d2 = null;                  // the second card's display, made for Kindred
    this.x = ctx;
    this.section = null;
    this.step = null;
    this.held = false;
    this.next = 0;                   // next demo line of the hero
    this.ask = { focus: 0, sent: false };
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
  emit(type, detail) { this.x.emit(type, detail); }
  setLights(mode, level = 0) {
    this.level = level;
    if (this.lights !== mode) { this.lights = mode; this.emit('lights', { mode, level }); }
  }

  stopAnim() {
    cancelAnimationFrame(this.anim); this.anim = 0; clearTimeout(this.timeout); clearInterval(this.clockTimer);
    // a line being typed is finished at once, never lost
    const ty = this.typing;
    if (ty) { this.typing = null; if (ty.el) { ty.el.textContent = ty.full; ty.el.classList.remove('is-typing'); } ty.done?.(); }
  }
  // a small loop, only while something on the display moves
  loop(fn, every = 0) {
    this.stopAnim();
    const t0 = performance.now();
    let last = -Infinity;
    const step = (t) => {
      if (t - last < every) { this.anim = requestAnimationFrame(step); return; }
      last = t;
      if (fn(t - t0) !== false) this.anim = requestAnimationFrame(step); else this.anim = 0;
    };
    this.anim = requestAnimationFrame(step);
  }
  // type a text onto the record page and into an element, at about 28 letters a second
  // elText: the same line in the reader's language for the element (the display types English); both end together
  type(page, el, done, elText = page.summary) {
    const chars = [...page.summary];
    const echars = [...elText];
    if (this.x.still) { this.d.draw('record', page); if (el) el.textContent = elText; done?.(); return; }
    let last = -1;
    if (el) el.classList.add('is-typing');
    this.loop((ms) => {
      const k = Math.min(chars.length, Math.floor(ms / 36));
      if (k !== last) {
        last = k;
        this.d.draw('record', { ...page, summary: chars.slice(0, k).join('') });
        if (el) el.textContent = echars.slice(0, Math.round(echars.length * k / Math.max(1, chars.length))).join('');
      }
      if (k >= chars.length) { this.typing = null; if (el) { el.textContent = elText; el.classList.remove('is-typing'); } done?.(); return false; }
      return true;
    });
    this.typing = { el, full: elText, done };
  }

  lock() { this.d.draw('lock', { time: nowText(), face: 'smiley' }); }
  gestureKey(down) { if (this.gestureA !== down) { this.gestureA = down; this.emit('key', { key: 'a', down, source: 'gesture' }); } }

  // The section (and step) under the reader changed.
  show(section, step) {
    const was = this.section;
    this.section = section; this.step = step;
    if (this.held) return;
    if (section !== 'gesture') this.gestureKey(false);
    if (section !== 'kindred' && was === 'kindred') this.kindredLeave();
    this.stopAnim();
    const p = this.disp.page;
    switch (section) {
      case 'hero': this.lock(); this.setLights('off'); break;
      case 'gesture':
        if (step === 'hold') { this.gestureKey(true); this.d.draw('talk', { clock: 0, level: 0.1, time: '0:00' }); this.setLights('listen', 0.15); }
        else if (step === 'talk') {
          this.gestureKey(true);
          if (this.x.still) { this.d.draw('talk', { clock: 0, level: 0.5, time: '0:07' }); this.setLights('listen', 0.5); }
          else this.loop((ms) => { const l = voice(ms); this.level = l; this.setLights('listen', l); this.d.draw('talk', { clock: ms / 1000, level: l, time: clockText(ms + 4000) }); }, 60);
        } else if (step === 'letgo') { this.gestureKey(false); this.setLights('off'); this.type({ title: p.title, meta: p.meta, summary: p.lines.join(' ') }, null); }
        else { this.gestureKey(false); this.setLights('off'); this.d.draw('record', { title: p.title, meta: p.meta, summary: `${p.lines.join(' ')} ${p.todo}` }); }
        break;
      case 'asks': this.drawAsk(); this.setLights('request'); break;
      case 'kindred': this.kindredEnter(); break;
      case 'privacy': this.d.draw('boot', { alpha: 0 }); this.setLights('off'); break;
      case 'inside': case 'colours': case 'list': this.d.draw('boot'); this.setLights('off'); break;
      default: this.lock(); this.setLights('off');
    }
    this.x.say(this.describe());
  }

  describe() {
    const L = this.data.live, D = this.data;
    if (this.section === 'gesture' && this.step === 'talk') return L.displayTalk;
    if (this.section === 'gesture' && this.step === 'page') return fill(L.displayPage, { title: D.page.title });
    if (this.section === 'asks') return fill(L.request, { agent: D.asks.agent, risk: D.asks.risk, left: D.asks.left, summary: D.asks.summary, choice: D.asks.options[this.ask.focus] });
    return '';
  }

  drawAsk(toastT = 0) {
    const a = this.disp.asks;
    this.d.draw('approval', { agent: a.agent, left: a.left, risk: 1, summary: a.summary, options: a.options, focus: this.ask.focus }, toastT ? a.sent : null, toastT);
    this.onAsk?.();
  }

  // ---- Kindred --------------------------------------------------------------------------------------------------
  // phases: apart (lock on both) -> touch -> code (7316, no face yet) -> pressed -> one (the halves slide together)
  // With the live card, two.js drives the phases (kindredPhase); without it, kindredEnter plays them on a timer.
  async ensureSecond() {
    if (!this.d2) {
      this.d2 = await this.x.createScreen({ scale: this.d.scale });
      this.emit('display', { which: 2, canvas: this.d2.canvas, screen: this.d2 });
    }
    return this.d2;
  }
  async kindredEnter() {
    await this.ensureSecond();
    if (this.section !== 'kindred') return;
    if (this.kin.driven) { this.kindredDraw(); return; }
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
  kindredLeave() {
    clearTimeout(this.timeout);
    if (!this.kin.driven) return;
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
    this.kindredDraw();
    if (phase !== was) {
      this.emit('kindred', { phase });
      if (phase === 'code') this.x.say(fill(this.data.live.kindred, { code: this.data.kindred.code }));
    }
  }
  kindredDraw() {
    if (!this.d2) return;
    const k = this.disp.kindred, { phase, t } = this.kin;
    if (phase === 'apart' || phase === 'touch') {
      const time = nowText();
      this.d.draw('lock', { time, face: 'smiley' });
      this.d2.draw('lock', { time, face: 'smiley' });
      return;
    }
    const tt = phase === 'one' ? t : 0;
    // the face is hidden until the halves come in from the edges where the cards touch
    this.d.draw('kindredLeft', { title: k.title, code: k.code, ask: k.askSam, keys: k.keys, t: tt, face: phase === 'one' });
    this.d2.draw('kindredRight', { title: k.title, code: k.code, ask: k.askLea, keys: k.keys, t: tt, face: phase === 'one' });
  }

  // ---- keys -------------------------------------------------------------------------------------------------------
  // A key on the page or on the 3D card. key: a, b, left, right, up, down. source: the section of a page control, or 'card'.
  press(key, down, source = this.section) {
    this.emit('key', { key, down, source });
    this.x.sound.click(down, key === 'a' || key === 'b' ? 'a' : 'cross');
    const where = source === 'card' ? this.section : source;
    if (where === 'hero' && key === 'a') return this.heroA(down);
    if (where === 'asks' && down) return this.askKey(key);
  }

  // the hero's key label: its words and, while A is held, the running clock beside them (tabular figures)
  heroLabel(text, ms = null) {
    const { $ } = this.x;
    const t = $('[data-hold-text]') || $('[data-hold-label]');
    const c = $('[data-hold-timer]');
    if (text != null && t && t.textContent !== text) t.textContent = text;
    if (c) { const v = ms == null ? '' : clockText(ms); if (c.textContent !== v) c.textContent = v; }
  }
  // the camera comes close to the display while A is held and until shortly after the line is written (stage.js)
  setZoom(on, after = 0) {
    clearTimeout(this.zoomTimer);
    if (on) { this.heroZoom = true; this.emit('zoom', { on: true }); return; }
    this.zoomTimer = setTimeout(() => { this.heroZoom = false; this.emit('zoom', { on: false }); }, after);
  }

  heroA(down) {
    const { $, data, still } = this.x;
    const btn = $('[data-hold-a]');
    if (down) {
      if (this.held) return;
      this.held = true;
      this.heldAt = performance.now();
      this.stopAnim();
      btn?.classList.add('is-down');
      this.heroLabel(data.hero.held, 0);
      this.setZoom(true);
      this.x.say(data.live.listening);
      if (still) {
        this.setLights('listen', 0.5);
        this.d.draw('talk', { clock: 0, level: 0.5, time: '0:00' });
        this.clockTimer = setInterval(() => { const ms = performance.now() - this.heldAt; this.heroLabel(null, ms); this.d.draw('talk', { clock: 0, level: 0.5, time: clockText(ms) }); }, 1000);
      } else {
        this.loop((ms) => { const l = voice(ms); this.level = l; this.setLights('listen', l); this.heroLabel(null, ms); this.d.draw('talk', { clock: ms / 1000, level: l, time: clockText(ms) }); }, 50);
      }
      return;
    }
    if (!this.held) return;
    this.held = false;
    this.stopAnim();
    btn?.classList.remove('is-down');
    this.setLights('off');
    if (performance.now() - this.heldAt < 350) {   // a tap is not a recording
      this.heroLabel(data.hero.idle);
      this.setZoom(false, 200);
      this.x.say(data.live.cancelled);
      this.show(this.section, this.step);
      return;
    }
    const demo = data.hero.demo;
    const i = this.next % demo.length;
    const line = demo[i];
    const shown = (this.disp.hero?.demo || demo)[i] || line;   // the same line, in English, on the display
    const time = nowText();                                     // stamped with the time it was let go
    this.next++;
    // the invitation has done its job: the line takes its place, right under the key
    $('[data-try]')?.classList.add('is-tried');
    const list = $('[data-diary]');
    list.hidden = false;
    const note = $('[data-diary-note]');
    if (note) note.hidden = false;
    const li = document.createElement('li');
    li.className = 'entry is-new';
    li.innerHTML = '<p class="entry__meta"><span class="slot-tag"><span class="slot-tag__n"></span><time class="slot-tag__t"></time></span></p><h3 class="entry__title"></h3><p class="entry__line" aria-hidden="true"></p>';
    li.querySelector('.slot-tag__n').textContent = line.slot;
    li.querySelector('.slot-tag__t').textContent = time;
    li.querySelector('.entry__title').textContent = line.title;
    const el = li.querySelector('.entry__line');
    list.prepend(li);
    while (list.children.length > 3) list.lastElementChild.remove();
    this.heroLabel(data.hero.held);
    this.type({ title: shown.title, meta: time, summary: shown.line }, el, () => {
      el.removeAttribute('aria-hidden');
      this.heroLabel(data.hero.done);
      this.setZoom(false, 400);
      this.x.say(fill(data.live.written, { title: line.title, line: line.line }));
      this.x.sound.mark();
      this.emit('written', { line });
    }, line.line);            // on the page the line stands in the reader's language, on the display in English
  }

  askKey(key) {
    if (this.ask.sent) return;
    const { $, data, still } = this.x;
    const a = data.asks;
    const out = $('[data-asks-result]');
    if (key === 'left' || key === 'up') this.ask.focus = Math.max(0, this.ask.focus - 1);
    else if (key === 'right' || key === 'down') this.ask.focus = Math.min(a.options.length - 1, this.ask.focus + 1);
    if (key === 'left' || key === 'right' || key === 'up' || key === 'down') {
      if (out) out.textContent = '';
      this.drawAsk();
      this.x.say(fill(data.live.choice, { choice: a.options[this.ask.focus] }));
      return;
    }
    if (key === 'a') {
      this.ask.sent = true;
      const choice = a.options[this.ask.focus];
      const result = this.ask.focus === 0 ? a.resultDeny : a.resultAllow;
      // one announcement: the result, which is also the visible line under the keys (it has no live region of its own)
      if (out) out.replaceChildren(...answerLines(result));
      this.x.say(result || fill(data.live.sent, { choice }));
      this.x.sound.mark();
      this.setLights('off');
      const finish = () => {
        // the request comes back after a while, Deny chosen again, so the reader can try the other answer
        this.timeout = setTimeout(() => {
          this.ask = { focus: 0, sent: false };
          if (this.section === 'asks') { this.drawAsk(); this.setLights('request'); this.x.say(this.describe()); }
        }, 4000);
      };
      if (still) { this.drawAsk(1); finish(); }
      else this.loop((ms) => { const t = Math.min(1, ms / 260); this.drawAsk(1 - Math.pow(1 - t, 3)); if (t >= 1) { finish(); return false; } return true; });
      return;
    }
    if (key === 'b') {   // B: later. The request leaves the display and comes back.
      clearTimeout(this.timeout);
      this.lock();
      this.setLights('off');
      if (out) out.textContent = data.asks.resultLater || '';
      if (data.live.later) this.x.say(data.live.later);
      this.timeout = setTimeout(() => {
        if (this.section === 'asks' && !this.ask.sent) { if (out) out.textContent = ''; this.drawAsk(); this.setLights('request'); this.x.say(this.describe()); }
      }, 1600);
    }
  }
}
