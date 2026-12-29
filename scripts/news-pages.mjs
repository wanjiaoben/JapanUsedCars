// Records own identity and routing; locale dictionaries own all article copy.
export function newsPageRecords(facts, locales) {
  const ids = new Set();
  const slugs = new Set();
  return Object.values(facts.news).map(record => {
    if (!/^[a-z0-9-]+$/.test(record.slug) || !/^[a-z0-9-]+$/.test(record.id) || ids.has(record.id) || slugs.has(record.slug)) throw new Error('Invalid or duplicate news identity');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(record.date) || !record.author || !record.sourceUrl.startsWith('https://')) throw new Error('Invalid news facts');
    ids.add(record.id); slugs.add(record.slug);
    return {
      id: `news-${record.id}`, newsId: record.id, template: 'news-article.html', locales: Object.keys(locales),
      output: Object.fromEntries(Object.entries(locales).map(([code, locale]) => [code, `${locale.basePath.slice(1)}news/${record.slug}/index.html`])),
      urlPath: Object.fromEntries(Object.entries(locales).map(([code, locale]) => [code, `${locale.basePath}news/${record.slug}/`]))
    };
  });
}

export function newsLocaleKeys(facts) {
  return Object.values(facts.news).flatMap(record => [record.titleKey, record.summaryKey, ...record.bodyKeys, ...[].concat(record.related || []).map(rel => rel.labelKey)]);
}

// Answer pages: one question per page; copy lives in facts.answers per locale, and each record lists its own locales.
export function answerPageRecords(facts, locales) {
  const slugs = new Set();
  return Object.values(facts.answers || {}).map(record => {
    const codes = Object.keys(record.locales);
    if (!/^[a-z0-9-]+$/.test(record.slug) || !/^[a-z0-9-]+$/.test(record.id) || slugs.has(record.slug) || !/^\d{4}-\d{2}-\d{2}$/.test(record.date)) throw new Error('Invalid or duplicate answer identity');
    if (!codes.length || codes.some(code => !locales[code])) throw new Error('Invalid answer locales');
    slugs.add(record.slug);
    return {
      id: `answer-${record.id}`, answerId: record.id, template: 'answer-page.html', locales: codes,
      output: Object.fromEntries(codes.map(code => [code, `${locales[code].basePath.slice(1)}answers/${record.slug}/index.html`])),
      urlPath: Object.fromEntries(codes.map(code => [code, `${locales[code].basePath}answers/${record.slug}/`]))
    };
  });
}
