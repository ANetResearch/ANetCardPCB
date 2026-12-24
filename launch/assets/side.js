// Runs before the first paint: which side of the tape an address belongs to, and the size of one pixel of the pixel font.
(() => {
  const h = document.documentElement, tools = ['plan', 'calendar', 'copy', 'rules', 'downloads'];
  h.classList.add('js');
  const id = decodeURIComponent(location.hash.slice(1)).split(/[/?]/)[0];
  if (tools.includes(id)) { h.dataset.side = 'b'; h.dataset.tool = id; } else { h.dataset.side = 'a'; h.dataset.tool = 'plan'; }
  const grid = () => { const d = window.devicePixelRatio || 1; for (const [n, k] of [['1', 1], ['2', 2], ['3', 3], ['s', 1.5]]) h.style.setProperty('--px' + n, Math.max(1, Math.round(k * d)) / d + 'px'); };
  grid(); addEventListener('resize', grid);
})();
