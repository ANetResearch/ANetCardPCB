// Is there a room of the memory palace that cannot be done? Many of them, of every kind and hardness: node src/js/os/test/palace-proof.mjs [rooms]
// From everywhere one can stand a safe way must lead to the thing and to the door, nothing may stand in front of either, no bad place may lie where nobody can
// see it (behind the head at the door, behind what stands), and the candle must last for a slow walk (21 steps for a tile) with two looks round, also the shorter
// one after a wrong step. Ends with 1 if one room fails
import { random } from '../game/day.js';
import { makeRoom, reach, free, KITCHEN, OBSERVATORY } from '../games/palace/rooms.js';
import { STILL } from '../games/palace/visit.js';
const N = +(process.argv[2] || 10000), left = [], steps = [], bad = [], cpu = []; let fails = 0, front = 0, hidden = 0;
for (let i = 0; i < N; i++) {
  const n = 3 + i % 60, a = process.cpuUsage(), q = makeRoom(random(i * 104729 + 13), { type: (i * 5 + Math.floor(i / 60)) % 7, n, side: i & 1, row: 1 + ((i >> 1) & 1), kind: 'key' }), b = process.cpuUsage(a);
  cpu.push((b.user + b.system) / 1000);
  const d = reach(q.map, q.s), e = reach(q.map, q.t); let ok = d[q.t] > 0 && d[q.e] >= 0 && e[q.e] >= 0, l = q.path.length - 1;
  for (let z = 0; z < 32; z++) if ((d[z] >= 0) !== (e[z] >= 0)) ok = false;
  for (const k of ['s', 't', 'e']) if (q.map[q[k] + 8] === '#') front++;
  if (q.type === OBSERVATORY ? q.path[1] === q.s - 8 : q.map[q.s - 8] === 'o') hidden++; for (let z = 8; z < 32; z++) if (q.map[z] === '#' && q.map[z - 8] === 'o') hidden++;
  // in the kitchen the cat carries the thing on: somebody may first go to where it lay
  if (q.type === KITCHEN) { if (!(q.first >= 0 && d[q.first] >= 0)) ok = false; else l = Math.max(l, d[q.first] + q.catWay.length - 1); }
  const spare = q.wax * 0.9 - (30 + l * 21 + 2 * (STILL + 90)); if (!ok || spare < 0) { if (fails++ < 5) console.log('fails:', JSON.stringify(q)); }
  left.push(spare / 60); steps.push(l); bad.push(q.map.filter((s) => !free(s)).length);
}
const at = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))];
console.log(`${N} rooms: ${fails} fail, ${front} with something in front of a door or the thing, ${hidden} bad places where nobody can see them`);
console.log(`steps to the thing ${at(steps, 0)} to ${at(steps, 1)}, half of them ${at(steps, 0.5)}; bad places ${at(bad, 0)} to ${at(bad, 1)}, half ${at(bad, 0.5)}`);
console.log(`candle left after a slow walk with two looks round: ${at(left, 0).toFixed(2)} s at least, half ${at(left, 0.5).toFixed(1)} s; processor time to lay out a room: half ${at(cpu, 0.5).toFixed(1)} ms, 99 % ${at(cpu, 0.99).toFixed(1)} ms`);
process.exitCode = fails || front || hidden ? 1 : 0;
