// The software of the card in the first screen: switch, clock, menu, diary, friends, the game, colour, talking and writing, volume.
// It owns the display as long as the first screen is the current one (enter, leave), takes keys from the card, the page and the
// keyboard, tells the card in three dimensions what moves (events), and, when nobody touches it, plays by itself.
//
//   const os = new CardOS({ screen, strings, emit, sound, ears, say, still, colour });
//   os.press('a', true, 'card'); os.roll(+1); os.power(false); os.touched(); os.thanks(); os.leds(); os.floating; os.state
//
// Rules of the keys (firmware, docs/interaction.rst): A tapped confirms, A held for 0.35 s talks, B goes back, B held for 0.8 s
// darkens the display, START opens the menu or confirms, SELECT goes back to the clock. In the game the cross key walks, A jumps,
// START pauses, SELECT leaves.
//
// Time: one loop, drawn only while something moves; between two events it sleeps (`later`: named moments). Nothing here knows the
// browser's clock directly: `env` gives the time, so that the tests can run a day in a second.
import { T, SAY, fill, hhmm, dayText, weekday } from './strings.js';
import * as P from './pages.js';
import { Turn } from './turn.js';

const HOLD = 350, LOCK = 800, REPEAT = [380, 130];
const PLAY_AFTER = 7000, REST_AFTER = 180000, TAKE_MAX = 30000;
// how long a page is left to its reader before the card plays by itself
const PATIENCE = { clock: PLAY_AFTER, menu: 12000, diary: 16000, entry: 30000, friends: 20000, color: 15000, ready: 20000, nothing: 12000, play: 9000, end: 14000 };
const VOICE = ['asking', 'talk', 'writing'];
const BY_VOICE = [...VOICE, 'ready', 'nothing', 'entry', 'thanks'];      // what a card that is switched off may show, after A was held
const ARROWS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const BROWSER = {
  now: () => performance.now(), date: () => new Date(),
  frame: (f) => requestAnimationFrame(f), unframe: (n) => cancelAnimationFrame(n),
  after: (f, ms) => setTimeout(f, ms), unafter: (n) => clearTimeout(n),
  hidden: () => document.hidden, canvas: (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
  game: () => import('./game/index.js'),
};

export class CardOS {
  constructor({ screen, strings = {}, emit = () => {}, sound = null, ears = null, say = () => {}, still = false, colour = null, env = null }) {
    this.env = { ...BROWSER, ...env };
    this.d = screen; this.strings = strings; this.send = emit; this.sound = sound; this.say_ = say; this.still = still; this.colour = colour;
    this.loadEars = ears; this.hear = null; this.deaf = !ears;
    this.usedAt = -1e9;                // when a person last used the card
    this.here = false; this.on = true; this.asleep = false; this.resting = false; this.own = false;
    this.page = 'clock'; this.since = -9999;
    this.keys = {}; this.arm = 0; this.lock = 0;
    this.moments = new Map();
    this.fps = 60; this.drawn = -99;
    this.face = { open: 1, look: [0, 0], smile: 1, dx: 0, dy: 0, blink: 0, goal: [0, 0] };
    this.menu = { at: 0, from: 0, t0: -999 };
    this.diary = { at: 0, from: 0, first: 0, first0: 0, t0: -999 };
    this.hue = { at: 0, from: 0, t0: -999 };
    this.chat = { step: 'done', at: [], at0: 0, t0: 0, lift: 0, lift0: 0 };
    this.play = { game: null, paused: false, pausedAt: 0, titleOut: 0 };
    this.evening = { found: [], best: 0, each: 60 };
    this.best = 0; this.days = 0; this.noGame = -1e9;                   // noGame: when its code did not arrive
    this.talking = null; this.mine = []; this.examples = this.makeExamples(); this.nextExample = 0;
    this.pageOpen = { entry: null, typed: 0, first: 0, first0: 0, t0: 0 };
    this.playing = null;
    this.cues = [];                    // lights: { name, at, ... }
    this.lamps = [0, 0, 0, 0, 0, 0]; this.sent = '';
    this.turn = new Turn(screen, this.env.canvas);
    this.note = null; this.bump = null; this.shut = null; this.volumeUntil = 0; this.volumeAt = 0;
    this.wasFloating = null; this.told = '';
    this.beat = this.beat.bind(this);
    sound?.onChange?.(() => this.volumeMoved());
    screen.late?.(() => { P.measureAgain(); if (this.pageOpen.entry) this.pageOpen.lines = null; this.wake(); });
    if (!env && typeof window !== 'undefined') {      // the page's own movement keeps the card awake
      const f = () => this.moved(), o = { passive: true };
      for (const e of ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart', 'wheel']) addEventListener(e, f, o);
      document.addEventListener('visibilitychange', () => this.seen());
    }
  }

  // ---- what others ask ---------------------------------------------------------------------------------------------------------
  get now() { return this.env.now(); }
  get dark() { return (!this.on && !this.onlyTalk) || this.asleep; }
  get floating() { return this.here && !this.still && !this.resting && this.on && !this.asleep; }
  get state() { return { on: this.on, page: this.asleep ? 'sleep' : this.dark ? 'off' : this.page, volume: this.sound?.volume?.() ?? 0, muted: this.sound?.muted?.() ?? false, idle: this.now - this.usedAt > PLAY_AFTER, own: this.own }; }
  get entries() { return [...this.mine, ...this.examples]; }
  time() { return hhmm(this.env.date()); }
  date() { return dayText(this.env.date()); }
  progress() { return this.hear ? this.hear.progress ?? 1 : 1; }
  pressed(k) { return !!this.keys[k]; }
  // at most so many pictures a second (the scene says how fast it can draw; 0: the card does not play by itself)
  limit(n) { this.fps = n || 8; this.slow = n === 0; if (this.slow && this.own) this.stopOwn(); }

  say(key, o = {}, plain = null) { if (this.own || this.hush) return; this.say_(fill(plain ?? this.strings.live?.[key] ?? SAY[key] ?? '', o)); }
  words(path, i) { const v = path.split('.').reduce((a, k) => a?.[k], this.strings.os); return (i == null ? v : v?.[i]) ?? null; }
  emit(type, detail) { this.send(type, detail); }

  makeExamples() {
    const mine = this.strings.hero?.demo ?? [], en = this.strings.display?.hero?.demo ?? mine;
    // the pages of the last days, the newest first
    let day = null;
    try { day = new Intl.DateTimeFormat(this.strings.lang, { weekday: 'long' }); } catch { /* the display's own words */ }
    return en.map((e, i) => {
      const d = this.env.date(); d.setDate(d.getDate() - 1 - i);
      const t = T.diary.times[i % T.diary.times.length], said = mine[i] ?? e;
      return { own: false, title: e.title, line: e.line, time: `${weekday(d.getDay())} ${t}`, said: { ...said, time: `${day ? day.format(d) : weekday(d.getDay())} ${t}` }, text: said.line, ms: 0, play: null };
    });
  }

  // the first screen has become the current one
  enter() {
    if (this.here) return;
    this.here = true; this.aside = false; this.resting = false; this.last = this.now;
    this.restSoon();
    if (!this.dark) {
      if (!this.still) this.turn.start(this.now, 0);        // the card comes from another section: what stood on its display gives way
      if (this.page === 'thanks') { this.since = this.now; this.cue('run'); }
      this.arrive(this.page, true);
    }
    this.stir(); this.changed(); this.wake();
  }
  // Another section has the card now. Somebody who is talking goes on talking (aside), and what has been said is written; only the display
  // does not show it. With the last word the microphone is given back.
  leave() {
    if (!this.here) return;
    this.stopOwn();
    const voice = !!this.take || (!!this.arm && !!this.keys.a);
    for (const k of Object.keys(this.keys)) if (this.keys[k] && !(voice && k === 'a')) this.press(k, false, this.keys[k].source);
    if (this.pageOpen.writing) this.finishTyping();
    this.stopVoice();
    if (!voice) {
      if (this.page === 'play' && this.play.game && this.mineToo) this.pause(true); else { if (this.page === 'play') this.leaveGame(); if (this.page !== 'thanks') this.page = 'clock'; }
      this.onlyTalk = false; this.hear?.close?.();
    }
    this.turn.stop(); this.note = this.bump = this.shut = null; this.volumeUntil = 0; this.cues = []; this.lock = 0;
    for (const k of [...this.moments.keys()]) if (!voice || !['most', 'ask'].includes(k)) this.moments.delete(k);
    this.here = false; this.aside = voice;
    if (!voice) { this.env.unframe(this.raf); this.env.unafter(this.timer); this.raf = this.timer = 0; }
    this.lightsOut(); this.changed();
  }
  // the talking that went on beside the display is over
  asideOver() { this.aside = false; this.onlyTalk = false; this.page = 'clock'; this.moments.clear(); this.hear?.close?.(); this.changed(); }
  // pointer or key near the card: the idle time starts again; a game that runs by itself goes on. x, y: where the pointer is,
  // -1..1 from the middle of the card (the smiley looks there)
  touched(x = null, y = null) {
    this.moved();
    if (!this.here) return;
    if (x !== null && !this.still) { this.face.goal = [clamp(x, -1, 1), clamp(y ?? 0, -1, 1)]; this.later('look', 1600, () => { this.face.goal = [0, 0]; this.wake(); }); if (this.page === 'clock' && !this.own) this.wake(); }
    if (!this.own) this.stir();
  }
  // any movement on the page: the card does not lie down yet
  moved() { this.restAt = this.now + REST_AFTER; if (this.resting) { this.resting = false; this.stir(); this.restSoon(); if (this.page === 'clock') this.blinkSoon(); this.changed(); this.wake(); } }
  restSoon() { this.restAt = this.now + REST_AFTER; const f = () => { const left = this.restAt - this.now; if (left > 20) this.later('rest', left, f); else this.rest(); }; this.later('rest', REST_AFTER, f); }
  rest() {
    if (this.pageBusy()) { this.restSoon(); return; }
    this.stopOwn(); this.resting = true; this.never('idle'); this.never('blink');
    if (!this.dark && this.page !== 'clock' && !(this.page === 'entry' && this.pageOpen.entry?.own)) { this.hush = true; this.go('clock', -1); this.hush = false; }
    this.changed();
  }
  // the tab: behind another one no key stays down and nothing listens, what was said up to here is written; back again, all is drawn at once
  seen() {
    this.last = this.now;
    if (this.env.hidden()) { for (const [k, q] of Object.entries(this.keys)) if (q && q.source !== 'self') this.press(k, false, q.source); }
    else if (this.here) { this.stir(); this.restSoon(); this.wake(); }
  }

  // ---- moments --------------------------------------------------------------------------------------------------------------------
  later(name, ms, f) { this.moments.set(name, { at: this.now + ms, f }); this.wake(true); }
  never(name) { this.moments.delete(name); }
  stir() {
    this.never('idle');
    if (this.here && !this.still && !this.dark && !this.resting && !this.slow && PATIENCE[this.page]) this.later('idle', PATIENCE[this.page], () => this.startOwn());
  }
  pageBusy() { return ['boot', 'thanks', ...VOICE].includes(this.page) || this.pageOpen.writing || !!this.playing; }

  // ---- the loop -------------------------------------------------------------------------------------------------------------------
  wake(quiet = false) {
    if (!this.here && !this.aside) return;
    if (!quiet) this.dirty = true;
    if (this.raf || this.inBeat) return;
    if (this.dirty || this.busy) { this.env.unafter(this.timer); this.timer = 0; this.raf = this.env.frame(this.beat); return; }
    // asleep until the next moment
    this.env.unafter(this.timer); this.timer = 0;
    let at = Infinity;
    for (const m of this.moments.values()) at = Math.min(at, m.at);
    if (at < Infinity) this.timer = this.env.after(() => { this.timer = 0; if (!this.raf) this.raf = this.env.frame(this.beat); }, Math.max(0, at - this.now));
  }
  beat() {
    this.raf = 0;
    if (!(this.here || this.aside) || this.env.hidden()) return;
    this.inBeat = true;
    const now = this.now, dt = clamp((now - (this.last ?? now)) / 1000, 0, 0.16);
    this.last = now;
    for (const [k, m] of [...this.moments]) if (m.at <= now + 1 && this.moments.get(k) === m) { this.moments.delete(k); m.f(); }
    this.holds(now);
    if (this.own) this.thumbs(now);
    this.busy = this.move(dt, now) || !!this.arm || !!this.lock || this.own || ['up', 'down', 'left', 'right'].some((k) => this.keys[k]);
    if (!this.here) this.dirty = this.redraw = false;
    else if ((this.dirty || this.redraw) && now - this.drawn >= 1000 / this.fps - 4) { this.dirty = this.redraw = false; this.drawn = now; this.render(now); }
    this.lightsOut(now);
    this.inBeat = false;
    if (this.aside && !this.take && !this.arm) this.asideOver();
    this.wake(true);
  }

  // ---- keys ------------------------------------------------------------------------------------------------------------------------
  press(key, down, source = 'card') {
    const self = source === 'self', now = this.now;
    if (!self) {
      this.moved(); this.resting = false; this.usedAt = now;
      if (down && this.own) this.takeOver(source, key);
      if (this.here) this.stir();
    }
    const was = this.keys[key] || null;
    if (!!was === !!down) return;
    this.keys[key] = down ? { at: now, source, n: 0, next: now + REPEAT[0] } : null;
    this.emit('key', { key, down, source });
    if (key === 'roller') { if (down) this.mute(); return; }
    this.sound?.click?.(down, key === 'a' || key === 'b' ? 'a' : 'cross', self ? 0.45 : 1);
    // the key of the page can still be in view when the card has gone to the next section: it talks all the same
    if (!this.here) { if (key !== 'a') return; if (down) { this.aside = true; this.last = now; } }
    if (down) this.cue('key');
    this.wake();
    if (this.dark) { this.darkKey(key, down, was, source); return; }
    if (down) this.keyDown(key, source, now); else this.keyUp(key, was, source, now);
  }
  keyDown(key, source, now) {
    if (this.page === 'boot' && key !== 'a') return;
    if (key === 'a') {
      if (this.page === 'talk') return;
      const jumps = this.page === 'play' && this.play.game && !this.play.paused && source !== 'page';
      // in the game A jumps; only the press that takes the game over from the card may still become talking
      if (!jumps || this.tookOver === now) { this.arm = now + HOLD; if (source !== 'self') this.prepare(); }
      return;
    }
    if (key === 'b') { if (VOICE.includes(this.page)) { this.cancelTalk(); return; } this.lock = now + LOCK; return; }
    if (VOICE.includes(this.page)) return;
    if (this.pageOpen.writing) this.finishTyping();
    if (key in ARROWS) this.step(key); else if (key === 'start') this.start(); else if (key === 'select') this.select();
  }
  keyUp(key, was, source, now) {
    if (key === 'a') {
      if (this.page === 'talk' && this.talking?.source === was?.source) { this.letGo(); return; }
      if (this.arm) {
        this.arm = 0; this.dropPre();
        if (!this.here) return;
        if (!(this.page === 'play' && this.play.game && !this.play.paused)) this.tapA(source);
        else if (this.resume) this.startOwn();             // a tap on the key of the page: the card goes on playing
      }
      return;
    }
    if (key === 'b' && this.lock) { this.lock = 0; if (now - was.at < LOCK) this.back(source); }
  }
  // the display is dark: a key wakes it, a held A talks, also when the switch is off
  darkKey(key, down, was, source) {
    if (key === 'a') {
      if (down) { this.arm = this.now + HOLD; this.prepare(); return; }
      if (this.arm) { this.arm = 0; this.dropPre(); if (this.asleep && this.on) this.wakeUp(); } else if (was) this.keyUp(key, was, source, this.now);
      return;
    }
    if (down && this.asleep && this.on) this.wakeUp();
  }
  // what time makes of a key that stays down
  holds(now) {
    if (this.arm && now >= this.arm) { this.arm = 0; if (this.keys.a) this.talk(this.keys.a.source); }
    if (this.lock && now >= this.lock) { this.lock = 0; if (this.keys.b) this.sleep(); }
    if (this.page === 'play' && !this.play.paused) return;
    for (const k in ARROWS) { const q = this.keys[k]; if (q && now >= q.next && !this.dark) { q.n++; q.next = now + (this.page === 'color' ? 420 : REPEAT[1]); this.step(k, true); } }
  }

  // ---- where the keys lead ------------------------------------------------------------------------------------------------------------
  start() {
    switch (this.page) {
      case 'play': if (this.play.paused) this.goOn(); else this.pause(); return;
      case 'menu': case 'diary': case 'friends': case 'color': case 'end': this.tapA(); return;
      default: this.go('menu', 1);
    }
  }
  select() { if (this.page === 'clock') { this.wink(); return; } if (this.page === 'play') this.leaveGame(); this.stopVoice(); this.go('clock', -1); }
  back() {
    this.stopVoice();
    switch (this.page) {
      case 'clock': this.wink(); return;
      case 'entry': if (this.pageOpen.writing) { this.finishTyping(); return; } if (this.play.game && this.pageOpen.fromGame) { this.go('play', -1); return; } this.go('diary', -1); return;
      case 'diary': case 'friends': case 'color': this.go('menu', -1); return;
      case 'play': if (!this.play.paused) { this.pause(); return; } this.leaveGame(); this.go('menu', -1); return;
      case 'end': this.go('menu', -1); return;
      default: this.go('clock', -1);
    }
  }
  tapA() {
    const n = this.now;
    switch (this.page) {
      case 'clock': this.go('menu', 1); return;
      case 'menu': this.go(['diary', 'friends', 'play', 'color'][this.menu.at], 1); return;
      case 'diary': this.openEntry(this.entries[this.diary.at]); return;
      case 'entry': if (this.pageOpen.writing) this.finishTyping(); else this.listen(this.pageOpen.entry); return;
      case 'friends': this.reply(); return;
      case 'color': this.back(); return;
      case 'play': if (this.play.paused) this.goOn(); return;
      case 'end': if (n - this.since > 500) this.nextDay(); return;
      case 'thanks': case 'nothing': this.go('clock', -1); return;
      default: this.nudge(0, 2);
    }
  }
  step(key, again = false) {
    const [dx, dy] = ARROWS[key], now = this.now;
    switch (this.page) {
      case 'clock': case 'thanks': case 'ready': case 'nothing': if (!again) this.go('menu', dx < 0 || dy < 0 ? -1 : 1); return;
      case 'menu': {
        const m = this.menu, x = m.at % 2 + dx, y = (m.at >> 1) + dy;
        if (x < 0 || x > 1 || y < 0 || y > 1) { if (!again) this.nudge(dx * 4, dy * 4); return; }
        this.menu = { at: y * 2 + x, from: m.at, t0: now }; this.sayMenu(); break;
      }
      case 'diary': {
        const d = this.diary, n = this.entries.length, at = d.at + (dy || dx);
        if (at < 0 || at >= n) { if (!again) this.nudge(0, (dy || dx) * 4); return; }
        const first = Math.max(Math.min(d.first, at), at - 2);
        this.diary = { at, from: d.at, first, first0: this.firstNow(d, now), t0: now }; this.sayDiary(); break;
      }
      case 'entry': {
        const p = this.pageOpen, n = p.lines?.length ?? 0;
        if (dy && n > 3) { const f = clamp(p.first + dy, 0, n - 3); if (f !== p.first) { p.first0 = this.firstNow(p, now); p.first = f; p.t0 = now; break; } }
        if (dx) { const i = this.entries.indexOf(p.entry) + dx; if (i >= 0 && i < this.entries.length) { this.stopVoice(); this.openEntry(this.entries[i], dx); return; } }
        if (!again) this.nudge(dx * 4, dy * 4); return;
      }
      case 'friends': {
        const f = this.chat; if (f.step !== 'choose') { if (!again) this.nudge(dx * 4, dy * 4); return; }
        const at = f.at0 + (dx || dy); if (at < 0 || at > 2) { if (!again) this.nudge(dx * 4, dy * 4); return; }
        f.at0 = at; f.at[1] = now; this.sayReply(); break;
      }
      case 'color': {
        const c = this.hue, at = c.at + (dx || dy); if (at < 0 || at > 3) { if (!again) this.nudge(dx * 4, 0); return; }
        this.hue = { at, from: c.from + (c.at - c.from) * P.ease((now - c.t0) / 180), t0: now };
        this.colour?.set?.(P.COLOURS[at]); break;
      }
      case 'play': if (this.play.paused && !again) this.nudge(dx * 4, dy * 4); return;
      case 'end': if (!again) this.nudge(dx * 4, dy * 4); return;
      default: return;
    }
    this.wake();
  }
  firstNow(d, now) { return d.first0 + (d.first - d.first0) * P.ease((now - d.t0) / 150); }

  // ---- pages ------------------------------------------------------------------------------------------------------------------------------
  go(page, dir = 1) {
    if (page === this.page && page !== 'entry') return;
    if (this.onlyTalk && !BY_VOICE.includes(page)) { this.darkAgain(); return; }
    const now = this.now;
    if (this.here && !this.still && !this.dark) this.turn.start(now, dir);
    this.fromClock = !['diary', 'friends', 'color', 'play', 'end'].includes(this.page);
    this.page = page; this.since = now;
    this.arrive(page);
    this.stir(); this.changed(); this.wake();
  }
  // quiet: nobody has asked for it, so nothing is said to a screen reader
  arrive(page, quiet = false) {
    const now = this.now, was = this.hush; this.hush = quiet;
    this.never('page'); this.never('blink'); this.never('minute');
    if (page === 'clock') { this.blinkSoon(); this.minuteSoon(); this.say('osClock', { time: this.time() }); }
    else if (page === 'menu') { const at = this.fromClock ? 0 : this.menu.at; this.menu = { at, from: at, t0: -999 }; this.needGame(); this.sayMenu(); }
    else if (page === 'diary') { const n = this.entries.length, at = Math.min(this.diary.at, n - 1), first = clamp(Math.min(this.diary.first, at), Math.max(0, at - 2), at); this.diary = { at, from: at, first, first0: first, t0: -999 }; this.sayDiary(); }
    else if (page === 'friends') { if (this.chat.step === 'done') this.lea(); }
    else if (page === 'color') { const at = Math.max(0, P.COLOURS.indexOf(this.colour?.get?.() ?? 'cream')); this.hue = { at, from: at, t0: -999 }; this.say('colour', { name: this.strings.colours?.[P.COLOURS[at]] ?? T.colour.names[P.COLOURS[at]] }); }
    else if (page === 'play') this.openGame();
    else if (page === 'thanks') { this.later('page', 7000, () => { if (this.page === 'thanks') this.go('clock', -1); }); this.blinkSoon(); }
    else if (page === 'ready' || page === 'nothing') { this.blinkSoon(); this.later('page', 25000, () => { if (this.page === page) this.go('clock', -1); }); }
    else if (page === 'end') this.since = now;
    this.hush = was;
  }
  changed() {
    const s = this.state, t = s.page + s.own;
    if (t !== this.told) { this.told = t; this.emit('os', { page: s.page, own: s.own }); }
    const f = this.floating;
    if (f !== this.wasFloating) { this.wasFloating = f; this.emit('float', { on: f }); }
  }
  minuteSoon() { const d = this.env.date(); this.later('minute', 60000 - d.getSeconds() * 1000 - d.getMilliseconds() + 30, () => { if (this.page === 'clock') { this.wake(); this.minuteSoon(); } }); }
  blinkSoon(ms = 2600 + Math.random() * 4200) { if (this.still || this.resting) return; this.later('blink', ms, () => { this.face.blink = this.now; this.wake(); this.blinkSoon(Math.random() < 0.18 ? 320 : undefined); }); }
  // a small answer where a key has nothing to do: the smiley winks, the page gives way a little
  wink() { if (this.still) return; this.face.happy = this.now; this.face.blink = this.now; this.wake(); }
  nudge(dx, dy) { if (this.still) return; this.bump = { dx, dy, at: this.now }; this.wake(); }
  sayMenu() { const i = this.menu.at; this.say('osMenu', { name: this.words('menu', i) ?? T.menu[i], n: i + 1, count: 4 }); }
  sayDiary() { const e = this.entries[this.diary.at]; if (e) this.say('osDiary', { title: e.said.title, time: e.said.time ?? e.time, n: this.diary.at + 1, count: this.entries.length }); }

  // ---- the diary ---------------------------------------------------------------------------------------------------------------------------
  openEntry(e, dir = 1, fromGame = false) {
    if (!e) return;
    this.pageOpen = { entry: e, typed: 1e9, first: 0, first0: 0, t0: -999, writing: false, fromGame };
    this.diary.at = Math.max(0, this.entries.indexOf(e));
    this.go('entry', dir);
    this.say('osPage', { title: e.said.title, time: e.said.time ?? e.time, text: e.text });
  }
  // the visitor's own voice, as long as the page is open
  listen(e = this.mine[0]) {
    if (!e?.play) { this.nudge(0, 2); return; }
    if (this.playing) { const same = this.playing === e; this.stopVoice(); if (same) return; }
    if (this.here && !this.dark && !(this.page === 'entry' && this.pageOpen.entry === e)) { this.stopOwn(); this.openEntry(e); }        // asked for at the slip: the display opens the page
    if (this.sound && !this.sound.isOn()) this.sound.setOn(true);               // asked for, so it is heard: the roller goes up
    this.playing = e; this.playingAt = this.now;
    this.say('osPlays');
    const done = () => { if (this.playing === e) { this.playing = null; this.stir(); this.wake(); } };
    try { Promise.resolve(e.play()).then(done, done); } catch { done(); }
    this.wake();
  }
  stopVoice() { if (!this.playing) return; this.playing = null; this.hear?.hush?.(); this.wake(); }
  // throws the visitor's own pages and sounds away
  forget() {
    this.stopVoice(); this.mine = [];
    if (this.page === 'entry' && this.pageOpen.entry?.own) this.go('clock', -1); else if (this.page === 'diary') this.arrive('diary');
    this.emit('entry-clear', {}); this.wake();
  }

  // ---- talking -----------------------------------------------------------------------------------------------------------------------------------
  // A goes down: the ears are fetched. Once the microphone has been allowed, it is taken again while A goes down, a little later than a
  // tap lasts; the take itself begins where A went down (start({ ago })), so that no first word is lost.
  fetchEars() {
    return (this.earsLoading ??= Promise.resolve().then(() => this.loadEars()).then((e) => { this.hear = e || null; if (!e || e.state === 'unsupported') this.deaf = true; return this.hear; }, () => null)
      .then((e) => { if (!e) this.earsLoading = null; return e; }));                        // not arrived: the next press asks again
  }
  prepare() {
    if (this.deaf) return;
    this.fetchEars();
    this.opened = false;
    if (this.hear && this.allowed && this.hear.state !== 'ready') this.later('mic', 130, () => { if (this.arm && this.keys.a) { this.opened = true; this.hear.open(); } });
  }
  dropPre() { this.never('mic'); if (this.opened) { this.opened = false; this.hear?.close?.(); } }       // it was only a tap
  async talk(source) {
    this.stopVoice(); this.stopOwn(); this.never('mic'); this.opened = false;
    if (this.dark) { this.asleep = false; this.shut = null; this.onlyTalk = !this.on; this.never('dark'); }
    const inGame = this.page === 'play' && !!this.play.game;
    if (inGame) this.pause(true);
    const take = this.take = { source, inGame };
    if (this.deaf) { this.listenTo(take, true); return; }
    const from = this.hear?.state === 'ready' ? this.keys.a?.at : 0;
    // the first time the browser asks its question, and the display says so
    this.later('ask', this.allowed ? 900 : 180, () => { if (this.take === take) { this.go('asking', 1); this.say('osAsks'); } });
    const e = await this.fetchEars();
    let ok = false;
    try { ok = !!e && await e.open(); } catch { ok = false; }
    if (this.take !== take) return;
    this.never('ask');
    if (ok) {
      this.allowed = true;
      if (this.keys.a) { e.start({ ago: Math.min(400, this.now - this.keys.a.at) }); this.listenTo(take, false, from); } else { this.take = null; this.go('ready', 1); this.say('osReady'); }
      return;
    }
    // no microphone: the card shows what it would do, with an example
    if (e?.state === 'unsupported') this.deaf = true;
    if (e?.state === 'failed') this.earsLoading = this.hear = null;
    this.allowed = false;
    if (this.keys.a) this.listenTo(take, true); else { this.take = null; this.go('ready', 1); this.say('osExample'); }
  }
  listenTo(take, example, at = 0) {
    this.talking = { at: at || this.now, level: 0, example, source: take.source, max: TAKE_MAX, inGame: take.inGame };
    this.go('talk', 1); this.cue('open');
    this.say(example ? 'osExample' : 'listening');
    this.later('most', TAKE_MAX - (this.now - this.talking.at), () => { if (this.page === 'talk') this.letGo(); });
    this.emit('talk', { on: true, example });
  }
  // B, or the reader has gone on: nothing is written. turn: and the page changes
  cancelTalk(turn = true) {
    this.never('most'); this.never('ask'); this.arm = 0;
    this.never('mic'); this.opened = false;
    if (this.take && !this.talking?.example) this.hear?.cancel?.();
    const inGame = (this.talking ?? this.take)?.inGame;
    if (this.talking) this.emit('talk', { on: false, example: this.talking.example });
    this.take = this.talking = null;
    if (turn) { this.say('cancelled'); this.go(inGame ? 'play' : 'clock', -1); }
  }
  // back into the dark, when A was held on a card that is switched off: after a while, not while something is heard or written
  offAgain(ms) { if (this.onlyTalk) this.later('dark', ms, () => { if (this.playing || VOICE.includes(this.page) || this.pageOpen.writing) this.offAgain(3000); else this.darkAgain(); }); }
  darkAgain() {
    const old = this.here && !this.still ? this.turn.keep() : null;
    this.never('dark'); this.stopVoice(); this.onlyTalk = false; this.page = 'clock';
    if (this.on) { this.arrive('clock', true); this.wake(); } else this.turnOff(old);
  }
  async letGo() {
    const t = this.talking, take = this.take; if (!t) return;
    this.never('most'); this.talking = null; this.emit('talk', { on: false, example: t.example }); this.cue('close');
    if (t.example) { this.take = null; this.writeExample(t); return; }
    this.go('writing', 1); this.say('osWriting');
    let r = null;
    try { r = await this.hear.stop(); } catch { r = null; }
    if (this.take !== take) return;
    this.take = null;
    const shown = this.here && this.page === 'writing';
    this.wake(true);
    if (!r?.text) {
      if (!shown) return;
      if (r?.reason === 'model' || this.hear?.state === 'failed') { this.earsLoading = this.hear = null; this.say('osExample'); this.writeExample(t); return; }
      this.go('nothing', 1); this.say('osNothing'); this.offAgain(5000);
      return;
    }
    const time = this.time();
    const e = { own: true, title: fill(T.diary.today, { time }), line: r.text, text: r.text, time, ms: r.ms || this.now - t.at, play: r.play ? () => r.play({ volume: (this.sound?.volume?.() || 10) / 10 }) : null, said: { title: fill(this.words('today') ?? T.diary.today, { time }), line: r.text } };
    this.mine.unshift(e);
    if (shown) this.write(e, t);
    else this.written(e);                                                              // the reader has gone on: the words wait in the diary
  }
  writeExample(t) {
    const e = this.examples[this.nextExample++ % this.examples.length];
    if (!e) { this.go('clock', -1); return; }
    const x = { ...e, time: this.time(), fresh: true };
    if (this.here) this.write(x, t); else this.written(x);
  }
  // the words are typed on the display, 28 letters a second, a long page faster
  write(e, t = {}) {
    this.pageOpen = { entry: e, typed: 0, first: 0, first0: 0, t0: -999, writing: true, fromGame: !!t.inGame, rate: Math.max(28, e.line.length / 3.6), at: this.now + 200 };
    this.diary.at = 0; this.diary.first = 0;
    this.go('entry', 1);
    if (this.still) this.finishTyping();
  }
  finishTyping() {
    const p = this.pageOpen; if (!p.writing) return;
    p.writing = false; p.typed = 1e9;
    this.cue('done'); this.sound?.mark?.();
    this.written(p.entry);
    this.offAgain(9000);
    this.stir(); this.wake();
  }
  // the page is finished: said aloud, and the slip comes out from under the card
  written(e) {
    this.say('written', { title: e.said.title, line: e.text });
    this.emit('entry', { time: e.time, title: e.said.title, text: e.text, own: e.own, play: e.play ? () => this.listen(e) : null });
  }

  // ---- Lea ------------------------------------------------------------------------------------------------------------------------------------------
  lea() {
    const now = this.now;
    this.chat = { step: this.still ? 'choose' : 'typing0', at: [now, now, now], at0: 0, t0: now, lift: 0, lift0: 0 };
    const ask = () => { const f = this.chat; f.step = 'choose'; f.at = [this.now, this.now + 260, 0]; this.sound?.play?.('count', { n: 2 }); this.say('osFriends', { text: this.words('lea.asks') ?? T.friends.asks }); this.wake(); };
    if (this.still) ask(); else this.later('lea', 900, ask);
  }
  sayReply() { const i = this.chat.at0; this.say('osReply', { text: this.words('lea.replies', i) ?? T.friends.replies[i], n: i + 1, count: 3 }); }
  reply() {
    const f = this.chat;
    if (f.step === 'done') { this.back(); return; }
    if (f.step !== 'choose') { this.nudge(0, 2); return; }
    const i = f.at0;
    f.step = 'sent'; f.at[1] = this.now - 400; f.t0 = this.now;
    this.cue('done'); this.say('osSent', { text: this.words('lea.replies', i) ?? T.friends.replies[i] });
    this.sound?.play?.('count', { n: 4 });
    this.later('lea', 650, () => { f.step = 'typing'; f.t0 = this.now; f.lift0 = f.lift; f.lift = 34; this.wake();
      this.later('lea', 1700, () => { f.step = 'done'; f.at[2] = this.now; f.lift0 = f.lift; f.lift = i === 1 ? 71 : 48; f.t0 = this.now; this.cue('done'); this.sound?.play?.('take', { n: 2 }); this.say('osFriends', { text: this.words('lea.answers', i) ?? T.friends.answers[i] }); this.stir(); this.wake(); }); });
    this.wake();
  }

  // ---- the game -------------------------------------------------------------------------------------------------------------------------------------------
  needGame() {
    return (this.gameCode ??= this.env.game().then((m) => { this.G = m; this.wake(); return m; }, () => { this.gameCode = null; return null; }));      // not arrived: the next time it is asked for again
  }
  openGame() {
    const p = this.play; p.titleOut = 0; this.mineToo = !this.own;
    if (p.game && !p.game.over) { if (p.paused) p.pausedAt = this.now; return; }
    this.newDay();
  }
  newDay() {
    const p = this.play; p.game = null; p.paused = false; p.titleOut = 0;
    this.needGame().then((m) => {
      if (!m) { this.noGame = this.now; this.stopOwn(); if (this.page === 'play') this.go('menu', -1); return; }
      p.game = new m.Game(Math.floor(this.env.date().getTime() / 1000) % 1e9 + this.days * 7919); this.since = this.now;
      if (!this.own) this.say('osGame');
      this.wake();
    });
  }
  nextDay() { this.go('play', 1); }
  pause(quiet = false) { const p = this.play; if (!p.game || p.paused) return; p.paused = true; p.pausedAt = this.now; if (!quiet) this.say('osPaused'); this.stir(); this.wake(); }
  goOn() { const p = this.play; p.paused = false; this.last = this.now; this.say('osGoesOn'); this.stir(); this.wake(); }
  leaveGame() { this.play.game = null; this.play.paused = false; }
  runGame(dt, now) {
    const p = this.play, g = p.game;
    if (!g || p.paused) return p.paused && now - p.pausedAt < 220;
    const soft = this.own ? 0.4 : 1, k = this.keys;
    const who = this.own ? g.auto() : null;
    if (!p.titleOut && (this.own ? now - this.since > 2600 : Math.abs(g.walk.x - 40) > 5 || !g.walk.ground)) p.titleOut = now;
    g.run(dt, () => {
      if (!who) return { left: !!k.left, right: !!k.right, a: !!k.a };
      const w = who.step();
      for (const n of ['left', 'right', 'a']) if (w[n] !== !!this.keys[n]) this.press(n, w[n], 'self');
      return w;
    }, (e) => {
      if (e.type === 'take') { this.sound?.play?.('take', { n: g.found.length - 1, soft }); this.cue('take'); }
      else if (e.type === 'step') { this.sound?.play?.('step', { n: g.walk.steps, soft }); }
      else if (e.type === 'land') { if (e.speed > 90) this.sound?.play?.('land', { soft }); }
      else if (e.type === 'jump' || e.type === 'hop') this.sound?.play?.('jump', { soft });
      else if (e.type === 'dip' && g.walk.gap?.place !== 'harbour') this.sound?.play?.('land', { soft });
      else if (e.type === 'splash' || e.type === 'dip' || e.type === 'place' || e.type === 'home') this.sound?.play?.(e.type, { soft });
    });
    if (g.over) this.evenings(g);
    return true;
  }
  evenings(g) {
    this.releaseSelf();
    this.best = Math.max(this.best, g.found.length); this.days++;
    this.evening = { found: g.found.slice(), best: this.best, each: Math.min(80, 1100 / Math.max(1, g.found.length)), shown: 0 };
    this.play.game = null;
    this.go('end', 1);
    this.say('osDay', { n: this.evening.found.length });
  }
  // small pictures for the pages: the smiley on its tile, the stickers of the evening
  walker(g, x, y, now, on) {
    if (!this.G) return;
    const pen = this.tilePen ??= new this.G.Pen(26, 28); pen.clear();
    const t = now - this.menu.t0, walks = on && !this.still, f = walks ? Math.floor(now / 78) & 7 : null;
    this.G.smiley(pen, 13, 28, { frame: f, eyes: this.face.open < 0.5 ? 'shut' : 'open', mouth: walks && t < 500 ? 'open' : 'smile', tail: walks ? -1 : 0 });
    this.tile = this.G.picture(pen, this.tile);
    g.save(); g.imageSmoothingEnabled = false; g.drawImage(this.tile, Math.round(x), Math.round(y), 52, 56); g.restore();
  }
  sticker(kind) {
    const s = this.stickers ??= {};
    if (!s[kind]) { const pen = new this.G.Pen(16, 14); this.G.thing(pen, kind, 8, 7); s[kind] = this.G.picture(pen); }
    return s[kind];
  }

  // ---- the card plays by itself --------------------------------------------------------------------------------------------------------------------------------
  startOwn() {
    if (this.dark || this.still || !this.here || this.resting || this.now - this.noGame < 60000) return;
    if (this.pageBusy() || Object.values(this.keys).some(Boolean)) { this.stir(); return; }
    this.own = true; this.changed();
    this.script = this.program(); this.scriptAt = this.now; this.wake();
  }
  // what the invisible thumbs do: SELECT, START, down to Play, A; then the day; then the evening and the clock
  *program() {
    const tap = function* (os, k) { os.press(k, true, 'self'); yield 90 + Math.random() * 45; os.press(k, false, 'self'); };
    for (;;) {
      if (!(this.page === 'play' && this.play.game)) {
        if (this.page !== 'clock' && this.page !== 'menu') { yield* tap(this, 'select'); yield 2600; }
        if (this.page === 'clock') { yield* tap(this, 'start'); yield 760; }
        if (this.menu.at % 2) { yield* tap(this, 'left'); yield 420; }
        if (this.menu.at < 2) { yield* tap(this, 'down'); yield 640; }
        yield* tap(this, 'a');
        yield () => this.page === 'play' && !!this.play.game;
      } else if (this.play.paused) { yield* tap(this, 'start'); yield 200; }
      yield () => this.page !== 'play';
      yield () => this.evening.done || this.page !== 'end';
      yield 3200;
      if (this.page === 'end') { yield* tap(this, 'select'); yield 6500; }
    }
  }
  thumbs(now) {
    for (let i = 0; i < 4 && this.own && this.script; i++) {
      if (typeof this.scriptAt === 'function' ? !this.scriptAt() : now < this.scriptAt) return;
      const r = this.script.next();
      if (r.done) { this.stopOwn(); return; }
      this.scriptAt = typeof r.value === 'function' ? r.value : now + r.value;
    }
  }
  releaseSelf() { for (const k of Object.keys(this.keys)) if (this.keys[k]?.source === 'self') this.press(k, false, 'self'); }
  stopOwn() { if (!this.own) return; this.own = false; this.script = null; this.arm = this.lock = 0; this.releaseSelf(); this.changed(); this.stir(); }
  // a visitor presses a key: from here on it is their turn, and the game goes on from where it stands
  takeOver(source, key) {
    const inGame = this.page === 'play' && this.play.game && !this.play.paused;
    this.resume = inGame && source === 'page';
    this.own = false; this.script = null; this.arm = this.lock = 0; this.releaseSelf();
    this.tookOver = this.now;
    if (inGame && key !== 'select' && key !== 'start' && source !== 'page') { this.note = { text: T.game.turn, at: this.now }; this.play.titleOut ||= this.now; this.mineToo = true; this.later('note', 1700, () => { this.note = null; this.wake(); }); }
    this.changed();
  }

  // ---- switch, sleep, thanks ----------------------------------------------------------------------------------------------------------------------------------------
  power(on) {
    this.moved(); this.usedAt = this.now;
    if (on === this.on) return;
    this.stopOwn();
    this.emit('switch', { on }); this.sound?.snap?.(on);
    if (!on) {
      if (VOICE.includes(this.page)) this.cancelTalk(false);
      this.stopVoice(); this.leaveGame(); this.say('osOff');
      const old = this.here && !this.dark && !this.still ? this.turn.keep() : null;
      this.on = false; this.asleep = false; this.page = 'clock';
      this.turnOff(old);
    } else {
      this.on = true; this.asleep = false; this.onlyTalk = false; this.shut = null;
      this.page = 'boot'; this.since = this.now; this.turn.stop();
      this.say('osOn', { time: this.time() });
      if (!this.still) { this.cue('boot'); this.sound?.mark?.(); }
      this.later('page', this.still ? 900 : 1650, () => { if (this.page === 'boot') { this.go('clock', 1); } });
      this.changed();
    }
    this.wake();
  }
  turnOff(old = this.here && !this.still ? this.turn.keep() : null) {
    this.never('idle'); this.never('page'); this.never('blink'); this.never('minute'); this.cues = []; this.turn.stop(); this.note = this.bump = null; this.volumeUntil = 0;
    this.shut = old ? { at: this.now, old } : null;
    this.changed(); this.wake();
  }
  sleep() { if (this.dark) return; this.stopOwn(); this.stopVoice(); if (this.page === 'play') this.pause(true); const old = this.here && !this.still ? this.turn.keep() : null; this.asleep = true; this.say('osSleep'); this.turnOff(old); }
  wakeUp() { if (!this.on) return; this.asleep = false; this.shut = null; if (this.page !== 'play' && this.page !== 'entry') this.page = 'clock'; this.since = this.now; if (!this.still && this.here) this.turn.start(this.now, 0, false); this.arrive(this.page); this.stir(); this.changed(); this.wake(); }
  // somebody has joined the list
  thanks() {
    this.sound?.mark?.();
    this.stopOwn();
    if (VOICE.includes(this.page)) this.cancelTalk(false);
    if (this.page === 'play') this.pause(true);
    const off = !this.on; this.asleep = false; if (off) this.onlyTalk = true;
    if (this.page === 'thanks') { this.since = this.now; this.wake(); } else this.go('thanks', 1);
    this.cue('run');
    if (off) this.offAgain(6500);
  }

  // ---- volume --------------------------------------------------------------------------------------------------------------------------------------------------------
  roll(steps) {
    steps = Math.trunc(steps); if (!steps || !this.sound) return;
    this.moved(); this.usedAt = this.now; if (this.here && !this.own) this.stir();
    const s = this.sound, v = clamp(s.volume() + steps, 0, 10);
    this.rolling = true;
    if (v !== s.volume() || s.muted()) { s.setVolume(v); s.tick?.(v); }
    this.rolling = false;
    this.volumeShown(steps);
    this.say('osVolume', { n: v });
  }
  mute() { const s = this.sound; if (!s) return; this.rolling = true; s.setOn(!s.isOn()); this.rolling = false; if (s.isOn()) s.tick?.(s.volume()); this.volumeShown(0); if (s.isOn()) this.say('osVolume', { n: s.volume() }); else this.say('osMuted'); }
  // the switch in the bar has been used: the roller of the card follows
  volumeMoved() { if (this.rolling) return; const v = this.sound.isOn() ? this.sound.volume() : 0; this.volumeShown(v - (this.volumeWas ?? 0)); }
  volumeShown(steps) {
    const s = this.sound, volume = s.volume(), muted = s.muted();
    this.volumeWas = muted ? 0 : volume;
    this.emit('roller', { steps, volume, muted });
    if (!this.here || this.dark) return;
    const now = this.now; if (now > this.volumeUntil) this.volumeAt = now;
    this.volumeUntil = now + 1500; this.cue('volume');
    this.later('volume', 1700, () => this.wake()); this.wake();
  }

  // ---- lights: five under the display from left to right, then the status light ------------------------------------------------------------------------------------------
  cue(name) { if (this.dark && name !== 'open') return; this.cues = this.cues.filter((c) => c.name !== name); this.cues.push({ name, at: this.now }); }
  leds() { return this.lamps; }
  lightsOut(now = this.now) {
    const v = [0, 0, 0, 0, 0, 0], up = (i, x) => { v[i] = Math.max(v[i], clamp(x)); };
    let alive = false;
    if (this.here && !this.dark) {
      const p = this.page, t = now - this.since;
      if (p === 'talk' && this.talking) { const n = this.talking.level * 3.3; [2, 1, 0, 1, 2].forEach((d, i) => up(i, n - d * 0.95)); up(5, 1); alive = true; }
      else if (p === 'asking' || p === 'ready') { const b = 0.28 + 0.22 * Math.sin(now / 420); up(2, b); up(1, b * 0.45); up(3, b * 0.45); alive = !this.still; }
      else if (p === 'writing') { const x = 2 + 2.6 * Math.sin(t / 260); for (let i = 0; i < 5; i++) up(i, 1 - Math.abs(i - x) * 0.72); alive = !this.still; }
      else if (p === 'play' && this.play.game) {
        // five lights, five places: the day fills them
        const w = this.play.game.walk, q = w.day.places;
        for (let i = 0; i < 5; i++) up(i, i < w.place ? 0.42 : i === w.place ? 0.12 + 0.3 * clamp((w.x - q[i].from) / (q[i].to - q[i].from)) : 0);
        const c = this.cues.find((k) => k.name === 'take'); if (c) { const k = 1 - (now - c.at) / 380; if (k > 0) { up(w.place, v[w.place] + 0.75 * k); alive = true; } }
      } else if (p === 'end') { for (let i = 0; i < 5; i++) up(i, 0.42); }
      const cues = this.cues.filter((c) => now - c.at < 1500);
      this.cues = cues;
      for (const c of cues) {
        const s = (now - c.at) / 1000;
        if (c.name === 'key') { const k = 1 - s / 0.13; if (k > 0) { up(5, k * 0.8); alive = true; } }
        else if (c.name === 'volume') { const lit = (this.sound?.isOn?.() ? this.sound.volume() : 0) / 2, k = s > 1.1 ? 1 - (s - 1.1) / 0.3 : 1; if (k > 0) { for (let i = 0; i < 5; i++) v[i] = (0.06 + 0.9 * clamp(lit - i)) * k; alive = true; } }
        else if (c.name === 'boot' || c.name === 'run') { for (let i = 0; i < 5; i++) { const at = i * (c.name === 'boot' ? 0.11 : 0.12), k = s < at ? 0 : 1 - (s - at) / (c.name === 'boot' ? 0.5 : 0.42); up(i, k); if (s < at + 0.5) alive = true; } if (c.name === 'run' && s > 0.55) { up(5, 1 - (s - 0.55) / 0.5); alive = true; } }
        else if (c.name === 'done') { const k = 1 - s / 0.55; if (k > 0) { for (let i = 0; i < 5; i++) up(i, k * (1 - Math.abs(i - 2) * 0.18)); alive = true; } }
        else if (c.name === 'open' || c.name === 'close') { const k = c.name === 'open' ? s / 0.16 : 1 - s / 0.16; if (s < 0.32) { for (let i = 0; i < 5; i++) up(i, clamp(k * 3 - Math.abs(i - 2)) * (1 - s / 0.32) * 0.8); alive = true; } }
      }
    }
    if (alive) { this.redrawLights = true; if (!this.raf && !this.inBeat) this.wake(true); }
    this.lightsAlive = alive;
    this.lamps = v;
    const key = v.map((x) => Math.round(x * 48)).join();
    if (key !== this.sent) { this.sent = key; this.emit('lights', { mode: 'os', level: v[2] }); }
  }

  // ---- movement and picture ------------------------------------------------------------------------------------------------------------------------------------------------
  // returns whether something still moves; this.redraw: the display has to be drawn
  move(dt, now) {
    let more = !!this.lightsAlive;
    const f = this.face, animate = () => { more = this.redraw = true; };
    if (this.shut) { if (now - this.shut.at < 300) animate(); else { this.shut = null; this.redraw = true; } }
    if (this.dark) return more;
    if (this.turn.on) animate();
    if (this.bump) { if (now - this.bump.at < 220) animate(); else { this.bump = null; this.redraw = true; } }
    if (this.note && now - this.note.at < 1700) animate();
    if (this.volumeUntil) { if (now < this.volumeUntil + 160) { if (now < this.volumeAt + 160 || now > this.volumeUntil - 20) animate(); } else { this.volumeUntil = 0; this.redraw = true; } }
    if (this.lock) animate();
    // the eyes
    const b = now - f.blink; f.open = b < 150 ? 1 - Math.sin(clamp(b / 150) * Math.PI) * 0.92 : 1; if (b < 190) animate();
    if (f.happy) { const h = now - f.happy; f.dy = h < 420 ? -Math.abs(Math.sin(h / 210 * Math.PI)) * (h < 210 ? 7 : 3) : 0; if (h < 460) animate(); else f.happy = 0; }
    if (['clock', 'ready', 'nothing'].includes(this.page)) for (const i of [0, 1]) { const d = f.goal[i] - f.look[i]; if (Math.abs(d) > 0.02) { f.look[i] += d * Math.min(1, dt * 9); animate(); } else f.look[i] = f.goal[i]; }
    switch (this.page) {
      case 'boot': animate(); break;
      case 'menu': if (this.still ? now - this.menu.t0 < 200 : this.menu.at === 2 || now - this.menu.t0 < 170) animate(); break;
      case 'diary': if (now - this.diary.t0 < 170) animate(); break;
      case 'color': if (now - this.hue.t0 < 200) animate(); break;
      case 'friends': { const c = this.chat; if (c.step.startsWith('typing') || now - c.t0 < 300 || now - (c.at[1] || 0) < 260 || (c.at[1] || 0) > now || now - (c.at[2] || 0) < 260) animate(); break; }
      case 'talk': if (this.talking) { const t = this.talking, l = t.example ? voice(now - t.at) : clamp(this.hear?.level?.() ?? 0); t.level += (l - t.level) * Math.min(1, dt * (l > t.level ? 26 : 11)); animate(); } break;
      case 'ready': case 'writing': if (this.page === 'writing' || this.progress() < 1 || !this.wasReady) { this.wasReady = this.progress() >= 1; animate(); } break;
      case 'entry': {
        const p = this.pageOpen;
        if (p.writing) {
          const all = P.typeOn(p, now); animate();
          if (all) this.finishTyping();
        } else if (now - p.t0 < 180 || this.playing) animate();
        break;
      }
      case 'thanks': if (now - this.since < 1700) animate(); break;
      case 'play': if (this.runGame(dt, now) || !this.play.game) animate(); break;
      case 'end': {
        const e = this.evening; if (e.done) break; animate();
        const n = Math.min(e.found.length, Math.floor((now - this.since - 160) / e.each)); if (n > e.shown) { e.shown = n; this.sound?.play?.('count', { n, soft: this.own ? 0.4 : 1 }); }
        break;
      }
      default:
    }
    return more;
  }

  draw(g, s, now) {
    s.clear();
    if (this.page === 'boot') { P.bootPage(g, s, this.still ? 9 : (now - this.since) / 1000); return; }
    ({ clock: P.clockPage, menu: P.menuPage, diary: P.diaryPage, entry: P.entryPage, friends: P.friendsPage, color: P.colourPage, talk: P.talkPage, asking: P.askingPage, ready: P.readyPage, writing: P.writingPage, nothing: P.nothingPage, thanks: P.thanksPage, play: P.playPage, end: P.endPage })[this.page]?.(g, s, this, now);
  }
  render(now) {
    this.d.paint((g, s) => {
      const { W, H } = this.d;
      if (this.dark) {
        s.clear();
        // the picture closes to a line, the line to a point
        if (this.shut) {
          const t = clamp((now - this.shut.at) / 280), h = Math.max(1.5, H * (1 - P.ease(t / 0.55))), w = t < 0.5 ? W : W * (1 - P.ease((t - 0.5) / 0.5));
          if (w > 1) { g.save(); g.drawImage(this.shut.old, 0, 0, this.shut.old.width, this.shut.old.height, (W - w) / 2, (H - h) / 2, w, h); g.globalAlpha = clamp(t / 0.4); g.fillStyle = '#fff'; g.fillRect((W - w) / 2, (H - h) / 2, w, h); g.restore(); }
        }
        return;
      }
      const q = this.bump ? (now - this.bump.at) / 200 : 1;
      if (q < 1 && !this.turn.on) {
        const k = Math.sin(clamp(q) * Math.PI) * (1 - q * 0.4);
        s.clear(); g.save(); g.translate(this.bump.dx * k, this.bump.dy * k); this.draw(g, s, now); g.restore();
      } else this.turn.paint(g, s, now, () => this.draw(s.g, s, now));
      if (this.note) { const a = now - this.note.at, k = a < 160 ? P.ease(a / 160) : a > 1500 ? 1 - P.ease((a - 1500) / 160) : 1; s.toast(this.note.text, k); }
      if (this.volumeUntil) P.volumeBar(g, s, this.sound?.volume?.() ?? 0, !this.sound?.isOn?.() && (this.sound?.volume?.() ?? 0) > 0, P.ease(Math.min((now - this.volumeAt) / 140, (this.volumeUntil + 150 - now) / 150)));
      // B held: the display goes darker until it is dark
      if (this.lock) { const k = clamp((now - (this.lock - LOCK) - 220) / (LOCK - 220)); if (k) { g.save(); g.fillStyle = `rgba(0,0,0,${0.75 * k})`; g.fillRect(0, 0, W, H); g.restore(); } }
    }, this.state.page);
  }
}

// a voice: two slow sines and a little noise, 0..1 (when there is no microphone)
const voice = (ms) => Math.min(1, Math.max(0.06, 0.42 + 0.34 * Math.sin(ms / 260) * Math.sin(ms / 710) + 0.16 * Math.sin(ms / 97 + Math.sin(ms / 400))));
