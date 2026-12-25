// Kindred (section 6 of the brief, In development): two cards in different colours lie on the table, come together and
// touch at their upper edges, the second turned half round as a friend's card would be across a table; the lights of the
// one run over to the other; both displays show 7316; both A keys are pressed, one after the other; the two halves of the
// smiley slide in at the upper edges of the displays and make one face across the seam.
// The display pages are the two Kindred design pages of screen.js (marked on the page as a design); the card model
// (display.js) draws them, this file says when. It plays once each time the reader comes to the section.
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
const START = 0.17;                 // card 2 waits beyond the frame, far side of the table
const TURN2 = 14;                   // card 2 comes in turned a little in the table's plane, and straightens as it lands
const D2R = Math.PI / 180;

export class Kindred {
  constructor(stage) {
    this.stage = stage;
    this.api = stage.api;
    this.x2 = { x: START, v: 0 };      // distance of card 2's centre beyond the seam's far side (m)
    this.roll2 = { x: TURN2, v: 0 };
    this.dx1 = { x: 0.014, v: 0 };     // card 1 waits a little nearer the camera, and moves to the seam
    this.a2 = { x: 0, v: 0 };
    this.leds1 = new Array(6).fill(0);
    this.leds2 = Array.from({ length: 6 }, () => ({ x: 0, v: 0 }));
    this.state = 'idle';            // idle -> run -> done; leave: card 2 goes, then idle
    this.t = 0;
    this.touchT = -1;
    this.fired = new Set();
    this.ready = false;
  }

  get st() { return this.stage.studio; }
  colourFor(cw) { return cw === 'smoke' ? 'cream' : 'smoke'; }

  ensure() {
    if (performance.now() < (this.again ?? 0)) return this.loading;
    this.loading ??= this.st.loadSecond(this.colourFor(this.st.card.wanted)).then(async (c2) => {
      await c2.setColour(this.colourFor(this.st.card.wanted), { instant: true });       // without its board Smoke is not clear, and plays all the same
      this.loaded = true;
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
    this.state = 'idle';
    this.t = 0; this.touchT = -1; this.fired.clear();
    this.x2 = { x: START, v: 0 }; this.roll2 = { x: TURN2, v: 0 }; this.dx1 = { x: 0.014, v: 0 };
    const md = this.api.model;
    if (md && md.section !== 'kindred') Object.assign(md.kin, { phase: 'apart', t: 0, played: false });
    this.st.holder2.visible = false;
  }

  // once per frame. w: weight of the Kindred pose on the stage (0..1). Returns what the stage adds to card 1.
  update(dt, w, m) {
    const out = { busy: false, dz: 0, leds: null };
    const md = this.api.model;
    // the card is in an area that does not touch Kindred's (phones, or far away): card 2 is simply gone
    if (!m.poses.includes('kindred')) {
      if (this.state !== 'idle') this.reset();
      this.st.holder2.visible = false;
      return out;
    }
    const item = m.items.find((i) => i.pose === 'kindred');
    const shown = item ? item.vis / Math.min(item.r.height, innerHeight - this.stage.barH) : 0;      // of what the window can show
    if (w > 0.2 && !this.ready) this.ensure();
    if (this.state === 'idle' && w > 0.85 && shown > 0.6 && this.ready && md?.section === 'kindred') {
      this.state = 'run'; this.t = 0; this.touchT = -1; this.fired.clear();
      md.kindredPhase('apart');
    }
    if ((this.state === 'run' || this.state === 'done') && w < 0.5) this.state = 'leave';
    else if (this.state === 'leave' && w > 0.85) this.state = this.fired.has('done') ? 'done' : 'run';   // back before it left
    if (this.state === 'leave' && w <= 0.001 && this.x2.x > START - 0.005) this.reset();
    if (this.state === 'idle') { this.st.holder2.visible = false; out.dz = this.dx1.x * w; return out; }

    this.t += this.stage.realDt ?? dt;     // the timeline follows the clock, also when frames are slow
    const going = this.state === 'leave';
    const goal2 = going ? START : MEET;
    if (spring(this.x2, goal2, going ? 5 : 4.2, dt)) out.busy = true;
    if (spring(this.roll2, going ? TURN2 : 0, 4.2, dt)) out.busy = true;
    if (spring(this.dx1, going ? 0.014 : 0, 4.2, dt)) out.busy = true;
    const c2 = this.st.card2;
    const h2 = this.st.holder2;
    h2.visible = !!c2 && this.x2.x < START - 0.004;
    h2.position.set(0, 0, -this.x2.x);
    h2.rotation.set(-90 * D2R, 0, (180 + this.roll2.x) * D2R, 'YXZ');
    out.dz = this.dx1.x * w;

    if (this.state === 'run' || this.state === 'done') {
      if (this.touchT < 0 && Math.abs(this.x2.x - MEET) < 0.0005) { this.touchT = this.t; md.kindredPhase('touch'); }
      const k = this.touchT < 0 ? -1 : this.t - this.touchT;
      const once = (name, at, fn) => { if (k >= at && !this.fired.has(name)) { this.fired.add(name); fn(); } };
      // the lights run from card 1 to card 2: a packet along card 1's five pipes, left to right, then along card 2's, which
      // is turned round, so it comes back right to left beyond the seam
      const l1 = [0, 0, 0, 0, 0, 0], l2 = [0, 0, 0, 0, 0, 0];
      if (k >= 0.1 && k < 1.5) {
        const p = (k - 0.1) / 1.1 * 11 - 0.5;
        for (let i = 0; i < 5; i++) { l1[i] = Math.exp(-(((i - p) / 0.9) ** 2)); l2[i] = Math.exp(-(((i + 5 - p) / 0.9) ** 2)); }
        out.busy = true;
      }
      l1[5] = k < 0 ? 0 : k < 0.6 ? 0.8 : 0.8 * Math.max(0, 1 - (k - 0.6) / 0.6);
      l2[5] = k < 1.0 ? 0 : 0.8;
      if (k >= 1.2) l1[5] = 0.8;
      once('code', 1.35, () => md.kindredPhase('code'));
      once('a1', 2.0, () => this.stage.key('a', true));
      once('a1up', 2.24, () => this.stage.key('a', false));
      once('a2', 2.5, () => { this.a2down = true; });
      once('a2up', 2.74, () => { this.a2down = false; });
      once('face', 2.95, () => md.kindredFace());
      once('done', 3.9, () => { this.state = 'done'; });
      if (k < 3.9) out.busy = true;
      out.leds = l1;
      this.ledsTarget2 = l2;
    } else {
      out.leds = [0, 0, 0, 0, 0, 0];
      this.ledsTarget2 = [0, 0, 0, 0, 0, 0];
      this.a2down = false;
    }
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
