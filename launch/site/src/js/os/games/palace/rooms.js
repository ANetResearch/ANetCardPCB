// The rooms of the palace: seven kinds, each with its own idea; a floor of 8 x 4 tiles; what lies there and where one may not step.
// Nothing but numbers and a seed. A tile is an index 0..31; signs on the floor: '.' floor, 'c' carpet, 'o' a place one falls into
// (hole, saucepan, pond, gap, the open sky), '#' something that stands in the way.
export const { floor, round, abs, min, max, sin, cos, PI } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (t) => 1 - (1 - clamp(t)) ** 3;
export const BEAT = 32;                       // steps of 1/60 s: 112.5 beats a minute
export const HALL = 0, LIBRARY = 1, KITCHEN = 2, GREENHOUSE = 3, ATTIC = 4, CELLAR = 5, OBSERVATORY = 6;
export const KINDS = 'key loaf bell letter leaf cup glasses paw shell candle ticket watch photo star'.split(' ');
// every kind of room has a tune; each right step plays the next note (a step of the five-note scale, one sign each). The observatory has the mark of the card
const TUNES = ['0235435765789a', '3235424654687a', '53565758758a8a', '035768758a8bac', '41464698698b9e', '0131343546568a', '036758bca8bcde'];
export const tune = (type, n) => parseInt(TUNES[type][n % 14], 36);

const AROUND = Array.from({ length: 32 }, (_, i) => [(i & 7) < 7 ? i + 1 : -1, i + 8, i & 7 ? i - 1 : -1, i - 8].filter((q) => q >= 0 && q < 32));
export const around = (i) => AROUND[i];
export const free = (s) => s !== 'o' && s !== '#';
// steps from a tile to every other one, over safe ground only; -1: no way there
export function reach(map, from, open = free) {
  const d = new Int8Array(32).fill(-1), q = [from];
  d[from] = 0;
  for (const at of q) for (const n of AROUND[at]) if (d[n] < 0 && open(map[n], n)) { d[n] = d[at] + 1; q.push(n); }
  return d;
}
// the shortest way from a to b, few corners: [a .. b], or null; first: the direction in which it would like to begin
export function way(map, a, b, open = free, was = 0) {
  const d = reach(map, b, (s, i) => i === a || open(s, i)), out = [a];
  if (d[a] < 0) return null;
  for (let at = a; at !== b; out.push(at)) { const on = AROUND[at].filter((n) => d[n] === d[at] - 1), n = on.includes(at + was) ? at + was : on[0]; was = n - at; at = n; }
  return out;
}
const corners = (p) => p.filter((z, i) => i > 1 && z - p[i - 1] !== p[i - 1] - p[i - 2]).length;

// how hard room n is: waves of seven, each begins easier than the last one ended. The rooms that show least have the simplest ways
export function measure(n, type) {
  const w = floor(n / 7), k = n % 7, e = min(1.6, 0.06 + 0.085 * k + 0.3 * w - 0.02 * w * k);
  return { e, steps: round(4.6 + 5.4 * e), turns: round(1.2 + 3.6 * e) - (type === ATTIC || type === OBSERVATORY ? 1 : 0), bad: round(6 + 7 * e), beats: max(2, 4.6 - 2.1 * e), wax: 1 - 0.28 * min(1, e) };
}

// ---- the floor -----------------------------------------------------------------------------------------------------------------
// The first rooms are set by hand (entered from the left; now and then the other way up): s start, t the thing, 1 where it lies before the
// cat has carried it off. Who simply presses on the thing comes to it safely in these three
const FIRST = ['...o..o. sccccc.. ..oo.t.. o.....o.', '......o. s#...t.. ......o. oo.#....', '..##..o. s.....t. .o.o1... ..#.o...'];
// a way that never touches itself, n steps long
function walk(r, s, n) {
  const p = [s];
  while (p.length <= n) {
    const at = p[p.length - 1], was = p.length > 1 ? at - p[p.length - 2] : 0;
    let best = -1, top = -1;
    for (const q of AROUND[at].filter((q) => !p.includes(q) && AROUND[q].every((z) => z === at || !p.includes(z)) && ((q & 7) || !(at & 7)))) { const v = r() + (q - at === 1 ? 0.35 : 0) + (q - at === was ? -0.12 : 0); if (v > top) { top = v; best = q; } }
    if (best < 0) return null;
    p.push(best);
  }
  return p;
}
// how many separate patches the bad places form: few are easier to keep in mind, and nicer to look at
function patches(map) {
  let n = 0; const seen = new Set();
  for (let i = 0; i < 32; i++) if (map[i] === 'o' && !seen.has(i)) { n++; reach(map, i, (s) => s === 'o').forEach((d, k) => d >= 0 && seen.add(k)); }
  return n;
}
// the tile of the last column that is nearest, for the way out
const last = (d, not) => { let e = -1; for (let k = 7; k < 32; k += 8) if (d[k] >= 0 && k !== not && (e < 0 || d[k] < d[e])) e = k; return e; };
function lay(r, row, m, solid, only) {
  let best = null, top = -99;
  for (let i = 0; i < 90 || !best; i++) {
    const p = walk(r, row * 8, m.steps + (i % 3) - 1); if (!p || p[1] < p[0] - 1) continue;
    const s = p[0], t = p[p.length - 1], map = Array(32).fill('.'), side = [];
    if ((t & 7) < 3) continue;
    // beside the way it is dangerous, first where a short cut would be; but what cannot be seen is safe: the tile behind its head at the door (no
    // way begins there), and, below, the one behind each thing that stands
    for (let k = 0; k < 32; k++) if (!p.includes(k)) { const z = AROUND[k].filter((q) => p.includes(q)).length; if (only || (z && k !== s - 8)) side.push([k, z + (z === 1 && AROUND[k].includes(s) ? -1.4 : 0) + r() * 1.5]); }
    side.sort((a, b) => b[1] - a[1]).slice(0, only ? 32 : m.bad).forEach(([k]) => { map[k] = 'o'; });
    // the way out, at the far side; where there is none the shortest one is cleared, away from the way that came
    const off = (z, k) => !p.includes(k);
    let d = reach(map, t), e = last(d, t);
    if (e < 0) {
      if ((t & 7) === 7) e = t; else { e = last(d = reach(map, t, off)); if (e < 0) continue; for (const k of way(map, t, e, off)) map[k] = '.'; }
    }
    // some of it only stands in the way
    for (let k = 0, n = solid; k < side.length && n > 0; k++) { const z = side[(k * 5 + i) % side.length][0]; if (map[z] === 'o' && map[z - 8] !== 'o' && ![s, t, e].includes(z - 8) && (z < 4 || z > 7)) { map[z] = '#'; n--; } }
    const w = way(map, s, t), v = w.length - abs(corners(w) - m.turns) * 1.2 - patches(map) * 0.55 - abs(w.length - 1 - m.steps) * 1.5 - d[e] * 0.35 + r() * 0.5;
    if (v > top) { top = v; best = { map, s, t, e }; }
  }
  return best;
}

// side: 0 entered from the left, 1 from the right; row: where the door is
export function makeRoom(r, { type, n, side, row, kind }) {
  const m = measure(n, type);
  let q;
  if (n < 3) {
    const rows = FIRST[type].split(' '), map = [...(row > 1 ? rows.reverse() : rows).join('')], at = (c) => { const i = map.indexOf(c); if (i >= 0) map[i] = '.'; return i; };
    q = { map, s: at('s'), t: at('t'), first: at('1') }; q.e = last(reach(map, q.t));
  } else q = { ...lay(r, row, m, [0, 4, 2, 0, 0, 3, 0][type], type === OBSERVATORY), first: -1 };
  if (type === KITCHEN && q.first < 0) {                                          // where the thing lies before the cat has it: a few steps from there
    const c = []; reach(q.map, q.t).forEach((d, i) => d > 1 && d < 5 && i !== q.s && i !== q.e && q.map[i + 8] !== '#' && c.push(i));
    if (c.length) q.first = c[floor(r() * c.length)];
  }
  if (side) { for (const k of ['s', 't', 'e', 'first']) if (q[k] >= 0) q[k] ^= 7; q.map = q.map.map((_, i, a) => a[i ^ 7]); }
  const path = way(q.map, q.s, q.t), catWay = q.first >= 0 ? way(q.map, q.first, q.t) : null, len = path.length - 1, b = m.beats * BEAT;
  // later halls: the carpet lies on a piece of the way, the longest straight one
  if (type === HALL && n) { let a = 0, z = 0; for (let i = 0; i < len;) { let j = i + 1; while (j < len && path[j + 1] - path[j] === path[i + 1] - path[i]) j++; if (j - i > z - a) { a = i; z = j; } i = j; } for (; a <= z; a++) q.map[path[a]] = 'c'; }
  // how long the light stays, in steps: pace is the time for one tile where it goes along the way
  const pace = type === LIBRARY ? max(11, round(18 - 5 * m.e)) : type === OBSERVATORY ? 16 : 0;
  return {
    ...q, type, n, side, kind, path, catWay, pace, cell: null, known: false,
    flowers: type === GREENHOUSE ? path.filter((_, i) => i % 3 === 2 && i < len) : [],
    light: round([b, len * pace + BEAT, b, b + BEAT, 2.2 * BEAT, round(m.beats + 1) * BEAT, len * pace + b * 0.55][type]),
    wax: round((330 + (len + (catWay ? catWay.length : 0)) * 58) * m.wax * (type === ATTIC ? 1.35 : 1)),
  };
}

// What one sees of a tile while the room shows itself (s: steps since the light went on). The picture is finer than this; the player that
// plays by itself knows no more than what is said here
export function shows(q, i, s) {
  if (q.echo) return flicker(s);
  const c = (i & 7) * 18 + 17, k = q.pace && min(q.path.length - 1, floor(s / q.pace)), z = q.path[k];
  return [s > 4, abs((z & 7) - (i & 7)) + abs((z >> 3) - (i >> 3)) < 2, s > 8 && (q.side ? 160 - c : c) > shut(q, s), s > 14 && c - 8 > cloud(q, s), flash(s) > 0, abs(c - swing(q, s)) < 34, q.path.slice(0, k + 1).includes(i)][q.type];
}
// the greenhouse: how far the shadow of the cloud has come; the kitchen: how far the door of the refrigerator has closed (pixels)
export const cloud = (q, s) => -20 + max(0, (s - q.light * 0.45) / (q.light * 0.5)) * 190;
export const shut = (q, s) => -10 + max(0, (s - q.light * 0.5) / (q.light * 0.45)) * 180;
// the cellar: where the lamp hangs that swings, two beats there and two back
export const swing = (q, s) => 80 + cos(s / BEAT * PI / 2) * 62 * (1 - 0.25 * min(1, s / q.light));
// the attic: brightness of the lightning 0..3, a double stroke every four beats
export const flash = (s) => '000000003333300033333322222111111'[s % (4 * BEAT)] | 0;

// a room one knows already: its lamp only flickers
export const flicker = (s) => s > 3 && s < 20 && (s < 8 || s > 11);

// ---- the plan ------------------------------------------------------------------------------------------------------------------
// six columns, floors -1 (cellar) to 3. A new room finds its place by its kind: cellars lie below, greenhouses outside, attics and
// observatories on top, and nothing is built above those. null: the palace has no room for one more of this kind
export const WIDE = 6;
export function place(r, rooms, type, from) {
  let best = null, score = -35;
  for (let c = 0; c < WIDE; c++) for (let f = -1; f < 4; f++) {
    const at = (c, f) => rooms.some((q) => q.cell[0] === c && q.cell[1] === f), col = rooms.filter((q) => q.cell[0] === c), t = max(-1, ...col.map((q) => q.cell[1]));
    if (at(c, f)) continue;
    const beside = at(c - 1, f) || at(c + 1, f); let v = r() * 1.2 - abs(c - 2.5) * 0.16;
    if (type === CELLAR) v += (f < 0 ? 0 : -20) + (at(c, 0) ? 0 : -2) + (beside ? 1 : 0);
    else if (f < 0) v -= 40;
    else if (col.some((q) => q.type >= GREENHOUSE && q.type !== CELLAR)) v -= 30;
    else if (type === ATTIC || type === OBSERVATORY) v += (f === t + 1 + (type === OBSERVATORY && t === 0 ? 1 : 0) ? 0 : -12) + (f < 1 ? -10 : 0) + f * (type === ATTIC ? -0.3 : 1.1);
    else if (type === GREENHOUSE) v += (f > 0 ? -6 - f : 0) + abs(c - 2.5) * 0.3 + (beside ? 0 : -3);
    else v -= (f !== t + 1 || f > 2 ? 12 : 0) + (beside || f ? 0 : 3) + f * 0.35;
    if (f === from.cell[1]) v += (c > from.cell[0]) === !from.side ? 0.5 : -0.6;
    if (v > score) { score = v; best = [c, f]; }
  }
  return best;
}
