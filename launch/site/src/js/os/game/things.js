// The small things, like stickers: a white edge, so that each is seen on every ground, by day and by night.
import { mix } from './pen.js';

export const INKS = { W: 0xfbf9f6, k: 0x1c1b1f, b: 0x8d3751, r: 0xe93024, c: 0xd9a77c, d: 0xa66f4e, s: 0x8b8885, l: 0xe8e5e2, g: 0xc9c3c7, f: 0xf6c98a };
export const THINGS = {
  loaf: [
    '...WWWWWWWW...',
    '.WWccccccccWW.',
    '.WcWccWccWccW.',
    'WccWccWccWcccW',
    'WcWccWccWccccW',
    'WccccccccccccW',
    'WdccccccccccdW',
    '.WddddddddddW.',
    '..WWWWWWWWWW..'],
  ticket: [
    '..WWWWWWWWWW..',
    '.WbbbbbbbWbbW.',
    'WbbWWWWbbbbbbW',
    '.WbbbbbbbWbbW.',
    '.WbWWbWbbbbbW.',
    'WbbbbbbbbWbbbW',
    '.WbbbbbbbbbbW.',
    '..WWWWWWWWWW..'],
  bell: [
    '...WWWWW......',
    '.WWsssssWW....',
    '.WslssssskW...',
    'WslsssssskkW..',
    'WslsssssskkWW.',
    'WssssssssskkWW',
    'WkkkkkkkkkkkkkW',
    '.WWWkkkWWWWkkkW',
    '...WkkkW..WWWW.',
    '...WWWWW.......'],
  paw: [
    '...WW...WW...',
    '..WkkW.WkkW..',
    '.WWkkWWWkkWW.',
    'WkkWWkkkWWkkW',
    'WkkWkkkkkWkkW',
    '.WWkkkkkkkWW.',
    '..WkkkkkkkW..',
    '..WkkkWkkkW..',
    '...WWW.WWW...'],
  cup: [
    '.WWWWWWWWWW...',
    'WkkkkkkkkkkWW.',
    'WbbbbbbbbbbbbW',
    'WbWbbbbbbbWWbW',
    'WbWbbbbbbbWWbW',
    'WbbbbbbbbbbbbW',
    '.WbbbbbbbbWWW.',
    '..WbbbbbbW....',
    '..WWWWWWWW....'],
  candle: [
    '.....W.....',
    '....WfW....',
    '...WfrfW...',
    '...WfrfW...',
    '....WkW....',
    '..WWlllWW..',
    '..WlllggW..',
    '..WlllggW..',
    '.WWlllggWW.',
    'WsssssssssW',
    '.WsssssssW.',
    '..WWWWWWW..'],
  leaf: [
    '.......WWWWWW',
    '.....WWrrrrbW',
    '...WWrrrrrbrW',
    '..WrrbrrrbrrW',
    '..WrrbrrbrrrW',
    '.WrrrrbbrrrW.',
    '.WrrrrbbbbrW.',
    '.WrrrbrrrrW..',
    '.WWrbrrrWW...',
    '.WWbWWWW.....',
    'WbbW.........',
    '.WW..........'],
};
export function thing(p, kind, x, y, { fade = 0, ground = 0 } = {}) {
  const a = THINGS[kind];
  const inks = fade ? Object.fromEntries(Object.entries(INKS).map(([k, c]) => [k, mix(c, ground, fade)])) : INKS;
  p.art(a, x - (a[0].length >> 1), y - (a.length >> 1), inks);
}

// figures of the counter, 4 x 6
const FIG = ['.##.#..##..##..##..#.##.', '..#..##...#...#...#..###', '.##.#..#...#..#..#..####', '###....#.##....##..#.##.', '...#..##.#.#####...#...#', '#####...###....##..#.##.', '.##.#...###.#..##..#.##.', '####...#..#..#...#...#..', '.##.#..#.##.#..##..#.##.', '.##.#..##..#.###...#.##.'];
export function number(p, n, x, y, ink, edge) {
  const s = String(n);
  for (const pass of [0, 1]) [...s].forEach((ch, i) => {
    const f = FIG[+ch];
    for (let j = 0; j < 24; j++) if (f[j] === '#') { const u = x + i * 5 + (j & 3), v = y + (j >> 2); if (pass) p.dot(u, v, ink); else p.rect(u - 1, v - 1, 3, 3, edge); }
  });
  return s.length * 5 - 1;
}
