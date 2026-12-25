// Many visits to the memory palace, played by the card itself: node src/js/os/test/palace-rounds.mjs [rounds] [first|practised|good]
// Three people: somebody who sees it for the first time, a practised one (so the card plays when nobody is there), a very good one.
// span: straight pieces of a way kept in mind; err: how often one of them is wrong; care: stands still instead of guessing; pace: steps
// between two hops, react: steps until the first one (1 step = 1/60 s); recall: how surely it knows where a thing lay; early: walks before the lamp is out
import { visit } from '../games/palace/visit.js';
import { player } from '../games/palace/player.js';
export const GRADES = {
  first: { span: 3, err: 0.09, care: 0.55, pace: 21, react: 17, recall: 0.62, early: 0 },
  practised: undefined,
  good: { span: 6.6, err: 0.022, care: 0.85, pace: 13, react: 12, recall: 0.96, early: 0.45 },
};
const KIND = ['hall', 'library', 'kitchen', 'greenhouse', 'attic', 'cellar', 'observatory'];
export const at = (list, p) => list.slice().sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(p * list.length))];

// n rounds of one grade, 25 minutes at most each: seconds, score, and where the candles went out
export function rounds(n, grade, from = 1) {
  const o = { seconds: [], score: [], rooms: [], room: [], unfinished: 0, right: 0, wrong: 0, seen: {}, lost: {}, end: {}, wave: Array.from({ length: 40 }, () => [0, 0]), fall: 0, wax: 0, peeks: 0 };
  for (let seed = from; seed < from + n; seed++) {
    const v = visit(seed), p = player(v, seed * 31 + 7, GRADES[grade]); let i = 0, was = '', t0 = 0;
    for (; i < 60 * 1500 && !v.over; i++) {
      const lights = v.lights; v.step(p.step());
      if (v.state !== was) {
        was = v.state;
        if (was === 'told') o[v.right ? 'right' : 'wrong']++;
        if (was === 'look') { t0 = i; const k = v.room.echo ? 'known room' : KIND[v.room.type]; o.seen[k] = (o.seen[k] ?? 0) + 1; if (o.wave[v.room.n]) o.wave[v.room.n][0]++; }
        if (was === 'found') o.room.push((i - t0) / 60);
      }
      if (v.state === 'dark' && v.me.still === 62) o.peeks++;
      if (v.lights < lights) { const k = v.room.echo ? 'known room' : KIND[v.room.type]; o.lost[k] = (o.lost[k] ?? 0) + 1; o[v.how]++; if (o.wave[v.room.n]) o.wave[v.room.n][1]++; }
    }
    if (!v.over) o.unfinished++; else { const k = v.room.echo ? 'known room' : KIND[v.room.type]; o.end[k] = (o.end[k] ?? 0) + 1; }
    o.seconds.push(i / 60); o.score.push(v.score); o.rooms.push(v.rooms.length);
  }
  return o;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const n = +(process.argv[2] || 100), line = (name, list, d = 0) => `${name} 10% ${at(list, 0.1).toFixed(d)}  half ${at(list, 0.5).toFixed(d)}  90% ${at(list, 0.9).toFixed(d)}  most ${at(list, 1).toFixed(d)}`;
  for (const g of process.argv[3] ? [process.argv[3]] : Object.keys(GRADES)) {
    const o = rounds(n, g);
    console.log(`${g}: ${line('seconds', o.seconds)} | ${line('things', o.score)} | ${line('seconds for a room', o.room, 1)} | unfinished ${o.unfinished}`);
    console.log(`   questions right ${o.right}, wrong ${o.wrong}; candles lost by a wrong step ${o.fall}, burnt down ${o.wax}; stood still to look ${(o.peeks / o.room.length).toFixed(2)} times a room`);
    console.log('   candles lost in each kind of room:', Object.keys(o.seen).map((k) => `${k} ${((o.lost[k] ?? 0) / o.seen[k]).toFixed(2)}`).join(', '));
    console.log(`   the last candle goes out in room ${at(o.rooms, 0)} at the earliest, 10% ${at(o.rooms, 0.1)}, half ${at(o.rooms, 0.5)}, 90% ${at(o.rooms, 0.9)}; in`, Object.entries(o.end).sort((a, b) => b[1] - a[1]).map(([k, c]) => `${k} ${Math.round(100 * c / n)} %`).join(', '));
    console.log('   candles lost in the first, second ... room:', o.wave.filter((w) => w[0] >= n / 10).map(([a, b]) => (b / a).toFixed(2)).join(' '));
  }
}
