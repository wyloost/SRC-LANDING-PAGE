import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { buildLocalizedPath, SITE_URL, type Locale } from '../i18n';

interface SeoManagerProps {
  locale: Locale;
  basePath: string;
  isNotFound: boolean;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function SeoManager({ locale, basePath, isNotFound }: SeoManagerProps) {
  const { t } = useTranslation();

  useEffect(() => {
    const title = isNotFound ? t('seo.notFoundTitle') : t('seo.title');
    const description = isNotFound ? t('seo.notFoundDescription') : t('seo.description');
    const ogTitle = isNotFound ? t('seo.notFoundTitle') : t('seo.ogTitle');
    const ogDescription = isNotFound ? t('seo.notFoundDescription') : t('seo.ogDescription');
    const ogImageAlt = t('seo.ogImageAlt');

    document.documentElement.lang = locale;
    document.title = title;

    const canonicalUrl = `${SITE_URL}${buildLocalizedPath(locale, basePath)}`;
    const enUrl = `${SITE_URL}${buildLocalizedPath('en', basePath)}`;
    const idUrl = `${SITE_URL}${buildLocalizedPath('id', basePath)}`;

    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', ogTitle);
    upsertMeta('property', 'og:description', ogDescription);
    upsertMeta('property', 'og:locale', locale === 'id' ? 'id_ID' : 'en_US');
    upsertMeta('property', 'og:locale:alternate', locale === 'id' ? 'en_US' : 'id_ID');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image:alt', ogImageAlt);
    upsertMeta('name', 'twitter:title', ogTitle);
    upsertMeta('name', 'twitter:description', ogDescription);

    if (isNotFound) {
      upsertMeta('name', 'robots', 'noindex, follow');
    } else {
      upsertMeta('name', 'robots', 'index, follow');
    }

    upsertLink('canonical', canonicalUrl);
    upsertLink('alternate', enUrl, 'en');
    upsertLink('alternate', idUrl, 'id');
    upsertLink('alternate', enUrl, 'x-default');
  }, [locale, basePath, isNotFound, t]);

  return null;
}
