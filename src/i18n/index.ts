import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from '../../messages/en.json';
import id from '../../messages/id.json';

export type Locale = 'en' | 'id';

export const DEFAULT_LOCALE: Locale = 'en';
export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'id'] as const;

/**
 * Central production domain used for canonical, hreflang, and sitemap URLs.
 * Update this single constant when deploying to a custom domain.
 */
export const SITE_URL =
  import.meta.env.VITE_SITE_URL?.replace(/\/+$/, '') || 'https://shakdsgn.com';

export const SECTION_ROUTES: Record<string, string> = {
  about: 'about',
  services: 'services',
  projects: 'projects',
  work: 'projects',
  process: 'process',
  contact: 'contact',
};

export interface ParsedRoute {
  locale: Locale;
  /** Path without locale prefix and without trailing slash (e.g. '/', '/about') */
  basePath: string;
  /** Optional section id to scroll to when entering a section path */
  sectionId: string | null;
  /** True when the path does not match any supported route */
  isNotFound: boolean;
}

/**
 * Parses a window.location.pathname purely from the URL.
 * English has no prefix ('/', '/about'); Indonesian uses '/id' ('/id', '/id/about').
 * Never reads cookies, localStorage, or navigator.language.
 */
export function parseRoute(pathname: string): ParsedRoute {
  const cleaned = pathname.replace(/\/+$/, '') || '/';

  let locale: Locale = DEFAULT_LOCALE;
  let rest = cleaned;

  if (cleaned === '/id') {
    locale = 'id';
    rest = '/';
  } else if (cleaned.startsWith('/id/')) {
    locale = 'id';
    rest = cleaned.slice(3) || '/';
  }

  if (rest === '/') {
    return { locale, basePath: '/', sectionId: null, isNotFound: false };
  }

  const segment = rest.replace(/^\/+/, '');
  if (!segment.includes('/') && segment in SECTION_ROUTES) {
    return {
      locale,
      basePath: `/${segment}`,
      sectionId: SECTION_ROUTES[segment],
      isNotFound: false,
    };
  }

  return {
    locale,
    basePath: rest,
    sectionId: null,
    isNotFound: true,
  };
}

/**
 * Builds a localized path preserving English unprefixed URLs and Indonesian /id prefix.
 */
export function buildLocalizedPath(
  targetLocale: Locale,
  basePath: string,
  search = '',
  hash = ''
): string {
  const normalizedBase =
    basePath === '/' ? '/' : `/${basePath.replace(/^\/+/, '').replace(/\/+$/, '')}`;
  const path =
    targetLocale === 'id'
      ? normalizedBase === '/'
        ? '/id'
        : `/id${normalizedBase}`
      : normalizedBase;
  return `${path}${search}${hash}`;
}

export function getInitialLocaleFromUrl(): Locale {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  return parseRoute(window.location.pathname).locale;
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    id: { translation: id },
  },
  lng: getInitialLocaleFromUrl(),
  fallbackLng: DEFAULT_LOCALE,
  supportedLngs: [...SUPPORTED_LOCALES],
  interpolation: {
    escapeValue: false,
  },
  returnNull: false,
});

export default i18n;
