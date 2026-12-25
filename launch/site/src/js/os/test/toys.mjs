// Three small games for the tests of the shelf: they keep to the contract, remember every step they were given, and end when they are told to.
export function toy(id, pointer = 'tap', { lasts = 20, score = null } = {}) {
  const made = [];
  class Game {
    constructor({ seed, best = 0 }) { Object.assign(this, { seed, best, t: 0, rest: 0, over: false, steps: [], drawn: 0, lamps: [1, 0, 0, 0, 0, 0], ends: lasts }); made.push(this); }
    get score() { return Math.floor(this.t * 10); }
    auto() { let n = 0; return { step: () => ({ left: false, right: true, up: false, down: false, a: n++ % 50 < 8, b: false, point: null }) }; }
    run(dt, input, on) {
      this.rest = Math.min(this.rest + dt, 0.16);
      while (this.rest >= 1 / 60) {
        this.rest -= 1 / 60;
        const i = input();
        if (this.over) { this.after = (this.after ?? 0) + 1; continue; }
        this.t += 1 / 60; this.steps.push({ ...i, point: i.point && { ...i.point } });
        if (i.a && !this.wasA) on({ type: 'sound', name: 'jump' });
        this.wasA = i.a;
        if (this.t >= this.ends) { this.over = true; on({ type: 'sound', name: 'over' }); on({ type: 'over' }); }
      }
    }
    draw(g, w, h) { this.drawn++; g.fillRect(0, 0, w, h); }
  }
  const code = { meta: { id, title: id, pointer, say: { begin: `This is ${id}.` }, ...(score && { score }) }, Game, cover(g, t) { code.covers = (code.covers ?? 0) + 1; code.t = t; g.fillRect(0, 0, 72, 48); }, made, get last() { return made.at(-1); } };
  return code;
}
