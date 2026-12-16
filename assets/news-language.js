/* News routing only; explicit article URLs and the purchase flow are unchanged. */
(() => {
  const url = new URL(location.href);
  const explicit = url.searchParams.get('newsLang') || url.searchParams.get('lang') || url.searchParams.get('ui');
  const pathLanguage = /^\/(ru|zh-hans|zh-hant)\//.exec(url.pathname)?.[1];
  const primary = explicit || pathLanguage || navigator.languages?.[0] || navigator.language || 'en';
  let language = 'en';
  try { language = new Intl.Locale(primary.replaceAll('_', '-')).language === 'ru' ? 'ru' : 'en'; } catch (_) {}
  const news = language === 'ru' ? '/ru/news/' : '/news/';
  document.querySelectorAll('a[href]').forEach(link => {
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin) return;
    if (link.closest('.locale-switch')) {
      target.searchParams.set('newsLang', target.pathname.startsWith('/ru/') ? 'ru' : 'en');
      link.href = target.href;
    } else if (target.pathname === '/news/' || target.pathname === '/ru/news/') {
      link.href = news + '?newsLang=' + language;
      link.textContent = language === 'ru' ? 'Новости' : 'News';
    }
  });
  if (url.pathname === '/news/' && language === 'ru') {
    location.replace('/ru/news/?newsLang=ru' + location.hash);
  }
})();
