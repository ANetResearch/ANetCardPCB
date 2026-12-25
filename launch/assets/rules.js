// Rules and downloads: plain pages; the contents beside them lead to a part (#rules/paid, #downloads/pictures).
import { $, goTo } from './base.js?v=80a1e72e';
export function show(sub, p, how) {
  const to = sub && $(`#${location.hash.slice(1).split('/')[0]}-${CSS.escape(sub)}`);
  if (to && !how?.back) goTo(to);
}
