// How long do rounds of "Run" last, and where do they end? Played by three people who see, think and press like people (games/run/player.js),
// and by five who do not think: node src/js/os/test/run-rounds.mjs [rounds] [best]
import { Course } from '../games/run/course.js';
import { Run } from '../games/run/run.js';
import { Player } from '../games/run/player.js';
import { random } from '../game/day.js';

export function round(seed, hand, { best = 0, most = 900 } = {}) {
  const open = [0, 1, 3, 5, 8].filter((k) => !k || k * 100 <= best), r = new Run(new Course(seed, { from: open[seed % open.length], skip: best < 300 ? 0 : 1 }), best);
  const p = typeof hand === 'string' ? new Player(r, seed, hand) : { step: hand(r, seed) };
  while (!r.over && r.t < most) { const k = p.step(); r.step(k.a, k.down); }
  return r;
}
// those who do not think
export const FOOLS = {
  never: () => () => ({ a: false }),
  always: () => () => ({ a: true }),
  hammer: (r, s) => () => ({ a: (r.n + s) % 9 < 5 }),
  metronome: (r, s) => () => ({ a: r.beat % 1 < 0.2 + (s % 3) * 0.1 }),
  dice: (r, s) => { const d = random(s); let a = false; return () => { if (d() < 0.07) a = !a; return { a }; }; },
};
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
export function many(hand, N, o) {
  const secs = [], points = [], ends = {}, at = [], reach = []; let saves = 0, taken = 0, early = 0;
  for (let i = 1; i <= N; i++) {
    const r = round(i * 7919, hand, o), k = Math.floor(r.beat / 16), c = r.cause === 'fall' ? 'hole' : r.cause?.kind ?? 'none';
    secs.push(r.t); points.push(r.score); saves += r.saves; taken += r.taken; if (r.t < 10) early++;
    ends[c] = (ends[c] || 0) + 1; for (let j = 0; j <= k; j++) reach[j] = (reach[j] || 0) + 1; if (r.over) at[k] = (at[k] || 0) + 1;
  }
  secs.sort((a, b) => a - b); points.sort((a, b) => a - b);
  return { secs, points, ends, saves: saves / N, taken: taken / N, early, risk: reach.map((n, i) => Math.round((at[i] || 0) / n * 100)), q: (p) => q(secs, p), p: (p) => q(points, p) };
}
if (process.argv[1]?.endsWith('run-rounds.mjs')) {
  const N = +(process.argv[2] || 100), best = +(process.argv[3] || 0);
  for (const h of (process.env.WHO ?? ['first', 'practised', 'good', ...Object.keys(FOOLS)].join(' ')).split(' ')) {
    const m = many(FOOLS[h] ?? h, N, { best });
    console.log(h.padEnd(10), 'seconds 10%', m.q(0.1).toFixed(0), ' 25%', m.q(0.25).toFixed(0), ' median', m.q(0.5).toFixed(0), ' 75%', m.q(0.75).toFixed(0), ' 90%', m.q(0.9).toFixed(0), ' longest', m.q(1).toFixed(0), '| points: median', m.p(0.5), ' best', m.p(1), '| before 10 s', m.early, '| a friend helped', m.saves.toFixed(1), '| things', m.taken.toFixed(1));
    if (!FOOLS[h]) console.log('           % of rounds that end in each hundred:', m.risk.slice(0, 30).join(' '), '\n          ', JSON.stringify(m.ends));
  }
}
