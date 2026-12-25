// Kindred: two cards in different colours lie on the table and touch at their upper edges, the second turned half round as a friend's
// card would be across a table; both displays show 7316, and the two halves of the smiley make one face across the seam. This is the
// poster, and this is how the live cards begin and end, so that nothing jumps, however quickly somebody passes. Who stays sees them
// part and meet again: each shows its own clock, they come together and touch, the lights of the one run over to the other, both show
// the number, both A keys are pressed, one after the other, and the face is there. Once, each time the reader comes to the section.
// The card model (display.js) draws the displays, this file says when.
//
// Card 1 is the reader's card (the colour chosen on the page, Cream at first); card 2 is Smoke, or Cream when the
// reader chose Smoke. Card 2 is fetched when the reader comes near the section (THREE.Cache keeps the files).
import * as THREE from 'three';
import { spring } from './spring.js';

// the cards lie flat (pitch -90): card 1 nearer the camera, its upper edge away from it; card 2 beyond, turned 180 degrees
// in its plane, its upper edge toward card 1. CARD_H: the card's height (m); KINDRED_GAP: what is left between the edges.
export const CARD_H = 0.057575;
export const KINDRED_GAP = 0.0006;
const MEET = CARD_H / 2 + KINDRED_GAP / 2;   // distance of each centre from the seam
const PART = 0.034;                 // so far card 2 goes back before they meet again (m),
const NEAR = 0.012;                 // so far card 1 comes toward the reader,
const TURN2 = 7;                    // and so far card 2 turns in the table's plane, degrees; it straightens as it comes back
const CALM = 1.1;                   // seconds the reader has been here before they part
const D2R = Math.PI / 180;

export class Kindred {
  constructor(stage) {
    this.stage = stage;
    this.api = stage.api;
    this.join();
    this.leds1 = new Array(6).fill(0);
    this.leds2 = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    this.state = 'away';            // away -> rest (as on the poster) -> part -> run -> done
    this.t = 0;
    this.touchT = -1;
    this.fired = new Set();
    this.ready = false;
  }

  // side by side, edge to edge
  join() {
    this.x2 = { x: MEET, v: 0 };       // distance of card 2's centre beyond the seam (m)
    this.roll2 = { x: 0, v: 0 };
    this.dx1 = { x: 0, v: 0 };         // card 1 nearer the reader than the seam wants it
    this.a2 = { x: 0, v: 0 }; this.a2down = false;
  }
  get st() { return this.stage.studio; }
  colourFor(cw) { return cw === 'smoke' ? 'cream' : 'smoke'; }

  ensure() {
    if (performance.now() < (this.again ?? 0)) return this.loading;
    this.loading ??= this.st.loadSecond(this.colourFor(this.st.card.wanted)).then(async (c2) => {
      await c2.setColour(this.colourFor(this.st.card.wanted), { instant: true });       // without its board Smoke is not clear, and plays all the same
      this.loaded = true;
      await this.api.model?.ensureSecond?.();
      this.displays();
      await c2.warm(this.st.renderer, this.st.scene, this.st.camera);
      this.ready = true;
      this.stage.wake();
    }).catch((e) => { console.warn('second card', e); this.loading = null; this.again = performance.now() + 8000; });
    return this.loading;
  }

  colour(cw) {
    const c2 = this.st.card2;
    if (c2) c2.setColour(this.colourFor(cw)).then(() => this.stage.wake(), () => {});
  }

  // the second display exists once the reader reached Kindred (display.js makes it)
  displays() {
    const d2 = this.api.display2?.();
    if (!d2 || !this.loaded || this.tex2) return;
    this.tex2 = this.st.setDisplay(2, d2.canvas);
    d2.on(() => { this.tex2.needsUpdate = true; this.st.card2.dirty = true; this.stage.wake(); });
  }

  reset() {
    this.state = 'away'; this.since = null; clearTimeout(this.wait);
    this.t = 0; this.touchT = -1; this.fired.clear();
    this.join();
    const md = this.api.model;
    if (md && md.section !== 'kindred') Object.assign(md.kin, { phase: 'one', t: 1 });
    this.st.holder2.visible = false;
  }

  // once per frame, while the card is on the stage. Returns what the stage adds to card 1.
  update(dt, w, m, snap, still) {
    const out = { busy: false, dz: 0, leds: null };
    const md = this.api.model;
    if (!m.poses.includes('kindred')) {                       // the card is elsewhere: card 2 is simply gone
      if (this.state !== 'away') this.reset();
      this.st.holder2.visible = false;
      return out;
    }
    const item = m.items[0], here = md?.section === 'kindred';
    const shown = item.vis / Math.min(item.r.height, innerHeight - this.stage.barH);      // of what the window can show
    this.t += this.stage.realDt ?? dt;                        // the clock goes on, also when frames are slow
    if (this.state === 'away') {
      this.state = 'rest'; this.t = 0;
      if (here) md.kindredPhase('one', 1);
      for (const [i, s] of this.leds2.entries()) { s.x = i === 5 ? 0.8 : 0; s.v = 0; }
    }
    const once = (name, at, now, fn) => { if (now >= at && !this.fired.has(name)) { this.fired.add(name); fn(); } };
    if (this.state === 'rest') {
      // the reader has to stay a moment; until then nothing is drawn, a timer looks again
      const now = performance.now(), sees = here && !still && shown > 0.6;
      this.since = sees ? this.since ?? now : null;
      if (sees && now - this.since > CALM * 1000) { this.state = 'part'; this.t = 0; this.touchT = -1; this.since = null; this.fired.clear(); }
      else if (sees) { clearTimeout(this.wait); this.wait = setTimeout(() => this.stage.wake(), CALM * 1000 + 20 - (now - this.since)); }
    }
    if (this.state === 'part') {
      out.busy = true;
      if (this.t < 0.4) md.kindredPhase('one', 1 - Math.min(1, this.t / 0.4) ** 2);       // the halves of the face go back to the edges
      once('apart', 0.4, this.t, () => md.kindredPhase('apart'));
      if (this.t > 1.9) { this.state = 'run'; this.t = 0; }
    }
    const away = this.state === 'part' && this.t > 0.3;
    if (spring(this.x2, away ? MEET + PART : MEET, away ? 5 : 4.2, dt)) out.busy = true;
    if (spring(this.roll2, away ? TURN2 : 0, away ? 5 : 4.2, dt)) out.busy = true;
    if (spring(this.dx1, away ? NEAR : 0, away ? 5 : 4.2, dt)) out.busy = true;
    const c2 = this.st.card2;
    const h2 = this.st.holder2;
    h2.visible = !!c2;
    h2.position.set(0, 0, -this.x2.x);
    h2.rotation.set(-90 * D2R, 0, (180 + this.roll2.x) * D2R, 'YXZ');
    out.dz = this.dx1.x;

    const l1 = [0, 0, 0, 0, 0, 0], l2 = [0, 0, 0, 0, 0, 0];
    if (this.state === 'run' || this.state === 'done') {
      if (this.touchT < 0 && Math.abs(this.x2.x - MEET) < 0.0005) { this.touchT = this.t; md.kindredPhase('touch'); }
      const k = this.touchT < 0 ? -1 : this.t - this.touchT;
      // the lights run from card 1 to card 2: a packet along card 1's five pipes, left to right, then along card 2's, which
      // is turned round, so it comes back right to left beyond the seam
      if (k >= 0.1 && k < 1.5) {
        const p = (k - 0.1) / 1.1 * 11 - 0.5;
        for (let i = 0; i < 5; i++) { l1[i] = Math.exp(-(((i - p) / 0.9) ** 2)); l2[i] = Math.exp(-(((i + 5 - p) / 0.9) ** 2)); }
        out.busy = true;
      }
      l1[5] = k < 0 ? 0 : 0.8;
      l2[5] = k < 1.0 ? 0 : 0.8;
      once('code', 1.35, k, () => md.kindredPhase('code'));
      once('a1', 2.0, k, () => this.stage.key('a', true));
      once('a1up', 2.24, k, () => this.stage.key('a', false));
      once('a2', 2.5, k, () => { this.a2down = true; });
      once('a2up', 2.74, k, () => { this.a2down = false; });
      once('face', 2.95, k, () => md.kindredFace());
      once('done', 3.9, k, () => { this.state = 'done'; });
      if (k < 3.9) out.busy = true;
    } else if (this.state === 'rest' || this.t < 0.3) l1[5] = l2[5] = 0.8;
    out.leds = l1;
    this.ledsTarget2 = l2;
    // card 2: its A key and its lights
    if (c2) {
      if (spring(this.a2, this.a2down ? 1 : 0, this.a2down ? 55 : 32, dt)) out.busy = true;
      if (Math.abs(c2.keys.a - this.a2.x) > 1e-4) c2.press('a', THREE.MathUtils.clamp(this.a2.x, 0, 1));
      let ch = false;
      this.leds2.forEach((s, i) => { if (spring(s, this.ledsTarget2[i], 30, dt)) { out.busy = true; } ch = true; });
      if (ch) {
        const nv = this.leds2.map((s) => THREE.MathUtils.clamp(s.x, 0, 1));
        if (nv.some((v, i) => Math.abs(v - c2.leds[i]) > 1e-3)) c2.lights(nv);
      }
    }
    return out;
  }
}
