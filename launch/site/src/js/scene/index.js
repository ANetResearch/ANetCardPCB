// The live card: entry point of the scene chunk. main.js imports it after the first paint, when WebGL2 is there and
// the reader did not ask for less motion, and calls start(api) (README.md, "Stage areas and the scene").
// The models come through esbuild's file loader, so they get hashed names under the site's base path.
import caseUrl from '../../assets/models/case.glb';
import printUrl from '../../assets/models/print.png';
import { Stage } from './stage.js';

export async function start(api) {
  // the board (open view, Smoke) is not part of the first view: its name comes in a chunk of its own, on demand
  let board = null;
  const files = { case: caseUrl, print: printUrl, get board() { return (board ??= import('./board-url.js').then((m) => m.default)); } };
  const stage = new Stage(api, files);
  await stage.start();
  if (/[?&]debug\b/.test(location.search)) window.__anetStage = stage;   // for the tests in test/
  return stage;
}
