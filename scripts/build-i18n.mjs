import fs from 'node:fs';
import path from 'node:path';
import facts from '../i18n/facts.mjs';
import registry from '../i18n/registry.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const locales = Object.fromEntries(await Promise.all(Object.keys(registry.locales).map(async (locale) => {
  const mod = await import(`../i18n/locales/${locale}.mjs`);
  return [locale, mod.default];
})));
const tokenPattern = /{{(text|attr|json|js|fact|factAttr|factJson|factJs|options):([A-Za-z0-9_.-]+)}}/g;
const vehicleTokenPattern = /{{vehicles}}/g;

function read(file) { return fs.readFileSync(path.join(root, file), 'utf8'); }
function write(file, body) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, body);
}
function lookup(obj, dotted) {
  return dotted.split('.').reduce((node, part) => (node && Object.prototype.hasOwnProperty.call(node, part) ? node[part] : undefined), obj);
}
function requireLocale(locale, key) {
  const value = locales[locale]?.[key];
  if (typeof value !== 'string') throw new Error(`Missing ${locale} translation: ${key}`);
  if (value.trim() === '') throw new Error(`Empty ${locale} translation: ${key}`);
  return value;
}
function requireFact(key) {
  const value = lookup(facts, key);
  if (value === undefined || value === null) throw new Error(`Missing fact: ${key}`);
  if (typeof value === 'object') throw new Error(`Fact token resolved to object: ${key}`);
  return String(value);
}
function escapeHtml(value) {
  return String(value).replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
}
function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}
function escapeJsonInner(value) {
  return JSON.stringify(String(value)).slice(1, -1);
}
function escapeJsInner(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/<\/script/gi, '<\\/script');
}
function countryKey(name) {
  return `countries.${name.replace(/[^A-Za-z0-9]+/g, '.').replace(/^\.|\.$/g, '')}`;
}
function renderOptions(kind, locale) {
  if (kind === 'countries') {
    const lines = [
      '<option value="">' + escapeHtml(requireLocale(locale, 'form.country.placeholder')) + '</option>',
      '<option value="Japan (Okinawa Local)">' + escapeHtml(requireLocale(locale, 'form.country.japanLocal')) + '</option>',
    ];
    for (const group of facts.countryGroups) {
      lines.push(`<optgroup label="${escapeAttr(requireLocale(locale, group.labelKey))}">`);
      for (const country of group.countries) {
        const value = country === 'United States' ? 'USA' : country;
        lines.push(`<option value="${escapeAttr(value)}">${escapeHtml(requireLocale(locale, countryKey(country)))}</option>`);
      }
      lines.push('</optgroup>');
    }
    lines.push('<option value="Other">' + escapeHtml(requireLocale(locale, 'form.country.other')) + '</option>');
    return lines.join('\n                  ');
  }
  if (kind === 'purposes') {
    return [
      '<option value="">' + escapeHtml(requireLocale(locale, 'form.purpose.placeholder')) + '</option>',
      ...facts.form.purposes.map((purpose) => `<option value="${escapeAttr(purpose.value)}">${escapeHtml(requireLocale(locale, purpose.labelKey))}</option>`),
    ].join('\n                  ');
  }
  throw new Error(`Unknown options token: ${kind}`);
}
function renderVehicleMedia(vehicle) {
  if (!vehicle.media || typeof vehicle.media !== 'object') throw new Error(`Vehicle ${vehicle.id} missing media`);
  if (vehicle.media.type === 'emoji') return escapeHtml(vehicle.media.value);
  if (vehicle.media.type === 'image') {
    const imagePath = String(vehicle.media.value || '');
    if (!imagePath || !fs.existsSync(path.join(root, imagePath))) throw new Error(`Vehicle ${vehicle.id} image not found: ${imagePath}`);
    return `<img src="${escapeAttr(imagePath)}" alt="${escapeAttr(vehicle.brand + ' ' + vehicle.model)}">`;
  }
  throw new Error(`Vehicle ${vehicle.id} has unsupported media type: ${vehicle.media.type}`);
}
function validateVehicle(vehicle, seenIds) {
  for (const field of ['id', 'brand', 'model', 'categoryKey']) {
    if (typeof vehicle[field] !== 'string' || vehicle[field].trim() === '') throw new Error(`Vehicle missing ${field}`);
  }
  for (const forbidden of ['year', 'mileage', 'colorKey', 'statusKey']) {
    if (Object.prototype.hasOwnProperty.call(vehicle, forbidden)) throw new Error(`Example vehicle ${vehicle.id} must not define ${forbidden}`);
  }
  if (seenIds.has(vehicle.id)) throw new Error(`Duplicate vehicle id: ${vehicle.id}`);
  seenIds.add(vehicle.id);
  for (const locale of Object.keys(locales)) {
    requireLocale(locale, vehicle.categoryKey);
    requireLocale(locale, 'vehicle.cta.sourceModel');
  }
}
function renderVehicles(locale) {
  const seenIds = new Set();
  return Object.values(facts.vehicles).map((vehicle) => {
    validateVehicle(vehicle, seenIds);
    return `<article class="vehicle-card">
      <div class="vehicle-img">${renderVehicleMedia(vehicle)}</div>
      <div class="vehicle-body">
        <div class="vehicle-make">${escapeHtml(vehicle.brand)}</div>
        <h3 class="vehicle-name">${escapeHtml(vehicle.model)}</h3>
        <p class="vehicle-category">${escapeHtml(requireLocale(locale, vehicle.categoryKey))}</p>
        <a class="vehicle-status" href="#contact">${escapeHtml(requireLocale(locale, 'vehicle.cta.sourceModel'))}</a>
      </div>
    </article>`;
  }).join('\n    ');
}
function pageLocales(page) {
  return page.locales || Object.keys(registry.locales);
}
function pageHtmlLang(page, locale) {
  return page.htmlLang?.[locale] || registry.locales[locale].htmlLang;
}
function pageHreflang(page, locale) {
  return page.hreflang?.[locale] || locale;
}
function pageOgLocale(page, locale) {
  return page.ogLocale?.[locale] || registry.locales[locale].ogLocale;
}
function resolveToken(type, key, locale) {
  if (type === 'options') return renderOptions(key, locale);
  const isFact = type.startsWith('fact');
  const value = isFact ? requireFact(key) : requireLocale(locale, key);
  if (type === 'text' || type === 'fact') return escapeHtml(value);
  if (type === 'attr' || type === 'factAttr') return escapeAttr(value);
  if (type === 'json' || type === 'factJson') return escapeJsonInner(value);
  if (type === 'js' || type === 'factJs') return escapeJsInner(value);
  throw new Error(`Unknown token context: ${type}`);
}
function absolutize(locale, page) {
  return facts.site.url + page.urlPath[locale];
}
function injectAlternates(html, locale, page) {
  const canonical = `<link rel="canonical" href="${absolutize(locale, page)}">`;
  const localesForPage = pageLocales(page);
  const alternates = localesForPage.length > 1
    ? localesForPage.map((code) => `<link rel="alternate" hreflang="${pageHreflang(page, code)}" href="${absolutize(code, page)}">`).join('\n  ')
    : '';
  const defaultLocale = localesForPage.includes(registry.sourceLocale) ? registry.sourceLocale : localesForPage[0];
  const xDefault = localesForPage.length > 1
    ? `<link rel="alternate" hreflang="x-default" href="${absolutize(defaultLocale, page)}">`
    : '';
  const alternateBlock = localesForPage.length > 1 ? `\n  ${alternates}\n  ${xDefault}` : '';
  return html
    .replace(/<meta property="og:url" content="[^"]+">/, `<meta property="og:url" content="${absolutize(locale, page)}">\n  <meta property="og:image" content="${facts.site.url}/assets/og-image.jpg">\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">\n  <meta name="twitter:card" content="summary_large_image">\n  <meta name="twitter:image" content="${facts.site.url}/assets/og-image.jpg">`)
    .replace(/<link rel="canonical" href="[^"]+">/, canonical)
    .replace(/(?:\n\s*<link rel="alternate" hreflang="[^"]+" href="[^"]+">)+/, alternateBlock);
}
function injectJsonLdLocale(html, locale, page) {
  return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (_, body) => {
    const schema = JSON.parse(body);
    schema.inLanguage = pageHreflang(page, locale);
    if (schema['@id']) {
      const hash = new URL(schema['@id']).hash;
      schema['@id'] = `${absolutize(locale, page)}${hash}`;
    }
    return `<script type="application/ld+json">\n  ${JSON.stringify(schema, null, 2).replace(/\n/g, '\n  ')}\n  </script>`;
  });
}
function injectLocale(html, locale, page) {
  const localeInfo = registry.locales[locale];
  return html
    .replace(/<html lang="[^"]+">/, `<html lang="${pageHtmlLang(page, locale)}">`)
    .replace(/<meta property="og:locale" content="[^"]+">/, `<meta property="og:locale" content="${pageOgLocale(page, locale)}">`);
}
function localizeLinks(html, locale) {
  if (locale === registry.sourceLocale) return html;
  let output = html;
  const sourceLocale = registry.sourceLocale;
  const pagesBySourcePath = [...registry.pages].sort((a, b) => b.urlPath[sourceLocale].length - a.urlPath[sourceLocale].length);
  for (const registeredPage of pagesBySourcePath) {
    const sourcePath = registeredPage.urlPath[sourceLocale];
    const localePath = registeredPage.urlPath[locale];
    if (!sourcePath || !localePath) continue;
    output = output.replaceAll(`href="${sourcePath}"`, `href="${localePath}"`);
    output = output.replaceAll(`href="${sourcePath}#`, `href="${localePath}#`);
  }
  return output;
}
function injectLanguageSwitch(html, locale, page) {
  const localesForPage = pageLocales(page);
  if (localesForPage.length < 2) return html;
  const label = escapeAttr(requireLocale(locale, 'languageSwitch.aria'));
  const controls = localesForPage.map((code) => {
    const localeInfo = registry.locales[code];
    const labelText = escapeHtml(localeInfo.label);
    return code === locale
      ? `<span class="active" aria-current="page">${labelText}</span>`
      : `<a href="${escapeAttr(page.urlPath[code])}">${labelText}</a>`;
  });
  const markup = `<span class="locale-switch" aria-label="${label}">${controls.join('<span aria-hidden="true">/</span>')}</span>`;
  if (html.includes('class="locale-switch"')) {
    return html.replace(/<span class="locale-switch"[^\n]*<\/span>/, markup);
  }
  return html.replace(/(<nav class="nav-links"[\s\S]*?<\/nav>)/, `$1\n        ${markup}`);
}
function injectFooterUrl(html, locale, page) {
  const marker = `${facts.site.host}${page.urlPath[locale]} · v2026.06.14`;
  return html.replace(new RegExp(`${facts.site.host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^<]*· v2026\\.06\\.14`), marker);
}
function injectContactDock(html, locale, page) {
  // Floating email + WhatsApp entry on every page (the two supported contact channels).
  const dock = page.dock || {};
  const aria = dock.aria || requireLocale(locale, 'dock.aria');
  const emailLabel = dock.emailLabel || requireLocale(locale, 'dock.email.label');
  const prefill = dock.whatsappPrefill || requireLocale(locale, 'dock.whatsapp.prefill');
  const whatsappHref = `${facts.contact.whatsappUrl}?text=${encodeURIComponent(prefill)}`;
  const markup = `<style>
  .contact-dock { position: fixed; right: max(12px, env(safe-area-inset-right)); bottom: max(12px, env(safe-area-inset-bottom)); z-index: 2147482000; display: flex; flex-direction: column; gap: 8px; align-items: flex-end; }
  .contact-dock a { display: inline-block; padding: 11px 16px; border-radius: 999px; font: 600 14px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; letter-spacing: 0; text-decoration: none; box-shadow: 0 6px 18px rgba(10, 22, 40, 0.28); }
  .contact-dock .dock-whatsapp { background: #128c4a; color: #fff; }
  .contact-dock .dock-email { background: #0a1628; color: #f4e9d0; border: 1px solid rgba(244, 233, 208, 0.35); }
  @media print { .contact-dock { display: none; } }
  </style>
  <div class="contact-dock" role="complementary" aria-label="${escapeAttr(aria)}">
    <a class="dock-whatsapp" href="${escapeAttr(whatsappHref)}" target="_blank" rel="noopener">WhatsApp</a>
    <a class="dock-email" href="mailto:${escapeAttr(facts.contact.email)}">${escapeHtml(emailLabel)}</a>
  </div>
`;
  if (!html.includes('</body>')) throw new Error('Missing </body> for contact dock');
  return html.replace('</body>', `${markup}</body>`);
}
function applyOmitBlocks(html, locale) {
  // A locale may drop marked template fragments (registry.locales[x].omit); other locales keep them without markers.
  const omit = new Set(registry.locales[locale].omit || []);
  return html.replace(/<!--omit:([A-Za-z0-9]+)-->([\s\S]*?)<!--\/omit:\1-->/g, (_, name, body) => (omit.has(name) ? '' : body));
}
function renderPage(page, locale) {
  let html = applyOmitBlocks(read(`src/templates/${page.template}`), locale);
  html = html.replace(/{{news:([A-Za-z]+)}}/g, (_, kind) => renderNews(kind, locale, page));
  html = html.replace(/{{answer:([A-Za-z]+)}}/g, (_, kind) => renderAnswer(kind, locale, page));
  html = html.replace(vehicleTokenPattern, () => renderVehicles(locale));
  html = html.replace(tokenPattern, (_, type, key) => resolveToken(type, key, locale));
  if (/{{[^}]+}}/.test(html)) throw new Error(`Residual token in ${page.template} for ${locale}`);
  html = injectLocale(html, locale, page);
  html = injectAlternates(html, locale, page);
  html = injectJsonLdLocale(html, locale, page);
  html = localizeLinks(html, locale);
  html = injectLanguageSwitch(html, locale, page);
  html = injectFooterUrl(html, locale, page);
  html = injectContactDock(html, locale, page);
  write(page.output[locale], html);
}
function renderSitemap() {
  const previous = fs.existsSync(path.join(root, 'sitemap.xml')) ? read('sitemap.xml') : '';
  if (previous && !previous.includes('</urlset>')) throw new Error('Invalid existing sitemap');
  const urls = registry.pages.flatMap((page) => pageLocales(page).map((locale) => {
    const loc = absolutize(locale, page);
    const localesForPage = pageLocales(page);
    if (localesForPage.length === 1) return `  <url>\n    <loc>${loc}</loc>\n  </url>`;
    const links = localesForPage.map((code) => `    <xhtml:link rel="alternate" hreflang="${pageHreflang(page, code)}" href="${absolutize(code, page)}" />`).join('\n');
    const defaultLocale = localesForPage.includes(registry.sourceLocale) ? registry.sourceLocale : localesForPage[0];
    const xDefault = `    <xhtml:link rel="alternate" hreflang="x-default" href="${absolutize(defaultLocale, page)}" />`;
    return `  <url>\n    <loc>${loc}</loc>\n${links}\n${xDefault}\n  </url>`;
  }));
  // Keep existing article and other reviewed URLs outside the native page registry.
  const retainedUrls = [];
  const generatedLocations = new Set(urls.map(block => /<loc>([^<]+)<\/loc>/.exec(block)?.[1]));
  for (const block of previous.match(/<url(?:\s[^>]*)?>[\s\S]*?<\/url>/g) || []) {
    const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1];
    if (loc && !generatedLocations.has(loc)) { retainedUrls.push(block); generatedLocations.add(loc); }
  }
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n${retainedUrls.join('')}</urlset>\n`);
}
function renderLlms() {
  const template = read('src/templates/llms.txt').replace('{{news:llms}}', renderNews('llms', registry.sourceLocale));
  const body = template.replace(tokenPattern, (_, type, key) => resolveToken(type, key, registry.sourceLocale));
  if (/{{[^}]+}}/.test(body)) throw new Error('Residual token in llms.txt');
  write('llms.txt', body);
}

function renderAnswer(kind, locale, page) {
  const record = facts.answers[page.answerId];
  const copy = record?.locales?.[locale];
  const ui = facts.answersUi[locale];
  if (!copy || !ui) throw new Error(`Missing answer copy: ${page.answerId} ${locale}`);
  for (const field of ['title', 'answer', 'next']) if (typeof copy[field] !== 'string' || !copy[field].trim()) throw new Error(`Empty answer field ${field}: ${page.answerId} ${locale}`);
  if (kind === 'title') return escapeHtml(copy.title);
  if (kind === 'titleAttr') return escapeAttr(copy.title);
  if (kind === 'summaryAttr') return escapeAttr(copy.answer);
  if (kind === 'schema') return `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'FAQPage',mainEntity:[{'@type':'Question',name:copy.title,acceptedAnswer:{'@type':'Answer',text:copy.answer}}],dateModified:record.date}).replace(/</g,'\\u003c')}</script>`;
  if (kind === 'article') {
    const pagePath = path => registry.pages.find(item => item.urlPath[registry.sourceLocale] === path)?.urlPath[locale] || path;
    const list = copy.list ? `<p>${escapeHtml(copy.listTitle)}</p><ul class="answer-list">${copy.list.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '';
    const links = (record.links || []).map(link => `<li><a href="${escapeAttr(pagePath(link.path))}">${escapeHtml(link.label[locale])}</a></li>`).join('');
    return `<article class="news-article answer-page" data-answer-id="${escapeAttr(record.id)}"><h1>${escapeHtml(copy.title)}</h1><p class="lead answer-lead">${escapeHtml(copy.answer)}</p>${list}${(copy.paragraphs || []).map(text => `<p>${escapeHtml(text)}</p>`).join('\n')}<p class="news-meta">${escapeHtml(ui.updated)} <time datetime="${record.date}">${record.date}</time></p><p>${escapeHtml(copy.next)}</p><p class="answer-contact">${escapeHtml(ui.contact)} WhatsApp <a href="${escapeAttr(facts.contact.whatsappUrl)}">${escapeHtml(facts.contact.phoneDisplay)}</a> · ${escapeHtml(ui.email)} <a href="mailto:${escapeAttr(facts.contact.email)}">${escapeHtml(facts.contact.email)}</a></p>${links ? `<h2>${escapeHtml(ui.related)}</h2><ul class="answer-links">${links}</ul>` : ''}</article>`;
  }
  throw new Error(`Unknown answer token: ${kind}`);
}
function renderRelatedAnswers(record, locale) {
  const related = Object.values(facts.answers || {}).filter(answer => (answer.relatedNews || []).includes(record.id) && answer.locales[locale]);
  if (!related.length) return '';
  const page = answer => registry.pages.find(item => item.answerId === answer.id);
  return related.map(answer => `<p class="news-related"><a href="${escapeAttr(page(answer).urlPath[locale])}">${escapeHtml(answer.locales[locale].title)} &rarr;</a></p>`).join('');
}
function renderNews(kind, locale, page) {
  const articles = Object.values(facts.news).sort((a, b) => b.date.localeCompare(a.date));
  const articlePage = record => registry.pages.find(item => item.newsId === record.id);
  const title = record => requireLocale(locale, record.titleKey);
  const summary = record => requireLocale(locale, record.summaryKey);
  if (kind === 'llms') {
    const list = registry.pages.find(item => item.id === 'news');
    return pageLocales(list).map(code => {
      return `${requireLocale(code, 'news.title')}: ${facts.site.url}${list.urlPath[code]}\n` + articles.map(record => `- ${requireLocale(code, record.titleKey)}: ${facts.site.url}${articlePage(record).urlPath[code]}`).join('\n');
    }).join('\n\n');
  }
  if (kind === 'list') return articles.map(record => `<article class="news-card" data-news-id="${escapeAttr(record.id)}"><time datetime="${record.date}">${record.date}</time><h2><a href="${escapeAttr(articlePage(record).urlPath[locale])}">${escapeHtml(title(record))}</a></h2><p>${escapeHtml(summary(record))}</p><a class="news-read" href="${escapeAttr(articlePage(record).urlPath[locale])}">${escapeHtml(requireLocale(locale, 'news.read'))} &rarr;</a></article>`).join('\n');
  const record = facts.news[page.newsId];
  if (!record) throw new Error(`Missing news record: ${page.newsId}`);
  if (kind === 'title') return escapeHtml(title(record));
  if (kind === 'titleAttr') return escapeAttr(title(record));
  if (kind === 'summaryAttr') return escapeAttr(summary(record));
  if (kind === 'schema') return `<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'NewsArticle',headline:title(record),description:summary(record),datePublished:record.date,mainEntityOfPage:absolutize(locale,page),author:{'@type':'Organization',name:record.author}}).replace(/</g,'\\u003c')}</script>`;
  if (kind === 'article') return `<article class="news-article" data-news-id="${escapeAttr(record.id)}"><h1>${escapeHtml(title(record))}</h1><p class="news-meta"><time datetime="${record.date}">${record.date}</time> · ${escapeHtml(record.author)}</p>${record.directAnswers?.[locale] ? `<section class="direct-answers" aria-label="Quick answers">${record.directAnswers[locale].map(item => `<p><strong>${escapeHtml(item.q)}</strong> ${escapeHtml(item.a)}</p>`).join('')}</section>` : ''}<p class="lead">${escapeHtml(summary(record))}</p>${record.bodyKeys.map(key => `<p>${escapeHtml(requireLocale(locale,key))}</p>`).join('\n')}${[].concat(record.related || []).filter(rel => !rel.locales || rel.locales.includes(locale)).map(rel => `<p class="news-related"><a href="${escapeAttr(rel.path)}">${escapeHtml(requireLocale(locale, rel.labelKey))} &rarr;</a></p>`).join('')}${renderRelatedAnswers(record, locale)}<p class="news-source"><a href="${escapeAttr(record.sourceUrl)}">${escapeHtml(requireLocale(locale,'news.source'))}</a></p></article>`;
  throw new Error(`Unknown news token: ${kind}`);
}

for (const page of registry.pages) {
  for (const locale of pageLocales(page)) renderPage(page, locale);
}
renderSitemap();
renderLlms();

// Optional article input; the native pages are always rebuilt first.
if (fs.existsSync(path.join(root, 'content/workplace-news.json'))) {
  const {spawnSync} = await import('node:child_process');
  const result = spawnSync('python3', [path.join(root, 'scripts/build-workplace-news.py')], {cwd:root, stdio:'inherit'});
  if (result.error || result.status !== 0) throw new Error('Article build failed');
  const {renderNewsCards} = await import('./render-news-cards.mjs');
  renderNewsCards(root, 'JapanUsedCars');
}
