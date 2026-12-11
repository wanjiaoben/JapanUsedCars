import facts from './facts.mjs';
import {newsPageRecords} from '../scripts/news-pages.mjs';
const registry = {
  "sourceLocale": "en",
  "locales": {
    "en": {
      "code": "en",
      "htmlLang": "en",
      "ogLocale": "en_US",
      "basePath": "/",
      "label": "EN"
    },
    "ru": {
      "code": "ru",
      "htmlLang": "ru",
      "ogLocale": "ru_RU",
      "basePath": "/ru/",
      "label": "RU",
      "omit": ["enOnlyUsa"]
    },
    "zh-hans": {
      "code": "zh-hans",
      "htmlLang": "zh-Hans",
      "ogLocale": "zh_CN",
      "basePath": "/zh-hans/",
      "label": "简体",
      "omit": ["whyTitleTail", "faqTitleTail", "japanRegistrationTags", "heroTitleOkinawa", "enOnlyUsa"]
    },
    "zh-hant": {
      "code": "zh-hant",
      "htmlLang": "zh-Hant",
      "ogLocale": "zh_TW",
      "basePath": "/zh-hant/",
      "label": "繁體",
      "omit": ["whyTitleTail", "faqTitleTail", "japanRegistrationTags", "heroTitleOkinawa", "enOnlyUsa"]
    }
  },
  "pages": [
    {
      "id": "home",
      "template": "home.html",
      "output": {
        "en": "index.html",
        "ru": "ru/index.html",
        "zh-hans": "zh-hans/index.html",
        "zh-hant": "zh-hant/index.html"
      },
      "urlPath": {
        "en": "/",
        "ru": "/ru/",
        "zh-hans": "/zh-hans/",
        "zh-hant": "/zh-hant/"
      }
    },
    {
      "id": "how",
      "locales": [
        "en",
        "ru"
      ],
      "template": "how-it-works.html",
      "output": {
        "en": "how-it-works/index.html",
        "ru": "ru/how-it-works/index.html"
      },
      "urlPath": {
        "en": "/how-it-works/",
        "ru": "/ru/how-it-works/"
      }
    },
    {
      "id": "pricing",
      "locales": [
        "en",
        "ru"
      ],
      "template": "pricing.html",
      "output": {
        "en": "pricing/index.html",
        "ru": "ru/pricing/index.html"
      },
      "urlPath": {
        "en": "/pricing/",
        "ru": "/ru/pricing/"
      }
    },
    {
      "id": "faq",
      "locales": [
        "en",
        "ru"
      ],
      "template": "faq.html",
      "output": {
        "en": "faq/index.html",
        "ru": "ru/faq/index.html"
      },
      "urlPath": {
        "en": "/faq/",
        "ru": "/ru/faq/"
      }
    },
    {
      "id": "car-gtr-nur-bnr34",
      "locales": [
        "en",
        "ru"
      ],
      "template": "model-25yr-gtr-nur.html",
      "output": {
        "en": "cars/nissan-skyline-gt-r-nur-bnr34/index.html",
        "ru": "ru/cars/nissan-skyline-gt-r-nur-bnr34/index.html"
      },
      "urlPath": {
        "en": "/cars/nissan-skyline-gt-r-nur-bnr34/",
        "ru": "/ru/cars/nissan-skyline-gt-r-nur-bnr34/"
      }
    },
    {
      "id": "car-rx7-spirit-r-fd3s",
      "locales": [
        "en",
        "ru"
      ],
      "template": "model-25yr-rx7-spirit-r.html",
      "output": {
        "en": "cars/mazda-rx-7-spirit-r-fd3s/index.html",
        "ru": "ru/cars/mazda-rx-7-spirit-r-fd3s/index.html"
      },
      "urlPath": {
        "en": "/cars/mazda-rx-7-spirit-r-fd3s/",
        "ru": "/ru/cars/mazda-rx-7-spirit-r-fd3s/"
      }
    },
    {
      "id": "uk",
      "template": "country-uk.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "en-GB"
      },
      "ogLocale": {
        "en": "en_GB"
      },
      "hreflang": {
        "en": "en-GB"
      },
      "output": {
        "en": "uk/index.html"
      },
      "urlPath": {
        "en": "/uk/"
      }
    },
    {
      "id": "usa",
      "template": "country-usa.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "en-US"
      },
      "ogLocale": {
        "en": "en_US"
      },
      "hreflang": {
        "en": "en"
      },
      "output": {
        "en": "usa/index.html"
      },
      "urlPath": {
        "en": "/usa/"
      }
    },
    {
      "id": "ireland",
      "template": "country-ireland.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "en-IE"
      },
      "ogLocale": {
        "en": "en_IE"
      },
      "hreflang": {
        "en": "en-IE"
      },
      "output": {
        "en": "ireland/index.html"
      },
      "urlPath": {
        "en": "/ireland/"
      }
    },
    {
      "id": "new-zealand",
      "template": "country-new-zealand.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "en-NZ"
      },
      "ogLocale": {
        "en": "en_NZ"
      },
      "hreflang": {
        "en": "en-NZ"
      },
      "output": {
        "en": "new-zealand/index.html"
      },
      "urlPath": {
        "en": "/new-zealand/"
      }
    },
    {
      "id": "hong-kong",
      "template": "country-hong-kong.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "zh-HK"
      },
      "ogLocale": {
        "en": "zh_HK"
      },
      "hreflang": {
        "en": "zh-HK"
      },
      "output": {
        "en": "hong-kong/index.html"
      },
      "urlPath": {
        "en": "/hong-kong/"
      },
      "dock": {
        "aria": "快速聯絡",
        "emailLabel": "電郵",
        "whatsappPrefill": "你好，我想查詢日本二手車入口香港的 CIF 報價。車型："
      }
    },
    {
      "id": "auction-sheet",
      "template": "guide-auction-sheet.html",
      "locales": [
        "en"
      ],
      "htmlLang": {
        "en": "en"
      },
      "ogLocale": {
        "en": "en_US"
      },
      "hreflang": {
        "en": "en"
      },
      "output": {
        "en": "auction-sheet/index.html"
      },
      "urlPath": {
        "en": "/auction-sheet/"
      }
    },
    {
      "id": "news",
      "locales": [
        "en",
        "ru"
      ],
      "template": "news-index.html",
      "output": {
        "en": "news/index.html",
        "ru": "ru/news/index.html"
      },
      "urlPath": {
        "en": "/news/",
        "ru": "/ru/news/"
      }
    }
  ],
  "hiddenPages": [
    {
      "id": "cases",
      "urlPath": "/cases/"
    }
  ]
};
// News articles exist in English and Russian only.
registry.pages.push(...newsPageRecords(facts, {en: registry.locales.en, ru: registry.locales.ru}));
export default registry;
