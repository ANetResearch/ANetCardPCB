// Inlined into <head>. Marks that scripts run and whether the reader asked for less motion.
// main.js decides later whether the live card can start (WebGL2, then after the first paint).
(function () {
  var d = document.documentElement;
  d.className = d.className.replace('no-js', 'js');
  var still = false;
  try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* old browser */ }
  if (/[?&]poster\b/.test(location.search)) still = true;
  d.setAttribute('data-mode', still ? 'poster' : 'live');
  window.ANET = { mode: still ? 'poster' : 'live', still: still, t0: Date.now() };
})();
