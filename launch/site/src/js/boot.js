// Inlined into <head>. Marks that scripts run, whether the reader asked for less motion (still: nothing moves by itself, the live card
// answers all the same), and whether the page keeps its pictures (?poster, for tests). And a language chosen once goes before that of the browser.
// main.js decides later whether the live card can start (WebGL2, then after the first paint).
(function () {
  var d = document.documentElement, home = d.getAttribute('data-home'), led = location.href.split('#')[0].slice(-1) === '?', kept;
  // At the bare address nobody asked for this language: the server leads on by the language of the browser and marks that with an empty query ("/zh/?").
  // The language that the reader once chose in the list (ui/languages.js keeps it) goes before. data-home: the bare address and the languages there are
  if (home) {
    home = home.split(' ');
    if (led || location.pathname === home[0]) {
      try { kept = localStorage.getItem('language'); } catch (e) { /* no storage */ }
      if (kept && kept !== d.lang.slice(0, 2) && home.indexOf(kept) > 0) { location.replace(home[0] + kept + '/' + location.search + location.hash); return; }
      if (led) history.replaceState(null, '', location.pathname + location.hash);
    }
  }
  d.className = d.className.replace('no-js', 'js');
  var still = false;
  try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* old browser */ }
  var poster = /[?&]poster\b/.test(location.search);
  d.setAttribute('data-mode', poster ? 'poster' : 'live');
  window.ANET = { mode: poster ? 'poster' : 'live', still: still || poster, poster: poster, t0: Date.now() };
})();
