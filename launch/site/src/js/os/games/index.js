// The games of the card, in the order of a day: morning, noon, dusk, night. A game is loaded when its cartridge is chosen; what a game has
// to be is written in ../../../README.md ("Games"). hour: the light over the shelf while it is the chosen one (../game/light.js, 0..1);
// name: its place among the spoken names (a11y.os.games in the copy). The shelf stands with two, three or four of them: to leave a game out,
// take out its line, and nothing else.
export const GAMES = [
  { id: 'small', hour: 0.2, name: 0, load: () => import('../game/index.js') },
  { id: 'run', hour: 0.42, name: 1, load: () => import('./run/index.js') },
  { id: 'quiet', hour: 0.86, name: 2, load: () => import('./quiet/index.js') },
  { id: 'palace', hour: 1, name: 3, load: () => import('./palace/index.js') },
];
export { Arcade } from './arcade.js';
