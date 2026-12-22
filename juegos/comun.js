/* Lo que comparten los juegos: el tema, el idioma y el movimiento que elegiste en el sitio, y la barra para volver.
   Va en el <head>, antes de pintar. Con ?theme=, ?lang= y ?motion= se fuerza una opción. */
(() => {
  const d = document.documentElement, q = new URLSearchParams(location.search); let s = {}; try { s = JSON.parse(localStorage.getItem('jj-prefs') || '{}'); } catch (e) { /* sin almacenamiento: lo de siempre */ }
  const O = window.Opciones = { theme: q.get('theme') || s.theme || 'dark', lang: q.get('lang') || s.lang || ((navigator.language || 'es').slice(0, 2) === 'en' ? 'en' : 'es'), motion: q.get('motion') || s.motion || null };
  d.dataset.theme = O.theme === 'light' ? 'light' : 'dark'; d.dataset.lang = d.lang = O.lang === 'en' ? 'en' : 'es';
  const barra = () => { const en = d.dataset.lang === 'en'; document.querySelectorAll('.barra [data-en]').forEach(n => { n.dataset.es ??= n.textContent; n.textContent = en ? n.dataset.en : n.dataset.es; }); document.querySelectorAll('.barra [data-en-aria]').forEach(n => { n.dataset.esAria ??= n.getAttribute('aria-label'); n.setAttribute('aria-label', en ? n.dataset.enAria : n.dataset.esAria); }); };
  addEventListener('DOMContentLoaded', () => { barra(); new MutationObserver(barra).observe(d, { attributes: true, attributeFilter: ['data-lang'] }); });
})();
