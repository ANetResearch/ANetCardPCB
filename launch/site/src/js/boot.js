// Inlined into <head>. Marks that scripts run, whether the reader asked for less motion (still: nothing moves by itself, the live card
// answers all the same), and whether the page keeps its pictures (?poster, for tests).
// main.js decides later whether the live card can start (WebGL2, then after the first paint).
(function () {
  var d = document.documentElement;
  d.className = d.className.replace('no-js', 'js');
  var still = false;
  try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* old browser */ }
  var poster = /[?&]poster\b/.test(location.search);
  d.setAttribute('data-mode', poster ? 'poster' : 'live');
  window.ANET = { mode: poster ? 'poster' : 'live', still: still || poster, poster: poster, t0: Date.now() };
})();
