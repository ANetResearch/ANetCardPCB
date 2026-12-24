// Demo page of the life card maker: the language switch. The element itself needs nothing but its lang attribute.
const maker = document.querySelector('life-card-maker');
const TITLE = { zh: '人生卡片 · ANet Card', en: 'Life cards · ANet Card' };
function set(lang) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  document.title = TITLE[lang];
  maker.setAttribute('lang', lang);
  for (const b of document.querySelectorAll('nav [data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
  for (const p of document.querySelectorAll('footer [data-zh]')) {
    const t = p.dataset[lang], i = t.indexOf('fonts/OFL.txt');
    p.textContent = '';
    if (i < 0) { p.textContent = t; continue; }
    const a = document.createElement('a'); a.href = 'fonts/OFL.txt'; a.textContent = 'fonts/OFL.txt';
    p.append(t.slice(0, i), a, t.slice(i + 13));
  }
}
for (const b of document.querySelectorAll('nav [data-lang]')) b.addEventListener('click', () => set(b.dataset.lang));
set(new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'zh');
