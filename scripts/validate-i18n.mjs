import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import en from '../i18n/locales/en.mjs';
import ru from '../i18n/locales/ru.mjs';
import facts from '../i18n/facts.mjs';
import registry from '../i18n/registry.mjs';
import {newsLocaleKeys} from './news-pages.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tokenPattern = /{{(text|attr|json|js|fact|factAttr|factJson|factJs|options):([A-Za-z0-9_.-]+)}}/g;
const vehicleTokenPattern = /{{vehicles}}/g;
const localeTokenKinds = new Set(['text', 'attr', 'json', 'js']);
const factTokenKinds = new Set(['fact', 'factAttr', 'factJson', 'factJs']);
function pageLocales(page) {
  return page.locales || Object.keys(registry.locales);
}
function pageHreflang(page, locale) {
  return page.hreflang?.[locale] || locale;
}
function pageOgLocale(page, locale) {
  return page.ogLocale?.[locale] || registry.locales[locale].ogLocale;
}
const generated = registry.pages.flatMap((page) => pageLocales(page).map((locale) => page.output[locale]));
const templates = registry.pages.map((page) => `src/templates/${page.template}`).concat('src/templates/llms.txt');
function read(file) { return fs.readFileSync(path.join(root, file), 'utf8'); }
function fail(message) { throw new Error(message); }
function textBetween(html, regex) { return [...html.matchAll(regex)].map((m) => m[1]); }
function stripTags(html) { return html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function collectJsonLdText(value, output = []) {
  if (typeof value === 'string') {
    if (!/^https?:/.test(value) && !/^P\d+[DWMY]$/.test(value) && !['FAQPage', 'Question', 'Answer', 'AutoDealer', 'LocalBusiness', 'PostalAddress', 'HowTo', 'HowToStep', 'HowToSupply'].includes(value)) output.push(value);
    return output;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectJsonLdText(item, output));
    return output;
  }
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key.startsWith('@') || ['inLanguage', 'url', 'telephone', 'email', 'image', 'addressCountry', 'areaServed', 'contactType'].includes(key)) continue;
      collectJsonLdText(item, output);
    }
  }
  return output;
}
function flattenFacts(obj, prefix = '') {
  const out = new Map();
  for (const [key, value] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const item of flattenFacts(value, next)) out.set(item[0], item[1]);
    } else if (!Array.isArray(value)) out.set(next, String(value));
  }
  return out;
}
function assertKeyParity() {
  const enKeys = Object.keys(en).sort();
  const ruKeys = Object.keys(ru).sort();
  if (JSON.stringify(enKeys) !== JSON.stringify(ruKeys)) fail('English/Russian locale key sets differ');
  for (const key of enKeys) {
    if (typeof en[key] !== 'string' || en[key].trim() === '') fail(`Empty English translation: ${key}`);
    if (typeof ru[key] !== 'string' || ru[key].trim() === '') fail(`Empty Russian translation: ${key}`);
  }
}
function assertTokenUsage() {
  const localeUsed = new Set();
  const factUsed = new Set();
  for (const file of templates) {
    const html = read(file);
    for (const match of html.matchAll(tokenPattern)) {
      const [, kind, key] = match;
      if (localeTokenKinds.has(kind)) localeUsed.add(key);
      if (factTokenKinds.has(kind)) factUsed.add(key);
      if (kind === 'options' && !['countries', 'purposes'].includes(key)) fail(`Unknown options token ${key} in ${file}`);
    }
    const residue = html.replace(tokenPattern, '').replace(vehicleTokenPattern, '').replace(/{{news:(title|titleAttr|summaryAttr|schema|article|list|llms)}}/g, '').replace(/{{answer:(title|titleAttr|summaryAttr|schema|article)}}/g, '').match(/{{[^}]+}}/g);
    if (residue) fail(`Unsupported token in ${file}: ${residue[0]}`);
  }
  const allKeys = new Set(Object.keys(en));
  for (const key of localeUsed) if (!allKeys.has(key)) fail(`Template uses missing locale key: ${key}`);
  const structuredOptionKeys = new Set([
    'form.purpose.placeholder',
    'form.purpose.export',
    'form.purpose.local',
    'form.purpose.browse',
    'languageSwitch.aria',
    'dock.aria',
    'dock.email.label',
    'dock.whatsapp.prefill',
    'vehicle.category.dieselSuv',
    'vehicle.category.familyMpv',
    'vehicle.category.hybridMpv',
    'vehicle.category.luxuryMpv',
    'vehicle.category.passengerCommercialVan',
    'vehicle.cta.sourceModel'
  ]);
  for (const key of [...newsLocaleKeys(facts), 'news.read', 'news.source']) structuredOptionKeys.add(key);
  for (const key of allKeys) {
    const usedByStructuredOptions = key.startsWith('countries.') || key.startsWith('form.countryGroups.') || key.startsWith('form.country.') || structuredOptionKeys.has(key);
    if (!localeUsed.has(key) && !usedByStructuredOptions) fail(`Unused locale key: ${key}`);
  }
  const factsFlat = flattenFacts(facts);
  for (const key of factUsed) if (!factsFlat.has(key)) fail(`Template uses missing fact: ${key}`);
}
function assertNoResidualTokens() {
  for (const file of generated.concat(['sitemap.xml', 'llms.txt'])) {
    const html = read(file);
    if (/{{[^}]+}}/.test(html)) fail(`Residual token in generated file: ${file}`);
  }
}
function assertBuilderIsNotCopyDb() {
  const builder = read('scripts/build-i18n.mjs');
  if (/const\s+replacements\s*=/.test(builder)) fail('Builder still contains replacements table');
  if (/Подерж|Окинава|экспорт|автомобил/i.test(builder)) fail('Builder contains Russian page copy');
  if (/Okinawa Used Cars|Japan Used Car Export & Purchase Support/.test(builder)) fail('Builder contains English page copy');
  for (const forbidden of ["'/ru/", '"/ru/', "locale === 'ru'", 'page.urlPath.ru', 'page.urlPath.en', 'const locales = { en, ru }']) {
    if (builder.includes(forbidden)) fail(`Builder contains locale-specific logic: ${forbidden}`);
  }
}
function assertFactsNotInLocales() {
  const fixed = ['Okinawa Auto', 'OkinawaOnline', facts.contact.email, facts.contact.phoneDisplay, facts.site.url, facts.contact.whatsappUrl, facts.form.endpoint];
  for (const [locale, dict] of [['en', en], ['ru', ru]]) {
    for (const [key, value] of Object.entries(dict)) {
      if (key === 'pricing.payment.neverSend') continue;
      for (const fixedValue of fixed) if (value.includes(fixedValue)) fail(`${locale} locale key ${key} embeds fixed fact ${fixedValue}`);
    }
  }
}
function assertJsonLdAndFaq() {
  for (const file of generated) {
    const html = read(file);
    const scripts = textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g);
    for (const body of scripts) JSON.parse(body);
  }
  for (const file of ['index.html', 'ru/index.html', 'zh-hans/index.html', 'zh-hant/index.html', 'uk/index.html', 'ireland/index.html']) {
    if (!fs.existsSync(path.join(root, file))) continue;
    const html = read(file);
    const faqBody = textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).find((s) => s.includes('FAQPage'));
    if (!faqBody) continue;
    const schema = JSON.parse(faqBody);
    const visible = [...html.matchAll(/<article class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>\s*<\/article>/g)].map((m) => [stripTags(m[1]), stripTags(m[2])]);
    if (schema.mainEntity.length !== visible.length) fail(`FAQ count mismatch in ${file}`);
    schema.mainEntity.forEach((item, index) => {
      if (item.name !== visible[index][0]) fail(`FAQ question mismatch in ${file} #${index + 1}`);
      if (item.acceptedAnswer.text !== decodeHtmlEntities(visible[index][1])) fail(`FAQ answer mismatch in ${file} #${index + 1}`);
    });
  }
}
function assertInlineJsSyntax() {
  for (const file of generated) {
    const html = read(file);
    for (const script of textBetween(html, /<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)) {
      if (script.trim().startsWith('{')) continue;
      new vm.Script(script, { filename: file });
    }
  }
}
function assertCanonicalHreflangAndSitemap() {
  const sitemap = read('sitemap.xml');
  const expectedUrls = registry.pages.flatMap(page => pageLocales(page).map(locale => facts.site.url + page.urlPath[locale]));
  if (fs.existsSync(path.join(root, 'content/workplace-news.json'))) {
    const news = JSON.parse(read('content/workplace-news.json'));
    const slug = 'okinawa-workplace-communication-scenarios';
    if (news.task !== 'M1105-02' || news.site !== 'JapanUsedCars' || news.slug !== slug || news.origin !== facts.site.url ||
        Object.keys(news.locales).sort().join(',') !== 'en,ru' || news.locales.en !== '' || news.locales.ru !== 'ru/') fail('Unexpected optional news scope');
    for (const prefix of ['', 'ru/']) {
      const relative = `${prefix}news/${slug}/index.html`;
      const url = `${facts.site.url}/${prefix}news/${slug}/`;
      if (!read(relative).includes(`<link rel="canonical" href="${url}">`)) fail(`Bad news canonical in ${relative}`);
      expectedUrls.push(url);
    }
  }
  const actualUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  if (actualUrls.length !== new Set(actualUrls).size || actualUrls.sort().join('\n') !== expectedUrls.sort().join('\n')) fail('Unexpected or missing sitemap URLs');
  for (const page of registry.pages) {
    const localesForPage = pageLocales(page);
    for (const locale of localesForPage) {
      const file = page.output[locale];
      const html = read(file);
      const self = facts.site.url + page.urlPath[locale];
      if (!html.includes(`<link rel="canonical" href="${self}">`)) fail(`Bad canonical in ${file}`);
      if (!html.includes(`<meta property="og:url" content="${self}">`)) fail(`Bad og:url in ${file}`);
      const expectedOg = `<meta property="og:locale" content="${pageOgLocale(page, locale)}">`;
      if (!html.includes(expectedOg)) fail(`Bad og:locale in ${file}: expected ${pageOgLocale(page, locale)}`);
      if (file === 'uk/index.html' && (html.includes('en_US') || !html.includes('content="en_GB"'))) fail('UK og:locale must be en_GB only');
      if (file === 'ireland/index.html' && (html.includes('en_US') || !html.includes('content="en_IE"'))) fail('Ireland og:locale must be en_IE only');
      if (file === 'index.html' && !html.includes('content="en_US"')) fail('English home og:locale regressed');
      if (file === 'ru/index.html' && !html.includes('content="ru_RU"')) fail('Russian home og:locale regressed');
      if (localesForPage.length > 1) {
        for (const code of localesForPage) {
          const localeInfo = registry.locales[code];
          const expected = code === locale
            ? `<span class="active" aria-current="page">${localeInfo.label}</span>`
            : `<a href="${page.urlPath[code]}">${localeInfo.label}</a>`;
          if (!html.includes(expected)) fail(`Bad ${locale} language switch in ${file}: missing ${code}`);
        }
      } else {
        if (/<link rel="alternate"\b/.test(html)) fail(`Single-locale page must not include alternates in ${file}`);
        if (html.includes('href="/ru/uk/"') || html.includes('href="/ru/ireland/"')) fail(`False Russian country alternate found in ${file}`);
      }
      for (const body of textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        const schema = JSON.parse(body);
        if (schema.inLanguage !== pageHreflang(page, locale)) fail(`Bad JSON-LD inLanguage in ${file}`);
        if (schema['@id'] && !schema['@id'].startsWith(self)) fail(`Bad JSON-LD @id in ${file}`);
      }
      for (const alt of localesForPage) {
        const href = facts.site.url + page.urlPath[alt];
        if (localesForPage.length > 1 && !html.includes(`hreflang="${pageHreflang(page, alt)}" href="${href}"`)) fail(`Missing hreflang ${alt} in ${file}`);
        if (!sitemap.includes(`<loc>${href}</loc>`) && alt === locale) fail(`Missing sitemap URL ${href}`);
      }
    }
  }
  for (const nonexistent of ['/ru/uk/', '/ru/ireland/']) {
    if (sitemap.includes(nonexistent)) fail(`Sitemap contains nonexistent localized country URL: ${nonexistent}`);
  }
  for (const singlePath of ['/uk/', '/ireland/']) {
    const blockMatch = sitemap.match(new RegExp(`<url>\\s*<loc>${escapeRegExp(facts.site.url + singlePath)}<\\/loc>[\\s\\S]*?<\\/url>`));
    if (!blockMatch) fail(`Sitemap block missing for ${singlePath}`);
    if (blockMatch[0].includes('xhtml:link')) fail(`Single-locale sitemap URL must not include alternate links: ${singlePath}`);
  }
}
function assertFormContract() {
  for (const file of ['index.html', 'ru/index.html', 'zh-hans/index.html', 'zh-hant/index.html']) {
    const html = read(file);
    for (const fragment of [facts.form.endpoint, `site: '${facts.form.site}'`, `sourceSite: '${facts.form.sourceSite}'`, 'response.ok', 'result.ok', 'turnstileToken']) {
      if (!html.includes(fragment)) fail(`Form contract fragment missing in ${file}: ${fragment}`);
    }
    if (html.includes('gtag(') || html.includes('googletagmanager')) fail(`GA found in ${file}`);
    for (const purpose of facts.form.purposes) {
      if (!html.includes(`<option value="${purpose.value}">`)) fail(`Purpose stable value missing in ${file}: ${purpose.value}`);
    }
  }
  if (!read('index.html').includes(facts.analytics.beaconUrl) || !read('ru/index.html').includes(facts.analytics.beaconUrl)) fail('Beacon URL missing from generated pages');
  const templateText = templates.map((file) => read(file)).join('\n');
  const builder = read('scripts/build-i18n.mjs');
  const localeText = JSON.stringify({ en, ru });
  for (const fixed of [facts.form.endpoint, facts.analytics.beaconUrl]) {
    if (templateText.includes(fixed)) fail(`Template hardcodes shared runtime URL: ${fixed}`);
    if (builder.includes(fixed)) fail(`Builder hardcodes shared runtime URL: ${fixed}`);
    if (localeText.includes(fixed)) fail(`Locale hardcodes shared runtime URL: ${fixed}`);
  }
}
function assertVehiclesSingleSource() {
  const template = read('src/templates/home.html');
  const builder = read('scripts/build-i18n.mjs');
  if (!template.includes('{{vehicles}}')) fail('Home template missing {{vehicles}} token');
  const seen = new Set();
  for (const [key, vehicle] of Object.entries(facts.vehicles)) {
    for (const field of ['id', 'brand', 'model', 'categoryKey']) {
      if (typeof vehicle[field] !== 'string' || vehicle[field].trim() === '') fail(`Vehicle ${key} missing ${field}`);
    }
    for (const forbidden of ['year', 'mileage', 'colorKey', 'statusKey']) {
      if (Object.prototype.hasOwnProperty.call(vehicle, forbidden)) fail(`Example vehicle ${key} must not define ${forbidden}`);
    }
    if (seen.has(vehicle.id)) fail(`Duplicate vehicle id ${vehicle.id}`);
    seen.add(vehicle.id);
    for (const locale of [en, ru]) {
      if (typeof locale[vehicle.categoryKey] !== 'string' || !locale[vehicle.categoryKey].trim()) fail(`Vehicle ${key} unknown categoryKey ${vehicle.categoryKey}`);
      if (typeof locale['vehicle.cta.sourceModel'] !== 'string' || !locale['vehicle.cta.sourceModel'].trim()) fail(`Vehicle ${key} missing source CTA`);
    }
    if (!vehicle.media || typeof vehicle.media !== 'object') fail(`Vehicle ${key} missing media`);
    if (vehicle.media.type === 'emoji') {
      if (typeof vehicle.media.value !== 'string' || vehicle.media.value.trim() === '') fail(`Vehicle ${key} empty emoji media`);
    } else if (vehicle.media.type === 'image') {
      if (!fs.existsSync(path.join(root, vehicle.media.value || ''))) fail(`Vehicle ${key} image missing: ${vehicle.media.value}`);
    } else {
      fail(`Vehicle ${key} unsupported media type ${vehicle.media.type}`);
    }
    for (const factText of [vehicle.brand, vehicle.model, vehicle.media?.value]) {
      if (factText && template.includes(factText)) fail(`Vehicle fact leaked into template: ${factText}`);
      if (factText && builder.includes(factText)) fail(`Vehicle fact leaked into builder: ${factText}`);
    }
  }
  if (/images\/hero\.jpg/.test(JSON.stringify(facts))) fail('facts still reference nonexistent images/hero.jpg');
  const cardCount = (read('index.html').match(/<div class="vehicle-img">/g) || []).length;
  const ruCardCount = (read('ru/index.html').match(/<div class="vehicle-img">/g) || []).length;
  const expected = Object.keys(facts.vehicles).length;
  // HB-801: Russian home shows no example cars (Japan export ban to Russia: >1900cc, hybrid/EV); English keeps them.
  if (cardCount !== expected || ruCardCount !== 0) fail(`Generated vehicle count mismatch en=${cardCount} ru=${ruCardCount} expected=${expected}`);
}
function assertNoForbiddenClaims() {
  const forbidden = [
    'Current Stock',
    'Available for Export',
    'Local Stock',
    'Local & Export',
    '50+ Cars in Stock',
    '15+ Countries Exported',
    '100% Inspected',
    'Every vehicle on our lot has passed Japanese government inspection',
    'Full service history available for every car',
    'ready-to-register vehicle',
    'Guaranteed registration',
    'Guaranteed IVA/VRT/NCT approval',
    'All cars over 10 years are exempt',
    'All Japanese imports need the same modifications',
    'All Japanese imports lack immobilisers',
    '0% duty for every Japanese vehicle',
    'Exact landed price without vehicle-specific inputs',
    'JUC handles UK or Irish registration',
    'Ready-to-register vehicle',
    'Current inventory',
    'Available now'
  ];
  for (const file of generated.concat(['llms.txt'])) {
    const body = read(file);
    for (const phrase of forbidden) {
      if (body.includes(phrase)) fail(`Forbidden claim remains in ${file}: ${phrase}`);
    }
    if (/<article class="vehicle-card"[^>]*itemscope|itemtype="https:\/\/schema\.org\/Car"|@type"\s*:\s*"(?:Car|Product|Offer|AggregateRating)"|"availability"\s*:|itemprop="availability"/i.test(body)) {
      fail(`Inventory schema or availability marker remains in ${file}`);
    }
  }
}
function assertCountryGuidePages() {
  const uk = read('uk/index.html');
  const ie = read('ireland/index.html');
  const home = read('index.html');
  const llms = read('llms.txt');
  const sitemap = read('sitemap.xml');
  const expected = [
    ['uk/index.html', uk, '<html lang="en-GB">', 'https://japanusedcars.nice.okinawa/uk/', 7],
    ['ireland/index.html', ie, '<html lang="en-IE">', 'https://japanusedcars.nice.okinawa/ireland/', 9],
  ];
  for (const [file, html, lang, url, minFaq] of expected) {
    if (!html.includes(lang)) fail(`Bad country page lang in ${file}`);
    if (!html.includes(`<link rel="canonical" href="${url}">`)) fail(`Bad country page canonical in ${file}`);
    if (!html.includes(`<meta property="og:url" content="${url}">`)) fail(`Bad country page og:url in ${file}`);
    if (/<link rel="alternate"\b/.test(html)) fail(`Country page must not include rel alternate in ${file}`);
    if (html.includes('/ru/uk/') || html.includes('/ru/ireland/')) fail(`Country page contains false ru route in ${file}`);
    const faqs = (html.match(/<article class="faq-item">/g) || []).length;
    if (faqs < minFaq) fail(`Country page FAQ count too low in ${file}: ${faqs}`);
    if (/@type"\s*:\s*"(?:Car|Product|Offer|AggregateRating)"|"availability"\s*:|itemprop="availability"/i.test(html)) fail(`Inventory schema marker found in ${file}`);
    if (!html.includes('Last checked: 30 August 2026')) fail(`Official source checked date missing in ${file}`);
  }
  for (const fragment of ['href="/uk/"', 'Importing to the UK', 'href="/ireland/"', 'Importing to Ireland']) {
    if (!home.includes(fragment)) fail(`Home country guide entry missing: ${fragment}`);
  }
  for (const url of ['https://japanusedcars.nice.okinawa/uk/', 'https://japanusedcars.nice.okinawa/ireland/']) {
    if (!sitemap.includes(`<loc>${url}</loc>`)) fail(`Country URL missing from sitemap: ${url}`);
    if (!llms.includes(url)) fail(`Country URL missing from llms.txt: ${url}`);
  }
  for (const forbidden of ['/ru/uk/', '/ru/ireland/']) {
    if (fs.existsSync(path.join(root, forbidden.slice(1), 'index.html'))) fail(`Generated forbidden localized country page: ${forbidden}`);
  }
  for (const ukOnly of ['NOVA', 'DVLA', 'IVA']) {
    if (!uk.includes(ukOnly)) fail(`UK guide missing ${ukOnly}`);
    if (ie.includes(ukOnly)) fail(`Ireland guide contains UK-only term ${ukOnly}`);
  }
  for (const irelandOnly of ['VRT', 'NOx', 'NCTS']) {
    if (!ie.includes(irelandOnly)) fail(`Ireland guide missing ${irelandOnly}`);
    if (uk.includes(irelandOnly)) fail(`UK guide contains Ireland-only term ${irelandOnly}`);
  }
  for (const phrase of [
    'What is NOVA?',
    'Can JUC provide an exact landed price before bidding?',
    'If the vehicle was first registered or manufactured more than 10 years ago, it might not need approval. Check the vehicle-specific exemption and current GOV.UK requirements before relying on this route.'
  ]) {
    if (!uk.includes(phrase)) fail(`UK guide missing required phrase: ${phrase}`);
  }
  for (const phrase of [
    'How much does it cost to import a used car from Japan to Ireland?',
    'How is the NOx levy charged?',
    'Should I check insurance before bidding?'
  ]) {
    if (!ie.includes(phrase)) fail(`Ireland guide missing required FAQ: ${phrase}`);
  }
  for (const oldUrl of [
    'https://www.revenue.ie/en/vrt/registration-of-imported-used-vehicles/index.aspx',
    'https://www.revenue.ie/en/vrt/registration-of-imported-used-vehicles/registering-vehicles-from-the-japan.aspx',
    'https://www.revenue.ie/en/vrt/registering-a-vehicle/vrt-and-registration.aspx'
  ]) {
    if (ie.includes(oldUrl)) fail(`Ireland guide still contains retired Revenue URL: ${oldUrl}`);
  }
}
function assertSchemaTypesAreSchemaOrgNames() {
  // Regression gate: a translated string once leaked into "@type" (ContactPoint became a Russian word + "Point").
  for (const file of generated) {
    const html = read(file);
    for (const body of textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      for (const [, type] of body.matchAll(/"@type"\s*:\s*"([^"]*)"/g)) {
        if (!/^[A-Za-z]+$/.test(type)) fail(`Non schema.org @type in ${file}: ${type}`);
      }
    }
  }
  for (const template of templates) {
    if (/"@type"\s*:\s*"[^"]*{{/.test(read(template))) fail(`Tokenised @type in ${template}`);
  }
}
function assertShareImage() {
  if (!fs.existsSync(path.join(root, 'assets/og-image.jpg'))) fail('Share image file missing: assets/og-image.jpg');
  for (const file of generated) {
    const html = read(file);
    if ((html.match(/<meta property="og:image" content="/g) || []).length !== 1) fail(`og:image missing or duplicated in ${file}`);
    if (!html.includes(`<meta property="og:image" content="${facts.site.url}/assets/og-image.jpg">`)) fail(`Bad og:image in ${file}`);
    if (!html.includes('<meta name="twitter:card" content="summary_large_image">')) fail(`twitter:card missing in ${file}`);
  }
}
function assertContactDock() {
  for (const file of generated) {
    const html = read(file);
    if ((html.match(/class="contact-dock"/g) || []).length !== 1) fail(`Contact dock missing or duplicated in ${file}`);
    const dock = html.slice(html.indexOf('class="contact-dock"'));
    if (!dock.includes(`href="${facts.contact.whatsappUrl}?text=`)) fail(`Contact dock WhatsApp link missing in ${file}`);
    if (!dock.includes(`href="mailto:${facts.contact.email}"`)) fail(`Contact dock email link missing in ${file}`);
    if (/href="tel:|line\.me/i.test(html)) fail(`Unsupported contact channel in ${file}`);
  }
}
function assertNewGuidePages() {
  const llms = read('llms.txt');
  const sitemap = read('sitemap.xml');
  const home = read('index.html');
  const expected = [
    ['new-zealand/index.html', '<html lang="en-NZ">', '/new-zealand/', 7, 'Last checked: 13 November 2026', ['TDN', 'Kai mark', 'MPI']],
    ['hong-kong/index.html', '<html lang="zh-HK">', '/hong-kong/', 7, '最後核對：2026年11月13日', ['CED336', 'TD22', '46%', '132%']],
    ['auction-sheet/index.html', '<html lang="en">', '/auction-sheet/', 6, 'Last reviewed: 13 November 2026', ['RA', 'XX', 'Reiwa']],
  ];
  for (const [file, lang, urlPath, faqCount, checked, terms] of expected) {
    const html = read(file);
    const url = facts.site.url + urlPath;
    if (!html.includes(lang)) fail(`Bad guide page lang in ${file}`);
    if (!html.includes(`<link rel="canonical" href="${url}">`)) fail(`Bad guide page canonical in ${file}`);
    if (!html.includes(checked)) fail(`Checked date missing in ${file}`);
    for (const term of terms) if (!html.includes(term)) fail(`Guide ${file} missing ${term}`);
    const faqBody = textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).find((body) => body.includes('FAQPage'));
    const entities = JSON.parse(faqBody).mainEntity;
    const visible = [...html.matchAll(/<article class="faq-item">\s*<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [decodeHtmlEntities(m[1]), decodeHtmlEntities(m[2])]);
    if (entities.length !== faqCount || visible.length !== faqCount) fail(`FAQ count mismatch in ${file}`);
    entities.forEach((entity, index) => {
      if (entity.name !== visible[index][0] || entity.acceptedAnswer.text !== visible[index][1]) fail(`FAQ JSON-LD differs from visible text in ${file}: ${entity.name}`);
    });
    if (!sitemap.includes(`<loc>${url}</loc>`)) fail(`Guide URL missing from sitemap: ${url}`);
    if (!llms.includes(url)) fail(`Guide URL missing from llms.txt: ${url}`);
    if (!home.includes(`href="${urlPath}"`)) fail(`Home entry missing for ${urlPath}`);
  }
}
function decodeHtmlEntities(value) {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&rarr;/g, '→')
    .replace(/&larr;/g, '←')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)));
}
function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function collectAllowedLatinItems() {
  const items = [];
  const add = (value, reason) => {
    if (typeof value === 'string' && value.trim() && /[A-Za-z]/.test(value)) items.push({ value, reason });
  };
  add('Okinawa Auto', 'brand name');
  add('OKINAWA AUTO', 'brand display name');
  add(facts.brand.network, 'brand network id');
  add('WhatsApp', 'contact channel');
  add('USS', 'Muse-1213-23 auction operator company name');
  for (const name of ['Nissan X-Trail', 'Toyota Land Cruiser Prado', 'Honda Vezel Hybrid', 'Toyota C-HR', '20X Hybrid', 'Hybrid Z', 'S GR Sport', 'G-T', 'TX L', 'TX', '4WD', 'USD', 'JPY', 'C&F', 'C&amp;F']) add(name, 'Muse-1225-JUCGEO1 approved car model names, grades, currency codes and trade term');
  for (const name of ['Civic Type R EP3', 'Toyota Land Cruiser 70', 'Land Cruiser 70']) add(name, 'Muse-1215-13 approved car model names');
  for (const name of ['KEBS', 'QISJ', 'CoR', 'CATALINA JAPAN K.K.']) add(name, 'HB-431 approved official or company name');
  for (const name of ['49 CFR 591.5(i)(1)', 'EPA', 'Section 232', 'DMV', 'CARB', 'JUC']) add(name, 'Muse-1208-04 approved regulation, agency and brand names');
  for (const name of ['Driven Life', 'Honda Civic Type R EP3', 'EP3', 'GT-R Nür BNR34', 'Lancer Evolution VII GT-A', 'RX-7 Spirit R FD3S', 'RX-7 Spirit R', 'GT-R Nür', 'NSX-R NA2', 'N-Box JF1']) add(name, 'Muse-1210-08 approved source and car model names');
  for (const name of ['Nissan Skyline GT-R Nür (BNR34)', 'Nissan Skyline GT-R Nür', 'Skyline GT-R V-spec II Nür', 'M-spec Nür', 'BNR34', 'R34', 'GT-R Nür', 'Nür', 'Driven Life']) add(name, 'HB-738 car model and source names');
  for (const name of ['Mazda RX-7 Spirit R (FD3S)', 'RX-7 Spirit R (FD3S)', 'Mazda RX-7 Spirit R', 'RX-7 Spirit R', 'RX-7', 'Spirit R', 'FD3S', 'Mazda', 'Type A', 'Type B', 'Type C', '49 CFR 591.5(i)', '49 CFR 591.5', 'eCFR', 'EPA', 'S', 'C', 'W', 'X', 'XX', 'Driven Life']) add(name, 'HB-787 car model, regulation and auction-sheet code names');
  for (const name of ['Mitsubishi Delica Space Gear', 'Delica Space Gear', 'Space Gear', 'Mitsubishi', 'L400', '49 CFR 591.5(i)', 'Carsensor', 'EPA 3520-1', 'Code E', 'Imports Hotline', 'USITC', 'CBP', 'TSUISO', 'Importing a Delica Space Gear (L400) to the US: Build Months (2026)']) add(name, 'HB-817 approved source, agency and car model names');
  add('WeChat', 'contact channel');
  add(facts.contact.email, 'contact email');
  add(facts.site.host, 'site host');
  add(facts.site.url, 'site URL');
  add(facts.contact.whatsappUrl, 'WhatsApp URL');
  add(facts.contact.mapUrl, 'map URL');
  add(facts.analytics.beaconUrl, 'beacon URL');
  add('EN', 'language switch label');
  add('RU', 'language switch label');
  add('FAQ', 'standard page label');
  add('v2026.06.14', 'screenshot mark version');
  for (const code of ['FOB', 'C&F', 'CIF', 'VAT', 'GST', 'PDF', 'URL', 'km', 'NOVA', 'DVLA', 'VRT', 'NCTS']) add(code, 'technical abbreviation');
  for (const romaji of ['shaken', 'masshō tōroku']) add(romaji, 'approved Japanese romaji');
  for (const page of registry.pages) {
    for (const locale of pageLocales(page)) add(facts.site.host + page.urlPath[locale], 'registry page URL');
  }
  for (const vehicle of Object.values(facts.vehicles)) {
    add(vehicle.brand, 'vehicle brand');
    add(vehicle.model, 'vehicle model');
  }
  return items;
}
function removeAllowedLatinSpans(text, allowedItems) {
  let remaining = decodeHtmlEntities(text).normalize('NFC');
  for (const item of allowedItems.sort((a, b) => b.value.length - a.value.length)) {
    const value = item.value.normalize('NFC');
    const pattern = new RegExp(`(^|[^A-Za-z0-9])${escapeRegExp(value)}(?=$|[^A-Za-z0-9])`, 'g');
    remaining = remaining.replace(pattern, (_, prefix) => `${prefix} `);
  }
  return remaining;
}
function russianLatinDocuments(extraDocuments = []) {
  return generated.filter((file) => file.startsWith('ru/')).map((file) => ({ file, html: read(file) })).concat(extraDocuments);
}
function assertRussianLatinAllowlist(extraDocuments = []) {
  const allowed = collectAllowedLatinItems();
  for (const { file, html } of russianLatinDocuments(extraDocuments)) {
    const jsonLdText = textBetween(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).flatMap((body) => collectJsonLdText(JSON.parse(body)));
    const scanParts = [
      stripTags(html),
      ...textBetween(html, /<(?:title|button|option)[^>]*>([\s\S]*?)<\/(?:title|button|option)>/g),
      ...textBetween(html, /(?:placeholder|aria-label)="([^"]+)"/g),
      ...textBetween(html, /<meta (?:name="description"|property="og:(?:title|description)") content="([^"]+)"/g),
      ...jsonLdText,
    ];
    const remaining = removeAllowedLatinSpans(scanParts.join('\n'), allowed);
    const leaked = remaining.match(/[A-Za-z][A-Za-z0-9+&./:'() -]*/);
    if (leaked) fail(`Unallowlisted Latin text in ${file}: ${leaked[0].trim()}`);
    const approved = ['車検', '抹消登録', ...Object.values(registry.locales).map((info) => info.label)];
    const withoutApprovedJapaneseSection = html.replace(/<!-- JAPANESE SECTION -->[\s\S]*?<!-- FOOTER -->/, '<!-- FOOTER -->').replace(/日本語/g, '');
    const stripped = approved.reduce((body, item) => body.split(item).join(''), withoutApprovedJapaneseSection);
    if (/[ぁ-んァ-ン一-龯]/.test(stripped)) fail(`Unexpected Japanese/CJK in ${file}`);
  }
}
function assertRussianLatinRegressionTests() {
  const base = read('ru/pricing/index.html');
  const blocked = [
    'Full Documentation',
    'Ask on WhatsApp',
    'Send Inquiry',
    'Payment is Safe',
    'Never send payment',
    'KEBS and QISJ require a CoR from CATALINA JAPAN K.K. Contact us on WhatsApp.',
    'KEBSextra',
    'extraQISJ',
    'CoRextra',
    'CATALINA JAPAN K.K.extra',
    'WhatsAppextra',
    'This sentence must never pass the Russian translation validator.'
  ];
  for (const phrase of blocked) {
    let failed = false;
    try {
      assertRussianLatinAllowlist([{ file: `injected:${phrase}`, html: base.replace('</body>', `<p>${phrase}</p></body>`) }]);
    } catch (error) {
      failed = true;
      if (!String(error.message).includes('Unallowlisted Latin text')) throw error;
      console.log(`latin regression blocked: ${phrase}`);
    }
    if (!failed) fail(`Latin regression did not fail: ${phrase}`);
  }
  const allowedProbe = collectAllowedLatinItems().map((item) => `<span>${item.value}</span>`).join('\n') + '<span>&larr; &rarr; &#75;EBS QISJ CoR</span>';
  assertRussianLatinAllowlist([{ file: 'injected:allowed-latin-spans', html: `<html lang="ru"><head><title>Проверка</title></head><body>${allowedProbe}</body></html>` }]);
  console.log('latin allowlist positive probe passed');
}
function assertSyntheticThirdLocaleBuild() {
  const tempRoot = fs.mkdtempSync(path.join('/tmp', 'juc-i18n-third-locale-'));
  fs.cpSync(root, tempRoot, {
    recursive: true,
    filter: (source) => !source.includes(`${path.sep}.git`) && !source.includes(`${path.sep}node_modules`)
  });
  const syntheticRegistry = JSON.parse(JSON.stringify(registry));
  syntheticRegistry.locales.zz = { code: 'zz', htmlLang: 'zz', ogLocale: 'zz_ZZ', basePath: '/zz/', label: 'ZZ' };
  for (const page of syntheticRegistry.pages) {
    if (page.locales && !page.locales.includes('ru')) continue;
    const zzPath = page.urlPath.en === '/' ? '/zz/' : `/zz${page.urlPath.en}`;
    page.urlPath.zz = zzPath;
    page.output.zz = `${zzPath.slice(1)}index.html`;
  }
  fs.writeFileSync(path.join(tempRoot, 'i18n/registry.mjs'), `export default ${JSON.stringify(syntheticRegistry, null, 2)};\n`);
  fs.copyFileSync(path.join(tempRoot, 'i18n/locales/en.mjs'), path.join(tempRoot, 'i18n/locales/zz.mjs'));
  execFileSync(process.execPath, ['scripts/build-i18n.mjs'], { cwd: tempRoot, stdio: 'pipe' });
  const html = fs.readFileSync(path.join(tempRoot, 'zz/index.html'), 'utf8');
  const englishHtml = fs.readFileSync(path.join(tempRoot, 'index.html'), 'utf8');
  const sitemap = fs.readFileSync(path.join(tempRoot, 'sitemap.xml'), 'utf8');
  if (!html.includes('<span class="active" aria-current="page">ZZ</span>')) fail('Synthetic third locale did not render active language switch');
  if (!html.includes('<a href="/"') || !html.includes('<a href="/ru/"')) fail('Synthetic third locale did not render existing locale links');
  if (!englishHtml.includes('href="/zz/"') || !sitemap.includes('https://japanusedcars.nice.okinawa/zz/')) fail('Synthetic third locale paths were not generated');
  fs.rmSync(tempRoot, { recursive: true, force: true });
  console.log('synthetic third locale build passed');
}
function assertChineseHomes() {
  // HB-783: Chinese homes drop the three Japan-registration tags and the English FAQ heading tail; English keeps them.
  const en = read('index.html');
  for (const file of ['zh-hans/index.html', 'zh-hant/index.html']) {
    const html = read(file);
    for (const phrase of ['Registration Help', 'Foreign License OK', 'Military Welcome', '<!--omit:']) if (html.includes(phrase)) fail(`${file} contains ${phrase}`);
    const faqTitle = /id="faq"[\s\S]*?<h2 class="section-title">([\s\S]*?)<\/h2>/.exec(html);
    if (!faqTitle || /<em>|[A-Za-z]/.test(faqTitle[1])) fail(`${file} FAQ heading is not a single Chinese sentence`);
    if ((html.match(/<div class="vehicle-img">/g) || []).length !== Object.keys(facts.vehicles).length) fail(`${file} vehicle count mismatch`);
  }
  for (const phrase of ['Registration Help', 'Foreign License OK', 'Military Welcome']) if (!en.includes(phrase)) fail(`English home lost ${phrase}`);
  if (en.includes('<!--omit:')) fail('English home contains omit markers');
}
function assertRobotsUnchanged() {
  const current = read('robots.txt');
  const head = fs.readFileSync(0, 'utf8');
  if (head && current !== head) fail('robots.txt changed');
}

assertKeyParity();
assertTokenUsage();
assertNoResidualTokens();
assertBuilderIsNotCopyDb();
assertFactsNotInLocales();
assertJsonLdAndFaq();
assertInlineJsSyntax();
assertCanonicalHreflangAndSitemap();
assertFormContract();
assertVehiclesSingleSource();
assertNoForbiddenClaims();
assertCountryGuidePages();
assertSchemaTypesAreSchemaOrgNames();
assertContactDock();
assertShareImage();
assertNewGuidePages();
assertRussianLatinAllowlist();
assertRussianLatinRegressionTests();
assertChineseHomes();
assertSyntheticThirdLocaleBuild();
console.log('i18n validation passed');
