// The games of the card: the shelf they stand on, their beginning, pause and end, and what the invisible thumb does when nobody is there.
// The software of the card (../index.js) hands its display, its keys and its lamps over to this part as long as one of two pages stands:
// 'shelf' and 'play'.
//
// On the shelf: left, right, the wheel and the pointer choose, A, START or a press puts the cartridge in, B goes back to the clock.
// In a game: START pauses, B goes back to the shelf, where the game waits in its cartridge, SELECT leaves. After the end A or a press begins
// again at once. A never talks here.
import { Pad } from './pad.js';
import { ShelfPicture, VW, VH, LW, LH } from './shelf.js';
import { name, turn, paused, count, end, foot, hint, sign } from './cards.js';
import { Pen } from '../game/pen.js';
import { smiley } from '../game/smiley.js';
import { picture, sheet } from '../game/picture.js';

const W = 320, H = 172, STEP = 1 / 60;
// ms: the shelf slides; when it is opened the cartridges fall into their slots, one after the other; its light travels, the label comes on; the cartridge goes in, its picture opens; the name stands, and leaves; one beat
// of the counting before it goes on; after the end no press counts
const SLIDE = 200, FALL = 150, NEXT = 50, DAWN = 420, WAKE = 70, OPEN = 130, PUSH = 120, IRIS = 130, NAME = 500, AWAY = 250, BEAT = 200, LOCK = 400;
const LIFT = 4, ROUND = 45000;                                       // ROUND: a demonstration lasts so long at most
const HANDS = ['left', 'right', 'up', 'down', 'a'];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => 1 - (1 - clamp(t)) ** 3.4;
// is a place, in px of the display, neither on the card nor near it
const beside = (x, y) => x < -330 || x > 540 || y < -150 || y > 420;

export class Arcade {
  // os: the software; games: the list of index.js; T: the words of the display; fill(text, {..}) puts numbers into them
  constructor(os, { games, T, fill }) {
    Object.assign(this, { os, games, T, fill, at: 0, code: {}, coming: {}, best: {}, rounds: 0, bag: [], left: 0, lit: -1 });
    this.ids = games.map((g) => g.id);
    this.open = this.ids.map((_, i) => +!i); this.from = [...this.open];
    this.shelf = new ShelfPicture(this.ids); this.labels = this.ids.map(() => sheet(LW, LH));
    this.v = { at: 0, open: this.open, day: games[0].hour, lift: LIFT, fall: this.ids.map(() => 0), jolt: 0 }; this.dayFrom = this.v.day;
    this.chosenAt = this.dawnAt = this.hopAt = this.shutAt = this.irisAt = this.fellAt = -1e9; this.landed = 9; this.wokeAt = this.pushAt = 0;
    this.pad = new Pad(); this.signs = new Pen(VW, VH); this.on = (e) => this.heard(e);
    this.down = (k) => (k === 'touch' ? this.by === 'touch' : this.os.pressed(k));
    this.clear();
    this.kept = null;                  // a game of the visitor that waits in its cartridge: { id, game }
  }
  // mode: '' none | title | run | pause | count | over
  clear() { this.game = this.G = this.auto = null; this.id = ''; this.mode = ''; this.turnAt = this.nameOut = 0; this.done = this.mine = this.taken = false; }
  get still() { return this.os.still; }
  get own() { return this.os.own; }
  get by() { return this.os.by; }
  // a game of the visitor, begun and not over
  get waits() { return this.os.page === 'play' && !!this.game && !this.own && this.mode !== 'over' && (this.mine || this.taken); }
  // the pointer is A at this moment: the key of the card goes down with it
  get taps() { const w = this.G?.meta.pointer; return this.os.page === 'shelf' ? !!this.pushAt : this.mode !== 'run' || w === 'tap' || (w === 'move' && this.by === 'mouse'); }
  get runs() { return !!this.game && this.mode !== 'pause' && this.mode !== 'over'; }
  sound(what, n = 0, soft = 1) { if (!this.own) this.os.feels?.(what); this.os.sound?.play?.(what, { n, soft: (this.own ? 0.4 : 1) * soft }); }
  // what is said aloud: by the software (keys that begin with os), or by the game itself (meta.say); the page has both in the reader's language
  speak(what, n = 0) {
    const o = { n, name: this.aloud(this.ids.indexOf(this.id)), best: this.best[this.id] ?? 0 }, own = this.G?.meta.say?.[what];
    if (own) this.os.say(`${this.id}.${what}`, o, this.os.words(`say.${this.id}.${what}`) ?? own); else if (what.startsWith('os')) this.os.say(what, o);
  }
  load(i) {
    const id = this.ids[i];
    return (this.coming[id] ??= this.games[i].load().then((m) => { this.code[id] = m; this.os.wake(); return m; }, () => { this.coming[id] = null; return null; }));          // not arrived: the next time it is asked for again
  }

  // ---- the shelf -----------------------------------------------------------------------------------------------------------------
  stand(now) {
    this.pushAt = 0; this.wokeAt = 0; this.fellAt = this.still ? -1e9 : now; this.landed = this.still ? 9 : 0; this.chosenAt = now - SLIDE; this.from = this.open.map((_, i) => +(i === this.at)); this.dayFrom = this.games[this.at].hour;
    // a visitor will look at all of them, the card only at the one it plays
    this.load(this.at).then(() => { if (!this.own && this.os.page === 'shelf') this.ids.forEach((_, i) => this.load(i)); });
    this.tell();
  }
  aloud(i) { return this.os.words('games', this.games[i].name) ?? this.T.names[this.ids[i]]; }
  tell(what = 'osShelf') { this.os.say(what, { name: this.aloud(this.at), n: this.at + 1, count: this.ids.length }); }
  choose(i, now) {
    if (this.pushAt || i === this.at) return;
    if (i < 0 || i >= this.ids.length) { this.os.nudge(i < 0 ? -4 : 4, 0); return; }
    this.from = [...this.open]; this.dayFrom = this.v.day; this.left = this.at; this.at = i; this.chosenAt = this.dawnAt = this.hopAt = now; this.wokeAt = 0;
    this.load(i); this.sound('count', i); this.tell('osChosen'); this.os.wake();
  }
  // the cartridge goes in; the game begins as soon as it is there
  insert(now) {
    if (this.pushAt) return;
    this.pushAt = this.hopAt = now; this.sound('slot', 0);
    this.load(this.at).then((m) => { if (!m) { this.pushAt = 0; this.os.nudge(0, 4); this.os.missing(); } });
    this.os.wake();
  }
  begin(now) {
    const id = this.ids[this.at], waits = !this.own && this.kept?.id === id ? this.kept.game : null;
    this.clear(); this.pushAt = 0; this.id = id; this.G = this.code[id]; this.mine = !this.own; this.rest = 0;
    this.game = waits ?? this.fresh(); this.os.sound?.prepare?.(id);
    if (!this.own) this.kept = null;
    this.pad.begin(this.G.meta.pointer, (k) => !this.own && this.os.pressed(k));
    this.mode = waits ? 'count' : 'title'; this.beat = -1; this.since = this.irisAt = this.hintAt = now; this.acted = !!waits;
    this.os.go('play', 0, false);
    this.speak(waits ? 'osGoesOn' : 'begin');
  }
  fresh() { return new this.G.Game({ seed: (this.os.env.date().getTime() + ++this.rounds * 7919) % 1e9, best: this.mine ? this.best[this.id] ?? 0 : 0 }); }

  // ---- a game --------------------------------------------------------------------------------------------------------------------
  play(now) { if (this.mode === 'title') this.nameOut = now; this.mode = 'run'; this.since = now; this.rest = 0; this.os.wake(); }
  pause(now = this.os.now, quiet = false) {
    if (!this.game || this.mode === 'pause' || this.mode === 'over') return;
    this.mode = 'pause'; this.since = now; this.pad.rest();
    if (!quiet) this.speak('osPaused');
    this.os.changed(); this.os.wake();
  }
  goOn(now) { this.mode = 'count'; this.beat = -1; this.since = now; this.speak('osGoesOn'); this.os.changed(); this.os.wake(); }
  finish(now) {
    const n = this.game.score, was = this.best[this.id] ?? 0;
    this.mode = 'over'; this.since = now; this.score = n; this.newBest = this.mine && was > 0 && n > was; this.shown = 0; this.done = false; this.pad.rest();
    if (this.mine) this.best[this.id] = Math.max(was, n);
    this.os.releaseSelf();
    if (this.game.page) this.os.turn.start(now, 1);                  // it has a last page of its own
    if (this.G.meta.say?.over) this.speak('over', n); else this.speak('osOver', n);
    this.os.changed(); this.os.stir();
  }
  again(now) {
    const page = this.game.page;
    this.mine = !this.own; this.auto = null; this.game = this.fresh(); this.pad.begin(this.G.meta.pointer, (k) => !this.own && this.os.pressed(k));
    this.nameOut = this.turnAt = 0; this.play(now); this.sound('slot', 0);
    if (page) this.os.turn.start(now, 1);
    this.os.changed();
  }
  // back to the shelf: the picture closes into its cartridge
  back(now) {
    const waits = this.game && this.mode !== 'over';
    this.last = this.game; this.at = this.ids.indexOf(this.id); this.shutAt = now; this.sound('slot', 1);
    if (!this.own) this.kept = waits ? { id: this.id, game: this.game } : null;
    this.clear(); this.pad.rest(); this.os.releaseSelf(); this.os.go('shelf', 0, false); this.wokeAt = now - OPEN; this.fellAt = -1e9; this.landed = 9;
  }
  // another page comes (SELECT, talking, the switch): a game that a visitor has begun waits in its cartridge
  put() {
    if (this.waits) { this.kept = { id: this.id, game: this.game }; this.at = this.ids.indexOf(this.id); }
    this.clear(); this.pushAt = 0; this.pad.rest(); this.os.releaseSelf();
  }
  // A visitor has pressed something while the card was playing: from this step on it is their game. It does not count for the best.
  takeOver(now) {
    this.auto = null; this.taken = true; this.pad.rest(); this.acted = true;
    if (this.mode === 'title') this.play(now);
    if (this.mode === 'run') this.turnAt = now; else if (this.mode === 'over') this.since = Math.min(this.since, now - LOCK);
  }

  // ---- hands ---------------------------------------------------------------------------------------------------------------------
  key(key, down, source, now) {
    if (source === 'self' && this.mode === 'run' && HANDS.includes(key)) return;                // the thumb of the card: the game has it from auto() already
    if (this.os.page === 'shelf') {
      if (!down) return;
      if (key === 'left' || key === 'up') this.choose(this.at - 1, now); else if (key === 'right' || key === 'down') this.choose(this.at + 1, now);
      else if (key === 'a' || key === 'start') this.insert(now); else if (key === 'b') this.os.go(this.os.shelfFrom, -1); else this.os.select();
      return;
    }
    if (HANDS.includes(key)) { this.pad.key(key, down, now); if (down) { this.acted = true; if (key === 'a') this.pressed(now); } return; }
    if (!down) return;
    if (key === 'b') this.back(now); else if (key === 'select') this.os.select(); else if (this.mode === 'run' || this.mode === 'count') this.pause(now); else this.pressed(now);
  }
  // A, START or a press where the game itself does not need it
  pressed(now) {
    if (this.mode === 'title') this.play(now); else if (this.mode === 'pause') this.goOn(now); else if (this.mode === 'over' && now - this.since >= LOCK) this.again(now);
  }
  // The pointer: move | down | up | out; x, y in px of the display, not cut at its edges. Returns whether it means something here.
  point(kind, x, y, touch, now) {
    if (this.os.page === 'shelf') {
      if (kind === 'out' || kind === 'up') return false;
      const i = y > 4 && y < 141 ? this.shelf.places.findIndex((q) => x >= q.x * 2 - 3 && x < (q.x + q.w) * 2 + 3) : -1;
      if (kind === 'move') { if (i >= 0) this.choose(i, now); return i >= 0; }
      if (beside(x, y)) this.os.select(); else if (i >= 0 && i !== this.at) this.choose(i, now); else if (i >= 0 || (y >= 141 && y < 190 && x > -20 && x < 340)) this.insert(now);
      return true;
    }
    const rests = () => this.mode === 'pause' || this.mode === 'over';
    if (rests()) { if (kind === 'down') { if (x > -14 && x < 110 && y > 138 && y < 192) this.back(now); else this.pressed(now); } if (rests()) return true; }
    this.pad.point(kind, x, y, touch, now);
    if (kind === 'down') { this.acted = true; if (this.mode === 'title') this.play(now); }
    return true;
  }

  // ---- time ----------------------------------------------------------------------------------------------------------------------
  // returns whether something still moves; 'on': it goes on, but there is nothing new to draw yet (a screen with 120 pictures in a second)
  move(dt, now) { try { return this.os.page === 'shelf' ? this.moveShelf(dt, now) : this.moveGame(dt, now); } catch (e) { return this.fault(e); } }
  // A mistake in a game must not take the card with it: the game is gone, and the card is a clock again.
  fault(e) { console.error(e); this.clear(); this.kept = this.last = null; this.os.later('fault', 0, () => { this.os.missing(); this.os.stopOwn(); if (this.os.hall) this.os.go('clock', -1); }); return true; }
  moveGame(dt, now) {
    const g = this.game, t = now - this.since;
    if (!g) return true;
    switch (this.mode) {
      case 'title': if (t >= NAME) this.play(now); return true;
      case 'pause': return t < 220;
      case 'count': { const b = Math.floor(t / BEAT); if (b > this.beat) { this.beat = b; if (b < 3) this.sound('count', b); else this.play(now); } return true; }
      case 'over': if (g.page) return !this.done; break;
      default:
    }
    // Whole steps. Where the screen shows sixty pictures in a second, each of them gets exactly one, however unevenly the clock ticks.
    const n = Math.round(dt * 60), even = (n > 0 && Math.abs(dt * 60 - n) < 0.15 ? n * STEP : dt) + 1e-7;
    this.rest = Math.min(this.rest + even, 0.16); const steps = Math.floor(this.rest / STEP); this.rest -= steps * STEP;
    this.steps = 0;                                                  // the game asks for the hands once for each step
    if (this.mode === 'over') g.run(even, this.nobody ??= () => { this.steps++; return this.pad.none(); }, this.on);
    else if (this.own) g.run(even, this.thumb ??= () => { this.steps++; return this.asked(); }, this.on);
    else { this.pad.frame(now, steps); g.run(even, this.hands ??= () => { this.steps++; return this.pad.step(); }, this.on); }
    if (g.over && this.mode === 'run') this.finish(now);
    return this.steps > 0 || 'on';
  }
  // the card plays: the keys that the player of the game would press go down on the card, too
  asked() {
    const w = (this.auto ??= this.game.auto()).step(), os = this.os;
    for (const k of HANDS) if (!!w[k] !== os.pressed(k)) os.press(k, !!w[k], 'self');
    return w;
  }
  heard(e) { if (e.type === 'sound') this.sound(e.name, e.n); else if (e.type === 'say') this.speak(e.name, e.n); }
  moveShelf(dt, now) {
    const v = this.v, code = this.code[this.ids[this.at]], k = this.still ? 1 : ease((now - this.chosenAt) / SLIDE), q = this.still ? 1 : clamp((now - this.dawnAt) / DAWN);
    v.at = this.at; for (let i = 0; i < this.open.length; i++) this.open[i] = this.from[i] + (+(i === this.at) - this.from[i]) * k;
    v.day = this.dayFrom + (this.games[this.at].hour - this.dayFrom) * q * q * (3 - 2 * q);
    // the smiley beside it: blinks, taps with a foot, hops when something is chosen
    const h = now - this.hopAt, s = (now / 1000) % 9;
    v.hop = !this.still && h < 260 ? Math.sin(h / 260 * Math.PI) * 5 : 0; v.blink = !this.still && s % 3.7 < 0.14; v.tap = !this.still && s > 6.2 && s < 8 && (s * 5 | 0) % 2 === 1;
    // the cartridge goes down into its slot, with a short knock
    const p = this.pushAt ? now - this.pushAt : -1;
    v.lift = p < 0 ? LIFT * (0.4 + 0.6 * k) : LIFT * Math.max(0, 1 - p / 60); v.jolt = p >= 50 && p < 90 ? 2 : 0;
    // the shelf is opened: each falls into its slot, knocks once and is still
    for (let i = 0; i < v.fall.length; i++) { const t = now - this.fellAt - i * NEXT; v.fall[i] = t < 0 ? 99 : t < FALL ? Math.round(74 * (1 - (t / FALL) ** 2)) : t < FALL + 90 ? Math.round(1.6 * Math.sin((t - FALL) / 90 * Math.PI)) : 0; if (t >= FALL && this.landed === i) { this.sound('count', i, 0.5); if (++this.landed === v.fall.length) this.hopAt = now; } }
    if (!this.wokeAt && code && now - this.chosenAt >= WAKE && now - this.fellAt >= this.at * NEXT + FALL) { this.wokeAt = now; this.label = 0; }
    if (this.wokeAt && !this.still) this.label += dt;
    if (p >= (this.still ? 0 : PUSH) && code) this.begin(now);
    return !this.still || p >= 0 || now - this.chosenAt < 60;
  }
  // a visitor plays, or something slides: as many pictures as the screen shows
  get quick() { return (!this.own && this.os.page === 'play') || !!this.pushAt || this.os.now - Math.max(this.fellAt, this.dawnAt, this.irisAt, this.shutAt) < 500; }

  // ---- the display ---------------------------------------------------------------------------------------------------------------
  draw(g, s, now) { try { if (this.os.page === 'shelf') this.drawShelf(g, now); else this.drawPlay(g, s, now); } catch (e) { this.fault(e); } }
  drawShelf(g, now) {
    const v = this.v, sh = this.shelf, b = sh.box, id = this.ids[this.at], shut = (now - this.shutAt) / IRIS, waits = !this.own && this.kept?.id === id;
    const p = sh.draw(v); sign(p, this.by === 'touch' ? 'finger' : 'a', 143, 74, this.os.pressed('a') || this.pushAt ? 1 : 0);
    if (b.wide && !this.code[id]) sh.waiting(p, id, now);
    g.save(); g.imageSmoothingEnabled = false;
    this.under = picture(p, this.under); g.drawImage(this.under, 0, v.jolt, W, H);
    // the label comes on like a display: from a line in its middle
    const k = this.wokeAt ? this.still ? 1 : ease((now - this.wokeAt) / OPEN) : 0, h = 2 * Math.round(b.h * k / 2);
    // the one that closes keeps its picture as long as there is room for it
    if (this.left !== this.at && sh.boxes[this.left].wide && this.lit === this.left) { const q = sh.boxes[this.left]; g.drawImage(this.labels[this.left], (LW - q.w) >> 1, 0, q.w, q.h, q.x * 2, q.y * 2, q.w * 2, q.h * 2); }
    if (this.last && shut < 1 && !this.still) this.through(g, this.last, 1 - ease(shut), v.jolt); else {
      this.last = null;
      if (waits) this.through(g, this.kept.game, 0, v.jolt); else if (h > 0 && b.wide && this.code[id]) {
        const c = this.labels[this.at]; this.code[id].cover(c.getContext('2d'), this.still ? 1 : this.label);
        this.lit = this.at; g.drawImage(c, (LW - b.w) >> 1, (LH - h) >> 1, b.w, h, b.x * 2, (b.y + (b.h - h) / 2) * 2 + v.jolt, b.w * 2, h * 2);
      }
      if (waits && b.wide) this.bars(g, b.x * 2 + b.w, b.y * 2 + b.h + v.jolt);
    }
    g.restore();
    const best = this.best[id];
    sh.write(g, this.T.names[id], best ? this.fill(this.T.best, { n: this.unit(id, best) }) : '', (this.still ? 0 : Math.round((1 - clamp((now - this.chosenAt) / 90)) * 3) * 2) + v.jolt);
  }
  unit(id, n) { return this.fill(this.code[id]?.meta.score ?? '{n}', { n }); }
  // the picture of a game through the window of its cartridge (k = 0) or on the whole display (k = 1)
  through(g, game, k, dy = 0) {
    const b = this.shelf.box, r = (a, z) => Math.round(a + (z - a) * k) * 2, x = r(b.x, 0), y = r(b.y, 0) + dy;
    g.save(); g.beginPath(); g.rect(x, y, r(b.x + b.w, VW) - x, r(b.y + b.h, VH) + dy - y); g.clip(); try { game.draw(g, W, H); } finally { g.restore(); }
  }
  // it waits: two bars on its label
  bars(g, x, y) { for (const u of [-16, 4]) { g.fillStyle = '#1c1b1f'; g.fillRect(x + u - 2, y - 18, 16, 36); g.fillStyle = '#fbf9f6'; g.fillRect(x + u, y - 16, 12, 32); } }
  drawPlay(g, s, now) {
    const game = this.game, m = this.mode, t = now - this.since, open = this.still ? 1 : (now - this.irisAt) / IRIS, p = this.signs, T = this.T;
    if (!game) return;
    if (m === 'over' && game.page) { this.done = game.page(g, s, t, { T, sound: (n, i) => this.sound(n, i), still: this.still, foot: (word, a) => { p.clear(); foot(g, p, T, word, this.down, a, 0); this.over(g, p); } }); return; }
    if (open < 1 && this.under) { g.save(); g.imageSmoothingEnabled = false; g.drawImage(this.under, 0, 0, W, H); g.restore(); this.through(g, game, ease(open)); } else game.draw(g, W, H);
    p.clear();
    if (m === 'title') { if (open >= 1) name(g, T.names[this.id], this.still ? 1 : (t - IRIS) / 120, 0); } else if (this.nameOut && now - this.nameOut < AWAY && !this.still) name(g, T.names[this.id], 1, (now - this.nameOut) / AWAY);
    if (this.mine && !this.acted && (m === 'title' || m === 'run') && open >= 1 && now - this.hintAt < 7000) hint(p, this.way(), this.by, now - this.hintAt);
    if (m === 'run' && this.turnAt && now - this.turnAt < 1100) turn(g, T.turn, now - this.turnAt);
    if (m === 'pause') paused(g, p, T, this.still ? 1e3 : t, this.down); else if (m === 'count') count(p, t / BEAT);
    if (m === 'over' && t > 240) {
      const best = this.mine ? this.best[this.id] : 0, was = this.shown;
      this.shown = end(g, p, T, { t: t - 240, n: this.score, text: (n) => this.unit(this.id, n), best: best ? this.fill(T.best, { n: this.unit(this.id, best) }) : '', fresh: this.newBest, down: this.down, still: this.still, shown: was, tick: (n) => this.sound('count', n, 0.5) });
    }
    this.over(g, p);
  }
  // what the hands can do in this game: one key, a direction, both; where one presses on a place, the pointer shows a press
  way() { const m = this.G.meta; return m.hands ?? (m.pointer === 'tap' || (m.pointer === 'walk' && this.by !== 'keys') ? 'a' : 'cross'); }
  over(g, p) { g.save(); g.imageSmoothingEnabled = false; this.above = picture(p, this.above); g.drawImage(this.above, 0, 0, W, H); g.restore(); }
  // a small picture for the tile of the menu: the smiley, 26 x 28
  walker(o) { const pen = this.tilePen ??= new Pen(26, 28); pen.clear(); smiley(pen, 13, 28, o); return (this.tile = picture(pen, this.tile)); }

  // ---- the lamps of the card: up(i, 0..1) -----------------------------------------------------------------------------------------
  lights(up, now) {
    const t = now - this.since;
    if (this.os.page === 'shelf') { const q = this.at * 4 / Math.max(1, this.ids.length - 1), h = now - this.hopAt; for (let i = 0; i < 5; i++) up(i, 0.5 * Math.max(0, 1 - Math.abs(i - q)) + (h < 200 ? 0.3 * (1 - h / 200) : 0)); }
    else if (this.mode === 'title') for (let i = 0; i < 5; i++) up(i, t < i * 70 ? 0 : 1 - (t - i * 70) / 320);
    else if (this.mode === 'count') { const b = Math.floor(t / BEAT); for (let i = 0; i < 5; i++) up(i, Math.abs(i - 2) <= b ? 0.75 : 0); }
    else if (this.mode === 'pause') up(2, 0.3);
    else { const l = this.game?.lamps; if (l) for (let i = 0; i < 6; i++) up(i, l[i]); if (this.mode === 'over' && this.newBest && t > 660 && t < 2200) for (let i = 0; i < 5; i++) up(i, 1 - Math.abs(((t - 660) / 90) % 8 - i) * 0.5); }
  }

  // ---- nobody is there -----------------------------------------------------------------------------------------------------------
  // the next one: each has its turn, and never the same twice in a row
  next() {
    if (!this.bag.length) {
      this.bag = this.was == null ? [1, 0, 2, 3].filter((i) => this.ids[i]) : this.ids.map((_, i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      if (this.bag[0] === this.was) this.bag.push(this.bag.shift());
    }
    return (this.was = this.bag.shift());
  }
  // The thumb on the shelf: it goes to the next game, looks at its label for a moment and puts it in. tap(key): a short press
  *demo(tap) {
    const to = this.next();
    this.load(to);
    yield 620;
    while (this.at !== to) { yield* tap(to > this.at ? 'right' : 'left'); yield 190 + Math.random() * 160; }
    yield () => !!this.code[this.ids[to]] || !this.coming[this.ids[to]];
    if (!this.code[this.ids[to]]) { this.os.missing(); return; }
    yield 900;
    yield* tap('a');
    yield () => this.os.page === 'play';
  }
  // it plays until the round is over, or long enough, and shows what it has reached
  *watch() {
    const from = this.os.now;
    yield () => !this.runs || this.os.now - from > ROUND;
    if (this.mode === 'over') { yield () => !this.game?.page || this.done; yield 3000; }
  }
}
