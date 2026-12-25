// The live card: entry point of the scene chunk. main.js imports it after the first paint, when WebGL2 is there, and calls
// start(api) (README.md, "Stage areas and the scene").
// The models come through esbuild's file loader, so they get hashed names under the site's base path.
import caseUrl from '../../assets/models/case.glb';
import printUrl from '../../assets/models/print.png';
import { Stage } from './stage.js';

const AGAIN = 2;                             // so often the card comes back after the browser has taken its context away, or a file did not come

export async function start(api) {
  // the board (open view, Smoke) and the prints of the looks are not part of the first view: their names come in chunks of their own, on demand
  let board = null, left = AGAIN;
  const files = { case: caseUrl, print: printUrl, look: (name) => import('./look-urls.js').then((m) => m.default[name]), get board() { return (board ??= import('./board-url.js').then((m) => m.default, (e) => { board = null; throw e; })); } };
  const begin = async () => {
    const stage = new Stage(api, files, { onLost });
    try { await stage.start(); } catch (e) { stage.fail(e); throw e; }
    if (/[?&]debug\b/.test(location.search)) window.__anetStage = stage;   // for the tests in test/
    return stage;
  };
  // A phone takes the context from a page in the background, a driver starts anew: the posters stand at once (stage.js, fail), and
  // the card comes back a little later, when somebody looks at the page
  function onLost(wait = 1800) {
    if (left-- <= 0) return;
    const go = () => { if (document.hidden) { document.addEventListener('visibilitychange', () => setTimeout(go, 600), { once: true }); return; } begin().catch((e) => { console.warn('the scene did not come back', e); api.fail(); }); };
    setTimeout(go, wait);
  }
  return begin().catch((e) => { if (!/WebGL2|#stage/.test(e.message)) onLost(9000); throw e; });         // the line broke while the model was on its way
}
