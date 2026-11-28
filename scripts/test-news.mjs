import assert from 'node:assert/strict';
import fs from 'node:fs';
import facts from '../i18n/facts.mjs';
import registry from '../i18n/registry.mjs';
import en from '../i18n/locales/en.mjs';
import ru from '../i18n/locales/ru.mjs';
import {newsPageRecords, newsLocaleKeys} from './news-pages.mjs';
const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
for (const [locale, dict] of Object.entries({en, ru})) {
  for (const key of newsLocaleKeys(facts)) assert.equal(typeof dict[key], 'string');
  for (const record of Object.values(facts.news)) {
    const page = registry.pages.find(page => page.newsId === record.id);
    const article = read(page.output[locale]);
    for (const key of [record.titleKey, record.summaryKey, ...record.bodyKeys]) assert.ok(article.includes(escape(dict[key])));
    assert.ok(article.includes(record.author));
    assert.ok(article.includes(record.sourceUrl));
    assert.ok(article.includes(`href="mailto:${facts.contact.email}"`));
    assert.ok(article.includes(`href="${facts.contact.whatsappUrl}"`));
    const list = registry.pages.find(page => page.id === 'news');
    assert.ok(read(list.output[locale]).includes(`href="${page.urlPath[locale]}"`));
    assert.ok(read(`${registry.locales[locale].basePath.slice(1)}index.html`).includes(`class="news-entry" href="${list.urlPath[locale]}"`));
    assert.ok(read('llms.txt').includes(facts.site.url + page.urlPath[locale]));
  }
}
// A second record creates both localized routes without adding generator code.
const example = Object.values(facts.news)[0];
const second = {...example, id:'second-record', slug:'second-news'};
const pages = newsPageRecords({...facts, news:{...facts.news, [second.id]:second}}, registry.locales);
assert.equal(pages.length, Object.keys(facts.news).length + 1);
assert.equal(pages.at(-1).urlPath.ru, '/ru/news/second-news/');
assert.throws(() => newsPageRecords({...facts, news:{a:example, b:{...example, id:'duplicate-slug'}}}, registry.locales));
assert.throws(() => newsPageRecords({...facts, news:{a:{...example, slug:'../escape'}}}, registry.locales));
assert.throws(() => newsPageRecords({...facts, news:{a:{...example, sourceUrl:'javascript:alert(1)'}}}, registry.locales));
console.log('PASS news content, local routes, existing contacts and multi-record routing');
